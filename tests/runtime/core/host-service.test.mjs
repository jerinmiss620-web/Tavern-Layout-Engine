import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createSillyTavernAdapter, createTauriTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { createHostService } from '../../../runtime/core/host-service.js';
import { createThemeScriptCoordinator } from '../../../runtime/features/organizer/theme-script-coordinator.js';

function makeContext() {
  let saves = 0;
  const context = {
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'test' }),
    powerUserSettings: { theme: 'Cloudy' },
    saveSettingsDebounced: async () => { saves++; return true; },
  };
  return { context, get saves() { return saves; } };
}

test('Core Host Service exposes a narrow module-scoped facade, not raw Tavern globals', async () => {
  const dom = new JSDOM('<!doctype html><html><body><select id="themes"><option value="Cloudy">Cloudy</option></select></body></html>', {
    url: 'https://st.test/',
    pretendToBeVisual: true,
  });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.confirm = message => message === 'Confirm action?';
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const controller = new dom.window.AbortController();
  const view = service.createModuleView({ id: 'organizer', signal: controller.signal });

  assert.equal(view.hostDocument, dom.window.document);
  assert.equal(typeof view.hostWindow.requestAnimationFrame, 'function');
  assert.equal(typeof view.hostWindow.cancelAnimationFrame, 'function');
  assert.equal(typeof view.hostWindow.MutationObserver, 'function');
  assert.equal(view.hostWindow.SillyTavern, undefined);
  assert.equal(view.hostWindow.localStorage, undefined);
  assert.equal(view.hostWindow.location, undefined);
  assert.equal(view.hostWindow.fetch, undefined);
  assert.equal(view.getContext, undefined);
  assert.equal(view.getPowerUserSettings, undefined);
  assert.equal(view.getExtensionStore, undefined);
  assert.equal(view.confirm('Confirm action?'), true);
  assert.equal(view.getHostKind(), 'web');
  assert.equal(view.getInfo().id, 'st');
  await view.resetActiveTheme();
  assert.equal(state.context.powerUserSettings.theme, undefined);
  assert.equal(state.saves, 1);

  controller.abort();
  assert.throws(() => view.getInfo(), /模块服务引用已失效/);
  assert.throws(() => view.fetch('/api/themes/delete'), /模块服务引用已失效/);
  dom.window.close();
});

test('Organizer receives a native input popup bridge without exposing Tavern Context', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://st.test/',
    pretendToBeVisual: true,
  });
  const state = makeContext();
  state.context.POPUP_TYPE = { INPUT: 3, CONFIRM: 2 };
  const popupCalls = [];
  state.context.callGenericPopup = function (...args) {
    popupCalls.push({ receiver: this, args });
    return Promise.resolve('renamed-background');
  };
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  const service = createHostService(createSillyTavernAdapter(dom.window, dom.window.document));
  const organizerController = new dom.window.AbortController();
  const otherController = new dom.window.AbortController();
  const organizer = service.createModuleView({ id: 'organizer', signal: organizerController.signal });
  const other = service.createModuleView({ id: 'navigation', signal: otherController.signal });
  const content = dom.window.document.createElement('div');
  content.textContent = 'Rename background';

  assert.equal(organizer.getContext, undefined,
    'Organizer must not receive the raw Tavern Context to open a popup');
  assert.equal(typeof organizer.showNativeInputPopup, 'function');
  assert.equal(other.showNativeInputPopup, undefined,
    'the native input popup bridge is only exposed to Organizer');
  const result = await organizer.showNativeInputPopup(content, 'old-name', {
    okButton: '确认',
    cancelButton: '取消',
    placeholder: '新文件名',
  });
  assert.equal(result, 'renamed-background');
  assert.equal(popupCalls.length, 1);
  assert.equal(popupCalls[0].receiver, state.context);
  assert.equal(popupCalls[0].args[0], content);
  assert.equal(popupCalls[0].args[1], state.context.POPUP_TYPE.INPUT);
  assert.equal(popupCalls[0].args[2], 'old-name');
  assert.deepEqual(popupCalls[0].args[3], {
    okButton: '确认',
    cancelButton: '取消',
    placeholder: '新文件名',
  });

  organizerController.abort();
  otherController.abort();
  assert.throws(() => organizer.showNativeInputPopup(content, 'x'), /模块服务引用已失效/);
  dom.window.close();
});

