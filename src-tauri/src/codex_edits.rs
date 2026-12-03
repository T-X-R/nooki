//! Legacy app-servers can retain a prefix only in a new native handle. Keep the public
//! Nooki chat ID stable across RPCs, tool requests, notifications, listings and restarts.
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{collections::BTreeMap, fs, path::Path};

#[derive(Clone, Default, Serialize, Deserialize)]
pub(crate) struct Routes(BTreeMap<String, Route>);
#[derive(Clone, Serialize, Deserialize)]
struct Route { handles: Vec<String>, created_at: Value, request: String }
impl Routes {
    fn path(root: &Path) -> std::path::PathBuf { root.join("codex-edited-chats.json") }
    pub fn load(root: &Path) -> Result<Self, String> {
        match fs::read(Self::path(root)) {
            Ok(bytes) => Self::parse(&bytes),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Self::default()),
            Err(e) => Err(e.to_string()),
        }
    }
    pub(crate) fn parse(bytes: &[u8]) -> Result<Self, String> {
        let routes: Self = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
        let mut seen = std::collections::BTreeSet::new();
        let valid_id = |s: &str| !s.is_empty() && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-');
        for (chat, route) in &routes.0 {
            if !valid_id(chat) || !valid_id(&route.request) || route.handles.is_empty()
                || route.handles.iter().any(|h| !valid_id(h) || routes.0.contains_key(h) || !seen.insert(h)) {
                return Err("Invalid edited chat identity".into());
            }
        }
        Ok(routes)
    }
    pub fn native<'a>(&'a self, id: &'a str) -> Result<&'a str, String> {
        if let Some(route) = self.0.get(id) { return Ok(route.handles.last().expect("edit route has a handle")); }
        if self.0.values().any(|route| route.handles.iter().any(|h| h == id)) { return Err("Use the original conversation ID".into()); }
        Ok(id)
    }
    pub fn public<'a>(&'a self, id: &'a str) -> Option<&'a str> {
        if self.0.contains_key(id) { return None; }
        for (chat, route) in &self.0 {
            if route.handles.last().is_some_and(|h| h == id) { return Some(chat); }
            if route.handles.iter().any(|h| h == id) { return None; }
        }
        Some(id)
    }
    pub fn project(&self, thread: &mut Value) -> bool {
        let Some(id) = thread["id"].as_str() else { return true };
        let Some(chat) = self.public(id) else { return false };
        if chat != id {
            let created = self.0[chat].created_at.clone();
            thread["id"] = Value::String(chat.into());
            if !created.is_null() { thread["createdAt"] = created; }
        }
        true
    }
    pub fn applied(&self, chat: &str, request: &str) -> bool {
        self.0.get(chat).is_some_and(|r| r.request == request)
    }
    pub fn replace(&mut self, root: &Path, chat: &str, handle: &str, created_at: &Value, request: &str) -> Result<(), String> {
        let mut next = self.clone();
        let route = next.0.entry(chat.into()).or_insert_with(|| Route { handles: Vec::new(), created_at: created_at.clone(), request: String::new() });
        route.handles.push(handle.into());
        route.request = request.into();
        let path = Self::path(root);
        let temp = path.with_extension("tmp");
        fs::write(&temp, serde_json::to_vec(&next).map_err(|e| e.to_string())?).and_then(|_| fs::rename(temp, path)).map_err(|e| e.to_string())?;
        *self = next;
        Ok(())
    }
}
