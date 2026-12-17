import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { definition } from '../../../runtime/features/regex-grouping/entry.js';
import { startRegexGrouping, loadRegexNativeModules, isNativeRegexListAlreadyFlat, isRegexGroupingMutation } from '../../../runtime/features/regex-grouping/index.js';

test('regex grouping is default-off and refuses a running legacy script without replacing it', async () => {
  assert.equal(definition.enabledByDefault, false);
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://tavern.example/' });
  const host = dom.window;
  const legacy = { cleanup() { assert.fail('legacy cleanup must not be called'); } };
  host.__nativeRegexDataManagerHelperV2 = legacy;
  await assert.rejects(startRegexGrouping(host, new host.AbortController().signal), /停用原/);
  assert.equal(host.__nativeRegexDataManagerHelperV2, legacy);
  dom.window.close();
});
test('aborting native module loading clears the slot and status DOM', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="regex_container"></div></body></html>', { url: 'https://tavern.example/' });
  const host = dom.window;
  host.eval = () => new Promise(() => {});
  const ctl = new host.AbortController();
  const pending = startRegexGrouping(host, ctl.signal);
  await Promise.resolve();
  ctl.abort();
  await assert.rejects(pending, /停用/);
  assert.equal(host.__nativeRegexDataManagerHelperV2, undefined);
  assert.equal(host.document.querySelector('.rgm-startup-status'), null);
  assert.equal(host.document.querySelector('#rgm_helper_styles'), null);
  dom.window.close();
});

test('group headers use Organizer chevrons and native theme sizing without resizing toggles', () => {
  const source = readFileSync(new URL('../../../runtime/features/regex-grouping/index.js', import.meta.url), 'utf8');
  const css = JSON.parse(source.match(/const HELPER_CSS = ("(?:\\.|[^"\\])*");/)[1]);
  const header = source.slice(source.indexOf('function groupHeader('));
  assert.match(header, /'fa-chevron-right'\); title\.classList\.add\('rgm-title'\)/);
  assert.match(header, /classList\.add\('rgm-chevron'\)/);
  assert.doesNotMatch(header, /fa-caret-(?:right|down)/);
  assert.match(css, /\.rgm-header \{ background-color: var\(--SmartThemeBlurTintColor\);/);
  assert.ok(css.includes('.rgm-header button i { padding: 1px; }'));
  assert.ok(css.includes('i:not(.fa-toggle-on, .fa-toggle-off, .rgm-chevron)::before { font-size: clamp(12px, 0.9em, 14px); }'));
  assert.ok(css.includes('.rgm-chevron { display: flex; flex: 0 0 auto; font-size: clamp(12px, 0.8em, 14px); }'));
  assert.ok(css.includes('.rgm-title[aria-expanded="true"] > .rgm-chevron { transform: rotate(90deg); }'));
});

test('native regex startup keeps mobile imports serial and limits desktop imports to pairs', async () => {
  for (const parallel of [false, true]) {
    const order = [], finished = new Set();
    let active = 0, maximum = 0;
    const native = async path => {
      if (path !== '/script.js') assert.ok(finished.has('/script.js'));
      if (path.endsWith('/engine.js')) assert.equal(finished.size, 5);
      active++; maximum = Math.max(maximum, active); order.push(path);
      await Promise.resolve();
      active--; finished.add(path);
      return path;
    };
    const modules = await loadRegexNativeModules(native, parallel);
    assert.equal(maximum, parallel ? 2 : 1);
    assert.equal(order.length, 6);
    assert.equal(modules.tavern, '/script.js');
    assert.equal(modules.engine, '/scripts/extensions/regex/engine.js');
  }
  await assert.rejects(loadRegexNativeModules(async path => {
    if (path.endsWith('/extensions.js')) throw Error('native import failed');
    return path;
  }, true), /native import failed/);
});
test('native regex flatten fast path accepts only the exact direct native rows', () => {
  const dom = new JSDOM('<div id="list"><div id="a" class="regex-script-label"></div><div id="b" class="regex-script-label"></div></div>');
  const list = dom.window.document.getElementById('list'), rows = [{id:'a'}, {id:'b'}];
  assert.equal(isNativeRegexListAlreadyFlat(list, rows), true);
  assert.equal(isNativeRegexListAlreadyFlat(list, rows.slice().reverse()), false);
  const wrapper = dom.window.document.createElement('div');
  wrapper.append(list.firstElementChild);
  list.prepend(wrapper);
  assert.equal(isNativeRegexListAlreadyFlat(list, rows), false);
  assert.equal(isNativeRegexListAlreadyFlat(list, []), false);
  list.replaceChildren();
  assert.equal(isNativeRegexListAlreadyFlat(list, []), true);
  dom.window.close();
});

test('only native regex changes schedule an automatic grouping rebuild', () => {
  const dom = new JSDOM('<body><div id="regex_container"><div class="rgm-header"><span>Group</span></div><div id="saved_regex_scripts"><div class="regex-script-label"><span>native</span></div></div><div class="other">Other</div></div><div id="chat"></div></body>');
  const d = dom.window.document;
  const mutation = (target, addedNodes = [], removedNodes = []) => ({ target, addedNodes, removedNodes });
  assert.equal(isRegexGroupingMutation(mutation(d.querySelector('.rgm-header span'), [d.createTextNode('new')])), false);
  assert.equal(isRegexGroupingMutation(mutation(d.querySelector('.other'), [d.createTextNode('new')])), false);
  assert.equal(isRegexGroupingMutation(mutation(d.querySelector('#chat'), [d.createElement('div')])), false);
  assert.equal(isRegexGroupingMutation(mutation(d.querySelector('.regex-script-label span'), [d.createTextNode('native changed')])), true);
  assert.equal(isRegexGroupingMutation(mutation(d.querySelector('#saved_regex_scripts'), [], [d.querySelector('.regex-script-label')])), true);
  assert.equal(isRegexGroupingMutation(mutation(d.body, [], [d.querySelector('#regex_container')])), true);
  const bulk = d.createElement('div'); bulk.className = 'regex_bulk_operations';
  assert.equal(isRegexGroupingMutation(mutation(d.querySelector('#regex_container'), [bulk])), true);
  dom.window.close();
});
