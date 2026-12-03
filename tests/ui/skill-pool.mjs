import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 980, height: 680 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    localStorage.setItem('personal-workbench-preferences', JSON.stringify({ state: { view: 'skills', language: 'zh', theme: 'dark' }, version: 4 }))
    const skill = { name: 'api-and-interface-design', title: 'api-and-interface-design', description: '设计接口边界', fileCount: 1 }
    const tools = Array.from({ length: location.search.includes('small') ? 3 : 32 }, (_, i) => ({ id: 'tool-' + i, name: i ? 'Agent ' + i : 'pi', detected: true, directory: '~/skills', readsPool: !i, selected: [], entries: [] }))
    const duplicate = { kind: 'adopt', name: 'local-note', toolId: 'tool-1', toolName: 'Agent 1', differingFiles: [], directory: '~/skills/local-note' }
    const links = ['one', 'two', 'three'].map(name => ({ ...duplicate, name, kind: 'linked', toolId: 'tool-2', toolName: 'Agent 2' }))
    window.resolutions = []
    let failOnce = true
    const overview = { poolDirectory: '~/.agents/skills', poolExists: true, tools, skills: [skill], duplicates: [...links, duplicate], notices: [] }
    let seq = 0
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} }
    window.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
      transformCallback: () => ++seq, unregisterCallback() {},
      async invoke(command, args = {}) {
        if (command === 'skill_pool_overview') return structuredClone(overview)
        if (command === 'skill_pool_assign_agents') {
          for (const [id, enabled] of Object.entries(args.changes)) {
            const tool = tools.find(tool => tool.id === id)
            tool.selected = enabled ? [args.name] : []
            tool.entries = enabled ? [{ name: args.name, state: 'mirror' }] : []
          }
          return structuredClone(overview)
        }
        if (command === 'skill_pool_resolve') {
          if (failOnce && window.resolutions.length === 1) {
            failOnce = false
            throw new Error('Temporary write error')
          }
          window.resolutions.push([args.tool, args.name, args.action])
          overview.duplicates = overview.duplicates.filter(entry => entry.toolId !== args.tool || entry.name !== args.name)
          return structuredClone(overview)
        }
        if (command === 'skill_pool_read') return { ...skill, files: ['SKILL.md'], content: '# Instructions', directory: '~/skills/api-and-interface-design' }
        if (command === 'skill_pool_read_file') return { kind: 'markdown', content: '# Instructions', sizeBytes: 14 }
        if (command === 'isolated_services_state') return { services: [], background: [], reviews: [] }
        if (command === 'task_board_read') return { cards: [] }
        if (command === 'desktop_pet_preferences') return { enabled: false }
        if (command === 'library_organization') return { topics: [], folders: [], origins: {}, trash: {} }
        if (command === 'conversation_list') return { data: [], nextCursor: null }
        if (command === 'plugin:event|listen') return args.handler
        if (command === 'capability_agent') return 'codex'
        if (command.startsWith('desktop_pet_') || command.startsWith('plugin:')) return null
        return []
      },
    }
  })
  await page.goto(process.env.UI_BASE_URL || 'http://127.0.0.1:5173')
  const skill = 'api-and-interface-design'
  const skillRow = page.getByRole('button', { name: '配置 ' + skill + ' 的可用 Agent' })
  await skillRow.click()
  const drawer = page.getByRole('complementary', { name: '技能配置' })
  await drawer.waitFor()
  const catalogBounds = await skillRow.boundingBox()
  const panelBounds = await drawer.boundingBox()
  assert.ok(catalogBounds.x + catalogBounds.width <= panelBounds.x)
  assert.equal(await page.getByRole('dialog').count(), 0)
  await drawer.getByRole('heading', { name: '自动可用' }).waitFor()
  await drawer.getByText('pi', { exact: true }).waitFor()
  assert.equal(await drawer.getByRole('checkbox').count(), 31)
  const footer = await drawer.getByRole('button', { name: '保存' }).boundingBox()
  assert.ok(footer.y + footer.height <= 680)
  await drawer.getByRole('searchbox').fill('31')
  const selection = drawer.getByRole('checkbox')
  await selection.check()
  await drawer.getByText('已选择 1 项', { exact: true }).waitFor()
  await drawer.getByRole('button', { name: '阅读技能文件' }).click()
  await page.getByRole('heading', { name: 'Instructions' }).waitFor()
  await page.keyboard.press('Escape')
  await drawer.waitFor()
  await drawer.getByRole('button', { name: '取消' }).click()
  assert.equal(await skillRow.innerText(), '可用 Agent · pi')
  await skillRow.click()
  await drawer.getByRole('searchbox').fill('31')
  assert.equal(await drawer.getByRole('checkbox').isChecked(), false)
  await drawer.getByRole('checkbox').check()
  await drawer.getByRole('button', { name: '保存' }).click()
  await skillRow.getByText('可用 Agent · pi、Agent 31').waitFor()
  const review = page.getByRole('button', { name: '2 组变更待确认' })
  await review.click()
  await page.getByRole('heading', { name: '待确认的分发变更' }).waitFor()
  assert.equal(await page.getByRole('dialog').count(), 0)
  const back = page.locator('.pool-back')
  await back.click()
  await page.waitForFunction(() => document.activeElement?.textContent?.includes('组变更待确认'))
  await review.click()
  await page.getByRole('button', { name: '逐项查看' }).click()
  assert.equal(await page.getByRole('button', { name: '保持软链', exact: true }).count(), 3)
  await page.getByRole('button', { name: '收起明细' }).click()
  await page.getByRole('button', { name: '换为受管副本' }).click()
  assert.deepEqual(await page.evaluate(() => window.resolutions), [])
  await page.getByRole('button', { name: '应用到 3 项' }).click()
  await page.getByRole('alert').filter({ hasText: 'Temporary write error' }).waitFor()
  assert.equal(await page.evaluate(() => window.resolutions.length), 1)
  await page.getByRole('button', { name: '应用到 2 项' }).click()
  assert.deepEqual(await page.evaluate(() => window.resolutions), [
    ['tool-2', 'one', 'keep-pool'], ['tool-2', 'three', 'keep-pool'], ['tool-2', 'two', 'keep-pool'],
  ])
  await page.getByRole('button', { name: '收进技能池' }).click()
  await page.getByText('所有变更已处理。').waitFor()
  await back.click()
  assert.equal(await review.count(), 0)
  await page.setViewportSize({ width: 640, height: 540 })
  await page.goto((process.env.UI_BASE_URL || 'http://127.0.0.1:5173') + '?small')
  await skillRow.click()
  await drawer.waitFor()
  assert.equal(await drawer.getByRole('searchbox').count(), 0)
  assert.ok(await skillRow.isHidden())
  assert.ok(await drawer.getByRole('button', { name: '保存' }).isVisible())
  await page.keyboard.press('Escape')
  await skillRow.waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Skill catalog, per-skill agent save/cancel, reader, grouped differences and direct-read tools passed.')
} finally { await browser.close() }
