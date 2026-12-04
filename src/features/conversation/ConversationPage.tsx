import { LibraryMenu } from '../library/LibraryMenu.tsx'
import { DestinationSelect } from '../../shared/DestinationSelect.tsx'
import type { AgentTool } from '../../platform/agent-tools.ts'
import { ConversationModelControls } from './ConversationModelControls.tsx'
import { ConversationHandoffs, HandoffOffer, type HandoffDraft } from './ConversationHandoffs.tsx'
import { taskBoard, goalCommand } from '../task-board/task-board.ts'
import { ConversationGoalRequests, ConversationRequests } from './ConversationGoalRequests.tsx'
import { ConversationTaskCard } from './ConversationTaskCard.tsx'
import { observeDelivery } from '../desktop-pet/delivery-receipts.ts'
import { attachmentDocumentIds, type FolderAttachment, type LibrarySelection } from './library-folder-attachments.ts'
import { FolderIcon } from '../library/LibraryDirectory.tsx'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { ArrowUpIcon, Pencil1Icon, LockClosedIcon, LightningBoltIcon, Component1Icon, CheckIcon, ChevronDownIcon, Cross2Icon, FileTextIcon, MagnifyingGlassIcon, PlusIcon, ReloadIcon, Share1Icon, StopIcon, UploadIcon } from '@radix-ui/react-icons'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { DocumentReference, SelectedDocument, TaskRecord } from '../../../packages/capability-contract/src/index.ts'
import { parseReferenceHref } from '../../../packages/capability-contract/src/references.ts'
import { taskRunner } from '../../platform/tasks.ts'
import { conversationQueue } from './conversation-queue.ts'
import { conversationClient } from './conversation-client.ts'
import { CONVERSATION_OWNER, type ApprovalMode, type ConversationOptions, conversationAgentName, isConversationProcessItem, isConversationAnswer, isAsyncQuestion, asyncQuestionReply, waitingForResponse, conversationDuration, type ConversationInput, type ConversationItem, type ConversationResult, type ConversationTurn, type SaveAnswerInput } from './conversation-model.ts'
import { listLibraryDocuments, searchLibraryContent, type LibraryDocumentMetadata } from '../../platform/document-library.ts'
import './conversation.css'
import { createGreetingRotation, type conversationGreetings } from './conversation-greetings.ts'
import { ConversationSaveDialog } from './ConversationSaveDialog.tsx'
import { ConversationQuestion } from './ConversationQuestion.tsx'
import { ConversationArtifacts } from './ConversationArtifacts.tsx'
import { artifactTitle, capabilityDraftArtifact, decodeAttachment, validateAttachments, type ConversationAttachment } from './conversation-documents.ts'
import { applySkillMention, attachedSkills, matchSkills, skillMention, type SkillMention } from './conversation-skills.ts'
import type { PoolSkill } from '../skills/skill-pool.ts'
import { CopyButton, CopyableCodeBlock } from './CopyableCodeBlock.ts'
import { CapabilityInvocationCard } from './CapabilityInvocationCard.tsx'
import { capabilityInvocationStore } from './capability-invocations.ts'

// UI drafts only; the selected agent's native session is the authority for session history and messages.
const openingGreetings = createGreetingRotation()
const drafts = new Map<string, { text: string; ids: string[]; folders: FolderAttachment[]; uploads: ConversationAttachment[]; handoff?: { id: string; title: string } }>()
let currentSession: string | null = null
function focusMessageEnd(editor: HTMLTextAreaElement | null) {
  if (!editor) return
  editor.focus()
  editor.setSelectionRange(editor.value.length, editor.value.length)
}
function ConversationMarkdown({ text, onDocument, zh }: { text: string; onDocument(ref: DocumentReference): void; zh: boolean }) {
  return <Markdown remarkPlugins={[remarkGfm]} components={{ pre: ({ children }) => <CopyableCodeBlock zh={zh}>{children}</CopyableCodeBlock>, a: ({ href, children }) => {
    const ref = parseReferenceHref(href ?? '')
    return ref ? <a href={href} onClick={(event) => { event.preventDefault(); onDocument(ref) }}>{children}</a> : <a href={href} target="_blank" rel="noreferrer">{children}</a>
  } }}>{text}</Markdown>
}
const processTitles: Record<string, [string, string]> = {
  reasoning: ['思考摘要', 'Thinking summary'], plan: ['计划', 'Plan'],
  fileChange: ['修改文件', 'File changes'], webSearch: ['搜索网页', 'Web search'],
  contextCompaction: ['整理上下文', 'Context compaction'], collabAgentToolCall: ['调用 Agent', 'Agent call'],
  read: ['读取文件', 'Read file'], edit: ['编辑文件', 'Edit file'], write: ['写入文件', 'Write file'],
}

function ProcessItem({ item, zh }: { item: ConversationItem; zh: boolean }) {
  const summary = item.type === 'reasoning' ? item.summary?.join('\n\n') : item.type === 'plan' ? item.text : item.aggregatedOutput
  const action = processTitles[item.tool?.toLowerCase() || item.type]
  const label = action?.[zh ? 0 : 1] ?? (item.tool || item.command || item.type)
  const status = ({ inProgress: zh ? '进行中' : 'Running', completed: zh ? '完成' : 'Done', failed: zh ? '失败' : 'Failed' } as Record<string, string>)[item.status ?? ''] ?? item.status
  if (item.type === 'reasoning') return summary?.trim() ? <pre className="conversation-reasoning" tabIndex={0} aria-label={label}>{summary}</pre> : null
  return <details className="conversation-process">
    <summary><ChevronDownIcon /><span>{label}</span>{status && <small>{status}</small>}</summary>
    {item.command && item.command !== label && <pre>{item.command}</pre>}
    {summary && <pre tabIndex={0} aria-label={label}>{summary}</pre>}
    {item.type === 'fileChange' && <pre>{JSON.stringify(item.changes, null, 2)}</pre>}
    {item.result != null && <pre>{JSON.stringify(item.result, null, 2)}</pre>}
    {item.error != null && <pre>{JSON.stringify(item.error, null, 2)}</pre>}
  </details>
}

