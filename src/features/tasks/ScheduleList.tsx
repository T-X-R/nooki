import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import type { CapabilitySchedule } from '../../../packages/capability-contract/src/index.ts'
export function ScheduleList({ language, onOpenCapability }: { language: 'zh' | 'en'; onOpenCapability?: (id: string) => void }) {
  const [items, setItems] = useState<CapabilitySchedule[]>([]), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const zh = language === 'zh'
  const refresh = async () => { if (window.__TAURI_INTERNALS__) setItems(await invoke('capability_schedule_list')) }
  useEffect(() => { let alive = true; const read = async () => { try { if (window.__TAURI_INTERNALS__) { const items = await invoke<CapabilitySchedule[]>('capability_schedule_list'); if (alive) setItems(items) } } catch (error) { if (alive) setError(String(error)) } }; void read(); const timer = setInterval(() => { void read() }, 3000); return () => { alive = false; clearInterval(timer) } }, [])
  const control = async (id: string, action: string) => { setBusy(true); setError(''); try { await invoke('capability_schedule_control', { id, action }); await refresh() } catch (error) { setError(String(error)) } finally { setBusy(false) } }
  if (!items.length && !error) return null
  const states = zh ? { active: '已启用', paused: '已暂停', 'needs-review': '需重新审核', removed: '已移除' } : { active: 'Active', paused: 'Paused', 'needs-review': 'Review required', removed: 'Removed' }
  return <section className="surface"><h2>{zh ? '定时草稿' : 'Scheduled drafts'}</h2>{error && <p role="alert">{error}</p>}{items.map(item => <article key={item.id} className="capability-card">
    <div className="capability-card-copy"><h3>{item.input.title} · {states[item.status]}</h3><p>{item.capabilityId} · {item.input.timezone}</p>
      {item.status === 'active' && <p>{zh ? '下次：' : 'Next: '}{new Date(item.nextAt * 1000).toLocaleString(language, { timeZone: item.input.timezone })}</p>}
      {item.last && <p>{zh ? '最近一次：' : 'Last occurrence: '}{new Date(item.last.at * 1000).toLocaleString(language, { timeZone: item.input.timezone })} · {item.last.state === 'missed' ? (zh ? '已错过，不补跑' : 'Missed; no catch-up') : item.last.state}</p>}
      {item.reason && <p>{item.reason}</p>}
    </div>
    <div className="capability-card-actions">{item.status === 'active' && <button disabled={busy} onClick={() => void control(item.id, 'pause')}>{zh ? '暂停' : 'Pause'}</button>}{item.status !== 'removed' && <><button disabled={busy} onClick={() => void control(item.id, 'remove')}>{zh ? '移除' : 'Remove'}</button>{onOpenCapability && <button onClick={() => onOpenCapability(item.capabilityId)}>{zh ? '打开能力包审核或查看成果' : 'Open package to review or view results'}</button>}</>}</div>
  </article>)}</section>
}
