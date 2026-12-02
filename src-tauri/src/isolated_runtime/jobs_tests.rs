use super::*;
use std::io::Write;
fn archive(id:&str)->Vec<u8>{
    let mut manifest:Value=serde_json::from_str(include_str!("../../../examples/isolated-job-notes/manifest.json")).unwrap();manifest["id"]=json!(id);manifest["version"]=json!("1.0.0");
    let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for(name,content)in[("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into()),("collect.js","export async function run(){return null}".into()),("assemble.js","export async function run(){return null}".into()),("style.css","body{}".into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(content.as_bytes()).unwrap();}zip.finish().unwrap().into_inner()
}
#[test]
fn page_jobs_admit_exact_intent_reopen_scope_and_retry_without_duplicate_records(){
    let _serial=super::super::tests::SERIAL.lock().unwrap();let root=std::env::temp_dir().join(format!("nooki-page-jobs-{}",crate::capability_authority::nonce().unwrap()));let state=PlatformState::load(root.clone()).unwrap();
    for id in ["example.notes","example.peer"]{state.activate_archive(&archive(id),None).unwrap();}
    let runtimes=Runtimes::default();super::super::tests::register(&runtimes,&state,"example.notes","page");super::super::tests::register(&runtimes,&state,"example.peer","peer");
    let call=|label:&str,method:&str,input:Value|->Result<Value,String>{
        let transfer={let mut all=runtimes.0.lock().unwrap();dispatch(&state,all.get_mut(label).unwrap(),method,&input)?};
        let mut bytes=Vec::new();let host=crate::capability_agent_host::AgentHost::default();
        for offset in (0..transfer["bytes"].as_u64().unwrap() as usize).step_by(CHUNK_BYTES){let part=tauri::async_runtime::block_on(services::dispatch(&state,&runtimes,&host,None,label,services::Request{method:"services.read".into(),input:json!({"id":transfer["id"],"offset":offset})}))?;bytes.extend(decode(part["hex"].as_str().unwrap())?);}
        Ok(serde_json::from_slice(&bytes).unwrap())
    };
    assert!(call("page","jobs.start",json!({"job":"unknown","key":"one","input":{}})).is_err());
    assert!(call("page","jobs.start",json!({"job":"collect","key":"one","input":{"title":0}})).is_err());
    let input=json!({"job":"collect","key":"one","input":{"title":"My bundle"}});call("page","jobs.start",input.clone()).unwrap();
    let request=runtimes.0.lock().unwrap()["page"].services.job.clone().unwrap();let admission=Admission{label:"page".into(),request_id:request.id.clone()};
    let record=json!({"id":request.task_id,"packageContext":request.context,"capabilityId":"example.notes","capabilityVersion":"1.0.0","job":"collect","input":{"title":"My bundle"},"status":"running","stage":null,"attempt":1,"checkpoints":{},"result":null,"error":null,"createdAt":"now","updatedAt":"now"});
    let mut changed=record.clone();changed["input"]["title"]=json!("Changed");assert!(write(&state,&runtimes,&admission,&[changed]).is_err());
    write(&state,&runtimes,&admission,&[record.clone()]).unwrap();write(&state,&runtimes,&admission,&[record.clone()]).unwrap();assert_eq!(state.read_tasks().unwrap().len(),1);
    assert!(call("peer","jobs.get",json!({"id":request.task_id})).is_err());assert_eq!(call("peer","jobs.list",json!({})).unwrap()["items"],json!([]));
    // Closing/reopening the page retains work and its idempotency identity.
    runtimes.0.lock().unwrap().remove("page");super::super::tests::register(&runtimes,&state,"example.notes","page");
    assert_eq!(call("page","jobs.start",input.clone()).unwrap()["job"]["id"],request.task_id);
    let mut conflict=input;conflict["input"]["title"]=json!("Different");assert!(call("page","jobs.start",conflict).is_err());
    let mut failed=record.clone();failed["status"]=json!("failed");state.write_tasks(&[failed.clone()]).unwrap();
    call("page","jobs.retry",json!({"id":request.task_id,"attempt":1})).unwrap();let retry=runtimes.0.lock().unwrap()["page"].services.job.clone().unwrap();
    let admission=Admission{label:"page".into(),request_id:retry.id};let mut next=failed;next["status"]=json!("running");next["attempt"]=json!(2);
    write(&state,&runtimes,&admission,&[next]).unwrap();runtimes.0.lock().unwrap().get_mut("page").unwrap().services.job=None;
    assert_eq!(call("page","jobs.retry",json!({"id":request.task_id,"attempt":1})).unwrap()["job"]["attempt"],2);
    assert!(call("page","jobs.cancel",json!({"id":request.task_id,"attempt":1})).is_err());
    state.set_capability_enabled("example.notes",false).unwrap();assert!(call("page","jobs.list",json!({})).is_err());assert!(write(&state,&runtimes,&admission,&[record]).is_err());
    state.set_capability_enabled("example.notes",true).unwrap();super::super::tests::register(&runtimes,&state,"example.notes","page");
    assert_eq!(call("page","jobs.get",json!({"id":request.task_id})).unwrap()["controllable"],false);assert!(call("page","jobs.cancel",json!({"id":request.task_id,"attempt":2})).is_err());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn child_jobs_inherit_authority_and_rebind_only_after_explicit_parent_retry(){
    let _serial=super::super::tests::SERIAL.lock().unwrap();let root=std::env::temp_dir().join(format!("nooki-child-jobs-{}",crate::capability_authority::nonce().unwrap()));let state=PlatformState::load(root.clone()).unwrap();state.activate_archive(&archive("example.notes"),None).unwrap();
    let runtimes=Runtimes::default();super::super::tests::register(&runtimes,&state,"example.notes","parent");
    let context=state.isolated_context("example.notes","1.0.0").unwrap();let stamp=context_stamp(&context,&None).unwrap();let scope=crate::capability_agent_runs::Scope{installation:context,restore_id:None};
    let mut parent_record=json!({"id":"parent","attempt":1,"status":"running","capabilityId":"example.notes","capabilityVersion":"1.0.0","packageContext":stamp});
    let unrelated=json!({"id":"unrelated","attempt":1,"status":"running","capabilityId":"example.notes","capabilityVersion":"1.0.0"});state.write_tasks(&[parent_record.clone(),unrelated.clone()]).unwrap();
    execution::test_job(runtimes.0.lock().unwrap().get_mut("parent").unwrap(),"parent:1",Some("read"));
    let call=|method:&str,input:Value|{let mut all=runtimes.0.lock().unwrap();dispatch(&state,all.get_mut("parent").unwrap(),method,&input)};
    assert!(call("jobs.get",json!({"id":"unrelated"})).is_err());
    let input=json!({"job":"collect","key":"child","input":{"title":"Read only"}});call("jobs.start",input.clone()).unwrap();
    let request=runtimes.0.lock().unwrap()["parent"].services.job.clone().unwrap();assert_eq!(request.parent.as_deref(),Some("parent:1"));assert_eq!(request.effect.as_deref(),Some("read"));
    let admission=Admission{label:"parent".into(),request_id:request.id.clone()};
    let mut child=json!({"id":request.task_id,"attempt":1,"status":"running","capabilityId":"example.notes","capabilityVersion":"1.0.0","packageContext":stamp,"parentExecutionId":"parent:1","executionEffect":"read","job":"collect","input":{"title":"Read only"},"checkpoints":{},"stage":null,"result":null,"error":null,"createdAt":"now","updatedAt":"now"});
    let mut escalated=child.clone();escalated["executionEffect"]=json!("write");assert!(write(&state,&runtimes,&admission,&[parent_record.clone(),unrelated.clone(),escalated]).is_err());
    write(&state,&runtimes,&admission,&[parent_record.clone(),unrelated.clone(),child.clone()]).unwrap();
    assert!(crate::capability_agent_runs::parent_current(&root,&scope,Some(&format!("{}:1",request.task_id))).is_ok());
    runtimes.0.lock().unwrap().get_mut("parent").unwrap().services.job=None;
    call("jobs.start",json!({"job":"collect","key":"queued","input":{"title":"Late child"}})).unwrap();let queued=runtimes.0.lock().unwrap()["parent"].services.job.clone().unwrap();
    assert!(!crate::capability_agent_runs::cancel_parent(&root,"parent:1").unwrap());
    assert!(crate::capability_agent_runs::parent_current(&root,&scope,Some(&format!("{}:1",request.task_id))).is_err());
    let mut late=child.clone();late["id"]=json!(queued.task_id);late["input"]=json!({"title":"Late child"});
    assert!(write(&state,&runtimes,&Admission{label:"parent".into(),request_id:queued.id},&[parent_record.clone(),unrelated.clone(),child.clone(),late]).is_err());
    // Retrying the parent makes a new attempt, but the logical child/key remains the same.
    parent_record["attempt"]=json!(2);child["status"]=json!("cancelled");state.write_tasks(&[parent_record.clone(),unrelated.clone(),child.clone()]).unwrap();
    super::super::tests::register(&runtimes,&state,"example.notes","parent");execution::test_job(runtimes.0.lock().unwrap().get_mut("parent").unwrap(),"parent:2",Some("read"));
    call("jobs.start",input).unwrap();assert!(runtimes.0.lock().unwrap()["parent"].services.job.is_none());assert_eq!(state.read_tasks().unwrap().len(),3);
    call("jobs.retry",json!({"id":request.task_id,"attempt":1})).unwrap();let retry=runtimes.0.lock().unwrap()["parent"].services.job.clone().unwrap();assert_eq!(retry.parent.as_deref(),Some("parent:2"));
    child["attempt"]=json!(2);child["status"]=json!("running");child["parentExecutionId"]=json!("parent:2");write(&state,&runtimes,&Admission{label:"parent".into(),request_id:retry.id},&[parent_record,unrelated,child]).unwrap();
    crate::capability_agent_runs::cancel_parent(&root,"parent:1").unwrap();assert!(crate::capability_agent_runs::parent_current(&root,&scope,Some(&format!("{}:2",request.task_id))).is_ok());
    assert!(execution::operation(&runtimes.0.lock().unwrap()["parent"],"board.create").is_err());
    std::fs::remove_dir_all(root).unwrap();
}