function TurnProcess({ turn, zh, children }: { turn: ConversationTurn; zh: boolean; children: ReactNode }) {
  const { status } = turn
  const duration = conversationDuration(turn, zh)
  const [open, setOpen] = useState(status !== 'completed')
  useEffect(() => { setOpen(status !== 'completed') }, [status])
  return <details className="conversation-turn-process" open={open} onToggle={(event) => { if (event.target === event.currentTarget) setOpen(event.currentTarget.open) }}>
    <summary><ChevronDownIcon /><span>{status === 'completed' ? (duration ? `${zh ? '用时' : 'Worked for'} ${duration}` : (zh ? '过程已完成' : 'Work completed')) : (zh ? '思考过程' : 'Process')}</span></summary>
    <div className="conversation-turn-process-body">{children}</div>
  </details>
}

export function ConversationPage({ onSelected, language, selectedAgent, agents, capabilities = [], incomingSelection, onConsumed, targetId, onTargetConsumed, onDocument, onTask, incomingHandoffId, onHandoffConsumed }: { onSelected(id: string | null): void; language: 'zh' | 'en'; selectedAgent: string; agents: AgentTool[]; capabilities?: { id: string; name: string; description?: string }[]; incomingSelection: LibrarySelection; onConsumed(): void; targetId: string | null; onTargetConsumed(): void; onDocument(ref: DocumentReference): void; onTask(id: string): void; incomingHandoffId?: string | null; onHandoffConsumed?(): void }) {
  const zh = language === 'zh'
  const board = useSyncExternalStore(taskBoard.subscribe, taskBoard.snapshot)
  const tasks = useSyncExternalStore(taskRunner.subscribe, taskRunner.getSnapshot, taskRunner.getSnapshot)
  const cache = useSyncExternalStore(conversationClient.subscribe, conversationClient.getSnapshot, conversationClient.getSnapshot)
  const capabilityInvocations = useSyncExternalStore(capabilityInvocationStore.subscribe, capabilityInvocationStore.getSnapshot, capabilityInvocationStore.getSnapshot)
  const [selected, setSelected] = useState<string | null>(targetId === 'new' ? null : targetId ?? currentSession)
  const [text, setText] = useState(() => drafts.get(targetId ?? currentSession ?? 'new')?.text ?? '')
  const [ids, setIds] = useState<string[]>(() => drafts.get(targetId ?? currentSession ?? 'new')?.ids ?? [])
  const [folders, setFolders] = useState<FolderAttachment[]>(() => drafts.get(targetId ?? currentSession ?? 'new')?.folders ?? [])
  const [uploads, setUploads] = useState<ConversationAttachment[]>(() => drafts.get(targetId ?? currentSession ?? 'new')?.uploads ?? [])
  const [handoff, setHandoff] = useState<{ id: string; title: string } | undefined>(() => drafts.get(targetId ?? currentSession ?? 'new')?.handoff)
  const [offer, setOffer] = useState<HandoffDraft | null>(null)
  const uploadInput = useRef<HTMLInputElement>(null)
  const [greeting, setGreeting] = useState<(typeof conversationGreetings)[number] | null>(null)
  const handledNewOpening = useRef(false)
  const [documents, setDocuments] = useState<LibraryDocumentMetadata[]>([])
  const [skills, setSkills] = useState<PoolSkill[]>([])
  const [mention, setMention] = useState<SkillMention | null>(null)
  const [highlighted, setHighlighted] = useState(0)
  const [options, setOptions] = useState<ConversationOptions>(() => {
    try { return JSON.parse(localStorage.getItem('nooki-conversation-options') || '{}') ?? {} } catch { return {} }
  })
  const [approvalModes, setApprovalModes] = useState<Partial<Record<string, ApprovalMode>>>({})
  const approvalMode = approvalModes[selected ?? 'new'] ?? (options.readOnly ? 'read' : 'ask')
  const updateOptions = (next: ConversationOptions) => {
    setOptions(next)
    localStorage.setItem('nooki-conversation-options', JSON.stringify(next))
  }
  const documentPicker = useRef<HTMLElement>(null)
  const [picker, setPicker] = useState(false)
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [preparing, setPreparing] = useState<{ threadId: string | null; message: string; documentIds: string[]; folders: FolderAttachment[]; uploads: ConversationAttachment[] } | null>(null)
  const [editing, setEditing] = useState<{ itemId: string; text: string } | null>(null)
  const [saving, setSaving] = useState<SaveAnswerInput | null>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const deliveredTurn = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const composer = useRef<HTMLTextAreaElement>(null)
  const thread = selected ? cache[selected] : undefined
  const deliveryTurnId = thread?.task?.status === 'review' ? thread.task.deliveryTurnId : undefined
  useEffect(() => {
    if (thread?.task && deliveryTurnId && deliveredTurn.current && (!targetId || targetId === selected)) {
      return observeDelivery(thread.task.id, deliveryTurnId, deliveredTurn.current)
    }
  }, [thread, deliveryTurnId, selected, targetId])
  const boardTask = thread?.task ?? board.cards.find(card => card.threadId === selected)
  const [agentOverride, setAgentOverride] = useState<string>()
  const draftAgent = agentOverride ?? selectedAgent
  const agentOptions = agents.filter(tool => tool.detected && ['codex', 'claude', 'pi'].includes(tool.id)).map(tool => ({ id: tool.id, name: tool.name }))
  if (!agentOptions.some(tool => tool.id === draftAgent)) agentOptions.unshift({ id: draftAgent, name: conversationAgentName(draftAgent) })
  const codexControls = !boardTask && (selected ? thread && (thread.agent || 'codex') === 'codex' : draftAgent === 'codex')
  const goalTask = boardTask?.engine === 'goals' ? boardTask : undefined
  const taskInputDisabled = goalTask ? !!goalTask.archived || !!goalTask.restored : !!boardTask && !['question', 'review'].includes(boardTask.status)
  const messageReceipt = useRef<{ thread: string; text: string; id: string } | null>(null)
  const conversationTasks = tasks.filter((t) => t.capabilityId === CONVERSATION_OWNER && (t.input as { threadId?: string }).threadId === selected)
  const running = conversationTasks.find((t) => t.job === 'respond' && t.status === 'running')
  const stopped = [...conversationTasks].reverse().find((t) => t.job === 'respond' && ['failed', 'cancelled', 'interrupted'].includes(t.status))
  const latestResponseTask = [...conversationTasks].reverse().find((t) => t.job === 'respond')
  const queues = useSyncExternalStore(conversationQueue.subscribe, conversationQueue.snapshot)
  const queue = selected ? queues[selected] : undefined
  const queueFollowUp = !boardTask && (!!running || !!queue)
  const runningTurn = running && thread?.turns.find(turn => turn.items.some(item => item.type === 'userMessage' && item.clientId === running.id))
  const pending = running
    ? (runningTurn ? null : running.input as ConversationInput)
    : preparing?.threadId === selected ? preparing : null
  const replacingTurn = (running?.input as ConversationInput | undefined)?.edit?.turnId
  const editIndex = replacingTurn ? thread?.turns.findIndex(turn => turn.id === replacingTurn) : undefined
  const visibleTurns = editIndex !== undefined && editIndex >= 0 ? thread?.turns.slice(0, editIndex) : thread?.turns
  const loading = !!selected && !thread && !error && !historyError && !pending
  const act = async (action: () => Promise<unknown>) => { setBusy(true); setError(null); try { await action() } catch (e) { setError(String(e)) } finally { setBusy(false) } }
  const select = (id: string | null) => {
    setEditing(null)
    drafts.set(selected ?? 'new', { text, ids, folders, uploads, handoff }); currentSession = id; setSelected(id); setMention(null)
    const draft = drafts.get(id ?? 'new'); setText(draft?.text ?? ''); setIds(draft?.ids ?? []); setFolders(draft?.folders ?? []); setUploads(draft?.uploads ?? []); setHandoff(draft?.handoff); setOffer(null); setPicker(false); setError(null); setHistoryError(null); follow.current = true
  }
  useEffect(() => {
    let current = true
    void listLibraryDocuments().then((docs) => { if (current) setDocuments(docs) }).catch((e) => { if (current) setError(String(e)) })
    return () => { current = false }
  }, [])
  // The pool is the list; Nooki only passes the name on. A machine without one simply has no menu.
  useEffect(() => {
    if (!window.__TAURI_INTERNALS__) return
    let current = true
    void invoke<PoolSkill[]>('skill_pool_list').then((pooled) => { if (current) setSkills(pooled) }).catch(() => {})
    return () => { current = false }
  }, [])
  useEffect(() => { if (targetId) { if (targetId === 'new') select(null); else if (targetId !== selected) select(targetId); onTargetConsumed() } }, [targetId])
  useEffect(() => {
    if (incomingSelection.documentIds.length || incomingSelection.folders.length) {
      setIds(previous => [...new Set([...previous, ...incomingSelection.documentIds])])
      setFolders(previous => [...previous.filter(folder => !incomingSelection.folders.some(item => item.id === folder.id)), ...incomingSelection.folders]); onConsumed()
    }
  }, [incomingSelection])
  useEffect(() => { onSelected(selected) }, [selected, onSelected])
  useEffect(() => { drafts.set(selected ?? 'new', { text, ids, folders, uploads, handoff }) }, [selected, text, ids, folders, uploads, handoff])
  useEffect(() => {
    const fresh = targetId === 'new' && !handledNewOpening.current
    handledNewOpening.current = targetId === 'new'
    if (targetId !== 'new' && selected && (!thread || thread.turns.length || running)) return
    setGreeting(openingGreetings.get(targetId === 'new' ? 'new' : selected ?? 'new', { fresh, hasDocuments: folders.length > 0 || ids.length > 0 || incomingSelection.documentIds.length + incomingSelection.folders.length > 0, hasText: !!text.trim() }))
  }, [selected, targetId, folders.length, ids.length, incomingSelection.documentIds.length + incomingSelection.folders.length, text, thread, running])
  const taskStatus = conversationTasks.filter(task => task.job === 'respond' && task.status !== 'running').map((t) => `${t.id}:${t.status}`).join(',')
  useEffect(() => {
    if (!selected) return
    let current = true
    let reading = false
    const refresh = () => {
      if (reading) return
      reading = true
      void conversationClient.read(selected).then(() => { if (current) setHistoryError(null) })
        .catch(e => { if (current) setHistoryError(String(e)) }).finally(() => { reading = false })
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => { current = false; window.removeEventListener('focus', refresh) }
  }, [selected, taskStatus])
  useEffect(() => {
    if (!selected || !(thread?.taskId || goalTask?.id)) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const refresh = async () => {
      try { await conversationClient.read(selected); if (!cancelled) setHistoryError(null) } catch (error) { if (!cancelled) setHistoryError(String(error)) }
      if (!cancelled) timer = setTimeout(() => void refresh(), 2000)
    }
    timer = setTimeout(() => void refresh(), 2000)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [selected, thread?.taskId, goalTask?.id])
  useEffect(() => {
    if (follow.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight
  }, [thread, running, pending])
  useEffect(() => {
    let current = true
    setMatches([])
    const timer = window.setTimeout(() => { void searchLibraryContent(query).then((next) => { if (current) setMatches(next) }).catch((e) => { if (current) setError(String(e)) }) }, 150)
    return () => { current = false; window.clearTimeout(timer) }
  }, [query])
  const filtered = documents.filter((doc) => !query.trim() || [doc.title, doc.capabilityName, doc.collectionName, doc.documentDate].some((value) => value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) || matches.includes(doc.id))
  useEffect(() => {
    if (!picker) return
    const outside = (event: PointerEvent) => { if (!documentPicker.current?.contains(event.target as Node)) setPicker(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setPicker(false); composer.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [picker])
  const attached = attachedSkills(text, skills)
  // The whole pool is offered and the menu scrolls: a person who keeps 40 skills means to see them.
  const suggestions = mention ? matchSkills(skills, mention.query) : []
  const editComposer = (next: { text: string; caret: number }) => {
    setText(next.text); setMention(null)
    requestAnimationFrame(() => { composer.current?.focus(); composer.current?.setSelectionRange(next.caret, next.caret) })
  }
  const appendToComposer = (token: string) => {
    const prefix = text && !/\s$/.test(text) ? text + ' ' : text
    const next = prefix + token + ' '
    editComposer({ text: next, caret: next.length })
  }
  const trackMention = (element: HTMLTextAreaElement) => {
    const found = element.selectionStart === element.selectionEnd ? skillMention(element.value, element.selectionStart) : null
    setMention(found); setHighlighted(0)
  }
  const chooseSkill = (skill: PoolSkill) => { if (mention) editComposer(applySkillMention(text, mention, skill)) }
  const send = () => void act(async () => {
    if (!text.trim() || busy || taskInputDisabled) return
    if (handoff && boardTask) throw new Error(zh ? '能力包草稿只能发送到普通聊天。' : 'Capability drafts can only be sent to ordinary conversations.')
    if (boardTask) {
      if (!goalTask && (ids.length || folders.length || uploads.length)) throw new Error(zh ? '旧任务仅支持文字反馈；新任务可引用资料。' : 'Legacy tasks accept text feedback only; new tasks support references.')
      validateAttachments(uploads, new Set([...ids, ...attachmentDocumentIds(folders)]).size)
      if (goalTask) {
        const message = text.trim()
        if (messageReceipt.current?.thread !== selected || messageReceipt.current?.text !== message) messageReceipt.current = { thread: selected!, text: message, id: crypto.randomUUID() }
        await goalCommand({ op: 'message', id: goalTask.id, message, messageId: messageReceipt.current.id, documentIds: [...new Set([...ids, ...attachmentDocumentIds(folders)])], uploads })
        messageReceipt.current = null
      } else { await taskBoard.continue(boardTask.id, text.trim()) }
      setText(''); setIds([]); setFolders([]); setUploads([]); setMention(null); setPicker(false)
      await conversationClient.read(selected!)
      return
    }
    if (loading || (selected && !thread && !running) || (!queueFollowUp && thread?.turns.some(t => t.status === 'inProgress'))) return
    validateAttachments(uploads, new Set([...ids, ...attachmentDocumentIds(folders)]).size)
    const message = text.trim()
    const documentIds = [...new Set([...ids, ...attachmentDocumentIds(folders)])]
    const attachedFolders = [...folders]
    const attachedUploads = [...uploads]
    const selectedSkills = attached
    if (!queueFollowUp) setPreparing({ threadId: selected, message, documentIds, folders: attachedFolders, uploads: attachedUploads }); follow.current = true
    setText(''); setIds([]); setFolders([]); setUploads([]); setHandoff(undefined); setOffer(null); setMention(null); setPicker(false)
    let id = selected
    let useCodexOptions = codexControls
    try {
      if (!id) {
        const created = await conversationClient.create(undefined, agentOverride)
        id = created.id
        useCodexOptions = (created.agent ?? 'codex') === 'codex'
        setApprovalModes(modes => {
          const { new: draftMode, ...saved } = modes
          return useCodexOptions && draftMode ? { ...saved, [created.id]: draftMode } : saved
        })
        currentSession = id
        setSelected(id)
        setAgentOverride(undefined)
        setPreparing(value => value ? { ...value, threadId: id } : value)
      }
      const { model, effort, speed } = options
      const turnOptions = approvalMode === 'read' ? { model, effort, speed, readOnly: true } : { model, effort, speed, approvalMode }
      const input: ConversationInput = { options: useCodexOptions ? turnOptions : undefined, threadId: id, message, documentIds, folders: attachedFolders, uploads: attachedUploads, skills: selectedSkills, snapshotId: crypto.randomUUID(), handoffId: handoff?.id }
      if (queueFollowUp) conversationQueue.add(input, queue?.after ?? running!.id)
      else await taskRunner.start(CONVERSATION_OWNER, 'respond', input)
      drafts.delete('new'); openingGreetings.clearDraft(); follow.current = true
    } catch (error) {
      const draft = { text, ids: [...ids], folders: attachedFolders, uploads: attachedUploads, handoff }
      drafts.set(id ?? 'new', draft)
      if (currentSession === id || (selected === id && currentSession === null)) { setText(text); setIds([...ids]); setFolders(attachedFolders); setUploads(attachedUploads); setHandoff(handoff) }
      throw error
    } finally { setPreparing(null) }
  })
  const attachFiles = async (files: File[]) => {
    const session = selected
    await act(async () => {
      const added = await Promise.all(files.map(async (file) => {
        if (file.size > 2_000_000) throw new Error(zh ? '单个附件不能超过 2 MB' : 'Each attachment must be at most 2 MB')
        return decodeAttachment(file.name, await file.arrayBuffer())
      }))
      validateAttachments([...uploads, ...added], new Set([...ids, ...attachmentDocumentIds(folders)]).size)
      if (currentSession === session) setUploads((previous) => [...previous, ...added])
    })
  }
  const uploadAttachments = (item: ConversationItem) => (tasks.find((record) => record.id === item.clientId)?.input as ConversationInput | undefined)?.uploads ?? []
  const turnArtifacts = (turnId: string) => [
    ...(thread?.task?.deliveryTurnId === turnId ? thread.task.delivery?.artifacts ?? [] : []),
    ...conversationTasks.filter((task) => task.job === 'respond' && task.status === 'completed' && (task.result as ConversationResult | null)?.turnId === turnId).flatMap((task) => (task.result as ConversationResult).artifacts ?? []),
    ...capabilityInvocations.filter((invocation) => invocation.context?.threadId === selected && invocation.context.turnId === turnId)
      .map(capabilityDraftArtifact).filter((artifact) => artifact !== null),
  ]
  const artifactSource = (turn: ConversationTurn) => [...turn.items].reverse().find(isConversationAnswer)?.id ?? turn.items[0]?.id
  const save = (messageId: string, content: string, title?: string, sourceArtifactId?: string) => {
    setSaving({ threadId: selected ?? undefined, messageId: crypto.randomUUID(), sourceMessageId: messageId, sourceArtifactId, content, title: title ?? (thread?.name || thread?.preview || (zh ? '对话成果' : 'Conversation answer')).slice(0, 120), date: new Date().toLocaleDateString('en-CA'), language })
  }
  const attachments = (item: ConversationItem) => {
    const task = tasks.find((record) => record.id === item.clientId)
    return (task?.checkpoints.sources as SelectedDocument[] | undefined) ?? []
  }
  const savedTask = (messageId: string) => [...tasks].reverse().find((t) => t.capabilityId === CONVERSATION_OWNER && t.job === 'save-answer' && ((t.input as SaveAnswerInput).sourceArtifactId ?? (t.input as SaveAnswerInput).sourceMessageId ?? (t.input as SaveAnswerInput).messageId) === messageId && (t.input as SaveAnswerInput).threadId === selected)
  const saveAction = (item: ConversationItem, title?: string, artifactId?: string) => {
    const task = savedTask(artifactId ?? item.id)
    return task?.status === 'completed' ? <button className="quiet-button" onClick={() => onDocument(task.result as DocumentReference)}><CheckIcon />{zh ? '已保存 · 打开' : 'Saved · Open'}</button> : task && ['failed', 'interrupted', 'cancelled'].includes(task.status) ? <button className="quiet-button" disabled={busy} onClick={() => void act(() => taskRunner.retry(task.id))}>{zh ? '重试保存' : 'Retry save'}</button> : <button className="quiet-button" disabled={task?.status === 'running'} onClick={() => save(item.id, item.text ?? '', title, artifactId)}><FileTextIcon />{task?.status === 'running' ? (zh ? '保存中…' : 'Saving…') : (zh ? '保存到资料库' : 'Save to Library')}</button>
  }
  const editBlocked = busy || !!boardTask || !!running || !!queue || !!thread?.turns.some(t => t.status === 'inProgress')
  const sendEdit = (turn: ConversationTurn, item: ConversationItem) => void act(async () => {
    const last = thread?.turns.at(-1)
    if (!selected || !last || !editing?.text.trim() || editBlocked) return
    const message = editing.text.trim()
    const original = tasks.find(record => record.id === item.clientId)?.input as ConversationInput | undefined
    const { model, effort, speed } = options
    await taskRunner.start(CONVERSATION_OWNER, 'respond', {
      threadId: selected, message, edit: { turnId: turn.id, itemId: item.id, lastTurnId: last.id },
      documentIds: original?.documentIds ?? [], folders: original?.folders ?? [], uploads: original?.uploads ?? [],
      skills: attachedSkills(message, skills), snapshotId: original?.snapshotId ?? crypto.randomUUID(),
      options: codexControls ? { model, effort, speed, ...(approvalMode === 'read' ? { readOnly: true } : { approvalMode }) } : undefined,
    } satisfies ConversationInput)
    if (currentSession === selected) { setEditing(null); follow.current = true }
  })
  const renderItem = (turn: ConversationTurn, item: ConversationItem) => {
    if (item.type === 'userMessage') {
      const body = item.content?.filter(part => part.type === 'text').map(part => part.text).join('\n') ?? ''
      const editLabel = zh ? '编辑消息' : 'Edit message'
      const edit = editing?.itemId === item.id ? editing : null
      return <div key={item.id} className="conversation-user-row" onKeyDown={event => {
        if (edit && !busy && event.key === 'Escape' && !event.nativeEvent.isComposing) setEditing(null)
      }}>
        <article className={edit ? 'conversation-user is-editing' : 'conversation-user'}>
          {((tasks.find(record => record.id === item.clientId)?.input as ConversationInput | undefined)?.folders ?? []).map(folder => <span className="conversation-folder-source" key={folder.id}><FolderIcon />{folder.name}<small>{attachmentDocumentIds([folder]).length} {zh ? '篇资料' : 'documents'}</small></span>)}{!!attachments(item).length && <div className="conversation-message-sources">{attachments(item).map((doc) => <button key={doc.reference.documentId} onClick={() => onDocument(doc.reference)}><FileTextIcon />{doc.reference.title}</button>)}</div>}{!!uploadAttachments(item).length && <div className="conversation-message-sources">{uploadAttachments(item).map((file) => <span key={file.id}><FileTextIcon />{file.name}</span>)}</div>}
          {edit ? <form onSubmit={event => { event.preventDefault(); sendEdit(turn, item) }}>
            <div className="conversation-message-editor" data-text={edit.text}>
              <textarea ref={focusMessageEnd} aria-label={editLabel} value={edit.text} disabled={busy} onChange={event => setEditing({ itemId: item.id, text: event.target.value })} onKeyDown={event => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit() }
              }} />
            </div>
            <div className="conversation-edit-actions">
              <button type="button" disabled={busy} onClick={() => setEditing(null)}>{zh ? '取消' : 'Cancel'}</button>
              <button type="submit" disabled={editBlocked || !edit.text.trim()}>{zh ? '发送' : 'Send'}</button>
            </div>
          </form> : <div className="conversation-message-body">{body}</div>}
        </article>
        {!edit && body && <div className="conversation-message-actions">
          {!boardTask && turn.items.find(entry => entry.type === 'userMessage')?.id === item.id && <button type="button" className="icon-button" aria-label={editLabel} title={editLabel} disabled={busy} onClick={() => setEditing({ itemId: item.id, text: body })}><Pencil1Icon /></button>}
          <CopyButton text={body} zh={zh} label={zh ? '复制消息' : 'Copy message'} />
        </div>}
      </div>
    }
    if (item.type === 'agentMessage') return <article className={`conversation-answer ${item.phase === 'commentary' ? 'is-commentary' : ''}`} key={item.id}>
      <div className="conversation-markdown"><ConversationMarkdown text={item.text ?? ''} onDocument={onDocument} zh={zh} /></div>
      {item.text && <div className="conversation-message-actions"><CopyButton text={item.text} zh={zh} label={zh ? '复制回复' : 'Copy reply'} /></div>}
    </article>
    return ['reasoning', 'plan', 'commandExecution', 'fileChange', 'mcpToolCall', 'dynamicToolCall', 'webSearch', 'contextCompaction', 'collabAgentToolCall'].includes(item.type) ? <ProcessItem key={item.id} item={item} zh={zh} /> : null
  }
  const isProcessMessage = (item: ConversationItem) => item.type === 'agentMessage' && item.delivery === 'async'
  const isProcessHistory = (item: ConversationItem) => isConversationProcessItem(item) || isProcessMessage(item)
  const questionReplyIds = new Set(thread?.turns.flatMap((turn) => turn.items.filter(isAsyncQuestion).map((item) => asyncQuestionReply(thread.turns, item.id)?.id)).filter(Boolean))
  const renderQuestion = (turn: ConversationTurn, item: ConversationItem) => isAsyncQuestion(item) ? <ConversationQuestion key={item.id} threadId={thread!.id} turnId={turn.id} item={item} active={turn.status === 'inProgress'} reply={asyncQuestionReply(thread!.turns, item.id)} zh={zh} /> : <aside className="conversation-question" key={item.id}><strong>{zh ? '执行中的消息' : 'Message during the task'}</strong><ConversationMarkdown text={item.text ?? ''} onDocument={onDocument} zh={zh} /></aside>
  const taskHint = (task: TaskRecord) => task.status === 'interrupted' ? (zh ? '会话连接已断开，可重新连接以核对执行状态。' : 'The connection was lost. Reconnect to check the execution state.') : task.status === 'cancelled' ? (zh ? '已请求停止，可重新连接核对状态，或发送新消息继续。' : 'Stop requested. Reconnect to check its state, or send a message to continue.') : task.error
  const latestTurn = visibleTurns?.at(-1)
  const showResponseStatus = running
    ? waitingForResponse(runningTurn ?? (latestTurn?.status === 'inProgress' ? latestTurn : undefined))
    : !!pending
  const empty = !goalTask && !loading && !pending && !thread?.turns.length && !running
  return <div className="conversation-page">
    <header className="conversation-toolbar">
      {selected && <span className="conversation-thread-title">{thread?.name || thread?.preview}</span>}
      <ConversationHandoffs zh={zh} incomingId={incomingHandoffId} onConsumed={onHandoffConsumed} onOpen={draft => {
        const target = draft.target
        if (target.kind === 'conversation' && board.cards.some(card => card.threadId === target.id)) throw new Error(zh ? '任务执行会话不能接收草稿。' : 'Task execution conversations cannot receive drafts.')
        const id = draft.target.kind === 'new' ? null : draft.target.id
        if (id !== selected) select(id)
        setOffer(draft)
      }} />
    </header>
    <div className="conversation-layout">
      <section className={`conversation-main ${empty ? 'is-empty' : ''}`} aria-label={zh ? '当前对话' : 'Current conversation'}>

        <div className="conversation-messages" ref={scroll} onWheel={(event) => { if (event.deltaY < 0) follow.current = false }} onKeyDown={(event) => { if (['ArrowUp', 'PageUp', 'Home'].includes(event.key) || (event.key === ' ' && event.shiftKey)) follow.current = false }} onClickCapture={(event) => { if ((event.target as HTMLElement).closest('summary')) follow.current = false }} onScroll={() => { const el = scroll.current!; follow.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 2 }}>
          {goalTask && <ConversationTaskCard task={goalTask} zh={zh} onOpen={onTask} />}
          {loading ? <div className="conversation-state" role="status"><ReloadIcon className="spin" />{zh ? '正在读取对话…' : 'Loading conversation…'}</div> : empty ? <div className="conversation-empty"><h2>{greeting?.[language]}</h2><p>{zh ? '带上一个问题，或几份资料，慢慢理出头绪。' : 'Bring a question or a few documents, and work through them at your own pace.'}</p></div> : <>
            {thread?.nextCursor && <button className="quiet-button" disabled={busy} onClick={() => void act(() => conversationClient.read(selected!, thread.nextCursor))}>{zh ? '加载更早消息' : 'Load earlier messages'}</button>}
            {visibleTurns?.map((turn) => <div className="conversation-turn" key={turn.id} ref={turn.id === deliveryTurnId && turn.status === 'completed' ? deliveredTurn : undefined}>{turn.items.filter((item) => item.type === 'userMessage' && !questionReplyIds.has(item.id)).map((item) => renderItem(turn, item))}
              {turn.items.some(isProcessHistory) && <TurnProcess turn={turn} zh={zh}>{turn.items.filter(isProcessHistory).map((item) => isProcessMessage(item) ? renderQuestion(turn, item) : renderItem(turn, item))}</TurnProcess>}
              {capabilityInvocations.filter((invocation) => invocation.context?.threadId === selected && invocation.context.turnId === turn.id).map((invocation) => <CapabilityInvocationCard key={invocation.invocationId} invocation={invocation} zh={zh} />)}
              {turn.items.filter(isConversationAnswer).map((item) => renderItem(turn, item))}{turn.error && <p className="conversation-error" role="alert">{turn.error.message}</p>}<ConversationArtifacts files={turnArtifacts(turn.id)} zh={zh} onDocument={onDocument} onSave={(file) => save(artifactSource(turn), file.content, artifactTitle(file.name), file.id)} saveAction={(file) => saveAction({ id: artifactSource(turn), type: 'agentMessage', text: file.content }, artifactTitle(file.name), file.id)} /></div>)}
            {pending && <div className="conversation-turn"><div className="conversation-user-row"><article className="conversation-user">
              {pending.folders?.map(folder => <span className="conversation-folder-source" key={folder.id}><FolderIcon />{folder.name}<small>{attachmentDocumentIds([folder]).length} {zh ? '篇资料' : 'documents'}</small></span>)}
              {!!pending.documentIds.length && <div className="conversation-message-sources">{pending.documentIds.map((id) => <span key={id}><FileTextIcon />{documents.find((doc) => doc.id === id)?.title ?? id}</span>)}</div>}
              {!!pending.uploads?.length && <div className="conversation-message-sources">{pending.uploads.map((file) => <span key={file.id}><FileTextIcon />{file.name}</span>)}</div>}
              <div className="conversation-message-body">{pending.message}</div>
            </article><div className="conversation-message-actions"><CopyButton text={pending.message} zh={zh} label={zh ? '复制消息' : 'Copy message'} /></div></div></div>}
            {showResponseStatus && <div className="conversation-state" role="status"><ReloadIcon className="spin" />{!running ? (zh ? '正在准备对话…' : 'Preparing conversation…') : (zh ? '正在生成…' : 'Generating…')}</div>}
          </>}
          {codexControls && thread?.approvals?.length ? <ConversationRequests requests={thread.approvals} zh={zh} busy={busy} act={act} reply={async (requestId, response) => {
            const requestToken = thread.approvals?.find(request => request.id === requestId)?.requestToken
            await invoke('conversation_answer_approval', { threadId: thread.id, requestId, requestToken, decision: response.decision })
            await conversationClient.read(thread.id)
          }} /> : null}
          {goalTask && <ConversationGoalRequests task={goalTask} zh={zh} busy={busy} act={act} />}
        </div>
        <div className="conversation-composer-area">
          {offer && <HandoffOffer draft={offer} zh={zh} adopted={handoff?.id === offer.id}
            disabled={busy || !!preparing || !!boardTask || (!!handoff && handoff.id !== offer.id) || offer.documents.some(doc => [...ids, ...attachmentDocumentIds(folders)].includes(doc.reference.documentId))}
            onClose={() => setOffer(null)} onAdopt={() => { setText(current => current ? `${current}\n\n${offer.text}` : offer.text); setHandoff({ id: offer.id, title: offer.title }); composer.current?.focus() }} />}

          {goalTask?.error && <p className="conversation-error" role="alert">{goalTask.error}</p>}
          {!goalTask && boardTask?.status === 'done' && <p className="conversation-recovery">{zh ? '任务已验收，执行会话保留在这里。' : 'This task has been accepted. Its conversation remains here.'}</p>}
          {goalTask?.restored && <p className="conversation-recovery">{zh ? '此任务来自备份，请先在任务详情恢复执行。' : 'This task was restored from a backup. Resume it from its task details first.'}</p>}
          {goalTask?.archived && <div className="conversation-recovery"><span>{zh ? '会话已归档，可恢复后继续聊天。' : 'This conversation is archived. Restore it to continue chatting.'}</span><button className="quiet-button" disabled={busy} onClick={() => void act(async () => { await conversationClient.change(selected!, 'restore'); await conversationClient.read(selected!) })}>{zh ? '恢复会话' : 'Restore conversation'}</button></div>}
          {thread?.capabilityTools === 'new-conversation-required' && <div className="conversation-recovery"><span>{zh ? '这个较早的 Codex 会话不能加载能力工具；新建会话后即可调用已安装能力。' : 'This older Codex conversation cannot load capability tools. Start a new conversation to use installed capabilities.'}</span></div>}
          {historyError && <p className="conversation-error" role="alert">{historyError}</p>}
          {error && <div className="conversation-error" role="alert"><span>{error}</span><button className="icon-button" aria-label={zh ? '关闭提示' : 'Dismiss'} onClick={() => setError(null)}><Cross2Icon /></button></div>}
          {stopped && stopped.id === latestResponseTask?.id && !running && <div className="conversation-recovery"><span>{taskHint(stopped)}</span><button className="quiet-button" disabled={busy} onClick={() => void act(() => taskRunner.reconnect(stopped.id))}><ReloadIcon />{zh ? '重新连接' : 'Reconnect'}</button></div>}
          {picker && <section ref={documentPicker} className="conversation-picker"><header><label><MagnifyingGlassIcon /><input autoFocus placeholder={zh ? '搜索标题、正文或来源' : 'Search titles, content or sources'} value={query} onChange={(event) => setQuery(event.target.value)} /></label><button className="icon-button" aria-label={zh ? '关闭资料选择' : 'Close document picker'} onClick={() => setPicker(false)}><Cross2Icon /></button></header><div className="conversation-picker-list">{filtered.map((doc) => <label key={doc.id}><input type="checkbox" checked={ids.includes(doc.id)} disabled={!ids.includes(doc.id) && new Set([...ids, ...attachmentDocumentIds(folders)]).size + uploads.length >= 50} onChange={() => setIds((current) => current.includes(doc.id) ? current.filter((id) => id !== doc.id) : [...current, doc.id])} /><FileTextIcon /><span><strong>{doc.title}</strong><small>{doc.collectionName} · {doc.documentDate}</small></span></label>)}{!filtered.length && <p>{zh ? '没有找到资料。' : 'No documents found.'}</p>}</div></section>}
          {queue && <section className="conversation-queue" aria-label={zh ? '待发消息' : 'Queued messages'}>
            <header><strong>{queue.paused ? (zh ? '队列已暂停' : 'Queue paused') : (zh ? '待发消息' : 'Queued messages')}</strong>
              {queue.paused && <button type="button" className="quiet-button" disabled={!!running || thread?.turns.some(turn => turn.status === 'inProgress')} onClick={() => conversationQueue.resume(selected!)}>{zh ? '继续发送' : 'Resume queue'}</button>}
            </header>
            {queue.error && <p role="alert">{queue.error}</p>}
            <ol>{queue.items.map(entry => <li key={entry.id}><span>{entry.input.message}</span><button type="button" className="icon-button" disabled={queue.sending === entry.id} aria-label={zh ? '撤回待发消息' : 'Remove queued message'} onClick={() => conversationQueue.remove(selected!, entry.id)}><Cross2Icon /></button></li>)}</ol>
          </section>}
          <form className="conversation-composer" onSubmit={(event) => { event.preventDefault(); send() }}>
            {handoff && <div className="conversation-attachments"><span><span className="conversation-upload-name"><FileTextIcon />{handoff.title} · {zh ? '保留资料' : 'retained sources'}</span><button type="button" aria-label={zh ? '移除草稿资料' : 'Remove draft sources'} onClick={() => setHandoff(undefined)}><Cross2Icon /></button></span></div>}
            {!!folders.length && <div className="conversation-attachments conversation-folder-attachments">{folders.map(folder => <span key={folder.id}><span className="conversation-folder-name"><FolderIcon />{folder.name}<small>{attachmentDocumentIds([folder]).length} {zh ? '篇资料' : 'documents'}</small></span><button type="button" aria-label={`${zh ? '移除文件夹' : 'Remove folder'} ${folder.name}`} onClick={() => setFolders(current => current.filter(item => item.id !== folder.id))}><Cross2Icon /></button></span>)}</div>}
            {!!ids.length && <div className="conversation-attachments">{ids.map((id) => <span key={id}><button type="button" onClick={() => onDocument({ kind: 'library-document', documentId: id, title: documents.find((d) => d.id === id)?.title ?? id })}><FileTextIcon />{documents.find((d) => d.id === id)?.title ?? id}</button><button type="button" aria-label={`${zh ? '移除引用' : 'Remove reference'} ${documents.find((d) => d.id === id)?.title ?? id}`} onClick={() => setIds((current) => current.filter((value) => value !== id))}><Cross2Icon /></button></span>)}</div>}
            {!!uploads.length && <div className="conversation-attachments">{uploads.map((file) => <span key={file.id}><span className="conversation-upload-name"><FileTextIcon />{file.name}</span><button type="button" aria-label={`${zh ? '移除附件' : 'Remove attachment'} ${file.name}`} onClick={() => setUploads((current) => current.filter((value) => value.id !== file.id))}><Cross2Icon /></button></span>)}</div>}
            <input ref={uploadInput} type="file" accept=".md,.txt,text/markdown,text/plain" multiple hidden onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ''; if (files.length) void attachFiles(files) }} />
            {!!suggestions.length && <div className="conversation-skill-menu" role="listbox" aria-label={zh ? '技能池' : 'Skill pool'}>
              {suggestions.map((skill, index) => <button key={skill.name} type="button" role="option" aria-selected={index === highlighted} className={index === highlighted ? 'is-highlighted' : ''} ref={(element) => { if (index === highlighted) element?.scrollIntoView({ block: 'nearest' }) }} onMouseDown={(event) => { event.preventDefault(); chooseSkill(skill) }} onMouseEnter={() => setHighlighted(index)}>
                <strong>{skill.name}</strong><small>{skill.description}</small>
              </button>)}
            </div>}
            {!!attached.length && <div className="conversation-attachments conversation-skill-chips">{attached.map((name) => <span key={name}><span><Share1Icon />{name}</span></span>)}</div>}
            <textarea ref={composer} aria-label={zh ? '消息' : 'Message'} placeholder={zh ? '输入消息…' : 'Write a message…'} value={text} disabled={!!preparing || taskInputDisabled}
              onChange={(event) => { setText(event.target.value); trackMention(event.target) }}
              onClick={(event) => trackMention(event.currentTarget)}
              onBlur={() => setMention(null)}
              onKeyUp={(event) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) trackMention(event.currentTarget) }}
              onKeyDown={(event) => {
                // WebKit can end composition before its confirming Enter keydown.
                if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
                if (suggestions.length) {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setHighlighted((current) => (current + (event.key === 'ArrowDown' ? 1 : suggestions.length - 1)) % suggestions.length); return }
                  if (event.key === 'Enter' || event.key === 'Tab') { event.preventDefault(); chooseSkill(suggestions[highlighted]); return }
                  if (event.key === 'Escape') { event.preventDefault(); setMention(null); return }
                }
                if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); if (!busy) send() }
              }} />
            <footer>
              <LibraryMenu composer label={zh ? '添加到消息' : 'Add to message'} icon={<PlusIcon />}>
                <span className="add-menu-heading">{zh ? '添加' : 'Add'}</span>
                <button role="menuitem" type="button" disabled={busy} onClick={() => { setQuery(''); setPicker(true); void listLibraryDocuments().then(setDocuments).catch(e => setError(String(e))) }}><FileTextIcon />{zh ? '引用资料' : 'Add documents'}</button>
                <button role="menuitem" type="button" disabled={busy} onClick={() => uploadInput.current?.click()}><UploadIcon />{zh ? '上传附件' : 'Attach file'}</button>
                {!boardTask && skills.some(skill => !skill.issue) && <>
                  <span className="add-menu-heading">{zh ? '技能' : 'Skills'}</span>
                  {skills.filter(skill => !skill.issue).map(skill => <button key={skill.name} type="button" role="menuitem" disabled={busy} onClick={() => appendToComposer(`$${skill.name}`)}><Share1Icon /><span>{skill.title || skill.name}</span>{skill.title && skill.title !== skill.name && <small>{skill.name}</small>}</button>)}
                </>}
                {!boardTask && thread?.capabilityTools !== 'new-conversation-required' && capabilities.length > 0 && <>
                  <span className="add-menu-heading">{zh ? '能力' : 'Capabilities'}</span>
                  {capabilities.map(capability => <button key={capability.id} type="button" role="menuitem" disabled={busy} onClick={() => appendToComposer((zh ? `使用「${capability.name}」` : `Use ${capability.name}`) + ` (${capability.id})`)}><Component1Icon /><span>{capability.name}</span><small>{capability.description}</small></button>)}
                </>}
              </LibraryMenu>
              {!boardTask && (!selected ? <DestinationSelect menuWidth={184} label={zh ? '会话 Agent' : 'Conversation agent'} value={draftAgent} options={agentOptions} disabled={busy} onChange={setAgentOverride} /> : thread && <span className="conversation-agent-name">{conversationAgentName(thread.agent)}</span>)}
              {codexControls && <DestinationSelect menuWidth={302} label={zh ? '会话权限' : 'Conversation permissions'} value={approvalMode} options={[
                ...(approvalMode === 'read' ? [{ id: 'read', name: zh ? '只读文件' : 'Read-only files', icon: <LockClosedIcon /> }] : []),
                { id: 'ask', name: zh ? '请求批准' : 'Ask for approval', icon: <LockClosedIcon />, detail: zh ? '工作区内可写。需要额外文件或网络权限时，由你确认。' : 'Allow workspace edits. Ask you when extra file or network access is needed.' },
                { id: 'assisted', name: zh ? '帮我批准' : 'Approve for me', icon: <CheckIcon />, detail: zh ? '工作区内可写。由 Codex 自动审查额外权限请求。' : 'Allow workspace edits. Codex reviews requests for extra access.' },
                { id: 'full', name: zh ? '完全权限' : 'Full access', icon: <LightningBoltIcon />, danger: true, detail: zh ? '可直接访问网络和当前账户可读写的文件。' : 'Allow network and file access with your account’s permissions.' },
              ]} disabled={busy} onChange={id => { if (id === 'ask' || id === 'assisted' || id === 'full') setApprovalModes(modes => ({ ...modes, [selected ?? 'new']: id })) }} />}
              <div className="composer-spacer" />
              {codexControls && <ConversationModelControls zh={zh} options={options} onChange={updateOptions} />}
              {goalTask?.activeTurn && <button className="conversation-send" type="button" aria-label={zh ? '停止执行' : 'Stop execution'} onClick={() => void act(async () => { await goalCommand({ op: 'stop', id: goalTask.id }); await conversationClient.read(selected!) })}><StopIcon /></button>}{running && !boardTask && <button className="conversation-send" type="button" aria-label={zh ? '停止生成' : 'Stop response'} onClick={() => void act(() => taskRunner.cancel(running.id))}><StopIcon /></button>}{(!running || text.trim()) && <button className="conversation-send" type="submit" disabled={!text.trim() || busy || taskInputDisabled || loading || (!goalTask && !queueFollowUp && !!thread?.turns.some((turn) => turn.status === 'inProgress'))} aria-label={queueFollowUp ? (zh ? '排队发送' : 'Queue message') : (zh ? '发送消息' : 'Send message')}><ArrowUpIcon /></button>}</footer>
          </form>
        </div>
      </section>
    </div>
    {saving && <ConversationSaveDialog input={saving} onClose={() => setSaving(null)} />}
  </div>
}
