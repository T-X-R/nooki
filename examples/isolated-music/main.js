import { run as playSelected } from './play.js'
export async function mount({ root, host }) {
  const zh = host.environment.getSnapshot().language === 'zh'
  root.innerHTML = `<main><p class="eyebrow">NOOKI · ${zh ? '本地音乐' : 'LOCAL MUSIC'}</p><h1>${zh ? '音乐，陪你继续。' : 'Music that stays with you.'}</h1><p>${zh ? '选择本地音频，播放后可切换到聊天或其他页面。无需 AI，也不会上传文件。' : 'Choose local audio and keep listening while you use chat or other pages. No AI or upload is needed.'}</p><button data-choose>${zh ? '选择音频文件' : 'Choose audio file'}</button><p data-file></p><label>${zh ? '音量' : 'Volume'} <input aria-label="Volume" type="range" min="0" max="1" step="0.05" value="0.3"></label><div class="actions"><button data-play disabled>${zh ? '播放' : 'Play'}</button><button data-pause disabled>${zh ? '暂停' : 'Pause'}</button><button data-stop disabled>${zh ? '停止' : 'Stop'}</button></div><p role="status" aria-live="polite"></p><p role="alert"></p><small>${zh ? '支持 WAV、MP3、M4A、AAC，单个文件最大 64 MiB。关闭 Nooki 后不会自动播放，再次播放需要重新选择文件。' : 'WAV, MP3, M4A and AAC, up to 64 MiB per file. Reopening Nooki never autoplays; select the file again to start a new session.'}</small></main>`
  const choose = root.querySelector('[data-choose]'), play = root.querySelector('[data-play]'), pause = root.querySelector('[data-pause]'), stop = root.querySelector('[data-stop]'), volume = root.querySelector('input'), file = root.querySelector('[data-file]'), status = root.querySelector('[role=status]'), error = root.querySelector('[role=alert]')
  let selected = await host.storage.get('selected-audio'), active = null, busy = false, reading = false, failedId = null
  if (selected) { try { selected = await host.media.describe(selected.handle) } catch { selected = null; await host.storage.remove('selected-audio'); await host.storage.remove('play-request') } }
  const render = () => {
    choose.disabled = busy; play.disabled = busy || !selected && !active || active?.state?.playing === true
    pause.disabled = busy || !active || active.state?.playing === false; stop.disabled = busy || !active; volume.disabled = busy || !!active
    play.textContent = active ? (zh ? '继续播放' : 'Resume') : (zh ? '播放' : 'Play')
    file.textContent = active?.state?.title ?? selected?.title ?? (zh ? '尚未选择文件' : 'No file selected')
    const position = active?.state?.position, duration = active?.state?.duration
    status.textContent = busy ? (zh ? '正在处理…' : 'Working…') : active ? `${active.state?.playing === false ? (zh ? '已暂停' : 'Paused') : (zh ? '播放中' : 'Playing')}${typeof position === 'number' ? ` · ${position.toFixed(1)} / ${(duration ?? 0).toFixed(1)} s` : ''}` : (zh ? '已停止。点击播放开始。' : 'Stopped. Press Play to start.')
  }
  const refresh = async () => {
    if (reading) return
    reading = true
    try {
      const services = (await host.services.list()).filter(item => item.service === 'playback')
      active = services.find(item => ['starting', 'running'].includes(item.status)) ?? null
      const failed = services.find(item => item.status === 'failed')
      if (failed && failed.id !== failedId) { failedId = failed.id; error.textContent = failed.error }
      render()
    } catch (cause) { error.textContent = String(cause) } finally { reading = false }
  }
  const perform = async operation => {
    if (busy) return
    busy = true; error.textContent = ''; render()
    try { await operation(); await refresh() } catch (cause) { error.textContent = String(cause) }
    finally { busy = false; render() }
  }
  choose.onclick = () => perform(async () => {
    const result = await host.media.selectAudio({ purpose: zh ? '选择要播放的本地音频' : 'Choose local audio to play' })
    if (result.status === 'dismissed') return
    const previous = selected
    try {
      if (active) await host.services.stop(active.id)
      await host.storage.set('selected-audio', result.audio); await host.storage.remove('play-request')
      selected = result.audio
    } catch (cause) { await host.media.release(result.audio.handle).catch(() => {}); throw cause }
    if (previous) await host.media.release(previous.handle).catch(() => {})
  })
  play.onclick = () => perform(() => playSelected({ volume: Number(volume.value) }, { host }))
  pause.onclick = () => perform(async () => { if (active) await host.services.control(active.id, { playing: false }) })
  stop.onclick = () => perform(async () => { if (active) await host.services.stop(active.id); await host.storage.remove('play-request') })
  await refresh(); setInterval(() => void refresh(), 1000)
}
