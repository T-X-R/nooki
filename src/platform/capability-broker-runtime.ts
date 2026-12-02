import type { BrokerConfirmationProposal, BrokerInvocationUpdate } from './capability-broker.ts'
import { createCapabilityBroker } from './capability-broker.ts'
import { getCapabilityModule, getRuntimeInstalledCapability, listAvailableCapabilities } from './capability-runtime.ts'
import { runIsolatedEntry } from './isolated-execution.ts'
import { taskRunner } from './tasks.ts'
import { currentConversationSources } from './conversation-capability-sources.ts'

const immediateCommands = new Map<string, AbortController>()
export function cancelImmediateCommand(invocationId: string) { immediateCommands.get(invocationId)?.abort() }

export function createRuntimeCapabilityBroker(
  confirm: (proposal: BrokerConfirmationProposal) => Promise<boolean>,
  onInvocation?: (update: BrokerInvocationUpdate) => void,
  recoverInvocation?: Parameters<typeof createCapabilityBroker>[0]['recoverInvocation'],
) {
  return createCapabilityBroker({
    listCapabilities: () => listAvailableCapabilities().flatMap((module) => {
      const installed = getRuntimeInstalledCapability(module.manifest.id)
      return installed ? [{ module, installed }] : []
    }),
    conversationSources: (context) => currentConversationSources(taskRunner.getSnapshot(), context),
    async execute(capabilityId, job, input, onStarted) {
      const module = getCapabilityModule(capabilityId)
      const installed = getRuntimeInstalledCapability(capabilityId)
      if (!module || !installed?.enabled || !module.jobs?.[job]) throw new Error('Capability command is no longer available')
      const taskId = await taskRunner.start(capabilityId, job, input)
      onStarted(taskId)
      await taskRunner.settled(taskId)
      const record = taskRunner.getSnapshot().find((item) => item.id === taskId)
      if (!record) throw new Error('Capability task result is unavailable')
      return { taskId, status: record.status, result: record.result, error: record.error }
    },
    async executeArchive(capabilityId, version, archiveSha256, commandId, invocationId, input, onStarted, onFinished) {
      const installed = getRuntimeInstalledCapability(capabilityId)
      const command = installed?.archive?.manifest.entries.commands?.[commandId]
      if (!installed?.enabled || installed.manifest.version !== version || installed.archive?.archiveSha256 !== archiveSha256 || !command) throw new Error('Capability command changed; start a new invocation')
      if (command.execution === 'immediate') {
        const controller = new AbortController(); immediateCommands.set(invocationId, controller)
        try { return { kind: 'immediate', status: 'completed', result: await runIsolatedEntry(capabilityId, version, commandId, input, undefined, controller.signal) } }
        finally { immediateCommands.delete(invocationId) }
      }
      const taskId = await taskRunner.start(capabilityId, command.job, input, commandId)
      onStarted(taskId)
      void taskRunner.settled(taskId).then(() => {
        const record = taskRunner.getSnapshot().find(item => item.id === taskId)
        onFinished({ kind: 'job', taskId, status: record?.status ?? 'interrupted', result: record?.result, error: record?.error })
      }).catch(() => { /* The durable Job record still exposes its outcome if invocation storage fails. */ })
      return { kind: 'job', taskId, status: 'running', result: null }
    },
    confirm,
    onInvocation,
    recoverInvocation,
  })
}
