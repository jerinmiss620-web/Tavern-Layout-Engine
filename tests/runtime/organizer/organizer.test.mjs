import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createOrganizerWorkspace, deleteThemes } from '../../../runtime/features/organizer/index.js';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';

function makeHarness(options = {}) {
  const dom = new JSDOM('<!doctype html><body><select id="themes"><option value="">Default</option><option value="A">A</option><option value="B">B</option><option value="C">C</option></select></body>');
  const { window } = dom;
  const select = window.document.querySelector('#themes');
  const requests = [];
  const events = [];
  const deleted = new Set();
  const themes = [
    ...['A', 'B', 'C'].map(value => ({ key: JSON.stringify(['themes', value]), value, label: value })),
  ];
  let active = options.active || 'A';
  select.value = active;
  const powerUser = { theme: active };
  let saves = 0;
  const host = {
    async listThemes() { return themes.filter(item => !deleted.has(item.value)); },
    getRequestHeaders() { return { 'X-Test': '1' }; },
    withThemeControl(action) { return action(select); },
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

test('Organizer workspace acquires exclusive ownership and makes navigation and quick-switch inert', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, version: '0.1.0',
  });
  let router;
  let navigationRegistry;
  let workspace;
  let clickCount = 0;

  core.register({
    id: 'navigation', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:ui-root', 'service:ui-surface'],
    init(context) {
      const uiRoot = context.services.get('ui-root');
      const surfaces = context.services.get('ui-surface');
      const rail = uiRoot.createElement('nav');
      const navButton = uiRoot.createElement('button');
      navButton.addEventListener('click', () => clickCount++);
      rail.appendChild(navButton);
      const info = uiRoot.createElement('aside');
      const quick = uiRoot.createElement('button');
      quick.addEventListener('click', () => clickCount++);
      info.appendChild(quick);
      const unmountRail = uiRoot.mount('navigation', rail);
      const unmountInfo = uiRoot.mount('information-station', info);
      const unregisterRail = surfaces.register('navigation', rail);
      const unregisterInfo = surfaces.register('information-station', info);
      const unregisterQuick = surfaces.register('quick-switch', quick);
      context.onDispose(unregisterQuick);
      context.onDispose(unregisterInfo);
      context.onDispose(unregisterRail);
      context.onDispose(unmountInfo);
      context.onDispose(unmountRail);
    },
  });

  core.register({
    id: 'organizer', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:ui-root', 'service:ui-surface', 'service:ui-router', 'service:ui-navigation'],
    init(context) {
      const uiRoot = context.services.get('ui-root');
      const surfaceCoordinator = context.services.get('ui-surface');
      router = context.services.get('ui-router');
      navigationRegistry = context.services.get('ui-navigation');
      const panel = uiRoot.createElement('main');
      panel.hidden = true;
      workspace = createOrganizerWorkspace({ uiRoot, surfaceCoordinator, router, navigationRegistry, element: panel });
      context.onDispose(workspace.dispose);
    },
  });

  const started = await core.startAll();
  assert.deepEqual(started.map(item => item.status), ['fulfilled', 'fulfilled']);
  assert.deepEqual(navigationRegistry.list().map(item => item.id), ['organizer']);
  navigationRegistry.activate('organizer');
  assert.equal(workspace.isOpen, true);
  assert.equal(workspace.element.hidden, false);
  assert.equal(dom.window.document.querySelector('[data-tle-slot="navigation"] nav').hidden, true);
  assert.equal(dom.window.document.querySelector('[data-tle-slot="information-station"] aside').hidden, true);
  const navButton = dom.window.document.querySelector('[data-tle-slot="navigation"] button');
  const quickButton = dom.window.document.querySelector('[data-tle-slot="information-station"] button');
  navButton.click();
  quickButton.click();
  assert.equal(clickCount, 0, 'navigation and quick-switch handlers must not fire while Organizer owns the surface');
  assert.equal(workspace.close(), true);
  assert.equal(workspace.isOpen, false);
  assert.equal(dom.window.document.querySelector('[data-tle-slot="navigation"] nav').hidden, false);
  assert.equal(dom.window.document.querySelector('[data-tle-slot="information-station"] aside').hidden, false);
  await core.destroy();
  assert.equal(dom.window.document.querySelector('#tle-v3-root'), null);
  dom.window.close();
});

test('deleting a non-active UI theme refreshes the catalog without a page reload', async () => {
  const h = makeHarness({ active: 'A' });
  const result = await deleteThemes(h.host, [{ key: JSON.stringify(['themes', 'B']), value: 'B' }]);
  assert.deepEqual(result.successfulKeys, [JSON.stringify(['themes', 'B'])]);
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
  const result = await deleteThemes(h.host, [{ key: JSON.stringify(['themes', 'A']), value: 'A' }]);
  assert.deepEqual(result.successfulKeys, [JSON.stringify(['themes', 'A'])]);
  assert.equal(h.active, 'B');
  assert.deepEqual(h.events, ['B']);
  assert.equal(result.requiresReload, false);
  h.dom.window.close();
});

test('deleting the active theme without a fallback clears the native preference and saves settings', async () => {
  const h = makeHarness({ active: 'A' });
  h.select.querySelectorAll('option').forEach(option => { if (option.value !== 'A') option.remove(); });
  const result = await deleteThemes(h.host, [{ key: JSON.stringify(['themes', 'A']), value: 'A' }]);
  assert.deepEqual(result.successfulKeys, [JSON.stringify(['themes', 'A'])]);
  assert.equal(h.powerUser.theme, undefined);
  assert.equal(h.saves, 1);
  assert.equal(result.requiresReload, false);
  h.dom.window.close();
});

test('stale selections are skipped and failed native requests are not reported as deleted', async () => {
  const h = makeHarness({ active: 'A', fail: 'B' });
  h.deleted.add('C');
  const result = await deleteThemes(h.host, [
    { key: JSON.stringify(['themes', 'B']), value: 'B' }, { key: JSON.stringify(['themes', 'C']), value: 'C' }, { key: JSON.stringify(['themes', 'Missing']), value: 'Missing' },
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
  await assert.rejects(deleteThemes(h.host, [{ key: JSON.stringify(['themes', 'A']), value: 'A' }], { signal: controller.signal }),
    error => error.name === 'AbortError');
  assert.equal(h.requests.length, 0);
  h.dom.window.close();
});
