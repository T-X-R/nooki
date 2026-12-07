import { MagnifyingGlassIcon } from '@radix-ui/react-icons'

export function CapabilitySearch({ language, value, onChange }: { language: 'zh' | 'en'; value: string; onChange(value: string): void }) {
  const label = language === 'zh' ? '搜索能力包' : 'Search capabilities'
  return <label className="capability-search">
    <MagnifyingGlassIcon aria-hidden="true" />
    <input type="search" aria-label={label} placeholder={label} value={value} onChange={event => onChange(event.target.value)} />
  </label>
}
