import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createCoreRuntime } from '../../../runtime/core/index.js';
import { createHostService } from '../../../runtime/core/host-service.js';
import { createChatContextService } from '../../../runtime/core/chat-context.js';
import { createSessionPageRegistry } from '../../../runtime/core/session-pages.js';
import { definition as sessionMask } from '../../../runtime/features/session-mask/entry.js';

function makeMessage(win, id, kind, text) {
  const message = win.document.createElement('div');
  message.className = 'mes';
  message.id = 'mes-' + id;
  message.setAttribute('mesid', String(id));
  if (kind === 'user') message.setAttribute('is_user', 'true');
  if (kind === 'system') message.setAttribute('is_system', 'true');

  const block = win.document.createElement('div');
  block.className = 'mes_block';
  const heading = win.document.createElement('div');
  heading.className = 'ch_name';
  const outer = win.document.createElement('div');
  outer.className = 'flex-container';
  const inner = win.document.createElement('div');
  inner.className = 'flex-container';
  const name = win.document.createElement('span');
  name.className = 'name_text';
  name.textContent = 'Original ' + id;
  inner.append(name);
  outer.append(inner);
  heading.append(outer);
  block.append(heading);

  const body = win.document.createElement('div');
  body.className = 'mes_text';
  body.append(win.document.createTextNode(text));
  const avatarWrap = win.document.createElement('div');
  avatarWrap.className = 'mesAvatarWrapper';
  const avatar = win.document.createElement('img');
  avatar.src = 'original-' + id + '.png';
  avatarWrap.append(avatar);
  message.append(block, body, avatarWrap);
  return { message, body, name, avatar };
}

function makePlan(id, name, overrides = {}) {
  return {
    id,
    name,
    userName: '匿名用户',
    charName: '匿名角色',
    globalScope: { mode: 'all', count: '5', start: '', end: '' },
    bodyRule: { enabled: false, replace: '[整楼隐藏]' },
    floorRules: [],
    textRules: [{ find: 'secret', replace: '[已替换]', regex: false, caseInsensitive: false }],
    avatarAssets: { user: '', char: '' },
    avatarNames: { user: '', char: '' },
    ...overrides,
  };
}

async function waitFor(predicate, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  return Boolean(predicate());
}

