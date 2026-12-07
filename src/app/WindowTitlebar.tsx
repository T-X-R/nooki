import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { startWindowDrag } from './window-drag.ts'
import { getCurrentWindow } from '@tauri-apps/api/window'

export function WindowTitlebar() {
  const { t, i18n } = useTranslation()
  const [fullscreen, setFullscreen] = useState(false)
  const macOS = navigator.platform.startsWith('Mac')
  useEffect(() => {
    if (!window.__TAURI_INTERNALS__) return
    const appWindow = getCurrentWindow()
    let disposed = false
    const sync = async () => { const value = await appWindow.isFullscreen(); if (!disposed) setFullscreen(value) }
    void sync().catch(console.error)
    const unlisten = appWindow.onResized(() => { void sync().catch(console.error) })
    return () => { disposed = true; void unlisten.then(stop => stop()) }
  }, [])
  const [testProfile, setTestProfile] = useState(false)
  useEffect(() => { if (window.__TAURI_INTERNALS__) void getCurrentWindow().title().then(title => setTestProfile(title === 'Nooki — Test Profile')).catch(() => {}) }, [])
  if (!window.__TAURI_INTERNALS__) return null

  const appWindow = getCurrentWindow()

  const toggleSize = async () => {
    if (!macOS) { await appWindow.toggleMaximize(); return }
    const next = !await appWindow.isFullscreen()
    await appWindow.setFullscreen(next)
    setFullscreen(next)
  }

  return (
    <header
      className="window-titlebar"
      data-fullscreen={fullscreen}
      onMouseDown={startWindowDrag}
    >
      <div className="window-controls" role="group" aria-label={t('windowControls')}>
        <button type="button" className="window-control window-control-close" aria-label={t('closeWindow')} onClick={() => void appWindow.close()} />
        <button type="button" className="window-control window-control-minimize" aria-label={t('minimizeWindow')} onClick={() => void appWindow.minimize()} />
        <button type="button" className="window-control window-control-maximize" aria-label={t(macOS ? fullscreen ? 'exitFullscreen' : 'enterFullscreen' : 'maximizeWindow')} onClick={() => void toggleSize()} />
        {testProfile && <span className="test-profile-label">{i18n.language === 'zh' ? '测试空间' : 'Test workspace'}</span>}
      </div>
    </header>
  )
}
