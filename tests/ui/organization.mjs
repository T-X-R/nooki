// Browser suite. Run `npm run dev -- --host 127.0.0.1 --port 5193`, then `npm run test:ui`.
// Set PLAYWRIGHT_MODULE for an external Playwright installation.
// Native IPC is mocked; this suite never mutates real conversations or Library data.
import assert from 'node:assert/strict';
import tauriConfig from '../../src-tauri/tauri.conf.json' with { type: 'json' };
const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { chromium } = playwright.chromium ? playwright : playwright.default;
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1240, height: 820 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.addInitScript(() => {
    localStorage.setItem('personal-workbench-preferences', JSON.stringify({ state: { view: 'library', language: localStorage.getItem('qa-language') || 'zh', theme: 'light' }, version: 0 }));
    localStorage.setItem('personal-workbench:capability:diary:entries', JSON.stringify(Array.from({ length: 20 }, (_, i) => ({ id: i, text: '一条日记' }))));
    const data = JSON.parse(localStorage.getItem('qa-organization') || 'null') || {
      docs: [{ id: 'diary/notes/2026/09/entry', capabilityId: 'diary', capabilityName: '日记', collectionKey: 'notes', collectionName: '笔记', title: '周末的阅读计划', content: '# 阅读计划\n\n整理想读的书，以及接下来想了解的问题。', documentDate: '2026-09-09', createdAt: '2026-09-09T10:00:00Z', updatedAt: '2026-09-09T10:00:00Z', revision: 'first', format: 'markdown', sizeBytes: 120 }],
      organization: { topics: [{ id: 'research', name: '阅读与思考', documentIds: ['diary/notes/2026/09/entry'] }, { id: 'empty', name: '旅行灵感', documentIds: [] }], customSections: [], sections: {}, origins: {}, trash: {} },
      sessions: [{ id: 'current', name: '整理本周的想法', preview: '整理本周的想法', updatedAt: 1788948000, turns: [] }, ...Array.from({ length: 43 }, (_, i) => ({ id: `archived-${i}`, name: `往期对话 ${i + 1}`, preview: '', updatedAt: 1788948000 - i * 86400, archived: true, turns: [] }))],
    };
    const persist = () => localStorage.setItem('qa-organization', JSON.stringify(data));
    window.qa = { data, failDelete: '', loseDeleteResponse: '', failArchive: false, failList: false, deleted: [], pages: [], updateChecks: 0, updateInstalls: [], updateAvailable: true };
    const grants = {
      board_task_access: { grant: { id: 'task-grant', operations: ['read'], items: [{ id: 't', title: 'Weekly task' }] } },
      library_document_access: { grant: { id: 'document-grant', documents: [{ reference: { documentId: 'd', title: 'Planning notes' } }] } },
      library_artifact_accesses: { grant: { id: 'file-grant', artifacts: [{ reference: { artifactId: 'a', title: 'Report.pdf' } }] } },
    };
    const revoked = new Set();
    let callbackId = 0;
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    window.__TAURI_INTERNALS__ = { metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } }, transformCallback: () => ++callbackId, unregisterCallback: () => {}, invoke: async (command, args = {}) => {
      if (grants[command]) {
        const { grant } = grants[command];
        return [{ grant: { ...grant, capabilityId: 'example.reader', capabilityVersion: '1', createdAt: '2026-09-09T10:00:00Z' }, status: revoked.has(grant.id) ? 'revoked' : 'active' }];
      }
      if (command === 'board_revoke_task_access' || command === 'library_revoke_document_access') {
        revoked.add(args.request.id);
        return;
      }
      if (command === 'library_artifact_revoke') { revoked.add(args.id); return; }
      if (command === 'app_update_check') {
        window.qa.updateChecks++;
        return window.qa.updateAvailable ? { status: 'available', version: '0.4.0', notes: 'Update test notes' } : { status: 'unavailable' };
      }
      if (command === 'app_update_install') {
        window.qa.updateInstalls.push(args.version);
        return 'busy';
      }
      if (command === "desktop_pet_preferences") return { enabled: false };
      if (command === "desktop_pet_navigation" || command === "desktop_pet_appearance") return null;
      if (command.startsWith('plugin:')) return null;
      if (command === 'capability_agent') return window.qa.agent || 'codex';
      if (command === 'set_capability_agent') { window.qa.agent = args.agent; return; }
      if (command === 'agent_tools') return ['codex', 'claude'].map((id, index) => ({
        id, name: index ? 'Claude Code' : 'Codex', directory: '/tmp/skills', detected: true,
        readsPool: false, custom: false, signIn: { state: 'in', method: index ? null : 'ChatGPT', hint: null }, servesCapabilities: true,
      }));
      if (['list_capabilities', 'library_search_content'].includes(command)) return [];
      if (command === 'tasks_read') return [{ id: 'task-current', capabilityId: 'workbench.conversations', capabilityVersion: '1', job: 'respond', input: { threadId: 'current', message: '整理本周的想法' }, status: 'completed', result: { threadId: 'current', turnId: 'turn' }, stage: null, attempt: 1, checkpoints: {}, error: null, createdAt: '2026-09-09T10:00:00Z', updatedAt: '2026-09-09T10:00:00Z' }];
      if (command === 'tasks_write') return;
      if (command === 'library_organization') return structuredClone(data.organization);
      if (command === 'library_list_documents') return structuredClone(data.docs);
      if (command === 'library_read_document') return structuredClone(data.docs.find(doc => doc.id === args.id));
      if (command === 'library_change') {
        const change = args.change, org = data.organization;
        if (change.kind === 'create-section') {
          if (org.customSections.some(section => section.topicId === change.section.topicId && section.name.toLowerCase() === change.section.name.trim().toLowerCase())) throw new Error('Section already exists');
          org.customSections.push({ ...change.section, name: change.section.name.trim() });
        } else if (change.kind === 'save-topic') org.topics = org.topics.some(topic => topic.id === change.topic.id) ? org.topics.map(topic => topic.id === change.topic.id ? change.topic : topic) : [...org.topics, change.topic];
        else if (change.kind === 'delete-topic') org.topics = org.topics.filter(topic => topic.id !== change.id);
        else if (change.kind === 'place') org.sections[change.id] = change.section;
        else throw new Error(`Unexpected change ${change.kind}`);
        persist(); return null;
      }
      if (command === 'conversation_list') {
        if (window.qa.failList) throw new Error('Archive unavailable');
        const rows = data.sessions.filter(session => !!session.archived === !!args.archived), offset = Number(args.cursor || 0);
        if (args.archived) window.qa.pages.push(offset);
        return { data: structuredClone(rows.slice(offset, offset + 40)), nextCursor: rows.length > offset + 40 ? String(offset + 40) : null };
      }
      if (command === 'conversation_read') return structuredClone(data.sessions.find(session => session.id === args.id));
      if (command === 'conversation_change') {
        const session = data.sessions.find(session => session.id === args.id);
        if (!session) throw new Error('Missing conversation');
        if (args.action === 'archive' && window.qa.failArchive) throw new Error('Archive failed');
        if (args.action === 'delete') {
          if (window.qa.failDelete === args.id) throw new Error('Delete failed');
          assertArchived(session);
          window.qa.deleted.push(args.id);
          data.sessions = data.sessions.filter(row => row.id !== args.id);
        } else session.archived = args.action === 'archive';
        persist();
        if (args.action === 'delete' && window.qa.loseDeleteResponse === args.id) throw new Error('Delete response lost');
        return;
      }
      throw new Error(`Unexpected IPC ${command}`);
    } };
    function assertArchived(session) { if (!session.archived) throw new Error('Cannot delete active conversation'); }
  });
  await page.goto(process.env.CONVERSATION_TEST_URL || 'http://127.0.0.1:5193/');
  const directory = page.getByRole('navigation', { name: '资料目录', exact: true });
  await directory.getByRole('button', { name: '阅读与思考', exact: true }).waitFor();
  assert.equal(await page.locator('.sidebar').evaluate(el => el.clientWidth), 64);
  assert.equal(await page.getByRole('button', { name: '资料库', exact: true }).getAttribute('aria-expanded'), null);
  assert.equal(await page.locator('#sidebar-library-topics').count(), 0);
  await directory.getByRole('button', { name: '旅行灵感', exact: true }).click();
  await page.getByRole('heading', { name: '从这里，整理你的想法。', exact: true }).waitFor();
  assert.equal(await page.locator('.library-reader-content').count(), 0);
  await directory.getByRole('button', { name: '周末的阅读计划', exact: true }).click();
  await page.getByRole('textbox', { name: '文档标题', exact: true }).waitFor();
  assert.equal(await page.getByRole('textbox', { name: '文档标题', exact: true }).inputValue(), '周末的阅读计划');
  await page.screenshot({ path: '/private/tmp/nooki-library-light.png' });
  for (const width of [800, 640]) {
    await page.setViewportSize({ width, height: 820 });
    await page.screenshot({ path: `/private/tmp/nooki-library-${width}.png` });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal page overflow at ${width}`);
    assert.ok(await directory.getByRole('button', { name: '旅行灵感', exact: true }).isVisible());
  }
  await page.setViewportSize({ width: 1240, height: 820 });
  await page.evaluate(() => document.documentElement.dataset.theme = 'dark');
  await page.screenshot({ path: '/private/tmp/nooki-library-dark.png' });
  await page.getByRole('button', { name: '创建会话', exact: true }).click();
  await page.getByRole('button', { name: '整理本周的想法', exact: true }).click();
  const newChat = page.getByRole('button', { name: '新建对话', exact: true });
  await newChat.hover();
  assert.ok(await newChat.locator('span').isVisible());
  // The conversation surface carries one conversation and its composer, and nothing put away.
  assert.equal(await page.locator('.conversation-page .settings-archive-section').count(), 0);
  assert.equal(await page.locator('#sidebar-conversation-history').getByRole('button', { name: '已归档会话', exact: true }).count(), 0);
  await page.mouse.move(1200, 800);
  await page.waitForTimeout(200);
  assert.notEqual(await page.getByRole('button', { name: '收起会话历史', exact: true }).evaluate(el => getComputedStyle(el).backgroundColor), await page.getByRole('button', { name: '整理本周的想法', exact: true }).evaluate(el => getComputedStyle(el.closest('.nav-list-row')).backgroundColor));
  await page.evaluate(() => window.qa.failArchive = true);
  await page.getByRole('button', { name: '归档会话：整理本周的想法', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Archive failed' }).waitFor();
  assert.ok(await page.getByRole('button', { name: '整理本周的想法', exact: true }).isVisible());
  await page.evaluate(() => window.qa.failArchive = false);
  await page.getByRole('button', { name: '归档会话：整理本周的想法', exact: true }).click();
  await page.getByRole('button', { name: '整理本周的想法', exact: true }).waitFor({ state: 'hidden' });
  const archiveToggle = page.getByRole('button', { name: '已归档会话', exact: true });
  const archive = page.getByRole('region', { name: '已归档会话列表', exact: true });
  const openArchive = async () => {
    await page.locator('.sidebar-settings').click();
    await archiveToggle.waitFor();
    assert.equal(await archive.count(), 0);
    await archiveToggle.click();
    await archive.waitFor();
  };
  await openArchive();
  await page.getByRole('button', { name: '通用', exact: true }).click();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('heading', { name: 'General', exact: true }).waitFor();
  await page.getByRole('button', { name: '简体中文', exact: true }).click();
  await page.getByRole('button', { name: 'Agent 接入', exact: true }).click();
  const tools = page.getByRole('group', { name: '本机工具', exact: true });
  await tools.getByRole('radio', { name: /Claude Code/ }).check();
  await page.getByRole('button', { name: '测试 Claude Code' }).waitFor();
  assert.equal(await page.evaluate(() => window.qa.agent), 'claude');
  await page.getByRole('button', { name: '授权管理', exact: true }).click();
  for (const [kind, title] of [['任务', 'Weekly task'], ['资料文档', 'Planning notes'], ['生成文件', 'Report.pdf']]) {
    const group = page.getByRole('region', { name: kind, exact: true });
    await group.getByText(title, { exact: true }).waitFor();
    await group.getByRole('button', { name: '撤销授权' }).click();
    await group.getByText('已撤销', { exact: true }).waitFor();
  }
  await page.getByRole('button', { name: '应用更新', exact: true }).click();
  const updateSection = page.locator('.settings-page');
  await updateSection.getByText('Update test notes').waitFor();
  await updateSection.getByText(`当前版本 v${tauriConfig.version}`, { exact: true }).waitFor();
  for (const width of [1240, 640]) {
    await page.setViewportSize({ width, height: 820 });
    assert.equal(await updateSection.locator('.settings-update').evaluate(el => el.getBoundingClientRect().left),
      await updateSection.getByRole('heading', { name: '应用更新' }).evaluate(el => el.getBoundingClientRect().left));
  }
  await page.setViewportSize({ width: 1240, height: 820 });
  assert.deepEqual(await page.evaluate(() => [window.qa.updateChecks, window.qa.updateInstalls]), [1, []]);
  await updateSection.getByRole('button', { name: '检查更新' }).click();
  await page.waitForFunction(() => window.qa.updateChecks === 2);
  await updateSection.getByRole('button', { name: '更新并重启' }).click();
  await updateSection.getByRole('alert').filter({ hasText: '有任务正在运行或排队' }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.qa.updateInstalls), ['0.4.0']);
  await page.evaluate(() => window.qa.updateAvailable = false);
  await updateSection.getByRole('button', { name: '检查更新' }).click();
  await updateSection.getByText('此构建未配置应用内更新。').waitFor();
  assert.equal(await updateSection.getByRole('button').count(), 0);
  // Local data keeps one folded line per block, so the page reads as a list of headings.
  await page.getByRole('button', { name: '本地数据', exact: true }).click();
  const capabilityData = page.locator('details.data-retained');
  assert.equal(await capabilityData.evaluate(el => el.open), false);
  assert.equal(await capabilityData.getByRole('button', { name: '清理', exact: true }).count(), 0);
  await capabilityData.getByRole('heading', { name: '能力数据', exact: true }).click();
  assert.equal(await capabilityData.evaluate(el => el.open), true);
  await capabilityData.getByRole('button', { name: '清理', exact: true }).waitFor();
  await capabilityData.getByRole('heading', { name: '能力数据', exact: true }).click();
  assert.equal(await capabilityData.evaluate(el => el.open), false);
  assert.equal(await page.getByRole('dialog').count(), 0);
  await archiveToggle.click();
  await archive.getByRole('button', { name: '恢复会话：整理本周的想法', exact: true }).waitFor();
  assert.equal(await archive.locator('.conversation-archive-row').count(), 44);
  await page.locator('.settings-archive-section').screenshot({ path: '/private/tmp/nooki-archive-settings-section.png', animations: 'disabled' });
  assert.ok((await page.evaluate(() => window.qa.pages)).includes(40));
  await archive.getByRole('button', { name: '恢复会话：整理本周的想法', exact: true }).click();
  await archive.waitFor({ state: 'hidden' });
  await page.locator('.conversation-page').waitFor();
  await page.getByRole('button', { name: '整理本周的想法', exact: true }).waitFor();
  await openArchive();
  await archive.getByRole('button', { name: '删除会话：往期对话 1', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: '删除归档会话', exact: true });
  await confirmation.waitFor();
  assert.equal(await page.evaluate(() => window.qa.deleted.length), 0);
  await page.screenshot({ path: '/private/tmp/nooki-archive-delete-confirmation.png', animations: 'disabled' });
  await confirmation.getByRole('button', { name: '取消', exact: true }).click();
  assert.equal(await page.evaluate(() => window.qa.deleted.length), 0);
  await archive.getByRole('button', { name: '删除会话：往期对话 1', exact: true }).click();
  await confirmation.getByRole('button', { name: '永久删除', exact: true }).click();
  await confirmation.waitFor({ state: 'hidden' });
  assert.equal(await archive.locator('.conversation-archive-row').count(), 42);
  assert.equal(await page.locator('.conversation-archive-count').textContent(), '42');
  await page.evaluate(() => window.qa.loseDeleteResponse = 'archived-1');
  await archive.getByRole('button', { name: '删除会话：往期对话 2', exact: true }).click();
  await confirmation.getByRole('button', { name: '永久删除', exact: true }).click();
  await archive.getByRole('alert').filter({ hasText: 'Delete response lost' }).waitFor();
  await archive.getByRole('button', { name: '重试', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.conversation-archive-row').length === 41);
  await page.getByRole('button', { name: '删除全部', exact: true }).click();
  await confirmation.waitFor();
  await page.keyboard.press('Escape');
  await confirmation.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => window.qa.deleted.length), 2);
  await page.evaluate(() => window.qa.failDelete = 'archived-3');
  await page.getByRole('button', { name: '删除全部', exact: true }).click();
  await confirmation.getByRole('button', { name: '永久删除', exact: true }).click();
  await confirmation.getByRole('alert').filter({ hasText: 'Delete failed' }).waitFor();
  assert.equal(await page.evaluate(() => window.qa.deleted.length), 3);
  await page.evaluate(() => window.qa.failDelete = '');
  await confirmation.getByRole('button', { name: '永久删除', exact: true }).click();
  await archive.getByText('还没有归档会话', { exact: true }).waitFor();
  // Settings caps paragraphs at 500px, so an empty archive has to be centred on the section itself.
  const offCentre = await page.evaluate(() => {
    const line = document.querySelector('.conversation-archive-empty p').getBoundingClientRect();
    const section = document.querySelector('.settings-archive-section').getBoundingClientRect();
    return Math.abs((line.left + line.right) / 2 - (section.left + section.right) / 2);
  });
  assert.ok(offCentre <= 1, `Empty archive line centres on the section, off by ${offCentre}px`);
  assert.equal(await page.evaluate(() => window.qa.deleted.length), 43);
  assert.equal(await page.evaluate(() => window.qa.data.sessions[0].id), 'current');
  await page.screenshot({ path: '/private/tmp/nooki-archive-empty.png' });
  assert.equal(await page.locator('.conversation-archive-count').textContent(), '0');
  await page.getByRole('button', { name: '通用', exact: true }).click();
  await archive.waitFor({ state: 'hidden' });
  await page.evaluate(() => localStorage.setItem('qa-language', 'en'));
  await page.reload();
  await page.getByRole('navigation', { name: 'Library directory', exact: true }).getByRole('button', { name: 'My documents', exact: true }).waitFor();
  await page.setViewportSize({ width: 800, height: 820 });
  await page.screenshot({ path: '/private/tmp/nooki-library-english.png', animations: 'disabled' });
  await page.locator('.sidebar-settings').click();
  const englishToggle = page.getByRole('button', { name: 'Archived conversations', exact: true });
  const englishArchive = page.getByRole('region', { name: 'Archived conversation list', exact: true });
  assert.equal(await englishToggle.getAttribute('aria-current'), null);
  await englishToggle.focus(); await page.keyboard.press('Enter');
  await englishArchive.waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  await englishArchive.getByText('No archived conversations', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'General', exact: true }).click();
  await englishArchive.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.locator('.library-page').waitFor();
  await englishToggle.waitFor({ state: 'hidden' });
  await page.evaluate(() => window.qa.failList = true);
  await page.locator('.sidebar-settings').click();
  await englishToggle.click();
  await page.waitForFunction(() => document.querySelector('.conversation-archive-count')?.textContent === '—');
  await englishArchive.getByRole('alert').filter({ hasText: 'Archive unavailable' }).waitFor();
  await page.evaluate(() => window.qa.failList = false);
  await englishArchive.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.conversation-archive-count')?.textContent === '0');
  assert.deepEqual(errors, []);
  console.log('PASS: legacy folder navigation, empty folders, document reading, theme/viewport QA, archive failure, restore from Settings, pagination, cancel, single deletion and partial bulk retry');
} finally { await browser.close(); }
