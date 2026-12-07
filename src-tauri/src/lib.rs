pub mod task_goals;
pub(crate) mod task_revisions;
pub(crate) mod task_delegation;
pub(crate) mod capability_board;
mod capability_board_access;
pub mod capability_host;
pub mod app_profile;
mod app_update;
mod desktop_pet;
pub mod task_worker;
pub mod codex_conversations;
mod codex_edits;
mod codex_background;
pub mod conversation_documents;
pub mod conversation_host;
pub mod capability_conversations;
pub mod capability_schedules;
pub mod conversation_handoffs;
pub mod conversation_handoff_selection;
pub mod conversation_handoff_host;
pub mod conversation_instructions;
pub mod conversation_skills;
pub mod source_snapshots;
pub mod document_grants;
pub mod document_selection;
pub mod task_selection;
pub mod capability_delegation;
pub(crate) mod task_attachments;
pub mod capability_runtime;
pub mod artifact_store;
pub mod activity_store;
mod artifact_access;
mod passive_assets;
mod capability_icons;
pub mod capability_authority;
pub mod capability_agent_runs;
pub mod capability_agent_review;
pub(crate) mod capability_codex;
pub(crate) mod capability_agent_execution;
mod capability_agent_host;
mod capability_agent_interactions;
mod capability_agent_results;
mod capability_agent_component;
pub mod codex_session_source;
pub mod agent_tools;
pub mod document_library;
pub mod library_management;
pub mod library_folders;
pub mod native_agent_sessions;
pub mod native_background;
pub mod user_data;
pub mod package_installer;
pub mod package_v2;
pub mod isolated_runtime;
pub mod task_execution;
pub mod developer_integration;
pub mod skill_pool;
pub mod capability_bridge;
pub mod capability_mcp;

use capability_runtime::{CapabilityManifest, InstalledCapability, PlatformState};
use codex_session_source::{read_daily_files, CodexDailySessionFiles};
use document_library::{DocumentPublication, LibraryDocument, LibraryDocumentMetadata};
use serde::Deserialize;
use tauri::{Emitter, Manager};

const MAX_LOG_FILE_SIZE: u128 = 2_000_000;
const LOG_FILES_TO_KEEP: usize = 3;

#[derive(Debug, Deserialize)]
struct CapabilityAiRequest {
  #[serde(rename = "capabilityId")]
  capability_id: String,
  input: String,
  #[serde(rename = "executionId")]
  execution_id: Option<String>,
}

#[derive(Debug, Deserialize)]
struct CapabilityCodexSessionsRequest {
  #[serde(rename = "capabilityId")]
  capability_id: String,
}

#[derive(Debug, Deserialize)]
struct CapabilityDocumentPublishRequest {
  #[serde(rename = "capabilityId")]
  capability_id: String,
  document: DocumentPublication,
}

fn codex_home() -> std::path::PathBuf {
  if let Some(path) = std::env::var_os("CODEX_HOME") {
    if !path.is_empty() {
      return std::path::PathBuf::from(path);
    }
  }

  std::env::var_os("HOME")
    .map(std::path::PathBuf::from)
    .map(|home| home.join(".codex"))
    .unwrap_or_else(|| std::path::PathBuf::from(".codex"))
}

fn codex_binary() -> String {
  if let Ok(path) = std::env::var("CODEX_BIN") {
    if !path.trim().is_empty() {
      return path;
    }
  }

  let mut candidates = Vec::new();
  if let Some(home) = std::env::var_os("HOME") {
    let home = std::path::PathBuf::from(home);
    candidates.push(home.join(".hermes/node/bin/codex"));
    candidates.push(home.join(".local/bin/codex"));
    candidates.push(home.join(".npm-global/bin/codex"));
  }
  candidates.push(std::path::PathBuf::from("/opt/homebrew/bin/codex"));
  candidates.push(std::path::PathBuf::from("/usr/local/bin/codex"));

  candidates
    .into_iter()
    .find(|path| path.is_file())
    .map(|path| path.to_string_lossy().into_owned())
    .unwrap_or_else(|| "codex".into())
}

fn codex_command(binary: &str) -> std::io::Result<std::process::Command> {
  agent_tools::with_launcher_path(binary)
}

fn is_english(language: &str) -> bool {
  language == "en"
}

#[tauri::command]
fn agent_tools(pool: tauri::State<'_, skill_pool::SkillPool>) -> Vec<agent_tools::AgentToolView> {
  pool.agents().overview(pool.directory(), &pool.custom_tools())
}

/// A choice a person made is honoured even while it is broken, so Settings can show them why. A
/// default nobody chose gives way to an agent that is actually on this machine.
fn resolved_agent(state: &PlatformState, pool: &skill_pool::SkillPool) -> Result<String, String> {
  let chosen = state.capability_agent()?;
  if chosen != capability_runtime::DEFAULT_AGENT {
    return Ok(chosen);
  }
  let serves = pool
    .agents()
    .overview(pool.directory(), &[])
    .into_iter()
    .any(|tool| tool.id == chosen && tool.serves_capabilities);
  if serves {
    return Ok(chosen);
  }
  Ok(pool.agents().default_agent(pool.directory()).unwrap_or(chosen))
}

#[tauri::command]
fn capability_agent(
  state: tauri::State<'_, PlatformState>,
  pool: tauri::State<'_, skill_pool::SkillPool>,
) -> Result<String, String> {
  resolved_agent(&state, &pool)
}

#[tauri::command]
fn set_capability_agent(
  agent: String,
  state: tauri::State<'_, PlatformState>,
) -> Result<(), String> {
  state.set_capability_agent(&agent)
}

