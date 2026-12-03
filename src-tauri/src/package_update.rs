//! Code/private-data activation. The journal blocks readers until the pair is committed or recovered.
use super::*;
use sha2::{Digest, Sha256};
use std::io::{Read, Write};

const JOURNAL: &str = ".capability-update";
const SCHEMA: &str = ".schema.json";
type Values = BTreeMap<String, Vec<u8>>;
fn digest(bytes: &[u8]) -> String { format!("{:x}", Sha256::digest(bytes)) }
fn store(root: &Path, id: &str) -> PathBuf { root.join("capability-private").join(id) }
pub(crate) fn data_version(root: &Path, id: &str) -> Result<Option<u64>, String> {
    let path = store(root,id).join(SCHEMA);
    let file = match fs::File::open(path) { Ok(file)=>file, Err(error) if error.kind()==std::io::ErrorKind::NotFound=>return Ok(None), Err(error)=>return Err(error.to_string()) };
    let mut bytes = Vec::new(); file.take(1025).read_to_end(&mut bytes).map_err(|e|e.to_string())?;
    let value: serde_json::Value = serde_json::from_slice(&bytes).map_err(|_|"INCOMPATIBLE_VERSION: invalid private schema marker")?;
    let version = value["dataVersion"].as_u64().filter(|v|*v>0&&*v<=2147483647).ok_or("INCOMPATIBLE_VERSION: invalid private schema version")?;
    Ok(Some(version))
}
pub(crate) fn check_data_version(root: &Path, id: &str, expected: u64) -> Result<(), String> {
    let version = data_version(root,id)?;
    if version.is_some_and(|v|v!=expected) || version.is_none() && crate::user_data::restored_id(root)?.is_some() {
        return Err("INCOMPATIBLE_VERSION: retained private data needs a compatible package or migration".into());
    }
    Ok(())
}
pub(crate) fn restore_schema_markers(root: &Path, inventory: &serde_json::Value) -> Result<(), String> {
    let installed: Vec<InstalledCapability> = serde_json::from_value(inventory.clone()).map_err(|_|"INVALID_INPUT: capability inventory")?;
    for item in installed {
        validate_manifest(&item.manifest)?;
        if let Some(version) = item.archive.as_ref().and_then(|a|a["manifest"]["dataVersion"].as_u64()).filter(|v|*v>0&&*v<=2147483647) {
            let path = store(root,&item.manifest.id);
            // Existing markers describe the actual restored data even if its producer was removed.
            if path.is_dir() && data_version(root,&item.manifest.id)?.is_none() { write(&path.join(SCHEMA),&serde_json::to_vec(&serde_json::json!({"dataVersion":version})).unwrap())?; }
        }
    }
    Ok(())
}
fn sync(path: &Path) -> Result<(), String> { fs::File::open(path).and_then(|f| f.sync_all()).map_err(|e| e.to_string()) }
fn write(path: &Path, bytes: &[u8]) -> Result<(), String> {
    fs::create_dir_all(path.parent().unwrap()).map_err(|e| e.to_string())?;
    let temporary = path.with_extension("pending");
    let mut file = fs::File::create(&temporary).map_err(|e| e.to_string())?;
    file.write_all(bytes).and_then(|_| file.sync_all()).map_err(|e| e.to_string())?;
    fs::rename(temporary, path).map_err(|e| e.to_string())?;
    sync(path.parent().unwrap())
}
fn values(path: &Path) -> Result<Values, String> {
    let mut result = Values::new(); let mut total = 0;
    if !path.try_exists().map_err(|e| e.to_string())? { return Ok(result); }
    if !fs::symlink_metadata(path).map_err(|e| e.to_string())?.file_type().is_dir() { return Err("RESOURCE_UNAVAILABLE: invalid private store".into()); }
    for item in fs::read_dir(path).map_err(|e| e.to_string())? {
        let item = item.map_err(|e| e.to_string())?;
        let name = item.file_name().into_string().map_err(|_| "INVALID_INPUT: private key encoding")?;
        if name.ends_with(".pending") { continue; }
        if !item.file_type().map_err(|e| e.to_string())?.is_file() || name != SCHEMA && (name.len() != 69 || !name.ends_with(".json") || !name.as_bytes()[..64].iter().all(|b| b.is_ascii_hexdigit())) { return Err("RESOURCE_UNAVAILABLE: invalid private value".into()); }
        let mut bytes = Vec::new();
        fs::File::open(item.path()).map_err(|e| e.to_string())?.take(256 * 1024 + 1).read_to_end(&mut bytes).map_err(|e| e.to_string())?;
        total += bytes.len();
        if bytes.len() > 256 * 1024 || total > 16 * 1024 * 1024 + 1024 || result.len() >= 257 { return Err("RESOURCE_LIMIT: private snapshot quota".into()); }
        serde_json::from_slice::<serde_json::Value>(&bytes).map_err(|_| "INVALID_INPUT: private value is not JSON")?;
        result.insert(name, bytes);
    }
    if result.iter().filter(|(key,_)|key.as_str()!=SCHEMA).map(|(_,value)|value.len()).sum::<usize>()>16*1024*1024 || result.keys().filter(|key|key.as_str()!=SCHEMA).count()>256 { return Err("RESOURCE_LIMIT: private snapshot quota".into()); }
    Ok(result)
}
fn fingerprint(data: &Values) -> String { digest(&serde_json::to_vec(data).unwrap()) }
fn copy_values(data: &Values, path: &Path) -> Result<(), String> {
    fs::create_dir_all(path).map_err(|e| e.to_string())?;
    for (name, bytes) in data { write(&path.join(name), bytes)?; }
    sync(path)?; sync(path.parent().unwrap())?;
    // A newly created rollback owner directory must also survive before registry activation.
    sync(path.parent().and_then(Path::parent).unwrap())
}

