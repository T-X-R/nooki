import test from 'node:test'
import assert from 'node:assert/strict'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'
import { conversationReview } from '../src/platform/conversation-review.ts'

test('conversation SDK keeps creation, review, send and turn-only observation separate', async () => {
  const calls: { method: string; input: any }[] = []
  let bytes = Buffer.alloc(0), approved = false
  const host = await createIsolatedHost(async (method: string, input: any) => {
    calls.push({ method, input })
    if (method === 'environment.get') return { language: 'en', theme: 'light' }
    if (method === 'services.read') return { hex: bytes.subarray(input.offset, input.offset + 16384).toString('hex') }
    if (method === 'services.close') return null
    let value
    if (method === 'conversations.create') value = { kind: 'conversation', id: 'chat' }
    else if (method === 'conversations.continue') value = { status: 'pending', requestId: 'review' }
    else if (method === 'review.result') value = approved ? { status: 'started', run: { id: 'run', status: 'running' } } : { status: 'dismissed' }
    else if (method === 'conversations.get') value = { id: 'run', revision: 'one', status: 'completed', result: { text: 'Reviewed reply' } }
    else throw new Error(method)
    bytes = Buffer.from(JSON.stringify(value)); return { id: 'transfer', bytes: bytes.length }
  })
  await host.conversations.create({ title: 'Notes' }, { idempotencyKey: 'create' })
  assert.equal(calls.some(c => c.method === 'conversations.continue'), false)
  const input = { target: { kind: 'conversation', id: 'chat' }, message: 'Original' }
  const pending = host.conversations.continue(input, { idempotencyKey: 'send' }); input.message = 'Changed'
  assert.deepEqual(await pending, { status: 'dismissed' })
  assert.equal(calls.find(c => c.method === 'conversations.continue')!.input.input.message, 'Original')
  approved = true
  assert.equal((await host.conversations.continue({ ...input, message: 'Original' }, { idempotencyKey: 'send' })).status, 'started')
  await new Promise<void>((resolve, reject) => host.conversations.subscribe('run', run => { assert.equal(run.result.text, 'Reviewed reply'); resolve() }, reject))
  assert.equal(calls.some(c => /history|read|start/.test(c.method) && c.method.startsWith('conversations.')), false)
})

test('Host conversation confirmation is explicit and cancellation settles the pending review', async () => {
  let sent = 0
  const controller = new AbortController()
  const request = { requestId: 'one', name: 'Notes', capabilityId: 'example.notes', version: '1.0.0', signal: controller.signal, input: { target: { kind: 'conversation' as const, id: 'chat' }, destination: { id: 'chat', title: 'Notes' }, message: 'Please summarize' }, confirm: async () => { sent++; return { status: 'dismissed' as const } } }
  const pending = conversationReview.open(request)
  assert.equal(sent, 0)
  conversationReview.complete(request, { status: 'dismissed' })
  assert.deepEqual(await pending, { status: 'dismissed' }); assert.equal(sent, 0)
  const aborted = conversationReview.open(request); controller.abort()
  await assert.rejects(aborted, /cancelled/); assert.equal(conversationReview.getSnapshot(), null)
})
