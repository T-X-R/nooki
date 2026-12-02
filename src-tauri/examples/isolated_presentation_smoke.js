setTimeout(async () => {
  const invoke = (name, args) => window.__TAURI_INTERNALS__.invoke(name, args), sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const open = async (id, target) => invoke('isolated_page_open', { id, version: '1.0.0', page: 'main', target, review: target ? (await invoke('capability_page_inspect', { target })).review : undefined, bounds: { x: 50, y: 50, width: 900, height: 600 }, environment: { language: 'en', theme: 'light' } })
  const ready = async label => { for (let n = 0; n < 80; n++) { const state = await invoke('isolated_page_state', { label }); if (state.fault) throw new Error(state.fault); if (state.ready) return; await sleep(150) } throw new Error('Page not ready') }
  const save = async label => { let result = await invoke('isolated_page_leave', { label, action: 'save' }); for (let n = 0; n < 80 && result.status === 'pending'; n++) { await sleep(150); result = await invoke('isolated_page_leave', { label, action: 'result', id: result.id }) } if (result.status !== 'done' || result.dirty) throw new Error(JSON.stringify(result)) }
  try {
    const first = await open('example.first'); await ready(first); await save(first); await invoke('isolated_page_stop', { label: first })
    const original = (await invoke('library_artifacts_list'))[0]
    const editor = await open('example.first', { capabilityId: 'example.first', page: 'main', parameters: {}, resource: original.reference }); await ready(editor); await save(editor); await invoke('isolated_page_stop', { label: editor })
    await invoke('smoke_remove_producer')
    const reader = await open('example.peer', { capabilityId: 'example.peer', page: 'main', parameters: {}, resource: original.reference }); await ready(reader); await invoke('isolated_page_stop', { label: reader })
    await invoke('smoke_presentation_exports')
    await invoke('smoke_finish', { result: { ok: true, actualEditorAndReader: true, nativePublication: true, reopenAndImmutableEdit: true, retainedTextAndImageAfterRemoval: true, exportedForIndependentReader: true } })
  } catch (error) { await invoke('smoke_finish', { result: { ok: false, error: String(error) } }) }
}, 400)
