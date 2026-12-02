//! Explicitly approved, package-owned services. The journal records outcomes, never restart commands.
use super::*;
#[path="continuing_control.rs"] mod control;
use std::{fs::{self,File,OpenOptions},io::{Read,Write as IoWrite},path::Path};
const FILE:&str="capability-services.json";
const JOURNAL_BYTES:u64=4*1024*1024;
#[derive(Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase")]
struct Record {
    id:String,context:InvocationContext,restored:Option<String>,service:String,key:String,input_hash:String,name:String,
    status:String,revision:u64,state:Value,error:Option<String>,
}
impl Record {
    fn snapshot(&self)->Value {json!({"id":self.id,"capabilityId":self.context.capability_id,"capabilityVersion":self.context.capability_version,"name":self.name,"service":self.service,"status":self.status,"revision":self.revision,"state":self.state,"error":self.error})}
    fn active(&self)->bool {matches!(self.status.as_str(),"starting"|"running")}
    fn owns(&self,runtime:&Runtime)->bool {self.context==runtime.context&&self.restored==runtime.restored}
}
#[derive(Clone)]
pub(crate) struct Request {id:String,service:String,key:String,input:Value,hash:String,created:Instant,result:Option<Value>}
pub(crate) struct Instance {pub id:String,pub input:Value,output:Option<Value>,control_schema:Option<Value>,controls:BTreeMap<String,control::Control>}
fn load(root:&Path)->Result<Vec<Record>,String> {
    let file=match File::open(root.join(FILE)){Ok(file)=>file,Err(error) if error.kind()==std::io::ErrorKind::NotFound=>return Ok(vec![]),Err(_)=>return Err("RESOURCE_UNAVAILABLE: service journal".into())};
    if file.metadata().map_err(|e|e.to_string())?.len()>JOURNAL_BYTES{return Err("RESOURCE_LIMIT: service journal".into());}
    let mut bytes=Vec::new();file.take(JOURNAL_BYTES+1).read_to_end(&mut bytes).map_err(|e|e.to_string())?;
    serde_json::from_slice(&bytes).map_err(|_|"RESOURCE_UNAVAILABLE: invalid service journal".into())
}
fn save(root:&Path,records:&[Record])->Result<(),String> {
    let bytes=serde_json::to_vec(records).map_err(|e|e.to_string())?;
    if bytes.len() as u64>JOURNAL_BYTES||records.len()>1000{return Err("RESOURCE_LIMIT: service receipt capacity reached".into());}
    fs::create_dir_all(root).map_err(|e|e.to_string())?;let path=root.join(format!("{FILE}.staged"));
    let mut options=OpenOptions::new();options.create(true).truncate(true).write(true);
    #[cfg(unix)] {use std::os::unix::fs::OpenOptionsExt;options.mode(0o600);}
    let mut file=options.open(&path).map_err(|e|e.to_string())?;file.write_all(&bytes).and_then(|_|file.sync_all()).map_err(|e|e.to_string())?;
    fs::rename(path,root.join(FILE)).map_err(|e|e.to_string())?;
    File::open(root).and_then(|file|file.sync_all()).map_err(|_|"OUTCOME_UNKNOWN: service receipt durability".into())
}
fn validate(schema:Option<&Value>,input:&Value,limit:usize)->Result<(),String> {
    if serde_json::to_vec(input).map_err(|e|e.to_string())?.len()>limit{return Err("RESOURCE_LIMIT: service JSON".into());}
    if let Some(schema)=schema {if !jsonschema::options().with_draft(jsonschema::Draft::Draft202012).offline().build(schema).map_err(|_|"INVALID_INPUT: service schema")?.is_valid(input){return Err("INVALID_INPUT: service schema mismatch".into());}}Ok(())
}
fn text(input:&Value,key:&str)->Result<String,String> {input[key].as_str().filter(|v|!v.is_empty()&&v.len()<=128).map(str::to_owned).ok_or("INVALID_INPUT: service identifier".into())}
fn bound(state:&PlatformState,runtime:&Runtime,method:&str)->Result<String,String> {
    let _data=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data is changing")?;
    state.with_isolated_context(&runtime.context,|installed|{
        if crate::user_data::restored_id(state.data_dir())?!=runtime.restored{return Err("PERMISSION_DENIED: service restore scope".into());}
        execution::admit(state,runtime)?;execution::operation(runtime,method)?;
        if !installed.manifest.permissions.contains(&CapabilityPermission::ServicesRun){return Err("PERMISSION_DENIED: services.run permission missing".into());}Ok(installed.manifest.name.clone())
    })
}
fn reconcile(records:&mut[Record],all:&BTreeMap<String,Runtime>)->bool {
    let mut changed=false;
    for record in records.iter_mut().filter(|r|r.active()) {if !all.contains_key(&format!("capability-{}",record.id)){record.status="interrupted".into();record.error=Some("Service stopped when Nooki closed; start again explicitly".into());record.revision+=1;changed=true;}}changed
}
fn receipt(records:&[Record],runtime:&Runtime,request:&Request)->Result<Option<Value>,String> {
    if let Some(record)=records.iter().find(|r|r.owns(runtime)&&r.key==request.key) {
        if record.service!=request.service||record.input_hash!=request.hash{return Err("CONFLICT: service start key has different input".into());}
        return Ok(Some(json!({"status":"started","service":record.snapshot()})));
    }Ok(None)
}
pub(crate) fn pending(runtime:&Runtime)->Value {
    runtime.service_request.as_ref().filter(|r|r.result.is_none()&&r.created.elapsed()<Duration::from_secs(900)).map(|request|json!({"id":request.id,"service":request.service,"input":request.input,"capabilityId":runtime.context.capability_id})).unwrap_or(Value::Null)
}
// Caller holds Runtimes. Stopping must work even after installation authority is revoked.
pub(crate) fn stopped(state:&PlatformState,runtime:&Runtime)->Result<(),String> {
    if let Some(instance)=&runtime.continuing {
        let mut records=load(state.data_dir())?;
        if let Some(record)=records.iter_mut().find(|r|r.id==instance.id&&r.active()) {record.status="stopped".into();record.revision+=1;save(state.data_dir(),&records)?;}
    }Ok(())
}
pub(crate) async fn dispatch(app:&tauri::AppHandle,label:&str,request:services::Request)->Result<Value,String> {
    let state=app.state::<PlatformState>();let runtimes=app.state::<Runtimes>();
    let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let mut records=load(state.data_dir())?;if reconcile(&mut records,&all){save(state.data_dir(),&records)?;}
    if request.method.starts_with("continuing.control") { return control::dispatch(&state,&mut all,&records,label,&request.method,&request.input); }
    let runtime=all.get_mut(label).ok_or("PERMISSION_DENIED: runtime removed")?;runtime.last_seen=Instant::now();
    let name=bound(&state,runtime,&request.method)?;let input=&request.input;
    match request.method.as_str() {
        "continuing.start"=>{
            let service=text(input,"service")?;let key=text(input,"key")?;let value=input.get("input").cloned().ok_or("INVALID_INPUT: service input")?;
            let bytes=state.isolated_archive(&runtime.context)?;let inspected=crate::package_v2::inspect(&bytes)?;
            let entry=inspected.manifest["entries"]["services"].get(&service).ok_or("INVALID_INPUT: undeclared service")?;validate(entry.get("inputSchema"),&value,32*1024)?;
            let hash=format!("{:x}",Sha256::digest(serde_json::to_vec(&value).unwrap()));
            let next=Request{id:crate::capability_authority::nonce()?,service,key,input:value,hash,created:Instant::now(),result:None};
            if let Some(result)=receipt(&records,runtime,&next)?{return Ok(result);}
            if let Some(previous)=&runtime.service_request {if previous.result.is_none()&&previous.created.elapsed()<Duration::from_secs(900) {
                if previous.service==next.service&&previous.key==next.key&&previous.hash==next.hash{return Ok(json!({"status":"pending","requestId":previous.id}));}
                return Err("RESOURCE_BUSY: finish the pending service review".into());
            }}
            let result=json!({"status":"pending","requestId":next.id});runtime.service_request=Some(next);Ok(result)
        },
        "continuing.result"=>{let request=runtime.service_request.as_ref().filter(|r|Some(r.id.as_str())==input["requestId"].as_str()).ok_or("PERMISSION_DENIED: service review missing")?;Ok(request.result.clone().unwrap_or_else(||if request.created.elapsed()>=Duration::from_secs(900){json!({"status":"dismissed"})}else{json!({"status":"pending"})}))},
        "continuing.list"=>Ok(Value::Array(records.iter().filter(|r|r.owns(runtime)&&r.active()).chain(records.iter().rev().filter(|r|r.owns(runtime)&&!r.active()).take(8)).map(Record::snapshot).collect())),
        "continuing.get"|"continuing.stop"=>{
            let id=text(input,"id")?;let record=records.iter_mut().find(|r|r.id==id&&r.owns(runtime)).ok_or("PERMISSION_DENIED: service ownership")?;
            if request.method=="continuing.get"{return Ok(record.snapshot());}
            let target=format!("capability-{}",record.id);let result=if record.active(){record.status="stopped".into();record.revision+=1;record.snapshot()}else{record.snapshot()};save(state.data_dir(),&records)?;
            drop(all);stop(app,&target)?;Ok(result)
        },
        "continuing.input"=>Ok(runtime.continuing.as_ref().map(|s|s.input.clone()).ok_or("PERMISSION_DENIED: not a service runtime")?),
        "continuing.report"|"continuing.ready"=>{
            let instance=runtime.continuing.as_ref().ok_or("PERMISSION_DENIED: not a service runtime")?;
            let record=records.iter_mut().find(|r|r.id==instance.id&&r.active()).ok_or("PERMISSION_DENIED: service stopped")?;
            if request.method=="continuing.report"{validate(instance.output.as_ref(),input,4096)?;record.state=input.clone();}else{if instance.control_schema.is_some()!=(input["control"].as_bool().unwrap_or(false)){return Err("INVALID_INPUT: service control export and declaration differ".into());}record.status="running".into();runtime.ready=true;}
            record.name=name;record.revision+=1;save(state.data_dir(),&records)?;Ok(Value::Null)
        },
        _=>Err("UNSUPPORTED_SERVICE: continuing operation".into()),
    }
}
#[tauri::command]
pub fn isolated_services_state(view:tauri::Webview,app:tauri::AppHandle)->Result<Value,String> {
    controller(&view)?;let state=app.state::<PlatformState>();let runtimes=app.state::<Runtimes>();let all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let mut records=load(state.data_dir())?;if reconcile(&mut records,&all){save(state.data_dir(),&records)?;}
    let reviews=all.iter().filter_map(|(label,runtime)|{let review=pending(runtime);if review.is_null(){None}else{let name=state.with_isolated_context(&runtime.context,|installed|Ok(installed.manifest.name.clone())).ok()?;Some(json!({"label":label,"name":name,"request":review}))}}).collect::<Vec<_>>();
    let background=all.iter().filter(|(_,runtime)|runtime.continuing.is_some()).map(|(label,runtime)|json!({"label":label,"fault":runtime.fault,"unresponsive":runtime.last_seen.elapsed()>Duration::from_secs(5),"review":library::pending(runtime,&runtime.context.capability_id),"offer":services::pending(runtime,&runtime.context.capability_id),"navigation":runtime.library.navigation})).collect::<Vec<_>>();
    Ok(json!({"services":records.iter().filter(|r|r.active()).chain(records.iter().rev().filter(|r|!r.active()).take(14)).map(Record::snapshot).collect::<Vec<_>>(),"reviews":reviews,"background":background}))
}
#[tauri::command]
pub async fn isolated_service_stop(view:tauri::Webview,app:tauri::AppHandle,id:String)->Result<(),String> {
    controller(&view)?;stop(&app,&format!("capability-{id}"))
}
#[tauri::command]
pub async fn isolated_service_review(view:tauri::Webview,app:tauri::AppHandle,label:String,request_id:String,allow:bool)->Result<Value,String> {
    controller(&view)?;review(&app,&label,&request_id,allow).await
}
async fn review(app:&tauri::AppHandle,label:&str,request_id:&str,allow:bool)->Result<Value,String> {
    availability()?;let state=app.state::<PlatformState>();let runtimes=app.state::<Runtimes>();
    let (target,snapshot)={
        let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
        let mut records=load(state.data_dir())?;if reconcile(&mut records,&all){save(state.data_dir(),&records)?;}
        let caller=all.get_mut(label).ok_or("PERMISSION_DENIED: caller removed")?;
        let name=bound(&state,caller,"continuing.start")?;
        let request=caller.service_request.as_ref().filter(|r|r.id==request_id&&r.created.elapsed()<Duration::from_secs(900)).cloned().ok_or("PERMISSION_DENIED: service review expired")?;
        if let Some(result)=request.result{return Ok(result);}
        if !allow{let result=json!({"status":"dismissed"});caller.service_request.as_mut().unwrap().result=Some(result.clone());return Ok(result);}
        if let Some(result)=receipt(&records,caller,&request)?{caller.service_request.as_mut().unwrap().result=Some(result.clone());return Ok(result);}
        if records.iter().filter(|r|r.active()).count()>=2||records.iter().any(|r|r.active()&&r.owns(caller)&&r.service==request.service){return Err("RESOURCE_BUSY: stop an existing service first".into());}
        let bytes=state.isolated_archive(&caller.context)?;let inspected=crate::package_v2::inspect(&bytes)?;
        let entry=inspected.manifest["entries"]["services"].get(&request.service).ok_or("INVALID_INPUT: service removed")?;validate(entry.get("inputSchema"),&request.input,32*1024)?;
        let id=crate::capability_authority::nonce()?;let target=format!("capability-{id}");
        let record=Record{id:id.clone(),context:caller.context.clone(),restored:caller.restored.clone(),service:request.service,key:request.key,input_hash:request.hash,name,status:"starting".into(),revision:1,state:Value::Null,error:None};
        let runtime=Runtime{context:caller.context.clone(),restored:caller.restored.clone(),environment:caller.environment.clone(),files:archive_files(bytes,&inspected.files)?,entry:entry["entry"].as_str().unwrap().into(),execution:None,continuing:Some(Instance{id,input:request.input,output:entry.get("outputSchema").cloned(),control_schema:entry.get("controlSchema").cloned(),controls:BTreeMap::new()}),service_request:None,page:page::Page::default(),migration:None,artifact:None,library:library::Library::default(),services:services::Services::default(),write:None,fault:None,ready:false,last_seen:Instant::now()};
        let snapshot=record.snapshot();let result=json!({"status":"started","service":snapshot});
        if all.len()>=4{return Err("RESOURCE_BUSY: runtime capacity reached".into());}
        records.push(record);save(state.data_dir(),&records)?;
        all.get_mut(label).unwrap().service_request.as_mut().unwrap().result=Some(result);all.insert(target.clone(),runtime);
        (target,snapshot)
    };
    #[cfg(target_os="macos")] {
        let (sender,receiver)=tokio::sync::oneshot::channel();let native=app.clone();let opening=target.clone();
        app.run_on_main_thread(move||{let result=macos::open(&native,&opening,Bounds{x:0.0,y:0.0,width:1.0,height:1.0},None);let _=sender.send(result);}).map_err(|e|e.to_string())?;
        if let Err(error)=receiver.await.map_err(|_|"OUTCOME_UNKNOWN: service creation interrupted")? {let _=fail(app,&target,&error);return Err(error);}
    }
    let native=app.clone();let owned=target.clone();
    tauri::async_runtime::spawn(async move {
        let started=Instant::now();loop {
            tokio::time::sleep(Duration::from_secs(1)).await;
            let fault={let runtimes=native.state::<Runtimes>();let Ok(all)=runtimes.0.lock()else{return};let Some(runtime)=all.get(&owned)else{return};let state=native.state::<PlatformState>();let current=state.with_isolated_context(&runtime.context,|_|if crate::user_data::restored_id(state.data_dir())?==runtime.restored{Ok(())}else{Err("PERMISSION_DENIED: service data restored".into())});
                runtime.fault.clone().or_else(||current.err()).or_else(||(!runtime.ready&&started.elapsed()>Duration::from_secs(15)).then(||"Service did not start within 15 seconds".into()))};
            if let Some(error)=fault {let _=fail(&native,&owned,&error);return;}
        }
    });
    Ok(json!({"status":"started","service":snapshot}))
}
fn fail(app:&tauri::AppHandle,label:&str,error:&str)->Result<(),String> {
    let recorded=(||{let runtimes=app.state::<Runtimes>();let all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;let runtime=all.get(label).ok_or("PERMISSION_DENIED: runtime removed")?;
        let state=app.state::<PlatformState>();let mut records=load(state.data_dir())?;
        if let Some(record)=records.iter_mut().find(|r|runtime.continuing.as_ref().is_some_and(|s|s.id==r.id)) {record.status="failed".into();record.error=Some(error.chars().take(400).collect());record.revision+=1;save(state.data_dir(),&records)?;}
        Ok(())
    })();let closed=stop(app,label);recorded.and(closed)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn service_receipts_are_owned_deduplicated_stoppable_and_never_restart() {
        let _serial=super::super::tests::SERIAL.lock().unwrap();
        let root=std::env::temp_dir().join(format!("nooki-continuing-{}",crate::capability_authority::nonce().unwrap()));
        let state=PlatformState::load(root.clone()).unwrap();
        for id in ["example.music","example.peer"]{state.activate_archive(&super::super::tests::archive(id,true),None).unwrap();}
        let runtimes=Runtimes::default();super::super::tests::register(&runtimes,&state,"example.music","a");super::super::tests::register(&runtimes,&state,"example.peer","b");
        let mut all=runtimes.0.lock().unwrap();let runtime=&all["a"];
        let request=Request{id:"review".into(),service:"playback".into(),key:"play-1".into(),input:json!({"volume":0.3}),hash:"original".into(),created:Instant::now(),result:None};
        let record=Record{id:"service-1".into(),context:runtime.context.clone(),restored:runtime.restored.clone(),service:"playback".into(),key:"play-1".into(),input_hash:"original".into(),name:"Music".into(),status:"running".into(),revision:2,state:json!({"position":1}),error:None};
        save(&root,&[record]).unwrap();let mut records=load(&root).unwrap();
        assert_eq!(receipt(&records,runtime,&request).unwrap().unwrap()["service"]["id"],"service-1");
        assert!(receipt(&records,&all["b"],&request).unwrap().is_none());
        let mut changed=request.clone();changed.hash="changed".into();assert!(receipt(&records,runtime,&changed).unwrap_err().starts_with("CONFLICT"));
        assert!(reconcile(&mut records,&BTreeMap::new()));assert_eq!(records[0].status,"interrupted");
        save(&root,&records).unwrap();assert_eq!(receipt(&load(&root).unwrap(),runtime,&request).unwrap().unwrap()["service"]["status"],"interrupted");
        records[0].status="running".into();save(&root,&records).unwrap();
        let runtime=all.get_mut("a").unwrap();runtime.continuing=Some(Instance{id:"service-1".into(),input:Value::Null,output:None,control_schema:None,controls:BTreeMap::new()});
        stopped(&state,runtime).unwrap();assert_eq!(load(&root).unwrap()[0].status,"stopped");
        assert!(validate(Some(&json!({"type":"number"})),&json!("wrong"),4096).is_err());
        assert!(validate(None,&json!("x".repeat(4096)),4096).is_err());
        drop(all);drop(state);fs::remove_dir_all(root).unwrap();
    }
}
