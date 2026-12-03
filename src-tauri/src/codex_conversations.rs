use crate::capability_bridge::CapabilityBridge;
use crate::conversation_host::ConversationApprovalMode;
use crate::conversation_documents::{self, DocumentInputs};
use crate::conversation_instructions::{CODEX_DOCUMENT_INSTRUCTIONS, CONVERSATION_INSTRUCTIONS};
use crate::conversation_skills::SkillReference;
use serde_json::{json, Value};
use std::{collections::{HashMap, HashSet}, path::{Path, PathBuf}, sync::{Arc, Mutex, atomic::{AtomicBool, AtomicU64, Ordering}}};
use futures_util::{SinkExt, StreamExt, stream::SplitSink};
use tokio_tungstenite::tungstenite::Message;
use tokio::sync::{broadcast, oneshot, Mutex as AsyncMutex};
use tokio_util::sync::CancellationToken;

#[derive(Clone, Copy, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ConversationAction { Archive, Restore, Delete }

// Codex owns session persistence. This adapter owns only transport and execution receipts.
pub struct CodexConversations {
  binary: String,
  root: PathBuf,
  client: AsyncMutex<Option<Arc<Client>>>,
  sink: Arc<dyn Fn(Value) + Send + Sync>,
  capability_bridge: Option<Arc<CapabilityBridge>>,
  capability_threads: Mutex<HashSet<String>>,
  goal_requests: bool,
  native_endpoint: Option<PathBuf>,
}
struct Client {
  connection: AsyncMutex<SplitSink<crate::codex_background::Connection, Message>>,
  reader: Mutex<Option<tokio::task::AbortHandle>>,
  pending: Mutex<HashMap<u64, oneshot::Sender<Result<Value, String>>>>,
  next: AtomicU64,
  routes: Mutex<crate::codex_edits::Routes>,
  edit_lock: AsyncMutex<()>,
  alive: AtomicBool,
  events: broadcast::Sender<Value>,
  fresh: Mutex<HashSet<String>>,
  manual_threads: Mutex<HashSet<String>>,
  approvals: AsyncMutex<Vec<Value>>,
  answers: AsyncMutex<HashSet<(String, String)>>,
}
impl Drop for Client {
  fn drop(&mut self) {
    if let Ok(reader) = self.reader.get_mut() { if let Some(reader) = reader.take() { reader.abort(); } }
  }
}

fn capability_dynamic_tool(root: &Path) -> Value {
  json!({
    "type":"function",
    "name":crate::capability_bridge::TOOL_NAME,
    "description":crate::capability_bridge::tool_description(root),
    "inputSchema":crate::capability_bridge::tool_input_schema()
  })
}
static NEXT_APPROVAL: AtomicU64 = AtomicU64::new(1);

fn thread_approvals(requests: &[Value], id: &Value) -> Value {
  json!(requests.iter().filter(|request| request["params"]["threadId"] == *id).collect::<Vec<_>>())
}

fn approval_event(requests: &[Value], id: &Value) -> Value {
  json!({"method":"workbench/approvals","params":{"threadId":id,"approvals":thread_approvals(requests, id)}})
}

impl Client {
  fn set_manual(&self, id: &str, enabled: bool) -> Result<(), String> {
    let mut threads = self.manual_threads.lock().map_err(|_| "Codex approval state unavailable")?;
    if enabled { threads.insert(id.to_owned()); } else { threads.remove(id); }
    Ok(())
  }

  async fn send(&self, value: Value) -> Result<(), String> {
    let result = self.connection.lock().await.send(Message::Text(value.to_string().into())).await;
    if result.is_err() { self.alive.store(false, Ordering::Relaxed); }
    result.map_err(|_| "Codex connection closed".into())
  }
  async fn request(&self, method: &str, mut params: Value) -> Result<Value, String> {
    if let Some(chat) = params["threadId"].as_str() {
      let native = self.routes.lock().map_err(|_| "Chat routing unavailable")?.native(chat)?.to_owned();
      params["threadId"] = json!(native);
    }
    let id = self.next.fetch_add(1, Ordering::Relaxed);
    let (sender, receiver) = oneshot::channel();
    self.pending.lock().map_err(|_| "Codex requests unavailable")?.insert(id, sender);
    let sent = self.send(json!({"id":id,"method":method,"params":params})).await;
    let result = match sent {
      Ok(()) => match tokio::time::timeout(std::time::Duration::from_secs(30), receiver).await {
        Ok(Ok(result)) => result,
        Ok(Err(_)) => Err("Codex connection closed".into()),
        Err(_) => Err("Codex request timed out".into()),
      },
      Err(error) => Err(error),
    };
    self.pending.lock().map_err(|_| "Codex requests unavailable")?.remove(&id);
    let mut result = result?;
    let routes = self.routes.lock().map_err(|_| "Chat routing unavailable")?;
    if let Some(thread) = result.get_mut("thread") { routes.project(thread); }
    if method == "thread/list" {
      if let Some(threads) = result["data"].as_array_mut() { threads.retain_mut(|t| routes.project(t)); }
    }
    Ok(result)
  }
}

