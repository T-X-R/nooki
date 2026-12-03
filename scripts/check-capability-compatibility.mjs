// One reproducible development conformance pass. This does not claim installed UI/model acceptance.
import { readFile, writeFile, mkdir, mkdtemp } from 'node:fs/promises'
import { openSync, closeSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
if (process.argv.length > 3) throw new Error('Usage: npm run capability:conformance -- [new-output-directory]')
const output = process.argv[2] ? resolve(process.argv[2]) : await mkdtemp(join(tmpdir(), 'nooki-conformance-'))
if (process.argv[2]) await mkdir(output)
const json = async name => JSON.parse(await readFile(join(root, name), 'utf8'))
const command = (program, args) => { try { return execFileSync(program, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return null } }
const app = await json('package.json'), kit = await json('skills/workbench-capability-dev/kit.json')
const matrix = await json('tests/fixtures/capability-compatibility.json'), pin = await json('native/codex/source.json')
const report = {
  kind: 'nooki-development-conformance', startedAt: new Date().toISOString(),
  revision: command('git', ['rev-parse', 'HEAD']), dirty: !!command('git', ['status', '--porcelain']),
  versions: { nooki: app.version, contract: (await json('packages/capability-contract/package.json')).version, kit: kit.version, hostApi: (await json('packages/capability-contract/src/compatibility.json')).hostApi },
  platform: { os: process.platform, arch: process.arch, node: process.version,
    macOS: process.platform === 'darwin' ? command('/usr/bin/sw_vers', ['-productVersion']) : null,
    osBuild: process.platform === 'darwin' ? command('/usr/bin/sw_vers', ['-buildVersion']) : null,
    webKit: process.platform === 'darwin' ? command('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleVersion', '/System/Library/Frameworks/WebKit.framework/Versions/A/Resources/Info.plist']) : null },
  codex: { sourceVersion: pin.version, sourceRevision: pin.revision, authenticatedExecution: 'not-run' },
  fixtures: await Promise.all(matrix.cases.map(async fixture => ({ ...fixture, manifestSha256: createHash('sha256').update(await readFile(join(root, fixture.manifest))).digest('hex') }))),
  checks: [], installedAcceptance: 'not-run', status: 'running',
}
const save = () => writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n')
await save()
console.log(`Conformance results: ${output}`)
for (const [name, program, args] of [
  ['public-kit', process.execPath, ['--test', 'tests/capability-compatibility.test.ts', 'tests/package-format2.test.ts', 'tests/developer-kit.test.ts', 'tests/desktop-profile.test.ts']],
  ['native-installer', 'cargo', ['test', '--manifest-path', 'src-tauri/Cargo.toml', '--test', 'capability_compatibility_test', '--test', 'package_v2_test', '--test', 'package_source_test', '--test', 'developer_integration_test', '--', '--test-threads=1']],
]) {
  const log = join(output, `${name}.log`), fd = openSync(log, 'w'), started = Date.now()
  console.log(`Running ${name}; output: ${log}`)
  const result = await new Promise(resolve => {
    const child = spawn(program, args, { cwd: root, stdio: ['ignore', fd, fd] })
    child.on('error', error => resolve({ code: null, error: error.message }))
    child.on('close', (code, signal) => resolve({ code, signal }))
  })
  closeSync(fd)
  report.checks.push({ name, command: [program, ...args], ...result, elapsedMs: Date.now() - started, log, passed: result.code === 0 })
  await save()
  console.log(`${name}: ${result.code === 0 ? 'passed' : 'failed'}`)
}
report.status = report.checks.every(check => check.passed) ? 'passed' : 'failed'
report.finishedAt = new Date().toISOString()
await save()
console.log(`Development conformance ${report.status}; installed and authenticated acceptance remains separate.`)
process.exitCode = report.status === 'passed' ? 0 : 1
