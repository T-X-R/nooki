import test from 'node:test'
import assert from 'node:assert/strict'
import { validateSvgIcon, iconFallback, iconDataUrl, resolveCapabilityIcon } from '../packages/capability-contract/src/icons.mjs'
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 12 L10 18 L20 6" fill="none" stroke="#83b6a4" stroke-width="2"/></svg>'
test('simple SVG icons are bounded static geometry, never executable or external content', () => {
  validateSvgIcon(svg)
  for (const source of [svg.replace('<path', '<script/><path'), svg.replace('<path', '<foreignObject/><path'), svg.replace('<path', '<image href="https://example.com/a.png"/><path'), svg.replace('fill="none"', 'fill="url(https://example.com/a.svg)"'), svg.replace('<path', '<path onload="alert(1)"'), svg.replace('<path', '<path style="fill:red"'), svg.replace('viewBox=', 'xmlns:x="urn:x" viewBox='), svg + svg, svg.replace('</svg>', ''), '<!DOCTYPE svg>' + svg, svg.replace('M4 12', 'M4 &amp; 12'), svg.repeat(300)]) assert.throws(() => validateSvgIcon(source))
})
test('default identities are stable by package ID and useful for Chinese, English and empty names', () => {
  assert.deepEqual(iconFallback('example.notes', '资料笔记'), iconFallback('example.notes', '资料笔记'))
  assert.equal(iconFallback('example.notes', '资料笔记').text, '资料')
  assert.equal(iconFallback('example.notes', 'Text tools').text, 'TT')
  assert.equal(iconFallback('example.notes', '').text, 'EN')
  assert.equal(iconFallback('example.notes', '资料笔记').color, iconFallback('example.notes', 'Renamed').color)
})
test('icons resolve user override, package icon and deterministic fallback in that order', () => {
  assert.equal(resolveCapabilityIcon('chat', 'document'), 'chat')
  assert.equal(resolveCapabilityIcon(undefined, 'document'), 'document')
  assert.equal(resolveCapabilityIcon('https://example.com/icon.png', 'document'), 'document')
  assert.equal(resolveCapabilityIcon(undefined, 'unrecognized'), undefined)
  const url = iconDataUrl('image/svg+xml', new TextEncoder().encode(svg))
  assert.equal(resolveCapabilityIcon(undefined, url), url)
  assert.throws(() => iconDataUrl('image/svg+xml', new TextEncoder().encode('<svg><script/></svg>')))
  assert.throws(() => iconDataUrl('image/png', new Uint8Array([1, 2, 3])))
})
test('local icon choices persist by package ID and restoring one does not erase another', async () => {
  const values = new Map<string,string>()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key:string) => values.get(key) ?? null, setItem: (key:string,value:string) => { if (value.includes('example.full')) throw new Error('Quota exceeded'); values.set(key,value) }, removeItem: (key:string) => values.delete(key) } })
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage } })
  try {
    const { useWorkbench } = await import('../src/platform/preferences.ts')
    useWorkbench.getState().setCapabilityIcon('example.notes', 'notebook')
    useWorkbench.getState().setCapabilityIcon('example.peer', 'chat')
    useWorkbench.getState().setView('capabilities')
    assert.equal(JSON.parse(values.get('personal-workbench-preferences')!).state.capabilityIconOverrides['example.notes'], 'notebook')
    useWorkbench.getState().setCapabilityIcon('example.notes')
    assert.deepEqual(useWorkbench.getState().capabilityIconOverrides, { 'example.peer': 'chat' })
    assert.throws(() => useWorkbench.getState().setCapabilityIcon('example.full', 'chart'), /Quota/)
    assert.deepEqual(useWorkbench.getState().capabilityIconOverrides, { 'example.peer': 'chat' })
    useWorkbench.getState().setView('settings')
  } finally { if (previous) Object.defineProperty(globalThis, 'localStorage', previous); else Reflect.deleteProperty(globalThis, 'localStorage'); if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow); else Reflect.deleteProperty(globalThis, 'window') }
})
