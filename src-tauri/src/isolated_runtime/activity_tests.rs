use super::*;
use std::io::Write;
fn archive(id:&str,permissions:Vec<&str>)->Vec<u8>{
    let manifest=json!({"formatVersion":2,"id":id,"name":"Activity notes","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.34.0","permissions":permissions,"requiredServices":[],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"assets":{}});
    let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));for(name,content)in[("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(content.as_bytes()).unwrap();}zip.finish().unwrap().into_inner()
}
#[test]
fn activity_notes_keep_provenance_repair_publication_and_list_only_owned_grants_and_facts(){
    let _serial=super::tests::SERIAL.lock().unwrap();let root=std::env::temp_dir().join(format!("nooki-activity-{}",crate::capability_authority::nonce().unwrap()));let state=PlatformState::load(root.clone()).unwrap();
    for id in ["example.notes","example.peer"]{state.activate_archive(&archive(id,vec!["documents.publish","documents.read-selected","activity.read","activity.write"]),None).unwrap();}
    state.activate_archive(&archive("example.denied",vec![]),None).unwrap();let runtimes=Runtimes::default();for(id,label)in[("example.notes","notes"),("example.peer","peer"),("example.denied","denied")]{super::tests::register(&runtimes,&state,id,label);}
    let call=|label,method,input|runtimes.dispatch(&state,label,&serde_json::to_vec(&json!({"method":method,"input":input})).unwrap());
    let read_transfer=|label:&str,transfer:Value|->Value{let host=crate::capability_agent_host::AgentHost::default();let mut bytes=Vec::new();for offset in (0..transfer["bytes"].as_u64().unwrap() as usize).step_by(CHUNK_BYTES){let value=tauri::async_runtime::block_on(services::dispatch(&state,&runtimes,&host,None,label,services::Request{method:"services.read".into(),input:json!({"id":transfer["id"],"offset":offset})})).unwrap();bytes.extend(decode(value["hex"].as_str().unwrap()).unwrap());}serde_json::from_slice(&bytes).unwrap()};
    let event=json!({"type":"notes.saved","title":"Saved notes","key":"same"});
    assert!(call("denied","activity.write",event.clone()).is_err());assert!(call("notes","activity.write",json!({"source":"example.peer","type":"fake","title":"Fake"})).is_err());
    call("notes","activity.write",event.clone()).unwrap();call("notes","activity.write",event).unwrap();
    assert_eq!(crate::activity_store::read(&root).unwrap().len(),1);
    assert_eq!(read_transfer("peer",call("peer","activity.list",json!({})).unwrap())["events"],json!([]));
    assert_eq!(read_transfer("notes",call("notes","activity.list",json!({})).unwrap())["events"][0]["source"],"example.notes");
    let publish=||->Result<(),String>{call("notes","documents.publishBegin",json!({"key":"notes","title":"Notes","collectionKey":"notes","collectionName":"Notes","documentDate":"2026-12-02","bytes":5,"activity":{"type":"notes.published","title":"Published notes"}}))?;call("notes","documents.publishChunk",json!({"offset":0,"hex":encode(b"Notes")}))?;call("notes","documents.publishCommit",Value::Null)?;Ok(())};
    // A failed second effect must not falsely acknowledge success; the same publication repairs it.
    let previous=std::fs::read(root.join("activity-events.json")).unwrap();std::fs::remove_file(root.join("activity-events.json")).unwrap();std::fs::create_dir(root.join("activity-events.json")).unwrap();assert!(publish().is_err());
    let documents=crate::document_library::list_documents(&root).unwrap();assert_eq!(documents.len(),1);
    std::fs::remove_dir(root.join("activity-events.json")).unwrap();std::fs::write(root.join("activity-events.json"),previous).unwrap();publish().unwrap();publish().unwrap();
    assert_eq!(crate::activity_store::read(&root).unwrap().len(),2);assert_eq!(crate::document_library::list_documents(&root).unwrap().len(),1);
    let request=call("peer","library.begin",json!({"purpose":"Read notes","kinds":["document"]})).unwrap();let grant=library::confirm(&runtimes,&state,"main","peer",request["requestId"].as_str().unwrap(),vec![documents[0].id.clone()]).unwrap();
    assert_eq!(read_transfer("peer",call("peer","documents.listGrants",Value::Null).unwrap())[0]["id"],grant["id"]);
    assert_eq!(read_transfer("notes",call("notes","documents.listGrants",Value::Null).unwrap()),json!([]));
    let reference=grant["documents"][0]["reference"].clone();call("peer","activity.write",json!({"type":"notes.selected","title":"Selected notes","key":"selected","target":reference})).unwrap();
    crate::document_grants::revoke(&root,grant["id"].as_str().unwrap()).unwrap();assert_eq!(read_transfer("peer",call("peer","documents.listGrants",Value::Null).unwrap()),json!([]));
    assert!(call("peer","activity.write",json!({"type":"notes.selected","title":"Selected notes","target":reference})).is_err());
    let legacy=json!({"id":"legacy","source":"example.notes","type":"old","title":"Old fact","occurredAt":"2026-01-01"});crate::activity_store::import(&root,vec![legacy.clone()]).unwrap();crate::activity_store::import(&root,vec![legacy]).unwrap();assert_eq!(crate::activity_store::read(&root).unwrap().len(),4);
    let backup=crate::user_data::capture(&root,BTreeMap::new(),json!([])).unwrap();assert!(backup.files.contains_key("activity-events.json"));
    state.set_capability_enabled("example.notes",false).unwrap();assert!(call("notes","activity.list",json!({})).is_err());state.uninstall_capability("example.notes").unwrap();assert_eq!(crate::activity_store::read(&root).unwrap().len(),4);std::fs::remove_dir_all(root).unwrap();
}
