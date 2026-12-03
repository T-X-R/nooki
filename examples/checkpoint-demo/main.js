export async function mount({ root, host }) {
  let items = [], selected, pending = await host.storage.get('checkpoint-pending'), busy = false, stop = () => {}, closed = false, after
  const zh = () => host.environment.getSnapshot().language === 'zh', text = (en, cn) => zh() ? cn : en
  root.innerHTML = '<section class="checkpoint-demo"><h1></h1><p data-info></p><div class="actions"><button data-start></button><button data-refresh></button><button data-pending hidden></button><button data-stop hidden></button><button data-retry hidden></button><button data-more hidden></button></div><p role="status"></p><p role="alert"></p><ul></ul><pre></pre></section>'
  const q = selector => root.querySelector(selector)
  const render = () => {
    if (closed) return
    q('h1').textContent = text('Checkpoint demo', '检查点示例')
    q('[data-info]').textContent = text('Wait ten seconds, fail once, then explicitly retry to publish without repeating the completed wait. Legacy records remain readable; start a new run after upgrading.', '等待十秒后故意失败一次，明确重试即可跳过已完成的等待并发布。旧任务保留历史，升级后请创建新任务。')
    for (const [key,en,cn] of [['start','Run demo','运行示例'],['refresh','Refresh','刷新'],['pending','Retry original request','重试原请求'],['stop','Cancel run','取消任务'],['retry','Retry this attempt','重试此轮任务'],['more','Load more','加载更多']]) {q(`[data-${key}]`).textContent=text(en,cn);q(`[data-${key}]`).disabled=busy}
    q('[data-start]').disabled=busy||!!pending||items.some(item=>item.status==='running')
    q('[data-pending]').hidden=!pending;q('[data-more]').hidden=!after
    q('[data-stop]').hidden=!!pending||!selected?.controllable||selected.status!=='running'
    q('[data-retry]').hidden=!!pending||!selected?.controllable||!['failed','cancelled','interrupted'].includes(selected.status)
    q('[role=status]').textContent=pending?text('The original request is retained. Retry it unchanged after an uncertain reply.', '原请求已保留，回复不确定时请重试原请求。'):selected?`${selected.status} · ${text('Attempt','轮次')} ${selected.attempt}`:''
    q('pre').textContent=selected?.error|| (selected?.result?JSON.stringify(selected.result,null,2):'')
    q('ul').replaceChildren()
    for(const item of items){const li=document.createElement('li'),button=document.createElement('button');button.textContent=`v${item.capabilityVersion} · ${item.input?.date??item.id} · ${item.status}`;button.onclick=()=>act(()=>observe(item.id));li.append(button);q('ul').append(li)}
    document.documentElement.dataset.theme=host.environment.getSnapshot().theme
  }
  const act=async action=>{if(busy)return;busy=true;q('[role=alert]').textContent='';render();try{await action()}catch(error){q('[role=alert]').textContent=String(error.message??error)}finally{busy=false;render()}}
  const refresh=async append=>{const page=await host.jobs.list({limit:25,...(append&&after?{after}:{})});items=append?[...items,...page.items]:page.items;after=page.nextCursor;render()}
  const observe=async id=>{stop();selected=await host.jobs.get(id);render();stop=host.jobs.subscribe(id,run=>{selected=run;items=items.map(item=>item.id===id?run:item);render()},error=>{q('[role=alert]').textContent=error.message})}
  const submit=async()=>{const request=pending,job=request.method==='start'?await host.jobs.start('demo',request.input,{idempotencyKey:request.key}):await host.jobs[request.method](request.id,request.attempt);await host.storage.remove('checkpoint-pending');pending=null;await refresh();await observe(job.id)}
  const request=async value=>{await host.storage.set('checkpoint-pending',value);pending=value;await submit()}
  q('[data-start]').onclick=()=>act(()=>request({method:'start',key:crypto.randomUUID(),input:{key:crypto.randomUUID(),date:new Date().toLocaleDateString('en-CA')}}))
  q('[data-refresh]').onclick=()=>act(async()=>{await refresh();if(selected)await observe(selected.id)})
  q('[data-pending]').onclick=()=>act(submit)
  q('[data-stop]').onclick=()=>act(()=>request({method:'cancel',id:selected.id,attempt:selected.attempt}))
  q('[data-retry]').onclick=()=>act(()=>request({method:'retry',id:selected.id,attempt:selected.attempt}))
  q('[data-more]').onclick=()=>act(()=>refresh(true))
  render();await refresh();const latest=[...items].sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];if(latest)await observe(latest.id)
  const environment=host.environment.subscribe(render)
  return()=>{closed=true;stop();environment();root.replaceChildren()}
}
