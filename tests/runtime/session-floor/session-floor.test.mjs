import test from 'node:test';

// Do not let leaked JSDOM/IndexedDB handles stall the incremental CI worker indefinitely.
const suiteWatchdog = setTimeout(() => {
  process.stderr.write('[Session Floor] Test process did not exit after 45 seconds; possible leaked host handle.\\n');
  process.exit(1);
}, 45000);
suiteWatchdog.unref();
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createCoreRuntime } from '../../../runtime/core/index.js';
import { createSessionPageRegistry } from '../../../runtime/core/session-pages.js';
import { createChatContextService } from '../../../runtime/core/chat-context.js';
import { createChatVisibilityStore } from '../../../runtime/core/chat-visibility-store.js';
import { createSillyTavernAdapter, createTauriTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { definition as sessionFloorDefinition } from '../../../runtime/features/session-floor/entry.js';
import {
  getQuickHideRange,
  getHiddenMessageRangeSummary,
  parseChatActionRangePaste,
} from '../../../runtime/features/session-floor/index.js';

function makeMessage(index, overrides = {}) {
  return {
    mes: 'message body ' + index,
    name: index % 2 ? 'Assistant' : 'User',
    is_user: index % 2 === 0,
    is_system: false,
    send_date: '2026-12-05T00:00:0' + index + 'Z',
    gen_id: 'generation-' + index,
    extra: { gen_id: 'generation-' + index },
    ...overrides,
  };
}

function createHarness(options = {}) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="chat"></div>
    <div id="session-page-panel"><nav class="tle-chat-tools-tabs"></nav></div>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });

  const messages = (options.chat || [0, 1, 2, 3, 4].map(index => makeMessage(index))).map(item => ({ ...item }));
  const listeners = new Map();
  const commands = [];
  const notices = [];
  const copied = [];
  const chatKey = 'character:0:chat-1';
  const originalMutationObserver = win.MutationObserver;
  let activeObservers = 0;
  win.MutationObserver = class TrackedMutationObserver extends originalMutationObserver {
    constructor(callback) {
      super(callback);
      this.trackedActive = true;
      activeObservers++;
    }
    disconnect() {
      if (this.trackedActive) {
        this.trackedActive = false;
        activeObservers--;
      }
      return super.disconnect();
    }
  };

  function syncChatDOM() {
    const root = win.document.getElementById('chat');
    root.replaceChildren(...messages.map((message, index) => {
      const node = win.document.createElement('div');
      node.className = 'mes';
      node.id = 'mes-' + index;
      if (message.is_system) node.setAttribute('is_system', 'true');
      return node;
    }));
  }
  function getChatSnapshot() {
    return Object.freeze({
      chatKey,
      ownerType: 'character',
      ownerId: '0',
      currentChatId: 'chat-1',
      lastMessageId: messages.length - 1,
      chat: Object.freeze(messages.map(message => Object.freeze({
        ...message,
        extra: Object.freeze({ ...(message.extra || {}) }),
      }))),
    });
  }
  function subscribe(eventKey, handler) {
    if (!listeners.has(eventKey)) listeners.set(eventKey, new Set());
    const set = listeners.get(eventKey);
    set.add(handler);
    let active = true;
    return () => {
      if (!active) return false;
      active = false;
      set.delete(handler);
      if (!set.size) listeners.delete(eventKey);
      return true;
    };
  }
  function emit(eventKey, ...args) {
    for (const handler of [...(listeners.get(eventKey) || [])]) handler(...args);
  }
  async function executeSlashCommand(command, expectedChatKey) {
    commands.push(command);
    if (expectedChatKey && expectedChatKey !== chatKey) return { isError: true, errorMessage: 'chat changed' };
    if (command.startsWith('/chat-jump ')) return { isError: false };
    const match = command.match(/^\/(hide|unhide) (\d+)-(\d+)$/);
    if (!match) return { isError: true, errorMessage: 'unexpected command: ' + command };
    const start = Number(match[2]);
    const end = Number(match[3]);
    for (let index = start; index <= end && index < messages.length; index++) {
      messages[index].is_system = match[1] === 'hide';
    }
    syncChatDOM();
    return { isError: false };
  }

  const adapter = {
    hostWindow: win,
    hostDocument: win.document,
    getInfo: () => ({ id: options.hostId || 'st', hostKind: options.hostKind || 'web' }),
    getHostKind: () => options.hostKind || 'web',
    getChatSnapshot,
    getCurrentRole: () => ({ id: '0', name: 'Test Character' }),
    isGenerating: () => false,
    executeSlashCommand,
    subscribe,
    observeChatRoot: () => () => true,
  };
  const pageRegistry = createSessionPageRegistry();
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const visibilityStore = createChatVisibilityStore({ indexedDB: win.indexedDB });
  const host = Object.freeze({
    hostWindow: win,
    hostDocument: win.document,
    notify(kind, message, title) { notices.push({ kind, message, title }); },
    async copyText(value) { copied.push(String(value)); return true; },
  });
  if (options.autoHide === true) {
    win.localStorage.setItem('tle.v3.module.session.floor.settings.v1.autoQuickHide', 'true');
    win.localStorage.setItem('tle.v3.module.session.floor.settings.v1.quickHideCount', JSON.stringify(options.keepCount || 2));
  }

  const runtime = createCoreRuntime({
    coreVersion: '0.3.380',
    storage: win.localStorage,
    services: {
      host,
      'session-pages': pageRegistry.service,
      'chat-context': chatContext,
      'chat-visibility-store': visibilityStore,
    },
  });
  runtime.register(sessionFloorDefinition);
  syncChatDOM();

  return {
    dom, win, messages, listeners, commands, notices, copied, adapter,
    pageRegistry, chatContext, visibilityStore, runtime,
    get activeObservers() { return activeObservers; },
    async start() {
      const started = await runtime.startAll();
      assert.equal(started.every(item => item.status === 'fulfilled'), true,
        started.map(item => item.reason?.message || item.status).join('; '));
      const panel = win.document.getElementById('session-page-panel');
      let activePage = 'session.floor';
      const ui = pageRegistry.core.mountUI(panel, {
        getActivePage: () => activePage,
        onFallback: id => { activePage = id; },
      });
      assert.equal(ui.setActive('session.floor'), true);
      await waitFor(() => panel.querySelector('[data-chat-tools-page="session.floor"]'));
      return { panel, page: panel.querySelector('[data-chat-tools-page="session.floor"]'), ui };
    },
    emit,
    syncChatDOM,
    async destroy(ui) {
      ui?.destroy();
      await runtime.destroy();
      pageRegistry.core.destroy();
      chatContext.destroy();
      visibilityStore.destroy();
      dom.window.close();
    },
  };
}

