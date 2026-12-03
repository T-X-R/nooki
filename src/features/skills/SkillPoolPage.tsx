import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { invoke } from '@tauri-apps/api/core'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import type { RootContent } from 'hast'
import type { PluggableList } from 'unified'
import { CheckCircledIcon, ChevronRightIcon, Cross2Icon, ExclamationTriangleIcon, MagnifyingGlassIcon, LayersIcon, ReloadIcon, TrashIcon } from '@radix-ui/react-icons'
import 'highlight.js/styles/github-dark.css'
import { LibraryDialog } from '../library/LibraryDialogs.tsx'
import './skill-pool.css'
import { codeLanguages, highlightCode, languageForPath } from '../../shared/code-highlight.ts'
import {
  detectedTools, emptyOverview, fileLabel, groupDecisions, holders, isSelected, orderSkillFiles, searchSkills, skillFrontmatter, skillInstructions,
  type DecisionGroup, type DeleteReport, type Duplicate, type Overview, type PoolSkill, type SkillDetail, type SkillFile,
} from './skill-pool.ts'

/** Fences are highlighted once, by the same registry the plain file viewer uses. */
const rehypePlugins: PluggableList = [[rehypeHighlight, { languages: codeLanguages, detect: false }]]
const markdownComponents: Components = {
  pre: ({ children }) => <div className="skill-pool-code"><pre>{children}</pre></div>,
  table: ({ children }) => <div className="skill-pool-table"><table>{children}</table></div>,
}

function skillHeading(title: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(title)) return title
  const names: Record<string, string> = { api: 'API', ai: 'AI', 'ci/cd': 'CI/CD', devtools: 'DevTools', and: 'and', with: 'with' }
  return title.replace(/(^|-)ci-cd(?=-|$)/g, '$1ci/cd').split('-').map(word => names[word] ?? word[0].toUpperCase() + word.slice(1)).join(' ')
}

