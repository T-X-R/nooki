import { createRoot } from 'react-dom/client'
import { LibrarySelectionDialog } from '../../../src/features/library/LibrarySelectionDialog.tsx'
import { GrantList } from '../../../src/features/settings/AccessSettings.tsx'
import { LibraryDialog } from '../../../src/features/library/LibraryDialogs.tsx'
import { libraryPicker } from '../../../src/platform/library-picker.ts'
import { mount } from '../../../examples/isolated-file-reader/main.js'
import { makeTone } from '../../../examples/isolated-files/main.js'
import '../../../src/app/global.css'
const file = { reference: { kind: 'artifact' as const, artifactId: 'retained', revision: 'digest', title: 'Retained tone' }, title: 'Retained tone', fileName: 'tone.wav', mediaType: 'audio/wav', sha256: 'digest', bytes: 64044, producer: 'removed.producer', createdAt: '' }
const qa = { reads: 0, approved: [] as string[], revoked: false }, storage = new Map()
const grant = { id: 'grant', capabilityId: 'example.reader', capabilityVersion: '1.0.0', purpose: 'Inspect file content and details', createdAt: '', artifacts: [file] }
Object.assign(window, { qa, __TAURI_INTERNALS__: { invoke: async (command: string) => {
  if (command === 'library_artifacts_list') return [file]
  if (command === 'library_artifact_accesses') return [{ grant, status: qa.revoked ? 'revoked' : 'active' }]
  if (command === 'library_artifact_revoke') { qa.revoked = true; return }
  throw new Error(command)
} } })
const root = document.createElement('div'); document.body.append(root)
await mount({ root, host: {
  environment: { getSnapshot: () => ({ language: 'en' }) },
  storage: { get: async key => storage.get(key), set: async (key, value) => storage.set(key, value) },
  library: { requestSelection: async input => libraryPicker.open({ selectionId: 'request', capabilityId: grant.capabilityId, version: grant.capabilityVersion, name: 'File reader', purpose: input.purpose, limit: 1, kind: 'artifact', signal: new AbortController().signal, confirm: async ids => { qa.approved = ids; return grant } }) },
  artifacts: { readSelected: async (id, reference) => { if (qa.revoked || id !== grant.id || reference.artifactId !== 'retained') throw new Error('PERMISSION_DENIED: revoked'); qa.reads++; return { artifact: file, bytes: makeTone(440) } } },
} })
const app = createRoot(document.getElementById('root')!); app.render(<LibrarySelectionDialog language="en" />)
const open = document.createElement('button'); open.textContent = 'Manage file access'; document.body.append(open)
open.onclick = () => app.render(<LibraryDialog title="Access management" onClose={() => app.render(<LibrarySelectionDialog language="en" />)}><GrantList kind="files" language="en" /></LibraryDialog>)
