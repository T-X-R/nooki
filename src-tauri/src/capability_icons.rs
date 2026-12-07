//! Bounded passive icons. The Host renders data URLs only through image elements.
use quick_xml::{events::Event, Reader};
use std::io::Read;
const MAX: usize = 32768;
pub(crate) fn builtin(name: &str) -> bool { ["document","file-text","pencil-2","magic-wand","chat","cards","notebook","presentation","checklist","text","chart","code","music"].contains(&name) }
fn invalid() -> String { "INVALID_INPUT: icon SVG must contain only simple static geometry (maximum 32 KiB)".into() }
pub(crate) fn validate(mime: &str, bytes: &[u8]) -> Result<(), String> {
    if bytes.is_empty() || bytes.len() > MAX { return Err("RESOURCE_LIMIT: icon exceeds 32 KiB".into()); }
    if mime == "image/png" {
        if bytes.len() < 24 || !bytes.starts_with(b"\x89PNG\r\n\x1a\n") { return Err("INVALID_INPUT: icon must be PNG".into()); }
        for offset in [16,20] { let size=u32::from_be_bytes(bytes[offset..offset+4].try_into().unwrap()); if !(1..=1024).contains(&size) { return Err("INVALID_INPUT: icon dimensions exceed 1024".into()); } }
        return Ok(());
    }
    if mime != "image/svg+xml" { return Err("INVALID_INPUT: icon must be SVG or PNG".into()); }
    let text=std::str::from_utf8(bytes).map_err(|_|invalid())?;
    let mut reader=Reader::from_str(text);
    let mut depth=0; let mut nodes=0; let mut shapes=0; let mut root=false;
    loop {
        match reader.read_event().map_err(|_|invalid())? {
            event @ (Event::Start(_) | Event::Empty(_)) => {
                let (Event::Start(ref node) | Event::Empty(ref node))=event else { unreachable!() };
                let node_name=node.name();let name=std::str::from_utf8(node_name.as_ref()).map_err(|_|invalid())?;
                if !["svg","g","path","rect","circle","ellipse","line","polyline","polygon"].contains(&name) || depth>8 || (depth==0 && (root || name!="svg")) || (depth>0 && name=="svg") { return Err(invalid()); }
                if depth==0 {root=true;}
                nodes+=1;if nodes>128{return Err(invalid());}if !["svg","g"].contains(&name){shapes+=1;}
                let mut xmlns=false;let mut view_box=false;
                for attr in node.attributes() {
                    let attr=attr.map_err(|_|invalid())?;
                    let key=std::str::from_utf8(attr.key.as_ref()).map_err(|_|invalid())?;
                    let value=std::str::from_utf8(&attr.value).map_err(|_|invalid())?;
                    if !["xmlns","viewBox","width","height","fill","stroke","stroke-width","stroke-linecap","stroke-linejoin","fill-rule","opacity","stroke-opacity","fill-opacity","d","x","y","x1","y1","x2","y2","cx","cy","r","rx","ry","points","transform"].contains(&key) || value.contains(['<','>','&']) { return Err(invalid()); }
                    if key=="xmlns" {if value!="http://www.w3.org/2000/svg"{return Err(invalid());}xmlns=true;}
                    else if ["fill","stroke"].contains(&key) {
                        if !["none","currentColor"].contains(&value) && !(value.starts_with('#') && [4,5,7,9].contains(&value.len()) && value[1..].bytes().all(|b|b.is_ascii_hexdigit())) {return Err(invalid());}
                    } else if !value.bytes().all(|b|b.is_ascii_alphanumeric() || b.is_ascii_whitespace() || b".,+()%-".contains(&b)) {return Err(invalid());}
                    if key=="viewBox"{view_box=true;}
                }
                if name=="svg" && (!xmlns || !view_box){return Err(invalid());}
                if matches!(event,Event::Start(_)){depth+=1;}
            }
            Event::End(_) => {if depth==0{return Err(invalid());}depth-=1;}
            Event::Text(text) if text.iter().all(u8::is_ascii_whitespace) => (),
            Event::Eof => break,
            _ => return Err(invalid()),
        }
    }
    if !root || shapes==0 || depth!=0{return Err(invalid());}Ok(())
}
pub(crate) fn archive_icon(bytes:&[u8],manifest:&serde_json::Value)->Result<Option<String>,String>{
    let Some(icon)=manifest["icon"].as_str() else{return Ok(None)};
    if builtin(icon){return Ok(Some(icon.into()));}
    let mime=manifest["assets"][icon].as_str().ok_or("INVALID_INPUT: undeclared package icon")?;
    let mut zip=zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(|_|"INVALID_INPUT: icon archive")?;
    let mut content=Vec::new();zip.by_name(icon).map_err(|_|"INVALID_INPUT: missing icon")?.take(MAX as u64+1).read_to_end(&mut content).map_err(|_|"INVALID_INPUT: unreadable icon")?;
    validate(mime,&content)?;
    Ok(Some(format!("data:{mime};base64,{}",crate::passive_assets::base64(&content))))
}
#[cfg(test)] mod tests {
    use super::*;
    const SVG:&str=r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 12 L10 18 L20 6" fill="none" stroke="#83b6a4" stroke-width="2"/></svg>"##;
    #[test] fn static_svg_only(){
        validate("image/svg+xml",SVG.as_bytes()).unwrap();
        for value in [SVG.replace("<path","<script/><path"),SVG.replace("<path","<image href=\"https://example.com/a\"/><path"),SVG.replace("fill=\"none\"","fill=\"url(https://example.com/a)\""),SVG.replace("<path","<path onload=\"alert(1)\""),SVG.replace("</svg>",""),format!("{SVG}{SVG}"),format!("<!DOCTYPE svg>{SVG}")] {assert!(validate("image/svg+xml",value.as_bytes()).is_err(),"{value}");}
    }
    #[test] fn package_icon_is_projected_and_persisted_without_running_package_code(){
        use std::io::Write;
        let manifest=serde_json::json!({"formatVersion":2,"id":"example.icon","name":"Icon","version":"1.0.0","hostApi":"1.0.0","dataVersion":1,"minPlatformVersion":"0.45.0","permissions":[],"requiredServices":[],"optionalServices":[],"icon":"assets/icon.svg","assets":{"assets/icon.svg":"image/svg+xml"},"entries":{"pages":{"main":{"entry":"main.js"}}}});
        let make=|value:&serde_json::Value,svg:&str|{let mut zip=zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));for(name,body)in[("manifest.json",value.to_string()),("main.js","throw new Error('Must not execute')".into()),("assets/icon.svg",svg.into())]{zip.start_file(name,zip::write::SimpleFileOptions::default()).unwrap();zip.write_all(body.as_bytes()).unwrap();}zip.finish().unwrap().into_inner()};
        let bytes=make(&manifest,SVG);
        let root=std::env::temp_dir().join(format!("nooki-icon-{}",crate::capability_authority::nonce().unwrap()));
        let state=crate::capability_runtime::PlatformState::load(root.clone()).unwrap();
        let installed=state.activate_archive(&bytes,None).unwrap();
        let expected=format!("data:image/svg+xml;base64,{}",crate::passive_assets::base64(SVG.as_bytes()));
        assert_eq!(installed.manifest.icon.as_deref(),Some(expected.as_str()));
        drop(state);
        let state=crate::capability_runtime::PlatformState::load(root.clone()).unwrap();
        assert_eq!(state.list_capabilities().unwrap()[0].manifest.icon.as_deref(),Some(expected.as_str()));
        let mut invalid=manifest.clone();invalid["assets"]=serde_json::json!({});assert!(crate::package_v2::inspect(&make(&invalid,SVG)).is_err());
        assert!(crate::package_v2::inspect(&make(&manifest,&SVG.replace("<path","<script/><path"))).is_err());
        drop(state);std::fs::remove_dir_all(root).unwrap();
    }
    #[test] fn legacy_manifest_retains_optional_icon(){
        let value=serde_json::json!({"id":"example.notes","version":"1.0.0","name":"Notes","minPlatformVersion":"0.1.0","entrypoints":["page"],"icon":"pencil-2"});
        let manifest:crate::capability_runtime::CapabilityManifest=serde_json::from_value(value).unwrap();
        assert_eq!(serde_json::to_value(manifest).unwrap()["icon"],"pencil-2");
    }
}
