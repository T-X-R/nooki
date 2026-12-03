import { mkdir, copyFile } from 'node:fs/promises'
const root = new URL('./', import.meta.url), reader = new URL('./reader/', root)
await mkdir(new URL('assets/', reader), { recursive: true })
for (const [from, to] of [['reader-manifest.json', 'manifest.json'], ['reader.js', 'reader.js'], ['style.css', 'style.css'], ['assets/fflate-license.txt', 'assets/fflate-license.txt']]) await copyFile(new URL(from, root), new URL(to, reader))
console.log('Prepared independent reader/ package. Pack it with the exported kit.')
