export async function mount({ root, host, contextKey, resources = {} }) {
  const zh = host.environment.getSnapshot().language === 'zh'
  let title = '', content = '', key = `draft:${contextKey}`
  if (resources.artifactGrant) {
    const grant = resources.artifactGrant, reference = grant.artifacts[0].reference
    const { artifact, bytes } = await host.artifacts.readSelected(grant.id, reference)
    if (!['text/plain', 'application/json'].includes(artifact.mediaType) || bytes.length > 64000) throw new Error('This editor supports text/JSON files up to 64 KB.')
    title = reference.title; content = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } else if (resources.documentGrant) {
    const grant = resources.documentGrant, reference = grant.documents[0].reference
    const source = await host.documents.readSelected(grant.id, reference.documentId)
    if (new TextEncoder().encode(source.content).length > 64000) throw new Error('This editor supports text up to 64 KB.')
    title = reference.title; content = source.content
  }
  let base = { title, content }, draft = await host.storage.get(key), intent = draft?.intent, busy = false, writes = Promise.resolve()
  if (draft) { title = draft.title; content = draft.content }
  root.innerHTML = `<main><h1>${zh ? '文本编辑器' : 'Text editor'}</h1><label>${zh ? '标题' : 'Title'}<input maxlength="60"></label><label>${zh ? '正文' : 'Content'}<textarea maxlength="16000" rows="14"></textarea></label><button data-save>${zh ? '保存到资料库' : 'Save to Library'}</button><p role="status"></p><p role="alert"></p><small>${zh ? '草稿按来源分别保留。保存会生成新的文件，原成果不变；从资料库可重新打开编辑器。' : 'Drafts are kept separately for each source. Saving creates a new file and keeps the original. Reopen its editor from the Library.'}</small></main>`
  const titleInput = root.querySelector('input'), textInput = root.querySelector('textarea'), saveButton = root.querySelector('[data-save]'), status = root.querySelector('[role=status]'), error = root.querySelector('[role=alert]')
  const dirty = () => title !== base.title || content !== base.content || !!intent
  const render = () => { titleInput.value = title; textInput.value = content; titleInput.disabled = textInput.disabled = busy || !!intent; saveButton.disabled = busy; status.textContent = intent ? (zh ? '保存结果待确认；重试会使用原请求。' : 'Save outcome unconfirmed; retry uses the same request.') : dirty() ? (zh ? '有未保存的更改' : 'Unsaved changes') : (zh ? '已保存' : 'Saved') }
  const persist = () => { const value = { title, content, intent }; const pending = writes.then(() => host.storage.set(key, value)); writes = pending.catch(() => {}); return pending }
  const save = async () => {
    if (busy) throw new Error('Save in progress. Please wait.')
    busy = true; error.textContent = ''; render()
    try {
      await writes
      if (!intent) intent = { key: `save-${Date.now()}-${Math.random().toString(36).slice(2)}`, title, content }
      await persist(); render()
      await host.artifacts.publish({ title: intent.title.trim() || 'Note', fileName: 'note.txt', mediaType: 'text/plain', editor: { page: 'main', parameters: {} } }, new TextEncoder().encode(intent.content), { idempotencyKey: intent.key })
      await host.storage.remove(key); base = { title, content }; intent = undefined
    } catch (cause) { error.textContent = String(cause); throw cause } finally { busy = false; render() }
  }
  const discard = async () => {
    if (busy) throw new Error('Save in progress. Please wait.')
    await writes; await host.storage.remove(key); intent = undefined; title = base.title; content = base.content; render()
  }
  await host.page.setLeaveHandler({ inspect: () => ({ dirty: dirty(), title: title || (zh ? '新草稿' : 'New draft') }), save, discard })
  titleInput.oninput = textInput.oninput = () => { title = titleInput.value; content = textInput.value; render(); void persist().catch(cause => { error.textContent = String(cause) }) }
  saveButton.onclick = () => { void save().catch(() => {}) }
  render()
}
