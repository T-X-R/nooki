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
  const rail = page.locator('.sidebar')
  const buttons = rail.getByRole('button')
  await buttons.first().waitFor()
  for (const button of await buttons.all()) {
    await button.hover()
    const hint = button.locator('.rail-hint')
    await hint.waitFor()
    const label = hint.locator('span')
    const bounds = await label.boundingBox()
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
    assert.ok(await label.evaluate(el => el.matches(':hover')), 'The label extends beyond the rail and stays open under the pointer')
    assert.equal(await hint.textContent(), await button.getAttribute('aria-label'))
    await page.keyboard.press('Escape')
    await hint.waitFor({ state: 'detached' })
  }
  await page.mouse.move(400, 45)
  await buttons.first().focus()
  await page.keyboard.press('Tab')
  await rail.locator('.rail-hint').filter({ hasText: '任务板' }).waitFor()
  await page.getByRole('button', { name: '任务板', exact: true }).click()
  await page.getByRole('heading', { name: '任务板', exact: true }).waitFor()
  // Background native WebViews can suspend animation frames while accepting AX input.
  await page.evaluate(() => { window.qaPauseFrames = true })
  await page.getByRole('button', { name: '探索灵感', exact: true }).evaluate(button => button.click())
  await page.getByRole('heading', { name: '探索灵感', exact: true }).waitFor({ timeout: 3000 })
  assert.equal(await page.getByRole('heading', { name: '任务板', exact: true }).count(), 0)
  console.log('Navigation mounts the destination and unmounts the previous page without animation frames.')
} finally { await browser.close() }
