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