async function waitFor(predicate, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return true;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  return Boolean(predicate());
}

test('zero-based mesid helpers keep the final X messages visible and summarize hidden ranges', { timeout: 10000 }, () => {
  const chat = [0, 1, 2, 3, 4].map(index => makeMessage(index));
  const snapshot = { chat, lastMessageId: 4 };
  assert.deepEqual(getQuickHideRange(snapshot, 2), {
    start: 0, end: 2, hiddenCount: 3, keepCount: 2,
  });
  assert.deepEqual(getQuickHideRange(snapshot, 5), null);
  assert.deepEqual(getQuickHideRange({ chat, lastMessageId: 5 }, 2), null);

  chat[0].is_system = true;
  chat[1].is_system = true;
  chat[3].is_system = true;
  assert.deepEqual(getHiddenMessageRangeSummary({ chat }), {
    count: 3, text: '0–1，3',
  });
  assert.deepEqual(parseChatActionRangePaste('0 - 4'), { start: '0', end: '4' });
  assert.deepEqual(parseChatActionRangePaste('7'), { start: '7', end: '7' });
});

test('Session Floor registers an isolated page, supports mesid 0 jump/range actions and quick-hide latest-X, then cleans up observers', { timeout: 15000 }, async () => {
  const harness = createHarness();
  let ui;
  try {
    const mounted = await harness.start();
    ui = mounted.ui;
    const { page, panel } = mounted;
    assert.equal(await waitFor(() => page.querySelector('[data-tle-hidden-protection-status]')?.textContent.includes('自动备份与核验已开启')), true,
      'initial IndexedDB protection scan should settle before actions are exercised');

    assert.equal(harness.pageRegistry.core.list().map(item => item.id).includes('session.floor'), true);
    assert.equal(harness.activeObservers, 1, 'one narrowly scoped hidden-state observer should be active');

    const jumpInput = page.querySelector('[data-chat-action-input="jump"]');
    const jumpButton = page.querySelector('[data-chat-action-submit="jump"]');
    jumpInput.value = '0';
    jumpButton.click();
    assert.equal(await waitFor(() => harness.commands.includes('/chat-jump 0')), true);

    const rangeStart = page.querySelector('[data-chat-action-input="range-start"]');
    const rangeEnd = page.querySelector('[data-chat-action-input="range-end"]');
    rangeStart.value = '0';
    rangeEnd.value = '1';
    page.querySelector('[data-chat-action-submit="hide"]').click();
    assert.equal(await waitFor(() => harness.messages[0].is_system && harness.messages[1].is_system &&
      page.querySelector('[data-tle-hidden-range]').textContent === '0–1'), true);
    assert.equal(page.querySelector('[data-tle-hidden-range]').textContent, '0–1');

    page.querySelector('[data-chat-action-submit="unhide"]').click();
    assert.equal(await waitFor(() => !harness.messages[0].is_system && !harness.messages[1].is_system &&
      page.querySelector('[data-tle-hidden-range]').textContent === '暂无隐藏楼层'), true);
    assert.equal(page.querySelector('[data-tle-hidden-range]').textContent, '暂无隐藏楼层');

    const keepInput = page.querySelector('[data-quick-hide-count]');
    keepInput.value = '2';
    keepInput.dispatchEvent(new harness.win.Event('input', { bubbles: true }));
    const quickHideButton = page.querySelector('[data-quick-hide-submit]');
    quickHideButton.click();
    assert.equal(await waitFor(() => harness.commands.includes('/hide 0-2') &&
      harness.messages.slice(0, 3).every(item => item.is_system) &&
      page.querySelector('[data-tle-hidden-range]').textContent === '0–2'), true);
    assert.equal(harness.messages.slice(3).some(item => item.is_system), false,
      'the latest two messages must remain visible');
    assert.equal(page.querySelector('[data-tle-hidden-range]').textContent, '0–2');
    const quickHideSettled = await waitFor(() => !quickHideButton.dataset.busy);
    assert.equal(quickHideSettled, true,
      'quick-hide must finish its asynchronous backup before deletion; status=' +
      (page.querySelector('[data-tle-hidden-protection-status]')?.textContent || '') +
      '; notices=' + JSON.stringify(harness.notices.slice(-5)));
    const protectionStatus = page.querySelector('[data-tle-hidden-protection-status]')?.textContent || '';
    assert.ok(protectionStatus.includes('当前保护 3 条隐藏消息'),
      'three protected messages must be persisted before deletion; status=' + protectionStatus +
      '; notices=' + JSON.stringify(harness.notices.slice(-5)));

    harness.messages.splice(1, 1);
    harness.syncChatDOM();
    harness.emit('MESSAGE_DELETED');
    const alert = page.querySelector('[data-tle-hidden-protection-alert]');
    assert.equal(await waitFor(() => !alert.hidden && alert.textContent.includes('1 条旧记录无法可靠定位')), true,
      'deleting a protected message must be reconciled instead of silently shifting its floor index');

    await harness.destroy(ui);
    assert.equal(harness.activeObservers, 0, 'module stop must disconnect its observer');
    assert.equal(harness.listeners.size, 0, 'module stop must unsubscribe all host events');
    ui = null;
  } finally {
    await harness.destroy(ui);
  }
});

