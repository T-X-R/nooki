import { useEffect, useRef, useState } from 'react'
import type { InstalledCapability } from '../../platform/capability-host.ts'
import { useWorkbench } from '../../platform/preferences.ts'
import { uploadedCapabilityIcon } from '../../platform/capability-icons.ts'
import { builtinCapabilityIcons, CapabilityIcon, capabilityCopy } from './capability-presentation.tsx'

export function CapabilityIconDialog({ capability, onClose }: { capability: InstalledCapability; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { language, capabilityIconOverrides, setCapabilityIcon } = useWorkbench()
  const zh = language === 'zh'
  const [selected, setSelected] = useState<string | null>(capabilityIconOverrides[capability.manifest.id] ?? null)
  const labels: Record<string, string> = zh ? { document: '文档', 'pencil-2': '编辑', 'magic-wand': '灵感', chat: '对话', cards: '卡牌', notebook: '笔记', presentation: '演示', checklist: '清单', text: '文字', chart: '图表', code: '代码', music: '音乐' } : { document: 'Document', 'pencil-2': 'Edit', 'magic-wand': 'Ideas', chat: 'Chat', cards: 'Cards', notebook: 'Notebook', presentation: 'Presentation', checklist: 'Checklist', text: 'Text', chart: 'Chart', code: 'Code', music: 'Music' }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { const node = dialog.current!; node.showModal(); return () => node.close() }, [])
  const apply = () => {
    try { setCapabilityIcon(capability.manifest.id, selected ?? undefined); onClose() }
    catch { setError(zh ? '无法保存图标，本地存储空间可能不足。' : 'Could not save the icon. Local storage may be full.') }
  }
  return <dialog ref={dialog} className="capability-icon-dialog" aria-labelledby="capability-icon-title" onCancel={event => { if (busy) event.preventDefault(); else onClose() }}>
    <div className="modal-header"><h2 id="capability-icon-title">{zh ? '更换图标' : 'Change icon'}</h2><button className="quiet-button" disabled={busy} onClick={onClose}>{zh ? '关闭' : 'Close'}</button></div>
    <div className="capability-icon-preview"><CapabilityIcon capability={capability} override={selected} /><strong>{capabilityCopy(capability, language).name}</strong></div>
    <p>{zh ? '仅修改本地显示，能力包升级会保留你的选择。' : 'Changes local appearance only. Package updates keep your choice.'}</p>
    <div className="capability-icon-options" role="group" aria-label={zh ? '内置图标' : 'Built-in icons'}>
      {builtinCapabilityIcons.map(name => <button key={name} className="rail-button" aria-label={labels[name]} title={labels[name]} aria-pressed={selected === name} onClick={() => { setSelected(name); setError('') }}><CapabilityIcon capability={capability} override={name} /></button>)}
    </div>
    <label className="capability-icon-upload">{zh ? '上传 SVG（最多 32 KB）或 PNG、JPEG、WebP（最多 2 MB）' : 'Upload SVG (up to 32 KB) or PNG, JPEG, WebP (up to 2 MB)'}<input type="file" accept=".svg,.png,.jpg,.jpeg,.webp" disabled={busy} onChange={async event => {
      const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''
      if (!file) return
      setBusy(true); setError('')
      try { setSelected(await uploadedCapabilityIcon(file)) } catch (reason) { setError(String(reason)) } finally { setBusy(false) }
    }} /></label>
    {error && <p role="alert">{error}</p>}
    <div className="modal-footer"><button className="secondary-button" disabled={busy} onClick={() => { setSelected(null); setError('') }}>{zh ? '恢复默认' : 'Restore default'}</button><button className="primary-button" disabled={busy} onClick={apply}>{busy ? (zh ? '处理图片…' : 'Processing…') : (zh ? '保存' : 'Save')}</button></div>
  </dialog>
}
