import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createChatFadeModule from '../modules/src/chat-fade.js';

const dom = new JSDOM('<!doctype html><html><head></head><body><main id="chat"></main></body></html>', {
  url: 'https://tle-chat-fade.test',
});
const { window } = dom;
const moduleController = new AbortController();
const module = createChatFadeModule({
  signal: moduleController.signal,
  host: { window, document: window.document },
});
assert.equal(module.api.version, '1.0.1');
assert.equal(module.api.getStatus().activeInstances, 0);

const hostController = new AbortController();
const instance = module.api.create({
  window,
  document: window.document,
  signal: hostController.signal,
  enabled: false,
  bottomPaddingEnabled: true,
  getPanel: () => null,
});
assert.equal(instance.getStatus().enabled, false);
assert.equal(instance.start(), true);
assert.equal(window.document.getElementById('tle-chat-fade-engine-style'), null,
  'disabled Fade must not inject its mask / wallpaper stylesheet');
assert.equal(module.api.getStatus().activeInstances, 1);

instance.setEnabled(true);
assert.ok(window.document.getElementById('tle-chat-fade-engine-style'),
  'enabling Fade must install module-owned CSS');
assert.equal(instance.getStatus().enabled, true);
instance.setBottomPaddingEnabled(false);
assert.equal(instance.getStatus().bottomPaddingEnabled, false);

hostController.abort();
assert.equal(module.api.getStatus().activeInstances, 0);
assert.equal(window.document.getElementById('tle-chat-fade-engine-style'), null,
  'host AbortSignal must remove module-owned CSS');
assert.equal(window.document.getElementById('chat').classList.contains('tle-chat-fade-active'), false);

const secondHost = new AbortController();
const second = module.api.create({
  window,
  document: window.document,
  signal: secondHost.signal,
  enabled: true,
  bottomPaddingEnabled: true,
});
second.start();
assert.ok(window.document.getElementById('tle-chat-fade-engine-style'));
module.destroy();
assert.equal(module.api.getStatus().activeInstances, 0);
assert.equal(window.document.getElementById('tle-chat-fade-engine-style'), null,
  'module destroy must synchronously remove styles and effects');
assert.throws(() => module.api.create({ window, document: window.document }), /not active/);
moduleController.abort();
dom.window.close();

console.log('TLE Chat Fade module factory, settings, host abort and module teardown passed.');
