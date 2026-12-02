//! Durable Host facts. Callers hold task-data and Library locks; package identity never comes from input.
use serde_json::{json,Value};
use std::{path::Path,fs,io::Write};
use crate::capability_runtime::PlatformState;
const FILE:&str="activity-events.json";
const MAX_BYTES:usize=16*1024*1024;
pub(crate) fn validate(value:&Value)->Result<(),String>{
    let events=value.as_array().ok_or("INVALID_INPUT: activity history")?;
    let mut ids=std::collections::BTreeSet::new();
    if events.len()>10000||events.iter().any(|event|["id","source","type","title","occurredAt"].iter().any(|field|!event[field].is_string())||!ids.insert(event["id"].as_str().unwrap_or(""))){return Err("INVALID_INPUT: activity records".into());}Ok(())
}
pub(crate) fn read(root:&Path)->Result<Vec<Value>,String>{
    let path=root.join(FILE);if !path.try_exists().map_err(|e|e.to_string())?{return Ok(vec![]);}
    if fs::metadata(&path).map_err(|e|e.to_string())?.len()>MAX_BYTES as u64{return Err("RESOURCE_LIMIT: activity history exceeds 16 MiB".into());}
    let value:Value=serde_json::from_slice(&fs::read(path).map_err(|e|e.to_string())?).map_err(|_|"RESOURCE_UNAVAILABLE: activity history")?;validate(&value)?;Ok(value.as_array().unwrap().clone())
}
fn save(root:&Path,events:&[Value])->Result<(),String>{
    if events.len()>10000{return Err("RESOURCE_LIMIT: activity history exceeds 10000 facts".into());}
    let bytes=serde_json::to_vec(events).map_err(|e|e.to_string())?;if bytes.len()>MAX_BYTES{return Err("RESOURCE_LIMIT: activity history exceeds 16 MiB".into());}
    let path=root.join(FILE);let pending=path.with_extension("pending");fs::create_dir_all(root).map_err(|e|e.to_string())?;
    let mut file=fs::File::create(&pending).map_err(|e|e.to_string())?;file.write_all(&bytes).and_then(|_|file.sync_all()).map_err(|_|"OUTCOME_UNKNOWN: activity persistence was not confirmed")?;
    fs::rename(pending,path).and_then(|_|fs::File::open(root)?.sync_all()).map_err(|_|"OUTCOME_UNKNOWN: activity persistence was not confirmed")?;Ok(())
}
pub(crate) fn validate_input(event:&Value)->Result<(),String>{
    let object=event.as_object().ok_or("INVALID_INPUT: activity")?;
    if object.keys().any(|key|!["type","title","key","target","payload","sensitivity"].contains(&key.as_str()))||serde_json::to_vec(event).unwrap().len()>16384{return Err("INVALID_INPUT: activity fields or size".into());}
    for(name,limit)in[("type",120),("title",240)]{if event[name].as_str().is_none_or(|text|text.trim().is_empty()||text.chars().count()>limit||text.chars().any(char::is_control)){return Err(format!("INVALID_INPUT: activity {name}"));}}
    if event.get("key").is_some_and(|value|value.as_str().is_none_or(|key|key.is_empty()||key.len()>256)){return Err("INVALID_INPUT: activity key".into());}
    if event.get("sensitivity").is_some_and(|value|!matches!(value.as_str(),Some("normal"|"private"))){return Err("INVALID_INPUT: activity sensitivity".into());}Ok(())
}
pub(crate) fn write(root:&Path,source:&str,event:Value,task:Option<&str>)->Result<Value,String>{
    validate_input(&event)?;let mut events=read(root)?;
    let previous=event["key"].as_str().and_then(|key|events.iter().find(|row|row["source"]==source&&row["key"]==key));
    let id=previous.map(|row|row["id"].as_str().unwrap().to_owned()).unwrap_or(crate::capability_authority::nonce()?);
    let mut next=event;next["id"]=json!(id);next["source"]=json!(source);next["occurredAt"]=json!(chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Nanos,true));
    if next.get("sensitivity").is_none(){next["sensitivity"]=json!("normal");}if let Some(task)=task{next["taskId"]=json!(task);}
    events.retain(|row|row["id"]!=id);events.push(next.clone());save(root,&events)?;Ok(next)
}
pub(crate) fn import(root:&Path,legacy:Vec<Value>)->Result<Vec<Value>,String>{
    validate(&json!(legacy))?;let mut events=read(root)?;let ids=events.iter().map(|event|event["id"].as_str().unwrap().to_owned()).collect::<std::collections::BTreeSet<_>>();
    let previous=events.len();events.extend(legacy.into_iter().filter(|event|!ids.contains(event["id"].as_str().unwrap())));if events.len()!=previous{save(root,&events)?;}Ok(events)
}
fn locked<T>(state:&PlatformState,caller:&str,operation:impl FnOnce(&Path)->Result<T,String>)->Result<T,String>{
    if caller!="main"{return Err("PERMISSION_DENIED: Host activity control required".into());}
    let root=state.data_dir();let _tasks=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data is changing")?;let _fence=crate::library_management::fence(root)?;let _data=crate::library_management::DATA_LOCK.lock().map_err(|_|"RESOURCE_UNAVAILABLE: activity")?;crate::user_data::ensure_restore_complete(root)?;operation(root)
}
#[tauri::command]
pub fn activity_list(view:tauri::Webview,state:tauri::State<PlatformState>)->Result<Vec<Value>,String>{locked(&state,view.label(),read)}
#[tauri::command]
pub fn activity_import(view:tauri::Webview,state:tauri::State<PlatformState>,events:Vec<Value>)->Result<Vec<Value>,String>{locked(&state,view.label(),|root|import(root,events))}
#[tauri::command]
pub fn activity_write(view:tauri::Webview,state:tauri::State<PlatformState>,source:String,event:Value,task_id:Option<String>)->Result<Value,String>{locked(&state,view.label(),|root|write(root,&source,event,task_id.as_deref()))}
