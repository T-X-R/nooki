export function makeTone(frequency) {
  const rate = 32000, samples = rate, bytes = new Uint8Array(44 + samples * 2), view = new DataView(bytes.buffer)
  const text = (offset, value) => { for (let n = 0; n < value.length; n++) bytes[offset + n] = value.charCodeAt(n) }
  text(0, 'RIFF'); view.setUint32(4, bytes.length - 8, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true)
  view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, samples * 2, true)
  for (let n = 0; n < samples; n++) view.setInt16(44 + n * 2, Math.sin(n / rate * Math.PI * 2 * frequency) * Math.sin(Math.PI * n / samples) ** 2 * 12000, true)
  return bytes
}
export async function mount({ root, host }) {
  const zh = host.environment.getSnapshot().language === 'zh'
  root.innerHTML = `<main><h1>${zh ? '生成一段声音' : 'Make a sound'}</h1><p>${zh ? '生成一秒钟的原创音调，保存到资料库后可导出 WAV。无需 Agent。' : 'Create an original one-second tone and retain it in the Library as a WAV. No Agent needed.'}</p><label>${zh ? '标题' : 'Title'}<input data-title maxlength="60" value="${zh ? '我的音调' : 'My tone'}"></label><label>${zh ? '音高' : 'Frequency'}<input data-frequency type="range" min="220" max="880" step="55" value="440"></label><button data-save>${zh ? '生成并保存' : 'Generate and save'}</button><button data-cancel disabled>${zh ? '取消' : 'Cancel'}</button><p role="status"></p><p role="alert"></p><small>${zh ? '保存后打开“资料库 → 文件成果”查看和导出。卸载本能力不会删除已保存的声音。' : 'After saving, open Library → Generated files to view and export. Removing this package keeps saved sounds.'}</small></main>`
  const save = root.querySelector('[data-save]'), cancel = root.querySelector('[data-cancel]'), title = root.querySelector('[data-title]'), frequency = root.querySelector('[data-frequency]'), status = root.querySelector('[role=status]'), error = root.querySelector('[role=alert]')
  let pending = await host.storage.get('pending-file'), controller
  const render = () => { title.disabled = frequency.disabled = !!pending; save.textContent = pending ? (zh ? '继续保存原请求' : 'Continue original save') : (zh ? '生成并保存' : 'Generate and save') }
  render()
  cancel.onclick = () => controller?.abort()
  save.onclick = async () => {
    save.disabled = true; cancel.disabled = false; error.textContent = ''; controller = new AbortController()
    try {
      if (!pending) pending = { key: `tone-${Date.now()}-${Math.random().toString(36).slice(2)}`, title: title.value.trim() || 'Tone', frequency: Number(frequency.value) }
      await host.storage.set('pending-file', pending); render(); status.textContent = zh ? '正在保存…' : 'Saving…'
      const reference = await host.artifacts.publish({ title: pending.title, fileName: 'tone.wav', mediaType: 'audio/wav' }, makeTone(pending.frequency), { idempotencyKey: pending.key, signal: controller.signal })
      await host.storage.set('last-file', reference); await host.storage.remove('pending-file'); pending = null
      status.textContent = zh ? '已保存。前往资料库的“文件成果”导出。' : 'Saved. Export from Generated files in the Library.'
    } catch (cause) { error.textContent = String(cause); status.textContent = zh ? '尚未确认保存结果。继续时沿用原请求。' : 'Save outcome is unconfirmed. Continue with the same request.' }
    finally { controller = null; save.disabled = false; cancel.disabled = true; render() }
  }
}
