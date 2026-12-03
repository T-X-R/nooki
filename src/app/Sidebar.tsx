import { ArchiveIcon, CubeIcon, DashboardIcon, GearIcon, LayersIcon, MoonIcon, Pencil2Icon, SunIcon } from '@radix-ui/react-icons'
import { useTranslation } from 'react-i18next'
import { useWorkbench, type View } from '../platform/preferences.ts'
import nookiIcon from '../assets/nooki-icon.png'

export function Sidebar({ activeView, onNavigate, onNewConversation }: {
  activeView: View
  onNavigate(view: View): void
  onNewConversation(): void
}) {
  const { t } = useTranslation()
  const { theme, setTheme, language } = useWorkbench()
  const zh = language === 'zh'
  const destinations = [
    { view: 'conversations', label: zh ? '创建会话' : 'New conversation', Icon: Pencil2Icon },
    { view: 'today', label: t('today'), Icon: DashboardIcon },
    { view: 'library', label: t('library'), Icon: ArchiveIcon },
    { view: 'skills', label: zh ? '技能池' : 'Skill pool', Icon: LayersIcon },
    { view: 'capabilities', label: t('capabilities'), Icon: CubeIcon },
  ] as const
  const section = activeView === 'capability' ? 'capabilities' : activeView === 'tasks' ? 'today' : activeView
  const themeLabel = t(theme === 'light' ? 'switchDark' : 'switchLight')
  return <aside className="sidebar">
    <img className="brand-mark" src={nookiIcon} alt="" />
    <nav className="primary-nav" aria-label={t('mainNavigation')}>
      {destinations.map(({ view, label, Icon }) => <button key={view} className="rail-button" title={label} aria-label={label}
        aria-current={section === view ? 'page' : undefined}
        onClick={() => view === 'conversations' ? onNewConversation() : onNavigate(view)}><Icon /></button>)}
    </nav>
    <div className="rail-footer">
      <button className="rail-button" title={themeLabel} aria-label={themeLabel} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <MoonIcon /> : <SunIcon />}</button>
      <button className="rail-button sidebar-settings" title={t('settings')} aria-label={t('settings')} aria-current={activeView === 'settings' ? 'page' : undefined} onClick={() => onNavigate('settings')}><GearIcon /></button>
    </div>
  </aside>
}
