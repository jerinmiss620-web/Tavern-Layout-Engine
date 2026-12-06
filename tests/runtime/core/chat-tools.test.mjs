import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createChatToolsUI } from '../../../runtime/core/chat-tools.js';
import { createChatContextService } from '../../../runtime/core/chat-context.js';
import { createSessionPageRegistry } from '../../../runtime/core/session-pages.js';

async function waitFor(predicate, timeoutMs = 1500) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  return Boolean(predicate());
}

function makeHarness() {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/',
    pretendToBeVisual: true,
  });
  let snapshot = null;
  const listeners = new Map();
  let recentRecords = [];
  const context = {
    accountStorage: { getItem() { return null; } },
    characters: [{ avatar: 'alice.png', name: 'Alice' }],
    groups: [],
    characterId: 0,
    groupId: null,
    chatId: 'current-chat',
    getCurrentChatId() { return this.chatId; },
    getRequestHeaders() { return {}; },
  };
  const adapter = {
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    getChatSnapshot: () => snapshot,
    getCurrentRole: () => null,
    getContext: () => context,
    getRequestHeaders: () => ({}),
    getThumbnailUrl: () => '',
    fetch: async () => ({ ok: true, status: 200, json: async () => recentRecords }),
    importHostModule: async path => {
      if (path === '/script.js') return {
        isGenerating: () => false,
        async selectCharacterById(id) { context.characterId = id; },
        setActiveCharacter() {},
        setActiveGroup() {},
        saveSettingsDebounced() {},
        getCurrentChatId: () => context.chatId,
        async openCharacterChat(fileName) { context.chatId = fileName; },
      };
      if (path === '/scripts/group-chats.js') return {
        async openGroupById(id) { context.groupId = id; },
        async openGroupChat(id, fileName) { context.chatId = fileName; },
      };
      throw new Error('Unexpected host module: ' + path);
    },
    isGenerating: () => false,
    executeSlashCommand: async command => command,
    subscribe(eventKey, handler) {
      if (!listeners.has(eventKey)) listeners.set(eventKey, new Set());
      const set = listeners.get(eventKey);
      set.add(handler);
      return () => {
        set.delete(handler);
        if (!set.size) listeners.delete(eventKey);
      };
    },
    observeChatRoot: () => () => true,
  };
  const emit = eventKey => {
    for (const handler of [...(listeners.get(eventKey) || [])]) handler();
  };
  const pages = createSessionPageRegistry();
  let floorActivations = 0;
  let floorDeactivations = 0;
  let companionActivations = 0;
  let companionDeactivations = 0;
  pages.core.register({
    id: 'session.floor',
    label: '楼层侠',
    order: 40,
    onActivate() { floorActivations++; },
    onDeactivate() { floorDeactivations++; },
    mount(container) { container.textContent = 'Floor page'; },
  });
  pages.core.register({
    id: 'session.companion',
    label: '配套侠',
    order: 30,
    onActivate() { companionActivations++; },
    onDeactivate() { companionDeactivations++; },
    mount(container) { container.textContent = 'Companion page'; },
  });
  const chatContextService = createChatContextService({ hostAdapter: adapter });
  const ui = createChatToolsUI({
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    mountTarget: dom.window.document.body,
    sessionPages: pages.core,
    chatContextService,
    hostAdapter: adapter,
  });
  return {
    dom, pages, ui, listeners, emit, adapter, context,
    setRecentRecords(records) { recentRecords = records; },
    get counts() {
      return {
        floorActivations, floorDeactivations,
        companionActivations, companionDeactivations,
      };
    },
    setSnapshot(value) { snapshot = value; },
    destroy() {
      ui.destroy();
      pages.core.destroy();
      chatContextService.destroy();
      dom.window.close();
    },
  };
}

