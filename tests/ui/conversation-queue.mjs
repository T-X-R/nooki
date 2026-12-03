// The browser owns the queue. A controllable native turn records exactly what reached the agent.
import assert from 'node:assert/strict';

const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { chromium } = playwright.chromium ? playwright : playwright.default;
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1240, height: 820 } });
page.setDefaultTimeout(5000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.addInitScript(() => {
    localStorage.setItem('personal-workbench-preferences', JSON.stringify({ state: { view:'conversations', language:'zh', theme:'light' }, version:0 }));
    const threads = new Map(), callbacks = new Map(), events = new Map();
    let nextId = 1, tasks = [];
    const emit = (method, params) => {
      const handler = events.get('workbench:conversation-event');
      callbacks.get(handler)?.({ event:'workbench:conversation-event', id:handler, payload:structuredClone({ method, params }) });
    };
    window.qa = { requests:[], createdAgents:[] };
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    window.__TAURI_INTERNALS__ = {
      metadata:{ currentWindow:{ label:'main' }, currentWebview:{ label:'main' } },
      transformCallback(fn) { const id=nextId++; callbacks.set(id,fn); return id; },
      unregisterCallback(id) { callbacks.delete(id); },
      async invoke(command, args={}) {
        if (command==='plugin:event|listen') { events.set(args.event,args.handler); return args.handler; }
        if (command.startsWith('plugin:') || command==='capability_broker_ready') return;
        if (command==='desktop_pet_preferences') return { enabled:false };
        if (command==='desktop_pet_navigation' || command==='desktop_pet_appearance') return null;
        if (command==='capability_agent') return 'codex';
        if (command==='agent_tools') return [{ id:'codex',name:'Codex' },{ id:'claude',name:'Claude Code' }].map(tool=>({...tool,detected:true,servesCapabilities:true,signIn:{state:'in'}}));
        if (['list_capabilities','skill_pool_list','library_list_documents','library_capture_sources','activity_list','activity_import'].includes(command)) return [];
        if (command==='library_organization') return { folders:[], topics:[], origins:{}, trash:{}, sections:{} };
        if (command==='conversation_models') return { models:[] };
        if (command==='tasks_read') return tasks;
        if (command==='tasks_write') { tasks=args.records; return; }
        if (command==='conversation_list') return { data:[...threads.values()].map(thread=>({...thread,turns:[]})), nextCursor:null };
        if (command==='conversation_read') return structuredClone(threads.get(args.id));
        if (command==='conversation_create') {
          const agent=args.agent || 'codex';
          window.qa.createdAgents.push(agent);
          const thread={ id:'chat-'+threads.size,agent,preview:'',createdAt:threads.size+1,updatedAt:1,turns:[] };
          threads.set(thread.id,thread);
          return structuredClone(thread);
        }
        if (command==='task_cancel_invocation') { window.qa.interrupt(); return { pending:false }; }
        if (command==='conversation_run') {
          const {threadId,requestId,message}=args.request;
          const thread=threads.get(threadId);
          thread.preview ||= message;
          const turn={id:requestId,status:'inProgress',items:[{id:'user-'+requestId,type:'userMessage',clientId:requestId,content:[{type:'text',text:message}]}]};
          thread.turns.push(turn);
          window.qa.requests.push({threadId,message,requestId});
          emit('turn/started',{threadId,turn});
          return new Promise((resolve,reject)=>{
            window.qa.finish=()=>{ turn.status='completed'; emit('turn/completed',{threadId,turn}); resolve({threadId,turnId:turn.id,artifacts:[]}); };
            window.qa.interrupt=()=>{ turn.status='interrupted'; emit('turn/completed',{threadId,turn}); reject(new Error('Cancelled')); };
          });
        }
        throw new Error('Unexpected command '+command);
      },
    };
  });
  await page.goto(process.env.CONVERSATION_TEST_URL || 'http://127.0.0.1:5193/');
  const composer=page.getByRole('textbox',{name:'消息',exact:true});
  const queueSend=page.getByRole('button',{name:'排队发送',exact:true});
  const stop=page.getByRole('button',{name:'停止生成',exact:true});
  const enqueue=async(message)=>{
    await composer.fill(message);
    await queueSend.click();
    await page.getByText(message,{exact:true}).waitFor();
    assert.equal(await composer.inputValue(),'');
  };
  const sent=()=>page.evaluate(()=>window.qa.requests.map(({threadId,message})=>[threadId,message]));
  const agentPicker=page.getByRole('button',{name:/会话 Agent/i});
  const emptyHistory = page.getByText('暂无会话', { exact:true });
  await emptyHistory.waitFor();
  assert.equal(await emptyHistory.evaluate(element=>getComputedStyle(element).fontSize), '12px');
  assert.equal(await page.getByText('点击「新建对话」开始', { exact:true }).count(), 0);
  assert.equal(await composer.getAttribute('placeholder'), '输入消息…');
  for (const [theme, width] of [['dark', 760], ['light', 980]]) {
    await page.setViewportSize({ width, height:680 });
    await page.evaluate(async theme=>{
      document.documentElement.dataset.theme=theme;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    }, theme);
    await agentPicker.focus();
    await agentPicker.press('ArrowDown');
    const menu=page.getByRole('listbox', {name:/会话 Agent/i});
    const selected=menu.getByRole('option', {selected:true});
    await selected.waitFor();
    const bounds=await menu.boundingBox();
    assert.ok(bounds.x>=0 && bounds.x+bounds.width<=width && bounds.y>=0 && bounds.y+bounds.height<=680, 'Agent menu stays inside the viewport');
    for (const name of ['Codex','Claude Code']) {
      const label=menu.getByText(name,{exact:true});
      const lines=await label.evaluate(element=>{
        const range=document.createRange();
        range.selectNodeContents(element);
        return [...range.getClientRects()].filter(rect=>rect.width>0).map(rect=>rect.top);
      });
      assert.equal(new Set(lines).size,1, name+' should fit on one line');
    }
    assert.ok(await selected.locator('svg').last().isVisible(), 'The selected agent has a visible check');
    await page.keyboard.press('Escape');
    await menu.waitFor({state:'hidden'});
    assert.equal(await agentPicker.evaluate(el=>el===document.activeElement), true);
  }
  await page.setViewportSize({ width:1240, height:820 });
  await agentPicker.click();
  await page.getByRole('option',{name:'Claude Code',exact:true}).click();
  await composer.fill('先读资料');
  await composer.press('Enter');
  await page.waitForFunction(()=>window.qa.requests.length===1);
  assert.deepEqual(await page.evaluate(()=>window.qa.createdAgents),['claude']);
  await stop.waitFor();
  await enqueue('这条需要撤回');
  await page.getByRole('button',{name:/撤回/}).click();
  await page.getByText('这条需要撤回',{exact:true}).waitFor({state:'detached'});
  await enqueue('第一条补充');
  await enqueue('第二条补充');
  assert.deepEqual(await sent(),[['chat-0','先读资料']]);
  // A different conversation gets its own composer and the global default agent.
  await page.getByRole('button',{name:'创建会话',exact:true}).click();
  assert.equal(await page.getByText('第一条补充',{exact:true}).count(),0);
  assert.match(await agentPicker.innerText(),/Codex/);
  await page.evaluate(()=>window.qa.finish());
  await page.waitForFunction(()=>window.qa.requests.length===2);
  await page.evaluate(()=>window.qa.finish());
  await page.waitForFunction(()=>window.qa.requests.length===3);
  assert.deepEqual(await sent(),[['chat-0','先读资料'],['chat-0','第一条补充'],['chat-0','第二条补充']]);
  await page.getByRole('button',{name:'先读资料',exact:true}).click();
  await enqueue('停止后等待确认');
  await stop.click();
  await page.getByRole('button',{name:'重新连接',exact:true}).waitFor();
  await page.getByText('停止后等待确认',{exact:true}).waitFor();
  const resume=page.getByRole('button',{name:'继续发送',exact:true});
  await resume.waitFor();
  assert.equal((await sent()).length,3);
  await resume.click();
  await page.waitForFunction(()=>window.qa.requests.length===4);
  assert.deepEqual((await sent()).at(-1),['chat-0','停止后等待确认']);
  assert.deepEqual(errors,[]);
  console.log('PASS: per-chat agent selection, withdrawable FIFO queue, background dispatch and pause on stop');
} finally {
  await browser.close();
}
