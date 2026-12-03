import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:1420'}/tests/ui/fixtures/chat-notes.html`)
  await page.waitForFunction(() => window.chatModules)
  await page.evaluate(async () => {
    const { mount, conversationReview, createIsolatedHost } = window.chatModules
    const qa = window.chatQA = { saved: {}, creations: 0, sends: 0, publications: [], receipts: {}, loseReply: true }
    const host = {
      environment: { getSnapshot: () => ({ language: 'en' }) },
      storage: { get: async key => structuredClone(qa.saved[key] ?? null), set: async (key, value) => { qa.saved[key] = structuredClone(value) } },
      library: { requestSelection: async () => ({ status: 'selected', grant: { id: 'grant', documents: [{ reference: { kind: 'library-document', documentId: 'note', title: 'Synthetic note', revision: 'one', grantId: 'grant' } }] } }) },
      documents: { publish: async value => { qa.publications.push(value) } },
      conversations: {
        create: async () => { qa.creations++; return { kind: 'conversation', id: 'chat', title: 'Chat notes' } },
        continue: async (input, options) => {
          if (qa.receipts[options.idempotencyKey]) return qa.receipts[options.idempotencyKey]
          const result = await conversationReview.open({ requestId: options.idempotencyKey, name: 'Chat notes', capabilityId: 'example.chat-notes', version: '1.1.0', signal: new AbortController().signal, input: { ...input, destination: { id: 'chat', title: 'Chat notes' } }, confirm: async () => {
            qa.sends++; const result = { status: 'started', run: { id: options.idempotencyKey, revision: 'one', status: 'completed', updatedAt: '2026-12-02T00:00:00Z', result: { text: 'Synthetic reviewed answer', threadId: 'chat', turnId: 'one' }, error: null } }; qa.receipts[options.idempotencyKey] = result; return result
          } })
          if (result.status === 'started' && qa.loseReply) { qa.loseReply = false; throw new Error('OUTCOME_UNKNOWN: reply lost') }
          return result
        },

      },
    }
    let bytes
    const observer = await createIsolatedHost(async (method, input) => {
      if (method === 'environment.get') return { language: 'en', theme: 'light' }
      if (method === 'services.read') return { hex: Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') }
      if (method === 'services.close') return null
      if (method !== 'conversations.get') throw new Error(`Unexpected observation effect: ${method}`)
      qa.reads = (qa.reads ?? 0) + 1
      if (qa.failRead) { qa.failRead = false; throw new TypeError('connection lost') }
      bytes = new TextEncoder().encode(JSON.stringify(qa.receipts[input.id].run))
      return { id: 'transfer', bytes: bytes.length }
    })
    host.conversations.subscribe = observer.conversations.subscribe
    window.remountChat = async () => { qa.dispose?.(); qa.dispose = await mount({ root: document.getElementById('root'), host }) }
    await window.remountChat()
  })
  await page.getByRole('button', { name: 'Choose notes', exact: true }).click()
  await page.getByLabel('Message', { exact: true }).fill('Summarize the synthetic note')
  await page.getByRole('button', { name: 'Review and send', exact: true }).click()
  await page.getByRole('dialog').waitFor()
  assert.equal(await page.evaluate(() => window.chatQA.creations), 1)
  assert.equal(await page.evaluate(() => window.chatQA.sends), 0)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.getByRole('button', { name: 'Resume this request', exact: true }).click()
  await page.getByRole('button', { name: 'Send and share this reply', exact: true }).click()
  await page.getByRole('status').filter({ hasText: 'reply lost' }).waitFor()
  await page.evaluate(() => window.remountChat())
  assert.equal(await page.getByLabel('Message', { exact: true }).inputValue(), 'Summarize the synthetic note')
  await page.getByRole('button', { name: 'Resume this request', exact: true }).click()
  await page.locator('.answer').filter({ hasText: 'Synthetic reviewed answer' }).waitFor()
  assert.deepEqual(await page.evaluate(() => [window.chatQA.creations, window.chatQA.sends]), [1, 1])
  await page.getByRole('button', { name: 'Save reply to Library', exact: true }).click()
  await page.getByRole('status').filter({ hasText: 'Saved to Library' }).waitFor()
  assert.equal(await page.evaluate(() => window.chatQA.publications[0].content), 'Synthetic reviewed answer')
  await page.evaluate(() => window.remountChat())
  await page.locator('.answer').filter({ hasText: 'Synthetic reviewed answer' }).waitFor()
  const before = await page.evaluate(() => window.chatQA.saved.chat.cursor)
  await page.evaluate(async () => {
    const qa = window.chatQA, id = qa.saved.chat.run.id
    qa.receipts[id].run = { ...qa.receipts[id].run, status: 'running', revision: 'two', result: null }
    qa.failRead = true
    await window.remountChat()
  })
  await page.getByRole('status').filter({ hasText: 'Observation interrupted' }).waitFor()
  await page.getByRole('status').filter({ hasText: /^running$/ }).waitFor()
  assert.notEqual(await page.evaluate(() => window.chatQA.saved.chat.cursor), before)
  await page.evaluate(() => {
    const qa = window.chatQA, id = qa.saved.chat.run.id
    qa.receipts[id].run = { ...qa.receipts[id].run, status: 'completed', revision: 'three', result: { text: 'Recovered final reply', threadId: 'chat', turnId: 'one' } }
  })
  await page.locator('.answer').filter({ hasText: 'Recovered final reply' }).waitFor()
  await page.evaluate(() => window.remountChat())
  await page.locator('.answer').filter({ hasText: 'Recovered final reply' }).waitFor()
  await page.getByRole('button', { name: 'Save reply to Library', exact: true }).click()
  await page.getByRole('status').filter({ hasText: 'Saved to Library' }).waitFor()
  assert.deepEqual(await page.evaluate(() => [window.chatQA.creations, window.chatQA.sends]), [1, 1])
  assert.equal(await page.evaluate(() => window.chatQA.publications.at(-1).content), 'Recovered final reply')
  await page.screenshot({ path: '/tmp/nooki-chat-notes-ui.png', fullPage: true })
  assert.deepEqual(errors, [])
  console.log('Chat notes: actual page + Host review, dismissal, confirmed send, lost reply/reopen, single execution, SDK transient reconnect/cursor resume and retained publication passed (synthetic Host).')
} finally { await browser.close() }
