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
  return Object.freeze({ environment, storage, runtime: Object.freeze({ ready: () => call('runtime.ready'), fault: message => call('runtime.fault', message.slice(0, 400)) }) })
}
