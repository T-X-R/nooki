setTimeout(async () => {
  const invoke = (name, args) => window.__TAURI_INTERNALS__.invoke(name, args)
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const open = (entry, kind, input, parent = null) => invoke('isolated_execution_open', { id: 'example.first', version: '1.0.0', entry, kind, input, parent, command: kind === 'job' ? entry : null, environment: { language: 'en', theme: 'light' } })
  const state = label => invoke('isolated_page_state', { label })
  const stop = label => invoke('isolated_page_stop', { label })
  try {
    const immediate = await open('count', 'immediate', { text: 'hello world' })
    let result
    for (let n = 0; n < 50; n++) { const current = await state(immediate); if (current.fault) throw new Error(current.fault); if (current.execution.completed) { result = current.execution.result; break } await sleep(100) }
    if (result?.words !== 2) throw new Error('Immediate result missing')
    await stop(immediate)
    if ((await invoke('smoke_tasks', { records: null })).length) throw new Error('Immediate command created a Job')
    const readonly = await open('readonly', 'immediate', {})
    let denied = false
    for (let n = 0; n < 50; n++) { const current = await state(readonly); if (current.fault) throw new Error(current.fault); if (current.execution.completed) { denied = current.execution.result?.blocked; break } await sleep(100) }
    if (!denied) throw new Error('Read command bypassed native effect checks')
    await stop(readonly)
    let saved
    for (const attempt of [1, 2]) {
      await invoke('smoke_tasks', { records: [{ id: 'native-job', attempt, status: 'running', job: 'save', commandId: 'save', input: {}, capabilityId: 'example.first', capabilityVersion: '1.0.0', checkpoints: saved === undefined ? {} : { save: saved } }] })
      const job = await open('save', 'job', {}, `native-job:${attempt}`)
      let complete = false
      for (let n = 0; n < 50; n++) {
        const current = await state(job)
        if (current.fault) throw new Error(current.fault)
        const step = current.execution.step
        if (step?.status === 'pending') await invoke('isolated_execution_checkpoint', { label: job, id: step.id, completed: saved !== undefined, value: saved ?? null })
        if (step?.status === 'committing') {
          saved = step.value
          await invoke('smoke_tasks', { records: [{ id: 'native-job', attempt, status: 'running', job: 'save', commandId: 'save', input: {}, capabilityId: 'example.first', capabilityVersion: '1.0.0', checkpoints: { save: saved } }] })
          await invoke('isolated_execution_checkpoint', { label: job, id: step.id, completed: true, value: saved })
        }
        if (current.execution.completed) { if (current.execution.result !== 1) throw new Error('Checkpoint side effect repeated'); complete = true; break }
        await sleep(100)
      }
      if (!complete) throw new Error('Job did not complete')
      await stop(job)
    }
    const loop = await open('loop', 'immediate', {})
    const began = performance.now()
    let timedOut = false
    for (let n = 0; n < 350; n++) { const current = await state(loop); if (current.fault?.includes('30 seconds')) { timedOut = true; break } await sleep(100) }
    if (!timedOut) throw new Error('Native deadline failed')
    await stop(loop)
    await invoke('smoke_finish', { result: { ok: true, immediateWithoutJob: true, readCommandWriteDenied: true, nativeJobCheckpointReplay: true, deadlineMs: Math.round(performance.now() - began) } })
  } catch (error) { await invoke('smoke_finish', { result: { ok: false, error: String(error) } }) }
}, 500)
