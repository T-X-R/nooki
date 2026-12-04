import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const catalog = JSON.parse(await readFile(join(skill, 'templates.json'), 'utf8'))
const [destination, id, flag, choice] = process.argv.slice(2)
if (destination === '--list') {
  for (const [name, description] of Object.entries(catalog.templates)) console.log(`${name}${name === catalog.default ? ' (default)' : ''}: ${description}`)
  process.exit(0)
}
const template = choice ?? catalog.default
if (!destination || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(id ?? '') || id.startsWith('workbench.') || (flag !== undefined && (flag !== '--template' || !choice)) || !Object.hasOwn(catalog.templates, template) || process.argv.slice(2).length !== (flag ? 4 : 2)) {
  throw new Error('Usage: node create-capability.mjs <new-directory> <reverse.domain.id> [--template name]; use --list for templates')
}
let files = {}
try { await readFile(join(skill, 'assets/starter/contract/index.ts')) }
catch {
  // The repository source skill assembles exactly the same resources as the distributed kit.
  const { kitFiles } = await import('../../../scripts/build-capability-kit.mjs')
  files = await kitFiles()
}
if (!Object.keys(files).length) {
  const collect = async (directory, prefix) => {
    for (const item of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, item.name), name = prefix + item.name
      if (item.isDirectory()) await collect(path, name + '/')
      else if (item.isFile()) files[name] = await readFile(path, 'utf8')
      else throw new Error(`Kit resource is not a regular file: ${name}`)
    }
  }
  await collect(join(skill, 'assets/starter'), 'assets/starter/')
  if (template !== 'legacy') await collect(join(skill, 'assets', template), `assets/${template}/`)
}
const target = resolve(destination)
// Never merge a generated project into existing work.
await mkdir(target)
for (const prefix of ['assets/starter/', ...(template === 'legacy' ? [] : [`assets/${template}/`])]) {
  for (const [name, content] of Object.entries(files)) {
    if (!name.startsWith(prefix)) continue
    const relative = name.slice(prefix.length)
    if (template !== 'legacy' && ['index.tsx', 'preview/main.tsx'].includes(relative)) continue
    const file = join(target, relative)
    await mkdir(dirname(file), { recursive: true }); await writeFile(file, content)
  }
}
const manifest = JSON.parse(await readFile(join(target, 'manifest.json'), 'utf8'))
manifest.id = id
if (template !== 'legacy') {
  manifest.minPlatformVersion = '0.45.0'
  manifest.icon = 'assets/icon.svg'
  manifest.assets['assets/icon.svg'] = 'image/svg+xml'
  let hash = 2166136261
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0
  const color = ['#98b8e7','#a6c9a1','#d2b18b','#b9a6d9','#8fc8c4','#db9fb0'][hash % 6]
  const cells = []
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
    if ((hash >>> (y * 3 + x)) & 1) for (const column of x === 2 ? [2] : [x, 4 - x]) cells.push(`<rect x="${4 + column * 3}" y="${4 + y * 3}" width="3" height="3" rx="0.7"/>`)
  }
  if (!cells.length) cells.push('<circle cx="12" cy="12" r="7"/>')
  await mkdir(join(target, 'assets'), { recursive: true })
  await writeFile(join(target, 'assets/icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${color}">${cells.join('')}</svg>\n`)
}
await writeFile(join(target, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
if (template !== 'legacy') {
  await writeFile(join(target, 'index.html'), '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Nooki package preview</title></head><body><div id="preview-toolbar"></div><div id="root"></div><script type="module" src="/preview/isolated.ts"></script></body></html>\n')
}
console.log(`Created ${target} (${template})\nNext: ${template === 'legacy' ? 'choose a built-in manifest.icon name' : 'design assets/icon.svg for the requested capability'}, then npm install, npm run dev, npm run check, npm run pack`)
