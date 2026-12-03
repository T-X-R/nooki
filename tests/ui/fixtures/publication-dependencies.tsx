import { createRoot } from 'react-dom/client'
import { LibraryMarkdown } from '../../../src/features/library/LibraryMarkdown.tsx'
import { LibraryRichText } from '../../../src/features/library/LibraryRichText.tsx'
import '../../../src/app/global.css'
const bytes = new Uint8Array(await (await fetch('/examples/isolated-report/assets/chart.png')).arrayBuffer())
const image = `data:image/png;base64,${btoa(String.fromCharCode(...bytes))}`
const content = `# Retained report\n\n![chart](${image})\n\n![unsafe](data:image/svg+xml;base64,PHN2Zz4=)`
Object.assign(window, { qa: { image, content, updated: '', editor: null } })
createRoot(document.getElementById('root')!).render(<main style={{ padding: 24 }}>
  <section aria-label="Retained history"><LibraryMarkdown content={content} onDocument={() => {}} /></section>
  <section aria-label="Current editor"><LibraryRichText initial={content} language="en" onChange={value => { window.qa.updated = value }} onSave={() => {}} onReady={editor => { window.qa.editor = editor }} onDocument={() => {}} /></section>
</main>)