test('automatic quick-hide is opt-in, waits for MESSAGE_RECEIVED and preserves the newest X messages', { timeout: 15000 }, async () => {
  const harness = createHarness({ chat: [], autoHide: true, keepCount: 2 });
  let ui;
  try {
    const mounted = await harness.start();
    ui = mounted.ui;
    const quickHideButton = mounted.page.querySelector('[data-quick-hide-submit]');
    assert.equal(await waitFor(() => mounted.page.querySelector('[data-tle-hidden-protection-status]')?.textContent.includes('自动备份与核验已开启')), true);
    assert.equal(harness.listeners.has('MESSAGE_RECEIVED'), true,
      'automatic hide subscribes only when the saved option is enabled');

    harness.messages.push(makeMessage(0), makeMessage(1, { is_user: false, name: 'Assistant' }), makeMessage(2, { is_user: false, name: 'Assistant' }));
    harness.syncChatDOM();
    harness.emit('MESSAGE_RECEIVED', 0);
    await new Promise(resolve => setTimeout(resolve, 50));
    assert.equal(harness.commands.length, 0, 'a user message must never trigger automatic hiding');

    harness.emit('MESSAGE_RECEIVED', 2);
    assert.equal(await waitFor(() => harness.commands.includes('/hide 0-0') &&
      harness.messages[0].is_system === true && !quickHideButton.hasAttribute('data-busy')), true);
    assert.equal(harness.messages[1].is_system, false);
    assert.equal(harness.messages[2].is_system, false);
  } finally {
    await harness.destroy(ui);
  }
});


