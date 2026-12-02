import assert from 'node:assert/strict'
import test from 'node:test'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'
import { isRetainedImage } from '../src/features/library/retained-image.ts'
test('publication snapshots dependency declarations before queued native transfer', async () => {
  const calls: any[] = []
  const host = await createIsolatedHost(async (method: string, input: unknown) => { calls.push({ method, input }); if (method === 'environment.get') return {} })
  const document = { key: 'report', title: 'Report', collectionKey: 'reports', collectionName: 'Reports', documentDate: '2026-12-02', content: '![chart]({{asset:chart}})', dependencies: { chart: 'assets/chart.png' } }
  const publishing = host.documents.publish(document); document.dependencies.chart = 'assets/changed.png'; document.content = 'Changed'
  await publishing
  assert.equal(calls.find(call => call.method === 'documents.publishBegin').input.dependencies.chart, 'assets/chart.png')
  assert.equal(Buffer.from(calls.find(call => call.method === 'documents.publishChunk').input.hex, 'hex').toString(), '![chart]({{asset:chart}})')
  assert.equal(calls.at(-1).method, 'documents.publishCommit')
})
test('retained image rendering accepts raster data only', () => {
  assert.equal(isRetainedImage('data:image/png;base64,iVBORw0KGgo='), true)
  for (const value of ['data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,AAAA', 'javascript:alert(1)', 'data:image/png;base64,invalid space']) assert.equal(isRetainedImage(value), false)
})
