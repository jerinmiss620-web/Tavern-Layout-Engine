import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createOrganizerResourcesModule from '../modules/src/organizer-resources.js';

const dom = new JSDOM('<!doctype html><html><body><div id="bg_menu_content"></div></body></html>', {
  url: 'https://tle-organizer-resources.test/',
  pretendToBeVisual: true,
});
const { window } = dom;
const document = window.document;
const moduleController = new window.AbortController();

const characters = [
  { avatar: 'hero.png', name: 'Hero', chat: 'old-chat', shallow: true },
  { avatar: 'other.png', name: 'Other', chat: 'another-chat', shallow: false },
];
const chatFiles = new Map([
  ['hero.png', [
    { file_name: 'current-chat.jsonl', file_size: '2 KB', message_count: 4, last_mes: 2000, preview_message: 'current' },
    { file_name: 'old-chat.jsonl', file_size: '1 KB', message_count: 2, last_mes: 1000, preview_message: 'old' },
  ]],
  ['other.png', [
    { file_name: 'another-chat.jsonl', file_size: '3 KB', message_count: 6, last_mes: 3000, preview_message: 'other' },
  ]],
]);
const requests = [];
const deleted = [];
const emitted = [];
const refreshedBackgrounds = [];
const pinnedKey = JSON.stringify(['hero.png', 'old-chat']);
const pinned = { [pinnedKey]: true };
const accountStorage = {
  getItem(key) { return key === 'freesiaGalleryDetailPinnedChats' ? JSON.stringify(pinned) : null; },
  setItem(key, value) {
    if (key === 'freesiaGalleryDetailPinnedChats') {
      const next = JSON.parse(value);
      for (const key of Object.keys(pinned)) delete pinned[key];
      Object.assign(pinned, next);
    }
  },
};
const currentContext = {
  characters,
  characterId: 0,
  groupId: null,
  chatMetadata: { custom_background: 'url("/backgrounds/chat-locked.png")' },
  accountStorage,
  getRequestHeaders: () => ({ 'X-Test': 'organizer' }),
};
window.SillyTavern = { getContext: () => currentContext };
const backgroundModule = {
  background_settings: { name: 'global-active.png' },
  getBackgroundPath: name => '/backgrounds/' + name,
  async getBackgrounds() { refreshedBackgrounds.push(true); },
};
const eventSource = { async emit(type, name) { emitted.push([type, name]); } };
const scriptModule = {
  getCurrentChatId: () => 'current-chat',
  async unshallowCharacter(index) { characters[index].shallow = false; },
  eventSource,
  event_types: { CHAT_DELETED: 'CHAT_DELETED' },
};
window.Function = () => async url => {
  if (url.includes('/scripts/backgrounds.js')) return backgroundModule;
  if (url.endsWith('/script.js')) return scriptModule;
  throw new Error('Unexpected native script import: ' + url);
};
window.fetch = async (url, init = {}) => {
  const body = init.body ? JSON.parse(init.body) : {};
  requests.push({ url, init, body });
  if (url === '/api/backgrounds/all') {
    return { ok: true, status: 200, json: async () => ({ images: [
      { filename: 'global-active.png', isAnimated: false },
      { filename: 'chat-locked.png', isAnimated: true },
      { filename: 'other.png', isAnimated: false },
    ] }) };
  }
  if (url === '/api/backgrounds/delete') {
    deleted.push(body.bg);
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  }
  if (url === '/api/chats/search') {
    return { ok: true, status: 200, json: async () => chatFiles.get(body.avatar_url) || [] };
  }
  if (url === '/api/chats/delete') {
    deleted.push(body.avatar_url + ':' + body.chatfile);
    const current = chatFiles.get(body.avatar_url) || [];
    chatFiles.set(body.avatar_url, current.filter(item => item.file_name !== body.chatfile));
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  }
  if (url === '/api/characters/merge-attributes') {
    characters.find(item => item.avatar === body.avatar).chat = body.chat;
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  }
  throw new Error('Unexpected request: ' + url);
};

