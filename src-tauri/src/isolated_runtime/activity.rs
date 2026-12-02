use super::*;
pub(crate) fn target(state:&PlatformState,runtime:&Runtime,installed:&crate::capability_runtime::InstalledCapability,value:&Value)->Result<Value,String>{
    let id=value["documentId"].as_str().ok_or("INVALID_INPUT: activity document target")?;
    if value["kind"]!="library-document"{return Err("INVALID_INPUT: activity target kind".into());}
    if let Some(grant)=value["grantId"].as_str(){
        if !installed.manifest.permissions.contains(&CapabilityPermission::DocumentsReadSelected){return Err("PERMISSION_DENIED: selected activity target".into());}
        let source=crate::document_grants::read_selected_unlocked(state.data_dir(),&runtime.context,grant,id)?;
        let canonical=serde_json::to_value(source.reference).map_err(|e|e.to_string())?;
        if *value!=canonical{return Err("PERMISSION_DENIED: selected activity target changed".into());}Ok(canonical)
    }else{
        let doc=crate::document_library::read_unlocked(state.data_dir(),id)?;
        if doc.capability_id!=runtime.context.capability_id{return Err("PERMISSION_DENIED: activity target belongs to another package".into());}
        Ok(json!({"kind":"library-document","documentId":doc.id,"title":doc.title}))
    }
}
pub(crate) fn dispatch(state:&PlatformState,runtime:&mut Runtime,installed:&crate::capability_runtime::InstalledCapability,method:&str,input:&Value)->Result<Value,String>{
    let permission=if method=="activity.write"{CapabilityPermission::ActivityWrite}else{CapabilityPermission::ActivityRead};
    if !installed.manifest.permissions.contains(&permission){return Err("PERMISSION_DENIED: activity permission missing".into());}
    match method {
        "activity.write"=>{
            crate::activity_store::validate_input(input)?;let mut event=input.clone();if let Some(value)=input.get("target"){event["target"]=target(state,runtime,installed,value)?;}
            crate::activity_store::write(state.data_dir(),&runtime.context.capability_id,event,runtime.execution.as_ref().and_then(|run|run.parent.as_deref()).and_then(|parent|parent.rsplit_once(':').map(|(task,_)|task)))?;Ok(Value::Null)
        },
        "activity.list"=>{
            if input.as_object().is_none_or(|object|object.keys().any(|key|!["limit","before"].contains(&key.as_str()))){return Err("INVALID_INPUT: activity query".into());}
            let limit=input.get("limit").map_or(Some(50),Value::as_u64).filter(|n|(1..=100).contains(n)).ok_or("INVALID_INPUT: activity limit")? as usize;
            let mut events=crate::activity_store::read(state.data_dir())?.into_iter().filter(|row|row["source"]==runtime.context.capability_id).collect::<Vec<_>>();
            events.sort_by(|a,b|b["occurredAt"].as_str().cmp(&a["occurredAt"].as_str()).then_with(||b["id"].as_str().cmp(&a["id"].as_str())));
            let offset=if let Some(before)=input.get("before"){events.iter().position(|row|row["id"]==*before).map(|n|n+1).ok_or("PERMISSION_DENIED: activity cursor is not in this package")?}else{0};
            let page=events.iter().skip(offset).take(limit).cloned().collect::<Vec<_>>();let next=if offset+page.len()<events.len(){page.last().map(|row|row["id"].clone())}else{None};
            services::transfer(runtime,json!({"events":page,"nextCursor":next}))
        },
        _=>Err("UNSUPPORTED_SERVICE: activity operation".into()),
    }
}
