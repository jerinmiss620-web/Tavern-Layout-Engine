import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createResourceCatalogService } from '../../../runtime/core/resource-catalog.js';
import { convertThemeManagerGroups } from '../../../runtime/features/organizer/group-tools.js';

function makeHost(dom) {
  const context = {
    getRequestHeaders: () => ({}),
    groupId: null,
    characterId: 0,
    chatId: 'chat-1',
    characters: [
      {
        avatar: 'alice.png',
        name: 'Alice',
        tags: [{ name: 'slow burn' }, 'fantasy', 'magic', 'fourth'],
        data: { extensions: { world: 'Book B' } },
      },
    ],
    powerUserSettings: {
      theme: 'Cloudy',
      reasoning: { name: 'Reasoning' },
      personas: { 'persona-a.png': 'Writer' },
      persona_descriptions: { 'persona-a.png': { title: 'Novel author', description: 'Long description' } },
    },
    async selectCharacterById(index) { this.characterId = index; this.selectedCharacter = index; },
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  const globalVariableCalls = [];
  const globalVariables = {
    squirrel_theme_bg_bindings: {
      'Cloudy Sky': 'backgrounds/sky.jpg|sky-alt.jpg',
      'Dreamy Sweets': 'sky-alt.jpg|https://st.test/thumbnail?file=cover%20art.jpg',
    },
  };
  dom.window.getVariables = options => {
    globalVariableCalls.push(options);
    return globalVariables;
  };
  const adapter = {
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    getContext: () => context,
    getGlobalVariables: () => dom.window.getVariables({ type: 'global' }),
    subscribe: () => () => {},
    getPowerUserSettings: () => context.powerUserSettings,
    getThumbnailUrl: (type, file) => '/thumbnails/' + type + '/' + file,
    getActiveTheme: () => context.powerUserSettings.theme,
    withThemeControl(action) { return action(dom.window.document.getElementById('themes')); },
    async importHostModule(path) {
      if (path === '/scripts/personas.js') return {
        user_avatar: 'persona-a.png',
        async setUserAvatar(value) { context.activePersona = value; },
      };
      if (path === '/scripts/power-user.js') return { power_user: context.powerUserSettings };
      if (path === '/scripts/world-info.js') return {
        world_names: ['Book A', 'Book B'],
        world_info: { charLore: [{ name: 'alice', extraBooks: ['Book A'] }], globalSelect: ['Book B'] },
        selected_world_info: ['Book B'],
      };
      throw new Error('Unexpected host module: ' + path);
    },
  };
  const nativeNavigation = {
    openPanel(id) {
      const panel = dom.window.document.querySelector('#' + ({
        preset: 'left-nav-panel', api: 'rm_api_block', reasoning: 'AdvancedFormatting',
        worldInfo: 'WorldInfo',
      }[id] || id));
      if (!panel) return { available: false, opened: false, id, reason: 'missing' };
      return { available: true, opened: true, id, reason: null };
    },
  };
  return { context, adapter, nativeNavigation, globalVariables, globalVariableCalls };
}
function fixture() {
  const dom = new JSDOM('<!doctype html><html><body>' +
    '<select id="settings_preset_openai"><option value="default" selected>Default</option><option value="advanced">Advanced</option></select>' +
    '<div id="rm_api_block"><select id="connection_profiles"><option value="profile-a" selected>OpenAI</option></select>' +
    '<select id="model_openai"><option value="gpt-4o" selected>GPT-4o</option><option value="gpt-4.1">GPT-4.1</option></select></div>' +
    '<div id="WorldInfo"><select id="world_info" multiple><option value="book-a">Book A</option><option value="book-b" selected>Book B</option></select></div>' +
    '<select id="themes"><option value="Cloudy" selected>Cloudy</option><option value="Mint">Mint</option></select>' +
    '<div id="AdvancedFormatting"><details open><summary>Reasoning Format</summary>' +
    '<select id="reasoning_select"><option value="normal">Normal</option><option value="reasoning" selected>Reasoning</option></select>' +
    '</details></div>' +
    '</body></html>', { url: 'https://st.test/', pretendToBeVisual: true });
  return dom;
}

test('Resource Catalog reads native ST resource lists without exposing host settings or credentials', async () => {
  const dom = fixture();
  const { adapter, nativeNavigation, globalVariables, globalVariableCalls } = makeHost(dom);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
    services: { 'native-navigation': nativeNavigation },
  });
  let catalog;
  core.register({
    id: 'organizer',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.start('organizer');

  const presets = await catalog.list('preset');
  assert.deepEqual(presets.map(item => item.value), ['default', 'advanced']);
  assert.equal(presets[0].selected, true);
  const api = await catalog.list('api');
  assert.deepEqual(api.map(item => item.value), ['profile-a', 'gpt-4o', 'gpt-4.1']);
  assert.equal(api[1].section, '模型');
  const characters = await catalog.list('character');
  assert.equal(characters[0].avatarUrl, '/thumbnails/avatar/alice.png');
  assert.equal(characters[0].detail, 'slow burn · fantasy · magic +1');
  assert.equal(characters[0].selected, true);
  const personas = await catalog.list('persona');
  assert.equal(personas[0].label, 'Writer');
  assert.equal(personas[0].detail, '备注：Novel author');
  assert.equal(personas[0].selected, true);
  const themes = await catalog.list('theme');
  assert.deepEqual(themes.map(item => item.value), ['Cloudy', 'Mint']);
  assert.equal(themes[0].selected, true);
  const reasoning = await catalog.list('reasoning');
  assert.equal(reasoning.find(item => item.value === 'reasoning').selected, true);
  const worldInfo = await catalog.list('worldInfo');
  assert.equal(worldInfo[1].value, 'book-b');
  assert.equal(worldInfo[1].legacyKey, JSON.stringify(['world_info', 'book-b']));
  assert.deepEqual(catalog.readGlobalWorldInfoNames(), ['Book B']);
  assert.deepEqual(worldInfo.filter(item => item.selected).map(item => item.label), catalog.readGlobalWorldInfoNames());
  const globalControl = dom.window.document.getElementById('world_info');
  const editor = dom.window.document.createElement('select');
  editor.id = 'world_editor_select';
  editor.innerHTML = '<option selected>Role Book</option>';
  globalControl.after(editor);
  globalControl.multiple = false;
  assert.equal(catalog.readGlobalWorldInfoNames(), null, 'a single-select is not a validated global multi-select');
  assert.deepEqual(await catalog.list('worldInfo', { mount: false }), []);
  globalControl.multiple = true;
  globalControl.options[0].selected = false;
  globalControl.options[1].selected = true;

  const managedWorldInfo = await catalog.listForManagement('worldInfo');
  assert.equal(managedWorldInfo.length, 2);
  assert.equal(managedWorldInfo.find(item => item.value === 'Book A').binding.extra[0], 'Alice');
  assert.equal(managedWorldInfo.find(item => item.value === 'Book B').binding.global, true);
  assert.deepEqual(catalog.getWorldInfoMeta(), { totalCharacters: 1, unloadedCount: 0, unloadedIndices: [] });
  assert.equal(catalog.getReasoningFormat(), 'Reasoning');
  const themeWallpaperBindings = catalog.readThemeWallpaperBindings();
  assert.equal(themeWallpaperBindings.available, true);
  assert.deepEqual(themeWallpaperBindings.themes, [
    { name: 'Cloudy Sky', filenames: ['sky.jpg', 'sky-alt.jpg'] },
    { name: 'Dreamy Sweets', filenames: ['sky-alt.jpg', 'cover art.jpg'] },
  ]);
  assert.deepEqual(globalVariableCalls, [{ type: 'global' }],
    'the Resource Catalog reads only the Tavern Helper global variable scope');
  assert.deepEqual(globalVariables.squirrel_theme_bg_bindings, {
    'Cloudy Sky': 'backgrounds/sky.jpg|sky-alt.jpg',
    'Dreamy Sweets': 'sky-alt.jpg|https://st.test/thumbnail?file=cover%20art.jpg',
  }, 'the third-party global binding data remains read-only');
  assert.equal(catalog.getContext, undefined);
  assert.equal(catalog.getPowerUserSettings, undefined);
  await core.destroy();
  dom.window.close();
});

test('Resource Catalog scans shallow and metadata-missing character cards with the TT getOneCharacter fallback', async () => {
  const dom = fixture();
  const { context, adapter, nativeNavigation } = makeHost(dom);
  context.characters = [
    { avatar: 'alice.png', name: 'Alice', shallow: true },
    { avatar: 'bob.png', name: 'Bob' },
  ];
  const loadedAvatars = [];
  context.getOneCharacter = async avatar => {
    loadedAvatars.push(avatar);
    const character = context.characters.find(item => item.avatar === avatar);
    character.shallow = false;
    character.data = { extensions: { world: avatar === 'alice.png' ? 'Book A' : 'Book B' } };
  };
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.442',
    services: { 'native-navigation': nativeNavigation },
  });
  let catalog;
  core.register({
    id: 'organizer',
    version: '1.0.29',
    apiVersion: 3,
    permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.start('organizer');
  try {
    const before = await catalog.listForManagement('worldInfo');
    assert.equal(catalog.getWorldInfoMeta().unloadedCount, 2);
    assert.equal(before.some(item => item.statusLabel === '未绑定'), false,
      'missing card data must never be misclassified as unbound');
    assert.equal(before.find(item => item.value === 'Book A')?.statusLabel, '已绑定 · 部分扫描',
      'a known extra-character binding remains visible while other card metadata is pending');
    assert.equal(before.find(item => item.value === 'Book B')?.statusLabel, '待核对',
      'a book whose character-card bindings are still unknown remains pending');

    const result = await catalog.scanWorldInfo();
    assert.deepEqual(loadedAvatars, ['alice.png', 'bob.png']);
    assert.equal(result.loaded, 2);
    assert.equal(result.failed, 0);
    assert.equal(result.remaining, 0);
    assert.deepEqual(result.meta.unloadedIndices, []);
    assert.equal(result.entries.find(item => item.value === 'Book A').statusLabel, '已绑定');
    assert.deepEqual(result.entries.find(item => item.value === 'Book A').binding.primary, ['Alice']);
    assert.equal(result.entries.find(item => item.value === 'Book B').statusLabel, '已绑定');
    assert.deepEqual(result.entries.find(item => item.value === 'Book B').binding.primary, ['Bob']);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('Resource Catalog applies native changes exactly once and revalidates each option', async () => {
  const dom = fixture();
  const { context, adapter, nativeNavigation } = makeHost(dom);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
    services: { 'native-navigation': nativeNavigation },
  });
  let catalog;
  core.register({
    id: 'session.companion',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.start('session.companion');
  let themeChanges = 0, presetChanges = 0, reasoningChanges = 0, modelChanges = 0, worldChanges = 0;
  dom.window.document.getElementById('themes').addEventListener('change', () => themeChanges++);
  dom.window.document.getElementById('settings_preset_openai').addEventListener('change', () => presetChanges++);
  dom.window.document.getElementById('reasoning_select').addEventListener('change', () => reasoningChanges++);
  dom.window.document.getElementById('model_openai').addEventListener('change', () => modelChanges++);
  dom.window.document.getElementById('world_info').addEventListener('change', () => worldChanges++);

  await catalog.apply('character', { value: 'alice.png' });
  assert.equal(context.selectedCharacter, 0);
  await catalog.apply('persona', { value: 'persona-a.png' });
  assert.equal(context.activePersona, 'persona-a.png');
  await catalog.apply('theme', { value: 'Mint' });
  await catalog.apply('preset', { value: 'advanced', selectId: 'settings_preset_openai' });
  await catalog.apply('reasoning', { value: 'normal', selectValue: 'normal' });
  await catalog.apply('api', { value: 'gpt-4.1', selectId: 'model_openai' });
  await catalog.apply('worldInfo', { value: 'book-a', selectId: 'world_info' });

  assert.equal(dom.window.document.getElementById('themes').value, 'Mint');
  assert.equal(dom.window.document.getElementById('settings_preset_openai').value, 'advanced');
  assert.equal(dom.window.document.getElementById('reasoning_select').value, 'normal');
  assert.equal(dom.window.document.getElementById('model_openai').value, 'gpt-4.1');
  assert.equal(dom.window.document.querySelector('#world_info option[value="book-a"]').selected, true);
  assert.deepEqual(catalog.readGlobalWorldInfoNames(), ['Book A', 'Book B']);
  assert.deepEqual((await catalog.list('worldInfo')).filter(item => item.selected).map(item => item.label), catalog.readGlobalWorldInfoNames());
  assert.deepEqual([themeChanges, presetChanges, reasoningChanges, modelChanges, worldChanges], [1, 1, 1, 1, 1]);

  await assert.rejects(
    catalog.apply('preset', { value: 'missing', selectId: 'settings_preset_openai' }),
    /选项已变化或不可用/,
  );
  await core.destroy();
  dom.window.close();
});

test('Quick Groups reads legacy data without migrating or deleting it until an explicit save', async () => {
  const dom = fixture();
  const { adapter, nativeNavigation } = makeHost(dom);
  const legacy = {
    groups: [{ id: 'favorites', name: '收藏', icon: '★', keyword: 'fav', collapsed: false }],
    assignments: { preset: { [JSON.stringify(['settings_preset_openai', 'default'])]: 'favorites' } },
  };
  dom.window.localStorage.setItem('tle.quickGroups.v1', JSON.stringify(legacy));
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
    services: { 'native-navigation': nativeNavigation },
  });
  let catalog;
  core.register({
    id: 'organizer.resources',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.start('organizer.resources');

  const groups = catalog.readGroups();
  const key = JSON.stringify(['settings_preset_openai', 'default']);
  assert.equal(groups.migrationRequired, true);
  assert.equal(catalog.groupsFor(groups, 'preset')[0].id, 'favorites');
  assert.equal(catalog.assignmentFor(groups, 'preset', key), 'favorites');
  assert.equal(dom.window.localStorage.getItem('tle.quickGroups.v2'), null);

  const next = catalog.setAssignment(groups, 'preset', 'preset:advanced', 'favorites');
  const saved = catalog.saveGroups(next);
  assert.equal(saved.assignments.preset['preset:advanced'], 'favorites');
  assert.equal(JSON.parse(dom.window.localStorage.getItem('tle.quickGroups.v2')).schema, 2);
  assert.notEqual(dom.window.localStorage.getItem('tle.quickGroups.v1'), null);
  assert.equal(catalog.groupSummary(saved)[0].assignedCount, 2);
  assert.equal(catalog.groupLabel(saved.groupsByModule.preset[0]), '★ 收藏');

  await core.destroy();
  dom.window.close();
});


test('Organizer background groups survive v2 normalization, assignment edits and backup round-trips', async () => {
  const dom = fixture();
  const { adapter, nativeNavigation } = makeHost(dom);
  const original = {
    schema: 2,
    groupsByModule: {
      preset: [{ id: 'preset-favs', name: '常用', keyword: '', icon: '★', collapsed: false }],
      api: [],
      reasoning: [],
      worldInfo: [],
      theme: [],
      character: [],
      persona: [],
      backgrounds: [{ id: 'wallpaper', name: '壁纸', keyword: 'sky', icon: '✦', collapsed: true }],
    },
    assignments: {
      preset: { 'preset:one': 'preset-favs' },
      api: {}, reasoning: {}, worldInfo: {}, theme: {}, character: {}, persona: {},
      backgrounds: { 'background:cloud.png': 'wallpaper' },
    },
  };
  dom.window.localStorage.setItem('tle.quickGroups.v2', JSON.stringify(original));
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
    services: { 'native-navigation': nativeNavigation },
  });
  let catalog;
  core.register({
    id: 'organizer.resources', version: '1.0.0', apiVersion: 3,
    permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.start('organizer.resources');
  try {
    const groups = catalog.readGroups();
    assert.equal(catalog.groupsFor(groups, 'backgrounds')[0].id, 'wallpaper');
    assert.equal(catalog.assignmentFor(groups, 'backgrounds', 'background:cloud.png'), 'wallpaper');
    assert.equal(catalog.listModules().some(item => item.id === 'backgrounds'), false,
      'background management groups must not leak into Information Station quick modules');
    assert.equal(catalog.listGroupModules().some(item => item.id === 'backgrounds'), true);
    const edited = catalog.setAssignment(groups, 'backgrounds', 'background:mint.png', 'wallpaper');
    const saved = catalog.saveGroups(edited);
    assert.equal(saved.assignments.backgrounds['background:mint.png'], 'wallpaper');
    const backup = catalog.createGroupBackup(saved, { exportedAt: '2026-12-05T00:00:00.000Z' });
    assert.equal(backup.type, 'quick-group-backup');
    assert.equal(backup.groupsByModule.backgrounds[0].name, '壁纸');
    const restored = catalog.normalizeGroupBackup(backup);
    assert.equal(restored.assignments.backgrounds['background:cloud.png'], 'wallpaper');
    assert.equal(restored.assignments.backgrounds['background:mint.png'], 'wallpaper');
    const summary = catalog.getGroupSummary();
    assert.equal(summary.status, 'schema-v2');
    assert.equal(summary.groupCounts.backgrounds, 1);
    assert.equal(summary.assignmentCounts.backgrounds, 2);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('Resource Catalog refuses unregistered native select IDs and stale module views', async () => {
  const dom = fixture();
  const { adapter, nativeNavigation } = makeHost(dom);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
    services: { 'native-navigation': nativeNavigation },
  });
  let catalog;
  core.register({
    id: 'organizer.resources',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.start('organizer.resources');
  await assert.rejects(
    catalog.apply('preset', { value: 'x', selectId: 'some-private-select' }),
    /不允许修改未登记的原生选择器/,
  );
  await core.stop('organizer.resources');
  assert.throws(() => catalog.listModules(), /运行时引用已失效/);
  await core.destroy();
  dom.window.close();
});



test('Resource Catalog deletes multiple group definitions and only clears their assignments', async () => {
  const dom = fixture();
  const { adapter, nativeNavigation } = makeHost(dom);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.383',
    services: { 'native-navigation': nativeNavigation },
  });
  let catalog;
  core.register({
    id: 'organizer.resources',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.start('organizer.resources');
  try {
    const initial = catalog.saveGroups({
      schema: 2,
      groupsByModule: {
        preset: [{ id: 'preset-keep', name: '预设保留' }],
        backgrounds: [
          { id: 'wallpaper', name: '壁纸' },
          { id: 'nature', name: '自然' },
          { id: 'empty', name: '空分组' },
        ],
      },
      assignments: {
        preset: { 'preset-key': 'preset-keep' },
        backgrounds: { 'wall-a': 'wallpaper', 'wall-b': 'wallpaper', 'nature-a': 'nature' },
      },
    });
    const result = catalog.deleteGroups(initial, 'backgrounds', ['wallpaper', 'nature']);
    assert.equal(result.deletedGroups.length, 2);
    assert.equal(result.ungroupedCount, 3);
    assert.deepEqual(result.data.groupsByModule.backgrounds.map(group => group.id), ['empty']);
    assert.equal(Object.keys(result.data.assignments.backgrounds).length, 0);
    assert.deepEqual(result.data.groupsByModule.preset, initial.groupsByModule.preset);
    assert.deepEqual(result.data.assignments.preset, initial.assignments.preset);
    assert.deepEqual(initial.groupsByModule.backgrounds.map(group => group.id), ['wallpaper', 'nature', 'empty'],
      'the input grouping data must remain unchanged until the workspace explicitly saves the result');
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('Reasoning control mounts lazily, restores its disclosure and writes only changed cache values', async () => {
  const dom = fixture();
  const { context, adapter, nativeNavigation } = makeHost(dom);
  const document = dom.window.document;
  const details = document.querySelector('#AdvancedFormatting details');
  details.removeAttribute('open');
  document.getElementById('reasoning_select').remove();
  let disclosureOpen = false;
  let mounted = 0;
  Object.defineProperty(details, 'open', {
    configurable: true,
    get() { return disclosureOpen; },
    set(value) {
      disclosureOpen = Boolean(value);
      if (disclosureOpen && !document.getElementById('reasoning_select')) {
        const select = document.createElement('select');
        select.id = 'reasoning_select';
        select.innerHTML = '<option value="normal">Normal</option><option value="reasoning" selected>Reasoning</option>';
        details.appendChild(select);
        mounted++;
      }
    },
  });
  let panelOpens = 0;
  nativeNavigation.openPanel = id => {
    assert.equal(id, 'reasoning');
    panelOpens++;
    return { available: true, opened: true, id, reason: null };
  };

  const cacheKey = 'tle.sidebarInfo.reasoningFormat.v1';
  let cacheWrites = 0;
  const storage = dom.window.localStorage;
  const storagePrototype = Object.getPrototypeOf(storage);
  const originalSetItem = storagePrototype.setItem;
  Object.defineProperty(storagePrototype, 'setItem', {
    configurable: true,
    writable: true,
    value(key, value) {
      if (key === cacheKey) cacheWrites++;
      return originalSetItem.call(this, key, value);
    },
  });

  const service = createResourceCatalogService({
    hostWindow: dom.window, hostDocument: document, hostAdapter: adapter, nativeNavigation,
  });
  const controller = new dom.window.AbortController();
  const catalog = service.createModuleView({ id: 'organizer.resources', signal: controller.signal });
  try {
    const choices = await catalog.list('reasoning');
    assert.equal(panelOpens, 1);
    assert.equal(mounted, 1);
    assert.equal(details.open, false, 'the lazy disclosure returns to its original closed state');
    assert.equal(choices.find(item => item.value === 'reasoning').selected, true);
    assert.equal(catalog.getReasoningFormat(), 'Reasoning');

    const normalChoice = choices.find(item => item.value === 'normal');
    await catalog.apply('reasoning', normalChoice);
    await catalog.apply('reasoning', normalChoice);
    assert.equal(cacheWrites, 1, 'repeated selection of the same format must not serialize the cache again');
    assert.equal(storage.getItem(cacheKey), 'Normal');

    document.getElementById('reasoning_select').remove();
    context.powerUserSettings.reasoning.name = '';
    assert.equal(catalog.getReasoningFormat(), 'Normal',
      'the last selected reasoning format remains readable after Tavern parks its native control');
  } finally {
    controller.abort();
    catalog.destroy();
    service.destroy();
    dom.window.close();
  }
});



test('Resource Catalog persists Theme Manager Lite case-sensitive groups through the complete read/save/read path', async () => {
  const dom = fixture();
  const { adapter, nativeNavigation } = makeHost(dom);
  const source = {
    version: 2,
    enabled: true,
    groups: [
      { id: 'upper', name: 'Favorites', icon: '★' },
      { id: 'lower', name: 'favorites', icon: '☆' },
    ],
    map: { Cloudy: 'upper', Mint: 'lower' },
  };
  const sourceText = JSON.stringify(source);
  dom.window.localStorage.setItem('__ThemeManagerLite_groups_v2', sourceText);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.445',
    services: { 'native-navigation': nativeNavigation },
  });
  let catalog;
  core.register({
    id: 'organizer',
    version: '1.0.31',
    apiVersion: 3,
    permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.start('organizer');
  try {
    const converted = convertThemeManagerGroups(catalog.readThemeManagerSource());
    const current = catalog.readGroups();
    const next = {
      ...current,
      groupsByModule: { ...current.groupsByModule, theme: converted.groups },
      assignments: { ...current.assignments, theme: converted.assignments },
    };
    const saved = catalog.saveGroups(next);
    assert.deepEqual(saved.groupsByModule.theme.map(group => group.name), ['Favorites', 'favorites']);
    assert.equal(saved.assignments.theme[JSON.stringify(['themes', 'Cloudy'])], 'upper');
    assert.equal(saved.assignments.theme[JSON.stringify(['themes', 'Mint'])], 'lower');

    const reread = catalog.readGroups();
    assert.deepEqual(reread.groupsByModule.theme.map(group => group.name), ['Favorites', 'favorites'],
      'case-distinct Theme Manager groups must survive the persisted TLE read path');
    assert.equal(reread.assignments.theme[JSON.stringify(['themes', 'Cloudy'])], 'upper');
    assert.equal(reread.assignments.theme[JSON.stringify(['themes', 'Mint'])], 'lower');
    assert.equal(dom.window.localStorage.getItem('__ThemeManagerLite_groups_v2'), sourceText,
      'synchronization must leave Theme Manager Lite source storage read-only');
  } finally {
    await core.destroy();
    dom.window.close();
  }
});


test('character management uses native tags rather than card metadata, and distinguishes unknown world binding', async () => {
  const dom = fixture();
  const { context, adapter, nativeNavigation } = makeHost(dom);
  context.tags = [{id:'a',name:'古风'}, {id:'b',name:'收藏'}, {id:'empty',name:'空标签'}];
  context.tagMap = {'alice.png':['a','b']};
  context.characters.push({avatar:'bob.png',name:'Bob',shallow:true}, {avatar:'carol.png',name:'Carol',data:{extensions:{}}});
  const nativeImport = adapter.importHostModule;
  adapter.importHostModule = async path => path === '/script.js' ? {saveSettingsDebounced(){},printCharactersDebounced(){}} : path === '/scripts/tags.js' ? {
    tags:context.tags,tag_map:context.tagMap,
    addTagsToEntity(tag, keys) { for(const key of keys) context.tagMap[key] = [...new Set([...(context.tagMap[key] || []),tag.id])]; },
    removeTagFromEntity(tag, keys) { for(const key of keys) context.tagMap[key] = (context.tagMap[key] || []).filter(id=>id!==tag.id); },
  } : nativeImport(path);
  const core = createTLECoreRuntime({ hostWindow:dom.window, hostDocument:dom.window.document, hostAdapter:adapter, version:'0.3.377', services:{'native-navigation':nativeNavigation} });
  let catalog;
  core.register({id:'organizer',version:'1.0.0',apiVersion:3,permissions:['service:resource-catalog'],init(ctx){catalog=ctx.services.get('resource-catalog');}});
  await core.start('organizer');
  try {
    const rows = await catalog.listForManagement('character');
    assert.deepEqual(rows[0].nativeTagIds,['a','b']);
    assert.equal(rows[0].detail,'古风 · 收藏');
    assert.deepEqual(rows.map(row=>row.worldBinding),['bound','unknown','unbound']);
    assert.equal(catalog.getCharacterDirectoryMeta().tags.length,3);
    assert.deepEqual((await catalog.changeCharacterTagMembership('remove','a',['alice.png']))[0].nativeTagIds,['b']);
    assert.deepEqual((await catalog.changeCharacterTagMembership('add','a',['alice.png']))[0].nativeTagIds,['b','a']);
    await catalog.editCharacterTagDefinition('create','','新标签');
    const created = context.tags.find(tag => tag.name === '新标签');
    assert.ok(created?.id);
    await catalog.editCharacterTagDefinition('rename',created.id,'改名');
    assert.equal(created.name,'改名');
    await catalog.changeCharacterTagMembership('add',created.id,['alice.png']);
    await catalog.editCharacterTagDefinition('delete',created.id,'');
    assert.ok(!context.tags.some(tag=>tag.id===created.id));
    assert.ok(!context.tagMap['alice.png'].includes(created.id));
    assert.deepEqual(context.characters[0].tags,[{name:'slow burn'},'fantasy','magic','fourth']);
  } finally { await core.destroy(); dom.window.close(); }
});


test('Resource Catalog hides theme wallpaper bindings when the global-variable API is unavailable or unreadable', async () => {
  const dom = fixture();
  const { adapter, nativeNavigation } = makeHost(dom);
  delete adapter.getGlobalVariables;
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.445',
    services: { 'native-navigation': nativeNavigation },
  });
  let catalog;
  core.register({
    id: 'organizer',
    version: '1.0.31',
    apiVersion: 3,
    permissions: ['service:resource-catalog'],
    init(context) { catalog = context.services.get('resource-catalog'); },
  });
  await core.start('organizer');
  assert.deepEqual(catalog.readThemeWallpaperBindings(), {
    available: false,
    reason: '当前宿主未提供全局变量读取接口。',
    themes: [],
  });
  await core.destroy();
  dom.window.close();
});
