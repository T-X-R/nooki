//! Reviewed conversation sends become independent Host work. Packages receive only their turn.
use crate::{capability_authority::{InvocationBinding,InvocationContext},capability_runtime::{CapabilityPermission,PlatformState},conversation_host::ConversationHost,document_grants::{DocumentReference,SelectedDocument}};
use serde::{Deserialize,Serialize};
use serde_json::{json,Value};
use sha2::{Digest,Sha256};
use std::{collections::BTreeMap,io::{Read,Write},path::Path};
const FILE:&str="capability-conversations.json";
const MAX_BYTES:usize=12_000_000;
#[derive(Clone,Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields)]
pub(crate) struct Input {pub target:Target,pub message:String,#[serde(default)]pub sources:Vec<DocumentReference>}
#[derive(Clone,Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields)]
pub(crate) struct Target {pub kind:String,pub id:String}
#[derive(Clone)]
pub(crate) struct Review {pub scope:InvocationBinding,id:String,input:Input,documents:Vec<SelectedDocument>}
#[derive(Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Creation {context:InvocationContext,restored:Option<String>,title:String,reference:Option<Value>}
#[derive(Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Turn {context:InvocationContext,restored:Option<String>,input:Input,documents:Vec<SelectedDocument>,approved_at:String,dispatch_error:Option<String>}
#[derive(Default,Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
struct Ledger {creations:BTreeMap<String,Creation>,turns:BTreeMap<String,Turn>}
fn hash(value:&impl Serialize)->Result<String,String>{Ok(format!("{:x}",Sha256::digest(serde_json::to_vec(value).map_err(|e|e.to_string())?)))}
fn fields(value:&Value,names:&[&str])->Result<(),String>{if value.as_object().is_none_or(|o|o.keys().any(|k|!names.contains(&k.as_str()))){return Err("INVALID_INPUT: conversation fields".into());}Ok(())}
fn identity(scope:&InvocationBinding,method:&str,input:&Value)->Result<String,String>{
    fields(input,&["input","key"])?;
    let key=input["key"].as_str().filter(|s|!s.is_empty()&&s.len()<=128&&!s.chars().any(char::is_control)).ok_or("INVALID_INPUT: conversation key")?;
    hash(&(&scope.context,&scope.restored,method,key))
}
fn decode(bytes:&[u8])->Result<Ledger,String>{
    if bytes.len()>MAX_BYTES{return Err("RESOURCE_LIMIT: conversation receipts exceed 12 MB".into());}
    let ledger:Ledger=serde_json::from_slice(bytes).map_err(|_|"RESOURCE_UNAVAILABLE: invalid conversation receipts")?;
    if ledger.creations.len()+ledger.turns.len()>1024{return Err("RESOURCE_LIMIT: conversation receipt capacity".into());}
    for id in ledger.creations.keys().chain(ledger.turns.keys()){if id.len()!=64||!id.bytes().all(|b|b.is_ascii_hexdigit()){return Err("INVALID_INPUT: conversation receipt identity".into());}}
    for turn in ledger.turns.values(){validate_input(&turn.input)?;if turn.documents.len()!=turn.input.sources.len()||turn.documents.iter().zip(&turn.input.sources).any(|(d,r)|&d.reference!=r||d.content.is_none()) {return Err("INVALID_INPUT: conversation source receipt".into());}}
    Ok(ledger)
}
pub(crate) fn validate_backup(content:&str)->Result<(),String>{decode(content.as_bytes()).map(|_|())}
fn load(root:&Path)->Result<Ledger,String>{
    match std::fs::File::open(root.join(FILE)){Ok(file)=>{let mut bytes=Vec::new();file.take((MAX_BYTES+1)as u64).read_to_end(&mut bytes).map_err(|e|e.to_string())?;decode(&bytes)},Err(e)if e.kind()==std::io::ErrorKind::NotFound=>Ok(Ledger::default()),Err(e)=>Err(e.to_string())}
}
fn save(root:&Path,ledger:&Ledger)->Result<(),String>{
    let bytes=serde_json::to_vec(ledger).map_err(|e|e.to_string())?;decode(&bytes)?;
    let path=root.join("capability-conversations.pending");let mut file=std::fs::File::create(&path).map_err(|e|e.to_string())?;
    file.write_all(&bytes).and_then(|_|file.sync_all()).map_err(|e|e.to_string())?;
    std::fs::rename(path,root.join(FILE)).and_then(|_|std::fs::File::open(root)?.sync_all()).map_err(|_|"OUTCOME_UNKNOWN: conversation receipt durability uncertain".into())
}
fn scoped<T>(state:&PlatformState,scope:&InvocationBinding,permission:CapabilityPermission,action:impl FnOnce(&mut Ledger)->Result<T,String>)->Result<T,String>{
    let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;
    state.with_isolated_context(&scope.context,|installed|{crate::user_data::ensure_restore_complete(root)?;scope.check(root,&scope.context)?;
        if !installed.manifest.permissions.contains(&permission){return Err("PERMISSION_DENIED: conversation permission missing".into());}action(&mut load(root)?)})
}
fn validate_input(input:&Input)->Result<(),String>{
    if input.target.kind!="conversation"||!crate::conversation_handoffs::input_valid(&crate::conversation_handoffs::ApprovedDraft{title:"Chat".into(),text:input.message.clone(),sources:input.sources.clone(),target:crate::conversation_handoffs::Target::Conversation{id:input.target.id.clone()}}){return Err("INVALID_INPUT: conversation target, message or sources".into());}Ok(())
}
// Persist before thread/start. An uncertain remote creation is never repeated automatically.
pub(crate) fn prepare_create(state:&PlatformState,scope:&InvocationBinding,input:&Value)->Result<(String,Option<Value>),String>{
    let id=identity(scope,"create",input)?;fields(&input["input"],&["title"])?;
    let title=input["input"]["title"].as_str().filter(|s|!s.trim().is_empty()&&s.chars().count()<=120&&!s.chars().any(char::is_control)).ok_or("INVALID_INPUT: conversation title")?;
    scoped(state,scope,CapabilityPermission::ConversationsCreate,|ledger|{
        if let Some(old)=ledger.creations.get(&id){if old.title!=title{return Err("CONFLICT: conversation key reused with another title".into());}
            return old.reference.clone().map(|reference|(id.clone(),Some(reference))).ok_or("OUTCOME_UNKNOWN: creation was submitted; check Host chats before choosing a new key".into());}
        ledger.creations.insert(id.clone(),Creation{context:scope.context.clone(),restored:scope.restored.clone(),title:title.into(),reference:None});save(state.data_dir(),ledger)?;Ok((id,None))
    })
}
pub(crate) fn created(state:&PlatformState,id:&str,thread:&Value)->Result<Value,String>{
    let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;crate::user_data::ensure_restore_complete(root)?;
    let mut ledger=load(root)?;let record=ledger.creations.get_mut(id).ok_or("OUTCOME_UNKNOWN: creation receipt missing")?;
    if record.restored!=crate::user_data::restored_id(root)?{return Err("OUTCOME_UNKNOWN: user data restored during creation".into());}
    let thread_id=thread["id"].as_str().filter(|s|!s.is_empty()&&s.len()<=256).ok_or("OUTCOME_UNKNOWN: Codex did not return a conversation identity")?;
    let reference=json!({"kind":"conversation","id":thread_id,"title":record.title});record.reference=Some(reference.clone());save(root,&ledger)?;Ok(reference)
}
fn snapshot(state:&PlatformState,id:&str,turn:&Turn)->Result<Value,String>{
    let task=state.read_tasks()?.into_iter().find(|r|r["id"]==format!("chat-{id}"));
    let status=task.as_ref().map(|r|r["status"].clone()).unwrap_or(json!(if turn.dispatch_error.is_some(){"failed"}else{"queued"}));
    let result=task.as_ref().filter(|r|r["status"]=="completed").map(|r|r["result"].clone());
    Ok(crate::capability_runtime::revisioned_snapshot(json!({"id":id,"target":turn.input.target,"status":status,"updatedAt":task.as_ref().map(|r|r["updatedAt"].clone()).unwrap_or(json!(turn.approved_at)),"result":result,"error":task.as_ref().map(|r|r["error"].clone()).unwrap_or(json!(turn.dispatch_error))})))
}
pub(crate) fn begin(state:&PlatformState,scope:&InvocationBinding,input:&Value)->Result<(Option<Review>,Value),String>{
    let id=identity(scope,"continue",input)?;let proposal:Input=serde_json::from_value(input["input"].clone()).map_err(|_|"INVALID_INPUT: conversation input")?;validate_input(&proposal)?;
    scoped(state,scope,CapabilityPermission::ConversationsContinue,|ledger|{
        if let Some(old)=ledger.turns.get(&id){if old.input!=proposal{return Err("CONFLICT: conversation key reused with another message".into());}return Ok((None,json!({"status":"started","run":snapshot(state,&id,old)?})));}
        let documents=crate::document_grants::task_documents(state.data_dir(),&scope.context,&proposal.sources)?;
        if documents.iter().map(|d|d.content.as_ref().map_or(0,String::len)).sum::<usize>()+proposal.message.len()>90_000{return Err("RESOURCE_LIMIT: conversation input exceeds 90 KB".into());}
        Ok((Some(Review{scope:scope.clone(),id,input:proposal.clone(),documents}),serde_json::to_value(&proposal).unwrap()))
    })
}
pub(crate) async fn target(state:&PlatformState,bridge:&ConversationHost,review:&Review)->Result<Value,String>{
    let id=&review.input.target.id;
    if bridge.owns(id)?||crate::task_goals::conversation_card(state.data_dir(),id)?.is_some(){return Err("PERMISSION_DENIED: select an ordinary Codex conversation".into());}
    let thread=bridge.read(id,None).await?;
    if thread["id"]!=*id||thread["archived"]==true{return Err("CONFLICT: conversation unavailable".into());}
    Ok(json!({"id":id,"title":thread["name"].as_str().filter(|s|!s.trim().is_empty()).or_else(||thread["preview"].as_str()).unwrap_or(id).chars().take(120).collect::<String>()}))
}
pub(crate) fn commit(state:&PlatformState,review:&Review)->Result<Value,String>{
    scoped(state,&review.scope,CapabilityPermission::ConversationsContinue,|ledger|{
        if let Some(old)=ledger.turns.get(&review.id){if old.input!=review.input{return Err("CONFLICT: conversation intent changed".into());}return Ok(json!({"status":"started","run":snapshot(state,&review.id,old)?}));}
        crate::document_grants::task_documents(state.data_dir(),&review.scope.context,&review.input.sources)?;
        let turn=Turn{context:review.scope.context.clone(),restored:review.scope.restored.clone(),input:review.input.clone(),documents:review.documents.clone(),approved_at:chrono::Utc::now().to_rfc3339(),dispatch_error:None};
        let result=json!({"status":"started","run":snapshot(state,&review.id,&turn)?});ledger.turns.insert(review.id.clone(),turn);save(state.data_dir(),ledger)?;Ok(result)
    })
}
pub(crate) fn get(state:&PlatformState,scope:&InvocationBinding,input:&Value)->Result<Value,String>{
    fields(input,&["id"])?;let id=input["id"].as_str().ok_or("INVALID_INPUT: conversation run identity")?;
    scoped(state,scope,CapabilityPermission::ConversationsContinue,|ledger|{
        let turn=ledger.turns.get(id).filter(|t|t.context==scope.context&&t.restored==scope.restored).ok_or("PERMISSION_DENIED: conversation run is not owned by this invocation")?;snapshot(state,id,turn)
    })
}
fn task_input(id:&str,turn:&Turn)->Value{json!({"threadId":turn.input.target.id,"message":turn.input.message,"documentIds":[],"snapshotId":format!("chat-{id}"),"capabilityTurnId":id})}
fn main(view:&tauri::Webview)->Result<(),String>{if view.label()!="main"{return Err("PERMISSION_DENIED: Host conversations only".into());}Ok(())}
#[tauri::command]
pub(crate) fn capability_conversation_pending(view:tauri::Webview,state:tauri::State<'_,PlatformState>)->Result<Value,String>{
    main(&view)?;let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;crate::user_data::ensure_restore_complete(root)?;
    let tasks=state.read_tasks()?;let restored=crate::user_data::restored_id(root)?;
    Ok(json!(load(root)?.turns.iter().filter(|(id,t)|t.restored==restored&&t.dispatch_error.is_none()&&!tasks.iter().any(|r|r["id"]==format!("chat-{id}"))).map(|(id,t)|json!({"id":id,"input":task_input(id,t)})).collect::<Vec<_>>()))
}
pub(crate) fn write(state:&PlatformState,id:&str,records:&[Value])->Result<(),String>{
    let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;crate::user_data::ensure_restore_complete(root)?;let _authority=crate::capability_authority::fence(root)?;
    let ledger=load(root)?;let turn=ledger.turns.get(id).filter(|t|t.dispatch_error.is_none()&&t.restored==crate::user_data::restored_id(root).ok().flatten()).ok_or("PERMISSION_DENIED: conversation send was not approved")?;
    let task_id=format!("chat-{id}");let record=records.iter().find(|r|r["id"]==task_id).ok_or("INVALID_INPUT: conversation task missing")?;let old=state.read_tasks()?;
    if old.iter().filter(|r|r["id"]!=task_id).collect::<Vec<_>>()!=records.iter().filter(|r|r["id"]!=task_id).collect::<Vec<_>>(){return Err("CONFLICT: unrelated tasks changed".into());}
    if let Some(saved)=old.iter().find(|r|r["id"]==task_id){if saved!=record{return Err("CONFLICT: existing conversation task changed".into());}}
    else if record["capabilityId"]!="workbench.conversations"||record["capabilityVersion"]!="1"||record["ownerKind"]!="platform"||record["job"]!="respond"||record["input"]!=task_input(id,turn)||record["attempt"]!=1||record["status"]!="running"||!record["parentExecutionId"].is_null(){return Err("PERMISSION_DENIED: conversation task differs from approval".into());}
    state.persist_tasks(records)
}
#[tauri::command]
pub(crate) fn capability_conversation_dispatch_failed(view:tauri::Webview,state:tauri::State<'_,PlatformState>,id:String)->Result<(),String>{
    main(&view)?;let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;crate::user_data::ensure_restore_complete(root)?;
    if state.read_tasks()?.iter().any(|r|r["id"]==format!("chat-{id}")){return Ok(());}
    let mut ledger=load(root)?;if let Some(turn)=ledger.turns.get_mut(&id){turn.dispatch_error=Some("Could not start this turn. Check the Host chat before submitting a new request.".into());save(root,&ledger)?;}Ok(())
}
#[tauri::command]
pub(crate) fn capability_conversation_sources(view:tauri::Webview,state:tauri::State<'_,PlatformState>,id:String)->Result<Vec<crate::source_snapshots::SnapshotDocument>,String>{
    main(&view)?;let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;crate::user_data::ensure_restore_complete(root)?;
    let ledger=load(root)?;let turn=ledger.turns.get(&id).ok_or("PERMISSION_DENIED: conversation approval missing")?;
    let snapshot_id=format!("chat-{id}");
    let documents=turn.documents.iter().map(|d|{let mut reference=serde_json::to_value(&d.reference).unwrap();reference.as_object_mut().unwrap().remove("grantId");reference["snapshotId"]=json!(snapshot_id);crate::source_snapshots::SnapshotDocument{reference,document_date:d.document_date.clone(),content:d.content.clone().unwrap()}}).collect::<Vec<_>>();
    crate::source_snapshots::save_task_review(root,&snapshot_id,&documents)?;Ok(documents)
}
#[tauri::command]
pub(crate) async fn capability_conversation_result(view:tauri::Webview,bridge:tauri::State<'_,ConversationHost>,thread_id:String,turn_id:String)->Result<Value,String>{
    main(&view)?;let thread=bridge.read(&thread_id,None).await?;
    let turn=thread["turns"].as_array().and_then(|turns|turns.iter().find(|t|t["id"]==turn_id)).ok_or("RESOURCE_UNAVAILABLE: conversation turn not in the current page; open Host chat")?;
    let text=turn["items"].as_array().into_iter().flatten().filter(|i|i["type"]=="agentMessage").filter_map(|i|i["text"].as_str()).collect::<Vec<_>>().join("\n\n");
    if text.len()>1_000_000{return Err("RESOURCE_LIMIT: conversation answer exceeds 1 MB; open Host chat".into());}
    Ok(json!({"threadId":thread_id,"turnId":turn_id,"text":text}))
}

#[cfg(test)]
#[path="capability_conversations_tests.rs"]
mod tests;
