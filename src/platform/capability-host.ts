import { invoke } from '@tauri-apps/api/core'
import type { AiInvocationResult } from './agent-tools.ts'
import { useWorkbench } from './preferences.ts'
import type {
  ActivityEventInput,
  CapabilityEnvironment,
  CapabilityHost,
  CapabilityManifest,
  CapabilityPermission,
  CapabilityStorage,
  CodexDailySessionFiles,
  DocumentPublication,
  InstalledCapability,
} from '../../packages/capability-contract/src/index.ts'
import { activityStore } from './activity.ts'
import { listDocumentGrants, readSelectedDocument } from './document-grants.ts'
import { publicationReference } from '../../packages/capability-contract/src/references.ts'
import { publishCapabilityDocument } from './document-library.ts'
import { capabilityTasks } from './tasks.ts'
import { getRuntimeInstalledCapability, isLegacyCapabilityTransitioning } from './capability-runtime.ts'
import { createBoardClient } from './capability-board-host.ts'
import { createLibraryClient } from './capability-library-host.ts'
import { captureLibraryFocus } from './library-focus.ts'
import { libraryPicker } from './library-picker.ts'
import { createBoardSelectionClient } from './capability-board-selection.ts'
import { boardPicker } from './board-picker.ts'
import { createHandoffClient } from './capability-handoff.ts'
import { createDelegationClient } from './capability-delegation.ts'
import { delegationReview } from './delegation-review.ts'
import { handoffReview } from './handoff-review.ts'
import { createAgentClient } from './capability-agents.ts'
import { agentReview } from './agent-review.ts'

const hostDisposers = new WeakMap<CapabilityHost, () => Promise<void>>()
export async function releaseCapabilityHost(host: CapabilityHost): Promise<void> {
  // Cleanup has its own retained retry owner; it must not replace the job's business result/error.
  try { await hostDisposers.get(host)?.() }
  catch { console.warn('Capability board release pending; will retry before the next grant') }
}

export type {
  ActivityEventInput,
  CapabilityEntrypoint,
  CapabilityEnvironment,
  CapabilityHost,
  CapabilityLanguage,
  CapabilityManifest,
  CapabilityManifestTranslation,
  CapabilityPermission,
  CapabilityStorage,
  CapabilityTheme,
  CodexDailySessionFiles,
  CodexSessionTextFile,
  DocumentPublication,
  InstalledCapability,
} from '../../packages/capability-contract/src/index.ts'

function readEnvironment(): CapabilityEnvironment {
  const language = document.documentElement.lang.toLowerCase().startsWith('en') ? 'en' : 'zh'
  return Object.freeze({
    language,
    locale: language === 'en' ? 'en-US' : 'zh-CN',
    theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  })
}

