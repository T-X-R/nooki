import { continuingReviewPending } from './continuing-review.ts'
import { invoke } from '@tauri-apps/api/core'
import { libraryPicker } from './library-picker.ts'
import { boardPicker } from './board-picker.ts'
import { agentReview } from './agent-review.ts'
import { scheduleReview } from './schedule-review.ts'
import type { CapabilityScheduleInput, CapabilityScheduleResult } from '../../packages/capability-contract/src/index.ts'
import { conversationReview, type ConversationReviewRequest } from './conversation-review.ts'
import type { ConversationContinueResult } from '../../packages/capability-contract/src/index.ts'
import { handoffReview } from './handoff-review.ts'
import { delegationReview } from './delegation-review.ts'
import type { DelegationDetails } from './delegation-review.ts'
import type { HandoffTargets } from './handoff-review.ts'
import type { AgentStartInput, AgentStartResult, BoardSelectionResult, BoardDelegationResult, ConversationHandoffInput, ConversationHandoffResult } from '../../packages/capability-contract/src/index.ts'

export type IsolatedServiceReview = { requestId: string; kind: 'board' | 'agent' | 'handoff' | 'delegation' | 'conversation' | 'schedule'; name: string; capabilityId: string; version: string }
export const hostReviewPending = () => Boolean(scheduleReview.getSnapshot() || conversationReview.getSnapshot() || continuingReviewPending() || libraryPicker.getSnapshot() || boardPicker.getSnapshot() || agentReview.getSnapshot() || handoffReview.getSnapshot() || delegationReview.getSnapshot())
export async function showIsolatedServiceReview(label: string, review: IsolatedServiceReview, signal: AbortSignal) {
  const { requestId, kind, ...recipient } = review
  const identity = { label, requestId }
  const confirm = <T,>(choice: unknown = null) => invoke<T>('isolated_offer_confirm', { ...identity, choice })
  try {
    await invoke('isolated_page_visible', { label, visible: false })
    const details = await invoke('isolated_offer_details', identity)
    if (signal.aborted) return
    switch (kind) {
      case 'board': {
        const selection = details as { purpose: string; limit: number; operations?: import('../../packages/capability-contract/src/index.ts').BoardOperation[] }
        await boardPicker.open({ ...recipient, ...selection, selectionId: requestId, signal, confirm: async items => {
          const result = await confirm<BoardSelectionResult>(items)
          if (result.status !== 'selected') throw new Error('Task selection was dismissed')
          return result.grant
        } }); break
      }
      case 'agent':
        await agentReview.open({ ...recipient, requestId, signal, proposal: details as AgentStartInput, confirm: async () => {
          const result = await confirm<AgentStartResult>()
          if (result.status !== 'started') throw new Error('Agent review was dismissed')
          return result.run
        } }); break
      case 'delegation':
        await delegationReview.open({ ...recipient, requestId, signal, details: details as DelegationDetails, confirm: async () => {
          const result = await confirm<BoardDelegationResult>()
          if (result.status !== 'delegated') throw new Error('Delegation was dismissed')
          return result.receipt
        } }); break
      case 'schedule':
        await scheduleReview.open({ ...recipient, requestId, signal, input: (details as { input: CapabilityScheduleInput }).input, confirm: () => confirm<CapabilityScheduleResult>() }); break
      case 'conversation':
        await conversationReview.open({ ...recipient, requestId, signal, input: details as ConversationReviewRequest['input'], confirm: () => confirm<ConversationContinueResult>() }); break
      case 'handoff': {
        const result = await handoffReview.open({ ...recipient, requestId, signal, draft: details as ConversationHandoffInput,
          targets: cursor => invoke<HandoffTargets>('isolated_offer_targets', { ...identity, cursor: cursor ?? null }),
          confirm: async target => {
            const result = await confirm<ConversationHandoffResult>(target)
            if (result.status !== 'handedOff') throw new Error('Handoff was dismissed')
            return result.receipt
          },
        })
        if (!signal.aborted && result.status === 'handedOff') window.dispatchEvent(new CustomEvent('workbench:open-handoff', { detail: result.receipt.draftId }))
      }
    }
  } finally {
    await invoke('isolated_offer_dismiss', identity).catch(() => {})
    if (!signal.aborted && !document.querySelector('dialog[open]')) await invoke('isolated_page_visible', { label, visible: true }).catch(() => {})
  }
}
