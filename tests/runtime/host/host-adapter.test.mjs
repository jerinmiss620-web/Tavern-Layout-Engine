import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  createSillyTavernAdapter,
  createTauriTavernAdapter,
  resolveHostAdapter,
  resolveCoreHostContext,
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


test('host adapter returns a frozen zero-based chat snapshot and current role identity', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const context = {
    getRequestHeaders: () => ({}),
    characterId: 0,
    groupId: null,
    chatId: 'scene-7',
    characters: [{ avatar: 'alice.png', name: 'Alice' }],
    chat: [{ mes: 'hello', is_user: true, extra: { gen_id: 'g1', send_date: '2026-12-05' }, secret: 'must-not-leak' }],
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const snapshot = adapter.getChatSnapshot();
  assert.equal(snapshot.chatKey, 'character:0:scene-7');
  assert.equal(snapshot.lastMessageId, 0);
  assert.equal(snapshot.chat[0].mes, 'hello');
  assert.equal(snapshot.chat[0].gen_id, 'g1');
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.chat), true);
  assert.equal(Object.isFrozen(snapshot.chat[0]), true);
  assert.equal('secret' in snapshot.chat[0], false);
  let mapCalls = 0;
  const nativeMap = context.chat.map.bind(context.chat);
  context.chat.map = (...args) => { mapCalls++; return nativeMap(...args); };
  context.chat[0].is_system = true;
  const summary = adapter.getChatSummary();
  assert.deepEqual(summary.hiddenMessageIds, [0]);
  assert.equal(summary.messageCount, 1);
  assert.equal(mapCalls, 0, 'summary reads must not clone the full message list');
  assert.deepEqual(adapter.getCurrentRole(), { key: 'alice.png', name: 'Alice' });
  context.groupId = 'group-2';
  assert.equal(adapter.getCurrentRole(), null);
  assert.equal(adapter.getChatSnapshot().chatKey, 'group:group-2:scene-7');
  dom.window.close();
});

test('host adapter reads active chat identity without requiring the message array', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const context = {
    getRequestHeaders: () => ({}),
    characterId: 0,
    groupId: null,
    chatId: 'empty-scene',
    characters: [{ avatar: 'alice.png', name: 'Alice' }],
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  assert.equal(adapter.getChatIdentity().chatKey, 'character:0:empty-scene');
  assert.equal(adapter.getChatSnapshot(), null, 'full snapshots still require an actual message array');
  assert.equal(adapter.getChatSummary().messageCount, 0, 'summary safely handles a host without a message array');
  context.chatId = '';
  assert.equal(adapter.getChatIdentity(), null, 'a closed empty chat has no active identity');
  dom.window.close();
});

test('host adapter rejects stale slash-command chat identity before invoking the native executor', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  let calls = 0;
  const context = {
    getRequestHeaders: () => ({}),
    characterId: 0,
    groupId: null,
    chatId: 'scene-7',
    characters: [{ avatar: 'alice.png', name: 'Alice' }],
    chat: [],
    executeSlashCommandsWithOptions: async command => { calls++; return command; },
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  await assert.rejects(adapter.executeSlashCommand('/hide 1-2', 'character:0:other-chat'), /聊天已切换/);
  assert.equal(calls, 0);
  assert.equal(await adapter.executeSlashCommand('/hide 1-2', 'character:0:scene-7'), '/hide 1-2');
  assert.equal(calls, 1);
  dom.window.close();
});

