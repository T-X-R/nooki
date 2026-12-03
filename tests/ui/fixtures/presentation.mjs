import { mount } from '/examples/isolated-presentation/main.js'
import { mount as reader } from '/examples/isolated-presentation/reader.js'
import { run } from '/examples/isolated-presentation/create.js'
const values = new Map(), results = new Map(), root = document.getElementById('root')
const qa = window.qa = { published: [], failReply: true, cancelled: true, checkpoints: new Map() }
const host = {
  environment: { getSnapshot: () => ({ language: 'en' }) },
  storage: { get: async key => values.get(key) ?? null, set: async (key, value) => values.set(key, structuredClone(value)), remove: async key => values.delete(key) },
  page: { setLeaveHandler: async handler => { qa.leave = handler } },
  library: { requestSelection: async () => qa.cancelled ? { status: 'dismissed' } : { status: 'selected', grant: { id: 'selected', artifacts: [{ reference: qa.published[0].reference }] } } },
  artifacts: {
    publish: async (metadata, bytes, { idempotencyKey }) => {
      let result = results.get(idempotencyKey)
      if (result) { if (JSON.stringify(result.bytes) !== JSON.stringify(Array.from(bytes))) throw new Error('Changed retry bytes') }
      else { result = { metadata, bytes: Array.from(bytes), reference: { kind: 'artifact', artifactId: `deck-${results.size}`, revision: '1', title: metadata.title } }; results.set(idempotencyKey, result); qa.published.push(result) }
      if (qa.failReply) { qa.failReply = false; throw new Error('Synthetic reply loss after commit') }
      return result.reference
    },
    readSelected: async (_grant, reference) => { const result = qa.published.find(item => item.reference.artifactId === reference.artifactId); return { artifact: { ...result.metadata, reference }, bytes: new Uint8Array(result.bytes) } },
  },
}
qa.reopen = index => mount({ root, host, contextKey: `retained-${index}`, resources: { artifactGrant: { id: 'editor', artifacts: [{ reference: qa.published[index].reference }] } } })
qa.reader = () => reader({ root, host })
qa.command = input => run(input, { host, step: async (key, operation) => { if (!qa.checkpoints.has(key)) qa.checkpoints.set(key, await operation()); return qa.checkpoints.get(key) } })
await mount({ root, host, contextKey: 'new' })
