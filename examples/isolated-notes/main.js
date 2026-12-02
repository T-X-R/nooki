export async function mount({ root, host }) {
  root.innerHTML = '<main><h1></h1><p class="intro"></p><button data-action="select"></button><label><span data-label="title"></span><input maxlength="200"></label><label><span data-label="content"></span><textarea rows="18"></textarea></label><footer><button data-action="publish"></button><button data-action="open" disabled></button></footer><p role="status"></p><p role="alert"></p></main>'
  const query = selector => root.querySelector(selector)
  const title = query('input'), content = query('textarea'), status = query('[role=status]'), error = query('[role=alert]')
  const select = query('[data-action=select]'), publish = query('[data-action=publish]'), open = query('[data-action=open]')
  const key = `notes-${Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(16)).join('')}`
  const date = new Date().toISOString().slice(0, 10)
  let reference = null, busy = false
  const text = (zh, en) => host.environment.getSnapshot().language === 'zh' ? zh : en
  const render = () => {
    query('h1').textContent = text('资料笔记', 'Library notes')
    query('.intro').textContent = text('从资料库选择一篇资料，编辑副本后发布。关闭前请发布需要保留的内容。', 'Select a Library document and edit a copy. Publish anything you want to keep before closing.')
    select.textContent = content.value.trim() ? text('选择其他资料并替换编辑内容', 'Replace edits with another document') : text('选择资料并导入', 'Select and import a document')
    query('[data-label=title]').textContent = text('笔记标题', 'Note title')
    query('[data-label=content]').textContent = text('Markdown 内容', 'Markdown content')
    publish.textContent = text('发布到资料库', 'Publish to Library')
    open.textContent = text('打开已发布笔记', 'Open published note')
    select.disabled = busy; title.disabled = busy; content.disabled = busy
    publish.disabled = busy || !title.value.trim() || !content.value.trim()
    open.disabled = busy || !reference
  }
  const perform = async action => {
    busy = true; error.textContent = ''; status.textContent = ''; render()
    try { await action() }
    catch (failure) { error.textContent = failure.message }
    finally { busy = false; render() }
  }
  select.onclick = () => perform(async () => {
    const result = await host.library.requestSelection({ kinds: ['document'], purpose: text('将所选资料的副本导入笔记编辑器。', 'Import a copy of the selected document into the notes editor.'), limit: 1 })
    if (result.status === 'dismissed') return
    const source = await host.documents.readSelected(result.grant.id, result.grant.documents[0].reference.documentId)
    title.value = `${source.reference.title} — ${text('笔记', 'notes')}`.slice(0, 200)
    content.value = source.content
    status.textContent = text('已导入副本，原资料不受编辑影响。', 'Copy imported. Your edits do not change the source document.')
  })
  publish.onclick = () => perform(async () => {
    const document = { key, title: title.value.trim(), collectionKey: 'notes', collectionName: text('资料笔记', 'Library notes'), documentDate: date, content: content.value }
    await host.documents.publish(document)
    reference = { kind: 'library-document', documentId: `example.isolated-notes/notes/${date.slice(0, 4)}/${date.slice(5, 7)}/${key}`, title: document.title }
    status.textContent = text('笔记已发布，再次发布会更新同一篇笔记。', 'Note published. Publishing again updates this same note.')
  })
  open.onclick = () => perform(() => host.documents.open(reference))
  title.oninput = content.oninput = render
  render(); host.environment.subscribe(render)
}
