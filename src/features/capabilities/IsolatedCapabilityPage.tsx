import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { showIsolatedLibraryReview, type IsolatedLibraryReview } from '../../platform/isolated-library-controller.ts'
import { hostReviewPending, showIsolatedServiceReview, type IsolatedServiceReview } from '../../platform/isolated-service-controller.ts'
import { registerPageNavigation, leaveCurrentPage, openPageTarget, openNativePage } from '../../platform/page-navigation.ts'
import type { CapabilityPageTarget, InstalledCapability } from '../../../packages/capability-contract/src/index.ts'

function environment() {
  return { language: document.documentElement.lang.startsWith('en') ? 'en' : 'zh', theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light' }
}
export function IsolatedCapabilityPage({ installed, target, review, onOpened, onReturn }: { installed: InstalledCapability; target?: CapabilityPageTarget; review?: { version: string; token: string }; onOpened?(error?: string): void; onReturn?(): void }) {
  const pages = Object.keys(installed.archive?.manifest.entries.pages ?? {})
  const [page, setPage] = useState(target?.page ?? pages[0] ?? '')
  const [attempt, setAttempt] = useState(0)
  const [stopped, setStopped] = useState(false)
  const [status, setStatus] = useState('')
  const [fault, setFault] = useState('')
  const region = useRef<HTMLDivElement>(null)
  const current = useRef<Promise<string> | null>(null)
  const zh = environment().language === 'zh'
  useEffect(() => {
    if (!page || stopped || !region.current) return
    let disposed = false, observing = false, reviewing = false
    const reviewLifetime = new AbortController()
    const bounds = () => { const rect = region.current!.getBoundingClientRect(); return { x: rect.x, y: rect.y, width: rect.width, height: rect.height } }
    setFault(''); setStatus(zh ? '正在打开…' : 'Opening…')
    // Serialize React cleanup/reopen so a late create response cannot leave a detached native view.
    const opening = openNativePage(async () => {
      if (disposed) throw new Error('Page opening cancelled')
      return invoke<string>('isolated_page_open', { id: installed.manifest.id, version: target?.page === page ? review?.version ?? installed.manifest.version : installed.manifest.version, page, review: target?.page === page ? review?.token : undefined, bounds: bounds(), environment: environment(), target: target?.page === page ? target : undefined })
    })
    current.current = opening
    const unregister = registerPageNavigation(target?.page === page ? target : { capabilityId: installed.manifest.id, page }, opening)
    opening.then(() => { if (!disposed) onOpened?.() }).catch(error => { if (!disposed) { unregister(); setFault(String(error)); setStatus(''); onOpened?.(String(error)) } })
    const change = () => { if (!disposed) void opening.then(label => invoke('isolated_page_change', { label, bounds: bounds(), environment: environment() })).catch(() => {}) }
    const resize = new ResizeObserver(change); resize.observe(region.current)
    const preferences = new MutationObserver(change); preferences.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-theme'] })
    // Global Host questions/approval dialogs must also stay above native package views.
    let visible: boolean | undefined
    const visibility = () => {
      const next = !reviewing && !document.querySelector('dialog[open]')
      if (disposed || visible === next) return
      visible = next
      void opening.then(label => !disposed && invoke('isolated_page_visible', { label, visible: next })).catch(() => {})
    }
    const dialogs = new MutationObserver(visibility); dialogs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] })
    visibility()
    window.addEventListener('resize', change)
    const timer = setInterval(async () => {
      if (disposed || observing) return
      observing = true
      try {
        const label = await opening
        const state = await invoke<{ ready: boolean; fault: string | null; unresponsive: boolean; review?: IsolatedLibraryReview | null; offer?: IsolatedServiceReview | null; navigation?: { id: string } | null; pageNavigation?: { id: string; target: CapabilityPageTarget } | null }>('isolated_page_state', { label })
        if (!disposed && (state.review || state.offer) && !reviewing && !hostReviewPending()) {
          reviewing = true
          const review = state.review ? showIsolatedLibraryReview(label, state.review, reviewLifetime.signal) : showIsolatedServiceReview(label, state.offer!, reviewLifetime.signal)
          void review.catch(error => { if (!disposed) setFault(String(error)) }).finally(() => { reviewing = false; visibility() })
        }
        if (!disposed && state.pageNavigation && !reviewing && !hostReviewPending()) {
          reviewing = true
          void openPageTarget(state.pageNavigation.target).then(status => invoke('isolated_navigation_finish', { label, id: state.pageNavigation!.id, status })).catch(error => { if (!disposed) setFault(String(error)) }).finally(() => { reviewing = false; visibility() })
        }
        if (!disposed && state.navigation) {
          const reference = await invoke('isolated_document_take', { label, id: state.navigation.id })
          if (!disposed) window.dispatchEvent(new CustomEvent('workbench:open-document', { detail: reference }))
        }
        if (!disposed) { setStatus(state.review || state.offer ? (zh ? '等待宿主确认' : 'Waiting for Host review') : state.unresponsive ? (zh ? '页面暂无响应，可停止后重开' : 'Page is unresponsive; stop and reopen it') : state.ready ? '' : zh ? '页面运行中，可随时停止' : 'Page running; Stop remains available'); if (state.fault) setFault(state.fault) }
      } catch (error) { if (!disposed) setFault(String(error)) }
      finally { observing = false }
    }, 1000)
    return () => {
      disposed = true; unregister(); reviewLifetime.abort(); clearInterval(timer); resize.disconnect(); preferences.disconnect(); dialogs.disconnect(); window.removeEventListener('resize', change)
      void opening.then(label => invoke('isolated_page_stop', { label })).catch(() => {})
    }
  }, [installed.manifest.id, installed.manifest.version, page, attempt, stopped, target, review])
  if (!pages.length) return <div className="content-column"><h1>{installed.manifest.locales?.[zh ? 'zh' : 'en']?.name ?? installed.manifest.name}</h1>
    {Object.entries(installed.archive?.manifest.entries.commands ?? {}).map(([id, command]) => <article className="capability-card" key={id}><div><h2>{command.title}</h2><p>{command.description}</p><small>{command.execution === 'immediate' ? (zh ? '直接返回结果' : 'Returns a result directly') : (zh ? '支持进度查看、取消和重试' : 'Supports progress, cancellation and retry')}</small></div></article>)}
    <p>{zh ? '在聊天中描述你想完成的事，即可使用这些命令。' : 'Describe what you want to do in chat to use these commands.'}</p>
    <button className="primary-button" onClick={() => window.dispatchEvent(new CustomEvent('workbench:open-conversation', { detail: 'new' }))}>{zh ? '打开聊天' : 'Open chat'}</button>
  </div>
  return <section style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 400 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px', flexShrink: 0 }}>
      {onReturn && <button className="secondary-button" onClick={onReturn}>{zh ? '返回来源' : 'Back to source'}</button>}
      <strong>{installed.manifest.locales?.[zh ? 'zh' : 'en']?.name ?? installed.manifest.name}</strong>
      {pages.length > 1 && <select aria-label={zh ? '页面' : 'Page'} value={page} onChange={event => { const next = event.target.value; void leaveCurrentPage().then(ok => { if (ok) setPage(next) }) }}>{pages.map(id => <option key={id}>{id}</option>)}</select>}
      <span role="status" style={{ flex: 1 }}>{status}</span>
      {stopped ? <button className="primary-button" onClick={() => { setStopped(false); setAttempt(value => value + 1) }}>{zh ? '重新打开' : 'Reopen'}</button> : <button className="secondary-button" onClick={() => { void leaveCurrentPage().then(async ok => { if (!ok) return false; const label = await current.current; if (label) await invoke('isolated_page_stop', { label }); return true }).then(ok => { if (!ok) return; setStopped(true); setStatus(zh ? '页面已停止' : 'Page stopped') }).catch(error => setFault(String(error))) }}>{zh ? '停止页面' : 'Stop page'}</button>}
    </div>
    {fault && <div style={{ margin: '0 20px 12px' }}><p role="alert">{fault}</p>{target && <button onClick={() => { void openPageTarget(target).catch(error => setFault(String(error))) }}>{zh ? '重新检查编辑器' : 'Review editor again'}</button>}{target?.resource?.kind === 'artifact' && <button onClick={() => { const resource = target.resource!; if (resource.kind === 'artifact') void invoke('library_artifact_export', { id: resource.artifactId, revision: resource.revision }).catch(error => setFault(String(error))) }}>{zh ? '导出原文件' : 'Export original file'}</button>}</div>}
    <div ref={region} style={{ flex: 1, minHeight: 300, position: 'relative' }} />
  </section>
}
