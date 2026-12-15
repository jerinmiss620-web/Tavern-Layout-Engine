import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createSearchProcessor, appendHighlighted, sameSearchMessage, sameSearchMessageAt, openCurrentChatSearch } from '../../../runtime/core/chat-search.js';

test('Codex-derived plain text search is literal, case-insensitive and ignores executable HTML', () => {
  const run = createSearchProcessor();
  const entries = [{ id: 0, name:'A', raw:'<script>needle</script><style>needle</style><p>中文 A+B &amp; a+b</p><img src="https://invalid.test/x">' }, { id: 1799, name:'B', raw:'needle' }];
  assert.deepEqual(run({kind:'search', entries, query:'needle'}).map(x=>x.id), [1799]);
  assert.deepEqual(run({kind:'search', entries, query:'a+b'}).map(x=>x.id), [0]);
  assert.equal(run({kind:'full', entries:[entries[0]]})[0].text,'中文 A+B & a+b');
  const dom = new JSDOM('<div id="preview"></div>');
  const node = dom.window.document.getElementById('preview');
  appendHighlighted(dom.window.document,node,'<img src=x> A+B a+b','a+b');
  assert.equal(node.querySelectorAll('mark').length,2);
  assert.equal(node.querySelector('img'),null);
  dom.window.close();
});
test('stale message identity is rejected', () => {
  const a = {mes:'original', name:'A', gen_id:'1', send_date:'1', is_user:false};
  assert.equal(sameSearchMessage(a,{...a}),true);
  assert.equal(sameSearchMessage(a,{...a, mes:'edited'}),false);
  assert.equal(sameSearchMessage(a,{...a, gen_id:'2'}),false);
  const neighbor = {mes:'next', name:'B', gen_id:'2', send_date:'2', is_user:false};
  assert.equal(sameSearchMessageAt([a,neighbor],[{...a}, {...neighbor}],0),true);
  assert.equal(sameSearchMessageAt([a,{...neighbor,mes:'shifted'}],[{...a},neighbor],0),false);
});

import { createQuickUIService } from '../../../runtime/core/quick-ui.js';

