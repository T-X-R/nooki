import { createIsolatedHost } from '/__nooki/sdk.js'
const call = async (method, input) => {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch('nooki://localhost/rpc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method, input }) })
    const result = await response.json()
    // Admission refusals happen before dispatch; never replay unknown transport outcomes.
    if (response.status === 429 && attempt < 3) { await new Promise(resolve => setTimeout(resolve, 1000)); continue }
    if (!response.ok || result.error) throw new Error(result.error?.message ?? 'Migration request failed')
    return result.value
  }
}
const report = error => call('runtime.fault', String(error?.message ?? error).slice(0, 400)).catch(() => {})
addEventListener('error', event => report(event.message))
addEventListener('unhandledrejection', event => report(event.reason))
try {
  const { storage } = await createIsolatedHost()
  const context = await call('migration.context')
  const module = await import(__ENTRY_JSON__)
  if (typeof module.migrate !== 'function') throw new Error('Migration must export migrate({ storage, fromVersion, toVersion })')
  await module.migrate(Object.freeze({ storage, ...context }))
  await call('migration.complete')
} catch (error) { await report(error) }