function createEnvironment(): CapabilityHost['environment'] {
  let snapshot = readEnvironment()
  const listeners = new Set<() => void>()
  const observer = new MutationObserver(() => {
    const next = readEnvironment()
    if (next.language === snapshot.language && next.theme === snapshot.theme) return
    snapshot = next
    listeners.forEach((listener) => listener())
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-theme'] })

  return Object.freeze({
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  })
}

const capabilityEnvironment = createEnvironment()

function readStorage(key: string): string | null {
  return window.localStorage.getItem(key)
}

function writeStorage(key: string, value: string): void {
  // A successful save must be durable and available to backup/export.
  window.localStorage.setItem(key, value)
}

function createStorage(capabilityId: string, permissions: CapabilityPermission[] | undefined, assertActive: () => void): CapabilityStorage {
  const prefix = `personal-workbench:capability:${capabilityId}:`
  const assertPermission = () => {
    assertActive()
    if (permissions && !permissions.includes('storage')) throw new Error('能力未获得 storage 权限')
  }
  return Object.freeze({
    async get<T>(key: string) {
      assertPermission()
      const raw = readStorage(`${prefix}${key}`)
      if (raw === null) return null
      try {
        return JSON.parse(raw) as T
      } catch {
        return null
      }
    },
    async set<T>(key: string, value: T) {
      assertPermission()
      writeStorage(`${prefix}${key}`, JSON.stringify(value))
    },
    async remove(key: string) {
      assertPermission()
      window.localStorage.removeItem(`${prefix}${key}`)
    },
  })
}

export function createCapabilityHost(capabilityId: string, permissions?: CapabilityPermission[], capabilityName = capabilityId, execution?: { id: string; signal: AbortSignal }): CapabilityHost {
  if (!capabilityId.trim()) throw new Error('Capability ID is required')
  const version = getRuntimeInstalledCapability(capabilityId)?.manifest.version
  let closed = false
  const assertActive = () => {
    if (isLegacyCapabilityTransitioning(capabilityId)) throw Object.assign(new Error('Capability migration in progress'), { code: 'RESOURCE_BUSY' })
    if (closed) throw Object.assign(new Error('This Host invocation has ended'), { code: 'CANCELLED' })
    execution?.signal.throwIfAborted()
    const installed = getRuntimeInstalledCapability(capabilityId)
    if (!installed?.enabled || installed.manifest.version !== version) throw new Error('Capability is not installed or enabled at this version')
  }
  const client = createBoardClient({ id: capabilityId, version: version ?? '', permission: permissions?.includes('board.create') === true,
    attachPermission: permissions?.includes('board.attach-delivery') === true,
    desktop: !!window.__TAURI_INTERNALS__, assertActive, invoke })
  const library = createLibraryClient({ id: capabilityId, version: version ?? '', name: capabilityName, permission: permissions?.includes('documents.read-selected') === true,
    desktop: !!window.__TAURI_INTERNALS__, assertActive, invoke, open: libraryPicker.open, captureFocus: captureLibraryFocus, onDispose: () => { closed = true } })
  const selection = createBoardSelectionClient({ id: capabilityId, version: version ?? '', name: capabilityName, permission: permissions?.includes('board.attach-delivery') === true,
    desktop: !!window.__TAURI_INTERNALS__, assertActive, invoke, open: boardPicker.open, captureFocus: captureLibraryFocus, onDispose: () => { closed = true } })
  const delegation = createDelegationClient({id:capabilityId,version:version??'',name:capabilityName,permission:permissions?.includes('board.request-delegation')===true,
    desktop:!!window.__TAURI_INTERNALS__,assertActive,invoke,open:delegationReview.open,captureFocus:captureLibraryFocus,onDispose:()=>{closed=true}})
  const handoff = createHandoffClient({ id: capabilityId, version: version ?? '', name: capabilityName, permission: permissions?.includes('conversations.handoff') === true,
    desktop: !!window.__TAURI_INTERNALS__, assertActive, invoke, open: handoffReview.open, captureFocus: captureLibraryFocus, onDispose: () => { closed = true },
    onCommitted: id => window.dispatchEvent(new CustomEvent('workbench:open-handoff', { detail: id })) })
  const agent = createAgentClient({ id: capabilityId, version: version ?? '', name: capabilityName, permission: permissions?.includes('agents.run') === true,
    desktop: !!window.__TAURI_INTERNALS__, executionId: execution?.id, assertActive, invoke, open: agentReview.open, captureFocus: captureLibraryFocus, onDispose: () => { closed = true } })
  const dispose = async () => { closed = true; await Promise.all([client.dispose(), library.dispose(), selection.dispose(), delegation.dispose(), handoff.dispose(), agent.dispose()]) }
  const cancel = () => { void dispose().catch(() => console.warn('Capability invocation release failed')) }
  execution?.signal.addEventListener('abort', cancel, { once: true })
  const host: CapabilityHost = Object.freeze({
    conversations: { ...handoff.conversations,
      create: async () => { throw Object.assign(new Error('Conversation creation requires a format-2 package'), { code: 'UNSUPPORTED_SERVICE' }) },
      continue: async () => { throw Object.assign(new Error('Conversation continuation requires a format-2 package'), { code: 'UNSUPPORTED_SERVICE' }) },
      get: async () => { throw Object.assign(new Error('Conversation results require a format-2 package'), { code: 'UNSUPPORTED_SERVICE' }) },
      subscribe: (_id, _listener, onError) => { queueMicrotask(() => onError(Object.assign(new Error('Conversation results require a format-2 package'), { code: 'UNSUPPORTED_SERVICE' as const }))); return () => {} },
    },
    agents: agent.agents,
    library: library.library,
    board: Object.freeze({ ...client.board, ...selection.board, ...delegation.board }),
    environment: capabilityEnvironment,
    tasks: capabilityTasks(capabilityId),
    storage: createStorage(capabilityId, permissions, assertActive),
    documents: Object.freeze({
      async listGrants() { assertActive(); const grants = await listDocumentGrants(capabilityId); assertActive(); return grants },
      async readSelected(grantId: string, documentId: string) { assertActive(); const selected = await readSelectedDocument(capabilityId, grantId, documentId); assertActive(); return selected },
      open(reference: import('../../packages/capability-contract/src/index.ts').DocumentReference) {
        assertActive()
        window.dispatchEvent(new CustomEvent('workbench:open-document', { detail: reference }))
      },
      async publish(document: DocumentPublication): Promise<void> {
        assertActive()
        if (permissions && !permissions.includes('documents.publish')) {
          throw new Error('能力未获得 documents.publish 权限')
        }
        await publishCapabilityDocument(capabilityId, capabilityName, document)
        assertActive()
        if (document.activity) await activityStore.write(capabilityId, {
          ...document.activity, key: document.activity.key ?? publicationReference(capabilityId, document).documentId,
          target: publicationReference(capabilityId, document),
        }, execution?.id.split(':')[0])
      },
    }),
    activity: Object.freeze({
      async write(event: ActivityEventInput) {
        assertActive()
        if (!permissions?.includes('activity.write')) throw new Error('Capability requires activity.write')
        await activityStore.write(capabilityId, event, execution?.id.split(':')[0])
      },
    }),
    codex: Object.freeze({
      sessions: Object.freeze({
        async readTodayFiles() {
          assertActive()
          if (permissions && !permissions.includes('codex.sessions.read')) {
            throw new Error('能力未获得 codex.sessions.read 权限')
          }
          try {
            return await invoke<CodexDailySessionFiles>('capability_codex_sessions_read_daily_files', {
              request: { capabilityId },
            })
          } catch (error) {
            throw new Error(typeof error === 'string' ? error : '读取 Codex sessions 失败')
          }
        },
      }),
    }),
    ai: Object.freeze({
      async invoke(input: string) {
        assertActive()
        try {
          // The reason an invocation failed is written by the agent, so the host needs to know
          // which language to say it in.
          return await invoke<AiInvocationResult>('capability_ai_invoke', {
            request: { capabilityId, input, executionId: execution?.id },
            language: useWorkbench.getState().language,
          })
        } catch (error) {
          throw new Error(typeof error === 'string' ? error : '能力调用 AI 失败')
        }
      },
    }),
  })
  hostDisposers.set(host, async () => { execution?.signal.removeEventListener('abort', cancel); await dispose() })
  return host
}

export async function installCapability(manifest: CapabilityManifest): Promise<InstalledCapability> {
  return invoke<InstalledCapability>('install_capability', { manifest })
}

export async function updateCapability(manifest: CapabilityManifest): Promise<InstalledCapability> {
  return invoke<InstalledCapability>('update_capability', { manifest })
}

export async function listCapabilities(): Promise<InstalledCapability[]> {
  return invoke<InstalledCapability[]>('list_capabilities')
}

export async function setCapabilityEnabled(id: string, enabled: boolean): Promise<void> {
  await invoke('set_capability_enabled', { id, enabled })
}

export async function uninstallCapability(id: string): Promise<void> {
  await invoke('uninstall_capability', { id })
}
