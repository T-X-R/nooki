//! Retain declared package-owned images inside a complete document revision.
use std::collections::BTreeMap;
pub(crate) fn base64(bytes: &[u8]) -> String {
  const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let mut encoded = String::with_capacity(bytes.len().div_ceil(3) * 4);
  for chunk in bytes.chunks(3) {
    let block = chunk.iter().enumerate().fold(0u32, |value, (index, byte)| value | (u32::from(*byte) << (16 - index * 8)));
    for index in 0..4 {
      if index <= chunk.len() { encoded.push(ALPHABET[(block >> (18 - index * 6) & 0x3f) as usize] as char); } else { encoded.push('='); }
    }
  }
  encoded
}

pub(crate) fn embed(mut content: String, dependencies: &BTreeMap<String, String>, files: &BTreeMap<String, (String, Vec<u8>)>) -> Result<String, String> {
  if dependencies.len() > 16 { return Err("RESOURCE_LIMIT: publication dependencies".into()); }
  let mut retained = 0usize;
  for (name, path) in dependencies {
    if name.is_empty() || name.len() > 64 || !name.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'-' | b'_')) || !path.starts_with("assets/") {
      return Err("INVALID_INPUT: publication dependency".into());
    }
    let (mime, bytes) = files.get(path).ok_or("RESOURCE_UNAVAILABLE: declared publication image missing")?;
    if bytes.is_empty() { return Err("INVALID_INPUT: publication image is empty".into()); }
    if !["image/png", "image/jpeg", "image/webp", "image/gif"].contains(&mime.as_str()) { return Err("INVALID_INPUT: publication dependencies must be passive raster images".into()); }
    retained = retained.checked_add(bytes.len()).ok_or("RESOURCE_LIMIT: publication images")?;
    if retained > 512 * 1024 { return Err("RESOURCE_LIMIT: publication images exceed 512 KiB".into()); }
    let marker = format!("{{{{asset:{name}}}}}");
    let count = content.matches(&marker).count();
    if count == 0 { return Err("INVALID_INPUT: declared image has no publication placeholder".into()); }
    let embedded = format!("data:{mime};base64,{}", base64(bytes));
    let size = embedded.len().checked_mul(count).and_then(|size| size.checked_add(content.len() - marker.len() * count)).ok_or("RESOURCE_LIMIT: expanded publication")?;
    if size > crate::document_library::MAX_DOCUMENT_BYTES { return Err("RESOURCE_LIMIT: expanded publication exceeds 2 MB".into()); }
    content = content.replace(&marker, &embedded);
  }
  if content.contains("{{asset:") { return Err("INVALID_INPUT: publication image is not declared".into()); }
  Ok(content)
}
