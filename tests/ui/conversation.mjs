// Browser suite. Run `npm run dev -- --host 127.0.0.1 --port 5193`, then `npm run test:ui`.
// Use PLAYWRIGHT_MODULE for an external Playwright installation; requires Chrome.
// CONVERSATION_TEST_URL defaults to http://127.0.0.1:5193/. No real Codex calls are made.
import assert from 'node:assert/strict';
const commandManifest = {id:'qa.commands',name:'每日总结',description:'通过会话调用的独立能力包',version:'1.0.0',entrypoints:['page','job','command'],permissions:[]};
const installed = [
 ...['com.personal.codex-daily-review', 'com.personal.diary'].map(id => ({manifest:{id,name:id,description:'Removed bundled package',version:'1.0.0',entrypoints:['page'],permissions:[]},enabled:true})),
 {manifest:{id:'qa.external',name:'Independent package',description:'Installed from a ZIP',version:'1.0.0',entrypoints:['page'],permissions:[]},enabled:false,packageVersion:'1.0.0'},
 {manifest:commandManifest,enabled:true,packageVersion:'1.0.0'},
];
const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { chromium } = playwright.chromium ? playwright : playwright.default;
const browser = await chromium.launch({headless:true, channel:'chrome'});
const context = await browser.newContext({viewport:{width:1240,height:820},permissions:['clipboard-read','clipboard-write']});
const page = await context.newPage();
const errors = [];
page.on('pageerror', e=>errors.push(e.message));
try {
await page.addInitScript((installed)=>{
 localStorage.setItem('personal-workbench-preferences',JSON.stringify({state:{view:'conversations',language:'zh',theme:'light'},version:0}));
 localStorage.setItem('personal-workbench:capability:conversation-invocations',JSON.stringify([{
  invocationId:'weekly-draft',createdAt:'2026-09-24T00:00:00Z',updatedAt:'2026-09-24T00:00:00Z',status:'completed',
  command:{capabilityId:'com.nooki.weekly-report',capabilityName:'写周报',commandId:'draft-weekly-report',title:'生成周报草稿',description:'根据资料生成周报',effect:'draft',confirmation:'always',inputSchema:{type:'object'}},
  input:{},context:{threadId:'old',turnId:'t1',agent:'codex'},result:{title:'工作周报',content:'# 工作周报\n\n本周成果'}
 }]));
 const old={id:'old',preview:'历史测试会话',createdAt:1,updatedAt:999,turns:[{id:'t1',status:'completed',items:[{id:'u1',type:'userMessage',content:[{type:'text',text:'测试消息'}]},...Array.from({length:60},(_,i)=>({id:'r'+i,type:'reasoning',summary:i%2 ? ['公开摘要 '+i+'\n'+('摘要行\n'.repeat(100))] : []})),{id:'old-answer',type:'agentMessage',phase:'final_answer',text:'安装包在这个目录：\n\n```\n/com.personal.workbench/conversation-workspaces/bcbf704d041b7bddb40b1f02280ac7a4ec6f64f035adbe3ea2cec5f9915cd737/package.zip\n```\n\n配置：\n\n```json\n{"ready": true}\n```'}]}]};
 const docs=[{id:'notes/notes/2026/09/one',capabilityId:'notes',capabilityName:'工作记录',collectionKey:'notes',collectionName:'笔记',title:'已有记录',documentDate:'2026-09-09'}, {id:'summary/reports/2026/09/one',capabilityId:'summary',capabilityName:'项目总结',collectionKey:'reports',collectionName:'总结',title:'已有总结',documentDate:'2026-09-09'}];
 const organization={topics:[{id:'research',name:'研究专题',documentIds:[docs[0].id]},...Array.from({length:18},(_,i)=>({id:'topic-'+i,name:'其他专题 '+i,documentIds:[]})),{id:'empty',name:'空专题',documentIds:[]}],origins:{},trash:{},sections:{},customSections:[{id:'custom-collection',name:'我的收藏',topicId:'research'}]};
 let tasks=[], nextId=1; let current=null; const callbacks=new Map(),events=new Map();
 window.qa={old,docs,organization,uninstalled:[],readDelay:1500,emitEvent:(event,payload)=>{for(const [registered,handler] of events)if(registered===event) callbacks.get(handler)({event,id:handler,payload})}};
 window.qa.emit=(method,params)=>window.qa.emitEvent('workbench:conversation-event',{method,params});
 window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
 window.__TAURI_INTERNALS__={metadata:{currentWindow:{label:'main'},currentWebview:{label:'main'}},transformCallback:fn=>{let id=nextId++;callbacks.set(id,fn);return id},unregisterCallback:id=>callbacks.delete(id),invoke:async(command,args={})=>{
  if(command==='plugin:event|listen'){events.set(args.event,args.handler);return args.handler}
  if (command === "desktop_pet_preferences") return { enabled: false };
  if (command === "desktop_pet_navigation" || command === "desktop_pet_appearance") return null;
  if(command.startsWith('plugin:'))return null;
  if(command==='capability_broker_ready')return null;
  if(command==='capability_broker_respond'){window.qa.capabilityResponse=args;return null}
  if(command==='capability_agent')return 'codex';
  if(command==='agent_tools')return [{id:'codex',name:'Codex',directory:'/tmp/.codex/skills',detected:true,readsPool:false,custom:false,signIn:{state:'in',method:'ChatGPT',hint:null},servesCapabilities:true}];
  if(command==='list_capabilities')return installed;
  if(command==='uninstall_capability'){window.qa.uninstalled.push(args.id);installed=installed.filter(item=>item.manifest.id!==args.id);return}
  if(command==='capability_package_read'){
   const manifest=installed.find(item=>item.manifest.id===args.id).manifest;
   return {manifest,styles:'',entry:`window.WorkbenchCapability={manifest:${JSON.stringify(manifest)},Page:()=>null,jobs:{'daily-summary':{run:async()=>null}},commands:{'daily-summary':{job:'daily-summary',title:'生成今天的总结',description:'汇总今天的工作进展',effect:'external',confirmation:'always',inputSchema:{type:'object',properties:{date:{type:'string'}},required:['date']}}}}`};
  }
  if(command==='activity_import' || command==='activity_list')return [];
  if(command==='activity_write')return {...args.event,id:args.taskId,source:args.source,occurredAt:new Date().toISOString()};
  if(command==='library_search_content')return [];
  if(command==='library_capture_sources')return args.ids.map(id=>({reference:{kind:'library-document',documentId:id,title:docs.find(doc=>doc.id===id)?.title??id,snapshotId:args.id},content:'测试资料',documentDate:'2026-09-09'}));
  if(command==='library_list_documents')return structuredClone(docs);
  if(command==='library_organization'){ organization.folders ??= [...organization.topics.map(t=>({id:'topic-'+t.id,name:t.name,documentIds:[...t.documentIds]})),{id:'section-custom-collection',name:'我的收藏',parentId:'topic-research',documentIds:[]}]; return structuredClone(organization); }
  if(command==='conversation_publish'){
   const d=args.document,id=`workbench.conversations/${d.collectionKey}/${d.documentDate.slice(0,4)}/${d.documentDate.slice(5,7)}/${d.key}`;
   docs.push({...d,id,capabilityId:'workbench.conversations',capabilityName:'对话'}); return;
  }
  if(command==='library_change'){
   const c=args.change;
   if(c.kind==='move-documents'){ for(const folder of organization.folders){folder.documentIds=folder.documentIds.filter(id=>!c.ids.includes(id));if(folder.id===c.folderId)folder.documentIds.push(...c.ids)} return null}
   if(c.kind==='origin'){organization.origins[c.id]=c.origin;return null}
   throw new Error('Unexpected library change '+c.kind);
  }
  if(command==='tasks_read')return tasks;
  if(command==='tasks_write'){tasks=args.records;return}
  if(command==='conversation_models')window.qa.modelReads=(window.qa.modelReads||0)+1;
  if(command==='conversation_models')return {models:[{model:'local-model',displayName:'Local model',isDefault:true,defaultReasoningEffort:'medium',supportedReasoningEfforts:[{reasoningEffort:'medium'},{reasoningEffort:'high'}],serviceTiers:[{id:'priority',name:'Fast'}]}]};
  if(command==='skill_pool_list')return [{name:'test-skill',title:'Test skill',description:'test'}];
  if(command==='conversation_list' && args.cursor)return {data:[{id:'earliest',preview:'更早创建但最近更新',createdAt:0,updatedAt:9999999999,turns:[]}],nextCursor:null};
  if(command==='conversation_list')return {data:[...(current ? [{...current,turns:[]}] : []),{...old,turns:[]},...(window.qa.additional || [])],nextCursor:window.qa.more ? 'older-page' : null};
  if(command==='conversation_answer_approval'){
   const {threadId,requestId,requestToken,decision}=args;
   if(threadId!==old.id || !old.approvals?.some(request=>request.id===requestId && request.requestToken===requestToken)) throw new Error('Unknown approval request');
   (window.qa.approvalReplies??=[]).push({threadId,requestId,decision});
   old.approvals=old.approvals.filter(request=>request.id!==requestId);
   return;
  }
  if(command==='conversation_read'){await new Promise(r=>setTimeout(r,window.qa.readDelay));return structuredClone(args.id==='old'?old:current??{id:'new-session',preview:'',createdAt:2,updatedAt:2,turns:[]})}
  if(command==='conversation_edit_history'){
   window.qa.editRequest=args;
   await new Promise(resolve=>window.qa.applyEdit=resolve);
   const index=old.turns.findIndex(turn=>turn.id===args.edit.turnId);
   if(index<0 || args.threadId!==old.id) throw new Error('Unexpected edit target');
   old.turns=old.turns.slice(0,index);
   return structuredClone(old);
  }
  if(command==='conversation_create'){await new Promise(r=>setTimeout(r,700));if(window.qa.failCreate){window.qa.failCreate=false;throw new Error('模拟创建失败')}return {id:'new-session',preview:'',createdAt:2,updatedAt:2,turns:[]}}
  if(command==='conversation_run' && args.request.threadId==='old'){
   window.qa.edited=args.request;
   old.turns.push({id:'edited-turn',status:'completed',items:[{id:'edited-user',type:'userMessage',clientId:args.request.requestId,content:[{type:'text',text:args.request.message}]},{id:'edited-answer',type:'agentMessage',text:'重新生成的回复'}]});
   return {threadId:old.id,turnId:'edited-turn'};
  }
  if(command==='conversation_run')return new Promise(resolve=>{
   window.qa.options=args.request.options;
   if(current){
    const turn={id:'follow-up',status:'inProgress',items:[{id:'follow-up-user',type:'userMessage',clientId:args.request.requestId,content:[{type:'text',text:args.request.message}]}]};
    window.qa.startFollowUp=()=>{current.turns.push(turn);window.qa.emit('turn/started',{threadId:current.id,turn})};
    window.qa.finishFollowUp=()=>{
     turn.status='completed';turn.items.push({id:'follow-up-answer',type:'agentMessage',text:'第二轮回复'});
     window.qa.emit('turn/completed',{threadId:current.id,turn});
     resolve({threadId:current.id,turnId:turn.id,artifacts:[]});
    };
    return;
   }
   window.qa.startTurn=()=>{
    const user={id:'native-user',type:'userMessage',clientId:args.request.requestId,content:[{type:'text',text:args.request.message}]};
    const turn={id:'native-turn',status:'inProgress',startedAt:100,items:[user,{id:'native-progress',type:'agentMessage',phase:'commentary',text:'核对资料的进展'},{id:'native-summary',type:'reasoning',summary:['公开思考摘要']},{id:'native-tool',type:'commandExecution',command:'read document',aggregatedOutput:'工具结果',status:'completed'}]};
    current={id:'new-session',preview:args.request.message,createdAt:2,updatedAt:Date.now()/1000,turns:[turn]};
    window.qa.emit('turn/started',{threadId:current.id,turn});
   };
   window.qa.finish=()=>{
    current.turns[0].items.push({id:'native-answer',type:'agentMessage',phase:'final_answer',text:'保存测试正文'});
    current.turns[0].status='completed';
    current.turns[0].completedAt=165; current.turns[0].durationMs=65000;
    window.qa.emit('turn/completed',{threadId:current.id,turn:current.turns[0]});
    resolve({threadId:current.id,turnId:current.turns[0].id,artifacts:[{id:"result-file",name:"result.md",content:"保存测试正文",before:null}]});
   };
  });
  throw new Error('Unexpected '+command);
 }};
}, installed);
await page.goto(process.env.CONVERSATION_TEST_URL || 'http://127.0.0.1:5193/');
const rail = page.locator('.primary-nav');
await rail.waitFor();
await page.getByRole('button', {name:'历史测试会话',exact:true}).waitFor();
assert.deepEqual(await rail.getByRole('button').evaluateAll(items => items.map(item => item.getAttribute('aria-label'))), ['创建会话', '任务板', '资料库', '技能池', '探索灵感']);
assert.deepEqual(await page.evaluate(()=>window.qa.uninstalled), ['com.personal.codex-daily-review','com.personal.diary']);
const explore = rail.getByRole('button', {name:'探索灵感',exact:true});
await explore.focus(); await page.keyboard.press('Enter');
await page.locator('.capabilities-page').waitFor();
assert.equal(await explore.getAttribute('aria-current'), 'page');
assert.equal(await page.locator('.capability-card').count(), 2, 'Separately installed packages stay available');
await page.getByRole('button',{name:/筛选.*全部状态/}).click();
await page.getByRole('option',{name:'已停用',exact:true}).click();
assert.equal(await page.locator('.capability-card').count(),1);
await page.locator('.capability-card').getByRole('button',{name:/更多操作/}).click();
await page.getByRole('menuitem',{name:'卸载'}).waitFor();
await page.keyboard.press('Escape');
await rail.getByRole('button', {name:'任务板',exact:true}).click();
assert.equal(await page.locator('.conversation-history').count(), 0, 'History only occupies space in conversations');
await page.getByRole('button', {name:'创建会话',exact:true}).click();
await page.locator('.conversation-page').waitFor();
for (const width of [980, 1240, 1440]) {
  await page.setViewportSize({width, height:680});
  await page.screenshot({path:`/private/tmp/nooki-sidebar-${width}.png`});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const sidebar = await page.locator('.sidebar').boundingBox();
  assert.equal(sidebar.width, 64);
  const exploreBounds = await explore.boundingBox();
  assert.ok(exploreBounds.x + exploreBounds.width <= sidebar.x + sidebar.width, 'Explore fits inside the rail');
  const settings = await page.locator('.sidebar-settings').boundingBox();
  assert.ok(settings.y + settings.height <= 680, 'Settings stays visible at the minimum desktop height');
}
await page.setViewportSize({width:1240, height:820});
const historyRows = page.locator('#sidebar-conversation-history .nav-row-label');
const showMore = page.getByRole('button', {name:'显示更多', exact:true});
assert.equal(await historyRows.count(), 1);
assert.equal(await showMore.count(), 0, 'Short histories need no expansion button');
await page.evaluate(() => {
 window.qa.additional = Array.from({length:4}, (_,i) => ({id:'extra-'+i,preview:'较早会话 '+(i+1),createdAt:-i,updatedAt:999,turns:[]}));
 window.dispatchEvent(new Event('workbench:conversations-changed'));
});
await page.waitForFunction(() => document.querySelectorAll('#sidebar-conversation-history .nav-row-label').length === 5);
assert.equal(await showMore.count(), 0, 'Exactly five conversations need no expansion button');
await page.evaluate(() => {
 window.qa.additional = Array.from({length:11}, (_,i) => ({id:'extra-'+i,preview:'较早会话 '+(i+1),createdAt:-i,updatedAt:999,turns:[]}));
 window.dispatchEvent(new Event('workbench:conversations-changed'));
});
await showMore.waitFor();
assert.equal(await historyRows.count(), 5, 'Long histories initially show five conversations');
await showMore.focus(); await page.keyboard.press('Enter');
assert.equal(await historyRows.count(), 10, 'Show more reveals five more conversations using the keyboard');
await showMore.click();
assert.equal(await historyRows.count(), 12);
assert.equal(await showMore.count(), 0, 'Show more disappears when every conversation is visible');
await page.getByRole('button', {name:'收起会话历史',exact:true}).click();
await page.getByRole('button', {name:'展开会话历史',exact:true}).click();
await showMore.waitFor();
assert.equal(await historyRows.count(), 5, 'Closing and reopening the section restores the compact list');
await page.evaluate(() => { window.qa.additional = []; window.dispatchEvent(new Event('workbench:conversations-changed')); });
await page.waitForFunction(() => document.querySelectorAll('#sidebar-conversation-history .nav-row-label').length === 1);
await page.getByRole('button',{name:'历史测试会话',exact:true}).click();
await page.getByText('正在读取对话…',{exact:true}).waitFor({state:'visible',timeout:500});
assert.equal(await page.locator('.conversation-thread-title').evaluate(el => getComputedStyle(el).fontSize), '14px');
assert.equal(await page.locator('.conversation-toolbar').getByText('Codex', {exact:true}).count(), 0);
assert.equal(await page.getByRole('button', {name:'刷新对话'}).count(), 0);
const historyProcess=page.locator('.conversation-turn-process');
await historyProcess.waitFor();
const markdownAnswer=page.locator('.conversation-answer').filter({has:page.locator('.conversation-code-block')});
await markdownAnswer.getByRole('button',{name:'复制回复'}).click();
assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),await page.evaluate(()=>window.qa.old.turns[0].items.find(i=>i.id==='old-answer').text));
const weeklyCard=page.locator('.conversation-artifact').filter({hasText:'工作周报.md'});
await weeklyCard.waitFor();
await weeklyCard.getByRole('button',{name:'预览',exact:true}).click();
await page.getByRole('dialog',{name:'工作周报.md'}).getByText('本周成果').waitFor();
await page.getByRole('dialog',{name:'工作周报.md'}).getByRole('button',{name:'关闭'}).click();
await weeklyCard.getByRole('button',{name:'保存到资料库',exact:true}).click();
await page.getByRole('dialog',{name:'保存到资料库'}).waitFor();
await page.getByRole('dialog',{name:'保存到资料库'}).getByRole('button',{name:'取消'}).click();
await weeklyCard.scrollIntoViewIfNeeded();
await page.screenshot({path:'/private/tmp/nooki-weekly-card.png'});
const copyButtons=page.locator('.conversation-code-copy');
assert.equal(await copyButtons.count(),2, 'Every fenced path or code block has one copy action');
assert.deepEqual(await page.locator('.conversation-code-language').allTextContents(),['text','json']);
assert.deepEqual(await page.locator('.conversation-code-block').evaluateAll(blocks=>blocks.map(block=>{
 const toolbar=block.querySelector('.conversation-code-toolbar').getBoundingClientRect();
 const content=block.querySelector('pre').getBoundingClientRect();
 return toolbar.bottom<=content.top+1;
})),[true,true], 'The toolbar occupies its own row above the content');
assert.equal(await page.locator('.conversation-code-block pre').first().evaluate(element=>element.scrollWidth>element.clientWidth),true, 'Long paths scroll only inside the content row');
await page.screenshot({path:'/private/tmp/nooki-code-copy.png'});
// A startup notice disappearing mid-interaction re-renders the message list, so wait it out first.
await page.locator('.toast').waitFor({state:'detached'});
await copyButtons.first().focus();
assert.equal(await copyButtons.first().evaluate(element=>element===document.activeElement),true, 'The native copy button is keyboard focusable');
await copyButtons.first().click();
await page.waitForFunction(()=>document.querySelector('.conversation-code-copy')?.getAttribute('aria-label')!=='复制内容');
assert.equal(await copyButtons.first().getAttribute('aria-label'),'已复制');
assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'/com.personal.workbench/conversation-workspaces/bcbf704d041b7bddb40b1f02280ac7a4ec6f64f035adbe3ea2cec5f9915cd737/package.zip');
assert.equal(await historyProcess.getAttribute('open'),null, 'Completed history starts collapsed');
await historyProcess.locator(':scope > summary').click();
assert.equal(await page.locator('.conversation-reasoning').count(),30, 'Empty summaries stay hidden');
assert.equal(await page.locator('.conversation-reasoning').evaluateAll(els=>els.filter(e=>e.parentElement.closest('details')?.className!=='conversation-turn-process').length),0, 'Summaries have no individual disclosure');
const messages=page.locator('.conversation-messages');
await messages.hover({position:{x:3,y:100}}); await page.mouse.wheel(0,-600); await page.waitForTimeout(150);
assert.equal(await messages.evaluate(e=>e.scrollTop),0);
await messages.evaluate(e=>{e.scrollTop=e.scrollHeight});
await page.waitForTimeout(100);
await messages.hover({position:{x:3,y:100}}); await page.mouse.wheel(0,-40); await page.waitForTimeout(100);
const beforeDelta=await messages.evaluate(e=>e.scrollTop);
assert.ok(beforeDelta>0, 'Fixture must overflow the message pane');
await page.evaluate(()=>window.qa.emit('item/agentMessage/delta',{threadId:'old',turnId:'t1',itemId:'stream',delta:'新的进展'}));
await page.waitForTimeout(100);
assert.equal(await messages.evaluate(e=>e.scrollTop),beforeDelta, 'Incoming output must not reset upward scrolling');
// Expanded process output is keyboard-scrollable and does not move the message pane.
const output=page.locator('.conversation-reasoning').last();
await output.focus();
const outerTop=await messages.evaluate(e=>e.scrollTop);
await page.keyboard.press('PageDown'); await page.waitForTimeout(200);
assert.ok(await output.evaluate(e=>e.scrollTop)>0);
assert.equal(await messages.evaluate(e=>e.scrollTop),outerTop);
await page.evaluate(()=>window.qa.emit('item/agentMessage/delta',{threadId:'old',turnId:'t1',itemId:'stream',delta:'后续进展'}));
await page.waitForTimeout(100);
assert.equal(await messages.evaluate(e=>e.scrollTop),outerTop);
// Returning to the bottom resumes following.
await messages.evaluate(e=>{e.scrollTop=e.scrollHeight}); await page.waitForTimeout(100);
await page.evaluate(()=>window.qa.emit('item/agentMessage/delta',{threadId:'old',turnId:'t1',itemId:'stream',delta:'\n更多进展'.repeat(30)}));
await page.waitForTimeout(100);
assert.ok(await messages.evaluate(e=>e.scrollHeight-e.clientHeight-e.scrollTop)<=2);

