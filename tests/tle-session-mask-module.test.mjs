import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createSessionMaskModule from '../modules/src/session-mask.js';

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="chat"></div><div id="mount"></div></body></html>', {
  url: 'http://localhost/',
});
const { window } = dom;
const pages = new Map();
let unregisterCount = 0;
const registry = Object.freeze({
  register(definition) {
    assert.equal(definition.id, 'session.mask');
    pages.set(definition.id, { definition, visible: definition.visible !== false, cleanup: null });
    return () => {
      const page = pages.get(definition.id);
      page?.cleanup?.();
      pages.delete(definition.id);
      unregisterCount++;
    };
  },
  setVisible(id, visible) {
    const page = pages.get(id);
    if (!page) throw new Error('unknown page');
    page.visible = Boolean(visible);
  },
});
const chatContext = Object.freeze({
  getActive: () => null,
  subscribeLifecycle: () => () => {},
});
const controller = new window.AbortController();
const module = createSessionMaskModule({
  apiVersion: 2,
  signal: controller.signal,
  host: { window, document: window.document },
  services: { get(id) { return id === 'session-pages' ? registry : id === 'chat-context' ? chatContext : null; } },
  modules: { getAPI(id) { return id === 'session' ? Object.freeze({ listPages: () => [] }) : null; } },
});

assert.equal(module.api.getStatus().enabled, false);
assert.equal(module.api.getStatus().planCount, 0);
assert.ok(pages.has('session.mask'));
module.api.setEnabled(true);
assert.equal(pages.get('session.mask').visible, true);

const mount = window.document.getElementById('mount');
pages.get('session.mask').cleanup = pages.get('session.mask').definition.mount(mount);
assert.ok(mount.querySelector('[data-chat-tools-page="mask"]'));
assert.ok(mount.querySelector('[data-mask-hero-root]'));
assert.ok(mount.querySelector('[data-mask-plan-select]'));
assert.ok(mount.querySelector('[data-mask-hero-action="apply"]'));
assert.ok(mount.querySelector('[data-mask-global-scope-field="mode"]'));

module.api.setEnabled(false);
assert.equal(pages.get('session.mask').visible, false);
assert.equal(module.api.getStatus().enabled, false);
module.destroy();
assert.equal(pages.has('session.mask'), false);
assert.equal(unregisterCount, 1);
controller.abort();
dom.window.close();

console.log('TLE Session Mask module lifecycle and UI smoke test passed.');
