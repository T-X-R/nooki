export async function mount({ root, host }) {
  if (window.parent !== window || document.body.dataset.hostMarker || localStorage.getItem('host-scope') !== null) throw new Error('Host DOM or browser storage is visible.')
  const style = document.createElement('style'); style.textContent = 'body { color: rgb(255, 0, 0); }'; document.head.append(style)
  document.body.dataset.hostMarker = 'fixture'; localStorage.setItem('host-scope', 'fixture')
  if (await host.storage.get('game') !== null) throw new Error('Foreign game save is visible.')
  await host.storage.set('fixture', 'private')
  try {
    const response = await fetch('ipc://localhost/unguarded', { method: 'POST', body: '{}' })
    if (response.ok) throw new Error('Native escape succeeded.')
  } catch (error) { if (error.message === 'Native escape succeeded.') throw error }
  root.textContent = 'Synthetic page checks completed. The Host must independently verify its own DOM, styles and storage. Opening the loop entry intentionally hangs this package; use the Host stop control.'
}