// A subsequent history read can omit a summary already received publicly.
await page.evaluate(()=>{
  window.qa.emit('item/reasoning/summaryTextDelta',{threadId:'old',turnId:'t1',itemId:'retained',summaryIndex:0,delta:'保留已经收到的公开摘要'});
  window.qa.old.turns[0].items.push({id:'retained',type:'reasoning',summary:[]});
});
await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
await page.waitForTimeout(1700);
assert.equal(await page.locator('.conversation-reasoning').filter({hasText:'保留已经收到的公开摘要'}).count(),1);
await page.getByRole('button',{name:'创建会话',exact:true}).click();
const composer = page.getByRole('textbox',{name:'消息',exact:true});
await composer.fill('nooki');
for (const isComposing of [true, false]) {
 const allowed = await composer.evaluate((element, isComposing) => {
  element.dispatchEvent(new CompositionEvent('compositionstart', {bubbles:true}));
  if (!isComposing) element.dispatchEvent(new CompositionEvent('compositionend', {bubbles:true,data:'nooki'}));
  const allowed = element.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter',code:'Enter',keyCode:isComposing ? 13 : 229,isComposing,bubbles:true,cancelable:true}));
  if (isComposing) element.dispatchEvent(new CompositionEvent('compositionend', {bubbles:true,data:'nooki'}));
  return allowed;
 }, isComposing);
 assert.equal(allowed, true, 'IME confirmation must remain available to the input method, including WebKit compositionend-before-keydown');
 assert.equal(await composer.inputValue(), 'nooki', 'IME confirmation preserves the draft');
 assert.equal(await page.locator('.conversation-user').count(), 0, 'IME confirmation does not send a message');
}
await composer.press('Shift+Enter');
assert.equal(await composer.inputValue(), 'nooki\n', 'Shift+Enter still inserts a newline');
const add = page.getByRole('button',{name:'添加到消息',exact:true});
await add.click();
const additions=page.getByRole('menu',{name:'添加到消息',exact:true});
await additions.getByRole('menuitem',{name:'引用资料',exact:true}).waitFor();
assert.equal(await additions.getByRole('menuitem',{name:'上传附件',exact:true}).isVisible(),true);
const addMenuBounds=await additions.boundingBox(), addButtonBounds=await add.boundingBox();
assert.ok(addMenuBounds.y+addMenuBounds.height<=addButtonBounds.y,'Add opens above the bottom-left trigger');
await additions.getByRole('menuitem',{name:/每日总结/}).click();
assert.match(await composer.inputValue(),/qa\.commands/);
await add.click();
await additions.getByRole('menuitem',{name:/test-skill/i}).click();
assert.match(await composer.inputValue(), /\$test-skill/);
await add.click();
await page.getByRole('menuitem',{name:'引用资料',exact:true}).click();
await composer.click();
assert.equal(await page.locator('.conversation-picker').count(),0);
await add.click();
await page.getByRole('menuitem',{name:'引用资料',exact:true}).click();
await page.locator('.conversation-picker-list').getByRole('checkbox').first().check();
await page.getByRole('button',{name:'关闭资料选择'}).click();
const permission=page.getByRole('button',{name:/会话权限/});
await permission.click();
const permissionMenu=page.getByRole('listbox',{name:'会话权限'});
for(const label of ['请求批准','帮我批准','完全权限']) {
 const option=permissionMenu.getByRole('option',{name:new RegExp(label)});
 await option.waitFor();
 const title=option.getByText(label,{exact:true});
 const lineCount=await title.evaluate(el=>{
   const range=document.createRange(); range.selectNodeContents(el);
   return new Set([...range.getClientRects()].map(r=>r.top)).size;
 });
 assert.equal(lineCount,1,label+' fits without wrapping');
}
await permissionMenu.getByRole('option',{name:/帮我批准/}).click();
assert.equal(await page.evaluate(()=>window.qa.modelReads||0),0, 'Opening a chat does not query the model catalog');
await page.getByLabel('模型、思考程度与速度').click();
const modelPanel=page.locator('.composer-model-panel');
assert.equal(await modelPanel.getByRole('combobox').count(),0, 'Model preferences use the same styled surface');
const model=modelPanel.getByRole('radio',{name:'Local model',exact:true});
await model.waitFor();
assert.equal(await model.isChecked(),true);
const high=modelPanel.getByRole('radio',{name:/^(high|高)$/i});
await modelPanel.getByText('high',{exact:true}).click();
assert.equal(await high.isChecked(),true);
const fast=modelPanel.getByRole('radio',{name:'Fast',exact:true});
await modelPanel.getByRole('radio',{name:'标准',exact:true}).focus();
await page.keyboard.press('ArrowRight');
assert.equal(await fast.isChecked(),true);
await page.keyboard.press('Escape');
await modelPanel.waitFor({state:'hidden'});
assert.equal(await page.getByLabel('模型、思考程度与速度').evaluate(el=>el===document.activeElement),true);
await page.locator('.conversation-composer input[type="file"]').setInputFiles({name:'附件.txt',mimeType:'text/plain',buffer:Buffer.from('测试附件')});
await page.getByText('附件.txt',{exact:true}).waitFor();
await page.getByRole('textbox',{name:'消息',exact:true}).fill('马上显示的新会话');
await page.evaluate(()=>{window.qa.failCreate=true});
await composer.press('Enter');
assert.equal(await composer.inputValue(), '', 'The composer clears while submission is in progress');
await page.getByRole('alert').filter({hasText:'模拟创建失败'}).waitFor();
assert.equal(await composer.inputValue(), '马上显示的新会话', 'A failed submission restores the message');
assert.equal(await page.locator('.conversation-composer .conversation-attachments').count(), 2, 'A failed submission restores both kinds of attachment');
await page.getByRole('button',{name:'关闭提示'}).click();
await composer.press('Enter');
await page.getByText('正在准备对话…',{exact:true}).waitFor({state:'visible',timeout:500});
assert.equal(await composer.inputValue(), '', 'Submitting clears the message while the new conversation is still being prepared');
assert.equal(await page.locator('.conversation-composer .conversation-attachments').count(), 0, 'Submitted references and uploads leave the composer together with the message');
const attachmentOrder = async (message) => message.locator(':scope > *').evaluateAll(elements=>elements.map(element=>element.className));
const pendingUser=page.locator('.conversation-user').filter({hasText:'马上显示的新会话'});
assert.deepEqual(await attachmentOrder(pendingUser),['conversation-message-sources','conversation-message-sources','conversation-message-body'],'Pending attachments appear above the message text');
await page.waitForTimeout(900);
const newSession=page.locator('#sidebar-conversation-history').getByRole('button',{name:'马上显示的新会话',exact:true});
assert.equal(await newSession.count(),1);
const user=page.locator('.conversation-user').filter({hasText:'马上显示的新会话'});
assert.equal(await user.count(),1);
assert.equal(await page.getByText('正在生成…',{exact:true}).isVisible(),true, 'First turn has a placeholder before output');
assert.deepEqual(await page.evaluate(()=>window.qa.options), {approvalMode:'assisted',model:'local-model',effort:'high',speed:'priority'});
await page.evaluate(()=>window.qa.startTurn()); await page.waitForTimeout(100);
assert.equal(await user.count(),1, 'Native user event must replace the pending message');
assert.deepEqual(await attachmentOrder(user),['conversation-message-sources','conversation-message-sources','conversation-message-body'],'Retained attachments appear above the message text');
await page.evaluate(()=>window.qa.emitEvent('workbench:capability-request',{id:'bridge-1',request:{action:'invoke',invocationId:'agent-call-1',capabilityId:'qa.commands',commandId:'daily-summary',input:{date:'2026-09-23'},language:'zh',context:{threadId:'new-session',turnId:'native-turn',agent:'codex'}}}));
const invocation=page.locator('.capability-invocation');
await invocation.getByText('生成今天的总结',{exact:true}).waitFor();
assert.equal(await invocation.getByText('等待确认',{exact:true}).count(),1);
assert.equal(await invocation.getByRole('button',{name:'确认执行',exact:true}).count(),1);
await invocation.getByRole('button',{name:'取消',exact:true}).click();
await page.waitForFunction(()=>window.qa.capabilityResponse?.response?.error?.code==='CONFIRMATION_DENIED');
assert.equal(await invocation.getByText('已取消',{exact:true}).count(),1, 'The common invocation card owns confirmation and cancellation');
const liveProcess=page.locator('.conversation-turn-process');
assert.equal(await page.getByText('正在生成…',{exact:true}).count(),0, 'Process replaces the initial generation placeholder');
assert.equal(await page.getByText('进展',{exact:true}).count(),0);
assert.equal(await liveProcess.getAttribute('open'),'');
assert.equal(await liveProcess.getByText('公开思考摘要',{exact:true}).isVisible(),true);
await liveProcess.locator(':scope > summary').click();
await page.evaluate(()=>window.qa.emit('item/reasoning/summaryTextDelta',{threadId:'new-session',turnId:'native-turn',itemId:'native-summary',summaryIndex:0,delta:' 后续摘要'}));
await page.waitForTimeout(100);
assert.equal(await liveProcess.getAttribute('open'),null, 'Streaming must respect a manually collapsed process');
await liveProcess.locator(':scope > summary').click();
await liveProcess.locator('.conversation-process > summary').click();
assert.equal(await liveProcess.getAttribute('open'),'', 'Tool disclosure must not toggle the whole process');
await page.evaluate(()=>window.qa.finish()); await page.waitForTimeout(1700);
assert.equal(await newSession.count(),1, 'Authoritative listing must not duplicate the new session');
const sidebarTitles = () => page.locator('.nav-row-label').allTextContents();
assert.deepEqual(await sidebarTitles(), ['马上显示的新会话', '历史测试会话']);
await page.evaluate(() => {
 window.qa.old.updatedAt = 9999999999;
 window.qa.more = true;
 window.dispatchEvent(new Event('workbench:conversations-changed'));
});
await page.getByRole('button', {name:'显示更多',exact:true}).waitFor();
assert.deepEqual(await sidebarTitles(), ['马上显示的新会话', '历史测试会话'], 'Updating an older conversation must not move it');
await page.getByRole('button', {name:'显示更多',exact:true}).click();
await page.getByRole('button', {name:'更早创建但最近更新',exact:true}).waitFor();
assert.deepEqual(await sidebarTitles(), ['马上显示的新会话', '历史测试会话', '更早创建但最近更新'], 'Older pages stay in creation order');

