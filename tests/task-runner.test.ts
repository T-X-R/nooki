import assert from 'node:assert/strict'
import test from 'node:test'
import { createTaskRunner, type TaskJob } from '../src/platform/task-runner.ts'
import type { TaskRecord } from '../packages/capability-contract/src/index.ts'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((next) => { resolve = next })
  return { promise, resolve }
}

function fixture(definition: TaskJob, initial: TaskRecord[] = []) {
  let saved = initial
  let enabled = true
  let version = '0.1.0'
  const cancelled: string[] = []
  const runner = createTaskRunner({
    read: async () => structuredClone(saved),
    write: async (records) => { saved = structuredClone([...records]) },
    resolve: () => {
      if (!enabled) throw new Error('Disabled')
      return { version, definition }
    },
    cancelInvocation: async (id) => { cancelled.push(id) },
  })
  return { runner, saved: () => saved, cancelled, disable: () => { enabled = false }, upgrade: () => { version = '0.2.0' } }
}

test('a stable page request survives lost replies and restart without replaying work', async () => {
  let calls=0
  const options={id:'native-job-id',context:'native-installation',admission:{label:'page',requestId:'request'}}
  const first=fixture({run:async()=>{calls++;return 'saved'}})
  const ids=await Promise.all([first.runner.start('example.notes','collect',{a:1,b:2},undefined,options),first.runner.start('example.notes','collect',{b:2,a:1},undefined,options)])
  await first.runner.settled(ids[0]);assert.equal(ids[0],ids[1]);assert.equal(calls,1)
  const reopened=fixture({run:async()=>{calls++}},first.saved())
  assert.equal(await reopened.runner.start('example.notes','collect',{a:1,b:2},undefined,options),ids[0])
  assert.equal(calls,1);assert.equal(reopened.saved().length,1)
  await assert.rejects(reopened.runner.start('example.notes','collect',{a:2},undefined,options),/different input/)
})

test('native admission failure prevents execution and exact retry does not add another attempt', async () => {
  let calls=0, deny=true
  const runner=createTaskRunner({read:async()=>[],write:async(_,admission)=>{if(admission&&deny)throw new Error('Page revoked')},resolve:()=>({version:'1',definition:{run:async()=>{calls++;throw new Error('Retry explicitly')}}}),cancelInvocation:async()=>{}})
  const admission={label:'page',requestId:'request'},options={id:'job',context:'scope',admission}
  await assert.rejects(runner.start('example.notes','collect',{},undefined,options),/revoked/);assert.equal(calls,0)
  deny=false;await runner.start('example.notes','collect',{},undefined,options);await runner.settled('job')
  await runner.retry('job',1,admission);await runner.settled('job');assert.equal(calls,2)
  await runner.retry('job',1,admission);assert.equal(calls,2);assert.equal(runner.getSnapshot()[0].attempt,2)
  await assert.rejects(runner.cancel('job',1),/attempt changed/)
})

test('tasks continue without subscribers and retry only the failed publication step', async () => {
  let generated = 0
  let published = 0
  const { runner } = fixture({ run: async (_, { step }) => {
    const summary = await step('generate', async () => { generated++; return 'report' })
    await step('publish', async () => { if (++published === 1) throw new Error('disk full'); return null })
    return summary
  } })
  const id = await runner.start('test.job', 'review', {})
  await runner.settled(id)
  assert.equal(runner.getSnapshot()[0].status, 'failed')
  await runner.retry(id)
  await runner.settled(id)
  assert.equal(runner.getSnapshot()[0].result, 'report')
  assert.equal(generated, 1)
  assert.equal(published, 2)
})

test('cancellation reaches native execution and late results cannot publish or complete', async () => {
  const pending = deferred<string>()
  const entered = deferred<void>()
  let published = false
  const { runner, cancelled } = fixture({ run: async (_, { step }) => {
    await step('generate', async () => { entered.resolve(); return pending.promise })
    await step('publish', async () => { published = true })
  } })
  const id = await runner.start('test.job', 'review', {})
  await entered.promise
  await runner.cancel(id)
  pending.resolve('late')
  await runner.settled(id)
  assert.deepEqual(cancelled, [`${id}:1`])
  assert.equal(published, false)
  assert.equal(runner.getSnapshot()[0].status, 'cancelled')
  assert.deepEqual(runner.getSnapshot()[0].checkpoints, {})
})

test('restart marks a running task interrupted without executing any business code', async () => {
  const pending = deferred<void>()
  const first = fixture({ run: async () => pending.promise })
  const id = await first.runner.start('test.job', 'review', {})
  let calls = 0
  const second = fixture({ run: async () => { calls++ } }, first.saved())
  await second.runner.initialize()
  assert.equal(second.runner.getSnapshot()[0].status, 'interrupted')
  assert.equal(calls, 0)
  await first.runner.cancel(id)
  pending.resolve()
})

