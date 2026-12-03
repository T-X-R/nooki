use super::*;
pub fn archive(id:&str,peer:bool)->Vec<u8>{
    let mut manifest:serde_json::Value=serde_json::from_str(if peer{include_str!("../../../examples/isolated-runtime-fixture/manifest.json")}else{include_str!("../../../examples/isolated-game/manifest.json")}).unwrap();manifest["id"]=json!(id);
    let mut files=if peer{vec![("main.js",include_bytes!("../../../examples/isolated-runtime-fixture/main.js").to_vec()),("loop.js",include_bytes!("../../../examples/isolated-runtime-fixture/loop.js").to_vec())]}else{
        manifest["entries"]["pages"]["original"]=manifest["entries"]["pages"]["main"].clone();manifest["entries"]["pages"]["main"]["entry"]=json!("smoke.js");
        vec![("main.js",include_bytes!("../../../examples/isolated-game/main.js").to_vec()),("style.css",include_bytes!("../../../examples/isolated-game/style.css").to_vec()),("assets/card-back.png",include_bytes!("../../../examples/isolated-game/assets/card-back.png").to_vec()),("smoke.js",br#"import{mount}from'/main.js';export async function mount(c){
          await mount(c);await c.root.querySelector('img').decode();
          const wait=async test=>{for(let n=0;n<60;n++){if(test())return;await new Promise(r=>setTimeout(r,100))}throw new Error('Game action did not finish')};
          globalThis.__advanceGame=async()=>{const game=await c.host.storage.get('game'),a=game.deck.findIndex((_,i)=>!game.matched.includes(i)),b=game.deck.findIndex((v,i)=>i!==a&&v===game.deck[a]);
            const button=c.root.querySelector(`[data-card="${a}"]`);button.click();await wait(()=>button.getAttribute('aria-pressed')==='true');c.root.querySelector(`[data-card="${b}"]`).click();await wait(()=>Number(c.root.dataset.matched)===game.matched.length+2);};
          const saved=await c.host.storage.get('game');if(Number(c.root.dataset.matched)!==saved.matched.length)throw new Error('Restored board differs');if(saved.matched.length===0)await globalThis.__advanceGame();
        }"#.to_vec())]
    };
    if !peer {let text=String::from_utf8(files.last().unwrap().1.clone()).unwrap().replacen("import{mount}","import{mount as original}",1).replace("await mount(c)","await original(c)");files.last_mut().unwrap().1=text.into_bytes();}
    files.push(("manifest.json",manifest.to_string().into_bytes()));let mut zip=zip::ZipWriter::new(Cursor::new(Vec::new()));for(name,bytes)in files{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(&bytes).unwrap();}zip.finish().unwrap().into_inner()
}
#[tauri::command]
pub fn smoke_game_move(view:tauri::Webview,app:tauri::AppHandle,label:String)->Result<(),String>{
    use tauri::Manager;if view.label()!="main"{return Err("Host only".into());}app.get_webview(&label).ok_or("Game page missing")?.eval("globalThis.__advanceGame().catch(error=>{throw error})").map_err(|e|e.to_string())
}
#[tauri::command]
pub fn smoke_game_save(view:tauri::Webview,state:tauri::State<PlatformState>)->Result<serde_json::Value,String>{
    use sha2::{Digest,Sha256};if view.label()!="main"{return Err("Host only".into());}
    let path=state.data_dir().join("capability-private/example.first").join(format!("{:x}.json",Sha256::digest(b"game")));
    serde_json::from_slice(&std::fs::read(path).map_err(|e|e.to_string())?).map_err(|e|e.to_string())
}
