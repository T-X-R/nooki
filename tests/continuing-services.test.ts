import assert from 'node:assert/strict'
import test from 'node:test'
import { createIsolatedHost, executeIsolatedService } from '../packages/capability-contract/src/isolated-host.mjs'

test('continuing SDK waits for Host review and preserves the exact start key', async () => {
  const calls: any[] = []
  let stopped = false
  const snapshot = () => ({ id: 'service', service: 'playback', capabilityId: 'example.music', capabilityVersion: '1.0.0', name: 'Music', status: stopped ? 'stopped' : 'running', revision: stopped ? 3 : 2, state: { playing: !stopped }, error: null })
  const host = await createIsolatedHost(async (method: string, input: any) => {
    calls.push({ method, input })
    if (method === 'environment.get') return { language: 'en', theme: 'light' }
    if (method === 'continuing.start') return { status: 'pending', requestId: 'review' }
    if (method === 'continuing.result') return { status: 'started', service: snapshot() }
    if (method === 'continuing.get') return snapshot()
    if (method === 'continuing.list') return [snapshot()]
    if (method === 'continuing.stop') { stopped = true; return snapshot() }
    throw new Error(method)
  })
  await assert.rejects(host.services.start('playback', {}, undefined), /idempotency key/)
  const result = await host.services.start('playback', { volume: 0.3 }, { idempotencyKey: 'saved-key' })
  assert.deepEqual(calls.find(call => call.method === 'continuing.start').input, { service: 'playback', input: { volume: 0.3 }, key: 'saved-key' })
  assert.equal(result.service.status, 'running'); assert.ok(Object.isFrozen(result.service.state))
  assert.equal((await host.services.list())[0].id, 'service')
  assert.equal((await host.services.stop('service')).status, 'stopped')
  const snapshots: any[] = []
  await new Promise<void>((resolve, reject) => host.services.subscribe('service', value => { snapshots.push(value); resolve() }, reject))
  assert.equal(snapshots.length, 1); assert.equal(snapshots[0].status, 'stopped')
})

test('a service entry remains live after start returns and reports through its native owner', async () => {
  const calls: any[] = []; let signal: AbortSignal | undefined
  await executeIsolatedService({ start: async (input: unknown, context: any) => {
    assert.deepEqual(input, { volume: 0.3 }); signal = context.signal; await context.report({ playing: true })
  } }, {}, async (method: string, input: unknown) => { calls.push({ method, input }); if (method === 'continuing.input') return { volume: 0.3 } })
  assert.equal(signal?.aborted, false)
  assert.deepEqual(calls.map(call => call.method), ['continuing.input', 'continuing.report', 'continuing.ready'])
  await assert.rejects(executeIsolatedService({}, {}, async () => {}), /export start/)
})

test('local audio selection and service controls preserve scope and wait for acknowledgement', async t => {
  const calls: any[] = []; let tick: (() => Promise<void>) | undefined; let playing = true
  t.mock.method(globalThis, 'setInterval', (callback: () => Promise<void>) => { tick = callback; return 1 })
  t.mock.method(globalThis, 'clearInterval', () => {})
  const host = await createIsolatedHost(async (method: string, input: any) => {
    calls.push({ method, input })
    if (method === 'environment.get') return { language: 'en', theme: 'light' }
    if (method === 'media.selectAudio') return { status: 'dismissed' }
    if (method === 'media.describe') return { handle: input.handle, title: 'Selected.wav', mediaType: 'audio/wav', bytes: 100 }
    if (method === 'continuing.controlBegin') return { requestId: 'pause-1' }
    if (method === 'continuing.controlResult') return { status: 'completed' }
    throw new Error(method)
  })
  assert.equal((await host.media.selectAudio({ purpose: 'Play selected audio' })).status, 'dismissed')
  assert.equal((await host.media.describe('opaque-handle')).handle, 'opaque-handle')
  await host.services.control('owned-service', { playing: false })
  assert.deepEqual(calls.find(call => call.method === 'continuing.controlBegin').input, { id: 'owned-service', input: { playing: false } })
  assert.deepEqual(calls.find(call => call.method === 'continuing.controlResult').input, { id: 'owned-service', requestId: 'pause-1' })
  await executeIsolatedService({ start: async () => {}, control: async (input: any, context: any) => { playing = input.playing; await context.report({ playing }) } }, host, async (method: string, input: any) => {
    calls.push({ method, input })
    if (method === 'continuing.input') return {}
    if (method === 'continuing.controlPoll') return [{ id: 'pause-1', input: { playing: false } }]
  })
  await tick!(); assert.equal(playing, false)
  assert.deepEqual(calls.at(-1), { method: 'continuing.controlReply', input: { requestId: 'pause-1' } })
  assert.equal(calls.some(call => call.method.startsWith('agents.') || call.method.startsWith('execution.')), false)
})
