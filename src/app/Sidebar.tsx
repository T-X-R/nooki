import { useEffect, useState, type ReactNode } from 'react'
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
  const [hint, setHint] = useState<string | null>(null)
  useEffect(() => {
    if (!hint) return
    const dismiss = (event: KeyboardEvent) => { if (event.key === 'Escape') setHint(null) }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [hint])

  function railButton(id: string, label: string, icon: ReactNode, onClick: () => void) {
    const hide = () => setHint(current => current === id ? null : current)
    return <button key={id} className={id === 'settings' ? 'rail-button sidebar-settings' : 'rail-button'}
      aria-label={label} aria-current={section === id ? 'page' : undefined}
      onPointerEnter={event => { if (event.pointerType !== 'touch') setHint(id) }} onPointerLeave={hide}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setHint(id) }} onBlur={hide}
      onClick={() => { hide(); onClick() }}>
      {icon}
      {hint === id && <span className="rail-hint" aria-hidden="true"><span>{label}</span></span>}
    </button>
  }
  return <aside className="sidebar">
    <img className="brand-mark" src={nookiIcon} alt="" />
    <nav className="primary-nav" aria-label={t('mainNavigation')}>
      {destinations.map(({ view, label, Icon }) => railButton(view, label, <Icon />,
        () => view === 'conversations' ? onNewConversation() : onNavigate(view)))}
    </nav>
    <div className="rail-footer">
      {railButton('theme', themeLabel, theme === 'light' ? <MoonIcon /> : <SunIcon />, () => setTheme(theme === 'light' ? 'dark' : 'light'))}
      {railButton('settings', t('settings'), <GearIcon />, () => onNavigate('settings'))}
    </div>
  </aside>
}
