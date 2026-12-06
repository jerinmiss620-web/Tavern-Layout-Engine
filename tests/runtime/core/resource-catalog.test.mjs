import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';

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
  const adapter = {
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    getContext: () => context,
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
  return { context, adapter, nativeNavigation };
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

  const managedWorldInfo = await catalog.listForManagement('worldInfo');
  assert.equal(managedWorldInfo.length, 2);
  assert.equal(managedWorldInfo.find(item => item.value === 'Book A').binding.extra[0], 'Alice');
  assert.equal(managedWorldInfo.find(item => item.value === 'Book B').binding.global, true);
  assert.deepEqual(catalog.getWorldInfoMeta(), { totalCharacters: 1, unloadedCount: 0, unloadedIndices: [] });
  assert.equal(catalog.getReasoningFormat(), 'Reasoning');
  assert.equal(catalog.getContext, undefined);
  assert.equal(catalog.getPowerUserSettings, undefined);
  await core.destroy();
  dom.window.close();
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


test('Resource Catalog restores safe group deletion, deterministic auto-grouping and read-only Theme Manager import', async () => {
  const dom = fixture();
  const { adapter, nativeNavigation } = makeHost(dom);
  const themeManagerSource = {
    version: 2,
    enabled: true,
    groups: [{ id: 'tm-favorites', name: '主题收藏', icon: '✦', keyword: 'Cloudy', collapsed: false }],
    map: { Cloudy: 'tm-favorites', 'Not Installed': 'tm-favorites' },
  };
  dom.window.localStorage.setItem('__ThemeManagerLite_groups_v2', JSON.stringify(themeManagerSource));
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
        preset: [{ id: 'keep-preset', name: '保留预设', keyword: '', icon: '', collapsed: false }],
        theme: [{ id: 'old-theme', name: '旧主题组', keyword: '', icon: '', collapsed: false }],
        backgrounds: [
          { id: 'keyword-group', name: '收藏项', keyword: 'favorite', icon: '★', collapsed: false },
          { id: 'creator-group', name: 'Creator', keyword: '', icon: '', collapsed: false },
        ],
      },
      assignments: {
        preset: { 'preset-key': 'keep-preset' },
        theme: { [JSON.stringify(['themes', 'Cloudy'])]: 'old-theme' },
        backgrounds: {
          manual: 'creator-group',
          'manual-keyword': 'creator-group',
        },
      },
    });

    const entries = [
      { key: 'manual', label: '[Creator] Manual' },
      { key: 'creator-new', label: '[Creator] New' },
      { key: 'keyword-new', label: 'favorite wallpaper' },
      { key: 'manual-keyword', label: 'favorite manual' },
      { key: 'maker-one', label: '(Maker) One' },
      { key: 'maker-two', label: '(Maker) Two' },
    ];
    const automatic = catalog.autoGroup(initial, 'backgrounds', entries);
    assert.equal(automatic.changed, true);
    assert.equal(automatic.keywordMoved, 1, 'keyword rules run before prefix inference');
    assert.equal(automatic.created, 1, 'a shared prefix creates exactly one group');
    assert.equal(automatic.data.assignments.backgrounds.manual, 'creator-group',
      'manual assignments must never be overwritten');
    assert.equal(automatic.data.assignments.backgrounds['manual-keyword'], 'creator-group',
      'keyword matches must not overwrite an existing manual assignment');
    assert.equal(automatic.data.assignments.backgrounds['creator-new'], 'creator-group',
      'a shared prefix reuses an existing same-name group');
    assert.equal(automatic.data.assignments.backgrounds['keyword-new'], 'keyword-group');
    const makerGroup = automatic.data.groupsByModule.backgrounds.find(group => group.name === 'Maker');
    assert.ok(makerGroup);
    assert.equal(automatic.data.assignments.backgrounds['maker-one'], makerGroup.id);
    assert.equal(automatic.data.assignments.backgrounds['maker-two'], makerGroup.id);
    assert.equal(catalog.autoGroup(automatic.data, 'backgrounds', entries).changed, false,
      'repeating auto-grouping must be idempotent');

    const prefixOnly = [{ key: 'a', label: '【Studio】 Theme A' }, { key: 'b', label: '【Studio】 Theme B' }];
    const firstRun = catalog.autoGroup(initial, 'backgrounds', prefixOnly);
    const secondRun = catalog.autoGroup(initial, 'backgrounds', prefixOnly);
    assert.equal(firstRun.data.groupsByModule.backgrounds.find(group => group.name === 'Studio').id,
      secondRun.data.groupsByModule.backgrounds.find(group => group.name === 'Studio').id,
      'inferred group identifiers must be stable across identical input');

    const deletion = catalog.deleteGroups(automatic.data, 'backgrounds',
      ['keyword-group', 'creator-group', makerGroup.id]);
    assert.equal(deletion.deletedGroups.length, 3);
    assert.equal(deletion.ungroupedCount, 6);
    assert.deepEqual(deletion.data.groupsByModule.backgrounds, []);
    assert.deepEqual(deletion.data.assignments.backgrounds, {});
    assert.deepEqual(deletion.data.groupsByModule.preset, initial.groupsByModule.preset,
      'deleting background groups must not affect preset groups');
    assert.deepEqual(deletion.data.assignments.preset, initial.assignments.preset);

    const source = catalog.readThemeManagerSource();
    assert.deepEqual(source, themeManagerSource);
    const imported = catalog.importThemeManagerGroups(initial, source);
    assert.equal(imported.groups[0].id, 'tm-favorites');
    assert.equal(imported.assignmentCount, 2);
    assert.deepEqual(imported.data.groupsByModule.theme.map(group => group.id), ['tm-favorites']);
    assert.equal(imported.data.assignments.theme[JSON.stringify(['themes', 'Cloudy'])], 'tm-favorites');
    assert.equal(imported.data.assignments.theme[JSON.stringify(['themes', 'Not Installed'])], 'tm-favorites',
      'assignments for currently absent themes must be retained');
    assert.deepEqual(imported.data.groupsByModule.preset, initial.groupsByModule.preset);
    assert.deepEqual(imported.data.groupsByModule.backgrounds, initial.groupsByModule.backgrounds,
      'Theme Manager import must replace only the TLE theme grouping slice');
    assert.equal(dom.window.localStorage.getItem('__ThemeManagerLite_groups_v2'), JSON.stringify(themeManagerSource),
      'source Theme Manager Lite storage must remain read-only');
  } finally {
    await core.destroy();
    dom.window.close();
  }
});