export function SkillPoolPage({ language }: { language: 'zh' | 'en' }) {
  const zh = language === 'zh'
  const desktop = Boolean(window.__TAURI_INTERNALS__)
  const [overview, setOverview] = useState<Overview>(emptyOverview)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [pendingDelete, setPendingDelete] = useState<PoolSkill | null>(null)
  const [reading, setReading] = useState<SkillDetail | null>(null)
  const [includeModified, setIncludeModified] = useState(false)
  const [pending, setPending] = useState(false)
  const [openSkill, setOpenSkill] = useState('')
  const [drawerQuery, setDrawerQuery] = useState('')
  const [edits, setEdits] = useState<Record<string, boolean>>({})
  const [groupId, setGroupId] = useState('')
  const running = useRef(false)

  const perform = useCallback(async (label: string, operation: () => Promise<Overview | void>) => {
    if (running.current) return
    running.current = true; setBusy(label); setError('')
    try {
      const next = await operation()
      if (next) setOverview(next)
    } catch (reason) { setError(String(reason)) }
    finally { running.current = false; setBusy(null) }
  }, [])

  // Mirrors are synced by the host on every scan, so refreshing is also how distribution happens.
  const refresh = useCallback(() => perform('refresh', () => invoke<Overview>('skill_pool_overview')), [perform])
  useEffect(() => { if (desktop) void refresh() }, [desktop, refresh])
  useEffect(() => {
    if (!desktop) return
    const focused = () => { void refresh() }
    window.addEventListener('focus', focused)
    return () => window.removeEventListener('focus', focused)
  }, [desktop, refresh])

  if (!desktop) {
    return <div className="content-column skill-pool-page">
      <div className="page-header-row"><h1>{zh ? '技能池' : 'Skill pool'}</h1></div>
      <p className="skill-pool-preview">{zh ? '请在桌面版 Nooki 中管理技能池。浏览器预览无法读取本机的开发工具目录。' : 'Manage the skill pool in desktop Nooki. Browser preview cannot read local coding tool directories.'}</p>
    </div>
  }

  const tools = detectedTools(overview)
  const decisions = groupDecisions(overview)
  const visible = searchSkills(overview.skills, query)
  const detail = overview.skills.find(skill => skill.name === openSkill)
  const drawerTools = tools.filter(tool => tool.name.toLowerCase().includes(drawerQuery.trim().toLowerCase()))
  const group = decisions.find(item => item.key === groupId) ?? decisions[0]
  const findAgent = zh ? '查找 Agent' : 'Find an agent'
  const directRead = zh ? '直接读取技能池' : 'Reads the pool directly'
  const noMatches = zh ? '没有匹配项。' : 'No matches.'
  const groupLabel = (kind: Duplicate['kind']) => ({
    adopt: zh ? '待收编' : 'Available to adopt', linked: zh ? '软链接' : 'Symbolic links',
    content: zh ? '内容重复' : 'Duplicate content', modified: zh ? '副本已修改' : 'Edited copies', name: zh ? '名称冲突' : 'Name conflicts',
  })[kind]
  const resolve = (duplicate: Duplicate, action: string, rename?: string) =>
    perform(`${duplicate.toolId}:${duplicate.name}`, () => invoke<Overview>('skill_pool_resolve', { tool: duplicate.toolId, name: duplicate.name, action, rename: rename ?? null }))
  // Applying one decision to a whole group keeps 48 hand-made links from becoming 48 clicks.
  const resolveGroup = (group: DecisionGroup, action: string) => perform(`group:${group.key}`, async () => {
    for (const duplicate of group.items) {
      const updated = await invoke<Overview>('skill_pool_resolve', { tool: duplicate.toolId, name: duplicate.name, action, rename: null })
      setOverview(updated)
    }
  })

  const confirmDelete = (skill: PoolSkill) => perform(`delete:${skill.name}`, async () => {
    const report = await invoke<DeleteReport>('skill_pool_delete', { name: skill.name, includeModified })
    setPendingDelete(null); setOpenSkill(''); setIncludeModified(false)
    setNotice(deleteNotice(report, zh))
    return await invoke<Overview>('skill_pool_overview')
  })

  return <div className="content-column skill-pool-page">
    <div className="page-header-row skill-pool-heading">
      <div>
        <h1 className="page-section-title">{zh ? '技能池' : 'Skill pool'}</h1>
        <p className="skill-pool-path">{zh ? '管理本机技能及其在 Agent 中的分发。' : 'Manage local skills and their availability to agents.'}</p>
      </div>
      <PoolSearch label={zh ? '搜索技能' : 'Search skills'} value={query} onChange={setQuery} />
    </div>
    <div className="pool-bar pool-catalog-heading"><h2>{zh ? '已安装技能' : 'Installed skills'} <small>{overview.skills.length}</small></h2>
      <div className="pool-drawer-actions">
        {!!decisions.length && <button className="quiet-button" onClick={() => setPending(true)}>{zh ? `${decisions.length} 组变更待确认` : `Review ${decisions.length} changes`}<ChevronRightIcon /></button>}
        <button className="icon-button" disabled={!!busy} onClick={() => void refresh()} aria-label={zh ? '重新扫描' : 'Rescan'} title={zh ? '重新扫描' : 'Rescan'}><ReloadIcon /></button>
      </div>
    </div>
    <div className="pool-catalog">{visible.map(skill => {
      const assigned = tools.filter(tool => tool.readsPool || tool.entries.some(entry => entry.name === skill.name && ['mirror', 'linked', 'modified'].includes(entry.state))).map(tool => tool.name)
      const summary = assigned.length ? assigned.join(zh ? '、' : ', ') : (zh ? '尚未分发' : 'None')
      return <article key={skill.name}><span className="pool-skill-icon"><LayersIcon /></span><div className="pool-skill-copy">
        <strong title={skill.name}>{skillHeading(skill.title)}</strong><small title={skill.description}>{skill.description}</small>
        {skill.issue && <small className="skill-pool-error">{skill.issue}</small>}
        <button className="pool-agent-link" title={summary} aria-label={zh ? `配置 ${skill.title} 的可用 Agent` : `Configure agents for ${skill.title}`} onClick={() => { setOpenSkill(skill.name); setDrawerQuery(''); setEdits({}); setError('') }}>
          <span>{zh ? '可用 Agent' : 'Agents'} · {summary}</span><ChevronRightIcon />
        </button>
      </div></article>
    })}</div>
    {!visible.length && <p className="skill-pool-empty">{overview.skills.length ? noMatches : zh ? '技能池里还没有技能。' : 'The skill pool is empty.'}</p>}

    {pending && !pendingDelete && <LibraryDialog wide title={zh ? '待确认的分发变更' : 'Review distribution changes'} busy={!!busy} onClose={() => setPending(false)}>
      {group ? <div className="pool-split"><div className="pool-picker">{decisions.map(item => <button key={item.key} aria-pressed={item.key === group.key} onClick={() => setGroupId(item.key)}>
        {item.toolName || (zh ? '技能池' : 'Skill pool')}<small>{groupLabel(item.kind)} · {item.items.length}</small></button>)}</div>
        <div className="pool-panel"><DecisionGroupCard key={group.key} group={group} zh={zh} busy={busy} onResolve={resolve} onResolveGroup={resolveGroup}
          onDelete={name => setPendingDelete(overview.skills.find(skill => skill.name === name) ?? null)} /></div>
      </div> : <p className="skill-pool-empty">{zh ? '没有待处理的差异。' : 'No pending differences.'}</p>}
      {error && <p role="alert">{error}</p>}
    </LibraryDialog>}

    {detail && !reading && !pendingDelete && <LibraryDialog className="pool-drawer" dismissOnBackdrop busy={!!busy} title={zh ? '配置可用 Agent' : 'Configure agents'} onClose={() => setOpenSkill('')}>
      <h3>{skillHeading(detail.title)}</h3><p>{detail.description}</p>
      {detail.issue && <p className="skill-pool-error">{detail.issue}</p>}
      <div className="pool-bar"><h3>{zh ? '分发到 Agent' : 'Distribute to agents'}</h3><small>{tools.filter(tool => edits[tool.id] ?? isSelected(tool, detail.name)).length} / {tools.length}</small></div>
      <PoolSearch label={findAgent} value={drawerQuery} onChange={setDrawerQuery} />
      <div className="pool-drawer-list">{drawerTools.map(tool => {
        const entry = tool.entries.find(item => item.name === detail.name)
        const notes = zh ? { mirror: '受管副本', linked: '本地软链接', modified: '本地副本已修改', foreign: '本地存在同名技能', unreadable: '无法读取本地副本' } : { mirror: 'Managed copy', linked: 'Local symlink', modified: 'Locally modified copy', foreign: 'Local name conflict', unreadable: 'Unreadable copy' }
        return <label className="pool-selection" key={tool.id}><span>{tool.name}<small>{tool.readsPool ? directRead : entry ? notes[entry.state] : zh ? '受管分发' : 'Managed distribution'}</small></span>
        <input type="checkbox" aria-label={`${detail.title} · ${tool.name}`} disabled={tool.readsPool || !!busy} checked={edits[tool.id] ?? isSelected(tool, detail.name)} onChange={event => setEdits({ ...edits, [tool.id]: event.target.checked })} />
      </label>})}
        {!drawerTools.length && <p className="skill-pool-empty">{noMatches}</p>}</div>
      <div className="pool-drawer-actions"><button className="secondary-button" disabled={!!busy} onClick={() => void perform('read', async () => setReading(await invoke<SkillDetail>('skill_pool_read', { name: detail.name })))}>{zh ? '阅读技能文件' : 'Read skill files'}</button>
        <details className="pool-more"><summary>{zh ? '更多操作' : 'More actions'}</summary>
          <button className="secondary-button" disabled={!!busy} onClick={() => { setIncludeModified(false); setPendingDelete(detail) }}><TrashIcon />{zh ? '删除技能' : 'Delete skill'}</button>
        </details></div>
      {error && <p role="alert" className="skill-pool-error">{error}</p>}
      <div className="modal-footer"><button className="quiet-button" disabled={!!busy} onClick={() => setOpenSkill('')}>{zh ? '取消' : 'Cancel'}</button>
        <button className="primary-button" disabled={!!busy} onClick={() => void perform('distribute', async () => {
          const next = Object.keys(edits).length ? await invoke<Overview>('skill_pool_assign_agents', { name: detail.name, changes: edits }) : undefined
          setOpenSkill('')
          return next
        })}>{zh ? '保存' : 'Save'}</button>
      </div>
    </LibraryDialog>}

    {!!overview.notices.length && <section className="skill-pool-notices" aria-label={zh ? '提示' : 'Notices'}>
      {overview.notices.map((line) => <p key={line}><ExclamationTriangleIcon />{line}</p>)}
    </section>}

    {pendingDelete && <DeleteDialog
      zh={zh}
      busy={Boolean(busy)}
      skill={pendingDelete}
      tools={holders(overview, pendingDelete.name)}
      includeModified={includeModified}
      onIncludeModified={setIncludeModified}
      onCancel={() => setPendingDelete(null)}
      onConfirm={() => void confirmDelete(pendingDelete)}
    />}

    {reading && <SkillReader zh={zh} detail={reading} onClose={() => setReading(null)} />}

    {notice && <p className="skill-pool-notice" role="status"><CheckCircledIcon />{notice}<button className="icon-button" aria-label={zh ? '关闭提示' : 'Dismiss'} onClick={() => setNotice('')}><Cross2Icon /></button></p>}
    {error && !detail && !pending && <p className="skill-pool-error" role="alert">{error}</p>}
  </div>
}

