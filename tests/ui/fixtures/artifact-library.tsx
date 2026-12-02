import { createRoot } from 'react-dom/client'
import { ArtifactLibrary } from '../../../src/features/library/ArtifactLibrary.tsx'
import { mount } from '../../../examples/isolated-files/main.js'
import '../../../src/app/global.css'
const qa = { exported: [] as any[], allowExport: false, files: [] as any[], saved: [] as any[] }, storage = new Map()
Object.assign(window, { qa, __TAURI_INTERNALS__: { invoke: async (command: string, args: any) => {
  if (command === 'library_artifact_accesses') return []
  if (command === 'library_artifacts_list') return qa.files
  if (command === 'library_artifact_export') { qa.exported.push(args); return qa.allowExport }
  throw new Error(command)
} } })
const root = document.createElement('div'); document.body.append(root)
await mount({ root, host: {
  environment: { getSnapshot: () => ({ language: 'en' }) },
  storage: { get: async key => storage.get(key), set: async (key, value) => storage.set(key, structuredClone(value)), remove: async key => storage.delete(key) },
  artifacts: { publish: async (input, bytes, options) => {
    if (!storage.has('pending-file')) throw new Error('Intent not retained')
    qa.saved.push({ input, bytes: bytes.length, header: Array.from(bytes.subarray(0, 4)), key: options.idempotencyKey })
    const reference = { kind: 'artifact', artifactId: 'retained-file', revision: 'digest', title: input.title }
    qa.files.push({ reference, ...input, bytes: bytes.length, producer: 'example.isolated-files', createdAt: '' }); return reference
  } },
} })
const open = document.createElement('button'); open.textContent = 'Open generated files'; document.body.append(open)
open.onclick = () => createRoot(document.getElementById('root')!).render(<ArtifactLibrary language="en" onClose={() => {}} />)
