import { createIsolatedHost, executeIsolatedEntry } from '/__nooki/sdk.js'
const host = await createIsolatedHost()
// Keep the runtime heartbeat independent of the finite handler's awaits.
host.environment.subscribe(() => {})
try {
  const entry = await import(__ENTRY_JSON__)
  await executeIsolatedEntry(entry, host)
} catch (error) { await host.runtime.fault(error.message ?? String(error)).catch(() => {}) }
