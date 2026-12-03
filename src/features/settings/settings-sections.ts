export type SettingsSectionId = 'general' | 'agent-access' | 'local-data' | 'archive' | 'updates'
type SettingsSection = { id: SettingsSectionId; group: 'preferences' | 'workspace' | 'app'; desktopOnly?: boolean }

export const settingsSections: readonly SettingsSection[] = [
  { id: 'general', group: 'preferences' },
  { id: 'agent-access', group: 'preferences', desktopOnly: true },
  { id: 'local-data', group: 'workspace' },
  { id: 'archive', group: 'workspace' },
  { id: 'updates', group: 'app', desktopOnly: true },
]

export function visibleSections(desktop: boolean) {
  return settingsSections.filter(section => desktop || !section.desktopOnly)
}
