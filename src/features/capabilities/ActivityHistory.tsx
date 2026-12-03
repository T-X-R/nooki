import { useEffect, useState, useSyncExternalStore } from 'react'
import { activityStore } from '../../platform/activity.ts'
import { latestActivities } from '../../platform/activity-store.ts'
import type { InstalledCapability } from '../../../packages/capability-contract/src/index.ts'

export function ActivityHistory({ installed, language }: { installed: InstalledCapability[]; language: string }) {
  const events = useSyncExternalStore(activityStore.subscribe, activityStore.getSnapshot), [error, setError] = useState(''), [expanded, setExpanded] = useState(false)
  const zh = language === 'zh'
  useEffect(() => {
    if (!expanded) return
    let alive = true, busy = false
    const load = async () => { if (busy) return; busy = true; try { await activityStore.load(); if (alive) setError('') } catch (cause) { if (alive) setError(String(cause)) } finally { busy = false } }
    void load(); const timer = window.setInterval(() => void load(), 2500)
    return () => { alive = false; window.clearInterval(timer) }
  }, [expanded])
  return <details className="capability-activity" onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>{zh ? '能力动态' : 'Capability activity'}</summary>
    {error && <p role="alert">{error}</p>}
    {expanded && <>{events.length === 0 && !error && <p>{zh ? '尚无已记录的动态。' : 'No recorded activity yet.'}</p>}
      <ul>{latestActivities(events).slice(0, 100).map(event => <li key={event.id}>
        <div><strong>{event.title}</strong><small>{installed.find(item => item.manifest.id === event.source)?.manifest.name ?? (zh ? '历史来源' : 'Historical source')} · {event.occurredAt}</small></div>
        {event.target && <button className="quiet-button" onClick={() => window.dispatchEvent(new CustomEvent('workbench:open-document', { detail: event.target }))}>{zh ? '打开资料' : 'Open document'}</button>}
      </li>)}</ul>
      {latestActivities(events).length > 100 && <p>{zh ? '显示最近 100 条动态，完整历史保留在用户数据中。' : 'Showing the latest 100 facts; full history remains in user data.'}</p>}
    </>}
  </details>
}
