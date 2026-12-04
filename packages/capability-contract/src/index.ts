import type { ComponentType } from 'react'

export type AiInvocationResult = {
  provider: string
  model: string
  output: string
}

export type CapabilityEntrypoint = 'page' | 'command' | 'job' | 'service'
export type CapabilityPermission = 'storage' | 'activity.read' | 'activity.write' | 'ai.invoke' | 'codex.sessions.read' | 'documents.publish' | 'documents.read-selected' | 'board.create' | 'board.read' | 'board.update' | 'board.attach-delivery' | 'conversations.handoff' | 'conversations.create' | 'conversations.continue' | 'agents.run' | 'board.request-delegation' | 'schedules.run' | 'services.run' | 'artifacts.publish' | 'artifacts.read-selected' | 'media.play-local'
export type CapabilityLanguage = 'zh' | 'en'
export type CapabilityTheme = 'light' | 'dark'

export type CapabilityEnvironment = Readonly<{
  language: CapabilityLanguage
  locale: 'zh-CN' | 'en-US'
  theme: CapabilityTheme
}>

export type CapabilityManifestTranslation = {
  name: string
  description?: string
}

export type CapabilityManifest = {
  id: string
  version: string
  name: string
  description?: string
  /** Built-in icon name; format-2 also accepts a declared assets/*.svg or *.png icon (Nooki 0.45.0+). */
  icon?: string
  locales?: Partial<Record<CapabilityLanguage, CapabilityManifestTranslation>>
  entrypoints: CapabilityEntrypoint[]
  permissions: CapabilityPermission[]
  minPlatformVersion: string
}

export type InstalledCapability = {
  manifest: CapabilityManifest
  enabled: boolean
  packageVersion?: string
  previousPackageVersion?: string
  archive?: { formatVersion: 2; manifest: ArchiveManifestV2; archiveSha256: string }
}

export type TaskStatus = 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted'
export type TaskRecord = Readonly<{
  // Missing ownerKind denotes a legacy Capability task. Existing wire names remain compatible.
  ownerKind?: 'platform'
  scope?: string
  /** Native installation/restore binding for page-started Jobs; not package supplied. */
  packageContext?: string
  /** Host-derived lineage and effect ceiling for a dependent Job attempt. */
  /** Host-issued execution policy stamp for this occurrence, not a package grant. */
  schedulePolicy?: string
  scheduleId?: string
  scheduledAt?: number
  parentExecutionId?: string
  executionEffect?: CapabilityCommandEffect
  id: string
  capabilityId: string
  capabilityVersion: string
  job: string
  commandId?: string
  input: unknown
  status: TaskStatus
  stage: string | null
  attempt: number
  checkpoints: Record<string, unknown>
  result: unknown
  error: string | null
  createdAt: string
  updatedAt: string
}>

export type CapabilityTasks = {
  getSnapshot(): readonly TaskRecord[]
  subscribe(listener: () => void): () => void
  start(job: string, input: unknown): Promise<string>
  cancel(id: string): Promise<void>
  retry(id: string): Promise<void>
}

export type CapabilityTaskContext = {
  host: Omit<CapabilityHost, 'tasks'>
  signal: AbortSignal
  // Completed steps are reused on retry. Side effects must be idempotent:
  // an app exit can occur between the side effect and checkpoint persistence.
  step<T>(key: string, operation: () => Promise<T>): Promise<T>
}

export type CapabilityJob = {
  run(input: unknown, context: CapabilityTaskContext): Promise<unknown>
}

export type CapabilityJsonSchema = Readonly<Record<string, unknown>>
export type CapabilityCommandEffect = 'read' | 'draft' | 'write' | 'external'
export type CapabilityCommandConfirmation = 'never' | 'when-needed' | 'always'

export type CapabilityCommandTranslation = {
  title: string
  description?: string
}

// Jobs are private execution units. Commands are the explicit, user-facing
// surface that conversations and other platform clients may discover.
export type CapabilityCommand = {
  job: string
  title: string
  description: string
  locales?: Partial<Record<CapabilityLanguage, CapabilityCommandTranslation>>
  inputSchema: CapabilityJsonSchema
  outputSchema?: CapabilityJsonSchema
  effect: CapabilityCommandEffect
  confirmation: CapabilityCommandConfirmation
  // Nooki supplies this turn's attached sources in input.conversationSources.
  // Agents cannot provide or select this reserved field.
  acceptsConversationSources?: boolean
}

