setTimeout(async () => {
  const invoke = (name, args) => window.__TAURI_INTERNALS__.invoke(name, args)
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const list = () => invoke('isolated_services_state')
  const page = () => invoke('isolated_page_open', { id: 'example.first', version: '1.0.0', page: 'main', bounds: { x: 10, y: 40, width: 400, height: 200 }, environment: { language: 'en', theme: 'light' } })
  try {
    const source = await page()
    let request
    for (let n = 0; n < 50; n++) { request = (await list()).reviews[0]; if (request) break; await sleep(100) }
    if (!request) throw new Error('Service review missing')
    if ((await list()).services.length) throw new Error('Service started before approval')
    const started = await invoke('isolated_service_review', { label: request.label, requestId: request.request.id, allow: true })
    const id = started.service.id
    let snapshot
    for (let n = 0; n < 80; n++) { snapshot = (await list()).services.find(item => item.id === id); if (snapshot.status === 'failed') throw new Error(snapshot.error); if (snapshot.status === 'running' && snapshot.state?.position > 0.05) break; await sleep(100) }
    if (!snapshot.state?.playing || snapshot.state.position <= 0.05) throw new Error('Packaged audio did not advance')
    const before = snapshot.state.position
    await invoke('isolated_page_stop', { label: source })
    await sleep(1500)
    snapshot = (await list()).services.find(item => item.id === id)
    if (snapshot.status !== 'running' || snapshot.state.position === before) throw new Error('Playback stopped with its page')
    const reopened = await page(); await sleep(600)
    const current = await list()
    if (current.services.length !== 1 || current.reviews.length) throw new Error('Same key created a second service or approval')
    await invoke('isolated_service_stop', { id })
    await sleep(100)
    if ((await list()).services[0].status !== 'stopped') throw new Error('Host stop was not recorded')
    if (await invoke('smoke_view_exists', { label: `capability-${id}` })) throw new Error('Stopped playback view retained its resources')
    await invoke('isolated_page_stop', { label: reopened })
    await invoke('smoke_finish', { result: { ok: true, explicitApproval: true, packagedAudioAdvances: true, survivesPageClose: true, deduplicatedOnReopen: true, hostStopReleasesView: true } })
  } catch (error) { await invoke('smoke_finish', { result: { ok: false, error: String(error) } }) }
}, 500)
