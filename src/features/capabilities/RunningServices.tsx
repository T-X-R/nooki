import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import type { CapabilityServiceSnapshot } from '../../../packages/capability-contract/src/index.ts'
import { LibraryDialog } from '../library/LibraryDialogs.tsx'
import { hostReviewPending, showIsolatedServiceReview, type IsolatedServiceReview } from '../../platform/isolated-service-controller.ts'
import { showIsolatedLibraryReview, type IsolatedLibraryReview } from '../../platform/isolated-library-controller.ts'
import { setContinuingReviewPending } from '../../platform/continuing-review.ts'

type Review = { label: string; name: string; request: { id: string; service: string; input: unknown; capabilityId: string } }
type Background = { label: string; review: IsolatedLibraryReview | null; offer: IsolatedServiceReview | null; navigation: { id: string } | null }
type Snapshot = { services: CapabilityServiceSnapshot[]; reviews: Review[]; background: Background[] }
export function RunningServices({ language }: { language: 'zh' | 'en' }) {
  const [services, setServices] = useState<CapabilityServiceSnapshot[]>([]), [review, setReview] = useState<Review | null>(null)
  const [expanded, setExpanded] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const current = useRef<Review | null>(null), submitting = useRef(false)
  const zh = language === 'zh'
  useEffect(() => {
    if (!window.__TAURI_INTERNALS__) return
    let stopped = false, polling = false, reviewing = false
    const lifetime = new AbortController()
    const poll = async () => {
      if (stopped || polling) return
      polling = true
      try {
        const state = await invoke<Snapshot>('isolated_services_state')
        if (stopped) return
        setServices(state.services)
        if (current.current && !submitting.current && !state.reviews.some(item => item.request.id === current.current?.request.id)) {
          current.current = null; setReview(null); setContinuingReviewPending(false)
        }
        if (!current.current && !reviewing && !hostReviewPending() && !document.querySelector('dialog[open]')) {
          if (state.reviews[0]) {
            current.current = state.reviews[0]; setContinuingReviewPending(true); setError(''); setReview(current.current)
          } else {
            const source = state.background.find(item => item.review || item.offer)
            if (source) {
              reviewing = true
              const operation = source.review ? showIsolatedLibraryReview(source.label, source.review, lifetime.signal) : showIsolatedServiceReview(source.label, source.offer!, lifetime.signal)
              void operation.catch(reason => { if (!stopped) setError(String(reason)) }).finally(() => { reviewing = false })
            }
          }
        }
        for (const source of state.background.filter(item => item.navigation)) {
          const reference = await invoke('isolated_document_take', { label: source.label, id: source.navigation!.id })
          if (!stopped) window.dispatchEvent(new CustomEvent('workbench:open-document', { detail: reference }))
        }
      } catch (reason) { if (!stopped) setError(String(reason)) }
      finally { polling = false }
    }
    void poll(); const timer = setInterval(() => void poll(), 1000)
    return () => { stopped = true; lifetime.abort(); clearInterval(timer); setContinuingReviewPending(false) }
  }, [])
  const decide = async (allow: boolean) => {
    if (!review || submitting.current) return
    submitting.current = true; setBusy(true); setError('')
    try {
      await invoke('isolated_service_review', { label: review.label, requestId: review.request.id, allow })
      current.current = null; setReview(null); setContinuingReviewPending(false)
    } catch (reason) { setError(String(reason)) }
    finally { submitting.current = false; setBusy(false) }
  }
  const stop = async (id: string) => {
    setBusy(true); setError('')
    try { await invoke('isolated_service_stop', { id }); const state = await invoke<Snapshot>('isolated_services_state'); setServices(state.services) }
    catch (reason) { setError(String(reason)) } finally { setBusy(false) }
  }
  const active = services.filter(item => ['starting', 'running'].includes(item.status))
  const labels = zh ? { starting: '正在启动', running: '运行中', stopped: '已停止', failed: '失败', interrupted: '已中断' } : { starting: 'Starting', running: 'Running', stopped: 'Stopped', failed: 'Failed', interrupted: 'Interrupted' }
  return <>
    {!!services.length && <div style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 50 }}><button className="secondary-button" onClick={() => setExpanded(true)}>{zh ? '持续服务' : 'Services'} · {active.length}</button></div>}
    {review && <LibraryDialog title={zh ? '允许持续运行' : 'Allow a continuing service'} busy={busy} onClose={() => void decide(false)} className="library-selection-dialog">
      <h3>{review.name} · {review.request.service}</h3>
      <p>{zh ? '离开页面后此服务仍会运行。你可以随时在 Nooki 的持续服务入口停止它；重新打开 Nooki 不会自动启动。' : 'This service continues after you leave its page. Stop it anytime from Services in Nooki. Reopening Nooki will not start it automatically.'}</p>
      <details><summary>{zh ? '查看请求内容' : 'View request'}</summary><pre>{JSON.stringify(review.request.input, null, 2)}</pre></details>
      {error && <p role="alert">{error}</p>}
      <footer className="modal-actions"><button className="secondary-button" disabled={busy} onClick={() => void decide(false)}>{zh ? '取消' : 'Cancel'}</button><button className="primary-button" disabled={busy} onClick={() => void decide(true)}>{zh ? '允许并启动' : 'Allow and start'}</button></footer>
    </LibraryDialog>}
    {expanded && !review && <LibraryDialog title={zh ? '持续服务' : 'Continuing services'} busy={busy} onClose={() => setExpanded(false)} className="library-selection-dialog">
      {services.map(item => <article key={item.id} className="capability-card"><div><strong>{item.name} · {item.service}</strong><p>{labels[item.status]}</p>
        {item.state !== null && <details><summary>{zh ? '查看状态' : 'View state'}</summary><pre>{JSON.stringify(item.state, null, 2)}</pre></details>}
        {item.error && <p role="alert">{item.error}</p>}</div>
        {['starting', 'running'].includes(item.status) && <button className="secondary-button" disabled={busy} onClick={() => void stop(item.id)}>{zh ? '停止' : 'Stop'}</button>}
      </article>)}
      {error && <p role="alert">{error}</p>}
      <p>{zh ? '停止或退出后，需要主动重新启动。' : 'After stopping or quitting, start again explicitly.'}</p>
    </LibraryDialog>}
  </>
}