export type ConversationCapabilitySource = Readonly<{
  kind: 'library' | 'upload'
  title: string
  content: string
  documentDate?: string
  reference?: DocumentReference
}>

export type ActivityEventInput = {
  type: string
  title: string
  key?: string
  target?: DocumentReference
  payload?: unknown
  sensitivity?: 'normal' | 'private'
}

export type CapabilityStorage = {
  get<T>(key: string): Promise<T | null>
  set<T>(key: string, value: T): Promise<void>
  remove(key: string): Promise<void>
}

export type CodexSessionTextFile = {
  name: string
  archived: boolean
  content: string
}

export type CodexDailySessionFiles = {
  date: string
  files: CodexSessionTextFile[]
}

// Snapshot identity is independent of the producing Capability's private storage.
// Future evidence can add a quote locator without changing the document identity.
export type DocumentReference = {
  kind: 'library-document'
  documentId: string
  title: string
  grantId?: string
  snapshotId?: string
  revision?: string
  locator?: { quote: string }
}

export type SelectedDocument = {
  reference: DocumentReference
  documentDate: string
  content: string
}

export type DocumentGrant = {
  id: string
  capabilityId: string
  capabilityVersion: string
  createdAt: string
  purpose?: string
  documents: Omit<SelectedDocument, 'content'>[]
}

export type ActivityEvent = ActivityEventInput & {
  id: string
  source: string
  occurredAt: string
  taskId?: string
}

export type DocumentPublication = {
  activity?: { type: string; title: string; key?: string }

  key: string
  title: string
  collectionKey: string
  collectionName: string
  documentDate: string
  content: string
}

export type HostErrorCode = 'INVALID_INPUT' | 'PERMISSION_DENIED' | 'UNSUPPORTED_SERVICE' | 'CONFLICT' | 'RESOURCE_LIMIT' | 'RESOURCE_BUSY' | 'RESOURCE_UNAVAILABLE' | 'OUTCOME_UNKNOWN' | 'CANCELLED'
export type HostServiceError = Error & { readonly code: HostErrorCode }
export type LibrarySelectionRequest = {
  purpose: string
  /** Isolated hosts select one kind per request; legacy hosts support documents only. */
  kinds: ('document' | 'artifact')[]
  /** Exact MIME filters; document snapshots use text/markdown. */
  mediaTypes?: string[]
  limit?: number
}
export type LibrarySelectionResult = { status: 'dismissed' } | { status: 'selected'; grant: DocumentGrant }
export type IdempotencyOptions = { idempotencyKey: string }
/** Native-assigned opaque revision; compare for equality, never infer an edit count. */
/** Propose a todo created by this package or included in a current Host task selection.
 * sourceRunId identifies completed package work being handed off; live runs cannot transfer. */
export type BoardDelegationInput = { item: BoardItemReference; grantId?: string; sourceRunId?: string }
export type BoardDelegationReceipt = { receiptId: string; taskId: string; engine: 'codex' }
export type BoardDelegationResult = { status: 'dismissed' } | { status: 'delegated'; receipt: BoardDelegationReceipt }
export type BoardItemReference = { id: string; revision: number }
export type BoardOperation = 'attachDelivery' | 'read' | 'update'
export type IsolatedBoardSelectionRequest = { purpose: string; operations: BoardOperation[]; limit?: number }
/** Only task summary content. Shared source documents and execution history require separate APIs. */
export type BoardTaskSnapshot = BoardItemReference & { title: string; description: string; status: string; archived: boolean; editable: boolean; grantId?: string }
export type BoardUpdateInput = { item: BoardItemReference; grantId?: string; patch: { title?: string; description?: string } }
export type BoardSelectionRequest = { purpose: string; operations: ['attachDelivery']; limit?: number }
/** Grant metadata only. Access covers the listed operations at exact revisions, never execution or acceptance. */
export type BoardGrant = {
  id: string
  capabilityId: string
  capabilityVersion: string
  createdAt: string
  purpose: string
  operations: BoardOperation[]
  items: (BoardItemReference & { title: string })[]
}
export type BoardSelectionResult = { status: 'dismissed' } | { status: 'selected'; grant: BoardGrant }
export type BoardDeliveryDocumentReference = Omit<DocumentReference, 'snapshotId' | 'locator'>
export type BoardAttachDeliveryInput = {
  grantId: string
  item: BoardItemReference
  title: string
  /** Own published documents or exact references from an active document selection; at most 50. */
  documents: BoardDeliveryDocumentReference[]
}
export type BoardAttachmentResult = { item: BoardItemReference; deliveryId: string }
export type BoardCreateInput = {
  title: string
  description?: string
  /** Nooki 0.6.0+: unchanged references from this package's active document selection (at most 50).
   * New creation requires current read-selected authority; exact committed replay does not reread sources.
   * Task/conversation snapshot IDs and locators are not accepted as creation inputs. */
  sources?: DocumentReference[]
}

