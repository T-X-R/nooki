// Shared by the static packer and Host presentation. Icons are passive images, never inline markup.
export const iconNames = ['document', 'file-text', 'pencil-2', 'magic-wand', 'chat', 'cards', 'notebook', 'presentation', 'checklist', 'text', 'chart', 'code', 'music']
export const maxIconBytes = 32768
const tags = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'])
const attributes = new Set('xmlns viewBox width height fill stroke stroke-width stroke-linecap stroke-linejoin fill-rule opacity stroke-opacity fill-opacity d x y x1 y1 x2 y2 cx cy r rx ry points transform'.split(' '))
export function validateSvgIcon(source) {
  const invalid = () => { throw new Error('Icon SVG must contain only simple static geometry (maximum 32 KiB)') }
  if (typeof source !== 'string' || new TextEncoder().encode(source).length > maxIconBytes) invalid()
  const stack = []; let offset = 0, nodes = 0, shapes = 0, root = false
  for (const match of source.matchAll(/<\/?[A-Za-z][^<>]*>/g)) {
    if (source.slice(offset, match.index).trim()) invalid()
    offset = match.index + match[0].length
    const token = match[0], name = token.match(/^<\/?([A-Za-z][A-Za-z0-9-]*)/)?.[1]
    if (!tags.has(name)) invalid()
    if (token.startsWith('</')) { if (token !== `</${name}>` || stack.pop() !== name) invalid(); continue }
    if (++nodes > 128 || stack.length > 8 || (!stack.length && (root || name !== 'svg')) || (stack.length && name === 'svg')) invalid()
    if (!stack.length) root = true
    if (!['svg', 'g'].includes(name)) shapes++
    const body = token.slice(name.length + 1, token.endsWith('/>') ? -2 : -1), seen = new Set(); let at = 0
    for (const attr of body.matchAll(/\s+([A-Za-z][A-Za-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      if (body.slice(at, attr.index).trim()) invalid()
      at = attr.index + attr[0].length
      const key = attr[1], value = attr[2] ?? attr[3]
      if (!attributes.has(key) || seen.has(key) || /[<>&]/.test(value)) invalid()
      seen.add(key)
      if (key === 'xmlns' ? value !== 'http://www.w3.org/2000/svg' : ['fill', 'stroke'].includes(key) ? !/^(?:none|currentColor|#[\da-fA-F]{3}|#[\da-fA-F]{4}|#[\da-fA-F]{6}|#[\da-fA-F]{8})$/.test(value) : !/^[A-Za-z\d\s.,+()%\-]*$/.test(value)) invalid()
    }
    if (body.slice(at).trim() || (name === 'svg' && (!seen.has('xmlns') || !seen.has('viewBox')))) invalid()
    if (!token.endsWith('/>')) stack.push(name)
  }
  if (!root || !shapes || stack.length || source.slice(offset).trim()) invalid()
}
export function iconDataUrl(type, bytes) {
  if (!bytes.length || bytes.length > maxIconBytes) throw new Error('Icon exceeds 32 KiB')
  if (type === 'image/svg+xml') {
    const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    validateSvgIcon(source)
    bytes = new TextEncoder().encode(source.replaceAll('currentColor', '#73869d'))
  }
  else if (type === 'image/png') {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    if (bytes.length < 24 || ![137,80,78,71,13,10,26,10].every((v, i) => bytes[i] === v) || view.getUint32(16) < 1 || view.getUint32(20) < 1 || view.getUint32(16) > 1024 || view.getUint32(20) > 1024) throw new Error('Icon must be a PNG up to 1024 × 1024')
  } else throw new Error('Icon must be SVG or PNG')
  return `data:${type};base64,${btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))}`
}
export function resolveCapabilityIcon(override, packaged) {
  for (const value of [override, packaged]) {
    if (iconNames.includes(value)) return value
    if (typeof value !== 'string' || value.length > maxIconBytes * 1.4 + 40) continue
    const match = value.match(/^data:(image\/(?:png|svg\+xml));base64,([A-Za-z0-9+/]+={0,2})$/)
    if (!match) continue
    try { return iconDataUrl(match[1], Uint8Array.from(atob(match[2]), char => char.charCodeAt(0))) } catch { /* Fall back when a retained icon is invalid. */ }
  }
}
export function iconFallback(id, name) {
  let hash = 2166136261
  for (const char of id) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0
  const words = (name.trim() || id.replaceAll('.', ' ')).match(/[\p{L}\p{N}]+/gu) ?? ['?']
  const text = /[\u3400-\u9fff]/u.test(words[0]) ? [...words[0]].slice(0, 2).join('') : words.length > 1 ? words.slice(0, 2).map(word => [...word][0]).join('').toUpperCase() : [...words[0]].slice(0, 2).join('').toUpperCase()
  return { text, color: ['#98b8e7', '#a6c9a1', '#d2b18b', '#b9a6d9', '#8fc8c4', '#db9fb0', '#c9c18b', '#b1b9cd'][hash % 8] }
}
