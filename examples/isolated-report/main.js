export async function mount({ root, host }) {
  const zh = host.environment.getSnapshot().language === 'zh'
  root.innerHTML = `<main><h1>${zh ? '带图报告' : 'Illustrated report'}</h1><p>${zh ? '图片会随正文保存在 Nooki，卸载本能力后仍可查看。' : 'Nooki keeps the image with the report, including after this package is removed.'}</p><img src="/assets/chart.png" alt="${zh ? '示例柱状图：4、8、6' : 'Sample chart: 4, 8, 6'}"><label>${zh ? '报告标题' : 'Report title'}<input maxlength="100" value="${zh ? '本周概览' : 'Weekly overview'}"></label><label>${zh ? '报告内容' : 'Report content'}<textarea rows="5">${zh ? '本报告使用三个合成示例数值：4、8、6。' : 'This report uses three synthetic example values: 4, 8, 6.'}</textarea></label><button>${zh ? '发布到资料库' : 'Publish to Library'}</button><p role="status"></p><p role="alert"></p></main>`
  const title = root.querySelector('input'), content = root.querySelector('textarea'), button = root.querySelector('button'), status = root.querySelector('[role=status]'), error = root.querySelector('[role=alert]')
  let saved = await host.storage.get('report-draft')
  if (saved) { title.value = saved.title; content.value = saved.content }
  button.onclick = async () => {
    button.disabled = true; error.textContent = ''
    try {
      const draft = { title: title.value.trim() || 'Report', content: content.value, date: saved?.date ?? new Date().toISOString().slice(0, 10) }
      await host.storage.set('report-draft', draft); saved = draft
      await host.documents.publish({ key: 'illustrated-report', title: draft.title, collectionKey: 'reports', collectionName: 'Reports', documentDate: draft.date, content: `# ${draft.title}\n\n${draft.content}\n\n![Sample chart]({{asset:chart}})`, dependencies: { chart: 'assets/chart.png' } })
      status.textContent = zh ? '已发布，图片已随正文保留。请在资料库查看。' : 'Published with its retained image. Open the report in Library.'
    } catch (cause) { error.textContent = String(cause) } finally { button.disabled = false }
  }
}