/** Weekly wall-clock schedule. Initial policy: skip missed runs and produce drafts only. */
export type CapabilityScheduleInput = {
  title: string; job: string; input: unknown; timezone: string; weekday: number; hour: number; minute: number
  missedRun: 'skip'; sourcePolicy: 'selected-snapshots'; effect: 'draft'; agent?: AgentStartInput
}
export type CapabilitySchedule = Readonly<{
  id: string; capabilityId: string; version: string; input: CapabilityScheduleInput
  status: 'active' | 'paused' | 'needs-review' | 'removed'; nextAt: number; reason: string | null
  last: { at: number; taskId: string; state: 'pending' | 'admitted' | 'missed' | 'failed' } | null
}>
export type CapabilityScheduleResult = { status: 'dismissed' } | { status: 'scheduled'; schedule: CapabilitySchedule }
export type CapabilitySchedules = {
  create(input: CapabilityScheduleInput, options: IdempotencyOptions): Promise<CapabilityScheduleResult>
  list(): Promise<readonly CapabilitySchedule[]>
  get(id: string): Promise<CapabilitySchedule>
  pause(id: string): Promise<CapabilitySchedule>
  /** Re-review current version/sources/policy; never implicitly catch up. */
  resume(id: string): Promise<CapabilityScheduleResult>
  remove(id: string): Promise<CapabilitySchedule>
}

/** Format 2, Nooki 0.41+: ordered snapshot delivery, not a complete event log. */
export type SnapshotObservation = Readonly<{
  /** Opaque, persistable resume position; grants no authority. */
  cursor: string
  /** Delivery order along this saved cursor, not a global execution sequence. */
  sequence: number
  /** Initial/reconnected delivery is a fresh snapshot; intermediate history is unavailable. */
  reset: boolean
}>
export type SnapshotSubscription<T> = (
  id: string,
  listener: (snapshot: T, observation: SnapshotObservation) => void | Promise<void>,
  onError: (error: Error & { code?: string }) => void,
  options?: { after?: string },
) => () => void

export type ConversationReference = Readonly<{ kind: 'conversation'; id: string; title?: string }>
export type ConversationContinueInput = { target: Pick<ConversationReference, 'kind' | 'id'>; message: string; sources?: DocumentReference[] }
export type ConversationRunSnapshot = Readonly<{
  /** Content revision, available on Nooki 0.41+. */
  revision?: string
  id: string; target: ConversationReference; status: 'queued' | 'running' | 'completed' | 'failed' | 'interrupted' | 'cancelled'; updatedAt: string
  result: { threadId: string; turnId: string; text: string } | null; error: string | null
}>
export type ConversationContinueResult = { status: 'dismissed' } | { status: 'started'; run: ConversationRunSnapshot }
export type ConversationHandoffInput = { title: string; text: string; sources?: DocumentReference[] }
export type ConversationHandoffTarget = { kind: 'new' } | { kind: 'conversation'; id: string }
export type ConversationHandoffReceipt = { draftId: string; target: ConversationHandoffTarget }
export type ConversationHandoffResult = { status: 'dismissed' } | { status: 'handedOff'; receipt: ConversationHandoffReceipt }

/** Selected snapshots only; execution policy and credentials belong to Nooki. */
export type AgentStartInput = {
  agentId: 'codex'
  instructions: string
  sources?: DocumentReference[]
  outputSchema?: CapabilityJsonSchema
}
export type AgentResultData = null | boolean | number | string | readonly AgentResultData[] | {readonly [key: string]: AgentResultData}
export type AgentRunSnapshot = Readonly<{
  /** Public content revision, available on Nooki 0.41+. */
  revision?: string
  id: string
  agentId: 'codex'
  status: 'approved' | 'running' | 'unknown' | 'completed' | 'failed' | 'cancelled'
  /** Restored history is readable but cannot authorize execution or cancellation. */
  restored: boolean
  /** Local cancellation is durable; status still describes the observed native outcome. */
  cancellationRequested: boolean
  /** Public assistant progress only. Questions are answered in the Nooki Host UI. */
  progress?: Readonly<{ text: string; awaitingInput: boolean }>
  /** Present only for a terminal invalid/oversized result. It does not authorize retry. */
  error?: Readonly<{ code: 'INVALID_RESULT'; message: string }>
  /** data is present only after the Host validates the exact approved outputSchema. */
  result: Readonly<{ text: string; data?: AgentResultData }> | null
}>
export type AgentStartResult = { status: 'dismissed' } | { status: 'started'; run: AgentRunSnapshot }
export type AvailableAgent = Readonly<{ id: 'codex'; name: string }>

