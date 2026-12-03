import type { ConversationContinueInput, ConversationContinueResult } from '../../packages/capability-contract/src/index.ts'
export type ConversationReviewRequest = {
  requestId: string; name: string; capabilityId: string; version: string; signal: AbortSignal
  input: ConversationContinueInput & { destination: { id: string; title: string } }
  confirm(): Promise<ConversationContinueResult>
}
let pending: ConversationReviewRequest | null = null
let settle: ((result: ConversationContinueResult | Error) => void) | undefined
const listeners = new Set<() => void>()
const changed = () => listeners.forEach(listener => listener())
export const conversationReview = {
  getSnapshot: () => pending,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  open(request: ConversationReviewRequest): Promise<ConversationContinueResult> {
    if (pending) return Promise.reject(new Error('Another conversation review is open'))
    if (request.signal.aborted) return Promise.reject(new Error('Conversation review cancelled'))
    return new Promise((resolve, reject) => {
      const abort = () => settle?.(new Error('Conversation review cancelled'))
      settle = result => { request.signal.removeEventListener('abort', abort); pending = null; settle = undefined; changed(); if (result instanceof Error) reject(result); else resolve(result) }
      request.signal.addEventListener('abort', abort, { once: true }); pending = request; changed()
    })
  },
  complete(request: ConversationReviewRequest, result: ConversationContinueResult) { if (pending === request) settle?.(result) },
}
