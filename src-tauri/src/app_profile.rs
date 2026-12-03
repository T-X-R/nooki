//! Opt-in development profiles. This is storage isolation, not a package sandbox.
use std::{ffi::OsString, fs, path::PathBuf};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, WebviewWindow, WebviewWindowBuilder, utils::config::{AppDirectoriesOverride, Config, WindowConfig}};

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Profile { format: String, version: u32, store_id: [u8; 16], #[serde(default)] codex_enabled: bool }

fn profile(env: impl Fn(&str) -> Option<OsString>) -> Result<Option<(PathBuf, Profile)>, String> {
    let Some(root) = env("NOOKI_TEST_PROFILE") else { return Ok(None); };
    let root = PathBuf::from(root);
    if !root.is_absolute() { return Err("Test profile path must be absolute".into()); }
    let root = root.canonicalize().map_err(|e| e.to_string())?;
    let profile: Profile = serde_json::from_slice(&fs::read(root.join("profile.json")).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    if profile.format != "nooki-test-profile" || profile.version != 1 {
        return Err("Invalid test profile".into());
    }
    for (key, relative) in [("HOME", "home"), ("CODEX_HOME", "home/.codex"), ("CLAUDE_CONFIG_DIR", "home/.claude")] {
        if env(key).map(PathBuf::from) != Some(root.join(relative)) {
            return Err(format!("Test profile requires an isolated {key}; use scripts/desktop-profile.mjs"));
        }
    }
    Ok(Some((root, profile)))
}

pub fn codex_enabled() -> Result<bool, String> {
    Ok(profile(|key| std::env::var_os(key))?.is_some_and(|(_, profile)| profile.codex_enabled))
}

pub fn enable_codex(data: &std::path::Path) -> Result<(), String> {
    let (root, mut profile) = profile(|key| std::env::var_os(key))?.ok_or("INVALID_INPUT: use an independent test workspace")?;
    if data.canonicalize().map_err(|e| e.to_string())? != root.join("data") {
        return Err("PERMISSION_DENIED: test workspace does not own this data directory".into());
    }
    profile.codex_enabled = true;
    let pending = root.join("profile.pending");
    fs::write(&pending, serde_json::to_vec(&profile).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    fs::rename(pending, root.join("profile.json")).map_err(|e| e.to_string())
}

pub fn codex_login_command() -> Result<Option<String>, String> {
    let Some((root, _)) = profile(|key| std::env::var_os(key))? else { return Ok(None); };
    let quote = |path: PathBuf| format!("'{}'", path.to_string_lossy().replace('\'', "'\\''"));
    let codex_home = quote(root.join("home/.codex"));
    Ok(Some(format!("mkdir -p {codex_home} && env HOME={} CODEX_HOME={codex_home} codex -c 'cli_auth_credentials_store=\"file\"' login", quote(root.join("home")))))
}

pub fn configure(config: &mut Config, env: impl Fn(&str) -> Option<OsString>) -> Result<(), String> {
    let Some((root, profile)) = profile(env)? else { return Ok(()); };
    let suffix: String = profile.store_id.iter().map(|byte| format!("{byte:02x}")).collect();
    config.identifier = format!("com.personal.workbench.profile.{suffix}");
    config.app.app_directories_override = Some(AppDirectoriesOverride::Root(root.join("data")));
    config.plugins.0.remove("updater");
    for window in &mut config.app.windows {
        window.title = "Nooki — Test Profile".into();
        window.data_store_identifier = Some(profile.store_id);
        // Tauri runtime 2.12.2 drops this field in WindowConfig -> WebviewAttributes.
        // Create explicitly so test profiles cannot fall back to the default WebKit store.
        window.create = false;
    }
    Ok(())
}

pub fn create_window(app: &AppHandle, config: &WindowConfig) -> tauri::Result<WebviewWindow> {
    let mut builder = WebviewWindowBuilder::from_config(app, config)?;
    if let Some(store) = config.data_store_identifier {
        builder = builder.data_store_identifier(store);
    }
    builder.build()
}
