use app_lib::package_v2::{self,MAX_ENTRY,MAX_EXPANDED};
use serde_json::{json,Value};
use std::io::{Cursor,Write};
use zip::{ZipWriter,write::SimpleFileOptions};
static SERIAL:std::sync::Mutex<()>=std::sync::Mutex::new(());
fn manifest()->Value {json!({"formatVersion":2,"id":"example.quick","name":"Quick command","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.19.0","permissions":[],"requiredServices":["environment"],"optionalServices":["artifacts"],"entries":{"commands":{"roll":{"entry":"commands/roll.js","title":"Roll","description":"Return a die roll","inputSchema":{"type":"object"},"outputSchema":{"type":"integer"},"effect":"read","confirmation":"never","execution":"immediate"}}},"assets":{"assets/tone.wav":"audio/wav"}})}
fn archive(value:&Value,extras:&[(&str,Vec<u8>)])->Vec<u8> {
    let mut writer=ZipWriter::new(Cursor::new(Vec::new()));let options=SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    for (path,bytes) in [("manifest.json",value.to_string().into_bytes()),("commands/roll.js",b"throw new Error('must never execute during inspect');".to_vec()),("assets/tone.wav",vec![0,255,1,0])].into_iter().chain(extras.iter().cloned()) {
        writer.start_file(path,options).unwrap();writer.write_all(&bytes).unwrap();
    }
    writer.finish().unwrap().into_inner()
}
#[test]
fn headless_binary_archive_is_inspected_without_legacy_activation() {
    let _serial=SERIAL.lock().unwrap();
    let bytes=archive(&manifest(),&[]);assert_eq!(package_v2::format(&bytes).unwrap(),2);
    let result=serde_json::to_value(package_v2::inspect(&bytes).unwrap()).unwrap();
    assert_eq!(result["manifest"]["entries"]["commands"]["roll"]["execution"],"immediate");assert!(result["manifest"].get("entrypoints").is_none());
    assert_eq!(result["files"].as_array().unwrap().len(),3);assert_eq!(result["activationAvailable"],false);
    assert!(result.get("entry").is_none());assert_eq!(result["archiveSha256"].as_str().unwrap().len(),64);
    assert!(app_lib::package_installer::inspect_archive(&bytes).unwrap_err().contains("legacy activation is forbidden"));
    let mut service=manifest();service["entries"]=json!({"services":{"music":{"entry":"commands/roll.js","inputSchema":{"type":"object"}}}});
    let result=serde_json::to_value(package_v2::inspect(&archive(&service,&[])).unwrap()).unwrap();assert!(result["manifest"]["entries"].get("jobs").is_none());
}
#[test]
fn requirements_static_schemas_and_undeclared_files_fail_before_activation() {
    let _serial=SERIAL.lock().unwrap();
    for (field,value) in [("hostApi",json!("2.0.0")),("dataVersion",json!(0)),("formatVersion",json!(3)),("requiredServices",json!(["arbitraryNativeAccess"]))] {
        let mut m=manifest();m[field]=value;assert!(package_v2::inspect(&archive(&m,&[])).is_err());
    }
    let mut m=manifest();m["entries"]["commands"]["roll"]["inputSchema"]=json!({"$ref":"https://invalid.example/schema"});assert!(package_v2::inspect(&archive(&m,&[])).is_err());
    let mut m=manifest();m["entries"]["commands"]["roll"]["execution"]=json!("job");assert!(package_v2::inspect(&archive(&m,&[])).is_err());
    assert!(package_v2::inspect(&archive(&manifest(),&[("extra.js",b"unexpected".to_vec())])).is_err());
}
#[test]
fn traversal_case_collisions_and_links_are_rejected() {
    let _serial=SERIAL.lock().unwrap();
    for path in ["../outside.txt","/outside.txt","assets\\outside.txt","assets/./tone.wav","assets/TONE.wav"] {
        assert!(package_v2::inspect(&archive(&manifest(),&[(path,vec![1])])).is_err());
    }
    let mut duplicate=archive(&manifest(),&[("assets/copy.wav",vec![1])]);
    let from=b"assets/copy.wav";let to=b"assets/tone.wav";
    for index in 0..=duplicate.len()-from.len() {if &duplicate[index..index+from.len()]==from {duplicate[index..index+from.len()].copy_from_slice(to);}}
    assert!(package_v2::inspect(&duplicate).unwrap_err().contains("duplicate"));
    let mut writer=ZipWriter::new(Cursor::new(Vec::new()));writer.start_file("manifest.json",SimpleFileOptions::default()).unwrap();writer.write_all(manifest().to_string().as_bytes()).unwrap();
    writer.add_symlink("commands/roll.js","/tmp/foreign",SimpleFileOptions::default()).unwrap();
    assert!(package_v2::inspect(&writer.finish().unwrap().into_inner()).unwrap_err().contains("linked"));
}
#[test]
fn advertised_expansion_limits_are_applied_before_decompression() {
    let _serial=SERIAL.lock().unwrap();
    let oversized=archive(&manifest(),&[("assets/large.wav",vec![0;MAX_ENTRY+1])]);
    assert!(package_v2::inspect(&oversized).unwrap_err().contains("16 MiB"));
    let parts:Vec<_>=(0..5).map(|n|(format!("assets/part{n}.wav"),vec![0;MAX_EXPANDED/5+1])).collect();
    let extras:Vec<_>=parts.iter().map(|(name,bytes)|(name.as_str(),bytes.clone())).collect();
    assert!(package_v2::inspect(&archive(&manifest(),&extras)).unwrap_err().contains("64 MiB"));
}

#[test]
fn canonical_compatibility_enforces_permission_and_service_requirements() {
    let rules=package_v2::compatibility();
    let schema:Value=serde_json::from_str(include_str!("../../packages/capability-contract/src/archive-v2.schema.json")).unwrap();
    let permissions=schema["properties"]["permissions"]["items"]["enum"].as_array().unwrap();
    assert_eq!(permissions.len(),rules["permissions"].as_object().unwrap().len());
    for permission in permissions {
        let native:app_lib::capability_runtime::CapabilityPermission=serde_json::from_value(permission.clone()).unwrap();
        assert_eq!(serde_json::to_value(native).unwrap(),*permission);
        let version=rules["permissions"][permission.as_str().unwrap()].as_str().unwrap();
        let mut m=manifest();m["minPlatformVersion"]=json!(version);m["permissions"]=json!([permission]);
        package_v2::validate(&m).unwrap();
        let mut lower=semver::Version::parse(version).unwrap();lower.minor-=1;m["minPlatformVersion"]=json!(lower.to_string());
        assert!(package_v2::validate(&m).is_err(),"{permission} minimum was ignored");
    }
    for (name,rule) in rules["services"].as_object().unwrap() {
        let mut m=manifest();m["optionalServices"]=json!([]);m["requiredServices"]=json!([name]);m["minPlatformVersion"]=rule["minimum"].clone();
        m["permissions"]=json!(rule["anyPermission"].as_array().unwrap().iter().take(1).collect::<Vec<_>>());
        package_v2::validate(&m).unwrap();
        if !rule["anyPermission"].as_array().unwrap().is_empty(){m["permissions"]=json!([]);assert!(package_v2::validate(&m).is_err());}
    }
    for version in ["1.0.0-beta","01.0.0"] {let mut m=manifest();m["version"]=json!(version);assert!(package_v2::validate(&m).is_err());}
}
