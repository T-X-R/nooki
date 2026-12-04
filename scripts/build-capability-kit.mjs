import { readdir, readFile, mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { createIsolatedHost } from '../packages/capability-contract/src/isolated-host.mjs'
import { validateArchiveManifest } from './package-format2.mjs'
import { execFileSync } from 'node:child_process'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export function validateContractConsistency({ schema, compatibility, types, sdkServices }) {
  const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
  const permissions = schema.properties.permissions.items.enum
  const declared = [...(types.match(/export type CapabilityPermission = ([^\n]+)/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map(match => match[1])
  if (!same(permissions, Object.keys(compatibility.permissions)) || !same(permissions, declared)) throw new Error('Capability permission drift between schema, compatibility and SDK')
  if (!same(Object.keys(compatibility.services), sdkServices.filter(name => name !== 'runtime'))) throw new Error('Capability service drift between compatibility and isolated SDK')
  for (const rule of Object.values(compatibility.services)) {
    if (rule.anyPermission.some(name => !permissions.includes(name))) throw new Error('Compatibility service requires an unknown permission')
  }
}

export async function kitFiles() {
  const files = {}
  const collect = async (directory, prefix = '') => {
    for (const item of await readdir(directory, { withFileTypes: true })) {
      if (['node_modules', 'dist', '.DS_Store'].includes(item.name)) continue
      const name = prefix + item.name
      if (item.isDirectory()) await collect(join(directory, item.name), `${name}/`)
      else if (item.isFile()) files[name] = await readFile(join(directory, item.name), 'utf8')
      else throw new Error(`Kit resources must be regular files: ${name}`)
    }
  }
  await collect(join(root, 'skills/workbench-capability-dev'))
  const kit = JSON.parse(files['kit.json'])
  files['assets/starter/workbench.json'] = files['kit.json']
  const platform = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  if (kit.platformVersion !== platform.version) throw new Error('Update kit compatibility for this Nooki version')
  const starter = JSON.parse(files['assets/starter/package.json'])
  for (const group of ['dependencies', 'devDependencies']) {
    for (const name of Object.keys(starter[group])) {
      if (platform[group]?.[name]) starter[group][name] = platform[group][name]
    }
  }
  files['assets/starter/package.json'] = `${JSON.stringify(starter, null, 2)}\n`
  for (const [source, target] of [
    ['packages/capability-contract/src/compatibility.json', 'assets/starter/contract/compatibility.json'],
    ['packages/capability-contract/src/index.ts', 'assets/starter/contract/index.ts'],
    ['packages/capability-contract/src/icons.mjs', 'assets/starter/contract/icons.mjs'],
    ['packages/capability-contract/src/isolated-host.mjs', 'assets/starter/contract/isolated-host.mjs'],
    ['packages/capability-contract/src/references.ts', 'assets/starter/contract/references.ts'],
    ['packages/capability-ui/src/index.tsx', 'assets/starter/ui/index.tsx'],
    ['packages/capability-ui/src/style.css', 'assets/starter/ui/style.css'],
    ['scripts/package-capability.mjs', 'assets/starter/scripts/package-capability.mjs'],
    ['scripts/package-format2.mjs', 'assets/starter/scripts/package-format2.mjs'],
    ['packages/capability-contract/src/archive-v2.schema.json', 'assets/starter/contract/archive-v2.schema.json'],
    ['packages/capability-contract/README.md', 'references/contract.md'],
    ...['manifest.json','main.js','demo.js','migrate.js','style.css','README.md'].map(name => [`examples/checkpoint-demo/${name}`, `assets/isolated-checkpoint/${name}`]),
    ...['manifest.json','main.js','style.css','README.md'].map(name => [`examples/isolated-counter/${name}`, `assets/isolated-page/${name}`]),
    ...['manifest.json','main.js','collect.js','assemble.js','style.css','README.md'].map(name => [`examples/isolated-job-notes/${name}`, `assets/isolated-job-notes/${name}`]),
    ...['manifest.json','main.js','draft.js','style.css','README.md'].map(name => [`examples/isolated-weekly-report/${name}`, `assets/isolated-weekly-report/${name}`]),
    ...['manifest.json','main.js','style.css','README.md'].map(name => [`examples/isolated-chat/${name}`, `assets/isolated-chat/${name}`]),
    ...['manifest.json','main.js','style.css','README.md'].map(name => [`examples/isolated-task-editor/${name}`, `assets/isolated-task-editor/${name}`]),
    ...['manifest.json','main.js','style.css','README.md'].map(name => [`examples/isolated-notes/${name}`, `assets/isolated-notes/${name}`]),
    ...['manifest.json','main.js','style.css','README.md'].map(name => [`examples/isolated-work/${name}`, `assets/isolated-work/${name}`]),
    ...['manifest.json','count.js','collect.js','README.md'].map(name => [`examples/isolated-text/${name}`, `assets/isolated-text/${name}`]),
    ...['manifest.json','main.js','style.css','create-chart.mjs','README.md'].map(name => [`examples/isolated-report/${name}`, `assets/isolated-report/${name}`]),
    ...['manifest.json','main.js','style.css','README.md'].map(name => [`examples/isolated-editor/${name}`, `assets/isolated-editor/${name}`]),
    ...['manifest.json','main.js','style.css','README.md'].map(name => [`examples/isolated-file-reader/${name}`, `assets/isolated-file-reader/${name}`]),
    ...['manifest.json','main.js','style.css','README.md'].map(name => [`examples/isolated-files/${name}`, `assets/isolated-files/${name}`]),
    ...['manifest.json','main.js','playback.js','play.js','pause.js','stop.js','style.css','create-demo-audio.mjs','README.md'].map(name => [`examples/isolated-music/${name}`, `assets/isolated-music/${name}`]),
    ...["manifest.json", "reader-manifest.json", "main.js", "create.js", "reader.js", "style.css", "package.json", "build.mjs", "prepare-reader.mjs", "create-template.mjs", "create-template.py", "README.md", "assets/fflate-license.txt", "assets/python-pptx-license.txt", "source/main.js", "source/create.js", "source/reader.js", "source/deck.js", "source/vendor/fflate.js"].map(name => [`examples/isolated-presentation/${name}`, `assets/isolated-presentation/${name}`]),
    ...['manifest.json','main.js','style.css','create-assets.mjs','README.md'].map(name => [`examples/isolated-game/${name}`, `assets/isolated-game/${name}`]),
    ...['manifest.json','main.js','loop.js','README.md'].map(name => [`examples/isolated-runtime-fixture/${name}`, `assets/isolated-runtime-fixture/${name}`]),
    ['INFRASTRUCTURE.md', 'references/infrastructure.md'],
  ]) files[target] = await readFile(join(root, source), 'utf8')
  files['assets/starter/scripts/package-format2.mjs'] = files['assets/starter/scripts/package-format2.mjs'].replaceAll('../packages/capability-contract/src/', '../contract/')
  files['assets/starter/ui/index.tsx'] = files['assets/starter/ui/index.tsx'].replace('../../capability-contract/src', '../contract')
  files['references/contract.md'] = files['references/contract.md'].replaceAll('../../examples/checkpoint-demo/README.md', '../assets/isolated-checkpoint/README.md').replaceAll('../../examples/isolated-weekly-report/README.md', '../assets/isolated-weekly-report/README.md').replaceAll('../../examples/isolated-chat/README.md', '../assets/isolated-chat/README.md').replaceAll('../../examples/isolated-job-notes/README.md', '../assets/isolated-job-notes/README.md').replaceAll('../../examples/isolated-task-editor/README.md', '../assets/isolated-task-editor/README.md').replaceAll('../../examples/isolated-game/README.md', '../assets/isolated-game/README.md').replaceAll('../../examples/isolated-presentation/README.md', '../assets/isolated-presentation/README.md').replaceAll('../../examples/isolated-editor/README.md', '../assets/isolated-editor/README.md').replaceAll('../../examples/isolated-file-reader/README.md', '../assets/isolated-file-reader/README.md').replaceAll('../../examples/isolated-report/README.md', '../assets/isolated-report/README.md').replaceAll('../../examples/isolated-files/README.md', '../assets/isolated-files/README.md').replaceAll('../../examples/isolated-music/README.md', '../assets/isolated-music/README.md').replaceAll('../../examples/isolated-text/README.md', '../assets/isolated-text/README.md').replaceAll('../../examples/isolated-counter/README.md', '../assets/isolated-page/README.md').replaceAll('../../examples/isolated-work/README.md', '../assets/isolated-work/README.md').replaceAll('../../examples/isolated-notes/README.md', '../assets/isolated-notes/README.md').replaceAll('src/archive-v2.schema.json', '../assets/starter/contract/archive-v2.schema.json').replaceAll('../../INFRASTRUCTURE.md', 'infrastructure.md').replaceAll('../../packages/capability-contract/src', '../assets/starter/contract')
  const compatibility = JSON.parse(files['assets/starter/contract/compatibility.json'])
  validateContractConsistency({ schema: JSON.parse(files['assets/starter/contract/archive-v2.schema.json']), compatibility, types: files['assets/starter/contract/index.ts'], sdkServices: Object.keys(await createIsolatedHost(async () => ({ language: 'en', theme: 'light' }))) })
  const templates = JSON.parse(files['templates.json'])
  for (const name of Object.keys(templates.templates)) {
    const manifest = files[`assets/${name === 'legacy' ? 'starter' : name}/manifest.json`]
    if (!manifest) throw new Error(`Missing capability template: ${name}`)
    if (name !== 'legacy') validateArchiveManifest(JSON.parse(manifest))
  }
  files['references/compatibility.md'] = `# Format-2 compatibility\n\nHost API: ${compatibility.hostApi}. Minimum archive platform: ${compatibility.minimum}.\n\nThis table is generated from the same contract used by the native installer and packer. It describes\nrequired declarations, not proof that a provider/platform is available. Optional services need runtime checks.\n\n| Permission | Minimum Nooki |\n| --- | --- |\n${Object.entries(compatibility.permissions).map(([name, version]) => `| ${name} | ${version} |`).join('\n')}\n\n| Required service | Minimum Nooki | Any required permission |\n| --- | --- | --- |\n${Object.entries(compatibility.services).map(([name, rule]) => `| ${name} | ${rule.minimum} | ${rule.anyPermission.join(', ') || 'None'} |`).join('\n')}\n`
  if (!files['SKILL.md'].includes('references/compatibility.md')) throw new Error('Developer Skill must link its generated compatibility guide')
  const css = await readFile(join(root, 'src/app/global.css'), 'utf8')
  files['assets/starter/preview/theme.css'] = css.slice(css.indexOf(':root {'), css.indexOf('* { box-sizing'))
  return Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const output = resolve(process.argv[2] ?? 'dist/workbench-capability-dev.zip')
  const files = await kitFiles()
  await mkdir(dirname(output), { recursive: true })
  if (output.endsWith('.json')) await writeFile(output, JSON.stringify(files))
  else {
    const temporary = await mkdtemp(join(tmpdir(), 'workbench-kit-'))
    try {
      const manifest = join(temporary, 'files.json')
      await writeFile(manifest, JSON.stringify(files))
      execFileSync('python3', ['-c', 'import json,sys,zipfile\nwith zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED) as z:\n for p,c in json.load(open(sys.argv[1])).items(): z.writestr("workbench-capability-dev/"+p,c)', manifest, output])
    } finally { await rm(temporary, { recursive: true, force: true }) }
  }
  console.log(`Developer kit: ${output}`)
}
