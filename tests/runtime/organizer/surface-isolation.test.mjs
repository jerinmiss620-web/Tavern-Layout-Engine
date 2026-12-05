import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createSillyTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { definition as organizerDefinition } from '../../../runtime/features/organizer/entry.js';
import { definition as navigationDefinition } from '../../../runtime/features/navigation/entry.js';
import { definition as informationStationDefinition } from '../../../runtime/features/information-station/entry.js';

test('Organizer exclusive surface suspends Navigation and Information Station, blocks hidden actions, then restores both', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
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
  core.register(organizerDefinition);
  core.register(navigationDefinition);
  core.register(informationStationDefinition);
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
    assert.match(workspaceStyle, /#tle-v3-organizer-workspace\\s*\\{[\\s\\S]*?position:\\s*fixed;[\\s\\S]*?inset:\\s*0;[\\s\\S]*?z-index:\\s*5000;/);
    assert.match(workspaceStyle, /grid-template-columns:\\s*minmax\\(118px,\\s*156px\\)\\s+minmax\\(168px,\\s*220px\\)\\s+minmax\\(0,\\s*1fr\\)/);
    assert.match(workspaceStyle, /@media\\s*\\(max-width:\\s*760px\\)[\\s\\S]*?grid-template-columns:\\s*minmax\\(0,\\s*1fr\\)/);
    assert.match(workspaceStyle, /grid-template-rows:\\s*auto auto minmax\\(0,\\s*1fr\\)/);

    navigation.activate('organizer');
    const panel = win.document.getElementById('tle-v3-organizer-workspace');
    assert.ok(panel);
    assert.equal(panel.hidden, false);
    assert.equal(holder.hidden, true);
    assert.equal(topBar.hidden, true);
    assert.equal(station.hidden, true);
    assert.equal(holder.style.getPropertyValue('display'), 'none');
    assert.equal(holder.style.getPropertyPriority('display'), 'important');

    const hiddenClick = infoJump.dispatchEvent(new win.MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    }));
    assert.equal(hiddenClick, false, 'Core must cancel actions originating inside a suspended surface.');
    assert.equal(activated, 0);

    panel.querySelector('[data-action="close"]').click();
    assert.equal(panel.hidden, true);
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
    assert.equal(activated, 1);
  } finally {
    await core.destroy();
    assert.equal(win.document.getElementById('tle-v3-navigation-style'), null);
    assert.equal(win.document.getElementById('tle-v3-information-station-style'), null);
    assert.equal(win.document.getElementById('tle-v3-organizer-style'), null);
    dom.window.close();
  }
});
