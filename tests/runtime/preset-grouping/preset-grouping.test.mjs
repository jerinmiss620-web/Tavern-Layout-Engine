import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { definition } from '../../../runtime/features/preset-grouping/entry.js';
import { promptFoldCore, startPresetGrouping } from '../../../runtime/features/preset-grouping/index.js';

const data = [
  { id: 'a', name: '┏分类┓', content: '', enabled: false },
  { id: 'b', name: '条目', content: 'keep this exact text', enabled: true },
  { id: 'c', name: '┗分类┛', content: '', enabled: false },
];
test('original paired-heading algorithm is retained and package defaults off', () => {
  assert.equal(definition.enabledByDefault, false);
  const result = promptFoldCore.analyze(data);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].start, 0);
  assert.equal(result.groups[0].end, 2);
  assert.equal(result.groups[0].title, '分类');
});
test('preserves native prompt nodes and existing pfg-v1 data across repeat enable and disable', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><ul id="completion_prompt_manager_list"><li data-pm-identifier="a"></li><li data-pm-identifier="b"></li><li data-pm-identifier="c"></li></ul></body></html>');
  const host = dom.window, doc = host.document, list = doc.querySelector('ul');
  const nodes = [...list.children];
  const settings = { prompts: data.map(row => ({ identifier: row.id, ...row })), prompt_order: [{ character_id: 7, order: data.map(row => ({ identifier: row.id, enabled: row.enabled })) }] };
  const original = JSON.stringify(settings);
  const key = JSON.stringify(['Test', '7']);
  const saved = new Map([['pfg-v1', JSON.stringify({ version: 1, presets: { [key]: { open: {}, mode: true } } })]]);
  const events = new Set();
  host.SillyTavern = { getContext: () => ({
    chatCompletionSettings: settings, getPresetManager: () => ({ getSelectedPresetName: () => 'Test' }),
    accountStorage: { getItem: k => saved.get(k), setItem: (k,v) => saved.set(k,v) },
    eventTypes: { PRESET_CHANGED: 'preset' }, eventSource: { on: (_,h) => events.add(h), removeListener: (_,h) => events.delete(h) },
  }) };
  for (let cycle = 0; cycle < 2; cycle++) {
    const ctl = new host.AbortController();
    const stop = startPresetGrouping(host, ctl.signal);
    await new Promise(resolve => host.setTimeout(resolve, 25));
    assert.equal(list.querySelectorAll('.pfg-heading').length, 1);
    assert.equal(events.size, 1);
    assert.equal(list.querySelectorAll('.pfg-member').length, 3);
    assert.throws(() => startPresetGrouping(host, new host.AbortController().signal), /停用原/);
    ctl.abort(); stop();
    assert.equal(events.size, 0);
    assert.deepEqual([...list.children], nodes);
    assert.equal(doc.querySelectorAll('[data-pfg-owned]').length, 0);
    assert.equal(list.querySelectorAll('.pfg-hidden, .pfg-member').length, 0);
    assert.equal(host.__promptFoldPrototype, undefined);
    assert.equal(JSON.stringify(settings), original);
    assert.ok(saved.has('pfg-v1'));
  }
  dom.window.close();
});
