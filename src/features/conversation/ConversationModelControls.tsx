import { useEffect, useRef, useState } from 'react'
import { CheckIcon, ChevronDownIcon } from '@radix-ui/react-icons'
import { invoke } from '@tauri-apps/api/core'
import type { ConversationOptions } from './conversation-model.ts'

type Model = {
  model: string; displayName: string; isDefault: boolean
  defaultReasoningEffort: string; defaultServiceTier?: string; additionalSpeedTiers?: string[]
  supportedReasoningEfforts: { reasoningEffort: string }[]
  serviceTiers?: { id: string; name: string }[]
}

export function ConversationModelControls({ zh, options, onChange }: {
  zh: boolean; options: ConversationOptions; onChange(value: ConversationOptions): void
}) {
  const [catalog, setCatalog] = useState<{ models: Model[]; model?: string; effort?: string; speed?: string }>({ models: [] })
  const models = catalog.models
  const [requested, setRequested] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const panel = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (!requested) return
    let active = true
    setFailed(false)
    void invoke<typeof catalog>('conversation_models').then(value => {
      if (!active) return
      if (!value?.models?.length) { setFailed(true); return }
      setCatalog(value)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [requested, attempt])
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (panel.current && !panel.current.contains(event.target as Node)) panel.current.open = false
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])
  const model = models.find(item => item.model === (options.model || catalog.model)) ?? models.find(item => item.isDefault) ?? models[0]
  const speeds = model?.serviceTiers?.length ? model.serviceTiers : (model?.additionalSpeedTiers || []).map(id => ({ id, name: id }))
  const effort = options.effort || (model?.supportedReasoningEfforts.some(item => item.reasoningEffort === catalog.effort) ? catalog.effort : model?.defaultReasoningEffort)
  const speed = options.speed || catalog.speed || model?.defaultServiceTier || 'default'
  const choose = (next: Partial<ConversationOptions>) => onChange({ ...options, model: model?.model, effort, speed, ...next })
  return <details ref={panel} onToggle={event => { if (event.currentTarget.open) setRequested(true) }} className="composer-models" onKeyDown={event => {
    if (event.key === 'Escape' && panel.current?.open) { panel.current.open = false; panel.current.querySelector('summary')?.focus() }
  }}>
    <summary aria-label={zh ? '模型、思考程度与速度' : 'Model, reasoning and speed'}>
      <strong>{model?.displayName || options.model || (zh ? '默认模型' : 'Default model')}</strong>
      <span>{effort || (zh ? '思考' : 'Reasoning')}</span>
      <span>{speeds.find(t => t.id === speed)?.name || (zh ? '标准速度' : 'Standard')}</span><ChevronDownIcon />
    </summary>
    <div className="composer-model-panel">
      {failed ? <button type="button" onClick={() => setAttempt(value => value + 1)}>{zh ? '重新获取本机模型' : 'Reload local models'}</button> : !models.length ? <span role="status">{zh ? '正在读取模型…' : 'Loading models…'}</span> : <>
        <fieldset className="model-list"><legend>{zh ? '模型' : 'Model'}</legend>
          {models.map(item => <label key={item.model}><input type="radio" name="conversation-model" checked={model?.model === item.model} onChange={() => choose({ model: item.model, effort: item.defaultReasoningEffort, speed: item.defaultServiceTier || 'default' })} />
            <span>{item.displayName}</span><CheckIcon aria-hidden="true" /></label>)}
        </fieldset>
        {!!model?.supportedReasoningEfforts.length && <fieldset className="model-choices"><legend>{zh ? '思考程度' : 'Reasoning'}</legend>
          {model.supportedReasoningEfforts.map(item => <label key={item.reasoningEffort}><input type="radio" name="conversation-effort" checked={effort === item.reasoningEffort} onChange={() => choose({ effort: item.reasoningEffort })} /><span>{item.reasoningEffort}</span></label>)}
        </fieldset>}
        <fieldset className="model-choices"><legend>{zh ? '速度' : 'Speed'}</legend>
          {[{id:'default', name:zh ? '标准' : 'Standard'}, ...speeds.filter(t => t.id !== 'default')].map(t => <label key={t.id}><input type="radio" name="conversation-speed" checked={speed === t.id} onChange={() => choose({ speed:t.id })} /><span>{t.name}</span></label>)}
        </fieldset>
      </>}
    </div>
  </details>
}