function PoolSearch({ label, value, onChange }: { label: string; value: string; onChange(value: string): void }) {
  return <label className="pool-search"><MagnifyingGlassIcon /><input type="search" aria-label={label} placeholder={label} value={value} onChange={event => onChange(event.target.value)} /></label>
}

function DecisionGroupCard({ group, zh, busy, onResolve, onResolveGroup, onDelete }: {
  group: DecisionGroup; zh: boolean; busy: string | null
  onResolve(duplicate: Duplicate, action: string, rename?: string): void
  onResolveGroup(group: DecisionGroup, action: string): void
  onDelete(name: string): void
}) {
  const [expanded, setExpanded] = useState(group.items.length <= 3 || !['linked', 'adopt'].includes(group.kind))
  const bulk: Partial<Record<DecisionGroup['kind'], { action: string; label: string }[]>> = {
    linked: [{ action: 'ignore', label: zh ? '全部保持软链' : 'Keep every link' }, { action: 'keep-pool', label: zh ? '全部换成受管副本' : 'Replace them all with managed copies' }],
    adopt: [{ action: 'adopt', label: zh ? '全部收进技能池' : 'Adopt them all' }, { action: 'ignore', label: zh ? '全部不管' : 'Leave them all alone' }],
  }
  const working = Boolean(busy)
  const where = group.toolName || (zh ? '技能池' : 'the skill pool')
  if (group.items.length === 1) return <DecisionCard duplicate={group.items[0]} zh={zh} busy={busy} onResolve={onResolve} onDelete={onDelete} />
  return <article className="skill-pool-decision">
    <h3>{zh ? `${where} 上有 ${group.items.length} 项相同的情况` : `${group.items.length} of the same case in ${where}`}</h3>
    <div className="skill-pool-decision-actions">
      {(bulk[group.kind] ?? []).map((option, index) => <button key={option.action} className={index === 0 ? 'primary-button' : 'quiet-button'} disabled={working} onClick={() => onResolveGroup(group, option.action)}>{option.label}</button>)}
      <button className="quiet-button" onClick={() => setExpanded((value) => !value)}>{expanded ? (zh ? '收起' : 'Collapse') : (zh ? `逐个处理（${group.items.length}）` : `Decide one by one (${group.items.length})`)}</button>
    </div>
    {expanded && <div className="skill-pool-decision-list">
      {group.items.map((duplicate) => <DecisionCard key={`${duplicate.kind}:${duplicate.toolId}:${duplicate.name}`} duplicate={duplicate} zh={zh} busy={busy} onResolve={onResolve} onDelete={onDelete} />)}
    </div>}
  </article>
}

