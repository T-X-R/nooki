setTimeout(async () => {
  const invoke = (name, args) => window.__TAURI_INTERNALS__.invoke(name, args), sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  try {
    const label = await invoke('isolated_page_open', { id: 'example.first', version: '1.0.0', page: 'main', bounds: { x: 10, y: 40, width: 400, height: 200 }, environment: { language: 'en', theme: 'light' } })
    let ready = false
    for (let n = 0; n < 60; n++) { const state = await invoke('isolated_page_state', { label }); if (state.fault) throw new Error(state.fault); if (state.ready) { ready = true; break } await sleep(100) }
    if (!ready) throw new Error('Report publication did not finish')
    await invoke('isolated_page_stop', { label })
    const content = await invoke('smoke_retained_document')
    const src = content.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)?.[0]
    if (!src) throw new Error('Retained image missing')
    const img = document.createElement('img'); img.src = src; document.body.append(img); await img.decode()
    if (img.naturalWidth !== 240 || img.naturalHeight !== 120) throw new Error('Retained image did not decode')
    await invoke('smoke_finish', { result: { ok: true, nativePublication: true, producerAssetsRemoved: true, imageDecodedAfterRemoval: true } })
  } catch (error) { await invoke('smoke_finish', { result: { ok: false, error: String(error) } }) }
}, 500)
