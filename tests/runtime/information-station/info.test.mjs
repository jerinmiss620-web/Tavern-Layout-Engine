import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createNavigationModule } from '../../../runtime/features/navigation/index.js';
import { createInformationStationModule } from '../../../runtime/features/information-station/index.js';

test('Information Station restores its built-in providers, visibility and native panel jumps', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div>
    <div id="top-settings-holder">
      <div class="drawer">
        <button class="drawer-toggle" title="预设"></button>
        <div class="drawer-content" id="left-nav-panel"></div>
      </div>
    </div>
    <select id="settings_preset_openai"><option value="sweets" selected>Dreamy Sweets</option></select>
    <select id="themes"><option value="cloudy" selected>Cloudy Sky</option></select>
    <select id="world_info"><option value="global" selected>Global Book</option></select>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  const drawer = win.document.querySelector('.drawer');
  const drawerPanel = win.document.getElementById('left-nav-panel');
  drawer.querySelector('.drawer-toggle').addEventListener('click', () => {
    drawerPanel.classList.toggle('openDrawer');
  });
  win.SillyTavern = {
    getContext: () => ({
      name1: 'User',
      characterId: 0,
      groupId: null,
      characters: [{
        avatar: 'alice.png',
        name: 'Alice',
        data: { extensions: { world: 'Alice World' } },
      }],
      groups: [],
      powerUserSettings: { theme: 'Cloudy Sky' },
    }),
  };
  const hostAdapter = {
    hostWindow: win,
    hostDocument: win.document,
    getContext: () => win.SillyTavern.getContext(),
    getRequestHeaders: () => ({}),
    subscribe() { return () => {}; },
  };
  const core = createTLECoreRuntime({
    hostWindow: win,
    hostDocument: win.document,
    hostAdapter,
    version: '0.3.384',
  });
  let navigation;
  core.register({
    id: 'navigation', version: '1.0.1', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'settings:read', 'settings:write'],
    init(context) {
      navigation = context.services.get('ui-navigation');
      return createNavigationModule(context);
    },
  });
  core.register({
    id: 'information-station', version: '1.0.1', apiVersion: 3, enabledByDefault: true,
    permissions: [
      'service:host', 'service:ui-info', 'service:ui-navigation',
      'service:ui-router', 'service:native-navigation', 'service:ui-surface',
    ],
    init: createInformationStationModule,
  });

  try {
    const results = await core.startAll();
    assert.equal(results.every(result => result.status === 'fulfilled'), true);
    const station = win.document.querySelector('.tle-v3-sidebar-info');
    assert.ok(station);
    const holder = win.document.getElementById('top-settings-holder');
    const beforeInfo = holder.querySelector(':scope > .tle-v3-nav-items[data-placement="before-info"]');
    const afterInfo = holder.querySelector(':scope > .tle-v3-nav-items[data-placement="after-info"]');
    assert.ok(beforeInfo);
    assert.ok(afterInfo);
    const children = [...holder.children];
    assert.equal(children.indexOf(station), children.indexOf(beforeInfo) + 1);
    assert.equal(children.indexOf(afterInfo), children.indexOf(station) + 1);
    assert.equal(station.hidden, true, 'the station is hidden outside Information mode');

    navigation.setMode('info');
    assert.equal(station.hidden, false);
    const titles = [...station.querySelectorAll('.tle-v3-info-title')].map(node => node.textContent);
    assert.deepEqual(titles, [
      '当前预设',
      'API 连接与模型',
      '当前推理格式',
      '全局世界书',
      '当前 UI 主题',
      '当前角色',
      '当前角色世界书',
      '当前 User 身份',
    ]);
    assert.equal(station.querySelector('[data-info-id="preset"] .tle-v3-info-value').textContent, 'Dreamy Sweets');
    assert.equal(station.querySelector('[data-info-id="theme"] .tle-v3-info-value').textContent, 'Cloudy Sky');
    assert.equal(station.querySelector('[data-info-id="character"] .tle-v3-info-value').textContent, 'Alice');
    assert.equal(station.querySelector('[data-info-id="character-world-book"] .tle-v3-info-value').textContent, 'Alice World');
    assert.equal(station.querySelector('[data-info-id="persona"] .tle-v3-info-value').textContent, 'User');

    station.querySelector('[data-info-id="preset"] .tle-v3-info-jump').click();
    assert.equal(drawerPanel.classList.contains('openDrawer'), true,
      'Information Station routes to the verified native preset drawer');

    navigation.setMode('icons');
    assert.equal(station.hidden, true);
    await core.stop('information-station');
    assert.equal(win.document.querySelector('.tle-v3-sidebar-info'), null);
    assert.equal(win.document.getElementById('tle-v3-information-station-style'), null);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});
