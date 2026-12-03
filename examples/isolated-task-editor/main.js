export async function mount({ root, host }) {
  root.innerHTML = '<main><h1></h1><p data-intro></p><nav><button data-action="new"></button><button data-action="select"></button><button data-action="refresh"></button></nav><section class="layout"><aside><h2 data-label="tasks"></h2><ul></ul><button data-action="more" hidden></button></aside><section><label><span data-label="title"></span><input maxlength="120"></label><label><span data-label="description"></span><textarea maxlength="20000" rows="10"></textarea></label><p data-task-status></p><button data-action="save"></button><button data-action="retry" hidden></button><details data-pending hidden><summary></summary><p></p><button data-action="discard"></button></details></section></section><p role="status"></p><p role="alert"></p></main>'
  const q = selector => root.querySelector(selector), button = name => q(`[data-action=${name}]`)
  const title = q('input'), description = q('textarea'), error = q('[role=alert]'), status = q('[role=status]')
  const text = (zh, en) => host.environment.getSnapshot().language === 'zh' ? zh : en
  let selected = null, pending = await host.storage.get('pending-save'), busy = false, cursor = null
  if (pending && (!['create', 'update'].includes(pending.method) || typeof pending.key !== 'string' || !pending.input)) throw new Error('Invalid pending save; inspect the package data before continuing.')
  const target = task => ({ item: { id: task.id, revision: task.revision }, ...(task.grantId ? { grantId: task.grantId } : {}) })
  const render = () => {
    q('h1').textContent = text('任务便签', 'Task notes')
    q('[data-intro]').textContent = text('管理本包创建或你授权的任务。仅编辑待办草稿，不启动工作或验收成果。关闭前请保存修改。', 'Manage tasks created here or explicitly selected. Edit draft notes without starting or accepting work. Save changes before closing.')
    for (const [name, zh, en] of [['new','新建草稿','New draft'],['select','选择已有任务','Choose existing task'],['refresh','刷新列表','Refresh list'],['more','加载更多','Load more'],['save','保存草稿','Save draft'],['retry','重试同一次保存','Retry same save'],['discard','放弃待确认的请求','Discard pending request']]) button(name).textContent = text(zh,en)
    for (const [name, zh, en] of [['tasks','可访问的任务','Accessible tasks'],['title','标题','Title'],['description','说明','Description']]) q(`[data-label=${name}]`).textContent = text(zh,en)
    q('[data-task-status]').textContent = selected ? `${selected.status}${selected.editable ? '' : text(' · 此任务只读', ' · Read-only task')}` : text('新待办', 'New task')
    for (const name of ['new','select']) button(name).disabled = busy || !!pending
    title.disabled = description.disabled = busy || !!pending || !!selected && !selected.editable
    button('save').disabled = busy || !!pending || !title.value.trim() || !!selected && !selected.editable
    for (const name of ['refresh','more','retry','discard']) button(name).disabled = busy
    button('retry').hidden = !pending; q('[data-pending]').hidden = !pending
    q('[data-pending] summary').textContent = text('保存结果尚未确认', 'Save outcome is not confirmed')
    q('[data-pending] p').textContent = text('请求与内容已保留，重试不会重复创建。放弃前请检查任务板：之前的请求可能已保存成功。', 'The exact request is retained; retry does not create a duplicate. Check the task board before discarding: the earlier save may have succeeded.')
  }
  const perform = async action => { if (busy) return; busy = true; error.textContent = ''; render(); try { await action() } catch (cause) { error.textContent = cause.message ?? String(cause) } finally { busy = false; render() } }
  const open = async task => { if (pending) return; selected = await host.board.get(target(task)); title.value = selected.title; description.value = selected.description; render() }
  const refresh = async (append = false) => {
    const result = await host.board.list({ limit: 50, ...(append && cursor ? { after: cursor } : {}) })
    if (!append) q('ul').replaceChildren()
    for (const task of result.items) { const li = document.createElement('li'), control = document.createElement('button'); control.textContent = task.title; control.onclick = () => perform(() => open(task)); li.append(control); q('ul').append(li) }
    cursor = result.nextCursor; button('more').hidden = !cursor
  }
  const submit = async () => {
    if (!pending) return
    const result = await host.board[pending.method](pending.input, { idempotencyKey: pending.key })
    await host.storage.remove('pending-save'); pending = null
    selected = null; title.value = ''; description.value = ''; await refresh()
    status.textContent = text('已保存到任务板。已有任务变化后需重新选择。', 'Saved to the task board. Select an existing task again after changes.')
    return result
  }
  button('new').onclick = () => { selected = null; title.value = ''; description.value = ''; status.textContent = ''; render() }
  button('select').onclick = () => perform(async () => {
    const choice = await host.board.requestSelection({ purpose: text('查看任务摘要并编辑待办标题、说明。', 'Read task summaries and edit draft titles and descriptions.'), operations: ['read', 'update'], limit: 1 })
    if (choice.status === 'selected') { await open({ ...choice.grant.items[0], grantId: choice.grant.id }); await refresh() }
  })
  button('refresh').onclick = () => perform(() => refresh())
  button('more').onclick = () => perform(() => refresh(true))
  button('save').onclick = () => perform(async () => {
    const content = { title: title.value.trim(), description: description.value }
    const intent = { method: selected ? 'update' : 'create', input: selected ? { ...target(selected), patch: content } : content, key: crypto.randomUUID() }
    await host.storage.set('pending-save', intent); pending = intent; await submit()
  })
  button('retry').onclick = () => perform(submit)
  button('discard').onclick = () => perform(async () => { await host.storage.remove('pending-save'); pending = null; selected = null; title.value = ''; description.value = ''; await refresh() })
  title.oninput = render
  render(); await refresh(); host.environment.subscribe(render)
}
