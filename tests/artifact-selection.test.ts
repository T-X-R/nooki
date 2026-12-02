import assert from 'node:assert/strict'
import test from 'node:test'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'
import { makeTone } from '../examples/isolated-files/main.js'
import { describeFile } from '../examples/isolated-file-reader/main.js'
test('selected artifact SDK captures revision, returns original bytes and closes reads on cancellation/revocation', async () => {
  const data = makeTone(440), reference = { kind: 'artifact', artifactId: 'selected', revision: 'digest', title: 'Sound' }, calls: string[] = []
  let mode = 'normal'; const controller = new AbortController()
  const host = await createIsolatedHost(async (method: string, input: any) => {
    calls.push(method)
    if (method === 'environment.get') return {}
    if (method === 'artifacts.read') { assert.equal(input.revision, 'digest'); assert.equal(input.grantId, 'approved'); return { artifact: { reference, fileName: 'sound.wav', mediaType: 'audio/wav', sha256: 'digest' }, transfer: { id: 'transfer', bytes: data.length } } }
    assert.equal(input.id, 'transfer')
    if (method === 'artifacts.readChunk') {
      if (mode === 'revoked') throw new Error('PERMISSION_DENIED: revoked')
      if (mode === 'cancel') controller.abort()
      return { hex: Buffer.from(data.subarray(input.offset, input.offset + 16384)).toString('hex') }
    }
  })
  const ref = { ...reference }, reading = host.artifacts.readSelected('approved', ref); ref.revision = 'changed'
  const result = await reading
  assert.deepEqual(result.bytes, data); assert.match(describeFile(result.artifact, result.bytes), /32000 Hz/); assert.equal(calls.at(-1), 'artifacts.readClose')
  mode = 'cancel'; await assert.rejects(host.artifacts.readSelected('approved', reference, { signal: controller.signal }), { code: 'CANCELLED' }); assert.equal(calls.at(-1), 'artifacts.readClose')
  mode = 'revoked'; await assert.rejects(host.artifacts.readSelected('approved', reference), /PERMISSION_DENIED/); assert.equal(calls.at(-1), 'artifacts.readClose')
})
