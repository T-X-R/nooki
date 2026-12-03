import assert from 'node:assert/strict'
import test from 'node:test'
import { settingsSections, visibleSections } from '../src/features/settings/settings-sections.ts'

test('no section is declared twice', () => {
  const ids = settingsSections.map((section) => section.id)
  assert.deepEqual([...new Set(ids)], ids)
})

test('settings covers only what Nooki itself uses', () => {
  assert.deepEqual(settingsSections.map((section) => section.id), ['general', 'agent-access', 'access', 'local-data', 'archive', 'updates'])
})

test('a browser preview hides what it cannot look at', () => {
  assert.deepEqual(visibleSections(false).map((section) => section.id), ['general', 'local-data', 'archive'])
  assert.deepEqual(visibleSections(true).map((section) => section.id), settingsSections.map((section) => section.id))
})
