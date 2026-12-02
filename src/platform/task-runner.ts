import type { CapabilityTaskContext, TaskRecord } from '../../packages/capability-contract/src/index.ts'

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`
  return JSON.stringify(value) ?? 'null'
}

export type TaskContext = Pick<CapabilityTaskContext, 'signal' | 'step'> & { executionId: string; commandId?: string }
export type TaskJob = { run(input: unknown, context: TaskContext): Promise<unknown>; recover?(input: unknown, context: TaskContext): Promise<unknown> }
export type JobAdmission = { label: string; requestId: string }
export type JobStartOptions = { id: string; context: string; admission: JobAdmission }
export type TaskRunnerDependencies = {
  read(): Promise<TaskRecord[]>
  write(records: readonly TaskRecord[], admission?: JobAdmission): Promise<void>
  resolve(ownerId: string, job: string): { version: string; definition: TaskJob; ownerKind?: 'platform'; scope?(input: unknown): string }
  cancelInvocation(id: string): Promise<void | { pending: boolean }>
  prepareRetry?(id: string): Promise<void>
}

export function createTaskRunner(dependencies: TaskRunnerDependencies) {
  let records: readonly TaskRecord[] = []
  let initialized: Promise<void> | undefined
  let maintenance = false
  let persistence: Promise<unknown> = Promise.resolve()
  const listeners = new Set<() => void>()
  const executions = new Map<string, { controller: AbortController; done: Promise<void> }>()
  const pausedCapabilities = new Set<string>()

  const emit = () => listeners.forEach((listener) => listener())
  const commit = (change: (current: readonly TaskRecord[]) => readonly TaskRecord[], admission?: JobAdmission) => {
    const operation = persistence.then(async () => {
      const next = change(records)
      await dependencies.write(next, admission)
      records = next
      emit()
    })
    persistence = operation.catch(() => undefined)
    return operation
  }
  const initialize = () => initialized ??= (async () => {
    const recoveries: { record: TaskRecord; definition: TaskJob }[] = []
    records = (await dependencies.read()).map((record) => {
      if (!['running', 'interrupted'].includes(record.status)) return record
      try {
        const definition = resolve(record)
        if (definition.recover) {
          const next = { ...record, status: 'running' as const, error: null }
          recoveries.push({ record: next, definition })
          return next
        }
      } catch { /* Unavailable jobs remain interrupted until their owner is available. */ }
      return { ...record, status: 'interrupted' as const, error: 'Execution interrupted when Nooki closed' }
    })
    await dependencies.write(records)
    emit()
    for (const { record, definition } of recoveries) execute(record, definition, true)
  })()
  const find = (id: string) => {
    const record = records.find((item) => item.id === id)
    if (!record) throw new Error('Task not found')
    return record
  }
  const update = (id: string, patch: Partial<TaskRecord>, guard?: () => void) => commit((current) => {
    guard?.()
    return current.map((record) => record.id === id ? { ...record, ...patch, updatedAt: new Date().toISOString() } : record)
  })
  const resolve = (record: Pick<TaskRecord, 'capabilityId' | 'capabilityVersion' | 'job'>) => {
    if (maintenance) throw new Error('正在管理本地数据，请稍后重试 / Data maintenance in progress')
    if (pausedCapabilities.has(record.capabilityId)) throw new Error('Capability lifecycle change in progress')
    const resolved = dependencies.resolve(record.capabilityId, record.job)
    if (resolved.version !== record.capabilityVersion) throw new Error('Task belongs to a different capability version. Start a new task.')
    return resolved.definition
  }

  const execute = (record: TaskRecord, definition: TaskJob, recovering = false) => {
    const controller = new AbortController()
    const signal = controller.signal
    const assertActive = () => {
      signal.throwIfAborted()
      if (find(record.id).status !== 'running' || find(record.id).attempt !== record.attempt) throw new Error('Task execution is no longer active')
      resolve(record)
    }
    const done = (async () => {
      try {
        // Defer business execution until the execution handle is registered.
        await Promise.resolve()
        assertActive()
        let stepActive = false
        const operation = recovering ? definition.recover! : definition.run
        const result = await operation(structuredClone(record.input), {
          executionId: `${record.id}:${record.attempt}`, commandId: record.commandId,
          signal,
          async step<T>(key: string, operation: () => Promise<T>): Promise<T> {
            assertActive()
            if (!/^[a-z0-9-]+$/.test(key) || stepActive) throw new Error('Task steps require stable keys and sequential execution')
            const checkpoints = find(record.id).checkpoints
            if (Object.hasOwn(checkpoints, key)) return structuredClone(checkpoints[key]) as T
            stepActive = true
            try {
              await update(record.id, { stage: key }, assertActive)
              assertActive()
              const value = await operation()
              assertActive()
              await update(record.id, { checkpoints: { ...find(record.id).checkpoints, [key]: structuredClone(value ?? null) } }, assertActive)
              assertActive()
              return value
            } finally {
              stepActive = false
            }
          },
        })
        assertActive()
        await update(record.id, { status: 'completed', result: result ?? null, error: null }, assertActive)
      } catch (error) {
        if (!signal.aborted && find(record.id).status === 'running' && find(record.id).attempt === record.attempt) {
          const message = error instanceof Error ? error.message : String(error)
          try {
            await update(record.id, { status: 'failed', error: message }, () => signal.throwIfAborted())
          } catch {
            if (signal.aborted) return
            // Keep a visible failure if the disk is unavailable; the persisted
            // running record becomes interrupted on the next app start.
            records = records.map((item) => item.id === record.id ? { ...item, status: 'failed', error: `Could not persist task: ${message}` } : item)
            emit()
          }
        }
      } finally {
        if (executions.get(record.id)?.controller === controller) executions.delete(record.id)
      }
    })()
    executions.set(record.id, { controller, done })
  }

  const cancel = async (id: string, expectedAttempt?: number) => {
    await initialize()
    const record = find(id)
    if (expectedAttempt !== undefined && record.attempt !== expectedAttempt) throw new Error('Task attempt changed')
    if (record.status !== 'running') return
    executions.get(id)?.controller.abort()
    // Cancel the native invocation before returning; a late invocation with
    // the same attempt id is rejected by the native cancellation token.
    const cancellation = await dependencies.cancelInvocation(`${id}:${record.attempt}`)
    await commit((current) => current.map((item) => item.id === id && item.attempt === record.attempt && item.status === 'running' ? { ...item, status: 'cancelled', error: cancellation?.pending ? 'Agent cancellation is pending confirmation; retry is unavailable until reconciled' : null, updatedAt: new Date().toISOString() } : item))
  }

  const restart = async (id: string, reconnect: boolean, expectedAttempt?: number, admission?: JobAdmission) => {
    await initialize()
    const record = find(id)
    if (expectedAttempt !== undefined && record.attempt !== expectedAttempt) {
      if (record.attempt === expectedAttempt + 1) return
      throw new Error('Task attempt changed')
    }
    if (!['failed', 'interrupted', 'cancelled'].includes(record.status)) throw new Error('Only stopped tasks can be retried')
    await dependencies.prepareRetry?.(`${id}:${record.attempt}`)
    const definition = resolve(record)
    if (reconnect && !definition.recover) throw new Error('This job cannot reconnect to an existing execution')
    const next = { ...record, status: 'running' as const, attempt: record.attempt + 1, error: null }
    await commit((current) => {
      resolve(record)
      if (find(id).attempt !== record.attempt || !['failed', 'interrupted', 'cancelled'].includes(find(id).status)) throw new Error('Task attempt changed')
      if (current.some((item) => item.capabilityId === record.capabilityId && item.job === record.job && item.scope === record.scope && item.status === 'running')) throw new Error('This job is already running')
      return current.map((item) => item.id === id ? next : item)
    }, admission)
    execute(next, definition, reconnect)
  }

  return {
    initialize,
    getSnapshot: () => records,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    async start(capabilityId: string, job: string, input: unknown, commandId?: string, options?: JobStartOptions) {
      await initialize()
      const resolved = dependencies.resolve(capabilityId, job)
      const now = new Date().toISOString()
      const record: TaskRecord = {
        id: options?.id ?? crypto.randomUUID(), ...(options && { packageContext: options.context }), capabilityId, capabilityVersion: resolved.version, job, ownerKind: resolved.ownerKind, scope: resolved.scope?.(input),
        ...(commandId && { commandId }), input: structuredClone(input), status: 'running', stage: null, attempt: 1,
        checkpoints: {}, result: null, error: null, createdAt: now, updatedAt: now,
      }
      const definition = resolve(record)
      let created = false
      await commit((current) => {
        resolve(record)
        const existing = current.find(item => item.id === record.id)
        if (existing) {
          if (existing.capabilityId !== capabilityId || existing.capabilityVersion !== record.capabilityVersion || existing.job !== job || existing.commandId !== commandId || existing.packageContext !== record.packageContext || canonical(existing.input) !== canonical(record.input)) throw new Error('Job request key was reused with different input')
          return current
        }
        if (current.some((item) => item.capabilityId === capabilityId && item.job === job && item.scope === record.scope && item.status === 'running')) throw new Error('This job is already running')
        created = true
        return [...current, record]
      }, options?.admission)
      if (created) execute(record, definition)
      return record.id
    },
    cancel,
    retry: (id: string, expectedAttempt?: number, admission?: JobAdmission) => restart(id, false, expectedAttempt, admission),
    reconnect: (id: string) => restart(id, true),
    async withCapabilityStopped<T>(capabilityId: string, action: () => Promise<T>): Promise<T> {
      await initialize()
      if (pausedCapabilities.has(capabilityId)) throw new Error('Capability lifecycle change in progress')
      pausedCapabilities.add(capabilityId)
      try {
        await persistence
        await Promise.all(records.filter((record) => record.capabilityId === capabilityId && record.status === 'running').map((record) => cancel(record.id)))
        return await action()
      } finally {
        pausedCapabilities.delete(capabilityId)
      }
    },
    async withMaintenance<T>(action: () => Promise<T>): Promise<T> {
      await initialize()
      if (maintenance) throw new Error('Data maintenance in progress')
      maintenance = true
      try {
        await persistence
        if (records.some((record) => record.status === 'running')) throw new Error('请先停止正在执行的任务 / Stop running tasks first')
        return await action()
      } finally { maintenance = false }
    },
    async settled(id: string) { await executions.get(id)?.done },
  }
}
