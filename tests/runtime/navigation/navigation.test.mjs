import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createNavigationModule } from '../../../runtime/features/navigation/index.js';
import { createInformationStationModule } from '../../../runtime/features/information-station/index.js';

function makeHost() {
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
  win.fetch = async () => ({ ok: true });
  win.SillyTavern = { getContext: () => ({ getRequestHeaders: () => ({}) }) };
  return { dom, hostAdapter: { hostWindow: win, hostDocument: win.document } };
}

test('navigation package restyles native Tavern drawers, adds Core routes and restores host DOM on stop', async () => {
  const h = makeHost();
  const core = createTLECoreRuntime({
    hostWindow: h.dom.window,
    hostDocument: h.dom.window.document,
    hostAdapter: h.hostAdapter,
    version: '0.1.0',
  });
  let navigation;
  let opened = 0;
  core.register({
    id: 'navigation', version: '1.0.0', apiVersion: 3,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'settings:read', 'settings:write'],
    init: createNavigationModule,
  });
  core.register({
    id: 'contributor', version: '1.0.0', apiVersion: 3,
    permissions: ['service:ui-navigation', 'service:ui-router'],
    init(context) {
      navigation = context.services.get('ui-navigation');
      const router = context.services.get('ui-router');
      const unregisterRoute = router.register('organizer', () => { opened++; });
      const unregisterItem = navigation.register({
        id: 'organizer', label: '整理侠', icon: 'fa-solid fa-layer-group', routeId: 'organizer', order: 100,
      });
      context.onDispose(unregisterItem);
      context.onDispose(unregisterRoute);
    },
  });

  const results = await core.startAll();
  assert.equal(results.every(result => result.status === 'fulfilled'), true);
  const body = h.dom.window.document.body;
  const holder = h.dom.window.document.getElementById('top-settings-holder');
  assert.equal(body.dataset.tleV3Nav, 'icons');
  assert.ok(h.dom.window.document.getElementById('tle-v3-navigation-style'));
  assert.ok(holder.querySelector(':scope > .drawer > .tle-v3-drawer-label'));
  const item = holder.querySelector('[data-nav-id="organizer"]');
  assert.ok(item);
  item.click();
  assert.equal(opened, 1);

  navigation.setMode('labels');
  assert.equal(body.dataset.tleV3Nav, 'labels');
  navigation.setMode('info');
  assert.equal(body.dataset.tleV3Nav, 'info');

  await core.stop('navigation');
  assert.equal(body.hasAttribute('data-tle-v3-nav'), false);
  assert.equal(h.dom.window.document.getElementById('tle-v3-navigation-style'), null);
  assert.equal(holder.querySelector('.tle-v3-nav-items'), null);
  assert.equal(holder.querySelector('.tle-v3-drawer-label'), null);
  await core.destroy();
  h.dom.window.close();
});

test('information station is independent, reads Core providers and activates only its registered route', async () => {
  const h = makeHost();
  const core = createTLECoreRuntime({
    hostWindow: h.dom.window,
    hostDocument: h.dom.window.document,
    hostAdapter: h.hostAdapter,
    version: '0.1.0',
  });
  let navigation;
  let info;
  let unregisterPreset;
  let opened = 0;

  core.register({
    id: 'navigation', version: '1.0.0', apiVersion: 3,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'settings:read', 'settings:write'],
    init: createNavigationModule,
  });
  core.register({
    id: 'information-station', version: '1.0.0', apiVersion: 3,
    permissions: ['service:host', 'service:ui-info', 'service:ui-navigation', 'service:ui-surface'],
    init: createInformationStationModule,
  });
  core.register({
    id: 'status-provider', version: '1.0.0', apiVersion: 3,
    permissions: ['service:ui-info', 'service:ui-router', 'service:ui-navigation'],
    init(context) {
      navigation = context.services.get('ui-navigation');
      info = context.services.get('ui-info');
      const router = context.services.get('ui-router');
      const unregisterRoute = router.register('preset-manager', () => { opened++; });
      unregisterPreset = info.register({
        id: 'preset', label: '当前预设', order: 10,
        read: () => 'Dreamy Sweets',
        routeId: 'preset-manager',
      });
      context.onDispose(unregisterPreset);
      context.onDispose(unregisterRoute);
    },
  });

  const results = await core.startAll();
  assert.equal(results.every(result => result.status === 'fulfilled'), true);
  const station = h.dom.window.document.querySelector('.tle-v3-sidebar-info');
  assert.ok(station);
  assert.equal(station.hidden, true);
  navigation.setMode('info');
  assert.equal(station.hidden, false);
  assert.equal(station.querySelector('.tle-v3-info-title').textContent, '当前预设');
  assert.equal(station.querySelector('.tle-v3-info-value').textContent, 'Dreamy Sweets');
  station.querySelector('.tle-v3-info-jump').click();
  assert.equal(opened, 1);

  navigation.setMode('icons');
  assert.equal(station.hidden, true);
  await core.stop('information-station');
  assert.equal(h.dom.window.document.querySelector('.tle-v3-sidebar-info'), null);
  assert.equal(h.dom.window.document.getElementById('tle-v3-information-station-style'), null);
  await core.destroy();
  h.dom.window.close();
});