#[tauri::command]
fn install_capability(
  manifest: CapabilityManifest,
  state: tauri::State<'_, PlatformState>,
) -> Result<InstalledCapability, String> {
  state.install_capability(manifest)
}

#[tauri::command]
fn update_capability(
  manifest: CapabilityManifest,
  state: tauri::State<'_, PlatformState>,
) -> Result<InstalledCapability, String> {
  state.update_capability(manifest)
}

#[tauri::command]
fn list_capabilities(
  state: tauri::State<'_, PlatformState>,
) -> Result<Vec<InstalledCapability>, String> {
  state.list_capabilities()
}

#[tauri::command]
fn capability_module_access(webview: tauri::Webview, state: tauri::State<'_, PlatformState>) -> Result<std::collections::BTreeMap<String, Vec<capability_runtime::module_access::ModuleAccess>>, String> {
  if webview.label() != "main" { return Err("PERMISSION_DENIED: main window required".into()); }
  state.module_access()
}

#[tauri::command]
fn set_capability_module_access(webview: tauri::Webview, app: tauri::AppHandle, id: String, version: String, module: capability_runtime::module_access::WorkspaceModule, enabled: bool, state: tauri::State<'_, PlatformState>) -> Result<(), String> {
  if webview.label() != "main" { return Err("PERMISSION_DENIED: main window required".into()); }
  state.set_module_access(&id, &version, module, enabled)?;
  isolated_runtime::stop_package(&app, &id)
}

#[tauri::command]
fn set_capability_enabled(
  app: tauri::AppHandle,
  id: String,
  enabled: bool,
  state: tauri::State<'_, PlatformState>,
) -> Result<(), String> {
  state.set_capability_enabled(&id, enabled)?;
  isolated_runtime::stop_package(&app,&id)
}

#[tauri::command]
fn uninstall_capability(
  app: tauri::AppHandle,
  id: String,
  state: tauri::State<'_, PlatformState>,
) -> Result<(), String> {
  state.uninstall_capability(&id)?;
  isolated_runtime::stop_package(&app,&id)
}

#[tauri::command]
fn capability_documents_publish(
  request: CapabilityDocumentPublishRequest,
  state: tauri::State<'_, PlatformState>,
) -> Result<(), String> {
  let capability_id = request.capability_id;
  let result = state.publish_document(&capability_id, request.document);
  match &result {
    Ok(document) => log::info!(
      target: "workbench::documents",
      "document.publish capability_id={capability_id} document_id={} bytes={}",
      document.id,
      document.size_bytes,
    ),
    Err(_) => log::warn!(
      target: "workbench::documents",
      "document.publish_error capability_id={capability_id}",
    ),
  }
  result.map(|_| ())
}

