/** @type {import('../../packages/capability-contract/src/index.ts').IsolatedJob['run']} */
export async function run({ title }, { host, step }) {
  const selected = await step('choose-documents', async () => {
    const selection = await host.library.requestSelection({ purpose: `Collect notes for ${title}`, kinds: ['document'], limit: 3 })
    if (selection.status !== 'selected') throw new Error('Document selection was dismissed')
    return selection.grant
  })
  const note = await step('prepare-note', async () => {
    const documents = []
    for (const document of selected.documents) documents.push(await host.documents.readSelected(selected.id, document.reference.documentId))
    const content = documents.map(doc => `## ${doc.reference.title}\n\n${doc.content}`).join('\n\n---\n\n')
    if (new TextEncoder().encode(content).length > 24000) throw new Error('Choose shorter notes: this command supports up to 24 KiB of combined text')
    return { content, date: new Date().toISOString().slice(0, 10) }
  })
  await step('publish-note', async () => {
    await host.documents.publish({ key: `collected-${selected.id}`, title, collectionKey: 'collections', collectionName: 'Collected notes', documentDate: note.date, content: note.content })
    return { saved: true }
  })
  return { title, documents: selected.documents.length, savedTo: 'Library / Collected notes' }
}
