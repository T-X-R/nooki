use super::*;
use std::io::Write;
fn archive(id:&str,permissions:Value)->Vec<u8>{
    let manifest=json!({"formatVersion":2,"id":id,"name":"Task editor","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.36.0","permissions":permissions,"requiredServices":[],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"assets":{}});
    let mut zip=zip::ZipWriter::new(std::io::Cursor::new(vec![]));for(name,text)in[("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(text.as_bytes()).unwrap();}zip.finish().unwrap().into_inner()
}
#[test]
fn module_switch_reports_legacy_access_and_can_disable_it_without_expanding_scope() {
    use crate::capability_runtime::module_access::{whole_module, WorkspaceModule};
    let root = std::env::temp_dir().join(format!("nooki-module-switch-{}", crate::capability_authority::nonce().unwrap()));
    let state = PlatformState::load(root.clone()).unwrap();
    state.activate_archive(&archive("example.editor", json!(["board.read", "documents.read-selected"])), None).unwrap();
    let binding = InvocationBinding { context: state.isolated_context("example.editor", "1.0.0").unwrap(), restored: None, parent: None };
    let choices = |state: &PlatformState| serde_json::to_value(state.module_access().unwrap()).unwrap();
    assert_eq!(choices(&state)["example.editor"], json!([
        {"module": "board", "enabled": true}, {"module": "library", "enabled": true}
    ]));
    assert!(!whole_module(&root, &binding.context, WorkspaceModule::Board).unwrap());
    assert!(!whole_module(&root, &binding.context, WorkspaceModule::Library).unwrap());
    state.set_module_access("example.editor", "1.0.0", WorkspaceModule::Board, false).unwrap();
    assert!(call(&state, &binding, "board.list", &json!({})).is_err());
    assert_eq!(choices(&state)["example.editor"], json!([
        {"module": "board", "enabled": false}, {"module": "library", "enabled": true}
    ]));
    drop(state);
    let state = PlatformState::load(root.clone()).unwrap();
    assert_eq!(choices(&state)["example.editor"][0]["enabled"], false);
    state.set_module_access("example.editor", "1.0.0", WorkspaceModule::Board, true).unwrap();
    assert!(whole_module(&root, &binding.context, WorkspaceModule::Board).unwrap());
    assert!(call(&state, &binding, "board.list", &json!({})).is_ok());
    assert!(!whole_module(&root, &binding.context, WorkspaceModule::Library).unwrap());
    std::fs::remove_dir_all(root).unwrap();
}
#[test]
fn scoped_task_editor_preserves_ownership_versions_and_exact_update_receipts(){
    let root=std::env::temp_dir().join(format!("nooki-task-editor-{}",crate::capability_authority::nonce().unwrap()));let state=PlatformState::load(root.clone()).unwrap();
    for id in ["example.editor","example.peer"]{state.activate_archive(&archive(id,json!(["board.create","board.read","board.update"])),None).unwrap();}
    state.activate_archive(&archive("example.denied",json!([])),None).unwrap();
    let scope=|id|InvocationBinding{context:state.isolated_context(id,"1.0.0").unwrap(),restored:None,parent:None};let owner=scope("example.editor");let peer=scope("example.peer");
    let create=|id:&str,title:&str|{let _lock=crate::task_worker::data_lock(&root).unwrap().unwrap();let mut board=crate::task_goals::load(&root).unwrap();let handle=state.grant_board_creation("main",id,"1.0.0").unwrap();crate::capability_board::create(&root,&mut board,json!({"op":"capability-create","caller":"main","handle":handle,"key":title,"input":{"title":title,"description":"original"}})).unwrap()};
    let own=create("example.editor","Owned");let other=create("example.peer","Foreign");
    assert!(call(&state,&scope("example.denied"),"board.list",&json!({})).is_err());
    assert_eq!(call(&state,&owner,"board.list",&json!({})).unwrap()["items"].as_array().unwrap().len(),1);
    assert!(call(&state,&owner,"board.get",&json!({"item":other})).is_err());
    let select=|request:&str,ops:Value,item:Value|{let ticket=crate::task_selection::begin(&state,"main",json!({"requestId":request,"capabilityId":"example.editor","version":"1.0.0","purpose":"Review a task draft","operations":ops,"limit":1})).unwrap();crate::task_selection::commit(&state,"main",json!({"handle":ticket["handle"],"items":[item]})).unwrap()};
    let read=select("read",json!(["read"]),other.clone());let target=json!({"item":other,"grantId":read["id"]});
    assert_eq!(call(&state,&owner,"board.get",&target).unwrap()["description"],"original");
    let mut input=target.clone();input["patch"]=json!({"title":"Edited"});assert!(call(&state,&owner,"board.update",&json!({"key":"selected","input":input})).is_err());
    let grant=select("edit",json!(["read","update"]),other.clone());assert_eq!(call(&state,&owner,"board.list",&json!({})).unwrap()["items"].as_array().unwrap().iter().find(|item|item["id"]==other["id"]).unwrap()["grantId"],grant["id"]);input["grantId"]=grant["id"].clone();let request=json!({"key":"selected","input":input});
    let updated=call(&state,&owner,"board.update",&request).unwrap();assert_ne!(updated["revision"],other["revision"]);
    assert_eq!(call(&state,&owner,"board.update",&request).unwrap(),updated);
    let mut changed=request.clone();changed["input"]["patch"]["title"]=json!("Different");assert!(call(&state,&owner,"board.update",&changed).unwrap_err().starts_with("CONFLICT"));
    assert!(call(&state,&owner,"board.get",&target).is_err());
    assert_eq!(call(&state,&peer,"board.get",&json!({"item":updated})).unwrap()["title"],"Edited");
    let unchanged=json!({"key":"noop","input":{"item":own,"patch":{"description":"original"}}});assert_eq!(call(&state,&owner,"board.update",&unchanged).unwrap(),own);
    assert!(call(&state,&owner,"board.update",&json!({"key":"status","input":{"item":own,"patch":{"status":"done"}}})).is_err());
    let edit=json!({"key":"own-edit","input":{"item":own,"patch":{"description":"edited notes"}}});
    std::fs::create_dir(root.join("task-board.pending")).unwrap();assert!(call(&state,&owner,"board.update",&edit).is_err());std::fs::remove_dir(root.join("task-board.pending")).unwrap();
    assert_eq!(call(&state,&owner,"board.get",&json!({"item":own})).unwrap()["description"],"original");
    let saved=call(&state,&owner,"board.update",&edit).unwrap();assert_eq!(call(&state,&owner,"board.update",&edit).unwrap(),saved);
    assert!(call(&state,&owner,"board.update",&json!({"key":"stale","input":{"item":own,"patch":{"title":"stale"}}})).unwrap_err().starts_with("CONFLICT"));
    let renewed=select("revoke",json!(["read","update"]),updated.clone());crate::task_selection::revoke(&state,"main",json!({"id":renewed["id"]})).unwrap();
    assert!(call(&state,&owner,"board.get",&json!({"item":updated,"grantId":renewed["id"]})).is_err());
    let mut board=state.read_task_board().unwrap();board["capabilityUpdateReceipts"]=json!({});state.write_task_board(&board).unwrap();assert_eq!(call(&state,&owner,"board.update",&edit).unwrap(),saved);
    let backup=crate::user_data::capture(&root,Default::default(),json!([])).unwrap();crate::user_data::validate(&backup).unwrap();
    state.set_capability_enabled("example.editor",false).unwrap();assert!(call(&state,&owner,"board.list",&json!({})).is_err());assert_eq!(call(&state,&peer,"board.list",&json!({})).unwrap()["items"].as_array().unwrap().len(),1);
    drop(state);let state=PlatformState::load(root.clone()).unwrap();state.set_capability_enabled("example.editor",true).unwrap();let owner=InvocationBinding{context:state.isolated_context("example.editor","1.0.0").unwrap(),restored:None,parent:None};assert_eq!(call(&state,&owner,"board.update",&edit).unwrap(),saved);
    use crate::capability_runtime::module_access::WorkspaceModule;
    assert!(state.set_module_access("example.editor","1.0.0",WorkspaceModule::Library,true).is_err());
    state.set_module_access("example.editor","1.0.0",WorkspaceModule::Board,true).unwrap();
    assert_eq!(call(&state,&owner,"board.list",&json!({})).unwrap()["items"].as_array().unwrap().len(),2);
    assert_eq!(call(&state,&owner,"board.get",&json!({"item":updated})).unwrap()["title"],"Edited");
    state.set_module_access("example.editor","1.0.0",WorkspaceModule::Board,false).unwrap();
    assert!(call(&state,&owner,"board.get",&json!({"item":updated})).is_err());
    std::fs::remove_dir_all(root).unwrap();
}
