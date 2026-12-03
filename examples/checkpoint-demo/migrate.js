// The Host copies only this approved package's legacy JSON values into staging.
// Existing UUID failure markers retain their names and meanings; no destructive conversion is needed.
export async function migrate({ storage, fromVersion, toVersion }) {
  if (fromVersion !== 0 || toVersion !== 1) throw new Error('Unsupported checkpoint data migration')
  await storage.set('checkpoint-migration', { from: 'legacy-1.0.0', dataVersion: 1 })
}
