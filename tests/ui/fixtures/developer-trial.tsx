import { createRoot } from 'react-dom/client'
import { DeveloperCenterModal } from '../../../src/features/capabilities/DeveloperCenterModal.tsx'
import i18n from '../../../src/shared/i18n.ts'
import '../../../src/app/global.css'
const installed = ['example.one', 'example.two'].map(id => ({ enabled: true, packageVersion: '1.0.0', manifest: { id, name: id, version: '1.0.0', permissions: ['storage'], entrypoints: ['page'], minPlatformVersion: '0.20.0' }, archive: { formatVersion: 2, manifest: { entries: { pages: { main: { entry: 'main.js' } } } } } }))
const qa = { calls: [] as any[], imported: false, opened: '', clipboard: '', failReload: false, refreshed: 0, trial: { testProfile: new URLSearchParams(location.search).has('profile'), directory: '/synthetic/data', supported: true, reason: null, trialDirectory: null as string | null, running: false, codexEnabled: false, codexLoginCommand: "env HOME='/synthetic/home' CODEX_HOME='/synthetic/home/.codex' codex -c 'cli_auth_credentials_store=\"file\"' login" } }
Object.assign(window, { qa, __TAURI_INTERNALS__: { invoke: async (command: string, args: any) => {
  qa.calls.push({ command, args })
  if (command === 'developer_integration') return { directory: '/synthetic/skills', status: 'current', installedVersion: 'test', bundledVersion: 'test', platformVersion: 'test', changedFiles: [], detail: null }
  if (command === 'developer_trial_status') return { ...qa.trial }
  if (command === 'developer_trial_enable_codex') { qa.trial.codexEnabled = true; return { ...qa.trial } }
  if (command === 'developer_trial_launch') { qa.trial.trialDirectory = '/synthetic/trial'; qa.trial.running = true; return { ...qa.trial } }
  if (command === 'tasks_read') return []
  if (command === 'tasks_write') return
  if (command === 'set_capability_enabled') { if (qa.failReload) throw new Error('Synthetic reload failure'); return }
  if (command === 'list_capabilities') return installed
  throw new Error(command)
} } })
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (value: string) => { qa.clipboard = value } } })
await i18n.changeLanguage('en')
createRoot(document.getElementById('root')!).render(<DeveloperCenterModal language="en" installed={installed as any} onClose={() => {}} onImport={() => { qa.imported = true }} onRefresh={async () => { qa.refreshed++ }} onOpenCapability={id => { qa.opened = id }} />)
