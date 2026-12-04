import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { deleteThemes } from '../../../runtime/features/organizer/index.js';

function makeHarness(options = {}) {
  const dom = new JSDOM('<!doctype html><body><select id="theme"><option value="">Default</option><option value="A">A</option><option value="B">B</option><option value="C">C</option></select></body>');
  const { window } = dom;
  const select = window.document.querySelector('#theme');
  const requests = [];
  const events = [];
  const deleted = new Set();
  const themes = [
    { key: 'theme:A', value: 'A' }, { key: 'theme:B', value: 'B' }, { key: 'theme:C', value: 'C' },
  ];
  let active = options.active || 'A';
  select.value = active;
  const powerUser = { theme: active };
  let saves = 0;
  const host = {
    async listThemes() { return themes.filter(item => !deleted.has(item.value)); },
    getRequestHeaders() { return { 'X-Test': '1' }; },
    getThemeSelect() { return select; },
    getActiveTheme() { return active; },
    getPowerUserSettings() { return powerUser; },
    saveSettingsDebounced() { saves++; },
    async fetch(url, init) {
      requests.push({ url, init });
      if (options.fail === JSON.parse(init.body).name) return { ok: false };
      deleted.add(JSON.parse(init.body).name);
      return { ok: true };
    },
  };
  select.addEventListener('change', () => { active = select.value; events.push(active); });
  return {
    dom, host, select, requests, events, deleted, powerUser,
    get active() { return active; }, get saves() { return saves; },
  };
}

test('deleting a non-active UI theme refreshes the catalog without a page reload', async () => {
  const h = makeHarness({ active: 'A' });
  const result = await deleteThemes(h.host, [{ key: 'theme:B', value: 'B' }]);
  assert.deepEqual(result.successfulKeys, ['theme:B']);
  assert.equal(result.failed, 0);
  assert.equal(result.requiresReload, false);
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].url, '/api/themes/delete');
  assert.equal(h.requests[0].init.method, 'POST');
  assert.equal(h.select.value, 'A');
  assert.equal(h.active, 'A');
  h.dom.window.close();
});

test('deleting the active theme selects the next available theme through the native change event', async () => {
  const h = makeHarness({ active: 'A' });
  const result = await deleteThemes(h.host, [{ key: 'theme:A', value: 'A' }]);
  assert.deepEqual(result.successfulKeys, ['theme:A']);
  assert.equal(h.active, 'B');
  assert.deepEqual(h.events, ['B']);
  assert.equal(result.requiresReload, false);
  h.dom.window.close();
});

test('deleting the active theme without a fallback clears the native preference and saves settings', async () => {
  const h = makeHarness({ active: 'A' });
  h.select.querySelectorAll('option').forEach(option => { if (option.value !== 'A') option.remove(); });
  const result = await deleteThemes(h.host, [{ key: 'theme:A', value: 'A' }]);
  assert.deepEqual(result.successfulKeys, ['theme:A']);
  assert.equal(h.powerUser.theme, undefined);
  assert.equal(h.saves, 1);
  assert.equal(result.requiresReload, false);
  h.dom.window.close();
});

test('stale selections are skipped and failed native requests are not reported as deleted', async () => {
  const h = makeHarness({ active: 'A', fail: 'B' });
  h.deleted.add('C');
  const result = await deleteThemes(h.host, [
    { key: 'theme:B', value: 'B' }, { key: 'theme:C', value: 'C' }, { key: 'theme:missing', value: 'Missing' },
  ]);
  assert.deepEqual(result.successfulKeys, []);
  assert.equal(result.failed, 1);
  assert.equal(result.skipped, 2);
  assert.equal(h.requests.length, 1);
  h.dom.window.close();
});

test('an aborted operation stops before making a native delete request', async () => {
  const h = makeHarness();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(deleteThemes(h.host, [{ key: 'theme:A', value: 'A' }], { signal: controller.signal }),
    error => error.name === 'AbortError');
  assert.equal(h.requests.length, 0);
  h.dom.window.close();
});
