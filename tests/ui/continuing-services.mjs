import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 850 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:5173'}/tests/ui/fixtures/continuing-services.html`)
  const request = async id => {
    await page.evaluate(id => { window.qa.reviews = [{ label: 'page', name: 'Local music', request: { id, service: 'playback', input: { volume: 0.3 }, capabilityId: 'example.music' } }] }, id)
    await page.getByRole('dialog').waitFor()
    await page.waitForFunction(() => window.qa.calls.filter(call => call.command === 'isolated_page_visible').at(-1)?.args.visible === false)
  }
  await request('dismissed')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  assert.equal(await page.evaluate(() => window.qa.services.length), 0)
  await request('approved')
  await page.getByRole('button', { name: 'Allow and start', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Services · 1', exact: true }).click()
  await page.getByRole('dialog').waitFor()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await page.getByText('Stopped', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => window.qa.services[0].status), 'stopped')
  assert.deepEqual(await page.evaluate(() => window.qa.calls.filter(call => call.command === 'isolated_service_review').map(call => call.args.allow)), [false, true])
  assert.deepEqual(errors, [])
  console.log('Continuing services UI passed: explicit Host allow/dismiss, native-page visibility, global status and stop control (synthetic IPC).')
} finally { await browser.close() }
