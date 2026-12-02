use super::*;
pub fn archive(id:&str,peer:bool)->Vec<u8>{
    let mut manifest:serde_json::Value=serde_json::from_str(if peer{include_str!("../../../examples/isolated-presentation/reader-manifest.json")}else{include_str!("../../../examples/isolated-presentation/manifest.json")}).unwrap();
    manifest["id"]=json!(id);manifest["entries"]["pages"]["original"]=manifest["entries"]["pages"]["main"].clone();manifest["entries"]["pages"]["main"]["entry"]=json!("smoke.js");
    let wrapper=if peer {
        "import{mount}from'/reader.js';export async function mount(c){await mount(c);if(!c.root.textContent.includes('Native presentation'))throw new Error('Retained presentation text missing');const image=c.root.querySelector('img');await image.decode();if(image.naturalWidth!==480)throw new Error('Retained image missing')}"
    }else{
        "import{mount}from'/main.js';export async function mount(c){await mount(c);const input=c.root.querySelector('[data-field=title]');if(c.resources.artifactGrant&&input.value!=='Native presentation')throw new Error('Reopened source differs');input.value=c.resources.artifactGrant?'Native edited presentation':'Native presentation';input.dispatchEvent(new Event('input'));}"
    };
    let wrapper=wrapper.replacen("import{mount}","import{mount as original}",1).replace("await mount(c)","await original(c)");
    let mut files=vec![("manifest.json",manifest.to_string().into_bytes()),("smoke.js",wrapper.into_bytes()),("style.css",include_bytes!("../../../examples/isolated-presentation/style.css").to_vec()),("assets/fflate-license.txt",include_bytes!("../../../examples/isolated-presentation/assets/fflate-license.txt").to_vec())];
    if peer{files.push(("reader.js",include_bytes!("../../../examples/isolated-presentation/reader.js").to_vec()));}
    else{files.extend([("main.js",include_bytes!("../../../examples/isolated-presentation/main.js").to_vec()),("create.js",include_bytes!("../../../examples/isolated-presentation/create.js").to_vec()),("assets/python-pptx-license.txt",include_bytes!("../../../examples/isolated-presentation/assets/python-pptx-license.txt").to_vec()),("assets/template.pptx",include_bytes!("../../../examples/isolated-presentation/assets/template.pptx").to_vec())]);}
    let mut zip=zip::ZipWriter::new(Cursor::new(Vec::new()));for(name,bytes)in files{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(&bytes).unwrap();}zip.finish().unwrap().into_inner()
}
#[tauri::command]
pub fn smoke_presentation_exports(view:tauri::Webview,state:tauri::State<PlatformState>,test:tauri::State<TestState>)->Result<bool,String>{
    if view.label()!="main"{return Err("Host only".into());}
    let files=app_lib::artifact_store::list(state.data_dir())?;if files.len()!=2{return Err("Expected original and edited presentation".into());}
    for file in files{
        let (_,bytes)=app_lib::artifact_store::read(state.data_dir(),&file.reference.artifact_id,&file.reference.revision)?;
        let name=match file.reference.title.as_str(){"Native presentation"=>"original.pptx","Native edited presentation"=>"edited.pptx",_=>return Err("Unexpected presentation".into())};
        std::fs::write(test.root.join(name),bytes).map_err(|e|e.to_string())?;
    }
    Ok(true)
}
