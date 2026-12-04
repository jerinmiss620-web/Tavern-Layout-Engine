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
