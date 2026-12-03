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
    if (method === 'agents.get') { reads++; bytes = Buffer.from(JSON.stringify({ id: 'run', revision: 'terminal-1', status: 'completed', result: { text: 'Saved' } })); return { id: 'result', bytes: bytes.length } }
    if (method === 'services.read') return { hex: bytes.subarray(input.offset, input.offset + 16384).toString('hex') }
    if (method === 'services.close') return null
    throw new Error(method)
  })
  await assert.rejects(host.board.create({ title: 'Todo' }, { idempotencyKey: 'one' }), { code: 'OUTCOME_UNKNOWN' })
  assert.equal(attempts, 1)
  await new Promise<void>((resolve, reject) => host.agents.subscribe('run', run => { assert.equal(run.status, 'completed'); resolve() }, reject))
  assert.equal(reads, 1)
})


test('document grants and owned activity use bounded transfers and publication retains the activity intent', async () => {
  let bytes = Buffer.alloc(0), publication: any, event: any
  const host = await createIsolatedHost(async (method: string, input: any) => {
    if (method === 'environment.get') return { language: 'en', locale: 'en-US', theme: 'light' }
    if (method === 'services.read') return { hex: bytes.subarray(input.offset, input.offset + 16384).toString('hex') }
    if (method === 'services.close') return null
    if (method === 'documents.listGrants' || method === 'activity.list') {
      const result = method === 'documents.listGrants' ? [{ id: 'grant', documents: [] }] : { events: [{ id: 'fact', title: 'Long title'.repeat(9000) }], nextCursor: 'fact' }
      bytes = Buffer.from(JSON.stringify(result)); return { id: 'transfer', bytes: bytes.length }
    }
    if (method === 'activity.write') { event = input; return null }
    if (method === 'documents.publishBegin') { publication = input; return null }
    if (method === 'documents.publishChunk' || method === 'documents.publishCommit') return null
    throw new Error(method)
  })
  assert.deepEqual(await host.documents.listGrants(), [{ id: 'grant', documents: [] }])
  const history = await host.activity.list({ limit: 1 }); assert.equal(history.events[0].title.length, 90000); assert.equal(history.nextCursor, 'fact')
  await host.activity.write({ type: 'saved', title: 'Saved' }); assert.equal(event.title, 'Saved')
  const input = { key: 'note', title: 'Note', collectionKey: 'notes', collectionName: 'Notes', documentDate: '2026-12-02', content: '# Note', activity: { type: 'saved', title: 'Original' } }
  const pending = host.documents.publish(input); input.activity.title = 'Changed'; await pending
  assert.equal(publication.activity.title, 'Original')
})

test('scoped task methods preserve exact update input and expose only Host returned summaries', async () => {
  const calls: any[] = []; let bytes = Buffer.alloc(0)
  const host = await createIsolatedHost(async (method: string, input: any) => {
    if (method === 'environment.get') return { language: 'en', locale: 'en-US', theme: 'light' }
    if (method === 'services.read') return { hex: bytes.subarray(input.offset, input.offset + 16384).toString('hex') }
    if (method === 'services.close') return null
    calls.push({ method, input }); const task = { id: 'own', revision: 3, title: 'Draft', description: '', status: 'todo', archived: false, editable: true }
    const value = method === 'board.list' ? { items: [task], nextCursor: null } : method === 'board.get' ? task : { id: 'own', revision: 4 }
    bytes = Buffer.from(JSON.stringify(value)); return { id: 'transfer', bytes: bytes.length }
  })
  assert.equal((await host.board.list()).items[0].title, 'Draft')
  assert.equal((await host.board.get({ item: { id: 'own', revision: 3 } })).revision, 3)
  const input = { item: { id: 'own', revision: 3 }, patch: { title: 'Edited' } }
  const pending = host.board.update(input, { idempotencyKey: 'same' }); input.patch.title = 'Changed'
  assert.deepEqual(await pending, { id: 'own', revision: 4 })
  assert.deepEqual(calls.at(-1), { method: 'board.update', input: { input: { item: { id: 'own', revision: 3 }, patch: { title: 'Edited' } }, key: 'same' } })
})
