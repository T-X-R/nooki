use super::*;
use crate::isolated_runtime::tests::{archive,register,SERIAL};
use tokio::io::{AsyncBufReadExt,AsyncWriteExt,BufReader};
#[tokio::test]
async fn scoped_workflow_reuses_real_board_grants_and_retained_handoff_without_model_calls() {
    let _serial=SERIAL.lock().unwrap();
    let root=std::path::PathBuf::from("/tmp").join(format!("nk-work-{}",&crate::capability_authority::nonce().unwrap()[..16]));
    let state=PlatformState::load(root.clone()).unwrap();
    for id in ["example.first","example.peer"] {state.activate_archive(&archive(id,true),None).unwrap();}
    let runtimes=Runtimes::default();register(&runtimes,&state,"example.first","a");register(&runtimes,&state,"example.peer","b");
    let agents=AgentHost::default();
    // Real worker command handler behind a local socket; its Agent executable must never start.
    let listener=tokio::net::UnixListener::bind(root.join("task-worker.sock")).unwrap();let worker_root=root.clone();
    let worker=tokio::spawn(async move {
        let mut worker=crate::task_goals::GoalWorker::new(worker_root,"/missing-agent-must-not-start".into());
        loop {
            let (stream,_)=listener.accept().await.unwrap();let (reader,mut writer)=stream.into_split();let mut line=String::new();
            BufReader::new(reader).read_line(&mut line).await.unwrap();if line.is_empty(){continue;}
            let result=match worker.command(serde_json::from_str(&line).unwrap()).await{Ok(value)=>json!({"result":value}),Err(error)=>json!({"error":error})};
            writer.write_all(format!("{result}\n").as_bytes()).await.unwrap();
        }
    });
    async fn call(state:&PlatformState,runtimes:&Runtimes,agents:&AgentHost,label:&str,method:&str,input:Value)->Result<Value,String> {
        let response=dispatch(state,runtimes,agents,None,label,Request{method:method.into(),input}).await?;
        let all=runtimes.0.lock().unwrap();let (_,bytes)=all[label].services.transfer.as_ref().unwrap();
        assert_eq!(response["bytes"],bytes.len());serde_json::from_slice(bytes).map_err(|e|e.to_string())
    }
    let create=json!({"key":"one","input":{"title":"Follow up","description":"Synthetic retained work"}});
    let task=call(&state,&runtimes,&agents,"a","board.create",create.clone()).await.unwrap();
    assert_eq!(call(&state,&runtimes,&agents,"a","board.create",create).await.unwrap(),task);
    assert_eq!(crate::task_goals::load(&root).unwrap()["cards"][0]["status"],"todo");
    let request=call(&state,&runtimes,&agents,"a","board.requestSelection",json!({"purpose":"Attach notes","operations":["attachDelivery"]})).await.unwrap();
    assert!(request.get("handle").is_none());
    assert!(call(&state,&runtimes,&agents,"b","review.result",json!({"requestId":request["requestId"]})).await.is_err());
    assert!(call(&state,&runtimes,&agents,"a","board.confirm",json!({"items":[task]})).await.is_err());
    let review=runtimes.0.lock().unwrap()["a"].services.offer.clone().unwrap();
    let grant=crate::task_selection::commit(&state,"main",json!({"handle":review.handle,"items":[task]})).unwrap();
    runtimes.0.lock().unwrap().get_mut("a").unwrap().services.offer.as_mut().unwrap().result=Some(json!({"status":"selected","grant":grant}));
    let doc=state.publish_document("example.first",crate::document_library::DocumentPublication{key:"notes".into(),title:"Notes".into(),collection_key:"notes".into(),collection_name:"Notes".into(),document_date:"2026-12-02".into(),content:"Retained notes".into()}).unwrap();
    let attached=call(&state,&runtimes,&agents,"a","board.attachDelivery",json!({"key":"delivery","input":{"grantId":grant["id"],"item":task,"title":"Notes","documents":[{"kind":"library-document","documentId":doc.id,"title":doc.title}]}})).await.unwrap();
    let board=crate::task_goals::load(&root).unwrap();assert_eq!(board["cards"][0]["attachedDeliveries"][0]["documents"][0]["content"],"Retained notes");
    assert_eq!(board["cards"][0]["status"],"todo");
    let handoff=call(&state,&runtimes,&agents,"a","conversations.handoff",json!({"key":"chat","input":{"title":"Notes","text":"Retained notes","sources":[]}})).await.unwrap();
    let review=runtimes.0.lock().unwrap()["a"].services.offer.clone().unwrap();assert_eq!(handoff["requestId"],review.id);
    let receipt=crate::conversation_handoff_selection::commit(&state,"main",json!({"handle":review.handle,"target":{"kind":"new"}}),|_|Ok(())).unwrap();
    runtimes.0.lock().unwrap().get_mut("a").unwrap().services.offer.as_mut().unwrap().result=Some(json!({"status":"handedOff","receipt":receipt}));
    assert_eq!(call(&state,&runtimes,&agents,"a","conversations.handoff",json!({"key":"chat","input":{"title":"Notes","text":"Retained notes","sources":[]}})).await.unwrap()["receipt"],receipt);
    assert_eq!(call(&state,&runtimes,&agents,"a","agents.available",json!({})).await.unwrap(),json!([]));
    assert!(call(&state,&runtimes,&agents,"a","agents.start",json!({"key":"agent","input":{"agentId":"codex","instructions":"Notes","sources":[]}})).await.unwrap_err().starts_with("UNSUPPORTED_SERVICE"));
    // A real native approval record, with a synthetic policy; cancel before any execution.
    let scope={let all=runtimes.0.lock().unwrap();binding(&state,&all["a"]).unwrap()};
    let approval=crate::capability_agent_review::begin_bound(&state,"main",json!({"requestId":"agent-test","capabilityId":"example.first","version":"1.0.0","key":"agent-test","proposal":{"agentId":"codex","instructions":"Synthetic","sources":[]}}),|_|Ok(crate::capability_agent_runs::ResolvedPolicy{digest:"a".repeat(64),component:crate::capability_agent_runs::ComponentIdentity{protocol_revision:2,sha256:"b".repeat(64)}}),Some(&scope)).unwrap();
    let run=crate::capability_agent_review::approve(&state,"main",json!({"handle":approval["handle"]}),|_|Ok(crate::capability_agent_runs::ResolvedPolicy{digest:"a".repeat(64),component:crate::capability_agent_runs::ComponentIdentity{protocol_revision:2,sha256:"b".repeat(64)}})).unwrap();
    assert!(call(&state,&runtimes,&agents,"b","agents.get",json!({"id":run["runId"]})).await.is_err());
    assert!(call(&state,&runtimes,&agents,"a","agents.resume",json!({"id":run["runId"]})).await.unwrap_err().starts_with("PERMISSION_DENIED"));
    assert_eq!(call(&state,&runtimes,&agents,"a","agents.cancel",json!({"id":run["runId"]})).await.unwrap()["status"],"cancelled");
    let delegated=call(&state,&runtimes,&agents,"a","board.requestDelegation",json!({"key":"delegate","input":{"item":attached["item"]}})).await.unwrap();
    let review=runtimes.0.lock().unwrap()["a"].services.offer.clone().unwrap();assert_eq!(delegated["requestId"],review.id);
    assert_eq!(crate::capability_delegation::inspect(&state,"main",json!({"handle":review.handle})).unwrap()["deliveries"][0]["title"],"Notes");
    // Dismissal does not queue the task; independent execution remains a separate Host choice.
    cancel(&state,&review).unwrap();assert_eq!(crate::task_goals::load(&root).unwrap()["cards"][0]["status"],"todo");
    let lease=state.grant_board_operation_bound("a","example.first","1.0.0","board.create",Some(&scope)).unwrap();
    runtimes.0.lock().unwrap().get_mut("a").unwrap().services.leases.push(lease);
    let stale=scope.clone();state.set_capability_enabled("example.first",false).unwrap();state.set_capability_enabled("example.first",true).unwrap();
    assert!(state.grant_board_operation_bound("a","example.first","1.0.0","board.create",Some(&stale)).is_err());
    assert!(crate::task_selection::begin_bound(&state,"main",json!({"requestId":"stale","capabilityId":"example.first","version":"1.0.0","purpose":"Stale","operations":["attachDelivery"],"limit":1}),Some(&stale)).is_err());
    assert!(call(&state,&runtimes,&agents,"a","board.create",json!({"key":"stale","input":{"title":"Denied"}})).await.is_err());
    runtimes.0.lock().unwrap()["a"].services.release(&state,"a").unwrap();
    let fresh=InvocationBinding{context:state.isolated_context("example.first","1.0.0").unwrap(),restored:crate::user_data::restored_id(&root).unwrap(),parent:None};
    let queued=state.grant_board_operation_bound("a","example.first","1.0.0","board.create",Some(&fresh)).unwrap();
    let backup=crate::user_data::capture(&root,BTreeMap::new(),serde_json::to_value(state.list_capabilities().unwrap()).unwrap()).unwrap();
    crate::user_data::restore(&root,&backup,"isolated-work-restore").unwrap();
    assert!(crate::task_worker::request(&root,json!({"op":crate::capability_board::CREATE,"caller":"a","handle":queued,"key":"after-restore","input":{"title":"Denied after restore"}})).await.unwrap_err().starts_with("PERMISSION_DENIED"));
    worker.abort();let _=worker.await;std::fs::remove_dir_all(root).unwrap();
}
