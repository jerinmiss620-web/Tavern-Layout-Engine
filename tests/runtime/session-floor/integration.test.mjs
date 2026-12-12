import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { definition as sessionFloorDefinition } from '../../../runtime/features/session-floor/entry.js';

function makeHost() {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div><div id="top-settings-holder"></div>
    <section id="session-panel"><nav class="tle-chat-tools-tabs"></nav></section>
    <div id="chat"></div>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  const chat = Array.from({ length: 10 }, (_, index) => ({
    mes: 'message-' + index,
    name: index % 2 ? 'User' : 'Character',
    is_user: index % 2 === 1,
    is_system: false,
    send_date: '2026-12-05T00:00:' + String(index).padStart(2, '0'),
    extra: { gen_id: 'gen-' + index },
  }));
  let snapshot = {
    chatKey: 'character:0:chat-a',
    ownerType: 'character',
    ownerId: '0',
    currentChatId: 'chat-a',
    lastMessageId: chat.length - 1,
    chat,
  };
  const eventTypes = {
    CHAT_CHANGED: 'chat_changed',
    CHAT_LOADED: 'chat_loaded',
    MESSAGE_RECEIVED: 'message_received',
    MESSAGE_DELETED: 'message_deleted',
  };
  const listeners = new Map();
  const eventSource = {
    on(type, handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(handler);
    },
    removeListener(type, handler) { listeners.get(type)?.delete(handler); },
  };
  const commands = [];
  let lastJump = null;
  const readCounts = { snapshots: 0, identities: 0, summaries: 0 };
  const hostAdapter = {
    id: 'st',
    hostWindow: win,
    hostDocument: win.document,
    getContext() {
      return {
        getRequestHeaders: () => ({}),
        eventSource,
        eventTypes,
        accountStorage: null,
      };
    },
    getInfo() { return { id: 'st', hostKind: 'web' }; },
    getHostKind() { return 'web'; },
    getRequestHeaders() { return {}; },
    fetch: async () => ({ ok: true }),
    withThemeControl(action) { return action(null); },
    getThemeSelect() { return null; },
    listThemes() { return []; },
    getActiveTheme() { return ''; },
    saveSettingsDebounced: async () => true,
    resetActiveTheme: async () => true,
    getChatIdentity() {
      readCounts.identities++;
      const { chatKey, ownerType, ownerId, currentChatId, lastMessageId } = snapshot;
      return Object.freeze({ chatKey, ownerType, ownerId, currentChatId, lastMessageId });
    },
    getChatSummary() {
      readCounts.summaries++;
      const hiddenMessageIds = [];
      for (let index = 0; index < snapshot.chat.length; index++) {
        if (snapshot.chat[index]?.is_system === true || snapshot.chat[index]?.is_system === 'true'
          || snapshot.chat[index]?.is_system === 1) hiddenMessageIds.push(index);
      }
      return Object.freeze({
        chatKey: snapshot.chatKey,
        ownerType: snapshot.ownerType,
        ownerId: snapshot.ownerId,
        currentChatId: snapshot.currentChatId,
        lastMessageId: snapshot.lastMessageId,
        messageCount: snapshot.chat.length,
        hiddenMessageIds: Object.freeze(hiddenMessageIds),
      });
    },
    getChatSnapshot() { readCounts.snapshots++; return snapshot; },
    resetReadCounts() { readCounts.snapshots = 0; readCounts.identities = 0; readCounts.summaries = 0; },
    get readCounts() { return { ...readCounts }; },
    getCurrentRole() { return { key: 'character.png', name: 'Character' }; },
    isGenerating() { return false; },
    async executeSlashCommand(command, expectedChatKey) {
      assert.equal(snapshot.chatKey, expectedChatKey);
      commands.push(command);
      let match = command.match(/^\/(chat-jump) (\d+)$/);
      if (match) { lastJump = Number(match[2]); return { isError: false }; }
      match = command.match(/^\/(hide|unhide) (\d+)-(\d+)$/);
      if (match) {
        const hidden = match[1] === 'hide';
        for (let index = Number(match[2]); index <= Number(match[3]); index++) {
          if (snapshot.chat[index]) snapshot.chat[index].is_system = hidden;
        }
        return { isError: false };
      }
      return { isError: true, errorMessage: 'unexpected slash command' };
    },
    subscribe(eventKey, handler) {
      const type = eventTypes[eventKey];
      if (!type) throw new Error('unsupported event ' + eventKey);
      eventSource.on(type, handler);
      return () => eventSource.removeListener(type, handler);
    },
    observeChatRoot(handler) {
      let previous = win.document.getElementById('chat');
      const observer = new win.MutationObserver(() => {
        const current = win.document.getElementById('chat');
        if (current === previous) return;
        const hadRoot = Boolean(previous);
        const hasRoot = Boolean(current);
        previous = current;
        handler(Object.freeze({ hadRoot, hasRoot }));
      });
      observer.observe(win.document.body || win.document.documentElement, { childList: true, subtree: true });
      return () => observer.disconnect();
    },
    emit(eventKey, ...args) {
      for (const handler of [...(listeners.get(eventTypes[eventKey]) || [])]) handler(...args);
    },
    setSnapshot(next) { snapshot = next; },
    get snapshot() { return snapshot; },
    get commands() { return commands; },
    get lastJump() { return lastJump; },
    listenerCount(eventKey) { return (listeners.get(eventTypes[eventKey]) || new Set()).size; },
  };
  win.toastr = { info() {}, success() {}, warning() {}, error() {} };
  return { dom, win, hostAdapter };
}
const tick = (win, ms = 25) => new Promise(resolve => win.setTimeout(resolve, ms));