impl CodexConversations {
  pub fn new(binary: String, root: PathBuf, sink: Arc<dyn Fn(Value) + Send + Sync>) -> Self {
    let capability_threads = std::fs::read(root.join("capability-tool-threads.json")).ok()
      .and_then(|bytes| serde_json::from_slice(&bytes).ok()).unwrap_or_default();
    Self { binary, root, client: AsyncMutex::new(None), sink, capability_bridge: None, capability_threads: Mutex::new(capability_threads), goal_requests: false, native_endpoint: None }
  }
  // A capability owner starts its bound native component itself. This connection must never
  // fall back to launching an ordinary conversation process or attach the capability bridge.
  pub(crate) fn for_capability(root: PathBuf, endpoint: PathBuf, sink: Arc<dyn Fn(Value) + Send + Sync>) -> Self {
    let mut client=Self::new(String::new(),root,sink);
    client.native_endpoint=Some(endpoint);client.goal_requests=true;client
  }
  // Only the dedicated task worker owns this transport and answers its native requests.
  pub(crate) fn with_goal_requests(mut self) -> Self { self.goal_requests = true; self }
  pub(crate) async fn goal_rpc(&self, method: &str, params: Value) -> Result<Value, String> {
    self.connect().await?.request(method, params).await
  }
  pub(crate) async fn goal_reply(&self, id: Value, result: Value) -> Result<(), String> {
    self.connect().await?.send(json!({"id":id,"result":result})).await
  }
  pub fn with_capability_bridge(mut self, bridge: Arc<CapabilityBridge>) -> Self { self.capability_bridge = Some(bridge); self }
  fn capability_tools_enabled(&self, thread_id: &str) -> bool {
    self.capability_threads.lock().is_ok_and(|threads| threads.contains(thread_id))
  }
  fn remember_capability_tools(&self, thread_id: &str) -> Result<(), String> {
    let mut threads = self.capability_threads.lock().map_err(|_| "Capability session registry unavailable")?;
    threads.insert(thread_id.into());
    let temporary = self.root.join("capability-tool-threads.json.tmp");
    std::fs::write(&temporary, serde_json::to_vec(&*threads).map_err(|error| error.to_string())?).map_err(|error| error.to_string())?;
    std::fs::rename(temporary, self.root.join("capability-tool-threads.json")).map_err(|error| error.to_string())
  }
  fn developer_instructions(&self, thread_id: &str) -> String {
    if self.capability_bridge.is_some() && !self.capability_tools_enabled(thread_id) {
      format!("{CODEX_DOCUMENT_INSTRUCTIONS}\nThis conversation predates Nooki capability tools. If the user asks to use an installed Nooki capability, explain that they need to start a new conversation.")
    } else { CODEX_DOCUMENT_INSTRUCTIONS.into() }
  }
  fn workspace(&self) -> PathBuf { let path = self.root.join("conversation-workspace"); path.canonicalize().unwrap_or(path) }
  async fn connect(&self) -> Result<Arc<Client>, String> {
    let mut current = self.client.lock().await;
    if let Some(client) = current.as_ref().filter(|c| c.alive.load(Ordering::Relaxed)) { return Ok(client.clone()); }
    let connection=if let Some(endpoint)=&self.native_endpoint {
      crate::codex_background::connect(endpoint).await?.ok_or("OUTCOME_UNKNOWN: bound Codex owner is disconnected")?
    } else {
      std::fs::create_dir_all(self.workspace()).map_err(|_| "Could not create conversation workspace")?;
      crate::codex_background::ensure_running(&self.binary, &self.root, &self.workspace()).await?
    };
    let (writer, mut reader) = connection.split();
    let (events, _) = broadcast::channel(2048);
    let routes = if self.goal_requests { Default::default() } else { crate::codex_edits::Routes::load(&self.root)? };
    let client = Arc::new(Client { routes: Mutex::new(routes), edit_lock: AsyncMutex::new(()), connection: AsyncMutex::new(writer), reader: Mutex::new(None), pending: Mutex::new(HashMap::new()), next: AtomicU64::new(1), alive: AtomicBool::new(true), events, fresh: Mutex::new(HashSet::new()), answers: AsyncMutex::new(HashSet::new()), manual_threads: Mutex::new(HashSet::new()), approvals: AsyncMutex::new(Vec::new()) });
    let weak = Arc::downgrade(&client);
    let sink = self.sink.clone();
    let capability_bridge = self.capability_bridge.clone();
    let goal_requests = self.goal_requests;
    let reading = tokio::spawn(async move {
      while let Some(Ok(message)) = reader.next().await {
        if message.is_close() { break; }
        let Message::Text(line) = message else { continue };
        let Some(client) = weak.upgrade() else { break };
        let Ok(mut message) = serde_json::from_str::<Value>(&line) else { continue };
        if let Some(native) = message["params"]["threadId"].as_str() {
          let chat = client.routes.lock().ok().and_then(|r| r.public(native).map(str::to_owned));
          let Some(chat) = chat else {
            if message.get("id").is_some() { let _ = client.send(json!({"id":message["id"],"error":{"code":-32000,"message":"This turn was replaced"}})).await; }
            continue;
          };
          message["params"]["threadId"] = json!(chat);
        }
        if message.get("method").is_some() && message.get("id").is_some() {
          if goal_requests { sink(message); continue; }
          let method = message["method"].as_str().unwrap_or("");
          if method == "item/tool/call" && message["params"]["tool"] == crate::capability_bridge::TOOL_NAME {
            let client = client.clone();
            let bridge = capability_bridge.clone();
            tokio::spawn(async move {
              let mut request = message["params"]["arguments"].as_object().cloned().unwrap_or_default();
              request.insert("invocationId".into(), message["params"]["callId"].clone());
              request.insert("context".into(), json!({"threadId":message["params"]["threadId"],"turnId":message["params"]["turnId"],"agent":"codex"}));
              let result = if let Some(bridge) = bridge { bridge.request(Value::Object(request)).await }
                else { Err("Nooki capability broker is unavailable".into()) };
              let (success, content) = match result {
                Ok(response) => (response["ok"] == true, response),
                Err(error) => (false, json!({"ok":false,"error":{"code":"RELAY_FAILED","message":error}})),
              };
              let _ = client.send(json!({"id":message["id"],"result":{"success":success,"contentItems":[{"type":"inputText","text":content.to_string()}]}})).await;
            });
            continue;
          }
          let id = &message["params"]["threadId"];
          if matches!(method, "item/commandExecution/requestApproval" | "item/fileChange/requestApproval" | "item/permissions/requestApproval")
            && id.as_str().is_some_and(|id| client.manual_threads.lock().is_ok_and(|threads| threads.contains(id))) {
            let mut requests = client.approvals.lock().await;
            if !requests.iter().any(|request| request["id"] == message["id"]) {
              let mut pending = message.clone();
              pending["requestToken"] = json!(NEXT_APPROVAL.fetch_add(1, Ordering::Relaxed).to_string());
              requests.push(pending);
            }
            sink(approval_event(&requests, id));
            continue;
          }
          let response = if method == "item/permissions/requestApproval" { json!({"id":message["id"],"result":{"permissions":{},"scope":"turn"}}) }
            else if method.ends_with("requestApproval") { json!({"id":message["id"],"result":{"decision":"decline"}}) }
            else { json!({"id":message["id"],"error":{"code":-32601,"message":"This Nooki conversation supports document edits in its workspace. Ask the user in your reply for other interactive actions."}}) };
          let _ = client.send(response).await;
          sink(json!({"method":"workbench/action-declined","params":{"threadId":message["params"]["threadId"],"message":"The requested interactive action is not supported in this conversation."}}));
        } else if let Some(id) = message["id"].as_u64() {
          if let Ok(mut pending) = client.pending.lock() {
            if let Some(sender) = pending.remove(&id) {
              let result = if message.get("error").is_some() { Err(message["error"]["message"].as_str().unwrap_or("Codex request failed").to_string()) } else { Ok(message["result"].clone()) };
              let _ = sender.send(result);
            }
          }
        } else {
          let method = message["method"].as_str().unwrap_or("");
          if !goal_requests && matches!(method, "serverRequest/resolved" | "turn/completed") {
            let params = &message["params"];
            let mut requests = client.approvals.lock().await;
            let before = requests.len();
            requests.retain(|r| r["params"]["threadId"] != params["threadId"] || match method {
              "turn/completed" => r["params"]["turnId"] != params["turn"]["id"],
              _ => r["id"] != params["requestId"],
            });
            if requests.len() != before { sink(approval_event(&requests, &params["threadId"])); }
          }
          // Do not expose raw model internals. The public reasoning summary is the process UI.
          if !method.starts_with("codex/event/") && method != "item/reasoning/textDelta" {
            sink(public_event(message.clone()));
          }
          let _ = client.events.send(message);
        }
      }
      if let Some(client) = weak.upgrade() {
        client.alive.store(false, Ordering::Relaxed);
        if let Ok(mut pending) = client.pending.lock() { for (_, sender) in pending.drain() { let _ = sender.send(Err("Codex connection closed".into())); } }
        let mut requests = client.approvals.lock().await;
        for pending in requests.drain(..) { sink(approval_event(&[], &pending["params"]["threadId"])); }
        let _ = client.events.send(json!({"method":"workbench/disconnected"}));
        if goal_requests { sink(json!({"method":"workbench/disconnected"})); }
      }
    });
    *client.reader.lock().map_err(|_| "Codex reader unavailable")? = Some(reading.abort_handle());
    client.request("initialize", json!({"clientInfo":{"name":"personal_workbench","title":"Nooki","version":env!("CARGO_PKG_VERSION")},"capabilities":{"experimentalApi":true}})).await?;
    client.send(json!({"method":"initialized","params":{}})).await?;
    *current = Some(client.clone());
    Ok(client)
  }
  async fn owned_thread(&self, client: &Client, id: &str, include_turns: bool) -> Result<Value, String> {
    let mut result = client.request("thread/read", json!({"threadId":id,"includeTurns":include_turns})).await?;
    let document_workspace = conversation_documents::workspace(&self.root, id);
    let expected = document_workspace.canonicalize().unwrap_or(document_workspace);
    if result["thread"]["cwd"].as_str() != self.workspace().to_str() && result["thread"]["cwd"].as_str() != expected.to_str() { return Err("This session does not belong to Nooki conversations".into()); }
    Ok(result["thread"].take())
  }
  pub async fn models(&self) -> Result<Value, String> {
    let client = self.connect().await?;
    let mut models = Vec::new();
    let mut cursor = Value::Null;
    loop {
      let page = client.request("model/list", json!({"cursor":cursor,"limit":100})).await?;
      models.extend(page["data"].as_array().ok_or("Invalid model catalog")?.iter().filter(|m| m["hidden"] != true).cloned());
      cursor = page["nextCursor"].clone();
      if cursor.is_null() { break; }
    }
    let settings = client.request("config/read", json!({"cwd":self.workspace(),"includeLayers":false})).await?;
    let config = &settings["config"];
    Ok(json!({"models":models,"model":config["model"],"effort":config["model_reasoning_effort"],"speed":config["service_tier"]}))
  }
  pub async fn list(&self, cursor: Option<String>, archived: bool) -> Result<Value, String> {
    let mut paths = conversation_documents::workspaces(&self.root)?;
    paths.push(self.workspace());
    self.connect().await?.request("thread/list", json!({"cwd":paths,"cursor":cursor,"archived":archived,"limit":40,"sortKey":"created_at","sortDirection":"desc","sourceKinds":[],"modelProviders":[]})).await
  }
  pub async fn change(&self, id: &str, action: ConversationAction) -> Result<(), String> {
    let client = self.connect().await?;
    let thread = self.owned_thread(&client, id, false).await?;
    if thread["status"]["type"] == "active" { return Err("请等待会话完成后再操作 / Wait for this conversation to finish".into()); }
    if matches!(action, ConversationAction::Delete) {
      let mut cursor = None;
      loop {
        let page = self.list(cursor, true).await?;
        if page["data"].as_array().ok_or("Codex returned invalid history")?.iter().any(|thread| thread["id"] == id) { break; }
        cursor = page["nextCursor"].as_str().map(String::from);
        if cursor.is_none() { return Err("只有已归档会话可以永久删除 / Only archived conversations can be deleted".into()); }
      }
    }
    let method = match action { ConversationAction::Archive => "thread/archive", ConversationAction::Restore => "thread/unarchive", ConversationAction::Delete => "thread/delete" };
    client.request(method, json!({"threadId":id})).await?;
    client.fresh.lock().map_err(|_| "Codex session state unavailable")?.remove(id);
    Ok(())
  }
  pub async fn create(&self) -> Result<Value, String> { self.create_thread(None).await }

