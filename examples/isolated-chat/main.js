export async function mount({ root, host }) {
  const zh = host.environment.getSnapshot().language === 'zh', label = (en, cn) => zh ? cn : en
  let saved = await host.storage.get('chat') ?? {}, sources = [], busy = false, stop = () => {}, closed = false, abandoning = false
  const box = document.createElement('section'); box.className = 'chat-notes'
  const title = document.createElement('h1'); title.textContent = label('Chat notes', '聊天笔记')
  const intro = document.createElement('p'); intro.textContent = label('Choose notes and ask Codex. Nooki reviews each message before sending it.', '选择资料并向 Codex 提问。每条消息发送前由 Nooki 展示确认。')
  const field = document.createElement('label'); field.textContent = label('Message', '消息')
  const message = document.createElement('textarea'); message.value = saved.pending?.input.message ?? ''; field.append(message)
  const selected = document.createElement('p'), status = document.createElement('p'); status.setAttribute('role', 'status')
  const answer = document.createElement('pre'); answer.className = 'answer'
  const actions = document.createElement('div'); actions.className = 'actions'
  const buttons = []
  const button = (en, cn, action) => { const b = document.createElement('button'); b.textContent = label(en, cn); b.onclick = () => void act(action); actions.append(b); buttons.push(b); return b }
  const persist = () => host.storage.set('chat', { ...saved, ...(saved.run ? { run: { ...saved.run, result: null } } : {}) })
  const render = () => {
    if (closed) return
    const refs = saved.pending?.input.sources ?? sources
    selected.textContent = refs.length ? refs.map(r => r.title).join(' · ') : label('No sources selected', '未选择资料')
    answer.textContent = saved.run?.result?.text ?? ''
    message.disabled = busy || !!saved.pending
    for (const b of buttons) b.disabled = busy
    send.textContent = label(saved.run ? 'Refresh result' : saved.pending ? 'Resume this request' : 'Review and send', saved.run ? '刷新结果' : saved.pending ? '继续本次请求' : '审核并发送')
    next.disabled = busy || ['queued', 'running'].includes(saved.run?.status)
    publish.disabled = busy || !saved.run?.result?.text
    choose.disabled = busy || !!saved.pending

  }
  const observe = id => {
    stop(); stop = host.conversations.subscribe(id, async (run, observation) => {
      saved.run = run; saved.cursor = observation.cursor; status.textContent = `${run.status}${run.error ? ` — ${run.error}` : ''}`; render()
      await persist()
    }, error => { status.textContent = label('Observation interrupted. Wait or refresh this result. ', '状态读取中断，请稍候或刷新本次结果。') + String(error) }, { after: saved.cursor })
  }
  async function act(action) {
    if (busy) return
    busy = true; status.textContent = ''; render()
    try { await action() } catch (error) { status.textContent = `${String(error)}\n${label('Keep the request unchanged to retry. Check Host chats before starting a different request.', '重试时保留原请求。开始其他请求前，请先检查宿主聊天。')}` }
    finally { busy = false; render() }
  }
  const choose = button('Choose notes', '选择资料', async () => {
    const result = await host.library.requestSelection({ purpose: label('Share notes with a reviewed Codex message', '将资料用于待确认的 Codex 消息'), kinds: ['document'], limit: 5 })
    if (result.status === 'selected') sources = result.grant.documents.map(d => d.reference)
  })
  const send = button('Review and send', '审核并发送', async () => {
    if (saved.run) { observe(saved.run.id); return }
    if (!saved.pending) {
      if (!message.value.trim()) throw new Error(label('Enter a message', '请输入消息'))
      saved.pending = { key: crypto.randomUUID(), input: { message: message.value, sources } }
      await persist()
    }
    if (!saved.target) {
      saved.target = await host.conversations.create({ title: label('Chat notes', '聊天笔记') }, { idempotencyKey: `chat-${saved.pending.key}` })
      await persist()
    }
    const result = await host.conversations.continue({ ...saved.pending.input, target: { kind: 'conversation', id: saved.target.id } }, { idempotencyKey: saved.pending.key })
    if (result.status === 'started') { if (saved.run?.id !== result.run.id) delete saved.cursor; saved.run = result.run; await persist(); observe(result.run.id) }
    else status.textContent = label('Dismissed. Nothing was sent.', '已取消，本次未发送。')
  })
  const next = button('New message', '新消息', async () => {
    if (saved.pending && !abandoning) { abandoning = true; next.textContent = label('Checked Host chat — start new message', '已检查宿主聊天，开始新消息'); return }
    abandoning = false; next.textContent = label('New message', '新消息')
    stop(); delete saved.pending; delete saved.run; delete saved.cursor; sources = []; message.value = ''; answer.textContent = ''; status.textContent = ''; await persist()
  })
  const publish = button('Save reply to Library', '将回复保存到资料库', async () => {
    const key = `chat-${saved.run.id}`
    await host.documents.publish({ key, title: label('Chat notes reply', '聊天笔记回复'), content: saved.run.result.text, documentDate: saved.run.updatedAt.slice(0, 10), collectionKey: 'replies', collectionName: label('Chat replies', '聊天回复') })
    status.textContent = label('Saved to Library', '已保存到资料库')
  })
  box.append(title, intro, field, selected, actions, status, answer); root.replaceChildren(box); render()
  if (saved.run) observe(saved.run.id)
  return () => { closed = true; stop(); root.replaceChildren() }
}
