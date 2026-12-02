export async function run(_input, { host }) {
  const active = (await host.services.list()).filter(item => item.service === 'playback' && ['starting', 'running'].includes(item.status))
  for (const item of active) await host.services.stop(item.id)
  return { stopped: active.length }
}
