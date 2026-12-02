import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import type { ArchiveManifestV2, InstalledCapability } from '../packages/capability-contract/src/index.ts'
import { createCapabilityBroker, type BrokerExecution, type BrokerInvocationUpdate } from '../src/platform/capability-broker.ts'
import { createCapabilityInvocationStore } from '../src/features/conversation/capability-invocations.ts'
import { executeIsolatedEntry } from '../packages/capability-contract/src/isolated-host.mjs'
import { run as count } from '../examples/isolated-text/count.js'
const manifest = JSON.parse(await readFile(new URL('../examples/isolated-text/manifest.json', import.meta.url), 'utf8')) as ArchiveManifestV2
const installed: InstalledCapability = { enabled: true, manifest: { ...manifest, entrypoints: ['command', 'job'] }, archive: { formatVersion: 2, archiveSha256: 'a'.repeat(64), manifest } }
const request = { action: 'invoke' as const, invocationId: 'count-1', capabilityId: manifest.id, commandId: 'count', input: { text: 'hello world\n中文' } }
function storage() { let saved = ''; return { getItem: () => saved || null, setItem: (_: string, value: string) => { saved = value } } }

test('static command catalog invokes without a Page or Job, persists receipts and rejects changed input', async () => {
  const disk = storage(), receipts = createCapabilityInvocationStore(disk)
  let calls = 0
  const dependencies = { listCapabilities: () => [{ module: { manifest: installed.manifest, Page: () => null }, installed }],
    execute: async () => { throw new Error('Immediate command must not create a Job') }, confirm: async () => false,
    executeArchive: async (_id: string, _version: string, digest: string, _command: string, _invocation: string, input: unknown): Promise<BrokerExecution> => {
      assert.equal(digest, installed.archive!.archiveSha256); calls++; return { kind: 'immediate', status: 'completed', result: count(input) }
    }, onInvocation: receipts.update, recoverInvocation: receipts.recoverInvocation }
  const broker = createCapabilityBroker(dependencies)
  assert.deepEqual((await broker.handle({ action: 'search' }) as any).commands.map((c: any) => c.execution), ['immediate', 'job'])
  const first = await broker.handle(request)
  assert.deepEqual(first, { ok: true, action: 'invoke', kind: 'immediate', invocationId: request.invocationId, status: 'completed', result: { characters: 14, words: 3, lines: 2 } })
  assert.deepEqual(await broker.handle(request), first); assert.equal(calls, 1)
  const reopened = createCapabilityBroker({ ...dependencies, recoverInvocation: createCapabilityInvocationStore(disk).recoverInvocation })
  assert.deepEqual(await reopened.handle(request), first); assert.equal(calls, 1)
  assert.equal((await reopened.handle({ ...request, input: { text: 'changed' } }) as any).error.code, 'INVOCATION_CONFLICT')
  assert.equal((await broker.handle({ ...request, invocationId: 'bad', input: {} }) as any).error.code, 'INVALID_INPUT')
  assert.equal(calls, 1)
})

