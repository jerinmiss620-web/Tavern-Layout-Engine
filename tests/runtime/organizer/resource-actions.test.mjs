import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createResourceManagementService } from '../../../runtime/core/resource-management.js';
import { createResourceCatalogService } from '../../../runtime/core/resource-catalog.js';
import { createSillyTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { createThemeScriptCoordinator } from '../../../runtime/features/organizer/theme-script-coordinator.js';
import { planNames, renameThemes } from '../../../runtime/features/organizer/theme-rename.js';
import { exportOriginals } from '../../../runtime/features/organizer/background-export.js';
import { unzipSync } from '../../../runtime/features/organizer/content/vendor/fflate.js';

function setup(t) {
  const dom = new JSDOM('<select id="themes"><option>Default</option><option>Opal</option><option>Day</option></select>', { url: 'https://tavern.test/' });
  const win = dom.window;
  const controller = new win.AbortController();
  const scope = { id: 'organizer', signal: controller.signal };
  t.after(() => { controller.abort(); win.close(); });
  const ctx = { characters: [{ avatar: 'a.png' }, { avatar: 'b.png' }], getRequestHeaders: () => ({}) };
  win.SillyTavern = { getContext: () => ctx };
  const calls = [];
  const script = {
    getCurrentChatId: () => ctx.chatId,
    selectCharacterById(id) { calls.push(id); ctx.characterId = id; ctx.chatId = 'recent'; ctx.groupId = null; },
    openCharacterChat(name) { calls.push(name); ctx.chatId = name; },
  };
  win.fetch = async path => {
    assert.equal(path, '/api/chats/search');
    return Response.json([{ file_name: 'same.jsonl' }, { file_name: 'recent.jsonl' }]);
  };
  const adapter = { ...createSillyTavernAdapter(win, win.document),
    importHostModule: path => path === '/script.js' ? script : { getBackgroundPath: name => 'backgrounds/' + encodeURIComponent(name) } };
  const service = createResourceManagementService({ hostAdapter: adapter }).createModuleView(scope);
  return { service, ctx, win, script, calls, adapter, scope };
}

for (const start of ['home', 'other', 'same', 'group']) {
  test('opens the exact chat from ' + start + ' and does not reopen it', async t => {
    const { service, ctx, calls } = setup(t);
    if (start !== 'home') ctx.characterId = start === 'same' ? 1 : 0;
    if (start === 'group') ctx.groupId = 'group';
    ctx.chatId = start === 'same' ? 'old' : 'same';
    const item = { avatar: 'b.png', chatName: 'same' };
    await service.openCharacterChat(item);
    await service.openCharacterChat(item);
    assert.deepEqual(calls, start === 'same' ? ['same'] : [1, 'same']);
  });
}

test('missing file, ongoing generation and a refused switch never open the wrong chat', async t => {
  const { service, script, calls } = setup(t);
  const item = { avatar: 'b.png', chatName: 'same' };
  await assert.rejects(service.openCharacterChat({ ...item, chatName: 'missing' }), /不存在/);
  script.isGenerating = () => true;
  await assert.rejects(service.openCharacterChat(item), /生成/);
  script.isGenerating = () => false;
  script.selectCharacterById = () => {};
  await assert.rejects(service.openCharacterChat(item), /目标角色/);
  assert.deepEqual(calls, []);
});

test('single and ZIP preserve bytes, special names and animation without thumbnails', async t => {
  const { service, win, scope } = setup(t);
  const bytes = Uint8Array.of(71, 73, 70, 56, 57, 97, 0, 255);
  win.fetch = async url => {
    assert.ok(url.startsWith('https://tavern.test/backgrounds/'));
    return new Response(bytes, { headers: { 'Content-Type': 'image/gif' } });
  };
  const items = ['海 #1.gif', 'two.gif'].map(value => ({ key: JSON.stringify(['background', value]), value, previewUrl: '/thumbnail' }));
  const downloads = [];
  const host = { getInfo: () => ({ id: 'tt' }), importHostModule: () => ({
    download(blob, name) { downloads.push({ blob, name }); return { delivered: true }; },
  }) };
  for (const list of [items.slice(0, 1), items]) await exportOriginals(host, service, list, scope.signal, () => {});
  assert.equal(downloads[0].name, items[0].value);
  assert.deepEqual(new Uint8Array(await downloads[0].blob.arrayBuffer()), bytes);
  const files = unzipSync(new Uint8Array(await downloads[1].blob.arrayBuffer()));
  for (const { value } of items) assert.deepEqual(files[value], bytes);
  await assert.rejects(service.readBackgroundOriginal({ value: '../secret' }), /无效/);
});

test('preview excludes unchanged names, collisions, invalid names and active themes', () => {
  const rows = [['A', 'PA'], ['B', 'PB'], ['C', 'bad/'], ['D', 'D'], ['E', 'PE']];
  assert.deepEqual(planNames(rows, ['pb'], 'A').map(x => x.reason), ['正在使用', '名称冲突', '文件名无效或过长', '名称未变化', '']);
});

function themeFixture(t, damage) {
  const { adapter, win, scope } = setup(t);
  const store = win.localStorage;
  const themes = new Map(['Default', 'Opal', 'Day'].map(name => [name, { name, custom_css: '/*' + name + '*/', nested: { key: 1 } }]));
  let globals = { squirrel_theme_bg_bindings: { Opal: '雪.gif|海.jpg' }, other: true };
  win.getVariables = () => globals;
  win.updateVariablesWith = change => { globals = change(globals); };
  store.setItem('tle.companion.v1', JSON.stringify({ schema: 1, plans: [{ fields: { theme: { value: 'Opal' } } }] }));
  let state = { schema: 1, bindings: [{ theme: 'Day', scripts: ['id'] }] };
  const scripts = createThemeScriptCoordinator({ load: () => state, save: next => { state = next; },
    readTrees: () => [], updateTrees: () => assert.fail(), getTheme: () => 'Default' });
  const catalog = createResourceCatalogService({ hostAdapter: adapter }).createModuleView(scope);
  const groups = catalog.readGroups();
  groups.groupsByModule.theme.push({ id: 'one', name: 'One' });
  groups.assignments.theme['["themes","Day"]'] = 'one';
  catalog.saveGroups(groups);
  win.fetch = async (path, init) => {
    const body = JSON.parse(init.body);
    if (path === '/api/settings/get') return Response.json({ themes: [...themes.values()] });
    if (path === '/api/themes/save') themes.set(body.name, damage ? { name: body.name } : body);
    else if (path === '/api/themes/delete') themes.delete(body.name);
    else assert.fail(path);
    return Response.json({});
  };
  return { catalog, scripts, store, themes, globals, run: () => renameThemes(adapter, catalog, scripts,
    [['Opal', '夜 Opal'], ['Day', '夜 Day']], scope.signal, () => {}) };
}

test('prefix preserves saved CSS and migrates TLE groups, wallpaper, script and companion references', async t => {
  const f = themeFixture(t);
  assert.equal((await f.run()).count, 2);
  assert.equal(f.themes.get('夜 Opal').custom_css, '/*Opal*/');
  assert.equal(f.globals.squirrel_theme_bg_bindings['夜 Opal'], '雪.gif|海.jpg');
  assert.equal(f.catalog.readGroups().assignments.theme['["themes","夜 Day"]'], 'one');
  assert.equal((await f.scripts.readState()).bindings[0].theme, '夜 Day');
  assert.equal(JSON.parse(f.store.getItem('tle.companion.v1')).plans[0].fields.theme.value, '夜 Opal');
  assert.ok(f.themes.has('Default') && !f.themes.has('Opal'));
});

test('a damaged copy leaves every original and binding intact', async t => {
  const f = themeFixture(t, true);
  await assert.rejects(f.run(), /已保留/);
  assert.ok(f.themes.has('Day') && f.themes.has('Opal'));
  assert.equal((await f.scripts.readState()).bindings[0].theme, 'Day');
  assert.equal(f.globals.squirrel_theme_bg_bindings.Opal, '雪.gif|海.jpg');
});
