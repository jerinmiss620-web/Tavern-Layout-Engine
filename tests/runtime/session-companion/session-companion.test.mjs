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
      return name === 'openai' ? { getSelectedPresetName: () => 'Preset A' } : null;
    },
    saveSettingsDebounced: async () => true,
    eventSource,
    eventTypes: {
      CHAT_CHANGED: 'chat-changed',
      CHAT_LOADED: 'chat-loaded',
      GENERATION_ENDED: 'generation-ended',
      GENERATION_STOPPED: 'generation-stopped',
      SETTINGS_UPDATED: 'settings-updated',
    },
    executeSlashCommandsWithOptions: async command => command,
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  return { context, eventSource, adapter: createSillyTavernAdapter(dom.window, dom.window.document) };
}

function makeResourceCatalog() {
  return Object.freeze({
    async list(type) {
      return type === 'worldInfo'
        ? [{ key: JSON.stringify(['world_info', 'book.json']), selectId: 'world_info',
          value: 'book.json', label: 'Test Worldbook', selected: true }]
        : [];
    },
    async apply() { return Object.freeze({ applied: true }); },
  });
}

test('Session Companion runs as an independent Core API v3 package and preserves existing role plans', async () => {
  assert.equal(sessionCompanion.apiVersion, 3);
  assert.equal(sessionCompanion.version, '1.0.0');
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
    plans: [{ id: 'plan-1', name: 'Existing plan', roles: ['role.png'], fields: {} }],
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
    coreVersion: '0.3.378',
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
  assert.equal(sessionCompanion.version, '1.0.0');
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
  assert.equal(dom.window.localStorage.getItem('tle.companion.v1'), storedBeforeStop,
    'Stopping the module must preserve the existing schema and user data.');

  pageUI.destroy();
  await core.destroy();
  dom.window.close();
});
