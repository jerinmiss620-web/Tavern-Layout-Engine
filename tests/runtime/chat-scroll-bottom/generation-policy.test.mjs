import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLEChatScrollBottomEngine } from '../../../runtime/features/chat-scroll-bottom/engine.js';

test('Scroll Bottom ignores quiet, impersonation and dry-run generations and clears on stop', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>' +
    '<main id="chat"><div class="mes">message</div></main>' +
    '<section id="form_sheld"></section></body></html>',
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
  const engine = createTLEChatScrollBottomEngine(win, win.document, { enabled: true });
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

  eventSource.emit('GENERATION_STARTED', 'normal', {}, false);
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
