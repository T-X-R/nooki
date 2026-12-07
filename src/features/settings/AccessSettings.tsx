import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import type { ArtifactGrant, BoardGrant, DocumentGrant } from '../../../packages/capability-contract/src/index.ts'
import type { InstalledCapability } from '../../platform/capability-host.ts'
import { ArchiveIcon, ChatBubbleIcon, ChevronRightIcon, DashboardIcon, InfoCircledIcon } from '@radix-ui/react-icons'
import { capabilityCopy, CapabilityIcon } from '../capabilities/capability-presentation.tsx'
import { CapabilitySearch } from '../capabilities/CapabilitySearch.tsx'
import { matchesCapabilitySearch } from '../capabilities/capability-search.ts'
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

const moduleGroups = { workspace: { zh: '工作区', en: 'Workspace' } } as const
const modules = {
  board: { group: 'workspace', zh: '任务板', en: 'Task board', Icon: DashboardIcon },
  conversations: { group: 'workspace', zh: '会话', en: 'Conversations', Icon: ChatBubbleIcon },
  library: { group: 'workspace', zh: '资料库', en: 'Library', Icon: ArchiveIcon },
} as const
type Module = keyof typeof modules
type ModuleChoice = { module: Module; enabled: boolean }
type Choices = Record<string, ModuleChoice[]>

export function AccessSettings({ language, installed }: { language: Language; installed: InstalledCapability[] }) {
  const zh = language === 'zh'
  const [choices, setChoices] = useState<Choices | null>(null)
  const [open, setOpen] = useState('')
  const [query, setQuery] = useState('')
  const [packageQuery, setPackageQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let current = true
    setError('')
    void invoke<Choices>('capability_module_access').then(result => {
      if (current) setChoices(result)
    }).catch(reason => { if (current) setError(String(reason)) })
    return () => { current = false }
  }, [installed, revision])
  async function change(cap: InstalledCapability, module: Module, enabled: boolean) {
    setBusy(true)
    setError('')
    try {
      await invoke('set_capability_module_access', { id: cap.manifest.id, version: cap.manifest.version, module, enabled })
      setChoices(await invoke<Choices>('capability_module_access'))
    } catch (reason) { setError(String(reason)) }
    finally { setBusy(false) }
  }
  const matchingPackages = installed.filter(cap => matchesCapabilitySearch(cap, packageQuery))
  return <div className="module-access">
    <div className="module-intro">
      <p>{zh ? '管理能力包可使用的工作区模块。' : 'Manage the workspace modules each package can use.'}</p>
      <details className="module-help">
        <summary aria-label={zh ? '模块授权说明' : 'About module access'}><InfoCircledIcon /></summary>
        <p>{zh ? '关闭开关会停用该模块的授权，重新开启后可在整个模块内使用能力包声明的功能。旧能力包会保留原有授权范围，直到你主动更改开关。' : 'Turning off the switch disables access to this module. Turning it back on allows declared operations across the module. Older packages keep their existing access scope until you change the switch.'}</p>
      </details>
    </div>
    {installed.length > 0 && <CapabilitySearch language={language} value={packageQuery} onChange={setPackageQuery} />}
    {error && <p role="alert">{error} <button className="quiet-button" onClick={() => setRevision(n => n + 1)}>{zh ? '重新加载' : 'Reload'}</button></p>}
    {!choices && !error && <p role="status">{zh ? '正在读取…' : 'Loading…'}</p>}
    {choices && !installed.length && <p>{zh ? '还没有安装能力包。' : 'No packages installed.'}</p>}
    {choices && installed.length > 0 && !matchingPackages.length && <p role="status">{zh ? '没有找到匹配的能力包' : 'No matching capabilities found'}</p>}
    {choices && matchingPackages.length > 0 && <div className="module-list">{matchingPackages.map(cap => {
      const id = cap.manifest.id
      const name = capabilityCopy(cap, language).name
      const rows = choices[id] ?? []
      const count = rows.filter(row => row.enabled === true).length
      const filtered = rows.filter(row => modules[row.module][language].toLowerCase().includes(query.trim().toLowerCase()))
      return <section key={id} className="module-package">
        <button className="module-header" aria-expanded={open === id} aria-controls={`module-access-${id}`} onClick={() => { setOpen(open === id ? '' : id); setQuery('') }}>
          <CapabilityIcon capability={cap} />
          <strong>{name}</strong><small>{!rows.length ? (zh ? '未请求模块' : 'No modules requested') : (zh ? `${count} / ${rows.length} 已开通` : `${count} / ${rows.length} enabled`)}</small><ChevronRightIcon />
        </button>
        <div id={`module-access-${id}`} className="module-expansion" aria-hidden={open !== id} inert={open !== id}>
        <div className="module-body"><div className="module-body-content">
          {rows.length > 5 && <input type="search" aria-label={zh ? '查找模块' : 'Find module'} placeholder={zh ? '查找模块' : 'Find module'} value={query} onChange={event => setQuery(event.target.value)} />}
          {!rows.length ? <p>{zh ? '此能力包未请求工作区模块。' : 'This package requests no workspace modules.'}</p> :
            <div className="module-rows">{Object.entries(moduleGroups).map(([group, label]) => {
              const items = filtered.filter(row => modules[row.module].group === group)
              return items.length > 0 && <section key={group}>
              {rows.length > 5 && <h3>{label[language]}</h3>}
              {items.map(({ module, enabled }) => {
                const { Icon, [language]: label } = modules[module]
                return <div key={module} className="module-row">
                  <span className="module-name"><Icon aria-hidden="true" />{label}</span>
                  <button className="pet-switch" role="switch" aria-checked={enabled} aria-label={name + ' · ' + label} disabled={busy || !!error} onClick={() => void change(cap, module, !enabled)}><span className="pet-switch-track" aria-hidden="true" /></button>
                </div>
              })}</section>
            })}{!filtered.length && <p>{zh ? '没有匹配的模块' : 'No matching modules'}</p>}</div>}
        </div></div></div>
      </section>
    })}</div>}
  </div>
}
