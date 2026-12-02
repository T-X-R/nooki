import { mount } from '/examples/isolated-game/main.js'
const qa = window.qa = { saved: null, failReply: false, attempts: [], language: 'en' }
const host = {
  environment: { getSnapshot: () => ({ language: qa.language }) },
  storage: {
    get: async () => structuredClone(qa.saved),
    set: async (_key, value) => { qa.saved = structuredClone(value); qa.attempts.push(structuredClone(value)); if (qa.failReply) { qa.failReply = false; throw new Error('Synthetic reply loss') } },
  },
}
qa.reopen = () => mount({ root: document.getElementById('root'), host })
await qa.reopen()
