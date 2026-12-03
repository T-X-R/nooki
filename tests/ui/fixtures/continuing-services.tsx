import { createRoot } from 'react-dom/client'
import { RunningServices } from '../../../src/features/capabilities/RunningServices.tsx'
import { IsolatedCapabilityPage } from '../../../src/features/capabilities/IsolatedCapabilityPage.tsx'
import '../../../src/app/global.css'
const qa = { calls: [] as any[], reviews: [] as any[], services: [] as any[] }
Object.assign(window, { qa, __TAURI_INTERNALS__: { invoke: async (command: string, args: any) => {
  qa.calls.push({ command, args })
  if (command === 'isolated_services_state') return structuredClone({ ...qa, background: [] })
  if (command === 'isolated_service_review') { qa.reviews = []; if (args.allow) qa.services = [{ id: 'audio', name: 'Local music', service: 'playback', capabilityId: 'example.music', capabilityVersion: '1.0.0', status: 'running', revision: 2, state: { playing: true }, error: null }]; return args.allow ? { status: 'started', service: qa.services[0] } : { status: 'dismissed' } }
  if (command === 'isolated_service_stop') { qa.services[0].status = 'stopped'; qa.services[0].revision++; return }
  if (command === 'isolated_page_open') return 'page'
  if (command === 'isolated_page_state') return { ready: true, fault: null, unresponsive: false }
  if (['isolated_page_visible', 'isolated_page_change', 'isolated_page_stop'].includes(command)) return
  throw new Error(command)
} } })
const installed = { enabled: true, manifest: { id: 'example.music', name: 'Local music', version: '1.0.0', entrypoints: ['page'], permissions: ['services.run'], minPlatformVersion: '0.24.0' }, archive: { formatVersion: 2, archiveSha256: 'a'.repeat(64), manifest: { entries: { pages: { main: { entry: 'main.js' } } } } } }
createRoot(document.getElementById('root')!).render(<main style={{ height: 700 }}><IsolatedCapabilityPage installed={installed as any} /><RunningServices language="en" /></main>)
