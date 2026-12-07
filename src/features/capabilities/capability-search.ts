import type { CapabilityManifest } from '../../platform/capability-host.ts'

export function matchesCapabilitySearch({ manifest }: { manifest: Pick<CapabilityManifest, 'id' | 'name' | 'description' | 'locales'> }, query: string) {
  const term = query.trim().toLowerCase()
  if (!term) return true
  const fields = [manifest.id, manifest.name, manifest.description,
    ...Object.values(manifest.locales ?? {}).flatMap(copy => [copy.name, copy.description])]
  return fields.some(value => value?.toLowerCase().includes(term))
}
