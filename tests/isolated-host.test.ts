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
test('isolated document SDK transfers approved snapshots and publications through bounded requests', async () => {
  const content = '资料笔记🙂'.repeat(30000), bytes = Buffer.from(content)
  const grant = { id: 'grant', documents: [{ reference: { documentId: 'source' } }] }
  const metadata = Buffer.from(JSON.stringify(grant)), calls: string[] = [], uploaded: Buffer[] = []
  let published = false, dismiss = false
  const host = await createIsolatedHost(async (method: string, input: any) => {
    calls.push(method)
    assert.ok(Buffer.byteLength(JSON.stringify({ method, input })) <= 65536)
    switch (method) {
      case 'environment.get': return { language: 'zh', locale: 'zh-CN', theme: 'light' }
      case 'library.begin': return { requestId: 'selection' }
      case 'library.result': return dismiss ? { status: 'dismissed' } : { status: 'selected', bytes: metadata.length }
      case 'library.resultChunk': return { hex: metadata.subarray(input.offset, input.offset + 16384).toString('hex') }
      case 'documents.read': assert.equal(input.grantId, grant.id); assert.equal(input.documentId, 'source'); return { reference: { documentId: 'source' }, documentDate: '2026-12-02', transfer: { id: 'transfer', bytes: bytes.length } }
      case 'documents.readChunk': assert.equal(input.id, 'transfer'); return { hex: bytes.subarray(input.offset, input.offset + 16384).toString('hex') }
      case 'documents.readClose': return null
      case 'documents.publishBegin': assert.equal(input.bytes, bytes.length); assert.equal(input.content, undefined); return null
      case 'documents.publishChunk': assert.equal(input.offset, Buffer.concat(uploaded).length); uploaded.push(Buffer.from(input.hex, 'hex')); return null
      case 'documents.publishCommit': published = true; return null
      case 'documents.open': assert.equal(published, true); return null
      default: throw new Error(method)
    }
  })
  const selected = await host.library.requestSelection({ kinds: ['document'], purpose: 'Edit a copy', limit: 1 })
  assert.deepEqual(selected.grant, grant)
  const source = await host.documents.readSelected(grant.id, 'source')
  assert.equal(source.content, content); assert.equal(calls.at(-1), 'documents.readClose')
  await host.documents.publish({ key: 'notes', title: 'Notes', collectionKey: 'notes', collectionName: 'Notes', documentDate: source.documentDate, content })
  assert.equal(Buffer.concat(uploaded).toString(), content)
  await host.documents.open({ kind: 'library-document', documentId: 'own', title: 'Notes' })
  dismiss = true
  assert.deepEqual(await host.library.requestSelection({ kinds: ['document'], purpose: 'Cancel' }), { status: 'dismissed' })
  assert.equal(calls.filter(method => method === 'documents.read').length, 1)
})
test('isolated publication never replays an uncertain commit and releases failed reads', async () => {
  const calls: string[] = []
  const host = await createIsolatedHost(async (method: string) => {
    calls.push(method)
    if (method === 'environment.get') return { language: 'en', locale: 'en-US', theme: 'light' }
    if (method === 'documents.read') return { transfer: { id: 'transfer', bytes: 4 } }
    if (method === 'documents.readChunk') throw new Error('PERMISSION_DENIED: revoked')
    if (method === 'documents.publishCommit') throw new Error('OUTCOME_UNKNOWN')
    return null
  })
  await assert.rejects(host.documents.readSelected('grant', 'source'), /revoked/)
  assert.equal(calls.at(-1), 'documents.readClose')
  await assert.rejects(host.documents.publish({ key: 'notes', title: 'Notes', collectionKey: 'notes', collectionName: 'Notes', documentDate: '2026-12-02', content: 'notes' }), /OUTCOME_UNKNOWN/)
  assert.equal(calls.filter(value => value === 'documents.publishCommit').length, 1)
  assert.equal(calls.at(-1), 'documents.publishAbort')
})

test('page Job SDK retains exact start/retry identity and observes terminal snapshots', async () => {
  const calls: any[] = []; let bytes = Buffer.alloc(0), started = false
  const job = { id: 'job', revision: 'one', attempt: 2, status: 'completed', result: { saved: true } }
  const host = await createIsolatedHost(async (method: string, input: any) => {
    calls.push({ method, input })
    if (method === 'environment.get') return { language: 'en', theme: 'light' }
    if (method === 'services.read') return { hex: bytes.subarray(input.offset, input.offset + 16384).toString('hex') }
    if (method === 'services.close') return null
    let value: unknown
    if (method === 'jobs.start') { assert.equal(input.key, 'original'); assert.equal(input.job, 'collect'); started = true; value = { status: 'pending', requestId: 'request' } }
    else if (method === 'jobs.result') { assert.equal(input.requestId, 'request'); value = { status: 'completed', job } }
    else if (method === 'jobs.retry') { assert.deepEqual(input, { id: 'job', attempt: 1 }); value = { status: 'completed', job } }
    else if (method === 'jobs.get') value = job
    else throw new Error(method)
    bytes = Buffer.from(JSON.stringify(value)); return { id: 'transfer', bytes: bytes.length }
  })
  assert.equal((await host.jobs.start('collect', { title: 'Notes' }, { idempotencyKey: 'original' })).id, 'job')
  assert.equal(started, true); assert.equal((await host.jobs.retry('job', 1)).attempt, 2)
  const observed = await new Promise(resolve => host.jobs.subscribe('job', resolve, assert.fail))
  assert.deepEqual(observed, job); assert.equal(calls.filter(c => c.method === 'jobs.start').length, 1)
})
