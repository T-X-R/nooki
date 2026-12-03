import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame, revealCard, validateGame } from '../examples/isolated-game/main.js'

test('a game restores mismatches and completes once while retaining best score across new rounds', () => {
  let game = newGame({}, () => 0)
  const first = 0, different = game.deck.findIndex(card => card !== game.deck[first])
  game = revealCard(revealCard(game, first), different)
  assert.equal(game.turns, 1)
  assert.equal(game.matched.length, 0)
  assert.deepEqual(validateGame(JSON.parse(JSON.stringify(game))), game)
  assert.throws(() => revealCard(game, 2))
  game = { ...game, revealed: [] }
  for (let card = 0; card < 6; card++) {
    const pair = game.deck.flatMap((value, index) => value === card ? [index] : [])
    game = revealCard(revealCard(game, pair[0]), pair[1])
  }
  assert.equal(game.turns, 7); assert.equal(game.best, 7); assert.equal(game.rounds, 1)
  assert.equal(game.matched.length, 12); assert.throws(() => revealCard(game, 0))
  const next = newGame(game, () => .5)
  assert.equal(next.best, 7); assert.equal(next.rounds, 1); assert.equal(next.turns, 0)
  assert.equal(validateGame(next), next)
  assert.throws(() => validateGame({ ...next, schema: 2 }))
  assert.throws(() => validateGame({ ...next, deck: Array(12).fill(0) }))
})