async function boundedCleanup(core, mounted, dom) {
  try { mounted?.destroy(); } catch {}
  await Promise.race([
    core.destroy(),
    new Promise(resolve => setTimeout(resolve, 1000)),
  ]);
  dom.window.close();
}

test('Session Floor mounts as an independent page and preserves jump, hide, restore and quick-hide actions', { timeout: 15000 }, async t => {
  const { dom, win, hostAdapter } = makeHost();
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document, hostAdapter, version: '0.3.377',
  });
  let activePage = 'session.floor';
  let mounted = null;
  t.after(async () => { await boundedCleanup(core, mounted, dom); });
  core.register(sessionFloorDefinition);
  const start = await core.startAll();
  assert.equal(start.every(item => item.status === 'fulfilled'), true);
  mounted = core.sessionPages.mountUI(win.document.getElementById('session-panel'), {
    getActivePage: () => activePage,
    onFallback: id => { activePage = id; },
  });
  const page = win.document.querySelector('[data-chat-tools-page="session.floor"]');
  assert.ok(page);
  assert.equal(page.hidden, false);
  await tick(win, 80);
  hostAdapter.resetReadCounts();
  hostAdapter.emit('CHAT_CHANGED');
  await tick(win, 100);
  assert.equal(hostAdapter.readCounts.summaries, 1,
    'the open Floor page refreshes from the lightweight hidden-index summary');
  assert.equal(hostAdapter.readCounts.snapshots, 1,
    'the lifecycle verification creates one full snapshot, then validates with identity only');

  const originalChat = hostAdapter.snapshot.chat;
  hostAdapter.setSnapshot({
    ...hostAdapter.snapshot,
    chatKey: 'character:0:',
    currentChatId: '',
    chat: [],
    lastMessageId: -1,
  });
  hostAdapter.resetReadCounts();
  hostAdapter.emit('CHAT_CHANGED');
  await tick(win, 30);
  assert.equal(hostAdapter.readCounts.snapshots, 0,
    'closing a chat skips full snapshots and hidden-floor scans');
  assert.equal(hostAdapter.readCounts.summaries, 0);

  hostAdapter.setSnapshot({
    ...hostAdapter.snapshot,
    chatKey: 'character:0:chat-a',
    currentChatId: 'chat-a',
    chat: originalChat,
    lastMessageId: originalChat.length - 1,
  });
  hostAdapter.emit('CHAT_CHANGED');
  await tick(win, 80);

  const jumpInput = page.querySelector('[data-chat-action-input="jump"]');
  jumpInput.value = '0';
  page.querySelector('[data-chat-action-submit="jump"]').click();
  await tick(win);
  assert.equal(hostAdapter.lastJump, 0, 'the first Tavern message is mesid 0');

  const startInput = page.querySelector('[data-chat-action-input="range-start"]');
  const endInput = page.querySelector('[data-chat-action-input="range-end"]');
  startInput.value = '2';
  endInput.value = '3';
  page.querySelector('[data-chat-action-submit="hide"]').click();
  await tick(win, 50);
  assert.equal(hostAdapter.snapshot.chat[2].is_system, true);
  assert.equal(hostAdapter.snapshot.chat[3].is_system, true);

  page.querySelector('[data-chat-action-submit="unhide"]').click();
  await tick(win, 50);
  assert.equal(hostAdapter.snapshot.chat[2].is_system, false);
  assert.equal(hostAdapter.snapshot.chat[3].is_system, false);

  const keepInput = page.querySelector('[data-quick-hide-count]');
  keepInput.value = '3';
  keepInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await tick(win);
  page.querySelector('[data-quick-hide-submit]').click();
  await tick(win, 80);
  assert.equal(hostAdapter.commands.includes('/hide 0-6'), true);
  assert.equal(hostAdapter.snapshot.chat.slice(0, 7).every(message => message.is_system), true);
  assert.equal(hostAdapter.snapshot.chat.slice(7).some(message => message.is_system), false);

  await core.stop('session.floor');
  assert.equal(win.document.querySelector('[data-chat-tools-page="session.floor"]'), null);
  mounted.destroy();
});

