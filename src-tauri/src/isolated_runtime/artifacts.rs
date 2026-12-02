use super::*;
use crate::artifact_store::{self, Input};
pub(crate) struct Transfer { handle: String, key: String, input: Input, data: Vec<u8>, updated: Instant }
pub(crate) fn dispatch(state: &PlatformState, runtime: &mut Runtime, installed: &crate::capability_runtime::InstalledCapability, method: &str, input: &Value) -> Result<Value, String> {
  if !installed.manifest.permissions.contains(&CapabilityPermission::ArtifactsPublish) { return Err("PERMISSION_DENIED: artifacts.publish permission missing".into()); }
  if runtime.artifact.as_ref().is_some_and(|write| write.updated.elapsed() > Duration::from_secs(300)) { runtime.artifact = None; }
  if method == "artifacts.begin" {
    #[derive(Deserialize)] #[serde(deny_unknown_fields)] struct Begin { key: String, metadata: Input }
    let mut next: Begin = serde_json::from_value(input.clone()).map_err(|_| "INVALID_INPUT: artifact publication")?;
    artifact_store::validate_metadata(&next.metadata)?;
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
}
