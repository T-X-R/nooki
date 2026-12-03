import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import type { ArtifactMetadata, ArtifactGrant } from '../../../packages/capability-contract/src/index.ts'
import { openPageTarget } from '../../platform/page-navigation.ts'
import { LibraryDialog } from './LibraryDialogs.tsx'
type Artifact = ArtifactMetadata
type Access = { grant: ArtifactGrant; status: 'active' | 'inactive' | 'revoked' }
export function ArtifactLibrary({ language, onClose }: { language: 'zh' | 'en'; onClose(): void }) {
  const zh = language === 'zh'
  const [files, setFiles] = useState<Artifact[]>([]), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false)
  const [accesses, setAccesses] = useState<Access[]>([])
  const [error, setError] = useState(''), [status, setStatus] = useState('')
  useEffect(() => { let stopped = false; void Promise.all([invoke<Artifact[]>('library_artifacts_list'), invoke<Access[]>('library_artifact_accesses')]).then(([files, accesses]) => { if (!stopped) { setFiles(files); setAccesses(accesses) } }).catch(reason => { if (!stopped) setError(String(reason)) }).finally(() => { if (!stopped) setLoading(false) }); return () => { stopped = true } }, [])
  const exportFile = async (file: Artifact) => {
    setBusy(true); setError(''); setStatus('')
    try {
      const saved = await invoke<boolean>('library_artifact_export', { id: file.reference.artifactId, revision: file.reference.revision })
      setStatus(saved ? (zh ? '文件已导出。' : 'File exported.') : (zh ? '已取消导出。' : 'Export cancelled.'))
    } catch (reason) { setError(String(reason)) } finally { setBusy(false) }
  }
  const revoke = async (id: string) => {
    setBusy(true); setError('')
    try { await invoke('library_artifact_revoke', { id }); setAccesses(values => values.map(value => value.grant.id === id ? { ...value, status: 'revoked' } : value)) }
    catch (reason) { setError(String(reason)) } finally { setBusy(false) }
  }
  return <LibraryDialog title={zh ? '文件成果' : 'Generated files'} onClose={onClose} busy={busy} wide>
    <p>{zh ? '完整保存的文件由 Nooki 保留，卸载生成它的能力包不会删除文件。' : 'Nooki retains these complete files after their producing package is removed.'}</p>
    {loading ? <p>{zh ? '正在加载…' : 'Loading…'}</p> : !files.length && !error ? <p>{zh ? '还没有保存的文件成果。' : 'No generated files yet.'}</p> : null}
    <div style={{ maxHeight: '55vh', overflowY: 'auto' }}>{files.map(file => <article key={file.reference.artifactId} className="capability-card">
      <div><strong>{file.reference.title}</strong><p>{file.fileName} · {(file.bytes / 1024).toLocaleString(language, { maximumFractionDigits: 1 })} KiB</p><small>{file.producer}</small></div>
      {file.editor && <button className="secondary-button" disabled={busy} onClick={() => { void openPageTarget({ capabilityId: file.producer, page: file.editor!.page, parameters: file.editor!.parameters, resource: file.reference }).catch(reason => setError(String(reason))) }}>{zh ? '打开编辑器' : 'Open editor'}</button>}
      <button className="secondary-button" disabled={busy} onClick={() => void exportFile(file)}>{zh ? '导出' : 'Export'}</button>
    </article>)}</div>
    {!!accesses.length && <section><h3>{zh ? '文件读取授权' : 'File read access'}</h3>{accesses.map(({ grant, status }) => <article key={grant.id} className="capability-card">
      <div><strong>{grant.capabilityId} · {grant.capabilityVersion}</strong><p>{grant.purpose}</p><small>{grant.artifacts.map(file => file.reference.title).join(', ')}</small><p>{status === 'active' ? (zh ? '可读取' : 'Active') : status === 'revoked' ? (zh ? '已撤销' : 'Revoked') : (zh ? '已失效' : 'Inactive')}</p></div>
      {status === 'active' && <button className="secondary-button" disabled={busy} onClick={() => void revoke(grant.id)}>{zh ? '撤销读取' : 'Revoke access'}</button>}
    </article>)}</section>}
    {status && <p role="status">{status}</p>}{error && <p role="alert">{error}</p>}
  </LibraryDialog>
}
