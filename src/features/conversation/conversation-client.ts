import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { applyConversationEvent, retainPublicSummary, type ApprovalRequests, type Conversation, type ConversationEvent, type ConversationInput } from './conversation-model.ts'

const listeners = new Set<() => void>()
let cache: Readonly<Record<string, Conversation>> = {}
let listening: Promise<unknown> | undefined
const approvalEvents: Record<string, ApprovalRequests> = {}
const edits: Record<string, number> = {}
const revisions: Record<string, number> = {}
function emit() { listeners.forEach((listener) => listener()) }
function desktop() { if (!window.__TAURI_INTERNALS__) throw new Error('对话需要桌面版 Nooki 和已安装的 agent / Desktop Nooki and an installed agent are required') }
export const conversationClient = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  getSnapshot: () => cache,
  async answerQuestion(threadId: string, turnId: string, itemId: string, answers: string[]) {
    await this.connect()
    await invoke('conversation_answer_question', { threadId, turnId, itemId, answers })
  },
  async connect() {
    desktop()
    listening ??= listen<ConversationEvent>('workbench:conversation-event', ({ payload }) => {
      const id = payload.params?.threadId
      if (!id) return
      if (payload.method === 'workbench/approvals' && payload.params?.approvals) approvalEvents[id] = payload.params.approvals
      if (!cache[id]) return
      const next = applyConversationEvent(cache[id], payload)
      if (next !== cache[id]) { revisions[id] = (revisions[id] ?? 0) + 1; cache = { ...cache, [id]: next }; emit() }
    }).catch((error) => { listening = undefined; throw error })
    await listening
  },
  async list(cursor?: string | null, archived = false): Promise<{ data: Conversation[]; nextCursor: string | null }> { await this.connect(); return invoke('conversation_list', { cursor: cursor ?? null, archived }) },
  async change(id: string, action: 'archive' | 'restore' | 'delete') {
    await this.connect()
    const managed = await invoke<Conversation | null>('conversation_change', { id, action })
    revisions[id] = (revisions[id] ?? 0) + 1
    cache = { ...cache, [id]: managed?.taskId ? { ...managed, turns: cache[id]?.turns ?? [] } : action === 'restore' ? { ...(cache[id] ?? { id, preview: '', createdAt: 0, updatedAt: 0, turns: [] }), archived: false } : { id, preview: '', createdAt: 0, updatedAt: 0, turns: [], archived: true } }
    emit()
    window.dispatchEvent(new Event('workbench:conversations-changed'))
  },
  async create(taskTitle?: string, agent?: string): Promise<Conversation> {
    await this.connect()
    const thread = taskTitle === undefined
      ? await invoke<Conversation>('conversation_create', { agent })
      : await invoke<Conversation>('conversation_create_board_thread', { title: taskTitle })
    cache = { ...cache, [thread.id]: thread }; emit(); return thread
  },
  async revert(threadId: string, edit: NonNullable<ConversationInput['edit']>, requestId: string) {
    await this.connect()
    const thread = await invoke<Conversation>('conversation_edit_history', { threadId, edit, requestId })
    edits[threadId] = (edits[threadId] ?? 0) + 1
    cache = { ...cache, [threadId]: thread }; emit()
    window.dispatchEvent(new Event('workbench:conversations-changed'))
  },
  async read(id: string, cursor?: string | null) {
    await this.connect()
    if (cache[id]?.archived && !cache[id]?.taskId) throw new Error('会话已归档，请先恢复 / Restore this archived conversation first')
    const editBefore = edits[id]
    const approvalBefore = approvalEvents[id]
    const before = revisions[id] ?? 0
    const thread = await invoke<Conversation>('conversation_read', { id, cursor: cursor ?? null })
    if (cache[id]?.archived && !cache[id]?.taskId) throw new Error('会话已归档，请先恢复 / Restore this archived conversation first')
    if (editBefore !== edits[id]) return cache[id]
    const previous = cache[id]
    if (approvalEvents[id] !== approvalBefore) thread.approvals = approvalEvents[id]
    if (previous) {
      const items = new Map(previous.turns.flatMap((turn) => turn.items.map((item) => [item.id, item] as const)))
      thread.turns = thread.turns.map((turn) => ({ ...turn, items: turn.items.map((item) => retainPublicSummary(items.get(item.id), item)) }))
    }
    if (previous && (cursor || (revisions[id] ?? 0) !== before)) {
      const turns = new Map(thread.turns.map((turn) => [turn.id, turn]))
      for (const turn of previous.turns) { if (cursor || (revisions[id] ?? 0) !== before) turns.set(turn.id, turn) }
      thread.turns = [...turns.values()].sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0))
      if (!cursor && previous.nextCursor) thread.nextCursor = previous.nextCursor
    }
    cache = { ...cache, [id]: thread }; emit(); return thread
  },
}
