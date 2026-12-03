import manifest from '../manifest.json'
import type { CapabilityPermission } from '../contract'
import { createPreviewHost } from './host'
import './theme.css'
import './style.css'

const { host, setEnvironment } = createPreviewHost({ permissions: manifest.permissions as CapabilityPermission[] })
const unavailable = () => { throw Object.assign(new Error('This operation requires desktop Nooki; preview only simulates private storage and appearance.'), { code: 'UNSUPPORTED_SERVICE' }) }
// Never forward native effects, fabricate grants or claim a successful model call in preview.
const services = ['library', 'documents', 'activity', 'board', 'conversations', 'agents', 'jobs', 'services', 'schedules', 'media', 'artifacts', 'page', 'navigation']
const isolated = Object.fromEntries(services.map(name => [name, new Proxy({}, { get: () => unavailable })]))
Object.assign(isolated, { storage: host.storage, environment: host.environment })
const toolbar = document.getElementById('preview-toolbar')!, root = document.getElementById('root')!
toolbar.className = 'preview-toolbar'
const notice = document.createElement('span'); notice.textContent = 'UI preview · private storage resets on reload · other services require desktop Nooki'; toolbar.append(notice)
for (const [text, action] of [
  ['中文 / English', () => { const env = host.environment.getSnapshot(); setEnvironment({ ...env, language: env.language === 'zh' ? 'en' : 'zh', locale: env.language === 'zh' ? 'en-US' : 'zh-CN' }) }],
  ['Light / Dark', () => { const env = host.environment.getSnapshot(), theme = env.theme === 'light' ? 'dark' : 'light'; document.documentElement.dataset.theme = theme; setEnvironment({ ...env, theme }) }],
  ['480 / 1000 px', () => { root.style.maxWidth = root.style.maxWidth === '480px' ? '1000px' : '480px' }],
] as const) { const button = document.createElement('button'); button.textContent = text; button.onclick = action; toolbar.append(button) }
root.className = 'preview-content'; root.style.maxWidth = '1000px'
const page = Object.values((manifest as { entries?: { pages?: Record<string, { entry: string; styles?: string }> } }).entries?.pages ?? {})[0]
if (!page) root.textContent = 'This package has no page. Check and pack it, then run its declared command in desktop Nooki.'
else {
  if (page.styles) { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = '/' + page.styles; document.head.append(link) }
  try { const entry = await import(/* @vite-ignore */ '/' + page.entry); await entry.mount({ root, host: isolated }) }
  catch (error) { root.textContent = String(error) }
}
