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
  win.localStorage.setItem('tle.navigationMode', 'labels');
  const context = {
    name1: 'Katherine',
    characterId: 0,
    groupId: null,
    characters: [{ avatar: 'alice.png', name: 'Alice', tags: ['comfort'] }],
    groups: [],
    powerUserSettings: {
      personas: { 'persona-a.png': 'User A', 'persona-b.png': 'User B' },
      persona_descriptions: { 'persona-a.png': { title: 'Primary', description: 'Main identity' } },
    },
    extensionSettings: { regex: [{ id: 'global-1', scriptName: 'Global Rule' }] },
  };
  let activePersona = 'persona-a.png';
  const hostAdapter = {
    hostWindow: win,
    hostDocument: win.document,
    getContext: () => context,
    getRequestHeaders: () => ({}),
    importHostModule: async path => {
      if (path === '/scripts/personas.js') return {
        get user_avatar() { return activePersona; },
        async setUserAvatar(avatar) {
          activePersona = avatar;
          context.name1 = context.powerUserSettings.personas[avatar] || 'User';
        },
      };
      if (path === '/scripts/power-user.js') return { power_user: context.powerUserSettings };
      if (path === '/script.js') return {
        isGenerating: () => false,
        async selectCharacterById(index) { context.characterId = index; },
        setActiveCharacter() {},
        setActiveGroup() {},
        saveSettingsDebounced() {},
      };
      if (path === '/scripts/group-chats.js') return {
        async openGroupById(id) { context.groupId = id; },
      };
      throw new Error('Unexpected host module: ' + path);
    },
    subscribe() { return () => {}; },
  };
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document,
    hostAdapter,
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
  assert.equal(body.dataset.tleV3Nav, 'labels', 'the saved legacy navigation mode is migrated');
  assert.ok(win.document.getElementById('tle-v3-navigation-style'));
  const navigationStyle = win.document.getElementById('tle-v3-navigation-style').textContent;
  assert.ok(navigationStyle.includes('body[data-tle-v3-nav="labels"] {'),
    'labels mode must have its own rail-width rule');
  assert.ok(navigationStyle.includes('--tle-v3-rail-width: min(var(--layout-nav-label-width, 184px), calc(100vw - 16px));'),
    'labels mode must widen the fixed rail enough to render readable text');
  assert.ok(navigationStyle.includes('body[data-tle-v3-nav="info"] {'),
    'information mode must have its own rail-width rule');
  assert.ok(navigationStyle.includes('--tle-v3-rail-width: min(var(--layout-nav-info-width, 232px), calc(100vw - 16px));'),
    'information mode must allocate width for labels and values');
  const header = holder.querySelector('.tle-v3-workspace-header');
  assert.ok(header);
  assert.match(header.querySelector('.tle-v3-header-greeting-label').textContent, /Hello, Katherine/);
  assert.ok(header.querySelector('[aria-label="全局搜索"]'));
  assert.ok(header.querySelector('[aria-label="停靠侧边导航栏"]'));
  const hamburger = header.querySelector('[aria-label="收起导航"]');
  assert.ok(hamburger, 'the mobile hamburger is restored in the rail header');

  const greeting = header.querySelector('.tle-v3-header-greeting');
  greeting.click();
  const personaOverlay = win.document.getElementById('tle-v3-persona-picker-overlay');
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(personaOverlay.hidden, false);
  const personaChoice = [...personaOverlay.querySelectorAll('.tle-v3-command-result')]
    .find(button => button.textContent.includes('User B'));
  assert.ok(personaChoice, 'the quick User identity picker lists saved personas');
  personaChoice.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(activePersona, 'persona-b.png');
  assert.equal(context.name1, 'User B');
  assert.match(header.querySelector('.tle-v3-header-greeting-label').textContent, /Hello, User B/);
  assert.equal(personaOverlay.hidden, true);

  const engineHubItem = holder.querySelector('[data-nav-id="engine-hub"]');
  assert.ok(engineHubItem, 'Core registers the dedicated TLE Engine Hub entry');
  const navigationApi = core.getModuleAPI('navigation');
  assert.ok(navigationApi, 'Core-owned Navigation API is available to Engine Hub controls');
  assert.equal(navigationApi.getStatus().railWidth, 220);
  navigationApi.setRailWidth(300);
  assert.equal(win.document.body.style.getPropertyValue('--layout-nav-info-width'), '300px');
  navigationApi.setGlobalSearchEnabled(false);
  assert.equal(holder.querySelector('[data-nav-id="organizer"]'), null, 'global-search setting hides Organizer entry');
  assert.equal(header.querySelector('[aria-label="全局搜索"]').hidden, true);
  navigationApi.setGlobalSearchEnabled(true);
  assert.ok(holder.querySelector('[data-nav-id="organizer"]'));
  navigationApi.setPcHamburgerEnabled(true);
  assert.equal(header.querySelector('[aria-label="收起导航"]').hidden, false);
  navigationApi.setPcHamburgerEnabled(false);
  navigationApi.setOverlayOpen(false);
  assert.equal(body.dataset.tleV3Overlay, 'closed', 'Core can close the navigation overlay for return-to-chat');
  navigationApi.setEdgeSwipeEnabled(true);
  assert.equal(navigationApi.getStatus().edgeSwipeEnabled, true);
  navigationApi.setEdgeSwipeEnabled(false);
  navigationApi.setRailWidth(220);
  assert.equal(engineHubItem.parentElement.dataset.placement, 'after-info');
  const engineBrand = engineHubItem.querySelector('.tle-engine-mark svg');
  assert.ok(engineBrand, 'the proprietary TLE flower SVG brand mark is restored');
  assert.equal(engineBrand.getAttribute('viewBox'), '0 0 64 64');
  assert.equal(engineBrand.querySelectorAll('path').length, 4);
  engineHubItem.click();
  assert.equal(core.enginePanel.isOpen, true, 'the Engine Hub navigation entry opens its dedicated panel');
  core.enginePanel.close();
  assert.ok(holder.querySelector(':scope > .drawer > .tle-v3-drawer-label'));
  const item = holder.querySelector('[data-nav-id="organizer"]');
  assert.ok(item);
  assert.equal(item.parentElement.dataset.placement, 'before-info');
  assert.equal(item.title, '整理侠', 'full navigation label remains available when visual text is truncated');
  const nativeLabel = holder.querySelector(':scope > .drawer > .tle-v3-drawer-label');
  assert.equal(nativeLabel.title, '用户设置', 'native drawer labels retain their full accessible title');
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

  searchButton.click();
  const regexOverlay = win.document.getElementById('tle-v3-global-search-overlay');
  await new Promise(resolve => win.setTimeout(resolve, 0));
  const regexInput = regexOverlay.querySelector('input');
  regexInput.value = 'Global Rule';
  regexInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.match(regexOverlay.textContent, /Global Rule/, 'global search indexes hidden regex rules from the safe context snapshot');
  regexOverlay.querySelector('.tle-v3-command-header button')?.click();

  const dockButton = header.querySelector('[aria-label="停靠侧边导航栏"]');
  dockButton.click();
  assert.equal(body.dataset.tleV3Docked, 'true');
  dockButton.click();
  assert.equal(body.dataset.tleV3Docked, 'false');
  const floatingHamburger = body.querySelector('.tle-v3-floating-hamburger[aria-label="展开导航"]');
  assert.ok(floatingHamburger, 'collapsed mobile navigation moves its hamburger into the floating layer');
  assert.equal(body.dataset.tleV3Overlay, 'closed');
  floatingHamburger.click();
  assert.equal(body.dataset.tleV3Overlay, 'open');
  assert.ok(holder.querySelector('.tle-v3-workspace-header [aria-label="收起导航"]'),
    'opening mobile navigation returns the hamburger to the workspace header');

  navigation.setMode('labels');
  assert.equal(body.dataset.tleV3Nav, 'labels');
  navigation.setMode('info');
  assert.equal(body.dataset.tleV3Nav, 'info');

  await core.stop('navigation');
  assert.equal(body.hasAttribute('data-tle-v3-nav'), false);
  assert.equal(win.document.getElementById('tle-v3-navigation-style'), null);
  assert.equal(holder.querySelector('.tle-v3-nav-items'), null);
  assert.equal(holder.querySelectorAll('.tle-v3-nav-items').length, 0);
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
