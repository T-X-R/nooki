//! Native identities and effects for format-2 runtimes. No package-supplied owner or native command.
pub(crate) mod storage;
pub mod migration;
pub mod media;
mod activity;
#[cfg(test)] mod activity_tests;
mod artifacts;
pub mod page;
pub mod library;
pub mod services;
pub mod execution;
pub mod jobs;
pub mod continuing;
#[cfg(target_os="macos")] mod macos;
use crate::{capability_runtime::{PlatformState,CapabilityPermission},capability_authority::InvocationContext};
use serde::{Deserialize,Serialize};
use serde_json::{json,Value};
use sha2::{Digest,Sha256};
use std::{collections::BTreeMap,sync::Mutex,time::{Instant,Duration}};
use tauri::Manager;

pub const WIRE_BYTES:usize=64*1024;
pub const CHUNK_BYTES:usize=16*1024;
#[derive(Clone,Deserialize,Serialize)]
#[serde(deny_unknown_fields)]
pub struct Environment {language:String,theme:String}
impl Environment {
    fn value(&self)->Result<Value,String> {
        if !["zh","en"].contains(&self.language.as_str()) || !["light","dark"].contains(&self.theme.as_str()) {return Err("INVALID_INPUT: environment".into());}
        Ok(json!({"language":self.language,"theme":self.theme,"locale":if self.language=="zh" {"zh-CN"} else {"en-US"}}))
    }
}
#[derive(Clone,Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Bounds {x:f64,y:f64,width:f64,height:f64}
impl Bounds {fn validate(&self)->Result<(),String> {if [self.x,self.y,self.width,self.height].iter().any(|v|!v.is_finite()||*v<0.0||*v>16384.0)||self.width<1.0||self.height<1.0 {Err("INVALID_INPUT: page bounds".into())}else{Ok(())}}}
struct Write {key:String,bytes:usize,data:Vec<u8>,updated:Instant}
pub(crate) struct Runtime {
    context:InvocationContext,restored:Option<String>,environment:Value,
    pub(crate) files:BTreeMap<String,(String,Vec<u8>)>,pub(crate) entry:String,
    page:page::Page,migration:Option<migration::Migration>,execution:Option<execution::Execution>,continuing:Option<continuing::Instance>,service_request:Option<continuing::Request>,artifact:Option<artifacts::Transfer>,library:library::Library,services:services::Services,write:Option<Write>,fault:Option<String>,ready:bool,last_seen:Instant,
}
#[derive(Default)]
pub struct Runtimes(Mutex<BTreeMap<String,Runtime>>,Mutex<media::Store>);
impl Runtimes {
    pub(crate) fn dispatch(&self,state:&PlatformState,label:&str,bytes:&[u8])->Result<Value,String> {
        if bytes.len()>WIRE_BYTES {return Err("RESOURCE_LIMIT: request exceeds 64 KiB".into());}
        #[derive(Deserialize)] #[serde(deny_unknown_fields)] struct Request {method:String,#[serde(default)]input:Value}
        let request:Request=serde_json::from_slice(bytes).map_err(|_|"INVALID_INPUT: invalid runtime request")?;
        let mut runtimes=self.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtime state")?;
        let runtime=runtimes.get_mut(label).ok_or("PERMISSION_DENIED: runtime removed")?;
        runtime.last_seen=Instant::now();
        if runtime.migration.is_some() { return migration::dispatch(runtime,&request.method,&request.input); }
        // Match selected-document/task transactions: task data -> authority -> Library -> local data.
        let _tasks=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data is changing")?;
        let context=runtime.context.clone();
        state.with_isolated_context(&context,|installed| {
            let _restore=crate::library_management::fence(state.data_dir())?;
            let _data=crate::library_management::DATA_LOCK.lock().map_err(|_|"RESOURCE_UNAVAILABLE: data")?;
            crate::user_data::ensure_restore_complete(state.data_dir())?;
            if crate::user_data::restored_id(state.data_dir())?!=runtime.restored {return Err("PERMISSION_DENIED: data was restored; reopen the page".into());}
            execution::admit(state,runtime)?;execution::operation(runtime,&request.method)?;
            if request.method.starts_with("page.")||request.method.starts_with("navigation."){return page::dispatch(runtime,&request.method,&request.input);}
            if request.method.starts_with("activity.") {return activity::dispatch(state,runtime,installed,&request.method,&request.input);}
            if request.method.starts_with("artifacts.") {return artifacts::dispatch(state,runtime,installed,&request.method,&request.input);}
            if request.method.starts_with("execution.") {return execution::dispatch(state,runtime,&request.method,&request.input);}
            if request.method.starts_with("library.")||request.method.starts_with("documents.") {return library::dispatch(state,runtime,installed,&request.method,&request.input);}
            if request.method.starts_with("storage.") && !installed.manifest.permissions.contains(&CapabilityPermission::Storage) {return Err("PERMISSION_DENIED: storage permission missing".into());}
            if request.method.starts_with("storage.") { crate::capability_runtime::update::check_data_version(state.data_dir(),&context.capability_id,installed.archive.as_ref().and_then(|a|a["manifest"]["dataVersion"].as_u64()).ok_or("INCOMPATIBLE_VERSION: package data schema")?)?; }
            storage_dispatch(runtime,state.data_dir(),&request.method,&request.input)
        })
    }
}
fn storage_dispatch(runtime:&mut Runtime,root:&std::path::Path,method:&str,input:&Value)->Result<Value,String> {
            let key=||input["key"].as_str().filter(|key|!key.is_empty()&&key.len()<=256).ok_or("INVALID_INPUT: storage key".to_string());
            let owner=&runtime.context.capability_id;
            match method {
                "environment.get"=>Ok(runtime.environment.clone()),
                "runtime.ready"=>{runtime.ready=true;Ok(Value::Null)},
                "runtime.fault"=>{runtime.fault=Some(input.as_str().unwrap_or("Page failed").chars().take(400).collect());Ok(Value::Null)},
                "storage.read"=>{
                    let Some(bytes)=storage::read(root,owner,key()?)? else {return Ok(Value::Null)};
                    let digest=format!("{:x}",Sha256::digest(&bytes));
                    if let Some(expected)=input["digest"].as_str() {if expected!=digest {return Err("CONFLICT: value changed during read".into());}}
                    let offset=input["offset"].as_u64().filter(|offset|*offset<=bytes.len() as u64).ok_or("INVALID_INPUT: read offset")? as usize;
                    Ok(json!({"digest":digest,"bytes":bytes.len(),"hex":encode(&bytes[offset..bytes.len().min(offset+CHUNK_BYTES)])}))
                },
                "storage.begin"=>{
                    let key=key()?.to_owned();let bytes=input["bytes"].as_u64().filter(|n|*n>0&&*n<=storage::VALUE_BYTES as u64).ok_or("RESOURCE_LIMIT: value exceeds 256 KiB")? as usize;
                    if runtime.write.as_ref().is_some_and(|w|w.updated.elapsed()<Duration::from_secs(30)) {return Err("RESOURCE_BUSY: finish the existing storage write".into());}
                    runtime.write=Some(Write{key,bytes,data:Vec::with_capacity(bytes),updated:Instant::now()});Ok(Value::Null)
                },
                "storage.chunk"=>{
                    let write=runtime.write.as_mut().ok_or("CONFLICT: no pending write")?;
                    if input["offset"].as_u64()!=Some(write.data.len() as u64) {return Err("CONFLICT: write offset changed".into());}
                    let chunk=decode(input["hex"].as_str().ok_or("INVALID_INPUT: chunk")?)?;
                    if chunk.len()+write.data.len()>write.bytes {return Err("RESOURCE_LIMIT: write exceeds declared size".into());}
                    write.data.extend(chunk);write.updated=Instant::now();Ok(Value::Null)
                },
                "storage.commit"=>{
                    let write=runtime.write.take().ok_or("CONFLICT: no pending write")?;
                    if write.data.len()!=write.bytes {return Err("INVALID_INPUT: incomplete write".into());}
                    storage::write(root,owner,&write.key,&write.data)?;Ok(Value::Null)
                },
                "storage.abort"=>{runtime.write=None;Ok(Value::Null)},
                "storage.remove"=>{storage::remove(root,owner,key()?)?;Ok(Value::Null)},
                _=>Err("UNSUPPORTED_SERVICE: operation is not available in this runtime".into()),
            }
}