function DecisionCard({ duplicate, zh, busy, onResolve, onDelete }: {
  duplicate: Duplicate; zh: boolean; busy: string | null
  onResolve(duplicate: Duplicate, action: string, rename?: string): void
  onDelete(name: string): void
}) {
  const [rename, setRename] = useState(`${duplicate.name}-${duplicate.toolId}`)
  const [renaming, setRenaming] = useState(false)
  const working = Boolean(busy)
  const headings: Record<Duplicate['kind'], string> = {
    adopt: zh ? `${duplicate.toolName} 里有一个技能池没有的技能` : `${duplicate.toolName} holds a skill the pool does not have`,
    name: zh ? `同名不同内容：${duplicate.name}` : `Same name, different content: ${duplicate.name}`,
    modified: zh ? `分发出去的副本被改过：${duplicate.name}` : `A distributed copy was edited: ${duplicate.name}`,
    linked: zh ? `${duplicate.toolName} 里的 ${duplicate.name} 是手工做的软链` : `${duplicate.name} in ${duplicate.toolName} is a hand-made link`,
    content: zh ? `池内两个技能内容相同：${duplicate.poolName} 和 ${duplicate.name}` : `Two pool skills hold the same content: ${duplicate.poolName} and ${duplicate.name}`,
  }
  return <article className="skill-pool-decision">
    <h3>{headings[duplicate.kind]}</h3>
    {!!duplicate.description && <p>{duplicate.description}</p>}
    {duplicate.kind === 'linked' && <p>{zh ? 'Nooki 不会改动手工做的软链，也无法在删除技能时把它卸载掉。' : 'Nooki leaves hand-made links alone, and cannot uninstall one when the skill is deleted.'}</p>}
    <code>{duplicate.directory}</code>
    {!!duplicate.differingFiles.length && <details>
      <summary>{zh ? `${duplicate.differingFiles.length} 个文件不同` : `${duplicate.differingFiles.length} files differ`}</summary>
      {duplicate.differingFiles.map((file) => <code key={file}>{file}</code>)}
    </details>}
    <div className="skill-pool-decision-actions">
      {duplicate.kind === 'adopt' && <>
        <button className="primary-button" disabled={working} onClick={() => onResolve(duplicate, 'adopt')}>{zh ? '收进技能池' : 'Adopt into the pool'}</button>
        <button className="quiet-button" disabled={working} onClick={() => onResolve(duplicate, 'ignore')}>{zh ? '不管它' : 'Leave it alone'}</button>
      </>}
      {(duplicate.kind === 'name' || duplicate.kind === 'modified') && <>
        <button className="primary-button" disabled={working} onClick={() => onResolve(duplicate, 'replace-pool')}>{zh ? '用这份替换池内版本' : 'Replace the pool copy with this one'}</button>
        <button className="secondary-button" disabled={working} onClick={() => onResolve(duplicate, 'keep-pool')}>{zh ? '保留池内版本，覆盖这份' : 'Keep the pool copy and overwrite this one'}</button>
        <button className="quiet-button" disabled={working} onClick={() => setRenaming((value) => !value)}>{zh ? '两个都留' : 'Keep both'}</button>
        <button className="quiet-button" disabled={working} onClick={() => onResolve(duplicate, 'ignore')}>{zh ? '暂不处理' : 'Decide later'}</button>
      </>}
      {duplicate.kind === 'linked' && <>
        <button className="primary-button" disabled={working} onClick={() => onResolve(duplicate, 'keep-pool')}>{zh ? '换成受管副本' : 'Replace it with a managed copy'}</button>
        <button className="quiet-button" disabled={working} onClick={() => onResolve(duplicate, 'ignore')}>{zh ? '保持软链' : 'Keep the link'}</button>
      </>}
      {duplicate.kind === 'content' && <button className="quiet-button" disabled={working} onClick={() => onDelete(duplicate.name)}><TrashIcon />{zh ? `删除 ${duplicate.name}` : `Delete ${duplicate.name}`}</button>}
    </div>
    {renaming && <div className="skill-pool-rename">
      <label>{zh ? '新名称' : 'New name'}<input value={rename} onChange={(event) => setRename(event.target.value)} /></label>
      <button className="primary-button" disabled={working || !rename.trim()} onClick={() => onResolve(duplicate, 'rename', rename.trim())}>{zh ? '按新名称收进池' : 'Adopt under this name'}</button>
    </div>}
  </article>
}

