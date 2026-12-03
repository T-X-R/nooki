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
    const tools = Array.from({ length: 32 }, (_, i) => ({ id: 'tool-' + i, name: i ? 'Agent ' + i : 'pi', detected: true, directory: '~/skills', readsPool: !i, selected: [], entries: [] }))
    const duplicate = { kind: 'adopt', name: 'local-note', toolId: 'tool-1', toolName: 'Agent 1', differingFiles: [], directory: '~/skills/local-note' }
    const overview = { poolDirectory: '~/.agents/skills', poolExists: true, tools, skills: [skill], duplicates: [duplicate], notices: [] }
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
  const drawer = page.getByRole('dialog', { name: '配置可用 Agent' })
  const box = drawer.getByRole('checkbox', { name: skill + ' · pi', exact: true })
  assert.ok(await box.isChecked())
  assert.ok(await box.isDisabled())
  assert.equal(await drawer.getByRole('checkbox').count(), 32)
  await drawer.getByRole('searchbox').fill('31')
  const selection = drawer.getByRole('checkbox')
  await selection.check()
  await drawer.getByText('2 / 32', { exact: true }).waitFor()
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
  await page.getByRole('button', { name: /1 组变更待确认/ }).click()
  await page.getByRole('button', { name: '收进技能池' }).waitFor()
  await page.keyboard.press('Escape')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Skill catalog, per-skill agent save/cancel, reader, grouped differences and direct-read tools passed.')
} finally { await browser.close() }
