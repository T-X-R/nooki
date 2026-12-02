use super::*;
use std::io::Write;
fn archive(id:&str)->Vec<u8>{
    let mut manifest:Value=serde_json::from_str(include_str!("../../../examples/isolated-job-notes/manifest.json")).unwrap();manifest["id"]=json!(id);
    let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for(name,content)in[("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into()),("collect.js","export async function run(){return null}".into()),("style.css","body{}".into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(content.as_bytes()).unwrap();}zip.finish().unwrap().into_inner()
}
#[test]
fn page_jobs_admit_exact_intent_reopen_scope_and_retry_without_duplicate_records(){
    let _serial=super::super::tests::SERIAL.lock().unwrap();let root=std::env::temp_dir().join(format!("nooki-page-jobs-{}",crate::capability_authority::nonce().unwrap()));let state=PlatformState::load(root.clone()).unwrap();
    for id in ["example.notes","example.peer"]{state.activate_archive(&archive(id),None).unwrap();}
    let runtimes=Runtimes::default();super::super::tests::register(&runtimes,&state,"example.notes","page");super::super::tests::register(&runtimes,&state,"example.peer","peer");
    let call=|label:&str,method:&str,input:Value|->Result<Value,String>{
        let transfer={let mut all=runtimes.0.lock().unwrap();dispatch(&state,all.get_mut(label).unwrap(),method,&input)?};
        let mut bytes=Vec::new();let host=crate::capability_agent_host::AgentHost::default();
        for offset in (0..transfer["bytes"].as_u64().unwrap() as usize).step_by(CHUNK_BYTES){let part=tauri::async_runtime::block_on(services::dispatch(&state,&runtimes,&host,label,services::Request{method:"services.read".into(),input:json!({"id":transfer["id"],"offset":offset})}))?;bytes.extend(decode(part["hex"].as_str().unwrap())?);}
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
