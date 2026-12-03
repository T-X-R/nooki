import { invoke } from '@tauri-apps/api/core'
import type { CapabilityPageTarget } from '../../packages/capability-contract/src/index.ts'
function prompt<T, R>() {
  let pending: { input: T; resolve(value: R): void } | null = null
  const listeners = new Set<() => void>()
  const changed = () => listeners.forEach(listener => listener())
  return {
    getSnapshot: () => pending,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    open(input: T) { if (pending) return Promise.reject(new Error('Another page decision is open')); return new Promise<R>(resolve => { pending = { input, resolve: value => { pending = null; changed(); resolve(value) } }; changed() }) },
  }
}
export const draftDecision = prompt<{ title: string; error?: string; act(action: 'save' | 'discard'): Promise<void> }, boolean>()
export const pageDecision = prompt<{ target: CapabilityPageTarget; name?: string; version?: string; review?: string; resource?: { title: string }; error?: string }, 'opened' | 'dismissed' | 'unavailable'>()
const canonical = (value: unknown): string => JSON.stringify(value, (_, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item)
export const pageTargetKey = (target: CapabilityPageTarget) => canonical({ capabilityId: target.capabilityId, page: target.page, parameters: target.parameters ?? {}, resource: target.resource ? { ...target.resource, title: undefined } : null })
let current: { target: CapabilityPageTarget; label: Promise<string> } | null = null, leaving = false
let open: ((target: CapabilityPageTarget, version: string, review: string) => Promise<void>) | undefined
export function registerPageNavigation(target: CapabilityPageTarget, label: Promise<string>) {
  const record = { target, label }; current = record
  return () => { if (current === record) current = null }
}
export function connectPageNavigation(callback: NonNullable<typeof open>) { open = callback; return () => { if (open === callback) open = undefined } }
async function decide(label: string, action: 'inspect' | 'save' | 'discard') {
  let result = await invoke<{ id: string; status: string; dirty?: boolean; title?: string; error?: string }>('isolated_page_leave', { label, action })
  const deadline = Date.now() + (action === 'inspect' ? 8000 : 60000)
  while (result.status === 'pending' && Date.now() < deadline) { await new Promise(resolve => setTimeout(resolve, 200)); result = await invoke('isolated_page_leave', { label, action: 'result', id: result.id }) }
  if (result.status !== 'done') throw new Error(result.error || 'The page did not finish its draft decision. Your page is still open.')
  return result
}
export async function leaveCurrentPage(): Promise<boolean> {
  if (!current) return true
  if (leaving) return false
  leaving = true; const previous = current
  try {
    let label: string, state
    try { label = await previous.label; state = await decide(label, 'inspect') }
    catch (error) {
      return await draftDecision.open({ title: previous.target.capabilityId, error: String(error), act: async () => {} })
    }
    if (!state.dirty) return true
    return await draftDecision.open({ title: state.title || previous.target.capabilityId, act: async action => {
      const result = await decide(label, action)
      if (result.dirty) throw new Error('The page still has unsaved changes. It has not been closed.')
    } })
  } finally { leaving = false }
}
export async function openPageTarget(input: CapabilityPageTarget): Promise<'opened' | 'dismissed' | 'unavailable'> {
  const target = JSON.parse(JSON.stringify(input)) as CapabilityPageTarget
  if (current && pageTargetKey(current.target) === pageTargetKey(target)) {
    try { const state = await invoke<{ ready: boolean; fault?: string; unresponsive?: boolean }>('isolated_page_state', { label: await current.label }); if (state.ready && !state.fault && !state.unresponsive) return 'opened' } catch { /* Revalidate and offer fallback for a stopped or revoked editor. */ }
  }
  let detail
  try { detail = await invoke<{ name: string; version: string; review: string; resource?: { title: string } }>('capability_page_inspect', { target }) }
  catch (error) { return pageDecision.open({ target, error: String(error) }) }
  return pageDecision.open({ target, ...detail })
}
export async function commitPageTarget(target: CapabilityPageTarget, version: string, review: string): Promise<boolean> {
  if (!open) throw new Error('Page navigation unavailable')
  if (!await leaveCurrentPage()) return false
  await open(target, version, review); return true
}

let nativePage: Promise<string> | null = null
export function openNativePage(create: () => Promise<string>): Promise<string> {
  const previous = nativePage
  const next = (async () => { if (previous) await previous.then(label => invoke('isolated_page_stop', { label })).catch(() => {}); return create() })()
  nativePage = next; return next
}