test('Navigation Host Service exposes only the minimal context, migrated settings and scoped lifecycle events', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const listeners = new Map();
  const context = {
    name1: 'Katherine',
    characterId: 0,
    groupId: null,
    characters: [{
      avatar: 'alice.png',
      name: 'Alice',
      tags: ['comfort', { name: 'slow burn' }],
      data: { extensions: { world: 'Alice World', privateField: 'must not escape' } },
      privateField: 'must not escape',
    }],
    groups: [{ id: 'group-1', name: 'Test Group', avatar: 'group.png', avatar_url: '/group.png', privateField: 'secret' }],
    powerUserSettings: {
      theme: 'Cloudy Sky',
      reasoning: { name: 'Balanced', privateField: 'secret' },
      personas: { 'user-a.png': 'User A' },
      persona_descriptions: { 'user-a.png': { title: 'Primary', description: 'Main identity', privateField: 'secret' } },
      privateField: 'secret',
    },
    extensionSettings: { regex: [{ id: 'regex-1', scriptName: 'Global Rule', code: 'must not escape' }] },
    getPresetManager: () => ({
      readPresetExtensionField({ path }) {
        return path === 'regex_scripts'
          ? [{ id: 'preset-regex-1', scriptName: 'Preset Rule', code: 'must not escape' }]
          : [];
      },
    }),
    accountStorage: { getItem() { return 'private'; } },
    getRequestHeaders: () => ({ Authorization: 'private' }),
    eventTypes: { CHAT_CHANGED: 'chat-changed', CHAT_LOADED: 'chat-loaded', GROUP_CHAT_CHANGED: 'group-chat-changed' },
    eventSource: {
      on(type, listener) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(listener);
      },
      removeListener(type, listener) { listeners.get(type)?.delete(listener); },
      emit(type) { for (const listener of [...(listeners.get(type) || [])]) listener(); },
    },
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.localStorage.setItem('tle.navigationMode', 'info');
  dom.window.localStorage.setItem('tle.navigationDocked', 'true');
  dom.window.getThumbnailUrl = (type, file) => 'thumb://' + type + '/' + file;
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const controller = new dom.window.AbortController();
  const view = service.createModuleView({ id: 'navigation', signal: controller.signal });

  const safe = view.getNavigationContext();
  assert.equal(safe.getThumbnailUrl('persona', 'user-a.png'), 'thumb://persona/user-a.png');
  assert.equal(safe.name1, 'Katherine');
  assert.equal(safe.characters[0].avatar, 'alice.png');
  assert.deepEqual(safe.characters[0].tags, ['comfort', 'slow burn']);
  assert.equal(safe.characters[0].data.extensions.world, 'Alice World');
  assert.equal(safe.characters[0].data.extensions.privateField, undefined);
  assert.equal(safe.groups[0].name, 'Test Group');
  assert.equal(safe.groups[0].privateField, undefined);
  assert.equal(safe.powerUserSettings.theme, 'Cloudy Sky');
  assert.equal(safe.powerUserSettings.reasoning.name, 'Balanced');
  assert.equal(safe.powerUserSettings.personas['user-a.png'], 'User A');
  assert.equal(safe.powerUserSettings.persona_descriptions['user-a.png'].title, 'Primary');
  assert.deepEqual(safe.regex.global, [{ id: 'regex-1', scriptName: 'Global Rule' }]);
  assert.equal(safe.regex.global[0].code, undefined);
  assert.deepEqual(safe.regex.preset, [{ id: 'preset-regex-1', scriptName: 'Preset Rule' }]);
  assert.equal(safe.regex.preset[0].code, undefined);
  assert.equal(safe.getPresetManager, undefined);
  assert.equal(safe.accountStorage, undefined);
  assert.equal(safe.eventSource, undefined);
  assert.equal(safe.getRequestHeaders, undefined);
  assert.equal(view.hostWindow.SillyTavern, undefined);
  assert.throws(() => view.getInformationContext(), /未获准/,
    'Navigation cannot access the Information Station-only minimal context.');

  const infoController = new dom.window.AbortController();
  const infoView = service.createModuleView({ id: 'information-station', signal: infoController.signal });
  const infoContext = infoView.getInformationContext();
  assert.equal(infoContext.name1, 'Katherine');
  assert.equal(infoContext.characterId, 0);
  assert.equal(infoContext.groupId, null);
  assert.deepEqual(infoContext.character, { name: 'Alice', world: 'Alice World' });
  assert.equal(infoContext.character.avatar, undefined);
  assert.equal(infoContext.character.tags, undefined);
  assert.equal(infoContext.characters, undefined);
  assert.equal(infoContext.groups, undefined);
  assert.equal(infoContext.regex, undefined);
  assert.equal(infoContext.powerUserSettings.theme, 'Cloudy Sky');
  assert.equal(infoContext.powerUserSettings.reasoning.name, 'Balanced');
  assert.equal(infoContext.powerUserSettings.personas, undefined);
  assert.equal(infoContext.powerUserSettings.persona_descriptions, undefined);
  context.groupId = 'group-1';
  const groupInfoContext = infoView.getInformationContext();
  assert.equal(groupInfoContext.character, null);
  assert.deepEqual(groupInfoContext.group, { name: 'Test Group' });
  assert.equal(groupInfoContext.group.avatar, undefined,
    'the Information Station group snapshot omits unrelated avatar metadata');
  context.groupId = null;

  assert.equal(view.getLegacyStorageItem('tle.navigationMode'), 'info');
  assert.equal(view.getLegacyStorageItem('tle.navigationDocked'), 'true');
  assert.throws(() => view.getLegacyStorageItem('tle.companion.v1'), /无权读取/);
  view.setLegacyStorageItem('tle.navigationDocked', 'false');
  assert.equal(dom.window.localStorage.getItem('tle.navigationDocked'), 'false');

  let changes = 0;
  const unsubscribe = view.subscribeNavigationEvents(() => { changes++; });
  context.eventSource.emit('chat-changed');
  context.eventSource.emit('group-chat-changed');
  assert.equal(changes, 2);
  unsubscribe();
  context.eventSource.emit('chat-changed');
  assert.equal(changes, 2);

  controller.abort();
  assert.throws(() => safe.getThumbnailUrl('persona', 'user-a.png'), /模块服务引用已失效/);
  assert.throws(() => view.getNavigationContext(), /模块服务引用已失效/);
  assert.throws(() => view.getLegacyStorageItem('tle.navigationMode'), /模块服务引用已失效/);
  infoController.abort();
  assert.throws(() => infoView.getInformationContext(), /模块服务引用已失效/);
  dom.window.close();
});

