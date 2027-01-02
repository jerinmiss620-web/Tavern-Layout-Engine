import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { definition as organizerDefinition } from '../../../runtime/features/organizer/entry.js';
import { ORGANIZER_RESOURCE_STYLE } from '../../../runtime/features/organizer/resource-styles.js';
import { createNavigationModule } from '../../../runtime/features/navigation/index.js';

function confirmResourceDeletion(panel) {
  const confirm = panel.querySelector('[data-role="delete-confirm"]');
  assert.ok(confirm, 'the original inline resource-delete confirmation panel exists');
  assert.equal(confirm.hidden, false, 'resource deletion requires explicit inline confirmation');
  const button = confirm.querySelector('[data-action="confirm-delete"]');
  assert.ok(button);
  button.click();
}

test('Organizer responsive category bar and two-pane resource workspace preserves groups and resource operations', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div>
    <div id="bg_menu_content"></div>
    <div id="top-settings-holder">
      <div class="drawer">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="用户设置"><div class="drawer-icon fa-solid fa-user interactable closedIcon"></div></div>
        <div class="drawer-content" id="left-nav-panel"></div>
      </div>
    </div>
    <select id="settings_preset_openai"><optgroup label="官方预设"><option value="default">Default</option></optgroup><option value="advanced">Advanced</option></select>
    <select id="reasoning_select"><option value="normal">Normal</option><option value="reasoning">Reasoning</option></select>
    <div id="WorldInfo"><select id="world_info" multiple><option value="book-a">Book A</option><option value="book-b" selected>Book B</option><option value="book-c">Book C</option></select></div>
    <select id="themes"><option value="Default">Default</option><option value="Cloudy">Cloudy</option></select>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  let mobileBackgroundRenameMode = false;
  win.matchMedia = () => ({ matches: mobileBackgroundRenameMode });
  const globalScripts = [{ type: 'script', id: 'theme-test-script', name: 'Theme test script', enabled: false, content: 'never expose' }];
  let scriptWrites = 0;
  win.getScriptTrees = options => { assert.deepEqual(options, { type: 'global' }); return structuredClone(globalScripts); };
  win.updateScriptTreesWith = (updater, options) => {
    assert.deepEqual(options, { type: 'global' }); scriptWrites++;
    const next = updater(structuredClone(globalScripts));
    globalScripts.splice(0, globalScripts.length, ...next);
  };
  const confirmMessages = [];
  win.confirm = message => { confirmMessages.push(String(message || '')); return true; };
  const deletedBackgrounds = [];
  const backgroundRenameCalls = [];
  let backgroundRefreshes = 0;
  const deletedThemes = [];
  let themeChangeEvents = 0;
  let themeReloads = 0;
  const deletedChats = [];
  const deletedCharacterCalls = [];
  const urlCreateDescriptor = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
  const urlRevokeDescriptor = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
  const anchorClickDescriptor = Object.getOwnPropertyDescriptor(win.HTMLAnchorElement.prototype, 'click');
  const exportedBlobs = [];
  const downloadedFiles = [];
  const revokedUrls = [];
  let backgroundNames = ['sky.jpg', 'sky-alt.jpg', 'active.jpg'];
  let chatNames = ['main', 'old', 'older'];
  let worldInfoSaveCalls = 0;
  const worldNames = ['Book A', 'Book B', 'Book C'];
  const worldInfo = { globalSelect: ['Book B'], charLore: [{ name: 'alice', extraBooks: ['Book A'] }] };
  const nativeCharacterTags = [
    { id: 'tag-fantasy', name: 'Fantasy' },
    { id: 'tag-slow', name: 'Slow Burn' },
  ];
  const nativeCharacterTagMap = {
    'alice.png': ['tag-fantasy', 'tag-slow'],
    'bob.png': ['tag-slow'],
  };
  const deletedWorldInfo = [];
  const themes = win.document.getElementById('themes');
  let activeTheme = 'Default';
  themes.addEventListener('change', () => {
    themeChangeEvents += 1;
    themeReloads += 1; // Model the host's native theme-change page reload side effect.
    activeTheme = themes.value;
  });
  const accountValues = new Map();
  let groupSequence = 0;
  win.crypto.randomUUID = () => 'organizer-content-test-' + (++groupSequence);
  const themeManagerSource = {
    version: 2,
    enabled: true,
    groups: [
      { id: 'tm-favorites', name: 'Favorites', icon: '✦', keyword: 'Cloudy', collapsed: false },
      { id: 'tm-favorites-lower', name: 'favorites', icon: '☆', keyword: '', collapsed: false },
    ],
    map: { Cloudy: 'tm-favorites', 'Not Installed': 'tm-favorites-lower' },
  };
  win.localStorage.setItem('__ThemeManagerLite_groups_v2', JSON.stringify(themeManagerSource));
  const context = {
    getRequestHeaders: () => ({ 'X-Test': '1' }),
    accountStorage: {
      getItem(key) { return accountValues.get(key) ?? null; },
      setItem(key, value) { accountValues.set(key, String(value)); },
    },
    tags: nativeCharacterTags,
    tagMap: nativeCharacterTagMap,
    characters: [{
      avatar: 'alice.png', name: 'Alice', chat: 'main', shallow: true,
      tags: ['fantasy', 'slow burn'], data: { extensions: { world: 'Book B' } },
    }],
    powerUserSettings: {
      theme: 'Default',
      reasoning: { name: 'Reasoning' },
      personas: { 'persona-a.png': 'Writer' },
      persona_descriptions: { 'persona-a.png': { title: 'Novel author', description: 'Long description' } },
    },
    characterId: 0,
    groupId: null,
    chat: [{ mes: 'current' }],
    chatId: 'main',
    chatMetadata: {},
    getCurrentChatId: () => 'main',
    async unshallowCharacter(index) { context.characters[index].shallow = false; },
    async saveSettingsDebounced() { worldInfoSaveCalls++; return true; },
    eventSource: { emit: async () => {} },
    eventTypes: { CHAT_DELETED: 'chat_deleted' },
  };
  const themeWallpaperGlobalVariables = {
    squirrel_theme_bg_bindings: {
      'Default': 'sky-alt.jpg',
      'Cloudy Sky': 'sky.jpg|sky-alt.jpg',
      'Dreamy Sweets': 'sky-alt.jpg',
      'Missing Theme': 'missing.jpg|other-folder/active.jpg',
    },
  };
  let globalVariableReads = 0;
  let globalVariableWrites = 0;
  win.getVariables = options => {
    assert.deepEqual(options, { type: 'global' });
    globalVariableReads++;
    return themeWallpaperGlobalVariables;
  };
  win.updateVariablesWith = () => {
    globalVariableWrites++;
    throw new Error('Organizer must never write Theme Manager Lite globals.');
  };
  const backgroundsModule = {
    background_settings: { name: 'active.jpg' },
    getBackgroundPath: name => name === 'sky-alt.jpg' ? '' : '/backgrounds/' + name,
    getBackgrounds: async () => { backgroundRefreshes++; },
  };
  const tagsModule = {
    tags: nativeCharacterTags,
    tag_map: nativeCharacterTagMap,
    addTagsToEntity(tag, avatars) {
      for (const avatar of avatars) nativeCharacterTagMap[avatar] = [...new Set([...(nativeCharacterTagMap[avatar] || []), tag.id])];
    },
    removeTagFromEntity(tag, avatars) {
      for (const avatar of avatars) nativeCharacterTagMap[avatar] = (nativeCharacterTagMap[avatar] || []).filter(id => id !== tag.id);
    },
    applyCharacterTagsToMessageDivs() {},
  };
  const scriptModule = {
    unshallowCharacter: async () => {},
    async saveSettingsDebounced() { return true; },
    printCharactersDebounced() {},
    async deleteCharacter(avatars, options) {
      deletedCharacterCalls.push({ avatars, options });
      context.characters = context.characters.filter(item => !avatars.includes(item.avatar));
      return true;
    },
    getCurrentChatId: () => 'main',
    eventSource: { emit: async () => {} },
    event_types: { CHAT_DELETED: 'chat_deleted' },
  };
  const hostAdapter = {
    id: 'st',
    version: '1.0.0',
    hostWindow: win,
    hostDocument: win.document,
    getInfo: () => ({ id: 'st', hostKind: 'web' }),
    getHostKind: () => 'web',
    getContext: () => context,
    getGlobalVariables: () => win.getVariables({ type: 'global' }),
    getRequestHeaders: () => ({ 'X-Test': '1' }),
    // Resource workspace assertions do not depend on chat lifecycle delivery.
    subscribe() { return () => {}; },
    getPowerUserSettings: () => context.powerUserSettings,
    getThumbnailUrl: (type, file) => '/thumbnails/' + type + '/' + file,
    saveSettingsDebounced: async () => {},
    resetActiveTheme() { activeTheme = ''; },
    withThemeControl(action) { return action(themes); },
    getThemeSelect: () => themes,
    listThemes() {
      return [...themes.options].filter(option => option.value).map(option => ({
        key: JSON.stringify(['themes', option.value]),
        value: option.value, label: option.textContent, disabled: option.disabled,
      }));
    },
    getActiveTheme: () => activeTheme || themes.value,
    async importHostModule(path) {
      if (path === '/scripts/tags.js') return tagsModule;
      if (path === '/scripts/backgrounds.js') return backgroundsModule;
      if (path === '/script.js') return scriptModule;
      if (path === '/scripts/personas.js') return {
        user_avatar: 'persona-a.png',
        async setUserAvatar(value) { context.activePersona = value; },
      };
      if (path === '/scripts/world-info.js') return {
        world_names: worldNames,
        world_info: worldInfo,
        selected_world_info: ['Book B'],
        async deleteWorldInfo(name) {
          deletedWorldInfo.push(name);
          const index = worldNames.indexOf(name);
          if (index >= 0) worldNames.splice(index, 1);
          return true;
        },
      };
      throw new Error('Unexpected host module ' + path);
    },
    getCurrentRole: () => ({ key: 'alice.png' }),
    getChatSnapshot: () => ({ currentChatId: 'main' }),
    async fetch(path, init) {
      if (path === '/api/themes/delete') {
        deletedThemes.push(JSON.parse(init.body).name);
        return { ok: true, status: 200 };
      }
      if (path === '/api/backgrounds/all') {
        return { ok: true, status: 200, async json() { return { images: [...backgroundNames] }; } };
      }
      if (path === '/api/backgrounds/rename') {
        const body = JSON.parse(init.body);
        backgroundRenameCalls.push(body);
        backgroundNames = backgroundNames.map(name => name === body.old_bg ? body.new_bg : name);
        return { ok: true, status: 200 };
      }
      if (path === '/api/backgrounds/delete') {
        const name = JSON.parse(init.body).bg;
        deletedBackgrounds.push(name);
        backgroundNames = backgroundNames.filter(item => item !== name);
        return { ok: true, status: 200 };
      }
      if (path === '/api/chats/search') {
        return {
          ok: true, status: 200,
          async json() {
            return chatNames.map(name => ({
              file_name: name + '.jsonl',
              file_size: '12 KB',
              message_count: 20,
              last_mes: 1796400000,
              preview_message: 'last preview ' + name,
            }));
          },
        };
      }
      if (path === '/api/chats/get') {
        return { ok: true, status: 200, async json() { return [{ chat_metadata: {} }, ...Array.from({length: 20}, (_, i) => ({name: 'Alice', mes: i === 19 ? '<script>literal</script>' : 'message ' + i}))]; } };
      }
      if (path === '/api/chats/delete') {
        const name = JSON.parse(init.body).chatfile.replace(/\.jsonl$/i, '');
        deletedChats.push(name);
        chatNames = chatNames.filter(item => item !== name);
        return { ok: true, status: 200 };
      }
      throw new Error('Unexpected API path ' + path);
    },
  };

  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document, hostAdapter, version: '0.3.410',
  });
  let navigation;
  let surfaces;
  core.register({
    id: 'navigation', version: '1.0.17', apiVersion: 3, enabledByDefault: true,
    permissions: [
      'service:host', 'service:ui-navigation', 'service:ui-surface', 'service:resource-catalog',
      'service:quick-ui', 'settings:read', 'settings:write',
    ],
    init(context) {
      navigation = context.services.get('ui-navigation');
      surfaces = context.services.get('ui-surface');
      return createNavigationModule(context);
    },
  });
  core.register(organizerDefinition);

  try {
    const started = await core.startAll();
    assert.equal(started.every(item => item.status === 'fulfilled'), true, JSON.stringify(started));
    const organizerToggle = win.document.querySelector('[data-nav-id="organizer"] > .drawer-toggle');
    assert.ok(organizerToggle, 'Organizer must have a real native navigation toggle');
    organizerToggle.click();
    const panel = win.document.getElementById('tle-organizer-panel');
    assert.ok(panel);
    assert.equal(panel.hidden, false);
    assert.equal(surfaces.getState().ownerId, 'organizer');
    organizerToggle.click();
    assert.equal(panel.hidden, true, 'the same native navigation toggle closes Organizer');
    assert.equal(surfaces.getState().ownerId, null, 'closing Organizer releases its surface lease');
    organizerToggle.click();
    assert.equal(panel.hidden, false, 'Organizer can be reopened after closing');
    assert.equal(surfaces.getState().ownerId, 'organizer');
    assert.ok(panel);
    const navigationStyle = win.document.getElementById('tle-v3-navigation-style')?.textContent || '';
    assert.match(navigationStyle, /\[id\^=['"]tle-['"]\]\s*\.menu_button,[\s\S]*?\{\s*white-space:\s*nowrap;/,
      'all TLE-owned panels keep menu-button text on one line');
    assert.doesNotMatch(navigationStyle, /\[id\^=['"]tle-['"]\][^}]*\{[^}]*flex-wrap:\s*nowrap/,
      'the no-wrap rule must not constrain parent flex wrapping');
    assert.doesNotMatch(navigationStyle, /#tle-global-search-panel \.tle-search-heading \{[^}]*flex-wrap:\s*nowrap/,
      'global search heading must keep its original responsive wrapping');
    assert.doesNotMatch(navigationStyle, /#tle-global-search-panel \.tle-search-heading \{[^}]*overflow-x:\s*auto/,
      'the button-label fix must not add horizontal scrolling to the heading');
    assert.match(navigationStyle, /\.tle-search-highlight\s*\{/,
      'Navigation owns the resource focus highlight style');
    assert.match(navigationStyle, /\.tle-search-location\s*\{/,
      'Navigation owns the resource search location style');
    const organizerStyle = win.document.getElementById('tle-v3-organizer-style')?.textContent || '';
    assert.match(organizerStyle, /\.tle-quick-filter-label\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-width:\s*0;[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap;/,
      'all directory labels shrink and truncate on one line');
    assert.match(organizerStyle, /\.tle-quick-filter-count\s*\{[^}]*flex:\s*0 0 auto;[^}]*white-space:\s*nowrap;/,
      'directory counts cannot shrink or wrap');
    assert.match(organizerStyle, /@media \(max-width: 700px\)[\s\S]*?\.tle-quick-filter-bar > \.tle-quick-filter-item\s*\{[^}]*max-width:\s*min\(72vw, 280px\);/,
      'mobile directory chips have a bounded width even for very long names');
    assert.doesNotMatch(organizerStyle, /#tle-global-search-panel|\.tle-search-highlight|\.tle-search-location/,
      'Organizer does not duplicate Navigation-owned global-search and focus-marker styles');
    assert.doesNotMatch(organizerStyle, /grouphead grouphead/,
      'mobile Organizer grid matches the Stable 0.3.369 row structure');
    assert.match(organizerStyle, /\.tle-quick-manager \.tle-organizer-category-bar\s*\{/,
      'resource categories render in a dedicated top navigation row');
    assert.match(organizerStyle, /grid-template-columns:\s*minmax\(280px,\s*300px\)\s+minmax\(0,\s*1fr\)/,
      'desktop layout uses a group sidebar and a wide resource pane');
    assert.match(organizerStyle, /@media \(max-width: 700px\)[\s\S]*?\.tle-organizer-workspace\s*\{[^}]*flex-direction:\s*column/,
      'mobile layout stacks the group directory above the resource list');
    assert.match(organizerStyle, /@media \(max-width: 700px\)[\s\S]*?\.tle-quick-group-heading > \[data-role="character-directory-controls"\]\s*\{[^}]*order:\s*2;[^}]*flex:\s*1 1 auto;/,
      'mobile keeps the three view controls beside the group title without a forced full-width row');
    assert.match(organizerStyle, /\.tle-character-directory-tabs\s*\{[^}]*display:\s*flex;/,
      'the character directory uses a shared three-mode tab row');
    assert.match(organizerStyle, /@media \(max-width: 700px\)[\s\S]*?\.tle-character-directory-tabs\s*\{[^}]*overflow-x:\s*auto;/,
      'the three directory modes stay in one horizontal row on mobile');
    assert.doesNotMatch(organizerStyle, /character-world-filters/,
      'there is no separate world-book filter row to compress the mobile directory');
    assert.doesNotMatch(organizerStyle, /\.tle-quick-batch-bar|\.tle-quick-batch-count|\.tle-quick-list\.has-selection/,
      'the old floating batch bar and its reserved list padding are removed');
    assert.match(organizerStyle, /\[data-role="selection-actions"\]\s*\{[^}]*flex:\s*0 0 auto;/,
      'selected-resource controls participate in normal document flow');
    for (const rule of organizerStyle.matchAll(/[^{}]*\[data-role="selection-actions"\][^{}]*\{([^}]*)\}/g)) {
      assert.doesNotMatch(rule[1], /(?:position|z-index|transform|box-shadow|background|border(?:-radius)?):/,
        'inline selection controls use no floating positioning or custom skin');
    }
    assert.doesNotMatch(organizerStyle, /#[0-9a-f]{3,8}\b|\brgba?\(/i,
      'Organizer does not define its own color palette or literal RGB colors');
    assert.doesNotMatch(organizerStyle, /tle-v3-/,
      'Organizer resource styling must not retain rebuild-only v3 selectors');
    assert.match(organizerStyle, /\.tle-quick-toolbar\s*\{[^}]*display:\s*grid;[^}]*grid-template-areas:\s*"actions search selection";/,
      'desktop and mobile use the same single-row toolbar order');
    assert.match(organizerStyle, /\[data-role="move-targets"\]\s*\{[^}]*grid-template-columns:\s*minmax\(0, 42%\) minmax\(0, 1fr\)/,
      'the second move row reserves a compact selector and status message');
    assert.doesNotMatch(organizerStyle, /\.tle-content-heading\s*\{[^}]*display:\s*block/,
      'the resource title bar has no display:block override');
    assert.match(organizerStyle, /\.tle-quick-manager \.tle-quick-group-tag\s*\{[^}]*max-width:\s*min\(34%, 180px\)/,
      'resource group tags retain the Stable compact right-side label style');
    assert.match(organizerStyle, /#tle-organizer-panel \.tle-quick-group-tag,\s*#tle-organizer-panel \.tle-quick-item-status\s*\{[^}]*height:\s*22px;[^}]*min-height:\s*22px;[^}]*padding:\s*1px 8px;[^}]*border-radius:\s*999px;[^}]*font-size:\s*\.75em;[^}]*line-height:\s*1\.2;/,
      'group, binding and state capsules share the same medium height, padding, font and radius');
    assert.match(organizerStyle, /#tle-organizer-panel \.tle-binding-status\s*\{[^}]*gap:\s*\.35em;/,
      'binding capsule icon and text use a consistent gap');
    assert.match(organizerStyle, /#tle-organizer-panel \.tle-binding-status > i\s*\{[^}]*font-size:\s*1em;[^}]*line-height:\s*1;/,
      'binding icons inherit the unified capsule font size');
    assert.doesNotMatch(organizerStyle, /\.tle-quick-manager \.tle-quick-group-tag\s*\{[^}]*font-size:\s*\.76em;/,
      'no legacy smaller font overrides group capsules');
    assert.doesNotMatch(organizerStyle, /\.tle-quick-item-status\s*\{[^}]*padding:\s*1px 6px;/,
      'no legacy compact padding overrides status capsules');
    assert.equal(panel.querySelector('[data-role="group-tools"] [data-action="add-group"]')?.isConnected, true,
      'the create-group action stays in the original group-action toolbar');
    assert.equal(panel.querySelector('.tle-search-heading .tle-search-title')?.textContent, '整理侠');
    assert.equal(panel.querySelector('[data-page="resources"]')?.textContent, '资源整理');
    assert.equal(panel.querySelector('[data-page="content"]')?.textContent, '查找替换');
    assert.equal(panel.querySelector('.tle-search-heading-tools .tle-quick-theme-import span')?.textContent, '同步主题');
    assert.equal(panel.querySelector('[data-action="import-theme-manager"]').hidden, false,
      'the Theme Manager sync action remains visible in the global Organizer toolbar');
    assert.equal(panel.querySelector('.tle-organizer-category-bar')?.tagName, 'NAV');
    assert.ok(panel.querySelector('.tle-organizer-category-bar [data-role="categories"]'));
    assert.equal(panel.querySelector('.tle-organizer-category-pane'), null,
      'resource categories no longer consume a desktop workspace column');
    assert.equal(panel.querySelector('.tle-organizer-workspace')?.children.length, 2,
      'the workspace contains only the group sidebar and resource list');
    const viewSwitch = panel.querySelector('.tle-content-heading [data-role="resource-view-switch"]');
    assert.ok(viewSwitch, 'all categories have a view switch in the resource title row');
    assert.deepEqual([...viewSwitch.querySelectorAll('button')].map(b => b.dataset.view), ['auto', 'two', 'list', 'grid']);
    assert.equal(panel.querySelector('.tle-quick-toolbar [data-role="resource-view-switch"]'), null,
      'the single-line operation toolbar is not expanded by the layout switch');
    const resourceList = panel.querySelector('[data-role="list"]');
    // The initial theme inventory is asynchronous; wait until the workspace
    // finishes refreshing before exercising controls that are disabled while busy.
    for (let n = 0; n < 60 && [...viewSwitch.querySelectorAll('button')].some(button => button.disabled); n++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.equal([...viewSwitch.querySelectorAll('button')].some(button => button.disabled), false,
      'resource view controls become actionable after the initial inventory refresh');
    for (const mode of ['two', 'auto', 'grid', 'list']) {
      const control = viewSwitch.querySelector('[data-view="' + mode + '"]');
      control.click();
      assert.equal(resourceList.dataset.view, mode);
      assert.equal(control.getAttribute('aria-pressed'), 'true');
    }
    assert.match(organizerStyle, /@container tle-resource-pane \(min-width: 540px\)\s*\{[\s\S]*?\[data-view="two"\][^}]*repeat\(2, minmax\(0, 1fr\)\)/);
    assert.match(organizerStyle, /@container tle-resource-pane \(min-width: 580px\)\s*\{[\s\S]*?\[data-view="auto"\][^}]*repeat\(2, minmax\(0, 1fr\)\)/);
    assert.match(organizerStyle, /@container tle-resource-pane \(min-width: 1020px\)\s*\{[\s\S]*?\[data-view="auto"\][^}]*repeat\(3, minmax\(0, 1fr\)\)/);
    assert.match(organizerStyle, /@container tle-resource-pane \(max-width: 539px\)[\s\S]*?\[data-view="auto"\][\s\S]*?\[data-view="two"\][\s\S]*?display:\s*none\s*!important;/,
      'narrow resource panes hide both multi-column modes that would render as a single column');
    assert.match(organizerStyle, /@container tle-resource-pane \(min-width: 540px\) and \(max-width: 579px\)[\s\S]*?\[data-view="auto"\][^}]*display:\s*none\s*!important;/,
      'auto mode is hidden until its two-column threshold is reached');
    assert.match(organizerStyle, /\.tle-quick-list\[data-view="grid"\]\s*\{\s*display:\s*grid;/,
      'background grid view uses CSS Grid');
    assert.match(organizerStyle, /grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(min\(100%,\s*190px\),\s*1fr\)\)/,
      'desktop grid columns adapt to the available width');
    assert.match(organizerStyle, /@media \(max-width: 1000px\)[\s\S]*?tle-quick-list\[data-view="grid"\][\s\S]*?160px/,
      'tablet grid cards use a smaller responsive minimum width');
    assert.match(organizerStyle, /@media \(max-width: 700px\)[\s\S]*?tle-quick-list\[data-view="grid"\][\s\S]*?130px/,
      'phone grid cards use a compact but readable minimum width');
    assert.match(organizerStyle,
      /tle-quick-background-actions\s*\{\s*display:\s*flex;[\s\S]*?justify-content:\s*space-between;/,
      'background group and rename controls share a dedicated footer row');
    assert.ok(panel.querySelector('.tle-search-heading-tools .tle-quick-theme-import > button')?.classList.contains('tle-quick-icon-action'),
      'the theme import action retains the Stable 0.3.369 icon-action class');
    assert.equal(panel.querySelector('[data-action="close"]'), null,
      'the original Organizer header does not add a replacement close button');
    const operations = panel.querySelector('.tle-quick-operations');
    assert.ok(operations.classList.contains('flex-container') && operations.classList.contains('flexWrap'),
      'resource operations retain Stable 0.3.369 flex-container/flexWrap utilities');
    assert.ok(panel.querySelector('[data-action="refresh"]')?.closest('.tle-quick-operations'),
      'refresh remains in the resource operations group');
    assert.ok(operations.closest('.tle-quick-toolbar'),
      'operation buttons, assign-group select and background view switch share one toolbar');
    const resourceSearchRow = panel.querySelector('[data-role="search"]')?.closest('.tle-organizer-resource-search-row');
    assert.ok(resourceSearchRow?.parentElement?.classList.contains('tle-quick-toolbar'),
      'resource search is integrated into the compact resource toolbar');
    assert.equal(panel.querySelector('.tle-quick-batch-bar'), null);
    assert.equal(panel.querySelector('[data-role="assign-group"]'), null, 'the old always-visible dropdown is removed');
    assert.ok(panel.querySelector('[data-role="move-targets"] > select[data-role="move-destination"]'));
    assert.equal(panel.querySelector('[data-action="assign"], [data-action="ungroup"]'), null, 'there are no duplicate assignment or removal actions');
    assert.ok(panel.querySelector('[data-action="toggle-move-targets"]')?.closest('[data-role="selection-actions"]'));
    assert.equal(panel.querySelector('[data-role="move-targets"]').hidden, true);
    assert.equal(panel.querySelector('[data-role="selection-actions"]')?.hidden, true,
      'native inline controls are shown only when resources are selected');
    assert.equal(panel.parentElement.dataset.navId, 'organizer',
      'the resource workspace is a native drawer-content child, not a fullscreen workspace');
    await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(panel.querySelector('.tle-quick-count'), null,
      'Stable 0.3.369 does not add a count badge to the resource heading');
    assert.match(organizerStyle, /#tle-organizer-panel\.drawer-content\.openDrawer\s*\{[^}]*gap:\s*8px;/,
      'Organizer drawer uses the requested 8px gap');
    assert.match(organizerStyle, /\.tle-quick-category-row \.tle-quick-tabs\s*\{[^}]*padding:\s*4px;/,
      'category navigation retains 4px padding');
    assert.match(organizerStyle, /\.tle-quick-filter-bar\s*\{[^}]*padding:\s*0 5px;/,
      'group navigation retains 5px horizontal padding');
    assert.equal(panel.querySelector('.tle-quick-tab-count'), null,
      'category navigation never shows counts or unloaded placeholders');
    assert.equal(panel.querySelector('[data-category="themes"]').getAttribute('aria-label'), 'UI 主题');
    assert.match(organizerStyle, /@media \(max-width: 1000px\)[\s\S]*?\.tle-quick-category-row \.tle-quick-tabs\s*\{[^}]*display:\s*grid;[^}]*grid-auto-flow:\s*column;[^}]*overflow-x:\s*auto;/,
      'compact categories use a single horizontal CSS Grid row with horizontal scrolling');
    assert.match(organizerStyle, /@media \(max-width: 700px\)[\s\S]*?\.tle-quick-filter-bar\s*\{[^}]*display:\s*grid;[^}]*grid-auto-flow:\s*column;[^}]*overflow-x:\s*auto;/,
      'mobile groups use a single horizontal CSS Grid row with horizontal scrolling');
    assert.match(organizerStyle, /\.tle-quick-toolbar\s*\{[^}]*display:\s*grid;[^}]*grid-template-areas:\s*"actions search selection";/,
      'resource toolbar uses one compact grid row at every width');
    assert.match(organizerStyle, /\.tle-quick-toolbar > \.tle-organizer-resource-search-row\s*\{[^}]*grid-area:\s*search;/,
      'mobile input occupies the remaining grid column after the controls');
    assert.match(organizerStyle, /\.tle-search-heading-tools \.tle-quick-icon-action\s*\{[^}]*height:\s*28px;/,
      'all three header actions share the same height');
    assert.match(panel.querySelector('[data-role="status"]')?.textContent || '', /\d+ \/ \d+ 项 · 已选 \d+ 项/,
      'resource totals and selection summary stay in the original footer status row');

    const activeThemeRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.querySelector('.tle-quick-item-title')?.textContent === 'Default');
    assert.ok(activeThemeRow, 'the active UI theme remains visible');
    assert.equal(activeThemeRow.querySelector('input')?.disabled, true);
    assert.equal(activeThemeRow.getAttribute('aria-disabled'), 'true');
    assert.match(activeThemeRow.textContent, /正在使用/);
    const unboundThemeScriptAction = activeThemeRow.querySelector('[data-action="edit-theme-scripts"]');
    assert.equal(unboundThemeScriptAction?.querySelector('span')?.textContent, '脚本',
      'the unbound theme action uses the compact script label');
    assert.ok(unboundThemeScriptAction?.querySelector('i.fa-link'),
      'the compact script label retains its link icon');
    assert.equal(panel.querySelector('[data-group-id="theme-wallpaper-bound"] .tle-quick-filter-label').textContent, '已绑定背景');
    assert.deepEqual([...activeThemeRow.querySelectorAll('.tle-binding-status')].map(node => node.textContent), ['脚本', '背景'],
      'the script action and background status share one compact binding row');
    assert.equal(activeThemeRow.querySelectorAll('[data-action="edit-theme-scripts"]').length, 1);
    assert.match(unboundThemeScriptAction.title, /尚未绑定主题脚本/);
    const themePanel = panel.querySelector('[data-role="theme-scripts"]');
    activeThemeRow.querySelector('[data-action="edit-theme-scripts"]').click();
    for (let n = 0; n < 25 && !themePanel.querySelector('[data-theme-script-id="theme-test-script"]'); n++) await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(themePanel.hidden, false);
    assert.equal(panel.querySelector('[data-role="resource-page"]').hidden, true);
    assert.ok(themePanel.querySelector('[data-theme-script-id="theme-test-script"]'));
    themePanel.querySelector('[data-theme-script-id="theme-test-script"]').checked = true;
    themePanel.querySelector('[data-action="save-theme-scripts"]').click();
    for (let n = 0; n < 25 && !themePanel.hidden; n++) await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(themePanel.hidden, true);
    assert.equal(scriptWrites, 1, 'explicitly authorized first binding enables global theme automation and the active theme script');
    assert.equal(globalScripts[0].enabled, true);
    const boundFilter = panel.querySelector('[data-group-id="theme-script-bound"] button');
    assert.equal(boundFilter.querySelector('.tle-quick-filter-count').textContent, '1');
    boundFilter.click();
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 1);
    const boundThemeRow = panel.querySelector('.tle-quick-item');
    assert.equal(boundThemeRow.querySelector('[data-action="edit-theme-scripts"] span')?.textContent, '脚本',
      'bound and unbound themes use the same compact script action label');
    const themeBadges = [...boundThemeRow.querySelectorAll('.tle-quick-item-status')].map(node => node.textContent);
    assert.deepEqual(themeBadges.slice(-2), ['脚本', '背景']);
    const badgeGroup = boundThemeRow.querySelector('.tle-resource-badge-group');
    assert.ok(badgeGroup, 'theme badges share one atomic flex item');
    assert.deepEqual([...badgeGroup.children].filter(node => node.classList.contains('tle-binding-status')).map(node => node.textContent), ['脚本', '背景']);
    assert.ok(badgeGroup.querySelector('.tle-quick-group-tag'));
    assert.equal(badgeGroup.parentElement.querySelector('.tle-quick-item-title').parentElement, badgeGroup.parentElement);
    assert.match(organizerStyle, /\.tle-resource-badge-group\s*\{\s*display:\s*contents;/);
    assert.match(organizerStyle, /\.tle-resource-badge-group\s*\{[^}]*display:\s*flex;[^}]*margin-inline-start:\s*auto;[^}]*flex-wrap:\s*nowrap;[^}]*overflow-x:\s*auto;/, 'the complete capsule group aligns to the trailing edge on either flex line');
    assert.match(organizerStyle, /\.tle-quick-item-title\s*\{[^}]*flex:\s*1 1 max-content;/);
    const scriptBadge = boundThemeRow.querySelector('.tle-quick-group-tag + .tle-binding-status');
    assert.match(scriptBadge.title, /已绑定 1 个脚本 · 自动配套开启/);
    assert.equal(scriptBadge.nextElementSibling.title, '绑定背景：sky-alt.jpg');
    assert.equal(boundThemeRow.querySelectorAll('.tle-binding-status .fa-link').length, 2);
    assert.equal(boundThemeRow.querySelector('[data-action="edit-theme-scripts"] span')?.textContent, '脚本');
    assert.equal(boundThemeRow.querySelectorAll('[data-action="edit-theme-scripts"]').length, 1);
    assert.equal([...boundThemeRow.querySelectorAll('.tle-binding-status')].filter(node => node.textContent.trim() === '脚本').length, 1,
      'the bound script state is not duplicated by a separate read-only badge');
    panel.querySelector('.tle-quick-item [data-action="edit-theme-scripts"]').click();
    for (let n = 0; n < 25 && !themePanel.querySelector('[data-theme-script-id="theme-test-script"]'); n++) await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(themePanel.querySelector('[data-theme-script-id="theme-test-script"]').checked, true);
    themePanel.querySelector('[data-action="toggle-theme-scripts"]').click();
    for (let n = 0; n < 25 && themePanel.querySelector('[data-action="toggle-theme-scripts"]').getAttribute('aria-pressed') !== 'false'; n++) await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(globalScripts[0].enabled, false);
    themePanel.querySelector('[data-action="toggle-theme-scripts"]').click();
    for (let n = 0; n < 25 && themePanel.querySelector('[data-action="toggle-theme-scripts"]').getAttribute('aria-pressed') !== 'true'; n++) await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(globalScripts[0].enabled, true);
    assert.equal(globalScripts[0].content, 'never expose');
    themePanel.querySelector('[data-theme-script-id="theme-test-script"]').checked = false;
    themePanel.querySelector('[data-action="save-theme-scripts"]').click();
    for (let n = 0; n < 25 && !themePanel.hidden; n++) await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(panel.querySelector('[data-group-id="theme-script-bound"] .tle-quick-filter-count').textContent, '0');
    panel.querySelector('[data-role="groups"] button[data-group-id="all"]').click();

    // The content processor is an internal page of the same Organizer workspace.
    const groupTools = panel.querySelector('[data-role="group-tools"]');
    assert.ok(groupTools, 'Organizer must render the group-management toolbar');
    assert.ok(groupTools.parentElement.classList.contains('tle-quick-group-heading'),
      'group-management actions share the group-title row');
    assert.ok(groupTools.querySelector('[data-action="add-group"].tle-quick-icon-action'));
    assert.ok(groupTools.querySelector('[data-action="auto-group"].tle-quick-icon-action'));
    assert.ok(groupTools.querySelector('[data-action="manage-groups"].tle-quick-icon-action'));
    assert.ok(groupTools.querySelector('[data-action="rename-selected-group"].tle-quick-icon-action'));
    assert.ok(groupTools.querySelector('[data-action="delete-selected-groups"].tle-quick-icon-action'));
    assert.deepEqual([...groupTools.querySelectorAll('button')].map(button => button.dataset.action),
      ['add-group', 'auto-group', 'manage-groups', 'rename-selected-group', 'delete-selected-groups'],
      'group toolbar preserves the Stable 0.3.369 button order');
    assert.equal(groupTools.hidden, false, 'group management is visible in the default Themes category');
    assert.equal(panel.querySelector('[data-action="manage-groups"]').hidden, false);
    assert.equal(panel.querySelector('.tle-quick-group-management-hint')?.textContent,
      '勾选 1 个自定义分组后点铅笔重命名；勾选多个后点垃圾桶批量删除。「全部项目」和「未分组」不可操作。',
      'group management hint matches Stable 0.3.369');
    assert.equal(panel.querySelector('.tle-quick-group-selection-count')?.textContent,
      '系统目录视图 · 已勾选 0 个自定义分组',
      'group selection summary matches Stable 0.3.369');
    assert.equal(panel.querySelector('[data-action="delete-selected-groups"]').hidden, true,
      'bulk group actions stay inside the explicit management mode');
    assert.equal(panel.querySelector('[data-action="auto-group"]').hidden, false);
    assert.equal(panel.querySelector('.tle-organizer-group-pane')?.tagName, 'SECTION',
      'the group sidebar retains its section element');
    const worldInfoFilterBar = panel.querySelector('[data-role="world-info-toolbar"]');
    const targetGroupToolbar = panel.querySelector('.tle-quick-toolbar');
    const resourceOperations = panel.querySelector('.tle-quick-operations');
    assert.ok(panel.querySelector('[data-role="transfer-confirm"].tle-quick-import-confirm'));
    assert.ok(panel.querySelector('[data-role="delete-confirm"].tle-quick-delete-confirm'));
    for (const button of panel.querySelectorAll('[data-role="transfer-confirm"] button, [data-role="delete-confirm"] button')) {
      assert.ok(button.classList.contains('menu_button') && button.classList.contains('menu_button_icon'),
        'inline confirmation buttons retain the Stable quickButton skin');
    }
    assert.ok(worldInfoFilterBar && targetGroupToolbar && resourceOperations);
    assert.ok(worldInfoFilterBar.compareDocumentPosition(targetGroupToolbar) & win.Node.DOCUMENT_POSITION_FOLLOWING,
      'World Info filters precede the target-group toolbar as in Stable 0.3.369');
    assert.equal(resourceOperations.querySelector('[data-action="scan-world-info"]')?.parentElement, resourceOperations,
      'the World Info scan action remains inside the resource-operations group');
    assert.equal(resourceOperations.parentElement, targetGroupToolbar,
      'the resource-operations group is nested in the compact toolbar');
    assert.equal(panel.querySelector('[data-role="resource-view-switch"]')?.parentElement, targetGroupToolbar.parentElement.querySelector('.tle-content-heading'),
      'the background list/grid switch is nested in the compact toolbar');
    assert.equal(worldInfoFilterBar.querySelector('[data-action="scan-world-info"]'), null,
      'the filter bar contains only filter controls, not the scan action');
    const resourcePane = panel.querySelector('.tle-organizer-resource-pane');
    const resourcePaneOrder = [...resourcePane.children].map(node =>
      ['tle-organizer-resource-heading', 'tle-worldbook-filter-bar', 'tle-quick-toolbar',
        'tle-quick-import-confirm', 'tle-quick-delete-confirm',
        'tle-quick-list', 'tle-quick-status']
        .find(className => node.classList.contains(className)) || node.dataset.role || node.classList[0]);
    assert.deepEqual(resourcePaneOrder, [
      'tle-content-heading',
      'tle-worldbook-filter-bar',
      'tle-quick-toolbar',
      'theme-rename',
      'move-targets',
      'tle-quick-delete-confirm',
      'tle-quick-import-confirm',
      'tle-quick-list',
      'tle-quick-status',
    ], 'the category bar is outside the workspace and inline selection controls follow the toolbar');
    const initialResourceRow = panel.querySelector('.tle-quick-item');
    assert.equal(initialResourceRow?.tagName, 'DIV',
      'resource entries retain the original div row instead of inheriting checkbox_label centering');
    assert.equal(initialResourceRow?.classList.contains('checkbox_label'), false);
    assert.equal(initialResourceRow?.querySelector('.tle-quick-item-copy')?.tagName, 'DIV',
      'resource title and detail use the original block copy container');
    assert.ok(initialResourceRow?.querySelector('.tle-quick-group-tag'),
      'resource rows expose the original right-side group tag');
    assert.equal(initialResourceRow.querySelector('.tle-quick-group-tag').classList.contains('menu_button'), false,
      'resource group tags remain TLE-owned chips, not Tavern menu buttons');
    assert.match(organizerStyle, /\.tle-quick-manager \.tle-quick-group-tag\s*\{[^}]*max-width:\s*min\(34%, 180px\)/,
      'resource group tags keep their compact right-side geometry');
    assert.equal(initialResourceRow.querySelector('.tle-quick-item-global-badge'), null,
      'global resource status uses the Stable status-badge class');
    const selectionActions = panel.querySelector('[data-role="selection-actions"]');
    panel.querySelector('[data-action="select-visible"]').click();
    assert.equal(selectionActions.hidden, false);
    assert.match(panel.querySelector('[data-role="status"]').textContent, /已选 [1-9]/);
    assert.equal(panel.querySelector('.tle-quick-list').classList.contains('has-selection'), false);
    assert.equal(selectionActions.parentElement, panel.querySelector('.tle-quick-toolbar'));
    const renameThemesButton = selectionActions.querySelector('[data-action="rename-themes"]');
    assert.equal(renameThemesButton.hidden, false);
    renameThemesButton.click();
    const prefix = panel.querySelector('[data-role="theme-prefix"]');
    prefix.value = '【夜】';
    prefix.dispatchEvent(new win.Event('input', { bubbles: true }));
    const editableNames = [...panel.querySelectorAll('[data-role="theme-names"] input')];
    assert.ok(editableNames.length && editableNames.every(input => input.value === '【夜】' + input.defaultValue));
    assert.ok(editableNames.every(input => input.defaultValue !== 'Default'));
    panel.querySelector('[data-action="cancel-theme-names"]').click();
    assert.equal(panel.querySelector('[data-role="theme-rename"]').hidden, true);
    selectionActions.querySelector('[data-action="toggle-move-targets"]').click();
    assert.equal(panel.querySelector('[data-role="move-targets"]').hidden, false);
    selectionActions.querySelector('[data-action="delete"]').click();
    assert.equal(panel.querySelector('[data-role="move-targets"]').hidden, true);
    assert.equal(panel.querySelector('[data-role="delete-confirm"]').hidden, false);
    selectionActions.querySelector('[data-action="toggle-move-targets"]').click();
    assert.equal(panel.querySelector('[data-role="delete-confirm"]').hidden, true);
    assert.equal(panel.querySelector('[data-role="move-targets"]').hidden, false);
    panel.querySelector('[data-action="select-visible"]').click();
    assert.equal(selectionActions.hidden, true);
    assert.equal(panel.querySelector('[data-role="move-targets"]').hidden, true);
    const contentTab = panel.querySelector('[data-page="content"]');
    const syncButton = panel.querySelector('[data-action="import-theme-manager"]');
    panel.querySelector('[data-category="backgrounds"]').click();
    for (let i = 0; i < 20 && ![...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent.includes('sky.jpg')); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.equal(syncButton.hidden, false,
      'theme-group sync remains visible when another resource category is selected');
    contentTab.click();
    for (let i = 0; i < 20 && (!panel.querySelector('.tle-content-controls') || contentTab.disabled); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    const contentPage = panel.querySelector('#tle-v3-organizer-content-page');
    assert.ok(contentPage);
    assert.equal(contentPage.hidden, false);
    assert.equal(panel.querySelector('[data-role="resource-page"]').hidden, true);
    assert.equal(win.document.querySelectorAll('#tle-v3-organizer-content-style').length, 1);
    assert.ok(contentPage.querySelector('.tle-content-scope-select'));
    const organizerResourceStyle = win.document.getElementById('tle-v3-organizer-style')?.textContent || '';
    assert.doesNotMatch(organizerResourceStyle, /#tle-organizer-panel\s+\.tle-organizer-findreplace-page\s*\{/,
      'a higher-specificity flex rule on the page must never override its grid');
    assert.match(organizerResourceStyle, /\[data-role="content-slot"\]:not\(\[hidden\]\)\s*\{[^}]*flex: 1 1 auto/);
    assert.equal(organizerResourceStyle.includes('.tle-organizer-findreplace-page .tle-content-search-row'), false,
      'legacy Find/Replace row rules are removed so the new page layout is not overridden');
    assert.doesNotMatch(organizerResourceStyle, /#tle-organizer-panel\s+\.tle-organizer-findreplace-page\s*\{/,
      'a higher-specificity flex rule on the page must never override its grid');
    assert.match(organizerResourceStyle, /\[data-role="content-slot"\]:not\(\[hidden\]\)\s*\{[^}]*flex: 1 1 auto/);
    assert.equal(organizerResourceStyle.includes('.tle-quick-manager .tle-content-rule-details'), false,
      'legacy rule-panel layout rules are removed from the shared resource stylesheet');
    assert.equal(syncButton.hidden, false,
      'the global theme-group sync action remains visible on the Find/Replace page');

    panel.querySelector('[data-page="resources"]').click();
    assert.equal(contentPage.hidden, true);
    assert.equal(panel.querySelector('[data-role="resource-page"]').hidden, false);
    contentTab.click();
    assert.equal(panel.querySelector('#tle-v3-organizer-content-page'), contentPage);
    assert.equal(win.document.querySelectorAll('#tle-v3-organizer-content-style').length, 1);
    panel.querySelector('[data-page="resources"]').click();

    // The v3 workspace must expose every legacy delete-capable resource category.
    // API/model remains in the shared quick catalog but is intentionally not an Organizer tab.
    for (const [id, label] of [
      ['preset', 'Default'],
      ['reasoning', 'Normal'],
      ['worldInfo', 'Book A'],
      ['character', 'Alice'],
      ['persona', 'Writer'],
    ]) {
      const tab = panel.querySelector('[data-category="' + id + '"]');
      assert.ok(tab, 'missing Organizer category tab: ' + id);
      tab.click();
      for (let i = 0; i < 20 && ![...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent.includes(label)); i++) {
        await new Promise(resolve => win.setTimeout(resolve, 0));
      }
      assert.ok([...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent.includes(label)),
        'category did not load native resource: ' + id);
      assert.equal(panel.querySelector('[data-action="toggle-move-targets"]').hidden, true,
        'move is hidden until a resource is selected: ' + id);
      assert.equal(panel.querySelector('[data-action="delete"]').hidden, true,
        'delete is hidden until a resource is selected: ' + id);
      if (id === 'preset') {
        const defaultRow = [...panel.querySelectorAll('.tle-quick-item')]
          .find(row => row.querySelector('.tle-quick-item-title')?.textContent.includes('Default'));
        assert.equal(defaultRow?.querySelector('.tle-quick-item-title')?.textContent, '官方预设 · Default',
          'resource rows retain the Stable section prefix before the option label');
      }
      if (id === 'worldInfo') {
        assert.equal(panel.querySelector('[data-role="world-info-toolbar"]')
          .querySelectorAll('[data-action="world-filter"]').length, 5,
        'World Info filters render in their own original filter bar');
        assert.ok(panel.querySelector('.tle-quick-operations [data-action="scan-world-info"]'),
          'World Info scanning remains in the resource operations row');
      }
      if (id === 'character' || id === 'persona') {
        const row = [...panel.querySelectorAll('.tle-quick-item')]
          .find(item => item.querySelector('.tle-quick-item-title')?.textContent.includes(label));
        assert.ok(row?.querySelector('.tle-quick-avatar'),
          'character/persona rows must render their native thumbnail: ' + id);
      }
    }
    assert.equal(panel.querySelector('[data-category="api"]'), null,
      'API/model is search-only and must not be shown as a deletable Organizer category.');

    panel.querySelector('[data-category="worldInfo"]').click();
    const worldToolbar = panel.querySelector('[data-role="world-info-toolbar"]');
    for (let i = 0; i < 30 && (worldToolbar.hidden ||
      ![...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent === 'Book A')); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.equal(worldToolbar.hidden, false);
    const worldFilters = [...worldToolbar.querySelectorAll('[data-action="world-filter"]')];
    assert.ok(worldFilters.every(button => button.classList.contains('menu_button') && button.classList.contains('interactable')),
      'World Info filters inherit Tavern native button and focus styles');
    assert.ok(worldFilters.some(button => button.dataset.filter === 'all' && button.getAttribute('aria-pressed') === 'true'),
      'selected World Info filter remains exposed through aria-pressed');
    assert.ok(worldFilters.every(button => !button.classList.contains('active')),
      'World Info filters avoid Tavern active white overlay');
    assert.ok(ORGANIZER_RESOURCE_STYLE.includes('.tle-worldbook-filter[aria-pressed="true"] {'));
    assert.ok(ORGANIZER_RESOURCE_STYLE.includes('border-color: var(--SmartThemeQuoteColor, currentColor);'),
      'selected filter uses the current theme accent instead of a fixed bright fill');
    assert.equal(worldToolbar.querySelector('.tle-worldbook-filter-buttons'), null,
      'World Info filters do not add a rebuilt nested wrapper');
    assert.ok([...worldToolbar.querySelectorAll('[data-action="world-filter"]')]
      .every(button => button.parentElement === worldToolbar),
      'World Info filter buttons are direct children of the Stable filter bar');
    assert.equal(panel.querySelector('[data-action="scan-world-info"]')?.parentElement, resourceOperations,
      'the additional scan action stays in the original resource-operations row, separate from the filter bar');
    assert.equal([...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent === 'Book A'), true);
    const bookAWorldInfoRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.querySelector('.tle-quick-item-title')?.textContent === 'Book A');
    assert.ok(bookAWorldInfoRow?.classList.contains('tle-quick-item-worldbook'),
      'World Info rows retain the Stable 0.3.369 category-specific class');
    panel.querySelector('[data-action="world-filter"][data-filter="unbound"]').click();
    assert.equal([...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent === 'Book C'), false,
      'unknown bindings must not be misclassified while shallow cards remain.');
    const scanButton = panel.querySelector('[data-action="scan-world-info"]');
    assert.equal(scanButton.hidden, false);
    scanButton.click();
    for (let i = 0; i < 30 && !panel.querySelector('[data-action="scan-world-info"]').hidden; i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.equal(context.characters[0].shallow, false);
    assert.equal([...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent === 'Book C'), true,
      'after explicit scan, truly unbound World Info becomes visible.');
    panel.querySelector('[data-action="world-filter"][data-filter="global"]').click();
    assert.deepEqual([...panel.querySelectorAll('.tle-quick-item-title')].map(node => node.textContent), ['Book B']);
    panel.querySelector('[data-action="world-filter"][data-filter="all"]').click();
    const bookARow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.querySelector('.tle-quick-item-title')?.textContent === 'Book A');
    assert.ok(bookARow);
    const bookACheckbox = bookARow.querySelector('input');
    bookACheckbox.checked = true;
    bookACheckbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    panel.querySelector('[data-action="delete"]').click();
    const firstDeleteConfirm = panel.querySelector('[data-role="delete-confirm"]');
    assert.equal(firstDeleteConfirm.hidden, false);
    firstDeleteConfirm.querySelector('[data-action="cancel-delete"]').click();
    assert.equal(firstDeleteConfirm.hidden, true, 'cancel closes the original confirmation without deleting');
    assert.deepEqual(deletedWorldInfo, [], 'cancelling confirmation must not call the native delete API');
    panel.querySelector('[data-action="delete"]').click();
    confirmResourceDeletion(panel);
    for (let i = 0; i < 30 && !panel.querySelector('[data-role="status"]').textContent.includes('删除完成'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.deepEqual(deletedWorldInfo, ['Book A']);
    assert.deepEqual(worldInfo.charLore, []);
    assert.equal(worldInfoSaveCalls, 1);
    assert.equal(worldNames.includes('Book A'), false);

    panel.querySelector('[data-category="backgrounds"]').click();
    for (let i = 0; i < 20 && !panel.querySelector('.tle-quick-item'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    const activeBackground = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('active.jpg'));
    assert.ok(activeBackground);
    assert.equal(activeBackground.querySelector('input').disabled, true);
    const skyRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky.jpg'));
    assert.ok(skyRow);
    assert.equal(activeBackground.querySelector('.tle-binding-status'), null);
    const themeBadge = skyRow.querySelector('.tle-quick-group-tag + .tle-binding-status');
    assert.equal(themeBadge.textContent, '主题');
    assert.equal(themeBadge.title, '绑定主题：Cloudy Sky');
    assert.equal(themeBadge.closest('button, a, [data-action], [tabindex]'), null);
    assert.equal(themeBadge.querySelector('button, a, [data-action], [tabindex]'), null);
    const skyPreview = skyRow.querySelector('.tle-quick-avatar img');
    assert.ok(skyPreview, 'background rows must show a preview from the native verified path.');
    assert.equal(skyPreview.src, 'https://tavern.test/backgrounds/sky.jpg');
    assert.equal(activeBackground.querySelector('.tle-quick-avatar img')?.src,
      'https://tavern.test/backgrounds/active.jpg');

    const themeBoundButton = panel.querySelector('[data-action="select-group"][data-group-id="theme-bound"]');
    assert.ok(themeBoundButton, 'available Theme Manager Lite data exposes a read-only virtual group');
    assert.equal(themeBoundButton.querySelector('.tle-quick-filter-count')?.textContent, '2');
    const themeButtons = [...panel.querySelectorAll('[data-action="select-group"]')];
    const cloudyThemeButton = themeButtons.find(button =>
      button.querySelector('.tle-quick-filter-label')?.textContent === 'Cloudy Sky');
    let dreamyThemeButton = themeButtons.find(button =>
      button.querySelector('.tle-quick-filter-label')?.textContent === 'Dreamy Sweets');
    const missingThemeButton = themeButtons.find(button =>
      button.querySelector('.tle-quick-filter-label')?.textContent === 'Missing Theme');
    assert.ok(cloudyThemeButton && dreamyThemeButton && missingThemeButton);
    assert.equal(cloudyThemeButton.querySelector('.tle-quick-filter-count')?.textContent, '2');
    assert.equal(dreamyThemeButton.querySelector('.tle-quick-filter-count')?.textContent, '1');
    assert.equal(missingThemeButton.querySelector('.tle-quick-filter-count')?.textContent, '0',
      'stale references remain visible as an empty theme filter rather than matching another file');
    assert.equal(themeBoundButton.querySelector('input[type="checkbox"]'), null,
      'the virtual theme group cannot be renamed or deleted as a user-created group');
    cloudyThemeButton.click();
    assert.deepEqual([...panel.querySelectorAll('.tle-quick-item-title')].map(node => node.textContent),
      ['sky.jpg', 'sky-alt.jpg']);
    dreamyThemeButton = [...panel.querySelectorAll('[data-action="select-group"]')].find(button =>
      button.querySelector('.tle-quick-filter-label')?.textContent === 'Dreamy Sweets');
    dreamyThemeButton.click();
    assert.deepEqual([...panel.querySelectorAll('.tle-quick-item-title')].map(node => node.textContent),
      ['sky-alt.jpg'], 'one background can belong to multiple theme filters');
    const missingThemeRow = [...panel.querySelectorAll('[data-action="select-group"]')].find(button =>
      button.querySelector('.tle-quick-filter-label')?.textContent === 'Missing Theme');
    missingThemeRow.click();
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 0);
    panel.querySelector('[data-action="select-group"][data-group-id="theme-bound"]').click();
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 2);

    const originalBackgroundNames = [...backgroundNames];
    backgroundNames.push('sky.jpg');
    panel.querySelector('[data-action="refresh"]').click();
    for (let i = 0; i < 30 && panel.querySelector('[data-action="select-group"][data-group-id="theme-bound"]')?.querySelector('.tle-quick-filter-count')?.textContent !== '1'; i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.equal(panel.querySelector('[data-action="select-group"][data-group-id="theme-bound"]')?.querySelector('.tle-quick-filter-count')?.textContent, '1',
      'only the uniquely matched background remains in the virtual group when another filename is duplicated');
    panel.querySelector('[data-action="select-group"][data-group-id="all"]').click();
    assert.ok([...panel.querySelectorAll('.tle-quick-item')].filter(row =>
      row.querySelector('.tle-quick-item-title')?.textContent === 'sky.jpg')
      .every(row => /主题绑定文件名不唯一/.test(row.textContent) && !row.querySelector('.tle-binding-status')));
    backgroundNames = originalBackgroundNames;
    panel.querySelector('[data-action="refresh"]').click();
    for (let i = 0; i < 30 && panel.querySelector('[data-action="select-group"][data-group-id="theme-bound"]')?.querySelector('.tle-quick-filter-count')?.textContent !== '2'; i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    panel.querySelector('[data-action="select-group"][data-group-id="all"]').click();
    assert.ok(globalVariableReads >= 3, 'theme bindings are read on explicit resource refresh, not by polling');
    assert.equal(globalVariableWrites, 0, 'Organizer never writes to Theme Manager Lite global variables');

    panel.querySelector('[data-action="add-group"]').click();
    panel.querySelector('[data-role="group-name"]').value = '风景';
    panel.querySelector('[data-role="group-keyword"]').value = 'sky';
    panel.querySelector('[data-role="group-icon"]').value = '✦';
    panel.querySelector('[data-action="save-group"]').click();
    const groupData = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    const group = groupData.groupsByModule.backgrounds.find(item => item.name === '风景');
    assert.ok(group);
    assert.equal(group.keyword, 'sky');
    assert.equal(group.icon, '✦');

    const manageGroupsButton = panel.querySelector('[data-action="manage-groups"]');
    assert.ok(manageGroupsButton.querySelector('i.fa-folder-open'));
    manageGroupsButton.click();
    assert.ok(manageGroupsButton.querySelector('i.fa-check'), 'finish management uses the standard Font Awesome check icon');
    assert.equal(manageGroupsButton.title, '完成管理');
    manageGroupsButton.click();
    assert.ok(manageGroupsButton.querySelector('i.fa-folder-open'));
    assert.equal(manageGroupsButton.title, '管理分组');
    manageGroupsButton.click();
    assert.equal(panel.querySelector('[data-role="selected-group-name"]').textContent, '全部项目');
    assert.equal(panel.querySelector('[data-role="selected-group-count"]').textContent,
      '系统目录视图 · 已勾选 0 个自定义分组');
    const renameGroupCheckbox = panel.querySelector('[data-role="groups"] [data-group-select-id="' + group.id + '"]');
    assert.ok(renameGroupCheckbox);
    assert.equal(renameGroupCheckbox.closest('label').hidden, false,
      'group selection checkboxes appear only after entering management mode');
    renameGroupCheckbox.checked = true;
    renameGroupCheckbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    assert.equal(panel.querySelector('[data-role="selected-group-count"]').textContent,
      '系统目录视图 · 已勾选 1 个自定义分组');
    const renameSelectedButton = panel.querySelector('[data-action="rename-selected-group"]');
    assert.equal(renameSelectedButton.disabled, false, 'one selected group enables rename');
    const groupRow = renameGroupCheckbox.closest('.tle-quick-filter-item');
    assert.equal(groupRow?.querySelectorAll('button').length, 1,
      'group rows use the original filter button plus right-side selection checkbox, not inline edit/delete buttons');
    assert.equal(groupRow?.lastElementChild?.classList.contains('tle-quick-filter-select'), true);
    assert.equal(groupRow?.querySelector('button')?.title,
      '查看「风景」；勾选右侧复选框可加入批量删除。');
    assert.equal(groupRow?.querySelector('.tle-quick-filter-count')?.textContent, '0',
      'Stable group-filter rows display a bare numeric count without an added 项 suffix');
    assert.equal(groupRow?.querySelector('button')?.getAttribute('aria-label'), '✦ 风景，0 项');
    assert.equal(renameGroupCheckbox.getAttribute('aria-label'), '选择分组「风景」用于批量删除');
    renameSelectedButton.click();
    assert.equal(panel.querySelector('[data-role="rename-editor"]').hidden, false);
    assert.equal(panel.querySelector('[data-action="confirm-rename"]').disabled, false,
      'opening the rename editor enables its confirmation action');
    assert.ok(panel.querySelector('[data-action="confirm-rename"]').classList.contains('tle-quick-icon-action'));
    assert.equal(panel.querySelector('[data-action="confirm-rename"]').title, '确认改名');
    panel.querySelector('[data-role="rename-group-name"]').value = '风景精选';
    panel.querySelector('[data-action="confirm-rename"]').click();
    const renamedGroupData = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.equal(renamedGroupData.groupsByModule.backgrounds.find(item => item.id === group.id).name, '风景精选');
    manageGroupsButton.click();

    const currentSkyRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky.jpg'));
    const skyCheckbox = currentSkyRow.querySelector('input');
    skyCheckbox.checked = true;
    skyCheckbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    const moveTargets = panel.querySelector('[data-role="move-targets"]');
    const moveButton = panel.querySelector('[data-action="toggle-move-targets"]');
    const beforeMove = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    moveButton.click();
    assert.equal(moveTargets.hidden, false);
    assert.deepEqual(JSON.parse(win.localStorage.getItem('tle.quickGroups.v2')), beforeMove,
      'opening destination choices does not change assignments');
    const destination = moveTargets.querySelector('select');
    assert.ok([...destination.options].some(option => option.value === 'group:' + group.id));
    destination.value = 'group:' + group.id;
    destination.dispatchEvent(new win.Event('change', { bubbles: true }));
    assert.equal(moveTargets.hidden, false, 'the move row retains its result message');
    assert.match(moveTargets.querySelector('[data-role="move-message"]').textContent, /已将 1 项从.*移入/);
    const saved = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.equal(saved.assignments.backgrounds[JSON.stringify(['background', 'sky.jpg'])], group.id);

    panel.querySelector('[data-action="select-visible"]').click();
    assert.ok([...panel.querySelectorAll('.tle-quick-item input')].some(input => input.checked),
      'select-visible selects the currently filtered resource results');
    panel.querySelector('[data-action="select-visible"]').click();
    assert.equal([...panel.querySelectorAll('.tle-quick-item input')].some(input => input.checked), false,
      'clear-selection clears the resource selection');
    const skyRowForUngroup = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky.jpg'));
    const skyCheckboxForUngroup = skyRowForUngroup.querySelector('input');
    skyCheckboxForUngroup.checked = true;
    skyCheckboxForUngroup.dispatchEvent(new win.Event('change', { bubbles: true }));
    moveButton.click();
    destination.value = 'group:';
    destination.dispatchEvent(new win.Event('change', { bubbles: true }));
    const ungrouped = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.equal(Object.hasOwn(ungrouped.assignments.backgrounds, JSON.stringify(['background', 'sky.jpg'])), false,
      'ungroup moves the selected resource back to the ungrouped list without deleting it');
    panel.querySelector('[data-action="auto-group"]').click();
    const autoGrouped = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.equal(autoGrouped.assignments.backgrounds[JSON.stringify(['background', 'sky-alt.jpg'])], group.id,
      'keyword rules should assign new matching resources without overwriting the existing manual assignment.');
    assert.equal(autoGrouped.assignments.backgrounds[JSON.stringify(['background', 'sky.jpg'])], group.id);

    panel.querySelector('[data-action="add-group"]').click();
    panel.querySelector('[data-role="group-name"]').value = '临时分组';
    panel.querySelector('[data-role="group-keyword"]').value = '';
    panel.querySelector('[data-role="group-icon"]').value = '';
    panel.querySelector('[data-action="save-group"]').click();
    const withSecondGroup = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    const secondGroup = withSecondGroup.groupsByModule.backgrounds.find(item => item.name === '临时分组');
    assert.ok(secondGroup);

    // Exercise export -> multi-select group deletion (ungroup only) -> import.
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: blob => { exportedBlobs.push(blob); return 'blob:organizer-group-backup'; },
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: url => { revokedUrls.push(url); },
    });
    Object.defineProperty(win.HTMLAnchorElement.prototype, 'click', {
      configurable: true,
      writable: true,
      value() { downloadedFiles.push({ href: this.href, download: this.download }); },
    });
    panel.querySelector('[data-action="export"]').click();
    assert.equal(exportedBlobs.length, 1,
      'group export should run after sync; status=' + panel.querySelector('[data-role="status"]').textContent +
      '; refreshDisabled=' + String(panel.querySelector('[data-action="refresh"]').disabled));
    assert.deepEqual(downloadedFiles, [{
      href: 'blob:organizer-group-backup',
      download: 'tle-organizer-groups-v2.json',
    }]);
    const exportedBackup = JSON.parse(await exportedBlobs[0].text());
    assert.equal(exportedBackup.type, 'quick-group-backup');
    assert.equal(exportedBackup.groupsByModule.backgrounds.find(item => item.id === group.id).name, '风景精选');
    assert.equal(exportedBackup.assignments.backgrounds[JSON.stringify(['background', 'sky.jpg'])], group.id);
    assert.deepEqual(revokedUrls, ['blob:organizer-group-backup']);

    panel.querySelector('[data-action="manage-groups"]').click();
    for (const id of [group.id, secondGroup.id]) {
      const checkbox = panel.querySelector('[data-role="groups"] [data-group-select-id="' + id + '"]');
      assert.ok(checkbox);
      checkbox.checked = true;
      checkbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
    assert.equal(panel.querySelector('[data-action="delete-selected-groups"]').disabled, false);
    panel.querySelector('[data-action="delete-selected-groups"]').click();
    assert.equal(panel.querySelector('[data-role="group-delete-confirm"]').hidden, false,
      'bulk deletion uses the original inline confirmation panel');
    const groupDeleteMessage = panel.querySelector('[data-role="group-delete-message"]');
    assert.ok(groupDeleteMessage.classList.contains('tle-quick-group-delete-message'));
    assert.match(groupDeleteMessage.textContent, /确认删除 2 个自定义分组/);
    assert.match(groupDeleteMessage.textContent, /不会删除其中的资源；2 项资源将移回「未分组」。/);
    assert.ok(panel.querySelector('[data-action="confirm-delete-groups"]').classList.contains('tle-quick-icon-action'));
    assert.equal(panel.querySelector('[data-action="confirm-delete-groups"]').title, '确认删除所选分组');
    assert.ok(panel.querySelector('[data-action="cancel-delete-groups"]').classList.contains('tle-quick-icon-action'));
    assert.equal(panel.querySelector('[data-action="confirm-delete-groups"]').disabled, false,
      'opening the delete confirmation enables its confirmation action');
    panel.querySelector('[data-action="confirm-delete-groups"]').click();
    const afterGroupDelete = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.deepEqual(afterGroupDelete.groupsByModule.backgrounds, []);
    assert.equal(Object.keys(afterGroupDelete.assignments.backgrounds).length, 0);
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 3,
      'Deleting multiple groups must only ungroup resources; underlying files must remain.');

    const importInput = panel.querySelector('[data-role="import-file"]');
    panel.querySelector('[data-action="import"]').click();
    Object.defineProperty(importInput, 'files', {
      configurable: true,
      value: [{ text: async () => JSON.stringify(exportedBackup) }],
    });
    importInput.dispatchEvent(new win.Event('change', { bubbles: true }));
    const backupConfirm = panel.querySelector('[data-role="transfer-confirm"]');
    for (let i = 0; i < 20 && backupConfirm.hidden; i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.equal(backupConfirm?.hidden, false, 'group backup import uses the original inline transfer confirmation');
    backupConfirm.querySelector('[data-action="confirm-transfer"]').click();
    for (let i = 0; i < 20 && !panel.querySelector('[data-role="status"]').textContent.includes('分组备份已导入'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    const afterGroupImport = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.equal(afterGroupImport.groupsByModule.backgrounds.find(item => item.id === group.id).name, '风景精选');
    assert.equal(afterGroupImport.groupsByModule.backgrounds.find(item => item.id === secondGroup.id).name, '临时分组');
    assert.equal(afterGroupImport.assignments.backgrounds[JSON.stringify(['background', 'sky.jpg'])], group.id);
    assert.equal(afterGroupImport.assignments.backgrounds[JSON.stringify(['background', 'sky-alt.jpg'])], group.id);
    assert.match(panel.querySelector('[data-role="status"]').textContent, /分组备份已导入/);

    // Theme Manager Lite import replaces only the theme grouping slice and
    // never writes to the source script's localStorage keys.
    panel.querySelector('[data-category="themes"]').click();
    for (let i = 0; i < 20 && ![...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent === 'Cloudy'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    panel.querySelector('[data-action="add-group"]').click();
    panel.querySelector('[data-role="group-name"]').value = '旧主题分组';
    panel.querySelector('[data-role="group-keyword"]').value = '';
    panel.querySelector('[data-role="group-icon"]').value = '';
    panel.querySelector('[data-action="save-group"]').click();
    assert.equal(panel.querySelector('[data-action="import-theme-manager"]').hidden, false);
    panel.querySelector('[data-action="import-theme-manager"]').click();
    const themeConfirm = panel.querySelector('[data-role="transfer-confirm"]');
    assert.equal(themeConfirm?.hidden, false, 'Theme Manager import uses the original inline transfer confirmation');
    themeConfirm.querySelector('[data-action="confirm-transfer"]').click();
    for (let i = 0; i < 20 && !panel.querySelector('[data-role="status"]').textContent.includes('已导入'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    const afterThemeImport = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.deepEqual(afterThemeImport.groupsByModule.theme.map(item => item.id),
      ['tm-favorites', 'tm-favorites-lower'],
      'case-distinct source group names must both survive the complete UI import');
    assert.equal(afterThemeImport.assignments.theme[JSON.stringify(['themes', 'Cloudy'])], 'tm-favorites');
    assert.equal(afterThemeImport.assignments.theme[JSON.stringify(['themes', 'Not Installed'])], 'tm-favorites-lower');
    assert.match(panel.querySelector('[data-role="status"]').textContent, /已导入 2 个主题分组/,
      'the UI reports the number of groups successfully synchronized');
    assert.deepEqual(afterThemeImport.groupsByModule.backgrounds.map(item => item.id),
      [group.id, secondGroup.id], 'Theme Manager import must leave background groups untouched.');
    assert.equal(win.localStorage.getItem('__ThemeManagerLite_groups_v2'), JSON.stringify(themeManagerSource),
      'Theme Manager Lite source storage must remain read-only.');

    // The global sync entry must work from Find/Replace after another resource category was selected.
    panel.querySelector('[data-category="backgrounds"]').click();
    for (let i = 0; i < 20 && ![...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent.includes('sky.jpg')); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    contentTab.click();
    assert.equal(contentPage.hidden, false);
    assert.equal(syncButton.hidden, false);
    syncButton.click();
    const syncConfirmFromContent = panel.querySelector('[data-role="transfer-confirm"]');
    for (let i = 0; i < 40 && syncConfirmFromContent.hidden; i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.equal(contentPage.hidden, true,
      'the sync action returns from Find/Replace to the resource workspace');
    assert.equal(panel.querySelector('[data-role="resource-page"]').hidden, false);
    assert.equal(panel.querySelector('[data-category="themes"]')?.getAttribute('aria-pressed'), 'true',
      'the sync action selects UI Themes before reading Theme Manager Lite');
    assert.equal(syncConfirmFromContent.hidden, false,
      'the global sync action reaches the existing guarded import confirmation');
    syncConfirmFromContent.querySelector('[data-action="confirm-transfer"]').click();
    for (let i = 0; i < 30 && !panel.querySelector('[data-role="status"]').textContent.includes('已导入 2 个主题分组'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.match(panel.querySelector('[data-role="status"]').textContent, /已导入 2 个主题分组/);

    panel.querySelector('[data-category="backgrounds"]').click();
    for (let i = 0; i < 20 && !panel.querySelector('.tle-quick-item'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    const backgroundViewSwitch = panel.querySelector('[data-role="resource-view-switch"]');
    const backgroundList = panel.querySelector('[data-role="list"]');
    const listViewButton = backgroundViewSwitch.querySelector('[data-view="list"]');
    const gridViewButton = backgroundViewSwitch.querySelector('[data-view="grid"]');
    assert.equal(backgroundViewSwitch.hidden, false);
    assert.equal(backgroundList.dataset.view, 'list');
    gridViewButton.click();
    assert.equal(backgroundList.dataset.view, 'grid');
    assert.equal(gridViewButton.getAttribute('aria-pressed'), 'true');
    assert.equal(backgroundList.querySelectorAll('.tle-quick-item').length, 3);
    const initialGridImages = [...backgroundList.querySelectorAll('img')];
    assert.equal(initialGridImages.length, 2,
      'the background without a valid preview path uses a placeholder instead of an image request');
    assert.equal(initialGridImages.every(img =>
      img.loading === 'lazy' && img.decoding === 'async' && img.getAttribute('fetchpriority') === 'low'), true,
      'grid thumbnails are lazy-loaded, asynchronously decoded and low priority');
    assert.ok(backgroundList.querySelector('.tle-quick-background-preview.is-fallback'),
      'missing preview paths render a clear placeholder');
    const gridSkyRow = [...backgroundList.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky.jpg'));
    assert.equal(gridSkyRow.querySelectorAll('.tle-quick-item-detail').length, 0,
      'background grid cards omit the redundant background-type description');
    const backgroundActions = gridSkyRow.querySelector('.tle-quick-background-actions');
    assert.ok(backgroundActions, 'background grid cards render one shared action footer');
    assert.equal(backgroundActions.querySelector('.tle-binding-status').textContent, '主题');
    assert.equal(backgroundActions.querySelector('.tle-quick-group-tag')?.parentElement, backgroundActions,
      'the group tag stays inside the shared footer');
    assert.equal(backgroundActions.querySelector('[data-action="rename-background"]')?.parentElement, backgroundActions,
      'the rename icon stays beside the group tag instead of occupying a separate row');
    const gridSkyCheckbox = gridSkyRow.querySelector('input');
    gridSkyCheckbox.checked = true;
    gridSkyCheckbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    listViewButton.click();
    assert.equal(backgroundList.dataset.view, 'list');
    assert.equal([...backgroundList.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky.jpg')).querySelector('input').checked, true,
      'switching to list view preserves the selected resource');
    gridViewButton.click();
    assert.equal(backgroundList.dataset.view, 'grid');
    assert.equal([...backgroundList.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky.jpg')).querySelector('input').checked, true,
      'switching back to grid view preserves the selected resource');
    panel.querySelector('[data-action="select-group"][data-group-id="' + group.id + '"]').click();
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 2);
    panel.querySelector('[data-action="select-group"][data-group-id="all"]').click();
    const skyAltForRename = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky-alt.jpg'));
    assert.ok(skyAltForRename);
    assert.ok(skyAltForRename.querySelector('[data-action="rename-background"]'),
      'inactive background rows expose a single-file rename action');
    const activeBackgroundRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('active.jpg'));
    assert.ok(activeBackgroundRow);
    assert.ok(activeBackgroundRow.querySelector('[data-action="export-background"]'));
    assert.equal(activeBackgroundRow.querySelector('[data-action="rename-background"]'), null,
      'the active global background cannot be renamed');
    skyAltForRename.querySelector('[data-action="rename-background"]').click();
    let backgroundRenameInput = panel.querySelector('[data-role="background-rename-name"]');
    assert.ok(backgroundRenameInput);
    const backgroundEditor = backgroundRenameInput.closest('[data-role="background-rename-editor"]');
    assert.ok(backgroundEditor.classList.contains('tle-quick-background-rename-row'));
    assert.deepEqual([...backgroundEditor.querySelectorAll('button')].map(button => button.dataset.action), ['confirm-background-rename', 'cancel-background-rename']);
    assert.match(organizerStyle, /\.tle-quick-list\[data-view="grid"\] \.tle-quick-background-rename-row\s*\{[^}]*grid-template-columns:\s*max-content max-content minmax\(0, 1fr\)/);
    assert.match(organizerStyle, /\.tle-quick-list\[data-view="grid"\] \.tle-quick-background-rename-row > input\s*\{[^}]*grid-column:\s*1 \/ -1/);
    assert.equal(backgroundRenameInput.value, 'sky-alt',
      'the editor exposes the filename stem and keeps the extension separate');
    const skyAltEditorRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky-alt.jpg'));
    assert.ok(skyAltEditorRow, 'the renamed background row remains visible while editing');
    const renameHints = [...skyAltEditorRow.querySelectorAll('.tle-quick-item-detail')]
      .map(element => element.textContent).join(' ');
    assert.match(renameHints, /扩展名保持为 \.jpg/,
      'the inline editor keeps the original extension visible');
    assert.match(renameHints, /其他聊天的锁定背景/,
      'the inline editor warns that other-chat lock references are not rewritten');
    assert.match(renameHints, /第三方「主题绑定壁纸」/,
      'the inline editor warns that third-party filename bindings need manual updates');
    const confirmCountBeforeCancel = confirmMessages.length;
    backgroundRenameInput.value = 'sky-cancelled';
    panel.querySelector('[data-action="cancel-background-rename"]').click();
    assert.equal(backgroundRenameCalls.length, 0, 'canceling the inline editor must not call the native endpoint');
    assert.ok(backgroundNames.includes('sky-alt.jpg'));
    assert.equal(confirmMessages.length, confirmCountBeforeCancel,
      'canceling the inline editor does not open a blocking confirmation dialog');
    const skyAltRowAgain = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky-alt.jpg'));
    skyAltRowAgain.querySelector('[data-action="rename-background"]').click();
    backgroundRenameInput = panel.querySelector('[data-role="background-rename-name"]');
    backgroundRenameInput.value = 'sky-renamed';
    const confirmCountBeforeSubmit = confirmMessages.length;
    panel.querySelector('[data-action="confirm-background-rename"]').click();
    assert.equal(confirmMessages.length, confirmCountBeforeSubmit,
      'submitting the inline rename editor must not open a second confirmation dialog');
    for (let i = 0; i < 30 && !panel.querySelector('[data-role="status"]').textContent.includes('背景已重命名'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.deepEqual(backgroundRenameCalls, [{ old_bg: 'sky-alt.jpg', new_bg: 'sky-renamed.jpg' }]);
    assert.ok(backgroundNames.includes('sky-renamed.jpg'));
    assert.equal(backgroundNames.includes('sky-alt.jpg'), false);
    const savedGroupsAfterRename = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.equal(savedGroupsAfterRename.assignments.backgrounds[JSON.stringify(['background', 'sky-renamed.jpg'])], group.id,
      'the renamed file inherits its previous TLE group assignment');
    assert.equal(Object.hasOwn(savedGroupsAfterRename.assignments.backgrounds, JSON.stringify(['background', 'sky-alt.jpg'])), false,
      'the old resource key is removed after successful rename');
    assert.equal(backgroundRefreshes, 1, 'the native background picker is refreshed after the rename');

    panel.querySelector('[data-action="select-group"][data-group-id="theme-bound"]').click();
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 1,
      'renaming does not rewrite the third-party global binding; the old filename becomes a stale reference');
    assert.equal(panel.querySelector('.tle-quick-item-title')?.textContent, 'sky.jpg');
    assert.equal(themeWallpaperGlobalVariables.squirrel_theme_bg_bindings['Dreamy Sweets'], 'sky-alt.jpg');
    assert.equal(globalVariableWrites, 0);
    panel.querySelector('[data-action="select-group"][data-group-id="all"]').click();
    const viewportListeners = new Map();
    const visualViewport = {
      height: 620,
      width: 390,
      offsetTop: 0,
      addEventListener(type, listener) { viewportListeners.set(type, listener); },
      removeEventListener(type, listener) {
        if (viewportListeners.get(type) === listener) viewportListeners.delete(type);
      },
    };
    Object.defineProperty(win, 'visualViewport', { configurable: true, value: visualViewport });
    context.POPUP_TYPE = { INPUT: 3 };
    let mobilePopupValue = null;
    const mobilePopupCalls = [];
    context.callGenericPopup = async (content, type, initialValue, options) => {
      const dialog = win.document.createElement('dialog');
      dialog.className = 'popup';
      const body = win.document.createElement('div');
      body.className = 'popup-body';
      const input = win.document.createElement('input');
      input.className = 'popup-input';
      input.value = initialValue;
      body.appendChild(input);
      dialog.appendChild(body);
      win.document.body.appendChild(dialog);
      const popup = { dlg: dialog, mainInput: input };
      options.onOpen?.(popup);
      const topBeforeKeyboard = dialog.style.top;
      visualViewport.height = 260;
      visualViewport.offsetTop = 12;
      viewportListeners.get('resize')?.();
      const topAfterKeyboard = dialog.style.top;
      mobilePopupCalls.push({
        contentText: content.textContent,
        type,
        initialValue,
        options,
        input,
        topBeforeKeyboard,
        topAfterKeyboard,
      });
      options.onClose?.(popup);
      dialog.remove();
      visualViewport.height = 620;
      visualViewport.offsetTop = 0;
      return mobilePopupValue;
    };
    mobileBackgroundRenameMode = true;
    const mobileRenameRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky-renamed.jpg'));
    assert.ok(mobileRenameRow);
    mobilePopupValue = null;
    mobileRenameRow.querySelector('[data-action="rename-background"]').click();
    assert.equal(panel.querySelector('[data-role="background-rename-name"]'), null,
      'mobile background rename must not render the inline editor underneath the system keyboard');
    for (let i = 0; i < 20 && !panel.querySelector('[data-role="status"]').textContent.includes('已取消重命名'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.equal(mobilePopupCalls.length, 1);
    assert.equal(mobilePopupCalls[0].type, context.POPUP_TYPE.INPUT);
    assert.equal(mobilePopupCalls[0].initialValue, 'sky-renamed');
    assert.equal(mobilePopupCalls[0].input.maxLength, 236,
      'the native mobile popup keeps the existing filename length limit after reserving the extension');
    assert.equal(mobilePopupCalls[0].input.getAttribute('aria-label'), '新背景文件名（不含扩展名）');
    assert.match(mobilePopupCalls[0].contentText, /文件扩展名将保持为 \.jpg/);
    assert.match(mobilePopupCalls[0].contentText, /其他聊天的锁定背景/);
    assert.equal(mobilePopupCalls[0].options.okButton, '确认');
    assert.equal(mobilePopupCalls[0].options.cancelButton, '取消');
    assert.ok(Number.parseFloat(mobilePopupCalls[0].topAfterKeyboard) <
      Number.parseFloat(mobilePopupCalls[0].topBeforeKeyboard),
    'the popup repositions inside the reduced visual viewport after the iPhone keyboard opens');
    assert.equal(viewportListeners.size, 0,
      'visual viewport listeners are removed when the native popup closes');
    assert.equal(backgroundRenameCalls.length, 1,
      'canceling the mobile popup must not call the native rename endpoint');
    assert.match(panel.querySelector('[data-role="status"]').textContent, /已取消重命名/);

    mobilePopupValue = 'sky-mobile-renamed';
    const mobileRenameRowAgain = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky-renamed.jpg'));
    mobileRenameRowAgain.querySelector('[data-action="rename-background"]').click();
    for (let i = 0; i < 30 && !panel.querySelector('[data-role="status"]').textContent.includes('背景已重命名'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.deepEqual(backgroundRenameCalls[1], {
      old_bg: 'sky-renamed.jpg',
      new_bg: 'sky-mobile-renamed.jpg',
    });
    assert.ok(backgroundNames.includes('sky-mobile-renamed.jpg'));
    assert.equal(backgroundNames.includes('sky-renamed.jpg'), false);
    assert.equal(backgroundRefreshes, 2,
      'the native background picker refreshes after the mobile popup rename as well');
    const skyForDelete = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('sky.jpg'));
    assert.ok(skyForDelete);
    const selectedBackground = skyForDelete.querySelector('input');
    selectedBackground.checked = true;
    selectedBackground.dispatchEvent(new win.Event('change', { bubbles: true }));
    const resourceSearch = panel.querySelector('[data-role="search"]');
    resourceSearch.value = 'active';
    resourceSearch.dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.equal([...panel.querySelectorAll('.tle-quick-item')]
      .some(row => row.textContent.includes('sky.jpg')), false,
    'The selected background should be hidden by the active search filter.');
    assert.match(panel.querySelector('[data-role="status"]').textContent, /已选 1 项/,
      'The footer summary must retain the selected resource across search filters.');
    assert.equal(panel.querySelector('[data-action="delete"]').disabled, false,
      'A selected resource hidden by search must remain actionable.');
    panel.querySelector('[data-action="delete"]').click();
    confirmResourceDeletion(panel);
    for (let i = 0; i < 20 && !panel.querySelector('[data-role="status"]').textContent.includes('删除完成'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.deepEqual(deletedBackgrounds, ['sky.jpg']);
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 1,
      'the active search filter remains applied after deletion.');
    assert.ok([...panel.querySelectorAll('.tle-quick-item')].some(row => row.textContent.includes('active.jpg')));
    assert.equal([...panel.querySelectorAll('.tle-quick-item')]
      .some(row => row.textContent.includes('sky.jpg')), false);
    resourceSearch.value = '';
    resourceSearch.dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 2,
      'clearing the search must reveal both remaining resources.');
    assert.ok([...panel.querySelectorAll('.tle-quick-item')].some(row => row.textContent.includes('sky-mobile-renamed.jpg')));
    assert.equal(win.location.href, 'https://tavern.test/');

    panel.querySelector('[data-category="chats"]').click();
    for (let i = 0; i < 20 && !panel.querySelector('.tle-quick-item'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    const chatDirectory = panel.querySelector('[data-role="groups"]');
    const allChatFilter = chatDirectory.querySelector('[data-character-id="all"]');
    const aliceChatFilter = chatDirectory.querySelector('[data-character-id="alice.png"]');
    assert.equal(allChatFilter.querySelector('.tle-quick-filter-count').textContent, '3个');
    assert.equal(aliceChatFilter.querySelector('.tle-quick-filter-count').textContent, '3个');
    assert.equal(aliceChatFilter.querySelector('.tle-quick-filter-label').title, 'Alice');
    assert.match(aliceChatFilter.getAttribute('aria-label'), /3个聊天文件/);
    const currentRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('main'));
    const oldRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.querySelector('.tle-quick-item-title')?.textContent === 'old');
    const olderRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.querySelector('.tle-quick-item-title')?.textContent === 'older');
    assert.ok(currentRow);
    assert.ok(oldRow);
    assert.ok(olderRow);
    assert.equal(currentRow.querySelector('input').disabled, true);
    assert.ok(oldRow.querySelector('.tle-quick-chat-excerpt').textContent.includes('last preview old'));
    assert.equal(currentRow.querySelector('[data-action="rename-chat"]'), null);
    assert.ok(oldRow.querySelector('[data-action="rename-chat"]'));
    assert.ok(oldRow.querySelector('[data-action="open-chat"]'));
    oldRow.querySelector('[data-action="preview-chat"]').click();
    const chatPreview = panel.querySelector('[data-role="chat-preview"]');
    for (let i = 0; i < 20 && !chatPreview.querySelector('article'); i++) await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(chatPreview.hidden, false);
    assert.equal(chatPreview.querySelector('[data-action="open-chat"]').hidden, false);
    assert.equal(chatPreview.querySelectorAll('article').length, 10);
    assert.match(chatPreview.textContent, /#10/);
    assert.match(chatPreview.textContent, /<script>literal<\/script>/);
    assert.equal(chatPreview.querySelector('script'), null);
    chatPreview.querySelector('[data-range="first"]').click();
    assert.match(chatPreview.textContent, /#0/);
    chatPreview.querySelector('[data-range="all"]').click();
    chatPreview.querySelector('[data-action="chat-preview-next"]').click();
    assert.match(chatPreview.textContent, /#10/);
    chatPreview.querySelector('[data-action="close-chat-preview"]').click();
    assert.equal(chatPreview.hidden, true);
    assert.equal(chatPreview.querySelectorAll('article').length, 0);
    function selectChatFile(name) {
      const row = [...panel.querySelectorAll('.tle-quick-item')]
        .find(item => item.querySelector('.tle-quick-item-title')?.textContent === name);
      assert.ok(row, 'Expected chat file row: ' + name);
      const checkbox = row.querySelector('input');
      checkbox.checked = true;
      checkbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
    // The workspace re-renders its resource rows after each checkbox change,
    // so query the next row from the fresh DOM rather than retaining a stale node.
    selectChatFile('old');
    selectChatFile('older');
    panel.querySelector('[data-action="delete"]').click();
    confirmResourceDeletion(panel);
    for (let i = 0; i < 20 && !panel.querySelector('[data-role="status"]').textContent.includes('删除完成'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.deepEqual(deletedChats, ['old', 'older']);
    assert.deepEqual(chatNames, ['main']);
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 1,
      'The chat list must refresh after a successful chat-file deletion.');
    assert.match(panel.querySelector('.tle-quick-item').textContent, /main/);
    assert.equal([...panel.querySelectorAll('.tle-quick-item')]
      .some(row => row.textContent.includes('old')), false);
    assert.equal(win.location.href, 'https://tavern.test/');

    // Add additional cards only after chat-file tests: the chat catalog correctly
    // enumerates files for every character currently present in the host context.
    context.characters.push(
      { avatar: 'bob.png', name: 'Bob', chat: 'main', shallow: false,
        tags: ['slow burn'], data: { extensions: { world: '' } } },
      { avatar: 'charlie.png', name: 'Charlie', chat: 'main', shallow: true,
        tags: [], data: { extensions: { world: '' } } },
    );

    // Character-card deletion must use the native API, preserve chats and clear
    // only the confirmed-deleted card's group assignment.
    panel.querySelector('[data-category="character"]').click();
    for (let i = 0; i < 20 && ![...panel.querySelectorAll('.tle-quick-item-title')].some(node => node.textContent === 'Alice'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    const directoryControls = panel.querySelector('[data-role="character-directory-controls"]');
    assert.equal(directoryControls.parentElement.classList.contains('tle-quick-group-heading'), true,
      'desktop directory tabs share the left-pane heading row with its group actions');
    const directoryTabs = [...directoryControls.querySelectorAll('[data-action="character-directory"]')];
    assert.deepEqual(directoryTabs.map(button => button.dataset.source), ['tags', 'custom', 'world']);
    assert.deepEqual(directoryTabs.map(button => button.textContent.trim()), ['标签', '分组', '世界书']);
    assert.equal(directoryTabs[0].getAttribute('aria-pressed'), 'true',
      'native tags remain the initial character view when the host exposes them');
    assert.equal(panel.querySelector('[data-role="character-world-filters"]'), null,
      'world-book filters are not rendered as a separate fixed row beneath the directory');
    const nativeTagRows = panel.querySelector('[data-role="groups"]');
    assert.ok(nativeTagRows.querySelector('[data-action="select-native-tag"][data-group-id="tag-fantasy"]'));
    assert.ok(nativeTagRows.querySelector('[data-action="select-native-tag"][data-group-id="tag-slow"]'));

    directoryControls.querySelector('[data-source="world"]').click();
    const worldRows = panel.querySelector('[data-role="groups"]');
    const worldButtons = [...worldRows.querySelectorAll('[data-action="select-character-world-filter"]')];
    assert.deepEqual(worldButtons.map(button => button.dataset.filter), ['all', 'bound', 'unbound', 'unknown']);
    assert.deepEqual(worldButtons.map(button => button.querySelector('.tle-quick-filter-label')?.textContent),
      ['全部角色', '已绑定', '未绑定', '待核对']);
    const worldCounts = Object.fromEntries(worldButtons
      .map(button => [button.dataset.filter, button.querySelector('.tle-quick-filter-count')?.textContent]));
    assert.deepEqual(worldCounts, { all: '3', bound: '1', unbound: '1', unknown: '1' },
      'world-book view counts use the actual bound, unbound and unknown card states');
    worldRows.querySelector('[data-filter="unbound"]').click();
    assert.deepEqual([...panel.querySelectorAll('.tle-quick-item-title')].map(node => node.textContent), ['Bob'],
      'unbound view shows only cards whose binding state is verified unbound');
    worldRows.querySelector('[data-filter="unknown"]').click();
    assert.deepEqual([...panel.querySelectorAll('.tle-quick-item-title')].map(node => node.textContent), ['Charlie'],
      'unknown cards remain separate instead of being misclassified as unbound');
    worldRows.querySelector('[data-filter="bound"]').click();
    assert.deepEqual([...panel.querySelectorAll('.tle-quick-item-title')].map(node => node.textContent), ['Alice']);
    worldRows.querySelector('[data-filter="all"]').click();
    directoryControls.querySelector('[data-source="custom"]').click();
    panel.querySelector('[data-action="add-group"]').click();
    panel.querySelector('[data-role="group-name"]').value = '角色收藏';
    panel.querySelector('[data-role="group-keyword"]').value = 'alice';
    panel.querySelector('[data-role="group-icon"]').value = '✦';
    panel.querySelector('[data-action="save-group"]').click();
    const characterGroups = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    const characterGroup = characterGroups.groupsByModule.character.find(item => item.name === '角色收藏');
    assert.ok(characterGroup);
    const characterRow = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.querySelector('.tle-quick-item-title')?.textContent === 'Alice');
    assert.ok(characterRow);
    const characterCheckbox = characterRow.querySelector('input');
    characterCheckbox.checked = true;
    characterCheckbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    panel.querySelector('[data-action="toggle-move-targets"]').click();
    const characterDestination = panel.querySelector('[data-role="move-destination"]');
    characterDestination.value = 'group:' + characterGroup.id;
    characterDestination.dispatchEvent(new win.Event('change', { bubbles: true }));
    const assignedCharacter = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.equal(assignedCharacter.assignments.character['alice.png'], characterGroup.id);
    panel.querySelector('[data-action="delete"]').click();
    confirmResourceDeletion(panel);
    for (let i = 0; i < 20 && !panel.querySelector('[data-role="status"]').textContent.includes('删除完成'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.deepEqual(deletedCharacterCalls, [{
      avatars: ['alice.png'], options: { deleteChats: false },
    }]);
    const afterCharacterDelete = JSON.parse(win.localStorage.getItem('tle.quickGroups.v2'));
    assert.equal(Object.hasOwn(afterCharacterDelete.assignments.character, 'alice.png'), false);
    assert.equal([...panel.querySelectorAll('.tle-quick-item')]
      .some(row => row.querySelector('.tle-quick-item-title')?.textContent === 'Alice'), false);
    assert.equal(win.location.href, 'https://tavern.test/');
    // Empty and large background catalogs keep the same grid view and lazy image policy.
    panel.querySelector('[data-category="backgrounds"]').click();
    backgroundNames = [];
    panel.querySelector('[data-action="refresh"]').click();
    for (let i = 0; i < 30 && !panel.querySelector('.tle-quick-empty'); i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.ok(panel.querySelector('.tle-quick-empty'));
    assert.equal(panel.querySelector('[data-role="list"]').dataset.view, 'grid');
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 0);

    backgroundNames = Array.from({ length: 64 }, (_, index) => 'wallpaper-' + String(index + 1).padStart(2, '0') + '.jpg');
    panel.querySelector('[data-action="refresh"]').click();
    for (let i = 0; i < 60 && panel.querySelectorAll('.tle-quick-item').length !== 64; i++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    const largeGrid = panel.querySelector('[data-role="list"]');
    assert.equal(largeGrid.querySelectorAll('.tle-quick-item').length, 64);
    assert.equal(largeGrid.querySelectorAll('img').length, 64);
    assert.equal([...largeGrid.querySelectorAll('img')].every(img =>
      img.loading === 'lazy' && img.decoding === 'async' && img.getAttribute('fetchpriority') === 'low'), true,
      'large background grids never mark all original images eager or high priority');
    const organizerApi = core.getModuleAPI('organizer');
    assert.ok(organizerApi);
    assert.equal(organizerApi.isOpen, true);
    assert.equal(surfaces.getState().ownerId, 'organizer');
    for (let cycle = 0; cycle < 3; cycle++) {
      navigation.activate('organizer');
      assert.equal(panel.hidden, true, 'Organizer closes on navigation activation ' + (cycle + 1));
      assert.equal(organizerApi.isOpen, false);
      assert.equal(surfaces.getState().ownerId, null, 'Organizer releases its lease after closing');
      navigation.activate('organizer');
      assert.equal(panel.hidden, false, 'Organizer reopens on navigation activation ' + (cycle + 1));
      assert.equal(organizerApi.isOpen, true);
      assert.equal(surfaces.getState().ownerId, 'organizer');
      assert.equal(panel.querySelector('[data-role="group-tools"]').hidden, false,
        'group operations remain visible after each reopen');
    }
    // Tavern can close its native drawer by changing classes without calling the module API.
    panel.classList.remove('openDrawer');
    panel.classList.add('closedDrawer');
    await Promise.resolve();
    assert.equal(surfaces.getState().ownerId, null, 'native closure releases Organizer lease');
    assert.equal(panel.hidden, true);
    const actualToggle = win.document.querySelector('#tle-organizer-entry > .drawer-toggle');
    assert.ok(actualToggle);
    actualToggle.click();
    assert.equal(panel.hidden, false, 'one real navigation click reopens Organizer');
    panel.style.display = 'none';
    await Promise.resolve();
    assert.equal(surfaces.getState().ownerId, null);
    actualToggle.click();
    assert.equal(panel.style.display, '');
    assert.equal(panel.hidden, false);
  } finally {
    if (urlCreateDescriptor) Object.defineProperty(URL, 'createObjectURL', urlCreateDescriptor);
    else delete URL.createObjectURL;
    if (urlRevokeDescriptor) Object.defineProperty(URL, 'revokeObjectURL', urlRevokeDescriptor);
    else delete URL.revokeObjectURL;
    if (anchorClickDescriptor) Object.defineProperty(win.HTMLAnchorElement.prototype, 'click', anchorClickDescriptor);
    else delete win.HTMLAnchorElement.prototype.click;
    await core.destroy();
    dom.window.close();
  }
});