  pub async fn create_named(&self,title:&str)->Result<Value,String>{
    let mut thread=self.create().await?;
    let client=self.connect().await?;
    let _=client.request("thread/name/set",json!({"threadId":thread["id"],"name":title})).await;
    thread["name"]=json!(title);Ok(thread)
  }
  pub async fn edit_history(&self, id: &str, edit: &crate::conversation_host::EditTarget, request: &str) -> Result<Value, String> {
    let client = self.connect().await?;
    let _guard = client.edit_lock.lock().await;
    if request.is_empty() || !request.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') { return Err("Invalid edit request".into()); }
    let receipt = self.root.join("codex-edit-receipts").join(format!("{request}.json"));
    if client.routes.lock().map_err(|_| "Chat routing unavailable")?.applied(id, request) {
      return self.read(id, None).await;
    }
    let intent = read_receipt(&receipt, id)?;
    if intent.as_ref().is_some_and(|r| r["done"] == true) { return self.read(id, None).await; }
    let source = self.owned_thread(&client, id, true).await?;
    let turns = source["turns"].as_array().ok_or("Invalid Codex history")?;
    let ids: Vec<_> = turns.iter().map(|t| &t["id"]).collect();
    if intent.as_ref().is_some_and(|r| r["prefix"] == json!(ids)) {
      // The app closed after the server reverted but before the local acknowledgement.
      write_receipt(&receipt, &json!({"threadId":id,"done":true}))?;
      return self.read(id, None).await;
    }
    let prefix = edit.prefix(turns)?;
    if source["status"]["type"] == "active" { return Err("Wait for the current turn to finish".into()); }
    if source["historyMode"] == "paginated" {
      write_receipt(&receipt, &json!({"threadId":id,"prefix":ids[..prefix.len()]}))?;
      client.request("thread/resume", json!({"threadId":id,"excludeTurns":true})).await?;
      client.request("thread/revert", json!({"threadId":id,"beforeTurnId":edit.turn_id})).await?;
      write_receipt(&receipt, &json!({"threadId":id,"done":true}))?;
    } else {
      let mut params = json!({"cwd":self.workspace(),"approvalPolicy":"never","sandbox":"read-only","developerInstructions":self.developer_instructions(id)});
      let result = if let Some(last) = prefix.last() {
        params["threadId"] = json!(id);
        params["lastTurnId"] = last["id"].clone();
        client.request("thread/fork", params).await?
      } else {
        if self.capability_tools_enabled(id) { params["dynamicTools"] = json!([capability_dynamic_tool(&self.root)]); }
        client.request("thread/start", params).await?
      };
      let thread = &result["thread"];
      let child = thread["id"].as_str().filter(|child| *child != id).ok_or("Missing replacement thread")?;
      if !thread["turns"].as_array().is_some_and(|history| history.iter().map(|t| &t["id"]).eq(prefix.iter().map(|t| &t["id"]))) {
        return Err("Codex did not retain the selected history boundary".into());
      }
      if let Some(title) = source["name"].as_str().filter(|s| !s.is_empty()) {
        client.request("thread/name/set", json!({"threadId":child,"name":title})).await?;
      }
      client.routes.lock().map_err(|_| "Chat routing unavailable")?.replace(&self.root,id,child,&source["createdAt"],request)?;
    }
    if prefix.is_empty() { client.fresh.lock().map_err(|_| "Codex session state unavailable")?.insert(id.into()); }
    self.read(id, None).await
  }
  pub async fn create_board_thread(&self, title: &str) -> Result<Value, String> {
    let title = title.trim();
    if title.is_empty() || title.chars().count() > 120 { return Err("Invalid task title".into()); }
    self.create_thread(Some(title)).await
  }

