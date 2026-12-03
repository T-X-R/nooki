export async function run(input, { host }) {
  const existing = (await host.services.list()).find(item => item.service === 'playback' && ['starting', 'running'].includes(item.status))
  if (existing) {
    if (existing.state?.playing === false) await host.services.control(existing.id, { playing: true })
    return { status: 'started', service: await host.services.get(existing.id) }
  }
  const selected = await host.storage.get('selected-audio')
  if (!selected?.handle) throw new Error('Select a local audio file in the music page first.')
  await host.media.describe(selected.handle)
  let pending = await host.storage.get('play-request')
  if (!pending || pending.id || pending.input?.handle !== selected.handle) pending = { key: crypto.randomUUID(), input: { handle: selected.handle, volume: input.volume ?? 0.3 } }
  await host.storage.set('play-request', pending)
  const result = await host.services.start('playback', pending.input, { idempotencyKey: pending.key })
  if (result.status === 'started') { pending.id = result.service.id; await host.storage.set('play-request', pending) }
  else await host.storage.remove('play-request')
  return result
}
