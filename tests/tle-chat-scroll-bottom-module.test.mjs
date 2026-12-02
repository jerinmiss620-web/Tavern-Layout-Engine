import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createChatScrollBottomModule from '../modules/src/chat-scroll-bottom.js';

const dom = new JSDOM('<!doctype html><html><head></head><body><main id="chat"><div class="mes"></div></main><div id="form_sheld"></div></body></html>', {
  url: 'https://tle-chat-scroll-bottom.test',
  pretendToBeVisual: true,
});
const { window } = dom;
const chat = window.document.getElementById('chat');
Object.defineProperties(chat, {
  scrollHeight: { configurable: true, value: 1000 },
  clientHeight: { configurable: true, value: 500 },
});
chat.scrollTop = 200;
let scrollCall = null;
chat.scrollTo = options => { scrollCall = options; };

const eventHandlers = new Map();
const eventSource = {
  on(type, handler) {
    const handlers = eventHandlers.get(type) || new Set();
    handlers.add(handler);
    eventHandlers.set(type, handlers);
  },
  removeListener(type, handler) { eventHandlers.get(type)?.delete(handler); },
  emit(type, ...args) {
    for (const handler of [...(eventHandlers.get(type) || [])]) handler(...args);
  },
};
const eventTypes = Object.fromEntries([
  'GENERATION_STARTED', 'GENERATION_ENDED', 'GENERATION_STOPPED',
  'CHAT_CHANGED', 'CHAT_LOADED', 'MESSAGE_SENT', 'MESSAGE_RECEIVED',
  'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED',
  'MORE_MESSAGES_LOADED', 'USER_MESSAGE_RENDERED', 'CHARACTER_MESSAGE_RENDERED',
].map(key => [key, key]));
window.SillyTavern = { getContext: () => ({ eventSource, eventTypes }) };
let generating = false;

const moduleController = new AbortController();
const module = createChatScrollBottomModule({
  signal: moduleController.signal,
  host: { window, document: window.document },
});
assert.equal(module.api.version, '1.0.1');
assert.equal(module.api.getStatus().activeInstances, 0);

const hostController = new AbortController();
const instance = module.api.create({
  window, document: window.document, signal: hostController.signal,
  enabled: false, isGenerating: () => generating,
});
assert.equal(instance.getStatus().enabled, false);
assert.equal(instance.start(), true);
assert.equal(window.document.getElementById('tle-scroll-bottom'), null);
assert.equal(window.document.getElementById('tle-chat-scroll-bottom-style'), null,
  'disabled Scroll Bottom must not inject its stylesheet');

const nextFrame = () => new Promise(resolve => window.requestAnimationFrame(() => resolve()));
instance.setEnabled(true);
await nextFrame();
const button = window.document.getElementById('tle-scroll-bottom');
assert.ok(button, 'enabling Scroll Bottom must mount the composer-anchored button');
assert.equal(button.dataset.visible, 'true',
  'the button appears when the user is more than 100px from the bottom');
assert.ok(window.document.getElementById('tle-chat-scroll-bottom-style'));
let redundantWrites = 0;
const buttonObserver = new window.MutationObserver(records => { redundantWrites += records.length; });
buttonObserver.observe(button, { attributes: true, childList: true, subtree: true });
instance.refresh();
await nextFrame();
await Promise.resolve();
assert.equal(redundantWrites, 0, 'an unchanged scroll state must not rewrite button attributes or children');
buttonObserver.disconnect();

button.click();
assert.deepEqual(scrollCall, { top: 1000, behavior: 'smooth' },
  'button click must preserve smooth return-to-latest behavior');

generating = true;
eventSource.emit('GENERATION_STARTED', 'normal', {}, false);
await nextFrame();
assert.equal(button.dataset.mode, 'generating');
assert.equal(button.dataset.visible, 'true');
eventSource.emit('GENERATION_ENDED');
await nextFrame();
assert.equal(button.dataset.mode, 'return');

eventSource.emit('GENERATION_STARTED', 'quiet', {}, false);
await nextFrame();
assert.equal(instance.getStatus().generating, false,
  'quiet generation must not activate the indicator');
eventSource.emit('GENERATION_STARTED', 'normal', {}, true);
await nextFrame();
assert.equal(instance.getStatus().generating, false,
  'dry-run generation must not activate the indicator');

const activeListenerCount = [...eventHandlers.values()].reduce((sum, handlers) => sum + handlers.size, 0);
assert.ok(activeListenerCount > 0);
hostController.abort();
assert.equal(module.api.getStatus().activeInstances, 0);
assert.equal(window.document.getElementById('tle-scroll-bottom'), null,
  'host AbortSignal must remove the button');
assert.equal(window.document.getElementById('tle-chat-scroll-bottom-style'), null,
  'host AbortSignal must remove module-owned CSS');
assert.equal([...eventHandlers.values()].reduce((sum, handlers) => sum + handlers.size, 0), 0,
  'host AbortSignal must remove all native event subscriptions');

const secondHost = new AbortController();
const second = module.api.create({
  window, document: window.document, signal: secondHost.signal,
  enabled: true, isGenerating: () => false,
});
second.start();
await nextFrame();
assert.ok(window.document.getElementById('tle-scroll-bottom'));
module.destroy();
assert.equal(module.api.getStatus().activeInstances, 0);
assert.equal(window.document.getElementById('tle-scroll-bottom'), null,
  'module destroy must synchronously remove the button');
assert.equal(window.document.getElementById('tle-chat-scroll-bottom-style'), null);
assert.throws(() => module.api.create({ window, document: window.document }), /not active/);
moduleController.abort();
dom.window.close();

console.log('TLE Chat Scroll Bottom module factory, composer button, generation events and lifecycle cleanup passed.');
