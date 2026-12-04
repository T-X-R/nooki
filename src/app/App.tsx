import { activityStore } from '../platform/activity.ts'
import { RunningServices } from '../features/capabilities/RunningServices.tsx'
import type { LibrarySelection } from '../features/conversation/library-folder-attachments.ts'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { CheckCircledIcon } from '@radix-ui/react-icons'
import { PageNavigationDialogs } from '../features/capabilities/PageNavigationDialogs.tsx'
import { connectPageNavigation, leaveCurrentPage, pageTargetKey, openPageTarget } from '../platform/page-navigation.ts'
import type { CapabilityPageTarget, DocumentReference } from '../../packages/capability-contract/src/index.ts'
import { getCapabilityAgent, listAgentTools, setCapabilityAgent, type AgentTool } from '../platform/agent-tools.ts'
import type { InstalledCapability } from '../platform/capability-host.ts'
import { getCapabilityLoadError, getCapabilityModule, getInstalledCapabilityPackagesWithState } from '../platform/capability-runtime.ts'
import { libraryOrganization } from '../platform/document-library.ts'
import { emptyOrganization, type Organization } from '../platform/library-store.ts'
import { taskRunner } from '../platform/tasks.ts'
import { observeIsolatedJobs } from '../platform/isolated-jobs.ts'
import i18n from '../shared/i18n.ts'
import { CONVERSATION_OWNER } from '../features/conversation/conversation-model.ts'
import { ConversationPage } from '../features/conversation/ConversationPage.tsx'
import { TaskBoardPage } from '../features/task-board/TaskBoardPage.tsx'
import { taskBoardAgent } from '../features/task-board/task-board-agent.ts'
import { CapabilitiesPage } from '../features/capabilities/CapabilitiesPage.tsx'
import { CapabilityErrorBoundary, CapabilityPage } from '../features/capabilities/CapabilityPage.tsx'
import { LibraryPage } from '../features/library/LibraryPage.tsx'
import { LibrarySelectionDialog } from '../features/library/LibrarySelectionDialog.tsx'
import { ConversationHandoffDialog } from '../features/conversation/ConversationHandoffDialog.tsx'
import { ConversationContinueDialog } from '../features/conversation/ConversationContinueDialog.tsx'
import { ScheduleDialog } from '../features/tasks/ScheduleDialog.tsx'
import { TaskDelegationDialog } from '../features/task-board/TaskDelegationDialog.tsx'
import { TaskSelectionDialog } from '../features/task-board/TaskSelectionDialog.tsx'
import { SettingsPage } from '../features/settings/SettingsPage.tsx'
import { useAppUpdate } from '../features/settings/use-app-update.ts'
import { SkillPoolPage } from '../features/skills/SkillPoolPage.tsx'
import { TaskPage } from '../features/tasks/TaskPage.tsx'
import { CommandPalette } from './CommandPalette.tsx'
import { ConversationNavigation } from '../features/conversation/ConversationNavigation.tsx'
import { Sidebar } from './Sidebar.tsx'
import { Topbar } from './Topbar.tsx'
import { WindowTitlebar } from './WindowTitlebar.tsx'
import { takeSubstrateNotice, useWorkbench, type View } from '../platform/preferences.ts'
import { capabilityBrokerClient } from '../platform/capability-broker-client.ts'
import { invoke } from '@tauri-apps/api/core'
import { connectPetNavigation } from '../features/desktop-pet/desktop-pet-navigation.ts'

import {AgentQuestions} from '../features/agents/AgentQuestions.tsx'
import { AgentReviewDialog } from '../features/agents/AgentReviewDialog.tsx'

