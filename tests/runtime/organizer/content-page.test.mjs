import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createSillyTavernAdapter, createTauriTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { createHostService } from '../../../runtime/core/host-service.js';
import { createOrganizerContentPage } from '../../../runtime/features/organizer/content/page.js';
import { createBatchClient } from '../../../runtime/features/organizer/content/batch-runtime.js';
import { ttHash } from '../../../runtime/features/organizer/content/batch-tt.js';

function context() {
  const account = new Map();
  return {
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'test' }),
    accountStorage: {
      getItem(key) { return account.get(key) ?? null; },
      setItem(key, value) { account.set(key, String(value)); },
    },
    powerUserSettings: {},
  };
}

test('Organizer content page mounts inside its host surface, loads scoped config and disposes deterministically', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/',
    pretendToBeVisual: true,
  });
  Object.defineProperty(dom.window, 'indexedDB', { configurable: true, value: new IDBFactory() });
  const state = context();
  dom.window.SillyTavern = { getContext: () => state };
  const fetched = [];
  dom.window.fetch = async (url, init = {}) => {
    fetched.push({ url: String(url), method: init.method || 'GET' });
    return { ok: true, status: 200 };
  };
  const adapter = createSillyTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const moduleController = new dom.window.AbortController();
  const host = service.createModuleView({ id: 'organizer', signal: moduleController.signal });

  const runtime = host.getOrganizerContentRuntime();
  assert.equal(runtime.kind, 'st');
  await runtime.fetchAsset('/characters/role.png');
  assert.equal(fetched[0].url, 'https://st.test/characters/role.png');
  assert.throws(() => runtime.fetchAsset('/api/settings/get'), /资源图片读取目标/);
  assert.throws(() => runtime.fetchAsset('/characters/role.png', { method: 'POST' }), /资源图片读取目标/);

  const store = host.getOrganizerContentConfigStore();
  await store.set('gbr:account-1:batch-config', { rules: [{ find: 'old', replace: 'new' }], combinations: {} });
  assert.deepEqual(await store.get('gbr:account-1:batch-config'), {
    rules: [{ find: 'old', replace: 'new' }], combinations: {},
  });
  await assert.rejects(store.get('unrelated-key'), /存储键无效/);

  const busy = [];
  const page = createOrganizerContentPage({
    host,
    signal: moduleController.signal,
    scopeState: () => ({ module: 'chat', entries: [], filtered: [], selected: new Set() }),
    onBusy: value => busy.push(value),
  });
  dom.window.document.body.append(page.element);
  page.element.hidden = false;
  assert.equal(await page.activate(), true);
  const sidebar = page.element.querySelector('.tle-content-sidebar');
  const sidebarScroll = page.element.querySelector('.tle-content-sidebar-scroll');
  assert.ok(sidebar, 'Find/Replace settings mount in a dedicated left sidebar');
  assert.ok(sidebarScroll?.contains(page.element.querySelector('.tle-content-search-row')));
  assert.ok(sidebarScroll?.contains(page.element.querySelector('.tle-content-controls')));
  assert.ok(sidebar.contains(page.element.querySelector('.tle-content-backup-footer')));
  assert.equal(sidebarScroll.contains(page.element.querySelector('.tle-content-backup-footer')), false,
    'backup/restore remains pinned outside the sidebar scroll area');
  const findField = page.element.querySelector('.tle-content-find-row .tle-content-field');
  assert.equal(findField?.tagName, 'LABEL');
  assert.equal(findField?.querySelector('.tle-content-field-label'), null);
  assert.equal(findField?.querySelector('input')?.getAttribute('aria-label'), '查找内容');
  assert.ok(page.element.querySelector('.tle-content-scope-control .tle-content-scope-select')?.hidden);
  assert.equal(page.element.querySelectorAll('.tle-content-scope-control button').length, 3);
  assert.equal(page.element.querySelectorAll('.tle-content-primary-actions button').length, 2);
  assert.ok(page.element.querySelector('.tle-content-rule-details > summary > .tle-content-chevron'));
  assert.ok(page.element.querySelector('.tle-content-path-details > summary > .tle-content-chevron'));
  const resultsPanel = page.element.querySelector('.tle-content-results-panel');
  assert.ok(resultsPanel, 'results occupy an independent right-side workbench');
  assert.ok(resultsPanel.contains(page.element.querySelector('.tle-content-confirm')));
  const selectionTools = page.element.querySelector('.tle-content-results-header .tle-content-selection-tools');
  assert.ok(selectionTools, 'result selection actions belong beside the result heading, not in the setup controls');
  assert.equal(selectionTools.closest('.tle-content-controls'), null);
  const contentStyle = dom.window.document.getElementById('tle-v3-organizer-content-style')?.textContent || '';
  assert.equal(contentStyle.includes('grid-template-columns: minmax(320px, 376px) minmax(0, 1fr)'), true,
    'desktop uses a fixed-width control sidebar and a flexible results workbench');
  assert.equal(contentStyle.includes('.tle-content-search-row {\n  display: flex;\n  flex: 0 0 auto;\n  flex-direction: column;'), true,
    'find and replace fields stack vertically inside the compact sidebar');
  assert.equal(contentStyle.includes('@media (max-width: 1023px)'), true,
    'the two-pane layout stacks on mobile and narrow tablet widths');
  assert.match(contentStyle, /summary\s*\{[^}]*display:\s*flex;/,
    'disclosure summary is a flex container');
  assert.match(contentStyle, /summary > \.tle-content-chevron\s*\{[^}]*display:\s*flex;[^}]*font-size:\s*clamp\(12px, 0\.8em, 14px\);/,
    'disclosure chevrons use the requested bounded font size');
  const inputRuleStart = contentStyle.indexOf(':is(input, select, textarea)');
  const inputRuleEnd = contentStyle.indexOf('}', inputRuleStart);
  const inputRule = contentStyle.slice(inputRuleStart, inputRuleEnd);
  assert.equal(inputRule.includes('padding:'), false,
    'native inputs, selects and textareas retain Tavern theme-owned control skins');
  assert.equal(state.accountStorage.getItem('global-batch-replace-browser-key')?.length > 0, true);
  assert.deepEqual(busy, [true, false]);

  page.dispose();
  assert.equal(dom.window.document.getElementById('tle-v3-organizer-content-style'), null);
  moduleController.abort();
  dom.window.close();
});