test('Session Floor receives the same zero-based chat and message lifecycle contract from ST and TT adapters', { timeout: 10000 }, async () => {
  for (const hostId of ['st', 'tt']) {
    const dom = new JSDOM('<!doctype html><html><body><div id="chat"></div></body></html>', {
      url: 'https://' + hostId + '.test/', pretendToBeVisual: true,
    });
    const handlers = new Map();
    const source = {
      on(type, handler) {
        if (!handlers.has(type)) handlers.set(type, new Set());
        handlers.get(type).add(handler);
      },
      off(type, handler) { handlers.get(type)?.delete(handler); },
      emit(type, ...args) { for (const handler of [...(handlers.get(type) || [])]) handler(...args); },
    };
    const commands = [];
    const context = {
      getRequestHeaders: () => ({ 'X-CSRF-Token': 'session-floor-test' }),
      characterId: 0,
      groupId: null,
      chatId: 'chat-1',
      characters: [{ avatar: 'alice.png', name: 'Alice' }],
      chat: [{
        mes: 'first message', name: 'Alice', is_user: false, is_system: false,
        extra: { gen_id: 'generation-0', send_date: '2026-12-05T00:00:00Z' },
      }],
      eventSource: source,
      eventTypes: {
        CHAT_CHANGED: 'chat-changed',
        CHAT_LOADED: 'chat-loaded',
        MESSAGE_RECEIVED: 'message-received',
        MESSAGE_DELETED: 'message-deleted',
      },
      executeSlashCommandsWithOptions: async command => {
        commands.push(command);
        return { isError: false };
      },
    };
    dom.window.SillyTavern = { getContext: () => context };
    dom.window.fetch = async () => ({ ok: true });
    if (hostId === 'tt') {
      dom.window.__TAURITAVERN__ = { abiVersion: 2, ready: Promise.resolve(true) };
      dom.window.__TAURITAVERN_HOST__ = { kind: 'mobile' };
    }

    try {
      const adapter = hostId === 'st'
        ? createSillyTavernAdapter(dom.window, dom.window.document)
        : await createTauriTavernAdapter(dom.window, dom.window.document);
      const snapshot = adapter.getChatSnapshot();
      assert.equal(snapshot.lastMessageId, 0, hostId + ' must keep the first Tavern message at mesid 0');
      assert.equal(snapshot.chat[0].gen_id, 'generation-0');

      let received = 0;
      let deleted = 0;
      const unsubscribeReceived = adapter.subscribe('MESSAGE_RECEIVED', () => received++);
      const unsubscribeDeleted = adapter.subscribe('MESSAGE_DELETED', () => deleted++);
      source.emit('message-received', 0);
      source.emit('message-deleted', 0);
      assert.equal(received, 1, hostId + ' must expose MESSAGE_RECEIVED');
      assert.equal(deleted, 1, hostId + ' must expose MESSAGE_DELETED');

      const result = await adapter.executeSlashCommand('/hide 0-0', snapshot.chatKey);
      assert.equal(result.isError, false);
      assert.deepEqual(commands, ['/hide 0-0']);

      unsubscribeReceived();
      unsubscribeDeleted();
      assert.equal(handlers.get('message-received').size, 0);
      assert.equal(handlers.get('message-deleted').size, 0);
    } finally {
      dom.window.close();
    }
  }
});

