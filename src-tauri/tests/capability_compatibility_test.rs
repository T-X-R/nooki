use app_lib::{capability_runtime::{self, CapabilityManifest}, package_v2};
use serde_json::{json, Value};
use std::{fs, path::Path};

#[test]
fn native_installer_matches_the_versioned_public_fixture_matrix() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).parent().unwrap();
    let matrix: Value = serde_json::from_str(&fs::read_to_string(root.join("tests/fixtures/capability-compatibility.json")).unwrap()).unwrap();
    for fixture in matrix["cases"].as_array().unwrap() {
        let mut manifest: Value = serde_json::from_str(&fs::read_to_string(root.join(fixture["manifest"].as_str().unwrap())).unwrap()).unwrap();
        assert_eq!(manifest["version"], fixture["packageVersion"], "Review fixture version: {}", fixture["name"]);
        if let Some(fields) = fixture["override"].as_object() {
            for (name, value) in fields { manifest[name] = value.clone(); }
        }
        let result = if manifest.get("formatVersion").is_none() || manifest["formatVersion"] == 1 {
            serde_json::from_value::<CapabilityManifest>(manifest).map_err(|e| e.to_string()).and_then(|m| capability_runtime::validate_manifest(&m))
        } else { package_v2::validate(&manifest) };
        assert_eq!(result.is_ok(), fixture["accept"].as_bool().unwrap(), "{}: {result:?}", fixture["name"]);
    }
    // The installed Host must also refuse a valid manifest requiring a future Host build.
    let mut future: Value = serde_json::from_str(&fs::read_to_string(root.join("examples/isolated-counter/manifest.json")).unwrap()).unwrap();
    future["minPlatformVersion"] = json!("999.0.0");
    assert!(package_v2::validate(&future).unwrap_err().contains("newer Nooki"));
}
