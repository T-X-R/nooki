import type { CapabilityScheduleInput, CapabilityScheduleResult } from '../../packages/capability-contract/src/index.ts'
export type ScheduleReviewRequest = {
  requestId: string; name: string; capabilityId: string; version: string; signal: AbortSignal
  input: CapabilityScheduleInput
  confirm(): Promise<CapabilityScheduleResult>
}
let pending: ScheduleReviewRequest | null = null
let settle: ((result: CapabilityScheduleResult | Error) => void) | undefined
const listeners = new Set<() => void>()
const changed = () => listeners.forEach(listener => listener())
export const scheduleReview = {
  getSnapshot: () => pending,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  open(request: ScheduleReviewRequest): Promise<CapabilityScheduleResult> {
    if (pending) return Promise.reject(new Error('Another schedule review is open'))
    if (request.signal.aborted) return Promise.reject(new Error('Schedule review cancelled'))
    return new Promise((resolve, reject) => {
      const abort = () => settle?.(new Error('Schedule review cancelled'))
      settle = result => { request.signal.removeEventListener('abort', abort); pending = null; settle = undefined; changed(); if (result instanceof Error) reject(result); else resolve(result) }
      request.signal.addEventListener('abort', abort, { once: true }); pending = request; changed()
    })
  },
  complete(request: ScheduleReviewRequest, result: CapabilityScheduleResult) { if (pending === request) settle?.(result) },
}
