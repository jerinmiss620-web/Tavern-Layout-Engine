import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createOrganizerResourcesModule from '../modules/src/organizer-resources.js';

const dom = new JSDOM(
  '<!doctype html><html><body>' +
  '<aside id="organizer">' +
    '<header class="tle-search-heading"><div class="tle-search-heading-tools"></div></header>' +
    '<div class="tle-search-field-wrap"><input class="tle-search-field"></div>' +
    '<button class="tle-search-clear" hidden></button>' +
    '<div class="tle-organizer-resources"></div>' +
  '</aside></body></html>',
  { url: 'https://tle-organizer-workspace.test/', pretendToBeVisual: true },
);
const { window } = dom;
const document = window.document;
const moduleController = new window.AbortController();
const panelController = new window.AbortController();
const panel = document.querySelector('#organizer');
const body = panel.querySelector('.tle-organizer-resources');
const searchInput = panel.querySelector('.tle-search-field');
const searchWrap = searchInput?.parentElement;
const current = {
  node: panel,
  body,
  trigger: null,
  module: 'groups',
  abort: panelController,
  sequence: 1,
  embedded: true,
};
const calls = [];
const groups = {
  schema: 2,
  groupsByModule: {
    preset: [{ id: 'p1', name: '预设分组', keyword: '', icon: 'P', collapsed: false }],
    reasoning: [],
    worldInfo: [],
    character: [],
    persona: [],
    theme: [],
    backgrounds: [{ id: 'b1', name: '背景分组', keyword: '', icon: 'B', collapsed: false }],
  },
  assignments: {
    preset: {},
    reasoning: {},
    worldInfo: {},
    character: {},
    persona: {},
    theme: {},
    backgrounds: {},
  },
};
const resourceCatalog = {
  resourceModules(signal) {
    assert.equal(signal, panelController.signal);
    return [
      { id: 'character', title: '角色卡' },
      { id: 'worldInfo', title: '世界书' },
      { id: 'preset', title: '预设' },
      { id: 'reasoning', title: '推理格式' },
      { id: 'persona', title: 'User 身份' },
      { id: 'theme', title: 'UI 主题' },
      { id: 'backgrounds', title: '背景图片' },
    ];
  },
  worldInfoMeta() { return { unloadedCount: 0, unloadedIndices: [] }; },
  async list(id, options) { calls.push(['list', id, options?.mount]); return []; },
  async listForManagement(id, signal) {
    assert.equal(signal, panelController.signal);
    calls.push(['listForManagement', id]);
    return [];
  },
  async applyChoice(id) { calls.push(['applyChoice', id]); return true; },
  readGroups(id) { return { schema: 2, moduleId: id, groups: groups.groupsByModule[id] || [], assignments: groups.assignments[id] || {} }; },
  writeGroups(id, nextGroups, assignments) {
    calls.push(['writeGroups', id]);
    groups.groupsByModule[id] = nextGroups;
    groups.assignments[id] = assignments;
    return this.readGroups(id);
  },
  readBackup(signal) {
    assert.equal(signal, panelController.signal);
    calls.push(['readBackup']);
    return structuredClone(groups);
  },
  replaceBackup(next, signal) {
    assert.equal(signal, panelController.signal);
    calls.push(['replaceBackup']);
    Object.assign(groups, structuredClone(next));
    return structuredClone(groups);
  },
  normalizeBackup(raw) { return structuredClone(raw); },
  groupModules() { return []; },
  deleteDisabledReason() { return ''; },
  themeItems() { return []; },
  currentThemeName() { return ''; },
  removeWorldInfoExtraLinks() { return false; },
  executeSlashCommand() { return {}; },
};
const quickUI = {
  importScript: async path => {
    calls.push(['importScript', path]);
    if (path.endsWith('/script.js')) return { getCurrentChatId: () => '' };
    return {};
  },
  withThemeControl: action => action(null),
};
const contentAPI = {
  create(host) {
    calls.push(['contentCreate']);
    const searchRow = host.node('div', 'tle-content-search-row');
    const controls = host.node('div', 'tle-content-controls');
    return {
      searchRow,
      controls,
      scope: 'all',
      writing: false,
      busy: false,
      contextChanged() {},
      renderList() {},
      async activate() {},
      async run(action) { try { await action(); } catch {} },
      saveResume() {},
      reloading: () => false,
      reload() {},
      async download() {},
    };
  },
};
const context = {
  signal: moduleController.signal,
  host: { window, document },
  services: {
    get(id) {
      if (id === 'resource-catalog') return resourceCatalog;
      if (id === 'quick-ui') return quickUI;
      throw new Error('Unexpected Core service: ' + id);
    },
  },
  modules: {
    getAPI(id) {
      if (id === 'organizer.content') return contentAPI;
      throw new Error('Unexpected module dependency: ' + id);
    },
  },
};
const currentContext = {
  characters: [],
  characterId: null,
  groupId: null,
  chatMetadata: {},
  getRequestHeaders: () => ({ 'X-Test': 'workspace' }),
};
window.SillyTavern = { getContext: () => currentContext };

