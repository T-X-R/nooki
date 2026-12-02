const symbols = ['☀', '☾', '★', '♣', '♥', '◆']
export function newGame(previous = {}, random = Math.random) {
  const deck = Array.from({ length: 12 }, (_, index) => index % 6)
  for (let index = deck.length - 1; index > 0; index--) { const other = Math.floor(random() * (index + 1)); [deck[index], deck[other]] = [deck[other], deck[index]] }
  return { schema: 1, deck, matched: [], revealed: [], turns: 0, best: previous.best ?? null, rounds: previous.rounds ?? 0 }
}
export function validateGame(value) {
  const indices = list => Array.isArray(list) && new Set(list).size === list.length && list.every(index => Number.isInteger(index) && index >= 0 && index < 12)
  if (!value || value.schema !== 1 || !Array.isArray(value.deck) || value.deck.length !== 12 || !symbols.every((_, index) => value.deck.filter(card => card === index).length === 2)
    || !indices(value.matched) || !indices(value.revealed) || value.revealed.length > 2 || value.revealed.some(index => value.matched.includes(index))
    || value.matched.some(index => value.matched.filter(other => value.deck[other] === value.deck[index]).length !== 2)
    || !Number.isSafeInteger(value.turns) || value.turns < value.matched.length / 2 || !Number.isSafeInteger(value.rounds) || value.rounds < 0
    || !(value.best === null || Number.isSafeInteger(value.best) && value.best >= 6)) throw new Error('Saved game is incompatible or damaged. Keep it for recovery rather than silently replacing it.')
  return value
}
export function revealCard(state, index) {
  if (!Number.isInteger(index) || index < 0 || index >= 12 || state.revealed.length === 2 || state.matched.includes(index) || state.revealed.includes(index)) throw new Error('Choose a hidden card.')
  const next = { ...state, revealed: [...state.revealed, index], matched: [...state.matched] }
  if (next.revealed.length === 2) {
    next.turns++
    if (state.deck[next.revealed[0]] === state.deck[index]) { next.matched.push(...next.revealed); next.revealed = [] }
    if (next.matched.length === 12) { next.best = next.best === null ? next.turns : Math.min(next.best, next.turns); next.rounds++ }
  }
  return next
}
export async function mount({ root, host }) {
  const zh = host.environment.getSnapshot().language === 'zh'
  const saved = await host.storage.get('game')
  let state = saved === null ? newGame() : validateGame(saved), busy = false, pending = saved === null ? state : null
  root.innerHTML = `<main><p class="eyebrow">NOOKI · ${zh ? '小游戏' : 'SMALL GAMES'}</p><h1>${zh ? '翻开一张，再找另一张。' : 'Turn a card. Find its pair.'}</h1><p>${zh ? '翻开两张相同的卡片。无需 AI，关闭页面后可继续。' : 'Match two cards at a time. No AI needed; close the page and return to keep playing.'}</p><div class="stats"><span data-turns></span><span data-pairs></span><span data-best></span></div><div class="board" role="group" aria-label="${zh ? '配对卡片' : 'Matching cards'}"></div><div class="actions"><button data-hide>${zh ? '翻回卡片' : 'Turn cards back'}</button><button data-new>${zh ? '新牌局' : 'New game'}</button><button data-retry hidden>${zh ? '重试保存' : 'Retry save'}</button></div><p role="status" aria-live="polite"></p><p role="alert"></p><small>${zh ? '每次翻牌自动保存。新牌局保留最佳成绩，卸载时由宿主决定是否保留私有存档。' : 'Every move is saved. A new game keeps your best score; the Host owns whether private saves are retained at uninstall.'}</small></main>`
  const board = root.querySelector('.board'), turns = root.querySelector('[data-turns]'), pairs = root.querySelector('[data-pairs]'), best = root.querySelector('[data-best]'), hide = root.querySelector('[data-hide]'), fresh = root.querySelector('[data-new]'), retry = root.querySelector('[data-retry]'), status = root.querySelector('[role=status]'), error = root.querySelector('[role=alert]')
  const names = zh ? ['太阳', '月亮', '星星', '梅花', '爱心', '菱形'] : ['Sun', 'Moon', 'Star', 'Club', 'Heart', 'Diamond']
  const back = new URL('./assets/card-back.png', import.meta.url).href
  const buttons = state.deck.map((_, index) => {
    const button = document.createElement('button'), image = document.createElement('img'), face = document.createElement('span')
    button.type = 'button'; button.dataset.card = String(index); image.src = back; image.alt = ''; button.append(image, face); board.append(button)
    button.onclick = () => void commit(revealCard(state, index))
    return button
  })
  const render = () => {
    root.dataset.matched = String(state.matched.length); root.dataset.turns = String(state.turns)
    turns.textContent = `${zh ? '步数' : 'Moves'} · ${state.turns}`; pairs.textContent = `${zh ? '配对' : 'Pairs'} · ${state.matched.length / 2} / 6`; best.textContent = `${zh ? '最佳' : 'Best'} · ${state.best ?? '—'}`
    buttons.forEach((button, index) => {
      const matched = state.matched.includes(index), visible = matched || state.revealed.includes(index)
      button.disabled = busy || !!pending || matched || state.revealed.includes(index) || state.revealed.length === 2
      button.className = matched ? 'matched' : visible ? 'revealed' : ''
      button.setAttribute('aria-label', `${zh ? '卡片' : 'Card '}${index + 1}${visible ? `: ${names[state.deck[index]]}` : ''}`)
      button.setAttribute('aria-pressed', String(visible)); button.querySelector('img').hidden = visible
      button.querySelector('span').hidden = !visible
      button.querySelector('span').textContent = visible ? symbols[state.deck[index]] : ''
    })
    hide.disabled = busy || !!pending || state.revealed.length !== 2; fresh.disabled = busy || !!pending; retry.hidden = !pending || busy
    status.textContent = busy ? (zh ? '正在保存…' : 'Saving…') : pending ? (zh ? '保存结果未确认。重试同一次操作，或重新打开读取存档。' : 'Save outcome unconfirmed. Retry this move or reopen to read the saved board.') : state.matched.length === 12 ? (zh ? `完成！用了 ${state.turns} 步。` : `Complete! ${state.turns} moves.`) : state.revealed.length === 2 ? (zh ? '这两张不同，翻回后继续。' : 'Different cards. Turn them back to continue.') : (zh ? '选择一张卡片。进度已保存。' : 'Choose a card. Progress is saved.')
  }
  async function commit(next) {
    if (busy) return
    pending = next; busy = true; error.textContent = ''; render()
    try { await host.storage.set('game', pending); state = pending; pending = null }
    catch (cause) { error.textContent = String(cause) }
    finally { busy = false; render() }
  }
  hide.onclick = () => void commit({ ...state, revealed: [] })
  fresh.onclick = () => void commit(newGame(state))
  retry.onclick = () => void commit(pending)
  render()
  if (pending) await commit(pending)
}
