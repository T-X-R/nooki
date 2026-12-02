import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 950 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:5173'}/tests/ui/fixtures/game.html`)
  await page.getByText('Choose a card. Progress is saved.').waitFor()
  await page.waitForFunction(() => document.querySelector('.board img')?.naturalWidth === 32)
  let deck = await page.evaluate(() => window.qa.saved.deck), other = deck.findIndex(value => value !== deck[0])
  await page.locator('[data-card="0"]').click(); await page.locator(`[data-card="${other}"]`).click()
  await page.getByText('Different cards. Turn them back to continue.').waitFor()
  await page.evaluate(() => window.qa.reopen())
  assert.equal(await page.locator('.revealed').count(), 2)
  await page.getByRole('button', { name: 'Turn cards back' }).click()
  for (let card = 0; card < 6; card++) {
    const pair = deck.flatMap((value, index) => value === card ? [index] : [])
    if (card === 0) await page.evaluate(() => { window.qa.failReply = true })
    await page.locator(`[data-card="${pair[0]}"]`).click()
    if (card === 0) {
      await page.getByRole('button', { name: 'Retry save' }).click()
      const attempts = await page.evaluate(() => window.qa.attempts)
      assert.deepEqual(attempts.at(-1), attempts.at(-2))
    }
    await page.locator(`[data-card="${pair[1]}"]`).click()
  }
  await page.getByText('Complete! 7 moves.').waitFor()
  await page.evaluate(() => window.qa.reopen()); await page.getByText('Complete! 7 moves.').waitFor()
  assert.equal(await page.evaluate(() => window.qa.saved.rounds), 1)
  await page.getByRole('button', { name: 'New game' }).click()
  await page.getByText('Best · 7').waitFor(); assert.equal(await page.locator('.matched').count(), 0)
  await page.screenshot({ path: '/tmp/nooki-game-page.png', fullPage: true })
  await page.setViewportSize({ width: 360, height: 800 }); await page.emulateMedia({ colorScheme: 'dark' })
  await page.evaluate(async () => { window.qa.language = 'zh'; await window.qa.reopen() })
  await page.getByRole('button', { name: '新牌局' }).waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  assert.deepEqual(errors, [])
  console.log('Game: playable board, mismatch restore, exact save retry, completed round/best retention, new game, native asset and narrow Chinese layout passed (synthetic Host).')
} finally { await browser.close() }
