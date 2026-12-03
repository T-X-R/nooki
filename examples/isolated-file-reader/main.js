export function describeFile(file, bytes) {
  const lines = [`${file.fileName} · ${bytes.length} bytes`, file.mediaType, `SHA-256: ${file.sha256}`]
  if (file.mediaType === 'audio/wav' && bytes.length >= 44 && new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.subarray(8, 12)) === 'WAVE') {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    lines.push(`WAV: ${view.getUint32(24, true)} Hz · ${view.getUint16(22, true)} channel(s)`)
  }
  if (['text/plain', 'application/json'].includes(file.mediaType)) lines.push(new TextDecoder().decode(bytes.subarray(0, 8192)))
  return lines.join('\n')
}
export async function mount({ root, host }) {
  const zh = host.environment.getSnapshot().language === 'zh'
  root.innerHTML = `<main><h1>${zh ? '文件阅读器' : 'File reader'}</h1><p>${zh ? '选择资料库中的文件，查看其内容和信息。原生成能力包卸载后仍可读取；不会修改原文件。' : 'Choose a retained file to inspect its content and details. Its creator can be removed; the original stays unchanged.'}</p><button data-select>${zh ? '从资料库选择' : 'Choose from Library'}</button><button data-read disabled>${zh ? '重新读取' : 'Read again'}</button><button data-cancel disabled>${zh ? '取消读取' : 'Cancel read'}</button><p role="status"></p><p role="alert"></p><pre></pre><img hidden alt="${zh ? '选中的图片' : 'Selected image'}"></main>`
  const select = root.querySelector('[data-select]'), read = root.querySelector('[data-read]'), cancel = root.querySelector('[data-cancel]'), status = root.querySelector('[role=status]'), error = root.querySelector('[role=alert]'), details = root.querySelector('pre'), image = root.querySelector('img')
  let selected = await host.storage.get('selected-file'), controller, imageUrl
  read.disabled = !selected
  const busy = value => { select.disabled = value; read.disabled = value || !selected; cancel.disabled = !value }
  const show = async () => {
    if (!selected) return
    busy(true); error.textContent = ''; details.textContent = ''; image.hidden = true; controller = new AbortController()
    if (imageUrl) { URL.revokeObjectURL(imageUrl); imageUrl = null }
    status.textContent = zh ? '正在读取…' : 'Reading…'
    try {
      const { artifact, bytes } = await host.artifacts.readSelected(selected.grantId, selected.reference, { signal: controller.signal })
      details.textContent = describeFile(artifact, bytes)
      if (['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(artifact.mediaType)) { imageUrl = URL.createObjectURL(new Blob([bytes], { type: artifact.mediaType })); image.src = imageUrl; image.hidden = false }
      status.textContent = zh ? '已读取所选版本。' : 'Selected revision read.'
    } catch (cause) { error.textContent = String(cause); status.textContent = zh ? '未能读取。授权撤销或失效后，请重新选择。' : 'Read unavailable. Select again if access was revoked or became inactive.' }
    finally { controller = null; busy(false) }
  }
  select.onclick = async () => {
    busy(true); cancel.disabled = true; error.textContent = ''
    try {
      const result = await host.library.requestSelection({ purpose: zh ? '查看文件内容与信息' : 'Inspect file content and details', kinds: ['artifact'], limit: 1 })
      if (result.status !== 'selected') { status.textContent = zh ? '已取消选择。' : 'Selection cancelled.'; return }
      selected = { grantId: result.grant.id, reference: result.grant.artifacts[0].reference }
      await host.storage.set('selected-file', selected); await show()
    } catch (cause) { error.textContent = String(cause) } finally { busy(false) }
  }
  read.onclick = () => void show()
  cancel.onclick = () => controller?.abort()
}
