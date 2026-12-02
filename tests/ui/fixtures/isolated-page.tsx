import { createRoot } from 'react-dom/client'
import { IsolatedCapabilityPage } from '../../../src/features/capabilities/IsolatedCapabilityPage.tsx'
import { LibrarySelectionDialog } from '../../../src/features/library/LibrarySelectionDialog.tsx'
import type { InstalledCapability } from '../../../packages/capability-contract/src/index.ts'
import '../../../src/app/global.css'
const calls: { command: string; args: Record<string, unknown> }[] = []
const qa = { calls, review: null as any, navigation: null as any, opened: null as any }
window.addEventListener('workbench:open-document', event => { qa.opened = (event as CustomEvent).detail })
Object.assign(window, { qa, __TAURI_INTERNALS__: { invoke: async (command: string, args: Record<string, unknown>) => {
  calls.push({ command, args })
  if (command === 'isolated_page_open') return `synthetic-${calls.filter(call => call.command === command).length}`
  if (command === 'isolated_page_state') return { ready: true, fault: null, unresponsive: false, review: qa.review, navigation: qa.navigation }
  if (command === 'isolated_page_visible') return
  if (command === 'library_list_documents') return [{ id: 'synthetic-source', title: 'Synthetic meeting', collectionName: 'Test', capabilityName: 'Test', documentDate: '2026-12-02' }]
  if (command === 'isolated_library_confirm') { qa.review = null; return { id: 'grant', documents: [] } }
  if (command === 'isolated_library_dismiss') { qa.review = null; return }
  if (command === 'isolated_document_take') { const reference = qa.navigation.reference; qa.navigation = null; return reference }
  if (command === 'isolated_page_stop' || command === 'isolated_page_change') return
  throw new Error(`Unexpected command: ${command}`)
} } })
const installed: InstalledCapability = { enabled: true, packageVersion: '1.0.0', manifest: { id: 'example.counter', name: 'Private counter', version: '1.0.0', entrypoints: ['page'], permissions: ['storage'], minPlatformVersion: '0.20.0' }, archive: { formatVersion: 2, archiveSha256: 'a'.repeat(64), manifest: { formatVersion: 2, id: 'example.counter', name: 'Private counter', version: '1.0.0', permissions: ['storage'], minPlatformVersion: '0.20.0', hostApi: '1.0.0', dataVersion: 1, requiredServices: ['environment', 'storage'], optionalServices: [], entries: { pages: { main: { entry: 'main.js' } } }, assets: {} } } }
createRoot(document.getElementById('root')!).render(<main style={{ height: 700 }}><IsolatedCapabilityPage installed={installed} /><LibrarySelectionDialog language="en" /></main>)
