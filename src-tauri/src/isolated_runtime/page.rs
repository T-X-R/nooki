//! Declared page targets and cooperative draft decisions. Only the Host opens or leaves a page.
use super::*;
#[derive(Clone,Debug,Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields)]
pub struct Editor { pub page:String, #[serde(default="empty")] pub parameters:Value }
fn empty()->Value {json!({})}
#[derive(Clone,Debug,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct Target { pub capability_id:String, pub page:String, #[serde(default="empty")] pub parameters:Value, #[serde(default)] pub resource:Option<Resource> }
#[derive(Clone,Debug,Serialize,Deserialize)]
#[serde(tag="kind",rename_all="kebab-case",deny_unknown_fields)]
pub enum Resource {
  Artifact { #[serde(rename="artifactId")] artifact_id:String,revision:String,title:String },
  LibraryDocument { #[serde(rename="documentId")] document_id:String,revision:String,title:String },
}
impl Resource { fn kind(&self)->&str {match self{Self::Artifact{..}=>"artifact",Self::LibraryDocument{..}=>"document"}} }
#[derive(Default)]
pub(crate) struct Page {context_key:String,pub(crate) parameters:Value,pub(crate) resources:Value,registered:bool,leave:Option<Value>,pub(crate) navigation:Option<Value> }
impl Page {pub(crate) fn new(parameters:Value,resources:Value,context_key:String)->Self {Self{context_key,parameters,resources,..Self::default()}}}
pub(crate) fn validate(entry:&Value,parameters:&Value,resource:Option<&Resource>)->Result<(),String> {
  if !parameters.is_object() || serde_json::to_vec(parameters).map_err(|e|e.to_string())?.len()>16*1024{return Err("INVALID_INPUT: page parameters".into());}
  if let Some(schema)=entry.get("parametersSchema") {
    let validator=jsonschema::options().with_draft(jsonschema::Draft::Draft202012).offline().build(schema).map_err(|_|"INVALID_INPUT: page parameter schema")?;
    if !validator.is_valid(parameters){return Err("INVALID_INPUT: page parameters do not match its schema".into());}
  }else if parameters!=&json!({}){return Err("INVALID_INPUT: page does not declare parameters".into());}
  if resource.is_some_and(|r|entry["resourceKinds"].as_array().is_none_or(|kinds|!kinds.iter().any(|k|k==r.kind()))){return Err("UNSUPPORTED_SERVICE: page does not accept this resource kind".into());} Ok(())
}
pub(crate) fn validate_editor(installed:&crate::capability_runtime::InstalledCapability,editor:&Editor)->Result<(),String> {
  if !installed.manifest.permissions.contains(&CapabilityPermission::ArtifactsReadSelected){return Err("PERMISSION_DENIED: artifact editor requires selected-file reads".into());}
  if serde_json::to_vec(editor).map_err(|e|e.to_string())?.len()>2048{return Err("RESOURCE_LIMIT: editor target".into());}
  let manifest=&installed.archive.as_ref().ok_or("UNSUPPORTED_SERVICE: isolated editor required")?["manifest"];
  let entry=manifest["entries"]["pages"].get(&editor.page).ok_or("INVALID_INPUT: undeclared editor")?;
  validate(entry,&editor.parameters,Some(&Resource::Artifact{artifact_id:String::new(),revision:String::new(),title:String::new()}))
}
fn resource_metadata(root:&std::path::Path,resource:&Resource)->Result<Value,String> {
  match resource {
    Resource::Artifact{artifact_id,revision,..}=>{
      let file=crate::artifact_store::list(root)?.into_iter().find(|file|file.reference.artifact_id==*artifact_id&&file.reference.revision==*revision).ok_or("RESOURCE_UNAVAILABLE: retained file revision missing")?;
      Ok(json!({"title":file.reference.title,"mediaType":file.input.media_type}))
    },
    Resource::LibraryDocument{document_id,revision,..}=>{
      let document=crate::document_library::read_unlocked(root,document_id)?;
      if document.updated_at!=*revision&&document.revision.as_deref()!=Some(revision){return Err("CONFLICT: document revision changed; select its current version".into());}
      Ok(json!({"title":document.title,"mediaType":"text/markdown"}))
    },
  }
}
fn shape(target:&Target)->Result<(),String>{
  if target.capability_id.is_empty()||target.capability_id.len()>120||target.page.is_empty()||target.page.len()>64||serde_json::to_vec(target).map_err(|e|e.to_string())?.len()>24*1024{return Err("INVALID_INPUT: page target".into());}Ok(())
}
pub(crate) fn review_stamp(context:&InvocationContext,restored:&Option<String>,target:&Target)->Result<String,String>{shape(target)?;Ok(crate::artifact_store::digest(&serde_json::to_vec(&(context,restored,target)).map_err(|e|e.to_string())?))}
pub(crate) fn inspect(state:&PlatformState,target:&Target)->Result<Value,String> {
  shape(target)?;
  let _data=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data changing")?;
  crate::user_data::ensure_restore_complete(state.data_dir())?;
  let installed=state.list_capabilities()?.into_iter().find(|item|item.manifest.id==target.capability_id&&item.enabled).ok_or("RESOURCE_UNAVAILABLE: editor missing or disabled")?;
  let context=state.isolated_context(&target.capability_id,&installed.manifest.version)?;
  let bytes=state.isolated_archive(&context)?;let package=crate::package_v2::inspect(&bytes)?;
  let entry=package.manifest["entries"]["pages"].get(&target.page).ok_or("RESOURCE_UNAVAILABLE: editor page no longer declared")?;
  validate(entry,&target.parameters,target.resource.as_ref())?;
  if let Some(resource)=&target.resource {
    let permission=if resource.kind()=="artifact"{CapabilityPermission::ArtifactsReadSelected}else{CapabilityPermission::DocumentsReadSelected};
    if !installed.manifest.permissions.contains(&permission){return Err("PERMISSION_DENIED: editor has no selected-resource permission".into());}
  }
  Ok(json!({"name":installed.manifest.name,"version":installed.manifest.version,"review":format!("{}:{}",review_stamp(&context,&crate::user_data::restored_id(state.data_dir())?,target)?,crate::capability_authority::nonce()?),"resource":target.resource.as_ref().map(|resource|resource_metadata(state.data_dir(),resource)).transpose()?}))
}
// Called only by the main-view open command after the user's navigation confirmation.
pub(crate) fn resources(state:&PlatformState,context:&InvocationContext,target:&Target,restored:&Option<String>,review:&str)->Result<Value,String> {
  let (stamp,id)=review.split_once(':').filter(|(_,id)|id.len()==64&&id.bytes().all(|b|b.is_ascii_hexdigit())).ok_or("INVALID_INPUT: page review")?;
  if review_stamp(context,restored,target)?!=stamp{return Err("CONFLICT: editor or data changed after navigation review".into());}
  let Some(resource)=&target.resource else{return Ok(json!({}));};
  match resource {
    Resource::Artifact{artifact_id,..}=>{
      let _data=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data changing")?;
      state.with_isolated_context(context,|installed|{
        let _library=crate::library_management::DATA_LOCK.lock().map_err(|_|"Library unavailable")?;
        crate::user_data::ensure_restore_complete(state.data_dir())?;
        if crate::user_data::restored_id(state.data_dir())?!=*restored{return Err("PERMISSION_DENIED: data restored during navigation".into());}
        if !installed.manifest.permissions.contains(&CapabilityPermission::ArtifactsReadSelected){return Err("PERMISSION_DENIED: selected file permission".into());}
        resource_metadata(state.data_dir(),resource)?;
        Ok(json!({"artifactGrant":crate::artifact_access::grant(state.data_dir(),context,restored,id,"Open retained file in editor",&[artifact_id.clone()],&[])?}))
      })
    },
    Resource::LibraryDocument{document_id,..}=>{
      let mut selection=crate::document_selection::scoped(context.clone(),restored.clone(),id.into(),"Open retained document in editor".into(),1)?;
      if let Resource::LibraryDocument{revision,..}=resource {selection.expected_revision=Some((document_id.clone(),revision.clone()));}
      let grant=crate::document_selection::commit_scoped(state,&mut selection,id,vec![document_id.clone()])?;
      Ok(json!({"documentGrant":grant}))
    },
  }
}
pub(crate) fn dispatch(runtime:&mut Runtime,method:&str,input:&Value)->Result<Value,String> {
  if runtime.execution.is_some()||runtime.continuing.is_some(){return Err("UNSUPPORTED_SERVICE: page lifecycle requires a page".into());}
  match method {
    "page.context"=>Ok(json!({"contextKey":runtime.page.context_key,"parameters":runtime.page.parameters,"resources":runtime.page.resources})),
    "page.register"=>{runtime.page.registered=true;Ok(Value::Null)},
    "page.poll"=>Ok(runtime.page.leave.as_ref().filter(|r|r["status"]=="pending").cloned().unwrap_or(Value::Null)),
    "page.reply"=>{
      let pending=runtime.page.leave.as_mut().filter(|r|r["id"]==input["id"]&&r["status"]=="pending").ok_or("CONFLICT: page decision expired")?;
      if serde_json::to_vec(input).map_err(|e|e.to_string())?.len()>4096{return Err("RESOURCE_LIMIT: page reply".into());}
      if input["error"].is_string(){pending["status"]=json!("failed");pending["error"]=input["error"].clone();}
      else if input["dirty"].is_boolean(){pending["status"]=json!("done");pending["dirty"]=input["dirty"].clone();pending["title"]=json!(input["title"].as_str().unwrap_or("Draft").chars().take(240).collect::<String>());}
      else{return Err("INVALID_INPUT: draft state".into());}Ok(Value::Null)
    },
    "navigation.openCapability"=>{
      let target:Target=serde_json::from_value(input.clone()).map_err(|_|"INVALID_INPUT: declared page target")?;shape(&target)?;
      if runtime.page.navigation.as_ref().is_some_and(|r|r["status"]=="pending"){return Err("RESOURCE_BUSY: navigation pending".into());}
      let id=crate::capability_authority::nonce()?;runtime.page.navigation=Some(json!({"id":id,"target":target,"status":"pending"}));Ok(json!({"id":id}))
    },
    "navigation.result"=>runtime.page.navigation.as_ref().filter(|r|r["id"]==input["id"]).cloned().ok_or("PERMISSION_DENIED: navigation request".into()),
    _=>Err("UNSUPPORTED_SERVICE: page operation".into()),
  }
}
#[tauri::command]
pub fn capability_page_inspect(view:tauri::Webview,state:tauri::State<'_,PlatformState>,target:Target)->Result<Value,String>{controller(&view)?;availability()?;inspect(&state,&target)}
#[tauri::command]
pub fn isolated_page_leave(view:tauri::Webview,runtimes:tauri::State<'_,Runtimes>,label:String,action:String,id:Option<String>)->Result<Value,String>{
  controller(&view)?;let mut all=runtimes.0.lock().map_err(|_|"Runtimes unavailable")?;let runtime=all.get_mut(&label).ok_or("RESOURCE_UNAVAILABLE: page closed")?;
  if action=="result"{return runtime.page.leave.as_ref().filter(|r|Some(r["id"].as_str().unwrap())==id.as_deref()).cloned().ok_or("CONFLICT: leave request".into());}
  if !["inspect","save","discard"].contains(&action.as_str()){return Err("INVALID_INPUT: leave action".into());}
  let id=crate::capability_authority::nonce()?;
  runtime.page.leave=Some(if runtime.page.registered{json!({"id":id,"action":action,"status":"pending"})}else{json!({"id":id,"status":"done","dirty":false})});Ok(runtime.page.leave.clone().unwrap())
}
#[tauri::command]
pub fn isolated_navigation_finish(view:tauri::Webview,runtimes:tauri::State<'_,Runtimes>,label:String,id:String,status:String)->Result<(),String>{
  controller(&view)?;if !["opened","dismissed","unavailable"].contains(&status.as_str()){return Err("INVALID_INPUT: navigation result".into());}
  let mut all=runtimes.0.lock().map_err(|_|"Runtimes unavailable")?;
  let request=all.get_mut(&label).and_then(|r|r.page.navigation.as_mut()).filter(|r|r["id"]==id).ok_or("CONFLICT: navigation request")?;request["status"]=json!(status);Ok(())
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn declared_editor_targets_bind_parameters_and_resources_without_grant_tokens() {
    let entry=json!({"parametersSchema":{"type":"object","properties":{"tab":{"enum":["edit"]}},"required":["tab"],"additionalProperties":false},"resourceKinds":["artifact"]});
    let file=Resource::Artifact{artifact_id:"id".into(),revision:"revision".into(),title:"File".into()};
    assert!(validate(&entry,&json!({"tab":"edit"}),Some(&file)).is_ok());
    assert!(validate(&entry,&json!({}),Some(&file)).is_err());
    assert!(validate(&entry,&json!({"tab":"edit","command":"run"}),Some(&file)).is_err());
    assert!(validate(&json!({"resourceKinds":["document"]}),&json!({}),Some(&file)).is_err());
    assert!(serde_json::from_value::<Target>(json!({"capabilityId":"example.editor","page":"main","resource":{"kind":"artifact","artifactId":"id","revision":"r","title":"F","grantId":"foreign"}})).is_err());
    let _serial=super::super::tests::SERIAL.lock().unwrap();
    let root=std::env::temp_dir().join(format!("nooki-editor-target-{}",crate::capability_authority::nonce().unwrap()));
    let state=PlatformState::load(root.clone()).unwrap();let runtimes=Runtimes::default();
    state.activate_archive(&super::super::tests::archive("example.editor",true),None).unwrap();super::super::tests::register(&runtimes,&state,"example.editor","page");
    let target=Target{capability_id:"example.editor".into(),page:"main".into(),parameters:json!({}),resource:None};
    assert!(inspect(&state,&target).is_ok());
    let context=state.isolated_context("example.editor","1.0.0").unwrap();
    let stamp=format!("{}:{}",review_stamp(&context,&None,&target).unwrap(),crate::capability_authority::nonce().unwrap());
    assert!(resources(&state,&context,&target,&None,&stamp).is_ok());
    assert!(resources(&state,&context,&target,&Some("restored".into()),&stamp).is_err());
    let changed=InvocationContext{generation:"replacement".into(),..context.clone()};assert!(resources(&state,&changed,&target,&None,&stamp).is_err());
    let source=state.publish_document("example.editor",crate::document_library::DocumentPublication{key:"source".into(),title:"Source".into(),collection_key:"notes".into(),collection_name:"Notes".into(),document_date:"2026-12-02".into(),content:"Original".into()}).unwrap();
    let mut selection=crate::document_selection::scoped(context.clone(),None,crate::capability_authority::nonce().unwrap(),"Open exact revision".into(),1).unwrap();
    selection.expected_revision=Some((source.id.clone(),"outdated".into()));
    assert!(crate::document_selection::commit_scoped(&state,&mut selection,&crate::capability_authority::nonce().unwrap(),vec![source.id]).unwrap_err().contains("CONFLICT"));
    assert!(inspect(&state,&Target{page:"missing".into(),..target.clone()}).is_err());
    let mut all=runtimes.0.lock().unwrap();let runtime=all.get_mut("page").unwrap();
    dispatch(runtime,"page.register",&Value::Null).unwrap();
    runtime.page.leave=Some(json!({"id":"decision","action":"save","status":"pending"}));
    assert!(dispatch(runtime,"page.reply",&json!({"id":"other","dirty":false})).is_err());
    dispatch(runtime,"page.reply",&json!({"id":"decision","error":"Save failed"})).unwrap();assert_eq!(runtime.page.leave.as_ref().unwrap()["status"],"failed");
    drop(all);state.uninstall_capability("example.editor").unwrap();assert!(inspect(&state,&target).is_err());
    std::fs::remove_dir_all(root).unwrap();
  }
}
