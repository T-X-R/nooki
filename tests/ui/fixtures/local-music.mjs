import { mount } from '/examples/isolated-music/main.js'
const qa = window.qa = { selection: 'dismissed', starts: [], controls: [], stopped: 0, services: [] }
const values = new Map()
const host = {
  environment: { getSnapshot: () => ({ language: 'en' }) },
  storage: { get: async key => values.get(key) ?? null, set: async (key, value) => values.set(key, structuredClone(value)), remove: async key => values.delete(key) },
  media: {
    selectAudio: async () => qa.selection === 'dismissed' ? { status: 'dismissed' } : { status: 'selected', audio: { handle: 'a'.repeat(64), title: 'My local track.wav', bytes: 64044, mediaType: 'audio/wav' } },
    describe: async handle => ({ handle, title: 'My local track.wav' }), release: async () => {},
  },
  services: {
    list: async () => structuredClone(qa.services),
    get: async id => structuredClone(qa.services.find(item => item.id === id)),
    start: async (service, input, options) => { qa.starts.push({ service, input, options }); const record = { id: 'local-playback', service, status: 'running', state: { title: 'My local track.wav', position: 1, duration: 8, playing: true } }; qa.services.push(record); return { status: 'started', service: structuredClone(record) } },
    control: async (id, input) => { qa.controls.push({ id, input }); qa.services.find(item => item.id === id).state.playing = input.playing },
    stop: async id => { qa.stopped++; qa.services.find(item => item.id === id).status = 'stopped' },
  },
}
await mount({ root: document.getElementById('root'), host })
