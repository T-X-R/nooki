//! Static format-2 archive inspection. No package code is evaluated or activated here.
use serde::Serialize;
use serde_json::Value;
use sha2::{Digest,Sha256};
use std::{collections::{BTreeMap,BTreeSet},io::{Cursor,Read}};

pub const MAX_ARCHIVE:usize=32*1024*1024;
pub const MAX_EXPANDED:usize=64*1024*1024;
pub const MAX_ENTRY:usize=16*1024*1024;
pub(crate) static INSPECTION:std::sync::Mutex<()>=std::sync::Mutex::new(());
pub fn compatibility()->Value {serde_json::from_str(include_str!("../../packages/capability-contract/src/compatibility.json")).expect("bundled compatibility contract")}
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct FileInfo { pub(crate) path:String,pub(crate) media_type:String,bytes:usize,sha256:String }
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct Inspection {
    pub format_version:u32,pub manifest:Value,
    pub archive_sha256:String,pub files:Vec<FileInfo>,pub expanded_bytes:usize,
    pub activation_available:bool,pub activation_reason:&'static str,
}
fn hash(bytes:&[u8])->String {format!("{:x}",Sha256::digest(bytes))}
// zip indexes entries by name, so len()/by_index() alone silently hide exact duplicates.
fn check_directory(bytes:&[u8],start:u64,unique_count:usize)->Result<(),String> {
    let mut offset=usize::try_from(start).map_err(|_|"INVALID_INPUT: invalid ZIP directory")?;
    let mut count=0;
    while bytes.get(offset..offset.saturating_add(4))==Some(b"PK\x01\x02") {
        let header=bytes.get(offset..offset.saturating_add(46)).ok_or("INVALID_INPUT: truncated ZIP directory")?;
        let length=|at|u16::from_le_bytes([header[at],header[at+1]]) as usize;
        offset+=46+length(28)+length(30)+length(32);
        if offset>bytes.len() {return Err("INVALID_INPUT: truncated ZIP directory".into());}
        count+=1;
        if count>256 {return Err("RESOURCE_LIMIT: archive exceeds 256 files".into());}
    }
    if count!=unique_count {return Err("INVALID_INPUT: duplicate or inconsistent ZIP directory".into());}
    Ok(())
}
fn safe_path(path:&str)->bool {
    !path.is_empty() && path.len()<=240 && path.split('/').all(|part| !part.is_empty() && part!="." && part!=".."
        && part.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'-'|b'_'|b'.')))
}
fn media_type(path:&str)->Option<&'static str> {
    match path.rsplit('.').next()? {
        "svg"=>Some("image/svg+xml"),"png"=>Some("image/png"),"jpg"|"jpeg"=>Some("image/jpeg"),"webp"=>Some("image/webp"),"gif"=>Some("image/gif"),
        "wav"=>Some("audio/wav"),"mp3"=>Some("audio/mpeg"),"ogg"=>Some("audio/ogg"),"woff2"=>Some("font/woff2"),
        "json"=>Some("application/json"),"txt"=>Some("text/plain"),"pptx"=>Some("application/vnd.openxmlformats-officedocument.presentationml.presentation"),_=>None,
    }
}
fn schema()->Result<jsonschema::Validator,String> {
    let schema:Value=serde_json::from_str(include_str!("../../packages/capability-contract/src/archive-v2.schema.json")).map_err(|e|e.to_string())?;
    jsonschema::options().with_draft(jsonschema::Draft::Draft202012).offline().with_pattern_options(jsonschema::PatternOptions::regex()).build(&schema).map_err(|e|e.to_string())
}
pub fn validate(value:&Value)->Result<(),String> {
    if serde_json::to_vec(value).map_err(|e|e.to_string())?.len()>65536 {return Err("INVALID_INPUT: manifest exceeds 64 KiB".into());}
    schema()?.validate(value).map_err(|e|format!("INVALID_INPUT: archive manifest: {e}"))?;
    if value["id"].as_str().unwrap().starts_with("workbench.") {return Err("INVALID_INPUT: reserved package namespace".into());}
    let api=semver::Version::parse(value["hostApi"].as_str().unwrap()).map_err(|_|"INCOMPATIBLE_VERSION: invalid Host API version")?;
    let rules=compatibility();let supported=semver::Version::parse(rules["hostApi"].as_str().unwrap()).unwrap();
    if api.major!=supported.major || api>supported {return Err(format!("INCOMPATIBLE_VERSION: Host API {supported} does not satisfy the package"));}
    if let Some(icon)=value["icon"].as_str(){
        if !crate::capability_icons::builtin(icon) && !value["assets"][icon].as_str().is_some_and(|mime|["image/svg+xml","image/png"].contains(&mime)){return Err("INVALID_INPUT: package icon must name a declared SVG or PNG asset".into());}
        if semver::Version::parse(value["minPlatformVersion"].as_str().unwrap()).map_err(|_|"INCOMPATIBLE_VERSION: icon version")?<semver::Version::new(0,45,0){return Err("INCOMPATIBLE_VERSION: package icons require Nooki 0.45.0".into());}
    }
    let minimum=semver::Version::parse(value["minPlatformVersion"].as_str().unwrap()).map_err(|_|"INCOMPATIBLE_VERSION: invalid minimum platform version")?;
    if value["entries"]["services"].as_object().is_some_and(|entries|entries.values().any(|e|e.get("controlSchema").is_some())) && minimum<semver::Version::new(0,31,0) {return Err("INCOMPATIBLE_VERSION: service controls require Nooki 0.31.0".into());}
    if value["entries"]["jobs"].as_object().is_some_and(|entries|entries.values().any(|e|e.get("controlSchema").is_some())) {return Err("INVALID_INPUT: only continuing services accept controlSchema".into());}
    if value.get("legacyMigration").is_some() && (minimum<semver::Version::new(0,43,0)||!value["permissions"].as_array().unwrap().iter().any(|p|p=="storage")){return Err("INCOMPATIBLE_VERSION: legacy migration requires Nooki 0.43.0 and storage permission".into());}
    if let Some(migrations) = value["migrations"].as_object() {
        if minimum < semver::Version::new(0,30,0) || !value["permissions"].as_array().unwrap().iter().any(|p|p=="storage") { return Err("INCOMPATIBLE_VERSION: migrations require Nooki 0.30.0 and storage permission".into()); }
        for from in migrations.keys() { if from.parse::<u64>().ok().is_none_or(|from|from>2147483647 || Some(from)==value["dataVersion"].as_u64()) { return Err("INVALID_INPUT: migration source version".into()); } }
    }
    if minimum<semver::Version::new(0,29,0) && (value["entries"]["pages"].as_object().is_some_and(|pages|pages.values().any(|page|page.get("resourceKinds").is_some())) || value["requiredServices"].as_array().unwrap().iter().any(|service|service=="page"||service=="navigation")){return Err("INCOMPATIBLE_VERSION: page resource navigation requires Nooki 0.29.0 or later".into());}
    if minimum<semver::Version::parse(rules["minimum"].as_str().unwrap()).unwrap() {return Err("INCOMPATIBLE_VERSION: format 2 requires Nooki 0.19.0 or later".into());}
    let permissions=value["permissions"].as_array().unwrap();
    for permission in permissions {
        let name=permission.as_str().unwrap();let required=rules["permissions"][name].as_str().ok_or("INVALID_INPUT: unsupported permission")?;
        if minimum<semver::Version::parse(required).unwrap(){return Err(format!("INCOMPATIBLE_VERSION: {name} requires Nooki {required}"));}
    }
    for service in value["requiredServices"].as_array().unwrap() {
        let name=service.as_str().unwrap();let rule=rules["services"].get(name).ok_or_else(||format!("UNSUPPORTED_SERVICE: required isolated service {name} is not available"))?;
        let required=rule["minimum"].as_str().unwrap();
        if minimum<semver::Version::parse(required).unwrap(){return Err(format!("INCOMPATIBLE_VERSION: {name} requires Nooki {required}"));}
        let needs=rule["anyPermission"].as_array().unwrap();
        if !needs.is_empty()&&!needs.iter().any(|p|permissions.contains(p)){return Err(format!("INVALID_INPUT: {name} requires a permission: {needs:?}"));}
        if value["optionalServices"].as_array().unwrap().contains(service){return Err("INVALID_INPUT: a service cannot be both required and optional".into());}
    }
    for entry in value["entries"].as_object().unwrap().values().flat_map(|group|group.as_object().unwrap().values()) {
        for field in ["inputSchema","outputSchema","parametersSchema","controlSchema"] {
            if let Some(schema)=entry.get(field) {
                if serde_json::to_vec(schema).map_err(|e|e.to_string())?.len()>16384 {return Err("RESOURCE_LIMIT: entry schema exceeds 16 KiB".into());}
                jsonschema::options().with_draft(jsonschema::Draft::Draft202012).offline().with_pattern_options(jsonschema::PatternOptions::regex())
                    .build(schema).map_err(|_|"INVALID_INPUT: entry schema is invalid or requires external references")?;
            }
        }
    }
    for command in value["entries"]["commands"].as_object().into_iter().flat_map(|m|m.values()) {
        match command["execution"].as_str() {
            Some("job") if command["job"].as_str().is_some_and(|id|value["entries"]["jobs"].get(id).is_some())=>(),
            Some("immediate") if command.get("job").is_none()=>(),
            _=>return Err("INVALID_INPUT: command execution must reference a declared Job or be immediate".into()),
        }
    }
    semver::Version::parse(value["version"].as_str().unwrap()).map_err(|_|"INCOMPATIBLE_VERSION: invalid package version")?;
    if minimum>semver::Version::parse(env!("CARGO_PKG_VERSION")).unwrap() {return Err("INCOMPATIBLE_VERSION: package requires a newer Nooki version".into());}
    if value["name"].as_str().unwrap().trim().is_empty() {return Err("INVALID_INPUT: package name is empty".into());}
    Ok(())
}
/// Read just the bounded manifest to select a parser. It is never an activation authorization.
pub fn format(bytes:&[u8])->Result<u32,String> {
    if bytes.len()>MAX_ARCHIVE {return Err("RESOURCE_LIMIT: archive exceeds 32 MiB".into());}
    let mut zip=zip::ZipArchive::new(Cursor::new(bytes)).map_err(|_|"INVALID_INPUT: invalid ZIP archive")?;
    let file=zip.by_name("manifest.json").map_err(|_|"INVALID_INPUT: manifest.json is missing")?;
    if file.size()>65536 {return Err("RESOURCE_LIMIT: manifest exceeds 64 KiB".into());}
    let mut content=Vec::new();file.take(65537).read_to_end(&mut content).map_err(|_|"INVALID_INPUT: unreadable manifest")?;
    if content.len()>65536 {return Err("RESOURCE_LIMIT: manifest exceeds 64 KiB".into());}
    let value:Value=serde_json::from_slice(&content).map_err(|_|"INVALID_INPUT: invalid manifest JSON")?;
    match value.get("formatVersion") {None=>Ok(1),Some(v) if v.as_u64()==Some(1)=>Ok(1),Some(v) if v.as_u64()==Some(2)=>Ok(2),_=>Err("INCOMPATIBLE_VERSION: unsupported archive format".into())}
}
pub fn inspect(bytes:&[u8])->Result<Inspection,String> {
    let _inspection=INSPECTION.try_lock().map_err(|_|"RESOURCE_BUSY: another archive inspection is active")?;
    if bytes.len()>MAX_ARCHIVE {return Err("RESOURCE_LIMIT: archive exceeds 32 MiB".into());}
    let mut zip=zip::ZipArchive::new(Cursor::new(bytes)).map_err(|_|"INVALID_INPUT: invalid ZIP archive")?;
    check_directory(bytes,zip.central_directory_start(),zip.len())?;
    if zip.len()<2 || zip.len()>256 {return Err("RESOURCE_LIMIT: archive must contain 2 to 256 files".into());}
    let mut files=BTreeMap::new();let mut folded=BTreeSet::new();let mut expanded=0usize;
    // Reserve advertised expansion and reject paths before decompressing any file.
    for index in 0..zip.len() {
        let file=zip.by_index(index).map_err(|_|"INVALID_INPUT: unreadable ZIP entry")?;
        let kind=file.unix_mode().unwrap_or(0)&0o170000;
        if !safe_path(file.name()) || file.is_dir() || !matches!(kind,0|0o100000)
            || !folded.insert(file.name().to_ascii_lowercase()) {return Err("INVALID_INPUT: unsafe, duplicate or linked archive path".into());}
        if file.size()>MAX_ENTRY as u64 {return Err("RESOURCE_LIMIT: archive entry exceeds 16 MiB".into());}
        expanded=expanded.checked_add(file.size() as usize).ok_or("RESOURCE_LIMIT: archive expansion overflow")?;
        if expanded>MAX_EXPANDED {return Err("RESOURCE_LIMIT: archive expansion exceeds 64 MiB".into());}
    }
    for index in 0..zip.len() {
        let file=zip.by_index(index).map_err(|_|"INVALID_INPUT: unreadable ZIP entry")?;
        let name=file.name().to_owned();let advertised=file.size() as usize;let mut content=Vec::with_capacity(advertised);
        file.take(MAX_ENTRY as u64+1).read_to_end(&mut content).map_err(|_|"INVALID_INPUT: corrupt ZIP content")?;
        if content.len()!=advertised || content.len()>MAX_ENTRY {return Err("RESOURCE_LIMIT: inconsistent expanded entry size".into());}
        files.insert(name,content);
    }
    let raw=files.get("manifest.json").filter(|v|v.len()<=65536).ok_or("INVALID_INPUT: missing or oversized manifest")?;
    let value:Value=serde_json::from_slice(raw).map_err(|_|"INVALID_INPUT: invalid manifest JSON")?;
    validate(&value)?;
    let mut declared=BTreeMap::from([("manifest.json".to_owned(),"application/json".to_owned())]);
    for entry in value["entries"].as_object().unwrap().values().flat_map(|group|group.as_object().unwrap().values()) {
        declared.insert(entry["entry"].as_str().unwrap().into(),"text/javascript".into());
        if let Some(path)=entry["styles"].as_str() {declared.insert(path.into(),"text/css".into());}
    }
    if let Some(entry)=value["legacyMigration"]["entry"].as_str(){declared.insert(entry.into(),"text/javascript".into());}
    for migration in value["migrations"].as_object().into_iter().flat_map(|m|m.values()) {
        declared.insert(migration["entry"].as_str().unwrap().into(),"text/javascript".into());
    }
    for (path,mime) in value["assets"].as_object().unwrap() {
        if !path.starts_with("assets/") || media_type(path)!=mime.as_str() || declared.contains_key(path) {return Err("INVALID_INPUT: asset type or location is invalid".into());}
        declared.insert(path.clone(),mime.as_str().unwrap().into());
    }
    if files.len()!=declared.len() || files.keys().any(|path|!declared.contains_key(path)) {return Err("INVALID_INPUT: archive files differ from static declarations".into());}
    let mut inventory=Vec::new();
    for (path,content) in files {
        let mime=&declared[&path];
        if value["icon"].as_str()==Some(path.as_str()) || mime=="image/svg+xml" {crate::capability_icons::validate(mime,&content)?;}
        if mime.starts_with("text/") || mime=="application/json" {
            let text=std::str::from_utf8(&content).map_err(|_|"INVALID_INPUT: code and text assets must be UTF-8")?;
            if (mime=="text/javascript" || mime=="text/css") && text.trim().is_empty() {return Err("INVALID_INPUT: empty executable or style entry".into());}
        }
        inventory.push(FileInfo{path,media_type:mime.clone(),bytes:content.len(),sha256:hash(&content)});
    }
    Ok(Inspection{format_version:2,manifest:value,archive_sha256:hash(bytes),files:inventory,expanded_bytes:expanded,
        activation_available:false,activation_reason:"The isolated format-2 runtime is not available yet. This archive was inspected without executing code."})
}
