import test from 'node:test'
import assert from 'node:assert/strict'
import { activityStorageKey, createActivityStore, createNativeActivityStore, todayFeed } from '../src/platform/activity-store.ts'
import type { TaskRecord } from '../packages/capability-contract/src/index.ts'

test('legacy activity survives restart and stable business keys update without duplicate rows', () => {
  const values = new Map([[activityStorageKey, JSON.stringify([{ id: 'old', title: 'Old diary', type: 'diary.entry.saved', source: 'diary', occurredAt: '2026-09-01' }])]])
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) } }
  const first = createActivityStore(storage)
  first.load()
  first.write('diary', { key: 'entry-1', type: 'saved', title: 'First title' })
  first.write('diary', { key: 'entry-1', type: 'saved', title: 'Updated title' })
  first.write('other', { key: 'entry-1', type: 'saved', title: 'Other capability' })
  const restarted = createActivityStore(storage); restarted.load()
  assert.equal(restarted.getSnapshot().length, 3)
  assert.equal(restarted.getSnapshot()[1].title, 'Updated title')
})

test('failed persistence never acknowledges an event or changes subscribers', () => {
  const store = createActivityStore({ getItem: () => null, setItem: () => { throw new Error('disk full') } })
  let emitted = false
  store.subscribe(() => { emitted = true })
  assert.throws(() => store.write('cap', { title: 'not saved', type: 'saved' }), /disk full/)
  assert.equal(emitted, false)
  assert.equal(store.getSnapshot().length, 0)
})

test('attention tasks suppress their own activity, completed tasks leave only the business fact', () => {
  const event = { id: 'event', taskId: 'task', type: 'generated', title: 'Review', source: 'cap', occurredAt: '2026-09-08' }
  for (const status of ['running', 'failed', 'interrupted'] as const) {
    const task = { id: 'task', status } as TaskRecord
    assert.deepEqual(todayFeed([event], [task]), { tasks: [task], events: [] })
  }
  assert.deepEqual(todayFeed([event], [{ id: 'task', status: 'completed' } as TaskRecord]), { tasks: [], events: [event] })
})


test('legacy diary edits coalesce by entry ID across renamed titles and new event keys after reload', () => {
  const old = { id: 'old', title: 'Original title', type: 'diary.entry.saved', source: 'com.personal.diary', payload: { entryId: 'entry-1' }, occurredAt: '2026-09-01' }
  const updated = { ...old, id: 'updated', title: 'Renamed', key: 'diary-entry-1', occurredAt: '2026-09-02' }
  const other = { ...old, id: 'other', title: 'Renamed', payload: { entryId: 'entry-2' } }
  const store = createActivityStore({ getItem: () => JSON.stringify([old, updated, other]), setItem: () => undefined }); store.load()
  assert.deepEqual(todayFeed(store.getSnapshot(), []).events, [updated, other])
  assert.equal(store.getSnapshot().length, 3, 'retains persisted history')
})

test('document identity joins different event keys and keeps only the latest visible fact', () => {
  const target = { kind: 'library-document' as const, documentId: 'cap/collection/2026/09/doc', title: 'Same title' }
  const first = { id: 'first', key: 'created', target, title: 'Same title', type: 'created', source: 'cap', occurredAt: '2026-09-01' }
  const second = { ...first, id: 'second', key: 'updated', type: 'saved', occurredAt: '2026-09-02' }
  const latest = { ...second, id: 'latest', target: undefined, taskId: 'task', occurredAt: '2026-09-03' }
  const unrelated = { ...first, id: 'other', key: undefined, target: { ...target, documentId: 'cap/collection/2026/09/other' } }
  assert.deepEqual(todayFeed([first, latest, unrelated, second], []).events, [latest, unrelated])
  assert.deepEqual(todayFeed([first, latest, unrelated, second], [{ id: 'task', status: 'running' } as TaskRecord]).events, [unrelated])
})


test('native activity imports old history once and does not acknowledge failed writes or overwrite newer facts with an in-flight read', async () => {
  const legacy = { id: 'old', type: 'saved', title: 'Legacy', source: 'cap', occurredAt: '2026-09-01' }
  let imports = 0, fail = false, delayed: ((value: any) => void) | undefined, delay = false
  const store = createNativeActivityStore({ getItem: () => JSON.stringify([legacy]), setItem: () => { throw new Error('Must retain old history') } }, async <T>(name: string, args?: Record<string, any>): Promise<T> => {
    if (name === 'activity_import') { imports++; assert.deepEqual(args?.events, [legacy]); return [legacy] as T }
    if (name === 'activity_list') return (delay ? new Promise(resolve => { delayed = resolve }) : [legacy]) as T
    if (name === 'activity_write') { if (fail) throw new Error('disk full'); return { ...args?.event, id: 'new', source: args?.source, occurredAt: '2026-12-02' } as T }
    throw new Error(name)
  })
  await store.load(); delay = true
  const pending = store.load(); await new Promise(resolve => setImmediate(resolve))
  await store.write('cap', { type: 'saved', title: 'New fact' })
  delayed!([legacy]); await pending
  assert.equal(store.getSnapshot().at(-1)?.title, 'New fact')
  fail = true; await assert.rejects(store.write('cap', { type: 'saved', title: 'Not saved' }), /disk full/)
  assert.equal(store.getSnapshot().at(-1)?.title, 'New fact'); assert.equal(imports, 1)
})
