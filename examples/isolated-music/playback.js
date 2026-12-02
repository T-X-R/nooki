export async function start(input, { report }) {
  const audio = new Audio('nooki://localhost/assets/calm.wav')
  audio.loop = true; audio.volume = input.volume
  await audio.play()
  const state = () => ({ title: 'Eight notes', position: audio.currentTime, duration: Number.isFinite(audio.duration) ? audio.duration : 0, playing: !audio.paused })
  await report(state())
  let reporting = false
  const timer = setInterval(async () => {
    if (reporting) return
    reporting = true
    try { await report(state()) }
    catch (error) { audio.pause(); clearInterval(timer); throw error }
    finally { reporting = false }
  }, 1000)
}
