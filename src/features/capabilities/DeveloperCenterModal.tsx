import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { invoke } from '@tauri-apps/api/core'
import type { InstalledCapability } from '../../../packages/capability-contract/src/index.ts'
import { setCapabilityPackageEnabled } from '../../platform/capability-runtime.ts'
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

type TrialStatus = { testProfile: boolean; directory: string; supported: boolean; reason: string | null; trialDirectory: string | null; running: boolean; failure: string | null; codexEnabled: boolean; codexLoginCommand: string | null }

export function DeveloperCenterModal({ language, installed, onClose, onImport, onRefresh, onOpenCapability }: { language: 'zh' | 'en'; installed: InstalledCapability[]; onClose(): void; onImport(): void; onRefresh(): Promise<void>; onOpenCapability(id: string): void }) {
  const { t } = useTranslation()
  const sections = [
    { title: t('developerGuideStructure'), copy: t('developerGuideStructureCopy') },
    { title: t('developerGuideHost'), copy: t('developerGuideHostCopy') },
    { title: t('developerGuideLifecycle'), copy: t('developerGuideLifecycleCopy') },
  ]
  const zh = language === 'zh'
  const desktop = Boolean(window.__TAURI_INTERNALS__)
  const [tab, setTab] = useState<'integration' | 'guide' | 'testing'>('guide')
  const [integration, setIntegration] = useState<Integration | null>(null)
  const [trial, setTrial] = useState<TrialStatus | null>(null)
  const [packageId, setPackageId] = useState('')
  const [reloadApproved, setReloadApproved] = useState(false)
  const [codexApproved, setCodexApproved] = useState(false)
  const packages = installed.filter(item => item.archive && item.enabled)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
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
    active.current = true; setBusy(name); setError(''); setNotice('')
    try { await operation() } catch (reason) { setError(String(reason)) }
    finally { active.current = false; setBusy(null) }
  }
  const refresh = () => perform('refresh', async () => {
    const [integration, trial] = await Promise.all([invoke<Integration>('developer_integration'), invoke<TrialStatus>('developer_trial_status')])
    setIntegration(integration); setTrial(trial)
    window.dispatchEvent(new Event('workbench:agents-changed'))
  })
  useEffect(() => { if (desktop) void refresh() }, [desktop])

  const copyPrompt = () => perform('copy', async () => {
    const prompt = t('developerPrompt', { lng: language, skill: 'workbench-capability-dev' })
    await navigator.clipboard.writeText(prompt)
    setNotice(zh ? '开发指令已复制，请粘贴到你的开发工具中并填写需求。' : 'Prompt copied. Paste it into your coding tool and add your requirements.')
  })
  const install = () => perform('install', async () => {
    setIntegration(await invoke<Integration>('developer_integration_install'))
    setNotice(zh ? '开发 Skill 已加入技能池。请在「技能池」确认目标工具已获得它；必要时重启开发工具。' : 'The developer skill is in the Skill pool. Check Skill pool to confirm your tool has received it; restart the tool if needed.')
  })
  const statusText = (item: Integration): string => ({
    missing: zh ? '未集成' : 'Not integrated', current: zh ? '已集成' : 'Integrated',
    update: zh ? '可更新' : 'Update available', modified: zh ? '本地内容已保留' : 'Local content preserved',
    newer: zh ? '已安装更新版本' : 'Newer version installed', recovery: zh ? '需要恢复' : 'Recovery needed',
  })[item.status]
  const row = (item: Integration) => <section className="integration-tool">
    <div className="integration-tool-header">
      <div className="integration-tool-heading"><CodeIcon /><strong>{zh ? '技能池' : 'Skill pool'}</strong><span className={`integration-badge ${item.status === 'current' ? 'ready' : ''}`}>{statusText(item)}</span></div>
      {item.status !== 'current' && item.status !== 'newer' && <div className="integration-tool-actions">
        {item.status === 'modified' ? <span className="integration-preserved">{zh ? '下载开发包进行比较' : 'Download kit to compare'}</span>
            : <button className="primary-button" disabled={Boolean(busy)} onClick={() => void install()}>{busy === 'install' ? (zh ? '处理中…' : 'Working…') : item.status === 'update' ? (zh ? '更新' : 'Update') : item.status === 'recovery' ? (zh ? '恢复之前的版本' : 'Restore previous version') : (zh ? '集成' : 'Integrate')}</button>}
      </div>}
    </div>
    <p>{zh ? '加入技能池后，在「技能池」扫描时同步到已选中的开发工具；直接读取技能池的工具无需复制。' : 'After installation, Skill pool syncs the skill to selected coding tools when it scans. Tools that read the pool directly need no copy.'}{item.installedVersion && ` · v${item.installedVersion}`}</p>
    <code className="integration-path">{item.directory}</code>
    {(item.detail || item.changedFiles.length > 0) && <details className="integration-changes"><summary>{zh ? '查看保留内容' : 'View preserved content'}</summary>{item.detail && <p>{item.detail}</p>}{item.changedFiles.map((file) => <code key={file}>{file}</code>)}</details>}
  </section>

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <section ref={dialog} tabIndex={-1} className="modal integration-modal" role="dialog" aria-modal="true" aria-labelledby="integration-title">
      <div className="modal-header"><div><span className="section-kicker">BUILD WITH YOUR TOOLS</span><h2 id="integration-title">{t('developerCenter')}</h2></div><button className="icon-button" disabled={Boolean(busy)} onClick={onClose} aria-label={zh ? '关闭' : 'Close'}><Cross2Icon /></button></div>
      <div className="developer-center-tabs" role="tablist" aria-label={t('developerCenter')}>
        {(['guide', 'integration', 'testing'] as const).map((value) => <button key={value} id={`developer-${value}-tab`} type="button" role="tab" aria-selected={tab === value} aria-controls={`developer-${value}-panel`} tabIndex={tab === value ? 0 : -1} onClick={() => setTab(value)} onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          const tabs = ['guide', 'integration', 'testing'] as const
          const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[2] : tabs[(tabs.indexOf(value) + (event.key === 'ArrowRight' ? 1 : 2)) % 3]
          setTab(next)
          dialog.current?.querySelector<HTMLElement>(`#developer-${next}-tab`)?.focus()
        }}>{value === 'testing' ? (zh ? '试装与诊断' : 'Trial and diagnostics') : value === 'integration' ? (zh ? '工具集成' : 'Tool integration') : t('developerGuide')}</button>)}
      </div>
      <div id="developer-guide-panel" role="tabpanel" aria-labelledby="developer-guide-tab" tabIndex={0} hidden={tab !== 'guide'}>
        <p className="modal-copy">{t('developerGuideIntro')}</p>
        <div className="developer-guide-list">
          {sections.map((section, index) => <section className="developer-guide-item" key={section.title}><span>{index + 1}</span><div><h3>{section.title}</h3><p>{section.copy}</p></div></section>)}
        </div>
        <p className="developer-guide-reference">{t('developerGuideReference')}</p>
      </div>
      <div id="developer-integration-panel" role="tabpanel" aria-labelledby="developer-integration-tab" tabIndex={0} hidden={tab !== 'integration'}>
        <p className="modal-copy">{zh ? '将开发 Skill 加入技能池，确认目标工具已获得它，再复制开发指令开始制作能力包。' : 'Add the developer skill to Skill pool, confirm your coding tool has received it, then copy the development prompt to get started.'}</p>
        {!desktop ? <p className="integration-preview">{zh ? '请在桌面版 Nooki 中集成。浏览器预览无法检测或修改本机开发工具。' : 'Use desktop Nooki to integrate. Browser preview cannot detect or modify local coding tools.'}</p> : <>
          <div className="integration-section-heading"><span>{zh ? '开发 Skill 的位置' : 'Where the developer skill lives'}</span><button className="quiet-button" disabled={Boolean(busy)} onClick={() => void refresh()}><ReloadIcon />{zh ? '重新检测' : 'Refresh'}</button></div>
          {busy === 'refresh' && <p role="status">{zh ? '正在检测…' : 'Detecting…'}</p>}
          <div className="integration-tools">{integration && row(integration)}</div>
          {integration && <p className="integration-version">Skill {integration.bundledVersion} · Nooki {integration.platformVersion} · {zh ? '可离线集成' : 'Offline integration'}</p>}
        </>}
        <div className="integration-resources">
          {desktop && <section>
            <button className="quiet-button" disabled={Boolean(busy)} onClick={() => void perform('export', async () => { const path = await invoke<string>('developer_kit_export'); setNotice(`${zh ? '开发包已保存到' : 'Kit saved to'} ${path}`) })}><DownloadIcon />{zh ? '下载开发包' : 'Download kit'}</button>
            <p>{zh ? '使用其他工具时，可解压开发包并让工具读取其中的 SKILL.md；也可在「技能池」添加自定义工具。' : 'For other tools, extract the kit and ask the tool to read its SKILL.md, or add a custom tool in Skill pool.'}</p>
          </section>}
          <section>
            <button className="quiet-button" disabled={Boolean(busy)} onClick={() => void copyPrompt()}><CopyIcon />{zh ? '复制开发指令' : 'Copy development prompt'}</button>
            <p>{zh ? '粘贴到开发工具，填写需求后开始制作。' : 'Paste into your coding tool and add your requirements to get started.'}</p>
          </section>
        </div>
      </div>
      <div id="developer-testing-panel" className="developer-testing" role="tabpanel" aria-labelledby="developer-testing-tab" tabIndex={0} hidden={tab !== 'testing'}>
        {!desktop ? <p>{zh ? '浏览器预览只模拟界面；试装与重载需要桌面版。' : 'Browser preview simulates UI only. Trial installation and reload require desktop Nooki.'}</p> : <>
          <div className="integration-section-heading"><strong>{trial?.testProfile ? (zh ? '当前为独立测试空间' : 'Independent test workspace') : (zh ? '在独立空间试装' : 'Try packages in a separate workspace')}</strong><button className="quiet-button" disabled={!!busy} onClick={() => void refresh()}>{zh ? '刷新状态' : 'Refresh status'}</button></div>
          <p>{zh ? '测试空间使用独立资料、浏览器存储和开发工具目录，不复制个人登录。界面与宿主服务可在此验证；真实 Agent 结果需要单独的配置与验收。' : 'Test workspaces use separate data, browser storage and tool directories without copying personal login. Test UI and Host services here; real Agent results require separate configuration and acceptance.'}</p>
          {trial && <code className="integration-path">{trial.testProfile ? trial.directory : trial.trialDirectory ?? ''}</code>}
          {trial && !trial.testProfile && <>
            <button className="primary-button" disabled={!!busy || !trial.supported || trial.running} onClick={() => void perform('launch', async () => { setTrial(await invoke<TrialStatus>('developer_trial_launch')); setNotice(zh ? '测试进程已启动，请在 Nooki — Test Profile 窗口中试装。' : 'Test process started. Install in the Nooki — Test Profile window.'); })}>{trial.running ? (zh ? '测试空间运行中' : 'Test workspace running') : trial.trialDirectory ? (zh ? '重新打开测试空间' : 'Reopen test workspace') : (zh ? '打开新的测试空间' : 'Open a new test workspace')}</button>
            <p>{zh ? '当前 Nooki 会话可重开同一测试空间；重启主程序后会新建空间。旧测试资料会保留在上述目录，进程输出记录在 desktop.log。' : 'This Nooki session can reopen the same test workspace. Restarting the main app creates a new one. Earlier data stays in the shown directory; process output is in desktop.log.'}</p>
            {!trial.supported && <p role="alert">{trial.reason}</p>}
            {trial.failure && <p role="alert">{trial.failure}</p>}
          </>}
          {trial?.testProfile && <>
            <div className="developer-codex">
            <strong>{zh ? '在此空间测试 Codex' : 'Test Codex in this workspace'}</strong>
            {trial.codexEnabled ? <>
              <p>{zh ? '此测试空间已允许 Codex。请在终端运行以下命令单独登录；登录后点击「刷新状态」，再重试聊天。Nooki 不会复制日常空间的账号或资料。' : 'Codex is enabled for this test workspace. Run the command in your terminal to sign in separately, then Refresh status and retry chat. Nooki does not copy your ordinary account or data.'}</p>
              <code className="integration-path">{trial.codexLoginCommand}</code>
              <button className="quiet-button" disabled={!!busy || !trial.codexLoginCommand} onClick={() => void perform('copy-login', async () => { await navigator.clipboard.writeText(trial.codexLoginCommand!); setNotice(zh ? '独立登录命令已复制。登录由 Codex 处理。' : 'Copied the isolated login command. Codex handles sign-in.'); })}>{zh ? '复制独立登录命令' : 'Copy isolated login command'}</button>
            </> : <>
              <label className="developer-trial-consent"><input type="checkbox" checked={codexApproved} disabled={!!busy} onChange={event => setCodexApproved(event.target.checked)} />{zh ? '允许此测试空间使用单独登录的 Codex 账号运行测试，可能消耗额度。不会导入日常资料或登录；每项操作仍遵守宿主授权。' : 'I authorize Codex tests with a separately signed-in account in this workspace; calls may use quota. No ordinary data or login is imported. Host authorization still applies to each operation.'}</label>
              <button className="secondary-button" disabled={!!busy || !codexApproved} onClick={() => void perform('enable-codex', async () => { setTrial(await invoke<TrialStatus>('developer_trial_enable_codex')); setCodexApproved(false); window.dispatchEvent(new Event('workbench:agents-changed')); })}>{zh ? '允许此空间运行 Codex' : 'Enable Codex for this workspace'}</button>
            </>}
            </div>
            <button className="primary-button" disabled={!!busy} onClick={onImport}>{zh ? '检查并试装 ZIP' : 'Inspect and install ZIP'}</button>
            <p>{zh ? '先查看来源、版本和权限，再确认安装。更新失败时保留上一个有效包。修改代码后重新打包并试装更新；重载仅使用已安装的版本。' : 'Review source, version and permissions before installation. A failed update keeps the last valid package. Repack edited code and install the update; reload uses the already installed version.'}</p>
            <label className="developer-trial-selection">{zh ? '要重载的能力包' : 'Package to reload'}<select value={packageId} disabled={!!busy} onChange={event => { setPackageId(event.target.value); setReloadApproved(false) }}><option value="">{zh ? '请选择一个已启用的隔离包' : 'Choose an enabled isolated package'}</option>{packages.map(item => <option key={item.manifest.id} value={item.manifest.id}>{item.manifest.name} · {item.manifest.version}</option>)}</select></label>
            <label className="developer-trial-consent"><input type="checkbox" checked={reloadApproved} disabled={!!busy || !packageId} onChange={event => setReloadApproved(event.target.checked)} />{zh ? '停止此包的页面、任务与服务，保留保存的数据；资料授权需要重新选择。其他包不受影响。' : 'Stop this package’s pages, Jobs and services while retaining saved data. Select shared inputs again afterward. Other packages are unaffected.'}</label>
            <button className="secondary-button" disabled={!!busy || !reloadApproved || !packages.some(item => item.manifest.id === packageId)} onClick={() => void perform('reload', async () => {
              try { await setCapabilityPackageEnabled(packageId, true); setReloadApproved(false); setNotice(zh ? '能力包已重载。可重新打开页面；任务和服务不会自动重启。' : 'Package reloaded. Reopen its page when ready; Jobs and services do not restart automatically.') }
              finally { await onRefresh() }
            })}>{zh ? '重载选中的包' : 'Reload selected package'}</button>
            {packageId && packages.some(item => item.manifest.id === packageId && Object.keys(item.archive?.manifest.entries.pages ?? {}).length > 0) && <button className="quiet-button" disabled={!!busy} onClick={() => onOpenCapability(packageId)}>{zh ? '打开此包' : 'Open this package'}</button>}
          </>}
          {trial && <button className="quiet-button" disabled={!!busy} onClick={() => void perform('diagnostics', async () => {
            await navigator.clipboard.writeText(JSON.stringify({ kind: trial.testProfile ? 'desktop-test-profile' : 'desktop-personal-profile', platform: integration?.platformVersion, kit: integration?.bundledVersion, directory: trial.directory, trialDirectory: trial.trialDirectory, running: trial.running, failure: trial.failure, runtimeSupported: trial.supported, codexEnabled: trial.codexEnabled, realAgentVerified: false, packages: packages.map(item => ({ id: item.manifest.id, version: item.manifest.version, format: 2 })) }, null, 2));
            setNotice(zh ? '已复制环境与版本诊断，不包含文档内容或登录凭证。' : 'Copied environment/version diagnostics without document contents or login credentials.')
          })}>{zh ? '复制诊断信息' : 'Copy diagnostics'}</button>}
        </>}
      </div>
      {notice && <p className="integration-notice" role="status"><CheckCircledIcon />{notice}</p>}
      {error && <p className="integration-error" role="alert">{error}</p>}
    </section>
  </div>
}