const workspaceLoads = [];
const quickUi = {
  node(tag, className = '', text = '') {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
  },
  button(text, action, className = 'menu_button') {
    const element = this.node('button', className, text);
    element.type = 'button';
    element.addEventListener('click', action);
    return element;
  },
  importScript: async () => ({}),
};
const resourceCatalog = {
  getCategories: () => [
    { id: 'character', title: '角色卡' },
    { id: 'worldInfo', title: '世界书' },
    { id: 'preset', title: '预设' },
    { id: 'reasoning', title: '推理格式' },
    { id: 'persona', title: 'User 身份' },
    { id: 'theme', title: 'UI 主题' },
    { id: 'backgrounds', title: '背景图片' },
  ],
  getGroupModules: () => [
    { id: 'preset', title: '预设' },
    { id: 'theme', title: 'UI 主题' },
    { id: 'backgrounds', title: '背景图片' },
  ],
  getWorldInfoMeta: () => ({ totalCharacters: characters.length, unloadedCount: 0, unloadedIndices: [] }),
  listForManagement(id, signal) {
    const promise = Promise.resolve(id === 'preset'
      ? [{ key: 'preset-one', value: 'one', label: 'Preset One', detail: 'test', disabled: false }]
      : []);
    workspaceLoads.push({ id, signal, promise });
    return promise;
  },
  deleteDisabledReason: () => '',
  deleteForManagement: async () => ({
    entries: [], removedKeys: [], failed: 0, skipped: 0, reloadAfterThemeDelete: false,
  }),
  listThemeItems: () => [],
  readThemeManagerGroups: () => ({ version: 2, enabled: true, groups: [], map: {} }),
};
const module = createOrganizerResourcesModule({
  signal: moduleController.signal,
  host: { window, document },
  services: {
    get(name) {
      if (name === 'quick-ui') return quickUi;
      if (name === 'resource-catalog') return resourceCatalog;
      throw new Error('Unexpected Core service: ' + name);
    },
  },
});
assert.equal(module.api.version, '1.2.0');
assert.equal(typeof module.api.createWorkspace, 'function');
assert.equal(module.api.getStatus().activeInstances, 0);

const panelController = new window.AbortController();
const backgrounds = await module.api.listBackgrounds({ signal: panelController.signal });
assert.equal(backgrounds.length, 3);
assert.equal(backgrounds.find(item => item.value === 'global-active.png').disabled, true);
assert.equal(backgrounds.find(item => item.value === 'chat-locked.png').disabled, true);
assert.equal(backgrounds.find(item => item.value === 'chat-locked.png').statusLabel, '当前聊天使用');
assert.equal(backgrounds.find(item => item.value === 'chat-locked.png').detail, '动画背景');
assert.equal(backgrounds.find(item => item.value === 'other.png').disabled, false);

const deleteResult = await module.api.deleteBackgrounds(backgrounds, { signal: panelController.signal });
assert.deepEqual(deleteResult, { successfulKeys: [backgrounds[2].key], failed: 0, skipped: 2 });
assert.deepEqual(deleted, ['other.png']);
assert.equal(refreshedBackgrounds.length, 1,
  'deleting a background must refresh the visible native background picker');
assert.ok(requests.some(item => item.url === '/api/backgrounds/delete' && item.body.bg === 'other.png'));

const isActive = () => true;
const pageController = new window.AbortController();
const chatPage = module.api.createChatFilesPage({ signal: pageController.signal, isActive });
assert.ok(chatPage.page.classList.contains('tle-organizer-chat-files-page'));
assert.equal(module.api.getStatus().activeInstances, 1);
await chatPage.load();
const checkboxes = [...chatPage.page.querySelectorAll('.tle-quick-item-check')];
assert.equal(checkboxes.length, 3);
const currentEntry = [...chatPage.page.querySelectorAll('.tle-quick-item')].find(row => row.textContent.includes('Hero · current-chat'));
assert.ok(currentEntry);
assert.equal(currentEntry.querySelector('input').disabled, true,
  'the currently open chat must be protected');
assert.ok(currentEntry.textContent.includes('当前聊天'));

