import {useEffect,useRef,useState} from 'react'
import {invoke} from '@tauri-apps/api/core'
import {Cross2Icon} from '@radix-ui/react-icons'
import type {ConversationHandoffTarget,SelectedDocument} from '../../../packages/capability-contract/src/index.ts'
import {LibraryDialog} from '../library/LibraryDialogs.tsx'
import {conversationClient} from './conversation-client.ts'
import './conversation-handoffs.css'
export type HandoffDraft={id:string;title:string;text:string;target:ConversationHandoffTarget;documents:SelectedDocument[];capabilityId:string;capabilityVersion:string;createdAt:string}
const message=(cause:unknown)=>cause&&typeof cause==='object'&&'message' in cause?String(cause.message):String(cause)
export function ConversationHandoffs({zh,incomingId,onConsumed,onOpen}:{zh:boolean;incomingId?:string|null;onConsumed?():void;onOpen(draft:HandoffDraft):void}){
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const callbacks = useRef({ onOpen, onConsumed })
  callbacks.current = { onOpen, onConsumed }
  useEffect(() => {
    if (!incomingId) return
    let current = true
    setBusy(true)
    setError('')
    async function open() {
      try {
        const draft = await invoke<HandoffDraft>('conversation_handoff_read', { request: { id: incomingId } })
        if (!current) return
        if (draft.target.kind === 'conversation') {
          const target = await conversationClient.read(draft.target.id)
          if (target.archived || target.taskId || target.task || target.id !== draft.target.id) {
            throw new Error(zh ? '此聊天已不可用。草稿已保留。' : 'This conversation is unavailable. The draft is retained.')
          }
        }
        if (current) callbacks.current.onOpen(draft)
      } catch (cause) {
        if (current) setError(message(cause))
      } finally {
        if (current) {
          setBusy(false)
          callbacks.current.onConsumed?.()
        }
      }
    }
    void open()
    return () => { current = false }
  }, [incomingId, zh])
  if (error) return <LibraryDialog title={zh ? '打开草稿失败' : 'Could not open draft'} onClose={() => setError('')}>
    <p className="library-error" role="alert">{error}</p>
  </LibraryDialog>
  return busy && incomingId ? <span role="status">{zh ? '正在打开草稿…' : 'Opening draft…'}</span> : null
}
export function HandoffOffer({draft,zh,disabled,adopted,onAdopt,onClose}:{draft:HandoffDraft;zh:boolean;disabled:boolean;adopted:boolean;onAdopt():void;onClose():void}){
  const region=useRef<HTMLElement>(null)
  useEffect(()=>{region.current?.focus()},[draft.id])
  return <section ref={region} tabIndex={-1} className="handoff-offer" aria-label={zh?'待采用的草稿':'Draft offer'}>
    <header><strong>{draft.title}</strong><button className="icon-button" aria-label={zh?'收起草稿预览':'Close draft preview'} onClick={onClose}><Cross2Icon/></button></header>
    <p>{draft.capabilityId} · {draft.capabilityVersion}</p><pre className="handoff-text">{draft.text}</pre>
    {!!draft.documents.length&&<details><summary>{zh?`${draft.documents.length} 篇保留资料`:`${draft.documents.length} retained sources`}</summary><div className="handoff-sources">{draft.documents.map(doc=><details key={doc.reference.documentId}><summary>{doc.reference.title}</summary><small>{doc.reference.revision}</small><pre className="handoff-text">{doc.content}</pre></details>)}</div></details>}
    <p>{adopted?(zh?'已加入输入框。请检查后自行发送。':'Added to the composer. Review it before sending.'):disabled?(zh?'请先移除已附加的其他草稿资料或重复引用，或等待当前操作结束。':'Remove the other draft sources or duplicate references, or wait for the current action.'): (zh?'采用会追加文字并附上保留资料，原有输入会保留。':'Adopt appends the text and retained sources, preserving your current input.')}</p>
    <footer><button className="secondary-button" disabled={disabled||adopted} onClick={onAdopt}>{zh?'加入输入框':'Add to composer'}</button></footer>
  </section>
}
