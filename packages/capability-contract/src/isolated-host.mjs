// Runs inside a format-2 view. Identity comes from its native receiver, never this request body.
const encoder = new TextEncoder(), decoder = new TextDecoder('utf-8', { fatal: true })
const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
const unhex = value => Uint8Array.from(value.match(/../g) ?? [], byte => parseInt(byte, 16))
async function request(method, input) {
  const body = JSON.stringify({ method, input })
  if (encoder.encode(body).length > 65536) throw new Error('RESOURCE_LIMIT: request exceeds 64 KiB')
  for (let attempt = 0; ; attempt++) {
    const response = await fetch('nooki://localhost/rpc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
    const result = await response.json()
    // A native admission refusal occurs before dispatch. Unknown transport outcomes are not replayed.
    if (response.status === 429 && attempt < 3) { await new Promise(resolve => setTimeout(resolve, 1000)); continue }
    if (!response.ok || result.error) throw Object.assign(new Error(result.error?.message ?? 'Host request failed'), { code: result.error?.code })
    return result.value
  }
}
// Read-only observation: the transport retains snapshots, not an event history.
function subscribeSnapshot(kind, id, get, terminal, listener, onError, options = {}) {
  const invalid = message => Object.assign(new Error(message), { code: 'INVALID_INPUT' })
  if (typeof id !== 'string' || !id || id.length > 256 || typeof listener !== 'function' || typeof onError !== 'function') throw invalid('Invalid subscription')
  let sequence = 0
  if (options.after !== undefined) {
    let cursor
    try { if (typeof options.after !== 'string' || options.after.length > 2048) throw 0; cursor = JSON.parse(decodeURIComponent(options.after)) } catch { throw invalid('Invalid observation cursor') }
    if (!Array.isArray(cursor) || cursor.length !== 5 || cursor[0] !== 1 || cursor[1] !== kind || cursor[2] !== id || !Number.isSafeInteger(cursor[3]) || cursor[3] < 0 || cursor[3] >= Number.MAX_SAFE_INTEGER - 1 || typeof cursor[4] !== 'string') throw invalid('Observation cursor belongs to another stream or is invalid')
    sequence = cursor[3]
  }
  let stopped = false, timer, previous, reset = true, failures = 0
  const stop = () => { stopped = true; clearTimeout(timer) }
  const notifyError = error => { try { onError(error) } catch { stop() } }
  const read = async () => {
    let value
    try {
      value = await get(id)
      if (stopped) return
      if (value.id !== id || !['string', 'number'].includes(typeof value.revision)) throw Object.assign(new Error('Host snapshot revision is unavailable; Nooki 0.41 or later is required'), { code: 'INCOMPATIBLE_VERSION' })
    } catch (error) {
      if (stopped) return
      if (['INVALID_INPUT', 'PERMISSION_DENIED', 'CANCELLED', 'UNSUPPORTED_SERVICE', 'INCOMPATIBLE_VERSION', 'RESOURCE_LIMIT', 'CONFLICT'].includes(error.code)) stop()
      else { reset = true; timer = setTimeout(read, Math.min(1000 * 2 ** failures++, 8000)) }
      notifyError(error); return
    }
    failures = 0
    const revision = String(value.revision)
    if (reset || revision !== previous) {
      const event = Object.freeze({ cursor: encodeURIComponent(JSON.stringify([1, kind, id, ++sequence, revision])), sequence, reset })
      try { await listener(value, event) } catch (error) { stop(); notifyError(error); return }
      previous = revision; reset = false
    }
    if (stopped) return
    if (terminal(value)) stop(); else timer = setTimeout(read, 1000)
  }
  void read(); return stop
}
/** @returns {Promise<import('./index').IsolatedCapabilityHost & {runtime: {ready():Promise<void>,fault(message:string):Promise<void>}}>} */
export async function createIsolatedHost(call = request) {
  let snapshot = Object.freeze(await call('environment.get')), timer, busy = false, writes = Promise.resolve()
  const listeners = new Set()
  const environment = Object.freeze({
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      timer ??= setInterval(async () => {
        if (busy) return
        busy = true
        try {
          const next = await call('environment.get')
          if (next.language !== snapshot.language || next.theme !== snapshot.theme) { snapshot = Object.freeze(next); for (const listener of listeners) listener() }
        } catch { /* A stopped runtime has no authority; the Host owns its fault/stop surface. */ }
        finally { busy = false }
      }, 500)
      return () => { listeners.delete(listener); if (!listeners.size) { clearInterval(timer); timer = undefined } }
    },
  })
  const storage = Object.freeze({
    async get(key) {
      const first = await call('storage.read', { key, offset: 0 })
      if (first === null) return null
      const bytes = new Uint8Array(first.bytes)
      let part = first, offset = 0
      do {
        const chunk = unhex(part.hex)
        if (!chunk.length || offset + chunk.length > bytes.length) throw new Error('INVALID_RESULT: incomplete stored value')
        bytes.set(chunk, offset); offset += chunk.length
        if (offset < bytes.length) part = await call('storage.read', { key, offset, digest: first.digest })
      } while (offset < bytes.length)
      return JSON.parse(decoder.decode(bytes))
    },
    set(key, value) {
      const serialized = JSON.stringify(value)
      if (serialized === undefined) return Promise.reject(new Error('INVALID_INPUT: value must be JSON'))
      const bytes = encoder.encode(serialized)
      if (bytes.length > 262144) return Promise.reject(new Error('RESOURCE_LIMIT: value exceeds 256 KiB'))
      const operation = writes.then(async () => {
        await call('storage.begin', { key, bytes: bytes.length })
        try {
          for (let offset = 0; offset < bytes.length; offset += 16384) await call('storage.chunk', { offset, hex: hex(bytes.subarray(offset, offset + 16384)) })
          await call('storage.commit')
        } catch (error) { await call('storage.abort').catch(() => {}); throw error }
      })
      writes = operation.catch(() => {})
      return operation
    },
    async remove(key) { await writes; await call('storage.remove', { key }) },
  })
  const readChunks = async (method, input, size, binary = false, check = () => {}) => {
    if (!Number.isInteger(size) || size < 0 || size > 16777216) throw new Error('INVALID_RESULT: transfer size')
    const bytes = new Uint8Array(size)
    for (let offset = 0; offset < size;) {
      check()
      const part = await call(method, { ...input, offset }), chunk = unhex(part.hex)
      if (!chunk.length || offset + chunk.length > size) throw new Error('INVALID_RESULT: incomplete document transfer')
      bytes.set(chunk, offset); offset += chunk.length
    }
    check(); return binary ? bytes : decoder.decode(bytes)
  }
  let selecting = false, reads = Promise.resolve(), publications = Promise.resolve()
  const library = Object.freeze({
    async requestSelection(input) {
      if (selecting) throw Object.assign(new Error('A Library selection is already pending'), { code: 'RESOURCE_BUSY' })
      selecting = true
      try {
        const { requestId } = await call('library.begin', input)
        for (;;) {
          const result = await call('library.result', { requestId })
          if (result.status === 'dismissed') return Object.freeze({ status: 'dismissed' })
          if (result.status === 'selected') return Object.freeze({ status: 'selected', grant: JSON.parse(await readChunks('library.resultChunk', { requestId }, result.bytes)) })
          if (result.status !== 'pending') throw new Error('INVALID_RESULT: selection state')
          await new Promise(resolve => setTimeout(resolve, 500))
        }
      } finally { selecting = false }
    },
  })
  const documents = Object.freeze({
    listGrants: () => service('documents.listGrants'),
    readSelected(grantId, documentId) {
      const operation = reads.then(async () => {
        const { transfer, ...source } = await call('documents.read', { grantId, documentId })
        try { return Object.freeze({ ...source, content: await readChunks('documents.readChunk', { id: transfer.id }, transfer.bytes) }) }
        finally { await call('documents.readClose', { id: transfer.id }).catch(() => {}) }
      })
      reads = operation.catch(() => {})
      return operation
    },
    publish(document) {
      const { content, ...metadata } = JSON.parse(JSON.stringify(document))
      if (typeof content !== 'string') return Promise.reject(new Error('INVALID_INPUT: publication content'))
      const bytes = encoder.encode(content)
      if (bytes.length > 2000000) return Promise.reject(new Error('RESOURCE_LIMIT: publication exceeds 2 MB'))
      const operation = publications.then(async () => {
        await call('documents.publishBegin', { ...metadata, bytes: bytes.length })
        try {
          for (let offset = 0; offset < bytes.length; offset += 16384) await call('documents.publishChunk', { offset, hex: hex(bytes.subarray(offset, offset + 16384)) })
          await call('documents.publishCommit')
        } catch (error) { await call('documents.publishAbort').catch(() => {}); throw error }
      })
      publications = operation.catch(() => {})
      return operation
    },
    async open(reference) { await call('documents.open', reference) },
  })
  const freeze = value => {
    if (value && typeof value === 'object') { for (const item of Object.values(value)) freeze(item); Object.freeze(value) }
    return value
  }
  let serviceTransfers = Promise.resolve(), reviewing = false
  const service = (method, input = {}) => {
    // Capture at invocation, before a queued request can be changed by its caller.
    const frozen = JSON.parse(JSON.stringify(input))
    const operation = serviceTransfers.then(async () => {
      const transfer = await call(method, frozen)
      try { return freeze(JSON.parse(await readChunks('services.read', { id: transfer.id }, transfer.bytes))) }
      finally { await call('services.close', { id: transfer.id }).catch(() => {}) }
    })
    serviceTransfers = operation.catch(() => {})
    return operation
  }
  const keyed = (input, options) => {
    if (!options || Object.keys(options).some(key => key !== 'idempotencyKey') || typeof options.idempotencyKey !== 'string') throw new Error('INVALID_INPUT: idempotency key required')
    return { input, key: options.idempotencyKey }
  }
  const review = async (method, input) => {
    if (reviewing) throw Object.assign(new Error('A Host review is already pending'), { code: 'RESOURCE_BUSY' })
    reviewing = true
    try {
      const begun = await service(method, input)
      if (begun.status !== 'pending') return begun
      for (;;) {
        const result = await service('review.result', { requestId: begun.requestId })
        if (result.status !== 'pending') return result
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    } finally { reviewing = false }
  }
  const board = Object.freeze({
    list: (query = {}) => service('board.list', query),
    get: target => service('board.get', target),
    update: (input, options) => service('board.update', keyed(input, options)),
    create: (input, options) => service('board.create', keyed(input, options)),
    attachDelivery: (input, options) => service('board.attachDelivery', keyed(input, options)),
    requestSelection: input => review('board.requestSelection', input),
    requestDelegation: (input, options) => review('board.requestDelegation', keyed(input, options)),
  })
  const schedules = Object.freeze({
    create: (input, options) => review('schedules.create', keyed(input, options)),
    list: () => service('schedules.list'), get: id => service('schedules.get', { id }),
    pause: id => service('schedules.pause', { id }), remove: id => service('schedules.remove', { id }),
    resume: id => review('schedules.resume', { id }),
  })
  const conversations = Object.freeze({
    create: (input, options) => service('conversations.create', keyed(input, options)),
    handoff: (input, options) => review('conversations.handoff', keyed({ ...input, sources: input.sources ?? [] }, options)),
    continue: (input, options) => review('conversations.continue', keyed({ ...input, sources: input.sources ?? [] }, options)),
    get: id => service('conversations.get', { id }),
    subscribe: (id, listener, onError, options) => subscribeSnapshot('conversations', id, conversations.get, run => !['queued', 'running'].includes(run.status), listener, onError, options),
  })
  const agents = Object.freeze({
    listAvailable: () => service('agents.available'),
    async start(input, options) {
      const result = await review('agents.start', keyed({ ...input, sources: input.sources ?? [] }, options))
      if (result.status !== 'existing') return result
      return freeze({ status: 'started', run: result.run.status === 'approved' && !result.run.restored ? await service('agents.resume', { id: result.run.id }) : result.run })
    },
    get: id => service('agents.get', { id }),
    cancel: id => service('agents.cancel', { id }),
    subscribe: (id, listener, onError, options) => subscribeSnapshot('agents', id, agents.get, run => ['completed', 'failed', 'cancelled'].includes(run.status) || run.restored, listener, onError, options),
  })
  const media = Object.freeze({
    selectAudio: async input => freeze(await call('media.selectAudio', JSON.parse(JSON.stringify(input)))),
    describe: async handle => freeze(await call('media.describe', { handle })),
    open: async handle => freeze(await call('media.open', { handle })),
    release: async handle => { await call('media.release', { handle }) },
  })
  const services = Object.freeze({
    async start(service, input, options) {
      const result = await call('continuing.start', { service, ...keyed(input, options) })
      if (result.status !== 'pending') return freeze(result)
      for (;;) {
        const next = await call('continuing.result', { requestId: result.requestId })
        if (next.status !== 'pending') return freeze(next)
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    },
    get: async id => freeze(await call('continuing.get', { id })),
    list: async () => freeze(await call('continuing.list')),
    stop: async id => freeze(await call('continuing.stop', { id })),
    async control(id, input) {
      const { requestId } = await call('continuing.controlBegin', { id, input: JSON.parse(JSON.stringify(input)) })
      for (;;) {
        const result = await call('continuing.controlResult', { id, requestId })
        if (result.status === 'completed') return
        if (result.status === 'failed') throw new Error(result.error)
        await new Promise(resolve => setTimeout(resolve, 150))
      }
    },
    subscribe: (id, listener, onError, options) => subscribeSnapshot('services', id, services.get, run => !['starting', 'running'].includes(run.status), listener, onError, options),
  })
  const jobOperation = async (method, input) => {
    let result = await service(method, input)
    const requestId = result.requestId
    while (result.status === 'pending') {
      await new Promise(resolve => setTimeout(resolve, 300))
      result = await service('jobs.result', { requestId })
    }
    if (result.status === 'failed') throw new Error(result.error)
    if (result.status !== 'completed' || !result.job) throw new Error('INVALID_RESULT: Job response')
    return result.job
  }
  const jobs = Object.freeze({
    start: (job, input, options) => jobOperation('jobs.start', { job, ...keyed(input, options) }),
    get: id => service('jobs.get', { id }),
    list: (query = {}) => service('jobs.list', query),
    cancel: (id, attempt) => jobOperation('jobs.cancel', { id, attempt }),
    retry: (id, attempt) => jobOperation('jobs.retry', { id, attempt }),
    subscribe: (id, listener, onError, options) => subscribeSnapshot('jobs', id, jobs.get, run => run.status !== 'running', listener, onError, options),
  })
  let artifactTransfers = Promise.resolve()
  let artifactReads = Promise.resolve()
  const artifacts = Object.freeze({
    listGrants: () => service('artifacts.listGrants', {}),
    readSelected(grantId, reference, options) {
      const input = { grantId, artifactId: reference.artifactId, revision: reference.revision }, signal = options?.signal
      const check = () => { if (signal?.aborted) throw Object.assign(new Error('Artifact read cancelled'), { code: 'CANCELLED' }) }
      const operation = artifactReads.then(async () => {
        check()
        const { artifact, transfer } = await call('artifacts.read', input)
        try { return Object.freeze({ artifact: freeze(artifact), bytes: await readChunks('artifacts.readChunk', { id: transfer.id }, transfer.bytes, true, check) }) }
        finally { await call('artifacts.readClose', { id: transfer.id }).catch(() => {}) }
      })
      artifactReads = operation.catch(() => {})
      return operation
    },
    publish(input, data, options) {
      if (!(data instanceof Uint8Array) || data.byteLength > 16777216) return Promise.reject(new Error('RESOURCE_LIMIT: artifact bytes must be a Uint8Array up to 16 MiB'))
      const bytes = Uint8Array.from(data), intent = keyed(JSON.parse(JSON.stringify(input)), { idempotencyKey: options?.idempotencyKey }), signal = options?.signal
      const check = () => { if (signal?.aborted) throw Object.assign(new Error('Artifact publication cancelled'), { code: 'CANCELLED' }) }
      const operation = artifactTransfers.then(async () => {
        check()
        const { handle } = await call('artifacts.begin', { key: intent.key, metadata: { ...intent.input, bytes: bytes.length } })
        try {
          for (let offset = 0; offset < bytes.length; offset += 16384) {
            check(); await call('artifacts.chunk', { handle, offset, hex: hex(bytes.subarray(offset, offset + 16384)) })
          }
          check(); return freeze(await call('artifacts.commit', { handle }))
        } finally { await call('artifacts.abort', { handle }).catch(() => {}) }
      })
      artifactTransfers = operation.catch(() => {})
      return operation
    },
  })
  let leaveHandler, leaveTimer, leaveBusy = false
  const page = Object.freeze({
    async setLeaveHandler(handler) {
      if (!handler || ['inspect', 'save', 'discard'].some(key => typeof handler[key] !== 'function')) throw new Error('INVALID_INPUT: page leave handler')
      leaveHandler = handler
      await call('page.register')
      leaveTimer ??= setInterval(async () => {
        if (leaveBusy) return
        leaveBusy = true
        try {
          const request = await call('page.poll')
          if (!request) return
          try {
            if (request.action === 'save') await leaveHandler.save()
            else if (request.action === 'discard') await leaveHandler.discard()
            const state = await leaveHandler.inspect()
            await call('page.reply', { id: request.id, dirty: !!state.dirty, title: String(state.title ?? 'Draft').slice(0, 240) })
          } catch (error) { await call('page.reply', { id: request.id, error: String(error).slice(0, 1000) }).catch(() => {}) }
        } catch { /* The native owner revokes this page on removal. */ }
        finally { leaveBusy = false }
      }, 250)
    },
  })
  const navigation = Object.freeze({
    async openCapability(target) {
      const { id } = await call('navigation.openCapability', target)
      for (;;) {
        const result = await call('navigation.result', { id })
        if (result.status !== 'pending') return Object.freeze({ status: result.status })
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    },
  })
  const activity = Object.freeze({ write: async event => { await call('activity.write', JSON.parse(JSON.stringify(event))) }, list: (query = {}) => service('activity.list', query) })
  return Object.freeze({ environment, storage, library, documents, activity, board, conversations, agents, services, schedules, jobs, media, artifacts, page, navigation, runtime: Object.freeze({ pageContext: () => call('page.context'), ready: () => call('runtime.ready'), fault: message => call('runtime.fault', message.slice(0, 400)) }) })
}

// Only the injected execution bootstrap calls this. Native state determines kind/input/parent.
export async function executeIsolatedEntry(entry, host, call = request) {
  const execution = await call('execution.input')
  if (typeof entry.run !== 'function') throw new Error('Execution entry must export run(input, context)')
  const controller = new AbortController()
  let stepping = false
  const context = { host, signal: controller.signal }
  if (execution.kind === 'job') context.executionId = execution.executionId
  if (execution.kind === 'job') context.step = async (key, operation) => {
    if (stepping) throw new Error('Job checkpoints must be sequential')
    stepping = true
    try {
      const id = await call('execution.stepBegin', { key })
      let performed = false
      for (;;) {
        const state = await call('execution.stepRead', { id })
        if (state.status === 'completed') return state.value
        if (state.status === 'running' && !performed) {
          performed = true
          const value = await operation()
          await call('execution.stepValue', { id, value: value ?? null })
        }
        await new Promise(resolve => setTimeout(resolve, 250))
      }
    } finally { stepping = false }
  }
  try {
    await host.runtime.ready()
    const value = await entry.run(execution.input, Object.freeze(context))
    await call('execution.complete', value ?? null)
  } finally { controller.abort() }
}

// Service lifetime belongs to the Host; returning from start does not stop it.
export async function executeIsolatedService(entry, host, call = request) {
  if (typeof entry.start !== 'function') throw new Error('Service entry must export start(input, context)')
  const input = await call('continuing.input'), controller = new AbortController()
  const context = Object.freeze({ host, signal: controller.signal, report: state => call('continuing.report', state) })
  await entry.start(input, context)
  await call('continuing.ready', { control: typeof entry.control === 'function' })
  if (typeof entry.control === 'function') {
    let busy = false
    const timer = setInterval(async () => {
      if (busy) return
      busy = true
      try {
        for (const request of await call('continuing.controlPoll')) {
          let error
          try { await entry.control(request.input, context) } catch (cause) { error = String(cause?.message ?? cause).slice(0, 400) }
          await call('continuing.controlReply', { requestId: request.id, ...(error ? { error } : {}) })
        }
      } catch (error) { clearInterval(timer); controller.abort(); await host.runtime.fault(String(error?.message ?? error)).catch(() => {}) }
      finally { busy = false }
    }, 150)
  }
}
