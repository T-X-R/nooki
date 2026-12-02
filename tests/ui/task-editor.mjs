import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 850 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  const base = process.env.UI_BASE_URL || 'http://127.0.0.1:1420'
  await page.goto(`${base}/tests/ui/fixtures/isolated-page.html`)
  await page.waitForFunction(() => window.qa.calls.some(call => call.command === 'isolated_page_open'))
  await page.evaluate(() => { window.qa.offer = { requestId: 'tasks', kind: 'board', capabilityId: 'example.editor', version: '1.0.0', name: 'Task notes' }; window.qa.details = { purpose: 'Edit a task draft', operations: ['read', 'update'], limit: 1 } })
  await page.getByRole('dialog', { name: 'Choose tasks to authorize' }).waitFor()
  assert.match(await page.getByRole('dialog').innerText(), /read task summary、edit draft title and description/)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Authorize selected tasks' }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.goto(`${base}/tests/ui/fixtures/task-editor.html`)
  await page.evaluate(async () => {
    const { mount } = await import('/examples/isolated-task-editor/main.js')
    const qa = { calls: [], values: {}, tasks: [], receipts: {}, loseReply: true, dismiss: false, readonly: false, writes: 0 }
    window.editor = qa
    const host = {
      environment: { getSnapshot: () => ({ language: 'en' }), subscribe: () => () => {} },
      storage: { get: async key => structuredClone(qa.values[key] ?? null), set: async (key, value) => { qa.values[key] = structuredClone(value) }, remove: async key => { delete qa.values[key] } },
      board: {
        list: async () => ({ items: structuredClone(qa.tasks), nextCursor: null }),
        get: async target => structuredClone(qa.tasks.find(task => task.id === target.item.id)),
        requestSelection: async request => {
          qa.calls.push({ method: 'select', request })
          if (qa.dismiss) return { status: 'dismissed' }
          let task = qa.tasks.find(task => task.id === 'foreign')
          if (!task) { task = { id: 'foreign', revision: 1, title: 'Existing task', description: 'Host draft', status: 'todo', editable: true, grantId: 'approved' }; qa.tasks.push(task) }
          if (qa.readonly) { task.status = 'running'; task.editable = false }
          return { status: 'selected', grant: { id: 'approved', items: [{ id: task.id, revision: task.revision }] } }
        },
        create: async (input, options) => {
          qa.calls.push({ method: 'create', input: structuredClone(input), options })
          if (qa.receipts[options.idempotencyKey]) return qa.receipts[options.idempotencyKey]
          const task = { ...input, id: 'own', revision: 1, status: 'todo', archived: false, editable: true }; qa.tasks.push(task); qa.writes++
          const result = { id: task.id, revision: 1 }; qa.receipts[options.idempotencyKey] = result
          if (qa.loseReply) { qa.loseReply = false; throw new Error('OUTCOME_UNKNOWN: lost save reply') } return result
        },
        update: async (input, options) => {
          qa.calls.push({ method: 'update', input: structuredClone(input), options })
          const task = qa.tasks.find(task => task.id === input.item.id); Object.assign(task, input.patch); task.revision++; qa.writes++
          return { id: task.id, revision: task.revision }
        },
      },
    }
    window.remount = () => mount({ root: document.getElementById('root'), host })
    await window.remount()
  })
  await page.getByLabel('Title', { exact: true }).fill('Follow up')
  await page.getByLabel('Description', { exact: true }).fill('Prepare notes')
  await page.getByRole('button', { name: 'Save draft', exact: true }).click()
  await page.getByRole('alert').filter({ hasText: 'lost save reply' }).waitFor()
  await page.evaluate(() => window.remount())
  await page.getByRole('button', { name: 'Retry same save' }).click()
  await page.getByRole('status').filter({ hasText: 'Saved to the task board' }).waitFor()
  let qa = await page.evaluate(() => window.editor)
  assert.equal(qa.writes, 1); assert.deepEqual(qa.calls[0], qa.calls[1]); assert.deepEqual(qa.values, {})
  await page.getByRole('button', { name: 'Follow up', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Updated follow up')
  await page.getByRole('button', { name: 'Save draft', exact: true }).click()
  await page.getByRole('button', { name: 'Updated follow up', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Choose existing task' }).click()
  await page.getByLabel('Description', { exact: true }).fill('Edited host notes')
  await page.getByRole('button', { name: 'Save draft', exact: true }).click()
  await page.waitForFunction(() => window.editor.writes === 3)
  qa = await page.evaluate(() => window.editor)
  assert.equal(qa.calls.filter(call => call.method === 'update').at(-1).input.grantId, 'approved')
  assert.equal(qa.tasks.find(task => task.id === 'foreign').description, 'Edited host notes')
  await page.evaluate(() => { window.editor.readonly = true })
  await page.getByRole('button', { name: 'Choose existing task' }).click()
  assert.equal(await page.getByRole('button', { name: 'Save draft', exact: true }).isEnabled(), false)
  await page.screenshot({ path: '/tmp/nooki-board-access-ui.png' })
  assert.deepEqual(errors, [])
  console.log('Task editor passed: actual Host review text, create/reopen, exact retained retry after lost reply, own/selected edit and read-only task (synthetic Host).')
} finally { await browser.close() }
