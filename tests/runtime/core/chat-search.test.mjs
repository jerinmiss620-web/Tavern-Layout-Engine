import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createSearchProcessor, appendHighlighted, sameSearchMessage } from '../../../runtime/core/chat-search.js';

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
});
