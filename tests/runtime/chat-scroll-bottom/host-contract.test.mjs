import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createCoreRuntime } from '../../../runtime/core/index.js';
import { createHostService } from '../../../runtime/core/host-service.js';
import { createChatContextService } from '../../../runtime/core/chat-context.js';
import { createSillyTavernAdapter, createTauriTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { definition as scrollBottom } from '../../../runtime/features/chat-scroll-bottom/entry.js';

const EVENT_KEYS = [
  'GENERATION_STARTED', 'GENERATION_ENDED', 'GENERATION_STOPPED',
  'CHAT_CHANGED', 'CHAT_LOADED', 'MESSAGE_SENT', 'MESSAGE_RECEIVED',
  'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED',
  'MORE_MESSAGES_LOADED', 'USER_MESSAGE_RENDERED', 'CHARACTER_MESSAGE_RENDERED',
];

function createEventSource() {
  const listeners = new Map();
  return {
    listeners,
    on(type, handler) {
      const entries = listeners.get(type) || new Set();
      entries.add(handler);
      listeners.set(type, entries);
    },
    removeListener(type, handler) {
      const entries = listeners.get(type);
      if (!entries) return;
      entries.delete(handler);
      if (!entries.size) listeners.delete(type);
    },
    emit(type, ...args) {
      for (const handler of [...(listeners.get(type) || [])]) handler(...args);
    },
    count() {
      return [...listeners.values()].reduce((sum, entries) => sum + entries.size, 0);
    },
  };
}

async function exerciseHost(kind) {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>' +
    '<main id="chat"><div class="mes">message</div></main>' +
    '<section id="form_sheld"><input type="checkbox" data-tle-setting="scroll-bottom-enabled"><button id="mes_stop" hidden>Stop</button></section>' +
    '</body></html>',
    { url: 'https://scroll-bottom-' + kind + '.test/', pretendToBeVisual: true },
  );
  const win = dom.window;
  const doc = win.document;
  win.fetch = async () => ({ ok: true });
  win.matchMedia = () => ({ matches: false });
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

  let activeObservers = 0;
  const NativeMutationObserver = win.MutationObserver;
  win.MutationObserver = class TrackedMutationObserver extends NativeMutationObserver {
    constructor(callback) { super(callback); this.active = true; activeObservers++; }
    disconnect() {
      if (this.active) { this.active = false; activeObservers--; }
      return super.disconnect();
    }
  };

  const chat = doc.getElementById('chat');
  Object.defineProperties(chat, {
    scrollHeight: { configurable: true, writable: true, value: 1200 },
    clientHeight: { configurable: true, writable: true, value: 500 },
  });
  chat.scrollTop = 200;
  const nativeStop = doc.getElementById('mes_stop');
  // jsdom has no layout boxes; simulate the native stop button being rendered.
  nativeStop.getClientRects = () => nativeStop.hidden ? [] : [{ width: 32, height: 32 }];

  const eventSource = createEventSource();
  const eventTypes = Object.freeze(Object.fromEntries(EVENT_KEYS.map(key => [key, key])));
  const context = {
    getRequestHeaders: () => ({ 'X-Test': 'scroll-bottom' }),
    characterId: 0,
    characters: [{ avatar: 'role.png', name: 'Role' }],
    groupId: null,
    chat: [],
    chatId: 'chat-1',
    eventSource,
    eventTypes,
  };
  win.SillyTavern = { getContext: () => context };

  let adapter;
  if (kind === 'tt') {
    win.__TAURITAVERN__ = { abiVersion: 2, ready: Promise.resolve(true) };
    win.__TAURITAVERN_HOST__ = { kind: 'mobile' };
    adapter = await createTauriTavernAdapter(win, doc);
    assert.equal(adapter.getInfo().hostKind, 'mobile');
  } else {
    adapter = createSillyTavernAdapter(win, doc);
    assert.equal(adapter.getInfo().id, 'st');
  }

  const host = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    services: { host, 'chat-context': chatContext },
    storage: win.localStorage,
    AbortController: win.AbortController,
  });
  core.register(scrollBottom);
  await core.start('chat.scroll-bottom');
  flushFrames();

  const button = doc.getElementById('tle-scroll-bottom');
  assert.ok(button, kind + ': Core API v3 must mount the native composer control');
  assert.equal(button.dataset.visible, 'true');
  assert.equal(eventSource.count(), 13,
    kind + ': the 13 allowlisted native events remain active; CHAT_CHANGED and CHAT_LOADED are shared, not double-registered');
  assert.ok(activeObservers >= 2,
    kind + ': both chat-root lifecycle and composer-surface observers must be active');

  eventSource.emit('GENERATION_STARTED', 'normal', {}, false);
  flushFrames();
  assert.equal(button.dataset.mode, 'return', kind + ': intent alone may be a slash command');
  nativeStop.hidden = false;
  await Promise.resolve(); // deliver the native stop-button MutationObserver
  flushFrames();
  assert.equal(button.dataset.mode, 'generating', kind + ': verified native generation must update the indicator');
  nativeStop.hidden = true;
  eventSource.emit('GENERATION_ENDED');
  flushFrames();
  assert.equal(button.dataset.mode, 'return', kind + ': generation end must restore the return control');

  const setting = doc.querySelector('[data-tle-setting="scroll-bottom-enabled"]');
  const originalSetItem = win.localStorage.setItem.bind(win.localStorage);
  win.localStorage.setItem = () => { throw new Error('simulated storage quota failure'); };
  setting.checked = false;
  assert.doesNotThrow(() => setting.dispatchEvent(new win.Event('change', { bubbles: true })),
    kind + ': a blocked legacy preference write must not prevent disabling the module');
  assert.equal(doc.getElementById('tle-scroll-bottom'), null);
  assert.equal(eventSource.count(), 0);
  assert.equal(activeObservers, kind === 'tt' ? 1 : 0,
    'only the TT generating attribute observer survives hiding the button');
  if (kind === 'tt') {
    const touch = (type, y) => chat.dispatchEvent(Object.assign(new win.Event(type), {
      touches: [{ identifier: 1, clientX: 60, clientY: y }],
    }));
    doc.body.dataset.generating = 'true';
    await Promise.resolve();
    touch('touchstart', 100); touch('touchmove', 180);
    chat.scrollTop = 610;
    chat.scrollTop = chat.scrollHeight;
    assert.equal(chat.scrollTop, 610, 'hidden UI must not lose the TT gesture guard');
    assert.equal(doc.getElementById('tle-scroll-bottom'), null);
    assert.equal(doc.getElementById('tle-chat-scroll-bottom-style'), null);
    delete doc.body.dataset.generating;
    await Promise.resolve();
    assert.equal(Object.hasOwn(chat, 'scrollTop'), false);
    assert.equal(activeObservers, 1);
  }
  win.localStorage.setItem = originalSetItem;

  setting.checked = true;
  setting.dispatchEvent(new win.Event('change', { bubbles: true }));
  flushFrames();
  assert.ok(doc.getElementById('tle-scroll-bottom'));
  assert.equal(eventSource.count(), 13, 'shared Core event subscriptions are deduplicated across modules');

  await core.stop('chat.scroll-bottom');
  assert.equal(doc.getElementById('tle-scroll-bottom'), null);
  assert.equal(doc.getElementById('tle-chat-scroll-bottom-style'), null);
  assert.equal(eventSource.count(), 0);
  assert.equal(activeObservers, 0);
  assert.equal(frames.size, 0);

  await core.destroy();
  chatContext.destroy();
  dom.window.close();
}

