//! Immutable Host-owned files. Caller holds task-data and Library locks.
use crate::capability_authority::InvocationContext;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{fs, io::Write, path::Path};
use tauri::Manager;
pub const MAX_BYTES: usize = 16 * 1024 * 1024;
const ROOT: &str = "artifact-library";
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Input { pub title: String, pub file_name: String, pub media_type: String, pub bytes: usize, #[serde(default,skip_serializing_if="Option::is_none")] pub editor:Option<crate::isolated_runtime::page::Editor>, #[serde(default)] pub sha256: String }
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Reference { pub kind: String, pub artifact_id: String, pub revision: String, pub title: String }
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Artifact { pub reference: Reference, #[serde(flatten)] pub input: Input, pub producer: String, pub created_at: String }
#[derive(Clone, Serialize, Deserialize)]
struct Record { artifact: Artifact, context: InvocationContext, restored: Option<String>, key: String }
pub fn digest(bytes: &[u8]) -> String { format!("{:x}", Sha256::digest(bytes)) }
fn valid_digest(value: &str) -> bool { value.len() == 64 && value.bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c)) }
pub fn validate_metadata(input: &Input) -> Result<(), String> {
  let extension = input.file_name.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
  let allowed = match input.media_type.as_str() {
    "image/png" => extension == "png", "image/jpeg" => ["jpg", "jpeg"].contains(&extension.as_str()), "image/webp" => extension == "webp", "image/gif" => extension == "gif",
    "audio/wav" => extension == "wav", "audio/mpeg" => extension == "mp3", "audio/ogg" => extension == "ogg",
    "text/plain" => extension == "txt", "application/json" => extension == "json", "application/pdf" => extension == "pdf",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation" => extension == "pptx", _ => false,
  };
  if !allowed || input.title.trim().is_empty() || input.title.len() > 240 || input.file_name.is_empty() || input.file_name.len() > 180
    || input.file_name.chars().any(|c| c.is_control() || matches!(c, '/' | '\\' | ':')) || input.bytes > MAX_BYTES {
    return Err("INVALID_INPUT: artifact metadata, type or size".into());
  } Ok(())
}
fn validate(input: &Input) -> Result<(), String> {
  validate_metadata(input)?; if !valid_digest(&input.sha256) { return Err("INVALID_INPUT: artifact digest".into()); } Ok(())
}
fn identity(context: &InvocationContext, restored: &Option<String>, key: &str) -> Result<String, String> {
  if key.is_empty() || key.len() > 128 { return Err("INVALID_INPUT: artifact idempotency key".into()); }
  Ok(digest(&serde_json::to_vec(&(context, restored, key)).map_err(|e| e.to_string())?))
}
fn record(root: &Path, id: &str) -> Result<Record, String> {
  if !valid_digest(id) { return Err("INVALID_INPUT: artifact ID".into()); }
  let path = root.join(ROOT).join(id).join("metadata.json");
  if fs::metadata(&path).map_err(|e| e.to_string())?.len() > 8192 { return Err("RESOURCE_LIMIT: artifact metadata".into()); }
  let value: Record = serde_json::from_slice(&fs::read(path).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
  validate(&value.artifact.input)?;
  if value.artifact.reference.artifact_id != id || value.artifact.reference.revision != value.artifact.input.sha256 || value.artifact.reference.kind != "artifact" { return Err("RESOURCE_UNAVAILABLE: corrupt artifact identity".into()); }
  Ok(value)
}
pub fn replay(root: &Path, context: &InvocationContext, restored: &Option<String>, key: &str, input: &Input) -> Result<Option<Reference>, String> {
  validate(input)?; let id = identity(context, restored, key)?;
  if !root.join(ROOT).join(&id).try_exists().map_err(|e| e.to_string())? { return Ok(None); }
  let saved = record(root, &id)?;
  if saved.context != *context || saved.restored != *restored || saved.key != key || saved.artifact.input != *input { return Err("CONFLICT: artifact intent changed".into()); }
  Ok(Some(saved.artifact.reference))
}
pub(crate) fn metadata(root: &Path, id: &str) -> Result<Artifact,String> { Ok(record(root,id)?.artifact) }
pub fn list(root: &Path) -> Result<Vec<Artifact>, String> {
  let directory = root.join(ROOT); if !directory.try_exists().map_err(|e| e.to_string())? { return Ok(vec![]); }
  let mut result = Vec::new();
  for item in fs::read_dir(directory).map_err(|e| e.to_string())? {
    let item = item.map_err(|e| e.to_string())?;
    if result.len() >= 1000 { return Err("RESOURCE_LIMIT: artifact count".into()); }
    result.push(record(root, &item.file_name().to_string_lossy())?.artifact);
  }
  result.sort_by(|a,b| b.created_at.cmp(&a.created_at)); Ok(result)
}
fn write(path: &Path, value: &impl Serialize) -> Result<(), String> {
  let mut options = fs::OpenOptions::new(); options.create_new(true).write(true);
  #[cfg(unix)] { use std::os::unix::fs::OpenOptionsExt; options.mode(0o600); }
  let mut file = options.open(path).map_err(|e| e.to_string())?;
  file.write_all(&serde_json::to_vec(value).map_err(|e| e.to_string())?).and_then(|_| file.sync_all()).map_err(|e| e.to_string())
}
pub fn commit(root: &Path, context: &InvocationContext, restored: &Option<String>, key: &str, input: &Input, bytes: &[u8]) -> Result<Reference, String> {
  if let Some(reference) = replay(root, context, restored, key, input)? { return Ok(reference); }
  if bytes.len() != input.bytes || digest(bytes) != input.sha256 { return Err("INVALID_INPUT: incomplete or corrupt artifact transfer".into()); }
  let existing = list(root)?;
  if existing.len() >= 1000 || existing.iter().map(|a| a.input.bytes).sum::<usize>() + bytes.len() > 64 * 1024 * 1024 { return Err("RESOURCE_LIMIT: artifact storage".into()); }
  let id = identity(context, restored, key)?;
  let reference = Reference { kind: "artifact".into(), artifact_id: id.clone(), revision: input.sha256.clone(), title: input.title.clone() };
  let saved = Record { artifact: Artifact { reference: reference.clone(), input: input.clone(), producer: context.capability_id.clone(), created_at: chrono::Utc::now().to_rfc3339() }, context: context.clone(), restored: restored.clone(), key: key.into() };
  // Staging is excluded from backup and listing. The enclosing lock excludes other commits.
  let staging = root.join("artifact-staging"); if staging.exists() { fs::remove_dir_all(&staging).map_err(|e| e.to_string())?; }
  fs::create_dir_all(&staging).map_err(|e| e.to_string())?;
  write(&staging.join("metadata.json"), &saved)?;
  // Lossless hex keeps the existing portable JSON backup format; no code/URL is retained.
  const HEX: &[u8] = b"0123456789abcdef";
  let hex = String::from_utf8(bytes.iter().flat_map(|byte| [HEX[(byte >> 4) as usize], HEX[(byte & 15) as usize]]).collect()).unwrap();
  write(&staging.join("data.json"), &hex)?;
  fs::File::open(&staging).and_then(|file| file.sync_all()).map_err(|e| e.to_string())?;
  fs::create_dir_all(root.join(ROOT)).map_err(|e| e.to_string())?;
  fs::rename(&staging, root.join(ROOT).join(id)).map_err(|e| e.to_string())?;
  fs::File::open(root.join(ROOT)).and_then(|file| file.sync_all()).map_err(|_| "OUTCOME_UNKNOWN: artifact committed without durability acknowledgement")?;
  Ok(reference)
}
pub fn read(root: &Path, id: &str, revision: &str) -> Result<(Artifact, Vec<u8>), String> {
  let saved = record(root, id)?;
  if saved.artifact.reference.revision != revision { return Err("CONFLICT: artifact revision changed".into()); }
  let path = root.join(ROOT).join(id).join("data.json");
  if fs::metadata(&path).map_err(|e| e.to_string())?.len() > (MAX_BYTES * 2 + 2) as u64 { return Err("RESOURCE_LIMIT: artifact bytes".into()); }
  let hex: String = serde_json::from_slice(&fs::read(path).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
  if hex.len() != saved.artifact.input.bytes * 2 || !hex.bytes().all(|c| c.is_ascii_hexdigit()) { return Err("RESOURCE_UNAVAILABLE: corrupt artifact bytes".into()); }
  let bytes = hex.as_bytes().chunks_exact(2).map(|pair| u8::from_str_radix(std::str::from_utf8(pair).unwrap(), 16).unwrap()).collect::<Vec<_>>();
  if digest(&bytes) != revision { return Err("RESOURCE_UNAVAILABLE: artifact integrity mismatch".into()); }
  Ok((saved.artifact, bytes))
}
#[tauri::command]
pub fn library_artifacts_list(view: tauri::Webview, state: tauri::State<'_, crate::capability_runtime::PlatformState>) -> Result<Vec<Artifact>, String> {
  if view.label() != "main" { return Err("PERMISSION_DENIED: Host Library only".into()); }
  let _data = crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data is changing")?;
  crate::user_data::ensure_restore_complete(state.data_dir())?; list(state.data_dir())
}
#[tauri::command]
pub async fn library_artifact_export(window: tauri::WebviewWindow, id: String, revision: String, state: tauri::State<'_, crate::capability_runtime::PlatformState>) -> Result<bool, String> {
  if window.label() != "main" { return Err("PERMISSION_DENIED: Host Library only".into()); }
  let (artifact, bytes) = { let _data = crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data is changing")?; crate::user_data::ensure_restore_complete(state.data_dir())?; read(state.data_dir(), &id, &revision)? };
  let (sender, receiver) = tokio::sync::oneshot::channel();
  window.app_handle().clone().run_on_main_thread(move || {
    let dialog = rfd::AsyncFileDialog::new().set_parent(&window).set_file_name(artifact.input.file_name).set_can_create_directories(true).save_file();
    tauri::async_runtime::spawn(async move { let _ = sender.send(dialog.await); });
  }).map_err(|e| e.to_string())?;
  let Some(file) = receiver.await.map_err(|e| e.to_string())? else { return Ok(false); };
  file.write(&bytes).await.map_err(|e| e.to_string())?; Ok(true)
}