pub struct Prepared {
    pub root: PathBuf, pub id: String, pub migration: Option<String>, pub from: Option<u64>, pub to: u64,
    pub bytes: Vec<u8>, pub expected: Option<String>, pub consent: PackageInstallConsent,
    registry: CapabilityRegistry, restored: Option<String>, original: Values, legacy: bool,
}
impl Drop for Prepared { fn drop(&mut self) { let _ = fs::remove_dir_all(&self.root); } }

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub(super) struct Rollback {
    installed: InstalledCapability, source: Option<ApprovedSource>, snapshot: String,
    activated: BTreeMap<String, String>, restored: Option<String>,
    #[serde(default)] legacy_payload_digest: Option<String>,
}
#[derive(Serialize, Deserialize)]
struct Journal { id: String, before: CapabilityRegistry, after: CapabilityRegistry }

pub(crate) fn ensure_ready(root: &Path) -> Result<(), String> {
    if root.join(JOURNAL).join("transaction.json").try_exists().map_err(|e| e.to_string())? {
        Err("RESOURCE_BUSY: interrupted package update requires recovery; restart Nooki".into())
    } else { Ok(()) }
}
// Caller holds the installation fence. Recovery is idempotent even if it is interrupted again.
pub(super) fn recover(root: &Path) -> Result<(), String> {
    let directory = root.join(JOURNAL); let marker = directory.join("transaction.json");
    if !marker.try_exists().map_err(|e| e.to_string())? { return Ok(()); }
    let journal: Journal = serde_json::from_slice(&fs::read(&marker).map_err(|e| e.to_string())?).map_err(|_| "RESOURCE_UNAVAILABLE: invalid package transaction")?;
    let registry = load_registry_raw(root)?;
    if registry == journal.before {
        let previous = directory.join("previous");
        if previous.exists() {
            let current = store(root, &journal.id);
            if current.exists() { fs::remove_dir_all(&current).map_err(|e| e.to_string())?; }
            fs::rename(previous, &current).map_err(|e| e.to_string())?;
            sync(current.parent().unwrap())?;
        }
    } else if registry != journal.after { return Err("CONFLICT: package transaction differs from the installed registry".into()); }
    // Remove the commit marker first: interrupted cleanup must not replay an already resolved journal.
    fs::remove_file(marker).map_err(|e| e.to_string())?; sync(&directory)?;
    let _ = fs::remove_dir_all(directory); sync(root)
}

