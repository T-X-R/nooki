use std::{collections::HashMap, ffi::OsString, fs};
use app_lib::app_profile::configure;

#[test]
fn baseline_profile_refuses_agent_execution_before_spawning() {
    if std::env::var_os("NOOKI_PROFILE_CHILD_TEST").is_some() {
        assert!(app_lib::agent_tools::with_launcher_path("codex").unwrap_err().to_string().contains("disabled in baseline test profiles"));
        assert!(app_lib::agent_tools::with_launcher_path("claude").is_err());
        assert!(app_lib::agent_tools::with_launcher_path("pi").is_err());
        return;
    }
    let status = std::process::Command::new(std::env::current_exe().unwrap())
        .args(["--exact", "baseline_profile_refuses_agent_execution_before_spawning"])
        .env("NOOKI_PROFILE_CHILD_TEST", "1").env("NOOKI_TEST_PROFILE", "/unused-profile")
        .status().unwrap();
    assert!(status.success());
}

#[test]
fn explicit_profile_opt_in_allows_only_codex_and_keeps_login_separate() {
    if let Some(root) = std::env::var_os("NOOKI_CODEX_PROFILE_CHILD") {
        let root = std::path::PathBuf::from(root);
        assert!(!app_lib::app_profile::codex_enabled().unwrap());
        assert!(app_lib::agent_tools::with_launcher_path("codex").is_err());
        assert!(app_lib::app_profile::enable_codex(&root.join("home")).is_err());
        assert!(!app_lib::app_profile::codex_enabled().unwrap());
        app_lib::app_profile::enable_codex(&root.join("data")).unwrap();
        assert!(app_lib::app_profile::codex_enabled().unwrap());
        assert!(app_lib::agent_tools::with_launcher_path("/synthetic/bin/codex").is_ok());
        for binary in ["claude", "pi", "/synthetic/bin/other-agent"] {
            assert!(app_lib::agent_tools::with_launcher_path(binary).is_err());
        }
        let command = app_lib::app_profile::codex_login_command().unwrap().unwrap();
        assert!(command.contains("CODEX_HOME="));
        assert!(command.contains("/home/.codex'"));
        assert!(command.contains("'\\''"), "Quote apostrophes in the workspace path");
        assert!(command.contains("cli_auth_credentials_store=\"file\""));
        assert!(!root.join("home/.codex").exists(), "Opt-in must not create or copy login data");
        // Execute the copied command against a stub CLI: a fresh CODEX_HOME must exist
        // before Codex loads configuration, without touching the user's account.
        let bin = root.join("bin");
        fs::create_dir_all(&bin).unwrap();
        let stub = bin.join("codex");
        fs::write(&stub, "#!/bin/sh\n[ -d \"$CODEX_HOME\" ] || exit 71\n[ \"$HOME/.codex\" = \"$CODEX_HOME\" ] || exit 72\n[ \"$1\" = '-c' ] && [ \"$2\" = 'cli_auth_credentials_store=\"file\"' ] && [ \"$3\" = login ]\n").unwrap();
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&stub, fs::Permissions::from_mode(0o700)).unwrap();
        let status = std::process::Command::new("/bin/sh").args(["-c", &command])
            .env("PATH", format!("{}:/usr/bin:/bin", bin.display())).status().unwrap();
        assert!(status.success(), "Copied login command must initialize the empty isolated home");
        assert!(fs::read_dir(root.join("home/.codex")).unwrap().next().is_none());
        let marker: serde_json::Value = serde_json::from_slice(&fs::read(root.join("profile.json")).unwrap()).unwrap();
        assert_eq!(marker["storeId"], serde_json::json!(vec![1; 16]));
        assert_eq!(marker["codexEnabled"], true);
        return;
    }
    let root = std::env::temp_dir().join(format!("nooki-profile-codex-'{}", std::process::id()));
    fs::create_dir_all(root.join("home")).unwrap(); fs::create_dir_all(root.join("data")).unwrap();
    let root = root.canonicalize().unwrap();
    fs::write(root.join("profile.json"), serde_json::to_vec(&serde_json::json!({"format":"nooki-test-profile","version":1,"storeId":vec![1; 16]})).unwrap()).unwrap();
    let status = std::process::Command::new(std::env::current_exe().unwrap())
        .args(["--exact", "explicit_profile_opt_in_allows_only_codex_and_keeps_login_separate"])
        .env("NOOKI_CODEX_PROFILE_CHILD", &root).env("NOOKI_TEST_PROFILE", &root)
        .env("HOME", root.join("home")).env("CODEX_HOME", root.join("home/.codex"))
        .env("CLAUDE_CONFIG_DIR", root.join("home/.claude")).status().unwrap();
    fs::remove_dir_all(root).unwrap();
    assert!(status.success());
}

#[test]
fn normal_startup_keeps_the_config_and_missing_profile_fails_closed() {
    let mut config = tauri::utils::config::Config::default();
    let original = serde_json::to_value(&config).unwrap();
    configure(&mut config, |_| None).unwrap();
    assert_eq!(serde_json::to_value(&config).unwrap(), original);
    assert!(configure(&mut config, |key| (key == "NOOKI_TEST_PROFILE").then(|| OsString::from("relative"))).is_err());
    assert_eq!(serde_json::to_value(&config).unwrap(), original);
}

#[test]
fn profile_routes_native_storage_and_persistent_webviews_and_requires_separate_agent_homes() {
    let root = std::env::temp_dir().join(format!("nooki-profile-{}", std::process::id()));
    fs::create_dir_all(root.join("home")).unwrap();
    let root = root.canonicalize().unwrap();
    fs::write(root.join("profile.json"), r#"{"format":"nooki-test-profile","version":1,"storeId":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]}"#).unwrap();
    let mut env = HashMap::from([
        ("NOOKI_TEST_PROFILE", root.as_os_str().to_owned()),
        ("HOME", root.join("home").into_os_string()),
        ("CODEX_HOME", root.join("home/.codex").into_os_string()),
        ("CLAUDE_CONFIG_DIR", root.join("home/.claude").into_os_string()),
    ]);
    let mut config = tauri::utils::config::Config::default();
    config.app.windows.push(Default::default());
    config.plugins.0.insert("updater".into(), serde_json::json!({}));
    configure(&mut config, |key| env.get(key).cloned()).unwrap();
    assert_eq!(serde_json::to_value(&config).unwrap()["app"]["appDirectoriesOverride"], root.join("data").to_str().unwrap());
    assert_eq!(config.app.windows[0].data_store_identifier, Some([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]));
    assert!(!config.app.windows[0].create, "profile windows must use the explicit data-store builder instead of Tauri's automatic config conversion");
    assert!(!config.plugins.0.contains_key("updater"));
    assert_ne!(config.identifier, "com.personal.workbench");
    env.insert("CODEX_HOME", OsString::from("/ordinary/.codex"));
    assert!(configure(&mut config, |key| env.get(key).cloned()).is_err());
    fs::remove_dir_all(root).unwrap();
}