test('auto-hide subscribes only while enabled, applies after AI receive, and unsubscribes on module stop', { timeout: 15000 }, async t => {
  const { dom, win, hostAdapter } = makeHost();
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document, hostAdapter, version: '0.3.377',
  });
  let mounted = null;
  t.after(async () => { await boundedCleanup(core, mounted, dom); });
  core.register(sessionFloorDefinition);
  await core.startAll();
  assert.equal(hostAdapter.listenerCount('MESSAGE_DELETED'), 1, 'deletion reconciliation stays active independently of auto-hide');
  let activePage = 'session.floor';
  mounted = core.sessionPages.mountUI(win.document.getElementById('session-panel'), {
    getActivePage: () => activePage,
    onFallback: id => { activePage = id; },
  });
  const page = win.document.querySelector('[data-chat-tools-page="session.floor"]');
  const keepInput = page.querySelector('[data-quick-hide-count]');
  keepInput.value = '3';
  keepInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  const auto = page.querySelector('[data-quick-hide-auto]');
  auto.checked = true;
  auto.dispatchEvent(new win.Event('change', { bubbles: true }));
  await tick(win, 100);
  assert.equal(hostAdapter.commands.includes('/hide 0-6'), true);

  const next = hostAdapter.snapshot.chat.concat([{
    mes: 'new AI response', name: 'Character', is_user: false, is_system: false,
    send_date: '2026-12-05T00:01:00', extra: { gen_id: 'gen-10' },
  }]);
  hostAdapter.setSnapshot({ ...hostAdapter.snapshot, chat: next, lastMessageId: 10 });
  hostAdapter.emit('MESSAGE_RECEIVED', 10);
  await tick(win, 120);
  assert.equal(hostAdapter.commands.includes('/hide 0-7'), true);
  assert.equal(hostAdapter.snapshot.chat.slice(8).every(message => !message.is_system), true);

  const afterDelete = { ...hostAdapter.snapshot, chat: hostAdapter.snapshot.chat.slice(1), lastMessageId: 9 };
  hostAdapter.setSnapshot(afterDelete);
  hostAdapter.emit('MESSAGE_DELETED');
  await tick(win, 120);
  const protectionAlert = page.querySelector('[data-tle-hidden-protection-alert]');
  assert.equal(protectionAlert.hidden, false, 'native deletion should reconcile the guard even when its records become unmatchable');
  assert.match(protectionAlert.textContent, /旧记录无法可靠定位/);

  await core.stop('session.floor');
  assert.equal(hostAdapter.listenerCount('MESSAGE_RECEIVED'), 0);
  assert.equal(hostAdapter.listenerCount('MESSAGE_DELETED'), 0);
  mounted.destroy();
});