test('restart reconnects durable work using the original execution identity without rerunning it', async () => {
  const pending = deferred<void>()
  const first = fixture({ run: async () => pending.promise })
  const id = await first.runner.start('conversation', 'respond', { message: 'Original request' })
  const recovered = deferred<string>()
  let executions = 0
  const identities: string[] = []
  const second = fixture({ run: async () => { executions++; }, recover: async (_, { executionId }) => { identities.push(executionId); return recovered.promise } }, first.saved())
  await second.runner.initialize()
  assert.equal(second.runner.getSnapshot()[0].status, 'running')
  assert.deepEqual(identities, [`${id}:1`])
  assert.equal(executions, 0)
  recovered.resolve('Finished in the background')
  await second.runner.settled(id)
  assert.equal(second.runner.getSnapshot()[0].result, 'Finished in the background')
  assert.equal(second.runner.getSnapshot()[0].attempt, 1)
  await first.runner.cancel(id); pending.resolve()
})

test('manual reconnect never invokes run and cancellation still reaches the recovered observer', async () => {
  const entered = deferred<void>(), finish = deferred<void>()
  let runs = 0
  const first = fixture({ run: async () => { throw new Error('Connection lost') } })
  const id = await first.runner.start('conversation', 'respond', {})
  await first.runner.settled(id)
  const second = fixture({ run: async () => { runs++; }, recover: async () => { entered.resolve(); return finish.promise } }, first.saved())
  await second.runner.initialize()
  assert.equal(second.runner.getSnapshot()[0].status, 'failed')
  await second.runner.reconnect(id); await entered.promise
  assert.equal(runs, 0)
  await second.runner.cancel(id); finish.resolve(); await second.runner.settled(id)
  assert.deepEqual(second.cancelled, [`${id}:2`])
  assert.equal(second.runner.getSnapshot()[0].status, 'cancelled')
})

test('concurrent starts cannot duplicate a running job and lifecycle changes stop it', async () => {
  const pending = deferred<void>()
  const { runner, disable } = fixture({ run: async () => pending.promise })
  const starts = await Promise.allSettled([runner.start('test.job', 'review', {}), runner.start('test.job', 'review', {})])
  assert.equal(starts.filter((item) => item.status === 'fulfilled').length, 1)
  await runner.withCapabilityStopped('test.job', async () => {
    await assert.rejects(runner.start('test.job', 'review', {}))
    disable()
  })
  assert.equal(runner.getSnapshot()[0].status, 'cancelled')
  await assert.rejects(runner.retry(runner.getSnapshot()[0].id), /Disabled/)
  pending.resolve()
})

test('a task checkpoint cannot be replayed with a different package version', async () => {
  const { runner, upgrade } = fixture({ run: async () => { throw new Error('retry me') } })
  const id = await runner.start('test.job', 'review', {})
  await runner.settled(id)
  upgrade()
  await assert.rejects(runner.retry(id), /different capability version/)
})

test('a failure to persist the initial task prevents all execution', async () => {
  let called = false
  const runner = createTaskRunner({
    read: async () => [], write: async () => { throw new Error('disk full') },
    resolve: () => { called = true; throw new Error('must not execute') },
    cancelInvocation: async () => {},
  })
  await assert.rejects(runner.start('test.job', 'review', {}), /disk full/)
  assert.equal(called, false)
})

test('data maintenance blocks task starts and refuses to replace data while work is running', async () => {
  const gate = deferred<void>()
  const { runner } = fixture({ run: async () => gate.promise })
  const id = await runner.start('com.personal.notes', 'job', {})
  await assert.rejects(runner.withMaintenance(async () => {}), /Stop running tasks/)
  await runner.cancel(id); gate.resolve(); await runner.settled(id)
  await runner.withMaintenance(async () => { await assert.rejects(runner.start('com.personal.notes', 'job', {}), /maintenance/) })
  const next = await runner.start('com.personal.notes', 'job', {})
  await runner.settled(next)
  assert.equal(runner.getSnapshot().find((r) => r.id === next)?.status, 'completed')
})

test('pending child cancellation is visible and blocks retry until the same attempt reconciles',async()=>{
  const gate=deferred<void>();let pending=true,calls=0
  const runner=createTaskRunner({read:async()=>[],write:async()=>{},
    resolve:()=>({version:'1.0.0',definition:{run:async()=>{calls++;await gate.promise}}}),
    cancelInvocation:async()=>({pending}),prepareRetry:async()=>{if(pending)throw new Error('Agent cancellation is pending confirmation')}})
  const id=await runner.start('example.meeting','notes',{});await new Promise(resolve=>setImmediate(resolve))
  await runner.cancel(id)
  assert.match(runner.getSnapshot()[0].error!,/pending confirmation/)
  await assert.rejects(runner.retry(id),/pending confirmation/);assert.equal(calls,1)
  pending=false;gate.resolve();await runner.settled(id);await runner.retry(id);await runner.settled(id)
  assert.equal(calls,2);assert.equal(runner.getSnapshot()[0].attempt,2)
})

