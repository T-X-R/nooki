export async function mount({ root, host }) {
  const state = await host.storage.get('workflow') ?? { sources: [], date: new Date().toISOString().slice(0, 10) }
  const text = (zh, en) => host.environment.getSnapshot().language === 'zh' ? zh : en
  root.innerHTML = '<main><h1></h1><p class="intro"></p><section><button data-action="select"></button><p data-source></p><label><span data-label="instructions"></span><textarea data-instructions rows="3" maxlength="10000"></textarea></label><button data-action="generate"></button><button data-action="cancel"></button><p data-progress role="status"></p></section><section><label><span data-label="notes"></span><textarea data-notes rows="12" maxlength="5000"></textarea></label><div class="actions"><button data-action="save"></button><button data-action="publish"></button><button data-action="open"></button></div></section><section class="actions"><button data-action="task"></button><button data-action="attach"></button><button data-action="delegate"></button><button data-action="chat"></button></section><p data-status role="status"></p><p role="alert"></p></main>'
  const query = selector => root.querySelector(selector), button = name => query(`[data-action=${name}]`)
  const restart = document.createElement('button'); restart.dataset.action = 'restart'; button('cancel').after(restart)
  const instructions = query('[data-instructions]'), notes = query('[data-notes]'), status = query('[data-status]'), error = query('[role=alert]')
  instructions.value = state.agent?.input.instructions ?? text('请整理所选资料的摘要、决定和后续行动。', 'Summarize the selected documents, decisions and next actions.')
  notes.value = state.body ?? ''
  let busy = false, run = null, unsubscribe, available = false, revoked = false
  const save = () => host.storage.set('workflow', state)
  const newKey = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('')
  const render = () => {
    query('h1').textContent = text('笔记与后续工作', 'Notes and follow-up')
    query('.intro').textContent = text('选择资料后交给 Codex 整理，再保存笔记或安排后续工作。已准备的操作会保留，重开后可继续同一次操作。', 'Choose documents for Codex, then retain notes or arrange follow-up work. Prepared requests are saved so reopening continues the same operation.')
    query('[data-source]').textContent = state.sources.map(source => source.title).join(' · ')
    query('[data-label=instructions]').textContent = text('整理要求（发起后保留原请求）', 'Instructions (saved once requested)')
    query('[data-label=notes]').textContent = text('笔记（最多 5000 字符，编辑后请保存）', 'Notes (up to 5,000 characters; save your edits)')
    const labels = { select: ['选择资料', 'Choose documents'], generate: [state.agent ? '继续同一次请求' : '请 Codex 整理', state.agent ? 'Continue same request' : 'Ask Codex'], cancel: ['停止 Codex', 'Stop Codex'], save: ['保存编辑', 'Save edits'], publish: ['发布到资料库', 'Publish to Library'], open: ['打开已发布笔记', 'Open published note'], task: ['创建后续待办', 'Create follow-up todo'], attach: ['将笔记附加到任务', 'Attach notes to a task'], delegate: ['交给 Codex 独立执行', 'Delegate to Codex'], chat: ['交给聊天继续讨论', 'Hand draft to chat'] }
    for (const [name, label] of Object.entries(labels)) { button(name).textContent = text(...label); button(name).disabled = busy }
    restart.textContent = text('重新整理', 'Prepare another request')
    restart.disabled = busy || (!revoked && (!run || !['completed', 'failed', 'cancelled'].includes(run.status)))
    button('select').disabled = busy || Boolean(state.agent)
    instructions.disabled = busy || Boolean(state.agent); notes.disabled = busy
    button('generate').disabled = busy || !available || !state.sources.length
    button('cancel').disabled = busy || !run || ['completed', 'failed', 'cancelled'].includes(run.status) || run.restored
    button('save').disabled = busy || !notes.value.trim()
    button('publish').disabled = busy || !notes.value.trim()
    button('open').disabled = busy || !state.published
    button('task').disabled = busy || !notes.value.trim() || Boolean(state.task?.result)
    button('attach').disabled = busy || !state.published || Boolean(state.attach?.result)
    button('delegate').disabled = busy || !state.task?.result || Boolean(state.delegation?.result)
    button('chat').disabled = busy || !notes.value.trim()
    query('[data-progress]').textContent = run ? [run.status, run.cancellationRequested ? text('已请求停止', 'Stop requested') : '', run.progress?.awaitingInput ? text('请在宿主弹窗中回答', 'Answer in the Host dialog') : '', run.progress?.text ?? ''].filter(Boolean).join(' · ') : available ? '' : text('当前 Codex 组件或登录不可用。', 'The Codex component or login is currently unavailable.')
  }
  const act = async action => {
    busy = true; error.textContent = ''; status.textContent = ''; render()
    try { await action() } catch (failure) { error.textContent = failure.message }
    finally { busy = false; render() }
  }
  const intent = async (name, input, perform) => {
    if (!state[name]) { state[name] = { key: newKey(), input }; await save() }
    const pending = state[name]
    if (pending.result) return pending.result
    const result = await perform(pending.input, { idempotencyKey: pending.key })
    if (result.status !== 'dismissed') { pending.result = result; await save() }
    return result
  }
  const observe = id => {
    unsubscribe?.()
    unsubscribe = host.agents.subscribe(id, snapshot => {
      run = snapshot
      if (snapshot.status === 'completed' && (!state.body || state.replaceNotes)) {
        state.replaceNotes = false
        state.body = snapshot.result.data.notes; notes.value = state.body
        void save().catch(failure => { error.textContent = failure.message })
      }
      if (snapshot.error) error.textContent = snapshot.error.message
      render()
    }, failure => {
      revoked = failure.code === 'PERMISSION_DENIED'
      error.textContent = revoked ? text('旧请求的访问权已撤销。可重新整理并选择资料。', 'Access to the previous request was revoked. Prepare another request and choose documents again.') : failure.message
      render()
    })
  }
  button('select').onclick = () => act(async () => {
    const selected = await host.library.requestSelection({ kinds: ['document'], purpose: text('让 Codex 整理笔记，并用于后续待办和聊天。', 'Prepare notes with Codex and retain inputs for follow-up tasks and chat.'), limit: 3 })
    if (selected.status !== 'selected') return
    state.sources = selected.grant.documents.map(document => document.reference); await save()
  })
  button('generate').onclick = () => act(async () => {
    const result = await intent('agent', { agentId: 'codex', instructions: instructions.value, sources: state.sources, outputSchema: { type: 'object', properties: { notes: { type: 'string', minLength: 1, maxLength: 5000 } }, required: ['notes'], additionalProperties: false } }, (input, options) => host.agents.start(input, options))
    if (result.status === 'started') { run = result.run; observe(run.id) }
  })
  button('cancel').onclick = () => act(async () => { run = await host.agents.cancel(run.id) })
  restart.onclick = () => act(async () => {
    // Retain the current notes and all published/handed-off work while preparing a new request.
    delete state.agent; state.replaceNotes = true
    if (revoked) state.sources = []
    await save(); unsubscribe?.(); run = null; revoked = false
  })
  button('save').onclick = () => act(async () => { state.body = notes.value; await save(); status.textContent = text('编辑已保存。', 'Edits saved.') })
  button('publish').onclick = () => act(async () => {
    state.body = notes.value; state.documentKey ??= newKey(); await save()
    const title = text('整理笔记', 'Prepared notes'), date = state.date
    await host.documents.publish({ key: state.documentKey, title, collectionKey: 'notes', collectionName: text('笔记与后续工作', 'Notes and follow-up'), documentDate: date, content: state.body })
    state.published = { kind: 'library-document', documentId: `example.isolated-work/notes/${date.slice(0, 4)}/${date.slice(5, 7)}/${state.documentKey}`, title }; await save()
    status.textContent = text('已发布，原资料保持不变。', 'Published; source documents are unchanged.')
  })
  button('open').onclick = () => act(() => host.documents.open(state.published))
  button('task').onclick = () => act(async () => {
    state.body = notes.value; await save()
    const item = await intent('task', { title: text('笔记后续工作', 'Follow up on notes'), description: state.body, sources: state.sources }, (input, options) => host.board.create(input, options))
    status.textContent = text('待办已创建，尚未启动执行。', 'Todo created; execution has not started.')
    state.task.item = item; await save()
  })
  button('attach').onclick = () => act(async () => {
    if (!state.attach) {
      const selected = await host.board.requestSelection({ purpose: text('把已发布笔记的副本附加到任务。', 'Attach a retained copy of the published notes.'), operations: ['attachDelivery'], limit: 1 })
      if (selected.status !== 'selected') return
      const { id, revision } = selected.grant.items[0]
      state.attach = { key: newKey(), input: { grantId: selected.grant.id, item: { id, revision }, title: state.published.title, documents: [state.published] } }; await save()
    }
    const result = await intent('attach', null, (input, options) => host.board.attachDelivery(input, options))
    if (state.task?.result.id === result.item.id) { state.task.item = result.item; await save() }
    status.textContent = text('成果已附加，任务尚未启动执行。', 'Delivery attached; execution has not started.')
  })
  button('delegate').onclick = () => act(async () => {
    const result = await intent('delegation', { item: state.task.item ?? state.task.result, ...(state.agent?.result ? { sourceRunId: state.agent.result.run.id } : {}) }, (input, options) => host.board.requestDelegation(input, options))
    if (result.status === 'delegated') status.textContent = text('任务已交接，请在任务板跟进。', 'Work delegated; follow it on the task board.')
  })
  button('chat').onclick = () => act(async () => {
    state.body = notes.value; await save()
    const result = await intent('handoff', { title: text('讨论笔记', 'Discuss notes'), text: state.body, sources: state.sources }, (input, options) => host.conversations.handoff(input, options))
    if (result.status === 'handedOff') status.textContent = text('草稿已交接，发送仍由你决定。', 'Draft handed off; you decide whether to send it.')
  })
  notes.oninput = render
  try { available = (await host.agents.listAvailable()).some(agent => agent.id === 'codex') } catch (failure) { error.textContent = failure.message }
  if (state.agent?.result?.run?.id) observe(state.agent.result.run.id)
  render(); host.environment.subscribe(render)
}
