export async function mount({ root, host }) {
  root.innerHTML = '<main class="weekly-drafts"><h1></h1><p data-intro></p><label><span data-label="title"></span><input data-title maxlength="120"></label><div class="schedule-time"><label><span data-label="day"></span><select data-day></select></label><label><span data-label="time"></span><input data-time type="time" value="17:00"></label><label><span data-label="zone"></span><input data-zone></label></div><div class="actions"><button data-select></button><button data-schedule></button><button data-generate></button><button data-clear hidden></button></div><p data-sources></p><p role="alert"></p><p role="status"></p><h2 data-label="schedules"></h2><div data-schedules></div><h2 data-label="drafts"></h2><div data-jobs></div><button data-refresh></button><button data-more hidden></button><pre data-preview></pre><button data-publish disabled></button></main>'
  const q = selector => root.querySelector(selector), zh = host.environment.getSnapshot().language === 'zh', text = (en, cn) => zh ? cn : en
  let saved = await host.storage.get('weekly') ?? {}, sources = saved.sources ?? [], selected = null, jobs = [], busy = false, closed = false, cursor = null, observing = () => {}
  q('h1').textContent = text('Weekly drafts', '每周草稿')
  q('[data-intro]').textContent = text('Use fixed selected notes to generate reviewable drafts while Nooki is open. Missed runs are skipped. Publish only when you are ready.', '使用固定版本的所选资料，在 Nooki 打开时生成可审阅的周报草稿。错过不补跑，由你决定是否发布。')
  for (const [key,en,cn] of [['title','Report title','周报标题'],['day','Day','星期'],['time','Time','时间'],['zone','Timezone','时区'],['schedules','Schedules','定时计划'],['drafts','Drafts','草稿']]) q(`[data-label="${key}"]`).textContent = text(en,cn)
  for (const [i,name] of (zh ? ['周一','周二','周三','周四','周五','周六','周日'] : ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']).entries()) { const o = document.createElement('option'); o.value = String(i+1); o.textContent = name; q('[data-day]').append(o) }
  q('[data-day]').value = String(saved.pending?.input.weekday ?? 5)
  q('[data-title]').value = saved.pending?.input.title ?? saved.manual?.input.title ?? text('Weekly report', '本周周报')
  q('[data-zone]').value = saved.pending?.input.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  if (saved.pending) q('[data-time]').value = `${String(saved.pending.input.hour).padStart(2,'0')}:${String(saved.pending.input.minute).padStart(2,'0')}`
  const persist = () => host.storage.set('weekly', { ...saved, sources })
  const render = () => {
    for (const [selector,en,cn] of [['[data-select]','Choose notes','选择资料'],['[data-generate]','Generate a draft now','现在生成草稿'],['[data-clear]','Discard pending request','放弃待确认请求'],['[data-refresh]','Refresh','刷新'],['[data-more]','More drafts','更多草稿'],['[data-publish]','Publish selected draft','发布所选草稿']]) q(selector).textContent = text(en,cn)
    q('[data-schedule]').textContent = saved.pending ? text('Retry same schedule','重试同一计划') : text('Review schedule','审核定时计划')
    q('[data-clear]').hidden = !saved.pending && !saved.manual;
    if (saved.manual) q('[data-generate]').textContent = text('Retry same generation','重试同一次生成'); q('[data-more]').hidden = !cursor
    q('[data-sources]').textContent = (saved.pending?.input.agent.sources ?? sources).map(s => s.title).join(' · ')
    for (const element of root.querySelectorAll('button,input,select')) element.disabled = busy
    for (const element of root.querySelectorAll('input,select,[data-select]')) element.disabled = busy || !!saved.pending || !!saved.manual
    q('[data-generate]').disabled = busy || !!saved.pending
    q('[data-schedule]').disabled = busy || !!saved.manual
    q('[data-publish]').disabled = busy || !selected?.result?.draft
    q('[data-preview]').textContent = selected?.result?.draft ?? ''
  }
  const action = async fn => { if (busy) return; busy = true; q('[role=alert]').textContent = ''; render(); try { await fn() } catch (e) { q('[role=alert]').textContent = String(e) } finally { busy = false; if (!closed) render() } }
  const refresh = async more => {
    const schedules = await host.schedules.list(); q('[data-schedules]').replaceChildren()
    for (const s of schedules) {
      const row = document.createElement('article'), copy = document.createElement('p'); copy.textContent = `${s.input.title} · ${s.status} · ${s.input.timezone}${s.status === 'active' ? ` · ${new Date(s.nextAt * 1000).toLocaleString(undefined,{timeZone:s.input.timezone})}` : ''}${s.last ? ` · ${s.last.state}` : ''}${s.reason ? ` · ${s.reason}` : ''}`; row.append(copy)
      for (const [name,caption] of (s.status === 'removed' ? [] : [[s.status === 'active' ? 'pause' : 'resume',s.status === 'active' ? text('Pause','暂停') : text('Review and resume','审核后恢复')],['remove',text('Remove','移除')]])) { const b = document.createElement('button'); b.textContent = caption; b.onclick = () => void action(async () => { await host.schedules[name](s.id); await refresh(false) }); row.append(b) }
      q('[data-schedules]').append(row)
    }
    const page = await host.jobs.list({ limit: 25, ...(more && cursor ? { after: cursor } : {}) }); jobs = more ? [...jobs,...page.items] : [...page.items]; cursor = page.nextCursor
    q('[data-jobs]').replaceChildren()
    for (const job of jobs.filter(j => j.job === 'draft').sort((a,b) => b.createdAt.localeCompare(a.createdAt))) {
      const row = document.createElement('article'), open = document.createElement('button'); open.textContent = `${job.input.title} · ${job.status} · ${new Date(job.createdAt).toLocaleString()}`
      open.onclick = () => { selected = job; render(); observing(); observing = host.jobs.subscribe(job.id, fresh => { selected = fresh; render() }, error => { q('[role=alert]').textContent = String(error) }) }; row.append(open)
      if (job.error) { const error = document.createElement('p'); error.textContent = job.error; row.append(error) }
      if (job.status === 'running' && job.controllable) { const cancel = document.createElement('button'); cancel.textContent = text('Stop','停止'); cancel.onclick = () => void action(async () => { await host.jobs.cancel(job.id,job.attempt); await refresh(false) }); row.append(cancel) }
      q('[data-jobs]').append(row)
    }
  }
  const jobInput = () => {
    const title = q('[data-title]').value.trim(); if (!title || !sources.length) throw new Error(text('Enter a title and choose notes first','请先填写标题并选择资料'))
    return { title, agent: { agentId: 'codex', instructions: text(`Draft a concise weekly report titled "${title}" using only the selected notes. Separate completed work, unresolved issues and next steps. Do not invent facts. Return the report in the draft field.`,`仅根据所选资料撰写题为“${title}”的简洁周报，分为已完成工作、待解决问题和下一步。不编造事实。将报告放在 draft 字段。`), sources, outputSchema: { type:'object',additionalProperties:false,required:['draft'],properties:{draft:{type:'string',maxLength:8000}} } } }
  }
  q('[data-select]').onclick = () => void action(async () => { const choice = await host.library.requestSelection({ kinds:['document'],purpose:text('Use fixed notes for weekly drafts','用于定时周报的固定版本资料'),limit:10 }); if (choice.status === 'selected') { sources = choice.grant.documents.map(d => d.reference); await persist() } })
  q('[data-schedule]').onclick = () => void action(async () => {
    if (!saved.pending) { const input = jobInput(), [hour,minute] = q('[data-time]').value.split(':').map(Number); saved.pending = { key:crypto.randomUUID(), input:{title:input.title,job:'draft',input,agent:input.agent,timezone:q('[data-zone]').value,weekday:Number(q('[data-day]').value),hour,minute,missedRun:'skip',sourcePolicy:'selected-snapshots',effect:'draft'} }; await persist() }
    const result = await host.schedules.create(saved.pending.input,{idempotencyKey:saved.pending.key})
    if (result.status === 'scheduled') { delete saved.pending; await persist(); await refresh(false) }
  })
  q('[data-clear]').onclick = () => void action(async () => { delete saved.pending; delete saved.manual; await persist(); await refresh(false) })
  q('[data-generate]').onclick = () => void action(async () => {
    saved.manual ??= { key:crypto.randomUUID(),input:jobInput() }; await persist()
    const run = await host.jobs.start('draft',saved.manual.input,{idempotencyKey:saved.manual.key}); delete saved.manual; await persist(); selected = run; await refresh(false)
    observing(); observing = host.jobs.subscribe(run.id, fresh => { selected=fresh;render() }, error => { q('[role=alert]').textContent=String(error) })
  })
  q('[data-refresh]').onclick = () => void action(() => refresh(false)); q('[data-more]').onclick = () => void action(() => refresh(true))
  q('[data-publish]').onclick = () => void action(async () => { const result=selected.result;await host.documents.publish({key:selected.id,title:result.title,content:result.draft,documentDate:result.date,collectionKey:'reports',collectionName:text('Weekly reports','周报')});q('[role=status]').textContent=text('Published to Library','已发布到资料库') })
  render(); await action(() => refresh(false))
  return () => { closed=true;observing();root.replaceChildren() }
}