function DeleteDialog({ zh, busy, skill, tools, includeModified, onIncludeModified, onCancel, onConfirm }: {
  zh: boolean; busy: boolean; skill: PoolSkill; tools: { id: string; name: string; readsPool: boolean }[]
  includeModified: boolean; onIncludeModified(value: boolean): void; onCancel(): void; onConfirm(): void
}) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel() }}>
    <section className="modal skill-pool-delete" role="dialog" aria-modal="true" aria-labelledby="skill-pool-delete-title">
      <h2 id="skill-pool-delete-title">{zh ? `删除 ${skill.name}？` : `Delete ${skill.name}?`}</h2>
      <p>{tools.length
        ? (zh ? `会从这些工具上卸载：${tools.map((tool) => tool.name).join('、')}。` : `It will be uninstalled from: ${tools.map((tool) => tool.name).join(', ')}.`)
        : (zh ? '没有工具持有这个技能。' : 'No tool holds this skill.')}</p>
      <p>{zh ? '池内这份会移到 ~/.agents/.nooki-trash，可以找回。' : 'The pool copy moves to ~/.agents/.nooki-trash, so it can be recovered.'}</p>
      <label className="skill-pool-confirm-option">
        <input type="checkbox" checked={includeModified} onChange={(event) => onIncludeModified(event.target.checked)} />
        {zh ? '连同被改过的副本一起删除' : 'Also remove copies that were edited'}
      </label>
      <div className="skill-pool-decision-actions">
        <button className="primary-button" disabled={busy} onClick={onConfirm}>{zh ? '删除并卸载' : 'Delete and uninstall'}</button>
        <button className="quiet-button" disabled={busy} onClick={onCancel}>{zh ? '取消' : 'Cancel'}</button>
      </div>
    </section>
  </div>
}

