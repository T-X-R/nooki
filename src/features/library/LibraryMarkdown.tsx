import Markdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { DocumentReference } from '../../../packages/capability-contract/src/index.ts'
import { parseReferenceHref } from '../../../packages/capability-contract/src/references.ts'
import { isRetainedImage } from './retained-image.ts'
export function LibraryMarkdown({ content, onDocument }: { content: string; onDocument(reference: DocumentReference): void }) {
  return <Markdown remarkPlugins={[remarkGfm]} urlTransform={(url, key, node) => key === 'src' && node.tagName === 'img' && isRetainedImage(url) ? url : defaultUrlTransform(url)} components={{ a: ({ href, children }) => {
    const reference = parseReferenceHref(href ?? '')
    return reference ? <a href={href} onClick={event => { event.preventDefault(); onDocument(reference) }}>{children}</a> : <a href={href}>{children}</a>
  } }}>{content}</Markdown>
}
