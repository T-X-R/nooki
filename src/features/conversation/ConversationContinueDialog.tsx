import { useState, useSyncExternalStore } from 'react'
import { conversationReview, type ConversationReviewRequest } from '../../platform/conversation-review.ts'
import { LibraryDialog } from '../library/LibraryDialogs.tsx'
import './conversation-handoffs.css'
function Review({ request, zh }: { request: ConversationReviewRequest; zh: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const close = () => conversationReview.complete(request, { status: 'dismissed' })
  const confirm = async () => {
    setBusy(true); setError('')
    try { conversationReview.complete(request, await request.confirm()) }
    catch (cause) { if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : String(cause)) }
    finally { setBusy(false) }
  }
  return <LibraryDialog title={zh ? '发送到 Codex 聊天' : 'Send to Codex chat'} busy={busy} onClose={close} className="library-selection-dialog">
    <div className="library-selection-recipient"><strong>{request.name}</strong><small>{request.capabilityId} · {request.version}</small></div>
    <h3>{request.input.destination.title}</h3>
    <pre className="handoff-text">{request.input.message}</pre>
    {!!request.input.sources?.length && <div className="handoff-sources"><strong>{zh ? '本次发送的资料' : 'Sources for this message'}</strong>{request.input.sources.map(source => <p key={source.documentId}>{source.title}<small>{source.revision}</small></p>)}</div>}
    <p className="modal-copy">{zh ? '确认后立即发送这一条消息。Codex 会使用该聊天已有的上下文和工具权限；这一轮回复将提供给此能力包，可能包含聊天上下文中的信息。其他历史消息不会直接提供给能力包。' : 'Confirmation sends this message now. Codex uses the chat’s existing context and tool permissions. This turn’s reply is shared with this package and may contain information from that context. Other history is not shared directly.'}</p>
    <p className="modal-copy">{zh ? '这是你的独立聊天工作。关闭或移除能力包不会取消它；可在 Nooki 的任务页面停止执行。' : 'This becomes your independent chat work. Closing or removing the package does not cancel it; stop it from Nooki’s Tasks page.'}</p>
    {error && <p role="alert" className="library-error">{error}</p>}
    <footer className="modal-footer"><button className="secondary-button" disabled={busy} onClick={close}>{zh ? '取消' : 'Cancel'}</button><button className="primary-button" disabled={busy} onClick={() => void confirm()}>{busy ? (zh ? '正在提交…' : 'Submitting…') : (zh ? '发送并共享本轮回复' : 'Send and share this reply')}</button></footer>
  </LibraryDialog>
}
export function ConversationContinueDialog({ language }: { language: 'zh' | 'en' }) {
  const request = useSyncExternalStore(conversationReview.subscribe, conversationReview.getSnapshot)
  return request ? <Review key={request.requestId} request={request} zh={language === 'zh'} /> : null
}
