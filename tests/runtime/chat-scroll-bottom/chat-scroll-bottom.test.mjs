import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createCoreRuntime } from '../../../runtime/core/index.js';
import { createHostService } from '../../../runtime/core/host-service.js';
import { createChatContextService } from '../../../runtime/core/chat-context.js';
import { definition as scrollBottom } from '../../../runtime/features/chat-scroll-bottom/entry.js';

function createHarness({ enabled } = {}) {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>' +
    '<main id="chat"><div class="mes">message</div></main>' +
    '<section id="form_sheld"><button id="mes_stop" style="display:none"></button></section>' +
    '<section id="tle-control-panel"><input type="checkbox" data-tle-setting="scroll-bottom-enabled"></section></body></html>',
    { url: 'https://scroll-bottom.test/', pretendToBeVisual: true },
  );
  const win = dom.window;
  const doc = win.document;
  const frames = new Map();
  let frameId = 0;
  win.requestAnimationFrame = callback => {
    const id = ++frameId;
    frames.set(id, callback);
    return id;
  };
  win.cancelAnimationFrame = id => frames.delete(id);
  const flushFrames = () => {
    let guard = 0;
    while (frames.size && guard++ < 20) {
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback(0);
    }
  };
  win.matchMedia = query => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} });

  let activeMutationObservers = 0;
  const NativeMutationObserver = win.MutationObserver;
  win.MutationObserver = class TrackedMutationObserver extends NativeMutationObserver {
    constructor(callback) { super(callback); this.active = true; activeMutationObservers++; }
    disconnect() {
      if (this.active) { this.active = false; activeMutationObservers--; }
      return super.disconnect();
    }
  };

  const chat = doc.getElementById('chat');
  Object.defineProperties(chat, {
    scrollHeight: { configurable: true, writable: true, value: 1200 },
    clientHeight: { configurable: true, writable: true, value: 500 },
  });
  chat.scrollTop = 200;
  let scrollCall = null;
  chat.scrollTo = options => { scrollCall = options; };
  const setGeometry = node => {
    Object.defineProperties(node, {
      scrollHeight: { configurable: true, writable: true, value: 1200 },
      clientHeight: { configurable: true, writable: true, value: 500 },
    });
    node.scrollTop = 200;
    node.scrollTo = options => { scrollCall = options; };
  };

  if (enabled !== undefined) win.localStorage.setItem('tle.scrollBottom.enabled', String(Boolean(enabled)));

  const subscriptions = new Map();
  const rootObservers = new Set();
  let generating = false;
  let generationReads = 0;
  const adapter = {
    hostWindow: win,
    hostDocument: doc,
    getInfo: () => ({ id: 'st', hostKind: 'web' }),
    getHostKind: () => 'web',
    getChatSnapshot: () => ({ chatKey: 'character:0:chat-a', chat: [], lastMessageId: -1 }),
    isGenerating: () => { generationReads++; return generating; },
    subscribe(eventKey, handler) {
      const listeners = subscriptions.get(eventKey) || new Set();
      listeners.add(handler);
      subscriptions.set(eventKey, listeners);
      return () => {
        listeners.delete(handler);
        if (!listeners.size) subscriptions.delete(eventKey);
      };
    },
    observeChatRoot(handler) {
      rootObservers.add(handler);
      return () => rootObservers.delete(handler);
    },
  };
  const host = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    services: { host, 'chat-context': chatContext },
    storage: win.localStorage,
    AbortController: win.AbortController,
  });
  const emit = (key, ...args) => {
    for (const handler of [...(subscriptions.get(key) || [])]) handler(...args);
  };

  return {
    dom, win, doc, core, chatContext, subscriptions, rootObservers, frames,
    emit, flushFrames, setGeometry,
    set generating(value) { generating = Boolean(value); },
    get generationReads() { return generationReads; },
    get activeMutationObservers() { return activeMutationObservers; },
    get setting() { return doc.querySelector('[data-tle-setting="scroll-bottom-enabled"]'); },
    get scrollCall() { return scrollCall; },
  };
}

function dispatchChange(win, input, checked) {
  input.checked = checked;
  input.dispatchEvent(new win.Event('change', { bubbles: true }));
}

async function settleObservers() {
  await new Promise(resolve => setTimeout(resolve, 0));
}

