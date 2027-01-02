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
    const station = win.document.querySelector('.tle-sidebar-info');
    const infoJump = station?.querySelector('[data-info-id="test-status"] .tle-info-title-action');
    assert.ok(holder.querySelector('[data-nav-id="organizer"]'));
    assert.ok(station);
    assert.ok(infoJump);
    assert.equal(station.hidden, false);
    assert.equal(station.querySelector('.tle-info-value').textContent, '正常');

    const workspaceStyle = win.document.getElementById('tle-v3-organizer-style')?.textContent || '';
    assert.doesNotMatch(workspaceStyle, /#tle-organizer-panel\.drawer-content(?:\.openDrawer)?\s*\{[^}]*position:\s*fixed/s,
      'Organizer positioning must come from the native Drawer contract');
    assert.doesNotMatch(workspaceStyle, /#tle-organizer-panel\.drawer-content(?:\.openDrawer)?\s*\{[^}]*width:\s*var\(--tle-drawer-width/s,
      'Organizer must not override the native Drawer width');
    assert.match(workspaceStyle, /#tle-organizer-panel\.drawer-content\.openDrawer\s*\{[\s\S]*?display:\s*flex\s*!important;[\s\S]*?flex-direction:\s*column;[\s\S]*?gap:\s*8px/);
    assert.doesNotMatch(workspaceStyle, /#tle-organizer-panel\s*\{\s*display:\s*flex\s*!important;/,
      'Organizer must not force the drawer visible while its native closedDrawer state is active.');
    assert.match(workspaceStyle, /#tle-organizer-panel\.drawer-content\s*>\s*\.tle-search-heading/,
      'Organizer heading layout remains scoped to the native drawer-content surface.');
    assert.match(workspaceStyle, /#tle-organizer-panel\.drawer-content\s*>\s*\.tle-organizer-resources/,
      'Organizer resource workspace remains scoped to the native drawer-content surface.');
    const engineStyle = win.document.getElementById('tle-engine-panel-style')?.textContent || '';
    const navigationStyle = win.document.getElementById('tle-v3-navigation-style')?.textContent || '';
    assert.ok(engineStyle.includes('body[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {'),
      'Engine Hub keeps its original Core-owned drawer positioning rule');
    assert.match(navigationStyle, /\[id\^=["']tle-["']\]\s*\.menu_button,[\s\S]*?\.tle-sidebar-info \.menu_button,[\s\S]*?white-space:\s*nowrap;/,
      'all TLE menu-button labels stay on one line without constraining parent layout');
    assert.doesNotMatch(workspaceStyle, /#tle-organizer-panel\.drawer-content:not\(\.openDrawer\)/,
      'Organizer must not keep a closed-only animation workaround');
    assert.match(navigationStyle, /\[id\^=["']tle-["']\]\s*\.menu_button,[\s\S]*?white-space:\s*nowrap;/,
      'Organizer menu-button text receives the shared TLE no-wrap rule');
    assert.equal(workspaceStyle.includes('#tle-organizer-panel button {\n  white-space: nowrap !important;'), false,
      'Organizer must not apply no-wrap to every button indiscriminately');
    assert.equal(workspaceStyle.includes('#tle-organizer-panel :is(\n  .tle-search-heading-tools'), false,
      'menu-button text wrapping must not override Organizer flex/grid layout');
    assert.match(workspaceStyle, /\.tle-quick-manager \.tle-quick-heading\s*\{\s*display:\s*flex;\s*flex:\s*0 0 auto;\s*flex-wrap:\s*wrap;/,
      'Organizer title and action controls can wrap at narrow widths');
    // Only the atomic resource capsule group may be non-wrapping. The
    // enclosing title row and all other Organizer flex containers still wrap.
    const badgeGroupRule = workspaceStyle.match(/#tle-organizer-panel \.tle-resource-badge-group\s*\{[^}]*flex-wrap:\s*nowrap;[^}]*\}/);
    assert.ok(badgeGroupRule, 'the compact resource capsule group remains atomic');
    assert.doesNotMatch(workspaceStyle.replace(badgeGroupRule[0], ''), /flex-wrap:\s*nowrap/,
      'Organizer must not force any other parent flex container to remain on one row');
    assert.match(workspaceStyle, /\.tle-quick-manager \.tle-quick-group-heading\s*\{[\s\S]*?flex-wrap:\s*wrap;/,
      'group title and group actions may wrap naturally when the available width is limited');
    assert.doesNotMatch(workspaceStyle, /::-webkit-scrollbar|scrollbar-(?:width|color)/,
      'Organizer leaves scrollbar appearance to the active Tavern UI theme');
    assert.match(workspaceStyle, /\.tle-quick-manager \.tle-quick-category-row \.tle-quick-tabs\s*\{[\s\S]*?display:\s*flex;[\s\S]*?flex-wrap:\s*wrap;/,
      'resource categories form a wrapping top navigation row without a forced horizontal scroller');
    assert.match(workspaceStyle, /\.tle-quick-manager \.tle-quick-tabs\s*\{\s*flex-wrap:\s*wrap;\s*overflow-x:\s*hidden;/,
      'resource category tabs do not force a no-wrap horizontal scroller');
    assert.match(workspaceStyle, /\.tle-quick-manager \.tle-quick-group-bar\s*\{\s*display:\s*flex;\s*flex:\s*0 0 auto;\s*flex-wrap:\s*wrap;/,
      'Organizer group controls wrap naturally instead of forcing horizontal scrolling');
    assert.ok(workspaceStyle.includes('.tle-quick-manager .tle-quick-heading'),
      'Stable Organizer manager heading styling must be restored');
    assert.ok(workspaceStyle.includes('.tle-quick-manager .tle-quick-group-bar'),
      'Stable Organizer group-bar layout must be restored');
    assert.ok(workspaceStyle.includes('@media (max-width: 700px)'),
      'Stable Organizer mobile layout rules must be retained');

    assert.match(workspaceStyle, /grid-template-columns:\s*minmax\(280px,\s*300px\)\s+minmax\(0,\s*1fr\)/,
      'PC Organizer uses a group sidebar and a wide resource pane');
    const mobileResourceLayout = workspaceStyle.slice(
      workspaceStyle.indexOf('@media (max-width: 1000px)'),
      workspaceStyle.indexOf('@media (max-width: 390px)'),
    );
    assert.match(mobileResourceLayout, /\.tle-quick-category-row \.tle-quick-tabs\s*\{[^}]*grid-auto-flow:\s*column;[^}]*overflow-x:\s*auto;/,
      'compact resource categories use one horizontally scrollable grid row');
    assert.match(mobileResourceLayout, /\.tle-directory-popup \.tle-quick-filter-bar\s*\{[^}]*flex-direction:\s*column;[^}]*overflow-y:\s*auto;/,
      'mobile directory results use a vertical dropdown');
    assert.match(workspaceStyle, /\.tle-quick-toolbar\s*\{[^}]*grid-template-areas:\s*"actions search selection";/,
      'resource toolbar uses one grid row on all devices while the outer workspace remains flexible');
    assert.match(mobileResourceLayout, /\.tle-quick-manager \.tle-organizer-workspace\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/,
      'mobile layout stacks the group directory above the resource list');
    assert.match(mobileResourceLayout, /\.tle-quick-manager \.tle-organizer-group-pane\s*\{[^}]*border-bottom:\s*1px solid var\(--SmartThemeBorderColor\)/,
      'mobile group directory is separated from the resource list with the active Tavern theme border');
    assert.doesNotMatch(mobileResourceLayout, /\.tle-organizer-pane-title\s*\{[^}]*display:\s*none;/,
      'mobile group title remains visible beside group actions');
    assert.match(workspaceStyle, /\.tle-quick-manager \.tle-quick-group-heading\s*\{\s*display:\s*flex;/,
      'group title and actions share one responsive heading row');
    assert.match(mobileResourceLayout, /\.tle-quick-manager \.tle-organizer-resource-pane\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-height:\s*0;/,
      'mobile resource pane owns the remaining list height');
    assert.doesNotMatch(workspaceStyle, /#[0-9a-f]{3,8}\b|\brgba?\(/i,
      'Organizer does not inject literal colors outside the Tavern theme palette');

    navigation.activate('organizer');
    const panel = win.document.getElementById('tle-organizer-panel');
    assert.ok(panel);
    assert.equal(panel.hidden, false);
    const organizerDrawerStyle = win.getComputedStyle(panel);
    assert.equal(organizerDrawerStyle.getPropertyValue('transition'), 'none',
      'Organizer must override Tavern native drawer transitions while open');
    assert.equal(organizerDrawerStyle.getPropertyValue('transform'), 'none',
      'Organizer must stay at its final position instead of inheriting Tavern slide transforms');
    assert.equal(organizerDrawerStyle.getPropertyValue('animation'), 'none',
      'Organizer must not inherit Tavern drawer slide animations');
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

    organizerToggle.click();
    assert.equal(panel.hidden, true, 'the native Organizer Drawer toggle closes the workspace');
    const closedOrganizerDrawerStyle = win.getComputedStyle(panel);
    assert.equal(closedOrganizerDrawerStyle.getPropertyValue('transition'), 'none',
      'Organizer must override Tavern native drawer transitions while closed');
    assert.equal(closedOrganizerDrawerStyle.getPropertyValue('transform'), 'none',
      'Organizer must stay at its final position while closed');
    assert.equal(closedOrganizerDrawerStyle.getPropertyValue('animation'), 'none',
      'Organizer must not retain a Tavern drawer slide animation while closed');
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

    // Regression: Navigation hot replacement used to delete the Organizer
    // Drawer with its child, leaving a live route pointing at detached DOM.
    Object.defineProperty(win, 'innerWidth', { value: 390, configurable: true });
    core.getModuleAPI('navigation').setOverlayOpen(true);
    const oldDrawer = panel.parentElement;
    const organizerAPI = core.getModuleAPI('organizer');
    await core.stop('navigation');
    assert.equal(panel.isConnected, false, 'old Navigation owner is removed');
    await core.start('navigation');
    const newToggle = holder.querySelector('#tle-organizer-entry > .drawer-toggle');
    assert.ok(newToggle);
    assert.notEqual(newToggle.parentElement, oldDrawer);
    // Click without waiting for an observer/frame. The route must rebind too.
    newToggle.click();
    assert.equal(panel.isConnected, true, 'Organizer must reattach the original panel after Navigation replacement');
    assert.equal(panel.parentElement, newToggle.parentElement);
    assert.equal(panel.hidden, false);
    assert.equal(organizerAPI.isOpen, true);
    assert.equal(newToggle.getAttribute('aria-expanded'), 'true');
    assert.equal(core.getModuleAPI('organizer'), organizerAPI, 'Organizer itself is not restarted');
    newToggle.click();
    assert.equal(panel.hidden, true);
    newToggle.click();
    assert.equal(panel.hidden, false, 'repeated mobile open works');
    // Replacing Navigation while Organizer is open must release its stale lease
    // and restore a fresh route rather than trapping the next click as a close.
    await core.stop('navigation');
    await core.start('navigation');
    const latestToggle = holder.querySelector('#tle-organizer-entry > .drawer-toggle');
    latestToggle.click();
    assert.equal(panel.parentElement, latestToggle.parentElement);
    assert.equal(panel.hidden, false);
    assert.equal(latestToggle.getAttribute('aria-expanded'), 'true');
    latestToggle.click();
    assert.equal(panel.hidden, true);
    assert.equal(organizerAPI.isOpen, false);
    assert.equal(win.document.querySelectorAll('#tle-organizer-panel').length, 1);
    assert.equal(win.document.querySelectorAll('#tle-organizer-entry').length, 1);
  } finally {
    await core.destroy();
    assert.equal(win.document.getElementById('tle-v3-navigation-style'), null);
    assert.equal(win.document.getElementById('tle-information-station-style'), null);
    assert.equal(win.document.getElementById('tle-v3-organizer-style'), null);
    dom.window.close();
  }
});
