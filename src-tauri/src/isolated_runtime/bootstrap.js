import { createIsolatedHost } from '/__nooki/sdk.js'
const host = await createIsolatedHost()
const applyEnvironment = () => { const value = host.environment.getSnapshot(); document.documentElement.lang = value.language; document.documentElement.dataset.theme = value.theme; document.documentElement.style.colorScheme = value.theme }
applyEnvironment()
host.environment.subscribe(applyEnvironment)
const report = message => host.runtime.fault(String(message)).catch(() => {})
addEventListener('error', event => report(event.message))
addEventListener('unhandledrejection', event => report(event.reason?.message ?? event.reason))
try {
  const page = await import(__ENTRY_JSON__)
  if (typeof page.mount !== 'function') throw new Error('Page must export mount({ root, host, parameters })')
  await page.mount({ root: document.getElementById('root'), host, ...await host.runtime.pageContext() })
  await host.runtime.ready()
} catch (error) { await report(error.message ?? error) }
