import { createRoot } from 'react-dom/client'
import { DeveloperCenterModal } from '../../../src/features/capabilities/DeveloperCenterModal.tsx'
import i18n from '../../../src/shared/i18n.ts'
import '../../../src/app/global.css'

const params = new URLSearchParams(location.search)
const language = params.has('zh') ? 'zh' : 'en'
const qa = { calls: [] as string[], clipboard: '' }
const integration = { directory: '/synthetic/skills', status: params.has('update') ? 'update' : 'missing', installedVersion: null as string | null, bundledVersion: 'test', platformVersion: 'test', changedFiles: [], detail: null }
Object.assign(window, { qa })
if (!params.has('preview')) {
  Object.assign(window, { __TAURI_INTERNALS__: { invoke: async (command: string) => {
    qa.calls.push(command)
    if (command === 'developer_integration') return { ...integration }
    if (command === 'developer_integration_install') {
      if (params.has('fail')) throw new Error('Update failed')
      integration.status = 'current'
      integration.installedVersion = 'test'
      return { ...integration }
    }
    if (command === 'developer_kit_export') {
      if (params.has('downloadFail')) throw new Error('Download failed')
      return '/synthetic/kit.zip'
    }
    throw new Error(command)
  } } })
}
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (value: string) => { qa.clipboard = value } } })
await i18n.changeLanguage(language)
createRoot(document.getElementById('root')!).render(<DeveloperCenterModal language={language} onClose={() => {}} />)
