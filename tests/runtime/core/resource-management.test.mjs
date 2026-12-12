import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createTauriTavernAdapter } from '../../../runtime/core/host-adapter.js';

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
    accountStorage, eventTypes: { CHAT_DELETED: 'chat-deleted', CHAT_RENAMED: 'chat-renamed' },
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
      if (path === '/api/backgrounds/rename') {
        const { old_bg: oldName, new_bg: newName } = calls.at(-1).body;
        if (options.renameStatus) return response({ error: 'rename unavailable' }, false, options.renameStatus);
        if (!backgrounds.some(item => item.filename === oldName)) return response({ error: 'source missing' }, false, 404);
        if (backgrounds.some(item => item.filename.toLocaleLowerCase() === newName.toLocaleLowerCase())) {
          return response({ error: 'target exists' }, false, 409);
        }
        const source = backgrounds.find(item => item.filename === oldName);
        if (options.renameBehavior === 'both') {
          backgrounds.push({ ...source, filename: newName });
        } else if (options.renameBehavior === 'missing') {
          backgrounds = backgrounds.filter(item => item.filename !== oldName);
        } else if (options.renameBehavior !== 'no-change') {
          backgrounds = backgrounds.map(item => item.filename === oldName ? { ...item, filename: newName } : item);
        }
        return response({ renamed: true });
      }
      if (path === '/api/backgrounds/delete') {
        const deletedName = calls.at(-1).body.bg;
        backgrounds = backgrounds.filter(item => item.filename !== deletedName);
        const nextActive = options.activateBackgroundAfterDelete?.[deletedName];
        if (nextActive) activeBackgroundName = nextActive;
        return response({ deleted: true });
      }
      if (path === '/api/chats/search') return response(chats);
      if (path === '/api/chats/get') return response([{ chat_metadata: { secret: 'metadata' } }, { name: 'Alice', mes: '<script>not executable</script>' }, { name: 'User', is_user: true, mes: 'last message' }]);
      if (path === '/api/chats/rename') {
        const { original_file, renamed_file } = calls.at(-1).body;
        chats = chats.map(item => item.file_name === original_file ? { ...item, file_name: renamed_file } : item);
        return response({ ok: true, sanitizedFileName: renamed_file.replace(/\.jsonl$/i, '') });
      }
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
        if (options.nativeModules?.['/script.js']) return options.nativeModules['/script.js'];
        return {
          async unshallowCharacter(index) {
            unshallowCalls++;
            context.characters[index].shallow = false;
            if (options.switchChatDuringUnshallow) currentChatId = options.switchChatDuringUnshallow;
          },
          getCurrentChatId() { return currentChatId; },
        };
      }
      if (options.nativeModules?.[path]) return options.nativeModules[path];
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
  let catalog;
  core.register({
    id: 'organizer.resources', version: '1.0.0', apiVersion: 3,
    enabledByDefault: true, permissions: ['service:resource-management'],
    init(context) { resources = context.services.get('resource-management'); },
  });
  core.register({
    id: 'test.resource-catalog', version: '1.0.0', apiVersion: 3,
    enabledByDefault: true, permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.startAll();
  return { core, get resources() { return resources; }, get catalog() { return catalog; } };
}

test('resource management exposes only same-origin verified native background preview URLs', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const host = makeHost(dom);
  const originalImport = host.adapter.importHostModule;
  host.adapter = Object.freeze({
    ...host.adapter,
    async importHostModule(path) {
      if (path === '/scripts/backgrounds.js') return {
        background_settings: { name: 'global-bg.png' },
        getBackgroundPath(name) {
          if (name === 'unused-bg.png') return '/backgrounds/' + name;
          if (name === 'chat-bg.png') return 'https://evil.example/' + name;
          return 'javascript:alert(1)';
        },
      };
      return originalImport(path);
    },
  });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const entries = await resources.listBackgrounds();
    assert.equal(entries.find(item => item.value === 'unused-bg.png').previewUrl,
      'https://st.test/backgrounds/unused-bg.png');
    assert.equal(entries.find(item => item.value === 'chat-bg.png').previewUrl, '');
    assert.equal(entries.find(item => item.value === 'global-bg.png').previewUrl, '');
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management uses TT native thumbnails and static previews for animated backgrounds', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tt.test/', pretendToBeVisual: true,
  });
  const { context } = makeContext();
  context.getRequestHeaders = () => ({ 'X-Test': 'tt' });
  dom.window.SillyTavern = { getContext: () => context };
  const thumbnailCalls = [];
  dom.window.__TAURITAVERN__ = {
    abiVersion: 2,
    ready: Promise.resolve(true),
    assets: {
      thumbnailUrl(type, file) {
        thumbnailCalls.push([type, file]);
        if (file === 'chat-bg.png') return 'https://evil.example/thumbnail?type=bg';
        return '/thumbnail?type=' + encodeURIComponent(type) + '&file=' + encodeURIComponent(file);
      },
    },
  };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'mobile' };
  dom.window.fetch = async path => {
    if (String(path).includes('/api/backgrounds/all')) {
      return response({ images: [
        { filename: 'global-bg.png' },
        { filename: 'chat-bg.png' },
        { filename: 'unused-bg.gif', isAnimated: true },
      ] });
    }
    throw new Error('unexpected TT API request: ' + path);
  };
  dom.window.Function = () => () => Promise.resolve({
    background_settings: { name: 'global-bg.png' },
    getBackgroundPath: name => '/backgrounds/' + name,
  });
  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  assert.equal(adapter.getThumbnailUrl('bg', 'chat-bg.png'), '',
    'the TT Host Adapter rejects cross-origin thumbnail URLs');
  const { core, resources } = await createService(dom, adapter);
  try {
    const entries = await resources.listBackgrounds();
    assert.equal(entries.find(item => item.value === 'global-bg.png').previewUrl,
      'https://tt.test/thumbnail?type=bg&file=global-bg.png');
    assert.equal(entries.find(item => item.value === 'chat-bg.png').previewUrl,
      'https://tt.test/backgrounds/chat-bg.png',
      'a rejected thumbnail URL falls back only to the verified same-origin native path');
    const animated = new URL(entries.find(item => item.value === 'unused-bg.gif').previewUrl);
    assert.equal(animated.pathname, '/thumbnail');
    assert.equal(animated.searchParams.get('type'), 'bg');
    assert.equal(animated.searchParams.get('file'), 'unused-bg.gif');
    assert.equal(animated.searchParams.get('static'), 'true',
      'animated backgrounds use TT static-preview mode');
    assert.deepEqual(thumbnailCalls.slice(1), [
      ['bg', 'global-bg.png'],
      ['bg', 'chat-bg.png'],
      ['bg', 'unused-bg.gif'],
    ]);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management accepts same-origin TT Tauri thumbnails and native background paths', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'tauri://localhost/', pretendToBeVisual: true,
  });
  const { context } = makeContext();
  context.getRequestHeaders = () => ({ 'X-Test': 'tt' });
  dom.window.SillyTavern = { getContext: () => context };
  const thumbnailCalls = [];
  dom.window.__TAURITAVERN__ = {
    abiVersion: 2,
    ready: Promise.resolve(),
    assets: {
      thumbnailUrl(type, file) {
        thumbnailCalls.push([type, file]);
        if (file === 'chat-bg.png') return 'https://evil.example/thumbnail?type=bg';
        if (file === 'foreign-bg.png') return 'tauri://evil.example/thumbnail?type=bg';
        return '/thumbnail?type=' + encodeURIComponent(type) + '&file=' + encodeURIComponent(file);
      },
    },
  };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'mobile' };
  dom.window.fetch = async path => {
    if (String(path).includes('/api/backgrounds/all')) {
      return response({ images: [
        { filename: 'global-bg.png' },
        { filename: 'chat-bg.png' },
        { filename: 'unused-bg.gif', isAnimated: true },
      ] });
    }
    throw new Error('unexpected TT API request: ' + path);
  };
  dom.window.Function = () => () => Promise.resolve({
    background_settings: { name: 'global-bg.png' },
    getBackgroundPath: name => '/backgrounds/' + name,
  });

  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  assert.equal(
    adapter.getThumbnailUrl('bg', 'global-bg.png'),
    'tauri://localhost/thumbnail?type=bg&file=global-bg.png',
    'TT Tauri same-origin thumbnail URLs are accepted',
  );
  assert.equal(
    adapter.getThumbnailUrl('bg', 'foreign-bg.png'),
    '',
    'TT Tauri thumbnail URLs with a different host are rejected',
  );
  assert.equal(
    adapter.getThumbnailUrl('bg', 'chat-bg.png'),
    '',
    'TT Tauri thumbnail URLs with a different protocol and origin are rejected',
  );

  const { core, resources } = await createService(dom, adapter);
  try {
    const entries = await resources.listBackgrounds();
    assert.equal(
      entries.find(item => item.value === 'global-bg.png').previewUrl,
      'tauri://localhost/thumbnail?type=bg&file=global-bg.png',
    );
    assert.equal(
      entries.find(item => item.value === 'chat-bg.png').previewUrl,
      'tauri://localhost/backgrounds/chat-bg.png',
      'a rejected thumbnail URL falls back to the same-origin native Tauri background path',
    );

    const animated = new URL(
      entries.find(item => item.value === 'unused-bg.gif').previewUrl
    );
    assert.equal(animated.protocol, 'tauri:');
    assert.equal(animated.pathname, '/thumbnail');
    assert.equal(animated.searchParams.get('type'), 'bg');
    assert.equal(animated.searchParams.get('file'), 'unused-bg.gif');
    assert.equal(
      animated.searchParams.get('static'),
      'true',
      'animated backgrounds use TT static-preview mode',
    );
    assert.deepEqual(thumbnailCalls.slice(3), [
      ['bg', 'global-bg.png'],
      ['bg', 'chat-bg.png'],
      ['bg', 'unused-bg.gif'],
    ]);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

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


test('resource management deletes character cards through the native API without deleting their chats', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  bundle.context.characters = [
    { avatar: 'alice.png', name: 'Alice', chat: 'main', shallow: false },
    { avatar: 'bob.png', name: 'Bob', chat: 'main', shallow: false },
  ];
  const calls = [];
  const native = {
    async deleteCharacter(avatars, options) {
      calls.push({ avatars, options });
      bundle.context.characters = bundle.context.characters.filter(item => !avatars.includes(item.avatar));
      return true;
    },
  };
  const host = makeHost(dom, { contextBundle: bundle, nativeModules: { '/script.js': native } });
  const { core, resources, catalog } = await createService(dom, host.adapter);
  try {
    const entries = await catalog.listForManagement('character');
    const result = await resources.deleteQuickResources('character', [entries[0]]);
    assert.deepEqual(calls, [{ avatars: ['alice.png'], options: { deleteChats: false } }]);
    assert.deepEqual(result.successfulKeys, ['alice.png']);
    assert.equal(result.failed, 0);
    assert.equal(bundle.context.characters.some(item => item.avatar === 'alice.png'), false);
    assert.equal(bundle.context.characters.some(item => item.avatar === 'bob.png'), true);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management revalidates character cards and verifies native deletion before reporting success', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  bundle.context.characters = [{ avatar: 'alice.png', name: 'Alice', shallow: false }];
  let deleteCalls = 0;
  const native = {
    async deleteCharacter() { deleteCalls++; return true; },
  };
  const host = makeHost(dom, { contextBundle: bundle, nativeModules: { '/script.js': native } });
  const { core, resources, catalog } = await createService(dom, host.adapter);
  try {
    const entries = await catalog.listForManagement('character');
    bundle.context.characters = [];
    const result = await resources.deleteQuickResources('character', entries);
    assert.equal(deleteCalls, 0);
    assert.deepEqual(result.successfulKeys, []);
    assert.equal(result.skipped, 1);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management protects GUI presets and deletes regular presets through the native manager', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body>' +
    '<select id="settings_preset_openai"><option value="GUI">GUI</option><option value="Custom">Custom</option></select>' +
    '</body></html>', { url: 'https://st.test/', pretendToBeVisual: true });
  const bundle = makeContext();
  const select = dom.window.document.getElementById('settings_preset_openai');
  const deleted = [];
  bundle.context.getPresetManager = apiId => ({
    async deletePreset(name) {
      deleted.push([apiId, name]);
      [...select.options].find(option => option.textContent.trim() === name)?.remove();
      return true;
    },
  });
  const host = makeHost(dom, { contextBundle: bundle });
  const { core, resources, catalog } = await createService(dom, host.adapter);
  try {
    const entries = await catalog.listForManagement('preset');
    const result = await resources.deleteQuickResources('preset', entries);
    assert.deepEqual(deleted, [['openai', 'Custom']]);
    assert.equal(result.successfulKeys.length, 1);
    assert.equal(result.skipped, 1);
    assert.equal(result.failed, 0);
    assert.deepEqual([...select.options].map(option => option.textContent.trim()), ['GUI']);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management deletes reasoning formats with the reasoning preset manager', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body>' +
    '<div id="AdvancedFormatting"><select id="reasoning_select">' +
    '<option value="GUI">GUI</option><option value="Chain">Chain of Thought</option>' +
    '</select></div></body></html>', { url: 'https://st.test/', pretendToBeVisual: true });
  const bundle = makeContext();
  const select = dom.window.document.getElementById('reasoning_select');
  const deleted = [];
  bundle.context.getPresetManager = apiId => ({
    async deletePreset(name) {
      deleted.push([apiId, name]);
      [...select.options].find(option => option.textContent.trim() === name)?.remove();
      return true;
    },
  });
  const host = makeHost(dom, { contextBundle: bundle });
  const { core, resources, catalog } = await createService(dom, host.adapter);
  try {
    const entries = await catalog.listForManagement('reasoning');
    const result = await resources.deleteQuickResources('reasoning', entries);
    assert.deepEqual(deleted, [['reasoning', 'Chain of Thought']]);
    assert.equal(result.successfulKeys.length, 1);
    assert.equal(result.skipped, 1);
    assert.equal(result.failed, 0);
    assert.deepEqual([...select.options].map(option => option.value), ['GUI']);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management deletes User Persona through the native slash-command executor and verifies removal', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  bundle.context.powerUserSettings = {
    personas: { 'writer.png': 'Writer', 'editor.png': 'Editor' },
    persona_descriptions: {},
  };
  const commands = [];
  bundle.context.executeSlashCommandsWithOptions = async command => {
    commands.push(command);
    delete bundle.context.powerUserSettings.personas['writer.png'];
    return { isError: false };
  };
  const host = makeHost(dom, {
    contextBundle: bundle,
    nativeModules: { '/scripts/personas.js': { user_avatar: 'writer.png' } },
  });
  const { core, resources, catalog } = await createService(dom, host.adapter);
  try {
    const entries = await catalog.listForManagement('persona');
    const writer = entries.find(item => item.value === 'writer.png');
    const result = await resources.deleteQuickResources('persona', [writer]);
    assert.deepEqual(commands, ['/persona-delete persona="writer.png" silent=true']);
    assert.deepEqual(result.successfulKeys, ['writer.png']);
    assert.equal(result.failed, 0);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management reports a failed User Persona deletion instead of claiming success', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  bundle.context.powerUserSettings = { personas: { 'writer.png': 'Writer' }, persona_descriptions: {} };
  bundle.context.executeSlashCommandsWithOptions = async () => ({ isAborted: true, abortReason: 'cancelled' });
  const host = makeHost(dom, {
    contextBundle: bundle,
    nativeModules: { '/scripts/personas.js': { user_avatar: 'writer.png' } },
  });
  const { core, resources, catalog } = await createService(dom, host.adapter);
  try {
    const entries = await catalog.listForManagement('persona');
    const result = await resources.deleteQuickResources('persona', entries);
    assert.deepEqual(result.successfulKeys, []);
    assert.equal(result.failed, 1);
    assert.match(result.failures[0].message, /cancelled/);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});


test('resource management deletes World Info through the native API and persists extra-link cleanup before reporting success', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><select id="world_info" multiple><option value="a">Book A</option><option value="b">Book B</option></select></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  bundle.context.characters = [{ avatar: 'alice.png', name: 'Alice', shallow: false, data: { extensions: { world: 'Book B' } } }];
  let saves = 0;
  bundle.context.saveSettingsDebounced = async () => { saves++; return true; };
  const worldNames = ['Book A', 'Book B'];
  const worldInfo = {
    globalSelect: ['Book B'],
    charLore: [
      { name: 'alice', extraBooks: ['Book A', 'Book C'] },
      { name: 'orphan', extraBooks: ['Book A'] },
    ],
  };
  const deleted = [];
  const native = {
    world_names: worldNames, world_info: worldInfo, selected_world_info: ['Book B'],
    async deleteWorldInfo(name) {
      deleted.push(name);
      const index = worldNames.indexOf(name);
      if (index >= 0) worldNames.splice(index, 1);
      return true;
    },
  };
  const host = makeHost(dom, { contextBundle: bundle, nativeModules: { '/scripts/world-info.js': native } });
  const { core, resources, catalog } = await createService(dom, host.adapter);
  try {
    const entries = await catalog.listForManagement('worldInfo');
    const bookA = entries.find(item => item.value === 'Book A');
    assert.ok(bookA);
    const result = await resources.deleteQuickResources('worldInfo', [bookA]);
    assert.deepEqual(deleted, ['Book A']);
    assert.deepEqual(result.successfulKeys, [bookA.key]);
    assert.equal(result.failed, 0);
    assert.equal(saves, 1);
    assert.deepEqual(worldInfo.charLore, [{ name: 'alice', extraBooks: ['Book C'] }]);
    assert.deepEqual(result.refreshed.map(item => item.value), ['Book B']);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management restores World Info extra links when native deletion is not confirmed', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><select id="world_info" multiple><option value="a">Book A</option></select></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const bundle = makeContext();
  bundle.context.characters = [{ avatar: 'alice.png', name: 'Alice', shallow: false, data: { extensions: { world: 'Book A' } } }];
  let saves = 0;
  bundle.context.saveSettingsDebounced = async () => { saves++; return true; };
  const worldNames = ['Book A'];
  const originalLinks = [{ name: 'alice', extraBooks: ['Book A'] }];
  const worldInfo = { globalSelect: [], charLore: originalLinks.map(item => ({ ...item, extraBooks: [...item.extraBooks] })) };
  const native = {
    world_names: worldNames, world_info: worldInfo, selected_world_info: [],
    async deleteWorldInfo() { return false; },
  };
  const host = makeHost(dom, { contextBundle: bundle, nativeModules: { '/scripts/world-info.js': native } });
  const { core, resources, catalog } = await createService(dom, host.adapter);
  try {
    const entries = await catalog.listForManagement('worldInfo');
    const result = await resources.deleteQuickResources('worldInfo', entries);
    assert.deepEqual(result.successfulKeys, []);
    assert.equal(result.failed, 1);
    assert.match(result.failures[0].message, /未确认删除|仍存在/);
    assert.deepEqual(worldInfo.charLore, originalLinks);
    assert.equal(saves, 2, 'cleanup and rollback must both be persisted');
  } finally {
    await core.destroy();
    dom.window.close();
  }
});


test('resource management renames one inactive background through the native API and verifies the new file', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="bg_menu_content"></div></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const host = makeHost(dom);
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const listed = await resources.listBackgrounds();
    const original = listed.find(item => item.value === 'unused-bg.png');
    assert.ok(original);
    assert.equal(original.active, false);
    const result = await resources.renameBackground(original, 'renamed-bg.png');
    assert.equal(result.unchanged, false);
    assert.equal(result.oldName, 'unused-bg.png');
    assert.equal(result.newName, 'renamed-bg.png');
    assert.equal(result.oldKey, JSON.stringify(['background', 'unused-bg.png']));
    assert.equal(result.newKey, JSON.stringify(['background', 'renamed-bg.png']));
    assert.equal(host.backgrounds.some(item => item.filename === 'unused-bg.png'), false);
    assert.equal(host.backgrounds.find(item => item.filename === 'renamed-bg.png')?.isAnimated, true,
      'the native endpoint must preserve the animated-background metadata');
    assert.equal(result.refreshed.find(item => item.value === 'renamed-bg.png')?.detail, '动画背景');
    assert.equal(host.calls.filter(call => call.path === '/api/backgrounds/rename').length, 1);
    assert.equal(host.calls.find(call => call.path === '/api/backgrounds/rename')?.body.old_bg, 'unused-bg.png');
    assert.equal(host.calls.find(call => call.path === '/api/backgrounds/rename')?.body.new_bg, 'renamed-bg.png');
    assert.equal(host.backgroundRefreshes, 1, 'the open native background selector is refreshed after verification');
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management rejects active, chat-locked, colliding, unsafe, and extension-changing background renames before writing', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const host = makeHost(dom);
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const entries = await resources.listBackgrounds();
    const byName = name => entries.find(item => item.value === name);
    await assert.rejects(resources.renameBackground(byName('global-bg.png'), 'new-global.png'), /正在使用/);
    await assert.rejects(resources.renameBackground(byName('chat-bg.png'), 'new-chat.png'), /正在使用/);
    await assert.rejects(resources.renameBackground(byName('unused-bg.png'), '../escape.png'), /文件名/);
    await assert.rejects(resources.renameBackground(byName('unused-bg.png'), 'renamed.jpg'), /扩展名/);
    await assert.rejects(resources.renameBackground(byName('unused-bg.png'), 'chat-bg.png'), /已存在/);
    assert.equal(host.calls.filter(call => call.path === '/api/backgrounds/rename').length, 0);
    assert.equal(host.calls.filter(call => call.path === '/api/backgrounds/delete').length, 0);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management safely degrades when the host has no native background rename endpoint', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tt.test/', pretendToBeVisual: true,
  });
  const host = makeHost(dom, { id: 'tt', renameStatus: 404 });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const entry = (await resources.listBackgrounds()).find(item => item.value === 'unused-bg.png');
    await assert.rejects(resources.renameBackground(entry, 'renamed-bg.png'), error =>
      error?.code === 'TLE_HOST_CAPABILITY_UNSUPPORTED' && error?.capability === 'background:rename');
    assert.ok(host.backgrounds.some(item => item.filename === 'unused-bg.png'));
    assert.equal(host.calls.filter(call => call.path === '/api/backgrounds/delete').length, 0);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('resource management leaves partial native background rename states untouched for manual inspection', async () => {
  for (const renameBehavior of ['both', 'missing']) {
    const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
      url: 'https://st.test/', pretendToBeVisual: true,
    });
    const host = makeHost(dom, { renameBehavior });
    const { core, resources } = await createService(dom, host.adapter);
    try {
      const entry = (await resources.listBackgrounds()).find(item => item.value === 'unused-bg.png');
      await assert.rejects(resources.renameBackground(entry, 'renamed-bg.png'), /目录核对异常/);
      assert.equal(host.calls.filter(call => call.path === '/api/backgrounds/delete').length, 0);
      if (renameBehavior === 'both') {
        assert.ok(host.backgrounds.some(item => item.filename === 'unused-bg.png'));
        assert.ok(host.backgrounds.some(item => item.filename === 'renamed-bg.png'));
      } else {
        assert.equal(host.backgrounds.some(item => item.filename === 'unused-bg.png'), false);
        assert.equal(host.backgrounds.some(item => item.filename === 'renamed-bg.png'), false);
      }
    } finally {
      await core.destroy();
      dom.window.close();
    }
  }
});


