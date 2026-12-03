use crate::source_snapshots;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{collections::BTreeMap, fs, io::{Read, Write}, path::{Path, PathBuf}};

const FILE_LIMIT: u64 = 2_000_000;
const TOTAL_LIMIT: usize = 8_000_000;

#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentInputs {
  pub snapshot_id: Option<String>,
  #[serde(default)] pub uploads: Vec<Attachment>,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Attachment { pub id: String, pub name: String, pub content: String }
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Artifact {
  pub id: String, pub name: String, pub content: String,
  pub before: Option<String>, pub source: Option<Value>,
}
#[derive(Clone, Serialize, Deserialize)]
struct WorkingDocument { name: String, content: String, source: Option<Value> }
#[derive(Default, Serialize, Deserialize)]
struct Documents { files: BTreeMap<String, WorkingDocument> }
#[derive(Serialize, Deserialize)]
struct Preparation { before: BTreeMap<String, String>, context: String }

fn digest(value: &str) -> String { format!("{:x}", Sha256::digest(value.as_bytes())) }
pub fn workspace(root: &Path, thread: &str) -> PathBuf { root.join("conversation-workspaces").join(digest(thread)) }
fn state(root: &Path, thread: &str) -> PathBuf { root.join("conversation-document-state").join(digest(thread)) }
fn request_path(root: &Path, thread: &str, request: &str, suffix: &str) -> PathBuf { state(root, thread).join(format!("{}-{suffix}.json", digest(request))) }
fn directory(path: &Path) -> Result<(), String> {
  if path.exists() || path.symlink_metadata().is_ok() {
    let metadata = fs::symlink_metadata(path).map_err(|e| e.to_string())?;
    if !metadata.is_dir() || metadata.file_type().is_symlink() { return Err("Invalid conversation document directory".into()); }
  } else { fs::create_dir_all(path).map_err(|e| e.to_string())?; }
  Ok(())
}
fn write_json(path: &Path, value: &impl Serialize) -> Result<(), String> {
  let temporary = path.with_extension("pending");
  let mut file = fs::File::create(&temporary).map_err(|e| e.to_string())?;
  file.write_all(&serde_json::to_vec(value).map_err(|e| e.to_string())?).and_then(|_| file.sync_all()).map_err(|e| e.to_string())?;
  fs::rename(temporary, path).map_err(|e| e.to_string())
}
fn read_json<T: serde::de::DeserializeOwned + Default>(path: &Path) -> Result<T, String> {
  if !path.exists() { return Ok(T::default()); }
  serde_json::from_slice(&fs::read(path).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}
fn extension(name: &str) -> Result<&str, String> {
  let ext = name.rsplit('.').next().unwrap_or("");
  if name.len() > 240 || name.contains(['/', '\\', '\0']) || !["md", "txt"].iter().any(|allowed| ext.eq_ignore_ascii_case(allowed)) { return Err("Attach a Markdown (.md) or UTF-8 text (.txt) document".into()); }
  Ok(ext)
}
fn read_files(path: &Path) -> Result<BTreeMap<String, String>, String> {
  let mut result = BTreeMap::new();
  let mut total = 0;
  for entry in fs::read_dir(path).map_err(|e| e.to_string())? {
    let entry = entry.map_err(|e| e.to_string())?;
    let name = entry.file_name().to_string_lossy().into_owned();
    if extension(&name).is_err() { continue; }
    let metadata = fs::symlink_metadata(entry.path()).map_err(|e| e.to_string())?;
    if !metadata.is_file() || metadata.file_type().is_symlink() { return Err("Document outputs must be regular files, not links".into()); }
    if metadata.len() > FILE_LIMIT { return Err("A conversation document exceeds 2 MB".into()); }
    let mut content = String::new();
    fs::File::open(entry.path()).map_err(|e| e.to_string())?.take(FILE_LIMIT + 1).read_to_string(&mut content).map_err(|_| "Document outputs must use UTF-8 text")?;
    total += content.len();
    if content.len() as u64 > FILE_LIMIT || total > TOTAL_LIMIT || result.len() >= 50 { return Err("Conversation documents exceed 50 files or 8 MB".into()); }
    result.insert(name, content);
  }
  Ok(result)
}
// Retain the pre-turn working copies, including on a branch of a branch. Reading the
// current source workspace here would also copy edits made after the branch point.
pub(crate) fn fork_workspace(root: &Path, source: &str, child: &str, request: Option<&str>) -> Result<(), String> {
  let target = state(root, child);
  directory(&target)?;
  write_json(&target.join("parent.json"), &source)?;
  let Some(request) = request else { return Ok(()) };
  let mut origin = source.to_string();
  let mut visited = std::collections::HashSet::new();
  while visited.insert(origin.clone()) {
    let path = request_path(root, &origin, request, "input");
    if path.exists() {
      let input: Preparation = serde_json::from_slice(&fs::read(path).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
      // Older preparations recorded labels and source links in the document context.
      let metadata: Vec<Value> = input.context.split_once(": ").and_then(|(_, json)| serde_json::from_str(json).ok()).unwrap_or_default();
      let mut retained = Documents::default();
      for (name, content) in input.before {
        extension(&name)?;
        let meta = metadata.iter().find(|item| item["path"] == name);
        let label = meta.and_then(|m| m["name"].as_str()).unwrap_or(&name).to_owned();
        let source = meta.and_then(|m| m.get("source")).filter(|v| !v.is_null()).cloned();
        retained.files.insert(name, WorkingDocument { name: label, source, content });
      }
      return write_json(&target.join("documents.json"), &retained);
    }
    let parent = state(root, &origin).join("parent.json");
    if !parent.exists() { return Ok(()); }
    origin = serde_json::from_slice(&fs::read(parent).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
  }
  Err("Invalid conversation branch ancestry".into())
}

pub fn workspaces(root: &Path) -> Result<Vec<PathBuf>, String> {
  let parent = root.join("conversation-workspaces");
  directory(&parent)?;
  let mut paths = Vec::new();
  for entry in fs::read_dir(parent).map_err(|e| e.to_string())? {
    let entry = entry.map_err(|e| e.to_string())?;
    let name = entry.file_name().to_string_lossy().into_owned();
    if name.len() == 64 && name.bytes().all(|c| c.is_ascii_hexdigit()) && entry.file_type().map_err(|e| e.to_string())?.is_dir() { paths.push(entry.path().canonicalize().map_err(|e| e.to_string())?); }
  }
  Ok(paths)
}

// Platform metadata and retained outputs live outside the agent's writable directory.
pub fn prepare(root: &Path, thread: &str, request: &str, inputs: &DocumentInputs) -> Result<String, String> {
  if inputs.uploads.len() > 50 { return Err("Attach at most 50 documents".into()); }
  directory(&root.join("conversation-workspaces"))?;
  let path = workspace(root, thread);
  directory(&path)?;
  directory(&state(root, thread))?;
  let manifest = state(root, thread).join("documents.json");
  let mut documents: Documents = read_json(&manifest)?;
  // Restore working copies from retained text when only platform data was restored.
  for (name, doc) in &documents.files {
    extension(name)?;
    if !path.join(name).try_exists().map_err(|e| e.to_string())? {
      fs::OpenOptions::new().write(true).create_new(true).open(path.join(name)).and_then(|mut f| f.write_all(doc.content.as_bytes())).map_err(|e| e.to_string())?;
    }
  }
  let prepared = request_path(root, thread, request, "input");
  if prepared.exists() {
    let value: Preparation = serde_json::from_slice(&fs::read(prepared).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    return Ok(value.context);
  }
  let mut incoming = BTreeMap::new();
  if let Some(id) = &inputs.snapshot_id {
    for doc in source_snapshots::read(root, id)? {
      let id = doc.reference["documentId"].as_str().ok_or("Invalid Library reference")?;
      // An offered historical version must coexist with an earlier editable copy of the same ID.
      let filename=if let Some(handoff)=doc.reference["handoffId"].as_str() {format!("handoff-{}.md",&digest(&format!("{handoff}/{id}"))[..16])}
        else {format!("document-{}.md",&digest(id)[..16])};
      incoming.insert(filename, WorkingDocument { name: doc.reference["title"].as_str().unwrap_or("Document").into(), content: doc.content, source: Some(doc.reference) });
    }
  }
  for upload in &inputs.uploads {
    let ext = extension(&upload.name)?.to_ascii_lowercase();
    if upload.id.is_empty() || upload.content.contains('\0') || upload.content.len() as u64 > FILE_LIMIT { return Err("Invalid attachment or attachment exceeds 2 MB".into()); }
    incoming.insert(format!("attachment-{}.{}", &digest(&upload.id)[..16], ext), WorkingDocument { name: upload.name.clone(), content: upload.content.clone(), source: None });
  }
  let existing = read_files(&path)?;
  let additional = incoming.iter().filter(|(name, _)| !existing.contains_key(*name)).collect::<Vec<_>>();
  if existing.len() + additional.len() > 50 || existing.values().map(String::len).sum::<usize>() + additional.iter().map(|(_, doc)| doc.content.len()).sum::<usize>() > TOTAL_LIMIT || incoming.values().any(|doc| doc.content.len() as u64 > FILE_LIMIT) { return Err("Conversation documents exceed 50 files, 2 MB per file or 8 MB total".into()); }
  for (name, doc) in incoming {
    if documents.files.contains_key(&name) { continue; }
    if let Some(existing) = existing.get(&name) {
      if existing != &doc.content { return Err("An untracked working file conflicts with this attachment".into()); }
    } else { fs::OpenOptions::new().write(true).create_new(true).open(path.join(&name)).and_then(|mut f| f.write_all(doc.content.as_bytes())).map_err(|e| e.to_string())?; }
    documents.files.insert(name, doc);
    write_json(&manifest, &documents)?;
  }
  let before = read_files(&path)?;
  // Facts only. How to behave towards these files is stated once, in conversation_instructions,
  // and `create_new` above already makes "do not overwrite an existing working copy" unbreakable
  // rather than merely requested.
  let context = format!("Document working copies in the current directory, already carrying every edit from earlier turns: {}", json!(before.keys().map(|name| json!({"path":name,"name":documents.files.get(name).map(|d|d.name.as_str()).unwrap_or(name),"source":documents.files.get(name).and_then(|d|d.source.clone())})).collect::<Vec<_>>()));
  write_json(&prepared, &Preparation { before, context: context.clone() })?;
  Ok(context)
}
pub fn complete(root: &Path, thread: &str, request: &str) -> Result<Vec<Artifact>, String> {
  let saved = request_path(root, thread, request, "output");
  if saved.exists() { return read_json(&saved); }
  let prepared: Preparation = serde_json::from_slice(&fs::read(request_path(root, thread, request, "input")).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
  let manifest = state(root, thread).join("documents.json");
  let mut documents: Documents = read_json(&manifest)?;
  let files = read_files(&workspace(root, thread))?;
  let mut artifacts = Vec::new();
  let mut next = BTreeMap::new();
  for (name, content) in files {
    let metadata = documents.files.get(&name);
    let title = metadata.map(|d| d.name.clone()).unwrap_or(name.clone());
    let source = metadata.and_then(|d| d.source.clone());
    if prepared.before.get(&name) != Some(&content) {
      artifacts.push(Artifact { id: digest(&format!("{request}/{name}")), name: title.clone(), content: content.clone(), before: prepared.before.get(&name).cloned(), source: source.clone() });
    }
    next.insert(name, WorkingDocument { name: title, content, source });
  }
  documents.files = next;
  write_json(&manifest, &documents)?;
  write_json(&saved, &artifacts)?;
  Ok(artifacts)
}
pub fn has_output(root: &Path, thread: &str, request: &str) -> bool { request_path(root, thread, request, "output").exists() }