impl PlatformState {
    pub fn prepare_archive_update(&self, bytes: Vec<u8>, expected: Option<String>, consent: PackageInstallConsent) -> Result<Prepared, String> {
        self.prepare_archive_update_with_legacy(bytes,expected,consent,None)
    }
    pub fn prepare_archive_update_with_legacy(&self, bytes: Vec<u8>, expected: Option<String>, consent: PackageInstallConsent, legacy_values: Option<BTreeMap<String, serde_json::Value>>) -> Result<Prepared, String> {
        let _data = crate::task_worker::data_lock(&self.data_dir)?.ok_or("RESOURCE_BUSY: user data is changing")?;
        crate::user_data::ensure_restore_complete(&self.data_dir)?;
        let registry = self.registry.read().map_err(|_| "RESOURCE_UNAVAILABLE: registry")?;
        let _fence = crate::capability_authority::fence(&self.data_dir)?;
        let source = self.approved_source(&registry, &bytes, &consent)?;
        let inspection = crate::package_v2::inspect(&bytes)?;
        let id = inspection.manifest["id"].as_str().unwrap().to_owned();
        let old = registry.capabilities.iter().find(|item| item.manifest.id == id);
        if old.map(|item| &item.manifest.version) != expected.as_ref() { return Err("CONFLICT: installation changed".into()); }
        let legacy = old.is_some_and(|item| item.archive.is_none());
        if legacy != legacy_values.is_some() {return Err("INVALID_INPUT: legacy migration needs the Host storage snapshot".into());}
        let from = if legacy {Some(0)} else {data_version(&self.data_dir,&id)?.or(old.and_then(|item| item.archive.as_ref()).and_then(|a| a["manifest"]["dataVersion"].as_u64()).or(registry.sources.get(&id).and_then(|s| s.data_version)))};
        let to = source.data_version.ok_or("INVALID_INPUT: archive data version")?;
        let migration = if legacy {Some(inspection.manifest["legacyMigration"]["entry"].as_str().ok_or("INCOMPATIBLE_VERSION: legacy migration is not declared")?.to_owned())} else {
            from.filter(|from| *from != to).map(|from| inspection.manifest["migrations"][from.to_string()]["entry"].as_str().map(str::to_owned).ok_or("INCOMPATIBLE_VERSION: no migration from retained data version")).transpose()?
        };
        // Source approval precedes the first read of retained private values.
        let original = values(&store(&self.data_dir, &id))?;
        let root = self.data_dir.join("capability-update-stage").join(crate::capability_authority::nonce()?);
        let prepared = Prepared { root, id, migration, from, to, bytes, expected, consent, registry: registry.clone(), restored: crate::user_data::restored_id(&self.data_dir)?, original, legacy };
        copy_values(&prepared.original, &store(&prepared.root, &prepared.id))?;
        if let Some(values)=legacy_values {
            if values.len()>256 {return Err("RESOURCE_LIMIT: legacy snapshot exceeds 256 values".into());}
            for (key,value) in values {crate::isolated_runtime::storage::write(&prepared.root,&prepared.id,&key,&serde_json::to_vec(&value).map_err(|e|e.to_string())?)?;}
        }
        Ok(prepared)
    }
    pub fn finish_archive_update(&self, prepared: &Prepared) -> Result<InstalledCapability, String> {
        let _data = crate::task_worker::data_lock(&self.data_dir)?.ok_or("RESOURCE_BUSY: user data is changing")?;
        crate::user_data::ensure_restore_complete(&self.data_dir)?;
        self.activate_archive_inner(&prepared.bytes, prepared.expected.clone(), Some(&prepared.consent), Some(prepared))
    }
    pub(super) fn commit_private_pair(&self, registry: &mut CapabilityRegistry, mut next: CapabilityRegistry, id: &str, prepared: &Prepared) -> Result<(), String> {
        let _fence = crate::capability_authority::fence(&self.data_dir)?;
        if load_registry(&self.data_dir)? != *registry || *registry != prepared.registry || crate::user_data::restored_id(&self.data_dir)? != prepared.restored || values(&store(&self.data_dir, id))? != prepared.original {
            return Err("CONFLICT: package or private data changed during migration; inspect and retry".into());
        }
        let mut migrated = values(&store(&prepared.root, id))?;
        migrated.insert(SCHEMA.into(),serde_json::to_vec(&serde_json::json!({"dataVersion":prepared.to})).unwrap());
        let mut total = migrated.iter().filter(|(key,_)|key.as_str()!=SCHEMA).map(|(_,value)|value.len()).sum::<usize>(); let mut count = migrated.len() - 1; let mut stores = usize::from(count>0);
        let base = self.data_dir.join("capability-private");
        if base.exists() { for owner in fs::read_dir(&base).map_err(|e| e.to_string())? {
            let owner = owner.map_err(|e| e.to_string())?;
            if owner.file_name() == id { continue; }
            let other = values(&owner.path())?; total += other.iter().filter(|(key,_)|key.as_str()!=SCHEMA).map(|(_,value)|value.len()).sum::<usize>(); let other_count = other.keys().filter(|key|key.as_str()!=SCHEMA).count(); count += other_count; stores += usize::from(other_count>0);
        } }
        if total > 64 * 1024 * 1024 || count > 1024 || stores > 16 { return Err("RESOURCE_LIMIT: migrated private data exceeds profile quota".into()); }
        let snapshot = crate::capability_authority::nonce()?;
        if let Some(previous) = registry.capabilities.iter().find(|item| item.manifest.id == id && (prepared.legacy && item.archive.is_none() || item.archive.as_ref().and_then(|a|a["manifest"]["dataVersion"].as_u64()) == prepared.from)) {
            let mut original = prepared.original.clone();
            if let Some(version) = prepared.from.filter(|_| !prepared.legacy) { original.insert(SCHEMA.into(),serde_json::to_vec(&serde_json::json!({"dataVersion":version})).unwrap()); }
            copy_values(&original, &self.data_dir.join("capability-rollback").join(id).join(&snapshot))?;
            next.rollbacks.insert(id.into(), Rollback { installed: previous.clone(), source: registry.sources.get(id).cloned(), snapshot, activated: migrated.iter().filter(|(key,_)|key.as_str()!=SCHEMA).map(|(key, value)| (key.clone(), digest(value))).collect(), restored: prepared.restored.clone(), legacy_payload_digest: if prepared.legacy {Some(digest(&fs::read(self.data_dir.join(INSTALLED_CAPABILITIES_DIR).join(id).join(format!("{}.json",previous.manifest.version))).map_err(|_|"INCOMPATIBLE_VERSION: original legacy code is missing")?))} else {None} });
        } else { next.rollbacks.remove(id); if let Some(item) = next.capabilities.iter_mut().find(|item|item.manifest.id==id) { item.previous_package_version = None; } }
        if let Some(settings) = next.module_access.get_mut(id) { settings.retain(|_, allowed| !*allowed); }
        next.generations.insert(id.into(), crate::capability_authority::nonce()?);
        let result = self.commit_pair(registry, next, id, &migrated);
        self.prune_rollback_snapshots(registry, id);
        result
    }
    fn commit_pair(&self, registry: &mut CapabilityRegistry, next: CapabilityRegistry, id: &str, data: &Values) -> Result<(), String> {
        let directory = self.data_dir.join(JOURNAL);
        if directory.exists() { fs::remove_dir_all(&directory).map_err(|e| e.to_string())?; }
        copy_values(data, &directory.join("next"))?;
        let current = store(&self.data_dir, id);
        // Even an empty store has a durable old directory, so recovery has one unambiguous branch.
        fs::create_dir_all(&current).map_err(|e| e.to_string())?; sync(current.parent().unwrap())?;
        write(&directory.join("transaction.json"), &serde_json::to_vec(&Journal { id: id.into(), before: registry.clone(), after: next.clone() }).map_err(|e| e.to_string())?)?;
        sync(&self.data_dir)?;
        let result = (|| {
            fs::rename(&current, directory.join("previous")).map_err(|e| e.to_string())?; sync(&directory)?; sync(current.parent().unwrap())?;
            fs::rename(directory.join("next"), &current).map_err(|e| e.to_string())?; sync(&directory)?; sync(current.parent().unwrap())?;
            write(&self.data_dir.join(INSTALLED_CAPABILITIES_DIR).join(REGISTRY_FILE), &serde_json::to_vec_pretty(&next).map_err(|e| e.to_string())?)
        })();
        recover(&self.data_dir)?;
        *registry = load_registry_raw(&self.data_dir)?;
        if *registry == next {
            result.map_err(|_| "OUTCOME_UNKNOWN: package and data activated; durability acknowledgement failed".into())
        } else { Err(result.err().unwrap_or_else(|| "CONFLICT: package activation was rolled back".into())) }
    }
    fn prune_rollback_snapshots(&self, registry: &CapabilityRegistry, id: &str) {
        // Only inactive snapshots are garbage. Never delete the pair referenced by the registry.
        let keep = registry.rollbacks.get(id).map(|record| record.snapshot.as_str());
        if let Ok(entries) = fs::read_dir(self.data_dir.join("capability-rollback").join(id)) { for entry in entries.flatten() {
            if entry.file_type().is_ok_and(|kind| kind.is_dir()) && entry.file_name().to_str() != keep { let _ = fs::remove_dir_all(entry.path()); }
        } }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RollbackReview { pub id: String, pub from_version: String, pub to_version: String, pub changed_values: usize, pub edits_since_update: usize }
impl PlatformState {
    fn rollback_review(&self, registry: &CapabilityRegistry, id: &str) -> Result<(RollbackReview, Values), String> {
        let current = registry.capabilities.iter().find(|item| item.manifest.id == id).ok_or("NOT_FOUND: package removed")?;
        let rollback = registry.rollbacks.get(id).ok_or("INCOMPATIBLE_VERSION: no compatible code/data rollback snapshot")?;
        if crate::user_data::restored_id(&self.data_dir)? != rollback.restored { return Err("INCOMPATIBLE_VERSION: data restore invalidated the rollback snapshot".into()); }
        let path = self.data_dir.join("capability-rollback").join(id).join(&rollback.snapshot);
        if !path.is_dir() { return Err("INCOMPATIBLE_VERSION: rollback snapshot is missing".into()); }
        let previous = values(&path)?; let active = values(&store(&self.data_dir, id))?;
        let changed_values = active.keys().chain(previous.keys()).collect::<std::collections::BTreeSet<_>>().into_iter().filter(|key| key.as_str()!=SCHEMA && active.get(*key) != previous.get(*key)).count();
        let hashes: BTreeMap<_, _> = active.iter().filter(|(key,_)|key.as_str()!=SCHEMA).map(|(key, value)| (key.clone(), digest(value))).collect();
        let edits_since_update = hashes.keys().chain(rollback.activated.keys()).collect::<std::collections::BTreeSet<_>>().into_iter().filter(|key| active.get(*key) != previous.get(*key) && hashes.get(*key) != rollback.activated.get(*key)).count();
        let review = digest(&serde_json::to_vec(&(registry, fingerprint(&active), fingerprint(&previous), &rollback.restored)).unwrap());
        Ok((RollbackReview { id: review, from_version: current.manifest.version.clone(), to_version: rollback.installed.manifest.version.clone(), changed_values, edits_since_update }, previous))
    }
    pub fn inspect_archive_rollback(&self, id: &str) -> Result<RollbackReview, String> {
        let _data = crate::task_worker::data_lock(&self.data_dir)?.ok_or("RESOURCE_BUSY: user data is changing")?;
        crate::user_data::ensure_restore_complete(&self.data_dir)?;
        let registry = self.registry.read().map_err(|_| "RESOURCE_UNAVAILABLE: registry")?;
        let _fence = crate::capability_authority::fence(&self.data_dir)?;
        if load_registry(&self.data_dir)? != *registry { return Err("CONFLICT: installation changed".into()); }
        self.rollback_review(&registry, id).map(|(review, _)| review)
    }
    pub fn rollback_archive(&self, id: &str, review: &str) -> Result<InstalledCapability, String> {
        let _data = crate::task_worker::data_lock(&self.data_dir)?.ok_or("RESOURCE_BUSY: user data is changing")?;
        crate::user_data::ensure_restore_complete(&self.data_dir)?;
        let mut registry = self.registry.write().map_err(|_| "RESOURCE_UNAVAILABLE: registry")?;
        let _fence = crate::capability_authority::fence(&self.data_dir)?;
        if load_registry(&self.data_dir)? != *registry { return Err("CONFLICT: installation changed".into()); }
        let (current, data) = self.rollback_review(&registry, id)?;
        if current.id != review { return Err("CONFLICT: private edits changed; review rollback again".into()); }
        let rollback = registry.rollbacks.get(id).unwrap().clone();
        let mut installed = rollback.installed; installed.previous_package_version = None;
        installed.enabled = registry.capabilities.iter().find(|item| item.manifest.id == id).unwrap().enabled;
        if installed.archive.is_none() {
            let bytes=fs::read(self.data_dir.join(INSTALLED_CAPABILITIES_DIR).join(id).join(format!("{}.json",installed.manifest.version))).map_err(|_|"INCOMPATIBLE_VERSION: original legacy code is missing")?;
            if rollback.legacy_payload_digest.as_deref()!=Some(digest(&bytes).as_str()) {return Err("INCOMPATIBLE_VERSION: original legacy code changed".into());}
            let package:crate::package_installer::PackagePayload=serde_json::from_slice(&bytes).map_err(|_|"INCOMPATIBLE_VERSION: invalid legacy payload")?;
            if package.manifest!=installed.manifest {return Err("INCOMPATIBLE_VERSION: legacy manifest changed".into());}
        } else {
            let bytes = fs::read(self.data_dir.join(INSTALLED_CAPABILITIES_DIR).join(id).join(format!("{}.capability.zip", installed.manifest.version))).map_err(|_| "INCOMPATIBLE_VERSION: previous package is missing")?;
            if installed.archive.as_ref().and_then(|a| a["archiveSha256"].as_str()) != Some(digest(&bytes).as_str()) { return Err("INCOMPATIBLE_VERSION: previous package digest differs".into()); }
            crate::package_v2::inspect(&bytes)?;
        }
        let mut next = registry.clone(); next.capabilities.retain(|item| item.manifest.id != id); next.capabilities.push(installed.clone());
        if let Some(settings) = next.module_access.get_mut(id) { settings.retain(|_, allowed| !*allowed); }
        next.rollbacks.remove(id); next.generations.insert(id.into(), crate::capability_authority::nonce()?);
        if let Some(source) = rollback.source { next.sources.insert(id.into(), source); } else { next.sources.remove(id); }
        self.commit_pair(&mut registry, next, id, &data)?;
        self.prune_rollback_snapshots(&registry, id);
        Ok(installed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::isolated_runtime::storage;
    pub(super) static SERIAL: std::sync::Mutex<()> = std::sync::Mutex::new(());
    fn archive(version: &str, data: u64) -> Vec<u8> {
        let manifest = serde_json::json!({"formatVersion":2,"id":"example.migrate","name":"Migration","version":version,"hostApi":"1.0.0","dataVersion":data,"minPlatformVersion":"0.30.0","permissions":["storage"],"requiredServices":["storage"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"migrations":if data==2{serde_json::json!({"1":{"entry":"migrate.js"}})}else{serde_json::json!({})},"assets":{}});
        let mut zip = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        for (name, text) in [("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into())] { zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap(); zip.write_all(text.as_bytes()).unwrap(); }
        if data==2 { zip.start_file("migrate.js",zip::write::SimpleFileOptions::default()).unwrap(); zip.write_all(b"export async function migrate({storage}){await storage.set('note',{text:await storage.get('note')});}").unwrap(); }
        zip.finish().unwrap().into_inner()
    }
    fn prepare(state: &PlatformState, version: &str, data: u64) -> Prepared {
        let bytes = archive(version,data); let review = state.package_source_review(&bytes,"synthetic.zip").unwrap();
        state.prepare_archive_update(bytes,review.expected_version,PackageInstallConsent{review_id:review.id,source_label:"synthetic.zip".into(),grant_permissions:true,allow_replacement:true}).unwrap()
    }
    #[test]
    fn private_update_keeps_compatible_pairs_and_reviews_edits_before_rollback() {
        let _serial = SERIAL.lock().unwrap();
        let root = std::env::temp_dir().join(format!("nooki-private-update-{}",crate::capability_authority::nonce().unwrap()));
        let state = PlatformState::load(root.clone()).unwrap();
        state.finish_archive_update(&prepare(&state,"1.0.0",1)).unwrap();
        storage::write(&root,"example.migrate","note",br#""Original""#).unwrap();
        let before = state.isolated_context("example.migrate","1.0.0").unwrap();
        let prepared = prepare(&state,"2.0.0",2);
        assert_eq!(prepared.migration.as_deref(),Some("migrate.js"));
        storage::write(&prepared.root,"example.migrate","note",br#"{"text":"Original"}"#).unwrap();
        assert_eq!(storage::read(&root,"example.migrate","note").unwrap().unwrap(),br#""Original""#);
        state.finish_archive_update(&prepared).unwrap();
        assert!(state.with_isolated_context(&before,|_|Ok(())).is_err());
        let review = state.inspect_archive_rollback("example.migrate").unwrap();
        assert_eq!(review.changed_values,1); assert_eq!(review.edits_since_update,0);
        storage::write(&root,"example.migrate","note",br#"{"text":"New edit"}"#).unwrap();
        assert!(state.rollback_archive("example.migrate",&review.id).unwrap_err().starts_with("CONFLICT"));
        write(&root.join("artifact-library/retained/metadata.json"),b"{\"retained\":true}").unwrap();
        let review = state.inspect_archive_rollback("example.migrate").unwrap(); assert_eq!(review.edits_since_update,1);
        state.rollback_archive("example.migrate",&review.id).unwrap();
        assert_eq!(storage::read(&root,"example.migrate","note").unwrap().unwrap(),br#""Original""#);
        assert!(root.join("artifact-library/retained/metadata.json").exists());
        assert!(state.inspect_archive_rollback("example.migrate").is_err());
        let prepared = prepare(&state,"2.0.0",2);
        storage::write(&root,"example.migrate","note",br#""Edited during migration""#).unwrap();
        assert!(state.finish_archive_update(&prepared).unwrap_err().starts_with("CONFLICT"));
        assert_eq!(state.list_capabilities().unwrap()[0].manifest.version,"1.0.0");
        drop(prepared);
        let snapshot = crate::user_data::capture(&root,BTreeMap::new(),serde_json::to_value(state.list_capabilities().unwrap()).unwrap()).unwrap();
        state.finish_archive_update(&prepare(&state,"2.0.0",2)).unwrap();
        crate::user_data::restore(&root,&snapshot,"restore-old-data").unwrap();
        assert!(check_data_version(&root,"example.migrate",2).unwrap_err().starts_with("INCOMPATIBLE_VERSION"));
        assert!(state.inspect_archive_rollback("example.migrate").unwrap_err().starts_with("INCOMPATIBLE_VERSION"));
        let prepared = prepare(&state,"3.0.0",2); assert_eq!(prepared.from,Some(1));
        state.finish_archive_update(&prepared).unwrap();
        assert!(state.inspect_archive_rollback("example.migrate").is_err());
        check_data_version(&root,"example.migrate",2).unwrap();
        drop(prepared); fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn interrupted_pair_activation_recovers_on_both_sides_of_the_registry_commit() {
        let _serial = SERIAL.lock().unwrap();
        for committed in [false,true] {
            let root = std::env::temp_dir().join(format!("nooki-update-recovery-{}",crate::capability_authority::nonce().unwrap()));
            let state = PlatformState::load(root.clone()).unwrap(); state.finish_archive_update(&prepare(&state,"1.0.0",1)).unwrap();
            storage::write(&root,"example.migrate","note",b"1").unwrap();
            let before = state.registry.read().unwrap().clone(); let mut after = before.clone(); after.generations.insert("example.migrate".into(),"new-generation".into());
            let directory = root.join(JOURNAL); let active = store(&root,"example.migrate");
            write(&directory.join("transaction.json"),&serde_json::to_vec(&Journal{id:"example.migrate".into(),before,after:after.clone()}).unwrap()).unwrap();
            fs::rename(&active,directory.join("previous")).unwrap();
            storage::write(&root,"example.migrate","note",b"2").unwrap();
            if committed { write(&root.join(INSTALLED_CAPABILITIES_DIR).join(REGISTRY_FILE),&serde_json::to_vec(&after).unwrap()).unwrap(); }
            assert!(load_registry(&root).is_err());
            let recovered = PlatformState::load(root.clone()).unwrap();
            assert_eq!(storage::read(&root,"example.migrate","note").unwrap().unwrap(),if committed{b"2"}else{b"1"});
            assert_eq!(recovered.registry.read().unwrap().generations.get("example.migrate")==Some(&"new-generation".into()),committed);
            recover(&root).unwrap(); fs::remove_dir_all(root).unwrap();
        }
    }
}

#[cfg(test)]
mod legacy_tests {
    use super::*;
    use serde_json::{json,Value};
    #[test]
    fn explicit_legacy_upgrade_stages_data_and_rolls_back_without_deleting_history() {
        let _serial=super::tests::SERIAL.lock().unwrap();
        let root=std::env::temp_dir().join(format!("nooki-legacy-upgrade-{}",crate::capability_authority::nonce().unwrap()));
        let state=PlatformState::load(root.clone()).unwrap();
        let manifest:CapabilityManifest=serde_json::from_str(include_str!("../../examples/checkpoint-demo/legacy/manifest.json")).unwrap();
        state.activate_package(crate::package_installer::PackagePayload{manifest:manifest.clone(),entry:"trusted legacy fixture".into(),styles:String::new()},None,false).unwrap();
        let history=json!({"id":"historical-task","capabilityId":manifest.id,"capabilityVersion":"1.0.0","status":"failed"});
        state.write_tasks(&[history.clone()]).unwrap();
        let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        for (name,text) in [("manifest.json",include_str!("../../examples/checkpoint-demo/manifest.json")),("main.js",include_str!("../../examples/checkpoint-demo/main.js")),("style.css",include_str!("../../examples/checkpoint-demo/style.css")),("demo.js",include_str!("../../examples/checkpoint-demo/demo.js")),("migrate.js",include_str!("../../examples/checkpoint-demo/migrate.js"))] {
            zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(text.as_bytes()).unwrap();
        }
        let bytes=zip.finish().unwrap().into_inner();
        let native_store=store(&root,&manifest.id);
        fs::create_dir_all(&native_store).unwrap();
        fs::write(native_store.join("unknown.json"),b"true").unwrap();
        let incompatible=state.package_source_review(&bytes,"checkpoint.zip").unwrap();
        assert!(!incompatible.legacy_migration);assert!(incompatible.compatibility_error.is_some());
        fs::remove_file(native_store.join("unknown.json")).unwrap();
        let review=state.package_source_review(&bytes,"checkpoint.zip").unwrap();assert!(review.legacy_migration);assert!(review.compatibility_error.is_none());
        let consent=PackageInstallConsent{review_id:review.id,source_label:"checkpoint.zip".into(),grant_permissions:true,allow_replacement:true};
        let data=BTreeMap::from([("old-failure-key".into(),Value::Bool(true)),("note".into(),json!({"text":"Keep this"}))]);
        let mut denied=consent.clone();denied.allow_replacement=false;
        assert!(state.prepare_archive_update_with_legacy(bytes.clone(),Some("1.0.0".into()),denied,Some(data.clone())).is_err());
        assert!(!root.join("capability-update-stage").exists());
        assert!(state.prepare_archive_update(bytes.clone(),Some("1.0.0".into()),consent.clone()).is_err());
        {
            let prepared=state.prepare_archive_update_with_legacy(bytes.clone(),Some("1.0.0".into()),consent.clone(),Some(data.clone())).unwrap();
            assert_eq!(prepared.from,Some(0));assert_eq!(prepared.migration.as_deref(),Some("migrate.js"));
            assert!(crate::isolated_runtime::storage::read(&root,&manifest.id,"note").unwrap().is_none());
            assert_eq!(serde_json::from_slice::<Value>(&crate::isolated_runtime::storage::read(&prepared.root,&manifest.id,"note").unwrap().unwrap()).unwrap(),data["note"]);
            // An interrupted/failed migration drops staging without replacing the old code or data.
        }
        assert!(state.package_payload(&manifest.id,false).is_ok());
        let prepared=state.prepare_archive_update_with_legacy(bytes,Some("1.0.0".into()),consent,Some(data)).unwrap();
        crate::isolated_runtime::storage::write(&prepared.root,&manifest.id,"checkpoint-migration",br#"{"from":"legacy-1.0.0","dataVersion":1}"#).unwrap();
        let installed=state.finish_archive_update(&prepared).unwrap();assert!(installed.archive.is_some());
        assert_eq!(state.read_tasks().unwrap(),vec![history.clone()]);
        assert_eq!(crate::isolated_runtime::storage::read(&root,&manifest.id,"old-failure-key").unwrap().unwrap(),b"true");
        let rollback=state.inspect_archive_rollback(&manifest.id).unwrap();
        let restored=state.rollback_archive(&manifest.id,&rollback.id).unwrap();assert!(restored.archive.is_none());assert_eq!(restored.manifest.version,"1.0.0");
        assert!(state.package_payload(&manifest.id,false).is_ok());assert_eq!(state.read_tasks().unwrap(),vec![history]);
        assert!(crate::isolated_runtime::storage::read(&root,&manifest.id,"checkpoint-migration").unwrap().is_none());
        std::fs::remove_dir_all(root).unwrap();
    }
}
