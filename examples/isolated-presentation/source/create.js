import { generateDeck, mediaType } from './deck.js'
export async function run(input, { host, step }) {
  const { key } = await step('intent', () => ({ key: crypto.randomUUID() }))
  const response = await fetch(new URL(['assets', 'template.pptx'].join('/'), import.meta.url))
  if (!response.ok) throw new Error('Presentation template unavailable.')
  const bytes = generateDeck(new Uint8Array(await response.arrayBuffer()), input)
  const reference = await step('publish', () => host.artifacts.publish({ title: input.title || 'Presentation', fileName: 'presentation.pptx', mediaType, editor: { page: 'main', parameters: {} } }, bytes, { idempotencyKey: key }))
  return { reference, reopen: { capabilityId: 'example.isolated-presentation', page: 'main', parameters: {}, resource: reference } }
}
