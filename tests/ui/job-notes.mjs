import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 850 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:1420'}/tests/ui/fixtures/task-editor.html`)
  await page.evaluate(async () => {
    const { mount } = await import('/examples/isolated-job-notes/main.js')
    const { run } = await import('/examples/isolated-job-notes/collect.js')
    const { createTaskRunner } = await import('/src/platform/task-runner.ts')
    const qa = window.jobsQA = { values: {}, calls: 0, selections: 0, publications: 0, loseReply: true, failPublish: true, saved: [], listeners: new Set(), wait: false }
    const workHost = {
      library: { requestSelection: async () => { qa.selections++; if (qa.wait) await new Promise(resolve => { qa.release = resolve }); return { status: 'selected', grant: { id: 'grant', documents: [{ reference: { documentId: 'note' } }] } } } },
      documents: { readSelected: async () => ({ reference: { title: 'Original' }, content: 'Synthetic notes only' }), publish: async input => { qa.publications++; if (qa.failPublish) { qa.failPublish = false; throw new Error('Publication unavailable') } qa.saved.push(input) } },
    }
    const runner = qa.runner = createTaskRunner({ read: async () => [], write: async () => {}, resolve: () => ({ version: '1.0.0', definition: { run: async (input, context) => { qa.calls++; return run(input, { ...context, host: workHost }) } } }), cancelInvocation: async () => {} })
    const snapshot = id => ({ ...structuredClone(runner.getSnapshot().find(job => job.id === id)), controllable: true })
    const host = {
      environment: { getSnapshot: () => ({ language: 'en', theme: 'light' }), subscribe: () => () => {} },
      storage: { get: async key => structuredClone(qa.values[key] ?? null), set: async (key, value) => { qa.values[key] = structuredClone(value) }, remove: async key => { delete qa.values[key] } },
      jobs: {
        start: async (job, input, options) => { const id = await runner.start('example.job-notes', job, input, undefined, { id: options.idempotencyKey, context: 'test', admission: { label: 'page', requestId: 'test' } }); if (qa.loseReply) { qa.loseReply = false; throw new Error('OUTCOME_UNKNOWN: start reply lost') } return snapshot(id) },
        get: async id => snapshot(id), list: async () => ({ items: runner.getSnapshot().map(job => snapshot(job.id)), nextCursor: null }),
        cancel: async (id, attempt) => { await runner.cancel(id, attempt); return snapshot(id) },
        retry: async (id, attempt) => { await runner.retry(id, attempt); return snapshot(id) },
        subscribe: (id, callback) => { const stop = runner.subscribe(() => callback(snapshot(id))); qa.listeners.add(stop); return stop },
      },
    }
    window.remountJobs = async () => { for (const stop of qa.listeners) stop(); qa.listeners.clear(); await mount({ root: document.getElementById('root'), host }) }
    await window.remountJobs()
  })
  await page.getByLabel('Bundle title').fill('Weekly reading')
  await page.getByRole('button', { name: 'Collect selected notes', exact: true }).click()
  await page.waitForFunction(() => window.jobsQA.runner.getSnapshot()[0]?.status === 'failed')
  await page.getByRole('alert').filter({ hasText: 'reply lost' }).waitFor()
  await page.evaluate(() => window.remountJobs())
  assert.equal(await page.getByLabel('Bundle title').inputValue(), 'Weekly reading')
  await page.getByRole('button', { name: 'Retry same request', exact: true }).click()
  await page.getByRole('button', { name: 'Retry this attempt', exact: true }).waitFor()
  assert.equal(await page.evaluate(() => window.jobsQA.calls), 1)
  await page.getByRole('button', { name: 'Retry this attempt', exact: true }).click()
  await page.waitForFunction(() => window.jobsQA.runner.getSnapshot()[0]?.status === 'completed')
  await page.getByRole('status').filter({ hasText: 'Completed' }).waitFor()
  assert.deepEqual(await page.evaluate(() => ({ calls: window.jobsQA.calls, selections: window.jobsQA.selections, publications: window.jobsQA.publications, saved: window.jobsQA.saved.length })), { calls: 2, selections: 1, publications: 2, saved: 1 })
  await page.evaluate(() => window.remountJobs())
  assert.equal(await page.evaluate(() => window.jobsQA.calls), 2)
  await page.evaluate(() => { window.jobsQA.wait = true })
  await page.getByLabel('Bundle title').fill('Later notes')
  await page.getByRole('button', { name: 'Collect selected notes', exact: true }).click()
  await page.getByRole('button', { name: 'Cancel Job', exact: true }).click()
  await page.getByRole('status').filter({ hasText: 'Cancelled' }).waitFor()
  await page.evaluate(() => window.jobsQA.release())
  assert.equal(await page.evaluate(() => window.jobsQA.saved.length), 1)
  assert.deepEqual(errors, [])
  await page.screenshot({ path: '/tmp/nooki-job-notes-ui.png', fullPage: true })
  console.log('Note bundles: exact start replay after reopen, checkpoint retry/publication, retained history and cancellation passed with synthetic Host data.')
} finally { await browser.close() }
