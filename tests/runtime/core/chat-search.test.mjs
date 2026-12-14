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
function fixture() {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url:'https://tavern.test/', pretendToBeVisual:true });
  const win = dom.window, doc = win.document;
  let key = 'a', reads = 0, lifecycle, closed = 0;
  const chat = Array.from({length:1800}, (_, id) => ({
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
  const button=(root,label)=>[...root.querySelectorAll('button')].find(b=>b.textContent===label);
  return {dom,doc,win,chat,session,calls,submit,rows,button,input,reads:()=>reads,closed:()=>closed,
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