function SkillReader({ zh, detail, onClose }: { zh: boolean; detail: SkillDetail; onClose(): void }) {
  const dialog = useRef<HTMLElement>(null)
  const files = orderSkillFiles(detail.files)
  const [path, setPath] = useState(files.includes('SKILL.md') ? 'SKILL.md' : (files[0] ?? ''))
  const [file, setFile] = useState<SkillFile | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.focus()
    const keyboard = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }
    document.addEventListener('keydown', keyboard)
    return () => { document.removeEventListener('keydown', keyboard); previous?.focus() }
  }, [onClose])
  useEffect(() => {
    if (!path) return
    let current = true
    setError('')
    void invoke<SkillFile>('skill_pool_read_file', { name: detail.name, path })
      .then((value) => { if (current) setFile(value) })
      .catch((reason) => { if (current) { setFile(null); setError(String(reason)) } })
    return () => { current = false }
  }, [detail.name, path])
  const needle = filter.trim().toLowerCase()
  const listed = needle ? files.filter((entry) => entry.toLowerCase().includes(needle)) : files
  // What the skill says about itself belongs above its instructions, as a card, not as YAML the reader has to parse.
  const declared = useMemo(() => {
    const fields = skillFrontmatter(detail.content)
    if (fields.length) return fields
    return detail.description ? [{ key: zh ? '描述' : 'description', value: detail.description }] : []
  }, [detail.content, detail.description, zh])
  const size = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section ref={dialog} tabIndex={-1} className="modal skill-pool-reader" role="dialog" aria-modal="true" aria-labelledby="skill-pool-reader-title">
      <header className="modal-header skill-pool-reader-header">
        <div>
          <span className="section-kicker">SKILL</span>
          <h2 id="skill-pool-reader-title">{detail.title}</h2>
          <code className="skill-pool-reader-path">{detail.directory}</code>
        </div>
        <button className="icon-button" onClick={onClose} aria-label={zh ? '关闭' : 'Close'}><Cross2Icon /></button>
      </header>
      <div className="skill-pool-reader-body">
        <nav className="skill-pool-reader-files" aria-label={zh ? '技能内的文件' : 'Files in this skill'}>
          {files.length > 12 && <label className="skill-pool-search skill-pool-reader-filter">
            <MagnifyingGlassIcon />
            <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={zh ? '筛选文件' : 'Filter files'} aria-label={zh ? '筛选文件' : 'Filter files'} />
          </label>}
          <p className="skill-pool-reader-count">{files.length} {zh ? '个文件' : 'files'}</p>
          <ul>
            {listed.map((entry) => {
              const { folder, name } = fileLabel(entry)
              return <li key={entry}>
                <button type="button" aria-current={entry === path ? 'true' : undefined} className={entry === path ? 'is-active' : ''} onClick={() => setPath(entry)} title={entry}>
                  <span>{name}</span>
                  {!!folder && <small>{folder}</small>}
                </button>
              </li>
            })}
          </ul>
        </nav>
        <article className="skill-pool-reader-content" key={path}>
          {error && <p className="skill-pool-error" role="alert">{error}</p>}
          {path === 'SKILL.md' && !!declared.length && <dl className="skill-pool-reader-meta">
            {declared.map((field) => <div key={field.key}>
              <dt className="section-kicker">{field.key}</dt>
              <dd>{field.value}</dd>
            </div>)}
          </dl>}
          {file?.kind === 'markdown' && <div className="skill-pool-markdown"><Markdown remarkPlugins={[remarkGfm]} rehypePlugins={rehypePlugins} components={markdownComponents}>{path === 'SKILL.md' ? skillInstructions(file.content, detail.name, detail.title) : file.content}</Markdown></div>}
          {file?.kind === 'text' && <CodeBlock code={file.content} language={languageForPath(path)} />}
          {file?.kind === 'image' && <SkillImage zh={zh} source={file.content} label={path} />}
          {file?.kind === 'binary' && <p className="skill-pool-empty">{zh ? `这是一个二进制文件（${size(file.sizeBytes)}），不在这里展开。` : `A binary file (${size(file.sizeBytes)}); it is not shown here.`}</p>}
          {file?.truncated && <p className="skill-pool-empty">{zh ? '文件很长，只显示开头部分。' : 'The file is long; only the beginning is shown.'}</p>}
        </article>
      </div>
      <footer className="skill-pool-reader-footer">
        <code>{path}</code>
        {!!file && <span>{size(file.sizeBytes)}</span>}
      </footer>
    </section>
  </div>
}

