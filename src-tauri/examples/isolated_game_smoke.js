setTimeout(async () => {
  const invoke = (name, args) => window.__TAURI_INTERNALS__.invoke(name, args), sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const open = (id, page = 'main') => invoke('isolated_page_open', { id, version: '1.0.0', page, bounds: { x: 100, y: 50, width: 720, height: 600 }, environment: { language: 'en', theme: 'light' } })
  const ready = async label => { for (let n = 0; n < 70; n++) { const state = await invoke('isolated_page_state', { label }); if (state.fault) throw new Error(state.fault); if (state.ready) return; await sleep(150) } throw new Error('Page not ready') }
  const stop = label => Promise.race([invoke('isolated_page_stop', { label }), sleep(4000).then(() => { throw new Error('Host stop timed out') })])
  try {
    document.body.dataset.hostMarker = 'host'; localStorage.setItem('host-scope', 'host'); const color = getComputedStyle(document.body).color
    const game = await open('example.first'); await ready(game)
    if ((await invoke('smoke_game_save')).turns !== 1) throw new Error('Initial game move missing')
    const fixture = await open('example.peer'); await ready(fixture)
    if (document.body.dataset.hostMarker !== 'host' || localStorage.getItem('host-scope') !== 'host' || getComputedStyle(document.body).color !== color) throw new Error('Fixture changed Host DOM/style/storage')
    await stop(fixture)
    const loop = await open('example.peer', 'loop'); await sleep(600)
    await invoke('smoke_game_move', { label: game })
    let saved
    for (let n = 0; n < 50; n++) { saved = await invoke('smoke_game_save'); if (saved.turns === 2) break; await sleep(150) }
    if (saved.turns !== 2 || saved.matched.length !== 4) throw new Error('Game stopped responding while another package looped')
    const start = performance.now(); await stop(loop); const stopMs = Math.round(performance.now() - start)
    await stop(game)
    const reopened = await open('example.first'); await ready(reopened)
    const restored = await invoke('smoke_game_save'); if (JSON.stringify(saved) !== JSON.stringify(restored)) throw new Error('Reopening changed the saved game')
    await stop(reopened)
    await invoke('smoke_finish', { result: { ok: true, actualGameAndAsset: true, savedBoardRestored: true, peerPrivateStateDenied: true, hostDomStyleStorageUnchanged: true, gameUsableWhilePeerLoops: true, stopMs } })
  } catch (error) { await invoke('smoke_finish', { result: { ok: false, error: String(error) } }) }
}, 400)
