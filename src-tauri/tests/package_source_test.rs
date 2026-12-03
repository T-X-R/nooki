use app_lib::capability_runtime::{PlatformState, PackageInstallConsent};
use std::{fs, io::{Cursor, Write}};
use zip::{write::SimpleFileOptions, ZipWriter};
use sha2::{Digest, Sha256};
fn archive(version: &str, data: u64) -> Vec<u8> {
  let manifest=serde_json::json!({"formatVersion":2,"id":"example.source","name":"Source test","version":version,"hostApi":"1.0.0","dataVersion":data,"minPlatformVersion":"0.19.0","permissions":["storage"],"requiredServices":["storage"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"assets":{}});
  let mut zip=ZipWriter::new(Cursor::new(Vec::new()));
  for (name,text) in [("manifest.json",manifest.to_string()),("main.js","throw new Error('Installer must never execute me')".into())] {
    zip.start_file(name,SimpleFileOptions::default()).unwrap();zip.write_all(text.as_bytes()).unwrap();
  }
  zip.finish().unwrap().into_inner()
}
fn consent(state:&PlatformState,bytes:&[u8])->PackageInstallConsent {
  let review=state.package_source_review(bytes,"manually-selected.zip").unwrap();
  PackageInstallConsent{review_id:review.id,source_label:review.source.source_label,grant_permissions:true,allow_replacement:true}
}
#[test]
fn reviewed_update_and_reinstall_preserve_data_without_inheriting_source_authority() {
  let root=std::env::temp_dir().join(format!("nooki-source-{}",format!("{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos())));
  let state=PlatformState::load(root.clone()).unwrap();let first=archive("1.0.0",1);let update=archive("1.1.0",1);
  state.install_reviewed_package(&first,None,&consent(&state,&first)).unwrap();
  let context=state.isolated_context("example.source","1.0.0").unwrap();
  let private=root.join("capability-private/example.source");fs::create_dir_all(&private).unwrap();let kept=private.join(format!("{:x}.json",Sha256::digest(b"kept")));fs::write(&kept,br#""user edits""#).unwrap();
  let review=state.package_source_review(&update,"other-publisher.zip").unwrap();
  assert!(review.requires_replacement);assert!(review.retained_data);assert!(review.compatibility_error.is_none());
  assert_eq!(review.previous_source.unwrap().version,"1.0.0");
  let registry=root.join("installed-capabilities/capability-registry.json");let before=fs::read(&registry).unwrap();
  let mut decision=consent(&state,&update);decision.allow_replacement=false;
  assert!(state.install_reviewed_package(&update,Some("1.0.0".into()),&decision).unwrap_err().starts_with("PERMISSION_DENIED"));
  decision.allow_replacement=true;decision.grant_permissions=false;
  assert!(state.install_reviewed_package(&update,Some("1.0.0".into()),&decision).unwrap_err().starts_with("PERMISSION_DENIED"));
  assert_eq!(fs::read(&registry).unwrap(),before);assert_eq!(fs::read(&kept).unwrap(),br#""user edits""#);
  let stale=consent(&state,&update);state.set_capability_enabled("example.source",false).unwrap();
  assert!(state.install_reviewed_package(&update,Some("1.0.0".into()),&stale).unwrap_err().starts_with("CONFLICT"));
  let incompatible=archive("1.2.0",2);
  assert!(state.install_reviewed_package(&incompatible,Some("1.0.0".into()),&consent(&state,&incompatible)).unwrap_err().starts_with("INCOMPATIBLE_VERSION"));
  let wrong_bytes=archive("1.3.0",1);
  assert!(state.install_reviewed_package(&wrong_bytes,Some("1.0.0".into()),&consent(&state,&update)).unwrap_err().starts_with("CONFLICT"));
  let updated=state.install_reviewed_package(&update,Some("1.0.0".into()),&consent(&state,&update)).unwrap();
  assert!(!updated.enabled);assert!(state.with_isolated_context(&context,|_|Ok(())).is_err());
  state.uninstall_capability("example.source").unwrap();drop(state);
  let state=PlatformState::load(root.clone()).unwrap();
  let same=state.package_source_review(&update,"copied-name.zip").unwrap();assert!(!same.requires_replacement);assert!(same.retained_data);
  let changed=state.package_source_review(&wrong_bytes,"manually-selected.zip").unwrap();assert!(changed.requires_replacement);
  let mut denied=consent(&state,&wrong_bytes);denied.allow_replacement=false;
  assert!(state.install_reviewed_package(&wrong_bytes,None,&denied).is_err());assert!(state.list_capabilities().unwrap().is_empty());
  state.install_reviewed_package(&update,None,&consent(&state,&update)).unwrap();
  assert_eq!(fs::read(&kept).unwrap(),br#""user edits""#);
  fs::remove_dir_all(root).unwrap();
}