  async fn board_config(client: &Client, cwd: &Path) -> Result<Value, String> {
    let effective = client.request("config/read", json!({"cwd":cwd,"includeLayers":true})).await?;
    let mut disabled = serde_json::Map::new();
    let layers = effective["layers"].as_array().into_iter().flatten().map(|layer| &layer["config"]);
    for config in std::iter::once(&effective["config"]).chain(layers) {
      if let Some(servers) = config["mcp_servers"].as_object() {
        for name in servers.keys() { disabled.insert(name.clone(), json!({"enabled":false})); }
      }
    }
    // Board turns draft from the supplied context. They do not need machine or connector tools.
    Ok(json!({
      "mcp_servers":disabled,"web_search":"disabled",
      "features":{
        "shell_tool":false,"unified_exec":false,"view_image":false,"image_generation":false,
        "browser_use":false,"browser_use_external":false,"in_app_browser":false,
        "apps":false,"plugins":false,"multi_agent":false,"multi_agent_v2":false
      }
    }))
  }

  fn verify_board_sandbox(result: &Value) -> Result<(), String> {
    if result["sandbox"]["type"] != "readOnly" || result["sandbox"]["networkAccess"] != false || result["approvalPolicy"] != "never" {
      return Err("Codex 未确认任务板的只读执行策略 / Codex did not confirm the task board's read-only policy".into());
    }
    Ok(())
  }

