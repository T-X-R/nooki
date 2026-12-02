use super::*;
fn archive(id:&str,permissions:Value)->Vec<u8>{
    let manifest=json!({"formatVersion":2,"id":id,"name":"Chat test","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.39.0","permissions":permissions,"requiredServices":["conversations"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"assets":{}});
    let mut zip=zip::ZipWriter::new(std::io::Cursor::new(vec![]));for(name,text)in[("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(text.as_bytes()).unwrap();}zip.finish().unwrap().into_inner()
}
#[test]
fn reviewed_turn_is_independent_idempotent_and_only_shares_its_own_result(){
    let root=std::env::temp_dir().join(format!("nooki-chat-{}",crate::capability_authority::nonce().unwrap()));let state=PlatformState::load(root.clone()).unwrap();
    for id in ["example.chat","example.peer"]{state.activate_archive(&archive(id,json!(["conversations.create","conversations.continue"])),None).unwrap();}
    state.activate_archive(&archive("example.denied",json!([])),None).unwrap();
    let scope=|id|InvocationBinding{context:state.isolated_context(id,"1.0.0").unwrap(),restored:None,parent:None};let owner=scope("example.chat");let peer=scope("example.peer");
    let create=json!({"key":"first","input":{"title":"Notes"}});
    assert!(prepare_create(&state,&scope("example.denied"),&create).is_err());
    let(id,result)=prepare_create(&state,&owner,&create).unwrap();assert!(result.is_none());assert!(state.read_tasks().unwrap().is_empty());
    assert!(prepare_create(&state,&owner,&create).unwrap_err().starts_with("OUTCOME_UNKNOWN"));
    let reference=created(&state,&id,&json!({"id":"codex-synthetic"})).unwrap();assert_eq!(prepare_create(&state,&owner,&create).unwrap().1.unwrap(),reference);
    assert!(prepare_create(&state,&owner,&json!({"key":"first","input":{"title":"Different"}})).unwrap_err().starts_with("CONFLICT"));
    let input=json!({"key":"send","input":{"target":{"kind":"conversation","id":"codex-synthetic"},"message":"Summarize","sources":[]}});
    assert!(begin(&state,&scope("example.denied"),&input).is_err());
    let(review,_)=begin(&state,&owner,&input).unwrap();let review=review.unwrap();assert!(load(&root).unwrap().turns.is_empty());assert!(state.read_tasks().unwrap().is_empty());
    let approved=commit(&state,&review).unwrap();let id=approved["run"]["id"].as_str().unwrap();assert_eq!(approved["run"]["status"],"queued");
    assert_eq!(commit(&state,&review).unwrap(),approved);assert_eq!(begin(&state,&owner,&input).unwrap().1,approved);
    assert!(get(&state,&peer,&json!({"id":id})).is_err());
    let mut different=input.clone();different["input"]["message"]=json!("Changed");assert!(begin(&state,&owner,&different).err().unwrap().starts_with("CONFLICT"));
    let ledger=load(&root).unwrap();let turn=&ledger.turns[id];let mut record=json!({"id":format!("chat-{id}"),"capabilityId":"workbench.conversations","capabilityVersion":"1","ownerKind":"platform","job":"respond","packageContext":id,"input":task_input(id,turn),"status":"running","attempt":1,"checkpoints":{},"result":null,"error":null,"updatedAt":"2026-12-02T00:00:00Z"});
    let mut forged=record.clone();forged["input"]["message"]=json!("Unapproved");assert!(write(&state,id,&[forged]).is_err());
    // Once explicitly accepted, closing/disabling the package does not revoke user-owned work.
    state.set_capability_enabled("example.chat",false).unwrap();write(&state,id,&[record.clone()]).unwrap();assert!(get(&state,&owner,&json!({"id":id})).is_err());
    record["status"]=json!("completed");record["result"]=json!({"threadId":"codex-synthetic","turnId":"turn-only","text":"Reviewed answer"});state.write_tasks(&[record]).unwrap();
    assert_eq!(snapshot(&state,id,turn).unwrap()["result"]["text"],"Reviewed answer");assert!(snapshot(&state,id,turn).unwrap().get("documents").is_none());
    validate_backup(&std::fs::read_to_string(root.join(FILE)).unwrap()).unwrap();std::fs::remove_dir_all(root).unwrap();
}
