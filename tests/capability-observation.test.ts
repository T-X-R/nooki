import test from 'node:test'
import assert from 'node:assert/strict'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'
const flush = async () => { for (let n = 0; n < 12; n++) await new Promise(resolve => setImmediate(resolve)) }

for (const kind of ['agents', 'conversations', 'jobs', 'services']) test(`${kind}: ordered snapshots reconnect without starting work and resume after reopening`, async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let value: any = { id: 'run', revision: 'one', status: 'running' }, failure: any, bytes = Buffer.alloc(0), reads = 0
  const calls: string[] = [], seen: any[] = [], errors: any[] = []
  const host = await createIsolatedHost(async (method: string, input: any) => {
    calls.push(method)
    if (method === 'environment.get') return { language: 'en', theme: 'light' }
    if (method === 'services.read') return { hex: bytes.toString('hex') }
    if (method === 'services.close') return null
    assert.equal(method, kind === 'services' ? 'continuing.get' : `${kind}.get`)
    assert.deepEqual(input, { id: 'run' }); reads++
    if (failure) { const e = failure; failure = undefined; throw e }
    if (kind === 'services') return structuredClone(value)
    bytes = Buffer.from(JSON.stringify(value)); return { id: 'transfer', bytes: bytes.length }
  })
  const stop = host[kind].subscribe('run', (run: any, event: any) => seen.push({ run, event }), (error: any) => errors.push(error))
  await flush(); assert.equal(seen.length, 1); assert.equal(seen[0].event.reset, true)
  t.mock.timers.tick(1000); await flush(); assert.equal(seen.length, 1)
  failure = new TypeError('connection lost'); t.mock.timers.tick(1000); await flush()
  assert.equal(errors.length, 1)
  value = { ...value, revision: 'two', progress: { text: 'Retained progress' } }
  t.mock.timers.tick(1000); await flush()
  assert.equal(seen[1].event.sequence, 2); assert.equal(seen[1].event.reset, true)
  const cursor = seen[1].event.cursor; stop()
  const observed = reads; t.mock.timers.tick(10000); await flush(); assert.equal(reads, observed)
  value = { ...value, revision: 'three', status: kind === 'services' ? 'stopped' : 'completed', result: { text: 'Retained result' } }
  host[kind].subscribe('run', (run: any, event: any) => seen.push({ run, event }), assert.fail, { after: cursor })
  await flush(); assert.equal(seen.at(-1).event.sequence, 3); assert.equal(seen.at(-1).event.reset, true)
  assert.equal(seen.at(-1).run.result.text, 'Retained result')
  const terminalReads = reads; t.mock.timers.tick(10000); await flush(); assert.equal(reads, terminalReads)
  assert.throws(() => host[kind].subscribe('other', () => {}, assert.fail, { after: cursor }), { code: 'INVALID_INPUT' })
  assert.equal(calls.some(method => /start|resume|continue|cancel|stop/.test(method)), false)
})

test('unsubscribe discards late snapshots, permission errors stop, and async consumers preserve order', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let finish: any, reads = 0, consume: any, delivered = 0, error: any
  const host = await createIsolatedHost(async (method: string) => {
    if (method === 'environment.get') return {}
    assert.equal(method, 'continuing.get'); reads++
    return new Promise(resolve => { finish = resolve })
  })
  const stop = host.services.subscribe('one', () => { delivered++ }, assert.fail)
  stop(); finish({ id: 'one', revision: 1, status: 'running' }); await flush(); assert.equal(delivered, 0)
  const stopNext = host.services.subscribe('one', async () => { delivered++; await new Promise(resolve => { consume = resolve }) }, assert.fail)
  finish({ id: 'one', revision: 2, status: 'running' }); await flush()
  const before = reads; t.mock.timers.tick(10000); await flush(); assert.equal(reads, before)
  stopNext(); consume(); await flush(); t.mock.timers.tick(10000); await flush(); assert.equal(reads, before)
  const denied = await createIsolatedHost(async (method: string) => {
    if (method === 'environment.get') return {}
    reads++; throw Object.assign(new Error('revoked'), { code: 'PERMISSION_DENIED' })
  })
  denied.services.subscribe('one', assert.fail, (e: any) => { error = e }); await flush()
  assert.equal(error.code, 'PERMISSION_DENIED'); const deniedReads = reads
  t.mock.timers.tick(10000); await flush(); assert.equal(reads, deniedReads)
})
