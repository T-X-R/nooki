import { useState, useSyncExternalStore } from 'react'
import { scheduleReview, type ScheduleReviewRequest } from '../../platform/schedule-review.ts'
import { LibraryDialog } from '../library/LibraryDialogs.tsx'
import '../conversation/conversation-handoffs.css'
function Review({ request, zh }: { request: ScheduleReviewRequest; zh: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const input = request.input
  const day = (zh ? ['周一','周二','周三','周四','周五','周六','周日'] : ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'])[input.weekday - 1]
  const close = () => scheduleReview.complete(request, { status: 'dismissed' })
  const confirm = async () => { setBusy(true); setError(''); try { scheduleReview.complete(request, await request.confirm()) } catch (cause) { if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : String(cause)) } finally { setBusy(false) } }
  return <LibraryDialog title={zh ? '授权定时生成草稿' : 'Authorize scheduled drafts'} busy={busy} onClose={close} className="library-selection-dialog">
    <div className="library-selection-recipient"><strong>{request.name}</strong><small>{request.version} · {input.job}</small></div>
    <h3>{input.title}</h3>
    <p>{day} · {String(input.hour).padStart(2, '0')}:{String(input.minute).padStart(2, '0')} · {input.timezone}</p>
    <p>{zh ? '仅在 Nooki 主程序运行时触发。短暂延迟允许在计划时间后一分钟内启动；退出、轮询中断超过一分钟或上次任务仍在执行时跳过，不补跑。暂停、移除或禁用能力包会阻止新的触发。' : 'Runs only while the main Nooki app is running. Brief delays may start within one minute of the scheduled time. Exit, polling interruptions over one minute and overlapping work skip the occurrence without catch-up. Pausing, removal or disabling the package prevents new triggers.'}</p>
    {input.agent && <><h4>Codex</h4><pre className="handoff-text">{input.agent.instructions}</pre><div className="handoff-sources">{input.agent.sources?.map(source => <p key={source.documentId}>{source.title}<small>{source.revision}</small></p>)}</div></>}
    <p>{zh ? '每次运行最多调用一次上面指定的 Codex 请求，使用所选资料的固定版本；生成结果供你查看，不会自动发布、发送聊天或修改任务板。资料授权或执行策略变化后需重新审核。运行中的任务可在任务页面停止。' : 'Each occurrence may call the exact Codex request above once, using fixed selected source versions. Results remain drafts: no automatic publishing, chat sends or board changes. Changed source access or execution policy requires review. Stop running work from Tasks.'}</p>
    <details><summary>{zh ? '时间与任务参数' : 'Time and task parameters'}</summary><p>{zh ? '时区固定，不随设备时区变化。夏令时不存在的时间跳过，重复时间仅运行第一次。' : 'The timezone stays fixed when the device timezone changes. Nonexistent daylight-saving times are skipped; repeated times use their first instant.'}</p><pre className="handoff-text">{JSON.stringify(input.input, null, 2)}</pre></details>
    {error && <p role="alert" className="library-error">{error}</p>}
    <footer className="modal-footer"><button className="secondary-button" disabled={busy} onClick={close}>{zh ? '取消' : 'Cancel'}</button><button className="primary-button" disabled={busy} onClick={() => void confirm()}>{busy ? (zh ? '正在保存…' : 'Saving…') : (zh ? '授权并启用' : 'Authorize and enable')}</button></footer>
  </LibraryDialog>
}
export function ScheduleDialog({ language }: { language: 'zh' | 'en' }) {
  const request = useSyncExternalStore(scheduleReview.subscribe, scheduleReview.getSnapshot)
  return request ? <Review key={request.requestId} request={request} zh={language === 'zh'} /> : null
}
