import { inspectDeck, mediaType, encode } from './deck.js'
export async function mount({ root, host, resources = {} }) {
  const zh = host.environment.getSnapshot().language === 'zh'
  root.innerHTML = `<main><h1>${zh ? '演示文稿阅读器' : 'Presentation reader'}</h1><p>${zh ? '读取资料库中的 PPTX 文字和内嵌图片，原能力包卸载后仍可使用。' : 'Read retained PPTX text and embedded images, even after its producer is removed.'}</p><button>${zh ? '从资料库选择 PPTX' : 'Choose PPTX from Library'}</button><p role="status"></p><p role="alert"></p><section></section></main>`
  const button = root.querySelector('button'), status = root.querySelector('[role=status]'), error = root.querySelector('[role=alert]'), content = root.querySelector('section')
  const show = async grant => {
    const { artifact, bytes } = await host.artifacts.readSelected(grant.id, grant.artifacts[0].reference)
    if (artifact.mediaType !== mediaType) throw new Error('Select a PPTX presentation.')
    const deck = inspectDeck(bytes); content.replaceChildren()
    for (const [index, texts] of deck.slides.entries()) {
      const article = document.createElement('article'), heading = document.createElement('h2')
      heading.textContent = `${zh ? '第' : 'Slide '}${index + 1}${zh ? '页' : ''}`; article.append(heading)
      for (const text of texts) { const line = document.createElement('p'); line.textContent = text; article.append(line) }
      content.append(article)
    }
    if (deck.image) { const image = document.createElement('img'); image.src = `data:image/png;base64,${encode(deck.image)}`; image.alt = zh ? '文件内嵌图片' : 'Embedded presentation image'; content.append(image) }
    status.textContent = `${artifact.title} · ${deck.slides.length} ${zh ? '页，只读' : 'slides, read only'}`
  }
  button.onclick = async () => {
    button.disabled = true; error.textContent = ''
    try {
      const choice = await host.library.requestSelection({ purpose: zh ? '读取演示文稿文字和内嵌图片' : 'Read presentation text and embedded images', kinds: ['artifact'], mediaTypes: [mediaType], limit: 1 })
      if (choice.status === 'selected') await show(choice.grant)
      else status.textContent = zh ? '已取消选择。' : 'Selection cancelled.'
    } catch (cause) { error.textContent = String(cause) } finally { button.disabled = false }
  }
  if (resources.artifactGrant) await show(resources.artifactGrant)
}
