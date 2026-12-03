import assert from 'node:assert/strict'
import test from 'node:test'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'
import { makeTone } from '../examples/isolated-files/main.js'
const publication = { title: 'Tone', fileName: 'tone.wav', mediaType: 'audio/wav' }
test('artifact SDK captures binary input, streams bounded chunks and releases its transfer', async () => {
  const original = makeTone(440), input = original.slice(), received: number[] = [], calls: string[] = []
  assert.equal(new TextDecoder().decode(original.subarray(0, 4)), 'RIFF'); assert.equal(original.length, 64044)
  const host = await createIsolatedHost(async (method: string, value: any) => {
    calls.push(method)
    if (method === 'environment.get') return {}
    if (method === 'artifacts.begin') { assert.equal(value.key, 'saved-intent'); assert.equal(value.metadata.title, 'Tone'); assert.equal(value.metadata.bytes, original.length); return { handle: 'native-owned' } }
    assert.equal(value.handle, 'native-owned')
    if (method === 'artifacts.chunk') { const chunk = Buffer.from(value.hex, 'hex'); assert.ok(chunk.length <= 16384); assert.equal(value.offset, received.length); received.push(...chunk) }
    if (method === 'artifacts.commit') return { kind: 'artifact', artifactId: 'retained', revision: 'hash', title: publication.title }
  })
  const metadata = { ...publication }; const saving = host.artifacts.publish(metadata, input, { idempotencyKey: 'saved-intent' }); input.fill(0); metadata.title = 'Changed'
  const reference = await saving
  assert.deepEqual(Uint8Array.from(received), original); assert.ok(Object.isFrozen(reference)); assert.equal(calls.at(-1), 'artifacts.abort')
})
test('cancelled and uncertain artifact transfers are released without automatic commit replay', async () => {
  const controller = new AbortController(), calls: string[] = []
  let uncertain = false
  const host = await createIsolatedHost(async (method: string) => {
    calls.push(method)
    if (method === 'environment.get') return {}
    if (method === 'artifacts.begin') return { handle: 'transfer' }
    if (method === 'artifacts.chunk' && !uncertain) controller.abort()
    if (method === 'artifacts.commit') throw new Error('Reply lost')
  })
  await assert.rejects(host.artifacts.publish(publication, makeTone(440), { idempotencyKey: 'cancel', signal: controller.signal }), { code: 'CANCELLED' })
  assert.equal(calls.includes('artifacts.commit'), false); assert.equal(calls.at(-1), 'artifacts.abort')
  uncertain = true
  await assert.rejects(host.artifacts.publish(publication, new Uint8Array([0, 255]), { idempotencyKey: 'uncertain' }), /Reply lost/)
  assert.equal(calls.filter(method => method === 'artifacts.commit').length, 1); assert.equal(calls.at(-1), 'artifacts.abort')
})
