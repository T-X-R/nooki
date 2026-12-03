import { useRef, useState } from 'react'
import { CheckCircledIcon, Cross2Icon, CubeIcon, FileIcon, UploadIcon } from '@radix-ui/react-icons'
import { isIsolatedArchive } from '../../platform/package-loader.ts'
import { getRuntimeInstalledCapability, inspectCapabilityArchive, installCapabilityArchive } from '../../platform/capability-runtime.ts'

export function PackageImportModal({ language, onClose, onInstalled }: { language: 'zh' | 'en'; onClose(): void; onInstalled(): Promise<void> }) {
  const zh = language === 'zh'
  const input = useRef<HTMLInputElement>(null)
  const selection = useRef(0)
  const [candidate, setCandidate] = useState<Awaited<ReturnType<typeof inspectCapabilityArchive>> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [trusted, setTrusted] = useState(false)
  const [replacementApproved, setReplacementApproved] = useState(false)
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null)
  const inspect = async (file: File) => {
    const current = ++selection.current
    setBusy(true); setError(null); setCandidate(null); setTrusted(false); setReplacementApproved(false)
    setFileInfo({ name: file.name, size: file.size })
    try {
      const next = await inspectCapabilityArchive(file)
      if (current === selection.current) setCandidate(next)
    } catch (reason) { if (current === selection.current) setError(String(reason)) }
    finally { if (current === selection.current) setBusy(false) }
  }
  const install = async () => {
    if (!candidate || !trusted || candidate.payload.sourceReview?.requiresReplacement && !replacementApproved || candidate.payload.sourceReview?.compatibilityError) return
    setBusy(true); setError(null)
    try { await installCapabilityArchive(candidate, replacementApproved); await onInstalled(); onClose() }
    catch (reason) { setError(String(reason)) }
    finally { setBusy(false) }
  }
  const previous = candidate && getRuntimeInstalledCapability(candidate.payload.manifest.id)
  const addedPermissions = candidate?.payload.manifest.permissions.filter((permission) => !previous?.manifest.permissions.includes(permission)) ?? []
  const isolated = candidate && isIsolatedArchive(candidate.payload) ? candidate.payload : null
  const sourceReview = candidate?.payload.sourceReview
  const previousVersion = sourceReview?.expectedVersion ?? previous?.manifest.version
  const manifest = candidate?.payload.manifest
  const name = manifest?.locales?.[language]?.name ?? manifest?.name
  const description = manifest?.locales?.[language]?.description ?? manifest?.description
  const permissionNames = {
    storage: zh ? '保存能力数据' : 'Save capability data',
    'activity.read': zh ? '读取本包活动记录' : 'Read this package’s activity',
    'activity.write': zh ? '写入活动记录' : 'Write activity',
    'ai.invoke': zh ? '调用 AI 模型' : 'Use AI models',
    'codex.sessions.read': zh ? '读取 Codex 会话' : 'Read Codex sessions',
    'documents.publish': zh ? '发布文档' : 'Publish documents',
    'documents.read-selected': zh ? '读取你授权的文档' : 'Read documents you authorize',
    'board.read': zh ? '读取本包创建或你选择的任务摘要' : 'Read own or selected task summaries',
    'board.update': zh ? '编辑本包创建或你授权的待办草稿' : 'Edit own or authorized task drafts',
    'board.create': zh ? '创建任务板草稿（不会自动执行）' : 'Create task-board drafts (without starting work)',
    'artifacts.read-selected': zh ? '读取你选择的文件成果' : 'Read generated files you select',
    'artifacts.publish': zh ? '将文件成果保存到资料库' : 'Save generated files in the Library',
    'media.play-local': zh ? '读取并播放你选择的本地音频' : 'Read and play local audio you select',
    'schedules.run': zh ? '经你授权，在 Nooki 打开时定时生成草稿' : 'Schedule draft Jobs while Nooki is open, after your approval',
    'services.run': zh ? '申请离开页面后继续运行的服务' : 'Request services that continue after leaving the page',
    'agents.run': zh ? '申请经你批准的 Agent 运行' : 'Request Agent runs for your approval',
    'board.request-delegation': zh ? '请求你确认后交给 Codex 独立执行' : 'Request your approval for independent Codex execution',
    'conversations.create': zh ? '创建空白 Codex 聊天（不会发送）' : 'Create an empty Codex chat (without sending)',
    'conversations.continue': zh ? '经你确认后发送到 Codex 聊天，并读取该轮回复' : 'Send to Codex after your confirmation and read that turn’s reply',
    'conversations.handoff': zh ? '经你审核后保存聊天草稿（不会发送）' : 'Save a chat draft after your review (without sending)',
    'board.attach-delivery': zh ? '请求为你选择的任务附加成果（不会执行或验收）' : 'Request attachment access to tasks you select (without executing or accepting)',
  }
  const fileSize = fileInfo && (fileInfo.size < 1024 * 1024
    ? `${(fileInfo.size / 1024).toLocaleString(language, { maximumFractionDigits: 1 })} KB`
    : `${(fileInfo.size / (1024 * 1024)).toLocaleString(language, { maximumFractionDigits: 1 })} MB`)
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
    <section className="modal package-import-modal" role="dialog" aria-modal="true" aria-labelledby="package-import-title" aria-describedby="package-import-description" aria-busy={busy}>
      <div className="modal-header"><div><h2 id="package-import-title">{zh ? '安装能力包' : 'Install capability'}</h2><p id="package-import-description">{zh ? '将独立开发的能力添加到你的工作台。' : 'Add an independently built capability to your workspace.'}</p></div><button className="icon-button" disabled={busy} onClick={onClose} aria-label={zh ? '关闭' : 'Close'}><Cross2Icon /></button></div>
      <input className="visually-hidden" ref={input} type="file" accept=".zip" aria-label={zh ? '选择能力包文件' : 'Choose capability file'} disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; if (file) void inspect(file); event.target.value = '' }} />
      {manifest ? <>
        <section className="package-summary">
          <div className="package-summary-heading"><span className="package-summary-icon"><CubeIcon /></span><div><div className="package-summary-name"><h3>{name}</h3><span>v{manifest.version}</span></div><code>{manifest.id}</code></div></div>
          {description && <p className="package-summary-description">{description}</p>}
          {previousVersion && <p className="package-update">{zh ? '版本更新' : 'Version update'}<span>{previousVersion} → {manifest.version}</span></p>}
          <button className="package-file" disabled={busy} onClick={() => input.current?.click()}><FileIcon /><span><strong>{fileInfo?.name}</strong><small>{fileSize}</small></span><span className="package-file-change">{zh ? '更换文件' : 'Change file'}</span></button>
        </section>
        <section className="package-permissions" aria-labelledby="package-permissions-title">
          <h3 id="package-permissions-title">{zh ? '请求的权限' : 'Requested permissions'}<span>{manifest.permissions.length}</span></h3>
          {manifest.permissions.length ? <ul>{manifest.permissions.map(permission => <li key={permission}><span>{permissionNames[permission]}</span>{previous && addedPermissions.includes(permission) && <small>{zh ? '新增' : 'New'}</small>}</li>)}</ul> : <p className="package-no-permissions"><CheckCircledIcon />{zh ? '此能力未请求额外权限' : 'This capability requests no additional permissions'}</p>}
        </section>
        {isolated && <section className="package-permissions"><h3>{zh ? '包信息' : 'Package information'}</h3><p>{zh ? '格式' : 'Format'} 2 · Host API {isolated.manifest.hostApi} · {zh ? '数据版本' : 'Data version'} {isolated.manifest.dataVersion}</p><p>{Object.entries(isolated.manifest.entries).map(([kind, entries]) => `${kind}: ${Object.keys(entries ?? {}).join(', ')}`).join(' · ')}</p><p>{isolated.files.length} {zh ? '个文件，解压后' : 'files, expanded'} {(isolated.expandedBytes / 1024).toFixed(1)} KiB</p><p role="status">{isolated.activationAvailable ? (zh ? '安装后在独立运行环境中使用声明的入口和 Host 服务，可随时停止。' : 'Runs declared entries and Host services in an independently stoppable runtime.') : zh ? '当前系统无法运行此新格式能力包。静态检查未执行包代码。' : isolated.activationReason}</p></section>}
        {sourceReview && <section className="package-permissions">
          <h3>{zh ? '来源与保留数据' : 'Source and retained data'}</h3>
          <p>{zh ? '本地文件由你手动批准；尚未验证发布者签名。' : 'You approve this local file manually; its publisher signature is not verified.'}</p>
          {sourceReview.previousSource && <p>{zh ? '上次批准' : 'Previously approved'}: {sourceReview.previousSource.sourceLabel} · v{sourceReview.previousSource.version}</p>}
          <p>{sourceReview.requiresReplacement ? (zh ? '相同的包 ID 或更高版本不能证明来源相同。请明确决定是否让此文件接替原包并使用保留数据。' : 'A matching ID or higher version does not prove the same source. Decide whether this file may replace the package and use retained data.') : sourceReview.previousSource ? (zh ? '文件内容与上次批准的 ZIP 完全相同。' : 'The ZIP bytes match the previously approved file.') : (zh ? '首次批准此文件。' : 'First approval of this file.')}</p>
          <details><summary>{zh ? '查看文件摘要' : 'View file digest'}</summary><code style={{ overflowWrap: 'anywhere' }}>{sourceReview.source.payloadSha256}</code></details>
          {sourceReview.legacyMigration && <p role="status">{zh ? '升级时会复制此旧包的私有数据，在临时区域执行迁移。旧浏览器数据、历史任务和文档不会删除；失败保留旧版本，成功后可回退到旧包。旧任务仅保留历史，不会转交新代码继续执行。' : 'Upgrade copies this legacy package’s private data into a staged migration. Original browser data, historical tasks and documents remain. Failure preserves the old version; successful conversion can roll back to the old package. Old task attempts remain history and are not resumed by the new code.'}</p>}
          {sourceReview.migrationFrom != null && <p role="status">{zh ? `安装时会将包内数据从版本 ${sourceReview.migrationFrom} 迁移到 ${isolated?.manifest.dataVersion}。迁移仅操作临时副本；失败会保留原包和数据，成功后可回退到更新前的版本与数据。` : `Installation will migrate private data from version ${sourceReview.migrationFrom} to ${isolated?.manifest.dataVersion}. Migration uses a temporary copy; failure keeps the original package and data. A successful update retains the previous code/data pair for rollback.`}</p>}
          {sourceReview.compatibilityError && <p role="alert">{zh ? '数据格式不兼容或无法确认。需要先完成数据迁移；原包和数据不会被替换。' : 'The retained data schema is incompatible or unknown. Private-data migration is required; the existing package and data will remain unchanged.'}</p>}
          {sourceReview.requiresReplacement && !sourceReview.compatibilityError && <div className="package-consent"><label><input type="checkbox" checked={replacementApproved} onChange={event => setReplacementApproved(event.target.checked)} disabled={busy} /><span>{zh ? '我批准此文件接替原包，并访问此包 ID 下的保留数据' : 'I approve this file replacing the package and accessing retained data for this package ID'}</span></label></div>}
        </section>}
        {(!isolated || isolated.activationAvailable) && <div className="package-consent"><label><input type="checkbox" checked={trusted} onChange={event => setTrusted(event.target.checked)} disabled={busy} /><span>{zh ? '我信任此包的来源，并同意授予上述权限' : 'I trust this source and agree to grant the permissions above'}</span></label>{!isolated && <p>{zh ? '能力包与 Nooki 在同一环境运行，不提供不可信代码隔离。' : 'Capabilities run alongside Nooki, without isolation for untrusted code.'}</p>}</div>}
      </> : <button className="package-picker" disabled={busy} onClick={() => input.current?.click()}><span className="package-picker-icon"><UploadIcon /></span><strong>{busy ? (zh ? '正在检查能力包…' : 'Checking package…') : (zh ? '选择能力包文件' : 'Choose a capability file')}</strong><span>{zh ? '.capability.zip 格式 · 最大 32 MiB（旧格式 12 MiB）' : '.capability.zip format · Up to 32 MiB (legacy: 12 MiB)'}</span></button>}
      {error && <p className="package-import-error" role="alert">{error}</p>}
      <div className="modal-footer"><button className="secondary-button" disabled={busy} onClick={onClose}>{zh ? '取消' : 'Cancel'}</button><button className="primary-button" disabled={!candidate || !trusted || !sourceReview || !!sourceReview.compatibilityError || sourceReview.requiresReplacement && !replacementApproved || busy || !!isolated && !isolated.activationAvailable} onClick={() => void install()}>{busy && candidate ? (zh ? '正在安装…' : 'Installing…') : zh ? (previousVersion ? '确认更新' : '确认安装') : previousVersion ? 'Confirm update' : 'Confirm installation'}</button></div>
    </section>
  </div>
}
