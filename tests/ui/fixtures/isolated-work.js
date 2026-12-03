import { mount } from '/examples/isolated-work/main.js'
const copy = value => JSON.parse(JSON.stringify(value)), saved = new Map()
const source = { kind: 'library-document', documentId: 'source', title: 'Synthetic meeting', grantId: 'grant', revision: 'one' }
const qa = { starts: [], publications: [], tasks: [], attachments: [], delegations: [], handoffs: [], observations: [], failStart: true }
const host = {
  environment: { getSnapshot: () => ({ language: 'en', theme: 'light' }), subscribe: () => () => {} },
  storage: { get: async key => copy(saved.get(key) ?? null), set: async (key, value) => { saved.set(key, copy(value)) } },
  library: { requestSelection: async () => ({ status: 'selected', grant: { id: 'grant', documents: [{ reference: source }] } }) },
  agents: {
    listAvailable: async () => [{ id: 'codex', name: 'Codex' }],
    start: async (input, options) => {
      const retained = saved.get('workflow').agent
      if (retained.key !== options.idempotencyKey || JSON.stringify(input) !== JSON.stringify(retained.input)) throw new Error('Intent was not saved before starting')
      qa.starts.push(copy({ input, options }))
      if (qa.failStart) { qa.failStart = false; throw Object.assign(new Error('Unknown outcome; retry the saved request'), { code: 'OUTCOME_UNKNOWN' }) }
      return { status: 'started', run: { id: 'run', agentId: 'codex', status: 'running', result: null } }
    },
    subscribe: (id, listener, failure) => { qa.observations.push(id); if (qa.revoked) { failure({ code: 'PERMISSION_DENIED', message: 'PERMISSION_DENIED' }); return () => {} } listener({ id, agentId: 'codex', status: 'completed', result: { text: '{"notes":"# Prepared notes"}', data: { notes: '# Prepared notes' } } }); return () => {} },
    cancel: async () => { throw new Error('Completed run cannot be cancelled by this fixture') },
  },
  documents: { publish: async document => { qa.publications.push(copy(document)) }, open: async reference => { qa.opened = reference } },
  board: {
    create: async (input, options) => { qa.tasks.push(copy({ input, options })); return { id: 'task', revision: 1 } },
    requestSelection: async () => ({ status: 'selected', grant: { id: 'task-grant', items: [{ id: 'task', revision: 1, title: 'Follow up' }] } }),
    attachDelivery: async (input, options) => { qa.attachments.push(copy({ input, options })); return { item: { id: 'task', revision: 2 }, deliveryId: 'delivery' } },
    requestDelegation: async (input, options) => { qa.delegations.push(copy({ input, options })); return { status: 'delegated', receipt: { taskId: 'task', receiptId: 'delegated', engine: 'codex' } } },
  },
  conversations: { handoff: async (input, options) => { qa.handoffs.push(copy({ input, options })); return { status: 'handedOff', receipt: { draftId: 'draft', target: { kind: 'new' } } } } },
}
qa.remount = () => mount({ root: document.getElementById('root'), host })
window.qa = qa
await qa.remount()
