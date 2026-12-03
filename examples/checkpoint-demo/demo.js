export async function run({ key, date }, { host, signal, step }) {
  await step('prepare', () => new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const abort = () => { clearTimeout(timer); reject(new Error('Cancelled')) }
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve({ prepared: true }) }, 10_000)
    signal.addEventListener('abort', abort, { once: true })
  }))
  await step('publish', async () => {
    if (!await host.storage.get(key)) {
      await host.storage.set(key, true)
      throw new Error('Deliberate first failure; retry from checkpoints. / 示例故意失败一次，请从检查点重试。')
    }
    await host.documents.publish({ key, title: 'Checkpoint demo', collectionKey: 'examples', collectionName: 'Examples', documentDate: date, content: '# Checkpoint demo\n\nPublished after a checkpoint retry.' })
    return { published: true }
  })
  return { title: 'Checkpoint demo', published: true }
}