test('host adapter reports only actual #chat root replacements and disconnects its observer', async () => {
  const dom = new JSDOM('<!doctype html><html><body><main><div id="chat"></div></main></body></html>', { url: 'https://st.test/' });
  dom.window.SillyTavern = { getContext: () => ({ getRequestHeaders: () => ({}) }) };
  dom.window.fetch = async () => ({ ok: true });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const changes = [];
  const disconnect = adapter.observeChatRoot(change => changes.push(change));
  const next = dom.window.document.createElement('div');
  next.id = 'chat';
  dom.window.document.getElementById('chat').replaceWith(next);
  await new Promise(resolve => dom.window.setTimeout(resolve, 0));
  assert.deepEqual(changes, [{ hadRoot: true, hasRoot: true }]);
  disconnect();
  const later = dom.window.document.createElement('div');
  later.id = 'chat';
  next.replaceWith(later);
  await new Promise(resolve => dom.window.setTimeout(resolve, 0));
  assert.equal(changes.length, 1);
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

test('Host Adapter permits the verified root /script.js module and rejects arbitrary root imports', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  dom.window.SillyTavern = { getContext: () => makeContext().context };
  dom.window.fetch = async () => ({ ok: true });
  const imported = [];
  dom.window.Function = () => url => {
    imported.push(url);
    return Promise.resolve({ getCurrentChatId: () => 'chat-1' });
  };
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const module = await adapter.importHostModule('/script.js');
  assert.equal(module.getCurrentChatId(), 'chat-1');
  await adapter.importHostModule('/scripts/group-chats.js');
  assert.deepEqual(imported, [
    'https://st.test/script.js',
    'https://st.test/scripts/group-chats.js',
  ]);
  assert.throws(() => adapter.importHostModule('/settings.js'), /仅允许导入酒馆/);
  assert.throws(() => adapter.importHostModule('/scripts/unverified.js'), /仅允许导入酒馆/);
  dom.window.close();
});

test('TT ABI 1 is accepted for the verified base host while ABI 2 extension storage remains unavailable', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tt.test/' });
  const { context } = makeContext();
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  let mainReady = false;
  dom.window.__TAURITAVERN__ = {
    abiVersion: 1,
    ready: null,
  };
  // TT 2.3 / ABI 1 predates __TAURITAVERN_HOST__; the base adapter must
  // remain available without guessing the device class.
  dom.window.__TAURITAVERN_MAIN_READY__ = Promise.resolve().then(() => { mainReady = true; });
  const adapter = await resolveHostAdapter(dom.window);
  assert.equal(mainReady, true, 'ABI 1 must await the public main-ready fallback when runtime.ready is null');
  assert.equal(adapter.id, 'tt');
  assert.equal(adapter.getInfo().runtimeAbi, 1);
  assert.equal(adapter.getInfo().hostKind, 'unknown');
  assert.equal(adapter.getHostKind(), 'unknown');
  assert.equal(adapter.getInfo().extensionStoreAvailable, false);
  assert.throws(() => adapter.getExtensionStore(), /缺少已验证方法/);
  dom.window.close();
});

test('TT adapter reads an explicit host identity from the top-level window when available', async () => {
  const { context } = makeContext();
  const topWindow = { __TAURITAVERN_HOST__: { platform: 'ios', kind: 'mobile' } };
  const document = { documentElement: {}, getElementById: () => null };
  const hostWindow = {
    __TAURITAVERN__: { abiVersion: 2, ready: Promise.resolve(true) },
    SillyTavern: { getContext: () => context },
    fetch: async () => ({ ok: true }),
    document,
    top: topWindow,
    parent: null,
  };
  const adapter = await createTauriTavernAdapter(hostWindow, document);
  assert.equal(adapter.getHostKind(), 'mobile');
  assert.equal(adapter.getInfo().hostKind, 'mobile');
});

test('host resolution fails closed for unknown Tauri runtimes and unsupported TT ABI', async () => {
  const unknown = new JSDOM('<!doctype html><html><body></body></html>');
  unknown.window.__TAURI_INTERNALS__ = {};
  await assert.rejects(resolveHostAdapter(unknown.window), /未知 Tauri/);
  const unsupported = new JSDOM('<!doctype html><html><body></body></html>');
  unsupported.window.__TAURITAVERN__ = {
    abiVersion: 3, ready: Promise.resolve(true), invoke: { safeInvoke: async () => ({}) },
  };
  unsupported.window.__TAURITAVERN_HOST__ = { kind: 'desktop' };
  await assert.rejects(resolveHostAdapter(unsupported.window), /未验证的 TT ABI/);
  unknown.window.close();
  unsupported.window.close();
});


test('ST and TT adapters read only the Tavern Helper global-variable scope', async () => {
  const variables = {
    squirrel_theme_bg_bindings: {
      'Cloudy Sky': 'sky.jpg|sky-alt.jpg',
    },
  };
  const stDom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const stContext = { getRequestHeaders: () => ({}) };
  stDom.window.SillyTavern = { getContext: () => stContext };
  stDom.window.fetch = async () => ({ ok: true });
  const stCalls = [];
  stDom.window.getVariables = options => {
    stCalls.push(options);
    return variables;
  };
  const stAdapter = createSillyTavernAdapter(stDom.window, stDom.window.document);
  assert.deepEqual(stAdapter.getGlobalVariables(), variables);
  assert.deepEqual(stCalls, [{ type: 'global' }]);
  delete stDom.window.getVariables;
  assert.throws(stAdapter.getGlobalVariables, error =>
    error?.code === 'TLE_HOST_CAPABILITY_UNSUPPORTED' &&
    error?.capability === 'variables:global-read');

  stDom.window.TavernHelper = {
    getVariables({ type }) { assert.equal(type, 'global'); return this.data; }, data: variables,
  };
  assert.deepEqual(stAdapter.getGlobalVariables(), variables);
  const ttDom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tt.test/' });
  const ttContext = { getRequestHeaders: () => ({}) };
  ttDom.window.SillyTavern = { getContext: () => ttContext };
  ttDom.window.fetch = async () => ({ ok: true });
  ttDom.window.__TAURITAVERN__ = { abiVersion: 2, ready: Promise.resolve(true) };
  ttDom.window.__TAURITAVERN_HOST__ = { kind: 'desktop' };
  const ttCalls = [];
  ttDom.window.getVariables = options => {
    ttCalls.push(options);
    return variables;
  };
  const ttAdapter = await createTauriTavernAdapter(ttDom.window, ttDom.window.document);
  assert.deepEqual(ttAdapter.getGlobalVariables(), variables);
  assert.deepEqual(ttCalls, [{ type: 'global' }]);
  ttDom.window.close();
  stDom.window.close();
});


