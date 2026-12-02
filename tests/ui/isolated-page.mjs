import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 850 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:1420'}/tests/ui/fixtures/isolated-page.html`)
  await page.waitForFunction(() => window.qa.calls.some(call => call.command === 'isolated_page_open'))
  const opening = await page.evaluate(() => window.qa.calls.find(call => call.command === 'isolated_page_open').args)
  assert.equal(opening.id, 'example.counter'); assert.ok(opening.bounds.y > 0 && opening.bounds.height >= 300)
  await page.getByRole('button', { name: 'Stop page', exact: true }).click()
  await page.getByRole('button', { name: 'Reopen', exact: true }).click()
  await page.waitForFunction(() => window.qa.calls.filter(call => call.command === 'isolated_page_open').length === 2)
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  await page.waitForFunction(() => window.qa.calls.some(call => call.command === 'isolated_page_change' && call.args.environment.theme === 'dark'))
  assert.deepEqual(errors, [])
  await page.screenshot({ path: '/tmp/nooki-isolated-page-ui.png', fullPage: true })
  console.log('Isolated page Host UI passed: bounded region, stop/reopen and live environment propagation (synthetic IPC).')
} finally { await browser.close() }
