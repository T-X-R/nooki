import type { DocumentReference } from '../../../packages/capability-contract/src/index.ts'
import { parseReferenceHref } from '../../../packages/capability-contract/src/references.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { TextSelection } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import { TableKit } from '@tiptap/extension-table'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Image from '@tiptap/extension-image'
import { isRetainedImage } from './retained-image.ts'
import { FontBoldIcon, FontItalicIcon, StrikethroughIcon, CodeIcon } from '@radix-ui/react-icons'
import './library-rich-text.css'

const RetainedImage = Image.extend({
  parseHTML() { return [{ tag: 'img[src]', getAttrs: node => /^data:/i.test(node.getAttribute('src') ?? '') && !isRetainedImage(node.getAttribute('src') ?? '') ? false : null }] },
  renderHTML({ HTMLAttributes }) {
    const attributes = { ...this.options.HTMLAttributes, ...HTMLAttributes }
    if (typeof attributes.src === 'string' && /^data:/i.test(attributes.src) && !isRetainedImage(attributes.src)) attributes.src = ''
    return ['img', attributes]
  },
})
const extensions = [StarterKit.configure({ link: { openOnClick: false } }), Markdown, TableKit, TaskList, TaskItem.configure({ nested: true }), RetainedImage]

export function LibraryRichText({ initial, language, onChange, onSave, onReady, onDocument }: { initial: string; language: 'zh' | 'en'; onChange(content: string): void; onSave(): void; onReady(editor: Editor | null): void; onDocument(reference: DocumentReference): void }) {
  const zh = language === 'zh'
  const wrapper = useRef<HTMLDivElement>(null)
  const [slash, setSlash] = useState<{ from: number; left: number; top: number } | null>(null)
  const [active, setActive] = useState(0)
  const slashRef = useRef(slash); slashRef.current = slash
  const activeRef = useRef(active); activeRef.current = active
  const actionsRef = useRef<{ run(): void }[]>([])
  const initialContent = useRef(initial)
  const saveRef = useRef(onSave); saveRef.current = onSave
  const documentRef = useRef(onDocument); documentRef.current = onDocument
  const editorProps = useMemo(() => ({
      attributes: { class: 'tiptap', role: 'textbox', 'aria-label': zh ? '文档正文' : 'Document content', 'aria-multiline': 'true', 'data-placeholder': zh ? '写下想法，输入 / 插入内容…' : 'Start writing, or type / for blocks…' },
      handleClick: (_view: unknown, _position: number, event: MouseEvent) => {
        const anchor = (event.target as HTMLElement).closest('a')
        const reference = parseReferenceHref(anchor?.getAttribute('href') ?? '')
        if (reference && (event.metaKey || event.ctrlKey)) { event.preventDefault(); documentRef.current(reference); return true }
        return false
      },
      handleKeyDown: (_view: unknown, event: KeyboardEvent) => {
        if (event.isComposing) return false
        if (slashRef.current && ['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(event.key)) {
          event.preventDefault()
          if (event.key === 'Escape') setSlash(null)
          else if (event.key === 'Enter') actionsRef.current[activeRef.current]?.run()
          else setActive(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + actionsRef.current.length) % actionsRef.current.length)
          return true
        }
        if (event.key === 'Escape' && editorRef.current && !editorRef.current.state.selection.empty) { event.preventDefault(); editorRef.current.commands.setTextSelection(editorRef.current.state.selection.to); return true }
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); saveRef.current(); return true }
        return false
      },
  }), [zh])
  const editor = useEditor({
    extensions, content: initialContent.current, contentType: 'markdown', editorProps,
    onUpdate: ({ editor, transaction }) => {
      // Selection and startup transactions can append a trailing paragraph without an edit.
      if (!transaction.docChanged) return
      onChange(editor.isEmpty ? '' : editor.getMarkdown())
      const { $from } = editor.state.selection
      if ($from.parent.type.name === 'paragraph' && $from.parent.textContent === '/' && $from.parentOffset === 1) {
        const rect = wrapper.current?.getBoundingClientRect(), caret = editor.view.coordsAtPos($from.pos)
        if (rect) { setSlash({ from: $from.pos - 1, left: Math.max(0, Math.min(caret.left - rect.left, rect.width - 220)), top: caret.bottom - rect.top + 6 }); setActive(0) }
      } else setSlash(null)
    },
    onSelectionUpdate: () => setSlash(null),
  })
  const editorRef = useRef(editor); editorRef.current = editor
  const bubbleOptions = useMemo(() => ({ placement: 'top' as const, offset: 8, shift: { padding: 8 }, scrollTarget: wrapper.current?.closest<HTMLElement>('.library-folder-content') ?? window }), [editor])
  useEffect(() => { onReady(editor); return () => onReady(null) }, [editor])
  const marks = useEditorState({ editor, selector: ({ editor }) => ({ bold: !!editor?.isActive('bold'), italic: !!editor?.isActive('italic'), strike: !!editor?.isActive('strike'), code: !!editor?.isActive('code') }) })
  const block = (run: (editor: Editor) => void) => {
    if (!editor) return
    if (slashRef.current) editor.chain().focus().deleteRange({ from: slashRef.current.from, to: slashRef.current.from + 1 }).run()
    setSlash(null); run(editor)
  }
  const blocks = [
    { label: zh ? '文本' : 'Text', icon: 'T', run: () => block(e => e.chain().focus().setParagraph().run()) },
    ...([1, 2, 3] as const).map(level => ({ label: zh ? `标题 ${level}` : `Heading ${level}`, icon: `H${level}`, run: () => block(e => e.chain().focus().toggleHeading({ level }).run()) })),
    { label: zh ? '无序列表' : 'Bullet list', icon: '•', run: () => block(e => e.chain().focus().toggleBulletList().run()) },
    { label: zh ? '有序列表' : 'Numbered list', icon: '1.', run: () => block(e => e.chain().focus().toggleOrderedList().run()) },
    { label: zh ? '待办清单' : 'Task list', icon: '☑', run: () => block(e => e.chain().focus().toggleTaskList().run()) },
    { label: zh ? '引用' : 'Quote', icon: '❞', run: () => block(e => e.chain().focus().toggleBlockquote().run()) },
    { label: zh ? '代码块' : 'Code block', icon: '</>', run: () => block(e => e.chain().focus().toggleCodeBlock().run()) },
    { label: zh ? '表格' : 'Table', icon: '▦', run: () => block(e => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()) },
    { label: zh ? '分隔线' : 'Divider', icon: '—', run: () => block(e => e.chain().focus().setHorizontalRule().run()) },
  ]
  actionsRef.current = blocks
  return <div className="library-rich-text" ref={wrapper} onBlur={event => {
    const host = event.currentTarget
    if (host.contains(event.relatedTarget as Node | null)) return
    // Removing the focused menu also emits blur; wait until that removal finishes.
    queueMicrotask(() => { if (host.isConnected && editor && !editor.isDestroyed && !host.contains(document.activeElement)) editor.view.dispatch(editor.state.tr.setMeta('librarySelectionTools', 'hide')) })
  }}>
    {editor && <BubbleMenu editor={editor} pluginKey="librarySelectionTools" updateDelay={100} options={bubbleOptions} className="library-format-tools" role="toolbar" aria-label={zh ? '文档工具' : 'Document tools'} shouldShow={({ editor, view, state, element, from, to }) => editor.isEditable && (view.hasFocus() || element.contains(document.activeElement)) && state.selection instanceof TextSelection && !state.selection.empty && !!state.doc.textBetween(from, to).trim()} onKeyDown={event => { if (event.nativeEvent.key === 'Escape') { event.preventDefault(); editor.chain().focus().setTextSelection(editor.state.selection.to).run() } }}>
      {[
        { label: zh ? '粗体' : 'Bold', icon: <FontBoldIcon />, pressed: marks?.bold, run: () => editor?.chain().focus().toggleBold().run() },
        { label: zh ? '斜体' : 'Italic', icon: <FontItalicIcon />, pressed: marks?.italic, run: () => editor?.chain().focus().toggleItalic().run() },
        { label: zh ? '删除线' : 'Strikethrough', icon: <StrikethroughIcon />, pressed: marks?.strike, run: () => editor?.chain().focus().toggleStrike().run() },
        { label: zh ? '行内代码' : 'Inline code', icon: <CodeIcon />, pressed: marks?.code, run: () => editor?.chain().focus().toggleCode().run() },
      ].map(tool => <button type="button" className="icon-button" key={tool.label} title={tool.label} aria-label={tool.label} aria-pressed={tool.pressed} onMouseDown={event => event.preventDefault()} onClick={tool.run}>{tool.icon}</button>)}
    </BubbleMenu>}
    <EditorContent className="library-rich-text-content" editor={editor} />
    {slash && <div className="library-block-menu" role="menu" aria-label={zh ? '快捷插入' : 'Quick insert'} style={{ left: slash.left, top: slash.top }} onMouseDown={event => event.preventDefault()}>{blocks.map((item, index) => <button type="button" role="menuitem" key={item.label} className={index === active ? 'is-active' : ''} onMouseEnter={() => setActive(index)} onClick={item.run}><span aria-hidden="true">{item.icon}</span>{item.label}</button>)}</div>}
  </div>
}