test('Information Station receives a scoped native streaming bridge with visible-control preference', () => {
  const dom = new JSDOM('<!doctype html><html><body><input id="stream_toggle" type="checkbox" checked><input id="stream_toggle" type="checkbox" checked></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const state = makeContext();
  state.context.chatCompletionSettings = { stream_openai: true };
  const [hiddenControl, visibleControl] = dom.window.document.querySelectorAll('#stream_toggle');
  hiddenControl.style.display = 'none';
  visibleControl.getClientRects = () => [{ width: 16, height: 16 }];
  visibleControl.getBoundingClientRect = () => ({ width: 16, height: 16 });
  let changes = 0;
  visibleControl.addEventListener('change', () => { changes++; });
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const infoController = new dom.window.AbortController();
  const info = service.createModuleView({ id: 'information-station', signal: infoController.signal });
  const navigationController = new dom.window.AbortController();
  const navigation = service.createModuleView({ id: 'navigation', signal: navigationController.signal });

  assert.deepEqual(info.getNativeStreamingState(), { enabled: true, writable: true });
  assert.equal(navigation.getNativeStreamingState, undefined,
    'the native streaming bridge is not exposed to unrelated modules');
  assert.equal(navigation.setNativeStreamingEnabled, undefined);
  assert.equal(info.setNativeStreamingEnabled(false), false);
  assert.equal(state.context.chatCompletionSettings.stream_openai, false);
  assert.equal(visibleControl.checked, false);
  assert.equal(hiddenControl.checked, true, 'a hidden duplicate native control is not selected');
  assert.equal(changes, 1);
  assert.equal(info.setNativeStreamingEnabled(false), false);
  assert.equal(state.saves, 1, 're-saving an unchanged native value uses the host debounced save');
  assert.deepEqual(info.getNativeStreamingState(), { enabled: false, writable: true });

  infoController.abort();
  navigationController.abort();
  assert.throws(() => info.getNativeStreamingState(), /模块服务引用已失效/);
  dom.window.close();
});

test('Host Service applies the same narrow facade to TT ABI v2 without exposing extension storage', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tt.test/' });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.__TAURITAVERN__ = { abiVersion: 2, ready: Promise.resolve(true) };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'mobile' };
  dom.window.__TAURITAVERN__.api = { extension: { store: {
    async tryGetJson() { return { found: false }; },
    async getJson() { return null; },
    async setJson() { return true; },
    async listKeys() { return []; },
    async getBlob() { return new Blob(); },
    async setBlob() { return true; },
  } } };
  state.context.POPUP_TYPE = { INPUT: 7, CONFIRM: 8 };
  const popupCalls = [];
  state.context.callGenericPopup = function (...args) {
    popupCalls.push({ receiver: this, args });
    return Promise.resolve('tt-renamed-background');
  };
  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const view = service.createModuleView({
    id: 'navigation', signal: new dom.window.AbortController().signal,
  });
  const organizerController = new dom.window.AbortController();
  const organizer = service.createModuleView({ id: 'organizer', signal: organizerController.signal });
  const popupContent = dom.window.document.createElement('div');
  popupContent.textContent = 'Rename background';
  assert.equal(typeof organizer.showNativeInputPopup, 'function');
  assert.equal(view.showNativeInputPopup, undefined);
  assert.equal(await organizer.showNativeInputPopup(popupContent, 'old-name', {
    okButton: '确认',
    cancelButton: '取消',
  }), 'tt-renamed-background');
  assert.equal(popupCalls.length, 1);
  assert.equal(popupCalls[0].receiver, state.context);
  assert.equal(popupCalls[0].args[0], popupContent);
  assert.equal(popupCalls[0].args[1], state.context.POPUP_TYPE.INPUT);
  assert.equal(popupCalls[0].args[2], 'old-name');
  assert.deepEqual(popupCalls[0].args[3], { okButton: '确认', cancelButton: '取消' });
  organizerController.abort();
  assert.equal(view.getHostKind(), 'mobile');
  assert.equal(view.getInfo().runtimeAbi, 2);
  assert.equal(view.getExtensionStore, undefined);
  assert.equal(view.hostWindow.__TAURITAVERN__, undefined);
  assert.equal(view.hostWindow.SillyTavern, undefined);
  dom.window.close();
});

