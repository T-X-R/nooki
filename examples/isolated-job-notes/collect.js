/** @type {import('../../packages/capability-contract/src/index.ts').IsolatedJob['run']} */
export async function run({ title }, { host, step, signal, executionId }) {
  const selected = await step('choose-documents', async () => {
    const selection = await host.library.requestSelection({ purpose: `Collect notes for ${title}`, kinds: ['document'], limit: 3 })
    if (selection.status !== 'selected') throw new Error('Document selection was dismissed')
    return selection.grant
  })
  const note = await step('prepare-note', async () => {
    let child = await host.jobs.start('assemble', { grant: selected }, { idempotencyKey: 'assemble-selected-notes' })
    // Only an explicit new parent attempt may retry a stopped child. Never loop on failure.
    if (['failed','cancelled','interrupted'].includes(child.status) && child.parentExecutionId !== executionId) child = await host.jobs.retry(child.id, child.attempt)
    while (child.status === 'running') {
      await new Promise(resolve => setTimeout(resolve, 300)); signal.throwIfAborted()
      child = await host.jobs.get(child.id)
    }
    if (child.status !== 'completed') throw new Error(child.error || 'Child Job stopped; retry the parent explicitly')
    return child.result
  })
  await step('publish-note', async () => {
    await host.documents.publish({ key: `collected-${selected.id}`, title, collectionKey: 'collections', collectionName: 'Collected notes', documentDate: note.date, content: note.content })
    return { saved: true }
  })
  return { title, documents: selected.documents.length, savedTo: 'Library / Collected notes' }
}
