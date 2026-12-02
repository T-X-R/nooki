import { useState, useSyncExternalStore } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { LibraryDialog } from '../library/LibraryDialogs.tsx'
import { draftDecision, pageDecision, commitPageTarget } from '../../platform/page-navigation.ts'
function DraftDialog({ request, zh }: { request: NonNullable<ReturnType<typeof draftDecision.getSnapshot>>; zh: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const act = async (action: 'save' | 'discard') => { setBusy(true); setError(''); try { await request.input.act(action); request.resolve(true) } catch (error) { setError(String(error)) } finally { setBusy(false) } }
  return <LibraryDialog title={zh ? '处理未保存的更改' : 'Unsaved changes'} busy={busy} onClose={() => request.resolve(false)}>
    <p>{request.input.title}</p><p>{request.input.error || (zh ? '离开前保存这份草稿，还是放弃更改？取消会留在当前页面。' : 'Save this draft before leaving, or discard the changes? Cancel keeps the current page open.')}</p>
    {error && <p role="alert">{error}</p>}
    <footer className="modal-footer"><button disabled={busy} onClick={() => request.resolve(false)}>{zh ? '取消' : 'Cancel'}</button><button disabled={busy} onClick={() => void act('discard')}>{request.input.error ? (zh ? '停止并离开' : 'Stop and leave') : (zh ? '放弃更改' : 'Discard changes')}</button>{!request.input.error && <button className="primary-button" disabled={busy} onClick={() => void act('save')}>{zh ? '保存并离开' : 'Save and leave'}</button>}</footer>
  </LibraryDialog>
}
function TargetDialog({ request, zh }: { request: NonNullable<ReturnType<typeof pageDecision.getSnapshot>>; zh: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [status, setStatus] = useState('')
  const { target, name, version, resource } = request.input
  const available = !request.input.error
  const confirm = async () => { setBusy(true); setError(''); try { const opened = await commitPageTarget(target, version!, request.input.review!); request.resolve(opened ? 'opened' : 'dismissed') } catch (error) { setError(String(error)) } finally { setBusy(false) } }
  const exportFile = async () => { if (target.resource?.kind !== 'artifact') return; setBusy(true); setError(''); try { const saved = await invoke('library_artifact_export', { id: target.resource.artifactId, revision: target.resource.revision }); setStatus(saved ? (zh ? '已导出。' : 'Exported.') : (zh ? '已取消导出。' : 'Export cancelled.')) } catch (error) { setError(String(error)) } finally { setBusy(false) } }
  return <LibraryDialog title={available ? (zh ? '打开能力页面' : 'Open capability page') : (zh ? '编辑器暂不可用' : 'Editor unavailable')} busy={busy} onClose={() => request.resolve(available ? 'dismissed' : 'unavailable')}>
    <p><strong>{name || target.capabilityId}</strong> · {target.page}</p>
    {available ? <p>{resource ? (zh ? `允许此能力读取“${resource.title}”的所选版本并打开页面。` : `Allow this capability to read the selected revision of “${resource.title}” and open its page.`) : (zh ? '将打开声明的页面，不会调用命令。' : 'Open the declared page without invoking a command.')}</p> : <><p>{zh ? '原成果仍保留在资料库中。当前编辑器缺失、停用或已不兼容。' : 'The retained result remains in the Library. Its editor is missing, disabled or incompatible.'}</p><p role="alert">{request.input.error}</p></>}
    {error && <p role="alert">{error}</p>}{status && <p role="status">{status}</p>}
    <footer className="modal-footer"><button disabled={busy} onClick={() => request.resolve(available ? 'dismissed' : 'unavailable')}>{zh ? '取消' : 'Cancel'}</button>
      {target.resource?.kind === 'artifact' && <button disabled={busy} onClick={() => void exportFile()}>{zh ? '导出原文件' : 'Export original file'}</button>}
      {target.resource?.kind === 'library-document' && <button disabled={busy} onClick={() => { request.resolve('unavailable'); window.dispatchEvent(new CustomEvent('workbench:open-document', { detail: target.resource })) }}>{zh ? '查看保留文档' : 'View retained document'}</button>}
      {!available && <button onClick={() => { request.resolve('unavailable'); window.dispatchEvent(new Event('workbench:manage-capabilities')) }}>{zh ? '管理能力包' : 'Manage capabilities'}</button>}
      {available && <button className="primary-button" disabled={busy} onClick={() => void confirm()}>{busy ? (zh ? '正在打开…' : 'Opening…') : (zh ? '确认打开' : 'Open page')}</button>}</footer>
  </LibraryDialog>
}
export function PageNavigationDialogs({ language }: { language: 'zh' | 'en' }) {
  const target = useSyncExternalStore(pageDecision.subscribe, pageDecision.getSnapshot), draft = useSyncExternalStore(draftDecision.subscribe, draftDecision.getSnapshot)
  return <>{target && <TargetDialog key={JSON.stringify(target.input.target)} request={target} zh={language === 'zh'} />}{draft && <DraftDialog request={draft} zh={language === 'zh'} />}</>
}
