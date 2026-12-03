import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1050, height: 850 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:5174'}/tests/ui/fixtures/checkpoint-demo.html`)
  await page.waitForFunction(() => window.checkpointModules)
  await page.evaluate(async () => {
    const { mount, run, createTaskRunner } = window.checkpointModules
    const qa = window.checkpointQA = { values: {}, published: [], calls: 0, loseReply: true, saved: [] }
    const host = {
      environment: { getSnapshot: () => ({ language: 'en', theme: 'light' }), subscribe: () => () => {} },
      storage: { get: async key => structuredClone(qa.values[key] ?? null), set: async (key,value) => { qa.values[key] = structuredClone(value) }, remove: async key => { delete qa.values[key] } },
      documents: { publish: async value => { qa.published.push(value) } },
    }
    const runner = qa.runner = createTaskRunner({ read: async () => qa.saved, write: async records => { qa.saved = structuredClone(records) }, resolve: () => ({ version: '2.0.0', definition: { run: async (input, context) => { qa.calls++; return run(input, { ...context, host }) } } }), cancelInvocation: async () => {} })
    const snapshot = id => ({ ...structuredClone(runner.getSnapshot().find(job => job.id === id)), controllable: true })
    host.jobs = {
      start: async (job,input,options) => { const id = await runner.start('com.example.checkpoint-demo',job,input,undefined,{ id:options.idempotencyKey,context:'test',admission:{label:'page',requestId:'request'} }); if(qa.loseReply){qa.loseReply=false;throw new Error('OUTCOME_UNKNOWN: reply lost')}return snapshot(id) },
      get: async id => snapshot(id), list: async () => ({ items: runner.getSnapshot().map(item=>snapshot(item.id)), nextCursor: null }),
      retry: async (id,attempt) => { await runner.retry(id,attempt); return snapshot(id) }, cancel: async (id,attempt) => { await runner.cancel(id,attempt); return snapshot(id) },
      subscribe: (id,listener) => runner.subscribe(()=>listener(snapshot(id))),
    }
    window.remountCheckpoint = async () => { qa.dispose?.(); qa.dispose = await mount({ root: document.getElementById('root'), host }) }
    await window.remountCheckpoint()
  })
  await page.getByRole('button', { name:'Run demo',exact:true }).click()
  await page.getByRole('alert').filter({ hasText:'reply lost' }).waitFor()
  await page.evaluate(()=>window.remountCheckpoint())
  await page.getByRole('button', { name:'Retry original request',exact:true }).click()
  await page.getByRole('button', { name:'Retry this attempt',exact:true }).waitFor()
  assert.equal(await page.evaluate(()=>window.checkpointQA.calls),1)
  await page.getByRole('button', { name:'Retry this attempt',exact:true }).click()
  await page.getByRole('status').filter({ hasText:'completed' }).waitFor({timeout:5000})
  assert.equal(await page.evaluate(()=>window.checkpointQA.published.length),1)
  await page.evaluate(()=>window.remountCheckpoint())
  assert.equal(await page.evaluate(()=>window.checkpointQA.calls),2)
  await page.getByRole('button', { name:'Run demo',exact:true }).click()
  await page.getByRole('button', { name:'Cancel run',exact:true }).click()
  await page.getByRole('status').filter({hasText:'cancelled'}).waitFor()
  assert.equal(await page.evaluate(()=>window.checkpointQA.published.length),1)
  await page.screenshot({path:'/tmp/nooki-checkpoint-ui.png',fullPage:true})
  assert.deepEqual(errors,[])
  console.log('Checkpoint page + actual Job/runner: uncertain start/reopen, one preparation, explicit retry/publication, retained result and cancellation passed (synthetic Host storage).')
} finally { await browser.close() }
