//! Host-owned test workspace launcher. It never inherits credentials or copies personal data.
use std::{fs, path::{Path, PathBuf}, process::{Child, Command, Stdio}, sync::Mutex};
use serde::Serialize;
use serde_json::json;
use crate::capability_runtime::PlatformState;

#[derive(Default)]
pub struct DeveloperTrial(Mutex<Trial>);
#[derive(Default)]
struct Trial { root: Option<PathBuf>, child: Option<Child>, failure: Option<String> }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    test_profile: bool, directory: String, supported: bool, reason: Option<String>,
    trial_directory: Option<String>, running: bool, failure: Option<String>,
    codex_enabled: bool, codex_login_command: Option<String>,
}
fn controller(view: &tauri::Webview) -> Result<(), String> {
    if view.label() != "main" { return Err("PERMISSION_DENIED: Host developer controls required".into()); } Ok(())
}
fn create_profile(parent: &Path) -> Result<PathBuf, String> {
    let root = parent.join(format!("trial-{}", crate::capability_authority::nonce()?));
    fs::create_dir_all(parent).map_err(|e|e.to_string())?;
    fs::create_dir(&root).map_err(|e|e.to_string())?;
    #[cfg(unix)] { use std::os::unix::fs::PermissionsExt; fs::set_permissions(&root, fs::Permissions::from_mode(0o700)).map_err(|e|e.to_string())?; }
    for name in ["home", "tmp"] { fs::create_dir(root.join(name)).map_err(|e|e.to_string())?; }
    let mut store = [0u8;16]; getrandom::fill(&mut store).map_err(|e|e.to_string())?;
    fs::write(root.join("profile.json"), serde_json::to_vec(&json!({"format":"nooki-test-profile","version":1,"storeId":store})).unwrap()).map_err(|e|e.to_string())?;
    root.canonicalize().map_err(|e|e.to_string())
}
fn command(executable: &Path, root: &Path) -> Command {
    let mut command = Command::new(executable);
    command.env_clear().current_dir(root)
        .env("NOOKI_TEST_PROFILE",root).env("HOME",root.join("home"))
        .env("CODEX_HOME",root.join("home/.codex")).env("CLAUDE_CONFIG_DIR",root.join("home/.claude"))
        .env("TMPDIR",root.join("tmp")).env("PATH","/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin")
        .env("LANG","en_US.UTF-8").stdin(Stdio::null());
    command
}
impl Trial {
    fn running(&mut self) -> Result<bool,String> {
        if let Some(child)=&mut self.child {
            let Some(status)=child.try_wait().map_err(|e|e.to_string())? else { return Ok(true); };
            self.failure=(!status.success()).then(||format!("Test process exited: {status}; inspect desktop.log"));
            self.child=None;
        } Ok(false)
    }
    fn status(&mut self, data: &Path) -> Result<Status,String> {
        let reason=crate::isolated_runtime::availability().err(); let running=self.running()?;
        Ok(Status {test_profile:std::env::var_os("NOOKI_TEST_PROFILE").is_some(),directory:data.to_string_lossy().into(),supported:reason.is_none(),reason,trial_directory:self.root.as_ref().map(|p|p.to_string_lossy().into()),running,failure:self.failure.clone(),codex_enabled:crate::app_profile::codex_enabled()?,codex_login_command:crate::app_profile::codex_login_command()?})
    }
    fn launch(&mut self, data: &Path) -> Result<(),String> {
        if self.running()? { return Err("RESOURCE_BUSY: test workspace is already running; use its existing window".into()); }
        if self.root.is_none() { self.root=Some(create_profile(&data.join("developer-trials"))?); }
        let root=self.root.as_ref().unwrap();
        let log=fs::OpenOptions::new().create(true).append(true).open(root.join("desktop.log")).map_err(|e|e.to_string())?;
        self.child=Some(command(&std::env::current_exe().map_err(|e|e.to_string())?,root).stdout(log.try_clone().map_err(|e|e.to_string())?).stderr(log).spawn().map_err(|e|e.to_string())?);
        self.failure=None; Ok(())
    }
}
#[tauri::command]
pub fn developer_trial_status(view:tauri::Webview,state:tauri::State<PlatformState>,trial:tauri::State<DeveloperTrial>)->Result<Status,String>{
    controller(&view)?; trial.0.lock().map_err(|_|"RESOURCE_BUSY: test workspace")?.status(state.data_dir())
}
#[tauri::command]
pub fn developer_trial_launch(view:tauri::Webview,state:tauri::State<PlatformState>,trial:tauri::State<DeveloperTrial>)->Result<Status,String>{
    controller(&view)?; crate::isolated_runtime::availability()?;
    if std::env::var_os("NOOKI_TEST_PROFILE").is_some(){return Err("INVALID_INPUT: use the current test workspace".into());}
    let mut trial=trial.0.lock().map_err(|_|"RESOURCE_BUSY: test workspace")?;trial.launch(state.data_dir())?;trial.status(state.data_dir())
}

#[tauri::command]
pub fn developer_trial_enable_codex(view:tauri::Webview,state:tauri::State<PlatformState>,trial:tauri::State<DeveloperTrial>)->Result<Status,String>{
    controller(&view)?; crate::app_profile::enable_codex(state.data_dir())?;
    trial.0.lock().map_err(|_|"RESOURCE_BUSY: test workspace")?.status(state.data_dir())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn trial_profile_uses_separate_data_webkit_store_and_explicit_environment() {
        let parent=std::env::temp_dir().join(format!("nooki-trial-test-{}",crate::capability_authority::nonce().unwrap()));
        let one=create_profile(&parent).unwrap(); let two=create_profile(&parent).unwrap();
        let cmd=command(Path::new("/synthetic/nooki"),&one);
        let env=cmd.get_envs().map(|(k,v)|(k.to_string_lossy().into_owned(),v.unwrap().to_os_string())).collect::<std::collections::BTreeMap<_,_>>();
        assert_eq!(env.len(),7);assert_eq!(env["HOME"],one.join("home"));assert!(!env.contains_key("OPENAI_API_KEY"));
        #[cfg(unix)] { let output=command(Path::new("/usr/bin/env"),&one).output().unwrap();assert!(output.status.success());assert_eq!(String::from_utf8(output.stdout).unwrap().lines().count(),7); }
        let mut config=tauri::utils::config::Config::default();config.app.windows.push(tauri::utils::config::WindowConfig::default());
        crate::app_profile::configure(&mut config,|key|env.get(key).cloned()).unwrap();
        assert!(config.identifier.starts_with("com.personal.workbench.profile."));assert!(config.app.windows[0].data_store_identifier.is_some());assert!(!config.app.windows[0].create);
        assert_ne!(fs::read(one.join("profile.json")).unwrap(),fs::read(two.join("profile.json")).unwrap());
        assert!(!one.join("home/.codex").exists());
        fs::remove_dir_all(parent).unwrap();
    }
}