#[tauri::command]
async fn conversation_models(bridge: tauri::State<'_, conversation_host::ConversationHost>) -> Result<serde_json::Value, String> { bridge.models().await }
#[tauri::command]
async fn conversation_list(cursor: Option<String>, archived: Option<bool>, state: tauri::State<'_, PlatformState>, bridge: tauri::State<'_, conversation_host::ConversationHost>) -> Result<serde_json::Value, String> {
  let first_page = cursor.is_none();
  let mut page = bridge.list(cursor, archived.unwrap_or(false)).await?;
  let cards = task_goals::conversation_cards(state.data_dir())?;
  let data = page["data"].as_array_mut().ok_or("Invalid conversation page")?;
  data.retain(|thread| !cards.iter().any(|card| card["threadId"] == thread["id"]));
  if first_page {
    data.extend(cards.iter().filter(|card| (card["archived"] == true) == archived.unwrap_or(false)).map(task_goals::conversation_summary));
  }
  Ok(page)
}
#[tauri::command]
async fn conversation_change(id: String, action: codex_conversations::ConversationAction, state: tauri::State<'_, PlatformState>, bridge: tauri::State<'_, conversation_host::ConversationHost>) -> Result<serde_json::Value, String> {
  if let Some(card) = task_goals::conversation_card(state.data_dir(), &id)? {
    let op = match action {
      codex_conversations::ConversationAction::Archive => "archive",
      codex_conversations::ConversationAction::Restore => "unarchive",
      codex_conversations::ConversationAction::Delete => return Err("关联任务的执行会话不支持单独删除 / Linked task conversations cannot be deleted separately".into()),
    };
    let board = task_worker::request(state.data_dir(), serde_json::json!({"op":op,"id":card["id"]})).await?;
    return board["cards"].as_array().and_then(|cards| cards.iter().find(|c| c["id"] == card["id"])).map(task_goals::conversation_summary).ok_or("Task conversation missing".into());
  }
  bridge.change(&id, action).await?;
  Ok(serde_json::Value::Null)
}
#[tauri::command]
async fn conversation_create(agent: Option<String>, state: tauri::State<'_, PlatformState>, pool: tauri::State<'_, skill_pool::SkillPool>, bridge: tauri::State<'_, conversation_host::ConversationHost>) -> Result<serde_json::Value, String> {
  let selected = match agent {
    Some(agent) => {
      let available = pool.agents().builtin(pool.directory()).iter().any(|tool| tool.id == agent && tool.detected);
      if !available { return Err("所选 Agent 在本机不可用 / Selected agent is unavailable".into()); }
      agent
    }
    None => resolved_agent(&state, &pool)?,
  };
  bridge.create(&selected).await
}
#[tauri::command]
async fn conversation_edit_history(thread_id: String, edit: conversation_host::EditTarget, request_id: String, state: tauri::State<'_, PlatformState>, bridge: tauri::State<'_, conversation_host::ConversationHost>) -> Result<serde_json::Value, String> {
  if task_goals::conversation_card(state.data_dir(), &thread_id)?.is_some() { return Err("Task conversations are controlled by their Goal worker".into()); }
  bridge.edit_history(&thread_id, &edit, &request_id).await
}
#[tauri::command]
async fn conversation_create_board_thread(title: String, bridge: tauri::State<'_, conversation_host::ConversationHost>) -> Result<serde_json::Value, String> {
  bridge.create_board_thread(&title).await
}
#[tauri::command]
async fn conversation_read(id: String, cursor: Option<String>, state: tauri::State<'_, PlatformState>, bridge: tauri::State<'_, conversation_host::ConversationHost>) -> Result<serde_json::Value, String> {
  if let Some(card) = task_goals::conversation_card(state.data_dir(), &id)? {
    return task_worker::request(state.data_dir(), serde_json::json!({"op":"history","id":card["id"]})).await;
  }
  bridge.read(&id, cursor).await
}
#[tauri::command]
async fn conversation_answer_approval(thread_id: String, request_id: serde_json::Value, request_token: String, decision: String, bridge: tauri::State<'_, conversation_host::ConversationHost>) -> Result<(), String> {
  bridge.answer_approval(&thread_id, &request_id, &request_token, &decision).await
}
#[tauri::command]
async fn conversation_answer_question(thread_id: String, turn_id: String, item_id: String, answers: Vec<String>, state: tauri::State<'_, PlatformState>, bridge: tauri::State<'_, conversation_host::ConversationHost>) -> Result<(), String> {
  if let Some(card) = task_goals::conversation_card(state.data_dir(), &thread_id)? {
    let answers: serde_json::Map<String, serde_json::Value> = answers.iter().enumerate().map(|(i, a)| (i.to_string(), serde_json::json!({"answers":[a]}))).collect();
    return task_worker::request(state.data_dir(), serde_json::json!({"op":"reply","id":card["id"],"requestId":format!("async-answer-{item_id}"),"answers":answers})).await.map(|_| ());
  }
  bridge.answer_question(&thread_id, &turn_id, &item_id, &answers).await
}
#[tauri::command]
async fn conversation_reconnect(thread_id: String, request_id: String, execution_id: String, state: tauri::State<'_, PlatformState>, bridge: tauri::State<'_, conversation_host::ConversationHost>, executions: tauri::State<'_, task_execution::TaskExecutions>) -> Result<serde_json::Value, String> {
  if task_goals::conversation_card(state.data_dir(), &thread_id)?.is_some() { return Err("This task conversation reconnects through its background Goal worker".into()); }
  bridge.reconnect(&thread_id, &request_id, executions.token(&execution_id)?).await
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ConversationRequest { options: Option<conversation_host::TurnOptions>, thread_id: String, message: String, context: String, request_id: String, execution_id: String, #[serde(default)] task_board: bool, #[serde(default)] skills: Vec<String>, #[serde(flatten)] documents: conversation_documents::DocumentInputs }
#[tauri::command]
async fn conversation_run(request: ConversationRequest, state: tauri::State<'_, PlatformState>, bridge: tauri::State<'_, conversation_host::ConversationHost>, pool: tauri::State<'_, skill_pool::SkillPool>, executions: tauri::State<'_, task_execution::TaskExecutions>) -> Result<serde_json::Value, String> {
  if task_goals::conversation_card(state.data_dir(), &request.thread_id)?.is_some() { return Err("This task conversation is controlled by its background Goal worker".into()); }
  let cancelled = executions.token(&request.execution_id)?;
  let input = conversation_host::ConversationRequest { thread_id: request.thread_id, message: request.message, context: request.context, request_id: request.request_id, documents: request.documents, skills: request.skills };
  if request.task_board { bridge.run_board(&input, cancelled).await }
  else { bridge.run_with_options(&input, &pool, request.options.as_ref(), cancelled).await }
}
#[tauri::command]
fn library_capture_sources(id: String, ids: Vec<String>, state: tauri::State<'_, PlatformState>) -> Result<Vec<source_snapshots::SnapshotDocument>, String> {
  source_snapshots::capture(state.data_dir(), &id, &ids)
}
#[tauri::command]
fn library_read_snapshot(id: String, document_id: String, state: tauri::State<'_, PlatformState>) -> Result<source_snapshots::SnapshotDocument, String> {
  source_snapshots::source(state.data_dir(), &id, &document_id)
}
#[tauri::command]
fn conversation_publish(document: DocumentPublication, state: tauri::State<'_, PlatformState>) -> Result<(), String> {
  document_library::publish_document(state.data_dir(), "workbench.conversations", "Conversations", document).map(|_| ())
}

#[tauri::command]
fn library_grant_documents(capability_id: String, ids: Vec<String>, id: String, state: tauri::State<'_, PlatformState>) -> Result<document_grants::DocumentGrant, String> {
  state.grant_documents(&capability_id, ids, &id)
}
#[tauri::command]
fn library_selection_begin(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, document_selection::SelectionError> {
  document_selection::begin(&state, webview.label(), request)
}
#[tauri::command]
fn library_selection_commit(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<document_grants::DocumentGrant, document_selection::SelectionError> {
  document_selection::commit(&state, webview.label(), request)
}
#[tauri::command]
fn library_selection_cancel(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<(), document_selection::SelectionError> {
  document_selection::cancel(&state, webview.label(), request)
}
#[tauri::command]
fn library_document_access(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<Vec<document_grants::DocumentAccess>, document_selection::SelectionError> {
  document_selection::accesses(&state, webview.label(), request)
}
#[tauri::command]
fn library_revoke_document_access(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<(), document_selection::SelectionError> {
  document_selection::revoke(&state, webview.label(), request)
}
#[tauri::command]
async fn capability_delegation_begin(webview:tauri::Webview,request:serde_json::Value,state:tauri::State<'_,PlatformState>)->Result<serde_json::Value,capability_host::HostError> {
  let result=capability_delegation::begin(&state,webview.label(),request).map_err(|e|capability_host::HostError::from_native(&e,false))?;
  if result["status"]=="committed" {task_worker::request(state.data_dir(),serde_json::json!({"op":"read"})).await.map_err(|e|capability_host::HostError::from_native(&e,true))?;}
  Ok(result)
}
#[tauri::command]
fn capability_delegation_inspect(webview:tauri::Webview,request:serde_json::Value,state:tauri::State<'_,PlatformState>)->Result<serde_json::Value,capability_host::HostError> {
  capability_delegation::inspect(&state,webview.label(),request).map_err(|e|capability_host::HostError::from_native(&e,false))
}
#[tauri::command]
async fn capability_delegation_commit(webview:tauri::Webview,request:serde_json::Value,state:tauri::State<'_,PlatformState>)->Result<serde_json::Value,capability_host::HostError> {
  let receipt=capability_delegation::commit(&state,webview.label(),request).map_err(|e|capability_host::HostError::from_native(&e,true))?;
  task_worker::request(state.data_dir(),serde_json::json!({"op":"read"})).await.map_err(|e|capability_host::HostError::from_native(&e,true))?;
  Ok(receipt)
}
#[tauri::command]
fn capability_delegation_cancel(webview:tauri::Webview,request:serde_json::Value,state:tauri::State<'_,PlatformState>)->Result<(),capability_host::HostError> {
  capability_delegation::cancel(&state,webview.label(),request).map_err(|e|capability_host::HostError::from_native(&e,false))
}
#[tauri::command]
fn board_selection_begin(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, capability_host::HostError> {
  task_selection::begin(&state, webview.label(), request).map_err(|e| capability_host::HostError::from_native(&e, false))
}
#[tauri::command]
fn board_selection_commit(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, capability_host::HostError> {
  task_selection::commit(&state, webview.label(), request).map_err(|e| capability_host::HostError::from_native(&e, true))
}
#[tauri::command]
fn board_selection_cancel(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<(), capability_host::HostError> {
  task_selection::cancel(&state, webview.label(), request).map_err(|e| capability_host::HostError::from_native(&e, false))
}
#[tauri::command]
fn board_task_access(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, capability_host::HostError> {
  task_selection::accesses(&state, webview.label(), request).map_err(|e| capability_host::HostError::from_native(&e, false))
}
#[tauri::command]
fn board_revoke_task_access(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<(), capability_host::HostError> {
  task_selection::revoke(&state, webview.label(), request).map_err(|e| capability_host::HostError::from_native(&e, true))
}
#[tauri::command]
fn capability_document_grants(capability_id: String, state: tauri::State<'_, PlatformState>) -> Result<Vec<document_grants::DocumentGrant>, String> {
  state.document_grants(&capability_id)
}
#[tauri::command]
fn capability_read_selected_document(capability_id: String, grant_id: String, document_id: String, state: tauri::State<'_, PlatformState>) -> Result<document_grants::SelectedDocument, String> {
  state.read_selected_document(&capability_id, &grant_id, &document_id)
}
#[tauri::command]
fn library_read_source(grant_id: String, document_id: String, state: tauri::State<'_, PlatformState>) -> Result<document_grants::SelectedDocument, String> {
  state.read_document_source(&grant_id, &document_id)
}
#[tauri::command]
fn library_search_content(query: String, state: tauri::State<'_, PlatformState>) -> Result<Vec<String>, String> {
  state.search_library_content(&query)
}

#[tauri::command]
fn library_list_documents(
  state: tauri::State<'_, PlatformState>,
) -> Result<Vec<LibraryDocumentMetadata>, String> {
  state.list_library_documents()
}

#[tauri::command]
fn library_read_document(
  id: String,
  state: tauri::State<'_, PlatformState>,
) -> Result<LibraryDocument, String> {
  state.read_library_document(&id)
}

/// The only honest health check is the thing a Capability actually does.
#[tauri::command]
async fn capability_agent_test(
  language: String,
  state: tauri::State<'_, PlatformState>,
  pool: tauri::State<'_, skill_pool::SkillPool>,
) -> Result<agent_tools::ModelResult, String> {
  let agent = resolved_agent(&state, &pool)?;
  pool
    .agents()
    .invoke(&agent, pool.directory(), "Reply with exactly 'Ready'. Do not use tools.")
    .await
    .map_err(|error| error.say(is_english(&language)))
}

/// Guards that belong to Nooki, not to the agent: a Capability may not send nothing, and may not
/// send more than a person could have meant to.
async fn invoke_capability_agent(
  pool: &skill_pool::SkillPool,
  agent: &str,
  input: String,
  language: String,
) -> Result<agent_tools::ModelResult, String> {
  let english = is_english(&language);
  if input.trim().is_empty() {
    return Err(if english { "The request is empty".into() } else { "请求内容为空".to_string() });
  }
  if input.len() > 100_000 {
    return Err(if english { "The request is too large".into() } else { "请求内容过长".to_string() });
  }
  pool.agents().invoke(agent, pool.directory(), &input).await.map_err(|error| error.say(english))
}

#[tauri::command]
async fn capability_ai_invoke(
  request: CapabilityAiRequest,
  executions: tauri::State<'_, task_execution::TaskExecutions>,
  state: tauri::State<'_, PlatformState>,
  pool: tauri::State<'_, skill_pool::SkillPool>,
  language: String,
) -> Result<agent_tools::ModelResult, String> {
  let started = std::time::Instant::now();
  let capability_id = request.capability_id;
  let input_bytes = request.input.len();
  let agent = match state.agent_for_capability(&capability_id).and_then(|_| resolved_agent(&state, &pool)) {
    Ok(agent) => agent,
    Err(detail) => {
      log::warn!(
        target: "workbench::capability",
        "ai.denied capability_id={capability_id} input_bytes={input_bytes}"
      );
      return Err(detail);
    }
  };
  log::info!(
    target: "workbench::capability",
    "ai.start capability_id={capability_id} agent={agent} input_bytes={input_bytes}"
  );
  let token = match request.execution_id {
    Some(id) => executions.token(&id)?,
    None => tokio_util::sync::CancellationToken::new(),
  };
  let result = tokio::select! {
    biased;
    _ = token.cancelled() => Err("Task cancelled".into()),
    result = invoke_capability_agent(&pool, &agent, request.input, language.clone()) => result,
  };
  match &result {
    Ok(output) => log::info!(
      target: "workbench::capability",
      "ai.complete capability_id={capability_id} agent={agent} output_bytes={} elapsed_ms={}",
      output.output.len(),
      started.elapsed().as_millis(),
    ),
    Err(_) => log::warn!(
      target: "workbench::capability",
      "ai.error capability_id={capability_id} agent={agent} elapsed_ms={}",
      started.elapsed().as_millis(),
    ),
  }
  result
}

#[tauri::command]
async fn capability_codex_sessions_read_daily_files(
  request: CapabilityCodexSessionsRequest,
  state: tauri::State<'_, PlatformState>,
) -> Result<CodexDailySessionFiles, String> {
  let started = std::time::Instant::now();
  if let Err(detail) = state.authorize_permission(
    &request.capability_id,
    capability_runtime::CapabilityPermission::CodexSessionsRead,
  ) {
    log::warn!(
      target: "workbench::codex_sessions",
      "scan.denied capability_id={}",
      request.capability_id,
    );
    return Err(detail);
  }
  let home = codex_home();
  let date = chrono::Local::now().format("%Y-%m-%d").to_string();
  let capability_id = request.capability_id;
  let scan_date = date.clone();
  log::info!(
    target: "workbench::codex_sessions",
    "scan.start capability_id={capability_id} date={scan_date}"
  );
  let result = tauri::async_runtime::spawn_blocking(move || read_daily_files(&home, &date))
    .await
    .map_err(|_| "读取 Codex sessions 的任务意外结束".to_string())?;
  match &result {
    Ok(files) => log::info!(
      target: "workbench::codex_sessions",
      "scan.complete capability_id={capability_id} date={scan_date} files={} bytes={} elapsed_ms={}",
      files.files.len(),
      files.files.iter().map(|file| file.content.len()).sum::<usize>(),
      started.elapsed().as_millis(),
    ),
    Err(_) => log::warn!(
      target: "workbench::codex_sessions",
      "scan.error capability_id={capability_id} date={scan_date} elapsed_ms={}",
      started.elapsed().as_millis(),
    ),
  }
  result
}


#[tauri::command]
fn tasks_read(state: tauri::State<'_, PlatformState>) -> Result<Vec<serde_json::Value>, String> {
  state.read_tasks()
}

#[tauri::command]
fn tasks_write(agents: tauri::State<'_, capability_agent_host::AgentHost>, records: Vec<serde_json::Value>, admission: Option<isolated_runtime::jobs::Admission>, state: tauri::State<'_, PlatformState>, runtimes: tauri::State<'_, isolated_runtime::Runtimes>) -> Result<(), String> {
  if let Some(admission)=admission {if admission.label=="schedule-host" {return capability_schedules::write(&state,&agents,&admission.request_id,&records);}if admission.label=="conversation-host" {return capability_conversations::write(&state,&admission.request_id,&records);}isolated_runtime::jobs::write(&state,&runtimes,&admission,&records)} else {state.write_tasks(&records)}
}

#[tauri::command]
async fn task_board_choose_directory(window: tauri::WebviewWindow) -> Result<Option<String>, String> {
  let (sender, receiver) = tokio::sync::oneshot::channel();
  window.app_handle().clone().run_on_main_thread(move || {
    let dialog = rfd::AsyncFileDialog::new().set_parent(&window).pick_folder();
    tauri::async_runtime::spawn(async move { let _ = sender.send(dialog.await.map(|file| file.path().to_string_lossy().into_owned())); });
  }).map_err(|e| e.to_string())?;
  receiver.await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn task_board_command(request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, String> {
  task_worker::renderer_request(state.data_dir(), request).await
}

#[tauri::command]
async fn capability_board_create(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, capability_host::HostError> {
  capability_host::board_create(&state, webview.label(), request).await
}

#[tauri::command]
fn capability_board_begin(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<String, capability_host::HostError> {
  capability_host::board_begin(&state, webview.label(), request)
}

#[tauri::command]
fn capability_board_release(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<(), capability_host::HostError> {
  capability_host::board_release(&state, webview.label(), request)
}

#[tauri::command]
fn capability_board_attachment_begin(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<String, capability_host::HostError> {
  capability_host::board_attachment_begin(&state, webview.label(), request)
}

#[tauri::command]
async fn capability_board_attach(webview: tauri::Webview, request: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, capability_host::HostError> {
  capability_host::board_attach(&state, webview.label(), request).await
}

#[tauri::command]
async fn task_board_read(state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, String> {
  task_worker::request(state.data_dir(), serde_json::json!({"op":"read"})).await
}

#[tauri::command]
async fn task_board_write(board: serde_json::Value, state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, String> {
  task_worker::request(state.data_dir(), serde_json::json!({"op":"legacy","board":board})).await
}

#[tauri::command]
fn task_prepare_retry(webview:tauri::Webview,id:String,state:tauri::State<'_,PlatformState>)->Result<(),String> {
  if webview.label()!="main" {return Err("PERMISSION_DENIED: Job retry requires the Host".into());}
  if capability_agent_runs::cancel_parent(state.data_dir(),&id)? {
    return Err("Agent cancellation is pending confirmation; observe the existing run before retrying".into());
  } Ok(())
}

#[tauri::command]
fn task_cancel_invocation(webview:tauri::Webview,id:String,state:tauri::State<'_,PlatformState>,executions:tauri::State<'_,task_execution::TaskExecutions>)->Result<serde_json::Value,String> {
  if webview.label()!="main" {return Err("PERMISSION_DENIED: Job cancellation requires the Host".into());}
  let pending=capability_agent_runs::cancel_parent(state.data_dir(),&id)?;
  executions.cancel(&id)?;
  Ok(serde_json::json!({"pending":pending}))
}

#[tauri::command]
fn capability_broker_ready(bridge: tauri::State<'_, std::sync::Arc<capability_bridge::CapabilityBridge>>) {
  bridge.renderer_ready();
}

#[tauri::command]
fn capability_broker_respond(id: String, response: serde_json::Value, bridge: tauri::State<'_, std::sync::Arc<capability_bridge::CapabilityBridge>>) -> Result<(), String> {
  bridge.respond(&id, response)
}

#[tauri::command]
fn capability_package_inspect(view: tauri::Webview, bytes: Vec<u8>, source_label: String, state: tauri::State<'_, PlatformState>) -> Result<serde_json::Value, String> {
  if view.label() != "main" { return Err("PERMISSION_DENIED: Host installer only".into()); }
  let mut result = match package_v2::format(&bytes)? {
    2=>{
      let mut inspection=serde_json::to_value(package_v2::inspect(&bytes)?).map_err(|e|e.to_string())?;
      let availability=isolated_runtime::availability();
      inspection["activationAvailable"]=serde_json::json!(availability.is_ok());
      inspection["activationReason"]=serde_json::json!(availability.err().unwrap_or_default());
      Ok(inspection)
    },
    _=>serde_json::to_value(package_installer::inspect_archive(&bytes)?).map_err(|e|e.to_string()),
  }?;
  result["sourceReview"] = serde_json::to_value(state.package_source_review(&bytes, &source_label)?).map_err(|e| e.to_string())?;
  Ok(result)
}

#[tauri::command]
fn capability_package_authorize(view: tauri::Webview, bytes: Vec<u8>, consent: capability_runtime::PackageInstallConsent, state: tauri::State<'_, PlatformState>) -> Result<(), String> {
  if view.label() != "main" { return Err("PERMISSION_DENIED: Host installer only".into()); }
  state.validate_package_consent(&bytes, &consent)
}

#[tauri::command]
async fn capability_package_install(view: tauri::Webview, app: tauri::AppHandle, bytes: Vec<u8>, expected_version: Option<String>, consent: capability_runtime::PackageInstallConsent, legacy_values: Option<std::collections::BTreeMap<String, serde_json::Value>>) -> Result<InstalledCapability, String> {
  if view.label() != "main" { return Err("PERMISSION_DENIED: Host installer only".into()); }
  let state = app.state::<PlatformState>();
  let installed = if package_v2::format(&bytes)? == 2 {
    isolated_runtime::availability()?;
    let prepared = state.prepare_archive_update_with_legacy(bytes, expected_version, consent, legacy_values)?;
    isolated_runtime::migration::run(&app, &prepared).await?;
    state.finish_archive_update(&prepared)?
  } else { state.install_reviewed_package(&bytes, expected_version, &consent)? };
  isolated_runtime::stop_package(&app, &installed.manifest.id).map_err(|error| format!("OUTCOME_UNKNOWN: installation changed; runtime cleanup: {error}"))?;
  Ok(installed)
}

#[tauri::command]
fn capability_package_read(id: String, previous: bool, state: tauri::State<'_, PlatformState>) -> Result<package_installer::PackagePayload, String> {
  state.package_payload(&id, previous)
}

#[tauri::command]
fn capability_package_rollback(id: String, expected_version: String, state: tauri::State<'_, PlatformState>) -> Result<InstalledCapability, String> {
  let package = state.package_payload(&id, true)?;
  state.activate_package(package, Some(expected_version), true)
}

#[tauri::command]
fn capability_archive_rollback_review(view: tauri::Webview, id: String, state: tauri::State<'_, PlatformState>) -> Result<capability_runtime::update::RollbackReview, String> {
  if view.label() != "main" { return Err("PERMISSION_DENIED: Host installer only".into()); }
  state.inspect_archive_rollback(&id)
}
#[tauri::command]
fn capability_archive_rollback(view: tauri::Webview, app: tauri::AppHandle, id: String, review: String, state: tauri::State<'_, PlatformState>) -> Result<InstalledCapability, String> {
  if view.label() != "main" { return Err("PERMISSION_DENIED: Host installer only".into()); }
  let installed = state.rollback_archive(&id, &review)?;
  isolated_runtime::stop_package(&app, &id).map_err(|error| format!("OUTCOME_UNKNOWN: rollback activated; runtime cleanup: {error}"))?;
  Ok(installed)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let mut context = tauri::generate_context!();
  app_profile::configure(context.config_mut(), |key| std::env::var_os(key))
    .expect("invalid desktop test profile");
  tauri::Builder::default()
    .setup(|app| {
      app_update::setup(app)?;
      app.handle().plugin(
        tauri_plugin_log::Builder::default()
          .level(log::LevelFilter::Info)
          .filter(|metadata| metadata.target().starts_with("workbench::"))
          .max_file_size(MAX_LOG_FILE_SIZE)
          .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepSome(LOG_FILES_TO_KEEP))
          .timezone_strategy(tauri_plugin_log::TimezoneStrategy::UseLocal)
          .build(),
      )?;
      log::info!(
        target: "workbench::lifecycle",
        "app.start version={}",
        env!("CARGO_PKG_VERSION"),
      );
      let data_dir = app.path().app_data_dir()?;
      user_data::recover(&data_dir).map_err(std::io::Error::other)?;
      let capability_app = app.handle().clone();
      let capability_bridge = std::sync::Arc::new(capability_bridge::CapabilityBridge::new(&data_dir, std::sync::Arc::new(move |event| { let _ = capability_app.emit("workbench:capability-request", event); })).map_err(std::io::Error::other)?);
      capability_bridge.start().map_err(std::io::Error::other)?;
      let event_app = app.handle().clone();
      app.manage(conversation_host::ConversationHost::new(codex_binary(), data_dir.clone(), std::sync::Arc::new(move |event| { let _ = event_app.emit("workbench:conversation-event", event); })).with_capability_bridge(capability_bridge.clone()));
      app.manage(capability_bridge);
      let platform_state = PlatformState::load(data_dir)
        .map_err(std::io::Error::other)?;
      app.manage(platform_state);
      app.manage(isolated_runtime::Runtimes::default());
      app.manage(capability_schedules::Clock::default());
      let agent_owner=app.path().resource_dir().map_err(|e|e.to_string())
        .and_then(|resources|capability_agent_component::settings(&resources,&codex_home()));
      let agent_owner=match agent_owner {
        Ok(settings)=>Some(capability_agent_execution::Executor::new(settings,std::sync::Arc::new(|_,_|{}))),
        Err(_)=>{log::info!(target:"workbench::capability_agents","bundled Codex component unavailable");None},
      };
      app.manage(capability_agent_host::AgentHost{executor:agent_owner});
      #[cfg(unix)] {
        // Capture before the renderer can create new Jobs. Periodic recovery must not cancel
        // children created during this application lifetime.
        let recovery_ids=capability_agent_runs::unfinished(app.state::<PlatformState>().data_dir())
          .map(|runs|runs.into_iter().map(|run|run.id).collect::<Vec<_>>());
        let owner_app=app.handle().clone();
        tauri::async_runtime::spawn(async move {
          let Ok(recovery_ids)=recovery_ids else {
            log::warn!(target:"workbench::capability_agents","Startup recovery inventory unavailable; retained runs require reconciliation");return;
          };
          loop {
            let agents=owner_app.state::<capability_agent_host::AgentHost>();
            let Some(executor)=&agents.executor else{break};
            let state=owner_app.state::<PlatformState>();
            match executor.recover(state.data_dir(),&recovery_ids).await {
              Ok(false)=>break,
              Ok(true)=>(),
              Err(_)=>log::warn!(target:"workbench::capability_agents","Agent recovery pending; retained submissions are not resent"),
            }
            tokio::time::sleep(std::time::Duration::from_secs(5)).await;
          }
        });
      }
      app.manage(task_execution::TaskExecutions::default());
      app.manage(developer_integration::DeveloperIntegration::from_environment().map_err(std::io::Error::other)?);
      app.manage(skill_pool::SkillPool::from_environment(app.path().app_data_dir()?).map_err(std::io::Error::other)?);
      desktop_pet::initialize(app.handle(), app.path().app_data_dir()?).map_err(std::io::Error::other)?;
      for window in &app.config().app.windows {
        if !window.create && window.data_store_identifier.is_some() {
          app_profile::create_window(app.handle(), window)?;
        }
      }
      Ok(())
    })
    .on_page_load(|view,payload| {
      if view.label()=="main" && payload.event()==tauri::webview::PageLoadEvent::Started
        && view.app_handle().try_state::<isolated_runtime::Runtimes>().is_some() {
        let _=isolated_runtime::stop_all(view.app_handle());
      }
    })
    .on_window_event(|window, event| {
      if window.label() == "main" {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
          if desktop_pet::keep_main(window.app_handle()) { api.prevent_close(); let _ = window.hide(); }
        }
      } else if window.label() == "desktop-pet" && matches!(event, tauri::WindowEvent::Focused(false)) {
        desktop_pet::collapse(window.app_handle());
      }
    })
    .invoke_handler(|invoke:tauri::ipc::Invoke<tauri::Wry>| {
      if invoke.message.webview_ref().label().starts_with("capability-") {invoke.resolver.reject("PERMISSION_DENIED: use the isolated Host bridge");return true;}
      let handler:fn(tauri::ipc::Invoke<tauri::Wry>)->bool=tauri::generate_handler![
      isolated_runtime::page::capability_page_inspect, isolated_runtime::page::isolated_page_leave, isolated_runtime::page::isolated_navigation_finish,
      artifact_access::library_artifact_accesses, artifact_access::library_artifact_revoke,
      isolated_runtime::services::isolated_offer_details, isolated_runtime::services::isolated_offer_targets, isolated_runtime::services::isolated_offer_confirm, isolated_runtime::services::isolated_offer_dismiss, isolated_runtime::library::isolated_library_confirm, isolated_runtime::library::isolated_library_dismiss, isolated_runtime::library::isolated_document_take, isolated_runtime::isolated_page_visible,
      isolated_runtime::continuing::isolated_services_state, isolated_runtime::continuing::isolated_service_stop, isolated_runtime::continuing::isolated_service_review,
      isolated_runtime::execution::isolated_execution_open, isolated_runtime::execution::isolated_execution_checkpoint,
      isolated_runtime::isolated_page_open, isolated_runtime::isolated_page_change, isolated_runtime::isolated_page_state, isolated_runtime::isolated_page_stop,
      app_update::app_update_check, app_update::app_update_install,
      desktop_pet::desktop_pet_preferences, desktop_pet::desktop_pet_set_enabled, desktop_pet::desktop_pet_appearance,
      desktop_pet::desktop_pet_ready, desktop_pet::desktop_pet_snapshot, desktop_pet::desktop_pet_expand, desktop_pet::desktop_pet_save_position,
      desktop_pet::desktop_pet_open_conversation, desktop_pet::desktop_pet_navigation, desktop_pet::desktop_pet_navigation_ack,
      developer_integration::developer_integration,
      developer_integration::developer_integration_install,
      developer_integration::developer_kit_export,
      skill_pool::skill_pool_overview,
      skill_pool::skill_pool_list,
      skill_pool::skill_pool_set_selection,
      skill_pool::skill_pool_assign_agents,
      skill_pool::skill_pool_resolve,
      skill_pool::skill_pool_read,
      skill_pool::skill_pool_read_file,
      skill_pool::skill_pool_delete,
      skill_pool::skill_pool_add_tool,
      skill_pool::skill_pool_remove_tool,
      capability_agent_host::capability_agent_available, capability_agent_host::capability_agent_begin,
      capability_agent_host::capability_agent_approve, capability_agent_host::capability_agent_dismiss,
      capability_agent_host::capability_agent_start, capability_agent_host::capability_agent_get,
      capability_agent_host::capability_agent_cancel,
      capability_agent_host::capability_agent_questions, capability_agent_host::capability_agent_answer,
      conversation_handoff_host::conversation_handoff_begin, conversation_handoff_host::conversation_handoff_cancel,
      conversation_handoff_host::conversation_handoff_targets, conversation_handoff_host::conversation_handoff_commit,
      conversation_handoff_host::conversation_handoff_drafts, conversation_handoff_host::conversation_handoff_read,
      conversation_handoff_host::conversation_handoff_sources,
      capability_schedules::capability_schedule_pending, capability_schedules::capability_schedule_list, capability_schedules::capability_schedule_control, capability_schedules::capability_schedule_failed,
      capability_conversations::capability_conversation_pending, capability_conversations::capability_conversation_dispatch_failed, capability_conversations::capability_conversation_sources, capability_conversations::capability_conversation_result,
      conversation_models, conversation_list, conversation_change, conversation_create, conversation_edit_history, conversation_create_board_thread, conversation_read, conversation_answer_approval, conversation_answer_question, conversation_reconnect, conversation_run, conversation_publish,
      library_capture_sources, library_read_snapshot,
      library_management::library_organization, library_management::library_change,
      library_management::library_history,
      artifact_store::library_artifacts_list, artifact_store::library_artifact_export,
      activity_store::activity_list, activity_store::activity_import, activity_store::activity_write,
      user_data::user_data_export, user_data::user_data_restore, user_data::user_data_restored_id, user_data::library_export_markdown, user_data::conversation_export_document,
      tasks_read,
      tasks_write,
      isolated_runtime::jobs::isolated_jobs_pending, isolated_runtime::jobs::isolated_jobs_complete, isolated_runtime::jobs::isolated_jobs_admit,
      task_board_read, task_board_write, task_board_command, task_board_choose_directory,
      capability_board_create,
      capability_board_begin, capability_board_release,
      capability_board_attachment_begin, capability_board_attach,
      task_cancel_invocation, task_prepare_retry,
      capability_broker_ready,
      capability_broker_respond,
      capability_package_inspect,
      capability_package_install,
      capability_package_authorize,
      capability_package_read,
      capability_package_rollback,
      capability_archive_rollback_review,
      capability_archive_rollback,
      agent_tools,
      capability_agent,
      set_capability_agent,
      install_capability,
      update_capability,
      list_capabilities,
      capability_module_access,
      set_capability_module_access,
      set_capability_enabled,
      uninstall_capability,
      capability_agent_test,
      capability_ai_invoke,
      capability_codex_sessions_read_daily_files,
      capability_documents_publish,
      library_grant_documents,
      capability_delegation_begin, capability_delegation_inspect, capability_delegation_commit, capability_delegation_cancel,
      board_selection_begin, board_selection_commit, board_selection_cancel,
      board_task_access, board_revoke_task_access,
      library_selection_begin,
      library_selection_commit,
      library_selection_cancel,
      library_document_access,
      library_revoke_document_access,
      capability_document_grants,
      capability_read_selected_document,
      library_read_source,
      library_search_content,
      library_list_documents,
      library_read_document,
    ]; handler(invoke) })
    .build(context)
    .expect("error while building tauri application")
    .run(|app, event| {
      #[cfg(target_os = "macos")]
      if matches!(event, tauri::RunEvent::Reopen { .. }) { let _ = desktop_pet::show_main(app); }
    });
}
