import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createOrganizerWorkspace, deleteThemes } from '../../../runtime/features/organizer/index.js';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createNavigationModule } from '../../../runtime/features/navigation/index.js';
import { createInformationStationModule } from '../../../runtime/features/information-station/index.js';

function makeHarness(options = {}) {
  const dom = new JSDOM('<!doctype html><body><select id="themes"><option value="">Default</option><option value="A">A</option><option value="B">B</option><option value="C">C</option></select></body>');
  const { window } = dom;
  const select = window.document.querySelector('#themes');
  const requests = [];
  const events = [];
  let reloads = 0;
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
    resetActiveTheme() { powerUser.theme = undefined; saves++; },
    async fetch(url, init) {
      requests.push({ url, init });
      const name = JSON.parse(init.body).name;
      if (options.fail === name) return { ok: false };
      deleted.add(name);
      // Simulate the user switching to another theme while a batch is in flight.
      // deleteThemes must re-read the active theme before the next destructive request.
      if (options.switchActiveAfterDelete === name) {
        active = String(options.switchActiveTo || '');
        select.value = active;
      }
      return { ok: true };
    },
  };
  select.addEventListener('change', () => {
    active = select.value;
    events.push(active);
    reloads += 1; // Model the host's native theme-change reload side effect.
  });
  return {
    dom, host, select, requests, events, deleted, powerUser,
    get active() { return active; }, get saves() { return saves; }, get reloads() { return reloads; },
  };
}

test('Organizer drawer preserves navigation, Information Station and quick-switch', async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="top-bar"></div><div id="top-settings-holder"><div class="drawer" data-nav-id="organizer"><div class="drawer-toggle interactable" role="button" tabindex="0"><div class="drawer-icon fa-solid fa-layer-group interactable closedIcon"></div></div></div></div></body></html>', { pretendToBeVisual: true });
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
    id: 'organizer', version: '1.0.10', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:ui-surface', 'service:ui-router', 'service:ui-navigation'],
    init(context) {
      const surfaceCoordinator = context.services.get('ui-surface');
      router = context.services.get('ui-router');
      navigationRegistry = context.services.get('ui-navigation');
      const panel = dom.window.document.createElement('main');
      panel.hidden = true;
      workspace = createOrganizerWorkspace({ hostDocument: dom.window.document, surfaceCoordinator, router, navigationRegistry, element: panel });
      context.onDispose(workspace.dispose);
    },
  });

  const started = await core.startAll();
  assert.deepEqual(started.map(item => item.status), ['fulfilled', 'fulfilled']);
  assert.deepEqual(navigationRegistry.list().map(item => item.id), ['engine-hub', 'organizer']);
  navigationRegistry.activate('organizer');
  assert.equal(workspace.isOpen, true);
  assert.equal(workspace.element.hidden, false);
  assert.equal(workspace.element.parentElement.dataset.navId, 'organizer');
  assert.equal(workspace.drawer.querySelector(':scope > .drawer-toggle').getAttribute('aria-expanded'), 'true');
  assert.ok(workspace.drawer.querySelector('.drawer-icon').classList.contains('openIcon'));
  assert.equal(navigationRegistry.activate('organizer'), true, 'the native Drawer toggle closes the active Organizer');
  assert.equal(workspace.isOpen, false);
  assert.equal(workspace.drawer.querySelector(':scope > .drawer-toggle').getAttribute('aria-expanded'), 'false');
  assert.ok(workspace.drawer.querySelector('.drawer-icon').classList.contains('closedIcon'));
  assert.equal(navigationRegistry.activate('organizer'), true, 'the native Drawer toggle can reopen Organizer');
  assert.equal(workspace.isOpen, true);
  assert.equal(dom.window.document.querySelector('[data-tle-slot="workspace"]').children.length, 0,
    'Organizer must not occupy the fullscreen workspace slot');
  assert.equal(dom.window.document.querySelector('[data-tle-slot="navigation"] nav').hidden, false);
  assert.equal(dom.window.document.querySelector('[data-tle-slot="information-station"] aside').hidden, false);
  assert.equal(dom.window.document.querySelector('[data-tle-slot="information-station"] button').hidden, false);
  const navButton = dom.window.document.querySelector('[data-tle-slot="navigation"] button');
  const quickButton = dom.window.document.querySelector('[data-tle-slot="information-station"] button');
  navButton.click();
  quickButton.click();
  assert.equal(clickCount, 2, 'navigation and Information Station quick-switch remain active while Organizer is open');
  assert.equal(workspace.close(), true);
  assert.equal(workspace.isOpen, false);
  assert.equal(workspace.drawer.querySelector(':scope > .drawer-toggle').getAttribute('aria-expanded'), 'false');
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

