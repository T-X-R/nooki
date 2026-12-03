//! Library effects reuse native document grants and publication. Approval stays in the Host view.
use super::*;
use crate::{document_library::DocumentPublication,document_selection::Selection};
const DOCUMENT_BYTES:usize=2_000_000;
#[derive(Default)]
pub(crate) struct Library {review:Option<Review>,read:Option<Read>,upload:Option<Upload>,pub(crate) navigation:Option<Value>,pub(crate) artifact_read:Option<artifacts::Read>}
struct Review {id:String,selection:Selection,limit:usize,created:Instant,artifact_types:Option<Vec<String>>,result:Option<Option<(Value,Vec<u8>)>>}
struct Read {id:String,grant:String,bytes:Vec<u8>,created:Instant}
struct Upload {activity:Option<Value>,dependencies:BTreeMap<String,String>,document:DocumentPublication,bytes:usize,data:Vec<u8>,updated:Instant}
fn string<'a>(input:&'a Value,name:&str)->Result<&'a str,String> {input[name].as_str().filter(|value|!value.is_empty()&&value.len()<=1024).ok_or(format!("INVALID_INPUT: {name}"))}
fn chunk(bytes:&[u8],input:&Value)->Result<Value,String> {
    let offset=input["offset"].as_u64().filter(|n|*n<=bytes.len() as u64).ok_or("INVALID_INPUT: chunk offset")? as usize;
    Ok(json!({"hex":encode(&bytes[offset..bytes.len().min(offset+CHUNK_BYTES)])}))
}
fn review<'a>(library:&'a mut Library,input:&Value)->Result<&'a mut Review,String> {
    let id=string(input,"requestId")?;
    library.review.as_mut().filter(|r|r.id==id).ok_or("PERMISSION_DENIED: selection is not owned by this runtime".into())
}
pub(crate) fn pending(runtime:&Runtime,name:&str)->Value {
    runtime.library.review.as_ref().filter(|review|review.result.is_none()&&review.created.elapsed()<Duration::from_secs(900)).map(|review|json!({
        "requestId":review.id,"purpose":review.selection.purpose,"limit":review.limit,"name":name,
        "capabilityId":runtime.context.capability_id,"version":runtime.context.capability_version,"kind":if review.artifact_types.is_some(){"artifact"}else{"document"},"mediaTypes":review.artifact_types,
    })).unwrap_or(Value::Null)
}
pub(crate) fn dispatch(state:&PlatformState,runtime:&mut Runtime,installed:&crate::capability_runtime::InstalledCapability,method:&str,input:&Value)->Result<Value,String> {
    if method=="documents.listGrants" {
        if !installed.manifest.permissions.contains(&CapabilityPermission::DocumentsReadSelected){return Err("PERMISSION_DENIED: document selection permission missing".into());}
        let grants=crate::document_grants::list_unlocked(state.data_dir(),&runtime.context)?;
        return services::transfer(runtime,serde_json::to_value(grants).map_err(|e|e.to_string())?);
    }
    let library=&mut runtime.library;let root=state.data_dir();let context=&runtime.context;
    let permission=if method.starts_with("documents.publish") {Some(CapabilityPermission::DocumentsPublish)}
        else if method.starts_with("library.") && (if method=="library.begin" {input["kinds"]==json!(["artifact"])} else {library.review.as_ref().is_some_and(|r|r.artifact_types.is_some())}) {Some(CapabilityPermission::ArtifactsReadSelected)}
        else if method!="documents.open" {Some(CapabilityPermission::DocumentsReadSelected)}else{None};
    if permission.is_some_and(|p|!installed.manifest.permissions.contains(&p)){return Err("PERMISSION_DENIED: required Library permission missing".into());}
    if library.upload.as_ref().is_some_and(|u|u.updated.elapsed()>Duration::from_secs(30)){library.upload=None;}
    if library.read.as_ref().is_some_and(|r|r.created.elapsed()>Duration::from_secs(30)){library.read=None;}
    match method {
        "library.begin"=>{
            if input.as_object().is_none_or(|m|m.keys().any(|k|!["purpose","limit","kinds","mediaTypes"].contains(&k.as_str()))) {return Err("INVALID_INPUT: library selection".into());}
            let artifact_types=if input["kinds"]==json!(["artifact"]) {
                let types:Vec<String>=serde_json::from_value(input.get("mediaTypes").cloned().unwrap_or(json!([]))).map_err(|_|"INVALID_INPUT: artifact media types")?;
                if types.len()>16 || types.iter().any(|t|t.is_empty()||t.len()>128) {return Err("INVALID_INPUT: artifact media types".into());} Some(types)
            }else if input["kinds"]==json!(["document"]) && input.get("mediaTypes").is_none_or(|types|*types==json!(["text/markdown"])) {None}
            else {return Err("UNSUPPORTED_SERVICE: select documents or artifacts separately".into());};
            if library.review.as_ref().is_some_and(|r|r.result.is_none()&&r.created.elapsed()<Duration::from_secs(900)){return Err("RESOURCE_BUSY: selection already pending".into());}
            let purpose=input["purpose"].as_str().ok_or("INVALID_INPUT: selection purpose")?.to_owned();
            let limit=input.get("limit").map_or(Some(1),Value::as_u64).filter(|n|(1..=50).contains(n)).ok_or("INVALID_INPUT: selection limit")? as usize;
            let id=crate::capability_authority::nonce()?;
            let selection=crate::document_selection::scoped(context.clone(),runtime.restored.clone(),id.clone(),purpose,limit)?;
            library.review=Some(Review{id:id.clone(),selection,limit,created:Instant::now(),artifact_types,result:None});Ok(json!({"requestId":id}))
        },
        "library.result"|"library.resultChunk"=>{
            let review=review(library,input)?;
            if review.created.elapsed()>=Duration::from_secs(900)&&review.result.is_none(){review.result=Some(None);}
            match &review.result {
                None=>Ok(json!({"status":"pending"})),Some(None)=>Ok(json!({"status":"dismissed"})),
                Some(Some((grant,bytes)))=>{
                    if if review.artifact_types.is_some(){crate::artifact_access::revoked(root,grant["id"].as_str().unwrap())?}else{crate::document_grants::revoked(root,grant["id"].as_str().unwrap())?}{return Err("PERMISSION_DENIED: document grant revoked".into());}
                    if method=="library.resultChunk" {chunk(bytes,input)}else{Ok(json!({"status":"selected","bytes":bytes.len()}))}
                },
            }
        },
        "documents.read"=>{
            let mut source=crate::document_grants::read_selected_unlocked(root,context,string(input,"grantId")?,string(input,"documentId")?)?;
            let bytes=source.content.take().ok_or("PERMISSION_DENIED: no selected content")?.into_bytes();
            if bytes.len()>DOCUMENT_BYTES {return Err("RESOURCE_LIMIT: selected document exceeds 2 MB".into());}
            let id=crate::capability_authority::nonce()?;let size=bytes.len();
            library.read=Some(Read{id:id.clone(),grant:source.reference.grant_id.clone(),bytes,created:Instant::now()});
            let mut result=serde_json::to_value(source).map_err(|_|"RESOURCE_UNAVAILABLE: selected document")?;
            result["transfer"]=json!({"id":id,"bytes":size});Ok(result)
        },
        "documents.readChunk"=>{
            let read=library.read.as_ref().filter(|r|Some(r.id.as_str())==input["id"].as_str()).ok_or("PERMISSION_DENIED: selected transfer missing")?;
            if crate::document_grants::revoked(root,&read.grant)?{return Err("PERMISSION_DENIED: document grant revoked".into());}
            chunk(&read.bytes,input)
        },
        "documents.readClose"=>{if library.read.as_ref().is_some_and(|r|Some(r.id.as_str())==input["id"].as_str()){library.read=None;}Ok(Value::Null)},
        "documents.publishBegin"=>{
            if library.upload.is_some(){return Err("RESOURCE_BUSY: publication already pending".into());}
            if input.as_object().is_none_or(|m|m.keys().any(|k|!["key","title","collectionKey","collectionName","documentDate","bytes","dependencies","activity"].contains(&k.as_str()))) {return Err("INVALID_INPUT: publication metadata".into());}
            let activity=input.get("activity").cloned();
            if let Some(event)=&activity {
                if event.as_object().is_none_or(|object|object.keys().any(|key|!["type","title","key"].contains(&key.as_str()))){return Err("INVALID_INPUT: publication activity".into());}
                crate::activity_store::validate_input(event)?;
            }
            let bytes=input["bytes"].as_u64().filter(|n|*n>0&&*n<=DOCUMENT_BYTES as u64).ok_or("RESOURCE_LIMIT: publication exceeds 2 MB")? as usize;
            let dependencies:BTreeMap<String,String>=serde_json::from_value(input.get("dependencies").cloned().unwrap_or(json!({}))).map_err(|_|"INVALID_INPUT: publication dependencies")?;
            if dependencies.len()>16{return Err("RESOURCE_LIMIT: publication dependencies".into());}
            let mut metadata=input.clone();metadata["content"]=json!("");
            let document=serde_json::from_value(metadata).map_err(|_|"INVALID_INPUT: publication metadata")?;
            library.upload=Some(Upload{activity,dependencies,document,bytes,data:Vec::with_capacity(bytes),updated:Instant::now()});Ok(Value::Null)
        },
        "documents.publishChunk"=>{
            let upload=library.upload.as_mut().ok_or("CONFLICT: publication missing")?;
            if input["offset"].as_u64()!=Some(upload.data.len() as u64){return Err("CONFLICT: publication offset changed".into());}
            let bytes=decode(input["hex"].as_str().ok_or("INVALID_INPUT: publication chunk")?)?;
            if upload.data.len()+bytes.len()>upload.bytes{return Err("RESOURCE_LIMIT: publication exceeds declared bytes".into());}
            upload.data.extend(bytes);upload.updated=Instant::now();Ok(Value::Null)
        },
        "documents.publishCommit"=>{
            let mut upload=library.upload.take().ok_or("CONFLICT: publication missing")?;
            if upload.data.len()!=upload.bytes{return Err("INVALID_INPUT: incomplete publication".into());}
            upload.document.content=String::from_utf8(upload.data).map_err(|_|"INVALID_INPUT: publication must be UTF-8")?;
            upload.document.content=crate::passive_assets::embed(upload.document.content,&upload.dependencies,&runtime.files)?;
            let published=crate::document_library::publish_unlocked(root,&context.capability_id,&installed.manifest.name,upload.document)
                .map_err(|_|"OUTCOME_UNKNOWN: publication did not receive a durable acknowledgement".to_string())?;
            if let Some(mut event)=upload.activity {
                if event.get("key").is_none(){event["key"]=json!(published.id);}
                event["target"]=json!({"kind":"library-document","documentId":published.id,"title":published.title});
                crate::activity_store::write(root,&context.capability_id,event,runtime.execution.as_ref().and_then(|run|run.parent.as_deref()).and_then(|parent|parent.rsplit_once(':').map(|(task,_)|task)))?;
            }
            Ok(Value::Null)
        },
        "documents.publishAbort"=>{library.upload=None;Ok(Value::Null)},
        "documents.open"=>{
            let id=string(input,"documentId")?;
            let reference=if let Some(grant)=input["grantId"].as_str(){
                if !installed.manifest.permissions.contains(&CapabilityPermission::DocumentsReadSelected){return Err("PERMISSION_DENIED: selected document permission missing".into());}
                let source=crate::document_grants::read_selected_unlocked(root,context,grant,id)?;
                let reference=serde_json::to_value(source.reference).map_err(|_|"INVALID_INPUT: reference")?;
                if *input!=reference{return Err("PERMISSION_DENIED: selected reference changed".into());}reference
            }else{
                if input["kind"]!="library-document"{return Err("INVALID_INPUT: document reference".into());}
                let document=crate::document_library::read_unlocked(root,id)?;
                if document.capability_id!=context.capability_id{return Err("PERMISSION_DENIED: document belongs to another package".into());}
                json!({"kind":"library-document","documentId":document.id,"title":document.title})
            };
            library.navigation=Some(json!({"id":crate::capability_authority::nonce()?,"reference":reference}));Ok(Value::Null)
        },
        _=>Err("UNSUPPORTED_SERVICE: document operation unavailable".into()),
    }
}
pub(crate) fn confirm(runtimes:&Runtimes,state:&PlatformState,caller:&str,label:&str,id:&str,ids:Vec<String>)->Result<Value,String> {
    if caller!="main"{return Err("PERMISSION_DENIED: Host approval required".into());}
    let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get_mut(label).ok_or("PERMISSION_DENIED: runtime removed")?;
    execution::admit(state,runtime)?;
    let review=review(&mut runtime.library,&json!({"requestId":id}))?;
    if matches!(review.result,Some(None)){return Err("PERMISSION_DENIED: selection dismissed".into());}
    if review.created.elapsed()>=Duration::from_secs(900){return Err("PERMISSION_DENIED: selection expired".into());}
    let grant=if let Some(types)=&review.artifact_types {
        let ids:Vec<_>=ids.into_iter().collect::<std::collections::BTreeSet<_>>().into_iter().collect();
        if ids.is_empty()||ids.len()>review.limit{return Err("INVALID_INPUT: artifact selection size".into());}
        let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;
        state.with_isolated_context(&review.selection.context,|installed|{
            if !installed.manifest.permissions.contains(&CapabilityPermission::ArtifactsReadSelected){return Err("PERMISSION_DENIED: artifact read permission".into());}
            let _fence=crate::library_management::fence(root)?;let _library=crate::library_management::DATA_LOCK.lock().map_err(|_|"Library unavailable")?;
            crate::user_data::ensure_restore_complete(root)?;
            if crate::user_data::restored_id(root)?!=review.selection.restored{return Err("PERMISSION_DENIED: data restored during selection".into());}
            serde_json::to_value(crate::artifact_access::grant(root,&review.selection.context,&review.selection.restored,&review.id,&review.selection.purpose,&ids,types)?).map_err(|e|e.to_string())
        })?
    }else{serde_json::to_value(crate::document_selection::commit_scoped(state,&mut review.selection,&review.id,ids)?).map_err(|e|e.to_string())?};
    let bytes=serde_json::to_vec(&grant).map_err(|_|"RESOURCE_UNAVAILABLE: grant")?;
    if bytes.len()>256*1024{return Err("RESOURCE_LIMIT: grant metadata exceeds 256 KiB".into());}
    review.result=Some(Some((grant.clone(),bytes)));Ok(grant)
}
#[tauri::command]
pub fn isolated_library_confirm(view:tauri::Webview,state:tauri::State<'_,PlatformState>,runtimes:tauri::State<'_,Runtimes>,label:String,request_id:String,ids:Vec<String>)->Result<Value,String> {
    confirm(&runtimes,&state,view.label(),&label,&request_id,ids)
}
#[tauri::command]
pub fn isolated_library_dismiss(view:tauri::Webview,runtimes:tauri::State<'_,Runtimes>,label:String,request_id:String)->Result<(),String> {
    controller(&view)?;let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get_mut(&label).ok_or("PERMISSION_DENIED: runtime removed")?;
    let review=review(&mut runtime.library,&json!({"requestId":request_id}))?;
    if review.result.is_none(){review.result=Some(None);}Ok(())
}
#[tauri::command]
pub fn isolated_document_take(view:tauri::Webview,runtimes:tauri::State<'_,Runtimes>,label:String,id:String)->Result<Value,String> {
    controller(&view)?;let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
    let runtime=all.get_mut(&label).ok_or("PERMISSION_DENIED: runtime removed")?;
    if runtime.library.navigation.as_ref().is_none_or(|request|request["id"]!=id){return Err("CONFLICT: navigation changed".into());}
    Ok(runtime.library.navigation.take().unwrap()["reference"].clone())
}
