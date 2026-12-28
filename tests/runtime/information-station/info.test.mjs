import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createNavigationModule } from '../../../runtime/features/navigation/index.js';
import { createInformationStationModule } from '../../../runtime/features/information-station/index.js';

test('Information Station restores its built-in providers, visibility and native panel jumps', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div>
    <div id="top-settings-holder">
      <div class="drawer">
        <button class="drawer-toggle" title="预设"></button>
        <div class="drawer-content" id="left-nav-panel"></div>
      </div>
    </div>
    <select id="settings_preset_openai"><option value="sweets" selected>Dreamy Sweets</option></select>
    <select id="themes"><option value="cloudy" selected>Cloudy Sky</option></select>
    <div id="rm_api_block">
      <select id="connection_profiles"><option value="profile-a" selected>Profile Alpha</option></select>
      <select id="chat_completion_source"><option value="openai" selected>OpenAI</option></select>
      <label>Model <select id="model_openai"><option value="gpt-4.1" selected>GPT-4.1</option></select></label>
    </div>
    <div id="WorldInfo">
      <select id="world_info" multiple><option value="">Placeholder</option><option value="0" selected>Global Book</option><option value="1" selected>Second Global</option><option value="2">Alice World</option></select>
      <select id="world_editor_select"><option value="2" selected>Alice World</option></select>
    </div>
    <input id="stream_toggle" type="checkbox" checked>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  win.localStorage.setItem('tle.sidebarInfo.v1', JSON.stringify({
    preset: { visible: false, jump: true, quick: true },
    api: { visible: true, jump: true, quick: false },
    reasoning: { visible: true, jump: false, quick: true },
    characterWorldBook: { visible: true, jump: true, quick: true },
  }));
  win.localStorage.setItem('tle.quickGroups.v2', JSON.stringify({
    schema: 2,
    groupsByModule: {
      preset: [{ id: 'desserts', name: '甜点', keyword: '', icon: '🍓', collapsed: false }],
    },
    assignments: {
      preset: { [JSON.stringify(['settings_preset_openai', 'cloudy'])]: 'desserts' },
    },
  }));
  const presetSelect = win.document.getElementById('settings_preset_openai');
  presetSelect.innerHTML = '<option value="sweets" selected>Dreamy Sweets</option><option value="cloudy">Cloudy Sky</option>';
  const modelSelect = win.document.getElementById('model_openai');
  let modelRectReads = 0;
  let modelClientRectReads = 0;
  modelSelect.getBoundingClientRect = () => {
    modelRectReads++;
    return { x: 0, y: 0, left: 0, top: 0, right: 120, bottom: 24, width: 120, height: 24 };
  };
  modelSelect.getClientRects = () => {
    modelClientRectReads++;
    return [{ width: 120, height: 24 }];
  };
  let presetRectReads = 0;
  presetSelect.getBoundingClientRect = () => {
    presetRectReads++;
    return { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  };
  let presetChanges = 0;
  presetSelect.addEventListener('change', () => presetChanges++);
  const drawer = win.document.querySelector('.drawer');
  const drawerPanel = win.document.getElementById('left-nav-panel');
  drawer.querySelector('.drawer-toggle').addEventListener('click', () => {
    drawerPanel.classList.toggle('openDrawer');
  });
  let streamSaves = 0;
  let nativeStreamChanges = 0;
  const nativeStreamControl = win.document.getElementById('stream_toggle');
  nativeStreamControl.addEventListener('change', () => { nativeStreamChanges++; });
  const tavernContext = {
    name1: 'User',
    characterId: 0,
    groupId: null,
    characters: [{
      avatar: 'alice.png',
      name: 'Alice',
      tags: ['comfort', 'gentle', 'sweet'],
      data: { extensions: { world: 'Alice World' } },
    }, {
      avatar: 'bob.png',
      name: 'Bob',
      tags: ['curious'],
      data: { extensions: { world: 'Bob World' } },
    }],
    groups: [],
    powerUserSettings: { theme: 'Cloudy Sky' },
    chatCompletionSettings: { stream_openai: true },
    saveSettingsDebounced: async () => { streamSaves++; return true; },
  };
  win.SillyTavern = { getContext: () => tavernContext };
  const hostAdapter = {
    hostWindow: win,
    hostDocument: win.document,
    getContext: () => win.SillyTavern.getContext(),
    getRequestHeaders: () => ({}),
    getThumbnailUrl: (type, file) => 'thumb://' + type + '/' + file,
    subscribe() { return () => {}; },
  };
  let informationContextReads = 0;
  const originalGetContext = hostAdapter.getContext;
  hostAdapter.getContext = () => {
    if ((new Error().stack || '').includes('createInformationContext')) informationContextReads++;
    return originalGetContext();
  };
  // Host Service binds getComputedStyle at construction, so install the
  // measurement wrapper before creating Core.
  const sharedModelWrapper = modelSelect.parentElement;
  const originalGetComputedStyle = win.getComputedStyle;
  let sharedWrapperStyleReads = 0;
  win.getComputedStyle = function (element, ...args) {
    if (element === sharedModelWrapper) sharedWrapperStyleReads++;
    return originalGetComputedStyle.call(this, element, ...args);
  };
  const core = createTLECoreRuntime({
    hostWindow: win,
    hostDocument: win.document,
    hostAdapter,
    version: '0.3.410',
  });
  let navigation;
  let surfaces;
  let infoRegistry;
  core.register({
    id: 'navigation', version: '1.0.25', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'service:resource-catalog', 'service:quick-ui', 'settings:read', 'settings:write'],
    init(context) {
      navigation = context.services.get('ui-navigation');
      surfaces = context.services.get('ui-surface');
      return createNavigationModule(context);
    },
  });
  core.register({
    id: 'information-station', version: '1.0.22', apiVersion: 3, enabledByDefault: true,
    permissions: [
      'service:host', 'service:ui-info', 'service:ui-navigation',
      'service:ui-router', 'service:native-navigation', 'service:ui-surface',
      'service:resource-catalog', 'service:quick-ui', 'settings:read', 'settings:write',
    ],
    init(context) { infoRegistry = context.services.get('ui-info'); return createInformationStationModule(context); },
  });

  try {
    const results = await core.startAll();
    assert.equal(results.every(result => result.status === 'fulfilled'), true, JSON.stringify(results));
    const station = win.document.querySelector('.tle-sidebar-info');
    assert.ok(station);
    const streamingModeRow = station.querySelector('[data-info-id="streaming-mode"]');
    assert.ok(streamingModeRow, 'the independent streaming-mode row is created before provider rows');
    assert.equal(station.firstElementChild.className, 'tle-info-heading');
    assert.equal(station.firstElementChild.textContent, '当前状态');
    assert.equal(station.firstElementChild.nextElementSibling, streamingModeRow);
    assert.equal(streamingModeRow.nextElementSibling, station.querySelector('.tle-info-list'));
    const stationStyle = win.document.getElementById('tle-information-station-style')?.textContent || '';
    const navigationStyle = win.document.getElementById('tle-v3-navigation-style')?.textContent || '';
    assert.match(stationStyle, /\.tle-info-item\s*\{[^}]*grid-template-columns:\s*max-content minmax\(0, 1fr\)/);
    const titleRule = stationStyle.match(/\.tle-info-title\s*\{([^}]*)\}/)?.[1] || '';
    const valueRule = stationStyle.match(/\.tle-info-value\s*\{([^}]*)\}/)?.[1] || '';
    assert.doesNotMatch(titleRule, /max-width|text-overflow|\bflex\s*:/);
    assert.doesNotMatch(valueRule, /\bflex\s*:/);
    assert.match(valueRule, /min-width:\s*0;[\s\S]*text-overflow:\s*ellipsis;/);
    const streamStateRule = stationStyle.match(/#top-settings-holder > \.tle-sidebar-info button\.tle-info-stream-state\s*\{([^}]*)\}/)?.[1] || '';
    const activeStreamStateRule = stationStyle.match(/#top-settings-holder > \.tle-sidebar-info button\.tle-info-stream-state\.is-streaming\s*\{([^}]*)\}/)?.[1] || '';
    assert.match(streamStateRule, /font-size:\s*0\.8em;/);
    assert.match(streamStateRule, /justify-self:\s*end;/);
    assert.match(streamStateRule, /border:\s*0 !important;/);
    assert.match(streamStateRule, /background:\s*transparent !important;/);
    assert.match(activeStreamStateRule, /color:\s*var\(--SmartThemeQuoteColor/);
    assert.doesNotMatch(activeStreamStateRule, /border-color|background:/);
    assert.doesNotMatch(stationStyle, /tle-info-stream-dot/);
    assert.doesNotMatch(stationStyle, /tle-v3-info-stream-toggle/,
      'the Information Station no longer renders a streaming checkbox.');
    assert.doesNotMatch(stationStyle, /tle-v3-info-quick-/,
      'Information Station must use the original Quick UI content classes rather than a second popup skin');
    for (const selector of [
      'body[data-tle-compat-layer-repair]',
      'data-tle-compat-nav-repair',
      'data-tle-compat-nav-text',
      'body[data-tle-compat-structure-repair="true"]',
      'body[data-tle-compat-panel-bg]',
    ]) assert.ok(navigationStyle.includes(selector), 'Stable navigation compatibility selector missing: ' + selector);
    assert.match(stationStyle, /#top-settings-holder > \.tle-sidebar-info\s*\{[\s\S]*?gap:\s*2px;[\s\S]*?max-height:\s*none;[\s\S]*?margin:\s*2px 0 0;[\s\S]*?padding:\s*2px 0 0;/,
      'the original station container geometry is preserved');
    assert.match(stationStyle, /#top-settings-holder > \.tle-sidebar-info \.tle-info-item\s*\{[\s\S]*?grid-template-columns:\s*max-content minmax\(0, 1fr\);[\s\S]*?gap:\s*6px;[\s\S]*?padding:\s*5px 2px;/,
      'information rows retain spacing while allocating a natural title width');
    assert.match(stationStyle, /#top-settings-holder > \.tle-sidebar-info \.tle-info-title\s*\{[\s\S]*?font-size:\s*\.80em;/,
      'information title typography is preserved');
    assert.match(stationStyle, /#top-settings-holder > \.tle-sidebar-info \.tle-info-heading\s*\{[\s\S]*?padding:\s*2px 2px 8px;/,
      'information heading maintains visible separation from the first row');
    assert.match(stationStyle, /#top-settings-holder > \.tle-sidebar-info \.tle-info-value\s*\{[\s\S]*?font-size:\s*\.95em;/,
      'the original information value typography is preserved');
    assert.match(stationStyle, /#top-settings-holder > \.tle-sidebar-info \.tle-info-value-action\s*\{[\s\S]*?text-align:\s*right;/,
      'the status value is right-aligned in its independent click target');
    assert.match(stationStyle, /\.tle-info-title-action:enabled:hover[\s\S]*?text-decoration:\s*underline;/,
      'independent click targets have a subtle hover affordance');
    assert.doesNotMatch(stationStyle, /\.tle-info-streaming-mode\s*\{/,
      'the independent streaming row inherits the same two-column layout as all status rows.');

    assert.ok(station.classList.contains('tle-sidebar-info'));
    const holder = win.document.getElementById('top-settings-holder');
    const nativeDrawers = [...holder.querySelectorAll(':scope > .drawer:not([data-tle-owner="navigation"])')];
    const engineHubEntry = holder.querySelector(':scope > #tle-nav-entry[data-nav-id="engine-hub"]');
    assert.ok(nativeDrawers.length > 0, 'the host native Drawer remains a direct navigation sibling');
    assert.ok(engineHubEntry, 'Engine Hub remains a direct navigation sibling');
    assert.equal(holder.querySelector(':scope > .tle-v3-nav-items'), null,
      'the original rail does not depend on a synthetic navigation wrapper');
    const children = [...holder.children];
    assert.ok(children.indexOf(nativeDrawers.at(-1)) < children.indexOf(station));
    assert.equal(children.indexOf(engineHubEntry), children.indexOf(station) + 1,
      'Information Station remains between native drawers and the Engine Hub entry');
    assert.equal(station.hidden, true, 'the station is hidden outside Information mode');

    navigation.setMode('info');
    assert.equal(station.hidden, false);
    assert.equal(station.querySelector('[data-info-id="api"] .tle-info-value').textContent, 'GPT-4.1',
      'Current API quick-switch summary shows only the selected model, never profile or API source');
    assert.ok(station.querySelector('.tle-info-list .tle-info-item'),
      'provider rows are rendered when Information Station becomes visible');
    const titles = [...station.querySelector('.tle-info-list').querySelectorAll('.tle-info-title')].map(node => node.textContent);
    assert.deepEqual(titles, [
      '推理格式',
      '模型',
      '全局世界书',
      'UI 主题',
      '角色',
      '角色世界书',
    ], 'legacy per-provider visibility is restored and User Persona remains outside the station');
    const informationApi = core.getModuleAPI('information-station');
    assert.ok(informationApi);
    assert.equal(modelRectReads, 0,
      'a unique native model selector must not force synchronous layout during Information Station snapshots');
    assert.equal(modelClientRectReads, 0,
      'a unique native model selector must not query client rects just to rank itself');
    const contextReadsAfterFirstRender = informationContextReads;
    navigation.setMode('icons');
    navigation.setMode('info');
    assert.equal(informationContextReads, contextReadsAfterFirstRender,
      'navigation-only re-renders reuse the cached minimal Information Station context');
    informationApi.refresh();
    assert.equal(informationContextReads, contextReadsAfterFirstRender + 1,
      'an explicit Information Station refresh invalidates and rebuilds the minimal context once');
    assert.equal(modelRectReads, 0,
      'repeated snapshots of a unique native model selector remain geometry-free');
    // A targeted information invalidation must not re-read unrelated context.
    const readsBeforeTargeted = informationContextReads;
    infoRegistry.invalidate('api');
    informationApi.refresh(); // explicit full refresh consumes the pending frame
    const readsAfterExplicit = informationContextReads;
    assert.equal(readsAfterExplicit, readsBeforeTargeted + 1);
    await new Promise(resolve => win.requestAnimationFrame(resolve));
    assert.equal(informationContextReads, readsAfterExplicit,
      'the pending frame must not repeat a synchronous explicit refresh');
    infoRegistry.invalidate('api');
    await new Promise(resolve => win.requestAnimationFrame(resolve));
    assert.equal(informationContextReads, readsAfterExplicit,
      'API-only invalidation must not rebuild the unrelated character context');
    assert.equal(station.querySelector('[data-info-id="api"] .tle-info-value').textContent, 'GPT-4.1');
    const apiPanel = win.document.getElementById('rm_api_block');
    const duplicateModel = win.document.createElement('select');
    duplicateModel.id = 'model_alternate';
    duplicateModel.innerHTML = '<option value="gpt-4o" selected>GPT-4o</option>';
    duplicateModel.getClientRects = () => [];
    duplicateModel.getBoundingClientRect = () => ({
      x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 24, width: 0, height: 24,
    });
    // Both model selectors share a native wrapper. Its computed style should
    // be read once per snapshot, without caching across changes in visibility.
    sharedModelWrapper.appendChild(duplicateModel);
    sharedWrapperStyleReads = 0;
    informationApi.refresh();
    assert.equal(sharedWrapperStyleReads, 1,
      'shared native model ancestors are evaluated only once per snapshot');
    sharedWrapperStyleReads = 0;
    informationApi.refresh();
    assert.equal(sharedWrapperStyleReads, 1,
      'native model ancestor visibility is re-evaluated on the next snapshot');
    assert.ok(modelRectReads > 0 && modelClientRectReads > 0,
      'ambiguous native model selectors retain visibility ranking when multiple controls exist');
    assert.equal(station.querySelector('[data-info-id="api"] .tle-info-value').textContent, 'GPT-4.1',
      'visibility ranking continues to prefer the visible native model control');
    duplicateModel.remove();
    informationApi.refresh();
    // Native global selection is independent of the editor and role binding.
    const globalRow = station.querySelector('[data-info-id="world-info"]');
    const currentGlobals = () => globalRow.querySelector('.tle-info-value').textContent;
    const globalSelect = win.document.getElementById('world_info');
    assert.equal(currentGlobals(), 'Global Book、Second Global');
    assert.equal(station.querySelector('[data-info-id="character-world-book"] .tle-info-value').textContent, 'Alice World');
    const globalEditor = win.document.getElementById('world_editor_select');
    for (const option of globalSelect.options) option.selected = false;
    globalSelect.dispatchEvent(new win.Event('change', { bubbles: true }));
    await new Promise(resolve => win.requestAnimationFrame(resolve));
    assert.equal(currentGlobals(), '未启用', 'an open role-book editor cannot become a global book');
    globalEditor.dispatchEvent(new win.Event('change', { bubbles: true }));
    await new Promise(resolve => win.requestAnimationFrame(resolve));
    assert.equal(currentGlobals(), '未启用');
    globalSelect.remove();
    informationApi.refresh();
    assert.equal(currentGlobals(), '未读取全局世界书', 'a missing native control is not an empty selection or editor fallback');
    globalEditor.before(globalSelect);
    globalSelect.options[1].selected = true;
    globalSelect.options[2].selected = true;
    informationApi.refresh();
    assert.equal(currentGlobals(), 'Global Book、Second Global');
    globalRow.querySelector('.tle-info-value-action').click();
    await new Promise(resolve => win.setTimeout(resolve, 0));
    const globalPicker = win.document.querySelector('[data-tle-quick-panel="information.quick.world-info"]');
    assert.ok(globalPicker);
    const globalChoice = name => [...globalPicker.querySelectorAll('[data-quick-key]')]
      .find(button => button.dataset.quickKey === JSON.stringify(['world_info', name]));
    assert.equal(globalChoice('Global Book').getAttribute('aria-pressed'), 'true');
    assert.equal(globalChoice('Second Global').getAttribute('aria-pressed'), 'true');
    assert.equal(globalChoice('Alice World').getAttribute('aria-pressed'), 'false');
    assert.equal(globalChoice('Placeholder'), undefined);
    globalChoice('Global Book').click();
    await new Promise(resolve => win.setTimeout(resolve, 0));
    await new Promise(resolve => win.requestAnimationFrame(resolve));
    globalPicker.querySelector('.tle-quick-close').click();
    await new Promise(resolve => win.requestAnimationFrame(resolve));
    assert.equal(currentGlobals(), 'Second Global', 'quick-switch preserves the other global selections');
    assert.equal(globalEditor.value, '2');
    assert.equal(station.querySelector('[data-info-id="character-world-book"] .tle-info-value').textContent, 'Alice World');
    assert.equal(informationApi.providerControls.version, 1);
    const scheme = informationApi.providerControls.items.find(item => item.id === 'preset-scheme');
    assert.deepEqual(scheme, { id: 'preset-scheme', label: '预设方案', quick: false, jump: true });
    assert.equal(informationApi.getSettings().preset.visible, false);
    assert.equal(streamingModeRow.hidden, false,
      'the streaming mode remains the first Information Station row even when Current Preset is hidden');
    const streamingModeButton = streamingModeRow.querySelector('.tle-info-stream-state');
    assert.ok(streamingModeButton);
    assert.equal(streamingModeRow.querySelector('.tle-info-title').textContent, '流式传输');
    assert.equal(streamingModeButton.querySelector('.tle-info-stream-state-label').textContent, '流式');
    assert.equal(streamingModeButton.getAttribute('aria-label'), '当前传输模式 流式，点击切换为非流式');
    assert.equal(streamingModeButton.querySelector('.tle-info-stream-dot'), null);
    assert.equal(streamingModeButton.getAttribute('aria-pressed'), 'true');
    assert.equal(streamingModeButton.disabled, false);
    streamingModeButton.click();
    assert.equal(tavernContext.chatCompletionSettings.stream_openai, false);
    assert.equal(nativeStreamControl.checked, false);
    assert.equal(nativeStreamChanges, 1);
    assert.equal(streamingModeButton.querySelector('.tle-info-stream-state-label').textContent, '非流式');
    assert.equal(streamingModeButton.getAttribute('aria-label'), '当前传输模式 非流式，点击切换为流式');
    assert.equal(streamingModeButton.querySelector('.tle-info-stream-dot'), null);
    assert.equal(streamingModeButton.getAttribute('aria-pressed'), 'false');
    streamingModeButton.click();
    assert.equal(tavernContext.chatCompletionSettings.stream_openai, true);
    assert.equal(nativeStreamControl.checked, true);
    assert.equal(nativeStreamChanges, 2);
    assert.equal(streamingModeButton.querySelector('.tle-info-stream-state-label').textContent, '流式');
    assert.equal(informationApi.getSettings().api.quick, false);
    assert.equal(informationApi.getSettings()['character-world-book'].quick, false,
      'Character World Book never supports quick switching');
    assert.equal(informationApi.setProviderSetting('character-world-book', 'quick', true), false,
      'the unsupported quick-switch option cannot be enabled through the API');
    assert.equal(station.querySelector('[data-info-id="api"] .tle-info-title-action').disabled, false);
    assert.equal(station.querySelector('[data-info-id="reasoning"] .tle-info-title-action').disabled, true);
    assert.equal(station.querySelector('[data-info-id="reasoning"] .tle-info-value-action').getAttribute('aria-haspopup'), 'dialog');
    assert.equal(station.querySelector('[data-info-id="character-world-book"] .tle-info-title-action').disabled, false);

    assert.equal(informationApi.setProviderSetting('character', 'quick', true), true);
    station.querySelector('[data-info-id="character"] .tle-info-value-action').click();
    await new Promise(resolve => win.setTimeout(resolve, 0));
    const characterPicker = win.document.querySelector('[data-tle-quick-panel="information.quick.character"]');
    assert.ok(characterPicker, 'the Character quick switch opens its own picker');
    const quickUIStyle = win.document.getElementById('tle-v3-quick-ui-style')?.textContent || '';
    assert.ok(quickUIStyle, 'Quick UI styles are mounted with the first picker');
    assert.match(quickUIStyle, /\.tle-quick-option\s*\{[\s\S]*?display:\s*flex\s*!important;/,
      'quick-switch choices retain the Stable 0.3.369 TLE-owned row presentation');
    assert.match(quickUIStyle, /#tle-quick-picker > \.tle-quick-picker-surface\s*\{[\s\S]*?width:\s*min\(560px, calc\(100vw - 32px\)\);[\s\S]*?height:\s*min\(680px, 70dvh\);[\s\S]*?padding:\s*14px;[\s\S]*?gap:\s*10px;/,
      'quick-switch popup retains the Stable 0.3.369 centered panel dimensions and spacing');
    assert.match(quickUIStyle, /\.tle-quick-picker-surface \.tle-quick-heading\s*\{[\s\S]*?justify-content:\s*space-between;/,
      'quick-switch popup restores the Stable heading alignment');
    assert.match(quickUIStyle, /\.tle-quick-picker-surface \.tle-quick-close\s*\{[\s\S]*?width:\s*34px;[\s\S]*?height:\s*34px;[\s\S]*?border-radius:\s*9px;[\s\S]*?background:\s*rgb\(127 127 127 \/ 12%\);/,
      'quick-switch close control retains its TLE-owned Stable appearance');
    assert.match(quickUIStyle, /\.tle-quick-picker-surface \.scrollableInner\s*\{[\s\S]*?min-height:\s*0 !important;[\s\S]*?overflow:\s*auto;/,
      'quick-switch popup restores the Stable internal scrolling area');
    const quickPopupRule = quickUIStyle.match(/#tle-quick-picker > \.tle-quick-picker-surface\s*\{([^}]*)\}/)?.[1] || '';
    assert.match(quickPopupRule, /width:\s*min\(560px, calc\(100vw - 32px\)\)/);
    assert.match(quickUIStyle, /#tle-quick-picker > \.tle-quick-surface\s*\{[\s\S]*?background:\s*rgb\(from var\(--SmartThemeBlurTintColor, #282027\) r g b \/ 1\) !important;[\s\S]*?backdrop-filter:\s*none !important;/,
      'quick-switch popup retains its Stable opaque theme-aware surface');
    const workspaceHeaderSource = read('runtime/features/navigation/workspace-header.js');
    assert.ok(workspaceHeaderSource.includes("button.classList.toggle('active', selected)"),
      'selected quick-switch rows use the host theme active state instead of custom font styling');
    assert.match(quickUIStyle, /@media \(max-width: 700px\)[\s\S]*?\.tle-quick-picker-surface\s*\{[\s\S]*?width:\s*85dvw;[\s\S]*?height:\s*80dvh;[\s\S]*?padding:\s*12px;[\s\S]*?gap:\s*9px;/,
      'quick-switch popup retains the Stable mobile viewport sizing and spacing');
    assert.equal((quickUIStyle.match(/\{/g) || []).length, (quickUIStyle.match(/\}/g) || []).length,
      'quick-switch popup stylesheet has balanced CSS blocks');
    assert.match(quickUIStyle, /#tle-quick-picker:is\(\[data-tle-quick-panel="companion-manager"\], \[data-tle-quick-panel="companion-editor"\]\) > \.tle-quick-picker-surface/,
      'mobile companion quick-switch panels retain the Stable full-width rule');
    assert.match(quickUIStyle, /#tle-quick-picker\[data-tle-quick-panel="companion-manager"\] > \.tle-quick-picker-surface\s*\{[\s\S]*?height:\s*min\(80dvh, 700px\)/,
      'desktop companion quick-switch panels retain the Stable height rule');
    const enginePanelSource = read('runtime/core/engine-panel.js');
    assert.ok(enginePanelSource.includes("${tleSurfaceSelector} .menu_button,"));
    assert.ok(enginePanelSource.includes('white-space: nowrap;'),
      'only TLE menu_button controls receive the no-wrap rule');
    assert.doesNotMatch(enginePanelSource, /#tle-quick-picker button\s*\{[^}]*white-space/);
    assert.ok(characterPicker.querySelector('.tle-search-field-wrap .tle-search-field'),
      'quick switch restores the original search icon and input wrapper');
    assert.ok(characterPicker.querySelector('.scrollableInner'),
      'quick switch restores the original scrollable choice list');
    assert.ok(characterPicker.querySelector('.flex-container'),
      'quick switch footer uses the original wrapping button row');
    const aliceChoice = characterPicker.querySelector('.tle-quick-option');
    assert.ok(aliceChoice);
    const pickerSearch = characterPicker.querySelector('.tle-search-field');
    pickerSearch.focus();
    const arrowDown = new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    characterPicker.dispatchEvent(arrowDown);
    assert.equal(arrowDown.defaultPrevented, true);
    assert.equal(win.document.activeElement, aliceChoice,
      'ArrowDown moves focus from the search field to the first quick-switch option');
    const quickChoices = [...characterPicker.querySelectorAll('button[data-quick-key]')];
    assert.equal(quickChoices.length, 2);
    characterPicker.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    assert.equal(win.document.activeElement, quickChoices[1],
      'ArrowDown moves to the next quick-switch option');
    characterPicker.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    assert.equal(win.document.activeElement, aliceChoice,
      'ArrowUp returns to the previous quick-switch option');
    assert.equal(aliceChoice.classList.contains('menu_button'), false,
      'proprietary quick-picker options retain their TLE-owned button appearance');
    assert.equal(aliceChoice.classList.contains('menu_button_icon'), false);
    assert.equal(characterPicker.querySelector('.tle-quick-close')?.classList.contains('menu_button'), false,
      'the proprietary quick-picker close control does not inherit the host menu-button skin');
    assert.equal(aliceChoice.querySelector('.tle-quick-avatar img')?.getAttribute('src'),
      'thumb://avatar/alice.png', 'Character quick switch restores the small character portrait');
    assert.deepEqual([...aliceChoice.querySelectorAll('.tle-quick-tag')].map(tag => tag.textContent),
      ['comfort', 'gentle', 'sweet'], 'Character quick switch restores character tags');
    characterPicker.querySelector('.tle-quick-close')?.click();
    await new Promise(resolve => win.setTimeout(resolve, 0));

    assert.equal(informationApi.setProviderSetting('preset', 'visible', true), true);
    assert.equal(informationApi.setProviderSetting('preset', 'quick', true), true);
    assert.equal(informationApi.setProviderSetting('preset', 'jump', true), true);
    assert.equal(presetRectReads, 0,
      'a unique native preset selector must not force synchronous layout during Information Station snapshots');
    informationApi.refresh();
    informationApi.refresh();
    assert.equal(presetRectReads, 0,
      'repeated snapshots of a unique native preset selector must remain geometry-free');
    assert.ok(station.querySelector('[data-info-id="preset"]'));
    const presetRow = station.querySelector('[data-info-id="preset"]');
    assert.ok(presetRow);
    const hiddenPresetDuplicate = presetSelect.cloneNode(true);
    hiddenPresetDuplicate.querySelector('option').textContent = 'Hidden Duplicate';
    hiddenPresetDuplicate.hidden = true;
    hiddenPresetDuplicate.getClientRects = () => [];
    hiddenPresetDuplicate.getBoundingClientRect = () => ({
      x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0,
    });
    presetSelect.getClientRects = () => [{ width: 120, height: 24 }];
    presetSelect.getBoundingClientRect = () => {
      presetRectReads++;
      return { x: 0, y: 0, left: 0, top: 0, right: 120, bottom: 24, width: 120, height: 24 };
    };
    presetSelect.after(hiddenPresetDuplicate);
    informationApi.refresh();
    assert.ok(presetRectReads > 0,
      'ambiguous native selectors retain visibility ranking when multiple controls exist');
    assert.equal(presetRow.querySelector('.tle-info-value').textContent, 'Dreamy Sweets',
      'visibility ranking continues to prefer the visible native preset control');
    // Drain the native-control insertion, then verify that unrelated native
    // panel redraws do not re-read geometry, while option updates still do.
    await new Promise(resolve => win.setTimeout(resolve, 45));
    presetRectReads = 0;
    const unrelated = win.document.createElement('span');
    unrelated.textContent = 'unrelated native settings redraw';
    win.document.getElementById('rm_api_block').append(unrelated);
    await new Promise(resolve => win.setTimeout(resolve, 45));
    assert.equal(presetRectReads, 0, 'unrelated settings mutations must not invalidate native model/preset reads');
    const option = modelSelect.selectedOptions[0];
    const originalLabel = option.textContent;
    option.textContent = 'Native renamed model';
    await new Promise(resolve => win.setTimeout(resolve, 45));
    assert.equal(station.querySelector('[data-info-id="api"] .tle-info-value').textContent, 'Native renamed model',
      'native option replacement still refreshes the displayed provider');
    option.textContent = originalLabel;
    unrelated.remove();
    hiddenPresetDuplicate.remove();
    await new Promise(resolve => win.setTimeout(resolve, 45));
    assert.equal(presetRow.querySelector('[data-tle-stream-toggle]'), null,
      'the native streaming control is no longer attached to Current Preset');

    const noOpMutations = [];
    const noOpObserver = new win.MutationObserver(records => noOpMutations.push(...records));
    noOpObserver.observe(station, { subtree: true, attributes: true, childList: true, characterData: true });
    informationApi.refresh();
    await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(noOpMutations.length, 0, 'an unchanged Information Station refresh must not write DOM');
    noOpObserver.disconnect();

    const presetMain = station.querySelector('[data-info-id="preset"] .tle-info-value-action');
    presetMain.click();
    await new Promise(resolve => win.setTimeout(resolve, 0));
    const picker = win.document.querySelector('[data-tle-quick-panel="information.quick.preset"]');
    assert.ok(picker, 'quick=true opens the Core Quick UI picker instead of jumping');
    assert.equal(picker.querySelector('.tle-quick-stream-toggle, [data-tle-stream-toggle]'), null,
      'streaming mode is no longer embedded in the Current Preset quick picker');
    assert.ok([...picker.querySelectorAll('button')].some(button => button.textContent.includes('跳转原面板')),
      'the quick picker exposes its original-panel jump action when the provider jump setting is enabled');
    assert.match(picker.querySelector('summary').textContent, /🍓 甜点/,
      'quick picker preserves Organizer groups created with legacy native preset values after stable identity migration');
    const cloudyChoice = [...picker.querySelectorAll('.tle-quick-option')]
      .find(button => button.textContent.includes('Cloudy Sky'));
    assert.ok(cloudyChoice);
    cloudyChoice.click();
    await new Promise(resolve => win.setTimeout(resolve, 0));
    assert.equal(presetSelect.value, 'cloudy');
    assert.equal(presetChanges, 1);
    assert.equal(win.document.querySelector('[data-tle-quick-panel="information.quick.preset"]'), null);

    station.querySelector('[data-info-id="preset"] .tle-info-title-action').click();
    assert.equal(drawerPanel.classList.contains('openDrawer'), true,
      'jump arrow opens the native preset drawer independently of quick switching');
    drawerPanel.classList.remove('openDrawer');

    {
      const ownerId = 'organizer';
      const ownerSurface = win.document.createElement('section');
      win.document.body.appendChild(ownerSurface);
      const unregisterOwner = surfaces.register(ownerId, ownerSurface);
      const lease = surfaces.acquireExclusive(ownerId, {
        preserve: ['top-bar', 'navigation', 'information-station'],
      });
      try {
        informationApi.refresh();
        assert.equal(station.hidden, false, 'a render during Organizer ownership must not hide the preserved Information Station');
        assert.equal(station.hidden, false);
        assert.equal(station.hasAttribute('inert'), false);
        station.querySelector('[data-info-id="preset"] .tle-info-title-action').click();
        assert.equal(drawerPanel.classList.contains('openDrawer'), true,
          'Information Station jumps remain actionable while Organizer owns the drawer');
        drawerPanel.classList.remove('openDrawer');
      } finally {
        lease.release();
        unregisterOwner();
        ownerSurface.remove();
      }
    }

    // The coordinator may restore a snapshot captured before the navigation mode changed.
    // No manual informationApi.refresh() is allowed after release.
    const transient = win.document.createElement('section');
    win.document.body.appendChild(transient);
    const unregisterTransient = surfaces.register('test-overlay', transient);
    const transientLease = surfaces.acquireExclusive('test-overlay');
    try {
      assert.equal(station.hidden, true);
      navigation.setMode('icons');
      navigation.setMode('info');
      assert.equal(station.hidden, true);
    } finally {
      transientLease.release();
      unregisterTransient();
      transient.remove();
    }
    assert.equal(station.hidden, false, 'Information Station automatically re-renders after surface release');

    const engineHubButton = holder.querySelector('#tle-nav-entry > button');
    assert.ok(engineHubButton, 'the real Engine Hub navigation button is rendered');
    assert.equal(engineHubButton.querySelector('.tle-engine-copy small').textContent, 'Engine Hub',
      'the sidebar label below TLE must use the original Engine Hub wording');
    engineHubButton.click();
    assert.equal(surfaces.getState().ownerId, 'engine-hub');
    informationApi.refresh();
    assert.equal(station.hidden, false, 'a render during Engine Hub ownership must not hide the preserved Information Station');
    assert.equal(station.hidden, false);
    assert.equal(station.hasAttribute('inert'), false);
    station.querySelector('[data-info-id="preset"] .tle-info-title-action').click();
    assert.equal(drawerPanel.classList.contains('openDrawer'), true,
      'Information Station jumps remain actionable while the real Engine Hub owns the drawer');
    drawerPanel.classList.remove('openDrawer');
    engineHubButton.click();
    assert.equal(surfaces.getState().ownerId, null, 'the navigation button closes Engine Hub');
    assert.equal(station.hidden, false, 'Information Station remains visible after the exclusive surface is released');
    engineHubButton.click();
    assert.equal(surfaces.getState().ownerId, 'engine-hub', 'the same navigation button reopens Engine Hub');
    informationApi.refresh();
    assert.equal(station.hidden, false, 'Information Station remains visible during the reopened Engine Hub');
    engineHubButton.click();
    assert.equal(surfaces.getState().ownerId, null, 'the same navigation button closes the reopened Engine Hub');
    informationApi.refresh();
    assert.equal(station.hidden, false, 'Information Station remains visible after repeated open and close');
    assert.equal(informationApi.setProviderSetting('preset', 'jump', false), true);
    assert.equal(station.querySelector('[data-info-id="preset"] .tle-info-title-action').disabled, true);
    assert.equal(informationApi.setProviderSetting('preset', 'visible', false), true);
    assert.equal(station.querySelector('[data-info-id="preset"]'), null);
    assert.equal(streamingModeRow.hidden, false,
      'hiding Current Preset does not hide the independent streaming-mode row');
    const persisted = JSON.parse(win.localStorage.getItem('tle.v3.module.information-station.settings.v1.config'));
    assert.equal(persisted.preset.visible, false);
    assert.equal(persisted.preset.jump, false);
    assert.equal(station.querySelector('[data-info-id="theme"] .tle-info-value').textContent, 'Cloudy Sky');
    assert.equal(station.querySelector('[data-info-id="character"] .tle-info-value').textContent, 'Alice');
    assert.equal(station.querySelector('[data-info-id="character-world-book"] .tle-info-value').textContent, 'Alice World');

    // Exercise the real Engine Hub checkbox and the mounted stylesheet,
    // not merely the hidden DOM attribute.
    const streamOption = win.document.querySelector('[data-tle-info-stream-option="enabled"]');
    assert.ok(streamOption);
    const nativeChangesBefore = nativeStreamChanges;
    const nativeSavesBefore = streamSaves;
    streamOption.checked = false;
    streamOption.dispatchEvent(new win.Event('change', { bubbles: true }));
    assert.equal(informationApi.getSettings().streamingShortcut.enabled, false);
    assert.equal(streamingModeRow.hidden, true);
    assert.equal(win.getComputedStyle(streamingModeRow).display, 'none',
      'author display:grid must not override the hidden row');
    informationApi.refresh();
    assert.equal(win.getComputedStyle(streamingModeRow).display, 'none');
    streamOption.checked = true;
    streamOption.dispatchEvent(new win.Event('change', { bubbles: true }));
    assert.equal(streamingModeRow.hidden, false);
    assert.equal(win.getComputedStyle(streamingModeRow).display, 'grid');
    assert.equal(station.firstElementChild.nextElementSibling, streamingModeRow);
    assert.equal(nativeStreamChanges, nativeChangesBefore);
    assert.equal(streamSaves, nativeSavesBefore);
    assert.equal(tavernContext.chatCompletionSettings.stream_openai, true);

    const canonicalIds = ['preset', 'preset-scheme', 'reasoning', 'api', 'world-info', 'theme', 'character', 'character-world-book'];
    const list = station.querySelector('.tle-info-list');
    const readOrder = () => [...list.children].map(row => row.dataset.infoId);
    const retainedTheme = list.querySelector('[data-info-id="theme"]');
    informationApi.setProviderSetting('preset', 'visible', true);
    assert.equal(informationApi.getSettings()['preset-scheme'].visible, false, 'legacy shared visibility is migrated but preferences are independent');
    assert.equal(informationApi.setProviderSetting('preset-scheme', 'quick', true), false, 'scheme has no redundant picker');
    informationApi.setProviderSetting('preset-scheme', 'visible', true);
    const schemeRow = station.querySelector('[data-info-id="preset-scheme"]');
    assert.equal(schemeRow.querySelector('.tle-info-value-action').disabled, false,
      'preset-scheme right-side value opens Preset Scheme Manager even without a quick picker');
    assert.equal(schemeRow.querySelector('.tle-info-value-action').hasAttribute('aria-haspopup'), false);
    assert.equal(informationApi.setProviderSetting('preset-scheme', 'jump', false), true);
    assert.equal(schemeRow.querySelector('.tle-info-title-action').disabled, true);
    assert.equal(schemeRow.querySelector('.tle-info-value-action').disabled, true,
      'disabling jump also disables the preset-scheme value trigger');
    assert.equal(informationApi.setProviderSetting('preset-scheme', 'jump', true), true);
    assert.equal(schemeRow.querySelector('.tle-info-value-action').disabled, false);
    assert.deepEqual(readOrder(), canonicalIds, 'restoring the first provider restores its canonical slot');
    for (const id of ['preset-scheme', 'reasoning', 'api', 'character', 'world-info']) {
      informationApi.setProviderSetting(id, 'visible', false);
      assert.deepEqual(readOrder(), canonicalIds.filter(value => value !== id));
      informationApi.setProviderSetting(id, 'visible', true);
      assert.deepEqual(readOrder(), canonicalIds, 're-enabling ' + id + ' never appends it to the end');
    }
    assert.equal(list.querySelector('[data-info-id="theme"]'), retainedTheme, 'unchanged rows retain their DOM identity');
    // With every row disabled there must be no stale visible children.
    for (const id of canonicalIds) informationApi.setProviderSetting(id, 'visible', false);
    informationApi.setStreamingShortcutEnabled(false);
    assert.equal(station.hidden, true);
    assert.deepEqual(readOrder(), []);
    assert.equal(station.hidden, true, 'the heading alone never keeps the station visible');
    informationApi.setStreamingShortcutEnabled(true);
    assert.equal(station.hidden, false, 'streaming alone retains the heading');
    informationApi.setStreamingShortcutEnabled(false);
    for (const id of [...canonicalIds].reverse()) informationApi.setProviderSetting(id, 'visible', true);
    assert.deepEqual(readOrder(), canonicalIds, 'reverse enable order does not change canonical ordering');
    informationApi.setStreamingShortcutEnabled(true);

    navigation.setMode('icons');
    assert.equal(station.hidden, true);
    await core.stop('information-station');
    assert.equal(win.document.querySelector('.tle-sidebar-info'), null);
    assert.equal(win.document.getElementById('tle-information-station-style'), null);
  } finally {
    await core.destroy();
    assert.equal(win.document.body.hasAttribute('data-tle-nav'), false,
      'stopping the Core must remove the TLE navigation layout attribute');
    assert.equal(win.document.getElementById('tle-v3-navigation-style'), null,
      'stopping the Core must unload the navigation stylesheet');
    assert.equal(win.document.getElementById('tle-control-panel'), null,
      'stopping the Core must remove the Engine Hub panel');
    assert.equal(win.document.getElementById('tle-nav-entry'), null,
      'stopping the Core must remove the Engine Hub navigation entry');
    dom.window.close();
  }
});
