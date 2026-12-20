import test from 'node:test';
import assert from 'node:assert/strict';
import { createPackageSettings, normalizeEngineToggle } from '../../../runtime/core/engine-package-settings.js';
import { createFeatureSettings } from '../../../runtime/core/engine-feature-settings.js';
import { definition as preset } from '../../../runtime/features/preset-companion/entry.js';

const spec = { version: 1, section: 'chat', label: '示例', help: '示例说明' };
const inputFor = key => ({ dataset: { tleSetting: key }, checked: false, disabled: false });
test('package metadata is presentation only and cannot redirect a switch or inject callbacks', () => {
  assert.equal(normalizeEngineToggle(undefined), null);
  assert.ok(Object.isFrozen(normalizeEngineToggle(spec)));
  for (const invalid of [{ version: 2 }, { section: 'system' }, { label: ' ' }, { help: null },
    { id: 'navigation' }, { key: 'other' }, { onChange() {} }]) {
    assert.throws(() => normalizeEngineToggle({ ...spec, ...invalid }));
  }
  assert.equal(normalizeEngineToggle(preset.engineToggle).section, 'preset-scheme');
});

function harness() {
  const inputs = new Map(), reports = [], calls = [];
  const node = () => ({ lastElementChild: {}, remove() { this.removed = true; } });
  const modules = ['preset.companion', 'regex.grouping', 'demo'].map(id => ({
    id, enabled: id === preset.id, status: id === preset.id ? 'active' : 'inactive',
  }));
  const definitions = new Map([[preset.id, preset.engineToggle], ['demo', spec]]);
  const request = Promise.withResolvers();
  const core = { state: 'running' };
  const options = {
    getEngineToggle: id => definitions.get(id), getCoreState: () => core,
    setPackageEnabled(id, enabled) { calls.push([id, enabled]); return request.promise; },
  };
  const rows = createPackageSettings({
    options, sections: Object.fromEntries(['chat', 'grouping', 'layout', 'preset-scheme'].map(key => [key, { append() {} }])),
    makeSetting(key) {
      const input = inputFor(key);
      inputs.set(key, input);
      return { label: node(), input };
    },
    makeHint: node, report: text => reports.push(text), renderModules: () => rows.refresh(modules),
  });
  rows.refresh(modules);
  return { rows, inputs, reports, calls, request, core, modules, definitions };
}

test('one updater lock covers all packages, rejects spoofed inputs and restores persisted status after failure', async () => {
  const { rows, inputs, reports, calls, request, modules, core } = harness();
  const preset = inputs.get('preset-reasoning-enabled'), regex = inputs.get('regex-grouping-enabled');
  assert.equal(rows.handle(inputFor('preset-reasoning-enabled')), false);
  assert.equal(inputs.get('world-info-layout-enabled').disabled, true);
  preset.checked = false;
  rows.handle(preset);
  assert.equal(regex.disabled, true);
  regex.checked = true;
  rows.handle(regex);
  assert.equal(regex.checked, false);
  assert.deepEqual(calls, [['preset.companion', false]]);
  request.reject(new Error('写入失败'));
  await Promise.resolve();
  assert.equal(preset.checked, true);
  assert.equal(regex.disabled, false);
  assert.match(reports[0], /写入失败/);
  for (const state of ['pausing', 'paused', 'resuming']) {
    core.state = state;
    rows.refresh(modules);
    assert.equal(preset.disabled, true);
  }
  core.state = 'running';
  modules[0].status = 'stopping';
  rows.refresh(modules);
  assert.equal(preset.disabled, true);
  assert.equal(regex.disabled, false);
});

test('new switches follow registered packages and disappear on replacement without affecting other controls', async () => {
  const { rows, inputs, modules, definitions, calls, request, reports } = harness();
  const key = 'package:demo';
  const old = inputs.get(key);
  assert.equal(old.disabled, false);
  rows.refresh(modules);
  assert.equal(inputs.get(key), old);
  definitions.delete('demo');
  rows.refresh(modules);
  assert.equal(rows.handle(old), false);
  definitions.set('demo', { ...spec, section: 'layout' });
  rows.refresh(modules);
  const live = inputs.get(key);
  assert.notEqual(live, old);
  live.checked = true;
  rows.handle(live);
  assert.deepEqual(calls, [['demo', true]]);
  rows.destroy();
  request.resolve({ id: 'demo', enabled: true });
  await Promise.resolve();
  assert.deepEqual(reports, []);
  assert.equal(rows.handle(live), false);
});

test('feature preferences preserve ownership, live status, dependencies and event-only delivery', () => {
  const storage = new Map(), calls = [];
  let reads = 0;
  const controls = ['pc-hamburger', 'global-search', 'nav-edge-swipe', 'chat-tools-enabled', 'mask-hero-enabled',
    'chat-quick-actions-enabled', 'chat-fade-enabled', 'chat-fade-bottom-padding', 'scroll-bottom-enabled',
    'record-preview-enabled'].map(inputFor);
  const [hamburger, search, edge, chat, mask, quick, fade, padding, scroll, preview] = controls;
  const settings = createFeatureSettings({
    hostWindow: { localStorage: { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v) } },
    chatTools: { setEnabled: flag => calls.push(['chat', flag]) },
    getModuleAPI(id) {
      if (id === 'gallery.home') return null;
      return { setEnabled: flag => calls.push([id, flag]), getStatus() {
        reads++;
        return { enabled: true, bottomPaddingEnabled: false, edgeSwipeEnabled: true };
      } };
    },
  }, controls);
  settings.refresh();
  assert.equal(reads, 4);
  assert.deepEqual(controls.map(i => i.checked), [false,true,true,true,true,true,true,false,true,true]);
  assert.equal(preview.disabled, true);
  chat.checked = false;
  settings.change(chat);
  assert.equal(mask.checked, false);
  mask.checked = true;
  assert.match(settings.change(mask), /请先启用/);
  for (const input of [fade, padding, scroll]) settings.change(input);
  assert.equal(storage.get('tle.chatFade.bottomPadding'), 'false');
  assert.equal(storage.get('tle.scrollBottom.enabled'), 'true');
  assert.deepEqual(calls, [['chat', false], ['session.mask', false]]);
});