test('Session Companion receives only its allowlisted legacy storage, runtime flag and read-only Tavern context', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  let saves = 0;
  const presetManager = { getSelectedPresetName: () => 'Preset A', privateState: 'must not escape' };
  const context = {
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'test' }),
    groupId: null,
    characterId: 0,
    characters: [{ avatar: 'role.png', name: 'Test Role' }],
    chatCompletionSettings: { preset_settings_openai: 'Preset A' },
    eventSource: { privateListeners: new Map() },
    eventTypes: { SETTINGS_UPDATED: 'settings-updated' },
    getPresetManager: name => name === 'openai' ? presetManager : null,
    saveSettingsDebounced: async () => { saves++; return true; },
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.localStorage.setItem('tle.companion.v1', JSON.stringify({ schema: 1, plans: [] }));
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const view = createHostService(adapter).createModuleView({
    id: 'session.companion',
    signal: new dom.window.AbortController().signal,
  });

  assert.equal(view.getLegacyStorageItem('tle.companion.v1'), JSON.stringify({ schema: 1, plans: [] }));
  assert.throws(() => view.getLegacyStorageItem('unrelated.user.key'), /无权读取/);
  assert.throws(() => view.setLegacyStorageItem('unrelated.user.key', 'x'), /无权写入/);
  assert.equal(view.getRuntimeFlag('__TLE_COMPANION_PAGE_STARTUP_V1__'), null);
  view.setRuntimeFlag('__TLE_COMPANION_PAGE_STARTUP_V1__', true);
  assert.equal(view.getRuntimeFlag('__TLE_COMPANION_PAGE_STARTUP_V1__'), true);

  const safeContext = view.getTavernContext();
  assert.equal(safeContext.groupId, null);
  assert.equal(safeContext.characters[0].avatar, 'role.png');
  assert.equal(safeContext.getPresetManager('openai').getSelectedPresetName(), 'Preset A');
  assert.equal(safeContext.getPresetManager('openai').privateState, undefined);
  assert.equal(safeContext.getPresetManager('openai').saveServiceSettings, undefined);
  assert.equal(safeContext.eventSource, undefined);
  await safeContext.saveSettingsDebounced();
  assert.equal(saves, 1);

  assert.equal(typeof view.hostWindow.Event, 'function');
  assert.equal(typeof view.hostWindow.setTimeout, 'function');
  assert.equal(typeof view.hostWindow.clearTimeout, 'function');
  assert.equal(typeof view.hostWindow.addEventListener, 'function');
  assert.equal(view.hostWindow.SillyTavern, undefined);
  assert.equal(view.hostWindow.localStorage, undefined);
  dom.window.close();
});

