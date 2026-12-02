//! The migration view can mutate only its disposable private-data copy.
use super::*;
use crate::capability_runtime::update::Prepared;

pub(super) struct Migration { root: std::path::PathBuf, from: u64, to: u64, started: Instant, done: bool }
pub(super) fn dispatch(runtime: &mut Runtime, method: &str, input: &Value) -> Result<Value, String> {
    let migration = runtime.migration.as_mut().unwrap();
    if migration.started.elapsed() > Duration::from_secs(60) || migration.done { return Err("PERMISSION_DENIED: migration has ended".into()); }
    match method {
        "migration.context" => Ok(json!({"fromVersion":migration.from,"toVersion":migration.to})),
        "migration.complete" => { if runtime.write.is_some() { return Err("CONFLICT: finish the storage write before migration completes".into()); } migration.done = true; Ok(Value::Null) },
        "environment.get" | "runtime.fault" => { let root = migration.root.clone(); storage_dispatch(runtime,&root,method,input) },
        name if name.starts_with("storage.") => { let root = migration.root.clone(); storage_dispatch(runtime,&root,method,input) },
        _ => Err("PERMISSION_DENIED: migrations can access only staged private storage".into()),
    }
}
pub(super) fn is_migration(app: &tauri::AppHandle, label: &str) -> Result<bool, String> {
    Ok(app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.get(label).ok_or("PERMISSION_DENIED: removed runtime")?.migration.is_some())
}
struct View { app: tauri::AppHandle, label: String }
impl Drop for View { fn drop(&mut self) { let _ = stop(&self.app,&self.label); } }
pub async fn run(app: &tauri::AppHandle, prepared: &Prepared) -> Result<(), String> {
    let Some(entry) = prepared.migration.as_ref() else { return Ok(()); };
    availability()?;
    let inspected = crate::package_v2::inspect(&prepared.bytes)?;
    let label = format!("migration-{}",crate::capability_authority::nonce()?);
    let context = InvocationContext { capability_id: prepared.id.clone(), capability_version: inspected.manifest["version"].as_str().unwrap().into(), generation: crate::capability_authority::nonce()? };
    let runtime = Runtime { context, restored: None, environment: json!({"language":"en","locale":"en-US","theme":"light"}),
        files: archive_files(prepared.bytes.clone(), &inspected.files)?, entry: entry.clone(), page: page::Page::default(),
        migration: Some(Migration { root: prepared.root.clone(), from: prepared.from.unwrap(), to: prepared.to, started: Instant::now(), done: false }),
        execution: None, continuing: None, service_request: None, artifact: None, library: library::Library::default(), services: services::Services::default(), write: None, fault: None, ready: false, last_seen: Instant::now() };
    {
        let runtimes = app.state::<Runtimes>(); let mut all = runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
        if all.len() >= 4 { return Err("RESOURCE_BUSY: close a capability runtime before updating".into()); }
        all.insert(label.clone(),runtime);
    }
    let _view = View { app: app.clone(), label: label.clone() };
    #[cfg(target_os="macos")] {
        let (sender,receiver) = tokio::sync::oneshot::channel(); let native = app.clone(); let target = label.clone();
        app.run_on_main_thread(move || { let _ = sender.send(macos::open(&native,&target,Bounds{x:0.0,y:0.0,width:1.0,height:1.0},None)); }).map_err(|e|e.to_string())?;
        receiver.await.map_err(|_|"RESOURCE_UNAVAILABLE: migration view did not open")??;
    }
    loop {
        {
            let runtimes = app.state::<Runtimes>(); let all = runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
            let runtime = all.get(&label).ok_or("CANCELLED: migration stopped; original package unchanged")?;
            if let Some(error) = &runtime.fault { return Err(format!("MIGRATION_FAILED: {error}")); }
            let migration = runtime.migration.as_ref().unwrap();
            if migration.done { return Ok(()); }
            if migration.started.elapsed() >= Duration::from_secs(60) { return Err("MIGRATION_FAILED: migration exceeded 60 seconds; original package unchanged".into()); }
        }
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
}
