import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 850 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:5173'}/tests/ui/fixtures/artifact-library.html`)
  await page.getByRole('button', { name: 'Generate and save' }).click()
  await page.getByRole('status').filter({ hasText: 'Saved.' }).waitFor()
  const saved = await page.evaluate(() => window.qa.saved[0]); assert.equal(saved.bytes, 64044); assert.deepEqual(saved.header, [82, 73, 70, 70])
  await page.getByRole('button', { name: 'Open generated files' }).click()
  const dialog = page.getByRole('dialog'); await dialog.getByText('My tone', { exact: true }).waitFor()
  await dialog.getByRole('button', { name: 'Export', exact: true }).click()
  await dialog.getByRole('status').filter({ hasText: 'Export cancelled.' }).waitFor()
  await page.evaluate(() => { window.qa.allowExport = true })
  await dialog.getByRole('button', { name: 'Export', exact: true }).click()
  await dialog.getByRole('status').filter({ hasText: 'File exported.' }).waitFor()
  assert.deepEqual(await page.evaluate(() => window.qa.exported), [{ id: 'retained-file', revision: 'digest' }, { id: 'retained-file', revision: 'digest' }]); assert.deepEqual(errors, [])
  console.log('Artifact UI passed: reference package generates/retains WAV intent, Host lists the file, export cancellation stays distinct from success (synthetic IPC).')
} finally { await browser.close() }
