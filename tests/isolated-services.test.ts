import test from 'node:test'
import assert from 'node:assert/strict'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'

test('isolated services freeze queued intents, wait for Host review and retain public structured results', async () => {
  const calls: { method: string; input: any }[] = [], text = '笔记🙂'.repeat(50000)
  let bytes = Buffer.alloc(0), mode = 'pending'
  const host = await createIsolatedHost(async (method: string, input: any) => {
    calls.push({ method, input })
    if (method === 'environment.get') return { language: 'en', locale: 'en-US', theme: 'light' }
    if (method === 'services.read') return { hex: bytes.subarray(input.offset, input.offset + 16384).toString('hex') }
    if (method === 'services.close') { bytes = Buffer.alloc(0); return null }
    let value: any
    if (method === 'board.create') value = { id: 'todo', revision: 1 }
    else if (method === 'agents.start') value = mode === 'existing' ? { status: 'existing', run: { id: 'run', status: 'running', restored: false } } : { status: 'pending', requestId: 'review' }
    else if (method === 'review.result') value = { status: 'started', run: { id: 'run', status: 'running' } }
    else if (method === 'agents.get') value = { id: 'run', status: 'completed', result: { text, data: { notes: [text] } } }
    else if (method === 'agents.cancel') value = { id: 'run', status: 'running', cancellationRequested: true }
    else if (method === 'conversations.handoff') value = { status: 'handedOff', receipt: { draftId: 'draft', target: { kind: 'new' } } }
    else throw new Error(method)
    bytes = Buffer.from(JSON.stringify(value)); return { id: 'transfer', bytes: bytes.length }
  })
  const input = { title: 'Original' }
  const created = host.board.create(input, { idempotencyKey: 'todo' }); input.title = 'Changed'
  assert.deepEqual(await created, { id: 'todo', revision: 1 })
  assert.equal(calls.find(call => call.method === 'board.create')!.input.input.title, 'Original')
  const request = { agentId: 'codex', instructions: 'Prepare notes' }
  const started = await host.agents.start(request, { idempotencyKey: 'one' })
  assert.equal(started.status, 'started')
  assert.ok(calls.some(call => call.method === 'review.result'))
  assert.ok(!calls.some(call => /confirm|approve/.test(call.method)))
  mode = 'existing'
  await host.agents.start(request, { idempotencyKey: 'one' })
  assert.ok(!calls.some(call => call.method === 'agents.resume'))
  const snapshot = await host.agents.get('run')
  assert.equal(snapshot.result.data.notes[0], text)
  assert.ok(Object.isFrozen(snapshot.result.data.notes))
  const cancelled = await host.agents.cancel('run')
  assert.equal(cancelled.status, 'running'); assert.equal(cancelled.cancellationRequested, true)
  assert.equal((await host.conversations.handoff({ title: 'Notes', text: 'Draft' }, { idempotencyKey: 'chat' })).receipt.draftId, 'draft')
})

test('isolated mutations do not replay uncertain outcomes; subscriptions stop after terminal observation', async () => {
  let attempts = 0, reads = 0, bytes = Buffer.alloc(0)
  const host = await createIsolatedHost(async (method: string, input: any) => {
    if (method === 'environment.get') return { language: 'en', locale: 'en-US', theme: 'light' }
    if (method === 'board.create') { attempts++; throw Object.assign(new Error('Unknown outcome'), { code: 'OUTCOME_UNKNOWN' }) }
    if (method === 'agents.get') { reads++; bytes = Buffer.from(JSON.stringify({ id: 'run', status: 'completed', result: { text: 'Saved' } })); return { id: 'result', bytes: bytes.length } }
    if (method === 'services.read') return { hex: bytes.subarray(input.offset, input.offset + 16384).toString('hex') }
    if (method === 'services.close') return null
    throw new Error(method)
  })
  await assert.rejects(host.board.create({ title: 'Todo' }, { idempotencyKey: 'one' }), { code: 'OUTCOME_UNKNOWN' })
  assert.equal(attempts, 1)
  await new Promise<void>((resolve, reject) => host.agents.subscribe('run', run => { assert.equal(run.status, 'completed'); resolve() }, reject))
  assert.equal(reads, 1)
})