test('Core owns Session Hero button, panel, page navigation and shortcut interception contract', async () => {
  const harness = makeHarness();
  try {
    const { ui, dom } = harness;
    const { document, Event, CustomEvent } = dom.window;
    const button = document.getElementById('tle-chat-tools-toggle');
    const panel = document.getElementById('tle-chat-tools-panel');
    assert.ok(button);
    assert.ok(panel);
    assert.equal(button.hidden, true, 'the button remains hidden until a chat context exists');
    assert.equal(panel.hidden, true);
    assert.equal(document.querySelector('.tle-chat-tools-tabs button[data-chat-tools-tab="session.floor"]') !== null, true);
    assert.equal(document.querySelector('.tle-chat-tools-tabs button[data-chat-tools-tab="recent"]') !== null, true);

    harness.setSnapshot({ chatKey: 'character:0:chat-a', chat: [], lastMessageId: -1 });
    harness.emit('CHAT_CHANGED');
    assert.equal(await waitFor(() => button.hidden === false), true);

    button.click();
    assert.equal(panel.hidden, false);
    assert.equal(button.getAttribute('aria-expanded'), 'true');
    assert.equal(panel.dataset.page, 'session.floor', 'the default page remains Session Floor when available');
    assert.equal(harness.counts.floorActivations, 1);

    panel.querySelector('[data-chat-tools-tab="session.companion"]').click();
    assert.equal(panel.dataset.page, 'session.companion');
    assert.equal(harness.counts.floorDeactivations, 1);
    assert.equal(harness.counts.companionActivations, 1, 'the recent page is the initial registry fallback; selecting Companion activates it once');

    const intercept = event => {
      event.preventDefault();
      event.detail.close();
    };
    button.addEventListener('tle-chat-tools-before-toggle', intercept);
    button.click();
    assert.equal(panel.hidden, true, 'a claimed shortcut click must suppress the native toggle');
    button.removeEventListener('tle-chat-tools-before-toggle', intercept);

    button.click();
    assert.equal(panel.hidden, false, 'without a claiming shortcut, a single click opens Session Hero immediately');
    harness.setSnapshot({ chatKey: 'character:0:chat-b', chat: [], lastMessageId: -1 });
    harness.emit('CHAT_CHANGED');
    assert.equal(panel.hidden, true, 'a real chat switch closes the previously open panel');

    harness.pages.core.setVisible('session.floor', false);
    harness.pages.core.setVisible('session.companion', false);
    harness.pages.core.setVisible('recent', false);
    assert.equal(await waitFor(() => button.hidden === true), true,
      'the Core button hides when there is no visible Session Page');
    assert.equal(ui.getStatus().visible, false);
  } finally {
    harness.destroy();
  }
});

test('Core Chat Tools restores Recent Chats with search, refresh and native character switching', async () => {
  const harness = makeHarness();
  try {
    const { ui, dom, context } = harness;
    harness.setSnapshot({ chatKey: 'character:0:current-chat', chat: [], lastMessageId: -1 });
    harness.setRecentRecords([{
      file_name: 'alice-chat.jsonl',
      file_id: 'alice-chat',
      avatar: 'alice.png',
      last_mes: Date.now(),
      mes: 'A recent message preview',
      chat_items: 12,
      file_size: '2 KB',
    }]);
    harness.emit('CHAT_CHANGED');
    await waitFor(() => dom.window.document.getElementById('tle-chat-tools-toggle').hidden === false);
    ui.open();
    const panel = dom.window.document.getElementById('tle-chat-tools-panel');
    panel.querySelector('[data-chat-tools-tab="recent"]').click();
    assert.equal(await waitFor(() => panel.querySelector('[data-tle-recent-chat-item]') !== null), true);
    const row = panel.querySelector('[data-tle-recent-chat-item]');
    assert.match(row.textContent, /Alice/);
    assert.match(row.textContent, /A recent message preview/);
    assert.equal(panel.querySelector('[data-tle-recent-count]').textContent, '1 条');

    const search = panel.querySelector('[data-tle-recent-search]');
    search.value = 'not found';
    search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.equal(row.hidden, true);
    search.value = 'Alice';
    search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.equal(row.hidden, false);

    row.click();
    assert.equal(await waitFor(() => panel.hidden === true), true);
    assert.equal(context.chatId, 'alice-chat');
  } finally {
    harness.destroy();
  }
});

test('Core Session Hero teardown removes its UI and host lifecycle listeners', () => {
  const harness = makeHarness();
  const { dom } = harness;
  const button = dom.window.document.getElementById('tle-chat-tools-toggle');
  assert.ok(button);
  harness.destroy();
  assert.equal(dom.window.document.getElementById('tle-chat-tools-toggle'), null);
  assert.equal(dom.window.document.getElementById('tle-chat-tools-panel'), null);
  assert.equal(dom.window.document.getElementById('tle-v3-chat-tools-style'), null);
  assert.equal(harness.listeners.size, 0);
});
