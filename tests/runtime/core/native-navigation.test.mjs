import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createSillyTavernAdapter, createTauriTavernAdapter } from '../../../runtime/core/host-adapter.js';

function drawer(targetId, inner = '') {
  return '<section class="drawer"><button class="drawer-toggle" type="button"></button>' +
    '<div class="drawer-content"><div id="' + targetId + '">' + inner + '</div></div></section>';
}
function wireDrawerToggles(document) {
  for (const drawerNode of document.querySelectorAll('.drawer')) {
    const toggle = drawerNode.querySelector(':scope > .drawer-toggle');
    const panel = drawerNode.querySelector(':scope > .drawer-content');
    toggle.addEventListener('click', () => panel.classList.toggle('openDrawer'));
  }
}

test('Native Navigation opens only known existing native drawers and is module-scoped', async () => {
  const dom = new JSDOM('<!doctype html><html><body>' + drawer('rm_api_block') + '</body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  wireDrawerToggles(dom.window.document);
  dom.window.SillyTavern = { getContext: () => ({ getRequestHeaders: () => ({}) }) };
  dom.window.fetch = async () => ({ ok: true });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.380',
  });
  let navigation;
  core.register({
    id: 'navigation',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:native-navigation'],
    init(context) { navigation = context.services.get('native-navigation'); },
  });
  await core.start('navigation');
  assert.equal(navigation.isAvailable('api'), true);
  assert.deepEqual(navigation.openPanel('api'), { available: true, opened: true, id: 'api', reason: null });
  assert.equal(dom.window.document.querySelector('.drawer-content').classList.contains('openDrawer'), true);
  assert.deepEqual(navigation.openPanel('api'), { available: true, opened: false, id: 'api', reason: null });
  assert.equal(navigation.isAvailable('not-a-native-panel'), false);
  assert.equal(navigation.openPanel('not-a-native-panel').available, false);
  await core.stop('navigation');
  assert.throws(() => navigation.openPanel('api'), /运行时引用已失效/);
  await core.destroy();
  dom.window.close();
});

test('Native Navigation opens the character-bound World Info editor through the native selector handler', async () => {
  const dom = new JSDOM('<!doctype html><html><body>' +
    drawer('WorldInfo', '<select id="world_editor_select"><option value="world-1">Alice World</option></select>') +
    drawer('right-nav-panel') +
    '</body></html>', { url: 'https://st.test/', pretendToBeVisual: true });
  wireDrawerToggles(dom.window.document);
  const context = {
    getRequestHeaders: () => ({}),
    groupId: null,
    characterId: 0,
    characters: [{ avatar: 'alice.png', name: 'Alice', data: { extensions: { world: 'Alice World' } } }],
    chat: [],
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  let changeEvents = 0;
  const select = dom.window.document.getElementById('world_editor_select');
  select.addEventListener('change', () => changeEvents++);
  dom.window.jQuery = element => ({
    val(value) { element.value = value; return this; },
    trigger(type) { element.dispatchEvent(new dom.window.Event(type, { bubbles: true })); return this; },
  });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.380',
  });
  let navigation;
  core.register({
    id: 'info.station',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:native-navigation'],
    init(context) { navigation = context.services.get('native-navigation'); },
  });
  await core.start('info.station');
  const result = await navigation.openCharacterWorldBook();
  assert.equal(result.available, true);
  assert.equal(result.id, 'characterWorldBook');
  assert.equal(select.value, 'world-1');
  assert.equal(changeEvents, 1);
  assert.equal(dom.window.document.querySelector('#WorldInfo')?.closest('.drawer-content')?.classList.contains('openDrawer'), true);
  await core.destroy();
  dom.window.close();
});

test('Native Navigation reports character-worldbook eligibility without exposing the Tavern context object', async () => {
  const dom = new JSDOM('<!doctype html><html><body>' +
    drawer('WorldInfo', '<select id="world_editor_select"><option value="world-1">Alice World</option></select>') +
    drawer('right-nav-panel') +
    '</body></html>', { url: 'https://st.test/', pretendToBeVisual: true });
  wireDrawerToggles(dom.window.document);
  const context = {
    getRequestHeaders: () => ({}),
    groupId: null,
    characterId: 0,
    characters: [{ name: 'Alice', data: { extensions: { world: 'Alice World' } } }],
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.jQuery = element => ({
    val(value) { element.value = value; return this; },
    trigger(type) { element.dispatchEvent(new dom.window.Event(type, { bubbles: true })); return this; },
  });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.380',
  });
  let navigation;
  core.register({
    id: 'session.shortcuts',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:native-navigation'],
    init(context) { navigation = context.services.get('native-navigation'); },
  });
  await core.start('session.shortcuts');
  assert.deepEqual(navigation.getCharacterWorldBookInfo(), {
    available: true, worldName: 'Alice World', reason: null,
  });
  context.groupId = 'group-1';
  assert.equal(navigation.getCharacterWorldBookInfo().available, false);
  assert.match(navigation.getCharacterWorldBookInfo().reason, /群聊/);
  context.groupId = null;
  context.characters[0].data.extensions.world = '';
  assert.equal(navigation.getCharacterWorldBookInfo().available, false);
  assert.match(navigation.getCharacterWorldBookInfo().reason, /没有绑定世界书/);
  await core.destroy();
  dom.window.close();
});

test('TT Native Navigation fails closed without a native drawer and never touches an unverified panel runtime', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tt.test/' });
  dom.window.SillyTavern = { getContext: () => ({ getRequestHeaders: () => ({}) }) };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.__TAURITAVERN__ = { abiVersion: 2, ready: Promise.resolve(true) };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'mobile' };
  let unverifiedAccess = 0;
  Object.defineProperty(dom.window, '__TAURITAVERN_PANEL_RUNTIME__', {
    configurable: true,
    get() { unverifiedAccess++; throw new Error('unverified API must not be accessed'); },
  });
  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.380',
  });
  let navigation;
  core.register({
    id: 'navigation',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:native-navigation'],
    init(context) { navigation = context.services.get('native-navigation'); },
  });
  await core.start('navigation');
  const result = navigation.openPanel('theme');
  assert.equal(result.available, false);
  assert.equal(navigation.isAvailable('theme'), false);
  assert.equal(unverifiedAccess, 0);
  await core.destroy();
  dom.window.close();
});