async function until(predicate) {
  const deadline = Date.now() + 6000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('Search UI did not settle');
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}
function fixture({ worker = false, workerDelay = 0, chatLength = 1800 } = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url:'https://tavern.test/', pretendToBeVisual:true });
  const win = dom.window, doc = win.document;
  let key = 'a', reads = 0, lifecycle, closed = 0, workerCreations = 0, workerTerminations = 0, objectUrlRevocations = 0;
  if (worker) {
    Object.defineProperty(win.URL, 'createObjectURL', { configurable:true, value:() => 'blob:tle-chat-search-test' });
    Object.defineProperty(win.URL, 'revokeObjectURL', { configurable:true, value:() => { objectUrlRevocations++; } });
    Object.defineProperty(win, 'Worker', { configurable:true, value:class {
      constructor() { workerCreations++; this.processor = createSearchProcessor(); this.terminated = false; }
      postMessage(message) {
        win.setTimeout(() => {
          if (!this.terminated) this.onmessage?.({ data:{ id:message.id, rows:this.processor(message.payload) } });
        }, workerDelay);
      }
      terminate() { if (!this.terminated) { this.terminated = true; workerTerminations++; } }
    } });
  }
  const chat = Array.from({length:chatLength}, (_, id) => ({
    name:'角色',
    mes: id < 31 || id === 1799 || id === 100 ? '关键字 ' + '长文本'.repeat(100) : 'other',
    is_system: id === 100,
    gen_id:String(id),
  }));
  const calls = [];
  const adapter = {
    getChatIdentity: () => ({chatKey:key}),
    getChatSnapshot: () => { reads++; return {chatKey:key, chat:chat.map(m=>({...m}))}; },
    executeSlashCommand: async (command, expected) => { calls.push([command,expected]); return {}; }
  };
  const quickUIService = createQuickUIService({hostWindow:win,hostDocument:doc});
  const session = openCurrentChatSearch({hostWindow:win,hostDocument:doc,hostAdapter:adapter,quickUIService,
    chatContextService:{createModuleView:()=>({subscribeLifecycle:fn=>{lifecycle=fn;}})}, expectedChatKey:'a',onClose:()=>closed++});
  const input = doc.querySelector('input');
  function submit(value) { input.value=value; input.closest('form').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true})); }
  const rows=()=>[...doc.querySelectorAll('[data-tle-chat-search-results] article')];
  const previewRows=()=>[...doc.querySelectorAll('[data-tle-chat-preview-results] article')];
  const previewStatus=()=>doc.querySelector('#tle-chat-search-panel-preview [role=status]')?.textContent || '';
  const previewRange=()=>doc.querySelector('#tle-chat-search-panel-preview select');
  const button=(root,label)=>[...root.querySelectorAll('button')].find(b=>b.textContent===label);
  const status=()=>doc.querySelector('[role=status]')?.textContent || '';
  return {dom,doc,win,chat,session,calls,submit,rows,previewRows,previewStatus,previewRange,button,input,status,reads:()=>reads,closed:()=>closed,
    workerCreations:()=>workerCreations,workerTerminations:()=>workerTerminations,objectUrlRevocations:()=>objectUrlRevocations,
    switchChat:()=>{key='b'; lifecycle({chatKey:key,type:'chat-changed'});},
    destroy:()=>{session.close();quickUIService.destroy();win.close();}};
}
test('search is lazy, supports 1800 messages, pagination, full preview and native jump', async () => {
  const f=fixture();
  try {
    assert.equal(f.reads(),0);
    f.submit('关键字');
    await until(()=>f.rows().length===30);
    assert.equal(f.rows()[0].querySelector('mark').textContent,'关键字');
    f.button(f.doc,'下一页').click();
    assert.deepEqual(f.rows().map(x=>x.dataset.messageId),['30','1799']);
    assert.equal(f.rows().some(x=>x.dataset.messageId==='100'),false);
    const last=f.rows()[1];
    f.button(last,'展开').click();
    await until(()=>last.querySelector('p').textContent.length>280);
    assert.ok(last.querySelector('mark'));
    f.button(last,'跳转').click();
    await until(()=>f.closed()===1);
    assert.deepEqual(f.calls,[['/chat-jump 1799','a']]);
    assert.equal(f.doc.querySelector('#tle-quick-picker'),null);
  } finally {f.destroy();}
});
test('search worker is lazy, reused across queries, and released with the popup', async () => {
  const f=fixture({worker:true});
  try {
    assert.equal(f.workerCreations(),0);
    f.submit('关键字');
    await until(()=>f.rows().length===30 && f.status().startsWith('匹配'));
    assert.equal(f.workerCreations(),1);
    assert.equal(f.objectUrlRevocations(),0);
    f.submit('长文本');
    await until(()=>f.rows().length===30 && f.status().startsWith('匹配'));
    assert.equal(f.workerCreations(),1, 'repeated searches must reuse the same Worker and its bounded text cache');
    assert.equal(f.workerTerminations(),0);
  } finally { f.destroy(); }
  assert.equal(f.workerTerminations(),1);
  assert.equal(f.objectUrlRevocations(),1);
});
test('search rejects stale results, cancels on chat switch, and does not search during IME composition', async () => {
  const f=fixture();
  try {
    f.input.dispatchEvent(new f.win.Event('compositionstart'));
    f.submit('关键字');
    assert.equal(f.reads(),0);
    f.input.dispatchEvent(new f.win.Event('compositionend'));
    f.submit('关键字');
    await until(()=>f.rows().length===30);
    f.chat[0].mes='edited';
    f.button(f.rows()[0],'跳转').click();
    await until(()=>f.doc.querySelector('[role=status]').textContent.includes('已变化'));
    assert.deepEqual(f.calls,[]);
    f.switchChat();
    assert.equal(f.closed(),1);
    assert.equal(f.doc.querySelector('#tle-quick-picker'),null);
  } finally {f.destroy();}
});

test('dehydrated floor processor removes complete nested details blocks without changing search text', () => {
  const run = createSearchProcessor();
  const raw = '<p>可见开头</p><details><summary>小剧场</summary><p>secret theatre</p><details><p>nested secret</p></details></details><p>可见结尾</p>';
  const page = run({kind:'page',entries:[{id:7,name:'角色',raw}]})[0];
  assert.match(page.excerpt,/可见开头/);
  assert.match(page.excerpt,/可见结尾/);
  assert.doesNotMatch(page.excerpt,/小剧场|secret|nested/);
  const full = run({kind:'page-full',entries:[{id:7,name:'角色',raw}]})[0].text;
  assert.match(full,/可见开头/);
  assert.match(full,/可见结尾/);
  assert.doesNotMatch(full,/小剧场|secret|nested/);
  assert.deepEqual(run({kind:'search',entries:[{id:7,name:'角色',raw}],query:'secret'}).map(x=>x.id),[7]);
  assert.deepEqual(run({kind:'clear-page-cache',entries:[]}),[]);
});
test('floor preview is lazy, uses non-overlapping 0–30 then 31–60 ranges, and unloads when returning to search', async () => {
  const f=fixture();
  try {
    assert.equal(f.reads(),0);
    assert.equal(f.previewRows().length,0);
    f.button(f.doc,'楼层预览').click();
    await until(()=>f.previewRows().length===31 && f.previewStatus().includes('当前 0–30'));
    assert.equal(f.previewRows()[0].dataset.messageId,'0');
    assert.equal(f.previewRows().at(-1).dataset.messageId,'30');
    f.button(f.doc,'下一批').click();
    await until(()=>f.previewRows().length===30 && f.previewStatus().includes('当前 31–60'));
    assert.equal(f.previewRows()[0].dataset.messageId,'31');
    assert.equal(f.previewRows().at(-1).dataset.messageId,'60');
    f.previewRange().value='2';
    f.previewRange().dispatchEvent(new f.win.Event('change',{bubbles:true}));
    await until(()=>f.previewRows().length===30 && f.previewStatus().includes('当前 61–90'));
    assert.equal(f.previewRows()[0].dataset.messageId,'61');
    f.button(f.doc,'搜索').click();
    assert.equal(f.previewRows().length,0);
    assert.equal(f.doc.querySelector('#tle-chat-search-panel-preview').hidden,true);
    f.submit('关键字');
    await until(()=>f.rows().length===30 && f.status().startsWith('匹配'));
    assert.equal(f.rows()[0].dataset.messageId,'0');
  } finally {f.destroy();}
});
test('floor preview safely expands dehydrated text and jumps through the native host command', async () => {
  const f=fixture();
  f.chat[0].mes='<p>可见开头</p><details><summary>小剧场</summary><p>secret theatre</p></details><p>'+'正文'.repeat(180)+'</p><p>可见结尾</p>';
  try {
    f.button(f.doc,'楼层预览').click();
    await until(()=>f.previewRows().length===31);
    const first=f.previewRows()[0];
    assert.match(first.querySelector('p').textContent,/可见开头/);
    assert.doesNotMatch(first.querySelector('p').textContent,/secret|小剧场/);
    f.button(first,'展开').click();
    await until(()=>first.querySelector('p').textContent.includes('可见结尾'));
    assert.doesNotMatch(first.querySelector('p').textContent,/secret|小剧场/);
    f.button(first,'跳转').click();
    await until(()=>f.closed()===1);
    assert.deepEqual(f.calls,[['/chat-jump 0','a']]);
  } finally {f.destroy();}
});

