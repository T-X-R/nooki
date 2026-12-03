setTimeout(async () => {
  const invoke = (name, args) => window.__TAURI_INTERNALS__.invoke(name, args)
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const list = () => invoke('isolated_services_state')
  const command = async (entry, expectFailure = false) => {
    const label = await invoke('isolated_execution_open', { id: 'example.first', version: '1.1.0', entry, kind: 'immediate', input: {}, parent: null, command: null, environment: { language: 'en', theme: 'light' } })
    try {
      for (let n = 0; n < 50; n++) {
        const state = await invoke('isolated_page_state', { label })
        if (state.fault) { if (expectFailure && state.fault.includes('PERMISSION_DENIED')) return; throw new Error(state.fault) }
        if (state.execution?.completed) { if (expectFailure) throw new Error('Expired media handle was reused'); return state.execution.result }
        await sleep(100)
      }
      throw new Error('Immediate media command did not finish')
    } finally { await invoke('isolated_page_stop', { label }) }
  }
  try {
    const source = await invoke('isolated_page_open', { id: 'example.first', version: '1.1.0', page: 'main', bounds: { x: 10, y: 40, width: 650, height: 560 }, environment: { language: 'en', theme: 'light' } })
    await invoke('smoke_music_select', { label: source })
    let review
    for (let n = 0; n < 50; n++) { review = (await list()).reviews[0]; if (review) break; await sleep(100) }
    if (!review || (await list()).services.length) throw new Error('Playback must wait for Host service approval')
    const { service } = await invoke('isolated_service_review', { label: source, requestId: review.request.id, allow: true })
    let snapshot
    for (let n = 0; n < 80; n++) { snapshot = (await list()).services.find(item => item.id === service.id); if (snapshot.status === 'failed') throw new Error(snapshot.error); if (snapshot.state?.position > 0.05) break; await sleep(100) }
    if (!snapshot.state?.playing || snapshot.state.title !== 'selected-local.wav') throw new Error('Selected local audio did not play')
    await invoke('isolated_page_stop', { label: source })
    const before = snapshot.state.position; await sleep(1200)
    if ((await list()).services[0].state.position <= before) throw new Error('Playback ended with its page')
    const began = performance.now(); await command('pause'); const pauseMs = Math.round(performance.now() - began)
    snapshot = (await list()).services[0]; if (snapshot.state.playing !== false) throw new Error('Pause was not acknowledged')
    const paused = snapshot.state.position; await sleep(1100)
    if (Math.abs((await list()).services[0].state.position - paused) > 0.05) throw new Error('Paused audio advanced')
    await command('play'); if ((await list()).services[0].state.playing !== true) throw new Error('Resume failed')
    if ((await invoke('smoke_tasks', { records: null })).length) throw new Error('Music commands created a Job')
    await invoke('smoke_music_disable'); await sleep(200)
    if (await invoke('smoke_view_exists', { label: `capability-${service.id}` })) throw new Error('Disabled playback view remains')
    await command('play', true)
    if ((await list()).services.some(item => ['running', 'starting'].includes(item.status))) throw new Error('Disabled or expired media restarted')
    await invoke('smoke_finish', { result: { ok: true, selectedLocalAudio: true, survivesPageClose: true, pauseMs, pauseWithoutJob: true, resumed: true, disableReleasesView: true, expiredHandleDenied: true } })
  } catch (error) { await invoke('smoke_finish', { result: { ok: false, error: String(error) } }) }
}, 300)
