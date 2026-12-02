export async function run(_input, { host }) {
  const active = (await host.services.list()).filter(item => item.service === 'playback' && ['starting', 'running'].includes(item.status))
  for (const item of active) await host.services.control(item.id, { playing: false })
  return { paused: active.length }
}