function createHarness() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>' +
    '<section id="tle-chat-tools-panel"><nav class="tle-chat-tools-tabs"></nav>' +
    '<section class="tle-chat-tools-page" data-chat-tools-page="tools"></section></section>' +
    '<main id="chat"></main></body></html>',
    { url: 'https://st.test/', pretendToBeVisual: true }
  );
  const win = dom.window;
  // JSDOM does not implement the native dialog top layer.
  win.HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  win.HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
    this.dispatchEvent(new win.Event('close'));
  };
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  let urlSequence = 0;
  const objectUrls = new Map();
  Object.defineProperty(win.URL, 'createObjectURL', {
    configurable: true,
    value(blob) { const url = 'blob:mask-' + (++urlSequence); objectUrls.set(url, blob); return url; },
  });
  Object.defineProperty(win.URL, 'revokeObjectURL', {
    configurable: true,
    value(url) { objectUrls.delete(url); },
  });

  const first = makeMessage(win, 0, 'user', 'User secret');
  const second = makeMessage(win, 1, 'char', 'Character secret');
  const originalButton = win.document.createElement('button');
  originalButton.textContent = 'native control';
  second.body.append(originalButton);
  const chat = win.document.getElementById('chat');
  chat.replaceChildren(first.message, second.message);
  const messages = [
    { mes: 'User secret', is_user: true, is_system: false },
    { mes: 'Character secret', is_user: false, is_system: false },
  ];
  let chatKey = 'character:0:chat-a';
  let snapshotReads = 0;
  let identityReads = 0;
  const eventListeners = new Map();
  const originalMutationObserver = win.MutationObserver;
  let activeObservers = 0;
  win.MutationObserver = class TrackedMutationObserver extends originalMutationObserver {
    constructor(callback) { super(callback); this.active = true; activeObservers++; }
    disconnect() {
      if (this.active) { this.active = false; activeObservers--; }
      return super.disconnect();
    }
  };

  const adapter = {
    hostWindow: win,
    hostDocument: win.document,
    getInfo: () => ({ id: 'st', hostKind: 'web' }),
    getHostKind: () => 'web',
    getChatSnapshot: () => {
      snapshotReads++;
      return Object.freeze({
        chatKey,
        ownerType: 'character',
        ownerId: '0',
        currentChatId: chatKey.endsWith('chat-a') ? 'chat-a' : 'chat-b',
        lastMessageId: messages.length - 1,
        chat: Object.freeze(messages.map(message => Object.freeze({ ...message }))),
      });
    },
    getChatIdentity: () => {
      identityReads++;
      return Object.freeze({
        chatKey,
        ownerType: 'character',
        ownerId: '0',
        currentChatId: chatKey.endsWith('chat-a') ? 'chat-a' : 'chat-b',
        lastMessageId: messages.length - 1,
      });
    },
    getCurrentRole: () => ({ id: '0', name: 'Test Character' }),
    isGenerating: () => false,
    executeSlashCommand: async command => ({ isError: false, command }),
    subscribe(eventKey, handler) {
      if (!eventListeners.has(eventKey)) eventListeners.set(eventKey, new Set());
      const handlers = eventListeners.get(eventKey);
      handlers.add(handler);
      return () => {
        handlers.delete(handler);
        if (!handlers.size) eventListeners.delete(eventKey);
      };
    },
    observeChatRoot: () => () => true,
  };
  const emit = eventKey => {
    for (const handler of [...(eventListeners.get(eventKey) || [])]) handler();
  };

  win.localStorage.setItem('tle.maskHero.enabled', 'true');
  win.localStorage.setItem('tle.maskHero.plans.v1', JSON.stringify([
    makePlan('partial', 'Partial replacement'),
    makePlan('whole', 'Whole message replacement', {
      bodyRule: { enabled: true, replace: '[整楼隐藏]' },
      textRules: [],
    }),
  ]));

  const pageRegistry = createSessionPageRegistry();
  pageRegistry.core.register({ id: 'tools', label: '会话工具', order: 10 });
  const hostService = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    coreVersion: '0.3.380',
    storage: win.localStorage,
    AbortController: win.AbortController,
    services: {
      host: hostService,
      'session-pages': pageRegistry.service,
      'chat-context': chatContext,
    },
  });
  let api = null;
  core.register({
    ...sessionMask,
    init(context) {
      const instance = sessionMask.init(context);
      api = instance.api;
      return instance;
    },
  });

  return {
    dom, win, messages, first, second, originalButton, objectUrls,
    eventListeners, pageRegistry, chatContext, hostService, adapter, core, emit,
    get activeObservers() { return activeObservers; },
    get chatReadCounts() { return { snapshotReads, identityReads }; },
    resetChatReadCounts() { snapshotReads = 0; identityReads = 0; },
    get api() { return api; },
    setChatKey(value) { chatKey = value; },
    async start() {
      await core.start('session.mask');
      assert.equal(core.getStatus('session.mask').status, 'active');
      const panel = win.document.getElementById('tle-chat-tools-panel');
      let activePage = 'tools';
      const ui = pageRegistry.core.mountUI(panel, {
        getActivePage: () => activePage,
        onFallback: id => { activePage = id; ui?.setActive(id); },
      });
      activePage = 'session.mask';
      assert.equal(ui.setActive(activePage), true);
      await waitFor(() => panel.querySelector('[data-chat-tools-page="session.mask"] [data-mask-plan-select]'));
      const page = panel.querySelector('[data-chat-tools-page="session.mask"]');
      assert.ok(page);
      return { ui, page, panel };
    },
    async destroy(ui) {
      if (core.getStatus('session.mask')?.status === 'active') await core.stop('session.mask');
      ui?.destroy();
      await core.destroy();
      pageRegistry.core.destroy();
      chatContext.destroy();
      dom.window.close();
    },
  };
}

