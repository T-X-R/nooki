import { useTranslation } from 'react-i18next'
import { ChevronRightIcon, MagnifyingGlassIcon } from '@radix-ui/react-icons'
import { startWindowDrag } from './window-drag.ts'

export function Topbar({ location, onOpenCommand }: { location: string; onOpenCommand(): void }) {
  const { t } = useTranslation()
  return <header className="topbar" onMouseDown={startWindowDrag}>
    <span className="brand-name" role="img" aria-label="Nooki">
          <svg viewBox="0 0 132 44" fill="none" aria-hidden="true">
            <g stroke="currentColor" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 34 10 10Q10 8 12 11L27 33Q29 36 29 32L32 9" />
              <path d="M53 20C42 15 35 29 42 34C50 40 61 23 53 20Z" />
              <path d="M78 19C66 14 60 30 67 35C76 40 87 23 78 19Z" />
              <path d="m94 9-3 26m3-8 14-10m-12 9 11 10m14-16-2 15" />
            </g>
            <path d="M123 5c3 0 4 3 2 5s-6 2-6-1 2-4 4-4Z" fill="currentColor" />
          </svg>
        </span>
    <span className="workbench-location"><span>{t('workspace')}</span><ChevronRightIcon />{location}</span>
    <button className="topbar-search" aria-label={`${t('searchWorkbench')} (⌘ K)`} onClick={onOpenCommand}><MagnifyingGlassIcon /><span>{t('searchWorkbench')}</span><kbd>⌘ K</kbd></button>
  </header>
}