test('Session Mask receives only its legacy settings keys and a bounded IndexedDB asset store', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  Object.defineProperty(dom.window, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(dom.window.URL, 'createObjectURL', {
    configurable: true, value: () => 'blob:host-service-test',
  });
  Object.defineProperty(dom.window.URL, 'revokeObjectURL', {
    configurable: true, value: () => {},
  });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.localStorage.setItem('tle.maskHero.plans.v1', JSON.stringify([{ id: 'plan-1' }]));
  dom.window.localStorage.setItem('tle.maskHero.enabled', 'true');
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const controller = new dom.window.AbortController();
  const view = service.createModuleView({ id: 'session.mask', signal: controller.signal });

  assert.equal(view.getLegacyStorageItem('tle.maskHero.plans.v1'), JSON.stringify([{ id: 'plan-1' }]));
  assert.equal(view.getLegacyStorageItem('tle.maskHero.enabled'), 'true');
  view.setLegacyStorageItem('tle.maskHero.enabled', 'false');
  assert.equal(dom.window.localStorage.getItem('tle.maskHero.enabled'), 'false');
  assert.throws(() => view.getLegacyStorageItem('tle.companion.v1'), /无权读取/);
  assert.throws(() => view.setLegacyStorageItem('unrelated.user.key', 'x'), /无权写入/);

  const assets = view.getLegacyAssetStore();
  const record = {
    id: 'mask-asset-1',
    blob: new Blob(['avatar-bytes'], { type: 'image/png' }),
    type: 'image/png',
    name: 'avatar.png',
    createdAt: 100,
  };
  await assets.put(record);
  const loaded = await assets.get(record.id);
  assert.equal(loaded.id, record.id);
  assert.equal(loaded.name, record.name);
  assert.equal(await loaded.blob.text(), 'avatar-bytes');
  assert.deepEqual((await assets.list()).map(item => item.id), [record.id]);
  await assets.delete(record.id);
  assert.deepEqual(await assets.list(), []);

  const companionController = new dom.window.AbortController();
  const companionView = service.createModuleView({ id: 'session.companion', signal: companionController.signal });
  assert.throws(() => companionView.getLegacyAssetStore(), /无权访问/);
  companionController.abort();

  assert.equal(view.hostWindow.Node.DOCUMENT_POSITION_FOLLOWING, dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.equal(view.hostWindow.NodeFilter.SHOW_TEXT, dom.window.NodeFilter.SHOW_TEXT);
  assert.equal(typeof view.hostWindow.URL.createObjectURL, 'function');
  assert.equal(typeof view.hostWindow.URL.revokeObjectURL, 'function');
  assert.equal(view.hostWindow.indexedDB, undefined);
  assert.equal(view.hostWindow.localStorage, undefined);

  controller.abort();
  assert.throws(() => assets.list(), /模块服务引用已失效/);
  dom.window.close();
});

test('Session Shortcuts receives only its legacy configuration keys and bounded browser capabilities', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://st.test/',
    pretendToBeVisual: true,
  });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  dom.window.localStorage.setItem('tle.sessionShortcuts.config.v2', JSON.stringify({
    enabled: true,
    desktop: { mode: 'direct', targets: ['regex'] },
  }));
  dom.window.localStorage.setItem('tle.chatTools.doubleClickTarget.v1', 'regex');
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const controller = new dom.window.AbortController();
  const view = service.createModuleView({ id: 'session.shortcuts', signal: controller.signal });

  assert.equal(view.getLegacyStorageItem('tle.sessionShortcuts.config.v2').includes('"direct"'), true);
  assert.equal(view.getLegacyStorageItem('tle.chatTools.doubleClickTarget.v1'), 'regex');
  view.setLegacyStorageItem('tle.sessionShortcuts.config.v2', '{"enabled":false}');
  assert.equal(dom.window.localStorage.getItem('tle.sessionShortcuts.config.v2'), '{"enabled":false}');
  assert.throws(() => view.getLegacyStorageItem('tle.maskHero.plans.v1'), /无权读取/);
  assert.throws(() => view.setLegacyStorageItem('unrelated.user.key', 'x'), /无权写入/);

  assert.equal(typeof view.hostWindow.AbortController, 'function');
  assert.equal(typeof view.hostWindow.Date.now, 'function');
  assert.equal(typeof view.hostWindow.performance.now, 'function');
  assert.equal(typeof view.hostWindow.getComputedStyle, 'function');
  assert.equal(typeof view.hostWindow.matchMedia, 'function');
  assert.equal(view.hostWindow.localStorage, undefined);
  assert.equal(view.hostWindow.SillyTavern, undefined);
  controller.abort();
  assert.throws(() => view.getLegacyStorageItem('tle.sessionShortcuts.config.v2'), /模块服务引用已失效/);
  dom.window.close();
});

test('Core Host Service requires an explicit package permission and revokes the facade on stop', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const core = createTLECoreRuntime({
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    hostAdapter: adapter,
    version: '0.3.380',
  });
  let host;
  core.register({
    id: 'navigation',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:host'],
    init(context) { host = context.services.get('host'); },
  });
  await core.start('navigation');
  assert.equal(host.getHostKind(), 'web');
  await core.stop('navigation');
  assert.throws(() => host.getHostKind(), /运行时引用已失效/);
  await core.destroy();
  dom.window.close();
});


test('Host Adapter keeps Organizer native script imports available through a narrow allowlist', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  const imported = [];
  dom.window.Function = () => url => {
    imported.push(url);
    return Promise.resolve({ url });
  };
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  for (const path of ['/script.js', '/scripts/backgrounds.js', '/scripts/utils.js']) {
    const module = await adapter.importHostModule(path);
    assert.equal(module.url, 'https://st.test' + path);
  }
  assert.deepEqual(imported, [
    'https://st.test/script.js',
    'https://st.test/scripts/backgrounds.js',
    'https://st.test/scripts/utils.js',
  ]);
  assert.throws(() => adapter.importHostModule('/scripts/unauthorized.js'), error =>
    error.code === 'TLE_HOST_CAPABILITY_UNSUPPORTED' && error.capability === 'script:import');
  dom.window.close();
});


test('Organizer native script import is module-scoped and path-allowlisted', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  const imported = [];
  dom.window.Function = () => url => {
    imported.push(url);
    return Promise.resolve({ url });
  };
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const organizerController = new dom.window.AbortController();
  const otherController = new dom.window.AbortController();
  const organizer = service.createModuleView({ id: 'organizer', signal: organizerController.signal });
  const other = service.createModuleView({ id: 'session.mask', signal: otherController.signal });

  const module = await organizer.importOrganizerContentHostModule('/scripts/utils.js');
  assert.equal(module.url, 'https://st.test/scripts/utils.js');
  assert.deepEqual(imported, ['https://st.test/scripts/utils.js']);
  assert.throws(() => organizer.importOrganizerContentHostModule('/settings.js'), /只能导入已登记的下载工具/);
  assert.throws(() => other.importOrganizerContentHostModule('/scripts/utils.js'), /无权访问 Organizer 内容工具能力/);

  organizerController.abort();
  otherController.abort();
  dom.window.close();
});


