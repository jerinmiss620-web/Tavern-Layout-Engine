import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createCoreRuntime } from '../../../runtime/core/index.js';
import { createSillyTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { createHostService } from '../../../runtime/core/host-service.js';
import { createChatContextService } from '../../../runtime/core/chat-context.js';
import { createQuickUIService } from '../../../runtime/core/quick-ui.js';
import { createSessionPageRegistry } from '../../../runtime/core/session-pages.js';
import { definition as sessionCompanion } from '../../../runtime/features/session-companion/entry.js';

function makeHost(dom) {
  const handlers = new Map();
  const eventSource = {
    on(type, handler) {
      const list = handlers.get(type) || new Set();
      list.add(handler);
      handlers.set(type, list);
    },
    removeListener(type, handler) { handlers.get(type)?.delete(handler); },
    emit(type, ...args) { for (const handler of [...(handlers.get(type) || [])]) handler(...args); },
    count(type) { return handlers.get(type)?.size || 0; },
  };
  const context = {
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'test' }),
    groupId: null,
    characterId: 0,
    chatId: 'chat-a',
    characters: [{ avatar: 'role.png', name: 'Test Role' }],
    chat: [{ mes: 'hello', is_user: true, extra: { gen_id: 'g1' } }],
    chatCompletionSettings: { preset_settings_openai: 'Preset A' },
    getPresetManager(name) {
      return name === 'openai'
        ? { getSelectedPresetName: () => context.chatCompletionSettings.preset_settings_openai }
        : null;
    },
    saveSettingsDebounced: async () => true,
    eventSource,
    eventTypes: {
      CHAT_CHANGED: 'chat-changed',
      CHAT_LOADED: 'chat-loaded',
      GENERATION_ENDED: 'generation-ended',
      GENERATION_STOPPED: 'generation-stopped',
      SETTINGS_UPDATED: 'settings-updated',
      PRESET_RENAMED: 'preset-renamed',
    },
    executeSlashCommandsWithOptions: async command => command,
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  return { context, eventSource, adapter: createSillyTavernAdapter(dom.window, dom.window.document) };
}

async function waitFor(predicate, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  return Boolean(predicate());
}

function makeResourceCatalog() {
  let epoch = 0;
  let applier = null;
  const appliedHistory = new Map();
  let schemeReads=0;
  const schemes = new Map([
    ['scheme-shared', {
      id: 'scheme-shared',
      name: 'Shared prompt scheme',
      presetName: 'Preset A',
      states: { entryA: false, entryB: false },
    }],
    ['scheme-b', {
      id: 'scheme-b',
      name: 'Preset B default',
      presetName: 'Preset B',
      states: { entryA: false, entryB: true },
    }],
  ]);
  const presetBindings = new Map();
  const api = {
    async list(type) {
      return type === 'worldInfo'
        ? [{ key: JSON.stringify(['world_info', 'book.json']), selectId: 'world_info',
          value: 'book.json', label: 'Test Worldbook', selected: true }]
        : [];
    },
    async apply() { return Object.freeze({ applied: true }); },
    beginRoleTransition() { epoch++; return epoch; },
    getRoleTransitionSignal() { return null; },
    async waitForRolePreset() { return { status: 'loaded' }; },
    async finishRoleTransition() { return { status: 'unbound' }; },
    cancelRoleTransition(token) { if (token !== epoch) return false; epoch++; return true; },
    isRoleTransitionCurrent(token) { return token === epoch; },
    getPromptEntrySchemes() { return [...schemes.values()]; },
    getPromptEntryScheme(id) { schemeReads++; return schemes.get(String(id || '')) || null; },
    recordPromptEntryApplication(name, scheme) { appliedHistory.set(name, scheme); },
    appliedHistory, getSchemeReads: () => schemeReads,
    getPresetPromptEntryScheme(preset) {
      const name = typeof preset === 'string' ? preset : preset?.identity || preset?.label || preset?.value;
      return schemes.get(presetBindings.get(String(name || ''))) || null;
    },
    registerPromptEntrySchemeApplier(handler) {
      applier = handler;
      return () => { if (applier === handler) applier = null; };
    },
    async applyPromptEntryScheme(id) {
      if (typeof applier !== 'function') throw new Error('scheme applier unavailable');
      return applier(id);
    },
    addScheme(scheme) { schemes.set(scheme.id, scheme); },
    bindPresetPromptEntryScheme(name, id) { presetBindings.set(String(name), String(id)); },
  };
  return Object.freeze(api);
}

