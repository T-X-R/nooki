import { createRoot } from 'react-dom/client'
import { useState, useSyncExternalStore } from 'react'
import { runIsolatedEntry } from '../../../src/platform/isolated-execution.ts'
import { createTaskRunner } from '../../../src/platform/task-runner.ts'
import { executeIsolatedEntry } from '../../../packages/capability-contract/src/isolated-host.mjs'
import { run as count } from '../../../examples/isolated-text/count.js'
import { CapabilityInvocationCard } from '../../../src/features/conversation/CapabilityInvocationCard.tsx'
import { IsolatedCapabilityPage } from '../../../src/features/capabilities/IsolatedCapabilityPage.tsx'
import manifest from '../../../examples/isolated-text/manifest.json'
import '../../../src/app/global.css'
const qa = { calls: [] as any[], effects: 0, stop: 0, opened: '', saved: [] as any[], failOnce: true, busyOpen: 0, busyState: 0, busyCheckpoint: 0, busyReads: 0 }
const runtimes = new Map<string, any>()
Object.assign(window, { qa, __TAURI_INTERNALS__: { invoke: async (command: string, args: any) => {
  qa.calls.push({ command, args })
  if (command === 'isolated_execution_open') {
    if (qa.busyOpen-- > 0) throw 'RESOURCE_BUSY: user data is changing'
    const label = crypto.randomUUID(), state: any = { fault: null, execution: { completed: false, result: null, step: null } }
    runtimes.set(label, state)
    const call = async (method: string, input: any) => {
      if (!runtimes.has(label)) throw new Error('Runtime stopped')
      if (method === 'execution.input') return { kind: args.kind, input: args.input }
      if (method === 'execution.complete') { state.execution.completed = true; state.execution.result = input; return }
      if (method === 'execution.stepBegin') { const id = crypto.randomUUID(); state.execution.step = { id, key: input.key, status: 'pending', value: null }; return id }
      if (method === 'execution.stepRead') return structuredClone(state.execution.step)
      if (method === 'execution.stepValue') { state.execution.step.status = 'committing'; state.execution.step.value = input.value; return }
      throw new Error(method)
    }
    const run = args.kind === 'immediate' ? count : async (_input: unknown, context: any) => {
      const value = await context.step('saved', async () => { qa.effects++; return 'retained step' })
      if (qa.failOnce) { qa.failOnce = false; throw new Error('Synthetic failure after saved step') }
      if (args.input.wait) await new Promise(resolve => setTimeout(resolve, 5000))
      return value
    }
    void executeIsolatedEntry({ run }, { runtime: { ready: async () => {} } }, call).catch(error => { state.fault = error.message })
    return label
  }
  if (command === 'isolated_page_state') { const state = runtimes.get(args.label); if (!state) throw new Error('Runtime removed'); if (qa.busyState-- > 0 || (state.execution.step?.status === 'running' && qa.busyCheckpoint-- > 0)) { qa.busyReads++; throw 'RESOURCE_BUSY: authority transaction in progress; retry later' } return structuredClone(state) }
  if (command === 'isolated_execution_checkpoint') { const state = runtimes.get(args.label); state.execution.step.status = args.completed ? 'completed' : 'running'; state.execution.step.value = args.value; return }
  if (command === 'isolated_page_stop') { runtimes.delete(args.label); qa.stop++; return }
  throw new Error(command)
} } })
const runner = createTaskRunner({ read: async () => [], write: async records => { qa.saved = structuredClone(records) }, cancelInvocation: async () => {}, resolve: () => ({ version: '1.0.0', definition: { run: (input, context) => runIsolatedEntry(manifest.id, '1.0.0', 'collect', input, context) } }) })
window.addEventListener('workbench:open-execution', event => { qa.opened = (event as CustomEvent).detail })
window.addEventListener('workbench:open-conversation', event => { qa.opened = (event as CustomEvent).detail })
function App() {
  const [result, setResult] = useState<any>(), [visible, setVisible] = useState(true), [error, setError] = useState('')
  const tasks = useSyncExternalStore(runner.subscribe, runner.getSnapshot, runner.getSnapshot)
  const act = (action: () => Promise<unknown>) => { setError(''); void action().catch(e => setError(String(e))) }
  return <main className="content-column"><IsolatedCapabilityPage installed={{ enabled: true, manifest: { ...manifest, entrypoints: ['command','job'] }, archive: { formatVersion: 2, archiveSha256: 'a'.repeat(64), manifest } } as any} />
    <button onClick={() => act(async () => setResult(await runIsolatedEntry(manifest.id, '1.0.0', 'count', { text: 'hello world' })))}>Count</button>
    <button onClick={() => act(() => runner.start(manifest.id, 'collect', {}))}>Start collection</button>
    <button onClick={() => act(() => runner.start(manifest.id, 'collect', { wait: true }))}>Start waiting collection</button>
    <button onClick={() => setVisible(!visible)}>Switch page</button>
    {error && <p role="alert">{error}</p>}{result && <pre data-result>{JSON.stringify(result)}</pre>}
    {visible && <p>Package entry is visible</p>}
    {tasks.map(task => <section key={task.id} data-task={task.id}><CapabilityInvocationCard zh={false} invocation={{ invocationId: task.id, taskId: task.id, createdAt: '', updatedAt: '', status: task.status, input: task.input, result: task.status === 'completed' ? task.result : undefined, error: task.error ?? undefined, command: { capabilityId: manifest.id, capabilityName: 'Text tools', commandId: 'collect', title: 'Collect notes', description: 'Choose notes', inputSchema: {}, effect: 'write', confirmation: 'always', execution: 'job' } }} />
      {task.status === 'running' && <button onClick={() => act(() => runner.cancel(task.id))}>Cancel execution</button>}
      {task.status === 'failed' && <button onClick={() => act(() => runner.retry(task.id))}>Retry execution</button>}
    </section>)}
  </main>
}
createRoot(document.getElementById('root')!).render(<App />)