test('Scroll Bottom preserves the composer button, generation indicator, native events and structural rebinding', async () => {
  const h = createHarness();
  const { core, win, doc } = h;
  core.register(scrollBottom);
  await core.start('chat.scroll-bottom');
  h.flushFrames();

  assert.equal(core.getStatus('chat.scroll-bottom').status, 'active');
  assert.equal(h.setting.checked, true, 'the existing Scroll Bottom setting defaults on');
  assert.ok(doc.getElementById('tle-chat-scroll-bottom-style'));
  const button = doc.getElementById('tle-scroll-bottom');
  assert.ok(button, 'the control is mounted inside the native composer');
  assert.equal(button.parentElement.id, 'form_sheld');
  assert.equal(button.dataset.visible, 'true', 'the control appears when the user is more than 100px from the bottom');
  assert.equal(button.disabled, false);
  assert.equal(doc.querySelectorAll('#tle-control-panel [data-tle-setting="scroll-bottom-enabled"]').length, 1);
  assert.equal(doc.querySelectorAll('#tle-scroll-bottom').length, 1);
  assert.ok(h.subscriptions.size >= 13);
  assert.equal(h.rootObservers.size, 1);
  assert.equal(h.activeMutationObservers, 2, 'surface and narrowly scoped native stop-button observers');

  button.click();
  assert.deepEqual(h.scrollCall, { top: 1200, behavior: 'smooth' },
    'the return control keeps smooth scrolling to the latest message');

  const chat = doc.getElementById('chat');
  chat.scrollTop = 700;
  chat.dispatchEvent(new win.Event('scroll'));
  h.flushFrames();
  await settleObservers();
  assert.equal(button.dataset.visible, 'false');
  assert.equal(button.disabled, true);

  h.generating = true;
  h.emit('GENERATION_STARTED', 'normal', {}, false);
  h.flushFrames();
  assert.equal(button.dataset.mode, 'generating');
  assert.equal(button.dataset.visible, 'true');
  assert.equal(button.disabled, true, 'generation indicator is visible but not clickable when already at the bottom');

  h.emit('GENERATION_ENDED');
  h.flushFrames();
  assert.equal(button.dataset.mode, 'return');
  assert.equal(button.dataset.visible, 'false');

  h.emit('GENERATION_STARTED', 'quiet', {}, false);
  h.flushFrames();
  assert.equal(core.getStatus('chat.scroll-bottom').status, 'active');
  assert.equal(button.dataset.mode, 'return', 'quiet generation must not activate the indicator');
  h.emit('GENERATION_STARTED', 'normal', {}, true);
  h.flushFrames();
  assert.equal(button.dataset.mode, 'return', 'dry-run generation must not activate the indicator');

  chat.scrollTop = 200;
  h.emit('MESSAGE_RECEIVED');
  h.flushFrames();
  assert.equal(button.dataset.visible, 'true', 'native message events refresh the distance state');

  const oldChat = doc.getElementById('chat');
  const newChat = doc.createElement('main');
  newChat.id = 'chat';
  newChat.className = 'chat-replacement';
  newChat.innerHTML = '<div class="mes">new chat</div>';
  h.setGeometry(newChat);
  oldChat.replaceWith(newChat);
  await settleObservers();
  for (const observer of [...h.rootObservers]) observer();
  h.flushFrames();
  assert.equal(button.parentElement.id, 'form_sheld');
  newChat.dispatchEvent(new win.Event('scroll'));
  assert.equal(newChat.contains(button), false);

  const oldForm = doc.getElementById('form_sheld');
  const newForm = doc.createElement('section');
  newForm.id = 'form_sheld';
  oldForm.replaceWith(newForm);
  await settleObservers();
  h.flushFrames();
  assert.equal(oldForm.querySelector('#tle-scroll-bottom'), null);
  assert.equal(newForm.querySelector('#tle-scroll-bottom'), button,
    'the composer button must move to a replacement native form');
  assert.equal(doc.querySelectorAll('#tle-scroll-bottom').length, 1);
  button.click();
  assert.deepEqual(h.scrollCall, { top: 1200, behavior: 'smooth' },
    'the original click handler must remain active after moving the button');

  dispatchChange(win, h.setting, false);
  assert.equal(win.localStorage.getItem('tle.scrollBottom.enabled'), 'false');
  assert.equal(doc.getElementById('tle-scroll-bottom'), null);
  assert.equal(doc.getElementById('tle-chat-scroll-bottom-style'), null);
  assert.equal(h.subscriptions.size, 0);
  assert.equal(h.rootObservers.size, 0);
  assert.equal(h.activeMutationObservers, 0);
  assert.equal(h.frames.size, 0);

  dispatchChange(win, h.setting, true);
  h.flushFrames();
  assert.ok(doc.getElementById('tle-scroll-bottom'));
  await core.stop('chat.scroll-bottom');
  assert.equal(doc.getElementById('tle-scroll-bottom'), null);
  assert.equal(doc.getElementById('tle-chat-scroll-bottom-style'), null);
  assert.equal(h.subscriptions.size, 0);
  assert.equal(h.rootObservers.size, 0);
  assert.equal(h.activeMutationObservers, 0);

  await core.destroy();
  h.chatContext.destroy();
  h.dom.window.close();
});

