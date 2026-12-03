/** Called only by the Host installer after source approval and stopping the legacy invocation. */
export function snapshotLegacyStorage(storage: Pick<Storage, 'length' | 'key' | 'getItem'>, capabilityId: string): Record<string, unknown> {
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(capabilityId)) throw new Error('Invalid capability identity')
  const prefix = `personal-workbench:capability:${capabilityId}:`, values: Record<string, unknown> = Object.create(null)
  let total = 0, count = 0
  for (let index = 0; index < storage.length; index++) {
    const name = storage.key(index)
    if (!name?.startsWith(prefix)) continue
    const key = name.slice(prefix.length), raw = storage.getItem(name)
    if (raw === null) continue
    const bytes = new TextEncoder().encode(raw).length, keyBytes = new TextEncoder().encode(key).length
    total += bytes; count++
    if (!keyBytes || keyBytes > 256 || bytes > 256 * 1024 || total > 16 * 1024 * 1024 || count > 256) throw new Error('Legacy data exceeds isolated storage limits; export and adapt it before upgrading')
    try { values[key] = JSON.parse(raw) } catch { throw new Error('Legacy data contains invalid JSON; the original data has been preserved') }
  }
  return values
}
