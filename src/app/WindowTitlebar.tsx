import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { startWindowDrag } from './window-drag.ts'
import { getCurrentWindow } from '@tauri-apps/api/window'

export function WindowTitlebar() {
  const { t, i18n } = useTranslation()
  const [testProfile, setTestProfile] = useState(false)
  useEffect(() => { if (window.__TAURI_INTERNALS__) void getCurrentWindow().title().then(title => setTestProfile(title === 'Nooki — Test Profile')).catch(() => {}) }, [])
  if (!window.__TAURI_INTERNALS__) return null

  const appWindow = getCurrentWindow()

  return (
    <header
      className="window-titlebar"
      onMouseDown={startWindowDrag}
    >
      <div className="window-controls" role="group" aria-label={t('windowControls')}>
        <button type="button" className="window-control window-control-close" aria-label={t('closeWindow')} onClick={() => void appWindow.close()} />
        <button type="button" className="window-control window-control-minimize" aria-label={t('minimizeWindow')} onClick={() => void appWindow.minimize()} />
        <button type="button" className="window-control window-control-maximize" aria-label={t('maximizeWindow')} onClick={() => void appWindow.toggleMaximize()} />
        {testProfile && <span className="test-profile-label">{i18n.language === 'zh' ? '测试空间' : 'Test workspace'}</span>}
      </div>
    </header>
  )
}
