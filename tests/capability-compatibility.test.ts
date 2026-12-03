import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { validateArchiveManifest } from '../scripts/package-format2.mjs'
import { validateManifest } from '../skills/workbench-capability-dev/assets/starter/scripts/check.mjs'

const root = new URL('../', import.meta.url)
const matrix = JSON.parse(await readFile(new URL('tests/fixtures/capability-compatibility.json', root), 'utf8'))
for (const fixture of matrix.cases) {
  test(`distributed checker compatibility: ${fixture.name}`, async () => {
    const original = JSON.parse(await readFile(new URL(fixture.manifest, root), 'utf8'))
    assert.equal(original.version, fixture.packageVersion, 'Review the matrix when a fixture version changes')
    const manifest = { ...original, ...fixture.override }
    const check = () => manifest.formatVersion === 2 ? validateArchiveManifest(manifest) : validateManifest(manifest)
    if (fixture.accept) assert.doesNotThrow(check)
    else assert.throws(check)
  })
}
