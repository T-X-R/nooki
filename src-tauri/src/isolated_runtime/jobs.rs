//! Owned finite Jobs use the existing Host task runner and tasks.json transaction.
use super::*;
#[cfg(test)]
#[path="jobs_tests.rs"] mod tests;

#[derive(Clone)]
pub(crate) struct Request { id:String, method:String, input:Value, task_id:String, context:String, parent:Option<String>, effect:Option<String>, result:Option<Value> }
#[derive(Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct Admission { pub(crate) label:String, pub(crate) request_id:String }

pub(crate) fn context_stamp(context:&InvocationContext,restored:&Option<String>)->Result<String,String> {
    Ok(crate::artifact_store::digest(&serde_json::to_vec(&(context,restored)).map_err(|e|e.to_string())?))
}
fn fields(input:&Value,allowed:&[&str])->Result<(),String> {
    if input.as_object().is_none_or(|o|o.keys().any(|k|!allowed.contains(&k.as_str()))){return Err("INVALID_INPUT: Job request fields".into());}Ok(())
}
fn text<'a>(input:&'a Value,key:&str)->Result<&'a str,String> {
    input[key].as_str().filter(|v|!v.is_empty()&&v.len()<=128).ok_or("INVALID_INPUT: Job identity".into())
}
fn parent(runtime:&Runtime)->Result<Option<&str>,String> {
    if runtime.continuing.is_some() || runtime.execution.as_ref().is_some_and(|run|run.parent.is_none()){return Err("UNSUPPORTED_SERVICE: use a page or finite Job to manage Jobs".into());}
    Ok(runtime.execution.as_ref().and_then(|run|run.parent.as_deref()))
}
fn logical_parent(id:Option<&str>)->Option<&str> {id.and_then(|id|id.rsplit_once(':').map(|(task,_)|task))}
fn owned<'a>(records:&'a [Value],runtime:&Runtime,id:&str)->Result<&'a Value,String> {
    records.iter().find(|r|r["id"]==id&&r["capabilityId"]==runtime.context.capability_id&&r["ownerKind"].is_null()&&parent(runtime).ok().flatten().is_none_or(|caller|logical_parent(r["parentExecutionId"].as_str())==logical_parent(Some(caller)))).ok_or("PERMISSION_DENIED: Job not found for this package".into())
}
fn snapshot(state:&PlatformState,runtime:&Runtime,record:&Value,scope:&str)->Value {
    let mut value=json!({});
    for key in ["id","job","capabilityVersion","input","status","stage","attempt","result","error","createdAt","updatedAt","parentExecutionId"]{value[key]=record[key].clone();}
    if record["parentExecutionId"].is_null(){value.as_object_mut().unwrap().remove("parentExecutionId");}
    let parent_active=parent(runtime).ok().flatten().is_some()||crate::capability_agent_runs::parent_current(state.data_dir(),&crate::capability_agent_runs::Scope{installation:runtime.context.clone(),restore_id:runtime.restored.clone()},record["parentExecutionId"].as_str()).is_ok();
    value["controllable"]=json!(record["packageContext"]==scope&&parent_active);
    crate::capability_runtime::revisioned_snapshot(value)
}
pub(crate) fn dispatch(state:&PlatformState,runtime:&mut Runtime,method:&str,input:&Value)->Result<Value,String> {
    let _data=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data changing")?;
    let context=runtime.context.clone();
    state.with_isolated_context(&context,|installed|{
        crate::user_data::ensure_restore_complete(state.data_dir())?;
        if crate::user_data::restored_id(state.data_dir())?!=runtime.restored{return Err("PERMISSION_DENIED: user data restored".into());}
        dispatch_current(state,runtime,installed,method,input)
    })
}
fn dispatch_current(state:&PlatformState,runtime:&mut Runtime,installed:&crate::capability_runtime::InstalledCapability,method:&str,input:&Value)->Result<Value,String> {
    let caller_parent=parent(runtime)?.map(str::to_owned);
    execution::admit(state,runtime)?;
    let scope=context_stamp(&runtime.context,&runtime.restored)?;
    let records=state.read_tasks()?;
    let value=match method {
        "jobs.get"=>{fields(input,&["id"])?;snapshot(state,runtime,owned(&records,runtime,text(input,"id")?)?,&scope)},
        "jobs.list"=>{
            fields(input,&["limit","after"])?;
            let limit=input.get("limit").map_or(Some(25),Value::as_u64).filter(|n|*n>0&&*n<=100).ok_or("INVALID_INPUT: Job list limit")? as usize;
            let after=input.get("after").map(|_|text(input,"after")).transpose()?.unwrap_or("");
            let mut items:Vec<_>=records.iter().filter(|r|r["capabilityId"]==runtime.context.capability_id&&r["ownerKind"].is_null()&&caller_parent.as_deref().is_none_or(|caller|logical_parent(r["parentExecutionId"].as_str())==logical_parent(Some(caller)))&&r["id"].as_str().is_some_and(|id|id>after)).collect();
            items.sort_by_key(|r|r["id"].as_str().unwrap_or(""));let more=items.len()>limit;items.truncate(limit);
            json!({"items":items.iter().map(|r|snapshot(state,runtime,r,&scope)).collect::<Vec<_>>(),"nextCursor":if more{items.last().map(|r|r["id"].clone()).unwrap_or(Value::Null)}else{Value::Null}})
        },
        "jobs.result"=>{
            fields(input,&["requestId"])?;
            let request=runtime.services.job.as_ref().filter(|r|Some(r.id.as_str())==input["requestId"].as_str()).ok_or("PERMISSION_DENIED: Job request no longer available; look up retained work")?;
            request.result.clone().unwrap_or(json!({"status":"pending"}))
        },
        "jobs.start"|"jobs.cancel"|"jobs.retry"=>{
            if runtime.services.job.as_ref().is_some_and(|r|r.result.is_none()){return Err("RESOURCE_BUSY: a Job request is pending".into());}
            let mut target_parent=caller_parent.clone();
            let mut effect=runtime.execution.as_ref().and_then(|run|run.effect.clone());
            let task_id=if method=="jobs.start" {
                fields(input,&["job","input","key"])?;let job=text(input,"job")?;let key=text(input,"key")?;
                let declared=installed.archive.as_ref().and_then(|a|a["manifest"]["entries"]["jobs"].get(job)).ok_or("INVALID_INPUT: undeclared Job")?;
                execution::validate(declared.get("inputSchema"),&input["input"])?;
                let identity=if let Some(caller)=caller_parent.as_deref(){json!([scope,key,logical_parent(Some(caller))])}else{json!([scope,key])};
                let id=format!("job-{}",crate::artifact_store::digest(&serde_json::to_vec(&identity).map_err(|e|e.to_string())?));
                if let Some(existing)=records.iter().find(|r|r["id"]==id){
                    if existing["job"]!=job||existing["input"]!=input["input"]||existing["packageContext"]!=scope||existing["executionEffect"].as_str()!=effect.as_deref(){return Err("CONFLICT: Job key was reused with different input".into());}
                    return services::transfer(runtime,json!({"status":"completed","job":snapshot(state,runtime,existing,&scope)}));
                }id
            }else{
                fields(input,&["id","attempt"])?;let id=text(input,"id")?;let record=owned(&records,runtime,id)?;
                if method=="jobs.retry"&&record["scheduleId"].is_string(){return Err("PERMISSION_DENIED: scheduled occurrences cannot replay; start a separately reviewed Job".into());}
                if record["packageContext"]!=scope{return Err("PERMISSION_DENIED: Job belongs to another installation or restore scope".into());}
                if caller_parent.is_some()&&record["executionEffect"].as_str()!=effect.as_deref(){return Err("PERMISSION_DENIED: child Job effect scope changed".into());}
                target_parent=caller_parent.clone().or_else(||record["parentExecutionId"].as_str().map(str::to_owned));
                effect=record["executionEffect"].as_str().map(str::to_owned);
                let attempt=input["attempt"].as_u64().filter(|n|*n>0&&*n<1_000_000).ok_or("INVALID_INPUT: Job attempt")?;
                let current=record["attempt"].as_u64().ok_or("INVALID_INPUT: saved Job attempt")?;
                if current!=attempt {
                    if method=="jobs.retry"&&current==attempt+1{return services::transfer(runtime,json!({"status":"completed","job":snapshot(state,runtime,record,&scope)}));}
                    return Err("CONFLICT: Job attempt changed".into());
                }
                if method=="jobs.retry"&&!matches!(record["status"].as_str(),Some("failed"|"interrupted"|"cancelled")){return Err("CONFLICT: only stopped Jobs can retry".into());}
                id.to_owned()
            };
            if method!="jobs.cancel"{crate::capability_agent_runs::parent_current(state.data_dir(),&crate::capability_agent_runs::Scope{installation:runtime.context.clone(),restore_id:runtime.restored.clone()},target_parent.as_deref())?;}
            let id=crate::capability_authority::nonce()?;
            runtime.services.job=Some(Request{id:id.clone(),method:method.into(),input:input.clone(),task_id,context:scope,parent:target_parent,effect,result:None});
            json!({"status":"pending","requestId":id})
        },
        _=>return Err("UNSUPPORTED_SERVICE: Job operation".into()),
    };
    services::transfer(runtime,value)
}

