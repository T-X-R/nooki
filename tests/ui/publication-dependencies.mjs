import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:5173'}/tests/ui/fixtures/publication-dependencies.html`)
  await page.waitForFunction(() => document.querySelectorAll('img[alt=chart]').length === 2 && [...document.querySelectorAll('img[alt=chart]')].every(image => image.complete && image.naturalWidth === 240))
  for (const image of await page.locator('img[alt=unsafe]').all()) assert.ok(!((await image.getAttribute('src')) || '').startsWith('data:'))
  await page.evaluate(() => window.qa.editor.commands.insertContent('Edited note.'))
  await page.waitForFunction(() => window.qa.updated.includes('Edited note.'))
  assert.equal(await page.evaluate(() => window.qa.updated.includes(window.qa.image)), true)
  assert.deepEqual(errors, [])
  console.log('Retained image UI passed: actual Library history and editor decode the embedded PNG, edits preserve its bytes, SVG data URLs do not render.')
} finally { await browser.close() }
