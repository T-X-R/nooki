setTimeout(async () => {
  const invoke = (name, args) => window.__TAURI_INTERNALS__.invoke(name, args), sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const open = async (id, target) => invoke('isolated_page_open', { id, version: '1.0.0', page: 'main', target, review: target ? (await invoke('capability_page_inspect', { target })).review : undefined, bounds: { x: 350, y: 60, width: 620, height: 600 }, environment: { language: 'en', theme: 'light' } })
  const ready = async label => { for (let n = 0; n < 60; n++) { const state = await invoke('isolated_page_state', { label }); if (state.fault) throw new Error(state.fault); if (state.ready) return; await sleep(150) } throw new Error('Page not ready') }
  const leave = async (label, action) => { let result = await invoke('isolated_page_leave', { label, action }); for (let n = 0; n < 40 && result.status === 'pending'; n++) { await sleep(150); result = await invoke('isolated_page_leave', { label, action: 'result', id: result.id }) } if (result.status !== 'done') throw new Error(JSON.stringify(result)); return result }
  try {
    const writer = await open('example.first'); await ready(writer); await invoke('isolated_page_stop', { label: writer }); await invoke('smoke_remove_producer')
    const files = await invoke('library_artifacts_list'), target = { capabilityId: 'example.peer', page: 'main', parameters: {}, resource: files[0].reference }
    await invoke('capability_page_inspect', { target })
    let rejected = false; try { await invoke('capability_page_inspect', { target: { ...target, parameters: { unknown: true } } }) } catch { rejected = true } if (!rejected) throw new Error('Wrong parameters accepted')
    const editor = await open('example.peer', target); await ready(editor)
    if (!(await leave(editor, 'inspect')).dirty) throw new Error('Draft not observed')
    if ((await leave(editor, 'save')).dirty) throw new Error('Save did not finish')
    await invoke('isolated_page_stop', { label: editor }); await invoke('smoke_editor_outputs')
    const reopened = await open('example.peer', target); await ready(reopened)
    if ((await leave(reopened, 'discard')).dirty) throw new Error('Discard did not finish')
    await invoke('isolated_page_stop', { label: reopened }); await invoke('smoke_editor_outputs')
    await invoke('smoke_finish', { result: { ok: true, actualEditor: true, selectedOriginalAfterRemoval: true, schemaValidated: true, saveAndDiscard: true, originalUnchangedAfterReopen: true } })
  } catch (error) { await invoke('smoke_finish', { result: { ok: false, error: String(error), stack: error.stack } }) }
}, 400)
