import test from 'node:test'
import assert from 'node:assert/strict'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'
test('isolated SDK serializes writes, chunks full-size values and never supplies native identity', async () => {
  let staging: Uint8Array | null = null, offset = 0, persisted: Uint8Array | null = null, commits = 0
  const host = await createIsolatedHost(async (method: string, input: any) => {
    assert.equal(input?.owner, undefined)
    switch (method) {
      case 'environment.get': return { language: 'en', locale: 'en-US', theme: 'light' }
      case 'storage.begin': assert.equal(staging, null); staging = new Uint8Array(input.bytes); offset = 0; return null
      case 'storage.chunk': {
        assert.equal(input.offset, offset)
        assert.ok(Buffer.byteLength(JSON.stringify({ method, input })) <= 65536)
        const bytes = Buffer.from(input.hex, 'hex'); staging!.set(bytes, offset); offset += bytes.length; return null
      }
      case 'storage.commit': assert.equal(offset, staging!.length); persisted = staging; staging = null; commits++; return null
      case 'storage.read': return persisted && { bytes: persisted.length, digest: 'fixed', hex: Buffer.from(persisted.subarray(input.offset, input.offset + 16384)).toString('hex') }
      default: throw new Error(method)
    }
  })
  const large = 'x'.repeat(262142)
  await host.storage.set('large', large)
  assert.equal(await host.storage.get('large'), large)
  await Promise.all([host.storage.set('one', { n: 1 }), host.storage.set('two', { n: 2 })])
  assert.equal(commits, 3)
  await assert.rejects(host.storage.set('too-large', large + 'x'), /256 KiB/)
})
test('isolated SDK does not replay an uncertain commit or hide a failed write', async () => {
  const calls: string[] = []
  const host = await createIsolatedHost(async (method: string) => {
    calls.push(method)
    if (method === 'environment.get') return { language: 'en', locale: 'en-US', theme: 'light' }
    if (method === 'storage.commit') throw new Error('OUTCOME_UNKNOWN')
    return null
  })
  await assert.rejects(host.storage.set('one', { n: 1 }), /OUTCOME_UNKNOWN/)
  assert.equal(calls.filter(value => value === 'storage.commit').length, 1)
  assert.equal(calls.at(-1), 'storage.abort')
})