test('deleting the active theme is skipped without native change or page reload', async () => {
  const h = makeHarness({ active: 'A' });
  const result = await deleteThemes(h.host, [{ key: JSON.stringify(['themes', 'A']), value: 'A' }]);
  assert.deepEqual(result.successfulKeys, []);
  assert.equal(result.failed, 0);
  assert.equal(result.skipped, 1);
  assert.equal(result.activeSkipped, 1);
  assert.equal(result.requiresReload, false, 'theme deletion never requests a host reload');
  assert.equal(h.requests.length, 0, 'the active theme must not reach the destructive API');
  assert.equal(h.select.value, 'A');
  assert.equal(h.active, 'A');
  assert.deepEqual(h.events, [], 'the native theme change event must not be dispatched');
  assert.equal(h.reloads, 0, 'skipping the active theme must not reload the Tavern page');
  assert.equal(h.saves, 0, 'skipping the active theme must not mutate or save native preferences');
  h.dom.window.close();
});

test('batch deletion skips the active theme and deletes inactive themes without reloading', async () => {
  const h = makeHarness({ active: 'A' });
  const result = await deleteThemes(h.host, [
    { key: JSON.stringify(['themes', 'A']), value: 'A' },
    { key: JSON.stringify(['themes', 'B']), value: 'B' },
    { key: JSON.stringify(['themes', 'C']), value: 'C' },
  ]);
  assert.deepEqual(result.successfulKeys, [
    JSON.stringify(['themes', 'B']),
    JSON.stringify(['themes', 'C']),
  ]);
  assert.equal(result.failed, 0);
  assert.equal(result.skipped, 1);
  assert.equal(result.activeSkipped, 1);
  assert.equal(result.requiresReload, false, 'batch deletion must never request a host reload');
  assert.deepEqual(h.requests.map(item => JSON.parse(item.init.body).name), ['B', 'C']);
  assert.equal(h.select.value, 'A');
  assert.equal(h.active, 'A');
  assert.deepEqual(h.events, []);
  assert.equal(h.reloads, 0);
  h.dom.window.close();
});

test('batch deletion rechecks the active theme after each request', async () => {
  const h = makeHarness({
    active: 'A',
    switchActiveAfterDelete: 'B',
    switchActiveTo: 'C',
  });
  const result = await deleteThemes(h.host, [
    { key: JSON.stringify(['themes', 'A']), value: 'A' },
    { key: JSON.stringify(['themes', 'B']), value: 'B' },
    { key: JSON.stringify(['themes', 'C']), value: 'C' },
  ]);
  assert.deepEqual(result.successfulKeys, [JSON.stringify(['themes', 'B'])]);
  assert.equal(result.failed, 0);
  assert.equal(result.skipped, 2);
  assert.equal(result.activeSkipped, 2);
  assert.deepEqual(h.requests.map(item => JSON.parse(item.init.body).name), ['B'],
    'the theme that becomes active mid-batch must not reach the delete API');
  assert.equal(h.active, 'C');
  assert.equal(h.select.value, 'C');
  assert.deepEqual(h.events, [], 'deletion must not dispatch the native theme-change event');
  assert.equal(h.reloads, 0, 'the deletion path must not reload the Tavern page');
  h.dom.window.close();
});