  async fn create_thread(&self, title: Option<&str>) -> Result<Value, String> {
    let client = self.connect().await?;
    let mut params = json!({"cwd":self.workspace(),"ephemeral":false,"approvalPolicy":"never","sandbox":"read-only","developerInstructions":CONVERSATION_INSTRUCTIONS});
    if title.is_some() {
      params["config"] = Self::board_config(&client, &self.workspace()).await?;
    } else {
      params["developerInstructions"] = json!(CODEX_DOCUMENT_INSTRUCTIONS);
      if self.capability_bridge.is_some() { params["dynamicTools"] = json!([capability_dynamic_tool(&self.root)]); }
    }
    let result = client.request("thread/start", params).await?;
    if title.is_some() { Self::verify_board_sandbox(&result)?; }
    let mut thread = result["thread"].clone();
    let thread_id = thread["id"].as_str().ok_or("Codex did not return a session ID")?;
    client.fresh.lock().map_err(|_| "Codex session state unavailable")?.insert(thread_id.into());
    if let Some(title) = title {
      // The task title is also retained by the runner if an older app server cannot name fresh threads.
      let _ = client.request("thread/name/set", json!({"threadId":thread_id,"name":title})).await;
      thread["name"] = json!(title);
    } else if self.capability_bridge.is_some() {
      if let Err(error) = self.remember_capability_tools(thread_id) {
        log::warn!("Could not persist Codex capability-tool session {thread_id}: {error}");
      }
    }
    Ok(thread)
  }
  pub async fn read(&self, id: &str, cursor: Option<String>) -> Result<Value, String> {
    let client = self.connect().await?;
    const CURSOR_PREFIX: &str = "nooki-legacy-turn:";
    let fresh = client.fresh.lock().map_err(|_| "Codex session state unavailable")?.contains(id);
    let mut thread = self.owned_thread(&client, id, !fresh).await?;
    if self.capability_bridge.is_some() { thread["capabilityTools"] = json!(if self.capability_tools_enabled(id) { "available" } else { "new-conversation-required" }); }
    thread["approvals"] = thread_approvals(&client.approvals.lock().await[..], &json!(id));
    thread["nextCursor"] = Value::Null;
    if fresh { return Ok(thread); }
    let turns = thread["turns"].as_array_mut().ok_or("Codex returned invalid history")?;
    if let Some(cursor) = cursor {
      let boundary = cursor.strip_prefix(CURSOR_PREFIX).ok_or("Unsupported conversation history cursor")?;
      let end = turns.iter().position(|turn| turn["id"] == boundary).ok_or("Conversation history cursor is no longer available")?;
      turns.truncate(end);
    }
    let start = turns.len().saturating_sub(30);
    turns.drain(..start);
    for turn in turns.iter_mut() { sanitize_turn(turn); }
    if start > 0 {
      let boundary = turns[0]["id"].as_str().ok_or("Codex returned a turn without an ID")?;
      thread["nextCursor"] = json!(format!("{CURSOR_PREFIX}{boundary}"));
    }
    Ok(thread)
  }
  pub async fn answer_approval(&self, thread_id: &str, request_id: &Value, request_token: &str, decision: &str) -> Result<(), String> {
    let current = self.client.lock().await;
    let client = current.as_ref().filter(|c| c.alive.load(Ordering::Relaxed)).ok_or("Codex is disconnected")?;
    let mut requests = client.approvals.lock().await;
    let index = requests.iter().position(|r| r["id"] == *request_id && r["requestToken"] == request_token && r["params"]["threadId"] == thread_id).ok_or("This request is no longer pending")?;
    let result = crate::task_goals::native_response(&requests[index], &json!({"decision":decision}))?;
    client.send(json!({"id":request_id,"result":result})).await?;
    requests.remove(index);
    (self.sink)(approval_event(&requests, &json!(thread_id)));
    Ok(())
  }
  pub async fn answer_question(&self, thread_id: &str, turn_id: &str, item_id: &str, answers: &[String]) -> Result<(), String> {
    let client = self.connect().await?;
    self.owned_thread(&client, thread_id, false).await?;
    let mut sent = client.answers.lock().await;
    let key = (thread_id.to_string(), item_id.to_string());
    let reply_id = format!("async-answer-{item_id}");
    // Accepted steering may be queued before a userMessage appears in native history.
    if sent.contains(&key) || self.find_turn(&client, thread_id, None, &reply_id).await?.is_some() { return Ok(()); }
    let turn = self.find_turn(&client, thread_id, Some(turn_id), "").await?.ok_or("Question turn not found")?;
    let question = turn["items"].as_array().and_then(|items| items.iter().find(|item| item["id"] == item_id && item["type"] == "agentMessage" && item["delivery"] == "async"))
      .and_then(|item| item["questions"].as_array()).filter(|questions| !questions.is_empty()).ok_or("Async question not found")?;
    if turn["status"] != "inProgress" { return Err("本轮已结束，请在输入框继续发送回答 / This turn has ended. Send your answer in the composer.".into()); }
    if answers.len() != question.len() || answers.iter().any(|answer| answer.trim().is_empty()) { return Err("请回答每个问题 / Answer each question".into()); }
    let message = question.iter().zip(answers).map(|(question, answer)| format!("{}\n{}", question["title"].as_str().unwrap_or(""), answer.trim())).collect::<Vec<_>>().join("\n\n");
    if message.len() > 100_000 { return Err("回答过长 / Answers exceed 100 KB".into()); }
    client.request("turn/steer", json!({"threadId":thread_id,"expectedTurnId":turn_id,"clientUserMessageId":reply_id,"input":[{"type":"text","text":message}]})).await?;
    sent.insert(key);
    Ok(())
  }
  async fn find_turn(&self, client: &Client, thread_id: &str, turn_id: Option<&str>, request_id: &str) -> Result<Option<Value>, String> {
    let result = client.request("thread/read", json!({"threadId":thread_id,"includeTurns":true})).await?;
    let turns = result["thread"]["turns"].as_array().ok_or("Codex returned invalid history")?;
    Ok(turns.iter().rev().find(|turn| {
      turn_id.is_some_and(|id| turn["id"] == id) || turn["items"].as_array().is_some_and(|items|
        items.iter().any(|item| item["type"] == "userMessage" && item["clientId"] == request_id))
    }).cloned())
  }
  pub async fn run(&self, thread_id: &str, message: &str, context: &str, request_id: &str, cancelled: CancellationToken) -> Result<Value, String> {
    self.run_with_documents(thread_id, message, context, request_id, &DocumentInputs::default(), &[], cancelled).await
  }
  pub async fn reconnect(&self, thread_id: &str, request_id: &str, cancelled: CancellationToken) -> Result<Value, String> {
    if request_id.is_empty() || !request_id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') { return Err("Invalid conversation request ID".into()); }
    let client = self.connect().await?;
    let events = client.events.subscribe();
    self.owned_thread(&client, thread_id, false).await?;
    let receipt = self.root.join("codex-turn-receipts").join(format!("{request_id}.json"));
    let previous = read_receipt(&receipt, thread_id)?;
    if previous.as_ref().is_some_and(|receipt| receipt["manualApproval"] == true) {
      client.set_manual(thread_id, true)?;
    }
    client.request("thread/resume", json!({"threadId":thread_id,"excludeTurns":true})).await?;
    let turn = self.find_turn(&client, thread_id, previous.as_ref().and_then(|p| p["turnId"].as_str()), request_id).await?
      .ok_or("未找到原执行记录，未重新发送消息。请刷新会话后确认 / Original execution not found. No message was resent. Refresh the conversation to check.")?;
    self.watch_turn(client, thread_id, request_id, turn, events, cancelled).await
  }
  pub async fn run_with_documents(&self, thread_id: &str, message: &str, context: &str, request_id: &str, inputs: &DocumentInputs, skills: &[SkillReference], cancelled: CancellationToken) -> Result<Value, String> {
    self.run_turn(thread_id, message, context, request_id, inputs, skills, None, cancelled, false).await
  }
  pub async fn run_with_options(&self, thread_id: &str, message: &str, context: &str, request_id: &str, inputs: &DocumentInputs, skills: &[SkillReference], options: Option<&crate::conversation_host::TurnOptions>, cancelled: CancellationToken) -> Result<Value, String> {
    self.run_turn(thread_id, message, context, request_id, inputs, skills, options, cancelled, false).await
  }
  pub async fn run_board(&self, request: &crate::conversation_host::ConversationRequest, cancelled: CancellationToken) -> Result<Value, String> {
    if self.capability_tools_enabled(&request.thread_id) || !request.skills.is_empty() {
      return Err("Task board requires a dedicated Codex session without capability tools".into());
    }
    self.run_turn(&request.thread_id, &request.message, &request.context, &request.request_id, &request.documents, &[], None, cancelled, true).await
  }
  async fn run_turn(&self, thread_id: &str, message: &str, context: &str, request_id: &str, inputs: &DocumentInputs, skills: &[SkillReference], options: Option<&crate::conversation_host::TurnOptions>, cancelled: CancellationToken, board: bool) -> Result<Value, String> {
    if message.trim().is_empty() || message.len() + context.len() > 100_000 { return Err("Message and references must contain between 1 and 100000 UTF-8 bytes".into()); }
    if request_id.is_empty() || !request_id.bytes().all(|b|b.is_ascii_alphanumeric() || b == b'-') { return Err("Invalid conversation request ID".into()); }
    let client = self.connect().await?;
    let events = client.events.subscribe();
    let session = self.owned_thread(&client, thread_id, false).await?;
    let fresh = client.fresh.lock().map_err(|_| "Codex session state unavailable")?.contains(thread_id);
    let receipt = self.root.join("codex-turn-receipts").join(format!("{request_id}.json"));
    let previous = read_receipt(&receipt, thread_id)?;
    let existing = if fresh { None } else { self.find_turn(&client, thread_id, previous.as_ref().and_then(|p|p["turnId"].as_str()), request_id).await? };
    if previous.is_some() && existing.is_none() { return Err("Could not reconcile the saved Codex turn. Refresh this session before sending another message.".into()); }
    // A retry is a new observer of the same intent, never another copy of its prompt.
    if let Some(turn) = existing { return self.watch_turn(client, thread_id, request_id, turn, events, cancelled).await; }
    if session["status"]["type"] == "active" { return Err("This Codex session is already running. Wait for it to finish before sending another message.".into()); }
    if cancelled.is_cancelled() { return Err("Task cancelled".into()); }
    let document_context = conversation_documents::prepare(&self.root, thread_id, request_id, inputs)?;
    let document_workspace = conversation_documents::workspace(&self.root, thread_id).canonicalize().map_err(|e| e.to_string())?;
    let read_only = board || options.is_some_and(|o| o.read_only);
    let mode = options.and_then(|o| o.approval_mode).filter(|_| !read_only);
    let manual = mode == Some(ConversationApprovalMode::Ask);
    let full = mode == Some(ConversationApprovalMode::Full);
    let policy = if mode.is_some() && !full { "on-request" } else { "never" };
    let reviewer = if mode == Some(ConversationApprovalMode::Assisted) { "auto_review" } else { "user" };
    client.set_manual(thread_id, manual)?;
    if !fresh {
      let mut params = json!({"threadId":thread_id,"excludeTurns":true,"cwd":document_workspace,"approvalPolicy":"never"});
      if board {
        params["sandbox"] = json!("read-only");
        params["config"] = Self::board_config(&client, &document_workspace).await?;
        params["developerInstructions"] = json!(CONVERSATION_INSTRUCTIONS);
      } else {
        params["sandbox"] = json!(if read_only { "read-only" } else if full { "danger-full-access" } else { "workspace-write" });
        params["approvalPolicy"] = json!(policy);
        if mode.is_some() { params["approvalsReviewer"] = json!(reviewer); }
        params["developerInstructions"] = json!(self.developer_instructions(thread_id));
        params["config"] = json!({"sandbox_workspace_write.writable_roots":[],"sandbox_workspace_write.network_access":false,"sandbox_workspace_write.exclude_tmpdir_env_var":true,"sandbox_workspace_write.exclude_slash_tmp":true});
      }
      let resumed = client.request("thread/resume", params).await?;
      if board { Self::verify_board_sandbox(&resumed)?; }
    }
    let turn = {
      if cancelled.is_cancelled() { return Err("Task cancelled".into()); }
      // An uncertain start must reconcile history before it can be retried.
      client.fresh.lock().map_err(|_| "Codex session state unavailable")?.remove(thread_id);
      // A skill the person picked travels as Codex's own skill input element -- the same thing its
      // composer sends for `$skill`. Codex loads it; Nooki neither reads nor repeats it.
      let mut input: Vec<Value> = skills.iter().map(|skill| json!({"type":"skill","name":skill.invocation,"path":skill.path})).collect();
      input.push(json!({"type":"text","text":message}));
      let mut params = json!({"threadId":thread_id,"clientUserMessageId":request_id,"cwd":document_workspace,"approvalPolicy":"never","input":input,"additionalContext":{"workbench-library":{"kind":"untrusted","value":context},"workbench-documents":{"kind":"untrusted","value":document_context}},"summary":"auto"});
      if let Some(options) = options {
        if let Some(value) = &options.model { params["model"] = json!(value); }
        if let Some(value) = &options.effort { params["effort"] = json!(value); }
        if let Some(value) = &options.speed { params["serviceTierForTurn"] = json!(value); }
      }
      params["approvalPolicy"] = json!(policy);
      if mode.is_some() { params["approvalsReviewer"] = json!(reviewer); }
      params["sandboxPolicy"] = if full { json!({"type":"dangerFullAccess"}) }
        else if read_only { json!({"type":"readOnly","networkAccess":false}) }
        else { json!({"type":"workspaceWrite","writableRoots":[document_workspace],"networkAccess":false,"excludeTmpdirEnvVar":true,"excludeSlashTmp":true}) };
      let result = client.request("turn/start", params).await?;
      let turn = result["turn"].clone();
      if let Err(error) = write_receipt(&receipt, &json!({"threadId":thread_id,"turnId":turn["id"],"manualApproval":manual})) {
        let _ = client.request("turn/interrupt",json!({"threadId":thread_id,"turnId":turn["id"]})).await;
        return Err(error);
      }
      turn
    };
    self.watch_turn(client, thread_id, request_id, turn, events, cancelled).await
  }
  async fn watch_turn(&self, client: Arc<Client>, thread_id: &str, request_id: &str, mut turn: Value, mut events: broadcast::Receiver<Value>, cancelled: CancellationToken) -> Result<Value, String> {
    let turn_id = turn["id"].as_str().ok_or("Codex did not return a turn ID")?.to_string();
    (self.sink)(public_event(json!({"method":if turn["status"] == "inProgress" { "turn/started" } else { "turn/completed" },"params":{"threadId":thread_id,"turn":turn.clone()}})));
    loop {
      match turn["status"].as_str() {
        Some("completed") => {
          if cancelled.is_cancelled() { return Err("Task cancelled".into()); }
          if !conversation_documents::has_output(&self.root, thread_id, request_id) {
            let thread = self.owned_thread(&client, thread_id, true).await?;
            if !thread["turns"].as_array().and_then(|turns| turns.last()).is_some_and(|last| last["id"] == turn_id) { return Err("This turn's document result was not retained before newer work. Open the latest document result instead.".into()); }
          }
          let artifacts = conversation_documents::complete(&self.root, thread_id, request_id)?;
          return Ok(json!({"threadId":thread_id,"turnId":turn_id,"artifacts":artifacts}));
        },
        Some("failed") => return Err(turn["error"]["message"].as_str().unwrap_or("Codex turn failed").into()),
        Some("interrupted") => return Err("Codex 执行已中断；未重新发送原消息。可在输入框发送消息继续 / Codex turn interrupted. No message was resent. Send a message to continue.".into()),
        _ => {}
      }
      tokio::select! {
        biased;
        _ = cancelled.cancelled() => {
          client.request("turn/interrupt",json!({"threadId":thread_id,"turnId":turn_id})).await?;
          return Err("Task cancelled".into());
        },
        event = events.recv() => {
          match event {
            Ok(event) if event["method"] == "workbench/disconnected" => return Err("与 Codex 的连接已断开，可重新连接核对执行状态 / Codex disconnected. Reconnect to check this turn.".into()),
            Ok(event) if event["method"] == "turn/completed" && event["params"]["threadId"] == thread_id && event["params"]["turn"]["id"] == turn_id => { turn = event["params"]["turn"].clone(); },
            Err(broadcast::error::RecvError::Closed) => return Err("Codex event stream closed".into()),
            Err(broadcast::error::RecvError::Lagged(_)) => { if let Some(current) = self.find_turn(&client, thread_id, Some(&turn_id), request_id).await? { turn = current; } },
            _ => {}
          }
        }
      }
    }
  }
}
fn read_receipt(path: &Path, thread_id: &str) -> Result<Option<Value>, String> {
  let receipt = if path.exists() { Some(serde_json::from_slice::<Value>(&std::fs::read(path).map_err(|_| "Could not read turn receipt")?).map_err(|_| "Invalid turn receipt")?) } else { None };
  if receipt.as_ref().is_some_and(|p| p["threadId"] != thread_id) { return Err("Turn receipt belongs to another session".into()); }
  Ok(receipt)
}
fn write_receipt(path: &Path, receipt: &Value) -> Result<(), String> {
  std::fs::create_dir_all(path.parent().ok_or("Invalid receipt path")?).map_err(|_|"Could not create receipt directory")?;
  let temporary = path.with_extension("tmp");
  std::fs::write(&temporary, serde_json::to_vec(receipt).map_err(|_|"Could not encode receipt")?).map_err(|_|"Could not write turn receipt")?;
  std::fs::rename(temporary,path).map_err(|_|"Could not save turn receipt".into())
}
pub fn sanitize_turn(turn: &mut Value) {
  if let Some(items) = turn["items"].as_array_mut() { for item in items { if item["type"] == "reasoning" { item["content"] = json!([]); } } }
}
pub fn public_event(mut event: Value) -> Value {
  if event["params"]["item"]["type"] == "reasoning" { event["params"]["item"]["content"] = json!([]); }
  if event["params"].get("turn").is_some() { sanitize_turn(&mut event["params"]["turn"]); }
  event
}
