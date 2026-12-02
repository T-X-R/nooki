export async function mount({ root, host }) {
  const zh = host.environment.getSnapshot().language === 'zh'
  root.innerHTML = `<main><p class="eyebrow">NOOKI · ${zh ? '本地音乐' : 'LOCAL MUSIC'}</p><h1>${zh ? '离开页面，音乐继续。' : 'Leave the page. Keep the music.'}</h1><p>${zh ? '一段随包提供的原创八音旋律。播放需要 Nooki 确认，你可以在任何页面停止它。' : 'An original eight-note chime included in this package. Nooki confirms playback; stop it from any page.'}</p><label>${zh ? '音量' : 'Volume'} <input aria-label="Volume" type="range" min="0" max="1" step="0.05" value="0.3"></label><div class="actions"><button data-play>${zh ? '播放' : 'Play'}</button><button data-stop disabled>${zh ? '停止' : 'Stop'}</button></div><p role="status"></p><p role="alert"></p><small>${zh ? '关闭 Nooki 后不会自动播放。当前示例使用随包音频；本地文件选择与暂停/续播将在音乐功能后续阶段接入。' : 'Reopening Nooki never starts playback automatically. This example uses packaged audio; file selection and pause/resume belong to the later music milestone.'}</small></main>`
  const play = root.querySelector('[data-play]'), stop = root.querySelector('[data-stop]'), volume = root.querySelector('input'), status = root.querySelector('[role=status]'), error = root.querySelector('[role=alert]')
  let active = null, pending = await host.storage.get('play-request'), busy = false, reading = false
  const render = () => {
    play.disabled = busy || !!active; stop.disabled = busy || !active; volume.disabled = busy || !!active || !!pending && !pending.id
    play.textContent = pending && !pending.id ? (zh ? '继续原请求' : 'Continue request') : (zh ? '播放' : 'Play')
    const position = active?.state?.position
    status.textContent = active ? `${zh ? '播放服务运行中' : 'Playback service running'}${typeof position === 'number' ? ` · ${position.toFixed(1)} s` : ''}` : busy && pending && !pending.id ? (zh ? '等待 Nooki 确认…' : 'Waiting for Nooki approval…') : (zh ? '已停止。播放需主动启动。' : 'Stopped. Start playback explicitly.')
  }
  const refresh = async () => {
    if (reading) return
    reading = true
    try { active = (await host.services.list()).find(item => item.service === 'playback' && ['starting', 'running'].includes(item.status)) ?? null; render() }
    catch (cause) { error.textContent = String(cause) } finally { reading = false }
  }
  play.onclick = async () => {
    busy = true; error.textContent = ''; render()
    try {
      if (!pending || pending.id) pending = { key: crypto.randomUUID(), input: { volume: Number(volume.value) } }
      await host.storage.set('play-request', pending)
      status.textContent = zh ? '等待 Nooki 确认…' : 'Waiting for Nooki approval…'
      const result = await host.services.start('playback', pending.input, { idempotencyKey: pending.key })
      if (result.status === 'started') { pending.id = result.service.id; await host.storage.set('play-request', pending) }
      else { pending = null; await host.storage.remove('play-request') }
      await refresh()
    } catch (cause) { error.textContent = String(cause) }
    finally { busy = false; render() }
  }
  stop.onclick = async () => {
    busy = true; error.textContent = ''; render()
    try { if (active) await host.services.stop(active.id); pending = null; await host.storage.remove('play-request'); await refresh() }
    catch (cause) { error.textContent = String(cause) } finally { busy = false; render() }
  }
  await refresh(); setInterval(() => void refresh(), 1000)
}
