import { invoke } from '@tauri-apps/api/core'
import { taskRunner } from './tasks.ts'
import type { TaskRecord } from '../../packages/capability-contract/src/index.ts'

type Request = { label: string; requestId: string; method: string; id: string; context: string; parentExecutionId?: string; effect?: TaskRecord['executionEffect']; capabilityId: string; input: { job: string; input: unknown; attempt: number } }

/** One Host-owned pump, independent of which package page is currently visible. */
export function observeIsolatedJobs() {
  if (!window.__TAURI_INTERNALS__) return () => {}
  let stopped = false, busy = false
  const poll = async () => {
    if (busy || stopped) return
    busy = true
    try {
      const chats = await invoke<{ id: string; input: unknown }[]>('capability_conversation_pending')
      for (const chat of chats) {
        if (stopped) break
        try {
          await taskRunner.start('workbench.conversations', 'respond', chat.input, undefined, { id: `chat-${chat.id}`, context: chat.id, admission: { label: 'conversation-host', requestId: chat.id } })
        } catch (error) {
          console.error('Approved conversation could not start', error)
          await invoke('capability_conversation_dispatch_failed', { id: chat.id }).catch(() => {})
        }
      }
      const due = await invoke<{ id: string; scheduleId: string; policy: string; at: number; capabilityId: string; job: string; input: unknown; context: string }[]>('capability_schedule_pending')
      for (const occurrence of due) {
        if (stopped) break
        try {
          await taskRunner.start(occurrence.capabilityId, occurrence.job, occurrence.input, undefined, { id: occurrence.id, context: occurrence.context, scheduleId: occurrence.scheduleId, schedulePolicy: occurrence.policy, scheduledAt: occurrence.at, effect: 'draft', admission: { label: 'schedule-host', requestId: occurrence.id } })
        } catch (error) {
          console.error('Scheduled Job could not start', error)
          await invoke('capability_schedule_failed', { id: occurrence.id }).catch(() => {})
        }
      }
      const requests = await invoke<Request[]>('isolated_jobs_pending')
      for (const request of requests) {
        if (stopped) break
        const admission = { label: request.label, requestId: request.requestId }
        let error: string | undefined
        try {
          await invoke('isolated_jobs_admit', admission)
          if (request.method === 'jobs.start') await taskRunner.start(request.capabilityId, request.input.job, request.input.input, undefined, { id: request.id, context: request.context, parentExecutionId: request.parentExecutionId, effect: request.effect, admission })
          else if (request.method === 'jobs.retry') await taskRunner.retry(request.id, request.input.attempt, admission, request.parentExecutionId)
          // Cancellation accepted by native admission finishes even if its page closes.
          else if (request.method === 'jobs.cancel') await taskRunner.cancel(request.id, request.input.attempt)
          else throw new Error('Unsupported Job request')
        } catch (cause) { error = cause instanceof Error ? cause.message : String(cause) }
        await invoke('isolated_jobs_complete', { ...admission, error }).catch(() => {})
      }
    } catch (error) { if (!stopped) console.error('Package Job requests unavailable', error) }
    finally { busy = false }
  }
  const timer = setInterval(() => { void poll() }, 300)
  void poll()
  return () => { stopped = true; clearInterval(timer) }
}
