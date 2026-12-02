//! Native identities and effects for format-2 runtimes. No package-supplied owner or native command.
mod storage;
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
    write:Option<Write>,fault:Option<String>,ready:bool,last_seen:Instant,
}
#[derive(Default)]
pub struct Runtimes(Mutex<BTreeMap<String,Runtime>>);
impl Runtimes {
    pub(crate) fn dispatch(&self,state:&PlatformState,label:&str,bytes:&[u8])->Result<Value,String> {
        if bytes.len()>WIRE_BYTES {return Err("RESOURCE_LIMIT: request exceeds 64 KiB".into());}
        #[derive(Deserialize)] #[serde(deny_unknown_fields)] struct Request {method:String,#[serde(default)]input:Value}
        let request:Request=serde_json::from_slice(bytes).map_err(|_|"INVALID_INPUT: invalid runtime request")?;
        let mut runtimes=self.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtime state")?;
        let runtime=runtimes.get_mut(label).ok_or("PERMISSION_DENIED: runtime removed")?;
        runtime.last_seen=Instant::now();
        let _restore=crate::library_management::fence(state.data_dir())?;
        let _data=crate::library_management::DATA_LOCK.lock().map_err(|_|"RESOURCE_UNAVAILABLE: data")?;
        crate::user_data::ensure_restore_complete(state.data_dir())?;
        if crate::user_data::restored_id(state.data_dir())?!=runtime.restored {return Err("PERMISSION_DENIED: data was restored; reopen the page".into());}
        state.with_isolated_context(&runtime.context,|installed| {
            if request.method.starts_with("storage.") && !installed.manifest.permissions.contains(&CapabilityPermission::Storage) {return Err("PERMISSION_DENIED: storage permission missing".into());}
            let input=&request.input;
            let key=||input["key"].as_str().filter(|key|!key.is_empty()&&key.len()<=256).ok_or("INVALID_INPUT: storage key".to_string());
            let owner=&runtime.context.capability_id;let root=state.data_dir();
            match request.method.as_str() {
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
        })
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
pub async fn isolated_page_open(view:tauri::Webview,app:tauri::AppHandle,id:String,version:String,page:String,bounds:Bounds,environment:Environment)->Result<String,String> {
    controller(&view)?;availability()?;bounds.validate()?;let environment=environment.value()?;
    let state=app.state::<PlatformState>();let context=state.isolated_context(&id,&version)?;
    let bytes=state.isolated_archive(&context)?;let inspected=crate::package_v2::inspect(&bytes)?;
    let entry=inspected.manifest["entries"]["pages"].get(&page).ok_or("INVALID_INPUT: undeclared page")?;
    if let Some(schema)=entry.get("parametersSchema") {
        let validator=jsonschema::options().with_draft(jsonschema::Draft::Draft202012).offline().build(schema).map_err(|_|"INVALID_INPUT: page parameter schema")?;
        if !validator.is_valid(&json!({})) {return Err("INVALID_INPUT: this page requires parameters; parameterized navigation is not available yet".into());}
    }
    let mut files=BTreeMap::new();let mut zip=zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(|_|"INVALID_INPUT: archive")?;
    use std::io::Read;
    for file in &inspected.files {
        let mut content=Vec::new();zip.by_name(&file.path).map_err(|_|"INVALID_INPUT: archive file")?.take(crate::package_v2::MAX_ENTRY as u64+1).read_to_end(&mut content).map_err(|_|"INVALID_INPUT: archive file")?;
        files.insert(file.path.clone(),(file.media_type.clone(),content));
    }
    let label=format!("capability-{}",crate::capability_authority::nonce()?);
    let runtime=Runtime{context,restored:crate::user_data::restored_id(state.data_dir())?,environment,files,entry:entry["entry"].as_str().unwrap().into(),write:None,fault:None,ready:false,last_seen:Instant::now()};
    let styles=entry["styles"].as_str().map(str::to_owned);
    {
        let runtimes=app.state::<Runtimes>();let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
        if all.len()>=4 || all.values().any(|r|r.context.capability_id==id) {return Err("RESOURCE_BUSY: close the existing capability page".into());}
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
    app.state::<PlatformState>().with_isolated_context(&runtime.context,|_|Ok(json!({"ready":runtime.ready,"fault":runtime.fault,"unresponsive":runtime.last_seen.elapsed()>Duration::from_secs(5)})))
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
    app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.remove(&label);
    #[cfg(target_os="macos")] {
        let (sender,receiver)=tokio::sync::oneshot::channel();let handle=app.clone();
        app.run_on_main_thread(move||{let _=sender.send(macos::close(&handle,&label));}).map_err(|e|e.to_string())?;
        receiver.await.map_err(|_|"RESOURCE_UNAVAILABLE: stop acknowledgement missing")?
    }
    #[cfg(not(target_os="macos"))] {Ok(())}
}
fn stop(app:&tauri::AppHandle,label:&str)->Result<(),String> {
    app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.remove(label);
    #[cfg(target_os="macos")] {let label=label.to_owned();let handle=app.clone();app.run_on_main_thread(move||{let _=macos::close(&handle,&label);}).map_err(|e|e.to_string())?;}
    Ok(())
}
pub fn stop_package(app:&tauri::AppHandle,id:&str)->Result<(),String> {
    let labels=app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.iter().filter(|(_,r)|r.context.capability_id==id).map(|(label,_)|label.clone()).collect::<Vec<_>>();
    for label in labels {stop(app,&label)?;}Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write as IoWrite;
    fn archive(id:&str,permission:bool)->Vec<u8> {
        let manifest=json!({"formatVersion":2,"id":id,"name":"Synthetic page","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.19.0","permissions":if permission{vec!["storage"]}else{vec![]},"requiredServices":["environment"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"assets":{}});
        let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        for (path,bytes) in [("manifest.json",manifest.to_string()),("main.js","export function mount() {}".into())] {zip.start_file(path,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(bytes.as_bytes()).unwrap();}
        zip.finish().unwrap().into_inner()
    }
    fn register(runtimes:&Runtimes,state:&PlatformState,id:&str,label:&str) {
        let context=state.isolated_context(id,"1.0.0").unwrap();
        runtimes.0.lock().unwrap().insert(label.into(),Runtime{context,restored:crate::user_data::restored_id(state.data_dir()).unwrap(),environment:json!({"language":"en","locale":"en-US","theme":"light"}),files:BTreeMap::new(),entry:"main.js".into(),write:None,fault:None,ready:false,last_seen:Instant::now()});
    }
    #[test]
    fn native_caller_storage_and_revocation_form_one_persistent_path() {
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
    fn chunks_and_bounds_reject_overflow_before_allocating_or_positioning() {
        assert!(decode(&"ff".repeat(CHUNK_BYTES+1)).is_err());assert!(decode("zz").is_err());
        assert!(Bounds{x:f64::NAN,y:0.0,width:500.0,height:500.0}.validate().is_err());
        assert!(Bounds{x:0.0,y:0.0,width:0.0,height:500.0}.validate().is_err());
    }
}

pub fn stop_all(app:&tauri::AppHandle)->Result<(),String> {
    let labels=app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.keys().cloned().collect::<Vec<_>>();
    for label in labels {stop(app,&label)?;}Ok(())
}
