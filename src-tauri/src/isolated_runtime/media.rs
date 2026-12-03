//! User-selected local audio. Packages receive opaque, installation-scoped handles, never paths.
use super::*;
use std::{fs::File,io::{Read,Seek,SeekFrom},path::Path,time::SystemTime};
const MAX_BYTES:u64=64*1024*1024;
struct Audio { context:InvocationContext, restored:Option<String>, title:String, mime:&'static str, file:File, bytes:u64, modified:SystemTime, consumers:std::collections::BTreeSet<String> }
#[derive(Default)]
pub(super) struct Store { files:BTreeMap<String,Audio>, picking:bool }
fn unavailable(_:impl std::fmt::Display)->String {"RESOURCE_UNAVAILABLE: selected audio is unavailable".into()}
fn bound(state:&PlatformState,runtime:&Runtime,method:&str)->Result<(),String> {
    if runtime.migration.is_some(){return Err("PERMISSION_DENIED: migration cannot use media".into());}
    let _data=crate::task_worker::data_lock(state.data_dir())?.ok_or("RESOURCE_BUSY: user data is changing")?;
    state.with_isolated_context(&runtime.context,|installed|{
        crate::user_data::ensure_restore_complete(state.data_dir())?;
        if crate::user_data::restored_id(state.data_dir())?!=runtime.restored{return Err("PERMISSION_DENIED: media restore scope changed".into());}
        execution::admit(state,runtime)?;execution::operation(runtime,method)?;
        if !installed.manifest.permissions.contains(&CapabilityPermission::MediaPlayLocal){return Err("PERMISSION_DENIED: media.play-local permission missing".into());}Ok(())
    })
}
impl Audio {
    fn metadata(&self,id:&str)->Value {json!({"handle":id,"title":self.title,"mediaType":self.mime,"bytes":self.bytes})}
    fn owns(&self,runtime:&Runtime)->bool {self.context==runtime.context&&self.restored==runtime.restored}
    fn unchanged(&self)->Result<(),String> {
        let stat=self.file.metadata().map_err(unavailable)?;
        if stat.len()!=self.bytes||stat.modified().map_err(unavailable)?!=self.modified{return Err("CONFLICT: selected audio changed; select it again".into());}Ok(())
    }
}
impl Store {
    fn get(&mut self,runtime:&Runtime,id:&str)->Result<&mut Audio,String>{
        self.files.get_mut(id).filter(|audio|audio.owns(runtime)).ok_or("PERMISSION_DENIED: audio selection expired or belongs to another package".into())
    }
    pub(super) fn release_unused(&mut self,all:&BTreeMap<String,Runtime>) {
        self.files.retain(|_,audio|{audio.consumers.retain(|label|all.contains_key(label));all.values().any(|runtime|audio.owns(runtime))});
    }
    fn select(&mut self,runtime:&Runtime,path:&Path)->Result<Value,String> {
        if self.files.len()>=16||self.files.values().filter(|a|a.owns(runtime)).count()>=4{return Err("RESOURCE_LIMIT: release an unused audio selection first".into());}
        let mut file=File::open(path).map_err(unavailable)?;let stat=file.metadata().map_err(unavailable)?;
        if !stat.is_file()||stat.len()==0||stat.len()>MAX_BYTES{return Err("RESOURCE_LIMIT: select a regular audio file up to 64 MiB".into());}
        let mut header=[0u8;16];let size=file.read(&mut header).map_err(unavailable)?;
        let extension=path.extension().and_then(|e|e.to_str()).unwrap_or("").to_ascii_lowercase();
        let mime=match extension.as_str(){
            "wav" if size>=12&&&header[..4]==b"RIFF"&&&header[8..12]==b"WAVE"=>"audio/wav",
            "mp3" if size>=3&&(&header[..3]==b"ID3"||header[0]==0xff&&header[1]&0xe0==0xe0)=>"audio/mpeg",
            "m4a" if size>=12&&&header[4..8]==b"ftyp"=>"audio/mp4",
            "aac" if size>=2&&header[0]==0xff&&header[1]&0xf6==0xf0=>"audio/aac",
            _=>return Err("INVALID_INPUT: select WAV, MP3, M4A or AAC audio".into()),
        };
        let title=path.file_name().and_then(|name|name.to_str()).unwrap_or("Local audio").chars().filter(|c|!c.is_control()).take(120).collect();
        let audio=Audio{context:runtime.context.clone(),restored:runtime.restored.clone(),title,mime,file,bytes:stat.len(),modified:stat.modified().map_err(unavailable)?,consumers:Default::default()};
        let id=crate::capability_authority::nonce()?;let metadata=audio.metadata(&id);self.files.insert(id,audio);Ok(metadata)
    }
}
struct Picker(tauri::AppHandle);
impl Drop for Picker {fn drop(&mut self){if let Ok(mut media)=self.0.state::<Runtimes>().1.lock(){media.picking=false;}}}
/// Native picker/controller boundary. Never register a command accepting a package-supplied path.
pub fn approve_selection(app:&tauri::AppHandle,label:&str,path:&Path)->Result<Value,String> {
    let state=app.state::<PlatformState>();let runtimes=app.state::<Runtimes>();let all=runtimes.0.lock().map_err(unavailable)?;
    let runtime=all.get(label).ok_or("PERMISSION_DENIED: caller removed")?;bound(&state,runtime,"media.selectAudio")?;
    let mut media=runtimes.1.lock().map_err(unavailable)?;media.release_unused(&all);media.select(runtime,path)
}
pub(super) async fn dispatch(app:&tauri::AppHandle,label:&str,request:services::Request)->Result<Value,String> {
    let state=app.state::<PlatformState>();let runtimes=app.state::<Runtimes>();
    if request.method=="media.selectAudio" {
        let purpose=request.input["purpose"].as_str().filter(|s|!s.trim().is_empty()&&s.len()<=240&&!s.chars().any(char::is_control)).ok_or("INVALID_INPUT: audio selection purpose")?;
        let context={let all=runtimes.0.lock().map_err(unavailable)?;let runtime=all.get(label).ok_or("PERMISSION_DENIED: caller removed")?;bound(&state,runtime,&request.method)?;
            let mut media=runtimes.1.lock().map_err(unavailable)?;if media.picking{return Err("RESOURCE_BUSY: finish the file picker first".into());}media.picking=true;runtime.context.clone()};
        let _picker=Picker(app.clone());
        let name=state.with_isolated_context(&context,|installed|Ok(installed.manifest.name.clone()))?;
        let selected=rfd::AsyncFileDialog::new().set_title(format!("{name} — {purpose}")).add_filter("Audio · up to 64 MiB",&["wav","mp3","m4a","aac"]).pick_file().await;
        let Some(selected)=selected else{return Ok(json!({"status":"dismissed"}));};
        return Ok(json!({"status":"selected","audio":approve_selection(app,label,selected.path())?}));
    }
    let all=runtimes.0.lock().map_err(unavailable)?;let runtime=all.get(label).ok_or("PERMISSION_DENIED: caller removed")?;bound(&state,runtime,&request.method)?;
    let id=request.input["handle"].as_str().ok_or("INVALID_INPUT: audio handle")?;
    let mut media=runtimes.1.lock().map_err(unavailable)?;
    let audio=media.get(runtime,id)?;
    match request.method.as_str(){
        "media.describe"=>{audio.unchanged()?;Ok(audio.metadata(id))},
        "media.open"=>{
            if runtime.continuing.is_none(){return Err("PERMISSION_DENIED: local playback requires an approved continuing service".into());}
            audio.unchanged()?;audio.consumers.insert(label.into());Ok(json!({"url":format!("nooki://localhost/__nooki/media/{id}"),"audio":audio.metadata(id)}))
        },
        "media.release"=>{
            let consumers=audio.consumers.iter().cloned().collect::<Vec<_>>();media.files.remove(id);drop(media);drop(all);
            for consumer in consumers{stop(app,&consumer)?;}Ok(Value::Null)
        },
        _=>Err("UNSUPPORTED_SERVICE: local media operation".into()),
    }
}
fn range(header:Option<&str>,length:u64)->Result<(u64,u64,bool),String>{
    let Some(header)=header else{return Ok((0,length-1,false));};
    let (start,end)=header.strip_prefix("bytes=").and_then(|value|value.split_once('-')).ok_or("INVALID_INPUT: audio range")?;
    let (start,end)=if start.is_empty(){let suffix=end.parse::<u64>().ok().filter(|n|*n>0).ok_or("INVALID_INPUT: audio suffix range")?;(length.saturating_sub(suffix),length-1)}else{
        (start.parse::<u64>().map_err(|_|"INVALID_INPUT: audio range")?,if end.is_empty(){length-1}else{end.parse::<u64>().map_err(|_|"INVALID_INPUT: audio range")?.min(length-1)})};
    if start>=length||start>end{return Err("INVALID_INPUT: unsatisfiable audio range".into());}Ok((start,end,true))
}
pub(super) fn resource(app:&tauri::AppHandle,label:&str,id:&str,header:Option<&str>,head:bool)->Result<tauri::http::Response<Vec<u8>>,String>{
    let state=app.state::<PlatformState>();let runtimes=app.state::<Runtimes>();let all=runtimes.0.lock().map_err(unavailable)?;
    let runtime=all.get(label).ok_or("PERMISSION_DENIED: runtime removed")?;bound(&state,runtime,"media.open")?;
    let mut media=runtimes.1.lock().map_err(unavailable)?;let audio=media.get(runtime,id)?;
    if !audio.consumers.contains(label){return Err("PERMISSION_DENIED: media runtime scope".into());}
    audio.unchanged()?;
    let (start,end,partial)=match range(header,audio.bytes){Ok(range)=>range,Err(_)=>return tauri::http::Response::builder().status(416).header("Content-Range",format!("bytes */{}",audio.bytes)).body(vec![]).map_err(unavailable)};
    let length=end-start+1;let mut bytes=if head{Vec::new()}else{vec![0;length as usize]};
    if !head{audio.file.seek(SeekFrom::Start(start)).map_err(unavailable)?;audio.file.read_exact(&mut bytes).map_err(unavailable)?;audio.unchanged()?;}
    let mut response=tauri::http::Response::builder().status(if partial{206}else{200}).header("Content-Type",audio.mime).header("Content-Length",length).header("Accept-Ranges","bytes").header("Cache-Control","no-store").header("X-Content-Type-Options","nosniff");
    if partial{response=response.header("Content-Range",format!("bytes {start}-{end}/{}",audio.bytes));}
    response.body(bytes).map_err(unavailable)
}

#[cfg(test)]
pub(super) mod tests {
    use super::*;
    use std::io::Write;
    pub(crate) fn archive(id:&str)->Vec<u8>{
        let manifest=json!({"formatVersion":2,"id":id,"name":"Local audio","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.31.0","permissions":["storage","services.run","media.play-local"],"requiredServices":["media","services"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}},"services":{"playback":{"entry":"main.js","inputSchema":{},"controlSchema":{"type":"object","required":["playing"],"properties":{"playing":{"type":"boolean"}},"additionalProperties":false}}}},"assets":{}});
        let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        for(name,source)in[("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(source.as_bytes()).unwrap();}zip.finish().unwrap().into_inner()
    }
    #[test]
    fn local_music_selection_is_scoped_bounded_and_released_with_its_last_runtime(){
        let _serial=super::super::tests::SERIAL.lock().unwrap();
        let root=std::env::temp_dir().join(format!("nooki-local-media-{}",crate::capability_authority::nonce().unwrap()));let state=PlatformState::load(root.clone()).unwrap();
        for id in ["example.music","example.peer"]{state.activate_archive(&archive(id),None).unwrap();}
        state.activate_archive(&super::super::tests::archive("example.denied",false),None).unwrap();
        let runtimes=Runtimes::default();for(id,label)in[("example.music","page"),("example.music","service"),("example.peer","peer"),("example.denied","denied")]{super::super::tests::register(&runtimes,&state,id,label);}
        let mut all=runtimes.0.lock().unwrap();let mut store=Store::default();let file=root.join("Synthetic.wav");std::fs::write(&file,include_bytes!("../../../examples/isolated-music/assets/calm.wav")).unwrap();
        assert!(bound(&state,&all["denied"],"media.selectAudio").unwrap_err().starts_with("PERMISSION_DENIED"));
        bound(&state,&all["page"],"media.selectAudio").unwrap();let selected=store.select(&all["page"],&file).unwrap();let id=selected["handle"].as_str().unwrap();
        assert!(selected.get("path").is_none());assert_eq!(selected["title"],"Synthetic.wav");
        assert!(store.get(&all["peer"],id).is_err());store.get(&all["service"],id).unwrap().unchanged().unwrap();
        assert_eq!(range(Some("bytes=0-1"),100).unwrap(),(0,1,true));assert_eq!(range(Some("bytes=90-"),100).unwrap(),(90,99,true));assert_eq!(range(Some("bytes=-10"),100).unwrap(),(90,99,true));assert!(range(Some("bytes=100-"),100).is_err());assert!(range(Some("bytes=0-1,8-9"),100).is_err());
        std::fs::OpenOptions::new().append(true).open(&file).unwrap().write_all(b"changed").unwrap();assert!(store.get(&all["page"],id).unwrap().unchanged().is_err());
        all.remove("page");store.release_unused(&all);assert_eq!(store.files.len(),1);
        all.remove("service");store.release_unused(&all);assert!(store.files.is_empty());
        assert!(store.get(&all["peer"],id).is_err());std::fs::remove_dir_all(root).unwrap();
    }
}
