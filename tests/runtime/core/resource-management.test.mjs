import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';

function response(data, ok = true, status = ok ? 200 : 500) {
  return { ok, status, async json() { return data; } };
}
function makeContext() {
  const emitted = [];
  const pins = {
    [JSON.stringify(['alice.png', 'old-chat'])]: true,
    [JSON.stringify(['alice.png', 'active-chat'])]: true,
  };
  const accountStorage = {
    getItem(key) { return key === 'freesiaGalleryDetailPinnedChats' ? JSON.stringify(pins) : null; },
    setItem(key, value) {
      if (key === 'freesiaGalleryDetailPinnedChats') {
        for (const key of Object.keys(pins)) delete pins[key];
        Object.assign(pins, JSON.parse(value));
      }
    },
  };
  const context = {
    characterId: 0, groupId: null,
    characters: [{ avatar: 'alice.png', name: 'Alice', chat: 'old-chat', shallow: true }],
    chatMetadata: { custom_background: 'url("/backgrounds/chat-bg.png")' },
    accountStorage, eventTypes: { CHAT_DELETED: 'chat-deleted' },
    eventSource: { async emit(type, value) { emitted.push([type, value]); } },
  };
  return { context, emitted, pins };
}
function makeHost(dom, options = {}) {
  const bundle = options.contextBundle || makeContext();
  const { context, emitted, pins } = bundle;
  const calls = [];
  let backgrounds = (options.backgrounds || [
    { filename: 'global-bg.png' },
    { filename: 'chat-bg.png' },
    { filename: 'unused-bg.png', isAnimated: true },
  ]).map(item => ({ ...item }));
  let activeBackgroundName = options.activeBackgroundName || 'global-bg.png';
  let currentChatId = options.currentChatId || 'active-chat';
  let chats = [
    { file_name: 'old-chat.jsonl', file_size: '12 KB', message_count: 12, last_mes: 1700000000, preview_message: 'old preview' },
    { file_name: 'active-chat.jsonl', file_size: '8 KB', message_count: 8, last_mes: 1700000100, preview_message: 'active preview' },
  ];
  const pointerUpdates = [];
  let backgroundRefreshes = 0;
  let unshallowCalls = 0;
  const imported = [];
  const adapter = Object.freeze({
    id: options.id || 'st',
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    getInfo() {
      return Object.freeze({ id: options.id || 'st', hostKind: options.id === 'tt' ? 'mobile' : 'web', extensionStoreAvailable: false });
    },
    getHostKind() { return options.id === 'tt' ? 'mobile' : 'web'; },
    getContext() { return context; },
    subscribe() { return () => {}; },
    getRequestHeaders() { return { 'Content-Type': 'application/json', 'X-Test': 'host' }; },
    async fetch(path, init) {
      calls.push({ path, init, body: init?.body ? JSON.parse(init.body) : null });
      if (path === '/api/backgrounds/all') return response({ images: backgrounds });
      if (path === '/api/backgrounds/delete') {
        const deletedName = calls.at(-1).body.bg;
        backgrounds = backgrounds.filter(item => item.filename !== deletedName);
        const nextActive = options.activateBackgroundAfterDelete?.[deletedName];
        if (nextActive) activeBackgroundName = nextActive;
        return response({ deleted: true });
      }
      if (path === '/api/chats/search') return response(chats);
      if (path === '/api/chats/delete') {
        chats = chats.filter(item => item.file_name !== calls.at(-1).body.chatfile);
        return response({ deleted: true });
      }
      if (path === '/api/characters/merge-attributes') {
        pointerUpdates.push(calls.at(-1).body);
        if (options.failPointerUpdate) return response({ error: 'pointer update failed' }, false, 500);
        return response({ updated: true });
      }
      throw new Error('unexpected API ' + path);
    },
    async importHostModule(path) {
      imported.push(path);
      if (path === '/scripts/backgrounds.js') {
        return {
          background_settings: { get name() { return activeBackgroundName; } },
          getBackgroundPath: name => '/backgrounds/' + name,
          async getBackgrounds() { backgroundRefreshes++; },
        };
      }
      if (path === '/script.js') {
        return {
          async unshallowCharacter(index) {
            unshallowCalls++;
            context.characters[index].shallow = false;
            if (options.switchChatDuringUnshallow) currentChatId = options.switchChatDuringUnshallow;
          },
          getCurrentChatId() { return currentChatId; },
        };
      }
      throw new Error('unexpected script ' + path);
    },
    getCurrentRole() {
      return context.groupId == null
        ? { key: context.characters[context.characterId]?.avatar, name: 'Alice' } : null;
    },
    getChatSnapshot() {
      return context.groupId == null
        ? { ownerType: 'character', currentChatId }
        : { ownerType: 'group', currentChatId };
    },
    withThemeControl(action) { return action(null); },
    getThemeSelect() { return null; },
    listThemes() { return []; },
    getActiveTheme() { return ''; },
    saveSettingsDebounced: async () => true,
    resetActiveTheme: async () => true,
  });
  return {
    adapter, calls, imported, emitted, pins,
    get backgrounds() { return backgrounds; },
    get chats() { return chats; },
    get pointerUpdates() { return pointerUpdates; },
    get backgroundRefreshes() { return backgroundRefreshes; },
    get unshallowCalls() { return unshallowCalls; },
  };
}
async function createService(dom, adapter) {
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
  });
  let resources;
  core.register({
    id: 'organizer.resources', version: '1.0.0', apiVersion: 3,
    enabledByDefault: true, permissions: ['service:resource-management'],
    init(context) { resources = context.services.get('resource-management'); },
  });
  await core.startAll();
  return { core, get resources() { return resources; } };
}

