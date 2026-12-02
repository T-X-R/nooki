export async function mount({ root, host }) {
  root.innerHTML = '<main><h1></h1><p data-intro></p><label><span data-title></span><input maxlength="120"></label><nav><button data-start></button><button data-refresh></button><button data-pending hidden></button></nav><details data-uncertain hidden><summary></summary><p></p><button data-discard></button></details><p role="alert"></p><section class="layout"><aside><h2></h2><ul></ul><button data-more hidden></button></aside><section><p role="status"></p><pre></pre><nav><button data-cancel hidden></button><button data-retry hidden></button></nav></section></section></main>'
  const q = selector => root.querySelector(selector)
  const text = (zh, en) => host.environment.getSnapshot().language === 'zh' ? zh : en
  const labels = () => ({ running: text('进行中','Running'), completed: text('已完成','Completed'), failed: text('失败','Failed'), cancelled: text('已取消','Cancelled'), interrupted: text('已中断','Interrupted') })
  const stages = () => ({ 'choose-documents': text('选择笔记','Choose notes'), 'prepare-note': text('汇总内容','Assemble notes'), 'publish-note': text('保存到资料库','Save to Library') })
  let pending = await host.storage.get('pending-job-request'), selected = null, busy = false, cursor = null, unsubscribe = () => {}, items = []
  if (pending && !['start','cancel','retry'].includes(pending.method)) throw new Error('Invalid retained Job request')
  const render = () => {
    q('h1').textContent = text('笔记合集','Note bundles')
    q('[data-intro]').textContent = text('选择资料库笔记，在后台汇总并保存副本。关闭页面不会停止已启动的任务；重新打开可查看进度。','Choose Library notes and save a combined copy in the background. Accepted Jobs continue after closing this page; reopen to observe progress.')
    q('[data-title]').textContent = text('合集标题','Bundle title'); q('h2').textContent = text('执行记录','Job history')
    for (const [name,zh,en] of [['start','选择笔记并汇总','Collect selected notes'],['refresh','刷新记录','Refresh history'],['pending','重试原请求','Retry same request'],['cancel','取消任务','Cancel Job'],['retry','重试此轮任务','Retry this attempt'],['more','加载更多','Load more']]) {q(`[data-${name}]`).textContent=text(zh,en);q(`[data-${name}]`).disabled=busy}
    q('[data-start]').disabled = busy || !!pending || !q('input').value.trim() || items.some(job => job.status === 'running')
    q('input').disabled = busy || !!pending
    q('[data-pending]').hidden = !pending
    q('[data-uncertain]').hidden = !pending
    q('summary').textContent = text('请求无法继续？','Unable to continue this request?')
    q('[data-uncertain] p').textContent = text('先刷新并检查执行记录。放弃请求不会取消已经启动的任务。','Refresh and check history first. Discarding a request does not cancel work that already started.')
    q('[data-discard]').textContent = text('已检查记录，放弃待确认请求','History checked — discard pending request');q('[data-discard]').disabled=busy
    q('[data-cancel]').hidden = !selected?.controllable || selected.status !== 'running' || !!pending
    q('[data-retry]').hidden = !selected?.controllable || !['failed','cancelled','interrupted'].includes(selected.status) || !!pending
    q('[role=status]').textContent = pending ? text('原请求已保留。回复不确定时请重试原请求，或刷新执行记录。','The exact request is retained. If its reply is uncertain, retry the same request or refresh history.') : selected ? `${labels()[selected.status]} · ${text('轮次','Attempt')} ${selected.attempt}${selected.stage ? ` · ${stages()[selected.stage] || selected.stage}` : ''}` : text('选择一条记录查看进度和结果。','Select a Job to see its progress and result.')
    q('pre').textContent = selected ? selected.error || (selected.result ? selected.job === 'assemble' ? selected.result.content : `${selected.result.title}\n${selected.result.documents} ${text('篇笔记已汇总保存到资料库。','notes collected and saved to the Library.')}\n${selected.result.savedTo}` : '') : ''
    q('ul').replaceChildren()
    for (const item of items) { const li=document.createElement('li'), button=document.createElement('button'); button.textContent=`${item.job === 'assemble' ? text('整理笔记（子任务）','Assemble notes (child Job)') : item.input.title} · ${labels()[item.status]}`;button.onclick=()=>perform(()=>open(item.id));li.append(button);q('ul').append(li) }
    document.documentElement.dataset.theme=host.environment.getSnapshot().theme
  }
  const perform = async action => { if (busy) return; busy=true;q('[role=alert]').textContent='';render();try {await action()}catch(error){q('[role=alert]').textContent=error.message??String(error)}finally{busy=false;render()} }
  const refresh = async (append=false) => {const page=await host.jobs.list({limit:25,...(append&&cursor?{after:cursor}:{})});items=append?[...items,...page.items]:page.items;cursor=page.nextCursor;q('[data-more]').hidden=!cursor;render()}
  const open = async id => {
    unsubscribe();selected=await host.jobs.get(id);render()
    unsubscribe=host.jobs.subscribe(id, job=>{selected=job;items=items.map(item=>item.id===job.id?job:item);render()},error=>{q('[role=alert]').textContent=error.message})
  }
  const submit = async () => {
    const intent=pending
    const job=intent.method==='start'?await host.jobs.start('collect',intent.input,{idempotencyKey:intent.key}):await host.jobs[intent.method](intent.id,intent.attempt)
    await host.storage.remove('pending-job-request');pending=null;await refresh();await open(job.id)
  }
  const request = async intent => {await host.storage.set('pending-job-request',intent);pending=intent;await submit()}
  q('[data-start]').onclick=()=>perform(()=>request({method:'start',input:{title:q('input').value.trim()},key:crypto.randomUUID()}))
  q('[data-cancel]').onclick=()=>perform(()=>request({method:'cancel',id:selected.id,attempt:selected.attempt}))
  q('[data-retry]').onclick=()=>perform(()=>request({method:'retry',id:selected.id,attempt:selected.attempt}))
  q('[data-pending]').onclick=()=>perform(submit)
  q('[data-discard]').onclick=()=>perform(async()=>{await host.storage.remove('pending-job-request');pending=null;await refresh()})
  q('[data-refresh]').onclick=()=>perform(async()=>{await refresh();if(selected)await open(selected.id)})
  q('[data-more]').onclick=()=>perform(()=>refresh(true));q('input').oninput=render
  if(pending?.method==='start')q('input').value=pending.input.title
  render();await refresh();const latest=items.filter(job=>!job.parentExecutionId).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];if(latest)await open(latest.id);host.environment.subscribe(render)
}