test('cancelling a parent stops its dependent tree and rejects late work or detached retries', async () => {
  const gate=deferred<void>(), cancelled:string[]=[];let writes=0
  const runner=createTaskRunner({read:async()=>[],write:async()=>{},resolve:()=>({version:'1',definition:{run:async(_,context)=>{await gate.promise;await context.step('late',async()=>{writes++})}}}),cancelInvocation:async id=>{cancelled.push(id)}})
  const parent=await runner.start('example.tree','parent',{})
  const admission={label:'job',requestId:'child'}
  const child=await runner.start('example.tree','child',{},undefined,{id:'child',context:'scope',parentExecutionId:`${parent}:1`,admission})
  const leaf=await runner.start('example.tree','leaf',{},undefined,{id:'leaf',context:'scope',parentExecutionId:`${child}:1`,admission})
  await runner.cancel(parent);assert.ok(runner.getSnapshot().every(record=>record.status==='cancelled'))
  assert.deepEqual(cancelled,[`${parent}:1`])
  await assert.rejects(runner.start('example.tree','late',{},undefined,{id:'late',context:'scope',parentExecutionId:`${child}:1`,admission}),/Parent Job/)
  await assert.rejects(runner.retry(child),/Parent Job/)
  gate.resolve();await Promise.all([runner.settled(parent),runner.settled(child),runner.settled(leaf)]);assert.equal(writes,0)
})

for (const pending of [false,true]) test(`parent completion stops unfinished children and reports pending cancellation=${pending}`,async()=>{
  const parentGate=deferred<void>(),childGate=deferred<void>()
  const runner=createTaskRunner({read:async()=>[],write:async()=>{},resolve:(_,job)=>({version:'1',definition:{run:async()=>{await(job==='parent'?parentGate.promise:childGate.promise);return 'done'}}}),cancelInvocation:async()=>({pending}),prepareRetry:async()=>{if(pending)throw new Error('pending confirmation')}})
  const parent=await runner.start('example.tree','parent',{})
  await runner.start('example.tree','child',{},undefined,{id:'child',context:'scope',parentExecutionId:`${parent}:1`,admission:{label:'job',requestId:'child'}})
  parentGate.resolve();await runner.settled(parent)
  assert.equal(runner.getSnapshot().find(record=>record.id==='child')?.status,'cancelled')
  const record=runner.getSnapshot().find(record=>record.id===parent)!
  assert.equal(record.status,pending?'failed':'completed')
  if(pending){assert.match(record.error!,/pending confirmation/);await assert.rejects(runner.retry(parent),/pending confirmation/)}
  childGate.resolve();await runner.settled('child')
})

test('an explicit parent retry reuses a stopped child identity and rebinds only its new attempt',async()=>{
  const gates=[deferred<void>(),deferred<void>()];let parentCalls=0,childCalls=0
  const runner=createTaskRunner({read:async()=>[],write:async()=>{},resolve:(_,job)=>({version:'1',definition:{run:async()=>{if(job==='child'){if(++childCalls===1)throw new Error('Read unavailable');return 'child result'}const attempt=parentCalls++;await gates[attempt].promise;if(attempt===0)throw new Error('Child failed');return 'parent result'}}}),cancelInvocation:async()=>{},prepareRetry:async()=>{}})
  const parent=await runner.start('example.tree','parent',{}),admission={label:'job',requestId:'request'}
  const options={id:'child',context:'scope',parentExecutionId:`${parent}:1`,admission}
  await runner.start('example.tree','child',{},undefined,options);await runner.settled('child')
  gates[0].resolve();await runner.settled(parent);await runner.retry(parent)
  assert.equal(await runner.start('example.tree','child',{},undefined,{...options,parentExecutionId:`${parent}:2`}), 'child');assert.equal(childCalls,1)
  await runner.retry('child',1,admission,`${parent}:2`);await runner.settled('child')
  const child=runner.getSnapshot().find(record=>record.id==='child')!
  assert.equal(child.attempt,2);assert.equal(child.parentExecutionId,`${parent}:2`);assert.equal(child.result,'child result')
  gates[1].resolve();await runner.settled(parent);assert.equal(runner.getSnapshot().find(record=>record.id===parent)?.status,'completed')
})
