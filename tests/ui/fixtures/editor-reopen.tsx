import { createRoot } from 'react-dom/client'
import { PageNavigationDialogs } from '../../../src/features/capabilities/PageNavigationDialogs.tsx'
import { openPageTarget, registerPageNavigation, connectPageNavigation } from '../../../src/platform/page-navigation.ts'
import { mount } from '../../../examples/isolated-editor/main.js'
import '../../../src/app/global.css'
const reference = id => ({ kind: 'artifact' as const, artifactId: id, revision: `revision-${id}`, title: `Note ${id}` })
const target = id => ({ capabilityId: 'example.editor', page: 'main', parameters: {}, resource: reference(id) })
const qa = { current: 'B', opens: 0, saved: [] as any[], failSave: false, disabled: false, exported: [] as any[] }, storage = new Map(), originals = { A: 'Original A', B: 'Original B' }
let handler: any, unregister: (() => void) | undefined
const show = async next => {
  unregister?.(); qa.current = next.resource.artifactId; qa.opens++
  unregister = registerPageNavigation(next, Promise.resolve('native-page'))
  const file = { reference: next.resource, mediaType: 'text/plain', fileName: 'note.txt' }
  await mount({ root: document.getElementById('editor')!, contextKey: next.resource.artifactId, host: {
    environment: { getSnapshot: () => ({ language: 'en' }) },
    storage: { get: async key => structuredClone(storage.get(key) ?? null), set: async (key, value) => storage.set(key, structuredClone(value)), remove: async key => storage.delete(key) },
    page: { setLeaveHandler: async value => { handler = value } },
    artifacts: {
      readSelected: async () => ({ artifact: file, bytes: new TextEncoder().encode(originals[qa.current]) }),
      publish: async (input, bytes, options) => { if (qa.failSave) throw new Error('Synthetic save failure'); qa.saved.push({ input, content: new TextDecoder().decode(bytes), key: options.idempotencyKey }); return reference('saved') },
    },
  }, resources: { artifactGrant: { id: 'approved', artifacts: [file] } } })
}
Object.assign(window, { qa, __TAURI_INTERNALS__: { invoke: async (command: string, args: any) => {
  if (command === 'isolated_page_state') return { ready: true }
  if (command === 'capability_page_inspect') { if (qa.disabled) throw new Error('Editor disabled'); return { name: 'Text editor', version: '1.0.0', resource: { title: args.target.resource.title } } }
  if (command === 'isolated_page_leave') {
    try { if (args.action === 'save') await handler.save(); if (args.action === 'discard') await handler.discard(); return { id: 'decision', status: 'done', ...await handler.inspect() } }
    catch (error) { return { id: 'decision', status: 'failed', error: String(error) } }
  }
  if (command === 'library_artifact_export') { qa.exported.push(args); return true }
  throw new Error(command)
} } })
connectPageNavigation(show)
createRoot(document.getElementById('host')!).render(<PageNavigationDialogs language="en" />)
document.getElementById('open-a')!.onclick = () => { void openPageTarget(target('A')) }
document.getElementById('open-b')!.onclick = () => { void openPageTarget(target('B')) }
await show(target('B'))
