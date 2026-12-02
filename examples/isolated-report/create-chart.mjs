import { deflateSync } from 'node:zlib'
import { mkdir, writeFile } from 'node:fs/promises'
const width = 240, height = 120, pixels = Buffer.alloc((width * 3 + 1) * height)
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  const bar = [40, 80, 60].findIndex((h, i) => x >= 25 + i * 70 && x < 65 + i * 70 && y >= 100 - h && y < 100)
  const color = bar < 0 ? [248, 246, 240] : [[58, 112, 142], [71, 142, 111], [199, 130, 70]][bar]
  color.forEach((channel, n) => { pixels[y * (width * 3 + 1) + 1 + x * 3 + n] = channel })
}
function chunk(name, bytes) {
  const content = Buffer.concat([Buffer.from(name), bytes]), out = Buffer.alloc(content.length + 8)
  out.writeUInt32BE(bytes.length); content.copy(out, 4)
  let crc = 0xffffffff
  for (const byte of content) { crc ^= byte; for (let n = 0; n < 8; n++) crc = crc >>> 1 ^ (crc & 1 ? 0xedb88320 : 0) }
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, out.length - 4); return out
}
const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
await mkdir(new URL('assets/', import.meta.url), { recursive: true }); await writeFile(new URL('assets/chart.png', import.meta.url), png)
