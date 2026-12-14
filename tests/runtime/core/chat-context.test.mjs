import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createSillyTavernAdapter } from '../../../runtime/core/host-adapter.js';

function makeHost(dom) {
  const handlers = new Map();
  const source = {
    on(type, handler) {
      const list = handlers.get(type) || new Set();
      list.add(handler);
      handlers.set(type, list);
    },
    removeListener(type, handler) { handlers.get(type)?.delete(handler); },
    emit(type, ...args) { for (const handler of [...(handlers.get(type) || [])]) handler(...args); },
    count(type) { return handlers.get(type)?.size || 0; },
  };
  const context = {
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'test' }),
    characterId: 0,
    groupId: null,
    chatId: 'chat-a',
    characters: [{ avatar: 'alice.png', name: 'Alice' }],
    chat: [{ mes: 'hello', is_user: true, extra: { gen_id: 'g1' } }],
    eventSource: source,
    eventTypes: {
      CHAT_CHANGED: 'chat-changed',
      CHAT_LOADED: 'chat-loaded',
      MESSAGE_RECEIVED: 'message-received',
      SETTINGS_UPDATED: 'settings-updated',
      PRESET_RENAMED: 'preset-renamed',
    },
    executeSlashCommandsWithOptions: async command => command,
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  return { context, source, adapter: createSillyTavernAdapter(dom.window, dom.window.document) };
}

test('Chat Context is module-scoped, emits chat lifecycle and host events, then revokes on stop', async () => {
  const dom = new JSDOM('<!doctype html><html><body><main><div id="chat"></div></main></body></html>', {
    url: 'https://st.test/',
  });
  const host = makeHost(dom);
  let mapCalls = 0;
  const nativeMap = host.context.chat.map.bind(host.context.chat);
  host.context.chat.map = (...args) => { mapCalls++; return nativeMap(...args); };
  const identityOnly = host.adapter.getChatIdentity();
  assert.equal(identityOnly.chatKey, 'character:0:chat-a');
  assert.equal(mapCalls, 0, 'identity reads must not map the full chat');
  const originalAdapter = host.adapter;
  let fullSnapshotReads = 0;
  let identityReads = 0;
  let summaryReads = 0;
  host.adapter = Object.freeze({
    ...originalAdapter,
    getChatSnapshot(...args) {
      fullSnapshotReads++;
      return originalAdapter.getChatSnapshot(...args);
    },
    getChatIdentity(...args) {
      identityReads++;
      return originalAdapter.getChatIdentity(...args);
    },
    getChatSummary(...args) {
      summaryReads++;
      return originalAdapter.getChatSummary(...args);
    },
  });
  const stopButton = dom.window.document.createElement('button');
  stopButton.id = 'mes_stop';
  stopButton.style.display = 'block';
  stopButton.getClientRects = () => [{ width: 1, height: 1 }];
  dom.window.document.body.appendChild(stopButton);

  const core = createTLECoreRuntime({
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    hostAdapter: host.adapter,
    version: '0.3.377',
  });
  let view;
  let active;
  let role;
  let generating;
  let slashResult;
  let summary;
  const lifecycle = [];
  let messageEvents = 0;
  let settingsEvents = 0;
  let presetRenameEvents = 0;
  core.register({
    id: 'session.floor',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:chat-context'],
    async init(context) {
      view = context.services.get('chat-context');
      active = view.getActive();
      summary = view.getSummary();
      assert.deepEqual(view.getIdentity(), {
        chatKey: 'character:0:chat-a',
        ownerType: 'character',
        ownerId: '0',
        currentChatId: 'chat-a',
        lastMessageId: 0,
      });
      role = view.getCurrentRole();
      generating = view.isGenerating();
      slashResult = await view.executeSlashCommand('/hide 1-2', active.chatKey);
      view.subscribeLifecycle(event => lifecycle.push(event));
      view.subscribeEvents(['MESSAGE_RECEIVED'], () => messageEvents++);
      view.subscribeEvents(['SETTINGS_UPDATED'], () => settingsEvents++);
      view.subscribeEvents(['PRESET_RENAMED'], () => presetRenameEvents++);
    },
  });

  await core.start('session.floor');
  assert.equal(active.chatKey, 'character:0:chat-a');
  assert.equal(active.lastMessageId, 0);
  assert.equal(active.chat[0].gen_id, 'g1');
  assert.deepEqual(summary.hiddenMessageIds, []);
  assert.equal(summary.messageCount, 1);
  assert.equal(summary.chatKey, 'character:0:chat-a');
  assert.equal(summaryReads, 1);
  assert.deepEqual(role, { key: 'alice.png', name: 'Alice' });
  assert.equal(generating, true);
  assert.equal(slashResult, '/hide 1-2');
  assert.equal(host.source.count('chat-changed'), 1, 'Core Chat Tools and feature lifecycle handlers share one host listener');
  assert.equal(host.source.count('chat-loaded'), 1);
  assert.equal(host.source.count('message-received'), 1);
  assert.equal(host.source.count('settings-updated'), 1);
  assert.equal(host.source.count('preset-renamed'), 1);

  const snapshotsBeforeLifecycle = fullSnapshotReads;
  const identitiesBeforeLifecycle = identityReads;
  host.source.emit('chat-changed');
  host.source.emit('chat-loaded');
  host.source.emit('message-received', { id: 1 });
  host.source.emit('settings-updated');
  host.source.emit('preset-renamed', { apiId: 'openai', oldName: 'Preset A', newName: 'Preset B' });
  const replacement = dom.window.document.createElement('div');
  replacement.id = 'chat';
  dom.window.document.getElementById('chat').replaceWith(replacement);
  await new Promise(resolve => dom.window.setTimeout(resolve, 0));

  assert.deepEqual(lifecycle.map(event => event.type), ['chat-changed', 'chat-loaded', 'chat-root-changed']);
  assert.equal(messageEvents, 1);
  assert.equal(settingsEvents, 1);
  assert.equal(presetRenameEvents, 1);
  assert.equal(lifecycle[0].chatKey, 'character:0:chat-a');
  assert.equal(lifecycle[0].lastMessageId, 0);
  assert.equal(fullSnapshotReads, snapshotsBeforeLifecycle,
    'CHAT_CHANGED / CHAT_LOADED / chat-root-changed must not clone the full chat');
  assert.ok(identityReads > identitiesBeforeLifecycle,
    'lifecycle fan-out uses the lightweight identity interface');

  await core.stop('session.floor');
  assert.equal(host.source.count('chat-changed'), 1, 'stopping one subscriber keeps the shared listener while Core Chat Tools remains active');
  assert.equal(host.source.count('chat-loaded'), 1);
  assert.equal(host.source.count('message-received'), 0);
  assert.equal(host.source.count('settings-updated'), 0);
  assert.equal(host.source.count('preset-renamed'), 0);
  assert.throws(() => view.getActive(), /生命周期已结束|失效/);
  host.source.emit('chat-changed');
  host.source.emit('message-received');
  const later = dom.window.document.createElement('div');
  later.id = 'chat';
  replacement.replaceWith(later);
  await new Promise(resolve => dom.window.setTimeout(resolve, 0));
  assert.equal(lifecycle.length, 3);
  assert.equal(messageEvents, 1);
  assert.equal(settingsEvents, 1);
  assert.equal(presetRenameEvents, 1);

  await core.destroy();
  assert.equal(host.source.count('chat-changed'), 0);
  assert.equal(host.source.count('chat-loaded'), 0);
  dom.window.close();
});

