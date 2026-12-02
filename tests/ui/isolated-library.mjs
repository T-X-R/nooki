import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 850 } }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${process.env.UI_BASE_URL || 'http://127.0.0.1:1420'}/tests/ui/fixtures/isolated-page.html`)
  await page.waitForFunction(() => window.qa.calls.some(call => call.command === 'isolated_page_open'))
  const request = () => page.evaluate(() => { window.qa.review = { requestId: 'selection', purpose: 'Edit a copy', name: 'Library notes', capabilityId: 'example.notes', version: '1.0.0', limit: 1 } })
  await request()
  await page.getByRole('dialog').waitFor()
  assert.ok(await page.evaluate(() => window.qa.calls.some(call => call.command === 'isolated_page_visible' && call.args.visible === false)))
  assert.equal(await page.getByRole('button', { name: 'Authorize selected documents' }).isEnabled(), false)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Authorize selected documents' }).click()
  await page.waitForFunction(() => window.qa.calls.filter(call => call.command === 'isolated_page_visible').at(-1)?.args.visible === true)
  assert.deepEqual(await page.evaluate(() => window.qa.calls.find(call => call.command === 'isolated_library_confirm').args), { label: 'synthetic-1', requestId: 'selection', ids: ['synthetic-source'] })
  await request()
  await page.getByRole('dialog').waitFor()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.waitForFunction(() => window.qa.calls.filter(call => call.command === 'isolated_page_visible').at(-1)?.args.visible === true)
  assert.equal(await page.evaluate(() => window.qa.calls.filter(call => call.command === 'isolated_library_confirm').length), 1)
  await page.evaluate(() => { window.qa.navigation = { id: 'open', reference: { kind: 'library-document', documentId: 'own', title: 'Published note' } } })
  await page.waitForFunction(() => window.qa.opened?.documentId === 'own')
  // Exercise the actual exported example with a synthetic Host, independently of the picker fixture.
  await page.evaluate(async () => {
    const { mount } = await import('/examples/isolated-notes/main.js')
    const root = document.createElement('div'); root.id = 'notes-example'; document.body.prepend(root)
    window.notes = { publications: [], opened: null, dismissed: false, reads: 0 }
    await mount({ root, host: {
      environment: { getSnapshot: () => ({ language: 'en' }), subscribe: () => () => {} },
      library: { requestSelection: async () => window.notes.dismissed ? { status: 'dismissed' } : { status: 'selected', grant: { id: 'approved', documents: [{ reference: { documentId: 'source' } }] } } },
      activity: { list: async () => ({ events: window.notes.publications.slice(-1).map(doc => ({ title: doc.activity.title, target: { kind: "library-document", documentId: "published-note", title: doc.title } })), nextCursor: null }) },
      documents: {
        listGrants: async () => window.notes.reads ? [{ id: "approved", documents: [{ reference: { documentId: "source", title: "Meeting" } }] }] : [],
        readSelected: async (grant, id) => { if (grant !== 'approved' || id !== 'source') throw new Error('Unapproved source'); window.notes.reads++; return { reference: { title: 'Meeting' }, content: '# Synthetic notes' } },
        publish: async document => { window.notes.publications.push(document) },
        open: async reference => { window.notes.opened = reference },
      },
    } })
  })
  const example = page.locator('#notes-example')
  await example.getByRole('button', { name: 'Select and import a document' }).click()
  await example.getByLabel('Markdown content').fill('# Edited notes\n\nFollow up tomorrow.')
  await example.getByRole('button', { name: 'Publish to Library' }).click()
  await example.getByRole('button', { name: 'Publish to Library' }).click()
  await example.getByRole('button', { name: 'Open published note' }).click()
  const result = await page.evaluate(() => window.notes)
  assert.equal(result.reads, 1)
  assert.deepEqual(result.publications[0].activity, { type: 'notes.published', title: 'Meeting — notes' })
  assert.equal(await example.locator('[data-recent] button').count(), 1)
  assert.equal(result.publications.length, 2)
  assert.equal(result.publications[0].key, result.publications[1].key)
  assert.equal(result.publications[0].content, '# Edited notes\n\nFollow up tomorrow.')
  assert.equal(result.opened.documentId, `example.isolated-notes/notes/${result.publications[0].documentDate.slice(0, 7).replace('-', '/')}/${result.publications[0].key}`)
  await page.evaluate(() => { window.notes.dismissed = true })
  await example.getByRole('button', { name: 'Replace edits with another document' }).click()
  assert.equal(await example.getByLabel('Markdown content').inputValue(), result.publications[0].content)
  assert.equal(await page.evaluate(() => window.notes.reads), 1)
  await example.getByRole('button', { name: 'Import an approved copy' }).click()
  assert.equal(await page.evaluate(() => window.notes.reads), 2)
  assert.equal(await example.getByLabel('Markdown content').inputValue(), '# Synthetic notes')
  await example.locator('[data-recent] button').click()
  assert.equal(await page.evaluate(() => window.notes.opened.documentId), 'published-note')
  assert.deepEqual(errors, [])
  console.log('Isolated Library UI passed: Host hide/review/confirm/dismiss/return, retained navigation and real notes example edit/publish/open (synthetic IPC/Host).')
} finally { await browser.close() }