test('Organizer content runtime remains unavailable to other modules and TT client uses the scoped ABI v2 bridge', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://tt.test/' });
  Object.defineProperty(dom.window, 'indexedDB', { configurable: true, value: new IDBFactory() });
  const state = context();
  dom.window.SillyTavern = { getContext: () => state };
  const requests = [];
  const ttResponses = {
    '/api/settings/get': {
      settings: JSON.stringify({ power_user: { personas: {} }, world_names: [] }),
      world_names: [],
    },
    '/api/characters/all': [{ avatar: 'alice.png' }],
    '/api/groups/all': [],
  };
  dom.window.fetch = async (url, init = {}) => {
    requests.push({ url: String(url), method: init.method || 'GET', signal: init.signal });
    const path = String(url);
    return {
      ok: true,
      status: 200,
      async text() { return JSON.stringify(ttResponses[path] ?? {}); },
    };
  };
  const storeCalls = [];
  let dataset = null;
  const store = {
    async tryGetJson(args) { storeCalls.push(['tryGetJson', args]); return { found: dataset !== null, value: dataset }; },
    async getJson(args) { storeCalls.push(['getJson', args]); return dataset; },
    async setJson(args) { storeCalls.push(['setJson', args]); if (args.key === 'dataset') dataset = args.value; return true; },
    async listKeys(args) { storeCalls.push(['listKeys', args]); return []; },
    async getBlob(args) { storeCalls.push(['getBlob', args]); return new Blob(); },
    async setBlob(args) { storeCalls.push(['setBlob', args]); return true; },
  };
  const invokeCalls = [];
  dom.window.__TAURITAVERN__ = {
    abiVersion: 2,
    ready: Promise.resolve(true),
    api: { extension: { store } },
    invoke: {
      safeInvoke: async (name, args) => {
        invokeCalls.push({ name, args });
        if (name === 'list_recent_chat_summaries') {
          return [{
            character_name: 'alice',
            file_name: 'session.jsonl',
            file_size: 4096,
            message_count: 12,
            preview: 'A real TT summary DTO fixture',
            date: 1796486400,
            chat_id: 'chat-alice-session',
          }];
        }
        throw new Error('Unexpected TT invoke: ' + name);
      },
    },
  };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'mobile' };

  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const moduleController = new dom.window.AbortController();
  const signal = moduleController.signal;
  const organizer = service.createModuleView({ id: 'organizer', signal });
  const runtime = organizer.getOrganizerContentRuntime();
  assert.equal(runtime.kind, 'tt');
  assert.equal(runtime.tt.abiVersion, 2);
  assert.equal(runtime.tt.hostKind, 'mobile');
  assert.equal(typeof runtime.tt.store.tryGetJson, 'function');
  assert.equal(typeof runtime.tt.invoke.safeInvoke, 'function');
  assert.throws(() => runtime.tt.invoke.safeInvoke('delete_arbitrary_file'), /不允许在当前 TT 宿主调用该命令/);
  assert.throws(() => runtime.tt.invoke.safeInvoke('get_runtime_paths'), /不允许在当前 TT 宿主调用该命令/);
  await runtime.fetchAsset('/User%20Avatars/persona.png');
  assert.equal(requests[0].url, 'https://tt.test/User%20Avatars/persona.png');

  const client = await createBatchClient({ context: () => organizer.getOrganizerContentContext() }, runtime, signal);
  assert.equal(client.host, 'tt');
  assert.equal(storeCalls[0][0], 'tryGetJson');
  assert.equal(storeCalls[0][1].namespace, 'global-batch-replace');
  assert.equal(storeCalls[1][0], 'setJson');
  assert.equal(storeCalls[1][1].key, 'dataset');
  const inventory = await client.call('inventory');
  assert.equal(inventory.host, 'tt');
  const chatResource = inventory.resources.find(resource => resource.adapter === 'chat' && !resource.group);
  assert.deepEqual(chatResource, {
    id: 'tt:chat:alice:session',
    adapter: 'chat',
    characterId: 'alice',
    fileName: 'session',
    characterOwner: 'tt:character:alice.png',
    relative: '聊天 · alice/session.jsonl',
    label: '聊天 · alice/session.jsonl',
  });
  assert.deepEqual(invokeCalls, [{
    name: 'list_recent_chat_summaries',
    args: { include_metadata: false, max_entries: 10001, pinned: [] },
  }]);
  const apiRequests = requests.filter(request => request.url.startsWith('/api/'));
  assert.deepEqual(apiRequests.map(request => request.url), [
    '/api/settings/get', '/api/characters/all', '/api/groups/all',
  ]);
  assert.ok(apiRequests.every(request => request.signal === signal));
  client.destroy();
  await assert.rejects(client.call('inventory'), /已销毁/);

  const other = service.createModuleView({ id: 'session.mask', signal });
  assert.throws(() => other.getOrganizerContentRuntime(), /无权访问/);
  assert.throws(() => other.getOrganizerContentConfigStore(), /无权访问/);
  dom.window.close();
});