const organizerPanel = document.createElement('section');
organizerPanel.innerHTML = `
  <div class="tle-search-heading">
    <div class="tle-search-heading-tools"></div>
  </div>
  <div class="tle-search-input-wrap"><input class="tle-search-field"><button class="tle-search-clear"></button></div>
  <div class="tle-organizer-resources"></div>
`;
document.body.append(organizerPanel);
const organizerBody = organizerPanel.querySelector('.tle-organizer-resources');
const workspacePanelController = new window.AbortController();
let moduleUnavailableCalls = 0;
const workspaceCurrent = {
  node: organizerPanel,
  body: organizerBody,
  abort: workspacePanelController,
  module: 'groups',
  embedded: true,
};
const workspaceController = module.api.createWorkspace({
  current: workspaceCurrent,
  body: organizerBody,
  organizerPanel,
  isCurrentPanel: () => true,
  isCoreDestroyed: () => false,
  getContentApi: () => null,
  onModuleUnavailable: () => { moduleUnavailableCalls++; },
});
assert.equal(typeof workspaceController.load, 'function');
assert.ok(workspaceCurrent.onSearchInput instanceof Function,
  'the module-owned workspace must expose the resource search handler to the Core drawer');
assert.ok(workspaceCurrent.viewTabs?.classList.contains('tle-organizer-tabs'));
assert.ok(organizerBody.querySelector('.tle-organizer-workspace'));
assert.ok(organizerBody.querySelector('.tle-organizer-category-pane'));
assert.ok(organizerBody.querySelector('.tle-organizer-group-pane'));
assert.ok(organizerBody.querySelector('.tle-organizer-resource-pane'));
assert.ok(organizerBody.querySelector('.tle-organizer-chat-files-page'));
assert.ok(organizerBody.querySelector('.tle-organizer-findreplace-page'));
assert.ok(organizerPanel.querySelector('.tle-organizer-tab[data-organizer-view="resources"]'));
await Promise.all(workspaceLoads.map(item => item.promise));
assert.ok(workspaceLoads.some(item => item.id === 'preset' && item.signal !== moduleController.signal),
  'resource catalog requests must use the workspace-owned AbortSignal, not the module root signal');
workspaceController.destroy();
assert.equal(moduleUnavailableCalls, 0,
  'closing a workspace instance must not be mistaken for the module being stopped');

const oldEntry = [...chatPage.page.querySelectorAll('.tle-quick-item')].find(row => row.textContent.includes('Hero · old-chat'));
const otherEntry = [...chatPage.page.querySelectorAll('.tle-quick-item')].find(row => row.textContent.includes('Other · another-chat'));
oldEntry.querySelector('input').click();
oldEntry.querySelector('input').checked = true;
oldEntry.querySelector('input').dispatchEvent(new window.Event('change', { bubbles: true }));
otherEntry.querySelector('input').checked = true;
otherEntry.querySelector('input').dispatchEvent(new window.Event('change', { bubbles: true }));
const deleteButton = [...chatPage.page.querySelectorAll('button')].find(button => button.textContent === '批量删除聊天文件');
deleteButton.click();
assert.equal([...chatPage.page.querySelectorAll('.tle-quick-delete-confirm')].length, 1);
const confirmButton = [...chatPage.page.querySelectorAll('button')].find(button => button.textContent.startsWith('确认删除'));
confirmButton.click();
await new Promise(resolve => window.setTimeout(resolve, 0));
await new Promise(resolve => window.setTimeout(resolve, 0));

assert.ok(deleted.includes('hero.png:old-chat.jsonl'));
assert.ok(deleted.includes('other.png:another-chat.jsonl'));
assert.equal(characters[0].shallow, false,
  'default chat metadata must be loaded before it is inspected');
assert.ok(requests.some(item => item.url === '/api/characters/merge-attributes'
  && item.body.avatar === 'hero.png' && item.body.chat === 'current-chat'),
  'deleting the default chat must update the character default-chat pointer');
assert.ok(emitted.some(([type, name]) => type === 'CHAT_DELETED' && name === 'old-chat'));
assert.ok(emitted.some(([type, name]) => type === 'CHAT_DELETED' && name === 'another-chat'));
assert.equal(Object.hasOwn(pinned, pinnedKey), false,
  'deleting a chat must remove its Gallery pinned-chat reference');
assert.ok(chatPage.page.textContent.includes('批量删除完成：成功 2 项'));

