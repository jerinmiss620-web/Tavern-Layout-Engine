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
  const adapter = {
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    getChatSnapshot: () => snapshot,
    getCurrentRole: () => null,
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
  });
  return {
    dom, pages, ui, listeners, emit,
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
    assert.equal(harness.counts.companionActivations, 2, 'the first registered page is initially active, then tab selection activates it again');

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
    assert.equal(await waitFor(() => button.hidden === true), true,
      'the Core button hides when there is no visible Session Page');
    assert.equal(ui.getStatus().visible, false);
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