export type CapabilityHost = {
  agents: {
    /** Returns only adapters ready for this invocation. An empty list is not a successful run. */
    listAvailable(): Promise<readonly AvailableAgent[]>
    /** Requires Host review. Retain the exact key/input; an uncertain reply never authorizes replay. */
    start(input: AgentStartInput, options: IdempotencyOptions): Promise<AgentStartResult>
    get(id: string): Promise<AgentRunSnapshot>
    /** Serial fresh snapshots, including an initial read. Unsubscribe never cancels execution. */
    subscribe(id: string, listener: (run: AgentRunSnapshot) => void, onError: (error: HostServiceError) => void): () => void
    /** Returns observed state; running/unknown means interruption is not yet confirmed. */
    cancel(id: string): Promise<AgentRunSnapshot>
  }

  conversations: {
    /** Format 2, Nooki 0.39+: creates an empty Codex chat; never sends a message. */
    create(input: { title: string }, options: IdempotencyOptions): Promise<ConversationReference>
    /** Host confirmation delegates this message as independent user-owned chat work. */
    continue(input: ConversationContinueInput, options: IdempotencyOptions): Promise<ConversationContinueResult>
    /** Only this package's approved turn, never the conversation's other history. */
    get(id: string): Promise<ConversationRunSnapshot>
    subscribe(id: string, listener: (run: ConversationRunSnapshot) => void, onError: (error: HostServiceError) => void): () => void
    /** Nooki 0.11.0+: user-reviewed draft offer. Never sends a turn. Retry unchanged on uncertainty. */
    handoff(input: ConversationHandoffInput, options: IdempotencyOptions): Promise<ConversationHandoffResult>
  }
  library: {
    requestSelection(request: LibrarySelectionRequest): Promise<LibrarySelectionResult>
  }
  board: {
    /** Opens Host review; only explicit confirmation queues independent user-owned Codex work. */
    requestDelegation(input: BoardDelegationInput, options: IdempotencyOptions): Promise<BoardDelegationResult>
    /** Nooki 0.8.0+: approve exact task revisions for attaching a delivery. */
    requestSelection(request: BoardSelectionRequest): Promise<BoardSelectionResult>
    /** Nooki 0.9.0+: retain documents on the exact approved task version without accepting/executing. */
    attachDelivery(input: BoardAttachDeliveryInput, options: IdempotencyOptions): Promise<BoardAttachmentResult>
    /** Creates a draft item, never delegates work. Retry an uncertain outcome with the same key/input. */
    create(input: BoardCreateInput, options: IdempotencyOptions): Promise<BoardItemReference>
  }
  tasks: CapabilityTasks
  environment: {
    getSnapshot(): CapabilityEnvironment
    subscribe(listener: () => void): () => void
  }
  ai: {
    invoke(input: string): Promise<AiInvocationResult>
  }
  codex: {
    sessions: {
      readTodayFiles(): Promise<CodexDailySessionFiles>
    }
  }
  storage: CapabilityStorage
  documents: {
    publish(document: DocumentPublication): Promise<void>
    listGrants(): Promise<DocumentGrant[]>
    readSelected(grantId: string, documentId: string): Promise<SelectedDocument>
    open(reference: DocumentReference): void
  }
  activity: {
    write(event: ActivityEventInput): Promise<void>
  }
}

export type CapabilityPageProps = {
  host: CapabilityHost
}

export type CapabilityModule = {
  manifest: CapabilityManifest
  Page: ComponentType<CapabilityPageProps>
  jobs?: Record<string, CapabilityJob>
  commands?: Record<string, CapabilityCommand>
}

