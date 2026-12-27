import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createSillyTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { createHostService } from '../../../runtime/core/host-service.js';
import { createChatContextService } from '../../../runtime/core/chat-context.js';
import { createCoreRuntime } from '../../../runtime/core/index.js';
import { definition } from '../../../runtime/features/gallery-home/entry.js';

function createHostDom() {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <main id="chat">
      <section class="welcomePanel">
        <header class="welcomeHeader">
          <div class="welcomeHeaderTitle">Home</div>
          <div class="welcomeShortcuts"></div>
        </header>
        <section class="welcomeRecent">
          <div class="recentChatList">
            <article class="recentChat" data-avatar="alice.png" data-file="main">
              <div class="avatar"><img src="/User%20Avatars/alice.png" alt="Alice"></div>
              <span class="characterName">Alice</span>
              <small class="chatDate" title="2026-12-05">2026-12-05</small>
              <div class="chatMessage">Native recent message</div>
              <div class="counterBlock"><small>8</small></div>
              <small class="fileSize">4 KB</small>
              <div class="chatActions"></div>
            </article>
          </div>
        </section>
      </section>
    </main>
  </body></html>`, {
    url: 'https://st.gallery.test/',
    pretendToBeVisual: true,
  });

  const account = new Map([
    ['recentChatsSettings', JSON.stringify({ maxDisplayed: 15, collapsedDisplayed: 3 })],
    ['freesiaGallerySettings', JSON.stringify({ columns: 4, rows: 3, displayMode: 'chatted' })],
  ]);
  const listeners = new Map();
  const characters = [{
    avatar: 'alice.png',
    name: 'Alice',
    fav: true,
    chat: 'main',
    shallow: false,
    alternate_greetings: ['Welcome back'],
    creator: 'Pinecone',
    tags: ['test', 'gallery'],
    extensions: { world: 'Alice Lore' },
    data: {
      name: 'Alice',
      description: 'A detailed character description',
      spec: 'chara_card_v2',
      first_mes: 'Hello',
      alternate_greetings: ['Welcome back'],
      creator: 'Pinecone',
      tags: ['test', 'gallery'],
      extensions: { world: 'Alice Lore' },
    },
  }];
  const context = {
    characters,
    characterId: 0,
    this_chid: 0,
    groupId: null,
    accountStorage: {
      getItem(key) { return account.get(key) ?? null; },
      setItem(key, value) { account.set(key, String(value)); },
    },
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'gallery-test' }),
    getThumbnailUrl: (type, file) => '/User%20Avatars/' + encodeURIComponent(file),
    getWorldInfoNames: () => ['Alice Lore'],
    selectCharacterById: async index => { context.characterId = index; context.this_chid = index; },
    openCharacterChat: async name => { context.openedChat = name; },
    unshallowCharacter: async () => true,
    getOneCharacter: async () => true,
    callGenericPopup: async () => '',
    POPUP_TYPE: { INPUT: 1, CONFIRM: 2 },
    eventTypes: {
      APP_READY: 'APP_READY',
      CHAT_CHANGED: 'CHAT_CHANGED',
      CHAT_RENAMED: 'CHAT_RENAMED',
      CHAT_DELETED: 'CHAT_DELETED',
      CHARACTER_RENAMED: 'CHARACTER_RENAMED',
      CHARACTER_DELETED: 'CHARACTER_DELETED',
    },
    eventSource: {
      on(type, handler) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(handler);
      },
      off(type, handler) { listeners.get(type)?.delete(handler); },
      removeListener(type, handler) { listeners.get(type)?.delete(handler); },
      emit(type, payload) {
        for (const handler of [...(listeners.get(type) || [])]) handler(payload);
      },
    },
  };

  const requests = [];
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async (url, init = {}) => {
    const path = String(url);
    requests.push({ path, method: init.method || 'GET', body: init.body, signal: init.signal });
    const data = path === '/api/chats/recent'
      ? [{
        avatar: 'alice.png',
        file_name: 'main.jsonl',
        char_name: 'Alice',
        mes: 'Recent chat preview',
        last_mes: '2026-12-05T12:00:00Z',
        chat_items: 8,
        file_size: '4 KB',
      }]
      : path === '/api/characters/chats'
        ? [{ file_name: 'main.jsonl' }]
        : path === '/api/chats/search'
          ? [{
            file_name: 'main.jsonl',
            file_size: '4 KB',
            message_count: 8,
            last_mes: '2026-12-05T12:00:00Z',
            preview_message: 'Recent chat preview',
          }]
          : {};
    return {
      ok: true,
      status: 200,
      async json() { return data; },
      async text() { return JSON.stringify(data); },
    };
  };
  return { dom, context, account, listeners, requests };
}

async function waitFor(predicate, win, timeoutMs = 1500) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise(resolve => win.setTimeout(resolve, 5));
  }
  return Boolean(predicate());
}

test('Gallery Home Core API v3 package preserves the Record Preview grid, Record Detail page and deterministic teardown', async () => {
  const fixture = createHostDom();
  const { dom, listeners, requests } = fixture;
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const host = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    coreVersion: '0.3.380',
    AbortController: dom.window.AbortController,
    services: { host, 'chat-context': chatContext },
  });

  core.register(definition);
  assert.equal(await core.start('gallery.home'), true);
  const panel = dom.window.document.querySelector('.welcomePanel');
  assert.ok(await waitFor(() => panel.classList.contains('freesia-gallery-active')
    && panel.querySelector('.freesia-gallery-card'), dom.window));

  const card = panel.querySelector('.freesia-gallery-card');
  assert.ok(card);
  assert.equal(card.style.aspectRatio, '', 'the card ratio remains stylesheet-owned, not inline');
  const galleryStyle = dom.window.document.getElementById('freesia-gallery-home-style')?.textContent || '';
  assert.ok(galleryStyle.includes('--freesia-gallery-avatar-radius: 12px'), 'Record Preview retains its 12px avatar radius');
  assert.match(galleryStyle, /\.freesia-gallery-card\s*\{[^}]*aspect-ratio:\s*2\s*\/\s*3/);
  assert.match(galleryStyle, /\.freesia-gallery-card\s*\{[^}]*border:\s*0 !important[^}]*border-radius:\s*var\(--freesia-gallery-card-radius\) !important[^}]*box-shadow:\s*none !important/);
  assert.match(galleryStyle, /\.freesia-gallery-card-identity > \.freesia-gallery-avatar-frame > img\s*\{[^}]*object-fit:\s*cover !important/);
  assert.equal(panel.querySelector('.freesia-gallery-title')?.textContent, '记录预览');
  assert.match(panel.querySelector('.freesia-gallery-card-heading')?.textContent || '', /Alice/);
  assert.ok(requests.some(item => item.path === '/api/chats/recent'));
  assert.ok(requests.every(item => item.method === 'POST'));

  panel.querySelector('.freesia-gallery-card-identity').click();
  assert.ok(await waitFor(() => panel.querySelector('.freesia-gallery-detail-hero'), dom.window));
  assert.match(panel.querySelector('.freesia-gallery-detail-name')?.textContent || '', /Alice/);
  assert.match(panel.querySelector('.freesia-gallery-detail-chat-count')?.textContent || '', /1 个聊天/);
  assert.equal(panel.querySelector('.freesia-gallery-detail-favorite')?.getAttribute('aria-label'), '已收藏');
  assert.ok(requests.some(item => item.path === '/api/chats/search'));

  assert.equal([...listeners.values()].reduce((count, set) => count + set.size, 0), 6);
  await core.stop('gallery.home');
  assert.equal([...listeners.values()].reduce((count, set) => count + set.size, 0), 0);
  assert.equal(dom.window.document.getElementById('freesia-gallery-home-style'), null);
  assert.equal(panel.classList.contains('freesia-gallery-active'), false);
  assert.equal(panel.querySelector('.freesia-gallery-grid'), null);
  assert.equal(panel.querySelector('.freesia-gallery-detail'), null);

  await core.destroy();
  dom.window.close();
});

test('Gallery Home exposes the Core API v3 enable control when the legacy preference is disabled', async () => {
  const fixture = createHostDom();
  const { dom } = fixture;
  dom.window.localStorage.setItem('tle.home.recordPreview.enabled', 'false');
  const moduleApis = new Map();
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const host = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    coreVersion: '0.3.467',
    AbortController: dom.window.AbortController,
    services: { host, 'chat-context': chatContext },
    onModuleAPIChange(id, api) {
      if (api) moduleApis.set(id, api);
      else moduleApis.delete(id);
    },
  });

  core.register(definition);
  assert.equal(await core.start('gallery.home'), true);
  const panel = dom.window.document.querySelector('.welcomePanel');
  assert.equal(panel.classList.contains('freesia-gallery-active'), false,
    'A persisted disabled preference keeps the native homepage until re-enabled.');

  const api = moduleApis.get('gallery.home');
  assert.equal(typeof api?.setEnabled, 'function',
    'Core API v3 must receive Gallery Home setEnabled instead of only a disposer.');
  assert.equal(api.setEnabled(true), true);
  assert.ok(await waitFor(() => panel.classList.contains('freesia-gallery-active')
    && panel.querySelector('.freesia-gallery-card'), dom.window));
  assert.equal(api.setEnabled(false), false);
  assert.equal(panel.classList.contains('freesia-gallery-active'), false);

  await core.stop('gallery.home');
  assert.equal(moduleApis.has('gallery.home'), false, 'Core clears the package API during stop.');
  await core.destroy();
  dom.window.close();
});
test('Gallery Home host capabilities are owner-scoped, route-allowlisted and preserve only its own account preferences', async () => {
  const fixture = createHostDom();
  const { dom, context, account, requests } = fixture;
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const controller = new dom.window.AbortController();
  const gallery = service.createModuleView({ id: 'gallery.home', signal: controller.signal });
  const other = service.createModuleView({ id: 'session.mask', signal: controller.signal });

  const snapshot = gallery.getGalleryHomeContext();
  assert.equal(snapshot.characters[0].avatar, 'alice.png');
  assert.equal(snapshot.characters[0].description, 'A detailed character description');
  assert.equal(snapshot.characters[0].first_mes, 'Hello');
  assert.equal(snapshot.characters[0].data.description, 'A detailed character description');
  assert.equal(snapshot.characters[0].extensions.world, 'Alice Lore');
  assert.equal(snapshot.accountStorage.getItem('freesiaGallerySettings'), account.get('freesiaGallerySettings'));
  snapshot.accountStorage.setItem('freesiaGallerySettings', JSON.stringify({ columns: 3, rows: 2, displayMode: 'all' }));
  assert.equal(JSON.parse(account.get('freesiaGallerySettings')).columns, 3);
  assert.throws(() => snapshot.accountStorage.getItem('unrelated-private-key'), /无权读取/);
  assert.throws(() => snapshot.accountStorage.setItem('pinnedChats', '{}'), /无权写入/);

  assert.throws(() => other.getGalleryHomeContext(), /无权访问 Gallery Home/);
  assert.throws(() => other.fetchGalleryHome('/api/chats/recent', { method: 'POST', headers: {} }), /无权访问 Gallery Home/);
  assert.throws(() => gallery.fetchGalleryHome('/api/settings/get', { method: 'POST', headers: {} }), /请求目标不在允许范围内/);
  assert.throws(() => gallery.fetchGalleryHome('/api/chats/recent', { method: 'GET', headers: {} }), /请求目标不在允许范围内/);
  assert.throws(() => gallery.importGalleryHomeHostModule('/scripts/utils.js'), /只能导入已登记的世界书编辑模块/);
  assert.throws(() => gallery.emitGalleryHomeEvent('APP_READY', {}), /不允许发布该宿主事件/);

  const response = await gallery.fetchGalleryHome('/api/chats/recent', {
    method: 'POST',
    headers: snapshot.getRequestHeaders(),
    body: JSON.stringify({ max: 1000, pinned: [] }),
  });
  assert.equal(response.ok, true);
  assert.equal(requests.at(-1).path, '/api/chats/recent');
  await gallery.emitGalleryHomeEvent('CHAT_RENAMED', { avatarId: 'alice.png' });
  assert.equal(context.eventSource ? true : false, true);

  assert.equal(gallery.getLegacyStorageItem('tle.home.recordPreview.enabled'), null);
  controller.abort();
  dom.window.close();
});

test('Gallery Home remounts after native chat navigation, delayed home children, reused shell and replaced chat root', async () => {
  const { dom, context, requests } = createHostDom();
  const win = dom.window;
  const doc = win.document;
  const adapter = createSillyTavernAdapter(win, doc);
  const host = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    coreVersion: '0.3.468',
    AbortController: win.AbortController,
    services: { host, 'chat-context': chatContext },
  });
  const original = doc.querySelector('.welcomePanel').cloneNode(true);
  const ready = panel => panel.classList.contains('freesia-gallery-active') &&
    Boolean(panel.querySelector('.freesia-gallery-card'));
  const assertMounted = async panel => {
    assert.ok(await waitFor(() => ready(panel), win), 'record preview must recover without toggling Engine Hub');
    assert.equal(panel.querySelectorAll('.freesia-gallery-grid').length, 1);
    assert.equal(panel.querySelectorAll('.freesia-gallery-title').length, 1);
    assert.equal(panel.querySelector('.freesia-gallery-title').textContent, '记录预览');
  };
  try {
    core.register(definition);
    assert.equal(await core.start('gallery.home'), true);
    let root = doc.getElementById('chat');
    let panel = root.querySelector('.welcomePanel');
    await assertMounted(panel);
    // Open an existing chat through the real Gallery detail action, then simulate the host leaving home.
    panel.querySelector('.freesia-gallery-card-identity').click();
    assert.ok(await waitFor(() => panel.querySelector('.freesia-gallery-detail-hero'), win));
    root.replaceChildren(doc.createElement('div'));
    context.eventSource.emit('CHAT_CHANGED');
    await waitFor(() => !panel.classList.contains('freesia-gallery-active'), win);
    // An event can precede the home DOM; the shell and its native list arrive separately.
    context.eventSource.emit('CHAT_CHANGED');
    panel = original.cloneNode(false);
    const wrapper = doc.createElement('div');
    root.replaceChildren(wrapper);
    wrapper.append(panel);
    await new Promise(resolve => win.setTimeout(resolve, 20));
    panel.append(...Array.from(original.cloneNode(true).children));
    await assertMounted(panel);
    // Native host reuses the same welcomePanel but replaces its descendants.
    panel.replaceChildren(...Array.from(original.cloneNode(true).children));
    await assertMounted(panel);
    // Native host replaces the entire #chat root, without a chat event.
    const replacement = doc.createElement('main');
    replacement.id = 'chat';
    root.replaceWith(replacement);
    root = replacement;
    panel = original.cloneNode(true);
    root.append(panel);
    await assertMounted(panel);
    // Reuse the same shell after a chat transition within one DOM mutation batch.
    panel.querySelector('.freesia-gallery-card-identity').click();
    assert.ok(await waitFor(() => panel.querySelector('.freesia-gallery-detail-hero'), win));
    panel.remove();
    root.append(panel);
    await assertMounted(panel);
    assert.ok(panel.classList.contains('freesia-gallery-page-gallery'));
    // Rendering owned cards must not trigger an unbounded refresh loop.
    await new Promise(resolve => win.setTimeout(resolve, 260));
    const before = requests.filter(item => item.path === '/api/chats/recent').length;
    await new Promise(resolve => win.setTimeout(resolve, 260));
    assert.equal(requests.filter(item => item.path === '/api/chats/recent').length, before);
    await core.stop('gallery.home');
    root.replaceChildren(original.cloneNode(true));
    await new Promise(resolve => win.setTimeout(resolve, 30));
    assert.equal(root.querySelector('.freesia-gallery-grid'), null);
  } finally {
    await core.destroy();
    win.close();
  }
});


test('Gallery Home ignores 1800 message trees and still remounts a delayed native welcome shell', async () => {
  const { dom, context, requests } = createHostDom();
  const win = dom.window;
  const doc = win.document;
  const adapter = createSillyTavernAdapter(win, doc);
  const host = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    coreVersion: '0.3.468',
    AbortController: win.AbortController,
    services: { host, 'chat-context': chatContext },
  });
  const root = doc.getElementById('chat');
  const original = root.querySelector('.welcomePanel').cloneNode(true);
  const nativeQuery = win.Element.prototype.querySelector;
  const nativeQueryAll = win.Element.prototype.querySelectorAll;
  let messageQueries = 0;
  for (const [method, native] of [['querySelector', nativeQuery], ['querySelectorAll', nativeQueryAll]]) {
    win.Element.prototype[method] = function(selector, ...args) {
      if (String(selector).includes('.welcomePanel') && this.closest('.mes')) messageQueries++;
      return native.call(this, selector, ...args);
    };
  }
  const NativeObserver = win.MutationObserver;
  let messageRecords = 0;
  win.MutationObserver = class extends NativeObserver {
    constructor(callback) {
      super((records, observer) => {
        if (this.tracksChat) messageRecords += records.filter(record => record.target.closest?.('.mes')).length;
        callback(records, observer);
      });
    }
    observe(target, options) {
      if (target === root) this.tracksChat = true;
      return super.observe(target, options);
    }
  };
  try {
    core.register(definition);
    assert.equal(await core.start('gallery.home'), true);
    assert.ok(await waitFor(() => root.querySelector('.freesia-gallery-card'), win));
    const fragment = doc.createDocumentFragment();
    const messages = [];
    for (let index = 0; index < 1800; index++) {
      const message = doc.createElement('article');
      message.className = 'mes';
      message.innerHTML = '<div class="mes_text"><p>Rendered content</p></div>';
      messages.push(message);
      fragment.append(message);
    }
    // A message with native-looking markup is not a legitimate welcome shell.
    messages[0].firstElementChild.append(original.cloneNode(true));
    root.replaceChildren(fragment);
    context.eventSource.emit('CHAT_CHANGED');
    await new Promise(resolve => win.setTimeout(resolve, 30));
    const before = requests.filter(item => item.path === '/api/chats/recent').length;
    for (const message of messages) message.firstElementChild.append(doc.createElement('span'));
    await new Promise(resolve => win.setTimeout(resolve, 30));
    assert.equal(messageQueries, 0, 'no Gallery selector descends into a direct message tree');
    assert.equal(messageRecords, 0, 'Gallery chat observer receives no message-body mutations');
    assert.equal(root.querySelector('.freesia-gallery-grid'), null);
    assert.equal(requests.filter(item => item.path === '/api/chats/recent').length, before);
    // Keep the existing TT wrapper/delayed insertion contract; the new
    // non-message branch must get a subtree registration even without events.
    const wrapper = doc.createElement('div');
    root.replaceChildren(wrapper);
    await new Promise(resolve => win.setTimeout(resolve, 20));
    const panel = original.cloneNode(false);
    wrapper.append(panel);
    await new Promise(resolve => win.setTimeout(resolve, 20));
    panel.append(...Array.from(original.cloneNode(true).children));
    assert.ok(await waitFor(() => panel.querySelector('.freesia-gallery-card'), win));
    assert.equal(panel.querySelectorAll('.freesia-gallery-grid').length, 1);
    await core.stop('gallery.home');
    assert.equal(root.querySelector('.freesia-gallery-grid'), null);
  } finally {
    win.Element.prototype.querySelector = nativeQuery;
    win.Element.prototype.querySelectorAll = nativeQueryAll;
    win.MutationObserver = NativeObserver;
    await core.destroy();
    win.close();
  }
});

test('Gallery Home coalesces return-home lifecycle refreshes without aborting the active request', async () => {
  const fixture = createHostDom();
  const { dom, context } = fixture;
  const win = dom.window;
  const originalFetch = win.fetch.bind(win);
  let recentCalls = 0;
  let firstSignal = null;
  win.fetch = async (url, init = {}) => {
    if (String(url) === '/api/chats/recent') {
      recentCalls += 1;
      if (recentCalls === 1) {
        firstSignal = init.signal || null;
        await new Promise((resolve, reject) => {
          const timer = win.setTimeout(resolve, 360);
          init.signal?.addEventListener('abort', () => {
            win.clearTimeout(timer);
            const error = new Error('simulated in-flight cancellation');
            error.name = 'AbortError';
            reject(error);
          }, { once: true });
        });
      }
    }
    return originalFetch(url, init);
  };

  const adapter = createSillyTavernAdapter(win, win.document);
  const host = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    coreVersion: '0.3.472',
    AbortController: win.AbortController,
    services: { host, 'chat-context': chatContext },
  });

  try {
    core.register(definition);
    assert.equal(await core.start('gallery.home'), true);
    const panel = win.document.querySelector('.welcomePanel');
    assert.ok(await waitFor(() => recentCalls === 1, win));

    // These are the duplicate lifecycle notifications emitted around a
    // return-home transition. They must not abort the first active request.
    context.eventSource.emit('CHAT_CHANGED');
    await new Promise(resolve => win.setTimeout(resolve, 40));
    context.eventSource.emit('CHAT_CHANGED');

    assert.ok(await waitFor(() => Boolean(panel.querySelector('.freesia-gallery-card')), win));
    assert.equal(firstSignal?.aborted, false,
      'A lifecycle refresh must not abort the request already loading the restored homepage.');

    await new Promise(resolve => win.setTimeout(resolve, 420));
    assert.ok(recentCalls <= 2,
      'Repeated lifecycle events are coalesced into at most one follow-up refresh.');
    assert.ok(panel.querySelector('.freesia-gallery-grid').childElementCount > 0);
  } finally {
    await core.destroy();
    win.close();
  }
});

test('Gallery Home isolates per-card rendering failures and exposes read-only diagnostics', async () => {
  const fixture = createHostDom();
  const { dom, context } = fixture;
  const win = dom.window;
  const doc = win.document;
  context.characters.push({ avatar: 'bob.png', name: 'Bob', data: { name: 'Bob', extensions: {} } });

  const originalFetch = win.fetch.bind(win);
  win.fetch = async (url, init = {}) => {
    const response = await originalFetch(url, init);
    if (String(url) !== '/api/chats/recent') return response;
    const records = await response.json();
    records.push({
      avatar: 'bob.png',
      file_id: 'bob-main',
      file_name: 'bob-main.jsonl',
      char_name: 'Bob',
      mes: 'Bob recent message',
      last_mes: '2026-12-06T12:00:00Z',
      chat_items: 2,
      file_size: '2 KB',
    });
    return {
      ok: response.ok,
      status: response.status,
      async json() { return records; },
      async text() { return JSON.stringify(records); },
    };
  };

  const originalCreateElement = doc.createElement.bind(doc);
  doc.createElement = function (tagName, ...args) {
    if (String(tagName).toLowerCase() === 'img') {
      throw new Error('simulated avatar element creation failure');
    }
    return originalCreateElement(tagName, ...args);
  };

  const moduleApis = new Map();
  const adapter = createSillyTavernAdapter(win, doc);
  const host = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    coreVersion: '0.3.472',
    AbortController: win.AbortController,
    services: { host, 'chat-context': chatContext },
    onModuleAPIChange(id, api) {
      if (api) moduleApis.set(id, api);
      else moduleApis.delete(id);
    },
  });

  try {
    core.register(definition);
    assert.equal(await core.start('gallery.home'), true);
    const panel = doc.querySelector('.welcomePanel');
    assert.ok(await waitFor(() =>
      panel.querySelectorAll('.freesia-gallery-grid > .freesia-gallery-card').length === 2, win));

    assert.equal(panel.querySelectorAll('.freesia-gallery-card-render-error').length, 1,
      'A failing character card must receive a visible fallback instead of aborting the entire grid.');
    assert.equal(panel.querySelectorAll('.freesia-gallery-card:not(.freesia-gallery-card-render-error)').length, 1);

    const diagnostics = moduleApis.get('gallery.home')?.getDiagnostics?.();
    assert.ok(diagnostics, 'Gallery Home exposes read-only diagnostics through its Core API v3 module API.');
    assert.equal(diagnostics.groupCount, 2);
    assert.equal(diagnostics.gridChildCount, 2);
    assert.equal(diagnostics.renderErrorCount, 1);
    assert.match(diagnostics.lastRenderError || '', /simulated avatar element creation failure/);
  } finally {
    doc.createElement = originalCreateElement;
    await core.destroy();
    win.close();
  }
});
