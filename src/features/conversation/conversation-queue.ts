import { taskRunner } from '../../platform/tasks.ts'
import { CONVERSATION_OWNER, type ConversationInput } from './conversation-model.ts'

type Entry = { id: string; input: ConversationInput }
type Queue = { after: string; items: Entry[]; sending?: string; paused?: boolean; error?: string }

// Pending drafts live for the window's lifetime. The task runner takes ownership once admitted.
let queues: Readonly<Record<string, Queue>> = {}
const listeners = new Set<() => void>()
function set(thread: string, queue?: Queue) {
  const next = { ...queues }
  if (queue?.items.length) next[thread] = queue
  else delete next[thread]
  queues = next
  for (const listener of listeners) listener()
}

async function dispatch(thread: string, queue: Queue) {
  const [entry] = queue.items
  set(thread, { ...queue, sending: entry.id, paused: false, error: undefined })
  try {
    const taskId = await taskRunner.start(CONVERSATION_OWNER, 'respond', entry.input)
    const current = queues[thread]
    if (current?.sending !== entry.id) return
    set(thread, { after: taskId, items: current.items.slice(1) })
    advance()
  } catch (error) {
    const current = queues[thread]
    if (current?.sending === entry.id) set(thread, { ...current, sending: undefined, paused: true, error: String(error) })
  }
}

function advance() {
  const tasks = taskRunner.getSnapshot()
  for (const [thread, queue] of Object.entries(queues)) {
    if (queue.sending || queue.paused) continue
    const previous = tasks.find(record => record.id === queue.after)
    if (previous?.status === 'running') continue
    if (previous?.status === 'completed') void dispatch(thread, queue)
    else set(thread, { ...queue, paused: true })
  }
}

taskRunner.subscribe(advance)
export const conversationQueue = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  snapshot: () => queues,
  add(input: ConversationInput, after: string) {
    const queue = queues[input.threadId] ?? { after, items: [] }
    set(input.threadId, { ...queue, items: [...queue.items, { id: input.snapshotId, input }] })
    advance()
  },
  remove(thread: string, id: string) {
    const queue = queues[thread]
    if (queue && queue.sending !== id) set(thread, { ...queue, items: queue.items.filter(item => item.id !== id) })
  },
  resume(thread: string) {
    const queue = queues[thread]
    if (queue?.paused && !queue.sending) void dispatch(thread, queue)
  },
  clear(thread: string) { if (queues[thread]) set(thread) },
}
