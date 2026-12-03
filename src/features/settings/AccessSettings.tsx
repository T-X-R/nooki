import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import type { ArtifactGrant, BoardGrant, DocumentGrant } from '../../../packages/capability-contract/src/index.ts'
import type { InstalledCapability } from '../../platform/capability-host.ts'
import { capabilityCopy } from '../capabilities/capability-presentation.tsx'
import '../library/library-selection.css'

const resources = {
  tasks: { zh: '任务', en: 'Tasks', list: 'board_task_access', revoke: 'board_revoke_task_access' },
  documents: { zh: '资料文档', en: 'Documents', list: 'library_document_access', revoke: 'library_revoke_document_access' },
  files: { zh: '生成文件', en: 'Generated files', list: 'library_artifact_accesses', revoke: 'library_artifact_revoke' },
} as const
type Resource = keyof typeof resources
type Language = 'zh' | 'en'
type Access = { grant: BoardGrant | DocumentGrant | ArtifactGrant; status: 'active' | 'stale' | 'inactive' | 'revoked' }

export function GrantList({ kind, language, names }: { kind: Resource; language: Language; names?: Map<string, string> }) {
  const zh = language === 'zh'
  const resource = resources[kind]
  const [records, setRecords] = useState<Access[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let current = true
    setLoading(true)
    setError('')
    void invoke<Access[]>(resource.list, kind === 'files' ? undefined : { request: {} })
      .then(rows => { if (current) setRecords(rows) })
      .catch(() => { if (current) setError(zh ? '无法读取授权记录。' : 'Could not load access records.') })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [kind, resource, refresh, zh])
  async function revoke(id: string) {
    setBusy(true)
    try {
      await invoke(resource.revoke, kind === 'files' ? { id } : { request: { id } })
      setRefresh(value => value + 1)
    } catch {
      setError(zh ? '无法确认撤销结果，请重新加载。' : 'Could not confirm revocation. Reload to check.')
    } finally { setBusy(false) }
  }
  const statusLabels = zh ? { active: '已授权', inactive: '当前不可用', stale: '任务已变化', revoked: '已撤销' }
    : { active: 'Active', inactive: 'Inactive', stale: 'Task changed', revoked: 'Revoked' }
  const operations = zh ? { read: '读取摘要', update: '编辑草稿', attachDelivery: '附加成果' }
    : { read: 'Read summary', update: 'Edit draft', attachDelivery: 'Attach delivery' }
  return <section aria-label={resource[language]}>
    <h2>{resource[language]}</h2>
    {loading ? <p role="status">{zh ? '正在读取…' : 'Loading…'}</p> : error ? <>
      <p className="library-error" role="alert">{error}</p>
      <button className="quiet-button" onClick={() => setRefresh(value => value + 1)}>{zh ? '重新加载' : 'Reload'}</button>
    </> : !records.length ? <p>{zh ? '暂无授权记录' : 'No access records'}</p> :
      <div className="library-access-list">{records.map(({ grant, status }) => {
        const items = 'items' in grant ? grant.items.map(item => ({ id: item.id, title: item.title }))
          : 'documents' in grant ? grant.documents.map(({ reference }) => ({ id: reference.documentId, title: reference.title }))
          : grant.artifacts.map(({ reference }) => ({ id: reference.artifactId, title: reference.title }))
        return <section key={grant.id} className="settings-soft">
          <header><strong>{names?.get(grant.capabilityId) ?? grant.capabilityId}</strong><span>{statusLabels[status]}</span></header>
          <small>{grant.capabilityId} · {grant.capabilityVersion}{grant.createdAt && ' · ' + new Date(grant.createdAt).toLocaleString(language)}</small>
          {grant.purpose && <p>{grant.purpose}</p>}
          {'operations' in grant && <p>{grant.operations.map(operation => operations[operation]).join(' · ')}</p>}
          <ul>{items.map(item => <li key={item.id}>{item.title}</li>)}</ul>
          {status !== 'revoked' && (kind !== 'files' || status === 'active') &&
            <button className="secondary-button" disabled={busy} onClick={() => void revoke(grant.id)}>{zh ? '撤销授权' : 'Revoke access'}</button>}
        </section>
      })}</div>}
  </section>
}

export function AccessSettings({ language, installed }: { language: Language; installed: InstalledCapability[] }) {
  const names = new Map(installed.map(cap => [cap.manifest.id, capabilityCopy(cap, language).name]))
  return <div className="settings-stack">
    <p>{language === 'zh' ? '查看能力包可以访问的内容。撤销后，已有的任务、资料和文件仍会保留。' : 'Review what each capability can access. Revoking access preserves existing tasks, documents and files.'}</p>
    <GrantList kind="tasks" language={language} names={names} />
    <GrantList kind="documents" language={language} names={names} />
    <GrantList kind="files" language={language} names={names} />
  </div>
}
