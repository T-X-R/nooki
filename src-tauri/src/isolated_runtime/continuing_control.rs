//! Bounded, same-installation messages to an already approved continuing service.
use super::*;
#[derive(Clone)]
pub(super) struct Control { id:String, caller:String, input:Value, created:Instant, delivered:bool, result:Option<Value> }
pub(super) fn dispatch(state:&PlatformState, all:&mut BTreeMap<String,Runtime>, records:&[Record], label:&str, method:&str, input:&Value)->Result<Value,String> {
    let caller=all.get(label).ok_or("PERMISSION_DENIED: caller removed")?;
    bound(state,caller,method)?;
    if matches!(method,"continuing.controlBegin"|"continuing.controlResult") {
        let id=text(input,"id")?;
        let record=records.iter().find(|r|r.id==id&&r.owns(caller)&&r.active()).ok_or("PERMISSION_DENIED: active service ownership")?;
        let target=format!("capability-{}",record.id);
        let instance=all.get_mut(&target).and_then(|r|r.continuing.as_mut()).ok_or("RESOURCE_UNAVAILABLE: service stopped")?;
        if method=="continuing.controlResult" {
            let request=instance.controls.values().find(|r|r.caller==label&&Some(r.id.as_str())==input["requestId"].as_str()).ok_or("PERMISSION_DENIED: control request missing")?;
            return request.result.clone().map(Ok).unwrap_or_else(||if request.created.elapsed()>Duration::from_secs(10){Err("OUTCOME_UNKNOWN: service did not acknowledge control; inspect its state".into())}else{Ok(json!({"status":"pending"}))});
        }
        let schema=instance.control_schema.as_ref().ok_or("UNSUPPORTED_SERVICE: service has no control handler")?;
        let value=input.get("input").cloned().ok_or("INVALID_INPUT: control input")?;validate(Some(schema),&value,4096)?;
        instance.controls.retain(|_,r|r.created.elapsed()<Duration::from_secs(30));
        if instance.controls.values().filter(|r|r.result.is_none()&&r.created.elapsed()<Duration::from_secs(10)).count()>=4||instance.controls.len()>=128{return Err("RESOURCE_BUSY: service control capacity".into());}
        let id=crate::capability_authority::nonce()?;
        instance.controls.insert(id.clone(),Control{id:id.clone(),caller:label.into(),input:value,created:Instant::now(),delivered:false,result:None});
        return Ok(json!({"requestId":id}));
    }
    let instance=caller.continuing.as_ref().ok_or("PERMISSION_DENIED: service runtime required")?;
    if method=="continuing.controlPoll" {
        let requests=instance.controls.values().filter(|r|!r.delivered&&r.result.is_none()).cloned().collect::<Vec<_>>();
        let permitted=requests.iter().map(|request|request.created.elapsed()<Duration::from_secs(10)&&all.get(&request.caller).is_some_and(|caller|bound(state,caller,"continuing.controlBegin").is_ok())).collect::<Vec<_>>();
        let instance=all.get_mut(label).unwrap().continuing.as_mut().unwrap();let mut ready=Vec::new();
        for (request,permit) in requests.into_iter().zip(permitted) {
            let current=instance.controls.get_mut(&request.id).unwrap();
            if permit {current.delivered=true;ready.push(json!({"id":request.id,"input":request.input}));}
            else {current.result=Some(json!({"status":"failed","error":"CANCELLED: control caller ended"}));}
        }
        return Ok(Value::Array(ready));
    }
    if method=="continuing.controlReply" {
        let instance=all.get_mut(label).unwrap().continuing.as_mut().unwrap();
        let request=instance.controls.get_mut(input["requestId"].as_str().ok_or("INVALID_INPUT: control request")?).filter(|r|r.delivered&&r.result.is_none()).ok_or("CONFLICT: control reply is not pending")?;
        let result=if let Some(error)=input["error"].as_str(){json!({"status":"failed","error":error.chars().take(400).collect::<String>()})}else{json!({"status":"completed"})};
        request.result=Some(result);return Ok(Value::Null);
    }
    Err("UNSUPPORTED_SERVICE: service control operation".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn local_music_controls_require_current_owner_schema_and_acknowledgement(){
        let _serial=super::super::super::tests::SERIAL.lock().unwrap();
        let root=std::env::temp_dir().join(format!("nooki-service-control-{}",crate::capability_authority::nonce().unwrap()));let state=PlatformState::load(root.clone()).unwrap();
        for id in ["example.music","example.peer"]{state.activate_archive(&super::super::super::media::tests::archive(id),None).unwrap();}
        let runtimes=Runtimes::default();for(id,label)in[("example.music","page"),("example.music","capability-service"),("example.peer","peer")]{super::super::super::tests::register(&runtimes,&state,id,label);}
        let mut all=runtimes.0.lock().unwrap();let runtime=&all["page"];
        let records=vec![Record{id:"service".into(),context:runtime.context.clone(),restored:runtime.restored.clone(),service:"playback".into(),key:"start".into(),input_hash:"input".into(),name:"Music".into(),status:"running".into(),revision:1,state:Value::Null,error:None}];
        all.get_mut("capability-service").unwrap().continuing=Some(Instance{id:"service".into(),input:Value::Null,output:None,control_schema:Some(json!({"type":"object","required":["playing"],"properties":{"playing":{"type":"boolean"}},"additionalProperties":false})),controls:BTreeMap::new()});
        let input=json!({"id":"service","input":{"playing":false}});
        assert!(dispatch(&state,&mut all,&records,"peer","continuing.controlBegin",&input).unwrap_err().starts_with("PERMISSION_DENIED"));
        assert!(dispatch(&state,&mut all,&records,"page","continuing.controlBegin",&json!({"id":"service","input":{"playing":"no"}})).is_err());
        let request=dispatch(&state,&mut all,&records,"page","continuing.controlBegin",&input).unwrap();let query=json!({"id":"service","requestId":request["requestId"]});
        assert_eq!(dispatch(&state,&mut all,&records,"page","continuing.controlResult",&query).unwrap()["status"],"pending");
        let messages=dispatch(&state,&mut all,&records,"capability-service","continuing.controlPoll",&Value::Null).unwrap();assert_eq!(messages[0]["input"],input["input"]);
        dispatch(&state,&mut all,&records,"capability-service","continuing.controlReply",&query).unwrap();
        assert_eq!(dispatch(&state,&mut all,&records,"page","continuing.controlResult",&query).unwrap()["status"],"completed");
        dispatch(&state,&mut all,&records,"page","continuing.controlBegin",&input).unwrap();all.remove("page");
        assert_eq!(dispatch(&state,&mut all,&records,"capability-service","continuing.controlPoll",&Value::Null).unwrap(),json!([]));
        state.set_capability_enabled("example.music",false).unwrap();assert!(dispatch(&state,&mut all,&records,"capability-service","continuing.controlPoll",&Value::Null).is_err());
        drop(all);std::fs::remove_dir_all(root).unwrap();
    }
}
