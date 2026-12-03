//! Read authority for immutable Library files; never inferred from a public reference.
use crate::{artifact_store::{self, Artifact}, capability_authority::InvocationContext, capability_runtime::{PlatformState, CapabilityPermission}};
use serde::{Deserialize, Serialize};
use std::{fs, path::{Path, PathBuf}};
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all="camelCase")]
pub struct Grant { pub id:String, pub capability_id:String, pub capability_version:String, pub purpose:String, pub created_at:String, pub artifacts:Vec<Artifact> }
#[derive(Serialize, Deserialize)]
struct Record { grant:Grant, context:InvocationContext, restored:Option<String> }
fn path(root:&Path,id:&str)->Result<PathBuf,String> {
  if id.len()!=64 || !id.bytes().all(|b|b.is_ascii_hexdigit()) {return Err("INVALID_INPUT: artifact grant ID".into());}
  Ok(root.join("artifact-grants").join(format!("{id}.json")))
}
fn record(root:&Path,id:&str)->Result<Record,String> {
  let path=path(root,id)?;
  if fs::metadata(&path).map_err(|_|"PERMISSION_DENIED: artifact grant unavailable")?.len()>262144 {return Err("RESOURCE_LIMIT: artifact grant".into());}
  let saved:Record=serde_json::from_slice(&fs::read(path).map_err(|e|e.to_string())?).map_err(|e|e.to_string())?;
  if saved.grant.id!=id {return Err("PERMISSION_DENIED: artifact grant identity".into());} Ok(saved)
}
pub(crate) fn revoked(root:&Path,id:&str)->Result<bool,String> {
  match fs::symlink_metadata(path(root,id)?.with_extension("revoked")) {Ok(_)=>Ok(true),Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(false),Err(e)=>Err(e.to_string())}
}
// Callers hold task-data, installation authority and Library locks. Grant files are authority,
// excluded from portable backup; a restore marker invalidates grants already on this device.
pub(crate) fn grant(root:&Path,context:&InvocationContext,restored:&Option<String>,id:&str,purpose:&str,ids:&[String],types:&[String])->Result<Grant,String> {
  if revoked(root,id)? {return Err("PERMISSION_DENIED: artifact access revoked".into());}
  let target=path(root,id)?;
  if target.try_exists().map_err(|e|e.to_string())? {
    let saved=record(root,id)?;
    if saved.context!=*context || saved.restored!=*restored || saved.grant.purpose!=purpose || saved.grant.artifacts.iter().map(|a|&a.reference.artifact_id).collect::<std::collections::BTreeSet<_>>()!=ids.iter().collect() {return Err("CONFLICT: artifact selection changed".into());}
    return Ok(saved.grant);
  }
  let available=artifact_store::list(root)?;
  let mut artifacts=Vec::new();
  for id in ids {
    let file=available.iter().find(|a|a.reference.artifact_id==*id).ok_or("RESOURCE_UNAVAILABLE: selected file missing")?;
    if !types.is_empty() && !types.contains(&file.input.media_type) {return Err("INVALID_INPUT: selected file type".into());}
    artifacts.push(file.clone());
  }
  let grant=Grant{id:id.into(),capability_id:context.capability_id.clone(),capability_version:context.capability_version.clone(),purpose:purpose.into(),created_at:chrono::Utc::now().to_rfc3339(),artifacts};
  fs::create_dir_all(target.parent().unwrap()).map_err(|e|e.to_string())?;
  let pending=target.with_extension("pending");
  let record=Record{grant:grant.clone(),context:context.clone(),restored:restored.clone()};
  fs::write(&pending,serde_json::to_vec(&record).map_err(|e|e.to_string())?).map_err(|e|e.to_string())?;
  fs::File::open(&pending).and_then(|f|f.sync_all()).map_err(|e|e.to_string())?;
  fs::rename(&pending,&target).map_err(|e|e.to_string())?;
  fs::File::open(target.parent().unwrap()).and_then(|f|f.sync_all()).map_err(|_|"OUTCOME_UNKNOWN: artifact grant durability")?;
  Ok(grant)
}
pub(crate) fn selected(root:&Path,context:&InvocationContext,restored:&Option<String>,id:&str,artifact_id:&str,revision:&str)->Result<Artifact,String> {
  if id == "module" {
    if !crate::capability_runtime::module_access::whole_library(root,context)? { return Err("PERMISSION_DENIED: whole-library access required".into()); }
    let artifact = artifact_store::metadata(root,artifact_id)?;
    if artifact.reference.revision != revision { return Err("CONFLICT: file revision changed".into()); }
    return Ok(artifact);
  }
  let saved=record(root,id)?;
  if saved.context!=*context || saved.restored!=*restored || revoked(root,id)? {return Err("PERMISSION_DENIED: artifact access revoked or installation changed".into());}
  saved.grant.artifacts.into_iter().find(|a|a.reference.artifact_id==artifact_id && a.reference.revision==revision).ok_or("PERMISSION_DENIED: file revision outside approved selection".into())
}
#[derive(Serialize)]
pub struct Access { grant:Grant, status:&'static str }
#[tauri::command]
pub fn library_artifact_accesses(view:tauri::Webview,state:tauri::State<'_,PlatformState>)->Result<Vec<Access>,String> {
  if view.label()!="main" {return Err("PERMISSION_DENIED: Host Library only".into());}
  let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: user data changing")?;
  crate::user_data::ensure_restore_complete(root)?;let restored=crate::user_data::restored_id(root)?;
  let _fence=crate::capability_authority::fence(root)?;
  let directory=root.join("artifact-grants");if !directory.exists(){return Ok(vec![]);}
  let mut accesses=Vec::new();
  for entry in fs::read_dir(directory).map_err(|e|e.to_string())? {
    let path=entry.map_err(|e|e.to_string())?.path();if path.extension().and_then(|v|v.to_str())!=Some("json"){continue;}
    let saved=record(root,path.file_stem().and_then(|v|v.to_str()).ok_or("Invalid grant name")?)?;
    let active=crate::capability_runtime::selection_context(root,&saved.context.capability_id,CapabilityPermission::ArtifactsReadSelected).is_ok_and(|context|context==saved.context) && saved.restored==restored;
    let status=if revoked(root,&saved.grant.id)?{"revoked"}else if active{"active"}else{"inactive"};
    accesses.push(Access{grant:saved.grant,status});
  }
  accesses.sort_by(|a,b|b.grant.created_at.cmp(&a.grant.created_at));Ok(accesses)
}
pub(crate) fn revoke(root:&Path,id:&str)->Result<(),String> {
  record(root,id)?;let marker=path(root,id)?.with_extension("revoked");
  fs::write(&marker,b"true").map_err(|e|e.to_string())?;
  fs::File::open(&marker).and_then(|f|f.sync_all()).map_err(|e|e.to_string())?;
  fs::File::open(marker.parent().unwrap()).and_then(|f|f.sync_all()).map_err(|e|e.to_string())
}
#[tauri::command]
pub fn library_artifact_revoke(view:tauri::Webview,state:tauri::State<'_,PlatformState>,id:String)->Result<(),String> {
  if view.label()!="main" {return Err("PERMISSION_DENIED: Host Library only".into());}
  let _data=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data changing")?;
  crate::user_data::ensure_restore_complete(state.data_dir())?;revoke(state.data_dir(),&id)
}
