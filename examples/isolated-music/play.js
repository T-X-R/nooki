export async function run(input, { host }) {
  const existing = (await host.services.list()).find(item => item.service === 'playback' && ['starting', 'running'].includes(item.status))
  if (existing) return { status: 'started', service: existing }
  return host.services.start('playback', input, { idempotencyKey: crypto.randomUUID() })
}
