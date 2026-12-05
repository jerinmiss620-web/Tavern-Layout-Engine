import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createNavigationModule } from '../../../runtime/features/navigation/index.js';
import { createInformationStationModule } from '../../../runtime/features/information-station/index.js';

test('information station is independent, reads Core providers and activates only its registered route', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div><div id="top-settings-holder"></div>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document,
    hostAdapter: {
      hostWindow: win,
      hostDocument: win.document,
      // This test covers Information Station providers and routing, not chat events.
      subscribe() { return () => {}; },
    },
    version: '0.3.377',
  });
  let navigation;
  let info;
  let opened = 0;

  core.register({
    id: 'navigation', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'settings:read', 'settings:write'],
    init: createNavigationModule,
  });
  core.register({
    id: 'information-station', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:host', 'service:ui-info', 'service:ui-navigation', 'service:ui-surface'],
    init: createInformationStationModule,
  });
  core.register({
    id: 'status-provider', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:ui-info', 'service:ui-router', 'service:ui-navigation'],
    init(context) {
      navigation = context.services.get('ui-navigation');
      info = context.services.get('ui-info');
      const router = context.services.get('ui-router');
      const unregisterRoute = router.register('preset-manager', () => { opened++; });
      const unregisterPreset = info.register({
        id: 'preset', label: '当前预设', order: 10,
        read: () => 'Dreamy Sweets', routeId: 'preset-manager',
      });
      context.onDispose(unregisterPreset);
      context.onDispose(unregisterRoute);
    },
  });

  const results = await core.startAll();
  assert.equal(results.every(result => result.status === 'fulfilled'), true);
  const station = win.document.querySelector('.tle-v3-sidebar-info');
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
  assert.equal(win.document.querySelector('.tle-v3-sidebar-info'), null);
  assert.equal(win.document.getElementById('tle-v3-information-station-style'), null);
  await core.destroy();
  dom.window.close();
});
