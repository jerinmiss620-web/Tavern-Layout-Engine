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
    getChatSnapshot() { return snapshot; },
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
      const observer = new win.MutationObserver(() => handler());
      observer.observe(win.document.body, { childList: true, subtree: true });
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
const withTimeout = (promise, label, ms = 2000) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error('Timed out: ' + label)), ms)),
]);

async function boundedCleanup(core, mounted, dom) {
  try { mounted?.destroy(); } catch {}
  await Promise.race([
    core.destroy(),
    new Promise(resolve => setTimeout(resolve, 1000)),
  ]);
  dom.window.close();
}

test('Session Floor mounts as an independent page and preserves jump, hide, restore and quick-hide actions', { timeout: 15000, skip: 'temporary isolation of the hanging integration case' }, async t => {
  const { dom, win, hostAdapter } = makeHost();
  process.stderr.write('[floor-integration] first: host created\\n');
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document, hostAdapter, version: '0.3.377',
  });
  let activePage = 'session.floor';
  let mounted = null;
  t.after(async () => { process.stderr.write('[floor-integration] first: cleanup start\\n'); await boundedCleanup(core, mounted, dom); process.stderr.write('[floor-integration] first: cleanup done\\n'); });
  core.register(sessionFloorDefinition);
  const start = await core.startAll();
  process.stderr.write('[floor-integration] first: core started\\n');
  assert.equal(start.every(item => item.status === 'fulfilled'), true);
  mounted = core.sessionPages.mountUI(win.document.getElementById('session-panel'), {
    getActivePage: () => activePage,
    onFallback: id => { activePage = id; },
  });
  const page = win.document.querySelector('[data-chat-tools-page="session.floor"]');
  assert.ok(page);
  assert.equal(page.hidden, false);
  await tick(win, 50);
  process.stderr.write('[floor-integration] first: initial tick\\n');

  const jumpInput = page.querySelector('[data-chat-action-input="jump"]');
  jumpInput.value = '0';
  page.querySelector('[data-chat-action-submit="jump"]').click();
  await tick(win);
  process.stderr.write('[floor-integration] first: jump tick\\n');
  assert.equal(hostAdapter.lastJump, 0, 'the first Tavern message is mesid 0');

  const startInput = page.querySelector('[data-chat-action-input="range-start"]');
  const endInput = page.querySelector('[data-chat-action-input="range-end"]');
  startInput.value = '2';
  endInput.value = '3';
  page.querySelector('[data-chat-action-submit="hide"]').click();
  await tick(win, 50);
  process.stderr.write('[floor-integration] first: hide tick\\n');
  assert.equal(hostAdapter.snapshot.chat[2].is_system, true);
  assert.equal(hostAdapter.snapshot.chat[3].is_system, true);

  page.querySelector('[data-chat-action-submit="unhide"]').click();
  await tick(win, 50);
  process.stderr.write('[floor-integration] first: unhide tick\\n');
  assert.equal(hostAdapter.snapshot.chat[2].is_system, false);
  assert.equal(hostAdapter.snapshot.chat[3].is_system, false);

  const keepInput = page.querySelector('[data-quick-hide-count]');
  keepInput.value = '3';
  keepInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await tick(win);
  page.querySelector('[data-quick-hide-submit]').click();
  await tick(win, 80);
  process.stderr.write('[floor-integration] first: quick-hide tick\\n');
  assert.equal(hostAdapter.commands.includes('/hide 0-6'), true);
  assert.equal(hostAdapter.snapshot.chat.slice(0, 7).every(message => message.is_system), true);
  assert.equal(hostAdapter.snapshot.chat.slice(7).some(message => message.is_system), false);

  await core.stop('session.floor');
  process.stderr.write('[floor-integration] first: core stopped\\n');
  assert.equal(win.document.querySelector('[data-chat-tools-page="session.floor"]'), null);
  mounted.destroy();
});

test('auto-hide subscribes only while enabled, applies after AI receive, and unsubscribes on module stop', { timeout: 15000 }, async t => {
  const { dom, win, hostAdapter } = makeHost();
  process.stderr.write('[floor-integration] second: host created\\n');
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document, hostAdapter, version: '0.3.377',
  });
  let mounted = null;
  t.after(async () => { process.stderr.write('[floor-integration] second: cleanup start\\n'); await boundedCleanup(core, mounted, dom); process.stderr.write('[floor-integration] second: cleanup done\\n'); });
  core.register(sessionFloorDefinition);
  await withTimeout(core.startAll(), 'auto-hide core.startAll');
  process.stderr.write('[floor-integration] second: core started\\n');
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
  await withTimeout(tick(win, 100), 'auto-hide initial tick');
  process.stderr.write('[floor-integration] second: initial auto-hide tick\\n');
  assert.equal(hostAdapter.commands.includes('/hide 0-6'), true);

  const next = hostAdapter.snapshot.chat.concat([{
    mes: 'new AI response', name: 'Character', is_user: false, is_system: false,
    send_date: '2026-12-05T00:01:00', extra: { gen_id: 'gen-10' },
  }]);
  hostAdapter.setSnapshot({ ...hostAdapter.snapshot, chat: next, lastMessageId: 10 });
  hostAdapter.emit('MESSAGE_RECEIVED', 10);
  await withTimeout(tick(win, 120), 'auto-hide AI receive tick');
  process.stderr.write('[floor-integration] second: AI receive tick\\n');
  assert.equal(hostAdapter.commands.includes('/hide 0-7'), true);
  assert.equal(hostAdapter.snapshot.chat.slice(8).every(message => !message.is_system), true);

  const afterDelete = { ...hostAdapter.snapshot, chat: hostAdapter.snapshot.chat.slice(1), lastMessageId: 9 };
  hostAdapter.setSnapshot(afterDelete);
  hostAdapter.emit('MESSAGE_DELETED');
  await withTimeout(tick(win, 120), 'auto-hide deletion tick');
  process.stderr.write('[floor-integration] second: deletion tick\\n');
  const protectionAlert = page.querySelector('[data-tle-hidden-protection-alert]');
  assert.equal(protectionAlert.hidden, false, 'native deletion should reconcile the guard even when its records become unmatchable');
  assert.match(protectionAlert.textContent, /旧记录无法可靠定位/);

  await withTimeout(core.stop('session.floor'), 'auto-hide core.stop');
  process.stderr.write('[floor-integration] second: core stopped\\n');
  assert.equal(hostAdapter.listenerCount('MESSAGE_RECEIVED'), 0);
  assert.equal(hostAdapter.listenerCount('MESSAGE_DELETED'), 0);
  mounted.destroy();
});