const module = createOrganizerResourcesModule(context);
assert.equal(module.api.version, '1.1.3');
const workspace = module.api.createResourceWorkspace({
  organizerPanel: panel,
  body,
  current,
  isCurrentPanel: () => !panelController.signal.aborted,
  contentAPI,
});
await new Promise(resolve => window.setTimeout(resolve, 0));
await new Promise(resolve => window.setTimeout(resolve, 0));

assert.equal(body.querySelectorAll('.tle-organizer-pane').length, 3,
  'The extracted resource workspace must render its three-pane layout');
assert.ok(body.querySelector('.tle-organizer-category-pane'));
assert.ok(body.querySelector('.tle-organizer-group-pane'));
assert.ok(body.querySelector('.tle-organizer-resource-pane'));
assert.ok(body.querySelector('.tle-organizer-chat-files-page'),
  'Chat files remain a sibling page owned by Organizer Resources');
assert.ok(body.querySelector('.tle-organizer-findreplace-page'),
  'Find/replace remains a sibling Organizer page');
assert.equal(panel.querySelectorAll('.tle-organizer-tabs').length, 1);
assert.ok(calls.some(call => call[0] === 'contentCreate'));
assert.ok(calls.some(call => call[0] === 'listForManagement' && call[1] === 'preset'));
assert.ok(calls.some(call => call[0] === 'readBackup'),
  'Group state must be read through the Resource Catalog service');
assert.equal(module.api.getStatus().activeInstances, 2,
  'The workspace and its embedded chat-file page must be tracked as module-owned instances');

workspace.destroy();
assert.equal(body.querySelector('.tle-organizer-workspace'), null);
assert.equal(searchWrap.parentElement, panel,
  'Destroying the workspace must restore the native search wrapper to the Organizer panel');
assert.equal(panel.querySelector('.tle-search-field'), searchInput,
  'The same native search input must remain available for the next workspace mount');
assert.equal(module.api.getStatus().activeInstances, 0,
  'Destroying the workspace must release the workspace and embedded page leases');

// Organizer Content is optional: disabling it must not disable resource management.
const contentCreateCount = calls.filter(call => call[0] === 'contentCreate').length;
const resourcesOnlyWorkspace = module.api.createResourceWorkspace({
  organizerPanel: panel,
  body,
  current,
  isCurrentPanel: () => !panelController.signal.aborted,
  contentAPI: null,
});
await new Promise(resolve => window.setTimeout(resolve, 0));
await new Promise(resolve => window.setTimeout(resolve, 0));
assert.ok(body.querySelector('.tle-organizer-workspace'),
  'The resource workspace must still mount without Organizer Content');
assert.equal(panel.querySelector('[data-organizer-view="findreplace"]').disabled, true,
  'Only the find/replace tab should be disabled when Organizer Content is unavailable');
assert.match(body.querySelector('.tle-organizer-findreplace-page').textContent,
  /内容查找模块未能加载；资源整理功能仍可使用/);
assert.equal(calls.filter(call => call[0] === 'contentCreate').length, contentCreateCount,
  'The optional Content API must not be invoked when unavailable');
resourcesOnlyWorkspace.destroy();
assert.equal(module.api.getStatus().activeInstances, 0);
panelController.abort();
module.destroy();
moduleController.abort();
dom.window.close();

console.log('Organizer Resources workspace: three-pane UI extraction, Resource Catalog service boundary, sibling pages and module-owned lifecycle cleanup passed.');
