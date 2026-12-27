import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLEChatScrollBottomEngine } from '../../../runtime/features/chat-scroll-bottom/engine.js';

test('Scroll Bottom ignores quiet, impersonation and dry-run generations and clears on stop', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>' +
    '<main id="chat"><div class="mes">message</div></main>' +
    '<section id="form_sheld"><button id="mes_stop" style="display:none"></button></section></body></html>',
    { url: 'https://scroll-bottom-generation.test/', pretendToBeVisual: true },
  );
  const win = dom.window;
  const listeners = new Map();
  const keys = [
    'GENERATION_STARTED', 'GENERATION_ENDED', 'GENERATION_STOPPED',
    'CHAT_CHANGED', 'CHAT_LOADED', 'MESSAGE_SENT', 'MESSAGE_RECEIVED',
    'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED',
    'MORE_MESSAGES_LOADED', 'USER_MESSAGE_RENDERED', 'CHARACTER_MESSAGE_RENDERED',
  ];
  const eventSource = {
    on(type, handler) {
      const entries = listeners.get(type) || new Set();
      entries.add(handler);
      listeners.set(type, entries);
    },
    removeListener(type, handler) {
      const entries = listeners.get(type);
      entries?.delete(handler);
      if (!entries?.size) listeners.delete(type);
    },
    emit(type, ...args) {
      for (const handler of [...(listeners.get(type) || [])]) handler(...args);
    },
  };
  win.SillyTavern = {
    getContext: () => ({
      eventSource,
      eventTypes: Object.fromEntries(keys.map(key => [key, key])),
    }),
  };
  const nextFrame = () => new Promise(resolve => win.requestAnimationFrame(resolve));
  const stop = win.document.getElementById('mes_stop');
  const engine = createTLEChatScrollBottomEngine(win, win.document, {
    enabled: true, isGenerating: () => stop.style.display !== 'none',
  });
  assert.equal(engine.start(), true);
  await nextFrame();
  const button = win.document.getElementById('tle-scroll-bottom');
  assert.ok(button);
  assert.equal(button.dataset.mode, 'return');

  eventSource.emit('GENERATION_STARTED', 'quiet', {}, false);
  await nextFrame();
  assert.equal(button.dataset.mode, 'return');
  eventSource.emit('GENERATION_STARTED', 'impersonate', {}, false);
  await nextFrame();
  assert.equal(button.dataset.mode, 'return');
  eventSource.emit('GENERATION_STARTED', 'normal', {}, true);
  await nextFrame();
  assert.equal(button.dataset.mode, 'return');

  // ST emits GENERATION_STARTED before evaluating /chat-jump 1770,
  // then returns without GENERATION_ENDED when the command interrupts it.
  eventSource.emit('GENERATION_STARTED', 'normal', {}, false);
  await nextFrame();
  eventSource.emit('MORE_MESSAGES_LOADED');
  await nextFrame();
  assert.equal(button.dataset.mode, 'return', 'slash jump must never show generation dots');

  eventSource.emit('GENERATION_STARTED', 'quiet', {}, false);
  stop.style.display = 'flex';
  await Promise.resolve();
  await nextFrame();
  assert.equal(button.dataset.mode, 'return', 'a quiet generation after a slash jump remains ignored');
  stop.style.display = 'none';
  await Promise.resolve();
  await nextFrame();

  eventSource.emit('GENERATION_STARTED', 'normal', {}, false);
  await nextFrame();
  assert.equal(button.dataset.mode, 'return', 'pre-command event is not proof of a reply');
  stop.style.display = 'flex';
  await Promise.resolve();
  await nextFrame();
  assert.equal(button.dataset.mode, 'generating', 'native stop button confirms a delayed real generation');
  stop.style.display = 'none';
  await Promise.resolve();
  await nextFrame();
  assert.equal(button.dataset.mode, 'return', 'native stop button also clears a missing terminal event');

  eventSource.emit('GENERATION_STARTED', 'normal', {}, false);
  stop.style.display = 'flex';
  await nextFrame();
  assert.equal(button.dataset.mode, 'generating');
  eventSource.emit('GENERATION_STOPPED');
  await nextFrame();
  assert.equal(button.dataset.mode, 'return');

  engine.destroy();
  assert.equal([...listeners.values()].reduce((sum, entries) => sum + entries.size, 0), 0);
  assert.equal(win.document.getElementById('tle-scroll-bottom'), null);
  assert.equal(win.document.getElementById('tle-chat-scroll-bottom-style'), null);
  dom.window.close();
});