test('Chat Fade receives only its two legacy preferences and bounded CSS/resize capabilities', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://st.test/',
    pretendToBeVisual: true,
  });
  class ResizeObserverStub {
    observe() {}
    disconnect() {}
  }
  Object.defineProperty(dom.window, 'ResizeObserver', { configurable: true, value: ResizeObserverStub });
  Object.defineProperty(dom.window, 'CSS', {
    configurable: true,
    value: { supports: (property, value) => property === 'mask-image' && value.includes('linear-gradient') },
  });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.localStorage.setItem('tle.chatFade.enabled', 'true');
  dom.window.localStorage.setItem('tle.chatFade.bottomPadding', 'false');

  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const controller = new dom.window.AbortController();
  const fade = service.createModuleView({ id: 'chat.fade', signal: controller.signal });

  assert.equal(fade.getLegacyStorageItem('tle.chatFade.enabled'), 'true');
  assert.equal(fade.getLegacyStorageItem('tle.chatFade.bottomPadding'), 'false');
  fade.setLegacyStorageItem('tle.chatFade.bottomPadding', 'true');
  assert.equal(dom.window.localStorage.getItem('tle.chatFade.bottomPadding'), 'true');
  assert.equal(fade.hostWindow.ResizeObserver, ResizeObserverStub);
  assert.equal(fade.hostWindow.CSS.supports('mask-image', 'linear-gradient(to bottom, transparent, black)'), true);
  assert.equal(fade.hostWindow.localStorage, undefined);
  assert.equal(fade.hostWindow.SillyTavern, undefined);
  assert.throws(() => fade.getLegacyStorageItem('tle.maskHero.enabled'), /无权读取/);
  assert.throws(() => fade.setLegacyStorageItem('unrelated.user.key', 'x'), /无权写入/);

  const otherController = new dom.window.AbortController();
  const other = service.createModuleView({ id: 'organizer', signal: otherController.signal });
  assert.throws(() => other.getLegacyStorageItem('tle.chatFade.enabled'), /无权读取/);
  assert.throws(() => other.setLegacyStorageItem('tle.chatFade.enabled', 'false'), /无权写入/);

  controller.abort();
  otherController.abort();
  assert.throws(() => fade.getLegacyStorageItem('tle.chatFade.enabled'), /模块服务引用已失效/);
  dom.window.close();
});


test('Scroll Bottom receives only its existing enabled preference', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.localStorage.setItem('tle.scrollBottom.enabled', 'false');
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const controller = new dom.window.AbortController();
  const scrollBottom = service.createModuleView({ id: 'chat.scroll-bottom', signal: controller.signal });

  assert.equal(scrollBottom.getLegacyStorageItem('tle.scrollBottom.enabled'), 'false');
  scrollBottom.setLegacyStorageItem('tle.scrollBottom.enabled', 'true');
  assert.equal(dom.window.localStorage.getItem('tle.scrollBottom.enabled'), 'true');
  assert.throws(() => scrollBottom.getLegacyStorageItem('tle.chatFade.enabled'), /无权读取/);
  assert.throws(() => scrollBottom.setLegacyStorageItem('unrelated.user.key', 'x'), /无权写入/);

  const otherController = new dom.window.AbortController();
  const other = service.createModuleView({ id: 'chat.fade', signal: otherController.signal });
  assert.throws(() => other.getLegacyStorageItem('tle.scrollBottom.enabled'), /无权读取/);
  assert.throws(() => other.setLegacyStorageItem('tle.scrollBottom.enabled', 'false'), /无权写入/);

  controller.abort();
  otherController.abort();
  dom.window.close();
});

