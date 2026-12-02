/** @type {import('../../packages/capability-contract/src/index.ts').IsolatedCommand['run']} */
export function run({ text }) {
  return { characters: Array.from(text).length, words: text.trim() ? text.trim().split(/\s+/u).length : 0, lines: text ? text.split(/\r?\n/u).length : 0 }
}