function App() {
  const { t } = useTranslation()
  const { view, theme, language, setView, setTheme } = useWorkbench()
  const [organization, setOrganization] = useState<Organization>(emptyOrganization)
  const [organizationError, setOrganizationError] = useState('')
  useEffect(() => {
    let current = true
    const load = () => { void libraryOrganization().then((value) => { if (current) { setOrganization(value); setOrganizationError('') } }).catch((reason) => { if (current) setOrganizationError(String(reason)) }) }
    load(); window.addEventListener('workbench:library-changed', load)
    return () => { current = false; window.removeEventListener('workbench:library-changed', load) }
  }, [])
  const [executionTarget, setExecutionTarget] = useState<string | null>(null)
  const [taskTarget, setTaskTarget] = useState<string | null>(null)
  const [handoffTarget, setHandoffTarget] = useState<string | null>(null)
  const [conversationTarget, setConversationTarget] = useState<string | null>(null)
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [conversationDocuments, setConversationDocuments] = useState<LibrarySelection>({ documentIds: [], folders: [] })
  const [documentTarget, setDocumentTarget] = useState<DocumentReference | null>(null)
  const [commandOpen, setCommandOpen] = useState(false)
  const [agents, setAgents] = useState<AgentTool[]>([])
  const [capabilityAgent, setChosenAgent] = useState('codex')
  const [notice, setNotice] = useState<string | null>(null)
  const [installedCapabilities, setInstalledCapabilities] = useState<InstalledCapability[]>([])
  const [activeCapabilityId, setActiveCapabilityId] = useState<string | null>(null)
  const [pageTarget, setPageTarget] = useState<CapabilityPageTarget>()
  const [pageReview, setPageReview] = useState<{ version: string; token: string }>()
  type ReturnRoute = { view: View; activeCapabilityId: string | null; pageTarget?: CapabilityPageTarget; documentTarget: DocumentReference | null; conversationId: string | null; files?: boolean }
  const [returnToFiles, setReturnToFiles] = useState(false)
  useEffect(() => { if (view !== 'library') setReturnToFiles(false) }, [view])
  const [returnRoute, setReturnRoute] = useState<ReturnRoute>()
  const route = useRef<ReturnRoute>({ view, activeCapabilityId, pageTarget, documentTarget, conversationId: activeConversationId }); route.current = { view, activeCapabilityId, pageTarget, documentTarget, conversationId: activeConversationId }
  const pendingPage = useRef<{ resolve(): void; reject(error: Error): void } | null>(null)
  const pageOpened = (error?: string) => { const pending = pendingPage.current; pendingPage.current = null; if (error) pending?.reject(new Error(error)); else pending?.resolve() }
  useEffect(() => connectPageNavigation(async (target, version, review) => {
    if (getCapabilityModule(target.capabilityId)?.manifest.version !== version) await refreshCapabilities()
    if (getCapabilityModule(target.capabilityId)?.manifest.version !== version) throw new Error('Editor changed; close this review and open it again')
    const origin = { ...route.current, files: route.current.view === 'library' && target.resource?.kind === 'artifact' }
    return new Promise<void>((resolve, reject) => { pendingPage.current = { resolve, reject }; setReturnRoute(previous => origin.pageTarget && pageTargetKey(origin.pageTarget) === pageTargetKey(target) ? previous : origin); setPageTarget(target); setPageReview({ version, token: review }); setActiveCapabilityId(target.capabilityId); setView('capability'); setCommandOpen(false) })
  }), [])
  const returnToSource = () => {
    if (!returnRoute) return
    if (returnRoute.pageTarget) { void openPageTarget(returnRoute.pageTarget).catch(error => showNotice(String(error))); return }
    void leaveCurrentPage().then(ok => { if (ok) { setPageTarget(undefined); setPageReview(undefined); setActiveCapabilityId(returnRoute.activeCapabilityId); setDocumentTarget(returnRoute.documentTarget); if (returnRoute.view === 'conversations') setConversationTarget(returnRoute.conversationId ?? 'new'); setReturnToFiles(!!returnRoute.files); setView(returnRoute.view); setReturnRoute(undefined) } })
  }
  const updates = useAppUpdate(version => showNotice(i18n.t('updateAvailableNotice', { version })))

  useEffect(() => {
    if (!window.__TAURI_INTERNALS__) return
    return connectPetNavigation(id => { setConversationTarget(id); navigate('conversations') })
  }, [setView])

  useEffect(() => {
    if (window.__TAURI_INTERNALS__) void invoke('desktop_pet_appearance', { theme, language }).catch(error => console.error('Pet appearance synchronization failed', error))
  }, [theme, language])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    if (window.__TAURI_INTERNALS__) {
      void getCurrentWindow().setTheme(theme)
    }
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
    void i18n.changeLanguage(language)
  }, [language])

  const refreshAgents = () => {
    void Promise.all([listAgentTools(), getCapabilityAgent()]).then(([tools, chosen]) => { setAgents(tools); setChosenAgent(chosen) })
  }
  useEffect(() => {
    refreshAgents()
    window.addEventListener('workbench:agents-changed', refreshAgents)
    return () => window.removeEventListener('workbench:agents-changed', refreshAgents)
  }, [])
  const codexAvailable = agents.some(agent => agent.id === 'codex' && agent.detected && agent.signIn.state !== 'out')
  useEffect(() => { taskBoardAgent.setAvailable(codexAvailable) }, [codexAvailable])


  const refreshCapabilities = async () => {
    try {
      setInstalledCapabilities(await getInstalledCapabilityPackagesWithState())
      await taskRunner.initialize()
      taskBoardAgent.start()
    } catch {
      showNotice(t('capabilitiesLoadFailed'))
    }
  }

  useEffect(() => {
    void refreshCapabilities()
    void capabilityBrokerClient.connect().catch(() => showNotice(t('capabilitiesLoadFailed')))
  }, [])
  useEffect(observeIsolatedJobs, [])

  useEffect(() => {
    if (view === 'capability' && (!activeCapabilityId || !getCapabilityModule(activeCapabilityId))) {
      setView('capabilities')
    }
  }, [activeCapabilityId, setView, view])


  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (updates.installing) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((open) => !open)
      }
      if ((event.metaKey || event.ctrlKey) && event.key === ',') {
        event.preventDefault()
        navigate('settings')
      }
      if (event.key === 'Escape') setCommandOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setView, updates.installing])

  useEffect(() => { void Promise.resolve().then(() => activityStore.load()).catch(error => showNotice(String(error))) }, [])
  useEffect(() => { if (takeSubstrateNotice()) showNotice(t('agentMigrated')) }, [])

  const showNotice = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(null), 3200)
  }

  const navigate = (nextView: View) => {
    void leaveCurrentPage().then(ok => { if (ok) { setView(nextView); setCommandOpen(false) } })
  }

  const openCapability = (id: string) => {
    if (id === CONVERSATION_OWNER) { navigate('conversations'); return }
    void leaveCurrentPage().then(ok => { if (ok) { setPageTarget(undefined); setPageReview(undefined); setReturnRoute(undefined); setActiveCapabilityId(id); setView('capability'); setCommandOpen(false) } })
  }

  const openDocument = (reference: DocumentReference) => {
    void leaveCurrentPage().then(ok => { if (ok) { setDocumentTarget(reference); setView('library'); setCommandOpen(false) } })
  }
  useEffect(() => {
    const execution = (event: Event) => { setExecutionTarget((event as CustomEvent<string>).detail); navigate('tasks') }
    const manage = () => navigate('capabilities')
    window.addEventListener('workbench:manage-capabilities', manage)
    window.addEventListener('workbench:open-execution', execution)
    const open = (event: Event) => openDocument((event as CustomEvent<DocumentReference>).detail)
    const conversation = (event: Event) => { setConversationTarget((event as CustomEvent<string>).detail); navigate('conversations') }
    const handoff = (event: Event) => { setHandoffTarget((event as CustomEvent<string>).detail); setConversationTarget(null); navigate('conversations') }
    window.addEventListener('workbench:open-handoff', handoff)
    window.addEventListener('workbench:open-conversation', conversation)
    window.addEventListener('workbench:open-document', open)
    return () => { window.removeEventListener('workbench:manage-capabilities', manage); window.removeEventListener('workbench:open-execution', execution); window.removeEventListener('workbench:open-handoff', handoff); window.removeEventListener('workbench:open-document', open); window.removeEventListener('workbench:open-conversation', conversation) }
  }, [])

  const chooseAgent = async (id: string) => {
    try {
      await setCapabilityAgent(id)
      setChosenAgent(id)
    } catch {
      showNotice(t('agentSaveFailed'))
    }
  }

  const zh = language === 'zh'
  const capability = installedCapabilities.find(item => item.manifest.id === activeCapabilityId)
  const pageName = {
    today: t('today'), library: t('library'), skills: zh ? '技能池' : 'Skill pool',
    conversations: zh ? '会话' : 'Conversations', tasks: zh ? '执行记录' : 'Execution history',
    settings: t('settings'), capabilities: t('capabilities'),
    capability: capability?.manifest.locales?.[language]?.name ?? capability?.manifest.name ?? t('capabilities'),
  }[view]

  return (
    <div className="app-shell">
      <WindowTitlebar />
      <PageNavigationDialogs language={language} />
      <LibrarySelectionDialog language={language} />
      <TaskSelectionDialog language={language} />
      <ConversationHandoffDialog language={language} />
      <ConversationContinueDialog language={language} />
      <ScheduleDialog language={language} />
      <TaskDelegationDialog language={language} />
      <AgentReviewDialog language={language} />
      <AgentQuestions language={language} />
      <RunningServices language={language} />
      <div className="app-workspace" inert={updates.installing}>
        <Sidebar activeView={view} activeCapabilityId={activeCapabilityId} installed={installedCapabilities.filter(item => getCapabilityModule(item.manifest.id) && !getCapabilityLoadError(item.manifest.id))} onOpenCapability={openCapability} onNavigate={navigate} onNewConversation={() => { setConversationTarget('new'); navigate('conversations') }} />
        <main className="app-main">
          <Topbar location={pageName} onOpenCommand={() => setCommandOpen(true)} />
          <div key={view} className="page-frame">
            {view === 'conversations' && <ConversationNavigation language={language} selectedId={activeConversationId} onSelect={id => setConversationTarget(id ?? 'new')} />}
            <div className={view === 'today' ? 'page-wrap task-board-wrap' : 'page-wrap'}>
              {view === 'today' && <TaskBoardPage targetId={taskTarget} onTargetConsumed={() => setTaskTarget(null)} language={language} agentAvailable={codexAvailable} onConversation={id => { setConversationTarget(id); navigate('conversations') }} />}
              {view === 'conversations' && <ConversationPage incomingHandoffId={handoffTarget} onHandoffConsumed={() => setHandoffTarget(null)} onTask={id => { setTaskTarget(id); navigate('today') }} onSelected={setActiveConversationId} language={language} selectedAgent={capabilityAgent} agents={agents} capabilities={installedCapabilities.filter(c => c.enabled && c.manifest.entrypoints.includes('command')).map(({ manifest }) => ({ id: manifest.id, name: manifest.locales?.[language]?.name ?? manifest.name, description: manifest.locales?.[language]?.description ?? manifest.description }))} targetId={conversationTarget} onTargetConsumed={() => setConversationTarget(null)} incomingSelection={conversationDocuments} onConsumed={() => setConversationDocuments({ documentIds: [], folders: [] })} onDocument={openDocument} />}
              {view === 'tasks' && <TaskPage selectedId={executionTarget} onOpenConversation={(id) => { setConversationTarget(id); navigate('conversations') }} language={language} installed={installedCapabilities} onOpenCapability={openCapability} />}
              {view === 'skills' && <SkillPoolPage language={language} />}
              {view === 'library' && <LibraryPage openFiles={returnToFiles} organization={organization} organizationError={organizationError} onAddToConversation={(ids) => { setConversationDocuments(ids); navigate('conversations') }} installed={installedCapabilities} target={documentTarget} onOpenCapability={openCapability} onDocument={openDocument} />}
              {view === 'capabilities' && <CapabilitiesPage installed={installedCapabilities} onRefresh={refreshCapabilities} onOpenCapability={openCapability} onNotice={showNotice} />}
              {view === 'capability' && activeCapabilityId && getCapabilityModule(activeCapabilityId) && <CapabilityErrorBoundary key={`${activeCapabilityId}:${getCapabilityModule(activeCapabilityId)!.manifest.version}:${pageTarget ? pageTargetKey(pageTarget) : "default"}`} onBack={() => navigate('capabilities')} language={language}><CapabilityPage module={getCapabilityModule(activeCapabilityId)!} target={pageTarget} review={pageReview} onOpened={pageOpened} onReturn={returnRoute ? returnToSource : undefined} /></CapabilityErrorBoundary>}
              {view === 'settings' && <SettingsPage onOpenConversation={(id) => { setConversationTarget(id); navigate('conversations') }} installed={installedCapabilities} onNotice={showNotice} agents={agents} capabilityAgent={capabilityAgent} onChooseAgent={chooseAgent} onRefreshAgents={refreshAgents} updates={updates} />}
              </div>
            </div>
        </main>
      </div>
      <AnimatePresence>
        {(updates.installing || notice) && (
          <motion.div
            className="toast"
            role="status"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            {!updates.installing && <CheckCircledIcon />}
            {updates.installing ? t('updateInstalling') : notice}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {commandOpen && (
          <CommandPalette
            onClose={() => setCommandOpen(false)}
            onNavigate={navigate}
            onNotice={showNotice}
            theme={theme}
            onToggleTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

export { App }