/** One code surface for both worlds: a fenced block inside instructions and a whole `.json` or `.py` file. */
function CodeBlock({ code, language }: { code: string; language: string }) {
  const tree = useMemo(() => highlightCode(code, language), [code, language])
  return <div className="skill-pool-code" data-language={language || undefined}>
    <pre><code className="hljs">{highlighted(tree.children)}</code></pre>
  </div>
}

function highlighted(nodes: RootContent[]): ReactNode {
  return nodes.map((node, index) => {
    if (node.type === 'text') return node.value
    if (node.type !== 'element') return null
    const names = node.properties?.className
    return <span key={index} className={Array.isArray(names) ? names.join(' ') : undefined}>{highlighted(node.children)}</span>
  })
}

/** A blob keeps a large image out of the DOM as text and survives a strict content policy. */
function SkillImage({ zh, source, label }: { zh: boolean; source: string; label: string }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const [header, payload] = source.split(',', 2)
    if (!payload) { setFailed(true); return }
    try {
      const binary = atob(payload)
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
      const blob = new Blob([bytes], { type: header.slice('data:'.length).replace(';base64', '') })
      const created = URL.createObjectURL(blob)
      setUrl(created); setFailed(false)
      return () => URL.revokeObjectURL(created)
    } catch { setFailed(true) }
  }, [source])
  if (failed) return <p className="skill-pool-empty">{zh ? `无法显示 ${label}。` : `${label} cannot be shown here.`}</p>
  return <img className="skill-pool-reader-image" src={url} alt={label} onError={() => setFailed(true)} />
}

function deleteNotice(report: DeleteReport, zh: boolean): string {
  const removed = report.removed.map((entry) => entry.toolName).filter(Boolean)
  const kept = report.kept.map((entry) => entry.toolName).filter(Boolean)
  const head = zh
    ? `${report.name} 已删除${removed.length ? `，并从 ${removed.join('、')} 卸载` : ''}。副本保留在 ${report.trash}。`
    : `${report.name} was deleted${removed.length ? ` and uninstalled from ${removed.join(', ')}` : ''}. A copy remains at ${report.trash}.`
  if (!kept.length) return head
  return head + (zh ? ` ${kept.join('、')} 上被改过的副本已保留。` : ` Edited copies on ${kept.join(', ')} were preserved.`)
}
