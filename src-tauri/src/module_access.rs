//! Module choices are separate from the package manifest. An older installation keeps its
//! selected-resource contracts until the user explicitly opens the whole module.
use super::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum WorkspaceModule { Board, Conversations, Library }

impl CapabilityPermission {
  pub(crate) fn workspace_module(self) -> Option<WorkspaceModule> {
    use CapabilityPermission::*;
    match self {
      BoardCreate | BoardRead | BoardUpdate | BoardAttachDelivery | BoardRequestDelegation => Some(WorkspaceModule::Board),
      ConversationsCreate | ConversationsContinue | ConversationsHandoff | CodexSessionsRead => Some(WorkspaceModule::Conversations),
      DocumentsPublish | DocumentsReadSelected | ArtifactsPublish | ArtifactsReadSelected => Some(WorkspaceModule::Library),
      _ => None,
    }
  }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModuleAccess {
  module: WorkspaceModule,
  enabled: Option<bool>,
}

impl CapabilityRegistry {
  pub(super) fn module_setting(&self, id: &str, module: WorkspaceModule) -> Option<bool> {
    self.module_access.get(id)?.get(&module).copied()
  }
  pub(super) fn permits(&self, item: &InstalledCapability, permission: CapabilityPermission) -> bool {
    item.manifest.permissions.contains(&permission) && permission.workspace_module()
      .is_none_or(|module| self.module_setting(&item.manifest.id, module) != Some(false))
  }
  fn access_list(&self) -> BTreeMap<String, Vec<ModuleAccess>> {
    self.capabilities.iter().map(|item| {
      let modules: std::collections::BTreeSet<_> = item.manifest.permissions.iter().filter_map(|p| p.workspace_module()).collect();
      let id = &item.manifest.id;
      let choices = modules.into_iter().map(|module| {
        // Create/publish-only modules already have their entire declared scope at installation.
        use CapabilityPermission::*;
        let has_selected_scope = item.manifest.permissions.iter().any(|p| p.workspace_module() == Some(module)
          && matches!(p, BoardRead | BoardUpdate | BoardAttachDelivery | BoardRequestDelegation | DocumentsReadSelected | ArtifactsReadSelected));
        let enabled = self.module_setting(id, module).or_else(|| (!has_selected_scope).then_some(true));
        ModuleAccess { module, enabled }
      }).collect();
      (id.clone(), choices)
    }).collect()
  }
}

pub(crate) fn whole_module(root: &Path, context: &crate::capability_authority::InvocationContext, module: WorkspaceModule) -> Result<bool, String> {
  let registry = load_registry(root)?;
  Ok(registry.generations.get(&context.capability_id) == Some(&context.generation)
    && registry.module_setting(&context.capability_id, module) == Some(true))
}

pub(crate) fn whole_library(root: &Path, context: &crate::capability_authority::InvocationContext) -> Result<bool,String> {
  whole_module(root, context, WorkspaceModule::Library)
}

impl PlatformState {
  pub fn module_access(&self) -> Result<BTreeMap<String, Vec<ModuleAccess>>, String> {
    Ok(self.registry.read().map_err(|_| "Registry unavailable")?.access_list())
  }
  pub fn set_module_access(&self, id: &str, version: &str, module: WorkspaceModule, enabled: bool) -> Result<(), String> {
    let mut registry = self.registry.write().map_err(|_| "Registry unavailable")?;
    let item = registry.capabilities.iter().find(|item| item.manifest.id == id && item.manifest.version == version)
      .ok_or("Installation changed. Reopen access management.")?;
    if !item.manifest.permissions.iter().any(|p| p.workspace_module() == Some(module)) {
      return Err("Module not declared by this package".into());
    }
    if registry.module_setting(id, module) == Some(enabled) { return Ok(()); }
    let mut next = registry.clone();
    if !next.generations.contains_key(id) { next.generations.insert(id.into(),crate::capability_authority::nonce()?); }
    next.module_access.entry(id.into()).or_default().insert(module, enabled);
    // Preserve the installation identity and grants for other modules.
    self.persist_registry(&mut registry, next)
  }
}
