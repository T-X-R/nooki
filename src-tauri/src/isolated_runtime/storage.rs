//! Private JSON values. Caller holds the data/installation fences; paths never come from a package.
use std::{fs,io::{Read,Write},path::{Path,PathBuf}};
use sha2::{Digest,Sha256};
pub const VALUE_BYTES:usize=256*1024;
fn error(_:impl std::fmt::Display)->String {"RESOURCE_UNAVAILABLE: private data unavailable".into()}
fn path(root:&Path,owner:&str,key:&str)->Result<PathBuf,String> {
    if key.is_empty() || key.len()>256 {return Err("INVALID_INPUT: storage key must contain 1 to 256 bytes".into());}
    Ok(root.join("capability-private").join(owner).join(format!("{:x}.json",Sha256::digest(key.as_bytes()))))
}
pub fn read(root:&Path,owner:&str,key:&str)->Result<Option<Vec<u8>>,String> {
    let file=match fs::File::open(path(root,owner,key)?) {Ok(file)=>file,Err(e) if e.kind()==std::io::ErrorKind::NotFound=>return Ok(None),Err(e)=>return Err(error(e))};
    let mut bytes=Vec::new();file.take(VALUE_BYTES as u64+1).read_to_end(&mut bytes).map_err(error)?;
    if bytes.len()>VALUE_BYTES {return Err("RESOURCE_LIMIT: stored value exceeds 256 KiB".into());}
    Ok(Some(bytes))
}
pub fn remove(root:&Path,owner:&str,key:&str)->Result<(),String> {
    let path=path(root,owner,key)?;
    match fs::remove_file(&path) {Ok(())=>fs::File::open(path.parent().unwrap()).and_then(|f|f.sync_all()).map_err(error),Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(()),Err(e)=>Err(error(e))}
}
pub fn write(root:&Path,owner:&str,key:&str,bytes:&[u8])->Result<(),String> {
    if bytes.len()>VALUE_BYTES || serde_json::from_slice::<serde_json::Value>(bytes).is_err() {return Err("INVALID_INPUT: storage requires JSON within 256 KiB".into());}
    let target=path(root,owner,key)?;let parent=target.parent().unwrap();let base=parent.parent().unwrap();
    // The authority fence excludes live writers. Discard only this key's abandoned staging file.
    match fs::remove_file(target.with_extension("pending")) {Ok(())=>(),Err(e) if e.kind()==std::io::ErrorKind::NotFound=>(),Err(e)=>return Err(error(e))}
    fs::create_dir_all(base).map_err(error)?;
    let mut stores=0;let mut files=0;let mut total=0u64;let mut own_files=0;let mut own=0u64;
    for directory in fs::read_dir(base).map_err(error)? {
        let directory=directory.map_err(error)?;
        if !directory.file_type().map_err(error)?.is_dir() {return Err("RESOURCE_UNAVAILABLE: invalid private store".into());}
        let before_files=files;
        for file in fs::read_dir(directory.path()).map_err(error)? {
            let file=file.map_err(error)?;let metadata=file.metadata().map_err(error)?;
            if !file.file_type().map_err(error)?.is_file() {return Err("RESOURCE_UNAVAILABLE: linked private data".into());}
            if file.file_name()==".schema.json" {continue;}
            files+=1;total+=metadata.len();if directory.path()==parent {own_files+=1;own+=metadata.len();}
            if files>1024 || total>64*1024*1024 {return Err("RESOURCE_LIMIT: private profile quota".into());}
        }
        if files>before_files {stores+=1;if stores>16 {return Err("RESOURCE_LIMIT: private store count".into());}}
    }
    if (own_files==0 && stores>=16) || (files>=1024 || !target.exists() && own_files>=256)
        || total+bytes.len() as u64>64*1024*1024 || own+bytes.len() as u64>16*1024*1024 {
        return Err("RESOURCE_LIMIT: private data quota; remove unused data before saving".into());
    }
    fs::create_dir_all(parent).map_err(error)?;
    let staging=target.with_extension("pending");
    let mut file=fs::File::create(&staging).map_err(error)?;
    file.write_all(bytes).and_then(|_|file.sync_all()).map_err(error)?;
    fs::rename(&staging,&target).map_err(error)?;
    fs::File::open(parent).and_then(|f|f.sync_all()).map_err(|_|"OUTCOME_UNKNOWN: saved value durability was not acknowledged".to_string())
}
