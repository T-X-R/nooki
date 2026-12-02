//! Weekly, Host-available draft Jobs. No OS daemon and no implicit catch-up.
use crate::{capability_authority::{InvocationBinding,InvocationContext},capability_runtime::{PlatformState,CapabilityPermission},capability_agent_host::AgentHost};
use chrono::{DateTime,Datelike,Duration,TimeZone,Utc};
use chrono_tz::Tz;
use serde::{Deserialize,Serialize};
use serde_json::{json,Value};
use sha2::{Digest,Sha256};
use std::{collections::BTreeMap,io::{Read,Write},path::Path,sync::Mutex};
const FILE:&str="capability-schedules.json";
#[derive(Default)]
pub(crate) struct Clock(pub Mutex<Option<i64>>);
#[derive(Clone,Serialize,Deserialize,PartialEq)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub(crate) struct Input {pub title:String,pub job:String,pub input:Value,pub timezone:String,pub weekday:u32,pub hour:u32,pub minute:u32,pub missed_run:String,pub source_policy:String,pub effect:String,#[serde(default)]pub agent:Option<Value>}
#[derive(Clone)]
pub(crate) struct Review {scope:InvocationBinding,id:String,input:Input,policy:Option<Value>,resume:bool}
#[derive(Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Occurrence {at:i64,task_id:String,state:String}
#[derive(Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Schedule {id:String,context:InvocationContext,restored:Option<String>,input:Input,policy:Option<Value>,status:String,next_at:i64,last:Option<Occurrence>,reason:Option<String>}
type Ledger=BTreeMap<String,Schedule>;
fn digest(value:&impl Serialize)->Result<String,String>{Ok(format!("{:x}",Sha256::digest(serde_json::to_vec(value).map_err(|e|e.to_string())?)))}
fn fields(v:&Value,names:&[&str])->Result<(),String>{if v.as_object().is_none_or(|o|o.keys().any(|k|!names.contains(&k.as_str()))){return Err("INVALID_INPUT: schedule fields".into());}Ok(())}
fn text<'a>(v:&'a Value,key:&str)->Result<&'a str,String>{v[key].as_str().filter(|s|!s.is_empty()&&s.len()<=128&&!s.chars().any(char::is_control)).ok_or("INVALID_INPUT: schedule identity".into())}
fn next(input:&Input,after:i64)->Result<i64,String>{
    let tz:Tz=input.timezone.parse().map_err(|_|"INVALID_INPUT: IANA timezone required")?;
    let date=DateTime::<Utc>::from_timestamp(after,0).ok_or("INVALID_INPUT: schedule time")?.with_timezone(&tz).date_naive();
    for days in 0..15 {
        let day=date.checked_add_signed(Duration::days(days)).ok_or("INVALID_INPUT: schedule date")?;
        if day.weekday().number_from_monday()!=input.weekday{continue;}
        let local=day.and_hms_opt(input.hour,input.minute,0).ok_or("INVALID_INPUT: schedule time")?;
        // Nonexistent wall times are skipped; repeated wall times use their first instant only.
        if let Some(at)=tz.from_local_datetime(&local).earliest().map(|v|v.timestamp()).filter(|at|*at>after){return Ok(at);}
    }Err("RESOURCE_UNAVAILABLE: next weekly occurrence unavailable".into())
}
fn valid(input:&Input)->Result<(),String>{
    if input.title.trim().is_empty()||input.title.chars().count()>120||input.job.is_empty()||input.job.len()>64||!(1..=7).contains(&input.weekday)||input.hour>23||input.minute>59||input.missed_run!="skip"||input.source_policy!="selected-snapshots"||input.effect!="draft"||serde_json::to_vec(&input.input).unwrap().len()>32768{return Err("INVALID_INPUT: weekly draft schedule".into());}next(input,0)?;Ok(())
}
fn decode(bytes:&[u8])->Result<Ledger,String>{
    if bytes.len()>4_000_000{return Err("RESOURCE_LIMIT: schedule store exceeds 4 MB".into());}
    let ledger:Ledger=serde_json::from_slice(bytes).map_err(|_|"INVALID_INPUT: schedule store")?;
    if ledger.len()>256{return Err("RESOURCE_LIMIT: schedule history full".into());}
    for(id,s)in &ledger{valid(&s.input)?;if id!=&s.id||id.len()!=64||!id.bytes().all(|b|b.is_ascii_hexdigit())||!matches!(s.status.as_str(),"active"|"paused"|"needs-review"|"removed")||DateTime::<Utc>::from_timestamp(s.next_at,0).is_none(){return Err("INVALID_INPUT: schedule record".into());}}
    Ok(ledger)
}
pub(crate) fn validate_backup(text:&str)->Result<(),String>{decode(text.as_bytes()).map(|_|())}
fn load(root:&Path)->Result<Ledger,String>{match std::fs::File::open(root.join(FILE)){Ok(f)=>{let mut bytes=Vec::new();f.take(4_000_001).read_to_end(&mut bytes).map_err(|e|e.to_string())?;decode(&bytes)},Err(e)if e.kind()==std::io::ErrorKind::NotFound=>Ok(BTreeMap::new()),Err(e)=>Err(e.to_string())}}
fn save(root:&Path,ledger:&Ledger)->Result<(),String>{
    let bytes=serde_json::to_vec(ledger).unwrap();decode(&bytes)?;let pending=root.join("capability-schedules.pending");let mut f=std::fs::File::create(&pending).map_err(|e|e.to_string())?;
    f.write_all(&bytes).and_then(|_|f.sync_all()).map_err(|e|e.to_string())?;std::fs::rename(pending,root.join(FILE)).and_then(|_|std::fs::File::open(root)?.sync_all()).map_err(|_|"OUTCOME_UNKNOWN: schedule durability uncertain".into())
}
fn snapshot(s:&Schedule)->Value{json!({"id":s.id,"capabilityId":s.context.capability_id,"version":s.context.capability_version,"input":s.input,"status":s.status,"nextAt":s.next_at,"last":s.last,"reason":s.reason})}
fn permission(state:&PlatformState,scope:&InvocationBinding)->Result<(),String>{
    let current=crate::capability_runtime::selection_context(state.data_dir(),&scope.context.capability_id,CapabilityPermission::SchedulesRun)?;scope.check(state.data_dir(),&current)
}
fn validate_scope(state:&PlatformState,scope:&InvocationBinding,input:&Input,agents:&AgentHost)->Result<Option<Value>,String>{
    valid(input)?;permission(state,scope)?;
    let installed=crate::capability_runtime::schedule_package(state.data_dir(),&scope.context.capability_id)?.ok_or("PERMISSION_DENIED: package removed")?;
    let archive=installed.archive.ok_or("UNSUPPORTED_SERVICE: schedules require format 2")?;
    let job=archive["manifest"]["entries"]["jobs"].get(&input.job).ok_or("INVALID_INPUT: schedule Job is undeclared")?;
    crate::isolated_runtime::execution::validate(job.get("inputSchema"),&input.input)?;
    if let Some(agent)=&input.agent {
        if crate::capability_runtime::selection_context(state.data_dir(),&scope.context.capability_id,CapabilityPermission::AgentsRun)?!=scope.context{return Err("PERMISSION_DENIED: Agent scope changed".into());}
        fields(agent,&["agentId","instructions","sources","outputSchema"])?;
        let sources:Vec<crate::document_grants::DocumentReference>=serde_json::from_value(agent.get("sources").cloned().unwrap_or(json!([]))).map_err(|_|"INVALID_INPUT: schedule sources")?;
        let policy=agents.schedule_policy()?;
        let intent=crate::capability_agent_runs::Intent{instructions:agent["instructions"].as_str().unwrap_or("").into(),sources:sources.clone(),agent_id:agent["agentId"].as_str().unwrap_or("").into(),policy_digest:policy["digest"].as_str().unwrap().into(),component:Some(serde_json::from_value(policy["component"].clone()).unwrap()),output_schema:agent.get("outputSchema").filter(|v|!v.is_null()).cloned()};
        if intent.agent_id!="codex"||!crate::capability_agent_runs::intent_valid(&intent){return Err("INVALID_INPUT: scheduled Codex proposal".into());}
        crate::capability_agent_results::check_schema(intent.output_schema.as_ref())?;
        crate::document_grants::task_documents(state.data_dir(),&scope.context,&sources)?;Ok(Some(policy))
    }else{Ok(None)}
}
pub(crate) fn begin(state:&PlatformState,scope:&InvocationBinding,agents:&AgentHost,method:&str,value:&Value)->Result<(Option<Review>,Value),String>{
    let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;let _fence=crate::capability_authority::fence(root)?;crate::user_data::ensure_restore_complete(root)?;permission(state,scope)?;
    let ledger=load(root)?;let resume=method=="schedules.resume";
    let(id,input)=if resume{fields(value,&["id"])?;let s=ledger.get(text(value,"id")?).filter(|s|s.context.capability_id==scope.context.capability_id&&s.status!="removed").ok_or("PERMISSION_DENIED: schedule missing")?;(s.id.clone(),s.input.clone())}else{
        fields(value,&["input","key"])?;let id=digest(&(&scope.context.capability_id,text(value,"key")?))?;let input:Input=serde_json::from_value(value["input"].clone()).map_err(|_|"INVALID_INPUT: schedule request")?;
        if let Some(s)=ledger.get(&id){if s.input!=input{return Err("CONFLICT: schedule key reused with different input".into());}return Ok((None,json!({"status":"scheduled","schedule":snapshot(s)})));}(id,input)
    };
    if ledger.values().filter(|s|s.status=="active"&&s.id!=id).count()>=32{return Err("RESOURCE_LIMIT: pause an existing schedule".into());}
    let policy=validate_scope(state,scope,&input,agents)?;
    let details=json!({"input":input,"version":scope.context.capability_version,"resume":resume});
    Ok((Some(Review{scope:scope.clone(),id,input,policy,resume}),details))
}
pub(crate) fn commit(state:&PlatformState,agents:&AgentHost,review:&Review,now:i64)->Result<Value,String>{
    let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;let _fence=crate::capability_authority::fence(root)?;crate::user_data::ensure_restore_complete(root)?;
    if validate_scope(state,&review.scope,&review.input,agents)?!=review.policy{return Err("PERMISSION_DENIED: Codex policy changed; review again".into());}
    let mut ledger=load(root)?;
    if ledger.values().filter(|s|s.status=="active"&&s.id!=review.id).count()>=32{return Err("RESOURCE_LIMIT: pause an existing schedule".into());}
    if let Some(s)=ledger.get(&review.id){if s.input!=review.input{return Err("CONFLICT: schedule changed".into());}if !review.resume||s.status=="active"&&s.context==review.scope.context&&s.restored==review.scope.restored{return Ok(json!({"status":"scheduled","schedule":snapshot(s)}));}if s.status=="removed"{return Err("CONFLICT: schedule removed".into());}}
    let mut last=ledger.get(&review.id).and_then(|s|s.last.clone());if let Some(last)=&mut last{if last.state=="pending"{last.state="missed".into();}}let after=last.as_ref().map_or(now,|o|now.max(o.at));
    let s=Schedule{id:review.id.clone(),context:review.scope.context.clone(),restored:review.scope.restored.clone(),input:review.input.clone(),policy:review.policy.clone(),status:"active".into(),next_at:next(&review.input,after)?,last,reason:None};
    let result=json!({"status":"scheduled","schedule":snapshot(&s)});ledger.insert(s.id.clone(),s);save(root,&ledger)?;Ok(result)
}
pub(crate) fn call(state:&PlatformState,scope:&InvocationBinding,method:&str,input:&Value)->Result<Value,String>{
    let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;let _fence=crate::capability_authority::fence(root)?;crate::user_data::ensure_restore_complete(root)?;permission(state,scope)?;
    let mut ledger=load(root)?;
    if method=="schedules.list"{fields(input,&[])?;return Ok(json!(ledger.values().filter(|s|s.context.capability_id==scope.context.capability_id).map(snapshot).collect::<Vec<_>>()));}
    fields(input,&["id"])?;let s=ledger.get_mut(text(input,"id")?).filter(|s|s.context.capability_id==scope.context.capability_id).ok_or("PERMISSION_DENIED: schedule missing")?;
    if method=="schedules.get"{return Ok(snapshot(s));}
    control(s,method)?;let result=snapshot(s);save(root,&ledger)?;Ok(result)
}
fn control(s:&mut Schedule,method:&str)->Result<(),String>{
    if s.status!="removed"{s.status=match method{"schedules.pause"=>"paused","schedules.remove"=>"removed",_=>return Err("INVALID_INPUT: schedule action".into())}.into();s.reason=None;
        if let Some(last)=&mut s.last{if last.state=="pending"{last.state="missed".into();}}
    }Ok(())
}
fn current(root:&Path,s:&Schedule)->bool{crate::user_data::restored_id(root).is_ok_and(|id|id==s.restored)&&crate::capability_runtime::selection_context(root,&s.context.capability_id,CapabilityPermission::SchedulesRun).is_ok_and(|c|c==s.context)}
fn task_id(s:&Schedule,at:i64)->Result<String,String>{Ok(format!("scheduled-{}",digest(&(&s.id,at))?))}
fn pending_value(s:&Schedule)->Value{let o=s.last.as_ref().unwrap();json!({"id":o.task_id,"scheduleId":s.id,"policy":digest(&s.policy).unwrap(),"at":o.at,"capabilityId":s.context.capability_id,"job":s.input.job,"input":s.input.input,"context":crate::isolated_runtime::jobs::context_stamp(&s.context,&s.restored).unwrap()})}
pub(crate) fn tick(state:&PlatformState,agents:&AgentHost,now:i64,continuous:bool)->Result<Value,String>{
    let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;let _fence=crate::capability_authority::fence(root)?;crate::user_data::ensure_restore_complete(root)?;
    let mut ledger=load(root)?;let tasks=state.read_tasks()?;let mut pending=Vec::new();let mut changed=false;
    for s in ledger.values_mut().filter(|s|s.status!="removed") {
        if crate::capability_runtime::schedule_package(root,&s.context.capability_id)?.is_none(){control(s,"schedules.remove")?;changed=true;continue;}
        if s.status!="active"{continue;}
        if !current(root,s){s.status=if crate::capability_runtime::schedule_package(root,&s.context.capability_id)?.is_none(){"removed"}else{"needs-review"}.into();s.reason=Some("Installation, permission or restored data changed. Review to resume.".into());changed=true;continue;}
        if let Some(last)=&mut s.last {if last.state=="pending" {
            if tasks.iter().any(|t|t["id"]==last.task_id){last.state="admitted".into();changed=true;}
            else if !continuous||now-last.at>60{last.state="missed".into();changed=true;}
            else{pending.push(pending_value(s));continue;}
        }}
        if now<s.next_at{continue;}
        let at=s.next_at;s.next_at=next(&s.input,now)?;changed=true;
        let busy=tasks.iter().any(|t|t["capabilityId"]==s.context.capability_id&&t["job"]==s.input.job&&t["status"]=="running");
        let execute=continuous&&now-at<=60&&!busy;
        if execute {
            let binding=InvocationBinding{context:s.context.clone(),restored:s.restored.clone(),parent:None};
            if validate_scope(state,&binding,&s.input,agents).ok()!=Some(s.policy.clone()){s.status="needs-review".into();s.reason=Some("Source grants or Codex policy changed. Review to resume.".into());continue;}
        }
        s.last=Some(Occurrence{at,task_id:task_id(s,at)?,state:if execute{"pending"}else{"missed"}.into()});
        if execute{pending.push(pending_value(s));}
    }
    if changed{save(root,&ledger)?;}Ok(json!(pending))
}
pub(crate) fn write(state:&PlatformState,agents:&AgentHost,id:&str,records:&[Value])->Result<(),String>{
    let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;let _fence=crate::capability_authority::fence(root)?;crate::user_data::ensure_restore_complete(root)?;
    let ledger=load(root)?;let s=ledger.values().find(|s|s.status=="active"&&s.last.as_ref().is_some_and(|o|o.task_id==id&&o.state=="pending")).ok_or("PERMISSION_DENIED: occurrence is not pending")?;
    if !current(root,s){return Err("PERMISSION_DENIED: schedule revoked".into());}
    if validate_scope(state,&InvocationBinding{context:s.context.clone(),restored:s.restored.clone(),parent:None},&s.input,agents).ok()!=Some(s.policy.clone()){return Err("PERMISSION_DENIED: scheduled sources or execution policy changed".into());}
    let record=records.iter().find(|r|r["id"]==id).ok_or("INVALID_INPUT: scheduled Job missing")?;let old=state.read_tasks()?;
    if old.iter().filter(|r|r["id"]!=id).collect::<Vec<_>>()!=records.iter().filter(|r|r["id"]!=id).collect::<Vec<_>>(){return Err("CONFLICT: unrelated Jobs changed".into());}
    if let Some(saved)=old.iter().find(|r|r["id"]==id){if saved!=record{return Err("CONFLICT: occurrence already started".into());}}
    else if record["capabilityId"]!=s.context.capability_id||record["capabilityVersion"]!=s.context.capability_version||record["job"]!=s.input.job||record["input"]!=s.input.input||record["executionEffect"]!="draft"||record["scheduleId"]!=s.id||record["schedulePolicy"]!=digest(&s.policy)?||record["scheduledAt"]!=s.last.as_ref().unwrap().at||record["packageContext"]!=crate::isolated_runtime::jobs::context_stamp(&s.context,&s.restored)?||!record["parentExecutionId"].is_null()||record["attempt"]!=1||record["status"]!="running"||!record["ownerKind"].is_null(){return Err("PERMISSION_DENIED: scheduled Job differs from approval".into());}
    state.persist_tasks(records)
}
// Returns a fixed, one-run key only for the original scheduled root. Caller text cannot expand it.
pub(crate) fn agent_key(state:&PlatformState,scope:&InvocationBinding,proposal:&Value,policy:&Value)->Result<Option<String>,String>{
    let Some(parent)=scope.parent.as_deref() else{return Ok(None)};let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;let _fence=crate::capability_authority::fence(root)?;
    let tasks=state.read_tasks()?;let mut cursor=parent;let mut scheduled=None;
    for _ in 0..8 {let Some((id,_))=cursor.rsplit_once(':')else{break};let Some(t)=tasks.iter().find(|t|t["id"]==id)else{break};if t["scheduleId"].is_string(){scheduled=Some(t);break;}let Some(next)=t["parentExecutionId"].as_str()else{break};cursor=next;}
    let Some(task)=scheduled else{return Ok(None)};
    let ledger=load(root)?;let s=ledger.get(task["scheduleId"].as_str().unwrap()).ok_or("PERMISSION_DENIED: schedule approval missing")?;
    if cursor!=parent||task["attempt"]!=1||task["status"]!="running"||s.context!=scope.context||!current(root,s)||task["schedulePolicy"]!=digest(&Some(policy))?||s.policy.as_ref()!=Some(policy){return Err("PERMISSION_DENIED: scheduled Agent scope changed".into());}
    let normalize=|v:&Value|json!({"agentId":v["agentId"],"instructions":v["instructions"],"sources":v.get("sources").cloned().unwrap_or(json!([])),"outputSchema":v.get("outputSchema").cloned().unwrap_or(Value::Null)});
    if s.input.agent.as_ref().is_none_or(|agent|normalize(agent)!=normalize(proposal)){return Err("PERMISSION_DENIED: scheduled Agent proposal exceeds approval".into());}
    scope.check(root,&s.context)?;Ok(Some(task["id"].as_str().unwrap().into()))
}
fn host(view:&tauri::Webview)->Result<(),String>{if view.label()!="main"{return Err("PERMISSION_DENIED: schedule controller requires Host".into());}Ok(())}
#[tauri::command]
pub(crate) fn capability_schedule_pending(view:tauri::Webview,state:tauri::State<'_,PlatformState>,agents:tauri::State<'_,AgentHost>,clock:tauri::State<'_,Clock>)->Result<Value,String>{
    host(&view)?;let now=Utc::now().timestamp();let mut prior=clock.0.lock().map_err(|_|"RESOURCE_BUSY: schedule clock")?;if prior.is_some_and(|last|now>=last&&now-last<5){return Ok(json!([]));}let continuous=prior.is_some_and(|last|now>=last&&now-last<=60);let result=tick(&state,&agents,now,continuous)?;*prior=Some(now);Ok(result)
}
#[tauri::command]
pub(crate) fn capability_schedule_list(view:tauri::Webview,state:tauri::State<'_,PlatformState>)->Result<Value,String>{host(&view)?;Ok(json!(load(state.data_dir())?.values().map(snapshot).collect::<Vec<_>>()))}
#[tauri::command]
pub(crate) fn capability_schedule_control(view:tauri::Webview,state:tauri::State<'_,PlatformState>,id:String,action:String)->Result<(),String>{
    host(&view)?;let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;let _fence=crate::capability_authority::fence(root)?;crate::user_data::ensure_restore_complete(root)?;let mut ledger=load(root)?;let s=ledger.get_mut(&id).ok_or("RESOURCE_UNAVAILABLE: schedule missing")?;control(s,&format!("schedules.{action}"))?;save(root,&ledger)
}
#[tauri::command]
pub(crate) fn capability_schedule_failed(view:tauri::Webview,state:tauri::State<'_,PlatformState>,id:String)->Result<(),String>{
    host(&view)?;let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;let _fence=crate::capability_authority::fence(root)?;crate::user_data::ensure_restore_complete(root)?;let mut ledger=load(root)?;
    for s in ledger.values_mut(){if let Some(last)=&mut s.last{if last.task_id==id&&last.state=="pending"{last.state=if state.read_tasks()?.iter().any(|t|t["id"]==id){"admitted"}else{"failed"}.into();}}}save(root,&ledger)
}

#[cfg(test)]
#[path="capability_schedules_tests.rs"]
mod tests;
