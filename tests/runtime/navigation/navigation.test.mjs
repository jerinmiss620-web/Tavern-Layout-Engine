import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createNavigationModule } from '../../../runtime/features/navigation/index.js';

test('navigation package restyles native Tavern drawers, adds Core routes and restores host DOM on stop', async () => {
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
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document,
    hostAdapter: {
      hostWindow: win,
      hostDocument: win.document,
      // This test covers navigation DOM ownership, not chat lifecycle delivery.
      subscribe() { return () => {}; },
    },
    version: '0.3.377',
  });
  let navigation;
  let opened = 0;
  core.register({
    id: 'navigation', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'settings:read', 'settings:write'],
    init: createNavigationModule,
  });
  core.register({
    id: 'contributor', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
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
  const body = win.document.body;
  const holder = win.document.getElementById('top-settings-holder');
  assert.equal(body.dataset.tleV3Nav, 'icons');
  assert.ok(win.document.getElementById('tle-v3-navigation-style'));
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
  assert.equal(win.document.getElementById('tle-v3-navigation-style'), null);
  assert.equal(holder.querySelector('.tle-v3-nav-items'), null);
  assert.equal(holder.querySelector('.tle-v3-drawer-label'), null);
  await core.destroy();
  dom.window.close();
});
