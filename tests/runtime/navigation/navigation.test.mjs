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
  Object.defineProperty(win, 'innerWidth', { value: 390, configurable: true });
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
  const header = holder.querySelector('.tle-v3-workspace-header');
  assert.ok(header);
  assert.ok(header.querySelector('[aria-label="全局搜索"]'));
  assert.ok(header.querySelector('[aria-label="停靠侧边导航"]'));
  const hamburger = header.querySelector('[aria-label="收起侧边导航"]');
  assert.ok(hamburger, 'the mobile hamburger is restored in the rail header');
  assert.ok(holder.querySelector('[data-nav-id="engine-hub"]'), 'Core registers the dedicated TLE Engine Hub entry');
  assert.ok(holder.querySelector(':scope > .drawer > .tle-v3-drawer-label'));
  const item = holder.querySelector('[data-nav-id="organizer"]');
  assert.ok(item);
  item.click();
  assert.equal(opened, 1);

  const searchButton = header.querySelector('[aria-label="全局搜索"]');
  searchButton.click();
  const searchOverlay = win.document.getElementById('tle-v3-global-search-overlay');
  assert.equal(searchOverlay.hidden, false);
  const searchInput = searchOverlay.querySelector('input');
  searchInput.value = '整理侠';
  searchInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 0));
  const searchResult = searchOverlay.querySelector('.tle-v3-command-result');
  assert.ok(searchResult);
  searchResult.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(opened, 2, 'global search activates the matching Core navigation route');

  const dockButton = header.querySelector('[aria-label="停靠侧边导航"]');
  dockButton.click();
  assert.equal(body.dataset.tleV3Docked, 'true');
  dockButton.click();
  assert.equal(body.dataset.tleV3Docked, 'false');
  const currentHamburger = holder.querySelector('.tle-v3-workspace-header [aria-label="收起侧边导航"]');
  currentHamburger.click();
  assert.equal(body.dataset.tleV3Overlay, 'closed');
  const floatingHamburger = body.querySelector('.tle-v3-floating-hamburger');
  assert.ok(floatingHamburger);
  floatingHamburger.click();
  assert.equal(body.dataset.tleV3Overlay, 'open');

  navigation.setMode('labels');
  assert.equal(body.dataset.tleV3Nav, 'labels');
  navigation.setMode('info');
  assert.equal(body.dataset.tleV3Nav, 'info');

  await core.stop('navigation');
  assert.equal(body.hasAttribute('data-tle-v3-nav'), false);
  assert.equal(win.document.getElementById('tle-v3-navigation-style'), null);
  assert.equal(holder.querySelector('.tle-v3-nav-items'), null);
  assert.equal(holder.querySelector('.tle-v3-drawer-label'), null);
  assert.equal(holder.querySelector('.tle-v3-workspace-header'), null);
  assert.equal(win.document.getElementById('tle-v3-global-search-overlay'), null);
  assert.equal(win.document.getElementById('tle-v3-persona-picker-overlay'), null);
  assert.equal(body.hasAttribute('data-tle-v3-overlay'), false);
  assert.equal(body.hasAttribute('data-tle-v3-docked'), false);
  await core.destroy();
  assert.equal(core.enginePanel.element.isConnected, false);
  dom.window.close();
});
