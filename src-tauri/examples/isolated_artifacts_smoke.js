setTimeout(async () => {
  const invoke = (name, args) => window.__TAURI_INTERNALS__.invoke(name, args)
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  try {
    const label = await invoke('isolated_page_open', { id: 'example.first', version: '1.0.0', page: 'main', bounds: { x: 10, y: 40, width: 400, height: 200 }, environment: { language: 'en', theme: 'light' } })
    let ready = false
    for (let n = 0; n < 80; n++) { const state = await invoke('isolated_page_state', { label }); if (state.fault) throw new Error(state.fault); if (state.ready) { ready = true; break } await sleep(100) }
    if (!ready) throw new Error('Artifact publisher did not finish')
    const files = await invoke('library_artifacts_list'); if (files.length !== 1) throw new Error('Duplicate or missing file')
    await invoke('isolated_page_stop', { label })
    const verified = await invoke('smoke_artifact_retention')
    await invoke('smoke_finish', { result: { ok: true, nativeBinaryUpload: true, repeatedPublicationDeduplicated: true, ...verified } })
  } catch (error) { await invoke('smoke_finish', { result: { ok: false, error: String(error) } }) }
}, 500)