test('Scroll Bottom uses the real Core Host Adapter event contract on ST and TT mobile', async () => {
  await exerciseHost('st');
  await exerciseHost('tt');
});

test('TT waiting row keeps its measured height only until actual output, even when started disabled', async () => {
  const { createTLEChatScrollBottomEngine } = await import('../../../runtime/features/chat-scroll-bottom/engine.js');
  const dom = new JSDOM('<body data-generating="true"><div id="sheld"><div id="chat"></div></div></body>', { pretendToBeVisual: true });
  const win = dom.window, doc = win.document;
  const frame = () => new Promise(resolve => win.requestAnimationFrame(resolve));
  const engine = createTLEChatScrollBottomEngine(win, doc, { enabled: false, mobileTT: true });
  engine.start();
  const row = doc.createElement('div');
  row.className = 'mes last_mes';
  row.setAttribute('is_user', 'false');
  row.style.cssText = 'box-sizing:border-box; min-block-size:12px';
  row.innerHTML = '<details class="mes_reasoning_details"><div class="mes_reasoning"></div></details><div class="mes_text">...</div>';
  const text = row.querySelector('.mes_text');
  Object.defineProperty(row, 'offsetHeight', { get: () => text.textContent ? 82 : 60 });
  const chat = doc.getElementById('chat');
  const settle = async () => { await Promise.resolve(); await frame(); };
  try {
    chat.append(row);
    await settle();
    assert.equal(row.style.minBlockSize, '82px');
    text.textContent = '';
    await settle();
    assert.equal(row.style.minBlockSize, '82px');
    row.querySelector('details').dataset.hasContent = 'true';
    await settle();
    assert.equal(row.style.minBlockSize, '12px');
    assert.equal(row.style.getPropertyPriority('min-block-size'), '');
    delete doc.body.dataset.generating;
    await settle();
    delete row.querySelector('details').dataset.hasContent;
    doc.body.dataset.generating = 'true';
    await settle();
    assert.equal(row.style.minBlockSize, '60px');
    text.textContent = '正文';
    await settle();
    assert.equal(row.style.minBlockSize, '12px');
    delete doc.body.dataset.generating;
    await settle();
    text.textContent = '…';
    doc.body.dataset.generating = 'true';
    await settle();
    assert.equal(row.style.minBlockSize, '82px');
    chat.replaceWith(doc.createElement('main'));
    await settle();
    assert.equal(row.style.minBlockSize, '12px');
  } finally { engine.destroy(); win.close(); }
});

