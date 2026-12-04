import { useState, type CSSProperties } from 'react'
import { FileTextIcon, MagicWandIcon, Pencil2Icon, ChatBubbleIcon, StackIcon, ReaderIcon, DesktopIcon, CheckboxIcon, FontFamilyIcon, BarChartIcon, CodeIcon, SpeakerLoudIcon } from '@radix-ui/react-icons'
import type { CapabilityManifest } from '../../platform/capability-host.ts'
import type { Language } from '../../shared/i18n.ts'
import { useWorkbench } from '../../platform/preferences.ts'
import { iconFallback, resolveCapabilityIcon } from '../../../packages/capability-contract/src/icons.mjs'

export function capabilityCopy(capability: { manifest: CapabilityManifest }, language: Language) {
  const translation = capability.manifest.locales?.[language]
  return {
    name: translation?.name || capability.manifest.name,
    description: translation?.description ?? capability.manifest.description,
  }
}
const icons = { document: FileTextIcon, 'file-text': FileTextIcon, 'pencil-2': Pencil2Icon, 'magic-wand': MagicWandIcon, chat: ChatBubbleIcon, cards: StackIcon, notebook: ReaderIcon, presentation: DesktopIcon, checklist: CheckboxIcon, text: FontFamilyIcon, chart: BarChartIcon, code: CodeIcon, music: SpeakerLoudIcon }
export const builtinCapabilityIcons = Object.keys(icons).filter(name => name !== 'file-text')
export function CapabilityIcon({ capability, override }: { capability: { manifest: Pick<CapabilityManifest, 'id' | 'name' | 'icon'> }; override?: string | null }) {
  const { id, name, icon } = capability.manifest
  const saved = useWorkbench(state => state.capabilityIconOverrides[id])
  const source = resolveCapabilityIcon(override === null ? undefined : override ?? saved, icon)
  const [failed, setFailed] = useState<string>()
  const fallback = iconFallback(id, name)
  const Icon = icons[source as keyof typeof icons]
  return <span className={`capability-icon${source && source !== failed ? '' : ' is-monogram'}`} style={{ '--capability-icon-color': fallback.color } as CSSProperties} aria-hidden="true">
    {source && source !== failed ? source.startsWith('data:') ? <img src={source} alt="" onError={() => setFailed(source)} /> : Icon && <Icon /> : fallback.text}
  </span>
}
