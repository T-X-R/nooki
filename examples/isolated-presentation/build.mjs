import { build } from 'vite'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeFile } from 'node:fs/promises'
const root = dirname(fileURLToPath(import.meta.url))
for (const entry of ['main', 'create', 'reader']) {
  const outputs = await build({
  configFile: false, root, publicDir: false,
  build: { write: false, minify: true,
    lib: { entry: resolve(root, `source/${entry}.js`), formats: ['es'], fileName: () => `${entry}.js` },
  },
  })
  const chunks = (Array.isArray(outputs) ? outputs : [outputs]).flatMap(output => output.output)
  if (chunks.length !== 1 || chunks[0].type !== 'chunk' || chunks[0].imports.length) throw new Error('Expected one standalone module per entry.')
  await writeFile(resolve(root, `${entry}.js`), chunks[0].code)
}