test('TT mobile leaves composer alone before output, preserves touch return and resumes on reasoning or text', async () => {
  const { createTLEChatScrollBottomEngine } = await import('../../../runtime/features/chat-scroll-bottom/engine.js');
  const dom = new JSDOM('<body><div id="sheld"><div id="chat"><div class="mes last_mes" is_user="true">user</div></div><div id="form_sheld"></div></div></body>', { pretendToBeVisual: true });
  const win = dom.window, doc = win.document, chat = doc.getElementById('chat');
  const frame = async () => { await Promise.resolve(); await new Promise(resolve => win.requestAnimationFrame(resolve)); };
  let reads = 0;
  Object.defineProperties(chat, {
    scrollHeight: { get: () => { reads++; return 1200; } }, clientHeight: { value: 500 },
  });
  chat.scrollTop = 700;
  chat.scrollTo = ({ top }) => { chat.scrollTop = Math.min(700, top); };
  const eventSource = createEventSource();
  const eventTypes = Object.fromEntries(EVENT_KEYS.map(key => [key, key]));
  win.SillyTavern = { getContext: () => ({ eventSource, eventTypes }) };
  const engine = createTLEChatScrollBottomEngine(win, doc, { enabled: true, mobileTT: true,
    isGenerating: () => doc.body.dataset.generating === 'true' });
  const button = () => doc.getElementById('tle-scroll-bottom');
  const touch = (type, y) => chat.dispatchEvent(Object.assign(new win.Event(type), {
    touches: y ? [{ identifier: 1, clientX: 60, clientY: y }] : [],
  }));
  try {
    engine.start();
    const initial = button();
    assert.ok(initial);
    eventSource.emit('GENERATION_STARTED', 'normal', {}, false);
    doc.body.dataset.generating = 'true';
    await frame();
    assert.equal(button(), null);
    chat.firstElementChild.classList.remove('last_mes');
    chat.insertAdjacentHTML('beforeend', '<div class="mes last_mes" is_user="false"><details class="mes_reasoning_details"><div class="mes_reasoning"></div></details><div class="mes_text">...</div></div>');
    await frame();
    const row = chat.lastElementChild, text = row.querySelector('.mes_text');
    const before = reads;
    for (const value of ['', '...', '…']) {
      text.textContent = value;
      chat.dispatchEvent(new win.Event('scroll'));
      engine.refresh();
      await frame();
      assert.equal(button(), null);
    }
    assert.equal(reads, before, 'no button geometry reads on host scrolls during the wait');
    touch('touchstart', 80); touch('touchmove', 150);
    chat.scrollTop = 630; chat.scrollTop = 1200;
    touch('touchend');
    await frame();
    assert.equal(chat.scrollTop, 630);
    assert.equal(button(), initial);
    assert.equal(button().dataset.mode, 'return');
    assert.equal(button().disabled, false);
    button().click();
    await frame();
    assert.equal(chat.scrollTop, 700);
    assert.equal(button(), null);
    row.querySelector('.mes_reasoning').textContent = '推理';
    await frame();
    assert.equal(button(), initial);
    assert.equal(button().dataset.mode, 'generating');
    delete doc.body.dataset.generating;
    eventSource.emit('GENERATION_ENDED');
    await frame();
    row.querySelector('.mes_reasoning').textContent = '';
    eventSource.emit('GENERATION_STARTED', 'normal', {}, false);
    doc.body.dataset.generating = 'true';
    await frame();
    engine.setEnabled(false); engine.setEnabled(true);
    await frame();
    assert.equal(button(), null);
    text.textContent = '正文';
    await frame();
    assert.equal(button().dataset.mode, 'generating');
    delete doc.body.dataset.generating;
    eventSource.emit('GENERATION_ENDED');
    await frame();
    text.textContent = '';
    eventSource.emit('GENERATION_STARTED', 'normal', {}, false);
    doc.body.dataset.generating = 'true';
    await frame();
    assert.equal(button(), null);
    delete doc.body.dataset.generating;
    eventSource.emit('GENERATION_ENDED');
    await frame();
    assert.equal(doc.querySelectorAll('#tle-scroll-bottom').length, 1);
  } finally { engine.destroy(); win.close(); }
});
