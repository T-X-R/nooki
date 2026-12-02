import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 850 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:5173'}/tests/ui/fixtures/isolated-page.html`)
  await page.waitForFunction(() => window.qa.calls.some(call => call.command === 'isolated_page_open'))
  const offer = async (kind, details) => {
    await page.evaluate(({ kind, details }) => { window.qa.offer = { requestId: kind, kind, name: 'Notes and follow-up', capabilityId: 'example.work', version: '1.0.0' }; window.qa.details = details }, { kind, details })
    await page.getByRole('dialog').waitFor()
    assert.equal(await page.evaluate(() => window.qa.calls.filter(call => call.command === 'isolated_page_visible').at(-1).args.visible), false)
  }
  const done = async () => {
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await page.waitForFunction(() => window.qa.calls.filter(call => call.command === 'isolated_page_visible').at(-1).args.visible === true)
  }
  await offer('agent', { agentId: 'codex', instructions: 'Prepare synthetic notes', sources: [] })
  await page.getByRole('button', { name: 'Confirm and run', exact: true }).click(); await done()
  await offer('board', { purpose: 'Attach notes', limit: 1 })
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Authorize selected tasks', exact: true }).click(); await done()
  assert.deepEqual(await page.evaluate(() => window.qa.calls.find(call => call.command === 'isolated_offer_confirm' && call.args.requestId === 'board').args.choice), [{ id: 'task', revision: 7 }])
  await offer('delegation', { title: 'Follow up', description: 'Retained notes', documents: [], deliveries: [] })
  await page.getByRole('button', { name: 'Confirm and delegate', exact: true }).click(); await done()
  await offer('handoff', { title: 'Notes', text: 'Retained draft', sources: [] })
  await page.getByRole('radio', { name: 'Existing chat', exact: true }).check()
  await page.getByRole('radio', { name: /Synthetic chat/ }).check()
  await page.getByRole('button', { name: 'Save and open draft', exact: true }).click(); await done()
  assert.equal(await page.evaluate(() => window.qa.handoff), 'draft')
  await offer('agent', { agentId: 'codex', instructions: 'Dismiss this request', sources: [] })
  await page.getByRole('button', { name: 'Cancel', exact: true }).click(); await done()
  assert.equal(await page.evaluate(() => window.qa.calls.filter(call => call.command === 'isolated_offer_confirm' && call.args.requestId === 'agent').length), 1)
  // Host-owned questions use the same native visibility rule even without a package review.
  await page.evaluate(() => { const dialog = document.createElement('dialog'); dialog.textContent = 'Host question'; dialog.id = 'question'; document.body.append(dialog); dialog.showModal() })
  await page.waitForFunction(() => window.qa.calls.filter(call => call.command === 'isolated_page_visible').at(-1).args.visible === false)
  await page.evaluate(() => { document.getElementById('question').remove() })
  await page.waitForFunction(() => window.qa.calls.filter(call => call.command === 'isolated_page_visible').at(-1).args.visible === true)
  assert.deepEqual(errors, [])
  console.log('Isolated Host services UI passed: actual Agent/task/delegation/chat review dialogs, explicit confirmation/dismissal, target binding and global-modal visibility (synthetic IPC).')
} finally { await browser.close() }