test('batch deletion reports partial failures while preserving the active theme', async () => {
  const h = makeHarness({ active: 'A', fail: 'B' });
  const result = await deleteThemes(h.host, [
    { key: JSON.stringify(['themes', 'A']), value: 'A' },
    { key: JSON.stringify(['themes', 'B']), value: 'B' },
    { key: JSON.stringify(['themes', 'C']), value: 'C' },
  ]);
  assert.deepEqual(result.successfulKeys, [JSON.stringify(['themes', 'C'])]);
  assert.equal(result.failed, 1);
  assert.equal(result.skipped, 1);
  assert.equal(result.activeSkipped, 1);
  assert.deepEqual(h.requests.map(item => JSON.parse(item.init.body).name), ['B', 'C']);
  assert.equal(h.active, 'A');
  assert.deepEqual(h.events, []);
  assert.equal(h.reloads, 0);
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


test('real navigation rail and Information Station remain visible and actionable while Organizer is open', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div>
    <div id="top-settings-holder">
      <div class="drawer">
        <button class="drawer-toggle" title="用户设置"></button>
        <div class="drawer-content" id="user-settings-block"></div>
      </div>
    </div>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  const hostAdapter = {
    hostWindow: win,
    hostDocument: win.document,
    getInfo() { return { id: 'st', hostKind: 'web' }; },
    getContext() { return { getRequestHeaders: () => ({}) }; },
    // This test covers Organizer's navigation surface, not chat lifecycle delivery.
    subscribe() { return () => {}; },
  };
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document, hostAdapter, version: '0.3.377',
  });
  let navigation;
  let information;
  let surfaces;
  let presetOpened = 0;
  let workspace;

  core.register({
    id: 'navigation', version: '1.0.17', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'service:resource-catalog', 'service:quick-ui', 'settings:read', 'settings:write'],
    init: createNavigationModule,
  });
  core.register({
    id: 'information-station', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: [
      'service:host', 'service:ui-info', 'service:ui-navigation',
      'service:ui-router', 'service:native-navigation', 'service:ui-surface',
      'service:resource-catalog', 'service:quick-ui', 'settings:read', 'settings:write',
    ],
    init: createInformationStationModule,
  });
  core.register({
    id: 'status-provider', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:ui-info', 'service:ui-navigation', 'service:ui-router'],
    init(context) {
      navigation = context.services.get('ui-navigation');
      information = context.services.get('ui-info');
      const router = context.services.get('ui-router');
      const unregisterRoute = router.register('preset-manager', () => { presetOpened++; });
      const unregisterItem = information.register({
        id: 'test-preset', label: '测试预设', order: 90,
        read: () => 'Dreamy Sweets', routeId: 'preset-manager',
      });
      context.onDispose(unregisterItem);
      context.onDispose(unregisterRoute);
    },
  });
  core.register({
    id: 'organizer', version: '1.0.8', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:ui-surface', 'service:ui-router', 'service:ui-navigation'],
    init(context) {
      surfaces = context.services.get('ui-surface');
      const element = win.document.createElement('main');
      element.hidden = true;
      workspace = createOrganizerWorkspace({
        hostDocument: win.document,
        surfaceCoordinator: surfaces,
        router: context.services.get('ui-router'),
        navigationRegistry: context.services.get('ui-navigation'),
        element,
      });
      context.onDispose(workspace.dispose);
    },
  });

  try {
    const started = await core.startAll();
    assert.equal(started.every(item => item.status === 'fulfilled'), true, JSON.stringify(started));
    assert.ok(core.getModuleAPI('information-station')?.getSettings,
      'Information Station exposes its active settings API to Core-owned panels');
    const holder = win.document.getElementById('top-settings-holder');
    const topBar = win.document.getElementById('top-bar');
    const station = win.document.querySelector('.tle-sidebar-info');
    assert.ok(station);
    navigation.setMode('info');
    assert.equal(station.hidden, false);
    assert.ok(station.querySelector('[data-info-id="test-preset"]'),
      'externally registered Core Information Station providers remain visible');
    assert.equal(information.list().find(item => item.id === 'test-preset')?.routeId, 'preset-manager',
      'the external provider retains its native jump route');
    assert.ok(station.querySelector('[data-info-id="test-preset"] .tle-info-title-action'),
      'the jump control is present even if the provider row was created before its route became available');
    assert.equal(holder.hidden, false);
    assert.equal(topBar.hidden, false);

    navigation.activate('organizer');
    assert.equal(workspace.isOpen, true);
    assert.equal(workspace.element.hidden, false);
    const organizerDrawer = holder.querySelector(':scope > .drawer[data-nav-id="organizer"]');
    assert.equal(workspace.element.parentElement, organizerDrawer,
      'Organizer content must be mounted inside the navigation-owned native Drawer');
    assert.equal(organizerDrawer.querySelector(':scope > .drawer-toggle').getAttribute('aria-controls'), 'tle-organizer-panel');
    assert.equal(organizerDrawer.querySelector(':scope > .drawer-toggle').getAttribute('aria-expanded'), 'true');
    assert.equal(navigation.activate('organizer'), true, 'clicking the active navigation item closes Organizer');
    assert.equal(workspace.isOpen, false);
    assert.equal(organizerDrawer.querySelector(':scope > .drawer-toggle').getAttribute('aria-expanded'), 'false');
    assert.equal(navigation.activate('organizer'), true, 'the same navigation item reopens Organizer');
    assert.equal(workspace.isOpen, true);
    assert.equal(organizerDrawer.querySelector(':scope > .drawer-toggle').getAttribute('aria-expanded'), 'true');
    assert.equal(win.document.querySelector('[data-tle-slot="workspace"]').children.length, 0);
    assert.equal(holder.hidden, false);
    assert.equal(holder.hasAttribute('inert'), false);
    assert.equal(topBar.hidden, false);
    assert.equal(topBar.hasAttribute('inert'), false);
    assert.equal(station.hidden, false);
    assert.equal(station.hasAttribute('inert'), false);

    station.querySelector('[data-info-id="test-preset"] .tle-info-title-action').click();
    assert.equal(presetOpened, 1, 'Information Station native jump remains available beside the Organizer drawer');

    assert.equal(workspace.close(), true);
    assert.equal(organizerDrawer.querySelector(':scope > .drawer-toggle').getAttribute('aria-expanded'), 'false');
    assert.equal(holder.hidden, false);
    assert.equal(holder.hasAttribute('inert'), false);
    assert.equal(holder.getAttribute('aria-hidden'), null);
    assert.equal(topBar.hidden, false);
    assert.equal(topBar.hasAttribute('inert'), false);
    assert.equal(station.hidden, false);
    assert.equal(station.hasAttribute('inert'), false);
    assert.equal(win.document.body.dataset.tleV3Nav, 'info');
    assert.equal(surfaces.getState().ownerId, null, 'exclusive surface lease must be released');
    assert.equal(surfaces.getState().suspended.includes('information-station'), false);

    information.activate('test-preset');
    assert.equal(presetOpened, 2);
    presetOpened = 0;
    const restoredJump = station.querySelector('[data-info-id=\"test-preset\"] .tle-info-title-action');
    assert.ok(restoredJump?.isConnected);
    assert.equal(restoredJump.disabled, false);
    restoredJump.click();
    assert.equal(presetOpened, 1, 'Information Station native jump remains available after Organizer closes');
  } finally {
    await core.destroy();
    dom.window.close();
  }
});