test('Information Station reads a unique native streaming control without geometry', () => {
  const dom = new JSDOM('<!doctype html><html><body><input id="stream_toggle" type="checkbox" checked></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  const state = makeContext();
  win.SillyTavern = { getContext: () => state.context };
  win.fetch = async () => ({ ok: true });
  const control = win.document.getElementById('stream_toggle');
  let geometryReads = 0;
  control.getBoundingClientRect = () => { geometryReads++; return { width: 20, height: 20 }; };
  control.getClientRects = () => { geometryReads++; return [{ width: 20, height: 20 }]; };
  const originalStyle = win.getComputedStyle;
  win.getComputedStyle = function (node, ...args) {
    if (node === control) geometryReads++;
    return originalStyle.call(this, node, ...args);
  };
  const service = createHostService(createSillyTavernAdapter(win, win.document));
  const controller = new win.AbortController();
  const info = service.createModuleView({ id: 'information-station', signal: controller.signal });
  try {
    assert.deepEqual(info.getNativeStreamingState(), { enabled: true, writable: true });
    assert.equal(info.setNativeStreamingEnabled(false), false);
    assert.equal(control.checked, false);
    assert.deepEqual(info.getNativeStreamingState(), { enabled: false, writable: true });
    assert.equal(geometryReads, 0, 'unique streaming control must never be ranked by layout');
  } finally {
    controller.abort();
    dom.window.close();
  }
});

test('Organizer theme script bridge exposes metadata only and only updates global enabled fields', async () => {
  const dom = new JSDOM('<!doctype html><html><body><select id="themes"><option>Cloudy</option></select></body></html>', { url: 'https://st.test/' });
  const win = dom.window, state = makeContext();
  win.SillyTavern = { getContext: () => state.context };
  win.fetch = async () => ({ ok: true });
  const trees = [{ type: 'script', id: 'a', name: 'A', enabled: false, content: 'private', data: { key: 'secret' } },
    { type: 'script', id: 'c7bfb244-aa82-4460-ab3b-8edda92b4c3d', name: 'Bootstrap', enabled: true },
    { type: 'folder', id: 'folder', name: 'Folder', enabled: false, scripts: [{ type: 'script', id: 'b', name: 'B', enabled: false }] }];
  win.getScriptTrees = options => { assert.deepEqual(options, { type: 'global' }); return structuredClone(trees); };
  win.updateScriptTreesWith = (update, options) => { assert.deepEqual(options, { type: 'global' }); const next = update(structuredClone(trees)); trees.splice(0, trees.length, ...next); };
  const service = createHostService(createSillyTavernAdapter(win, win.document));
  const controller = new win.AbortController();
  const organizer = service.createModuleView({ id: 'organizer', signal: controller.signal });
  const other = service.createModuleView({ id: 'navigation', signal: controller.signal });
  assert.equal(other.getThemeScriptBridge, undefined);
  const bridge = organizer.getThemeScriptBridge();
  const rows = await bridge.readTrees({ type: 'global' });
  assert.equal(rows[0].content, undefined);
  assert.equal(rows[0].data, undefined);
  assert.equal(rows[1].excluded, true);
  await bridge.updateTrees(next => { next[0].enabled = true; next[0].content = 'overwrite'; next[2].enabled = true; return next; }, { type: 'global' });
  assert.equal(trees[0].enabled, true);
  assert.equal(trees[0].content, 'private');
  assert.equal(trees[2].enabled, false);
  await assert.rejects(bridge.updateTrees(next => { next[1].enabled = false; return next; }, { type: 'global' }), /不允许/);
  await assert.rejects(bridge.updateTrees(next => { next[2].scripts[0].enabled = true; return next; }, { type: 'global' }), /不允许/);
  await assert.rejects(bridge.readTrees({ type: 'preset' }), /仅允许/);
  bridge.save({ schema: 1 }); assert.deepEqual(bridge.load(), { schema: 1 });
  let events = 0;
  bridge.subscribe(() => events++);
  win.document.querySelector('#themes').dispatchEvent(new win.Event('change', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 5));
  assert.equal(events, 1);
  controller.abort();
  win.document.querySelector('#themes').dispatchEvent(new win.Event('change', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 5));
  assert.equal(events, 1);
  dom.window.close();
});


test('Organizer theme select changes reconcile the bound global scripts even while settings snapshot is stale', async () => {
  const dom = new JSDOM('<!doctype html><html><body><select id="themes"><option value="A">A</option><option value="B">B</option></select></body></html>', {
    url: 'https://st.test/',
    pretendToBeVisual: true,
  });
  const win = dom.window, state = makeContext();
  win.SillyTavern = { getContext: () => state.context };
  win.fetch = async () => ({ ok: true });
  win.power_user = { theme: 'A' };
  const trees = [
    { type: 'script', id: 'theme-a', name: 'Theme A script', enabled: false },
    { type: 'script', id: 'theme-b', name: 'Theme B script', enabled: false },
  ];
  const helper = {
    getScriptTrees(options) {
      assert.equal(this, helper);
      assert.deepEqual(options, { type: 'global' });
      return structuredClone(trees);
    },
    updateScriptTreesWith(updater, options) {
      assert.equal(this, helper);
      assert.deepEqual(options, { type: 'global' });
      const next = updater(structuredClone(trees));
      trees.splice(0, trees.length, ...next);
    },
  };
  win.TavernHelper = helper;
  const adapter = createSillyTavernAdapter(win, win.document);
  const controller = new win.AbortController();
  const organizer = createHostService(adapter).createModuleView({ id: 'organizer', signal: controller.signal });
  const bridge = organizer.getThemeScriptBridge();
  const coordinator = createThemeScriptCoordinator(bridge);

  await coordinator.setBinding('A', ['theme-a'], { authorized: true });
  await coordinator.setBinding('B', ['theme-b'], { authorized: true });
  await coordinator.setEnabled(true, { authorized: true });
  assert.equal(trees[0].enabled, true);
  assert.equal(trees[1].enabled, false);

  const unsubscribe = bridge.subscribe(() => { void coordinator.reconcile(); });
  const select = win.document.querySelector('#themes');
  select.value = 'B';
  assert.equal(win.power_user.theme, 'A', 'the settings snapshot deliberately remains on the previous theme');
  assert.equal(adapter.getActiveTheme(), 'B', 'the native selected theme is authoritative during theme application');
  select.dispatchEvent(new win.Event('change', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 10));

  assert.equal(trees[0].enabled, false, 'leaving theme A restores the script enabled state');
  assert.equal(trees[1].enabled, true, 'entering theme B enables its bound script');
  unsubscribe();
  controller.abort();
  dom.window.close();
});

test('Organizer theme script bridge works through TT ABI v2 and preserves the TavernHelper receiver', async () => {
  const dom = new JSDOM('<!doctype html><html><body><select id="themes"><option value="Cloudy">Cloudy</option></select></body></html>', {
    url: 'https://tt.test/',
    pretendToBeVisual: true,
  });
  const win = dom.window;
  const state = makeContext();
  win.SillyTavern = { getContext: () => state.context };
  win.fetch = async () => ({ ok: true });
  win.__TAURITAVERN__ = {
    abiVersion: 2,
    ready: Promise.resolve(true),
    api: { extension: { store: {
      async tryGetJson() { return { found: false }; },
      async getJson() { return null; },
      async setJson() { return true; },
      async listKeys() { return []; },
      async getBlob() { return new Blob(); },
      async setBlob() { return true; },
    } } },
  };
  win.__TAURITAVERN_HOST__ = { kind: 'mobile' };
  const trees = [
    { type: 'script', id: 'tt-theme-script', name: 'TT theme script', enabled: false, content: 'private', data: { secret: true } },
    { type: 'folder', id: 'tt-disabled-folder', name: 'Disabled folder', enabled: false,
      scripts: [{ type: 'script', id: 'tt-blocked-script', name: 'Blocked', enabled: false, content: 'private too' }] },
    { type: 'folder', id: 'tt-empty-folder', name: 'Empty folder', enabled: true },
    { type: 'script', id: 'c7bfb244-aa82-4460-ab3b-8edda92b4c3d', name: 'TLE Bootstrap', enabled: true },
  ];
  const helper = {
    getScriptTrees(options) {
      assert.equal(this, helper, 'TT TavernHelper method receiver must be preserved');
      assert.deepEqual(options, { type: 'global' });
      return structuredClone(trees);
    },
    updateScriptTreesWith(updater, options) {
      assert.equal(this, helper, 'TT TavernHelper writer receiver must be preserved');
      assert.deepEqual(options, { type: 'global' });
      const next = updater(structuredClone(trees));
      trees.splice(0, trees.length, ...next);
    },
  };
  win.TavernHelper = helper;
  // A partial window-level reader must not be paired with the TavernHelper writer.
  win.getScriptTrees = () => { throw new Error('partial window API must not be mixed'); };
  const adapter = await createTauriTavernAdapter(win, win.document);
  const service = createHostService(adapter);
  const controller = new win.AbortController();
  const organizer = service.createModuleView({ id: 'organizer', signal: controller.signal });
  const other = service.createModuleView({ id: 'navigation', signal: controller.signal });
  assert.equal(other.getThemeScriptBridge, undefined);
  const bridge = organizer.getThemeScriptBridge();
  const rows = await bridge.readTrees({ type: 'global' });
  assert.equal(rows[0].content, undefined);
  assert.equal(rows[0].data, undefined);
  assert.deepEqual(rows[1].scripts[0], {
    type: 'script', id: 'tt-blocked-script', name: 'Blocked', enabled: false, excluded: false,
  });
  assert.deepEqual(rows[2].scripts, [], 'an empty TT folder projects safely without exposing folder internals');
  assert.equal(rows[3].excluded, true);
  await bridge.updateTrees(next => {
    next[0].enabled = true;
    next[0].content = 'must not overwrite';
    return next;
  }, { type: 'global' });
  assert.equal(trees[0].enabled, true);
  assert.equal(trees[0].content, 'private');
  await assert.rejects(bridge.updateTrees(next => {
    next[1].scripts[0].enabled = true;
    return next;
  }, { type: 'global' }), /不允许/);
  assert.equal(trees[1].scripts[0].enabled, false);
  controller.abort();
  assert.throws(() => bridge.load(), /模块服务引用已失效/);
  dom.window.close();
});


test('Organizer content batch bridge remains disabled on TT ABI 1 while the base host adapter is available', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tt.test/' });
  const state = makeContext();
  dom.window.SillyTavern = { getContext: () => state.context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.__TAURITAVERN__ = {
    abiVersion: 1,
    ready: Promise.resolve(true),
    invoke: { safeInvoke: async () => { throw new Error('ABI 2-only bridge must not be called'); } },
  };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'mobile' };
  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  assert.equal(adapter.getInfo().runtimeAbi, 1);
  assert.equal(adapter.getInfo().hostKind, 'mobile');
  const service = createHostService(adapter);
  const controller = new dom.window.AbortController();
  const organizer = service.createModuleView({ id: 'organizer', signal: controller.signal });
  assert.equal(organizer.getHostKind(), 'mobile');
  assert.throws(() => organizer.getOrganizerContentRuntime(), /TT ABI、宿主类型或运行时路径能力尚未验证/);
  controller.abort();
  dom.window.close();
});