test('Session Mask is an independent Core API v3 package with reversible display-only transformations', { timeout: 15000 }, async () => {
  assert.equal(sessionMask.id, 'session.mask');
  assert.equal(sessionMask.apiVersion, 3);
  assert.equal(sessionMask.version, '1.0.3');
  assert.equal(sessionMask.dependencies, undefined);
  const harness = createHarness();
  let ui = null;
  try {
    const mounted = await harness.start();
    ui = mounted.ui;
    const { page } = mounted;
    assert.equal(page.firstElementChild?.tagName, 'SMALL');
    assert.match(page.firstElementChild?.textContent || '', /卸除后恢复原显示/);
    assert.equal(harness.api.getStatus().enabled, true);
    assert.equal(harness.api.getStatus().planCount, 2);

    const choosePlan = id => {
      const select = page.querySelector('[data-mask-plan-select]');
      select.value = id;
      select.dispatchEvent(new harness.win.Event('change', { bubbles: true }));
    };
    choosePlan('partial');
    page.querySelector('[data-mask-hero-action="apply"]').click();

    assert.equal(await waitFor(() =>
      harness.first.name.textContent === '匿名用户' &&
      harness.second.name.textContent === '匿名角色' &&
      harness.first.body.textContent === 'User [已替换]' &&
      harness.second.body.textContent === 'Character [已替换]native control'
    ), true, 'the selected plan should replace rendered names and matching text only; status=' +
      (page.querySelector('[data-mask-hero-status]')?.textContent || '<missing>') +
      '; applied=' + JSON.stringify(harness.api.getStatus()) +
      '; actualNames=' + JSON.stringify([harness.first.name.textContent, harness.second.name.textContent]) +
      '; actualBodies=' + JSON.stringify([harness.first.body.textContent, harness.second.body.textContent]));
    assert.equal(harness.activeObservers, 1);
    assert.equal(harness.api.getStatus().applied, true);
    assert.equal(harness.messages[0].mes, 'User secret');
    assert.equal(harness.messages[1].mes, 'Character secret',
      'the underlying Tavern chat snapshot must remain unchanged');

    page.querySelector('[data-mask-hero-action="restore"]').click();
    assert.equal(harness.first.name.textContent, 'Original 0');
    assert.equal(harness.second.name.textContent, 'Original 1');
    assert.equal(harness.first.body.textContent, 'User secret');
    assert.equal(harness.second.body.textContent, 'Character secretnative control');
    assert.equal(harness.activeObservers, 0);
    assert.equal(harness.api.getStatus().applied, false);

    choosePlan('whole');
    page.querySelector('[data-mask-hero-action="apply"]').click();
    assert.equal(await waitFor(() => harness.second.body.textContent === '[整楼隐藏]'), true);
    assert.equal(harness.originalButton.isConnected, false,
      'whole-message masking detaches original nodes instead of destroying them');
    assert.equal(harness.messages[1].mes, 'Character secret');

    harness.resetChatReadCounts();
    harness.setChatKey('character:0:chat-b');
    harness.emit('CHAT_CHANGED');
    assert.equal(await waitFor(() =>
      harness.second.body.textContent === 'Character secretnative control' &&
      harness.originalButton.isConnected &&
      harness.activeObservers === 0
    ), true, 'a real chat switch must restore the original DOM and disconnect the observer');
    assert.equal(harness.api.getStatus().applied, false);
    assert.equal(harness.chatReadCounts.snapshotReads, 0,
      'Session Mask lifecycle cleanup must use the event identity instead of requesting a full chat snapshot');
    assert.ok(harness.chatReadCounts.identityReads > 0,
      'the lifecycle event must carry the lightweight chat identity');

    choosePlan('partial');
    page.querySelector('[data-mask-hero-action="apply"]').click();
    assert.equal(await waitFor(() => harness.api.getStatus().applied), true);
    const editButton = harness.win.document.createElement('button');
    editButton.className = 'mes_edit_button';
    harness.first.message.append(editButton);
    editButton.dispatchEvent(new harness.win.MouseEvent('pointerdown', { bubbles: true }));
    assert.equal(await waitFor(() => !harness.api.getStatus().applied), true,
      'entering the native edit flow must remove the reversible display layer first');
    assert.equal(harness.first.body.textContent, 'User secret');
    assert.equal(harness.activeObservers, 0);

    harness.api.setEnabled(false);
    assert.equal(harness.api.getStatus().enabled, false);
    assert.equal(harness.pageRegistry.core.get('session.mask').visible, false);
    assert.equal(page.querySelector('[data-mask-hero-root]') !== null, true);
    assert.equal(harness.win.localStorage.getItem('tle.maskHero.enabled'), 'false');

    await harness.core.stop('session.mask');
    assert.equal(harness.pageRegistry.core.get('session.mask'), null);
    assert.equal(harness.activeObservers, 0);
    assert.equal(harness.eventListeners.size, 0);
    assert.equal(harness.win.document.getElementById('tle-session-mask-style'), null);
    assert.equal(harness.api.getStatus().enabled, false);
    ui.destroy();
    ui = null;
  } finally {
    await harness.destroy(ui);
  }
});

