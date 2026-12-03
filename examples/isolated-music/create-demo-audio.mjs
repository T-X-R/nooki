// Original eight-note chime, synthesized at build time. No downloaded or licensed recording.
import { mkdir, writeFile } from 'node:fs/promises'
const rate = 16000, seconds = 8, samples = rate * seconds, bytes = Buffer.alloc(44 + samples * 2)
bytes.write('RIFF'); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8); bytes.writeUInt32LE(16, 16)
bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22); bytes.writeUInt32LE(rate, 24); bytes.writeUInt32LE(rate * 2, 28)
bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36); bytes.writeUInt32LE(samples * 2, 40)
const notes = [261.63, 329.63, 392, 523.25, 440, 392, 329.63, 261.63]
for (let sample = 0; sample < samples; sample++) {
  const t = sample / rate, part = t % 1, envelope = Math.min(part * 30, 1) * Math.exp(-3 * part) * Math.min((seconds - t) * 3, 1)
  const frequency = notes[Math.floor(t)]
  const value = (Math.sin(2 * Math.PI * frequency * t) + 0.2 * Math.sin(4 * Math.PI * frequency * t)) * envelope * 6000
  bytes.writeInt16LE(Math.round(value), 44 + sample * 2)
}
await mkdir(new URL('./assets/', import.meta.url), { recursive: true })
await writeFile(new URL('./assets/calm.wav', import.meta.url), bytes)