test('Chat Context fails closed when the host does not expose chat snapshot APIs', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, version: '0.3.377',
  });
  let view;
  core.register({
    id: 'session.mask',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:chat-context'],
    init(context) { view = context.services.get('chat-context'); },
  });
  await core.start('session.mask');
  assert.throws(() => view.getActive(), /不支持能力：getChatSnapshot/);
  await core.destroy();
  dom.window.close();
});


test('Chat Context marks a closed empty chat inactive without reading a full snapshot', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://st.test/' });
  const host = makeHost(dom);
  const originalAdapter = host.adapter;
  let fullSnapshotReads = 0;
  let identityReads = 0;
  host.adapter = Object.freeze({
    ...originalAdapter,
    getChatSnapshot(...args) {
      fullSnapshotReads++;
      return originalAdapter.getChatSnapshot(...args);
    },
    getChatIdentity(...args) {
      identityReads++;
      return originalAdapter.getChatIdentity(...args);
    },
  });
  const core = createTLECoreRuntime({
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    hostAdapter: host.adapter,
    version: '0.3.377',
  });
  const lifecycle = [];
  core.register({
    id: 'session.floor',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:chat-context'],
    init(context) {
      context.services.get('chat-context').subscribeLifecycle(event => lifecycle.push(event));
    },
  });
  await core.start('session.floor');
  host.context.chatId = '';
  host.context.chat = [];
  host.source.emit('chat-changed');
  assert.equal(lifecycle.at(-1)?.chatKey, null);
  assert.ok(identityReads > 0);
  assert.equal(fullSnapshotReads, 0);
  await core.destroy();
  dom.window.close();
});
