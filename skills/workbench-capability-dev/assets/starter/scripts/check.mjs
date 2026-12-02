import { readFile, readdir } from 'node:fs/promises'
import { resolve, join, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { builtinModules } from 'node:module'
import ts from 'typescript'
import postcss from 'postcss'

export function validateManifest(manifest) {
  if (manifest.formatVersion !== undefined && manifest.formatVersion !== 1) throw new Error('Use the format-2 static packer for a versioned archive')
  const fail = (condition, message) => { if (!condition) throw new Error(message) }
  fail(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(manifest.id), 'Use a reverse-domain capability ID')
  fail(!manifest.id.startsWith('workbench.'), 'The workbench namespace is reserved')
  fail(/^\d+\.\d+\.\d+$/.test(manifest.version), 'Use a numeric major.minor.patch version')
  fail(/^\d+\.\d+\.\d+$/.test(manifest.minPlatformVersion), 'Set minPlatformVersion')
  fail(typeof manifest.name === 'string' && manifest.name.trim(), 'Set a capability name')
  fail(Array.isArray(manifest.entrypoints) && manifest.entrypoints.includes('page') && manifest.entrypoints.every((entry) => ['page', 'job', 'command'].includes(entry)), 'Capability packages support page and optional job or command entrypoints')
  const permissions = ['storage', 'activity.read', 'activity.write', 'ai.invoke', 'codex.sessions.read', 'documents.publish', 'documents.read-selected', 'board.create', 'board.attach-delivery', 'conversations.handoff', 'agents.run', 'board.request-delegation', 'services.run', 'artifacts.publish', 'artifacts.read-selected']
  fail(Array.isArray(manifest.permissions) && manifest.permissions.every((p) => permissions.includes(p)), 'Unknown capability permission')
  const [major, minor] = manifest.minPlatformVersion.split('.').map(Number)
  fail(!manifest.permissions.includes('artifacts.read-selected') || major > 0 || minor >= 28, 'artifacts.read-selected requires minPlatformVersion 0.28.0 or newer')
  fail(!manifest.permissions.includes('artifacts.publish') || major > 0 || minor >= 26, 'artifacts.publish requires minPlatformVersion 0.26.0 or newer')
  fail(!manifest.permissions.includes('services.run') || major > 0 || minor >= 24, 'services.run requires minPlatformVersion 0.24.0 or newer')
  fail(!manifest.permissions.includes('board.request-delegation') || major > 0 || minor >= 18, 'board.request-delegation requires minPlatformVersion 0.18.0 or newer')
  fail(!manifest.permissions.includes('agents.run') || major > 0 || minor >= 12, 'agents.run requires minPlatformVersion 0.12.0 or newer')
  fail(!manifest.permissions.includes('conversations.handoff') || major > 0 || minor >= 11, 'conversations.handoff requires minPlatformVersion 0.11.0 or newer')
  fail(!manifest.permissions.includes('board.attach-delivery') || major > 0 || minor >= 8, 'board.attach-delivery requires minPlatformVersion 0.8.0 or newer')
  fail(!manifest.permissions.includes('board.create') || major > 0 || minor >= 4, 'board.create requires minPlatformVersion 0.4.0 or newer')
  for (const language of ['zh', 'en']) fail(manifest.locales?.[language]?.name?.trim(), `Set locales.${language}.name`)
}

export function validateStyle(source, name) {
  postcss.parse(source, { from: name }).walkRules((rule) => {
    if (rule.parent.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return
    if (rule.selectors.some((selector) => !/^\.wb-cap-page(?=[\s.#:[>+~]|$)/.test(selector.trim()) || /(^|[\s,>+~])(body|html|:root)(?=[\s.#:[>+~]|$)/.test(selector))) {
      throw new Error(`${name}: scope CSS selectors under your capability root class`)
    }
  })
}

export async function check(directory = process.cwd()) {
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'))
  if (manifest.formatVersion === 2) {
    const { archiveFiles } = await import('./package-format2.mjs')
    await archiveFiles(directory, manifest)
  } else validateManifest(manifest)
  const kit = JSON.parse(await readFile(join(directory, 'workbench.json'), 'utf8'))
  const version = (value) => value.split('.').map(Number)
  const minimum = version(manifest.minPlatformVersion), supported = version(kit.platformVersion)
  for (let index = 0; index < 3; index++) {
    if (minimum[index] > supported[index]) throw new Error(`Kit targets Nooki ${kit.platformVersion}; requested minimum is newer`)
    if (minimum[index] < supported[index]) break
  }
  if (manifest.formatVersion === 2) { console.log(`Checked ${manifest.id} format 2; verify execution on a supported Nooki runtime.`); return }
  const visit = async (path) => {
    for (const item of await readdir(path, { withFileTypes: true })) {
      if (['node_modules', 'dist', 'preview', 'scripts', '.git'].includes(item.name)) continue
      const file = join(path, item.name)
      if (item.isDirectory()) { await visit(file); continue }
      if (file.endsWith('.css')) validateStyle(await readFile(file, 'utf8'), file)
      if (!/\.[cm]?[jt]sx?$/.test(file)) continue
      const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true)
      const scan = (node) => {
        let specifier
        if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) specifier = node.moduleSpecifier
        if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(source) === 'require')) specifier = node.arguments[0]
        if (specifier && ts.isStringLiteral(specifier)) {
          const value = specifier.text
          if (value.startsWith('@tauri-apps/') || value.startsWith('node:') || builtinModules.includes(value) || /^(https?:|\/)/.test(value) || value.includes('capability-host')) throw new Error(`${file}: use CapabilityHost instead of ${value}`)
          if (value.startsWith('.') && !resolve(dirname(file), value).startsWith(resolve(directory) + sep)) throw new Error(`${file}: imports must remain inside the capability project`)
        }
        ts.forEachChild(node, scan)
      }
      scan(source)
    }
  }
  await visit(resolve(directory))
  console.log(`Checked ${manifest.id} ${manifest.version}. Desktop verification is still required.`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await check()
