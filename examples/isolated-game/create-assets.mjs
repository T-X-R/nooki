// Original geometric card back; materialize the binary asset without external dependencies.
import { mkdir, writeFile } from 'node:fs/promises'
await mkdir(new URL('./assets/', import.meta.url), { recursive: true })
await writeFile(new URL('./assets/card-back.png', import.meta.url), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAA1ElEQVR4nO2XuxHCMBQExYV0QAM0QyM0QBU0QCM0QwN04BSGQBGWrPtoSLhMGr3btUeBXco/Zpbn/eXMIwF3JODCW+upAksDpkggBVclkIQrEkjD2fOYAWfm4JYcz1drHgm4IwEX3lqP9iEBdySQgqsSSMIVCaThrATqxv5w2vUGHrcLJbB1vvKwtulKjMK/BBISDHxVwJFg4U0BRUKBdwUYCRX+SRdQ43zzbT0EEiXOHJJlynnMKGVkwQiMlLNvCqxAD6LcFSgCazD1ohY37r/hz/MGHMeetVZZB8wAAAAASUVORK5CYII=', 'base64'))