test('Session Mask keeps existing avatar assets in the same legacy database and closes owned access on stop', async () => {
  const harness = createHarness();
  const controller = new harness.win.AbortController();
  try {
    await harness.core.start('session.mask');
    const externalHostService = createHostService(harness.adapter);
    const hostView = externalHostService.createModuleView({
      id: 'session.mask',
      signal: controller.signal,
    });
    const assets = hostView.getLegacyAssetStore();
    const record = {
      id: 'mask-existing-asset',
      blob: new Blob(['existing-image'], { type: 'image/png' }),
      type: 'image/png',
      name: 'existing.png',
      createdAt: 1,
    };

    await assets.put(record);
    const stored = await assets.get(record.id);
    assert.equal(stored.name, 'existing.png');
    assert.equal(await stored.blob.text(), 'existing-image');
    assert.deepEqual((await assets.list()).map(item => item.id), [record.id]);

    await harness.core.stop('session.mask');
    assert.equal(harness.win.localStorage.getItem('tle.maskHero.enabled'), 'true');
    assert.equal(harness.win.localStorage.getItem('tle.maskHero.plans.v1') !== null, true);
    assert.equal((await assets.get(record.id)).name, 'existing.png',
      'stopping the feature must not delete or migrate existing avatar assets');
    controller.abort();
    assert.throws(() => assets.list(), /模块服务引用已失效/);
  } finally {
    if (!controller.signal.aborted) controller.abort();
    await harness.destroy(null);
  }
});

