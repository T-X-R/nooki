//! Local ZIP review is manual consent, never publisher authentication.
use super::*;
use sha2::{Digest, Sha256};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ApprovedSource {
  pub source_label: String,
  pub payload_sha256: String,
  pub version: String,
  pub format_version: u64,
  pub data_version: Option<u64>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackageSourceReview {
  pub id: String,
  pub source: ApprovedSource,
  pub previous_source: Option<ApprovedSource>,
  pub expected_version: Option<String>,
  pub requires_replacement: bool,
  pub retained_data: bool,
  pub compatibility_error: Option<String>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PackageInstallConsent {
  pub review_id: String,
  pub source_label: String,
  pub grant_permissions: bool,
  pub allow_replacement: bool,
}
fn digest(value: &[u8]) -> String { format!("{:x}", Sha256::digest(value)) }
fn candidate(bytes: &[u8], label: &str) -> Result<(String, ApprovedSource), String> {
  if label.trim().is_empty() || label.len() > 240 || label.chars().any(char::is_control) {
    return Err("INVALID_INPUT: provide the local ZIP file name".into());
  }
  let (id, version, format_version, data_version) = if crate::package_v2::format(bytes)? == 2 {
    let inspected = crate::package_v2::inspect(bytes)?;
    (inspected.manifest["id"].as_str().unwrap().to_owned(), inspected.manifest["version"].as_str().unwrap().to_owned(), 2, inspected.manifest["dataVersion"].as_u64())
  } else {
    let inspected = crate::package_installer::inspect_archive(bytes)?;
    (inspected.manifest.id, inspected.manifest.version, 1, None)
  };
  Ok((id, ApprovedSource { source_label: label.into(), payload_sha256: digest(bytes), version, format_version, data_version }))
}
impl PlatformState {
  pub fn package_source_review(&self, bytes: &[u8], label: &str) -> Result<PackageSourceReview, String> {
    let (id, source) = candidate(bytes, label)?;
    let registry = self.registry.read().map_err(|_| "RESOURCE_UNAVAILABLE: registry")?;
    self.source_review(&registry, &id, source)
  }
  fn source_review(&self, registry: &CapabilityRegistry, id: &str, source: ApprovedSource) -> Result<PackageSourceReview, String> {
    let installed = registry.capabilities.iter().find(|item| item.manifest.id == id);
    let previous = registry.sources.get(id).cloned();
    let private = self.data_dir.join("capability-private").join(id).try_exists().map_err(|e| e.to_string())?;
    // Pre-review legacy installs may have browser-private data invisible to native code.
    // Without a retained source record, always take the explicit replacement decision.
    let retained_data = installed.is_some() || previous.is_some() || private;
    let same_payload = previous.as_ref().is_some_and(|old| old.payload_sha256 == source.payload_sha256);
    let old_format = installed.map(|item| if item.archive.is_some() { 2 } else { 1 }).or(previous.as_ref().map(|old| old.format_version));
    let old_data = installed.and_then(|item| item.archive.as_ref()).and_then(|archive| archive["manifest"]["dataVersion"].as_u64()).or(previous.as_ref().and_then(|old| old.data_version));
    let compatibility_error = if retained_data && old_format.is_some_and(|format| format != source.format_version) {
      Some("INCOMPATIBLE_VERSION: changing package format requires private-data migration".into())
    } else if retained_data && source.format_version == 2 && old_data != source.data_version {
      Some("INCOMPATIBLE_VERSION: retained data requires a compatible dataVersion or a private-data migration".into())
    } else { None };
    let requires_replacement = !same_payload && (retained_data || source.format_version == 1);
    let mut review = PackageSourceReview { id: String::new(), source, previous_source: previous,
      expected_version: installed.map(|item| item.manifest.version.clone()),
      requires_replacement, retained_data, compatibility_error };
    let basis = serde_json::json!({"package":id,"review":review,"installed":installed,"generation":registry.generations.get(id),"restore":crate::user_data::restored_id(&self.data_dir)?});
    review.id = digest(&serde_json::to_vec(&basis).map_err(|e| e.to_string())?);
    Ok(review)
  }
  pub(super) fn approved_source(&self, registry: &CapabilityRegistry, bytes: &[u8], consent: &PackageInstallConsent) -> Result<ApprovedSource, String> {
    if load_registry(&self.data_dir)? != *registry { return Err("CONFLICT: installation changed; reload the Host".into()); }
    let (id, source) = candidate(bytes, &consent.source_label)?;
    let review = self.source_review(registry, &id, source)?;
    if review.id != consent.review_id { return Err("CONFLICT: package or installation changed; inspect the ZIP again".into()); }
    if !consent.grant_permissions || review.requires_replacement && !consent.allow_replacement {
      return Err("PERMISSION_DENIED: approve the local source, retained-data access and requested permissions first".into());
    }
    if let Some(error) = review.compatibility_error { return Err(error); }
    if let Some(installed) = &review.expected_version {
      if semver::Version::parse(&review.source.version).map_err(|e| e.to_string())? <= semver::Version::parse(installed).map_err(|e| e.to_string())? {
        return Err("CONFLICT: update version must be newer".into());
      }
    }
    Ok(review.source)
  }
  pub fn validate_package_consent(&self, bytes: &[u8], consent: &PackageInstallConsent) -> Result<(), String> {
    let _data = crate::task_worker::data_lock(&self.data_dir)?.ok_or("RESOURCE_BUSY: user data is changing")?;
    crate::user_data::ensure_restore_complete(&self.data_dir)?;
    let registry = self.registry.read().map_err(|_| "RESOURCE_UNAVAILABLE: registry")?;
    self.approved_source(&registry, bytes, consent).map(|_| ())
  }
  pub fn install_reviewed_package(&self, bytes: &[u8], expected: Option<String>, consent: &PackageInstallConsent) -> Result<InstalledCapability, String> {
    let _data = crate::task_worker::data_lock(&self.data_dir)?.ok_or("RESOURCE_BUSY: user data is changing")?;
    crate::user_data::ensure_restore_complete(&self.data_dir)?;
    if crate::package_v2::format(bytes)? == 2 { self.activate_archive_inner(bytes, expected, Some(consent)) }
    else { self.activate_package_inner(crate::package_installer::inspect_archive(bytes)?, expected, false, Some((bytes, consent))) }
  }
}
