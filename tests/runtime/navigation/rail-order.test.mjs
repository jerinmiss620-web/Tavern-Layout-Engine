import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createNavigationModule } from '../../../runtime/features/navigation/index.js';
import { createInformationStationModule } from '../../../runtime/features/information-station/index.js';
import { createOrganizerWorkspace } from '../../../runtime/features/organizer/index.js';

const DEFINITIONS = {
  navigation: {
    id: 'navigation', version: '1.0.11', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'settings:read', 'settings:write'],
    init: createNavigationModule,
  },
  'information-station': {
    id: 'information-station', version: '1.0.7', apiVersion: 3, enabledByDefault: true,
    permissions: [
      'service:host', 'service:ui-info', 'service:ui-navigation',
      'service:ui-router', 'service:native-navigation', 'service:ui-surface',
      'service:resource-catalog', 'service:quick-ui', 'settings:read', 'settings:write',
    ],
    init: createInformationStationModule,
  },
  organizer: {
    id: 'organizer', version: '1.0.11', apiVersion: 3, enabledByDefault: true,
    permissions: [
      'service:host', 'service:ui-router', 'service:ui-surface', 'service:ui-navigation',
      'service:resource-management', 'service:resource-catalog',
    ],
    init(context) {
      const host = context.services.get('host');
      const element = host.hostDocument.createElement('section');
      element.hidden = true;
      const workspace = createOrganizerWorkspace({
        hostDocument: host.hostDocument,
        surfaceCoordinator: context.services.get('ui-surface'),
        router: context.services.get('ui-router'),
        navigationRegistry: context.services.get('ui-navigation'),
        element,
      });
      return workspace.dispose;
    },
  },
};

for (const order of [
  ['navigation', 'information-station', 'organizer'],
  ['information-station', 'navigation', 'organizer'],
]) {
  test('rail keeps Organizer -> Information Station -> TLE Engine Hub order when packages register as ' + order.join(' then '), async () => {
    const dom = new JSDOM(`<!doctype html><html><head></head><body>
      <div id="top-bar"></div>
      <div id="top-settings-holder">
        <div class="drawer">
          <button class="drawer-toggle" title="用户设置"></button>
          <div class="drawer-content" id="user-settings-block"></div>
        </div>
      </div>
      <select id="settings_preset_openai"><option value="preset" selected>Test preset</option></select>
      <select id="themes"><option value="theme" selected>Test theme</option></select>
      <select id="world_info"><option value="world" selected>Test world</option></select>
    </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
    const win = dom.window;
    const hostContext = {
      name1: 'User', characterId: 0, groupId: null,
      characters: [{ name: 'Alice', avatar: 'alice.png', data: { extensions: { world: 'Alice World' } } }],
      groups: [], powerUserSettings: { theme: 'Test theme' },
    };
    const hostAdapter = {
      hostWindow: win, hostDocument: win.document,
      getContext: () => hostContext,
      getRequestHeaders: () => ({}),
      subscribe: () => () => {},
    };
    const core = createTLECoreRuntime({
      hostWindow: win, hostDocument: win.document, hostAdapter, version: '0.3.405',
    });
    for (const id of order) core.register(DEFINITIONS[id]);
    try {
      const results = await core.startAll();
      assert.equal(results.every(result => result.status === 'fulfilled'), true, JSON.stringify(results));
      assert.ok(core.getModuleAPI('information-station')?.getSettings,
        'Information Station module API is available regardless of registration order');
      assert.ok(win.document.querySelector('.tle-v3-sidebar-info'),
        'Information Station mounts regardless of registration order');
      const holder = win.document.getElementById('top-settings-holder');
      const children = [...holder.children];
      const nativeDrawer = holder.querySelector(':scope > .drawer');
      const beforeInfo = holder.querySelector(':scope > .tle-v3-nav-items[data-placement="before-info"]');
      const station = holder.querySelector(':scope > .tle-v3-sidebar-info');
      const afterInfo = holder.querySelector(':scope > .tle-v3-nav-items[data-placement="after-info"]');
      assert.ok(nativeDrawer && beforeInfo && station && afterInfo);
      assert.ok(children.indexOf(beforeInfo) > children.indexOf(nativeDrawer));
      assert.equal(children.indexOf(station), children.indexOf(beforeInfo) + 1);
      assert.equal(children.indexOf(afterInfo), children.indexOf(station) + 1);
      assert.ok(beforeInfo.querySelector('[data-nav-id="organizer"]'));
      const engine = afterInfo.querySelector('[data-nav-id="engine-hub"]');
      assert.ok(engine);
      const mark = engine.querySelector('.tle-engine-mark svg');
      assert.ok(mark);
      assert.equal(mark.getAttribute('viewBox'), '0 0 64 64');
    } finally {
      await core.destroy();
      dom.window.close();
    }
  });
}