test('Welcome mounts only the mask editor, masks the assistant and restores on chat entry', async () => {
  const h = createHarness();
  const { win, adapter } = h;
  const doc = win.document;
  const chat = doc.getElementById('chat');
  const readIdentity = adapter.getChatIdentity;
  adapter.getChatIdentity = () => null;
  chat.replaceChildren();
  let ui;
  try {
    const mounted = await h.start();
    ui = mounted.ui;
    const trigger = () => doc.querySelector('[data-tle-welcome-mask]');
    assert.equal(trigger(), null, 'an empty chat is not a welcome screen');
    const welcome = doc.createElement('div');
    welcome.className = 'welcomePanel';
    welcome.innerHTML = '<div class="welcomeHeaderTitle">记录预览</div><div class="welcomeRecent">secret</div>';
    const wrapper = doc.createElement('div');
    wrapper.append(welcome);
    const assistant = makeMessage(win, 0, 'char', 'Hello secret');
    assistant.message.setAttribute('type', 'assistant_message');
    const system = makeMessage(win, 1, 'system', 'system secret');
    const preview = makeMessage(win, 0, 'char', 'preview secret');
    welcome.lastElementChild.append(preview.message);
    h.emit('CHAT_CHANGED');
    chat.append(wrapper, assistant.message, system.message);
    assert.ok(await waitFor(trigger), 'TT can append the welcome shell after the lifecycle event');
    h.emit('CHAT_LOADED');
    assert.equal(doc.querySelectorAll('[data-tle-welcome-mask]').length, 1);
    assert.equal(trigger().parentElement, welcome.firstElementChild);
    trigger().click();
    const modal = doc.querySelector('#tle-welcome-mask[open]');
    assert.ok(modal);
    assert.equal(modal.querySelector('nav, [data-chat-quick-actions], [data-chat-tools-tab]'), null);
    assert.equal(doc.querySelectorAll('[data-mask-hero-root]').length, 1);
    const select = modal.querySelector('[data-mask-plan-select]');
    select.value = 'partial';
    select.dispatchEvent(new win.Event('change', { bubbles: true }));
    const apply = () => modal.querySelector('[data-mask-hero-action="apply"]').click();
    apply();
    assert.equal(assistant.name.textContent, '匿名角色');
    assert.equal(assistant.body.textContent, 'Hello [已替换]');
    assert.equal(system.body.textContent, 'system secret');
    assert.equal(preview.body.textContent, 'preview secret');
    assert.equal(h.api.getStatus().applied, true);
    h.emit('CHAT_LOADED');
    assert.equal(h.api.getStatus().applied, true, 'same welcome screen remains masked');
    modal.querySelector('[data-mask-hero-action="restore"]').click();
    assert.equal(assistant.body.textContent, 'Hello secret');
    apply();
    adapter.getChatIdentity = readIdentity;
    h.emit('CHAT_CHANGED');
    assert.equal(assistant.name.textContent, 'Original 0');
    assert.equal(assistant.body.textContent, 'Hello secret');
    assert.equal(h.api.getStatus().applied, false);
    assert.equal(trigger(), null);
    assert.equal(modal.isConnected, false);
    assert.equal(h.activeObservers, 0);
    chat.replaceChildren(h.first.message, h.second.message);
    mounted.page.querySelector('[data-mask-hero-action="apply"]').click();
    assert.equal(h.second.name.textContent, '匿名角色');
    assert.equal(h.chatReadCounts.snapshotReads, 0);
  } finally { await h.destroy(ui); }
});

test('Welcome trigger ignores message HTML and cleans up on replacement, disable and stop', async () => {
  const h = createHarness();
  const doc = h.win.document;
  const chat = doc.getElementById('chat');
  h.adapter.getChatIdentity = () => null;
  const shell = '<div class="welcomePanel"><div class="welcomeHeaderTitle">Recent chats</div></div>';
  h.first.body.innerHTML = shell;
  let ui;
  try {
    ({ ui } = await h.start());
    const trigger = () => doc.querySelector('[data-tle-welcome-mask]');
    assert.equal(trigger(), null);
    chat.innerHTML = shell;
    assert.ok(await waitFor(trigger));
    trigger().click();
    const dialog = doc.getElementById('tle-welcome-mask');
    dialog.querySelector('[data-mask-hero-action="apply"]').click();
    assert.equal(h.api.getStatus().applied, false);
    chat.innerHTML = shell;
    assert.ok(await waitFor(() => !dialog.isConnected && trigger()));
    h.api.setEnabled(false);
    assert.equal(trigger(), null);
    assert.equal(h.activeObservers, 0);
    h.api.setEnabled(true);
    trigger().click();
    await h.core.stop('session.mask');
    assert.equal(trigger(), null);
    assert.equal(doc.getElementById('tle-welcome-mask'), null);
    assert.equal(h.activeObservers, 0);
    assert.equal(h.eventListeners.size, 0);
  } finally { await h.destroy(ui); }
});
