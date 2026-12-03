import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:5173'}/tests/ui/fixtures/artifact-selection.html`)
  await page.getByRole('button', { name: 'Choose from Library' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: 'Authorize selected files' }).click()
  await page.getByRole('status').filter({ hasText: 'Selected revision read.' }).waitFor()
  assert.match(await page.locator('pre').textContent(), /64044 bytes[\s\S]*32000 Hz/)
  assert.deepEqual(await page.evaluate(() => window.qa.approved), ['retained'])
  await page.getByRole('button', { name: 'Manage file access' }).click()
  await dialog.getByRole('button', { name: 'Revoke access' }).click()
  await dialog.getByText('Revoked', { exact: true }).waitFor()
  await dialog.getByRole('button', { name: /Close|关闭/ }).click()
  await page.getByRole('button', { name: 'Read again' }).click()
  await page.getByRole('alert').filter({ hasText: 'PERMISSION_DENIED' }).waitFor()
  assert.equal(await page.evaluate(() => window.qa.reads), 1); assert.deepEqual(errors, [])
  console.log('File reader/picker/access UI passed: selected revision, WAV details, revocation and refused reread (synthetic IPC).')
} finally { await browser.close() }
