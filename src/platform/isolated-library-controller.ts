import { invoke } from '@tauri-apps/api/core'
import { libraryPicker } from './library-picker.ts'
import type { DocumentGrant, ArtifactGrant } from '../../packages/capability-contract/src/index.ts'

export type IsolatedLibraryReview = {
  kind?: 'document' | 'artifact'; mediaTypes?: string[] | null
  requestId: string; purpose: string; limit: number; name: string; capabilityId: string; version: string
}
// The native child is hidden before showing Host approval; package DOM cannot cover the picker.
export async function showIsolatedLibraryReview(label: string, review: IsolatedLibraryReview, signal: AbortSignal) {
  const { requestId, ...description } = review
  try {
    await invoke('isolated_page_visible', { label, visible: false })
    if (signal.aborted) return
    await libraryPicker.open({ ...description, selectionId: requestId, signal,
      confirm: ids => invoke<DocumentGrant | ArtifactGrant>('isolated_library_confirm', { label, requestId, ids }),
    })
  } finally {
    await invoke('isolated_library_dismiss', { label, requestId }).catch(() => {})
    if (!signal.aborted && !document.querySelector('dialog[open]')) await invoke('isolated_page_visible', { label, visible: true }).catch(() => {})
  }
}
