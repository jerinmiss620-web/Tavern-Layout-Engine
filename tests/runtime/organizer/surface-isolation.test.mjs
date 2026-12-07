import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createSillyTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { definition as organizerDefinition } from '../../../runtime/features/organizer/entry.js';
import { definition as navigationDefinition } from '../../../runtime/features/navigation/entry.js';
import { definition as informationStationDefinition } from '../../../runtime/features/information-station/entry.js';

test('Organizer restores the original drawer layout while Navigation and Information Station remain active', async () => {
  const dom = new JSDOM(`<!doctype html><html><head>
    <style>
      .drawer-content { transition: transform 240ms ease !important; transform: translateX(-100%) !important; }
      .drawer-content.openDrawer { transform: translateX(0) !important; animation: tavern-drawer-slide 240ms ease both !important; }
      @keyframes tavern-drawer-slide { from { transform: translateX(-100%); } to { transform: translateX(0); } }
    </style>
  </head><body>
    <div id="top-bar"></div>
    <div id="top-settings-holder"></div>
    <select id="themes"><option value="Default">Default</option><option value="Cloudy">Cloudy</option></select>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  const account = new Map();
  const context = {
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'surface-test' }),
    accountStorage: {
      getItem(key) { return account.get(key) ?? null; },
      setItem(key, value) { account.set(key, String(value)); },
    },
    characters: [{ avatar: 'alice.png', name: 'Alice', chat: 'main', shallow: false }],
    characterId: 0,
    groupId: null,
    chat: [],
    chatId: 'main',
    chatMetadata: {},
    eventSource: { on() {}, off() {}, emit() {} },
    eventTypes: {},
  };
  win.SillyTavern = { getContext: () => context };
  win.fetch = async () => ({ ok: true, status: 200, async json() { return { images: [] }; } });
  win.confirm = () => true;

  const hostAdapter = createSillyTavernAdapter(win, win.document);
  const core = createTLECoreRuntime({
    hostWindow: win,
    hostDocument: win.document,
    hostAdapter,
    version: '0.3.380',
  });

  let navigation;
  let activated = 0;
  // Mirror runtime/packages.json: Navigation and Information Station own
  // their surfaces before Organizer mounts its native drawer-content child.
  core.register(navigationDefinition);
  core.register(informationStationDefinition);
  core.register(organizerDefinition);
  core.register({
    id: 'test.info.provider',
    version: '1.0.0',
    apiVersion: 3,
    enabledByDefault: true,
    permissions: ['service:ui-info', 'service:ui-navigation', 'service:ui-router'],
    init(moduleContext) {
      const info = moduleContext.services.get('ui-info');
      const router = moduleContext.services.get('ui-router');
      navigation = moduleContext.services.get('ui-navigation');
      const unregisterRoute = router.register('test-info-route', () => {
        activated++;
        return true;
      });
      const unregisterInfo = info.register({
        id: 'test-status',
        label: '测试状态',
        routeId: 'test-info-route',
        order: 1,
        read: () => '正常',
      });
      return () => {
        unregisterInfo();
        unregisterRoute();
      };
    },
  });

  try {
    const results = await core.startAll();
    assert.equal(results.every(result => result.status === 'fulfilled'), true, JSON.stringify(results));
    navigation.setMode('info');

    const holder = win.document.getElementById('top-settings-holder');
    const topBar = win.document.getElementById('top-bar');
    const station = win.document.querySelector('.tle-v3-sidebar-info');
    const infoJump = station?.querySelector('.tle-v3-info-jump');
    assert.ok(holder.querySelector('[data-nav-id="organizer"]'));
    assert.ok(station);
    assert.ok(infoJump);
    assert.equal(station.hidden, false);
    assert.equal(station.querySelector('.tle-v3-info-value').textContent, '正常');

    const workspaceStyle = win.document.getElementById('tle-v3-organizer-style')?.textContent || '';
    assert.doesNotMatch(workspaceStyle, /#tle-organizer-panel\.drawer-content(?:\.openDrawer)?\s*\{[^}]*position:\s*fixed/s,
      'Organizer positioning must come from the native Drawer contract');
    assert.doesNotMatch(workspaceStyle, /#tle-organizer-panel\.drawer-content(?:\.openDrawer)?\s*\{[^}]*width:\s*var\(--tle-drawer-width/s,
      'Organizer must not override the native Drawer width');
    assert.match(workspaceStyle, /#tle-organizer-panel\.drawer-content\.openDrawer\s*\{[\s\S]*?display:\s*flex\s*!important;[\s\S]*?flex-direction:\s*column;[\s\S]*?gap:\s*12px/);
    assert.doesNotMatch(workspaceStyle, /#tle-organizer-panel\s*\{\s*display:\s*flex\s*!important;/,
      'Organizer must not force the drawer visible while its native closedDrawer state is active.');
    assert.match(workspaceStyle, /#tle-organizer-panel\.drawer-content\s*>\s*\.tle-search-heading/,
      'Organizer heading layout remains scoped to the native drawer-content surface.');
    assert.match(workspaceStyle, /#tle-organizer-panel\.drawer-content\s*>\s*\.tle-organizer-resources/,
      'Organizer resource workspace remains scoped to the native drawer-content surface.');
    const engineStyle = win.document.getElementById('tle-v3-engine-panel-style')?.textContent || '';
    assert.ok(engineStyle.includes("[id^='tle-'].drawer-content {"),
      'Core installs one shared motion contract for every TLE-owned drawer');
    assert.doesNotMatch(workspaceStyle, /#tle-organizer-panel\.drawer-content:not\(\.openDrawer\)/,
      'Organizer must not keep a closed-only animation workaround');
    assert.ok(workspaceStyle.includes('#tle-organizer-panel .menu_button {\n  white-space: nowrap;'),
      'only Organizer menu-button text receives the no-wrap rule');
    assert.equal(workspaceStyle.includes('#tle-organizer-panel button {\n  white-space: nowrap !important;'), false,
      'Organizer must not apply no-wrap to every button indiscriminately');
    assert.equal(workspaceStyle.includes('#tle-organizer-panel :is(\n  .tle-search-heading-tools'), false,
      'menu-button text wrapping must not override Organizer flex/grid layout');
    assert.ok(workspaceStyle.includes('.tle-quick-manager .tle-quick-heading {\n  display: flex;\n  flex: 0 0 auto;\n  flex-wrap: nowrap;'),
      'the original Organizer heading layout must remain unchanged');
    assert.ok(workspaceStyle.includes('.tle-quick-manager .tle-quick-tabs {\n  flex-wrap: nowrap;\n  overflow-x: auto;'),
      'the original Organizer tabs scrolling behavior must remain unchanged');
    assert.ok(workspaceStyle.includes('.tle-quick-manager .tle-quick-group-bar {\n  flex: 0 0 auto;\n  flex-wrap: nowrap;'),
      'the original Organizer group-bar layout must remain unchanged');
    assert.ok(workspaceStyle.includes('.tle-quick-manager .tle-quick-heading'),
      'Stable Organizer manager heading styling must be restored');
    assert.ok(workspaceStyle.includes('.tle-quick-manager .tle-quick-group-bar'),
      'Stable Organizer group-bar layout must be restored');
    assert.ok(workspaceStyle.includes('@media (max-width: 700px)'),
      'Stable Organizer mobile layout rules must be retained');

    assert.match(workspaceStyle, /grid-template-columns:\s*minmax\(138px,\s*\.78fr\)\s+minmax\(168px,\s*\.92fr\)\s+minmax\(360px,\s*2\.3fr\)/);
    assert.match(workspaceStyle, /@media\s*\(max-width:\s*1000px\)[\s\S]*?grid-template-areas:/);
    assert.match(workspaceStyle, /grid-template-rows:\s*auto auto 38px 36px 34px 34px auto auto auto auto auto minmax\(0,\s*1fr\) auto/);
    assert.match(workspaceStyle, /grid-template-areas:[\s\S]*?"target actions"[\s\S]*?"grouphead grouphead"[\s\S]*?"manage manage"/,
      'mobile Organizer keeps the group-heading row separate from resource actions');
    assert.match(workspaceStyle, /\.tle-quick-group-heading\s*\{\s*grid-area:\s*grouphead;[\s\S]*?display:\s*flex;/,
      'mobile Organizer exposes the group heading and its create action');

    navigation.activate('organizer');
    const panel = win.document.getElementById('tle-organizer-panel');
    assert.ok(panel);
    assert.equal(panel.hidden, false);
    const organizerDrawerStyle = win.getComputedStyle(panel);
    assert.equal(organizerDrawerStyle.getPropertyValue('transition'), 'none',
      'Organizer must override Tavern native drawer transitions while open');
    assert.equal(organizerDrawerStyle.getPropertyValue('transform'), 'none',
      'Organizer must stay at its final position instead of inheriting Tavern slide transforms');
    const organizerToggle = holder.querySelector('#tle-organizer-entry > .drawer-toggle');
    assert.equal(organizerToggle.getAttribute('aria-expanded'), 'true');
    assert.ok(organizerToggle.querySelector('.drawer-icon').classList.contains('openIcon'));
    assert.equal(holder.hidden, false);
    assert.equal(topBar.hidden, false);
    assert.equal(station.hidden, false);
    assert.equal(holder.hasAttribute('inert'), false);
    assert.equal(station.hasAttribute('inert'), false);
    assert.equal(holder.style.getPropertyValue('display'), '');
    assert.equal(holder.style.getPropertyPriority('display'), '');

    const visibleClick = infoJump.dispatchEvent(new win.MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    }));
    assert.equal(visibleClick, true, 'Information Station remains actionable while the Organizer drawer is open.');
    assert.equal(activated, 1);

    panel.querySelector('[data-action="close"]').click();
    assert.equal(panel.hidden, true);
    const closedOrganizerDrawerStyle = win.getComputedStyle(panel);
    assert.equal(closedOrganizerDrawerStyle.getPropertyValue('transition'), 'none',
      'Organizer must override Tavern native drawer transitions while closed');
    assert.equal(closedOrganizerDrawerStyle.getPropertyValue('transform'), 'none',
      'Organizer must stay at its final position while closed');
    assert.equal(organizerToggle.getAttribute('aria-expanded'), 'false');
    assert.ok(organizerToggle.querySelector('.drawer-icon').classList.contains('closedIcon'));
    assert.equal(holder.hidden, false);
    assert.equal(topBar.hidden, false);
    assert.equal(station.hidden, false);
    assert.equal(holder.style.getPropertyValue('display'), '');
    assert.equal(holder.style.getPropertyPriority('display'), '');

    const restoredClick = infoJump.dispatchEvent(new win.MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    }));
    assert.equal(restoredClick, true);
    assert.equal(activated, 2);
  } finally {
    await core.destroy();
    assert.equal(win.document.getElementById('tle-v3-navigation-style'), null);
    assert.equal(win.document.getElementById('tle-v3-information-station-style'), null);
    assert.equal(win.document.getElementById('tle-v3-organizer-style'), null);
    dom.window.close();
  }
});
