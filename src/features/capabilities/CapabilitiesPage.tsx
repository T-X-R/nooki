import { AnimatePresence } from 'motion/react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRightIcon, CodeIcon, CubeIcon, DotsHorizontalIcon, PlusIcon } from '@radix-ui/react-icons'
import type { InstalledCapability } from '../../platform/capability-host.ts'
import { getCapabilityLoadError, inspectCapabilityRollback, type CapabilityRollbackReview, installCapabilityPackage, listAvailableCapabilities, rollbackCapabilityPackage, setCapabilityPackageEnabled, uninstallCapabilityPackage } from '../../platform/capability-runtime.ts'
import { LibraryMenu } from '../library/LibraryMenu.tsx'
import { useWorkbench } from '../../platform/preferences.ts'
import { CapabilityIcon, capabilityCopy } from './capability-presentation.tsx'
import { DeveloperCenterModal } from './DeveloperCenterModal.tsx'
import { CapabilityIconDialog } from './CapabilityIconDialog.tsx'
import { PackageImportModal } from './PackageImportModal.tsx'
import { CapabilitySearch } from './CapabilitySearch.tsx'
import { matchesCapabilitySearch } from './capability-search.ts'

type CapabilityFilter = 'all' | 'enabled' | 'disabled'

export function CapabilitiesPage({ installed, onRefresh, onOpenCapability, onNotice }: { installed: InstalledCapability[]; onRefresh: () => Promise<void>; onOpenCapability: (id: string) => void; onNotice: (message: string) => void }) {
  const { t } = useTranslation()
  const { language } = useWorkbench()
  const [importOpen, setImportOpen] = useState(false)
  const [integrationOpen, setIntegrationOpen] = useState(false)
  const [rollbackTarget, setRollbackTarget] = useState<{ id: string; review: CapabilityRollbackReview } | null>(null)
  const [rollbackBusy, setRollbackBusy] = useState(false)
  const [rollbackError, setRollbackError] = useState('')
  const [iconTarget, setIconTarget] = useState<InstalledCapability | null>(null)
  const [filter, setFilter] = useState<CapabilityFilter>('all')
  const [query, setQuery] = useState('')
  const tabsId = useId()
  const available = listAvailableCapabilities()
  const installedById = new Map(installed.map((capability) => [capability.manifest.id, capability]))
  const zh = language === 'zh'
  const catalog = [...installed, ...available.filter(item => !installedById.has(item.manifest.id))]
  const filteredCapabilities = catalog.filter(item => matchesCapabilitySearch(item, query)
    && (filter === 'all' || installedById.get(item.manifest.id)?.enabled === (filter === 'enabled')))
  const filterOptions: { id: CapabilityFilter; name: string; count: number }[] = [
    { id: 'all', name: t('all'), count: catalog.length },
    { id: 'enabled', name: t('enableCapability'), count: installed.filter(item => item.enabled).length },
    { id: 'disabled', name: t('disableCapability'), count: installed.filter(item => !item.enabled).length },
  ]
  const importButton = <button className="primary-button" onClick={() => setImportOpen(true)}><PlusIcon />{t('importCapability')}</button>

  const install = async (id: string) => {
    try {
      await installCapabilityPackage(id)
      await onRefresh()
      onNotice(t('capabilityInstalled'))
    } catch (error) {
      onNotice(error instanceof Error ? error.message : t('capabilityInstallFailed'))
    }
  }

  const toggle = async (id: string, enabled: boolean) => {
    try {
      await setCapabilityPackageEnabled(id, enabled)
      await onRefresh()
      onNotice(enabled ? t('capabilityEnabled') : t('capabilityDisabled'))
    } catch (error) {
      onNotice(error instanceof Error ? error.message : t('capabilityUpdateFailed'))
    }
  }

  const rollback = async (id: string) => {
    try {
      if (installedById.get(id)?.archive) { setRollbackTarget({ id, review: await inspectCapabilityRollback(id) }); setRollbackError(''); return }
      await rollbackCapabilityPackage(id); await onRefresh()
    }
    catch (error) { onNotice(String(error)) }
  }

  const confirmRollback = async () => {
    if (!rollbackTarget || rollbackBusy) return
    setRollbackBusy(true); setRollbackError('')
    try { await rollbackCapabilityPackage(rollbackTarget.id, rollbackTarget.review); setRollbackTarget(null) }
    catch (error) { setRollbackError(String(error)) }
    finally { setRollbackBusy(false); await onRefresh() }
  }

  const uninstall = async (id: string) => {
    try {
      await uninstallCapabilityPackage(id)
      await onRefresh()
      onNotice(t('capabilityUninstalled'))
    } catch (error) {
      onNotice(error instanceof Error ? error.message : t('capabilityUpdateFailed'))
    }
  }

  return (
    <div className="content-column capabilities-page">
      <div className="page-header-row">
        <h1 className="page-section-title">{t('myCapabilities')}</h1>
        <div className="intro-actions">
          <button className="quiet-button" onClick={() => setIntegrationOpen(true)}><CodeIcon />{t('developerCenter')}</button>
          {catalog.length > 0 && importButton}
        </div>
      </div>

      {catalog.length === 0 ? <section className="capability-empty">
        <div className="package-stamp" aria-hidden="true"><CubeIcon /><code>.capability.zip</code></div>
        <h2>{zh ? '导入第一个能力包' : 'Import your first capability'}</h2>
        <p>{zh ? '选择本地能力包，安装后就可以从这里打开。' : 'Choose a local package, then open it here once installed.'}</p>
        {importButton}
      </section> : <section className="capability-catalog">
        <header>
          <div className="capability-status-tabs" role="tablist" aria-label={t('filterCapabilities')} onKeyDown={event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
            event.preventDefault()
            const index = filterOptions.findIndex(option => option.id === filter)
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? filterOptions.length - 1
              : (index + (event.key === 'ArrowRight' ? 1 : filterOptions.length - 1)) % filterOptions.length
            setFilter(filterOptions[next].id)
            event.currentTarget.querySelectorAll<HTMLButtonElement>('button')[next]?.focus()
          }}>
            {filterOptions.map(option => <button key={option.id} type="button" role="tab" id={`${tabsId}-${option.id}`} aria-selected={filter === option.id} aria-controls={`${tabsId}-results`} tabIndex={filter === option.id ? 0 : -1} onClick={() => setFilter(option.id)}>
              {option.name} <span>{option.count}</span>
            </button>)}
          </div>
          <CapabilitySearch language={language} value={query} onChange={setQuery} />
        </header>
        <div id={`${tabsId}-results`} role="tabpanel" aria-labelledby={`${tabsId}-${filter}`}>
        <div className="capability-cards">{filteredCapabilities.map(capability => {
          const id = capability.manifest.id
          const current = installedById.get(id)
          const copy = capabilityCopy(capability, language)
          const issue = getCapabilityLoadError(id)
          return <article className="capability-card" key={id}>
            <header><div className="capability-card-icon"><CapabilityIcon capability={capability} /></div>
              <div><h3>{copy.name}</h3><small>v{capability.manifest.version}</small></div></header>
            <p>{copy.description}</p>{issue && <p role="alert">{issue}</p>}
            <footer><span className={current?.enabled ? 'is-enabled' : ''}>{current ? current.enabled ? t('enabled') : t('disabled') : t('available')}</span>
              {current ? <><button className="secondary-button" disabled={current.enabled && !!issue} onClick={() => current.enabled ? onOpenCapability(id) : void toggle(id, true)}>
                {current.enabled ? t('openCapability') : t('enableCapability')}{current.enabled && <ArrowRightIcon />}</button>
                <LibraryMenu label={zh ? `${copy.name}的更多操作` : `More actions for ${copy.name}`} icon={<DotsHorizontalIcon />}>
                  <button role="menuitem" onClick={() => setIconTarget(current)}>{zh ? '更换图标' : 'Change icon'}</button>
                  {current.enabled && <button role="menuitem" onClick={() => void toggle(id, false)}>{t('disableCapability')}</button>}
                  {current.previousPackageVersion && <button role="menuitem" onClick={() => void rollback(id)}>{zh ? '回退版本' : 'Roll back'}</button>}
                  <button role="menuitem" className="library-delete-action" onClick={() => void uninstall(id)}>{t('uninstallCapability')}</button>
                </LibraryMenu></> : <button className="secondary-button" onClick={() => void install(id)}>{t('installCapability')}</button>}
            </footer>
          </article>
        })}</div>
        {!filteredCapabilities.length && <div className="capability-filter-empty" role="status"><span>{query.trim() ? (zh ? '没有找到匹配的能力包' : 'No matching capabilities found') : t('noFilteredCapabilities')}</span><button className="text-button" onClick={() => { setQuery(''); setFilter('all') }}>{t('showAllCapabilities')}<ArrowRightIcon /></button></div>}
        </div>
      </section>}

      {iconTarget && <CapabilityIconDialog capability={iconTarget} onClose={() => setIconTarget(null)} />}
      {rollbackTarget && <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="rollback-title" aria-busy={rollbackBusy}>
        <div className="modal-header"><h2 id="rollback-title">{language === 'zh' ? '回退代码和包内数据' : 'Roll back code and private data'}</h2></div>
        <p>{rollbackTarget.review.fromVersion} → {rollbackTarget.review.toVersion}</p>
        <p>{language === 'zh' ? `将恢复更新前的数据快照，${rollbackTarget.review.changedValues} 个包内数据项会改变；其中 ${rollbackTarget.review.editsSinceUpdate} 个数据项在更新后发生了修改。回退会丢弃这些修改。` : `Restore the pre-update snapshot: ${rollbackTarget.review.changedValues} private values will change; ${rollbackTarget.review.editsSinceUpdate} values were edited since the update. These edits will be discarded.`}</p>
        <p>{language === 'zh' ? '已发布的文档、文件成果和任务会保留。此次回退不能自动撤销。' : 'Published documents, generated files and tasks are retained. This rollback cannot be automatically undone.'}</p>
        {rollbackError && <p role="alert">{rollbackError}</p>}
        <div className="modal-footer"><button className="secondary-button" disabled={rollbackBusy} onClick={() => setRollbackTarget(null)}>{language === 'zh' ? '取消' : 'Cancel'}</button><button className="primary-button" disabled={rollbackBusy || !!rollbackError} onClick={() => void confirmRollback()}>{language === 'zh' ? '确认回退并丢弃上述修改' : 'Confirm rollback and discard these edits'}</button></div>
      </section></div>}
      <AnimatePresence>
        {integrationOpen && <DeveloperCenterModal language={language} onClose={() => setIntegrationOpen(false)} />}
        {importOpen && <PackageImportModal language={language} onClose={() => setImportOpen(false)} onInstalled={async () => { await onRefresh(); onNotice(t('capabilityInstalled')) }} />}
      </AnimatePresence>
    </div>
  )
}
