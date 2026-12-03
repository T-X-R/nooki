let audio, timer, state
export async function start(input, { host, report, signal }) {
  const selected = await host.media.open(input.handle)
  audio = new Audio(selected.url); audio.volume = input.volume
  state = () => ({ title: selected.audio.title, position: audio.currentTime, duration: Number.isFinite(audio.duration) ? audio.duration : 0, playing: !audio.paused && !audio.ended })
  const cleanup = () => { clearInterval(timer); audio.pause(); audio.removeAttribute('src'); audio.load() }
  signal.addEventListener('abort', cleanup, { once: true })
  audio.addEventListener('error', () => { cleanup(); throw new Error('Unable to play this audio. Select a supported local file again.') })
  await audio.play(); await report(state())
  let reporting = false
  timer = setInterval(async () => {
    if (reporting) return
    reporting = true
    try { await report(state()) }
    catch (error) { cleanup(); throw error }
    finally { reporting = false }
  }, 1000)
}
export async function control(input, { report }) {
  if (!audio) throw new Error('Playback has not started')
  if (input.playing) await audio.play()
  else audio.pause()
  await report(state())
}