const groupModules = [
  { id: 'preset', title: '预设' },
  { id: 'theme', title: 'UI 主题' },
  { id: 'backgrounds', title: '背景图片' },
];
window.localStorage.setItem('tle.quickGroups.v1', JSON.stringify({
  groups: [
    { id: 'preset-favs', name: '常用', keyword: 'fav', icon: '★', collapsed: true },
    { id: 'backgrounds', name: '壁纸', keyword: '', icon: '✦', collapsed: false },
    { id: 'orphan', name: '旧分组', keyword: '', icon: '', collapsed: false },
  ],
  assignments: {
    preset: { 'preset:one': 'preset-favs' },
    backgrounds: { 'background:one': 'backgrounds' },
  },
}));
const migratedGroups = module.api.readGroups({ modules: groupModules });
assert.equal(migratedGroups.schema, 2);
assert.deepEqual(migratedGroups.groupsByModule.preset.map(group => group.id), ['preset-favs', 'orphan'],
  'v1 migration must preserve assigned groups and retain orphan groups under Presets');
assert.deepEqual(migratedGroups.groupsByModule.backgrounds.map(group => group.id), ['backgrounds']);
assert.equal(migratedGroups.assignments.preset['preset:one'], 'preset-favs');
assert.equal(migratedGroups.assignments.backgrounds['background:one'], 'backgrounds');
assert.equal(JSON.parse(window.localStorage.getItem('tle.quickGroups.v2')).schema, 2,
  'v1 migration must persist the v2 schema when local storage is writable');

const editedGroups = {
  schema: 2,
  groupsByModule: {
    preset: [{ id: 'preset-favs', name: '常用', keyword: '', icon: '★', collapsed: false }],
    theme: [{ id: 'theme-light', name: '浅色', keyword: '', icon: '', collapsed: false }],
    backgrounds: [],
  },
  assignments: {
    preset: { 'preset:one': 'preset-favs' },
    theme: { 'theme:one': 'theme-light' },
    backgrounds: {},
  },
};
module.api.saveGroups(editedGroups, { modules: groupModules });
const savedGroups = module.api.readGroups({ modules: groupModules });
assert.equal(savedGroups.groupsByModule.theme[0].name, '浅色');
assert.equal(savedGroups.assignments.preset['preset:one'], 'preset-favs');
const backup = module.api.createGroupBackup(savedGroups, {
  modules: groupModules,
  exportedAt: '2026-12-04T00:00:00.000Z',
});
assert.equal(backup.type, 'quick-group-backup');
assert.equal(backup.schema, 2);
assert.equal(backup.exportedAt, '2026-12-04T00:00:00.000Z');
const normalizedBackup = module.api.normalizeGroupBackup(backup, { modules: groupModules });
assert.equal(normalizedBackup.groupsByModule.theme[0].id, 'theme-light');
assert.equal(normalizedBackup.assignments.preset['preset:one'], 'preset-favs');
assert.throws(() => module.api.normalizeGroupBackup({
  schema: 2,
  groupsByModule: {
    preset: [
      { id: 'duplicate-a', name: '重复', keyword: '', icon: '', collapsed: false },
      { id: 'duplicate-b', name: ' 重复 ', keyword: '', icon: '', collapsed: false },
    ],
    theme: [],
    backgrounds: [],
  },
  assignments: { preset: {}, theme: {}, backgrounds: {} },
}, { modules: groupModules }), /重复或空白/);
const groupSummary = module.api.getGroupSummary({ modules: groupModules });
assert.equal(groupSummary.status, 'schema-v2');
assert.equal(groupSummary.groupCounts.preset, 1);
assert.equal(groupSummary.groupCounts.theme, 1);
assert.equal(groupSummary.assignmentCounts.preset, 1);

chatPage.destroy();
assert.equal(module.api.getStatus().activeInstances, 0);
pageController.abort();
panelController.abort();
module.destroy();
await assert.rejects(module.api.listBackgrounds({ signal: panelController.signal }), /not active/);
assert.throws(() => module.api.readGroups({ modules: groupModules }), /not active/);
moduleController.abort();
dom.window.close();

console.log('TLE Organizer Resources module: background catalog, active-background protection, native deletion, chat-file listing, current-chat protection, default-chat pointer repair, event emission and lifecycle cleanup passed.');