fn encode(bytes:&[u8])->String {bytes.iter().map(|b|format!("{b:02x}")).collect()}
fn decode(hex:&str)->Result<Vec<u8>,String> {
    if hex.len()>CHUNK_BYTES*2 || hex.len()%2!=0 || !hex.is_ascii() {return Err("INVALID_INPUT: invalid chunk size".into());}
    (0..hex.len()).step_by(2).map(|i|u8::from_str_radix(&hex[i..i+2],16).map_err(|_|"INVALID_INPUT: invalid chunk encoding".into())).collect()
}
fn controller(view:&tauri::Webview)->Result<(),String> {if view.label()=="main" {Ok(())}else{Err("PERMISSION_DENIED: Host controller required".into())}}

pub fn availability()->Result<(),String> {
    #[cfg(target_os="macos")] {macos::availability()}
    #[cfg(not(target_os="macos"))] {Err("UNSUPPORTED_SERVICE: isolated pages require a supported macOS runtime".into())}
}
#[tauri::command]
pub async fn isolated_page_open(view:tauri::Webview,app:tauri::AppHandle,id:String,version:String,page:String,bounds:Bounds,environment:Environment,target:Option<page::Target>,review:Option<String>)->Result<String,String> {
    controller(&view)?;availability()?;bounds.validate()?;let environment=environment.value()?;
    let state=app.state::<PlatformState>();let context=state.isolated_context(&id,&version)?;
    let bytes=state.isolated_archive(&context)?;let inspected=crate::package_v2::inspect(&bytes)?;
    let entry=inspected.manifest["entries"]["pages"].get(&page).ok_or("INVALID_INPUT: undeclared page")?;
    let parameters=target.as_ref().map(|target|target.parameters.clone()).unwrap_or(json!({}));
    if target.as_ref().is_some_and(|target|target.capability_id!=id||target.page!=page){return Err("INVALID_INPUT: page target changed".into());}
    page::validate(entry,&parameters,target.as_ref().and_then(|target|target.resource.as_ref()))?;
    let resource_identity=target.as_ref().and_then(|target|target.resource.as_ref()).map(serde_json::to_value).transpose().map_err(|e|e.to_string())?.map(|mut resource|{resource.as_object_mut().unwrap().remove("title");resource});
    let context_key=crate::artifact_store::digest(&serde_json::to_vec(&json!([id,page,parameters,resource_identity])).map_err(|e|e.to_string())?);
    let restored=crate::user_data::restored_id(state.data_dir())?;
    let resources=target.as_ref().map(|target|page::resources(&state,&context,target,&restored,review.as_deref().unwrap_or(""))).transpose()?.unwrap_or(json!({}));
    let files=archive_files(bytes,&inspected.files)?;
    let label=format!("capability-{}",crate::capability_authority::nonce()?);
    let runtime=Runtime{context,restored,environment,files,entry:entry["entry"].as_str().unwrap().into(),page:page::Page::new(parameters,resources,context_key),migration:None,execution:None,continuing:None,service_request:None,artifact:None,library:library::Library::default(),services:services::Services::default(),write:None,fault:None,ready:false,last_seen:Instant::now()};
    let styles=entry["styles"].as_str().map(str::to_owned);
    {
        let runtimes=app.state::<Runtimes>();let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
        if all.len()>=4 || all.values().any(|r|r.context.capability_id==id&&r.execution.is_none()&&r.continuing.is_none()) {return Err("RESOURCE_BUSY: close the existing capability page".into());}
        all.insert(label.clone(),runtime);
    }
    #[cfg(target_os="macos")] {
        let (sender,receiver)=tokio::sync::oneshot::channel();let native=app.clone();let target=label.clone();
        app.run_on_main_thread(move||{let result=macos::open(&native,&target,bounds,styles);if result.is_err(){let _=stop(&native,&target);}let _=sender.send(result);}).map_err(|e|e.to_string())?;
        receiver.await.map_err(|_|"RESOURCE_UNAVAILABLE: page creation interrupted")??;
        Ok(label)
    }
    #[cfg(not(target_os="macos"))] {let _=(bounds,styles,label);Err("UNSUPPORTED_SERVICE: isolated runtime".into())}
}
#[tauri::command]
pub fn isolated_page_state(view:tauri::Webview,app:tauri::AppHandle,label:String)->Result<Value,String> {
    controller(&view)?;let runtimes=app.state::<Runtimes>();let all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get(&label).ok_or("PERMISSION_DENIED: runtime removed")?;
    if crate::user_data::restored_id(app.state::<PlatformState>().data_dir())?!=runtime.restored {return Err("PERMISSION_DENIED: data was restored".into());}
    app.state::<PlatformState>().with_isolated_context(&runtime.context,|installed|Ok(json!({"ready":runtime.ready,"fault":runtime.fault,"unresponsive":runtime.last_seen.elapsed()>Duration::from_secs(5),"review":library::pending(runtime,&installed.manifest.name),"offer":services::pending(runtime,&installed.manifest.name),"navigation":runtime.library.navigation,"execution":execution::snapshot(runtime),"pageNavigation":runtime.page.navigation.as_ref().filter(|r|r["status"]=="pending")})))
}
#[tauri::command]
pub async fn isolated_page_change(view:tauri::Webview,app:tauri::AppHandle,label:String,bounds:Bounds,environment:Environment)->Result<(),String> {
    controller(&view)?;bounds.validate()?;let environment=environment.value()?;
    {let state=app.state::<Runtimes>();let mut all=state.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;all.get_mut(&label).ok_or("PERMISSION_DENIED: runtime removed")?.environment=environment;}
    if let Some(view)=app.get_webview(&label) {view.set_position(tauri::LogicalPosition::new(bounds.x,bounds.y)).map_err(|e|e.to_string())?;view.set_size(tauri::LogicalSize::new(bounds.width,bounds.height)).map_err(|e|e.to_string())?;}
    Ok(())
}
#[tauri::command]
pub async fn isolated_page_stop(view:tauri::Webview,app:tauri::AppHandle,label:String)->Result<(),String> {
    controller(&view)?;
    let released=remove_runtime(&app,&label);
    #[cfg(target_os="macos")] {
        let (sender,receiver)=tokio::sync::oneshot::channel();let handle=app.clone();
        app.run_on_main_thread(move||{let _=sender.send(macos::close(&handle,&label));}).map_err(|e|e.to_string())?;
        receiver.await.map_err(|_|"RESOURCE_UNAVAILABLE: stop acknowledgement missing")??;released
    }
    #[cfg(not(target_os="macos"))] {released}
}
fn remove_runtime(app:&tauri::AppHandle,label:&str)->Result<(),String> {
    let runtimes=app.state::<Runtimes>();let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let removed=all.remove(label);
    runtimes.1.lock().map_err(|_|"RESOURCE_UNAVAILABLE: media state")?.release_unused(&all);
    let recorded=removed.as_ref().map(|runtime|continuing::stopped(&app.state::<PlatformState>(),runtime)).unwrap_or(Ok(()));drop(all);
    if let Some(runtime)=removed{let released=runtime.services.release(&app.state::<PlatformState>(),label);recorded.and(released)}else{recorded}
}
fn stop(app:&tauri::AppHandle,label:&str)->Result<(),String> {
    let released=remove_runtime(app,label);
    #[cfg(target_os="macos")] {let label=label.to_owned();let handle=app.clone();app.run_on_main_thread(move||{let _=macos::close(&handle,&label);}).map_err(|e|e.to_string())?;}
    released
}
pub fn stop_package(app:&tauri::AppHandle,id:&str)->Result<(),String> {
    let labels=app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.iter().filter(|(_,r)|r.context.capability_id==id).map(|(label,_)|label.clone()).collect::<Vec<_>>();
    let mut result=Ok(());for label in labels {if let Err(error)=stop(app,&label){result=Err(error);}}result
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write as IoWrite;
    pub(super) static SERIAL:std::sync::Mutex<()>=std::sync::Mutex::new(());
    pub(super) fn archive(id:&str,permission:bool)->Vec<u8> {
        let manifest=json!({"formatVersion":2,"id":id,"name":"Synthetic page","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.19.0","permissions":if permission{vec!["storage","documents.read-selected","documents.publish","board.create","board.attach-delivery","conversations.handoff","agents.run","board.request-delegation"]}else{vec![]},"requiredServices":["environment"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"assets":{}});
        let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        for (path,bytes) in [("manifest.json",manifest.to_string()),("main.js","export function mount() {}".into())] {zip.start_file(path,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(bytes.as_bytes()).unwrap();}
        zip.finish().unwrap().into_inner()
    }
    pub(super) fn register(runtimes:&Runtimes,state:&PlatformState,id:&str,label:&str) {
        let context=state.isolated_context(id,"1.0.0").unwrap();
        runtimes.0.lock().unwrap().insert(label.into(),Runtime{context,restored:crate::user_data::restored_id(state.data_dir()).unwrap(),environment:json!({"language":"en","locale":"en-US","theme":"light"}),files:BTreeMap::new(),entry:"main.js".into(),page:page::Page::default(),migration:None,execution:None,continuing:None,service_request:None,artifact:None,library:library::Library::default(),services:services::Services::default(),write:None,fault:None,ready:false,last_seen:Instant::now()});
    }
    #[test]
    fn published_images_survive_removal_and_old_revisions_keep_their_bytes() {
        let _serial=SERIAL.lock().unwrap();
        let root=std::env::temp_dir().join(format!("nooki-retained-images-{}",crate::capability_authority::nonce().unwrap()));
        let state=PlatformState::load(root.clone()).unwrap();state.activate_archive(&archive("example.report",true),None).unwrap();
        let runtimes=Runtimes::default();register(&runtimes,&state,"example.report","report");
        let image=include_bytes!("../../../examples/isolated-report/assets/chart.png").to_vec();
        runtimes.0.lock().unwrap().get_mut("report").unwrap().files.insert("assets/chart.png".into(),("image/png".into(),image.clone()));
        let call=|method:&str,input:Value|runtimes.dispatch(&state,"report",&serde_json::to_vec(&json!({"method":method,"input":input})).unwrap());
        let publish=|body:&str,path:&str|->Result<Value,String>{
            call("documents.publishBegin",json!({"key":"report","title":"Report","collectionKey":"reports","collectionName":"Reports","documentDate":"2026-12-02","bytes":body.len(),"dependencies":{"chart":path}}))?;
            for(n,bytes)in body.as_bytes().chunks(CHUNK_BYTES).enumerate(){call("documents.publishChunk",json!({"offset":n*CHUNK_BYTES,"hex":encode(bytes)}))?;}
            call("documents.publishCommit",Value::Null)
        };
        let body="# Report\n\n![chart]({{asset:chart}})";let id="example.report/reports/2026/12/report";
        assert!(publish(body,"assets/missing.png").unwrap_err().starts_with("RESOURCE_UNAVAILABLE"));
        assert!(crate::document_library::list_documents(&root).unwrap().is_empty());
        publish(body,"assets/chart.png").unwrap();
        let before=crate::document_library::read_document(&root,id).unwrap();let original=format!("data:image/png;base64,{}",crate::passive_assets::base64(&image));
        assert!(before.content.contains(&original));assert!(!before.content.contains("{{asset:"));
        assert!(publish(body,"main.js").is_err());assert_eq!(crate::document_library::read_document(&root,id).unwrap(),before);
        let huge=BTreeMap::from([("assets/huge.png".into(),("image/png".into(),vec![0;512*1024]))]);
        assert!(crate::passive_assets::embed("{{asset:chart}}".repeat(100000),&BTreeMap::from([("chart".into(),"assets/huge.png".into())]),&huge).unwrap_err().starts_with("RESOURCE_LIMIT"));
        let mut next_image=image.clone();next_image.push(0);
        runtimes.0.lock().unwrap().get_mut("report").unwrap().files.insert("assets/chart.png".into(),("image/png".into(),next_image.clone()));
        publish(body,"assets/chart.png").unwrap();state.uninstall_capability("example.report").unwrap();
        let after=crate::document_library::read_document(&root,id).unwrap();assert!(after.content.contains(&crate::passive_assets::base64(&next_image)));
        assert!(crate::library_management::history(&root,id).unwrap().iter().any(|old|old.content==before.content));
        assert!(!root.join("installed-capabilities/example.report").exists());
        let backup=crate::user_data::capture(&root,BTreeMap::new(),json!([])).unwrap();assert!(backup.files.values().any(|value|value.contains(&original)));
        std::fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn native_caller_storage_and_revocation_form_one_persistent_path() {
        let _serial=SERIAL.lock().unwrap();
        let root=std::env::temp_dir().join(format!("nooki-isolated-core-{}",crate::capability_authority::nonce().unwrap()));
        let state=PlatformState::load(root.clone()).unwrap();
        for (id,permission) in [("example.first",true),("example.peer",true),("example.denied",false)] {state.activate_archive(&archive(id,permission),None).unwrap();}
        let runtimes=Runtimes::default();for (id,label) in [("example.first","a"),("example.peer","b"),("example.denied","c")] {register(&runtimes,&state,id,label);}
        let call=|label,method,input|runtimes.dispatch(&state,label,&serde_json::to_vec(&json!({"method":method,"input":input})).unwrap());
        let value=serde_json::to_vec(&"x".repeat(storage::VALUE_BYTES-2)).unwrap();
        call("a","storage.begin",json!({"key":"save","bytes":value.len()})).unwrap();
        for (index,chunk) in value.chunks(CHUNK_BYTES).enumerate(){call("a","storage.chunk",json!({"offset":index*CHUNK_BYTES,"hex":encode(chunk)})).unwrap();}
        call("a","storage.commit",Value::Null).unwrap();
        assert_eq!(storage::read(&root,"example.first","save").unwrap().unwrap(),value);
        assert_eq!(call("b","storage.read",json!({"key":"save","offset":0})).unwrap(),Value::Null);
        assert!(call("c","storage.read",json!({"key":"save","offset":0})).unwrap_err().starts_with("PERMISSION_DENIED"));
        assert!(call("unknown","environment.get",Value::Null).is_err());
        assert!(runtimes.dispatch(&state,"a",br#"{"method":"storage.remove","input":{"key":"save"},"owner":"example.peer"}"#).is_err());
        assert!(call("a","native.invoke",json!({"command":"read_file"})).unwrap_err().starts_with("UNSUPPORTED_SERVICE"));
        state.set_capability_enabled("example.first",false).unwrap();state.set_capability_enabled("example.first",true).unwrap();
        assert!(call("a","storage.remove",json!({"key":"save"})).unwrap_err().starts_with("PERMISSION_DENIED"));
        register(&runtimes,&state,"example.first","a");
        assert_eq!(call("a","storage.read",json!({"key":"save","offset":0})).unwrap()["bytes"],storage::VALUE_BYTES);
        let backup=crate::user_data::capture(&root,BTreeMap::new(),serde_json::to_value(state.list_capabilities().unwrap()).unwrap()).unwrap();
        assert!(backup.files.keys().any(|path|path.starts_with("capability-private/example.first/")));
        crate::user_data::restore(&root,&backup,"isolated-core-restore").unwrap();
        assert!(call("a","environment.get",Value::Null).unwrap_err().contains("restored"));
        register(&runtimes,&state,"example.first","a");
        assert_eq!(call("a","storage.read",json!({"key":"save","offset":0})).unwrap()["bytes"],storage::VALUE_BYTES);
        state.uninstall_capability("example.first").unwrap();
        assert!(call("a","storage.commit",Value::Null).is_err());
        assert_eq!(storage::read(&root,"example.first","save").unwrap().unwrap(),value);
        drop(state);std::fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn selected_documents_publish_and_open_through_the_scoped_native_adapter() {
        let _serial=SERIAL.lock().unwrap();
        let root=std::env::temp_dir().join(format!("nooki-isolated-library-{}",crate::capability_authority::nonce().unwrap()));
        let state=PlatformState::load(root.clone()).unwrap();
        for id in ["example.first","example.peer"]{state.activate_archive(&archive(id,true),None).unwrap();}
        let runtimes=Runtimes::default();register(&runtimes,&state,"example.first","a");register(&runtimes,&state,"example.peer","b");
        let call=|label,method,input|runtimes.dispatch(&state,label,&serde_json::to_vec(&json!({"method":method,"input":input})).unwrap());
        let content="x".repeat(2_000_000);
        let source=crate::document_library::publish_document(&root,"example.source","Synthetic source",crate::document_library::DocumentPublication {
            key:"source".into(),title:"Selected source".into(),collection_key:"notes".into(),collection_name:"Notes".into(),document_date:"2026-12-02".into(),content:content.clone(),
        }).unwrap();
        let request=call("a","library.begin",json!({"purpose":"Write notes","kinds":["document"],"limit":1})).unwrap();
        let request_id=request["requestId"].as_str().unwrap();
        assert!(call("b","library.result",request.clone()).is_err());
        assert!(call("a","library.confirm",json!({"requestId":request_id,"ids":[source.id]})).is_err());
        assert!(library::confirm(&runtimes,&state,"capability-a","a",request_id,vec![source.id.clone()]).is_err());
        let grant:crate::document_grants::DocumentGrant=serde_json::from_value(library::confirm(&runtimes,&state,"main","a",request_id,vec![source.id.clone()]).unwrap()).unwrap();
        assert!(grant.documents[0].content.is_none());
        assert_eq!(call("a","library.result",request.clone()).unwrap()["status"],"selected");
        assert!(call("b","documents.read",json!({"grantId":grant.id,"documentId":source.id})).is_err());
        let selected=call("a","documents.read",json!({"grantId":grant.id,"documentId":source.id})).unwrap();
        let mut captured=Vec::new();
        for offset in (0..content.len()).step_by(CHUNK_BYTES) {
            let part=call("a","documents.readChunk",json!({"id":selected["transfer"]["id"],"offset":offset})).unwrap();
            captured.extend(decode(part["hex"].as_str().unwrap()).unwrap());
        }
        assert_eq!(captured,content.as_bytes());
        call("a","documents.publishBegin",json!({"key":"notes","title":"Retained notes","collectionKey":"notes","collectionName":"Notes","documentDate":"2026-12-02","bytes":captured.len()})).unwrap();
        for (index,bytes) in captured.chunks(CHUNK_BYTES).enumerate(){call("a","documents.publishChunk",json!({"offset":index*CHUNK_BYTES,"hex":encode(bytes)})).unwrap();}
        call("a","documents.publishCommit",Value::Null).unwrap();assert!(call("a","documents.publishCommit",Value::Null).is_err());
        let id="example.first/notes/2026/12/notes";
        assert_eq!(crate::document_library::read_document(&root,id).unwrap().content,content);
        assert!(call("b","documents.open",json!({"kind":"library-document","documentId":id})).is_err());
        call("a","documents.open",json!({"kind":"library-document","documentId":id})).unwrap();
        assert_eq!(runtimes.0.lock().unwrap()["a"].library.navigation.as_ref().unwrap()["reference"]["documentId"],id);
        crate::document_grants::revoke(&root,&grant.id).unwrap();
        assert!(call("a","documents.readChunk",json!({"id":selected["transfer"]["id"],"offset":0})).is_err());
        let pending=call("a","library.begin",json!({"purpose":"New notes","kinds":["document"]})).unwrap();
        let backup=crate::user_data::capture(&root,BTreeMap::new(),serde_json::to_value(state.list_capabilities().unwrap()).unwrap()).unwrap();
        crate::user_data::restore(&root,&backup,"isolated-library-restore").unwrap();
        assert!(library::confirm(&runtimes,&state,"main","a",pending["requestId"].as_str().unwrap(),vec![source.id]).unwrap_err().contains("PERMISSION_DENIED"));
        std::fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn chunks_and_bounds_reject_overflow_before_allocating_or_positioning() {
        assert!(decode(&"ff".repeat(CHUNK_BYTES+1)).is_err());assert!(decode("zz").is_err());
        assert!(Bounds{x:f64::NAN,y:0.0,width:500.0,height:500.0}.validate().is_err());
        assert!(Bounds{x:0.0,y:0.0,width:0.0,height:500.0}.validate().is_err());
    }
}

pub fn stop_all(app:&tauri::AppHandle)->Result<(),String> {
    let labels=app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.keys().cloned().collect::<Vec<_>>();
    let mut result=Ok(());for label in labels {if let Err(error)=stop(app,&label){result=Err(error);}}result
}

#[tauri::command]
pub async fn isolated_page_visible(view:tauri::Webview,app:tauri::AppHandle,label:String,visible:bool)->Result<(),String> {
    controller(&view)?;
    if !app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.contains_key(&label){return Err("PERMISSION_DENIED: runtime removed".into());}
    let visible=visible&&app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.get(&label).is_some_and(|r|r.execution.is_none()&&r.continuing.is_none());
    if let Some(page)=app.get_webview(&label){if visible {page.show()}else{page.hide()}.map_err(|e|e.to_string())?;}Ok(())
}

fn archive_files(bytes:Vec<u8>,entries:&[crate::package_v2::FileInfo])->Result<BTreeMap<String,(String,Vec<u8>)>,String> {
    let mut files=BTreeMap::new();let mut zip=zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(|_|"INVALID_INPUT: archive")?;
    use std::io::Read;
    for file in entries {
        let mut content=Vec::new();zip.by_name(&file.path).map_err(|_|"INVALID_INPUT: archive file")?.take(crate::package_v2::MAX_ENTRY as u64+1).read_to_end(&mut content).map_err(|_|"INVALID_INPUT: archive file")?;
        files.insert(file.path.clone(),(file.media_type.clone(),content));
    }
    Ok(files)
}
