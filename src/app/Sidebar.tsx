import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArchiveIcon, ChevronDownIcon, CubeIcon, DashboardIcon, GearIcon, LayersIcon, Pencil2Icon } from '@radix-ui/react-icons'
import { useTranslation } from 'react-i18next'
import { useWorkbench, type View } from '../platform/preferences.ts'
import type { InstalledCapability } from '../platform/capability-host.ts'
import { CapabilityIcon, capabilityCopy } from '../features/capabilities/capability-presentation.tsx'
import nookiIcon from '../assets/nooki-icon.png'

export function Sidebar({ activeView, activeCapabilityId, installed, onNavigate, onNewConversation, onOpenCapability }: {
  activeView: View
  activeCapabilityId: string | null
  installed: InstalledCapability[]
  onNavigate(view: View): void
  onNewConversation(): void
  onOpenCapability(id: string): void
}) {
  const { t } = useTranslation()
  const { language, capabilityRailExpanded, setCapabilityRailExpanded } = useWorkbench()
  const zh = language === 'zh'
  const destinations = [
    { view: 'conversations', label: zh ? '创建会话' : 'New conversation', Icon: Pencil2Icon },
    { view: 'today', label: t('today'), Icon: DashboardIcon },
    { view: 'library', label: t('library'), Icon: ArchiveIcon },
    { view: 'skills', label: zh ? '技能池' : 'Skill pool', Icon: LayersIcon },
    { view: 'capabilities', label: t('capabilities'), Icon: CubeIcon },
  ] as const
  const section = activeView === 'tasks' ? 'today' : activeView
  const capabilities = installed.filter(item => item.enabled && item.manifest.entrypoints.includes('page'))
  const groupLabel = zh ? '我的能力' : 'My capabilities'
  const toggleLabel = capabilityRailExpanded ? (zh ? '收起我的能力' : 'Collapse my capabilities') : (zh ? '展开我的能力' : 'Expand my capabilities')
  const [hint, setHint] = useState<{ id: string; top: number; left: number } | null>(null)
  useEffect(() => {
    if (!hint) return
    const dismiss = (event: KeyboardEvent) => { if (event.key === 'Escape') setHint(null) }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [hint])

  function railButton(id: string, label: string, icon: ReactNode, onClick: () => void, floating = false) {
    const hide = () => setHint(current => current?.id === id ? null : current)
    const show = (button: HTMLButtonElement) => { const rect = button.getBoundingClientRect(); setHint({ id, top: rect.top + rect.height / 2, left: rect.right }) }
    const tooltip = hint?.id === id && <span className={`rail-hint${floating ? ' rail-hint-floating' : ''}`} style={floating ? { top: hint.top, left: hint.left } : undefined} aria-hidden="true"><span>{label}</span></span>
    return <button key={id} className={id === 'settings' ? 'rail-button sidebar-settings' : 'rail-button'}
      aria-label={label} aria-current={section === id || (activeView === 'capability' && id === `capability:${activeCapabilityId}`) ? 'page' : undefined}
      onPointerEnter={event => { if (event.pointerType !== 'touch') show(event.currentTarget) }} onPointerLeave={hide}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) show(event.currentTarget) }} onBlur={hide}
      onClick={() => { hide(); onClick() }}>
      {icon}
      {floating ? createPortal(tooltip, document.body) : tooltip}
    </button>
  }
  return <aside className="sidebar">
    <img className="brand-mark" src={nookiIcon} alt="" />
    <nav className="primary-nav" aria-label={t('mainNavigation')}>
      {destinations.map(({ view, label, Icon }) => railButton(view, label, <Icon />,
        () => view === 'conversations' ? onNewConversation() : onNavigate(view)))}
    </nav>
    {capabilities.length > 0 && <div className="capability-rail">
      <button className="capability-rail-toggle" aria-label={toggleLabel} title={toggleLabel} aria-expanded={capabilityRailExpanded} aria-controls="capability-nav"
        onClick={() => { setHint(null); setCapabilityRailExpanded(!capabilityRailExpanded) }}><ChevronDownIcon /></button>
      <nav id="capability-nav" className="capability-nav" aria-label={groupLabel} aria-hidden={!capabilityRailExpanded} inert={!capabilityRailExpanded} onScroll={() => setHint(null)}>
        {capabilities.map(item => railButton(`capability:${item.manifest.id}`, capabilityCopy(item, language).name, <CapabilityIcon name={item.manifest.icon} />, () => onOpenCapability(item.manifest.id), true))}
      </nav>
    </div>}
    <div className="rail-footer">
      {railButton('settings', t('settings'), <GearIcon />, () => onNavigate('settings'))}
    </div>
  </aside>
}