test('resource management preserves the original background when the native endpoint reports a concurrent name conflict', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const host = makeHost(dom, { renameStatus: 409 });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const entry = (await resources.listBackgrounds()).find(item => item.value === 'unused-bg.png');
    await assert.rejects(resources.renameBackground(entry, 'server-conflict.png'), /目标文件名已存在/);
    assert.ok(host.backgrounds.some(item => item.filename === 'unused-bg.png'));
    assert.equal(host.calls.filter(call => call.path === '/api/backgrounds/rename').length, 1);
    assert.equal(host.calls.filter(call => call.path === '/api/backgrounds/delete').length, 0);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});


test('chat preview reads one file without switching and rename validates identity, collision and current chat', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://st.test/' });
  const bundle = makeContext();
  const host = makeHost(dom, { contextBundle: bundle });
  const { core, resources } = await createService(dom, host.adapter);
  try {
    const entry = { avatar: 'alice.png', chatName: 'old-chat' };
    const messages = await resources.readCharacterChat(entry);
    assert.deepEqual(messages.map(m => [m.index, m.name, m.text]), [[0,'Alice','<script>not executable</script>'], [1,'User','last message']]);
    assert.equal(host.calls.filter(c => c.path === '/api/chats/get').length, 1);
    assert.deepEqual(host.calls.find(c => c.path === '/api/chats/get').body, { avatar_url: 'alice.png', file_name: 'old-chat' });
    assert.equal(host.pointerUpdates.length, 0);
    await assert.rejects(resources.renameCharacterChat(entry, '../unsafe'), /不支持/);
    await assert.rejects(resources.renameCharacterChat(entry, 'active-chat'), /已存在/);
    await assert.rejects(resources.renameCharacterChat({ avatar: 'alice.png', chatName: 'active-chat' }, 'other'), /当前聊天/);
    assert.equal(host.calls.filter(c => c.path === '/api/chats/rename').length, 0);
    const renamed = await resources.renameCharacterChat(entry, '新的标题');
    assert.equal(renamed.newName, '新的标题');
    assert.equal(bundle.context.characters[0].chat, '新的标题');
    assert.equal(Object.hasOwn(bundle.pins, JSON.stringify(['alice.png','old-chat'])), false);
    assert.equal(Object.hasOwn(bundle.pins, JSON.stringify(['alice.png','新的标题'])), true);
    assert.deepEqual(bundle.emitted.at(-1), ['chat-renamed', { avatarId:'alice.png', oldFileName:'old-chat.jsonl', newFileName:'新的标题.jsonl' }]);
    await assert.rejects(resources.readCharacterChat(entry), /不存在/);
  } finally { await core.destroy(); dom.window.close(); }
});
