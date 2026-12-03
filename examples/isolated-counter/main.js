/** @param {{root:HTMLElement, host:import('./contract').IsolatedCapabilityHost}} context */
export async function mount({ root, host }) {
  let count = await host.storage.get('count') ?? 0
  root.innerHTML = '<main><h1></h1><p></p><output aria-live="polite"></output><button></button><p role="alert"></p></main>'
  const title = root.querySelector('h1'), description = root.querySelector('p'), output = root.querySelector('output'), button = root.querySelector('button'), error = root.querySelector('[role=alert]')
  const render = () => {
    const zh = host.environment.getSnapshot().language === 'zh'
    title.textContent = zh ? '私有计数器' : 'Private counter'
    description.textContent = zh ? '关闭页面再回来，计数仍会保留。' : 'Close this page and return; your count is retained.'
    button.textContent = zh ? '加一' : 'Add one'
    output.textContent = String(count)
  }
  render(); host.environment.subscribe(render)
  button.addEventListener('click', async () => {
    button.disabled = true; error.textContent = ''
    try { await host.storage.set('count', count + 1); count++; render() }
    catch (failure) { error.textContent = failure.message }
    finally { button.disabled = false }
  })
}