test('role-specific preset entry state is isolated from the shared preset and restored on real role change', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><main><div id="chat"></div></main></body></html>',
    { url: 'https://st.test/', pretendToBeVisual: true }
  );
  const { context, eventSource, adapter: baseAdapter } = makeHost(dom);
  context.characters.push({ avatar: 'other-role.png', name: 'Other Role' });
  const order = [
    { identifier: 'entryA', enabled: true },
    { identifier: 'entryB', enabled: false },
  ];
  let renderCount = 0;
  let saveCount = 0;
  const originalSave = async function() { saveCount++; return true; };
  const manager = {
    configuration: { promptOrder: { strategy: 'global', dummyId: '1' }, toggleDisabled: [] },
    serviceSettings: {
      prompts: [
        { identifier: 'entryA', marker: false },
        { identifier: 'entryB', marker: false },
      ],
      prompt_order: [{ character_id: '1', order }],
    },
    activeCharacter: '1',
    getPromptOrderForCharacter() { return order; },
    isPromptToggleAllowed(prompt) { return !prompt.marker; },
    saveServiceSettings: originalSave,
    render() { renderCount++; },
  };
  const adapter = Object.freeze({
    ...baseAdapter,
    importHostModule: async path => {
      assert.equal(path, '/scripts/openai.js');
      return {
        promptManager: manager,
        getPresetApplicationPromise: async () => undefined,
      };
    },
  });
  const existingData = {
    schema: 1,
    plans: [{
      id: 'prompt-plan',
      name: 'Role prompt plan',
      roles: ['role.png'],
      fields: {
        promptEntries: {
          byRole: {
            'role.png': {
              presetName: 'Preset A',
              states: { entryA: false, entryB: true },
            },
          },
        },
      },
    }],
    defaults: { 'role.png': 'prompt-plan' },
    schedules: {},
    manualHolds: {},
    scheduleTokens: {},
    promptBaselines: {},
    promptActive: {},
  };
  dom.window.localStorage.setItem('tle.companion.v1', JSON.stringify(existingData));

  const pageRegistry = createSessionPageRegistry();
  const resourceCatalog = makeResourceCatalog();
  resourceCatalog.addScheme({
    id: 'scheme-alt',
    name: 'Alternate prompt scheme',
    presetName: 'Preset A',
    states: { entryA: true, entryB: false },
  });
  resourceCatalog.bindPresetPromptEntryScheme('Preset A', 'scheme-shared');
  const core = createCoreRuntime({
    coreVersion: '0.3.380',
    storage: dom.window.localStorage,
    AbortController: dom.window.AbortController,
    services: {
      host: createHostService(adapter),
      'session-pages': pageRegistry.service,
      'chat-context': createChatContextService({ hostAdapter: adapter }),
      'resource-catalog': resourceCatalog,
      'quick-ui': createQuickUIService({
        hostAdapter: adapter,
        hostWindow: dom.window,
        hostDocument: dom.window.document,
        AbortController: dom.window.AbortController,
      }),
    },
  });
  core.register(sessionCompanion);
  await core.start('session.companion');

  assert.equal(await waitFor(() => order[0].enabled === false && order[1].enabled === true), true,
    'The role-specific prompt state should apply after the Companion debounce and preset readiness checks.');
  assert.deepEqual(order.map(item => [item.identifier, item.enabled]), [
    ['entryA', false], ['entryB', true],
  ], 'The role-specific entry switches should apply to the active role.');
  let stored = JSON.parse(dom.window.localStorage.getItem('tle.companion.v1'));
  assert.deepEqual(stored.promptBaselines['Preset A'], { entryA: true, entryB: false },
    'The shared preset baseline must capture the original global switches before the role overlay.');
  assert.deepEqual(stored.promptActive['role.png'], {
    planId: 'prompt-plan', presetName: 'Preset A', source: 'custom',
  });
  assert.ok(renderCount > 0);
  assert.equal(saveCount, 0, 'Applying a global-strategy role overlay must not save the overlay into the shared preset.');

  // Even if the native toggle is reported as writable, an ignored write
  // must block persistence and roll back earlier changes to the live overlay.
  const originalEntry = order[1];
  order[1] = { identifier: 'entryB', get enabled() { return true; }, set enabled(value) {} };
  await assert.rejects(manager.saveServiceSettings(), { code: 'TLE_PROMPT_BASELINE_RESTORE_FAILED' });
  assert.equal(saveCount, 0);
  assert.deepEqual(order.map(item => item.enabled), [false, true]);
  order[1] = originalEntry;

  const panel = dom.window.document.createElement('div');
  panel.id = 'tle-chat-tools-panel';
  panel.innerHTML = '<nav class="tle-chat-tools-tabs"></nav>';
  dom.window.document.body.append(panel);
  const pageUI = pageRegistry.core.mountUI(panel, { getActivePage: () => 'session.companion', onFallback() {} });
  pageUI.setActive('session.companion');
  assert.equal(panel.querySelector('[data-companion-prompt-quick]'), null);
  await resourceCatalog.applyPromptEntryScheme('scheme-shared');
  assert.equal(saveCount, 0);
  assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('tle.companion.v1')).plans, existingData.plans);
  assert.equal(resourceCatalog.getPresetPromptEntryScheme('Preset A').id, 'scheme-shared');
  resourceCatalog.bindPresetPromptEntryScheme('Preset A', '');

  assert.deepEqual(order.map(item => [item.identifier, item.enabled]), [
    ['entryA', false], ['entryB', false],
  ]);
  stored = JSON.parse(dom.window.localStorage.getItem('tle.companion.v1'));
  assert.equal(stored.promptActive['role.png'], undefined, 'Named scheme must not acquire native save ownership.');

  order[0].enabled = true;
  order[1].enabled = true;
  eventSource.emit('settings-updated');
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.deepEqual(order.map(item => [item.identifier, item.enabled]), [
    ['entryA', true], ['entryB', true],
  ], 'A normal settings update must not reapply the saved role or shared scheme.');
  const rendersBeforeSave = renderCount;
  await manager.saveServiceSettings();
  assert.equal(renderCount, rendersBeforeSave, 'Native save must not render or restore a one-shot scheme.');
  assert.deepEqual(order.map(item => [item.identifier, item.enabled]), [
    ['entryA', true], ['entryB', true],
  ], 'Native save must restore the exact live user state, not the saved scheme snapshot.');
  stored = JSON.parse(dom.window.localStorage.getItem('tle.companion.v1'));
  assert.deepEqual(stored.plans[0].fields.promptEntries.byRole['role.png'].states,
    { entryA: false, entryB: true },
    'Manual toggles must not silently rewrite the saved custom role scheme.');
  assert.equal(saveCount, 1);

  // A role without a scheme must not overwrite a one-shot named scheme or later edits.
  context.characterId = 1;
  eventSource.emit('chat-changed');
  await new Promise(resolve => setTimeout(resolve, 250));
  assert.deepEqual(order.map(item => [item.identifier, item.enabled]), [
    ['entryA', true], ['entryB', true],
  ], 'Switching to a role without a scheme must preserve the manual changes.');
  stored = JSON.parse(dom.window.localStorage.getItem('tle.companion.v1'));
  assert.equal(stored.promptActive['role.png'], undefined);
  assert.equal(stored.promptBaselines['Preset A'].entryA, true);

  // Native A → B → A must ignore saved defaults on both presets.
  resourceCatalog.bindPresetPromptEntryScheme('Preset A', 'scheme-shared');
  const savesBeforeReload = saveCount;
  resourceCatalog.bindPresetPromptEntryScheme('Preset B', 'scheme-b');
  context.chatCompletionSettings.preset_settings_openai = 'Preset B';
  order[0].enabled = true;
  order[1].enabled = false;
  eventSource.emit('settings-updated');
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.deepEqual(order.map(item => item.enabled), [true, false], 'B keeps native switches');
  order[0].enabled = true;
  order[1].enabled = true;
  eventSource.emit('settings-updated');
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.deepEqual(order.map(item => [item.identifier, item.enabled]), [
    ['entryA', true], ['entryB', true],
  ], 'Later manual entry changes must remain in place and must not reapply the preset default.');

  // The real quick-switch must update native switches, not just the selected
  // label. An entry introduced after schemes were saved remains untouched.
  context.chatCompletionSettings.preset_settings_openai = 'Preset A';
  order[0].enabled = true;
  order[1].enabled = true;
  eventSource.emit('settings-updated');
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.deepEqual(order.map(item => item.enabled), [true, true], 'A keeps native switches on return');
  assert.equal(saveCount, savesBeforeReload);
  assert.equal(resourceCatalog.getPresetPromptEntryScheme('Preset A').id, 'scheme-shared');
  resourceCatalog.bindPresetPromptEntryScheme('Preset A', '');
  order.push({ identifier: 'entryC', enabled: true });
  manager.serviceSettings.prompts.push({ identifier: 'entryC', marker: false });
  const plansBeforeSwitch = JSON.parse(dom.window.localStorage.getItem('tle.companion.v1')).plans;
  await resourceCatalog.applyPromptEntryScheme('scheme-alt');
  assert.equal(await waitFor(() => order[0].enabled === true && order[1].enabled === false), true,
  'Switching to the second saved scheme must change the native entry states.');
  assert.equal(order[2].enabled, true, 'A newly introduced native entry must be preserved.');
  // The user can toggle an unrecorded entry after applying a saved scheme;
  // the next quick switch must retain the NEW live state, not the baseline.
  order[2].enabled = false;
  await resourceCatalog.applyPromptEntryScheme('scheme-shared');
  assert.equal(await waitFor(() => order[0].enabled === false && order[1].enabled === false), true,
  'Switching back must apply the first saved scheme without a Save/Apply click.');
  assert.equal(order[2].enabled, false, 'Switching older schemes must not reset a later native entry toggle.');
  assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('tle.companion.v1')).plans, plansBeforeSwitch,
    'Quick switching must not rewrite any existing role plans.');

  assert.equal(JSON.parse(dom.window.localStorage.getItem('tle.companion.v1'))
    .promptBaselines['Preset A'].entryB, false, 'Named schemes must never rewrite the role isolation baseline');
  // Leave with a live overlay. A rapid round trip must invalidate its ownership.
  for (const name of ['Preset B', 'Preset A']) {
    context.chatCompletionSettings.preset_settings_openai = name;
    order[0].enabled = true;
    order[1].enabled = true;
    eventSource.emit('settings-updated');
  }
  assert.deepEqual(order.map(item => item.enabled), [true, true, false]);
  assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('tle.companion.v1')).promptActive, {});
  assert.equal(saveCount, savesBeforeReload);

  // A named shared role is also a one-shot application. A removed or locked
  // identifier is reported but does not undo matched entries or change new ones.
  manager.serviceSettings.prompts.push({ identifier: 'locked', marker: true });
  order.push({ identifier: 'locked', enabled: true });
  resourceCatalog.addScheme({ id:'partial', name:'Partial', presetName:'Preset A',
    states:{entryA:false, removed:true, locked:false} });
  const partial = await resourceCatalog.applyPromptEntryScheme('partial');
  assert.deepEqual(partial.applied,['entryA']);
  assert.deepEqual(partial.missing,['removed']);
  assert.deepEqual(partial.locked,['locked']);
  assert.deepEqual(partial.newEntries,['entryB','entryC']);
  assert.equal(order[3].enabled,true);
  assert.equal(manager.saveServiceSettings,originalSave);
  resourceCatalog.addScheme({id:'absent',name:'Absent',presetName:'Preset A',states:{missing:true}});
  await assert.rejects(resourceCatalog.applyPromptEntryScheme('absent'),/没有可应用/);
  assert.equal(resourceCatalog.appliedHistory.get('Preset A').id,'partial');
  const nextData = JSON.parse(dom.window.localStorage.getItem('tle.companion.v1'));
  nextData.plans[0].fields.promptEntries.byRole['role.png'] = {mode:'shared',presetName:'Preset A',schemeId:'scheme-shared'};
  dom.window.localStorage.setItem('tle.companion.v1',JSON.stringify(nextData));
  pageUI.destroy();
  const readsBeforeRole = resourceCatalog.getSchemeReads();
  context.characterId=0; eventSource.emit('chat-changed');
  assert.equal(await waitFor(() => resourceCatalog.appliedHistory.get('Preset A')?.id==='scheme-shared'),true);
  assert.equal(resourceCatalog.getSchemeReads(),readsBeforeRole+1);
  assert.equal(order[2].enabled,false);
  assert.equal(manager.saveServiceSettings,originalSave);
  order[0].enabled=true;
  for(let i=0;i<10;i++) eventSource.emit('settings-updated');
  await new Promise(resolve=>setTimeout(resolve,40));
  assert.equal(order[0].enabled,true);
  assert.equal(resourceCatalog.getSchemeReads(),readsBeforeRole+1);
  assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('tle.companion.v1')).promptActive,{});
  await core.stop('session.companion');
  assert.equal(manager.saveServiceSettings, originalSave,
    'The native prompt save bridge must be restored on module stop.');
  assert.equal(manager.__TLE_COMPANION_PROMPT_SAVE_BRIDGE_V1__, undefined);
  await core.destroy();
  dom.window.close();
});