test('TT desktop inventory follows the desktop-only runtime paths DTO and recent character chat DTO', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://tt-desktop.test/' });
  Object.defineProperty(dom.window, 'indexedDB', { configurable: true, value: new IDBFactory() });
  const state = context();
  dom.window.SillyTavern = { getContext: () => state };
  const requests = [];
  const settings = { power_user: { personas: {} }, world_names: [] };
  let groupChatPayload = [{ name: 'User', is_user: true, mes: '原始群聊内容' }];
  dom.window.fetch = async (url, init = {}) => {
    const path = String(url);
    requests.push({
      path, method: init.method || 'GET', signal: init.signal,
      body: init.body ? JSON.parse(init.body) : null,
    });
    if (path === '/api/chats/group/get') {
      return { ok: true, status: 200, async text() { return JSON.stringify(groupChatPayload); } };
    }
    if (path === '/api/chats/group/save') {
      groupChatPayload = JSON.parse(init.body).chat;
      return { ok: true, status: 200, async text() { return JSON.stringify({ ok: true }); } };
    }
    const responses = {
      '/api/settings/get': { settings: JSON.stringify(settings), world_names: [] },
      '/api/characters/all': [{ avatar: 'alice.png' }],
      '/api/groups/all': [{ id: 'group-1', name: 'Group', chats: ['session.jsonl'] }],
    };
    return {
      ok: true,
      status: 200,
      async text() { return JSON.stringify(responses[path] ?? {}); },
    };
  };

  const storeCalls = [];
  let dataset = null;
  const store = {
    async tryGetJson(args) {
      storeCalls.push(['tryGetJson', args]);
      return { found: dataset !== null, value: dataset };
    },
    async getJson(args) {
      storeCalls.push(['getJson', args]);
      return dataset;
    },
    async setJson(args) {
      storeCalls.push(['setJson', args]);
      if (args.key === 'dataset') dataset = args.value;
      return true;
    },
    async listKeys(args) { storeCalls.push(['listKeys', args]); return []; },
    async getBlob(args) { storeCalls.push(['getBlob', args]); return new Blob(); },
    async setBlob(args) { storeCalls.push(['setBlob', args]); return true; },
  };

  const invokeCalls = [];
  dom.window.__TAURITAVERN__ = {
    abiVersion: 2,
    ready: Promise.resolve(),
    api: { extension: { store } },
    invoke: {
      safeInvoke: async (name, args) => {
        invokeCalls.push({ name, args });
        if (name === 'get_runtime_paths') {
          return {
            mode: 'standard',
            data_root: 'C:/TauriTavern/data',
            configured_data_root: null,
            migration_pending: false,
            migration_error: null,
          };
        }
        if (name === 'list_recent_chat_summaries') {
          return [{
            character_name: 'alice',
            file_name: 'session.jsonl',
            file_size: 4096,
            message_count: 12,
            preview: 'A real TT summary DTO fixture',
            date: 1796486400,
            chat_id: 'chat-alice-session',
          }];
        }
        throw new Error('Unexpected TT invoke: ' + name);
      },
    },
  };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'desktop', platform: 'windows' };

  const adapter = await createTauriTavernAdapter(dom.window, dom.window.document);
  const service = createHostService(adapter);
  const moduleController = new dom.window.AbortController();
  const organizer = service.createModuleView({ id: 'organizer', signal: moduleController.signal });
  const runtime = organizer.getOrganizerContentRuntime();
  const client = await createBatchClient({ context: () => organizer.getOrganizerContentContext() }, runtime, moduleController.signal);
  const inventory = await client.call('inventory');

  assert.equal(client.root, 'C:/TauriTavern/data');
  assert.deepEqual(invokeCalls.map(call => call.name), [
    'get_runtime_paths',
    'get_runtime_paths',
    'list_recent_chat_summaries',
  ]);
  assert.deepEqual(invokeCalls[2].args, {
    include_metadata: false,
    max_entries: 10001,
    pinned: [],
  });
  const chatResource = inventory.resources.find(resource => resource.adapter === 'chat' && !resource.group);
  assert.equal(chatResource.id, 'tt:chat:alice:session');
  assert.equal(chatResource.characterOwner, 'tt:character:alice.png');
  assert.equal(chatResource.relative, '聊天 · alice/session.jsonl');

  // Group chats are catalogued from the native GroupDto.chats field. Their
  // resource identity stays distinct even when the filename matches a
  // character chat, and reads/writes use the native group-chat HTTP routes.
  const groupChatResource = inventory.resources.find(resource => resource.group === true);
  assert.deepEqual(groupChatResource, {
    id: 'tt:group-chat:session',
    adapter: 'chat',
    group: true,
    fileName: 'session',
    relative: '群聊 · session.jsonl',
    label: '群聊 · session.jsonl',
  });
  assert.notEqual(groupChatResource.id, chatResource.id);
  const beforeGroupChat = await client.read(groupChatResource);
  assert.deepEqual(beforeGroupChat, [{ name: 'User', is_user: true, mes: '原始群聊内容' }]);
  const afterGroupChat = [{ name: 'User', is_user: true, mes: '修改后的群聊内容' }];
  await client.write(groupChatResource, afterGroupChat, await ttHash(beforeGroupChat));
  assert.deepEqual(groupChatPayload, afterGroupChat);
  assert.deepEqual(requests.find(request => request.path === '/api/chats/group/get').body, {
    id: 'session', allow_not_found: false,
  });
  assert.deepEqual(requests.find(request => request.path === '/api/chats/group/save').body, {
    id: 'session', chat: afterGroupChat, force: false,
  });
  assert.ok(requests.every(request => request.signal === moduleController.signal));

  client.destroy();
  moduleController.abort();
  dom.window.close();
});

