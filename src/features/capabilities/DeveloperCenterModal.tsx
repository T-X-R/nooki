import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { invoke } from '@tauri-apps/api/core'
import { CheckCircledIcon, CodeIcon, CopyIcon, Cross2Icon, DownloadIcon, ReloadIcon } from '@radix-ui/react-icons'

type Integration = {
  directory: string
  status: 'missing' | 'current' | 'update' | 'modified' | 'newer' | 'recovery'
  installedVersion: string | null
  bundledVersion: string
  platformVersion: string
  changedFiles: string[]
  detail: string | null
}

export function DeveloperCenterModal({ language, onClose }: { language: 'zh' | 'en'; onClose(): void }) {
  const { t } = useTranslation()
  const zh = language === 'zh'
  const desktop = Boolean(window.__TAURI_INTERNALS__)
  const [integration, setIntegration] = useState<Integration | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<{ action: string; message: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [downloadPath, setDownloadPath] = useState('')
  const [installFeedback, setInstallFeedback] = useState('')
  const dialog = useRef<HTMLElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const active = useRef(false)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.focus()
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !active.current) { event.preventDefault(); close.current() }
      if (event.key !== 'Tab') return
      const controls = [...(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, [tabindex="0"]') ?? [])].filter((element) => element.getClientRects().length > 0)
      if (!controls.length) { event.preventDefault(); dialog.current?.focus(); return }
      const first = controls[0], last = controls.at(-1)!
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keyboard)
    return () => { document.removeEventListener('keydown', keyboard); previous?.focus() }
  }, [])

  const perform = async (name: string, operation: () => Promise<void>) => {
    if (active.current) return
    active.current = true; setBusy(name); setError(null)
    try { await operation() } catch (reason) { setError({ action: name, message: String(reason) }) }
    finally { active.current = false; setBusy(null) }
  }
  const refresh = () => perform('refresh', async () => {
    setInstallFeedback('')
    setIntegration(await invoke<Integration>('developer_integration'))
  })
  useEffect(() => { if (desktop) void refresh() }, [desktop])

  const copyPrompt = () => perform('copy', async () => {
    setCopied(false)
    const prompt = t('developerPrompt', { lng: language, skill: 'workbench-capability-dev' })
    await navigator.clipboard.writeText(prompt)
    setCopied(true)
  })
  const downloadKit = () => perform('export', async () => {
    setDownloadPath('')
    setDownloadPath(await invoke<string>('developer_kit_export'))
  })
  const install = (previous: Integration['status']) => perform('install', async () => {
    setInstallFeedback('')
    const result = await invoke<Integration>('developer_integration_install')
    setIntegration(result)
    if (result.status === 'current') {
      const feedback = previous === 'update' ? (zh ? '更新成功' : 'Updated')
        : previous === 'recovery' ? (zh ? '恢复成功' : 'Restored')
        : (zh ? '添加成功' : 'Added')
      setInstallFeedback(feedback)
    }
  })
  const statusText = (item: Integration): string => ({
    missing: zh ? '未集成' : 'Not integrated', current: zh ? '已集成' : 'Integrated',
    update: zh ? '可更新' : 'Update available', modified: zh ? '本地内容已保留' : 'Local content preserved',
    newer: zh ? '已安装更新版本' : 'Newer version installed', recovery: zh ? '需要恢复' : 'Recovery needed',
  })[item.status]
  const row = (item: Integration) => <section className="integration-tool">
    <div className="integration-tool-header">
      <div className="integration-tool-heading"><CodeIcon /><strong>{zh ? '技能池' : 'Skill pool'}</strong>{!installFeedback && <span className={`integration-badge ${item.status === 'current' ? 'ready' : ''}`}>{statusText(item)}</span>}</div>
      <span className="integration-feedback" role="status">{installFeedback && <>{installFeedback}<CheckCircledIcon aria-hidden="true" /></>}</span>
      {item.status !== 'current' && item.status !== 'newer' && <div className="integration-tool-actions">
        {item.status === 'modified' ? <span className="integration-preserved">{zh ? '下载开发包进行比较' : 'Download kit to compare'}</span>
            : <button className="primary-button" disabled={Boolean(busy)} onClick={() => void install(item.status)}>{busy === 'install' ? (zh ? '处理中…' : 'Working…') : item.status === 'update' ? (zh ? '更新' : 'Update') : item.status === 'recovery' ? (zh ? '恢复之前的版本' : 'Restore previous version') : (zh ? '添加到技能池' : 'Add to Skill pool')}</button>}
      </div>}
    </div>
    <p>{zh ? '将开发 Skill 添加到技能池，再到「技能池」确认你的 AI 开发工具已获得它。' : 'Add the developer skill to Skill pool, then open Skill pool to check that your coding tool has received it.'}{item.installedVersion && ` · v${item.installedVersion}`}</p>
    <details className="integration-changes"><summary>{zh ? '位置与版本' : 'Location and version'}</summary>
      <code className="integration-path">{item.directory}</code>
      <p>Skill {item.bundledVersion} · Nooki {item.platformVersion}</p>
    </details>
    {(item.detail || item.changedFiles.length > 0) && <details className="integration-changes"><summary>{zh ? '查看保留内容' : 'View preserved content'}</summary>{item.detail && <p>{item.detail}</p>}{item.changedFiles.map((file) => <code key={file}>{file}</code>)}</details>}
  </section>

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <section ref={dialog} tabIndex={-1} className="modal integration-modal" role="dialog" aria-modal="true" aria-labelledby="integration-title">
      <div className="modal-header"><h2 id="integration-title">{t('developerCenter')}</h2><button className="icon-button" disabled={Boolean(busy)} onClick={onClose} aria-label={t('close')}><Cross2Icon /></button></div>
      <p className="authoring-intro">{t('developerGuideIntro')}</p>
      <div className="authoring-body">
        <section className="authoring-step">
          <div className="integration-section-heading"><h3>{t('developerGuideStructure')}</h3>
            {desktop && <button className="quiet-button" disabled={Boolean(busy)} onClick={() => void refresh()}><ReloadIcon />{zh ? '重新检测' : 'Refresh'}</button>}
          </div>
          {desktop ? <>
            {busy === 'refresh' && <p role="status">{zh ? '正在检测开发工具…' : 'Checking tool setup…'}</p>}
            {integration && row(integration)}
            <div className="authoring-action">
              <button className="quiet-button" disabled={Boolean(busy)} onClick={() => void downloadKit()} aria-live="polite">
                {downloadPath ? <><CheckCircledIcon />{zh ? '已下载' : 'Downloaded'}</> : <><DownloadIcon />{zh ? '下载开发包' : 'Download kit'}</>}
              </button>
              {downloadPath && <code className="integration-path">{downloadPath}</code>}
              {error?.action === 'export' && <span className="authoring-action-error" role="alert">{error.message}</span>}
            </div>
          </> : <p>{zh ? '在桌面版 Nooki 中将开发 Skill 加入技能池，或下载开发包供其他工具读取。' : 'Use Nooki for desktop to add the developer skill to Skill pool or download the kit for another tool.'}</p>}
        </section>
        <section className="authoring-step">
          <h3>{t('developerGuideHost')}</h3><p>{t('developerGuideHostCopy')}</p>
          <div className="authoring-action">
            <button className="primary-button" disabled={Boolean(busy)} onClick={() => void copyPrompt()} aria-live="polite">
              {copied ? <><CheckCircledIcon />{zh ? '已复制' : 'Copied'}</> : <><CopyIcon />{zh ? '复制开发指令' : 'Copy development prompt'}</>}
            </button>
            {error?.action === 'copy' && <span className="authoring-action-error" role="alert">{error.message}</span>}
          </div>
        </section>
      </div>
      {error && (error.action === 'refresh' || error.action === 'install') && <p className="integration-error" role="alert">{error.message}</p>}
    </section>
  </div>
}
