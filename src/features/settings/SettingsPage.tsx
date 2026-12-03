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
  const desktop = isDesktopHost()
  const listed = listedAgents(agents)
  const sections = visibleSections(desktop)

  const [selected, setSelected] = useState<SettingsSectionId>('general')
  const zh = language === 'zh'
  const current = listed.find(tool => tool.id === capabilityAgent)
  const note = agentNote(current ?? null, agentStanding(current ?? null, desktop))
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
      <div><h2>{zh ? '默认 Agent' : 'Default agent'}</h2><p>{t('agentAccessIntro')}</p></div>
      <div className="settings-soft settings-row"><strong>{current?.name || capabilityAgent || '—'}</strong><span>{t(note.key, note.values)}</span></div>
      {listed.length ? <label className="settings-row"><span><strong>{zh ? '切换 Agent' : 'Switch agent'}</strong><small>{zh ? '可选范围取决于本机工具。' : 'Choose from the tools on this machine.'}</small></span>
        <select aria-label={t('agentAccess')} value={capabilityAgent} onChange={e => void onChooseAgent(e.target.value)}>
          {!current && <option value={capabilityAgent} disabled>{capabilityAgent || '—'}</option>}
          {listed.map(tool => { const state = agentNote(tool, agentStanding(tool, desktop)); return <option key={tool.id} value={tool.id} disabled={!canChoose(tool)}>{tool.name} · {t(state.key, state.values)}</option> })}
        </select></label> : <p>{t('agentNoAgents')}</p>}
      {listed.some(canChoose) && <div className="settings-row"><span><strong>{zh ? '连接测试' : 'Connection test'}</strong><small>{zh ? '向当前 Agent 发送一次测试请求。' : 'Send a test request to the current agent.'}</small></span><button className="secondary-button" onClick={runTest} disabled={testing || !desktop}>{t(testing ? 'agentTesting' : 'agentRunTest')}</button></div>}
    </div>,
    general: <div className="settings-stack">
      <div><h2>{zh ? '主题' : 'Theme'}</h2><div className="appearance-choices">
        {(['light', 'dark'] as const).map(value => <button key={value} aria-pressed={theme === value} onClick={() => setTheme(value)}>
          <span className={`appearance-sample sample-${value}`} aria-hidden="true"><i /><b /><b /></span>
          <span>{t(value)}{theme === value && <CheckIcon />}</span>
        </button>)}
      </div></div>
      <label className="settings-row"><span><strong>{zh ? '界面语言' : 'Interface language'}</strong><small>{zh ? '应用菜单与页面使用的语言。' : 'The language used in menus and pages.'}</small></span>
        <select aria-label={t('language')} value={language} onChange={e => setLanguage(e.target.value === 'en' ? 'en' : 'zh')}><option value="zh">简体中文</option><option value="en">English</option></select>
      </label>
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
          <header className="page-header-row"><h1>{titles[selected]}</h1></header>
          <section className="settings-section">{body[selected]}</section>
        </>}
      </div>
    </div>
  )
}
