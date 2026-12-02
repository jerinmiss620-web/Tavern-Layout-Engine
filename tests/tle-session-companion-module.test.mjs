import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createSessionCompanionModule from '../modules/src/session-companion.js';

const dom = new JSDOM('<!doctype html><html><head></head><body><section id="tle-chat-tools-panel"></section></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
const { window } = dom;
window.SillyTavern = {
  getContext() {
    return {
      groupId: null,
      characters: [{ avatar: 'role.png', name: 'Test Role' }],
      characterId: 0,
      eventTypes: {
        GENERATION_ENDED: 'generation-ended',
        GENERATION_STOPPED: 'generation-stopped',
        SETTINGS_UPDATED: 'settings-updated',
      },
      eventSource: {
        listeners: new Map(),
        on(type, handler) {
          const handlers = this.listeners.get(type) || new Set();
          handlers.add(handler);
          this.listeners.set(type, handlers);
        },
        removeListener(type, handler) {
          this.listeners.get(type)?.delete(handler);
        },
      },
    };
  },
};
window.localStorage.setItem('tle.companion.v1', JSON.stringify({
  schema: 1,
  plans: [{ id: 'plan-1', name: 'Existing plan', roles: ['role.png'], fields: {} }],
  defaults: { 'role.png': 'plan-1' },
  schedules: {},
  manualHolds: {},
  scheduleTokens: {},
  promptBaselines: { 'Preset A': { entryA: true } },
  promptActive: {},
}));

const pages = new Map();
let unregisterCount = 0;
const registry = Object.freeze({
  register(definition) {
    assert.equal(definition.id, 'session.companion');
    pages.set(definition.id, { definition, visible: true });
    return () => {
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
let lifecycleHandler = null;
let unsubscribeCount = 0;
const chatContext = Object.freeze({
  isGenerating: () => false,
  getActive: () => null,
  subscribeLifecycle(handler) {
    lifecycleHandler = handler;
    return () => {
      lifecycleHandler = null;
      unsubscribeCount++;
    };
  },
});
const resourceCatalog = Object.freeze({
  async list(type) {
    return type === 'worldInfo'
      ? [{ selectId: 'world_info', value: 'book.json', label: 'Test Worldbook', selected: true }]
      : [];
  },
  async listForManagement() { return []; },
  async applyChoice() {},
});
let currentPanel = null;
let closeOwnedCount = 0;
const quickUI = Object.freeze({
  node(tag, className = '', text = '') {
    const node = window.document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  },
  button(label, action, className = 'menu_button') {
    const button = this.node('button', className, label);
    button.type = 'button';
    button.addEventListener('click', action);
    return button;
  },
  select() { return null; },
  withWorldInfoControl(action) { return action(null); },
  withThemeControl(action) { return action(null); },
  modelSelects() { return []; },
  makePanel(title, trigger, moduleName) {
    const node = this.node('div', 'tle-quick-overlay');
    const body = this.node('section', 'popup');
    node.append(body);
    window.document.body.append(node);
    currentPanel = { node, body, trigger, module: moduleName };
    return currentPanel;
  },
  closePanel() {
    currentPanel?.node?.remove();
    currentPanel = null;
  },
  isCurrentPanel(panel) { return currentPanel === panel; },
  getCurrentPanelModule() { return currentPanel?.module || null; },
  closeOwnedPanel(prefix) {
    if (currentPanel?.module?.startsWith(prefix)) {
      this.closePanel();
      closeOwnedCount++;
    }
  },
  closeChatTools() {},
  async importScript() { throw new Error('native script unavailable in test'); },
  nextSequence() { return 1; },
});
const listenerCounts = { add: 0, remove: 0 };
const originalDocumentAdd = window.document.addEventListener.bind(window.document);
const originalDocumentRemove = window.document.removeEventListener.bind(window.document);
window.document.addEventListener = (type, ...args) => {
  if (type === 'pointerdown' || type === 'keydown') listenerCounts.add++;
  return originalDocumentAdd(type, ...args);
};
window.document.removeEventListener = (type, ...args) => {
  if (type === 'pointerdown' || type === 'keydown') listenerCounts.remove++;
  return originalDocumentRemove(type, ...args);
};

const controller = new window.AbortController();
const module = createSessionCompanionModule({
  apiVersion: 2,
  signal: controller.signal,
  host: { window, document: window.document },
  services: {
    get(id) {
      return id === 'session-pages' ? registry
        : id === 'chat-context' ? chatContext
        : id === 'resource-catalog' ? resourceCatalog
        : id === 'quick-ui' ? quickUI
        : null;
    },
  },
  modules: { getAPI() { return null; } },
});

assert.equal(module.api.version, '1.0.8');
assert.equal(module.api.getStatus().planCount, 1, 'Existing Companion plans must remain readable');
assert.ok(pages.has('session.companion'));
assert.equal(typeof lifecycleHandler, 'function');
assert.ok(window.document.getElementById('tle-session-companion-style'));

const panel = window.document.getElementById('tle-chat-tools-panel');
panel.hidden = false;
const page = window.document.createElement('section');
page.dataset.chatToolsPage = 'session.companion';
panel.append(page);
const unmount = pages.get('session.companion').definition.mount(page);
pages.get('session.companion').definition.onActivate();
assert.equal(page.firstElementChild?.tagName, 'SMALL', 'The explanation must be the first line of the Companion tab.');
assert.ok(page.firstElementChild?.classList.contains('tle-companion-description'));
assert.match(page.firstElementChild?.textContent || '', /切换角色时自动应用/);
assert.ok(page.querySelector('[data-companion-list]'));
assert.ok(page.querySelector('[data-companion-role]'));

// Open the editor's custom multi-select, then close its overlay while open.
// The picker must release document-level fallback listeners when its DOM is removed.
page.querySelector('[data-companion-action="save"]').click();
await new Promise(resolve => window.setTimeout(resolve, 300));
const worldbookTrigger = currentPanel?.body?.querySelector('.tle-companion-worldbook-trigger');
assert.ok(worldbookTrigger, 'The editor should render its worldbook multi-select');
worldbookTrigger.click();
assert.equal(listenerCounts.add, 2, 'Opening the fallback picker should attach pointer and Escape listeners');
quickUI.closePanel(false);
await new Promise(resolve => window.setTimeout(resolve, 0));
assert.equal(listenerCounts.remove, listenerCounts.add,
  'Removing an open editor must dispose its document-level picker listeners');

currentPanel = {
  node: window.document.createElement('div'),
  module: 'companion-manager',
};
window.document.body.append(currentPanel.node);
controller.abort();

assert.equal(pages.has('session.companion'), false);
assert.equal(unregisterCount, 1);
assert.equal(lifecycleHandler, null);
assert.equal(unsubscribeCount, 1);
assert.equal(window.document.getElementById('tle-session-companion-style'), null);
assert.equal(closeOwnedCount, 1);
assert.equal(window.localStorage.getItem('tle.companion.v1') !== null, true,
  'Module teardown must preserve existing Companion local data');
unmount();
dom.window.close();

console.log('TLE Session Companion module lifecycle, page mount, local-data preservation and teardown passed.');
