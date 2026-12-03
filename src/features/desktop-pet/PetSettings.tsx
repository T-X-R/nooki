import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { useTranslation } from 'react-i18next'
import companion from '../../assets/nooki-agent-cat.png'
import './desktop-pet.css'

export function PetSettings() {
  const { t, i18n } = useTranslation()
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(true)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let current = true
    void invoke<{ enabled: boolean }>('desktop_pet_preferences').then(p => {
      if (current) { setEnabled(p.enabled); setReady(true) }
    }).catch(reason => { if (current) setError(String(reason)) }).finally(() => { if (current) setBusy(false) })
    return () => { current = false }
  }, [])
  async function toggle() {
    setBusy(true); setError('')
    try {
      const p = await invoke<{ enabled: boolean }>('desktop_pet_set_enabled', { enabled: !enabled })
      setEnabled(p.enabled)
    } catch (reason) { setError(String(reason)) }
    finally { setBusy(false) }
  }
  return <div className="pet-setting">
    <button id="desktop-pet-switch" type="button" className="pet-switch" role="switch" aria-label={t('showDesktopPet')} aria-checked={enabled} disabled={busy || !ready} onClick={() => void toggle()}>
      <img src={companion} alt="" /><span><strong>{i18n.language.startsWith('zh') ? '桌面宠物' : 'Desktop pet'}</strong><small>{i18n.language.startsWith('zh') ? '在桌面查看任务状态。' : 'View task status on your desktop.'}</small></span><span className="pet-switch-track" aria-hidden="true" />
    </button>
    {error && <p role="alert" className="pet-error">{error}</p>}
  </div>
}
