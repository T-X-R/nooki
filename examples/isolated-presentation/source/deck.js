import { unzipSync, zipSync, strFromU8, strToU8 } from './vendor/fflate.js'

export const mediaType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
export const fields = ['title', 'subtitle', 'heading', 'point1', 'point2', 'point3']
const limits = [40, 80, 32, 40, 40, 40]
const ns = { p: 'http://schemas.openxmlformats.org/presentationml/2006/main', a: 'http://schemas.openxmlformats.org/drawingml/2006/main' }
export function unpack(bytes) {
  if (bytes.length > 131072) throw new Error('This example supports PPTX files up to 128 KiB.')
  let expanded = 0, count = 0
  const files = unzipSync(bytes, { filter: file => {
    expanded += file.originalSize
    if (++count > 128 || expanded > 2097152 || file.originalSize > 262144) throw new Error('Presentation exceeds the example limits.')
    return true
  } })
  if (!files['ppt/presentation.xml']) throw new Error('Select a valid PPTX presentation.')
  return files
}
function xml(bytes) {
  const value = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml')
  if (value.getElementsByTagName('parsererror').length) throw new Error('Invalid presentation XML.')
  return value
}
function editable(files) {
  if (!files['docProps/core.xml'] || !strFromU8(files['docProps/core.xml']).includes('nooki-fixed-deck-v1')) throw new Error('This editor opens presentations made with this fixed-layout template.')
  const slides = [1, 2].map(n => {
    const bytes = files[`ppt/slides/slide${n}.xml`]
    if (!bytes) throw new Error('The fixed-layout presentation is incomplete.')
    return xml(bytes)
  })
  const shapes = slides.flatMap(slide => [...slide.getElementsByTagNameNS(ns.p, 'sp')])
  const nodes = fields.map(field => {
    const matching = shapes.filter(shape => shape.getElementsByTagNameNS(ns.p, 'cNvPr')[0]?.getAttribute('name') === `deck.${field}`)
    if (matching.length !== 1) throw new Error('The editable template fields are missing or ambiguous.')
    const runs = matching[0].getElementsByTagNameNS(ns.a, 't')
    if (runs.length !== 1) throw new Error('This fixed-layout editor requires one text run per field.')
    return runs[0]
  })
  return { slides, nodes }
}
export function readDeck(bytes) {
  const { nodes } = editable(unpack(bytes))
  return Object.fromEntries(fields.map((name, index) => [name, nodes[index].textContent]))
}
export function generateDeck(source, values) {
  const files = unpack(source), { slides, nodes } = editable(files)
  for (const [index, field] of fields.entries()) {
    const value = values[field]
    if (typeof value !== 'string' || value.length > limits[index] || /[\x00-\x08\x0b-\x1f]/.test(value)) throw new Error(`Invalid ${field}; maximum ${limits[index]} characters.`)
    nodes[index].textContent = value
  }
  slides.forEach((slide, index) => { files[`ppt/slides/slide${index + 1}.xml`] = strToU8(new XMLSerializer().serializeToString(slide)) })
  // Fixed ZIP timestamps make retrying an identical saved intent byte-for-byte stable.
  const bytes = zipSync(files, { level: 6, mtime: new Date(2000, 0, 1) })
  if (bytes.length > 131072) throw new Error('Generated presentation exceeds the example limit.')
  return bytes
}
export function inspectDeck(bytes) {
  const files = unpack(bytes)
  const slides = Object.keys(files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name)).sort((a, b) => Number(a.match(/slide(\d+)/)[1]) - Number(b.match(/slide(\d+)/)[1]))
  return {
    slides: slides.map(name => [...xml(files[name]).getElementsByTagNameNS(ns.a, 't')].map(node => node.textContent)),
    image: Object.keys(files).find(name => /^ppt\/media\/.*\.png$/.test(name)) ? files[Object.keys(files).find(name => /^ppt\/media\/.*\.png$/.test(name))] : null,
  }
}
export const encode = bytes => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
export const decode = value => Uint8Array.from(atob(value), character => character.charCodeAt(0))
