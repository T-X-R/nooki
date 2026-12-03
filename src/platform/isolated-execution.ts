import { invoke } from '@tauri-apps/api/core'
import type { TaskContext } from './task-runner.ts'
import { showIsolatedLibraryReview, type IsolatedLibraryReview } from './isolated-library-controller.ts'
import { hostReviewPending, showIsolatedServiceReview, type IsolatedServiceReview } from './isolated-service-controller.ts'

type ExecutionState = {
  fault: string | null
  review?: IsolatedLibraryReview | null
  offer?: IsolatedServiceReview | null
  navigation?: { id: string } | null
  execution: { completed: boolean; result: unknown; step?: { id: string; key: string; status: string; value: unknown } | null }
}
const delay = () => new Promise(resolve => setTimeout(resolve, 250))
async function whileBusy<T>(operation: () => Promise<T>, signal: AbortSignal, retries = Infinity): Promise<T> {
  for (;;) {
    signal.throwIfAborted()
    try { return await operation() } catch (error) {
      // Native lock refusal is transient. Revocation, faults and uncertain outcomes still fail.
      const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : String(error instanceof Error ? error.message : error).split(':')[0]
      if (code !== 'RESOURCE_BUSY' || retries-- <= 0) throw error
      await delay()
    }
  }
}
// Lives with the Host invocation/task, not a package page component. Navigation does not stop a Job.
export async function runIsolatedEntry(id: string, version: string, entry: string, input: unknown, context?: TaskContext, cancelSignal: AbortSignal | undefined = context?.signal): Promise<unknown> {
  const lifetime = new AbortController()
  let label: string | undefined, reviewing = false, checkpoint: string | undefined, checkpointFailure: unknown
  const signal = lifetime.signal
  const stop = () => { lifetime.abort(); if (label) void invoke('isolated_page_stop', { label }).catch(() => {}) }
  cancelSignal?.addEventListener('abort', stop, { once: true })
  try {
    cancelSignal?.throwIfAborted()
    // RESOURCE_BUSY from open is returned before runtime creation; never replay other failures.
    label = await whileBusy(() => invoke<string>('isolated_execution_open', { id, version, entry, kind: context ? 'job' : 'immediate', input, parent: context?.executionId ?? null, command: context?.commandId ?? null,
      environment: { language: document.documentElement.lang.startsWith('en') ? 'en' : 'zh', theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light' } }), signal, 3)
    const owner = label
    cancelSignal?.throwIfAborted()
    for (;;) {
      signal.throwIfAborted()
      const state = await whileBusy(() => invoke<ExecutionState>('isolated_page_state', { label: owner }), signal)
      if (state.fault) throw new Error(state.fault)
      if (checkpointFailure) throw checkpointFailure
      if (state.execution.completed) return state.execution.result
      if (!reviewing && !hostReviewPending() && (state.review || state.offer)) {
        reviewing = true
        const review = state.review ? showIsolatedLibraryReview(owner, state.review, signal) : showIsolatedServiceReview(owner, state.offer!, signal)
        void review.catch(error => { checkpointFailure = error }).finally(() => { reviewing = false })
      }
      if (state.navigation) {
        const reference = await invoke('isolated_document_take', { label, id: state.navigation.id })
        if (!signal.aborted) window.dispatchEvent(new CustomEvent('workbench:open-document', { detail: reference }))
      }
      const step = state.execution.step
      if (context && step?.status === 'pending' && checkpoint !== step.id) {
        checkpoint = step.id
        void context.step(step.key, async () => {
          await invoke('isolated_execution_checkpoint', { label: owner, id: step.id, completed: false, value: null })
          for (;;) {
            signal.throwIfAborted()
            const current = await whileBusy(() => invoke<ExecutionState>('isolated_page_state', { label: owner }), signal)
            if (current.fault) throw new Error(current.fault)
            if (current.execution.step?.id !== step.id) throw new Error('Checkpoint identity changed')
            if (current.execution.step.status === 'committing') return current.execution.step.value
            await delay()
          }
        }).then(value => invoke('isolated_execution_checkpoint', { label: owner, id: step.id, completed: true, value }))
          .catch(error => { checkpointFailure = error })
      }
      await delay()
    }
  } finally {
    lifetime.abort()
    cancelSignal?.removeEventListener('abort', stop)
    if (label) await invoke('isolated_page_stop', { label }).catch(() => {})
  }
}