test('ST batch client uses only the registered local plugin route and propagates module cancellation', async () => {
  const controller = new AbortController();
  const requests = [];
  const host = {
    kind: 'st',
    async fetch(path, init = {}) {
      requests.push({ path, init });
      return {
        ok: true,
        status: 200,
        async json() { return { resources: [], owners: [], scopes: {}, host: 'st' }; },
      };
    },
  };
  const bridge = { context: () => ({ getRequestHeaders: () => ({ 'X-CSRF-Token': 'test' }) }) };
  const client = await createBatchClient(bridge, host, controller.signal);
  const inventory = await client.call('inventory');
  assert.equal(inventory.host, 'st');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].path, '/api/plugins/global-batch-replace/inventory');
  assert.equal(requests[0].init.method, 'POST');
  assert.equal(requests[0].init.signal, controller.signal);

  const missing = await createBatchClient(bridge, {
    kind: 'st',
    async fetch(path, init) {
      requests.push({ path, init });
      return { ok: false, status: 404, async json() { return {}; } };
    },
  }, controller.signal);
  await assert.rejects(missing.call('inventory'), /请安装 plugins\/global-batch-replace/);
  controller.abort();
});

test('Find/Replace delegates every button to the host theme, including preview, rules and restore', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://st.test/' });
  const win = dom.window;
  const abort = new win.AbortController();
  const ctx = context();
  const match = { id: 'hit', start: 0, end: 1, rule: 0 };
  const responses = {
    inventory: { resources: [{ id: 'w', adapter: 'world', name: '示例' }], owners: [],
      supportedScopes: ['world'], capabilities: { selectedRestore: true, zipImport: true } },
    scan: { id: 'job' },
    status: { scanned: 1, total: 1, matches: 1, status: 'ready', files: [{ id: 'w', count: 1 }] },
    preview: { rows: [{ ...match, label: '示例', field: '条目', scope: 'world', context: { text: 'A', matches: [match] } }] },
    backups: [{ id: 'snapshot', status: 'complete', files: [{ path: 'example.json', state: 'committed' }] }],
    cancel: {},
  };
  const host = {
    hostWindow: win, hostDocument: win.document, getOrganizerContentContext: () => ctx,
    getLegacySessionStorageItem: () => null,
    getOrganizerContentConfigStore: () => ({ get: async () => ({}), set: async () => {} }),
    getOrganizerContentRuntime: () => ({ kind: 'st', async fetch(path) {
      const key = path.split('/').at(-1);
      assert.ok(Object.hasOwn(responses, key), 'must never write data');
      return { ok: true, json: async () => responses[key] };
    } }),
  };
  const page = createOrganizerContentPage({ host, signal: abort.signal,
    scopeState: () => ({ module: 'chat', entries: [], filtered: [], selected: new Set() }) });
  const root = page.element;
  win.document.body.append(root);
  root.hidden = false;
  const get = selector => root.querySelector(selector);
  function checkSkin() {
    const buttons = [...root.querySelectorAll('button')];
    assert.ok(buttons.length >= 12);
    for (const button of buttons) {
      assert.ok(button.matches('button[type="button"].menu_button.menu_button_icon'), button.textContent);
      assert.equal(button.style.background, '');
      assert.equal(button.style.color, '');
    }
    assert.doesNotMatch(win.document.getElementById('tle-v3-organizer-content-style').textContent,
      /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i);
  }
  const click = async label => {
    const button = [...root.querySelectorAll('button')].find(b => b.textContent === label);
    assert.ok(button && !button.disabled, label);
    button.click();
    await new Promise(resolve => setTimeout(resolve, 0));
  };
  try {
    assert.equal(await page.activate(), true);
    checkSkin();
    get('.tle-content-rule-details').open = true;
    await click('添加规则');
    assert.ok(get('.tle-content-rule button'));
    checkSkin();
    await click('删除规则');
    for (const [selector, value] of [['.tle-content-find-row input', 'A'], ['.tle-content-replace-row input', 'B']]) {
      get(selector).value = value;
      get(selector).dispatchEvent(new win.Event('input'));
    }
    await click('立即查找');
    await click('预览替换');
    assert.ok(get('[data-content-key] > summary.tle-v3-resource-row'));
    assert.equal(get('.tle-content-confirm').hidden, false);
    checkSkin();
    const choice = get('.tle-content-match input');
    assert.equal(choice.disabled, false);
    assert.equal(get('.tle-content-results').inert, false);
    choice.click();
    assert.equal(get('.tle-content-confirm').hidden, true);
    await click('备份与恢复');
    await click('恢复所选资源…');
    assert.ok(get('.tle-content-backups').textContent.includes('确认检查并恢复'));
    checkSkin();
  } finally {
    page.dispose();
    abort.abort();
    win.close();
  }
});