test('preview handles an empty chat and a single opening floor', async () => {
  const empty = fixture({chatLength:0});
  try {
    empty.button(empty.doc,'楼层预览').click();
    await until(()=>empty.previewStatus().includes('还没有消息'));
    assert.equal(empty.previewRows().length,0);
    assert.equal(empty.previewRange().disabled,true);
  } finally {empty.destroy();}
  const firstFloor = fixture({chatLength:1});
  try {
    firstFloor.button(firstFloor.doc,'楼层预览').click();
    await until(()=>firstFloor.previewRows().length===1);
    assert.equal(firstFloor.previewRows()[0].dataset.messageId,'0');
    assert.equal(firstFloor.previewStatus().includes('当前 0–0'),true);
    assert.equal(firstFloor.previewRange().disabled,true);
  } finally {firstFloor.destroy();}
});
test('switching back to search cancels an in-flight preview batch and reuses its worker', async () => {
  const f=fixture({worker:true,workerDelay:100,chatLength:31});
  try {
    f.button(f.doc,'楼层预览').click();
    assert.equal(f.workerCreations(),1);
    f.button(f.doc,'搜索').click();
    assert.equal(f.previewRows().length,0);
    assert.equal(f.doc.querySelector('#tle-chat-search-panel-preview').hidden,true);
    f.submit('关键字');
    await until(()=>f.rows().length===30 && f.status().startsWith('匹配'));
    assert.equal(f.workerCreations(),1);
    assert.equal(f.previewRows().length,0);
  } finally {f.destroy();}
});

test('completed search results survive switching to preview and back', async () => {
  const f=fixture();
  try {
    f.submit('关键字');
    await until(()=>f.rows().length===30 && f.status().startsWith('匹配'));
    f.button(f.doc,'楼层预览').click();
    await until(()=>f.previewRows().length===31);
    f.button(f.doc,'搜索').click();
    assert.equal(f.rows().length,30);
    assert.equal(f.rows()[0].querySelector('mark').textContent,'关键字');
    assert.equal(f.previewRows().length,0);
  } finally {f.destroy();}
});

test('chat search uses header tabs and one native search field with input-driven search', async () => {
  const f=fixture({chatLength:31});
  try {
    const heading=f.doc.querySelector('.tle-quick-heading');
    assert.equal(heading.querySelectorAll('[role="tab"]').length,2);
    assert.equal(heading.querySelector('[role="tab"][aria-selected="true"]').textContent,'搜索');
    assert.equal(f.input.type,'search');
    assert.equal(f.input.closest('form').querySelectorAll('button').length,0);
    const searchStyle = f.doc.querySelector('#tle-quick-picker[data-tle-quick-panel="chat-search"] style')?.textContent || '';
    assert.ok(searchStyle.includes('#tle-quick-picker[data-tle-quick-panel="chat-search"] input{margin-inline:2px}'),
      'chat-search input receives the requested 2px inline margin');
    assert.equal(f.reads(),0);
    f.input.value='关键字';
    f.input.dispatchEvent(new f.win.Event('input',{bubbles:true}));
    await until(()=>f.rows().length===30);
    f.input.value='';
    f.input.dispatchEvent(new f.win.Event('input',{bubbles:true}));
    assert.equal(f.rows().length,0);
    assert.equal(f.previewRows().length,0);
  } finally {f.destroy();}
});
