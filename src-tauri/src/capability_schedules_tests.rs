use super::*;
fn stamp(value:&str)->i64{DateTime::parse_from_rfc3339(value).unwrap().timestamp()}
fn input()->Input{Input{title:"Weekly draft".into(),job:"draft".into(),input:json!({}),timezone:"Asia/Shanghai".into(),weekday:1,hour:9,minute:0,missed_run:"skip".into(),source_policy:"selected-snapshots".into(),effect:"draft".into(),agent:None}}
fn archive(id:&str,permissions:Value)->Vec<u8>{
    let manifest=json!({"formatVersion":2,"id":id,"name":"Weekly draft","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.40.0","permissions":permissions,"requiredServices":["jobs"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}},"jobs":{"draft":{"entry":"draft.js","inputSchema":{"type":"object"}}}},"assets":{}});
    let mut zip=zip::ZipWriter::new(std::io::Cursor::new(vec![]));for(name,text)in[("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into()),("draft.js","export function run(){return 'draft'}".into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(text.as_bytes()).unwrap();}zip.finish().unwrap().into_inner()
}
#[test]
fn wall_clock_schedule_skips_dst_gaps_and_uses_first_repeated_instant(){
    let mut i=input();assert_eq!(next(&i,stamp("2026-12-06T23:00:00Z")).unwrap(),stamp("2026-12-07T01:00:00Z"));
    i.timezone="America/New_York".into();i.weekday=7;i.hour=2;i.minute=30;
    assert_eq!(next(&i,stamp("2026-03-07T12:00:00Z")).unwrap(),stamp("2026-03-15T06:30:00Z"));
    i.hour=1;assert_eq!(next(&i,stamp("2026-10-31T12:00:00Z")).unwrap(),stamp("2026-11-01T05:30:00Z"));
    assert_eq!(next(&i,stamp("2026-11-01T05:30:00Z")).unwrap(),stamp("2026-11-08T06:30:00Z"));
}
#[test]
fn approved_occurrences_deduplicate_skip_downtime_and_require_review_after_revocation(){
    let root=std::env::temp_dir().join(format!("nooki-schedule-{}",crate::capability_authority::nonce().unwrap()));let state=PlatformState::load(root.clone()).unwrap();let agents=AgentHost::default();
    state.activate_archive(&archive("example.weekly",json!(["schedules.run","agents.run"])),None).unwrap();state.activate_archive(&archive("example.peer",json!(["schedules.run"])),None).unwrap();state.activate_archive(&archive("example.denied",json!([])),None).unwrap();
    let scope=|id|InvocationBinding{context:state.isolated_context(id,"1.0.0").unwrap(),restored:None,parent:None};let owner=scope("example.weekly");let peer=scope("example.peer");
    let now=stamp("2026-12-06T23:00:00Z");let request=json!({"key":"weekly","input":input()});
    assert!(begin(&state,&scope("example.denied"),&agents,"schedules.create",&request).is_err());
    let(review,_)=begin(&state,&owner,&agents,"schedules.create",&request).unwrap();assert!(load(&root).unwrap().is_empty());let review=review.unwrap();let receipt=commit(&state,&agents,&review,now).unwrap();assert_eq!(commit(&state,&agents,&review,now).unwrap(),receipt);
    let id=receipt["schedule"]["id"].as_str().unwrap();assert!(call(&state,&peer,"schedules.get",&json!({"id":id})).is_err());
    let due=receipt["schedule"]["nextAt"].as_i64().unwrap();assert!(tick(&state,&agents,now,false).unwrap().as_array().unwrap().is_empty());
    let pending=tick(&state,&agents,due,true).unwrap();assert_eq!(pending,tick(&state,&agents,due+1,true).unwrap());let p=&pending[0];
    let mut record=json!({"id":p["id"],"capabilityId":"example.weekly","capabilityVersion":"1.0.0","job":"draft","input":{},"status":"running","attempt":1,"scheduleId":id,"schedulePolicy":p["policy"],"scheduledAt":due,"executionEffect":"draft","packageContext":p["context"]});
    let mut bad=record.clone();bad["executionEffect"]=json!("write");assert!(write(&state,&agents,p["id"].as_str().unwrap(),&[bad]).is_err());write(&state,&agents,p["id"].as_str().unwrap(),&[record.clone()]).unwrap();assert!(tick(&state,&agents,due+2,true).unwrap().as_array().unwrap().is_empty());
    // A synthetic approved policy fixture tests the automatic Agent boundary without a model.
    let policy=json!({"digest":"a".repeat(64),"component":{"protocolRevision":1,"sha256":"b".repeat(64)}});let proposal=json!({"agentId":"codex","instructions":"Draft only","sources":[]});
    let mut ledger=load(&root).unwrap();let s=ledger.get_mut(id).unwrap();s.input.agent=Some(proposal.clone());s.policy=Some(policy.clone());save(&root,&ledger).unwrap();record["schedulePolicy"]=json!(digest(&Some(&policy)).unwrap());state.write_tasks(&[record.clone()]).unwrap();
    let binding=InvocationBinding{parent:Some(format!("{}:1",p["id"].as_str().unwrap())),..owner.clone()};assert_eq!(agent_key(&state,&binding,&proposal,&policy).unwrap(),p["id"].as_str().map(str::to_owned));
    let mut changed=proposal.clone();changed["instructions"]=json!("Unapproved request");assert!(agent_key(&state,&binding,&changed,&policy).is_err());
    record["status"]=json!("completed");state.write_tasks(&[record]).unwrap();assert!(agent_key(&state,&binding,&proposal,&policy).is_err());
    // Restore the no-Agent schedule to exercise the deterministic clock separately.
    let mut ledger=load(&root).unwrap();let s=ledger.get_mut(id).unwrap();s.input.agent=None;s.policy=None;save(&root,&ledger).unwrap();
    let week=due+7*86400;assert!(tick(&state,&agents,week+5,false).unwrap().as_array().unwrap().is_empty());assert_eq!(load(&root).unwrap()[id].last.as_ref().unwrap().state,"missed");
    call(&state,&owner,"schedules.pause",&json!({"id":id})).unwrap();let(r,_)=begin(&state,&owner,&agents,"schedules.resume",&json!({"id":id})).unwrap();commit(&state,&agents,&r.unwrap(),week+10).unwrap();assert!(load(&root).unwrap()[id].next_at>week+10);
    state.set_capability_enabled("example.weekly",false).unwrap();assert!(tick(&state,&agents,week+20,true).unwrap().as_array().unwrap().is_empty());assert_eq!(load(&root).unwrap()[id].status,"needs-review");
    state.set_capability_enabled("example.weekly",true).unwrap();assert!(tick(&state,&agents,week+30,true).unwrap().as_array().unwrap().is_empty());
    state.uninstall_capability("example.weekly").unwrap();assert!(tick(&state,&agents,week+40,true).unwrap().as_array().unwrap().is_empty());assert_eq!(load(&root).unwrap()[id].status,"removed");
    validate_backup(&std::fs::read_to_string(root.join(FILE)).unwrap()).unwrap();std::fs::remove_dir_all(root).unwrap();
}
