//! Finite package execution. Jobs reuse the Host task runner; immediate commands never create Jobs.
use super::*;
const JSON_BYTES:usize=32*1024;
const IMMEDIATE_SECONDS:u64=30;
pub(crate) struct Execution {
    pub parent:Option<String>,pub(super) effect:Option<String>,input:Value,output:Option<Value>,started:Instant,result:Option<Value>,step:Option<Step>,
}
struct Step {id:String,key:String,status:&'static str,value:Value}
#[cfg(test)]
pub(super) fn test_job(runtime:&mut Runtime,parent:&str,effect:Option<&str>){runtime.execution=Some(Execution{parent:Some(parent.into()),effect:effect.map(str::to_owned),input:Value::Null,output:None,started:Instant::now(),result:None,step:None});}
fn checkpoints(state:&PlatformState,run:&Execution,key:&str,value:Option<&Value>)->Result<(),String> {
    let parent=run.parent.as_deref().ok_or("PERMISSION_DENIED: only Jobs have checkpoints")?;
    let task=parent.rsplit_once(':').ok_or("INVALID_INPUT: Job attempt")?.0;
    let records=state.read_tasks()?;
    let mut saved=records.iter().find(|record|record["id"]==task).and_then(|record|record["checkpoints"].as_object()).cloned().unwrap_or_default();
    if !saved.contains_key(key)&&saved.len()>=128{return Err("RESOURCE_LIMIT: Job exceeds 128 checkpoints".into());}
    if let Some(value)=value{saved.insert(key.into(),value.clone());}
    if serde_json::to_vec(&saved).map_err(|_|"INVALID_INPUT: checkpoints")?.len()>512*1024{return Err("RESOURCE_LIMIT: Job checkpoints exceed 512 KiB".into());}Ok(())
}
fn bounded(value:&Value)->Result<(),String> {
    if serde_json::to_vec(value).map_err(|_|"INVALID_INPUT: expected JSON")?.len()>JSON_BYTES{return Err("RESOURCE_LIMIT: execution JSON exceeds 32 KiB".into());}Ok(())
}
pub(crate) fn validate(schema:Option<&Value>,value:&Value)->Result<(),String> {
    bounded(value)?;
    if let Some(schema)=schema {
        let validator=jsonschema::options().with_draft(jsonschema::Draft::Draft202012).offline().build(schema).map_err(|_|"INVALID_INPUT: execution schema")?;
        if !validator.is_valid(value){return Err("INVALID_INPUT: execution value does not match its declared schema".into());}
    }Ok(())
}
pub(crate) fn admit(state:&PlatformState,runtime:&Runtime)->Result<(),String> {
    if let Some(run)=&runtime.execution {
        if run.result.is_some()||runtime.fault.is_some(){return Err("CANCELLED: execution finished".into());}
        if run.parent.is_none()&&run.started.elapsed()>=Duration::from_secs(IMMEDIATE_SECONDS){return Err("CANCELLED: immediate command exceeded 30 seconds; declare a Job for long work".into());}
        if run.parent.is_some(){crate::capability_agent_runs::parent_current(state.data_dir(),&crate::capability_agent_runs::Scope{installation:runtime.context.clone(),restore_id:runtime.restored.clone()},run.parent.as_deref())?;}
    }Ok(())
}
pub(crate) fn operation(runtime:&Runtime,method:&str)->Result<(),String> {
    let effect=runtime.execution.as_ref().and_then(|run|run.effect.as_deref());
    let shared_write=method.starts_with("schedules.")&&!matches!(method,"schedules.get"|"schedules.list")||matches!(method,"board.update"|"activity.write"|"artifacts.begin"|"artifacts.chunk"|"artifacts.commit"|"continuing.start"|"continuing.stop"|"continuing.controlBegin"|"media.open"|"media.release"|"documents.publishBegin"|"documents.publishChunk"|"documents.publishCommit"|"board.create"|"board.attachDelivery"|"board.requestDelegation"|"conversations.handoff"|"conversations.create"|"conversations.continue");
    let private_write=matches!(method,"storage.begin"|"storage.chunk"|"storage.commit"|"storage.remove"|"agents.start"|"agents.resume"|"agents.cancel");
    if (shared_write&&matches!(effect,Some("read"|"draft")))||(private_write&&effect==Some("read")){return Err("PERMISSION_DENIED: operation exceeds the command's declared effect".into());}Ok(())
}
pub(crate) fn snapshot(runtime:&Runtime)->Value {
    runtime.execution.as_ref().map(|run|json!({"completed":run.result.is_some(),"result":run.result,"step":run.step.as_ref().map(|step|json!({"id":step.id,"key":step.key,"status":step.status,"value":step.value}))})).unwrap_or(Value::Null)
}
pub(crate) fn dispatch(state:&PlatformState,runtime:&mut Runtime,method:&str,input:&Value)->Result<Value,String> {
    let run=runtime.execution.as_mut().ok_or("PERMISSION_DENIED: not an execution runtime")?;
    match method {
        "execution.input"=>Ok(json!({"input":run.input,"kind":if run.parent.is_some(){"job"}else{"immediate"},"executionId":run.parent})),
        "execution.complete"=>{if run.step.as_ref().is_some_and(|s|s.status!="completed"){return Err("CONFLICT: finish the pending checkpoint".into());}validate(run.output.as_ref(),input)?;run.result=Some(input.clone());Ok(Value::Null)},
        "execution.stepBegin"=>{
            if run.parent.is_none(){return Err("PERMISSION_DENIED: only Jobs have checkpoints".into());}
            if run.step.as_ref().is_some_and(|s|s.status!="completed"){return Err("RESOURCE_BUSY: checkpoints must be sequential".into());}
            let key=input["key"].as_str().filter(|key|!key.is_empty()&&key.len()<=128&&key.bytes().all(|b|b.is_ascii_lowercase()||b.is_ascii_digit()||b==b'-')).ok_or("INVALID_INPUT: checkpoint key")?;
            checkpoints(state,run,key,None)?;
            let id=crate::capability_authority::nonce()?;run.step=Some(Step{id:id.clone(),key:key.into(),status:"pending",value:Value::Null});Ok(json!(id))
        },
        "execution.stepRead"=>{let step=run.step.as_ref().filter(|s|Some(s.id.as_str())==input["id"].as_str()).ok_or("PERMISSION_DENIED: checkpoint missing")?;Ok(json!({"status":step.status,"value":step.value}))},
        "execution.stepValue"=>{bounded(&input["value"])?;if let Some(step)=&run.step{checkpoints(state,run,&step.key,Some(&input["value"]))?;}let step=run.step.as_mut().filter(|s|s.status=="running"&&Some(s.id.as_str())==input["id"].as_str()).ok_or("PERMISSION_DENIED: checkpoint is not running")?;step.value=input["value"].clone();step.status="committing";Ok(Value::Null)},
        _=>Err("UNSUPPORTED_SERVICE: execution operation".into()),
    }
}
#[tauri::command]
pub async fn isolated_execution_open(view:tauri::Webview,app:tauri::AppHandle,id:String,version:String,entry:String,kind:String,input:Value,parent:Option<String>,command:Option<String>,environment:Environment)->Result<String,String> {
    controller(&view)?;availability()?;let environment=environment.value()?;
    if !matches!(kind.as_str(),"immediate"|"job")||(kind=="job")!=parent.is_some(){return Err("INVALID_INPUT: execution kind or parent".into());}
    let state=app.state::<PlatformState>();let context=state.isolated_context(&id,&version)?;
    let bytes=state.isolated_archive(&context)?;let inspected=crate::package_v2::inspect(&bytes)?;
    let declared=inspected.manifest["entries"][if kind=="job"{"jobs"}else{"commands"}].get(&entry).ok_or("INVALID_INPUT: undeclared execution entry")?;
    if kind=="immediate"&&declared["execution"]!="immediate"{return Err("INVALID_INPUT: command requires its declared Job".into());}
    let command_entry=if kind=="immediate"{Some(declared)}else if let Some(command)=&command {
        let selected=inspected.manifest["entries"]["commands"].get(command).filter(|item|item["execution"]=="job"&&item["job"]==entry).ok_or("PERMISSION_DENIED: command does not expose this Job")?;
        validate(selected.get("inputSchema"),&input)?;Some(selected)
    }else{None};
    validate(declared.get("inputSchema"),&input)?;
    let mut inherited_effect=None;
    if let Some(parent)=&parent {
        let (task,attempt)=parent.rsplit_once(':').ok_or("INVALID_INPUT: Job attempt")?;
        inherited_effect=state.read_tasks()?.iter().find(|r|r["id"]==task).and_then(|r|r["executionEffect"].as_str().map(str::to_owned));
        if inherited_effect.as_deref().is_some_and(|effect|!matches!(effect,"read"|"draft"|"write"|"external")){return Err("PERMISSION_DENIED: invalid inherited execution effect".into());}
        let stamp=jobs::context_stamp(&context,&crate::user_data::restored_id(state.data_dir())?)?;
        if state.read_tasks()?.iter().any(|r|r["id"]==task&&!r["packageContext"].is_null()&&r["packageContext"]!=stamp){return Err("PERMISSION_DENIED: Job installation or restore scope changed".into());}
        if !state.read_tasks()?.iter().any(|r|r["id"]==task&&r["attempt"].as_u64()==attempt.parse::<u64>().ok()&&r["job"]==entry&&r["commandId"].as_str()==command.as_deref()&&r["input"]==input&&r["capabilityId"]==id&&r["capabilityVersion"]==version&&r["status"]=="running") {return Err("PERMISSION_DENIED: Job input or attempt changed".into());}
    }
    let runtime=Runtime{context,restored:crate::user_data::restored_id(state.data_dir())?,environment,files:archive_files(bytes,&inspected.files)?,entry:declared["entry"].as_str().unwrap().into(),execution:Some(Execution{parent,effect:inherited_effect.or_else(||command_entry.and_then(|entry|entry["effect"].as_str()).map(str::to_owned)),input,output:declared.get("outputSchema").cloned(),started:Instant::now(),result:None,step:None}),continuing:None,service_request:None,page:page::Page::default(),migration:None,artifact:None,library:library::Library::default(),services:services::Services::default(),write:None,fault:None,ready:false,last_seen:Instant::now()};
    admit(&state,&runtime)?;
    let label=format!("capability-{}",crate::capability_authority::nonce()?);
    {let runtimes=app.state::<Runtimes>();let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
        if runtime.execution.as_ref().and_then(|run|run.parent.as_ref()).is_some_and(|parent|all.values().any(|r|r.execution.as_ref().and_then(|run|run.parent.as_ref())==Some(parent))){return Err("CONFLICT: Job attempt already has a runtime".into());}
        if all.len()>=4{return Err("RESOURCE_BUSY: stop an existing package runtime".into());}
        all.insert(label.clone(),runtime);
    }
    #[cfg(target_os="macos")] {
        let (sender,receiver)=tokio::sync::oneshot::channel();let native=app.clone();let target=label.clone();
        app.run_on_main_thread(move||{let result=macos::open(&native,&target,Bounds{x:0.0,y:0.0,width:1.0,height:1.0},None);if result.is_err(){let _=stop(&native,&target);}let _=sender.send(result);}).map_err(|e|e.to_string())?;
        receiver.await.map_err(|_|"RESOURCE_UNAVAILABLE: execution creation interrupted")??;
        if kind=="immediate" {
            let native=app.clone();let target=label.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_secs(IMMEDIATE_SECONDS)).await;
                let expired=native.state::<Runtimes>().0.lock().ok().and_then(|mut all|all.get_mut(&target).map(|runtime| {
                    if runtime.execution.as_ref().is_some_and(|run|run.result.is_none()) {let _=runtime.services.release(&native.state::<PlatformState>(),&target);runtime.services=services::Services::default();runtime.fault=Some("Immediate command exceeded 30 seconds; use a declared Job for long work".into());true}else{false}
                })).unwrap_or(false);
                // Keep the terminal snapshot for the Host; remove executable resources independently of JS.
                if expired {let handle=native.clone();let closing=target.clone();let _=native.run_on_main_thread(move||{let _=macos::close(&handle,&closing);});}
                tokio::time::sleep(Duration::from_secs(30)).await;let _=stop(&native,&target);
            });
        } else {
            // If an open reply is lost, the Host marks its attempt failed without knowing the view
            // label. Retire that orphan using the existing durable Job owner; never replay it.
            let native=app.clone();let target=label.clone();
            tauri::async_runtime::spawn(async move {
                loop {
                    tokio::time::sleep(Duration::from_secs(1)).await;
                    let active={let runtimes=native.state::<Runtimes>();let Ok(all)=runtimes.0.lock() else{return};let Some(runtime)=all.get(&target) else{return};
                        crate::capability_agent_runs::parent_current(native.state::<PlatformState>().data_dir(),&crate::capability_agent_runs::Scope{installation:runtime.context.clone(),restore_id:runtime.restored.clone()},runtime.execution.as_ref().and_then(|run|run.parent.as_deref())).is_ok()};
                    if !active {let _=stop(&native,&target);return;}
                }
            });
        }
        Ok(label)
    }
    #[cfg(not(target_os="macos"))] {let _=label;Err("UNSUPPORTED_SERVICE: isolated runtime".into())}
}
#[tauri::command]
pub fn isolated_execution_checkpoint(view:tauri::Webview,app:tauri::AppHandle,label:String,id:String,completed:bool,value:Value)->Result<(),String> {
    controller(&view)?;bounded(&value)?;
    let runtimes=app.state::<Runtimes>();let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get_mut(&label).ok_or("PERMISSION_DENIED: runtime removed")?;admit(&app.state::<PlatformState>(),runtime)?;
    let step=runtime.execution.as_mut().and_then(|run|run.step.as_mut()).filter(|s|s.id==id).ok_or("PERMISSION_DENIED: checkpoint missing")?;
    if completed {if !["pending","committing"].contains(&step.status){return Err("CONFLICT: checkpoint not ready".into());}step.value=value;step.status="completed";}
    else {if step.status!="pending"{return Err("CONFLICT: checkpoint already started".into());}step.status="running";}
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn finite_execution_checks_schema_deadline_parent_and_checkpoint_protocol() {
        let _serial=super::super::tests::SERIAL.lock().unwrap();
        let root=std::env::temp_dir().join(format!("nooki-execution-{}",crate::capability_authority::nonce().unwrap()));
        let state=PlatformState::load(root.clone()).unwrap();state.activate_archive(&super::super::tests::archive("example.exec",true),None).unwrap();
        let runtimes=Runtimes::default();super::super::tests::register(&runtimes,&state,"example.exec","run");
        {
            let mut all=runtimes.0.lock().unwrap();let runtime=all.get_mut("run").unwrap();
            runtime.execution=Some(Execution{parent:None,effect:Some("read".into()),input:json!({"text":"hello"}),output:Some(json!({"type":"integer"})),started:Instant::now(),result:None,step:None});
            assert!(operation(runtime,"documents.publishBegin").is_err());
            assert!(operation(runtime,"activity.write").is_err());
            assert!(operation(runtime,"board.update").is_err());
            assert!(operation(runtime,"storage.begin").is_err());
            operation(runtime,"storage.read").unwrap();
            assert!(dispatch(&state,runtime,"execution.stepBegin",&json!({"key":"wrong"})).unwrap_err().starts_with("PERMISSION_DENIED"));
            assert!(dispatch(&state,runtime,"execution.complete",&json!("wrong")).is_err());
            runtime.execution.as_mut().unwrap().started=Instant::now()-Duration::from_secs(31);
            assert!(admit(&state,runtime).unwrap_err().contains("30 seconds"));
            runtime.execution.as_mut().unwrap().started=Instant::now();
            admit(&state,runtime).unwrap();dispatch(&state,runtime,"execution.complete",&json!(5)).unwrap();
            assert_eq!(snapshot(runtime)["result"],5);assert!(admit(&state,runtime).is_err());
            runtime.execution=Some(Execution{parent:Some("job-id:1".into()),effect:Some("write".into()),input:Value::Null,output:None,started:Instant::now(),result:None,step:None});
            assert!(admit(&state,runtime).is_err());
            state.write_tasks(&[json!({"id":"job-id","attempt":1,"status":"running","capabilityId":"example.exec","capabilityVersion":"1.0.0"})]).unwrap();
            admit(&state,runtime).unwrap();
            let id=dispatch(&state,runtime,"execution.stepBegin",&json!({"key":"save"})).unwrap();
            assert!(dispatch(&state,runtime,"execution.stepBegin",&json!({"key":"parallel"})).is_err());
            assert!(dispatch(&state,runtime,"execution.stepValue",&json!({"id":id,"value":1})).is_err());
            runtime.execution.as_mut().unwrap().step.as_mut().unwrap().status="running";
            dispatch(&state,runtime,"execution.stepValue",&json!({"id":id,"value":7})).unwrap();
            assert_eq!(dispatch(&state,runtime,"execution.stepRead",&json!({"id":id})).unwrap()["status"],"committing");
            assert!(dispatch(&state,runtime,"execution.complete",&json!(7)).is_err());
            runtime.execution.as_mut().unwrap().step.as_mut().unwrap().status="completed";
            let binding=crate::capability_authority::InvocationBinding{context:runtime.context.clone(),restored:runtime.restored.clone(),parent:Some("job-id:1".into())};
            let lease=state.grant_board_operation_bound("run","example.exec","1.0.0","board.create",Some(&binding)).unwrap();
            assert!(crate::capability_authority::Authority::load(&root).unwrap().context(&root,"run",&lease,"board.create","board").is_ok());
            state.write_tasks(&[json!({"id":"job-id","attempt":1,"status":"cancelled","capabilityId":"example.exec","capabilityVersion":"1.0.0"})]).unwrap();
            assert!(admit(&state,runtime).is_err());
            let authority=crate::capability_authority::Authority::load(&root).unwrap();
            assert!(authority.context(&root,"run",&lease,"board.create","board").is_err());
        }
        assert!(bounded(&json!("x".repeat(JSON_BYTES))).is_err());
        drop(state);std::fs::remove_dir_all(root).unwrap();
    }
}
