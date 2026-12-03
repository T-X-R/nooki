import { fields, readDeck, generateDeck, mediaType, encode, decode } from './deck.js'
export async function mount({ root, host, contextKey, resources = {} }) {
  const zh = host.environment.getSnapshot().language === 'zh'
  let source
  if (resources.artifactGrant) {
    const grant = resources.artifactGrant, selected = await host.artifacts.readSelected(grant.id, grant.artifacts[0].reference)
    if (selected.artifact.mediaType !== mediaType) throw new Error('Select a PPTX presentation.')
    source = selected.bytes
  } else {
    const response = await fetch(new URL(['assets', 'template.pptx'].join('/'), import.meta.url))
    if (!response.ok) throw new Error('Presentation template unavailable.')
    source = new Uint8Array(await response.arrayBuffer())
  }
  const key = `deck:${contextKey}`, draft = await host.storage.get(key)
  let base = readDeck(source), values = draft?.values ?? { ...base }, intent = draft?.intent, busy = false, saved = false, writes = Promise.resolve()
  const labels = zh ? ['标题', '副标题', '内容页标题', '要点一', '要点二', '要点三'] : ['Title', 'Subtitle', 'Content heading', 'First point', 'Second point', 'Third point']
  root.innerHTML = `<main><header><p class="eyebrow">NOOKI · ${zh ? '演示文稿' : 'PRESENTATIONS'}</p><h1>${zh ? '把想法，变成两页。' : 'Turn an idea into two slides.'}</h1><p>${zh ? '修改文字，保存可独立打开的 PPTX。从资料库导出或重新打开继续编辑。' : 'Edit the text and save a standalone PPTX. Export or reopen it from the Library.'}</p></header><div class="workspace"><form>${fields.map((field, index) => `<label>${labels[index]}<input data-field="${field}" maxlength="${[40,80,32,40,40,40][index]}"></label>`).join('')}<button type="submit">${zh ? '保存 PPTX 到资料库' : 'Save PPTX to Library'}</button><p role="status"></p><p role="alert"></p></form><section aria-label="Slide preview"><article><small>01 / NOOKI</small><h2 data-preview="title"></h2><p data-preview="subtitle"></p></article><article><h2 data-preview="heading"></h2><ul>${fields.slice(3).map(field => `<li data-preview="${field}"></li>`).join('')}</ul><div class="bars" aria-hidden="true"><i></i><i></i><i></i></div></article></section></div><small>${zh ? '固定两页版式。保存生成新成果，原文件不变；卸载能力包后仍可导出。' : 'A fixed two-slide layout. Saving creates a new result and keeps the original; export remains available after package removal.'}</small></main>`
  const inputs = [...root.querySelectorAll('input')], button = root.querySelector('button'), status = root.querySelector('[role=status]'), error = root.querySelector('[role=alert]')
  const dirty = () => fields.some(field => values[field] !== base[field]) || !!intent
  const render = () => {
    inputs.forEach(input => { input.value = values[input.dataset.field]; input.disabled = busy || !!intent })
    for (const field of fields) root.querySelector(`[data-preview="${field}"]`).textContent = values[field]
    button.disabled = busy
    status.textContent = busy ? (zh ? '正在保存…' : 'Saving…') : intent ? (zh ? '结果待确认，重试将沿用原请求。' : 'Outcome unconfirmed. Retry keeps the original request.') : dirty() ? (zh ? '有未保存的更改' : 'Unsaved changes') : saved ? (zh ? '已保存，可前往资料库导出。' : 'Saved. Export from the Library.') : (zh ? '可保存到资料库' : 'Ready to save to the Library')
  }
  const persist = () => { const snapshot = structuredClone({ values, intent }); const pending = writes.then(() => host.storage.set(key, snapshot)); writes = pending.catch(() => {}); return pending }
  const save = async () => {
    if (busy) throw new Error('Save in progress.')
    busy = true; error.textContent = ''; render()
    try {
      await writes
      if (!intent) intent = { key: crypto.randomUUID(), title: values.title || 'Presentation', bytes: encode(generateDeck(source, values)) }
      await persist(); render()
      await host.artifacts.publish({ title: intent.title, fileName: 'presentation.pptx', mediaType, editor: { page: 'main', parameters: {} } }, decode(intent.bytes), { idempotencyKey: intent.key })
      await host.storage.remove(key); source = decode(intent.bytes); base = { ...values }; intent = undefined; saved = true
    } catch (cause) { error.textContent = String(cause); throw cause } finally { busy = false; render() }
  }
  const discard = async () => {
    if (busy) throw new Error('Save in progress.')
    busy = true; render()
    try { await writes; await host.storage.remove(key); values = { ...base }; intent = undefined }
    finally { busy = false; render() }
  }
  await host.page.setLeaveHandler({ inspect: () => ({ dirty: dirty(), title: values.title || 'Presentation' }), save, discard })
  inputs.forEach(input => { input.oninput = () => { values[input.dataset.field] = input.value; render(); void persist().catch(cause => { error.textContent = String(cause) }) } })
  root.querySelector('form').onsubmit = event => { event.preventDefault(); void save().catch(() => {}) }
  render()
}
