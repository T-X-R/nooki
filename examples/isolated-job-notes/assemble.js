/** @type {import('../../packages/capability-contract/src/index.ts').IsolatedJob['run']} */
export async function run({ grant }, { host, step }) {
  return step('read-approved-notes', async () => {
    const documents = []
    for (const document of grant.documents) documents.push(await host.documents.readSelected(grant.id, document.reference.documentId))
    const content = documents.map(doc => `## ${doc.reference.title}\n\n${doc.content}`).join('\n\n---\n\n')
    if (new TextEncoder().encode(content).length > 24000) throw new Error('Choose shorter notes: this package supports up to 24 KiB of combined text')
    return { content, date: new Date().toISOString().slice(0, 10) }
  })
}
