import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createSessionMaskModule from '../modules/src/session-mask.js';
import { createSessionPageRegistry } from '../development/core/session-page-registry.js';

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="chat"></div><section id="panel"><nav class="tle-chat-tools-tabs"></nav></section></body></html>', {
  url: 'http://localhost/',
});
const { window } = dom;
const registry = createSessionPageRegistry();
registry.core.register({ id: 'recent', label: '最近聊天', order: 20 });
const controller = new window.AbortController();
const modulePages = registry.service.createModuleView({ id: 'session.mask', signal: controller.signal });
const chatContext = Object.freeze({
  getActive: () => null,
  subscribeLifecycle: () => () => {},
});
const panel = window.document.getElementById('panel');
let activePage = 'recent';
let ui = null;
ui = registry.core.mountUI(panel, {
  getActivePage: () => activePage,
  onFallback: id => {
    activePage = id;
    ui?.setActive(id);
  },
});
const module = createSessionMaskModule({
  apiVersion: 2,
  signal: controller.signal,
  host: { window, document: window.document },
  services: { get(id) { return id === 'session-pages' ? modulePages : id === 'chat-context' ? chatContext : null; } },
  modules: { getAPI(id) { return id === 'session' ? Object.freeze({ listPages: () => registry.core.list() }) : null; } },
});

assert.equal(module.api.getStatus().enabled, false);
assert.equal(module.api.version, '1.0.6');
assert.equal(module.api.getStatus().planCount, 0);
assert.ok(registry.core.get('session.mask'));
assert.equal(registry.core.get('session.mask').label, '伪装侠', 'The Session child tab must use the new Disguise Hero label.');
module.api.setEnabled(true);
assert.equal(registry.core.get('session.mask').visible, true);
assert.equal(module.api.getStatus().enabled, true);

activePage = 'session.mask';
assert.equal(ui.setActive(activePage), true);
const page = panel.querySelector(':scope > [data-chat-tools-page="session.mask"]');
assert.ok(page, 'The registry-owned Session Mask page must exist as a direct child.');
assert.equal(page.hidden, false, 'The registry must leave the active Session Mask page visible.');
assert.equal(page.querySelector('[data-chat-tools-page="mask"]'), null,
  'Session Mask must not create a nested page with an ID the registry cannot activate.');
assert.equal(page.firstElementChild?.tagName, 'SMALL', 'The explanation must be the first line of the Disguise Hero tab.');
assert.ok(page.firstElementChild?.classList.contains('tle-mask-hero-description'));
assert.match(page.firstElementChild?.textContent || '', /卸除后恢复原显示/);
assert.ok(page.querySelector('[data-mask-hero-root]'));
assert.ok(page.querySelector('[data-mask-plan-select]'));
assert.ok(page.querySelector('[data-mask-hero-action="apply"]'));
assert.ok(page.querySelector('[data-mask-global-scope-field="mode"]'));
assert.equal(page.querySelector('[data-mask-hero-root]').closest('[data-chat-tools-page="session.mask"]'), page);

module.api.setEnabled(false);
assert.equal(registry.core.get('session.mask').visible, false);
assert.equal(module.api.getStatus().enabled, false);
module.destroy();
assert.equal(registry.core.get('session.mask'), null);
controller.abort();
ui.destroy();
registry.core.destroy();
dom.window.close();

console.log('TLE Session Mask registry-owned page mounting, visibility, UI smoke test and cleanup passed.');