test('Core resolves TT host identity from the Loader handshake and canonical document.defaultView, not window.parent', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tt.test/' });
  const helperDom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://helper.test/' });
  const host = dom.window;
  const { context } = makeContext();
  host.SillyTavern = { getContext: () => context };
  host.fetch = async () => ({ ok: true });
  host.__TAURITAVERN__ = { abiVersion: 1, ready: null };
  host.__TAURITAVERN_MAIN_READY__ = Promise.resolve(true);
  host.__TAURITAVERN_HOST__ = { platform: 'ios', kind: 'mobile' };

  // Model the WebKit wrapper seen by the Loader: parent.document is valid,
  // but the actual host identity is attached to document.defaultView. The
  // child frame's parent WindowProxy is not itself proof of host identity.
  const parentDocument = {
    documentElement: host.document.documentElement,
    body: host.document.body,
    defaultView: host,
  };
  const parentWrapper = { document: parentDocument };
  Object.defineProperty(helperDom.window, 'parent', { configurable: true, get: () => parentWrapper });

  const resolved = resolveCoreHostContext(helperDom.window, helperDom.window, parentWrapper);
  assert.equal(resolved.scriptWindow, helperDom.window);
  assert.equal(resolved.hostWindow, host);
  assert.equal(resolved.hostDocument, host.document);
  const adapter = await resolveHostAdapter(resolved.hostWindow, resolved.hostDocument);
  assert.equal(adapter.id, 'tt');
  assert.equal(adapter.getInfo().runtimeAbi, 1);
  assert.equal(adapter.getInfo().hostKind, 'mobile');

  // Also verify the same canonical resolution if the lexical bridge argument
  // is absent in a script-evaluation context.
  const fallbackResolved = resolveCoreHostContext(helperDom.window, helperDom.window, null);
  assert.equal(fallbackResolved.hostWindow, host);
  assert.equal(fallbackResolved.hostDocument, host.document);

  helperDom.window.close();
  dom.window.close();
});

test('host adapter observeChatRoot ignores mutations inside #chat and detects lazy #chat mount', async () => {
  const dom = new JSDOM('<!doctype html><html><body><main><div id="chat"></div></main></body></html>', { url: 'https://st.test/' });
  dom.window.SillyTavern = { getContext: () => ({ getRequestHeaders: () => ({}) }) };
  dom.window.fetch = async () => ({ ok: true });
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const originalGetById = dom.window.document.getElementById.bind(dom.window.document);
  let chatLookups = 0;
  dom.window.document.getElementById = id => {
    if (id === 'chat') chatLookups++;
    return originalGetById(id);
  };
  const changes = [];
  const disconnect = adapter.observeChatRoot(change => changes.push(change));
  chatLookups = 0;
  const msg = dom.window.document.createElement('div');
  msg.className = 'mes';
  originalGetById('chat').appendChild(msg);
  await new Promise(resolve => dom.window.setTimeout(resolve, 20));
  assert.equal(chatLookups, 0, 'mutations inside #chat must not wake the root observer');
  assert.deepEqual(changes, []);
  disconnect();

  // Also verify lazy #chat insertion when #chat does not exist initially.
  originalGetById('chat').remove();
  const lazyDisconnect = adapter.observeChatRoot(change => changes.push(change));
  const lazyChat = dom.window.document.createElement('div');
  lazyChat.id = 'chat';
  dom.window.document.querySelector('main').appendChild(lazyChat);
  await new Promise(resolve => dom.window.setTimeout(resolve, 20));
  assert.deepEqual(changes, [{ hadRoot: false, hasRoot: true }]);
  lazyDisconnect();
  dom.window.close();
});
