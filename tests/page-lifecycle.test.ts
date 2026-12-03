import assert from 'node:assert/strict'
import test from 'node:test'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'
test('page SDK acknowledges inspect/save/discard only after handlers finish and reports save failure', async () => {
  const original = globalThis.setInterval; let tick: () => Promise<void> = async () => {}, action = 'inspect', dirty = true, fail = true, reply: any
  globalThis.setInterval = ((callback: () => Promise<void>) => { tick = callback; return 1 }) as any
  try {
    const host = await createIsolatedHost(async (method: string, input: any) => {
      if (method === 'environment.get') return {}
      if (method === 'page.poll') return { id: 'decision', action }
      if (method === 'page.reply') reply = input
    })
    await host.page.setLeaveHandler({ inspect: () => ({ dirty, title: 'B' }), save: async () => { if (fail) throw new Error('Write failed'); dirty = false }, discard: async () => { dirty = false } })
    await tick(); assert.equal(reply.dirty, true)
    action = 'save'; await tick(); assert.match(reply.error, /Write failed/); assert.equal(dirty, true)
    fail = false; await tick(); assert.equal(reply.dirty, false)
    dirty = true; action = 'discard'; await tick(); assert.equal(reply.dirty, false)
  } finally { globalThis.setInterval = original }
})
