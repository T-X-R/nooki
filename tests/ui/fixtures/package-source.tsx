import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { PackageImportModal } from '../../../src/features/capabilities/PackageImportModal.tsx'
import '../../../src/app/global.css'
const qa = { calls: [] as any[], closed: 0, installed: 0, incompatible: false, legacy: false }
const source = { sourceLabel: 'replacement.zip', payloadSha256: 'b'.repeat(64), version: '1.1.0', formatVersion: 2, dataVersion: 1 }
Object.assign(window, { qa, __TAURI_INTERNALS__: { invoke: async (command: string, args: any) => {
  qa.calls.push({ command, args })
  if (command === 'capability_package_inspect') return { formatVersion: 2, manifest: { id: 'example.source', name: 'Source example', version: '1.1.0', permissions: ['storage'], hostApi: '1.0.0', dataVersion: 1, entries: { pages: { main: { entry: 'main.js' } } } }, files: [], expandedBytes: 1, activationAvailable: true, sourceReview: { id: 'exact-review', source, previousSource: { ...source, sourceLabel: 'original.zip', version: '1.0.0' }, expectedVersion: '1.0.0', requiresReplacement: true, retainedData: true, legacyMigration: qa.legacy, compatibilityError: qa.incompatible ? 'INCOMPATIBLE_VERSION' : null } }
  if (command === 'capability_package_authorize') { if (!args.consent.allowReplacement || args.consent.reviewId !== 'exact-review') throw new Error('Approval missing'); return }
  if (command === 'capability_package_install') { if (!qa.calls.some(call => call.command === 'capability_package_authorize')) throw new Error('Missing review'); qa.installed++; return {} }
  if (['list_capabilities', 'tasks_read'].includes(command)) return []
  if (command === 'tasks_write') return
  throw new Error(command)
} } })
function Fixture() { const [visible, show] = useState(true); return <><button onClick={() => show(true)}>Open installer</button>{visible && <PackageImportModal language="en" onInstalled={async () => {}} onClose={() => { qa.closed++; show(false) }} />}</> }
createRoot(document.getElementById('root')!).render(<Fixture />)
