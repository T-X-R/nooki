import { PageTargetButton } from '../capabilities/PageTargetButton.tsx'
import { useSyncExternalStore } from 'react'
import { cancelImmediateCommand } from '../../platform/capability-broker-runtime.ts'
import { taskRunner } from '../../platform/tasks.ts'
import { CheckIcon, Cross2Icon } from '@radix-ui/react-icons'
import { capabilityInvocationStore, type CapabilityInvocationRecord } from './capability-invocations.ts'

export function CapabilityInvocationCard({ invocation, zh }: { invocation: CapabilityInvocationRecord; zh: boolean }) {
  const tasks = useSyncExternalStore(taskRunner.subscribe, taskRunner.getSnapshot, taskRunner.getSnapshot)
  const task = tasks.find(item => item.id === invocation.taskId)
  const status = task && (invocation.status === 'running' || invocation.status === 'interrupted' || task.attempt > 1) ? task.status : invocation.status
  const result = status === 'completed' && task ? task.result : invocation.result
  const error = status === 'completed' ? undefined : task?.error ?? invocation.error
  const labels = {
    proposed: zh ? '准备调用' : 'Preparing',
    awaiting_confirmation: zh ? '等待确认' : 'Needs confirmation',
    running: zh ? '执行中' : 'Running',
    completed: zh ? '已完成' : 'Completed',
    failed: zh ? '失败' : 'Failed',
    cancelled: zh ? '已取消' : 'Cancelled',
    interrupted: zh ? '已中断' : 'Interrupted',
  }
  return <article className={`capability-invocation is-${status}`}>
    <header><span>{invocation.command.capabilityName}</span><strong>{invocation.command.title}</strong><small>{labels[status]}</small></header>
    <p>{invocation.command.description}</p>
    {!!invocation.sources?.length && <p>{zh ? '将交给此能力的本轮附件：' : 'Attachments shared with this capability: '}{invocation.sources.map((source) => source.title).join('、')}</p>}
    <details><summary>{zh ? '查看输入' : 'View input'}</summary><pre>{JSON.stringify(invocation.input, null, 2)}</pre></details>
    {invocation.status === 'awaiting_confirmation' && <footer>
      <button className="secondary-button" onClick={() => capabilityInvocationStore.decide(invocation.invocationId, false)}><Cross2Icon />{zh ? '取消' : 'Cancel'}</button>
      <button className="primary-button" onClick={() => capabilityInvocationStore.decide(invocation.invocationId, true)}><CheckIcon />{zh ? '确认执行' : 'Confirm'}</button>
    </footer>}
    {result !== undefined && <details><summary>{zh ? '查看结果' : 'View result'}</summary><pre>{JSON.stringify(result, null, 2)}</pre></details>}
    {status === 'completed' && <PageTargetButton result={result} zh={zh} />}
    {status === 'running' && invocation.command.execution === 'immediate' && <button className="secondary-button" onClick={() => cancelImmediateCommand(invocation.invocationId)}>{zh ? '停止命令' : 'Stop command'}</button>}
    {invocation.taskId && <button className="secondary-button" onClick={() => window.dispatchEvent(new CustomEvent('workbench:open-execution', { detail: invocation.taskId }))}>{zh ? '查看执行记录' : 'View execution'}</button>}
    {error && <p className="capability-invocation-error" role="alert">{error}</p>}
  </article>
}
