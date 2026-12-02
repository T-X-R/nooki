import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1150, height: 1000 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:1420'}/tests/ui/fixtures/weekly-drafts.html`)
  await page.waitForFunction(() => window.weeklyModules)
  await page.evaluate(async () => {
    const { mount, run, createTaskRunner, scheduleReview } = window.weeklyModules
    const qa = window.weeklyQA = { saved: {}, schedules: [], generations: 0, publications: [], loseReply: true }
    const agentHost = { agents: { start: async () => {
      qa.generations++
      return { status: 'started', run: { status: 'completed', result: { data: { draft: '# Weekly report\n\nCompleted: synthetic delivery.\n\nNext: review the draft.' } } } }
    } } }
    const runner = qa.runner = createTaskRunner({
      read: async () => [], write: async () => {}, cancelInvocation: async () => {},
      resolve: () => ({ version: '1.0.0', definition: { run: (input, ctx) => run(input, { ...ctx, host: agentHost }) } }),
    })
    const snapshot = id => ({ ...structuredClone(runner.getSnapshot().find(r => r.id === id)), controllable: true })
    const review = async (input, key) => scheduleReview.open({ requestId: key, name:'Weekly drafts',capabilityId:'example.weekly-drafts',version:'1.0.0',signal:new AbortController().signal,input,confirm: async () => { let s=qa.schedules.find(s=>s.id===key); if(!s){s={id:key,input,status:'active',nextAt:1796634000,last:null,reason:null};qa.schedules.push(s)}else{s.status='active'}return{status:'scheduled',schedule:s} } })
    const host = {
      environment:{getSnapshot:()=>({language:'en'})},
      storage:{get:async key=>structuredClone(qa.saved[key]??null),set:async(key,value)=>{qa.saved[key]=structuredClone(value)}},
      library:{requestSelection:async()=>({status:'selected',grant:{id:'grant',documents:[{reference:{kind:'library-document',documentId:'note',title:'Synthetic week notes',revision:'one',grantId:'grant'}}]}})},
      documents:{publish:async input=>{qa.publications.push(input)}},
      schedules:{
        list:async()=>structuredClone(qa.schedules),
        create:async(input,options)=>{const old=qa.schedules.find(s=>s.id===options.idempotencyKey);if(old)return{status:'scheduled',schedule:old};const result=await review(input,options.idempotencyKey);if(result.status==='scheduled'&&qa.loseReply){qa.loseReply=false;throw new Error('OUTCOME_UNKNOWN: schedule reply lost')}return result},
        pause:async id=>{qa.schedules.find(s=>s.id===id).status='paused'},
        resume:async id=>review(qa.schedules.find(s=>s.id===id).input,id),
        remove:async id=>{qa.schedules.find(s=>s.id===id).status='removed'},
      },
      jobs:{list:async()=>({items:runner.getSnapshot().map(r=>snapshot(r.id)),nextCursor:null}),get:async id=>snapshot(id),subscribe:(id,fn)=>{queueMicrotask(()=>fn(snapshot(id)));return runner.subscribe(()=>fn(snapshot(id)))},cancel:async(id,attempt)=>runner.cancel(id,attempt)},
    }
    window.remountWeekly=async()=>{qa.dispose?.();qa.dispose=await mount({root:document.getElementById('root'),host})}
    window.fireWeekly=async()=>{const s=qa.schedules[0];if(s.status!=='active')return;const id=await runner.start('example.weekly-drafts','draft',s.input.input,undefined,{id:`scheduled-${s.id}`,context:'scope',scheduleId:s.id,scheduledAt:1796634000,effect:'draft',admission:{label:'schedule-host',requestId:`scheduled-${s.id}`}});await runner.settled(id)}
    await window.remountWeekly()
  })
  await page.getByRole('button',{name:'Choose notes',exact:true}).click()
  await page.getByLabel('Timezone',{exact:true}).fill('Asia/Shanghai')
  await page.getByRole('button',{name:'Review schedule',exact:true}).click()
  await page.getByRole('dialog').waitFor()
  assert.equal(await page.evaluate(()=>window.weeklyQA.schedules.length),0)
  await page.screenshot({path:'/tmp/nooki-weekly-schedule-review.png',fullPage:true})
  await page.getByRole('button',{name:'Cancel',exact:true}).click()
  assert.equal(await page.evaluate(()=>window.weeklyQA.schedules.length),0)
  await page.getByRole('button',{name:'Retry same schedule',exact:true}).click()
  await page.getByRole('button',{name:'Authorize and enable',exact:true}).click()
  await page.getByRole('alert').filter({hasText:'reply lost'}).waitFor()
  await page.evaluate(()=>window.remountWeekly())
  await page.getByRole('button',{name:'Retry same schedule',exact:true}).click()
  await page.getByRole('button',{name:'Pause',exact:true}).waitFor()
  assert.equal(await page.evaluate(()=>window.weeklyQA.schedules.length),1)
  await page.evaluate(async()=>{await window.fireWeekly();await window.fireWeekly()})
  assert.equal(await page.evaluate(()=>window.weeklyQA.generations),1)
  assert.equal(await page.evaluate(()=>window.weeklyQA.publications.length),0)
  await page.getByRole('button',{name:'Refresh',exact:true}).click()
  await page.getByRole('button',{name:/Weekly report · completed/}).click()
  await page.locator('[data-preview]').filter({hasText:'synthetic delivery'}).waitFor()
  await page.getByRole('button',{name:'Publish selected draft',exact:true}).click()
  await page.getByRole('status').filter({hasText:'Published to Library'}).waitFor()
  await page.getByRole('button',{name:'Pause',exact:true}).click()
  await page.getByRole('button',{name:'Review and resume',exact:true}).waitFor()
  await page.getByRole('button',{name:'Review and resume',exact:true}).click()
  await page.getByRole('button',{name:'Authorize and enable',exact:true}).click()
  await page.getByRole('button',{name:'Remove',exact:true}).click()
  await page.evaluate(()=>window.fireWeekly())
  assert.equal(await page.evaluate(()=>window.weeklyQA.generations),1)
  await page.screenshot({path:'/tmp/nooki-weekly-drafts-ui.png',fullPage:true})
  assert.deepEqual(errors,[])
  console.log('Weekly drafts: actual page + Host review + Job/runner, dismissal, lost approval reply/reopen, deduplicated occurrence, explicit publication and pause/reviewed resume/removal passed (synthetic Host/Codex).')
} finally { await browser.close() }