test('native deletion keeps the latest X messages visible and rebases the next AI receive cursor', { timeout: 15000 }, async () => {
  const harness = createHarness({ autoHide: true, keepCount: 2 });
  let ui;
  try {
    const mounted = await harness.start();
    ui = mounted.ui;
    const { page } = mounted;
    assert.equal(await waitFor(() =>
      harness.commands.includes('/hide 0-2') &&
      harness.messages.slice(0, 3).every(message => message.is_system) &&
      harness.messages.slice(3).every(message => !message.is_system) &&
      page.querySelector('[data-tle-hidden-protection-status]')?.textContent.includes('当前保护 3 条隐藏消息')
    ), true, 'initial auto-hide should hide the older prefix and retain the newest two messages');

    // Delete the first message in the retained window. The old mesid 4 becomes
    // mesid 3, so the previously hidden mesid 2 must be restored into the
    // newest-two window before another AI response arrives.
    harness.messages.splice(3, 1);
    harness.syncChatDOM();
    harness.emit('MESSAGE_DELETED');
    assert.equal(await waitFor(() =>
      harness.commands.includes('/unhide 2-2') &&
      harness.messages[0].is_system &&
      harness.messages[1].is_system &&
      !harness.messages[2].is_system &&
      !harness.messages[3].is_system
    ), true, 'native deletion should recalculate mesids and keep the newest two messages visible');

    const previousHideCount = harness.commands.filter(command => command === '/hide 0-2').length;
    harness.messages.push(makeMessage(5, {
      name: 'Assistant',
      is_user: false,
      send_date: '2026-12-05T00:00:05Z',
      gen_id: 'generation-5',
      extra: { gen_id: 'generation-5' },
    }));
    harness.syncChatDOM();
    harness.emit('MESSAGE_RECEIVED', 4);

    assert.equal(await waitFor(() =>
      harness.commands.filter(command => command === '/hide 0-2').length > previousHideCount &&
      harness.messages.slice(0, 3).every(message => message.is_system) &&
      harness.messages.slice(3).every(message => !message.is_system)
    ), true, 'the next AI message at the rebased mesid must trigger auto-hide and preserve the newest two');
  } finally {
    await harness.destroy(ui);
  }
});

test('automatic quick-hide does not subscribe when disabled', { timeout: 10000 }, async () => {
  const harness = createHarness();
  let ui;
  try {
    const mounted = await harness.start();
    ui = mounted.ui;
    assert.equal(harness.listeners.has('MESSAGE_RECEIVED'), false);
    assert.equal(harness.listeners.has('MESSAGE_DELETED'), true,
      'message-deletion reconciliation remains active independently of auto-hide');
  } finally {
    await harness.destroy(ui);
  }
});