test('Session Companion runs as an independent Core API v3 package and preserves existing role plans', async () => {
  assert.equal(sessionCompanion.apiVersion, 3);
  assert.equal(sessionCompanion.version, '1.0.18');
  assert.equal(sessionCompanion.dependencies, undefined, 'Companion must not depend on a Session Parent package.');
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>' +
    '<section id="tle-chat-tools-panel"><nav class="tle-chat-tools-tabs"></nav>' +
    '<section class="tle-chat-tools-page" data-chat-tools-page="tools"></section></section>' +
    '<main><div id="chat"></div></main></body></html>',
    { url: 'https://st.test/', pretendToBeVisual: true }
  );
  const { eventSource, adapter: baseAdapter } = makeHost(dom);
  const adapter = Object.freeze({
    ...baseAdapter,
    importHostModule: async () => {
      const error = new Error('Native OpenAI module unavailable in this test.');
      error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
      throw error;
    },
  });
  const existingData = {
    schema: 1,
    plans: [{
      id: 'plan-1', name: 'Existing plan', roles: ['role.png'],
      fields: {
        preset: { selectId: 'settings_preset_openai', value: '0', label: 'Preset A', identity: 'Preset A' },
        promptEntries: { byRole: { 'role.png': { presetName: 'Preset A', states: { entryA: true } } } },
      },
    }],
    defaults: {},
    schedules: {},
    manualHolds: {},
    scheduleTokens: {},
    promptBaselines: { 'Preset A': { entryA: true } },
    promptActive: {},
  };
  const serialized = JSON.stringify(existingData);
  dom.window.localStorage.setItem('tle.companion.v1', serialized);

  const pageRegistry = createSessionPageRegistry();
  pageRegistry.core.register({ id: 'tools', label: '会话工具', order: 10 });
  let activePage = 'tools';
  let pageUI = null;
  const hostService = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const quickUI = createQuickUIService({
    hostAdapter: adapter,
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    AbortController: dom.window.AbortController,
  });
  const core = createCoreRuntime({
    coreVersion: '0.3.380',
    storage: dom.window.localStorage,
    AbortController: dom.window.AbortController,
    services: {
      host: hostService,
      'session-pages': pageRegistry.service,
      'chat-context': chatContext,
      'resource-catalog': makeResourceCatalog(),
      'quick-ui': quickUI,
    },
  });
  core.register(sessionCompanion);
  await core.start('session.companion');
  assert.equal(core.getStatus('session.companion').status, 'active');
  assert.equal(sessionCompanion.version, '1.0.18');
  assert.equal(pageRegistry.core.get('session.companion').ownerId, 'session.companion');
  pageUI = pageRegistry.core.mountUI(dom.window.document.getElementById('tle-chat-tools-panel'), {
    getActivePage: () => activePage,
    onFallback: id => {
      activePage = id;
      pageUI?.setActive(id);
    },
  });
  activePage = 'session.companion';
  assert.equal(pageUI.setActive(activePage), true);
  const page = dom.window.document.querySelector('[data-chat-tools-page="session.companion"]');
  assert.ok(page);
  assert.equal(page.firstElementChild?.tagName, 'SMALL');
  assert.match(page.firstElementChild?.textContent || '', /切换角色时自动应用/);
  assert.ok(page.querySelector('[data-companion-list]'));
  assert.ok(page.querySelector('[data-companion-role]'));
  assert.match(page.querySelector('[data-companion-role]')?.textContent || '', /Test Role/);
  assert.equal(core.getStatus('session.companion').status, 'active');

  // The plan manager uses a content-sized desktop surface without changing mobile sizing.
  page.querySelector('[data-companion-action="manager"]').click();
  const managerModal = dom.window.document.getElementById('tle-quick-picker');
  assert.ok(managerModal, 'The Companion plan manager should open through Quick UI.');
  assert.ok(managerModal.classList.contains('tle-companion-manager-modal'),
    'The manager outer surface must carry its feature-scoped sizing identity.');
  const managerSurface = managerModal.querySelector('.tle-quick-picker-surface');
  assert.ok(managerSurface?.classList.contains('tle-companion-manager-surface'),
    'The manager dialog surface must carry its feature-scoped sizing identity.');
  const companionStyles = dom.window.document.getElementById('tle-session-companion-style')?.textContent || '';
  assert.match(companionStyles,
    /@media \(min-width: 701px\)[\s\S]*?width: min\(500px, calc\(100vw - 32px\)\);[\s\S]*?height: auto;[\s\S]*?min-height: 0;/,
    'Desktop manager sizing must be compact, content-height based, and constrained to the viewport.');
  assert.match(companionStyles,
    /@media \(min-width: 701px\)\s*\{[^}]*\}[\s\S]*?#tle-quick-picker\[data-tle-quick-panel="companion-editor"\] > \.tle-quick-picker-surface\s*\{[^}]*width: min\(800px, calc\(100vw - 32px\)\);[^}]*height: auto;[^}]*max-height: min\(80dvh, 700px\);/,
    'Desktop editor sizing must be independent and viewport-constrained.');
  assert.match(companionStyles,
    /@media \(max-width: 700px\)\s*\{[^}]*#tle-quick-picker:is\(\[data-tle-quick-panel="companion-manager"\], \[data-tle-quick-panel="companion-editor"\]\) > \.tle-quick-picker-surface\s*\{[^}]*width: calc\(100vw - 16px\);/,
    'Full-width companion sizing must be confined to mobile.');
  assert.match(companionStyles,
    /\.tle-companion-manager > \.tle-companion-plan\s*\{[^}]*flex-direction: column;[^}]*align-items: stretch;/,
    'Manager plan summaries must have full width, with actions below.');
  assert.match(companionStyles,
    /\.tle-companion-manager > \.tle-companion-plan > \.tle-companion-actions\s*\{[^}]*justify-content: flex-end;/,
    'Manager actions must align to the end of their own row.');
  assert.match(companionStyles,
    /\.tle-companion-editor, \.tle-companion-manager \{[^}]*min-height: 0;[^}]*overflow-y: auto;/,
    'The manager content must be allowed to shrink and scroll internally.');
  managerModal.querySelector('.tle-quick-close').click();
  await new Promise(resolve => dom.window.setTimeout(resolve, 0));
  assert.equal(dom.window.document.getElementById('tle-quick-picker'), null,
    'Closing the manager must clean up the feature-scoped modal.');

  // Count only the temporary document-level listeners owned by the modal
  // and fallback picker, so teardown is asserted rather than inferred.
  const doc = dom.window.document;
  const listenerCounts = { pointerdown: 0, keydown: 0 };
  const originalAdd = doc.addEventListener.bind(doc);
  const originalRemove = doc.removeEventListener.bind(doc);
  doc.addEventListener = (type, listener, ...args) => {
    if (Object.hasOwn(listenerCounts, type)) listenerCounts[type]++;
    return originalAdd(type, listener, ...args);
  };
  doc.removeEventListener = (type, listener, ...args) => {
    if (Object.hasOwn(listenerCounts, type)) listenerCounts[type]--;
    return originalRemove(type, listener, ...args);
  };

  // Opening the editor exercises the native Quick UI facade and the custom
  // world-info picker without requiring the native world-info drawer to mount.
  page.querySelector('[data-companion-action="save"]').click();
  await new Promise(resolve => dom.window.setTimeout(resolve, 300));
  const editor = dom.window.document.getElementById('tle-quick-picker');
  assert.ok(editor, 'The Companion editor should open through the Core Quick UI service.');
  const worldbookTrigger = editor.querySelector('.tle-companion-worldbook-trigger');
  assert.ok(worldbookTrigger, 'The editor should render its world-info multi-select.');
  const promptModeSelect = editor.querySelector('[aria-label="预设条目方案"]');
  assert.ok(promptModeSelect, 'The role editor should have one prompt-entry scheme selector.');
  assert.equal(editor.querySelector('[aria-label="选择已保存的条目方案"]'), null,
    'No second selector must be created for a saved scheme.');
  assert.deepEqual([...promptModeSelect.options].map(option => option.textContent), [
    '自定义方案', 'Shared prompt scheme', 'Preset B default', '跟随预设默认方案',
  ], 'The single select should list saved scheme names directly.');
  promptModeSelect.value = 'scheme:scheme-shared';
  promptModeSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(promptModeSelect.value, 'scheme:scheme-shared');
  assert.match(editor.textContent, /Preset A · 2 项/);
  promptModeSelect.value = 'followPreset';
  promptModeSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.match(editor.textContent, /跟随目标预设绑定的默认条目方案/);
  promptModeSelect.value = 'custom';
  promptModeSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  const modalListenerBaseline = { ...listenerCounts };
  worldbookTrigger.click();
  assert.ok(editor.querySelector('.tle-companion-worldbook-menu.is-open'));
  assert.equal(dom.window.document.querySelectorAll('.tle-companion-worldbook-option').length, 1);
  assert.equal(listenerCounts.pointerdown, modalListenerBaseline.pointerdown + 1);
  assert.equal(listenerCounts.keydown, modalListenerBaseline.keydown + 1);
  // Close via the actual Quick UI close button. Its AbortSignal must release
  // both the modal listeners and the picker fallback listeners.
  editor.querySelector('.tle-quick-close').click();
  await new Promise(resolve => dom.window.setTimeout(resolve, 0));
  assert.equal(dom.window.document.getElementById('tle-quick-picker'), null);
  assert.deepEqual(listenerCounts, modalListenerBaseline,
    'Closing the editor must remove the picker fallback listeners while preserving only the current modal baseline.');

  // Saving a named scheme stores the original shared mode and scheme ID,
  // then reopening must resolve that same ID into the single dropdown.
  page.querySelector('[data-companion-action="save"]').click();
  await new Promise(resolve => dom.window.setTimeout(resolve, 300));
  const saveEditor = dom.window.document.getElementById('tle-quick-picker');
  assert.ok(saveEditor);
  const choice = saveEditor.querySelector('[aria-label="预设条目方案"]');
  assert.ok(choice);
  choice.value = 'scheme:scheme-shared';
  choice.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  const promptLine = choice.closest('.tle-companion-field');
  const promptToggle = promptLine?.querySelector('input[type="checkbox"]');
  assert.ok(promptToggle);
  promptToggle.checked = true;
  promptToggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  const savePlan = [...saveEditor.querySelectorAll('button')]
    .find(button => button.textContent.trim() === '保存方案');
  assert.ok(savePlan, 'The plan editor needs its existing save action.');
  savePlan.click();
  assert.equal(dom.window.document.getElementById('tle-quick-picker'), null,
    'Successful save closes the editor.');
  const savedPlans = JSON.parse(dom.window.localStorage.getItem('tle.companion.v1')).plans;
  const newPlan = savedPlans.find(plan => plan.name === '新方案');
  assert.ok(newPlan, 'The companion plan should be persisted.');
  assert.deepEqual(newPlan.fields.promptEntries.byRole['role.png'], {
    mode: 'shared', presetName: 'Preset A', schemeId: 'scheme-shared',
  }, 'Choosing a named scheme must preserve the existing storage schema.');

  page.querySelector('[data-companion-action="manager"]').click();
  const reopenedManager = dom.window.document.getElementById('tle-quick-picker');
  const savedCard = [...reopenedManager.querySelectorAll('.tle-companion-plan')]
    .find(card => card.textContent.includes('新方案'));
  assert.ok(savedCard, 'The stored plan must remain accessible for editing.');
  const editPlan = [...savedCard.querySelectorAll('button')]
    .find(button => button.textContent.trim() === '编辑');
  assert.ok(editPlan);
  editPlan.click();
  await new Promise(resolve => dom.window.setTimeout(resolve, 300));
  const reopenedEditor = dom.window.document.getElementById('tle-quick-picker');
  const reopenedChoice = reopenedEditor?.querySelector('[aria-label="预设条目方案"]');
  assert.ok(reopenedChoice);
  assert.equal(reopenedChoice.value, 'scheme:scheme-shared');
  assert.deepEqual([...reopenedChoice.options].map(option => option.textContent), [
    '自定义方案', 'Shared prompt scheme', '跟随预设默认方案',
  ], 'Only schemes matching the role plan preset should appear after reopening.');
  assert.equal(reopenedEditor.querySelector('[aria-label="选择已保存的条目方案"]'), null);
  reopenedEditor.querySelector('.tle-quick-close').click();
  await new Promise(resolve => dom.window.setTimeout(resolve, 0));

  const storedBeforeStop = dom.window.localStorage.getItem('tle.companion.v1');
  assert.equal(JSON.parse(storedBeforeStop).plans[0].id, 'plan-1');
  assert.equal(JSON.parse(storedBeforeStop).promptBaselines['Preset A'].entryA, true);

  await core.stop('session.companion');
  assert.equal(pageRegistry.core.get('session.companion'), null);
  assert.equal(dom.window.document.getElementById('tle-session-companion-style'), null);
  assert.equal(dom.window.document.getElementById('tle-quick-picker'), null);
  assert.equal(eventSource.count('chat-changed'), 0);
  assert.equal(eventSource.count('chat-loaded'), 0);
  assert.equal(eventSource.count('generation-ended'), 0);
  assert.equal(eventSource.count('generation-stopped'), 0);
  assert.equal(eventSource.count('settings-updated'), 0);
  assert.equal(eventSource.count('preset-renamed'), 0);
  assert.equal(dom.window.localStorage.getItem('tle.companion.v1'), storedBeforeStop,
    'Stopping the module must preserve the existing schema and user data.');

  pageUI.destroy();
  await core.destroy();
  dom.window.close();
});
