import { Fragment, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckIcon } from '@radix-ui/react-icons'
import brand from '../../assets/nooki-icon.png'
import { version as appVersion } from '../../../src-tauri/tauri.conf.json'
import type { InstalledCapability } from '../../platform/capability-host.ts'
import { isDesktopHost, testCapabilityAgent, type AgentTool } from '../../platform/agent-tools.ts'
import { ConversationArchives } from '../conversation/ConversationArchives.tsx'
import { useWorkbench } from '../../platform/preferences.ts'
import { AccessSettings } from './AccessSettings.tsx'
import { DataManagement } from './DataManagement.tsx'
import { PetSettings } from '../desktop-pet/PetSettings.tsx'
import { agentNote, agentStanding, canChoose, listedAgents } from './agent-standing.ts'
import { visibleSections, type SettingsSectionId } from './settings-sections.ts'
import type { useAppUpdate } from './use-app-update.ts'

type SettingsPageProps = {
  onOpenConversation: (id: string) => void
  installed: InstalledCapability[]
  onNotice: (message: string) => void
  agents: AgentTool[]
  capabilityAgent: string
  onChooseAgent: (id: string) => Promise<void>
  onRefreshAgents: () => void
  updates: ReturnType<typeof useAppUpdate>
}

export function SettingsPage({ onOpenConversation, installed, onNotice, agents, capabilityAgent, onChooseAgent, onRefreshAgents, updates }: SettingsPageProps) {
  const { t } = useTranslation()
  const { theme, setTheme, language, setLanguage } = useWorkbench()
  const [testing, setTesting] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const desktop = isDesktopHost()
  const listed = listedAgents(agents)
  const sections = visibleSections(desktop)

  const [selected, setSelected] = useState<SettingsSectionId>('general')
  const zh = language === 'zh'
  const current = listed.find(tool => tool.id === capabilityAgent)
  async function chooseAgent(id: string) {
    setChoosing(true)
    try { await onChooseAgent(id) } finally { setChoosing(false) }
  }
  const archiveLabel = language === 'zh' ? '已归档会话' : 'Archived conversations'

  const runTest = async () => {
    setTesting(true)
    try {
      const result = await testCapabilityAgent(language)
      onNotice(`${[result.provider, result.model].filter(Boolean).join(' · ')} ${t('agentAnswered')}`)
    } catch (error) {
      onNotice(error instanceof Error ? error.message : t('agentSaveFailed'))
    } finally {
      setTesting(false)
      onRefreshAgents()
    }
  }

  // One renderer per section id, so the order stays data and the layout stays markup.
  const body: Partial<Record<SettingsSectionId, ReactNode>> = {
    'agent-access': <div className="settings-stack">
      <p>{t('agentAccessIntro')}</p>
      <fieldset className="local-agent-list" disabled={choosing || testing}>
        <legend>{zh ? '本机工具' : 'Local tools'}</legend>
        {!current && capabilityAgent && <label><input type="radio" checked readOnly disabled />{capabilityAgent}<small>{t('agentNotInstalled')}</small></label>}
        {listed.map(tool => {
          const note = agentNote(tool, agentStanding(tool, desktop))
          const selected = tool.id === capabilityAgent
          return <label key={tool.id}><input type="radio" name="default-agent" checked={selected} disabled={!canChoose(tool)} onChange={() => void chooseAgent(tool.id)} />
            <span><strong>{tool.name}</strong><small>{t(note.key, note.values)}</small></span>
            {selected && <span className="agent-default">{zh ? '当前默认' : 'Current default'}</span>}
          </label>
        })}
        {!listed.length && <p>{t('agentNoAgents')}</p>}
      </fieldset>
      {current && canChoose(current) && <div className="settings-row"><span><strong>{zh ? '连接测试' : 'Connection test'}</strong><small>{zh ? '向当前 Agent 发送一次测试请求。' : 'Send a test request to the current agent.'}</small></span><button className="secondary-button" onClick={runTest} disabled={testing || choosing || !desktop}>{testing ? t('agentTesting') : (zh ? '测试 ' : 'Test ') + current.name}</button></div>}
    </div>,
    general: <div className="settings-stack">
      <div><h2>{zh ? '主题' : 'Theme'}</h2><div className="appearance-choices">
        {(['light', 'dark'] as const).map(value => <button key={value} aria-pressed={theme === value} onClick={() => setTheme(value)}>
          <span className={`appearance-sample sample-${value}`} aria-hidden="true"><i /><b /><b /></span>
          <span>{t(value)}{theme === value && <CheckIcon />}</span>
        </button>)}
      </div></div>
      <div className="settings-row"><span><strong>{zh ? '界面语言' : 'Interface language'}</strong><small>{zh ? '应用菜单与页面使用的语言。' : 'The language used in menus and pages.'}</small></span>
        <div className="settings-language" role="group" aria-label={t('language')}>
          {(['zh', 'en'] as const).map(value => <button key={value} lang={value} aria-pressed={language === value} onClick={() => setLanguage(value)}>{value === 'zh' ? '简体中文' : 'English'}</button>)}
        </div>
      </div>
      {desktop && <PetSettings />}
    </div>,
    access: <AccessSettings language={language} installed={installed} />,
    'local-data': <DataManagement language={language} installed={installed} />,
    'updates': (
      <div className="settings-update">
        <div className="settings-update-row">
          <div>
            <div className="update-brand"><img src={brand} alt="" /><span><strong>Nooki</strong><small>{t('updateCurrentVersion', { version: appVersion })}</small></span></div>
            <div role="status">
              {updates.result?.status === 'available' && <p>{t('updateAvailable', { version: updates.result.version })}</p>}
              {updates.result?.status === 'upToDate' && <p>{t('updateUpToDate')}</p>}
              {updates.result?.status === 'unavailable' && <p>{t('updateUnavailable')}</p>}
            </div>
          </div>
          {updates.result?.status !== 'unavailable' && <div className="settings-update-actions">
            <button type="button" className="secondary-button" disabled={updates.checking || updates.installing} onClick={() => void updates.check()}>
              {t(updates.checking ? 'updateChecking' : 'updateCheck')}
            </button>
            {updates.result?.status === 'available' && <button type="button" className="primary-button" disabled={updates.checking || updates.installing} onClick={() => void updates.install()}>{t('updateInstall')}</button>}
          </div>}
        </div>
        {updates.result?.status === 'available' && updates.result.notes && <p className="settings-update-notes">{updates.result.notes}</p>}
        {updates.message && <p role="alert">{t(updates.message)}</p>}
      </div>
    ),
  }

  const titles: Record<SettingsSectionId, string> = { access: zh ? '授权管理' : 'Access management', general: zh ? '通用' : 'General', 'agent-access': t('agentAccess'), 'local-data': t('localData'), archive: archiveLabel, updates: t('updates') }
  const groupNames = { preferences: zh ? '偏好' : 'Preferences', workspace: t('workspace'), app: zh ? '应用' : 'Application' }
  return (
    <div className="settings-workspace">
      <nav className="context-pane settings-nav" aria-label={t('settings')}>
        <h2>{t('settings')}</h2>
        {sections.map(({ id, group }, index) => <Fragment key={id}>
          {sections[index - 1]?.group !== group && <small>{groupNames[group]}</small>}
          <button aria-current={selected === id ? 'page' : undefined} onClick={() => setSelected(id)}>{titles[id]}</button>
        </Fragment>)}
      </nav>
      <div className="content-column settings-page" key={selected}>
        {selected === 'archive' ? <ConversationArchives language={language} onRestore={onOpenConversation} /> : <>
          <header className="page-header-row"><h1>{selected === 'access' ? (zh ? '能力包授权' : 'Package access') : titles[selected]}</h1></header>
          <section className="settings-section">{body[selected]}</section>
        </>}
      </div>
    </div>
  )
}
