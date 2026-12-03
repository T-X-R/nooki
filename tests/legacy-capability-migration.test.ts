import assert from 'node:assert/strict'
import test from 'node:test'
import { snapshotLegacyStorage } from '../src/platform/legacy-capability-storage.ts'
import { createTaskRunner } from '../src/platform/task-runner.ts'
import { run } from '../examples/checkpoint-demo/demo.js'
import { migrate } from '../examples/checkpoint-demo/migrate.js'
const flush=async()=>{for(let n=0;n<15;n++)await new Promise(resolve=>setImmediate(resolve))}

test('legacy snapshot copies only the approved namespace and preserves all original values',()=>{
  const values=new Map([['personal-workbench:capability:example.one:note','{"text":"Original"}'],['personal-workbench:capability:example.peer:note','"Private peer"'],['personal-workbench:capability:example.one-extra:note','"Other"']])
  const storage={get length(){return values.size},key:(i:number)=>[...values.keys()][i]??null,getItem:(key:string)=>values.get(key)??null}
  const before=[...values];assert.deepEqual({...snapshotLegacyStorage(storage,'example.one')},{note:{text:'Original'}});assert.deepEqual([...values],before)
  values.set('personal-workbench:capability:example.one:broken','not JSON');assert.throws(()=>snapshotLegacyStorage(storage,'example.one'),/invalid JSON/);assert.equal(values.size,4)
})

test('migrated checkpoint example retains legacy values and real runner retries only unfinished work',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const values=new Map<string,any>([['old-marker',true]]),published:any[]=[]
  const host={storage:{get:async(key:string)=>values.get(key)??null,set:async(key:string,value:any)=>{values.set(key,value)}},documents:{publish:async(value:any)=>{published.push(value)}}}
  await migrate({storage:host.storage,fromVersion:0,toVersion:1});assert.equal(values.get('old-marker'),true)
  let saved:any[]=[],calls=0
  const runner=createTaskRunner({read:async()=>saved,write:async records=>{saved=structuredClone([...records])},resolve:()=>({version:'2.0.0',definition:{run:async(input,context)=>{calls++;return run(input,{...context,host})}}}),cancelInvocation:async()=>{}})
  const id=await runner.start('com.example.checkpoint-demo','demo',{key:'new-marker',date:'2026-12-03'})
  await flush();t.mock.timers.tick(10000);await flush();await runner.settled(id)
  assert.equal(saved[0].status,'failed');assert.equal(published.length,0)
  await runner.retry(id,1);await runner.settled(id)
  assert.equal(saved[0].status,'completed');assert.equal(published.length,1);assert.equal(calls,2)
  assert.equal(values.get('old-marker'),true)
  const cancel=await runner.start('com.example.checkpoint-demo','demo',{key:'cancelled-marker',date:'2026-12-03'})
  await flush();await runner.cancel(cancel,1);t.mock.timers.tick(10000);await flush()
  assert.equal(runner.getSnapshot().find(item=>item.id===cancel)?.status,'cancelled');assert.equal(published.length,1)
})
