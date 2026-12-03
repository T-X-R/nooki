setTimeout(async () => {
  const invoke = (name, args) => window.__TAURI_INTERNALS__.invoke(name, args), sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const open = id => invoke('isolated_page_open', { id, version: '1.0.0', page: 'main', bounds: { x: 350, y: 60, width: 620, height: 600 }, environment: { language: 'en', theme: 'light' } })
  const ready = async label => { for (let n = 0; n < 50; n++) { const state = await invoke('isolated_page_state', { label }); if (state.fault) throw new Error(state.fault); if (state.ready) return; await sleep(150) } throw new Error('Page not ready') }
  try {
    const writer = await open('example.first'); await ready(writer); await invoke('isolated_page_stop', { label: writer })
    await invoke('smoke_artifact_retention')
    const files = await invoke('library_artifacts_list'), reader = await open('example.peer')
    let review
    for (let n = 0; n < 40; n++) { const state = await invoke('isolated_page_state', { label: reader }); if (state.fault) throw new Error(state.fault); if (state.review) { review = state.review; break } await sleep(150) }
    if (review?.kind !== 'artifact') throw new Error('Artifact review missing')
    await invoke('isolated_library_confirm', { label: reader, requestId: review.requestId, ids: [files[0].reference.artifactId] })
    await ready(reader); await invoke('isolated_page_stop', { label: reader })
    await invoke('smoke_finish', { result: { ok: true, independentReader: true, selectedOriginalWavAfterProducerRemoval: true } })
  } catch (error) { await invoke('smoke_finish', { result: { ok: false, error: String(error), stack: error.stack } }) }
}, 400)