assert.equal(await user.count(),1);
assert.equal(await liveProcess.getAttribute('open'),null, 'Completion automatically collapses the process');
assert.equal(await liveProcess.locator(':scope > summary').innerText(),'用时 1分 5秒');
assert.equal(await page.getByText('保存测试正文',{exact:true}).isVisible(),true);
assert.equal(await page.getByText('核对资料的进展',{exact:true}).isVisible(),false);
await liveProcess.locator(':scope > summary').click();
assert.equal(await page.getByText('核对资料的进展',{exact:true}).isVisible(),true);
assert.equal(await page.getByText('保存测试正文',{exact:true}).isVisible(),true);
await page.evaluate(()=>window.dispatchEvent(new Event('focus'))); await page.waitForTimeout(1700);
assert.equal(await liveProcess.getAttribute('open'),'', 'Refreshing completed history preserves a manual expansion');
assert.equal(await liveProcess.locator(':scope > summary').innerText(),'用时 1分 5秒', 'Completed duration stays fixed after refresh');
await liveProcess.locator(':scope > summary').click();
const finalAnswer=page.locator('.conversation-answer').filter({hasText:'保存测试正文'});
assert.equal(await finalAnswer.getByRole('button',{name:'保存到资料库'}).count(),0);
await finalAnswer.getByRole('button',{name:'复制回复'}).click();
assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'保存测试正文');
const bubble=page.locator('.conversation-user').filter({hasText:'附件.txt'});
const actions=bubble.locator('..');
await actions.getByRole('button',{name:'复制消息'}).click();
assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'马上显示的新会话');
const rowWidth=(await actions.boundingBox()).width;
await actions.getByRole('button',{name:'编辑消息'}).click();
await actions.screenshot({path:'/private/tmp/nooki-edit-message.png'});
const edit=bubble.getByRole('textbox',{name:'编辑消息'});
assert.equal(await bubble.locator('.conversation-message-body').count(),0,'Editing replaces the message body inside its bubble');
const editingBounds=await edit.boundingBox();
assert.ok((await bubble.boundingBox()).width>=rowWidth-1,'The editor spans the conversation column');
assert.equal(await bubble.getByRole('button',{name:'取消'}).isVisible(),true);
assert.equal(await bubble.getByRole('button',{name:'发送',exact:true}).isVisible(),true);
assert.equal(await edit.evaluate(el=>el===document.activeElement),true);
assert.equal(await edit.inputValue(),'马上显示的新会话');
const end = (await edit.inputValue()).length;
assert.deepEqual(await edit.evaluate(el=>[el.selectionStart,el.selectionEnd]),[end,end]);
await edit.press('ArrowLeft');
await edit.press('x');
assert.equal(await edit.inputValue(),'马上显示的新会x话');
assert.equal(await edit.evaluate(el=>el.selectionStart),end);
await edit.fill('第一行\n第二行\n第三行');
assert.ok((await edit.boundingBox()).height>editingBounds.height,'The bubble grows for multiline edits');
await edit.fill('取消这次编辑');
await edit.press('Escape');
assert.equal(await user.locator('.conversation-message-body').innerText(),'马上显示的新会话');
await page.locator('.conversation-artifact').filter({hasText:'result.md'}).getByRole('button',{name:'保存到资料库',exact:true}).click();
const dialog=page.getByRole('dialog',{name:'保存到资料库',exact:true});
const folderPicker=dialog.getByRole('button',{name:/^保存到文件夹 /});
await folderPicker.waitFor();
assert.equal(await dialog.locator('textarea').count(),0, 'Save dialog must not expose the document body');
assert.equal(await dialog.getByText('保存测试正文',{exact:true}).count(),0);
await folderPicker.click();
assert.ok(await dialog.getByRole('listbox',{name:'保存到文件夹',exact:true}).evaluate(el=>el.scrollHeight>el.clientHeight), 'Long folder lists scroll inside the menu');
await dialog.getByRole('option',{name:'我的资料 / 研究专题 / 我的收藏',exact:true}).click();
await folderPicker.click();
await page.keyboard.press('Escape');
assert.equal(await dialog.isVisible(),true, 'Escape closes the menu without closing the save dialog');
assert.equal(await folderPicker.getAttribute('aria-expanded'),'false');
assert.equal(await folderPicker.evaluate(el=>el===document.activeElement),true);
await folderPicker.focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('End'); await page.keyboard.press('Enter');
assert.equal(await folderPicker.innerText(),'我的资料 / 空专题');
await folderPicker.click();
await dialog.getByRole('heading',{name:'保存到资料库',exact:true}).click();
await page.waitForFunction(()=>document.querySelectorAll('.conversation-destination-menu:popover-open').length===0,{},{timeout:1000});
await page.waitForTimeout(50);
assert.equal(await folderPicker.getAttribute('aria-expanded'),'false', 'Clicking outside dismisses the menu');
await folderPicker.click(); await page.keyboard.press('Home'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
assert.equal(await folderPicker.innerText(),'我的资料 / 研究专题');
await folderPicker.click(); await folderPicker.click();
await page.waitForFunction(()=>document.querySelectorAll('.conversation-destination-menu:popover-open').length===0,{},{timeout:1000});
await folderPicker.click(); await page.keyboard.press('Tab');
assert.equal(await dialog.getByRole('button',{name:'取消',exact:true}).evaluate(el=>el===document.activeElement),true, 'Tab continues to the next form control');
assert.equal(await page.locator('.conversation-destination-menu:popover-open').count(),0);
await folderPicker.click();
await dialog.getByRole('option',{name:'我的资料 / 研究专题 / 我的收藏',exact:true}).click();
await dialog.getByRole('button',{name:'保存',exact:true}).click();
await page.getByRole('button',{name:'已保存 · 打开',exact:true}).waitFor();
const saved=await page.evaluate(()=>{
 const doc=window.qa.docs.find(d=>d.content==='保存测试正文');
 return {doc, folder:window.qa.organization.folders.find(f=>f.id==='section-custom-collection'), origin:window.qa.organization.origins[doc.id]};
});
assert.equal(saved.doc.capabilityId,'workbench.conversations');
assert.ok(saved.folder.documentIds.includes(saved.doc.id));
assert.equal(saved.origin.messageId,'native-answer');
await page.getByRole('textbox',{name:'消息',exact:true}).fill('第二轮继续修改');
await page.getByRole('button',{name:'发送消息',exact:true}).click();
assert.equal(await composer.inputValue(), '', 'A follow-up message clears as soon as it is submitted');
await page.locator('.conversation-user').filter({hasText:'第二轮继续修改'}).waitFor();
await page.getByText('正在生成…',{exact:true}).waitFor();
assert.equal(await page.getByText('正在准备对话…',{exact:true}).count(),0);
await page.waitForFunction(()=>!!window.qa.startFollowUp);
await page.evaluate(()=>window.qa.startFollowUp());
const followUpRow=page.locator('.conversation-user-row').filter({hasText:'第二轮继续修改'});
await followUpRow.getByRole('button',{name:'编辑消息'}).waitFor();
assert.equal(await page.getByText('正在生成…',{exact:true}).isVisible(),true,'Waiting survives native acknowledgement of the follow-up');
await page.evaluate(()=>window.qa.finishFollowUp());
await page.getByText('第二轮回复',{exact:true}).waitFor();
assert.equal(await page.getByText('正在生成…',{exact:true}).count(),0);
// Opening a running chat restores its outstanding native approvals.
await page.evaluate(()=>{
 const thread=window.qa.old;
 window.qa.readDelay=0;
 thread.turns.push({id:'approval-turn',status:'inProgress',items:[]});
 thread.approvals=[{id:12,requestToken:'token-12',method:'item/commandExecution/requestApproval',params:{
   threadId:thread.id,turnId:'approval-turn',itemId:'tool-12',command:'echo approval-demo',reason:'Verify the local approval flow',
 }}];
});
await page.getByRole('button',{name:'历史测试会话',exact:true}).click();
const approve=page.getByRole('button',{name:'允许此次操作',exact:true});
const reject=page.getByRole('button',{name:'拒绝',exact:true});
await approve.waitFor();
assert.equal(await page.getByText('echo approval-demo',{exact:true}).isVisible(),true);
await approve.click();
await approve.waitFor({state:'hidden'});
await page.evaluate(()=>{
 window.qa.old.approvals=[{id:13,requestToken:'token-13',method:'item/commandExecution/requestApproval',params:{
   threadId:'old',turnId:'approval-turn',itemId:'tool-13',command:'echo second-demo',reason:'Another request',
 }}];
 window.dispatchEvent(new Event('focus'));
});
await reject.click();
await reject.waitFor({state:'hidden'});
assert.deepEqual(await page.evaluate(()=>window.qa.approvalReplies),[
 {threadId:'old',requestId:12,decision:'accept'},{threadId:'old',requestId:13,decision:'decline'},
]);
await composer.fill('原会话的草稿');
const original=page.locator('.conversation-user-row').filter({hasText:'测试消息'}).first();
await original.getByRole('button',{name:'编辑消息'}).click();
await page.locator('.conversation-user').getByRole('textbox',{name:'编辑消息'}).fill('换个角度');
const submitEdit=page.locator('.conversation-user.is-editing').getByRole('button',{name:'发送',exact:true});
assert.equal(await submitEdit.isDisabled(),true,'A running turn must settle before editing history');
await page.evaluate(()=>{window.qa.old.turns.at(-1).status='completed';window.dispatchEvent(new Event('focus'))});
await submitEdit.click();
await page.waitForFunction(()=>!!window.qa.applyEdit);
await page.getByText('正在生成…',{exact:true}).waitFor();
assert.equal(await original.count(),0,'The pending replacement renders at the edited position');
assert.equal(await page.locator('.conversation-user').getByText('换个角度',{exact:true}).count(),1);
await page.evaluate(()=>window.qa.applyEdit());
await page.waitForFunction(()=>window.qa.edited?.message==='换个角度');
const editRequest=await page.evaluate(()=>window.qa.editRequest);
assert.equal(editRequest.threadId,'old');
assert.deepEqual(editRequest.edit,{turnId:'t1',itemId:'u1',lastTurnId:'approval-turn'});
await page.getByText('重新生成的回复',{exact:true}).waitFor();
assert.equal(await composer.inputValue(),'原会话的草稿');
assert.equal(await original.count(),0);
assert.equal(await page.locator('.conversation-user').getByText('换个角度',{exact:true}).count(),1);
assert.equal(await page.getByRole('button',{name:'历史测试会话',exact:true}).getAttribute('aria-current'),'page');
assert.deepEqual(errors,[]);
console.log('PASS: loading feedback, public summaries, capability confirmation, live scrolling, process scrolling, immediate session listing, message reconciliation and nested folder saving, per-turn process disclosure and in-place message regeneration');

} finally { await browser.close(); }