test('Scroll Bottom respects a saved disabled preference and adds no replacement settings UI', async () => {
  const h = createHarness({ enabled: false });
  const { core, win, doc } = h;
  core.register(scrollBottom);
  await core.start('chat.scroll-bottom');

  assert.equal(h.setting.checked, false);
  assert.equal(doc.getElementById('tle-scroll-bottom'), null);
  assert.equal(doc.getElementById('tle-chat-scroll-bottom-style'), null);
  assert.equal(h.subscriptions.size, 0, 'disabled Scroll Bottom must not subscribe to host events');
  assert.equal(h.rootObservers.size, 0);
  assert.equal(h.activeMutationObservers, 0);
  assert.equal(doc.querySelectorAll('[data-tle-setting="scroll-bottom-enabled"]').length, 1);

  dispatchChange(win, h.setting, true);
  h.flushFrames();
  assert.equal(win.localStorage.getItem('tle.scrollBottom.enabled'), 'true');
  assert.ok(doc.getElementById('tle-scroll-bottom'));

  await core.destroy();
  h.chatContext.destroy();
  assert.equal(doc.getElementById('tle-scroll-bottom'), null);
  assert.equal(doc.getElementById('tle-chat-scroll-bottom-style'), null);
  h.dom.window.close();
});

test('Scroll Bottom coalesces native generation visibility reads and honors explicit generation events', async () => {
  const h = createHarness();
  const { core, doc } = h;
  core.register(scrollBottom);
  try {
    await core.start('chat.scroll-bottom');
    h.flushFrames();
    const before = h.generationReads;
    const button = doc.getElementById('tle-scroll-bottom');
    h.generating = true;
    h.emit('CHAT_CHANGED');
    h.emit('CHAT_LOADED');
    assert.equal(h.generationReads, before, 'chat lifecycle only schedules the native visibility read');
    h.flushFrames();
    assert.equal(h.generationReads, before + 1, 'one native visibility read per frame');
    assert.equal(button.dataset.mode, 'generating');
    h.emit('CHAT_CHANGED');
    h.emit('GENERATION_ENDED');
    h.flushFrames();
    assert.equal(h.generationReads, before + 1, 'explicit generation end cancels stale pending visibility read');
    assert.equal(button.dataset.mode, 'return');
    h.emit('CHAT_LOADED');
    h.emit('GENERATION_STARTED', 'normal', {}, false);
    h.flushFrames();
    assert.equal(h.generationReads, before + 2, 'generation start confirms native visibility once');
    assert.equal(button.dataset.mode, 'generating');
  } finally {
    await core.destroy();
    h.chatContext.destroy();
    h.dom.window.close();
  }
});

test('Scroll Bottom throttles scroll-only geometry reads and retains a trailing update', async () => {
  const h = createHarness();
  const { core, win, doc } = h;
  core.register(scrollBottom);
  const chat = doc.getElementById('chat');
  let reads = 0;
  Object.defineProperty(chat, 'scrollHeight', { configurable: true, get() { reads++; return 1200; } });
  try {
    await core.start('chat.scroll-bottom'); h.flushFrames();
    const before = reads;
    const button = doc.getElementById('tle-scroll-bottom');
    chat.dispatchEvent(new win.Event('scroll')); h.flushFrames();
    assert.equal(reads, before, 'scroll-only rAF must not read geometry');
    await settleObservers();
    assert.equal(reads, before + 1);
    for (let i=0;i<20;i++) { chat.scrollTop = 700; chat.dispatchEvent(new win.Event('scroll')); h.flushFrames(); }
    assert.equal(reads, before + 1, 'a burst does not force a geometry read per frame');
    await new Promise(resolve => setTimeout(resolve, 100)); h.flushFrames();
    await settleObservers();
    assert.equal(reads, before + 2, 'one trailing sample updates the final state');
    assert.equal(button.dataset.visible, 'false');
    chat.scrollTop = 200;
    h.emit('MESSAGE_RECEIVED'); h.flushFrames();
    assert.equal(button.dataset.visible, 'true', 'native message changes remain immediate');
    chat.dispatchEvent(new win.Event('scroll'));
    await core.stop('chat.scroll-bottom');
    const stoppedReads = reads;
    await new Promise(resolve => setTimeout(resolve, 100)); h.flushFrames();
    assert.equal(reads, stoppedReads, 'pending scroll work is cancelled on stop');
  } finally { await core.destroy(); h.chatContext.destroy(); h.dom.window.close(); }
});

