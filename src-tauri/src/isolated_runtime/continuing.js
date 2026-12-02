import { createIsolatedHost, executeIsolatedService } from '/__nooki/sdk.js'
const host = await createIsolatedHost()
host.environment.subscribe(() => {})
const fault = error => host.runtime.fault(error?.message ?? String(error)).catch(() => {})
addEventListener('error', event => fault(event.message))
addEventListener('unhandledrejection', event => fault(event.reason))
try { await executeIsolatedService(await import(__ENTRY_JSON__), host) } catch (error) { await fault(error) }