#[tauri::command]
pub fn isolated_jobs_admit(view:tauri::Webview,app:tauri::AppHandle,label:String,request_id:String)->Result<(),String> {
    controller(&view)?;let runtimes=app.state::<Runtimes>();let all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get(&label).ok_or("CANCELLED: requesting page closed")?;
    let request=runtime.services.job.as_ref().filter(|r|r.id==request_id&&r.result.is_none()).ok_or("PERMISSION_DENIED: Job request unavailable")?;
    let state=app.state::<PlatformState>();let _data=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data changing")?;
    state.with_isolated_context(&runtime.context,|_|{
        crate::user_data::ensure_restore_complete(state.data_dir())?;
        if crate::user_data::restored_id(state.data_dir())?!=runtime.restored{return Err("PERMISSION_DENIED: user data restored".into());}
        execution::admit(&state,runtime)?;
        if request.method=="jobs.cancel" {
            let records=state.read_tasks()?;let record=owned(&records,runtime,&request.task_id)?;
            if record["packageContext"]!=request.context||record["attempt"]!=request.input["attempt"]{return Err("CONFLICT: Job attempt or scope changed".into());}
        }Ok(())
    })
}
#[tauri::command]
pub fn isolated_jobs_pending(view:tauri::Webview,app:tauri::AppHandle)->Result<Value,String> {
    controller(&view)?;let runtimes=app.state::<Runtimes>();let all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    Ok(json!(all.iter().filter_map(|(label,r)|r.services.job.as_ref().filter(|q|q.result.is_none()).map(|q|json!({"label":label,"requestId":q.id,"method":q.method,"input":q.input,"id":q.task_id,"context":q.context,"parentExecutionId":q.parent,"effect":q.effect,"capabilityId":r.context.capability_id}))).collect::<Vec<_>>()))
}
pub fn write(state:&PlatformState,runtimes:&Runtimes,admission:&Admission,records:&[Value])->Result<(),String> {
    let all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get(&admission.label).ok_or("CANCELLED: requesting page closed before Job admission")?;
    let request=runtime.services.job.as_ref().filter(|r|r.id==admission.request_id&&r.result.is_none()).ok_or("PERMISSION_DENIED: Job request unavailable")?;
    let _data=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data changing")?;
    state.with_isolated_context(&runtime.context,|_|{
        crate::user_data::ensure_restore_complete(state.data_dir())?;
        if crate::user_data::restored_id(state.data_dir())?!=runtime.restored{return Err("PERMISSION_DENIED: user data restored".into());}
        execution::admit(state,runtime)?;
        crate::capability_agent_runs::parent_current(state.data_dir(),&crate::capability_agent_runs::Scope{installation:runtime.context.clone(),restore_id:runtime.restored.clone()},request.parent.as_deref())?;
        let old=state.read_tasks()?;
        let record=records.iter().find(|r|r["id"]==request.task_id).ok_or("INVALID_INPUT: Job record missing")?;
        if record["packageContext"]!=request.context||record["capabilityId"]!=runtime.context.capability_id||record["capabilityVersion"]!=runtime.context.capability_version||record["parentExecutionId"].as_str()!=request.parent.as_deref()||record["executionEffect"].as_str()!=request.effect.as_deref(){return Err("PERMISSION_DENIED: Job scope changed".into());}
        if old.iter().filter(|r|r["id"]!=request.task_id).collect::<Vec<_>>()!=records.iter().filter(|r|r["id"]!=request.task_id).collect::<Vec<_>>(){return Err("CONFLICT: unrelated Job records changed".into());}
        if request.method=="jobs.start" {
            if record["job"]!=request.input["job"]||record["input"]!=request.input["input"]||!record["commandId"].is_null(){return Err("PERMISSION_DENIED: Job input changed".into());}
            if let Some(existing)=old.iter().find(|r|r["id"]==request.task_id){if existing!=record{return Err("CONFLICT: existing Job changed".into());}}
            else if record["attempt"]!=1||record["status"]!="running"{return Err("INVALID_INPUT: initial Job state".into());}
        }else{
            if request.method!="jobs.retry"{return Err("PERMISSION_DENIED: Job write requires start or retry admission".into());}
            let previous=owned(&old,runtime,&request.task_id)?;
            if previous["attempt"]!=request.input["attempt"]||!matches!(previous["status"].as_str(),Some("failed"|"interrupted"|"cancelled")){return Err("CONFLICT: Job attempt changed".into());}
            let mut allowed=previous.clone();
            if let Some(parent)=&request.parent{allowed["parentExecutionId"]=json!(parent);}
            allowed["updatedAt"]=record["updatedAt"].clone();allowed["error"]=record["error"].clone();
            allowed["attempt"]=json!(previous["attempt"].as_u64().unwrap()+1);allowed["status"]=json!("running");
            if allowed!=*record{return Err("PERMISSION_DENIED: Job transition changed".into());}
        }
        state.persist_tasks(records)
    })
}
#[tauri::command]
pub fn isolated_jobs_complete(view:tauri::Webview,app:tauri::AppHandle,label:String,request_id:String,error:Option<String>)->Result<(),String> {
    controller(&view)?;let runtimes=app.state::<Runtimes>();let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get_mut(&label).ok_or("CANCELLED: page closed")?;
    let request=runtime.services.job.as_ref().filter(|r|r.id==request_id).ok_or("PERMISSION_DENIED: Job request unavailable")?;
    let result=if let Some(error)=error{json!({"status":"failed","error":error.chars().take(1000).collect::<String>()})}else{
        let record=app.state::<PlatformState>().read_tasks()?.into_iter().find(|r|r["id"]==request.task_id).ok_or("RESOURCE_UNAVAILABLE: Job result missing")?;
        json!({"status":"completed","job":snapshot(&app.state::<PlatformState>(),runtime,&record,&request.context)})
    };runtime.services.job.as_mut().unwrap().result=Some(result);Ok(())
}
