import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createSillyTavernAdapter, createTauriTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { createHostService } from '../../../runtime/core/host-service.js';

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
  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  const view = createHostService(adapter).createModuleView({
    id: 'navigation', signal: new dom.window.AbortController().signal,
  });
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
    version: '0.3.377',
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
