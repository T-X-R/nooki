import { createRoot } from 'react-dom/client'
import { IsolatedCapabilityPage } from '../../../src/features/capabilities/IsolatedCapabilityPage.tsx'
import { AgentReviewDialog } from '../../../src/features/agents/AgentReviewDialog.tsx'
import { TaskSelectionDialog } from '../../../src/features/task-board/TaskSelectionDialog.tsx'
import { TaskDelegationDialog } from '../../../src/features/task-board/TaskDelegationDialog.tsx'
import { ConversationHandoffDialog } from '../../../src/features/conversation/ConversationHandoffDialog.tsx'
import { LibrarySelectionDialog } from '../../../src/features/library/LibrarySelectionDialog.tsx'
import type { InstalledCapability } from '../../../packages/capability-contract/src/index.ts'
import '../../../src/app/global.css'
const calls: { command: string; args: Record<string, unknown> }[] = []
const qa = { calls, review: null as any, offer: null as any, details: {} as any, handoff: null as any, navigation: null as any, opened: null as any }
window.addEventListener('workbench:open-handoff', event => { qa.handoff = (event as CustomEvent).detail })
window.addEventListener('workbench:open-document', event => { qa.opened = (event as CustomEvent).detail })
Object.assign(window, { qa, __TAURI_INTERNALS__: { invoke: async (command: string, args: Record<string, unknown>) => {
  calls.push({ command, args })
  if (command === 'isolated_page_open') return `synthetic-${calls.filter(call => call.command === command).length}`
  if (command === 'isolated_page_state') return { ready: true, fault: null, unresponsive: false, review: qa.review, offer: qa.offer, navigation: qa.navigation }
  if (command === 'isolated_offer_details') return qa.details
  if (command === 'isolated_offer_targets') return { data: [{ id: 'chat', title: 'Synthetic chat' }], nextCursor: null, partial: false }
  if (command === 'isolated_offer_dismiss') { qa.offer = null; return }
  if (command === 'task_board_read') return { cards: [{ id: 'task', revision: 7, title: 'Synthetic task', status: 'todo' }] }
  if (command === 'isolated_offer_confirm') {
    const kind = qa.offer.kind; qa.offer = null
    if (kind === 'agent') return { status: 'started', run: { id: 'run', status: 'running' } }
    if (kind === 'board') return { status: 'selected', grant: { id: 'grant', items: args.choice } }
    if (kind === 'delegation') return { status: 'delegated', receipt: { receiptId: 'receipt', taskId: 'task', engine: 'codex' } }
    return { status: 'handedOff', receipt: { draftId: 'draft', target: args.choice } }
  }
  if (command === 'isolated_page_visible') return
  if (command === 'library_list_documents') return [{ id: 'synthetic-source', title: 'Synthetic meeting', collectionName: 'Test', capabilityName: 'Test', documentDate: '2026-12-02' }]
  if (command === 'isolated_library_confirm') { qa.review = null; return { id: 'grant', documents: [] } }
  if (command === 'isolated_library_dismiss') { qa.review = null; return }
  if (command === 'isolated_document_take') { const reference = qa.navigation.reference; qa.navigation = null; return reference }
  if (command === 'isolated_page_stop' || command === 'isolated_page_change') return
  throw new Error(`Unexpected command: ${command}`)
} } })
const installed: InstalledCapability = { enabled: true, packageVersion: '1.0.0', manifest: { id: 'example.counter', name: 'Private counter', version: '1.0.0', entrypoints: ['page'], permissions: ['storage'], minPlatformVersion: '0.20.0' }, archive: { formatVersion: 2, archiveSha256: 'a'.repeat(64), manifest: { formatVersion: 2, id: 'example.counter', name: 'Private counter', version: '1.0.0', permissions: ['storage'], minPlatformVersion: '0.20.0', hostApi: '1.0.0', dataVersion: 1, requiredServices: ['environment', 'storage'], optionalServices: [], entries: { pages: { main: { entry: 'main.js' } } }, assets: {} } } }
createRoot(document.getElementById('root')!).render(<main style={{ height: 700 }}><IsolatedCapabilityPage installed={installed} /><LibrarySelectionDialog language="en" /><AgentReviewDialog language="en" /><TaskSelectionDialog language="en" /><TaskDelegationDialog language="en" /><ConversationHandoffDialog language="en" /></main>)