test('resource management lists backgrounds and deletes only fresh, inactive entries without reload', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="bg_menu_content"></div></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const host = makeHost(dom);
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const list = await resources.listBackgrounds();
    assert.equal(list.length, 3);
    assert.equal(list.find(item => item.value === 'global-bg.png').active, true);
    assert.equal(list.find(item => item.value === 'chat-bg.png').active, true);
    assert.equal(list.find(item => item.value === 'unused-bg.png').detail, '动画背景');
    const result = await resources.deleteBackgrounds([
      list[0], list[1], list[2], { key: 'stale', value: 'deleted-elsewhere.png' },
    ]);
    assert.deepEqual(result.successfulKeys, [list[2].key]);
    assert.equal(result.skipped, 3);
    assert.equal(result.failed, 0);
    assert.equal(host.backgrounds.some(item => item.filename === 'unused-bg.png'), false);
    assert.equal(host.backgroundRefreshes, 1);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management lists character chats and deletes only verified non-current files', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  const host = makeHost(dom, { contextBundle: bundle });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const list = await resources.listCharacterChats('alice.png');
    assert.deepEqual(list.map(item => item.chatName), ['active-chat', 'old-chat']);
    assert.equal(list.find(item => item.chatName === 'old-chat').preview, 'old preview');
    const allChats = await resources.listCharacterChatFiles();
    assert.equal(allChats.totalCharacters, 1);
    assert.deepEqual(allChats.entries.map(item => item.chatName), ['active-chat', 'old-chat']);
    assert.equal(allChats.entries.find(item => item.chatName === 'active-chat').isCurrent, true);
    assert.equal(allChats.entries.find(item => item.chatName === 'old-chat').isCurrent, false);
    assert.equal(allChats.entries.find(item => item.chatName === 'old-chat').characterName, 'Alice');
    const result = await resources.deleteCharacterChats([
      { key: JSON.stringify(['alice.png', 'old-chat']), avatar: 'alice.png', chatName: 'old-chat', characterId: 0, characterName: 'Alice' },
      { key: JSON.stringify(['alice.png', 'active-chat']), avatar: 'alice.png', chatName: 'active-chat', characterId: 0, characterName: 'Alice' },
      { key: 'stale', avatar: 'alice.png', chatName: 'already-gone', characterId: 0, characterName: 'Alice' },
    ]);
    assert.deepEqual(result.successfulKeys, [JSON.stringify(['alice.png', 'old-chat'])]);
    assert.equal(result.skipped, 2);
    assert.equal(result.failed.length, 0);
    assert.equal(host.chats.some(item => item.file_name === 'old-chat.jsonl'), false);
    assert.equal(host.chats.some(item => item.file_name === 'active-chat.jsonl'), true);
    assert.deepEqual(host.pointerUpdates, [{ avatar: 'alice.png', chat: 'active-chat' }]);
    assert.equal(bundle.context.characters[0].chat, 'active-chat');
    assert.equal(bundle.context.characters[0].shallow, false);
    assert.equal(host.unshallowCalls, 1);
    assert.deepEqual(bundle.emitted, [['chat-deleted', 'old-chat']]);
    assert.equal(Object.hasOwn(bundle.pins, JSON.stringify(['alice.png', 'old-chat'])), false);
    assert.equal(Object.hasOwn(bundle.pins, JSON.stringify(['alice.png', 'active-chat'])), true);
    assert.ok(host.imported.includes('/script.js'));
    assert.ok(host.calls.some(call => call.path === '/api/chats/delete'));
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management uses the same verified API adapter in TT and rejects unsupported native managers', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tt.test/', pretendToBeVisual: true,
  });
  const host = makeHost(dom, { id: 'tt' });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const list = await resources.listBackgrounds();
    assert.equal(list.length, 3);
    assert.ok(host.calls.some(call => call.path === '/api/backgrounds/all'));
  } finally {
    await core.destroy();
    dom.window.close();
  }

  const unsupportedDom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tt.test/', pretendToBeVisual: true,
  });
  const hostUnsupported = makeHost(unsupportedDom, { id: 'tt' });
  const adapter = Object.freeze({
    ...hostUnsupported.adapter,
    async importHostModule() { return {}; },
  });
  const unsupported = await createService(unsupportedDom, adapter);
  try {
    await assert.rejects(unsupported.resources.listBackgrounds(), /背景管理器/);
    assert.equal(hostUnsupported.calls.length, 0);
  } finally {
    await unsupported.core.destroy();
    unsupportedDom.window.close();
  }
});


