import assert from 'node:assert/strict'
import test from 'node:test'
import { matchesCapabilitySearch } from '../src/features/capabilities/capability-search.ts'

const capability = { manifest: {
  id: 'example.chat-notes', name: 'Chat notes', description: 'Collect selected messages',
  locales: { zh: { name: '聊天笔记', description: '保存会话中的内容' } },
} }

test('capability search matches names, descriptions and IDs across languages', () => {
  for (const query of ['CHAT notes', 'selected messages', 'example.chat', '聊天', '会话']) {
    assert.equal(matchesCapabilitySearch(capability, query), true, query)
  }
  assert.equal(matchesCapabilitySearch(capability, 'music'), false)
})

test('empty and padded capability searches preserve expected results', () => {
  for (const query of ['', '  ', '  chat notes  ']) assert.equal(matchesCapabilitySearch(capability, query), true)
})

test('capability search handles packages without descriptions or translations', () => {
  const minimal = { manifest: { id: 'example.music', name: 'Music' } }
  assert.equal(matchesCapabilitySearch(minimal, 'music'), true)
  assert.equal(matchesCapabilitySearch(minimal, 'notes'), false)
})
