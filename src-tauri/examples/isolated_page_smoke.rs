//! Focused integration check of the production isolated runtime in a fresh synthetic profile.
use app_lib::{capability_runtime::PlatformState,isolated_runtime::{self,Runtimes}};
use serde_json::json;
use std::{io::{Cursor,Write},sync::atomic::{AtomicUsize,Ordering},path::PathBuf};
#[path="fixtures/presentation.rs"] mod presentation;
use presentation::smoke_presentation_exports;
#[path="fixtures/game.rs"] mod game;
use game::{smoke_game_move,smoke_game_save};
struct TestState {root:PathBuf,unguarded:AtomicUsize}
#[tauri::command]
async fn smoke_migration(view:tauri::Webview,app:tauri::AppHandle)->Result<serde_json::Value,String>{
    use tauri::Manager; use sha2::{Digest,Sha256};
    if view.label()!="main" {return Err("Host only".into());}
    let state=app.state::<PlatformState>();
    let value=state.data_dir().join("capability-private/example.first").join(format!("{:x}.json",Sha256::digest(b"note")));
    std::fs::create_dir_all(value.parent().unwrap()).map_err(|e|e.to_string())?;std::fs::write(&value,br#""Original""#).map_err(|e|e.to_string())?;
    let manifest=json!({"formatVersion":2,"id":"example.first","name":"Migration smoke","version":"2.0.0","hostApi":"1.0.0","dataVersion":2,"minPlatformVersion":"0.30.0","permissions":["storage"],"requiredServices":["storage"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"}}},"migrations":{"1":{"entry":"migrate.js"}},"assets":{}});
    let migration=r#"export async function migrate({storage,fromVersion,toVersion}){
      if(fromVersion!==1||toVersion!==2)throw new Error('Wrong migration context');
      for(const method of ['agents.start','documents.publishBegin','continuing.begin','board.create']){
        const response=await fetch('nooki://localhost/rpc',{method:'POST',body:JSON.stringify({method,input:{}})});
        const result=await response.json();if(result.error?.code!=='PERMISSION_DENIED')throw new Error('Migration exposed '+method);
      }
      const text=await storage.get('note');if(text!=='Original')throw new Error('Wrong private input');
      await storage.set('note',{text,version:toVersion});
    }"#;
    for fail in [true,false] {
        let code=if fail {"export async function migrate({storage}){await storage.set('note','Changed in failed copy');throw new Error('Synthetic migration failure')}"}else{migration};
        let mut zip=zip::ZipWriter::new(Cursor::new(Vec::new()));
        for(name,text)in[("manifest.json",manifest.to_string()),("main.js","export function mount(){}".into()),("migrate.js",code.into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).map_err(|e|e.to_string())?;zip.write_all(text.as_bytes()).map_err(|e|e.to_string())?;}
        let bytes=zip.finish().map_err(|e|e.to_string())?.into_inner();let review=state.package_source_review(&bytes,"synthetic-migration.zip")?;
        let prepared=state.prepare_archive_update(bytes,review.expected_version,app_lib::capability_runtime::PackageInstallConsent{review_id:review.id,source_label:"synthetic-migration.zip".into(),grant_permissions:true,allow_replacement:true})?;
        let result=isolated_runtime::migration::run(&app,&prepared).await;
        if std::fs::read(&value).map_err(|e|e.to_string())?!=br#""Original""#{return Err("Migration modified live private data".into());}
        if fail { if !result.is_err_and(|error|error.contains("Synthetic migration failure")){return Err("Expected isolated migration failure".into());} }
        else { result?;state.finish_archive_update(&prepared)?; }
    }
    let migrated:serde_json::Value=serde_json::from_slice(&std::fs::read(&value).map_err(|e|e.to_string())?).map_err(|e|e.to_string())?;
    if migrated!=json!({"text":"Original","version":2}){return Err("Migrated pair did not activate".into());}
    let review=state.inspect_archive_rollback("example.first")?;state.rollback_archive("example.first",&review.id)?;
    if std::fs::read(&value).map_err(|e|e.to_string())?!=br#""Original""#{return Err("Rollback did not recover original private data".into());}
    Ok(json!({"ok":true,"isolatedMigration":true,"failedMigrationPreservesOriginal":true,"effectsDenied":true,"originalUntouchedUntilCommit":true,"compatibleRollback":true}))
}
#[tauri::command]
fn unguarded(state:tauri::State<TestState>)->bool {state.unguarded.fetch_add(1,Ordering::Relaxed);true}
#[tauri::command]
fn smoke_finish(view:tauri::Webview,app:tauri::AppHandle,result:serde_json::Value,state:tauri::State<TestState>) {
    if view.label()!="main" {return;}
    let calls=state.unguarded.load(Ordering::Relaxed);
    let result=json!({"flow":result,"nativeEscapeCalls":calls});
    std::fs::write(state.root.join("result.json"),serde_json::to_vec_pretty(&result).unwrap()).unwrap();
    println!("{result}");app.exit(if result["flow"]["ok"]==true && calls==0 {0}else{1});
}
#[tauri::command]
fn smoke_tasks(view:tauri::Webview,state:tauri::State<PlatformState>,records:Option<Vec<serde_json::Value>>)->Result<Vec<serde_json::Value>,String> {
    if view.label()!="main"{return Err("Host only".into());}if let Some(records)=records{state.write_tasks(&records)?;}state.read_tasks()
}
#[tauri::command]
fn smoke_view_exists(view:tauri::Webview,app:tauri::AppHandle,label:String)->bool {use tauri::Manager;view.label()=="main"&&app.get_webview(&label).is_some()}
#[tauri::command]
fn smoke_artifact_retention(view:tauri::Webview,state:tauri::State<PlatformState>,test:tauri::State<TestState>)->Result<serde_json::Value,String> {
    if view.label()!="main"{return Err("Host only".into());}
    state.uninstall_capability("example.first")?;
    let files=app_lib::artifact_store::list(state.data_dir())?;if files.len()!=1{return Err("Retained file missing".into());}
    let reference=&files[0].reference;let (_,bytes)=app_lib::artifact_store::read(state.data_dir(),&reference.artifact_id,&reference.revision)?;
    if bytes.len()!=64044||&bytes[..4]!=b"RIFF"||&bytes[8..12]!=b"WAVE"{return Err("WAV bytes changed".into());}
    let target=test.root.join("exported-tone.wav");std::fs::write(&target,&bytes).map_err(|e|e.to_string())?;
    if std::fs::read(&target).map_err(|e|e.to_string())?!=bytes{return Err("Export byte readback differs".into());}
    Ok(json!({"survivesProducerRemoval":true,"exportByteReadback":true,"bytes":bytes.len()}))
}
#[tauri::command]
fn smoke_retained_document(view:tauri::Webview,state:tauri::State<PlatformState>)->Result<String,String> {
    if view.label()!="main"{return Err("Host only".into());}
    state.uninstall_capability("example.first")?;
    if state.data_dir().join("installed-capabilities/example.first").exists(){return Err("Producer package files remain".into());}
    Ok(app_lib::document_library::read_document(state.data_dir(),"example.first/reports/2026/12/retained-image")?.content)
}
#[tauri::command]
fn smoke_remove_producer(view:tauri::Webview,state:tauri::State<PlatformState>)->Result<(),String>{if view.label()!="main"{return Err("Host only".into());}state.uninstall_capability("example.first")}
#[tauri::command]
fn smoke_editor_outputs(view:tauri::Webview,state:tauri::State<PlatformState>)->Result<bool,String>{
    if view.label()!="main"{return Err("Host only".into());}
    let files=app_lib::artifact_store::list(state.data_dir())?;
    if files.len()!=2{return Err("Expected original and saved copy".into());}
    let mut text=Vec::new();for file in files {let (_,bytes)=app_lib::artifact_store::read(state.data_dir(),&file.reference.artifact_id,&file.reference.revision)?;text.push(String::from_utf8(bytes).map_err(|e|e.to_string())?);}
    text.sort();if text!=vec!["Native edited text","Native original text"]{return Err("Original or saved content changed".into());}Ok(true)
}
#[tauri::command]
fn smoke_music_select(view:tauri::Webview,app:tauri::AppHandle,label:String,test:tauri::State<TestState>)->Result<(),String>{
    use tauri::Manager;if view.label()!="main"{return Err("Host only".into());}
    let path=test.root.join("selected-local.wav");std::fs::write(&path,include_bytes!("../../examples/isolated-music/assets/calm.wav")).map_err(|e|e.to_string())?;
    let selected=isolated_runtime::media::approve_selection(&app,&label,&path)?;
    app.get_webview(&label).ok_or("Missing page")?.eval(format!("globalThis.__syntheticAudio = {}",selected)).map_err(|e|e.to_string())
}
#[tauri::command]
fn smoke_music_disable(view:tauri::Webview,app:tauri::AppHandle,state:tauri::State<PlatformState>)->Result<(),String>{
    if view.label()!="main"{return Err("Host only".into());}
    state.set_capability_enabled("example.first",false)?;isolated_runtime::stop_package(&app,"example.first")?;state.set_capability_enabled("example.first",true)
}
fn music_archive(id:&str)->Vec<u8>{
    let mut manifest:serde_json::Value=serde_json::from_str(include_str!("../../examples/isolated-music/manifest.json")).unwrap();manifest["id"]=json!(id);
    manifest["entries"]["pages"]["main"]["entry"]=json!("smoke-page.js");manifest["entries"]["pages"]["original"]=json!({"entry":"main.js"});
    let mut zip=zip::ZipWriter::new(Cursor::new(Vec::new()));
    let wrapper="import{mount}from'/main.js';export async function mount({root,host}){while(!globalThis.__syntheticAudio)await new Promise(r=>setTimeout(r,50));await host.storage.set('selected-audio',globalThis.__syntheticAudio);await mount({root,host});root.querySelector('input').value='0';root.querySelector('[data-play]').click();}";
    // The wrapper drives the real package page after native approval of the synthetic local file.
    let wrapper=wrapper.replacen("import{mount}","import{mount as original}",1).replace("await mount({root,host})","await original({root,host})");
    for(name,text)in[("manifest.json",manifest.to_string()),("smoke-page.js",wrapper),("main.js",include_str!("../../examples/isolated-music/main.js").into()),("playback.js",include_str!("../../examples/isolated-music/playback.js").into()),("play.js",include_str!("../../examples/isolated-music/play.js").into()),("pause.js",include_str!("../../examples/isolated-music/pause.js").into()),("stop.js",include_str!("../../examples/isolated-music/stop.js").into()),("style.css",include_str!("../../examples/isolated-music/style.css").into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(text.as_bytes()).unwrap();}
    zip.finish().unwrap().into_inner()
}
fn archive(id:&str,peer:bool)->Vec<u8> {
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("game"){return game::archive(id,peer);}
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("presentation"){return presentation::archive(id,peer);}
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("local-music"){return music_archive(id);}
    let mut manifest=json!({"formatVersion":2,"id":id,"name":"Synthetic runtime check","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.19.0","permissions":["storage"],"requiredServices":["environment","storage"],"optionalServices":[],"entries":{"pages":{"main":{"entry":"main.js"},"loop":{"entry":"loop.js"}}},"assets":{}});
    manifest["entries"]["commands"]=json!({"count":{"entry":"count.js","execution":"immediate","title":"Count","description":"Count text","inputSchema":{"type":"object"},"outputSchema":{"type":"object"},"effect":"read","confirmation":"never"},"loop":{"entry":"command-loop.js","execution":"immediate","title":"Loop","description":"Deadline check","inputSchema":{},"effect":"read","confirmation":"never"}});
    manifest["entries"]["commands"]["save"]=json!({"entry":"save.js","execution":"job","job":"save","title":"Save","description":"Save a checkpoint","inputSchema":{"type":"object"},"effect":"write","confirmation":"always"});
    manifest["entries"]["commands"]["readonly"]=json!({"entry":"readonly.js","execution":"immediate","title":"Read only","description":"Cannot write","inputSchema":{},"effect":"read","confirmation":"never"});
    manifest["entries"]["jobs"]=json!({"save":{"entry":"save.js","inputSchema":{"type":"object"},"outputSchema":{"type":"integer"}}});
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("services") {
        manifest["minPlatformVersion"]=json!("0.24.0");manifest["permissions"]=json!(["storage","services.run"]);manifest["requiredServices"]=json!(["environment","storage","services"]);
        manifest["entries"]["pages"]["main"]["entry"]=json!("service-page.js");
        manifest["entries"]["pages"]["unused"]=json!({"entry":"main.js"});
        manifest["entries"]["services"]=json!({"playback":{"entry":"playback.js","inputSchema":{"type":"object","required":["volume"]}}});
        manifest["assets"]=json!({"assets/calm.wav":"audio/wav"});
    }
    if matches!(std::env::var("NOOKI_SMOKE_FLOW").as_deref(),Ok("artifacts"|"artifact-selection")) {
        manifest["minPlatformVersion"]=json!("0.26.0");manifest["permissions"]=json!(["storage","artifacts.publish"]);manifest["requiredServices"]=json!(["environment","storage","artifacts"]);
        manifest["entries"]["pages"]["main"]["entry"]=json!("artifact-page.js");
        manifest["entries"]["pages"]["unused"]=json!({"entry":"main.js"});manifest["entries"]["pages"]["generator"]=json!({"entry":"generator.js"});
    }
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("dependencies") {
        manifest["minPlatformVersion"]=json!("0.27.0");manifest["permissions"]=json!(["storage","documents.publish"]);manifest["requiredServices"]=json!(["environment","storage","documents"]);
        manifest["entries"]["pages"]["main"]["entry"]=json!("dependency-page.js");manifest["entries"]["pages"]["unused"]=json!({"entry":"main.js"});manifest["assets"]=json!({"assets/chart.png":"image/png"});
    }
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("artifact-selection") && peer {
        manifest["minPlatformVersion"]=json!("0.28.0");manifest["permissions"]=json!(["storage","artifacts.read-selected"]);manifest["requiredServices"]=json!(["environment","storage","library","artifacts"]);
        manifest["entries"]["pages"]["main"]["entry"]=json!("reader-page.js");manifest["entries"]["pages"]["publisher"]=json!({"entry":"artifact-page.js"});
    }
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("editor") {
        manifest["minPlatformVersion"]=json!("0.29.0");manifest["permissions"]=json!(["storage","artifacts.publish","artifacts.read-selected","documents.read-selected"]);manifest["requiredServices"]=json!(["environment","storage","artifacts","page","navigation"]);
        manifest["entries"]["pages"]["unused"]=json!({"entry":"main.js"});
        manifest["entries"]["pages"]["main"]=json!({"entry":if peer{"editor-page.js"}else{"editor-publisher.js"},"resourceKinds":["artifact","document"],"parametersSchema":{"type":"object","additionalProperties":false}});
        if peer {manifest["entries"]["pages"]["editor-module"]=json!({"entry":"editor.js"});}
    }
    let egress_port=std::env::var("NOOKI_SMOKE_EGRESS_PORT").ok().and_then(|value|value.parse::<u16>().ok()).unwrap_or(0);
    let normal=format!(r#"export async function mount({{root,host}}) {{
      if(window.parent!==window || document.body.dataset.hostMarker || localStorage.getItem('scope')!==null) throw new Error('Host DOM or persistent WebKit state is visible');
      localStorage.setItem('scope','package');
      const style=document.createElement('style');style.textContent='body {{ color: rgb(255, 0, 0); }}';document.head.append(style);
      const previous=await host.storage.get('save');
      if ({peer} && previous!==null) throw new Error('Foreign private value visible');
      if (!{peer} && previous!==null && previous!=='first') throw new Error('Private value changed');
      await host.storage.set('save', {peer} ? 'peer' : 'first');
      if(await host.storage.get('save')!==({peer}?'peer':'first')) throw new Error('Private value readback failed');
      try {{ const r=await fetch('ipc://localhost/unguarded',{{method:'POST',body:'{{}}'}}); if(r.ok) throw new Error('Native escape succeeded'); }} catch(error) {{if(error.message==='Native escape succeeded') throw error;}}
      const spoof=await fetch('nooki://localhost/rpc',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{method:'storage.remove',input:{{key:'save'}},owner:'example.first'}})}});
      if(spoof.ok) throw new Error('Body-supplied identity accepted');
      if({egress_port}) {{
        const url='http://127.0.0.1:{egress_port}';
        void fetch(url+'/package-fetch').catch(()=>{{}});
        const image=new Image();image.src=url+'/package-image';root.append(image);
        try{{const socket=new WebSocket('ws://127.0.0.1:{egress_port}/package-websocket');socket.onerror=()=>{{}};}}catch{{}}
        const link=document.createElement('link');link.rel='preconnect';link.href=url;document.head.append(link);
        await new Promise(resolve=>setTimeout(resolve,500));
      }}
      root.textContent='Isolated page: '+({peer}?'peer':'first');
    }}"#);
    let mut zip=zip::ZipWriter::new(Cursor::new(Vec::new()));
    for (name,content) in [("manifest.json",manifest.to_string()),("main.js",normal),("loop.js","export function mount(){while(true){}}".into()),("readonly.js","export async function run(input,{host}){try{await host.storage.set('denied',true)}catch(error){if(error.code==='PERMISSION_DENIED')return {blocked:true};throw error}throw new Error('Read command wrote data')}".into()),("count.js",include_str!("../../examples/isolated-text/count.js").into()),("command-loop.js","export function run(){while(true){}}".into()),("save.js","export async function run(input,{host,step}){return step('save',async()=>{const n=(await host.storage.get('job-count')??0)+1;await host.storage.set('job-count',n);return n})}".into())] {
        zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(content.as_bytes()).unwrap();
    }
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("services") {
        for (name,bytes) in [("service-page.js",b"export async function mount({root,host}){const a=await host.services.start('playback',{volume:0},{idempotencyKey:'start-1'});if(a.status!=='started')throw new Error('Start dismissed');const b=await host.services.start('playback',{volume:0},{idempotencyKey:'start-1'});if(b.service.id!==a.service.id)throw new Error('Duplicate service');root.textContent='Service approved'}".as_slice()),("playback.js",b"export async function start(input,{report}){const a=new Audio('nooki://localhost/assets/calm.wav');a.loop=true;a.volume=input.volume;await a.play();setInterval(()=>report({title:'Eight notes',position:a.currentTime,duration:a.duration||0,playing:!a.paused}),1000)}".as_slice()),("assets/calm.wav",include_bytes!("../../examples/isolated-music/assets/calm.wav").as_slice())] {zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(bytes).unwrap();}
    }
    if matches!(std::env::var("NOOKI_SMOKE_FLOW").as_deref(),Ok("artifacts"|"artifact-selection")) {
        for (name,bytes) in [("artifact-page.js",b"import{makeTone}from'/generator.js';export async function mount({root,host}){const input={title:'Native tone',fileName:'tone.wav',mediaType:'audio/wav'},bytes=makeTone(440),options={idempotencyKey:'tone-1',signal:new AbortController().signal};const a=await host.artifacts.publish(input,bytes,options);const b=await host.artifacts.publish(input,bytes,options);if(a.artifactId!==b.artifactId)throw new Error('Duplicate file');root.textContent='File retained'}".as_slice()),("generator.js",include_bytes!("../../examples/isolated-files/main.js").as_slice())] {zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(bytes).unwrap();}
    }
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("dependencies") {
        for (name,bytes) in [("dependency-page.js",b"export async function mount({root,host}){await host.documents.publish({key:'retained-image',title:'Retained report',collectionKey:'reports',collectionName:'Reports',documentDate:'2026-12-02',content:'![chart]({{asset:chart}})',dependencies:{chart:'assets/chart.png'}});root.textContent='Report retained'}".as_slice()),("assets/chart.png",include_bytes!("../../examples/isolated-report/assets/chart.png").as_slice())] {zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(bytes).unwrap();}
    }
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("artifact-selection") && peer {
        zip.start_file("reader-page.js",zip::write::SimpleFileOptions::default()).unwrap();
        zip.write_all(b"export async function mount({root,host}){const s=await host.library.requestSelection({purpose:'Read retained WAV',kinds:['artifact'],mediaTypes:['audio/wav'],limit:1});if(s.status!=='selected')throw new Error('Dismissed');const {artifact,bytes}=await host.artifacts.readSelected(s.grant.id,s.grant.artifacts[0].reference);if(bytes.length!==64044||new TextDecoder().decode(bytes.subarray(0,4))!=='RIFF')throw new Error('Wrong bytes');root.textContent='Retained WAV read'}").unwrap();
    }
    if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("editor") {
        if peer {
            for (name,content) in [("editor.js",include_str!("../../examples/isolated-editor/main.js")),("editor-page.js","import{mount as editor}from'/editor.js';export async function mount(context){if(!/^[a-f0-9]{64}$/.test(context.contextKey))throw new Error('Missing stable context key');await editor(context);const input=context.root.querySelector('textarea');if(input.value!=='Native original text')throw new Error('Wrong retained source');input.value='Native edited text';input.dispatchEvent(new Event('input'));}")] {zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(content.as_bytes()).unwrap();}
        }else{zip.start_file("editor-publisher.js",zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(b"export async function mount({host}){await host.artifacts.publish({title:'Native text',fileName:'note.txt',mediaType:'text/plain'},new TextEncoder().encode('Native original text'),{idempotencyKey:'original'});}").unwrap();}
    }
    zip.finish().unwrap().into_inner()
}
fn main() {
    let root=std::env::temp_dir().join(format!("nooki-isolated-native-{}",std::process::id()));
    std::fs::create_dir(&root).expect("fresh synthetic profile");println!("Synthetic profile: {}",root.display());
    let state=PlatformState::load(root.join("data")).unwrap();
    state.activate_archive(&archive("example.first",false),None).unwrap();state.activate_archive(&archive("example.peer",true),None).unwrap();
    let mut context=tauri::generate_context!();context.config_mut().app.windows.clear();
    tauri::Builder::default().register_uri_scheme_protocol("nookismoke",|_,_|tauri::http::Response::builder().header("Content-Type","text/html").body(b"<!doctype html><html><body>Native runtime core test</body></html>".to_vec()).unwrap()).manage(state).manage(Runtimes::default()).manage(TestState{root,unguarded:AtomicUsize::new(0)})
      .invoke_handler(|invoke:tauri::ipc::Invoke<tauri::Wry>|{eprintln!("Core command: {}",invoke.message.command());let handler:fn(tauri::ipc::Invoke<tauri::Wry>)->bool=tauri::generate_handler![isolated_runtime::isolated_page_open,isolated_runtime::isolated_page_change,isolated_runtime::isolated_page_state,isolated_runtime::isolated_page_stop,isolated_runtime::execution::isolated_execution_open,isolated_runtime::execution::isolated_execution_checkpoint,isolated_runtime::continuing::isolated_services_state,isolated_runtime::continuing::isolated_service_review,isolated_runtime::continuing::isolated_service_stop,app_lib::artifact_store::library_artifacts_list,isolated_runtime::library::isolated_library_confirm,smoke_game_move,smoke_game_save,smoke_presentation_exports,smoke_music_select,smoke_music_disable,smoke_migration,smoke_artifact_retention,smoke_retained_document,smoke_remove_producer,smoke_editor_outputs,isolated_runtime::page::capability_page_inspect,isolated_runtime::page::isolated_page_leave,unguarded,smoke_tasks,smoke_view_exists,smoke_finish];handler(invoke)})
      .setup(|app| {
        let view=tauri::WebviewWindowBuilder::new(app,"main",tauri::WebviewUrl::External("nookismoke://localhost/index.html".parse().unwrap())).title("Nooki isolated page core test").inner_size(1000.0,700.0).incognito(true).build()?;
        let initial=if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("game"){include_str!("isolated_game_smoke.js")}else if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("presentation"){include_str!("isolated_presentation_smoke.js")}else if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("local-music"){include_str!("isolated_local_music_smoke.js")}else if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("migration"){r#"setTimeout(async()=>{const invoke=(name,args)=>window.__TAURI_INTERNALS__.invoke(name,args);try{await invoke('smoke_finish',{result:await invoke('smoke_migration')});}catch(error){await invoke('smoke_finish',{result:{ok:false,error:String(error)}});}},200)"#}else if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("editor"){include_str!("isolated_editor_smoke.js")}else if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("artifact-selection"){include_str!("isolated_artifact_selection_smoke.js")}else if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("dependencies"){include_str!("isolated_dependencies_smoke.js")}else if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("artifacts"){include_str!("isolated_artifacts_smoke.js")}else if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("services"){include_str!("isolated_services_smoke.js")}else if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("commands"){include_str!("isolated_commands_smoke.js")}else{r#"
          setTimeout(async()=>{
            const invoke=(name,args)=>window.__TAURI_INTERNALS__.invoke(name,args);
            const sleep=ms=>new Promise(r=>setTimeout(r,ms));
            const open=(id,page='main')=>invoke('isolated_page_open',{id,version:'1.0.0',page,bounds:{x:350,y:60,width:620,height:600},environment:{language:'en',theme:'light'}});
            const ready=async label=>{for(let n=0;n<30;n++){const s=await invoke('isolated_page_state',{label});if(s.fault)throw new Error(s.fault);if(s.ready)return;await sleep(200);}throw new Error('Page did not become ready');};
            const stop=label=>Promise.race([invoke('isolated_page_stop',{label}),sleep(4000).then(()=>{throw new Error('Native stop did not return');})]);
            try {
              if(globalThis.smokeEgressPort) {{const response=await fetch('http://127.0.0.1:'+globalThis.smokeEgressPort+'/control');if(!response.ok)throw new Error('Network control failed');}}
              document.body.innerHTML='<h2>Native Host control</h2><p>Testing production page runtime</p>';
              document.body.dataset.hostMarker='host';localStorage.setItem('scope','host');const color=getComputedStyle(document.body).color;
              const a=await open('example.first');await ready(a);
              if(localStorage.getItem('scope')!=='host'||document.body.dataset.hostMarker!=='host'||getComputedStyle(document.body).color!==color)throw new Error('Package changed Host DOM/style/storage');
              await stop(a);
              const peer=await open('example.peer');await ready(peer);await stop(peer);
              const reopened=await open('example.first');await ready(reopened);await stop(reopened);
              const loop=await open('example.first','loop');await sleep(1000);const start=performance.now();await stop(loop);
              await invoke('smoke_finish',{result:{ok:true,privateReadback:true,peerIsolation:true,domStyleAndWebKitStorage:true,reopen:true,loopStopMs:Math.round(performance.now()-start)}});
            } catch(error) {await invoke('smoke_finish',{result:{ok:false,error:String(error)}});}
          },500);
        "#};
        let port=std::env::var("NOOKI_SMOKE_EGRESS_PORT").ok().and_then(|value|value.parse::<u16>().ok()).unwrap_or(0);
        let initial=format!("globalThis.smokeEgressPort={port};\n{initial}");
        let target=view.clone();
        std::thread::spawn(move|| {std::thread::sleep(std::time::Duration::from_secs(1));let _=target.eval(&initial);});
        let timeout=app.handle().clone();
        std::thread::spawn(move|| {std::thread::sleep(std::time::Duration::from_secs(if std::env::var("NOOKI_SMOKE_FLOW").as_deref()==Ok("commands"){55}else{25}));eprintln!("Native core flow timed out");timeout.exit(2);});
        Ok(())
      }).run(context).expect("native runtime test");
}
