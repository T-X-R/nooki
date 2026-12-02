export async function run(input, { host, step, signal, executionId }) {
  const draft = await step('draft', async () => {
    const begun = await host.agents.start(input.agent, { idempotencyKey: executionId })
    if (begun.status !== 'started') throw new Error('Draft generation was dismissed')
    let run = begun.run
    while (['approved', 'running', 'unknown'].includes(run.status)) {
      signal.throwIfAborted()
      await new Promise(resolve => setTimeout(resolve, 1000))
      signal.throwIfAborted(); run = await host.agents.get(run.id)
    }
    if (run.status !== 'completed' || typeof run.result?.data?.draft !== 'string') throw new Error(run.error?.message ?? `Codex draft ${run.status}`)
    return run.result.data.draft
  })
  return { title: input.title, draft, date: new Date().toISOString().slice(0, 10) }
}