/** Static archive format 2. This declaration is inspectable without importing any executable. */
export type ArchiveEntry = { entry: string; inputSchema: Record<string, unknown>; outputSchema?: Record<string, unknown> }
export type ArchiveManifestV2 = Pick<CapabilityManifest, 'id' | 'name' | 'description' | 'locales' | 'version' | 'permissions' | 'minPlatformVersion' | 'icon'> & {
  formatVersion: 2
  hostApi: string
  dataVersion: number
  migrations?: Record<string, { entry: string }>
  /** Explicit conversion from an installed external v1 package. Migration receives fromVersion: 0. */
  legacyMigration?: { fromVersion: string; entry: string }
  requiredServices: string[]
  optionalServices: string[]
  entries: {
    pages?: Record<string, { entry: string; styles?: string; parametersSchema?: Record<string, unknown>; resourceKinds?: ('document' | 'artifact')[] }>
    commands?: Record<string, ArchiveEntry & { title: string; description: string; effect: 'read' | 'draft' | 'write' | 'external'; confirmation: 'never' | 'when-needed' | 'always' } & ({ execution: 'immediate'; job?: never } | { execution: 'job'; job: string })>
    jobs?: Record<string, ArchiveEntry>
    services?: Record<string, ArchiveEntry & { controlSchema?: Record<string, unknown> }>
  }
  assets: Record<string, string>
}

export type CapabilityMigration = (context: Readonly<{ storage: CapabilityStorage; fromVersion: number; toVersion: number }>) => void | Promise<void>

