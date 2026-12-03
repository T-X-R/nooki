use super::*;
use crate::artifact_store::{self, Input};
pub(crate) struct Transfer { handle: String, key: String, input: Input, data: Vec<u8>, updated: Instant }
pub(crate) struct Read {id:String,grant:String,artifact:artifact_store::Artifact,data:Vec<u8>,updated:Instant}
pub(crate) fn dispatch(state: &PlatformState, runtime: &mut Runtime, installed: &crate::capability_runtime::InstalledCapability, method: &str, input: &Value) -> Result<Value, String> {
  if method.starts_with("artifacts.read") || method == "artifacts.listGrants" {
    if !installed.manifest.permissions.contains(&CapabilityPermission::ArtifactsReadSelected){return Err("PERMISSION_DENIED: artifacts.read-selected permission missing".into());}
    if method == "artifacts.listGrants" {
      if !crate::capability_runtime::module_access::whole_library(state.data_dir(),&runtime.context)? { return services::transfer(runtime,json!([])); }
      let files = artifact_store::list(state.data_dir())?;
      return services::transfer(runtime,json!([{ "id": "module", "artifacts": files }]));
    }
    if runtime.library.artifact_read.as_ref().is_some_and(|read|read.updated.elapsed()>Duration::from_secs(300)){runtime.library.artifact_read=None;}
    let string=|key:&str|input[key].as_str().ok_or_else(||format!("INVALID_INPUT: {key}"));
    if method=="artifacts.read" {
      let grant=string("grantId")?;let id=string("artifactId")?;let revision=string("revision")?;
      let artifact=crate::artifact_access::selected(state.data_dir(),&runtime.context,&runtime.restored,grant,id,revision)?;
      let (_,data)=artifact_store::read(state.data_dir(),id,revision)?;
      let handle=crate::capability_authority::nonce()?;
      let result=json!({"artifact":artifact,"transfer":{"id":handle,"bytes":data.len()}});
      runtime.library.artifact_read=Some(Read{id:handle,grant:grant.into(),artifact,data,updated:Instant::now()});return Ok(result);
    }
    let read=runtime.library.artifact_read.as_mut().filter(|read|input["id"].as_str()==Some(read.id.as_str())).ok_or("PERMISSION_DENIED: artifact read ownership")?;
    if method=="artifacts.readClose"{runtime.library.artifact_read=None;return Ok(Value::Null);}
    crate::artifact_access::selected(state.data_dir(),&runtime.context,&runtime.restored,&read.grant,&read.artifact.reference.artifact_id,&read.artifact.reference.revision)?;
    if method!="artifacts.readChunk"{return Err("UNSUPPORTED_SERVICE: artifact read operation".into());}
    let offset=input["offset"].as_u64().filter(|n|*n<=read.data.len() as u64).ok_or("INVALID_INPUT: artifact offset")? as usize;
    read.updated=Instant::now();return Ok(json!({"hex":encode(&read.data[offset..read.data.len().min(offset+CHUNK_BYTES)])}));
  }
  if !installed.manifest.permissions.contains(&CapabilityPermission::ArtifactsPublish) { return Err("PERMISSION_DENIED: artifacts.publish permission missing".into()); }
  if runtime.artifact.as_ref().is_some_and(|write| write.updated.elapsed() > Duration::from_secs(300)) { runtime.artifact = None; }
  if method == "artifacts.begin" {
    #[derive(Deserialize)] #[serde(deny_unknown_fields)] struct Begin { key: String, metadata: Input }
    let mut next: Begin = serde_json::from_value(input.clone()).map_err(|_| "INVALID_INPUT: artifact publication")?;
    artifact_store::validate_metadata(&next.metadata)?;
    if let Some(editor)=&next.metadata.editor {page::validate_editor(installed,editor)?;}
    if next.key.is_empty() || next.key.len() > 128 { return Err("INVALID_INPUT: artifact idempotency key".into()); }
    next.metadata.sha256.clear();
    if runtime.artifact.is_some() { return Err("RESOURCE_BUSY: finish the current artifact transfer".into()); }
    let handle = crate::capability_authority::nonce()?;
    runtime.artifact = Some(Transfer { handle: handle.clone(), key: next.key, input: next.metadata, data: Vec::new(), updated: Instant::now() });
    return Ok(json!({"status":"writing","handle":handle}));
  }
  let write = runtime.artifact.as_mut().filter(|write| input["handle"].as_str() == Some(write.handle.as_str())).ok_or("PERMISSION_DENIED: artifact transfer ownership")?;
  write.updated = Instant::now();
  match method {
    "artifacts.chunk" => {
      if input["offset"].as_u64() != Some(write.data.len() as u64) { return Err("CONFLICT: artifact offset changed".into()); }
      let chunk = decode(input["hex"].as_str().ok_or("INVALID_INPUT: artifact chunk")?)?;
      if write.data.len() + chunk.len() > write.input.bytes { return Err("RESOURCE_LIMIT: artifact exceeds declared size".into()); }
      write.data.extend(chunk); Ok(Value::Null)
    },
    "artifacts.commit" => {
      write.input.sha256 = artifact_store::digest(&write.data);
      let reference = artifact_store::commit(state.data_dir(), &runtime.context, &runtime.restored, &write.key, &write.input, &write.data)?;
      Ok(serde_json::to_value(reference).map_err(|e| e.to_string())?)
    },
    "artifacts.abort" => { runtime.artifact = None; Ok(Value::Null) },
    _ => Err("UNSUPPORTED_SERVICE: artifact operation".into()),
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn binary_transfers_publish_once_and_survive_producer_removal() {
    use std::io::Write;
    let _serial=super::super::tests::SERIAL.lock().unwrap();
    let root=std::env::temp_dir().join(format!("nooki-artifact-{}",crate::capability_authority::nonce().unwrap()));
    let state=PlatformState::load(root.clone()).unwrap();let runtimes=Runtimes::default();
    for (id,label,permission) in [("example.writer","a",true),("example.peer","b",true),("example.denied","c",false)] {
      let manifest=json!({"formatVersion":2,"id":id,"name":"Binary tools","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.26.0","permissions":if permission{vec!["artifacts.publish"]}else{vec![]},"requiredServices":[],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"assets":{}});
      let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
      for (path,bytes) in [("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into())] {zip.start_file(path,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(bytes.as_bytes()).unwrap();}
      state.activate_archive(&zip.finish().unwrap().into_inner(),None).unwrap();super::super::tests::register(&runtimes,&state,id,label);
    }
    let call=|label:&str,method:&str,input:Value|runtimes.dispatch(&state,label,&serde_json::to_vec(&json!({"method":method,"input":input})).unwrap());
    let bytes=(0..40001).map(|n|(n%256)as u8).collect::<Vec<_>>();
    let metadata=json!({"title":"Original bytes","fileName":"original.wav","mediaType":"audio/wav","bytes":bytes.len()});
    assert!(call("c","artifacts.begin",json!({"key":"one","metadata":metadata})).unwrap_err().starts_with("PERMISSION_DENIED"));
    let begin=||call("a","artifacts.begin",json!({"key":"one","metadata":metadata})).unwrap()["handle"].as_str().unwrap().to_owned();
    let handle=begin();assert!(call("b","artifacts.commit",json!({"handle":handle})).is_err());
    assert!(call("a","artifacts.commit",json!({"handle":handle})).is_err());assert!(artifact_store::list(&root).unwrap().is_empty());
    call("a","artifacts.abort",json!({"handle":handle})).unwrap();
    let handle=begin();
    for (n,chunk) in bytes.chunks(CHUNK_BYTES).enumerate(){call("a","artifacts.chunk",json!({"handle":handle,"offset":n*CHUNK_BYTES,"hex":chunk.iter().map(|b|format!("{b:02x}")).collect::<String>()})).unwrap();}
    let reference=call("a","artifacts.commit",json!({"handle":handle})).unwrap();
    assert_eq!(call("a","artifacts.commit",json!({"handle":handle})).unwrap(),reference);
    call("a","artifacts.abort",json!({"handle":handle})).unwrap();
    let handle=begin();
    for (n,chunk) in bytes.chunks(CHUNK_BYTES).enumerate(){call("a","artifacts.chunk",json!({"handle":handle,"offset":n*CHUNK_BYTES,"hex":chunk.iter().map(|b|format!("{b:02x}")).collect::<String>()})).unwrap();}
    assert_eq!(call("a","artifacts.commit",json!({"handle":handle})).unwrap(),reference);
    assert_eq!(artifact_store::list(&root).unwrap().len(),1);
    call("a","artifacts.abort",json!({"handle":handle})).unwrap();
    let handle=begin();let different=vec![0;bytes.len()];
    for (n,chunk) in different.chunks(CHUNK_BYTES).enumerate(){call("a","artifacts.chunk",json!({"handle":handle,"offset":n*CHUNK_BYTES,"hex":chunk.iter().map(|b|format!("{b:02x}")).collect::<String>()})).unwrap();}
    assert!(call("a","artifacts.commit",json!({"handle":handle})).unwrap_err().starts_with("CONFLICT"));
    state.uninstall_capability("example.writer").unwrap();
    assert!(call("a","artifacts.commit",json!({"handle":handle})).is_err());
    let (_,read)=artifact_store::read(&root,reference["artifactId"].as_str().unwrap(),reference["revision"].as_str().unwrap()).unwrap();assert_eq!(read,bytes);
    let exported=root.join("exported.wav");std::fs::write(&exported,&read).unwrap();assert_eq!(std::fs::read(exported).unwrap(),bytes);
    let backup=crate::user_data::capture(&root,BTreeMap::new(),json!([])).unwrap();assert_eq!(backup.files.keys().filter(|path|path.starts_with("artifact-library/")).count(),2);
    std::fs::remove_dir_all(root).unwrap();
  }
  #[tokio::test]
  async fn selected_artifact_reads_are_recipient_revision_scoped_and_revocable() {
    use std::io::Write;
    let _serial=super::super::tests::SERIAL.lock().unwrap();
    let root=std::env::temp_dir().join(format!("nooki-artifact-selection-{}",crate::capability_authority::nonce().unwrap()));
    let state=PlatformState::load(root.clone()).unwrap();let runtimes=Runtimes::default();
    for (id,label) in [("example.writer","a"),("example.reader","b"),("example.peer","c")] {
      let manifest=json!({"formatVersion":2,"id":id,"name":"Selected files","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.28.0","permissions":if label=="a"{vec!["artifacts.publish"]}else{vec!["artifacts.read-selected"]},"requiredServices":["library","artifacts"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"assets":{}});
      let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
      for (path,bytes) in [("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into())] {zip.start_file(path,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(bytes.as_bytes()).unwrap();}
      state.activate_archive(&zip.finish().unwrap().into_inner(),None).unwrap();super::super::tests::register(&runtimes,&state,id,label);
    }
    let call=|label:&str,method:&str,input:Value|runtimes.dispatch(&state,label,&serde_json::to_vec(&json!({"method":method,"input":input})).unwrap());
    assert!(runtimes.dispatch(&state,"b",&serde_json::to_vec(&json!({"method":"artifacts.begin","input":{}})).unwrap()).unwrap_err().starts_with("PERMISSION_DENIED"));
    let data=(0..40001).map(|n|(n%256)as u8).collect::<Vec<_>>();
    let begin=call("a","artifacts.begin",json!({"key":"file","metadata":{"title":"Retained source","fileName":"source.wav","mediaType":"audio/wav","bytes":data.len()}})).unwrap();
    for (n,chunk) in data.chunks(CHUNK_BYTES).enumerate(){call("a","artifacts.chunk",json!({"handle":begin["handle"],"offset":n*CHUNK_BYTES,"hex":encode(chunk)})).unwrap();}
    let reference=call("a","artifacts.commit",begin).unwrap();
    state.uninstall_capability("example.writer").unwrap();
    assert!(call("b","artifacts.read",json!({"artifactId":reference["artifactId"],"revision":reference["revision"],"grantId":"0".repeat(64)})).is_err());
    let request=call("b","library.begin",json!({"purpose":"Reuse retained sound","kinds":["artifact"],"mediaTypes":["audio/wav"],"limit":1})).unwrap();
    let request_id=request["requestId"].as_str().unwrap();let ids=vec![reference["artifactId"].as_str().unwrap().to_owned()];
    assert!(library::confirm(&runtimes,&state,"peer","b",request_id,ids.clone()).is_err());
    let grant=library::confirm(&runtimes,&state,"main","b",request_id,ids.clone()).unwrap();
    assert_eq!(library::confirm(&runtimes,&state,"main","b",request_id,ids).unwrap(),grant);
    assert_eq!(call("b","library.result",request).unwrap()["status"],"selected");
    let input=json!({"grantId":grant["id"],"artifactId":reference["artifactId"],"revision":reference["revision"]});
    assert!(call("c","artifacts.read",input.clone()).is_err());
    let mut wrong=input.clone();wrong["revision"]=json!("0".repeat(64));assert!(call("b","artifacts.read",wrong).is_err());
    let mut wrong=input.clone();wrong["artifactId"]=json!("0".repeat(64));assert!(call("b","artifacts.read",wrong).is_err());
    let read=call("b","artifacts.read",input.clone()).unwrap();let handle=read["transfer"]["id"].clone();
    assert!(call("c","artifacts.readChunk",json!({"id":handle,"offset":0})).is_err());
    let mut captured=Vec::new();
    for offset in (0..data.len()).step_by(CHUNK_BYTES){captured.extend(decode(call("b","artifacts.readChunk",json!({"id":handle,"offset":offset})).unwrap()["hex"].as_str().unwrap()).unwrap());}
    assert_eq!(captured,data);
    crate::artifact_access::revoke(&root,grant["id"].as_str().unwrap()).unwrap();
    assert!(call("b","artifacts.readChunk",json!({"id":handle,"offset":0})).is_err());
    assert!(call("b","artifacts.read",input).is_err());
    use crate::capability_runtime::module_access::WorkspaceModule;
    state.set_module_access("example.reader","1.0.0",WorkspaceModule::Library,true).unwrap();
    let transfer = call("b","artifacts.listGrants",json!({})).unwrap();
    let chunk = services::dispatch(&state,&runtimes,&crate::capability_agent_host::AgentHost::default(),None,"b",services::Request { method:"services.read".into(), input:json!({"id":transfer["id"],"offset":0}) }).await.unwrap();
    let listing: Value = serde_json::from_slice(&decode(chunk["hex"].as_str().unwrap()).unwrap()).unwrap();
    assert_eq!(listing[0]["artifacts"][0]["reference"], reference);
    let module_input = json!({"grantId":listing[0]["id"],"artifactId":reference["artifactId"],"revision":reference["revision"]});
    let reading = call("b","artifacts.read",module_input.clone()).unwrap();
    assert!(call("c","artifacts.read",module_input).is_err());
    state.set_module_access("example.reader","1.0.0",WorkspaceModule::Library,false).unwrap();
    assert!(call("b","artifacts.readChunk",json!({"id":reading["transfer"]["id"],"offset":0})).is_err());
    assert_eq!(artifact_store::read(&root,reference["artifactId"].as_str().unwrap(),reference["revision"].as_str().unwrap()).unwrap().1,data);
    std::fs::remove_dir_all(root).unwrap();
  }

}
