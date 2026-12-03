import { attachmentDocumentIds, folderAttachmentContext } from './library-folder-attachments.ts'
import { invoke } from '@tauri-apps/api/core'
import type { DocumentPublication, SelectedDocument } from '../../../packages/capability-contract/src/index.ts'
import { publicationReference } from '../../../packages/capability-contract/src/references.ts'
import { readLibraryDocument, publishCapabilityDocument, changeLibrary, libraryOrganization } from '../../platform/document-library.ts'
import { activityStore } from '../../platform/activity.ts'
import { CONVERSATION_OWNER, libraryContext, type ConversationInput, type ConversationResult, type SaveAnswerInput } from './conversation-model.ts'
import type { TaskJob } from '../../platform/task-runner.ts'
import { validateAttachments } from './conversation-documents.ts'
export { CONVERSATION_OWNER } from './conversation-model.ts'

export const respond: TaskJob = {
  async recover(value, context) {
    const input = value as ConversationInput
    // Before the turn step is recorded, only the idempotent preparation can have run.
    if (input.edit && context.previousStage !== undefined && context.previousStage !== 'codex-turn') return respond.run(value, context)
    const { step, executionId, signal } = context
    return step('codex-turn', async (): Promise<ConversationResult> => {
      signal.throwIfAborted()
      const result = await invoke<ConversationResult>('conversation_reconnect', { threadId: input.threadId, requestId: executionId.split(':')[0], executionId })
      return input.capabilityTurnId ? invoke('capability_conversation_result', { threadId: result.threadId, turnId: result.turnId }) : result
    })
  },
  async run(value, { step, executionId, signal }) {
    const input = value as ConversationInput
    if (!input.threadId || !input.message.trim() || !Array.isArray(input.documentIds) || input.documentIds.length > 50) throw new Error('Invalid conversation input')
    if (attachmentDocumentIds(input.folders ?? []).some(id => !input.documentIds.includes(id))) throw new Error('Folder sources are incomplete')
    validateAttachments(input.uploads ?? [], input.documentIds.length)
    if (input.handoffId !== undefined && (!/^[a-f0-9]{64}$/.test(input.handoffId) || input.boardTask)) throw new Error('Invalid conversation handoff input')
    const documents = await step('sources', async (): Promise<SelectedDocument[]> => {
      if (input.capabilityTurnId !== undefined) return invoke('capability_conversation_sources', { id: input.capabilityTurnId })
      if (input.handoffId !== undefined) {
        signal.throwIfAborted()
        if (!window.__TAURI_INTERNALS__) throw new Error('Conversation handoff requires desktop Nooki')
        return invoke('conversation_handoff_sources', { request: { draftId: input.handoffId, snapshotId: input.snapshotId, documentIds: input.documentIds } })
      }
      if (window.__TAURI_INTERNALS__) return invoke('library_capture_sources', { id: input.snapshotId, ids: input.documentIds })
      const key = `workbench-source-snapshot:${input.snapshotId}`
      const saved = localStorage.getItem(key)
      if (saved) return JSON.parse(saved)
      const sources = await Promise.all(input.documentIds.map(async (id) => { const doc = await readLibraryDocument(id); return { reference: { kind: 'library-document' as const, documentId: id, title: doc.title, snapshotId: input.snapshotId, revision: doc.updatedAt }, documentDate: doc.documentDate, content: doc.content } }))
      localStorage.setItem(key, JSON.stringify(sources)); return sources
    })
    validateAttachments(input.uploads ?? [], documents.length)
    // Board sessions cannot read files with tools, so their captured source text travels inline.
    const context = libraryContext(documents, !input.boardTask) + folderAttachmentContext(input.folders ?? [])
    if (new TextEncoder().encode(context + input.message).length > 100_000) throw new Error('引用资料过长，请减少资料后重新发送 / Message and references exceed 100 KB')
    const edit = input.edit
    if (edit) await step('edit-history', async () => {
      signal.throwIfAborted()
      const { conversationClient } = await import('./conversation-client.ts')
      await conversationClient.revert(input.threadId, edit, executionId.split(':')[0])
      return true
    })
    return step('codex-turn', async (): Promise<ConversationResult> => {
      signal.throwIfAborted()
      if (!window.__TAURI_INTERNALS__) throw new Error('请在桌面 App 中连接 agent / Desktop Nooki and an installed agent are required')
      const result = await invoke<ConversationResult>('conversation_run', { request: { options: input.options, threadId: input.threadId, message: input.message, context, snapshotId: input.snapshotId, uploads: input.uploads ?? [], skills: input.skills ?? [], taskBoard: !!input.boardTask, requestId: executionId.split(':')[0], executionId } })
      return input.capabilityTurnId ? invoke('capability_conversation_result', { threadId: result.threadId, turnId: result.turnId }) : result
    })
  },
}
export const saveAnswer: TaskJob = {
  async run(value, { step, signal, executionId }) {
    const input = value as SaveAnswerInput
    if (!input.title.trim() || !input.content.trim() || !/^[a-z0-9-]+$/.test(input.messageId)) throw new Error('Invalid answer to save')
    let folderId: string | undefined
    if (input.destination) {
      const destination = input.destination
      const folders = (await libraryOrganization()).folders ?? []
      // Queued jobs may still carry the former topic/section destination.
      if ('section' in destination) {
        const sectionFolder = folders.find(folder => folder.id === `section-${destination.section.id}`)
        if (!sectionFolder && destination.section.id.startsWith('custom-')) throw new Error('文件夹已不存在 / Folder not found')
        folderId = sectionFolder?.id ?? (destination.topicId ? `topic-${destination.topicId}` : undefined)
      } else folderId = destination.folderId
      if (folderId && !folders.some(folder => folder.id === folderId)) throw new Error('文件夹已不存在 / Folder not found')
    }
    const publication: DocumentPublication = { key: input.messageId, title: input.title, content: input.content, documentDate: input.date, collectionKey: 'answers', collectionName: input.language === 'zh' ? '对话成果' : 'Conversation answers' }
    const published = await step('publish', async () => {
      signal.throwIfAborted()
      if (input.targetDocumentId) {
        if (!input.expectedRevision) throw new Error('Missing target revision')
        const current = await readLibraryDocument(input.targetDocumentId)
        // A lost publication acknowledgement can be retried without overwriting a later edit.
        if (current.title !== input.title || current.content !== input.content) {
          await changeLibrary({ kind: 'edit', id: current.id, title: input.title, content: input.content, expected: input.expectedRevision })
        }
        return { kind: 'library-document' as const, documentId: current.id, title: input.title }
      }
      if (window.__TAURI_INTERNALS__) await invoke('conversation_publish', { document: publication })
      else await publishCapabilityDocument(CONVERSATION_OWNER, input.language === 'zh' ? '对话' : 'Conversations', publication)
    })
    const reference = published ?? publicationReference(CONVERSATION_OWNER, publication)
    if (input.destination) await step('placement', async () => { await changeLibrary({ kind: 'move-documents', ids: [reference.documentId], folderId }) })
    if (input.threadId) await step('origin', async () => { await changeLibrary({ kind: 'origin', id: reference.documentId, origin: { threadId: input.threadId!, messageId: input.sourceMessageId ?? input.messageId } }) })
    await step('activity', async () => { signal.throwIfAborted(); await activityStore.write(CONVERSATION_OWNER, { type: 'conversation.saved', title: input.title, key: reference.documentId, target: reference }, executionId.split(':')[0]) })
    return reference
  },
}
export function resolveConversationJob(job: string) {
  if (!['respond', 'save-answer'].includes(job)) throw new Error('Platform conversation job not found')
  return { ownerKind: 'platform' as const, version: '1', definition: job === 'respond' ? respond : saveAnswer, scope: (input: unknown) => job === 'respond' ? (input as ConversationInput).threadId : (input as SaveAnswerInput).messageId }
}
