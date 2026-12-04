import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  createSillyTavernAdapter,
  createTauriTavernAdapter,
  resolveHostAdapter,
} from '../../../runtime/core/host-adapter.js';

function makeContext() {
  const handlers = new Map();
  const source = {
    on(type, handler) {
      const list = handlers.get(type) || [];
      list.push(handler);
      handlers.set(type, list);
    },
    off(type, handler) {
      handlers.set(type, (handlers.get(type) || []).filter(item => item !== handler));
    },
    emit(type, ...args) {
      for (const handler of handlers.get(type) || []) handler(...args);
    },
  };
  return {
    handlers, source,
    context: {
      powerUserSettings: { theme: 'Vanilla' },
      eventSource: source,
      eventTypes: { MESSAGE_RECEIVED: 'message-received' },
      getRequestHeaders: () => ({ 'X-CSRF-Token': 'test-token' }),
      saveSettingsDebounced: async () => true,
    },
  };
}
function installThemeSelect(document, values = ['Vanilla', 'Cloudy']) {
  const select = document.createElement('select');
  select.id = 'themes';
  for (const value of values) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  }
  document.body.appendChild(select);
  return select;
}

test('ST adapter exposes the verified context, same-origin API and event contracts', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const { context, source } = makeContext();
  dom.window.SillyTavern = { getContext: () => context };
  const requests = [];
  dom.window.fetch = async (path, init) => {
    requests.push({ path, init });
    return { ok: true };
  };
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  assert.equal(adapter.id, 'st');
  assert.equal(adapter.getContext(), context);
  assert.deepEqual(adapter.getRequestHeaders(), { 'X-CSRF-Token': 'test-token' });
  assert.throws(() => adapter.fetch('https://evil.test/api/themes/delete'), /同源/);
  await adapter.fetch('/api/themes/delete', { method: 'POST' });
  assert.equal(requests[0].path, '/api/themes/delete');
  assert.equal(requests[0].init.credentials, 'same-origin');
  let received = 0;
  const unsubscribe = adapter.subscribe('MESSAGE_RECEIVED', () => received++);
  source.emit('message-received');
  assert.equal(received, 1);
  assert.equal(unsubscribe(), true);
  source.emit('message-received');
  assert.equal(received, 1);
  dom.window.close();
});

test('ST adapter reads native theme catalog and active theme without page reload', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const { context } = makeContext();
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.power_user = { theme: 'Cloudy' };
  const select = installThemeSelect(dom.window.document);
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  assert.deepEqual(adapter.listThemes().map(item => item.key), [
    JSON.stringify(['themes', 'Vanilla']),
    JSON.stringify(['themes', 'Cloudy']),
  ]);
  assert.equal(adapter.getActiveTheme(), 'Cloudy');
  adapter.withThemeControl(control => {
    control.value = 'Vanilla';
    control.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  assert.equal(select.value, 'Vanilla');
  dom.window.close();
});

test('TT adapter waits for ABI 2 and quietly mounts a parked theme control then restores drawer residency', async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="user-settings-block" data-tt-runtime-slot-id="settings-slot"></div></body></html>', { url: 'https://tt.test/' });
  const { context } = makeContext();
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.__TAURITAVERN__ = { abiVersion: 2, ready: Promise.resolve(true) };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'mobile' };
  const storeCalls = [];
  const store = {
    async tryGetJson(args) { storeCalls.push(['tryGetJson', args]); return { found: false }; },
    async getJson(args) { storeCalls.push(['getJson', args]); return null; },
    async setJson(args) { storeCalls.push(['setJson', args]); return true; },
    async listKeys(args) { storeCalls.push(['listKeys', args]); return []; },
    async getBlob(args) { storeCalls.push(['getBlob', args]); return new Blob(); },
    async setBlob(args) { storeCalls.push(['setBlob', args]); return true; },
  };
  dom.window.__TAURITAVERN__.api = { extension: { store } };
  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  assert.equal(adapter.id, 'tt');
  assert.equal(adapter.getInfo().hostKind, 'mobile');
  assert.equal(adapter.getInfo().extensionStoreAvailable, true);
  assert.equal(adapter.getExtensionStore(), store);
  assert.throws(() => adapter.listThemes(), /主题控件当前不可用/);
  assert.equal(adapter.getInfo().themeControlAvailable, false);
  assert.deepEqual(storeCalls, [], 'capability discovery must not perform storage reads or writes');
  assert.equal(dom.window.document.getElementById('user-settings-block').dataset.ttRuntimeSlotId, 'settings-slot');
  dom.window.close();
});



test('TT adapter rejects an incomplete extension storage implementation', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tt.test/' });
  const { context } = makeContext();
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.__TAURITAVERN__ = {
    abiVersion: 2, ready: Promise.resolve(true),
    api: { extension: { store: { getJson() {} } } },
  };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'desktop' };
  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  assert.equal(adapter.getInfo().extensionStoreAvailable, false);
  assert.throws(() => adapter.getExtensionStore(), /缺少已验证方法/);
  dom.window.close();
});

test('TT adapter rejects an unverified parked-panel control instead of guessing a runtime API', async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="user-settings-block" data-tt-runtime-slot-id="settings-slot"></div></body></html>', { url: 'https://tt.test/' });
  const { context } = makeContext();
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.__TAURITAVERN__ = { abiVersion: 2, ready: Promise.resolve(true) };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'mobile' };
  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  assert.equal(adapter.getInfo().themeControlAvailable, false);
  assert.throws(() => adapter.listThemes(), /主题控件当前不可用/);
  dom.window.close();
});

test('host resolution fails closed for unknown Tauri runtimes and unsupported TT ABI', async () => {
  const unknown = new JSDOM('<!doctype html><html><body></body></html>');
  unknown.window.__TAURI_INTERNALS__ = {};
  await assert.rejects(resolveHostAdapter(unknown.window), /未知 Tauri/);
  const unsupported = new JSDOM('<!doctype html><html><body></body></html>');
  unsupported.window.__TAURITAVERN__ = { abiVersion: 1, ready: Promise.resolve(true) };
  unsupported.window.__TAURITAVERN_HOST__ = { kind: 'desktop' };
  unsupported.window.SillyTavern = { getContext: () => makeContext().context };
  await assert.rejects(resolveHostAdapter(unsupported.window), /未验证的 TT ABI/);
  unknown.window.close();
  unsupported.window.close();
});