test('long command requires confirmation, returns an observable handle, and reports its eventual result', async () => {
  const updates: BrokerInvocationUpdate[] = []
  let completed: ((result: BrokerExecution) => void) | undefined, starts = 0, approved = false
  const disk = storage(), receipts = createCapabilityInvocationStore(disk)
  const broker = createCapabilityBroker({ listCapabilities: () => [{ module: { manifest: installed.manifest, Page: () => null }, installed }], execute: async () => { throw new Error('Legacy runner not expected') }, confirm: async () => approved,
    onInvocation: update => { updates.push(update); receipts.update(update) },
    executeArchive: async (_id, _version, _digest, _command, _invocation, _input, onStarted, onFinished) => { starts++; completed = onFinished; onStarted('job-1'); return { kind: 'job', taskId: 'job-1', status: 'running', result: null } },
  })
  const job = { ...request, invocationId: 'denied', commandId: 'collect', input: { title: 'Notes' } }
  assert.equal((await broker.handle(job) as any).error.code, 'CONFIRMATION_DENIED'); assert.equal(starts, 0)
  approved = true
  const handle = await broker.handle({ ...job, invocationId: 'approved' })
  assert.deepEqual(handle, { ok: true, action: 'invoke', kind: 'job', invocationId: 'approved', taskId: 'job-1', status: 'running' })
  receipts.rememberResponse({ ...job, invocationId: 'approved' }, handle)
  completed!({ kind: 'job', taskId: 'job-1', status: 'completed', result: { title: 'Notes', documents: 2, savedTo: 'Library' } })
  assert.equal(updates.at(-1)?.status, 'completed')
  assert.equal((createCapabilityInvocationStore(disk).recoverInvocation({ ...job, invocationId: 'approved' }) as any).status, 'completed')
  completed!({ kind: 'job', taskId: 'job-1', status: 'failed', result: null, error: 'Failure' })
  assert.equal((createCapabilityInvocationStore(disk).recoverInvocation({ ...job, invocationId: 'approved' }) as any).error.code, 'EXECUTION_FAILED')
  // A never-completed invocation is not resubmitted after a Host reload.
  receipts.update({ ...updates.at(-1)!, invocationId: 'lost', status: 'running', result: undefined })
  const lost = createCapabilityInvocationStore(disk).recoverInvocation({ ...job, invocationId: 'lost' }) as any
  assert.equal(lost.error.code, 'EXECUTION_INTERRUPTED')
})

test('execution SDK reuses a saved checkpoint and waits for Host persistence of a new one', async () => {
  const steps = new Map<string, any>(); let next = 0, result: unknown
  const call = async (method: string, input: any) => {
    if (method === 'execution.input') return { kind: 'job', executionId: 'job:2', input: { text: 'value' } }
    if (method === 'execution.stepBegin') { const id = String(++next); steps.set(id, input.key === 'cached' ? { status: 'completed', value: 4 } : { status: 'running' }); return id }
    if (method === 'execution.stepRead') return steps.get(input.id)
    if (method === 'execution.stepValue') { steps.set(input.id, { status: 'completed', value: input.value }); return }
    if (method === 'execution.complete') { result = input; return }
    throw new Error(method)
  }
  await executeIsolatedEntry({ run: async (_input: unknown, context: any) => {
    assert.equal(context.executionId, 'job:2')
    const first = await context.step('cached', () => { throw new Error('Saved operation must not repeat') })
    return context.step('new', async () => first + 2)
  } }, { runtime: { ready: async () => {} } }, call)
  assert.equal(result, 6)
  await assert.rejects(executeIsolatedEntry({}, { runtime: {} }, call), /export run/)
})

test('headless collection reads each approved document and publishes the combined note', async () => {
  const { run } = await import('../examples/isolated-text/collect.js')
  const read: string[] = [], published: any[] = []
  const grant = { id: 'selected', documents: [{ reference: { documentId: 'one', title: 'One' } }, { reference: { documentId: 'two', title: 'Two' } }] }
  const result = await run({ title: 'Collected' }, { step: async (_key: string, operation: () => Promise<unknown>) => operation(), host: {
    library: { requestSelection: async () => ({ status: 'selected', grant }) },
    documents: { readSelected: async (grantId: string, documentId: string) => {
      assert.equal(grantId, grant.id); const doc = grant.documents.find(item => item.reference.documentId === documentId)
      assert.ok(doc, 'Read requires the exact approved document ID'); read.push(documentId)
      return { ...doc, content: `${documentId} content` }
    }, publish: async (value: unknown) => { published.push(value) } },
  } } as any)
  assert.deepEqual(read, ['one', 'two']); assert.equal(published[0].content, '## One\n\none content\n\n---\n\n## Two\n\ntwo content')
  assert.deepEqual(result, { title: 'Collected', documents: 2, savedTo: 'Library / Collected notes' })
})