/** Services currently available inside the independent format-2 view. */
export type CapabilityServiceSnapshot = Readonly<{
  id: string; service: string; capabilityId: string; capabilityVersion: string; name: string
  status: 'starting' | 'running' | 'stopped' | 'failed' | 'interrupted'
  revision: number; state: unknown; error: string | null
}>
export type CapabilityServices = {
  start(service: string, input: unknown, options: IdempotencyOptions): Promise<{ status: 'dismissed' } | { status: 'started'; service: CapabilityServiceSnapshot }>
  get(id: string): Promise<CapabilityServiceSnapshot>
  list(): Promise<readonly CapabilityServiceSnapshot[]>
  stop(id: string): Promise<CapabilityServiceSnapshot>
  control(id: string, input: unknown): Promise<void>
  subscribe: SnapshotSubscription<CapabilityServiceSnapshot>
}
export type IsolatedService = {
  control?(input: unknown, context: { host: IsolatedCapabilityHost; signal: AbortSignal; report(state: unknown): Promise<void> }): void | Promise<void>
  start(input: unknown, context: { host: IsolatedCapabilityHost; signal: AbortSignal; report(state: unknown): Promise<void> }): void | Promise<void>
}
export type ArtifactReference = Readonly<{ kind: 'artifact'; artifactId: string; revision: string; title: string }>
export type PageResource = ArtifactReference | Readonly<{ kind: 'library-document'; documentId: string; revision: string; title: string }>
export type CapabilityPageTarget = { capabilityId: string; page: string; parameters?: Record<string, unknown>; resource?: PageResource }
export type ArtifactEditor = { page: string; parameters?: Record<string, unknown> }
export type ArtifactMetadata = { reference: ArtifactReference; title: string; fileName: string; mediaType: string; bytes: number; sha256: string; editor?: ArtifactEditor; producer: string; createdAt: string }
export type ArtifactGrant = { id: string; capabilityId: string; capabilityVersion: string; purpose: string; createdAt: string; artifacts: ArtifactMetadata[] }
export type IsolatedLibrarySelectionResult = { status: 'dismissed' } | { status: 'selected'; grant: DocumentGrant | ArtifactGrant }
export type ArtifactPublication = { title: string; fileName: string; mediaType: string; editor?: ArtifactEditor }
export type CapabilityArtifacts = {
  /** Read only a revision explicitly selected for this installation. A reference alone is insufficient. */
  listGrants(): Promise<Pick<ArtifactGrant, 'id' | 'artifacts'>[]>
  readSelected(grantId: string, reference: ArtifactReference, options?: { signal?: AbortSignal }): Promise<{ artifact: ArtifactMetadata; bytes: Uint8Array }>
  /** Retain complete bytes in the Host Library. Unknown replies must not create a new key. */
  publish(input: ArtifactPublication, bytes: Uint8Array, options: IdempotencyOptions & { signal?: AbortSignal }): Promise<ArtifactReference>
}
export type LocalAudio = Readonly<{ handle: string; title: string; mediaType: string; bytes: number }>
export type CapabilityMedia = {
  selectAudio(input: { purpose: string }): Promise<{ status: 'dismissed' } | { status: 'selected'; audio: LocalAudio }>
  describe(handle: string): Promise<LocalAudio>
  open(handle: string): Promise<{ url: string; audio: LocalAudio }>
  release(handle: string): Promise<void>
}
export type IsolatedCapabilityHost = Pick<CapabilityHost, 'environment' | 'storage'> & {
  agents: Omit<CapabilityHost['agents'], 'subscribe'> & { subscribe: SnapshotSubscription<AgentRunSnapshot> }
  conversations: Omit<CapabilityHost['conversations'], 'subscribe'> & { subscribe: SnapshotSubscription<ConversationRunSnapshot> }
  schedules: CapabilitySchedules
  /** Pages manage package Jobs. Finite Jobs manage dependent children with inherited authority. */
  jobs: {
    start(job: string, input: unknown, options: IdempotencyOptions): Promise<PackageJob>
    get(id: string): Promise<PackageJob>
    list(query?: { limit?: number; after?: string }): Promise<{ items: PackageJob[]; nextCursor: string | null }>
    cancel(id: string, attempt: number): Promise<PackageJob>
    /** Exact retry of the observed attempt; a lost reply cannot create an additional attempt. */
    retry(id: string, attempt: number): Promise<PackageJob>
    subscribe: SnapshotSubscription<PackageJob>
  }
  board: Omit<CapabilityHost['board'], 'requestSelection'> & {
    requestSelection(request: IsolatedBoardSelectionRequest): Promise<BoardSelectionResult>
    list(query?: { limit?: number; after?: string }): Promise<{ items: BoardTaskSnapshot[]; nextCursor: string | null }>
    get(target: { item: BoardItemReference; grantId?: string }): Promise<BoardTaskSnapshot>
    update(input: BoardUpdateInput, options: IdempotencyOptions): Promise<BoardItemReference>
  }
  activity: { write(event: ActivityEventInput): Promise<void>; list(query?: { limit?: number; before?: string }): Promise<{ events: ActivityEvent[]; nextCursor: string | null }> }
  media: CapabilityMedia
  library: {
    requestSelection(request: LibrarySelectionRequest & { kinds: ['document'] }): Promise<LibrarySelectionResult>
    requestSelection(request: LibrarySelectionRequest & { kinds: ['artifact'] }): Promise<{ status: 'dismissed' } | { status: 'selected'; grant: ArtifactGrant }>
    requestSelection(request: LibrarySelectionRequest): Promise<IsolatedLibrarySelectionResult>
  }
  page: { setLeaveHandler(handler: { inspect(): { dirty: boolean; title: string } | Promise<{ dirty: boolean; title: string }>; save(): Promise<void>; discard(): Promise<void> }): Promise<void> }
  navigation: { openCapability(target: CapabilityPageTarget): Promise<{ status: 'opened' | 'dismissed' | 'unavailable' }> }
  artifacts: CapabilityArtifacts
  services: CapabilityServices
  documents: Pick<CapabilityHost['documents'], 'readSelected' | 'listGrants'> & {
    /** Bundle-relative raster images replace {{asset:name}} before the complete document is retained. */
    publish(document: DocumentPublication & { dependencies?: Record<string, string> }): Promise<void>
    open(reference: DocumentReference): Promise<void>
  }
}
export type PackageJob = Pick<TaskRecord, 'id' | 'job' | 'capabilityVersion' | 'parentExecutionId' | 'input' | 'status' | 'stage' | 'attempt' | 'result' | 'error' | 'createdAt' | 'updatedAt'> & { controllable: boolean; revision?: string }
export type IsolatedPage = {
  mount(context: { root: HTMLElement; host: IsolatedCapabilityHost; parameters: Record<string, unknown>; contextKey: string; resources: { artifactGrant?: ArtifactGrant; documentGrant?: DocumentGrant } }): void | Promise<void>
}

/** Format-2 immediate commands are limited to 30 seconds and 32 KiB JSON input/output. */
export type IsolatedCommand = {
  run(input: unknown, context: { host: IsolatedCapabilityHost; signal: AbortSignal }): unknown | Promise<unknown>
}
/** Finite Jobs run independently of pages. Cancellation terminates the native runtime. */
export type IsolatedJob = {
  run(input: unknown, context: { host: IsolatedCapabilityHost; executionId: string; signal: AbortSignal; step<T>(key: string, operation: () => Promise<T>): Promise<T> }): Promise<unknown>
}
