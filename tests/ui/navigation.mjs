import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = callback => window.qaPauseFrames ? 1 : frame(callback)
  })
  await page.goto(process.env.UI_BASE_URL || 'http://127.0.0.1:5173')
  await page.getByRole('button', { name: '任务板', exact: true }).click()
  await page.getByRole('heading', { name: '任务板', exact: true }).waitFor()
  // Background native WebViews can suspend animation frames while accepting AX input.
  await page.evaluate(() => { window.qaPauseFrames = true })
  await page.getByRole('button', { name: '探索灵感', exact: true }).evaluate(button => button.click())
  await page.getByRole('heading', { name: '探索灵感', exact: true }).waitFor({ timeout: 3000 })
  assert.equal(await page.getByRole('heading', { name: '任务板', exact: true }).count(), 0)
  console.log('Navigation mounts the destination and unmounts the previous page without animation frames.')
} finally { await browser.close() }
