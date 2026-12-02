//! Fixed service adapters. Runtime identity is native; review/approval stays in the main view.
use super::*;
use crate::{capability_authority::InvocationBinding,capability_agent_host::AgentHost,conversation_host::ConversationHost};
const RESULT_BYTES:usize=12_000_000;
#[derive(Default)]
pub(crate) struct Services {offer:Option<Offer>,transfer:Option<(String,Vec<u8>)>,leases:Vec<String>,resumable:Option<String>,busy:bool,pub(super) job:Option<jobs::Request>}
#[derive(Clone)]
struct Offer {id:String,kind:String,handle:String,description:Value,created:Instant,result:Option<Value>,committing:bool,conversation:Option<crate::capability_conversations::Review>,schedule:Option<crate::capability_schedules::Review>}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Request {pub method:String,#[serde(default)]pub input:Value}
pub(crate) fn handles(method:&str)->bool { ["schedules.","jobs.","board.","conversations.","agents.","services.","review."].iter().any(|prefix|method.starts_with(prefix)) }
fn fields(value:&Value,names:&[&str])->Result<(),String> {
    if value.as_object().is_none_or(|object|object.keys().any(|key|!names.contains(&key.as_str()))) {return Err("INVALID_INPUT: service input".into());}Ok(())
}
fn id(input:&Value,key:&str)->Result<String,String> {input[key].as_str().filter(|id|!id.is_empty()&&id.len()<=128).map(String::from).ok_or("INVALID_INPUT: service identity".into())}
fn binding(state:&PlatformState,runtime:&Runtime)->Result<InvocationBinding,String> {
    let binding=InvocationBinding{context:runtime.context.clone(),restored:runtime.restored.clone(),parent:runtime.execution.as_ref().and_then(|run|run.parent.clone())};
    let _data=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data is changing")?;
    state.with_isolated_context(&binding.context,|_|{crate::user_data::ensure_restore_complete(state.data_dir())?;binding.check(state.data_dir(),&binding.context)})?;Ok(binding)
}
fn envelope(scope:&InvocationBinding)->Value {json!({"capabilityId":scope.context.capability_id,"version":scope.context.capability_version})}
pub(crate) fn transfer(runtime:&mut Runtime,value:Value)->Result<Value,String> {
    let bytes=serde_json::to_vec(&value).map_err(|_|"RESOURCE_UNAVAILABLE: service result")?;
    if bytes.len()>RESULT_BYTES{return Err("RESOURCE_LIMIT: service result exceeds 12 MB".into());}
    let id=crate::capability_authority::nonce()?;let size=bytes.len();runtime.services.transfer=Some((id.clone(),bytes));Ok(json!({"id":id,"bytes":size}))
}
fn cancel(state:&PlatformState,offer:&Offer)->Result<(),String> {
    let input=json!({"requestId":offer.id});
    match offer.kind.as_str(){
        "board"=>crate::task_selection::cancel(state,"main",input),
        "conversation"|"schedule"=>Ok(()),
        "handoff"=>crate::conversation_handoff_selection::cancel(state,"main",input),
        "agent"=>crate::capability_agent_review::cancel(state,"main",input),
        "delegation"=>crate::capability_delegation::cancel(state,"main",input),
        _=>Err("INVALID_INPUT: review type".into()),
    }
}
impl Services {
    pub(crate) fn release(&self,state:&PlatformState,label:&str)->Result<(),String> {
        let mut error=None;
        if let Some(offer)=&self.offer {if let Err(e)=cancel(state,offer){error=Some(e);}}
        for handle in &self.leases {if let Err(e)=state.revoke_board_invocation(label,handle){if !e.starts_with("PERMISSION_DENIED:"){error=Some(e);}}}
        error.map_or(Ok(()),Err)
    }
}
pub(crate) fn pending(runtime:&Runtime,name:&str)->Value {
    runtime.services.offer.as_ref().filter(|offer|offer.result.is_none()&&offer.created.elapsed()<Duration::from_secs(900)).map(|offer|
        json!({"requestId":offer.id,"kind":offer.kind,"name":name,"capabilityId":runtime.context.capability_id,"version":runtime.context.capability_version})) .unwrap_or(Value::Null)
}
fn begin(state:&PlatformState,agents:&AgentHost,runtime:&mut Runtime,scope:&InvocationBinding,method:&str,input:&Value)->Result<Value,String> {
    if runtime.services.offer.as_ref().is_some_and(|offer|offer.result.is_none()&&offer.created.elapsed()<Duration::from_secs(900)){return Err("RESOURCE_BUSY: finish the pending Host review".into());}
    if let Some(old)=runtime.services.offer.take(){cancel(state,&old)?;}
    let request_id=crate::capability_authority::nonce()?;
    if matches!(method,"schedules.create"|"schedules.resume") {
        let (review,result)=crate::capability_schedules::begin(state,scope,agents,method,input)?;
        let Some(review)=review else{return Ok(result)};
        runtime.services.offer=Some(Offer{id:request_id.clone(),kind:"schedule".into(),handle:request_id.clone(),description:result,created:Instant::now(),result:None,committing:false,conversation:None,schedule:Some(review)});
        return Ok(json!({"status":"pending","requestId":request_id}));
    }
    if method=="conversations.continue" {
        let (review,result)=crate::capability_conversations::begin(state,scope,input)?;
        let Some(review)=review else{return Ok(result)};
        runtime.services.offer=Some(Offer{id:request_id.clone(),kind:"conversation".into(),handle:request_id.clone(),description:result,created:Instant::now(),result:None,committing:false,conversation:Some(review),schedule:None});
        return Ok(json!({"status":"pending","requestId":request_id}));
    }
    let mut request=envelope(scope);request["requestId"]=json!(request_id);
    let (kind,description,result)=match method {
        "board.requestSelection"=>{
            fields(input,&["purpose","operations","limit"])?;
            request["purpose"]=input["purpose"].clone();request["operations"]=input["operations"].clone();request["limit"]=input.get("limit").cloned().unwrap_or(json!(1));
            let result=crate::task_selection::begin_bound(state,"main",request.clone(),Some(scope))?;
            ("board",json!({"purpose":request["purpose"],"operations":request["operations"],"limit":request["limit"]}),result)
        },
        "conversations.handoff"=>{
            fields(input,&["input","key"])?;request["key"]=input["key"].clone();request["draft"]=input["input"].clone();
            let result=crate::conversation_handoff_selection::begin_bound(state,"main",request.clone(),Some(scope))?;
            ("handoff",request["draft"].clone(),result)
        },
        "agents.start"=>{
            fields(input,&["input","key"])?;request["key"]=input["key"].clone();request["proposal"]=input["input"].clone();
            if let Some(parent)=runtime.execution.as_ref().and_then(|run|run.parent.as_ref()){request["executionId"]=json!(parent);}
            let result=agents.begin_bound(state,"main",request.clone(),Some(scope))?;
            ("agent",request["proposal"].clone(),result)
        },
        "board.requestDelegation"=>{
            fields(input,&["input","key"])?;request["key"]=input["key"].clone();request["input"]=input["input"].clone();
            let result=crate::capability_delegation::begin_bound(state,"main",request,Some(scope))?;
            ("delegation",Value::Null,result)
        },
        _=>return Err("UNSUPPORTED_SERVICE: review operation".into()),
    };
    if result["status"]=="committed" {return Ok(json!({"status":if kind=="handoff"{"handedOff"}else{"delegated"},"receipt":result["receipt"]}));}
    if result["status"]=="existing" {
        // Only this exact-intent lookup may authorize submission of a retained approval.
        // A page knowing a Job's run ID cannot adopt that Job's unused approval.
        runtime.services.resumable=if result["run"]["status"]=="approved"&&result["run"]["restored"]!=true{Some(id(&result["run"],"id")?)}else{None};
        return Ok(json!({"status":"existing","run":result["run"]}));
    }
    let handle=id(&result,"handle")?;
    runtime.services.offer=Some(Offer{id:request_id.clone(),kind:kind.into(),handle,description,created:Instant::now(),result:None,committing:false,conversation:None,schedule:None});
    Ok(json!({"status":"pending","requestId":request_id}))
}
enum Action {Create{id:String,title:String},Board{handle:String,input:Value,attach:bool},Agent{input:Value,operation:String}}
pub(crate) async fn dispatch(state:&PlatformState,runtimes:&Runtimes,agents:&AgentHost,bridge:Option<&ConversationHost>,label:&str,mut request:Request)->Result<Value,String> {
    if request.method=="agents.scheduledStart"{return Err("PERMISSION_DENIED: scheduled Agent admission is Host-owned".into());}
    let action={
        let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
        let runtime=all.get_mut(label).ok_or("PERMISSION_DENIED: runtime removed")?;runtime.last_seen=Instant::now();
        execution::admit(state,runtime)?;execution::operation(runtime,&request.method)?;let scope=binding(&state,runtime)?;
        if request.method=="agents.start"&&scope.parent.is_some() {
            let policy=agents.schedule_policy()?;
            if let Some(key)=crate::capability_schedules::agent_key(state,&scope,&request.input["input"],&policy)?{request.method="agents.scheduledStart".into();request.input["key"]=json!(key);}
        }
        let input=&request.input;
        if request.method=="services.read" {
            let (id,bytes)=runtime.services.transfer.as_ref().filter(|(id,_)|Some(id.as_str())==input["id"].as_str()).ok_or("PERMISSION_DENIED: result transfer missing")?;let _=id;
            let offset=input["offset"].as_u64().filter(|offset|*offset<=bytes.len() as u64).ok_or("INVALID_INPUT: result offset")? as usize;
            return Ok(json!({"hex":encode(&bytes[offset..bytes.len().min(offset+CHUNK_BYTES)])}));
        }
        if request.method=="services.close" {if runtime.services.transfer.as_ref().is_some_and(|(id,_)|Some(id.as_str())==input["id"].as_str()){runtime.services.transfer=None;}return Ok(Value::Null);}
        if runtime.services.busy {return Err("RESOURCE_BUSY: service operation pending".into());}
        if request.method.starts_with("jobs."){return jobs::dispatch(state,runtime,&request.method,input);}
        match request.method.as_str() {
            "schedules.create"|"schedules.resume"|"board.requestSelection"|"board.requestDelegation"|"conversations.handoff"|"conversations.continue"|"agents.start"=>{let value=begin(&state,&agents,runtime,&scope,&request.method,input)?;return transfer(runtime,value);},
            "schedules.get"|"schedules.list"|"schedules.pause"|"schedules.remove"=>{let value=crate::capability_schedules::call(state,&scope,&request.method,input)?;return transfer(runtime,value);},
            "agents.scheduledStart"=>{
                let proposal=json!({"capabilityId":scope.context.capability_id,"version":scope.context.capability_version,"requestId":crate::capability_authority::nonce()?,"executionId":scope.parent,"key":input["key"],"proposal":input["input"]});
                let begun=agents.begin_bound(state,"main",proposal.clone(),Some(&scope))?;
                let run=if begun["status"]=="existing"{begun["run"].clone()}else{agents.approve(state,"main",json!({"handle":begun["handle"]}))?};
                runtime.services.busy=true;
                Action::Agent{input:json!({"capabilityId":scope.context.capability_id,"version":scope.context.capability_version,"runId":run["id"]}),operation:if begun["status"]=="existing"&&run["status"]!="approved"{"scheduled-get"}else{"scheduled-start"}.into()}
            },
            "review.result"=>{
                let offer=runtime.services.offer.as_mut().filter(|offer|Some(offer.id.as_str())==input["requestId"].as_str()).ok_or("PERMISSION_DENIED: review missing")?;
                if offer.result.is_none()&&offer.created.elapsed()>=Duration::from_secs(900){cancel(&state,offer)?;offer.result=Some(json!({"status":"dismissed"}));}
                let value=offer.result.clone().unwrap_or(json!({"status":"pending"}));return transfer(runtime,value);
            },
            "conversations.create"=>{
                if bridge.is_none(){return Err("UNSUPPORTED_SERVICE: conversation owner unavailable".into());}
                let (id,existing)=crate::capability_conversations::prepare_create(state,&scope,input)?;
                if let Some(value)=existing{return transfer(runtime,value);}
                runtime.services.busy=true;Action::Create{id,title:input["input"]["title"].as_str().unwrap().into()}
            },
            "conversations.get"=>{let value=crate::capability_conversations::get(state,&scope,input)?;return transfer(runtime,value);},
            "agents.available"=>{let value=agents.available(&state,"main",envelope(&scope))?;return transfer(runtime,value);},
            "board.list"|"board.get"|"board.update"=>{let value=crate::capability_board_access::call(state,&scope,&request.method,input)?;return transfer(runtime,value);},
            "board.create"|"board.attachDelivery"=>{
                fields(input,&["input","key"])?;
                let attach=request.method=="board.attachDelivery";
                let handle=state.grant_board_operation_bound(label,&scope.context.capability_id,&scope.context.capability_version,if attach{"board.attachDelivery"}else{"board.create"},Some(&scope))?;
                runtime.services.leases.push(handle.clone());runtime.services.busy=true;
                Action::Board{input:json!({"handle":handle,"input":input["input"],"key":input["key"]}),handle,attach}
            },
            "agents.get"|"agents.cancel"|"agents.resume"=>{
                fields(input,&["id"])?;let mut query=envelope(&scope);query["runId"]=json!(id(input,"id")?);
                if request.method=="agents.resume" && runtime.services.resumable.as_deref()!=query["runId"].as_str(){return Err("PERMISSION_DENIED: resume requires the same approved intent".into());}
                // Bind the retained run before handing work to the existing native owner.
                let current=crate::capability_agent_review::scope(&state,&scope.context.capability_id,&scope.context.capability_version)?;
                if current.installation!=scope.context||current.restore_id!=scope.restored{return Err("PERMISSION_DENIED: Agent runtime changed".into());}
                crate::capability_agent_runs::get(state.data_dir(),&current,query["runId"].as_str().unwrap(),||crate::capability_agent_review::current(state.data_dir(),&current))?;
                if request.method=="agents.resume"{runtime.services.resumable=None;}
                runtime.services.busy=true;Action::Agent{input:query,operation:match request.method.as_str(){"agents.cancel"=>"cancel","agents.resume"=>"start",_=>"get"}.into()}
            },
            _=>return Err("UNSUPPORTED_SERVICE: isolated operation".into()),
        }
    };
    let result=match &action {
        Action::Create{id,title}=>match bridge.unwrap().create_capability_thread(title).await {Ok(thread)=>crate::capability_conversations::created(state,id,&thread),Err(_)=>Err("OUTCOME_UNKNOWN: chat creation may have reached Codex; check Host chats before choosing a new key".into())},
        Action::Board{input,attach,..}=>{
            let result=if *attach{crate::capability_host::board_attach(&state,label,input.clone()).await}else{crate::capability_host::board_create(&state,label,input.clone()).await};
            result.map_err(|e|{let value=serde_json::to_value(e).unwrap();format!("{}: {}",value["code"].as_str().unwrap_or("OUTCOME_UNKNOWN"),value["message"].as_str().unwrap_or("Board operation failed"))})
        },
        Action::Agent{input,operation}=>{agents.run(&state,"main",input.clone(),operation.strip_prefix("scheduled-").unwrap_or(operation)).await.map(|value|if operation.starts_with("scheduled-"){json!({"status":"started","run":value})}else{value})},
    };
    let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let released=if let Action::Board{handle,..}=&action {state.revoke_board_invocation(label,handle).is_ok()}else{true};
    let runtime=all.get_mut(label).ok_or("CANCELLED: runtime stopped; observe retained work after reopening")?;runtime.services.busy=false;
    if let Action::Board{handle,..}=action {if released {runtime.services.leases.retain(|saved|saved!=&handle);}}
    binding(&state,runtime)?;transfer(runtime,result?)
}
fn offer(state:&PlatformState,runtimes:&Runtimes,label:&str,request_id:&str)->Result<Offer,String> {
    let all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get(label).ok_or("PERMISSION_DENIED: runtime removed")?;execution::admit(state,runtime)?;binding(state,runtime)?;
    runtime.services.offer.as_ref().filter(|offer|offer.id==request_id&&offer.created.elapsed()<Duration::from_secs(900)).cloned().ok_or("PERMISSION_DENIED: review expired".into())
}
#[tauri::command]
pub(crate) async fn isolated_offer_details(view:tauri::Webview,bridge:tauri::State<'_,ConversationHost>,state:tauri::State<'_,PlatformState>,runtimes:tauri::State<'_,Runtimes>,label:String,request_id:String)->Result<Value,String> {
    controller(&view)?;let offer=offer(&state,&runtimes,&label,&request_id)?;
    if let Some(review)=&offer.conversation {let target=crate::capability_conversations::target(&state,&bridge,review).await?;let mut details=offer.description.clone();details["destination"]=target;return Ok(details);}
    if offer.kind=="delegation" {crate::capability_delegation::inspect(&state,"main",json!({"handle":offer.handle}))}else{Ok(offer.description)}
}
#[tauri::command]
pub(crate) async fn isolated_offer_targets(view:tauri::Webview,state:tauri::State<'_,PlatformState>,runtimes:tauri::State<'_,Runtimes>,bridge:tauri::State<'_,ConversationHost>,label:String,request_id:String,cursor:Option<String>)->Result<Value,String> {
    controller(&view)?;let offer=offer(&state,&runtimes,&label,&request_id)?;
    if offer.kind!="handoff"{return Err("PERMISSION_DENIED: not a conversation review".into());}
    crate::conversation_handoff_host::targets(&state,&bridge,"main",json!({"handle":offer.handle,"cursor":cursor})).await
}
#[tauri::command]
pub(crate) fn isolated_offer_dismiss(view:tauri::Webview,state:tauri::State<'_,PlatformState>,runtimes:tauri::State<'_,Runtimes>,label:String,request_id:String)->Result<(),String> {
    controller(&view)?;let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get_mut(&label).ok_or("PERMISSION_DENIED: runtime removed")?;
    let offer=runtime.services.offer.as_mut().filter(|offer|offer.id==request_id).ok_or("PERMISSION_DENIED: review missing")?;
    if offer.committing{return Err("RESOURCE_BUSY: approval pending".into());}
    if offer.result.is_none(){cancel(&state,offer)?;offer.result=Some(json!({"status":"dismissed"}));}Ok(())
}
#[tauri::command]
pub(crate) async fn isolated_offer_confirm(view:tauri::Webview,app:tauri::AppHandle,label:String,request_id:String,choice:Value)->Result<Value,String> {
    controller(&view)?;confirm(&app,&label,&request_id,choice).await
}
async fn confirm(app:&tauri::AppHandle,label:&str,request_id:&str,choice:Value)->Result<Value,String> {
    let state=app.state::<PlatformState>();let runtimes=app.state::<Runtimes>();
    let review=offer(&state,&runtimes,label,request_id)?;
    if let Some(result)=review.result{return Ok(result);}
    let context={let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;let runtime=all.get_mut(label).ok_or("PERMISSION_DENIED: runtime removed")?;
        let current=runtime.services.offer.as_mut().filter(|offer|offer.id==request_id).ok_or("PERMISSION_DENIED: review missing")?;
        if current.committing{return Err("RESOURCE_BUSY: approval pending".into());}current.committing=true;runtime.context.clone()};
    let result=async {match review.kind.as_str(){
        "schedule"=>crate::capability_schedules::commit(&state,&app.state::<AgentHost>(),review.schedule.as_ref().ok_or("PERMISSION_DENIED: schedule review missing")?,chrono::Utc::now().timestamp()),
        "conversation"=>{
            let proposal=review.conversation.as_ref().ok_or("PERMISSION_DENIED: conversation review missing")?;
            crate::capability_conversations::target(&state,&app.state::<ConversationHost>(),proposal).await?;
            // Recheck the live review after asynchronous target validation and before committing.
            offer(&state,&runtimes,label,request_id)?;
            crate::capability_conversations::commit(&state,proposal)
        },
        "board"=>crate::task_selection::commit(&state,"main",json!({"handle":review.handle,"items":choice})).map(|grant|json!({"status":"selected","grant":grant})),
        "delegation"=>crate::capability_delegation::commit(&state,"main",json!({"handle":review.handle})).map(|receipt|json!({"status":"delegated","receipt":receipt})),
        "handoff"=>crate::conversation_handoff_host::commit(&state,&app.state::<ConversationHost>(),"main",json!({"handle":review.handle,"target":choice})).await.map(|receipt|json!({"status":"handedOff","receipt":receipt})),
        "agent"=>{
            let agents=app.state::<AgentHost>();let approved=agents.approve(&state,"main",json!({"handle":review.handle}))?;
            let run=agents.run(&state,"main",json!({"capabilityId":context.capability_id,"version":context.capability_version,"runId":approved["id"]}),"start").await?;
            Ok(json!({"status":"started","run":run}))
        },
        _=>Err("UNSUPPORTED_SERVICE: review".into()),
    }}.await;
    let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    if let Some(current)=all.get_mut(label).and_then(|runtime|runtime.services.offer.as_mut()).filter(|offer|offer.id==request_id){current.committing=false;if let Ok(value)=&result{current.result=Some(value.clone());}}
    result
}

#[cfg(test)]
#[path="services_tests.rs"]
mod tests;