test('resource management rechecks each background before deleting it when active usage changes mid-batch', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="bg_menu_content"></div></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const host = makeHost(dom, {
    backgrounds: [{ filename: 'first.png' }, { filename: 'becomes-active.png' }],
    activeBackgroundName: 'unrelated.png',
    activateBackgroundAfterDelete: { 'first.png': 'becomes-active.png' },
  });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const list = await resources.listBackgrounds();
    const result = await resources.deleteBackgrounds(list);
    assert.deepEqual(result.successfulKeys, [list.find(item => item.value === 'first.png').key]);
    assert.equal(result.skipped, 1);
    assert.equal(host.backgrounds.some(item => item.filename === 'first.png'), false);
    assert.equal(host.backgrounds.some(item => item.filename === 'becomes-active.png'), true);
    assert.deepEqual(host.calls.filter(call => call.path === '/api/backgrounds/delete').map(call => call.body.bg), ['first.png']);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management rechecks the active character chat after asynchronous unshallow before deleting', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  const host = makeHost(dom, { contextBundle: bundle, switchChatDuringUnshallow: 'old-chat' });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const result = await resources.deleteCharacterChats([
      { key: JSON.stringify(['alice.png', 'old-chat']), avatar: 'alice.png', chatName: 'old-chat', characterId: 0, characterName: 'Alice' },
    ]);
    assert.deepEqual(result.successfulKeys, []);
    assert.equal(result.skipped, 1);
    assert.equal(result.failed.length, 0);
    assert.equal(host.chats.some(item => item.file_name === 'old-chat.jsonl'), true);
    assert.equal(host.calls.some(call => call.path === '/api/chats/delete'), false);
    assert.deepEqual(bundle.emitted, []);
    assert.equal(Object.hasOwn(bundle.pins, JSON.stringify(['alice.png', 'old-chat'])), true);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management does not mutate the in-memory default chat pointer when persistence fails', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  const host = makeHost(dom, { contextBundle: bundle, failPointerUpdate: true });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const result = await resources.deleteCharacterChats([
      { key: JSON.stringify(['alice.png', 'old-chat']), avatar: 'alice.png', chatName: 'old-chat', characterId: 0, characterName: 'Alice' },
    ]);
    assert.deepEqual(result.successfulKeys, [JSON.stringify(['alice.png', 'old-chat'])]);
    assert.equal(result.failed.length, 0);
    assert.equal(result.pointerWarnings.length, 1);
    assert.equal(bundle.context.characters[0].chat, 'old-chat');
    assert.equal(host.chats.some(item => item.file_name === 'old-chat.jsonl'), false);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management skips duplicate chat identities without issuing duplicate deletes', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  const host = makeHost(dom, { contextBundle: bundle });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const entry = { key: JSON.stringify(['alice.png', 'old-chat']), avatar: 'alice.png', chatName: 'old-chat', characterId: 0, characterName: 'Alice' };
    const result = await resources.deleteCharacterChats([entry, { ...entry }]);
    assert.deepEqual(result.successfulKeys, [entry.key]);
    assert.equal(result.skipped, 1);
    assert.equal(result.failed.length, 0);
    assert.equal(host.calls.filter(call => call.path === '/api/chats/delete').length, 1);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});
