import { ArchiveIcon, Pencil2Icon, ChevronDownIcon, ChevronRightIcon } from '@radix-ui/react-icons'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { conversationQueue } from './conversation-queue.ts'
import { conversationClient } from './conversation-client.ts'
import { CONVERSATION_OWNER, type Conversation, type ConversationInput } from './conversation-model.ts'
import { taskBoard } from '../task-board/task-board.ts'
import { taskRunner } from '../../platform/tasks.ts'

let lastPage: { data: Conversation[]; nextCursor: string | null } | undefined

export function ConversationNavigation({ language, selectedId, onSelect }: {
  language: 'zh' | 'en'; selectedId: string | null; onSelect(id: string | null): void
}) {
  const zh = language === 'zh'
  const [changing, setChanging] = useState<string | null>(null)
  const [refresh, setRefresh] = useState(0)
  useEffect(() => { const changed = () => setRefresh((value) => value + 1); window.addEventListener('workbench:conversations-changed', changed); return () => window.removeEventListener('workbench:conversations-changed', changed) }, [])
  const [expanded, setExpanded] = useState(() => window.innerWidth > 760)
  const [visibleCount, setVisibleCount] = useState(5)
  const [sessions, setSessions] = useState<Conversation[]>(() => lastPage?.data ?? [])
  const [cursor, setCursor] = useState<string | null>(() => lastPage?.nextCursor ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const board = useSyncExternalStore(taskBoard.subscribe, taskBoard.snapshot)
  const tasks = useSyncExternalStore(taskRunner.subscribe, taskRunner.getSnapshot, taskRunner.getSnapshot)
  const cache = useSyncExternalStore(conversationClient.subscribe, conversationClient.getSnapshot, conversationClient.getSnapshot)
  const history = new Map(sessions.map((session) => [session.id, session]))
  for (const task of tasks) {
    if (task.capabilityId !== CONVERSATION_OWNER || task.job !== 'respond') continue
    const input = task.input as ConversationInput
    const session = history.get(input.threadId) ?? (task.status === 'running' ? cache[input.threadId] : undefined)
    if (!session) continue
    history.set(input.threadId, {
      ...session, id: input.threadId, name: session.name || input.boardTask?.title, preview: session?.preview || input.message,
      turns: [],
    })
  }
  const visibleSessions = [...history.values()].filter((session) => !cache[session.id]?.archived).sort((a, b) => b.createdAt - a.createdAt)
  const taskStatus = tasks.filter((task) => task.capabilityId === CONVERSATION_OWNER && task.job === 'respond' && task.status !== 'running').map((task) => `${task.id}:${task.status}`).join(',')
  useEffect(() => {
    if (!expanded) return
    let current = true
    setBusy(true); setError(null)
    void conversationClient.list().then((page) => {
      if (current) { lastPage = page; setSessions(page.data); setCursor(page.nextCursor) }
    }).catch((reason) => { if (current) setError(String(reason)) }).finally(() => { if (current) setBusy(false) })
    return () => { current = false }
  }, [expanded, taskStatus, refresh])
  const more = async () => {
    if (visibleCount < visibleSessions.length) { setVisibleCount((count) => count + 5); return }
    setBusy(true); setError(null)
    try {
      const page = await conversationClient.list(cursor)
      setSessions((previous) => [...previous, ...page.data.filter((item) => !previous.some((p) => p.id === item.id))]); setCursor(page.nextCursor)
      setVisibleCount((count) => count + 5)
    } catch (reason) { setError(String(reason)) } finally { setBusy(false) }
  }
  const newChatLabel = zh ? '新建对话' : 'New chat'
  const toggleLabel = expanded ? (zh ? '收起会话历史' : 'Collapse history') : (zh ? '展开会话历史' : 'Show history')
  return <aside className={`context-pane conversation-history${expanded ? '' : ' is-collapsed'}`}>
    <header className="context-heading">
      {expanded && <h2>{zh ? '会话' : 'Conversations'}</h2>}
      {expanded && <button className="icon-button context-new" aria-label={newChatLabel} onClick={() => onSelect(null)}><Pencil2Icon /><span aria-hidden="true">{newChatLabel}</span></button>}
      <button className="icon-button pane-toggle" title={toggleLabel} aria-label={toggleLabel} aria-expanded={expanded} aria-controls="sidebar-conversation-history" onClick={() => { setVisibleCount(5); setExpanded(!expanded) }}><ChevronRightIcon /></button>
    </header>
    {expanded && <div className="nav-conversation-history" id="sidebar-conversation-history">
      {visibleSessions.slice(0, visibleCount).map((session) => {
        const task = board.cards.find(card => card.id === session.taskId)
        const running = !!task?.activeTurn || task?.goal?.status === 'active' || task?.status === 'queued' || tasks.some((task) => task.capabilityId === CONVERSATION_OWNER && task.job === 'respond' && (task.input as ConversationInput).threadId === session.id && task.status === 'running') || (!task && session.status?.type === 'active')
        return <div className="nav-list-row" key={session.id}><button className="nav-row-label" title={session.name || session.preview} aria-current={selectedId === session.id ? 'page' : undefined} onClick={() => onSelect(session.id)}><span>{session.name || session.preview || (zh ? '新对话' : 'New conversation')}</span></button><div className="nav-row-actions"><button className="icon-button" disabled={!!changing || running} aria-label={`${zh ? '归档会话' : 'Archive conversation'}：${session.name || session.preview}`} title={running ? (task ? (zh ? '请先暂停或停止任务，并等待本轮结束' : 'Pause or stop the task and wait for this turn to finish') : (zh ? '会话完成后可归档' : 'Archive after this conversation finishes')) : (zh ? '归档会话' : 'Archive conversation')} onClick={() => {
          setChanging(session.id); setError(null)
          void conversationClient.change(session.id, 'archive').then(() => { conversationQueue.clear(session.id); setSessions((rows) => rows.filter((row) => row.id !== session.id)); if (selectedId === session.id) onSelect(null) }).catch((reason) => setError(String(reason))).finally(() => setChanging(null))
        }}><ArchiveIcon /></button></div></div>
      })}
      {busy && <p role="status">{zh ? '正在读取会话…' : 'Loading conversations…'}</p>}
      {error && <><p role="alert">{error}</p><button disabled={busy} onClick={() => setRefresh((value) => value + 1)}>{zh ? '重试' : 'Retry'}</button></>}
      {!busy && !error && !visibleSessions.length && <div className="nav-conversation-empty"><strong>{zh ? '暂无会话' : 'No conversations yet'}</strong><p>{zh ? '点击「新建对话」开始' : 'Choose New chat above to get started'}</p></div>}
      {(visibleCount < visibleSessions.length || cursor) && <button className="nav-conversation-more" disabled={busy} onClick={() => void more()}><span>{zh ? '显示更多' : 'Show more'}</span><ChevronDownIcon aria-hidden="true" /></button>}
    </div>}
  </aside>
}
