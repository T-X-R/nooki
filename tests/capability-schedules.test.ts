import test from 'node:test'
import assert from 'node:assert/strict'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'
import { scheduleReview } from '../src/platform/schedule-review.ts'
import { createTaskRunner } from '../src/platform/task-runner.ts'
import { run } from '../examples/isolated-weekly-report/draft.js'

test('schedule SDK freezes approval intent and keeps pause/remove separate from resume review', async () => {
  let bytes = Buffer.alloc(0); const calls: any[] = []
  const host = await createIsolatedHost(async (method: string, input: any) => {
    calls.push({ method, input })
    if (method === 'environment.get') return { language: 'en' }
    if (method === 'services.read') return { hex: bytes.subarray(input.offset,input.offset+16384).toString('hex') }
    if (method === 'services.close') return null
    const value = ['schedules.create','schedules.resume'].includes(method) ? { status:'pending',requestId:'review' } : method === 'review.result' ? { status:'scheduled',schedule:{id:'one',status:'active'} } : {id:'one',status:'paused'}
    bytes=Buffer.from(JSON.stringify(value));return{id:'transfer',bytes:bytes.length}
  })
  const input={title:'Original',effect:'draft'};const result=host.schedules.create(input,{idempotencyKey:'one'});input.title='Changed'
  assert.equal((await result).status,'scheduled');assert.equal(calls.find(c=>c.method==='schedules.create').input.input.title,'Original')
  await host.schedules.pause('one');await host.schedules.resume('one');await host.schedules.remove('one')
  assert.equal(calls.filter(c=>c.method==='review.result').length,2)
})

test('schedule dismissal creates nothing; weekly Job uses scoped Codex and returns an unpublished draft', async () => {
  let approvals=0
  const request={requestId:'one',name:'Weekly',capabilityId:'example.weekly',version:'1.0.0',signal:new AbortController().signal,input:{title:'Weekly',job:'draft',input:{},timezone:'Asia/Shanghai',weekday:5,hour:17,minute:0,missedRun:'skip' as const,sourcePolicy:'selected-snapshots' as const,effect:'draft' as const},confirm:async()=>{approvals++;return{status:'dismissed' as const}}}
  const pending=scheduleReview.open(request);scheduleReview.complete(request,{status:'dismissed'});assert.deepEqual(await pending,{status:'dismissed'});assert.equal(approvals,0)
  const input={title:'Weekly',agent:{agentId:'codex',instructions:'Use only selected notes',sources:[]}},calls:any[]=[]
  const host = { agents: { start: async (proposal: any, options: any) => {
    calls.push({ proposal, options })
    return { status: 'started', run: { status: 'completed', result: { data: { draft: 'Reviewed synthetic report' } } } }
  } } }
  const result = await run(input, { executionId: 'scheduled-one:1', signal: new AbortController().signal, step: async (_key: any, work: any) => work(), host })
  assert.equal(result.draft,'Reviewed synthetic report');assert.deepEqual(calls,[{proposal:input.agent,options:{idempotencyKey:'scheduled-one:1'}}])
})

test('scheduled Job identity survives duplicate admission and cannot be replayed as a retry', async () => {
  let runs=0
  const runner=createTaskRunner({read:async()=>[],write:async()=>{},resolve:()=>({version:'1.0.0',definition:{run:async()=>{runs++;throw new Error('Synthetic failure')}}}),cancelInvocation:async()=>{}})
  const options={id:'scheduled-one',context:'scope',scheduleId:'one',schedulePolicy:'approved-policy',scheduledAt:100,effect:'draft' as const,admission:{label:'schedule-host',requestId:'scheduled-one'}}
  const id=await runner.start('example.weekly','draft',{},undefined,options);await runner.settled(id)
  assert.equal(await runner.start('example.weekly','draft',{},undefined,options),id);assert.equal(runs,1)
  assert.equal(runner.getSnapshot()[0].scheduleId,'one');assert.equal(runner.getSnapshot()[0].schedulePolicy,'approved-policy');assert.equal(runner.getSnapshot()[0].executionEffect,'draft')
  await assert.rejects(runner.retry(id),/Scheduled occurrences cannot replay/)
})