test('Scroll Bottom scroll task can be superseded by lifecycle and cancelled before reading layout', async () => {
  const h = createHarness();
  const { core, win, doc } = h;
  core.register(scrollBottom);
  const chat = doc.getElementById('chat');
  let reads = 0;
  Object.defineProperty(chat, 'scrollHeight', { configurable: true, get() { reads++; return 1200; } });
  try {
    await core.start('chat.scroll-bottom'); h.flushFrames();
    const before = reads;
    chat.dispatchEvent(new win.Event('scroll')); h.flushFrames();
    assert.equal(reads, before);
    h.emit('MESSAGE_RECEIVED'); h.flushFrames();
    assert.equal(reads, before + 1, 'native event supersedes pending scroll task');
    await settleObservers();
    assert.equal(reads, before + 1, 'superseded task never reads again');
    chat.dispatchEvent(new win.Event('scroll')); h.flushFrames();
    assert.equal(reads, before + 1);
    await core.stop('chat.scroll-bottom');
    await settleObservers();
    assert.equal(reads, before + 1, 'stop cancels the post-frame task');
    assert.equal(h.frames.size, 0);
    assert.equal(h.activeMutationObservers, 0);
  } finally { await core.destroy(); h.chatContext.destroy(); h.dom.window.close(); }
});

test('Scroll Bottom does not confuse a slash command with AI generation in the Core service facade', async () => {
  const h = createHarness();
  const { core, doc } = h;
  core.register(scrollBottom);
  try {
    await core.start('chat.scroll-bottom');
    h.flushFrames();
    const button = doc.getElementById('tle-scroll-bottom');
    const stop = doc.getElementById('mes_stop');
    h.emit('GENERATION_STARTED', 'normal', {}, false);
    h.flushFrames();
    h.emit('MORE_MESSAGES_LOADED');
    h.flushFrames();
    assert.equal(button.dataset.mode, 'return');
    assert.equal(button.dataset.visible, 'true');
    assert.equal(button.disabled, false);
    button.click();
    assert.deepEqual(h.scrollCall, { top: 1200, behavior: 'smooth' });
    h.emit('GENERATION_STARTED', 'normal', {}, false);
    h.flushFrames();
    h.generating = true;
    stop.style.display = 'flex';
    await settleObservers(); h.flushFrames();
    assert.equal(button.dataset.mode, 'generating');
    h.generating = false;
    stop.style.display = 'none';
    await settleObservers(); h.flushFrames();
    assert.equal(button.dataset.mode, 'return');
    await core.stop('chat.scroll-bottom');
    assert.equal(h.activeMutationObservers, 0);
  } finally { await core.destroy(); h.chatContext.destroy(); h.dom.window.close(); }
});

test('TT streaming: a history pan beats a pending full-height write, then hands scrolling back', async () => {
  const h = createHarness();
  const { win, doc, core } = h;
  const chat = doc.getElementById('chat');
  const mes = chat.querySelector('.mes');
  function touch(type, x, y) {
    const event = new win.Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'touches', {
      value: y == null ? [] : [{ identifier: 7, clientX: x, clientY: y }],
    });
    assert.ok(mes.dispatchEvent(event), 'the pan must remain native');
  }
  function pan(x = 50, y = 180) {
    touch('touchstart', 50, 100);
    touch('touchmove', x, y);
  }
  const restored = () => assert.equal(Object.hasOwn(chat, 'scrollTop'), false);
  core.register(scrollBottom);
  try {
    await core.start('chat.scroll-bottom');
    h.flushFrames();
    pan(); restored();
    chat.scrollTop = 700;
    h.generating = true;
    h.emit('GENERATION_STARTED', 'normal', {}, false);
    h.flushFrames();
    pan(160, 105); restored();
    pan(50, 50); restored();
    pan(51, 102); restored();
    pan();
    chat.scrollTop = 620;
    touch('touchend');
    // Simulate a TT callback queued before the native scroll event.
    chat.scrollTop = chat.scrollHeight;
    assert.equal(chat.scrollTop, 620);
    h.emit('MESSAGE_UPDATED');
    h.flushFrames();
    restored();
    const button = doc.getElementById('tle-scroll-bottom');
    assert.equal(button.disabled, false, 'even a short pan can resume streaming');
    pan();
    button.click();
    assert.deepEqual(h.scrollCall, { top: 1200, behavior: 'instant' });
    restored();
    pan(); touch('touchcancel'); h.flushFrames(); restored();
    pan(); h.emit('CHAT_CHANGED'); restored(); h.flushFrames();
    pan(); h.emit('GENERATION_STOPPED'); restored();
    h.emit('GENERATION_STARTED', 'normal', {}, false); h.flushFrames();
    pan();
    assert.ok(Object.hasOwn(chat, 'scrollTop'));
    dispatchChange(win, h.setting, false);
    restored();
  } finally { await core.destroy(); h.chatContext.destroy(); h.dom.window.close(); }
});
