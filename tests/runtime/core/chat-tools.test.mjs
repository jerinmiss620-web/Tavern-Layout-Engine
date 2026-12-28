import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createChatToolsUI } from '../../../runtime/core/chat-tools.js';

test('Chat Tools restores the master toggle and native quick actions', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body data-tle-external-surface>
    <div id="top-settings-holder">
      <div class="drawer">
        <div class="drawer-toggle"><i class="drawer-icon"></i></div>
        <div class="drawer-content"></div>
      </div>
    </div>
    <div id="options">
      <button id="option_start_new_chat"></button>
      <button id="option_close_chat" class="displayNone"></button>
      <button id="option_close_chat"></button>
      <button id="option_select_chat"></button>
    </div>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  const calls = { new: 0, close: 0, files: 0 };
  win.document.querySelector('#option_start_new_chat').addEventListener('click', () => calls.new++);
  win.document.querySelectorAll('#option_close_chat')[1].addEventListener('click', () => calls.close++);
  win.document.querySelector('#option_select_chat').addEventListener('click', () => calls.files++);
  const registeredPages = [];
  const sessionPages = {
    list: () => [{ id: 'recent', label: '最近聊天', visible: true }],
    register: page => { registeredPages.push(page); return () => true; },
    mountUI: () => ({ setActive: () => true, destroy: () => true }),
    subscribe: () => () => true,
  };
  const chatContextService = {
    createModuleView: () => ({
      getActive: () => ({ chatKey: 'chat-1', characterId: 0 }),
      subscribeLifecycle: () => () => true,
      destroy: () => true,
    }),
  };
  const slashCalls = [];
  let closeSurfaceCalls = 0, closeNavigationCalls = 0;
  const drawerContent = win.document.querySelector('.drawer-content');
  win.document.querySelector('.drawer-icon').addEventListener('click', () => drawerContent.classList.remove('openDrawer'));
  const ui = createChatToolsUI({
    hostWindow: win, hostDocument: win.document, sessionPages, chatContextService,
    hostAdapter: { async executeSlashCommand(command, chatKey) { slashCalls.push({ command, chatKey }); } },
    closeOwnedSurfaces() { closeSurfaceCalls++; },
    closeNavigationOverlay() { closeNavigationCalls++; },
    getActiveSurfaceOwner: () => null,
  });
  try {
    ui.refresh();
    assert.equal(ui.getStatus().enabled, true);
    assert.deepEqual(registeredPages.map(({ id, label, order }) => ({ id, label, order })), [
      { id: 'recent', label: '最近聊天', order: 20 },
    ], 'Recent Chats follows Floor in the fixed Session Tools tab order.');
    assert.equal(win.document.body.hasAttribute('data-tle-external-surface'), false,
      'a stale external-surface marker from an earlier Core instance is cleared when no fullscreen surface is detected');
    assert.equal(win.document.body.hasAttribute('data-tle-chat-tools-blocked'), false);

    win.document.body.dataset.tleOverlay = 'open';
    win.document.body.dataset.tleV3Overlay = 'open';
    ui.refresh();
    const navigationOverlayStatus = ui.getStatus();
    assert.equal(navigationOverlayStatus.visible, true,
      'the TLE navigation overlay must not hide the independent top-right Chat Tools toggle');
    assert.equal(navigationOverlayStatus.blockingSurface, false,
      'the navigation overlay is not a blocking fullscreen surface');
    assert.equal(navigationOverlayStatus.tleOverlay, true);
    assert.equal(navigationOverlayStatus.tleV3Overlay, true);
    delete win.document.body.dataset.tleOverlay;
    delete win.document.body.dataset.tleV3Overlay;
    ui.refresh();

    assert.equal(ui.getStatus().visible, true);
    assert.equal(ui.getStatus().chatShortcutDestination, 'chat');
    assert.equal(ui.returnButton.hidden, true);
    const chatIcon = ui.returnButton.querySelector('svg');
    assert.ok(chatIcon, 'Return to Chat renders the approved TLE outline independently of host fonts');
    assert.equal(chatIcon.getAttribute('viewBox'), '0 0 24 24');
    assert.equal(chatIcon.getAttribute('width'), '18px');
    assert.equal(chatIcon.getAttribute('height'), '18px');
    const chatOutline = chatIcon.querySelector('path');
    assert.equal(chatOutline.getAttribute('fill'), 'none');
    assert.equal(chatOutline.getAttribute('stroke'), 'currentColor');
    assert.equal(chatOutline.getAttribute('stroke-width'), '1.95');
    assert.equal(chatOutline.getAttribute('stroke-linecap'), 'round');
    assert.equal(chatOutline.getAttribute('stroke-linejoin'), 'round');
    assert.equal(chatOutline.getAttribute('d'), 'M7 3.5H17A4.8 4.8 0 0 1 21.8 8.3V13A4.8 4.8 0 0 1 17 17.8H11.8L6.8 21V17.8A4.8 4.8 0 0 1 2.2 13V8.3A4.8 4.8 0 0 1 7 3.5Z');
    assert.equal(ui.returnButton.querySelector('i'), null);
    assert.equal(ui.panel.querySelector('[data-chat-quick-actions]').hidden, false);
    const recentSearch = ui.panel.querySelector('[data-chat-tools-recent-search]');
    assert.ok(recentSearch, 'Recent Chats retains the Stable search-field selector');
    assert.ok(recentSearch.classList.contains('tle-search-field'),
      'Recent Chats search input retains the Stable shared search-field styling class');
    const recentList = ui.panel.querySelector('.welcomePanel.tle-chat-tools-recent-root .welcomeRecent > .recentChatList');
    assert.ok(recentList, 'Recent Chats must retain the original host-native list structure');
    assert.ok(recentList.classList.contains('recentChatList'));
    assert.equal(ui.panel.querySelector('.tle-recent-chat-row'), null,
      'Recent Chats must not use the replacement square-avatar row component');
    const chatToolsStyle = win.document.getElementById('tle-v3-chat-tools-style')?.textContent || '';
    const chatToolsPanelRuleStart = chatToolsStyle.indexOf('#tle-chat-tools-panel {');
    const chatToolsPanelRuleEnd = chatToolsStyle.indexOf('\n}', chatToolsPanelRuleStart);
    assert.ok(chatToolsPanelRuleStart >= 0 && chatToolsPanelRuleEnd > chatToolsPanelRuleStart,
      'the Chat Tools panel base rule is present');
    assert.ok(chatToolsStyle.slice(chatToolsPanelRuleStart, chatToolsPanelRuleEnd)
      .includes('z-index: 10043 !important;'),
    'the Chat Tools panel keeps its required priority above the compatibility popup rule');
    assert.ok(chatToolsStyle.includes('#tle-chat-tools-panel [data-chat-tools-recent-search]'),
      'the Stable recent-search width rule targets the actual search input');
    assert.equal(chatToolsStyle.includes('#tle-chat-tools-panel button { white-space: nowrap !important; }'), false,
      'Chat Tools must not force no-wrap onto buttons without the menu_button class');
    assert.equal(chatToolsStyle.includes('flex-wrap: nowrap !important;'), false,
      'Chat Tools must not force its parent toolbars into a single row');
    assert.doesNotMatch(chatToolsStyle, /#tle-chat-tools-panel \.tle-chat-tools-header-actions\s*\{[^}]*overflow-x:\s*auto/s,
      'Chat Tools header actions must not gain horizontal scrolling as a side effect of button text wrapping');
    assert.doesNotMatch(chatToolsStyle, /#tle-chat-tools-panel \.tle-chat-tools-recent-toolbar\s*\{[^}]*overflow-x:\s*auto/s,
      'Chat Tools recent toolbar must not gain horizontal scrolling as a side effect of button text wrapping');
    assert.doesNotMatch(chatToolsStyle, /#tle-chat-tools-panel \.tle-chat-tools-tabs\s*\{[^}]*overflow-x:\s*auto/s,
      'Stable 0.3.369 tab layout does not add horizontal scrolling');
    assert.ok(chatToolsStyle.includes(`#tle-chat-tools-panel[data-page="recent"],
#tle-chat-tools-panel[data-page="plans"],
#tle-chat-tools-panel[data-page="session.mask"] { height: min(80dvh, 700px); }`),
      'Recent Chats, Plans and Mask pages retain the Stable desktop panel height');
    assert.match(chatToolsStyle, /#tle-chat-tools-panel \.tle-chat-tools-header-actions\s*\{[^}]*flex:\s*1 1 auto;[^}]*justify-content:\s*flex-end;/s,
      'the header action group retains the Stable width and alignment');
    assert.match(chatToolsStyle, /#tle-chat-tools-panel \.tle-chat-quick-action\s*\{[^}]*flex:\s*0 0 auto;[^}]*padding:\s*5px 7px;[^}]*font-size:\s*12px;[^}]*line-height:\s*1\.2;[^}]*white-space:\s*nowrap;/s,
      'quick action buttons retain the Stable dimensions and text flow');
    assert.ok(chatToolsStyle.includes('@media (max-width: 480px) {'),
      'the original iPhone breakpoint remains at 480px');
    assert.ok(chatToolsStyle.includes('height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 58px);'),
      'the iPhone panel height includes both safe areas and the Stable 58px offset');
    assert.doesNotMatch(chatToolsStyle, /@media \(max-width:\s*600px\)/,
      'no rebuild-only 600px breakpoint overrides the Stable mobile geometry');
    assert.ok(chatToolsStyle.includes('#tle-chat-tools-panel .tle-chat-tools-recent-root .welcomeRecent'),
      'Recent Chats must use the original native welcomeRecent scrolling surface');
    assert.equal(chatToolsStyle.includes('.tle-recent-chat-avatar'), false,
      'TLE must not force a new fixed-size square avatar style');

    drawerContent.classList.add('openDrawer');
    ui.refresh();
    assert.equal(ui.returnButton.hidden, false, 'return-to-chat button appears while a native drawer is open');
    assert.equal(ui.button.hidden, true, 'chat-only ellipsis yields to the native drawer shortcut');
    assert.equal(ui.getStatus().visibilityReason, 'native-drawer');
    assert.equal(win.document.body.hasAttribute('data-tle-chat-tools-blocked'), true,
      'the native drawer publishes the shared blocking signal for chat-corner shortcuts');
    assert.equal(ui.open(), false, 'a native drawer blocks opening Chat Tools');
    ui.returnButton.click();
    await new Promise(resolve => win.requestAnimationFrame(resolve));
    assert.equal(drawerContent.classList.contains('openDrawer'), false);
    assert.equal(closeSurfaceCalls, 1);
    assert.equal(closeNavigationCalls, 1);
    assert.equal(slashCalls.length, 0, 'chat destination preserves the current conversation');

    drawerContent.classList.add('openDrawer');
    ui.refresh();
    assert.equal(ui.setChatShortcutDestination('welcome'), 'welcome');
    assert.equal(ui.getStatus().chatShortcutDestination, 'welcome');
    ui.returnButton.click();
    await new Promise(resolve => win.requestAnimationFrame(resolve));
    await Promise.resolve();
    assert.deepEqual(slashCalls, [{ command: '/closechat', chatKey: 'chat-1' }]);
    assert.equal(closeSurfaceCalls, 2);
    assert.equal(closeNavigationCalls, 2);
    ui.setChatShortcutDestination('chat');
    ui.refresh();
    assert.equal(ui.button.hidden, false, 'chat ellipsis returns after closing the drawer');
    assert.equal(ui.returnButton.hidden, true);
    assert.equal(win.document.body.hasAttribute('data-tle-chat-tools-blocked'), false);

    const fullscreen = win.document.createElement('div');
    fullscreen.style.cssText = 'position: fixed; inset: 0; visibility: visible; opacity: 1;';
    fullscreen.getBoundingClientRect = () => ({ width: win.innerWidth, height: win.innerHeight, left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight });
    win.document.body.append(fullscreen);
    win.document.elementsFromPoint = () => [ui.button, fullscreen];
    ui.refresh();
    assert.equal(ui.button.hidden, true, 'an external fullscreen app hides the chat-only ellipsis');
    assert.equal(ui.returnButton.hidden, true, 'an external fullscreen app owns its own controls');
    assert.equal(ui.getStatus().visibilityReason, 'external-surface');
    assert.equal(win.document.body.hasAttribute('data-tle-chat-tools-blocked'), true);
    fullscreen.remove();
    win.document.elementsFromPoint = () => [];
    ui.refresh();
    assert.equal(ui.button.hidden, false, 'closing the external app restores the chat ellipsis');
    assert.equal(win.document.body.hasAttribute('data-tle-chat-tools-blocked'), false);

    const dialog = win.document.createElement('dialog');
    dialog.setAttribute('open', '');
    dialog.getBoundingClientRect = () => ({ width: 320, height: 240, left: 20, top: 20, right: 340, bottom: 260 });
    win.document.body.appendChild(dialog);
    ui.refresh();
    assert.equal(ui.button.hidden, true, 'an open dialog hides the chat-only ellipsis even when it does not cover the viewport');
    assert.equal(ui.returnButton.hidden, true, 'an open dialog hides the return shortcut too');
    assert.equal(win.document.body.hasAttribute('data-tle-chat-tools-blocked'), true);
    dialog.remove();
    ui.refresh();
    assert.equal(ui.button.hidden, false, 'closing the dialog restores the chat-only ellipsis');
    assert.equal(win.document.body.hasAttribute('data-tle-chat-tools-blocked'), false);

    ui.panel.hidden = false;
    for (const [action, key] of [['new', 'new'], ['close', 'close'], ['files', 'files']]) {
      ui.panel.hidden = false;
      ui.panel.querySelector('[data-chat-quick-action="' + action + '"]').click();
      assert.equal(calls[key], 1);
    }
    ui.setQuickActionsEnabled(false);
    assert.equal(ui.getStatus().quickActionsEnabled, false);
    assert.equal(ui.panel.querySelector('[data-chat-quick-actions]').hidden, true);
    ui.setEnabled(false);
    assert.equal(ui.getStatus().enabled, false);
    assert.equal(ui.getStatus().visible, false);
    assert.equal(ui.open(), false);
    ui.setEnabled(true);
    ui.refresh();
    assert.equal(ui.getStatus().visible, true);
    assert.equal(ui.returnButton.isConnected, true);
    assert.equal(win.document.body.hasAttribute('data-tle-chat-tools-blocked'), false,
      'destroy releases the shared blocking signal');
  } finally {
    ui.destroy();
    dom.window.close();
  }
});


test('Chat Tools reports the exact visibility gate for a missing chat trigger', () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="top-settings-holder"></div></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  let identity = null;
  let activeOwner = '';
  const sessionPages = {
    list: () => [{ id: 'recent', label: '最近聊天', visible: true }],
    register: () => () => true,
    mountUI: () => ({ setActive: () => true, destroy: () => true }),
    subscribe: () => () => true,
  };
  const chatContextService = {
    createModuleView: () => ({
      getIdentity: () => identity,
      getActive: () => ({ chatKey: 'fallback-chat' }),
      subscribeLifecycle: () => () => true,
      destroy: () => true,
    }),
  };
  const ui = createChatToolsUI({
    hostWindow: win,
    hostDocument: win.document,
    sessionPages,
    chatContextService,
    getActiveSurfaceOwner: () => activeOwner,
  });
  try {
    ui.refresh();
    assert.equal(ui.getStatus().visible, false);
    assert.equal(ui.getStatus().visibilityReason, 'no-chat-context');

    identity = { chatKey: 'chat-1' };
    activeOwner = 'navigation';
    ui.refresh();
    assert.equal(ui.getStatus().visible, false);
    assert.equal(ui.getStatus().visibilityReason, 'surface-owner:navigation');
    assert.equal(ui.getStatus().blockingSurface, true);

    activeOwner = '';
    ui.refresh();
    assert.equal(ui.getStatus().visible, true);
    assert.equal(ui.getStatus().visibilityReason, 'visible');
    assert.equal(ui.button.dataset.tleChatToolsVisibilityReason, 'visible');
  } finally {
    ui.destroy();
    win.close();
  }
});


test('Recent Chats restores search, current identity filter, refresh, pinning and native chat switching', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  let currentChatId = 'alpha';
  let activeCharacter = 'alpha.png';
  let activeGroup = '';
  let savedSettings = 0;
  const accountStorage = {
    getItem(key) {
      if (key === 'recentChatsSettings') return JSON.stringify({ maxDisplayed: 7 });
      if (key === 'pinnedChats') return JSON.stringify([
        { file_name: 'alpha.jsonl', avatar: 'alpha.png', group: '' },
      ]);
      return null;
    },
  };
  const context = {
    accountStorage,
    characters: [
      { avatar: 'alpha.png', name: 'Alpha' },
      { avatar: 'beta.png', name: 'Beta' },
    ],
    groups: [{ id: 'group-1', name: 'Group One' }],
    characterId: 0,
    groupId: '',
    getCurrentChatId: () => currentChatId,
  };
  const records = [
    { file_name: 'alpha.jsonl', file_id: 'alpha', avatar: 'alpha.png', last_mes: Date.now(), mes: 'Alpha message', chat_items: 3, file_size: '1 KB' },
    { file_name: 'beta.jsonl', file_id: 'beta', avatar: 'beta.png', last_mes: Date.now(), mes: 'Beta message', chat_items: 5, file_size: '2 KB' },
    { file_name: 'group-chat.jsonl', file_id: 'group-chat', group: 'group-1', last_mes: Date.now(), mes: 'Group message', chat_items: 8, file_size: '3 KB' },
  ];
  const requests = [];
  const imports = [];
  const scriptModule = {
    isGenerating: () => false,
    getCurrentChatId: () => currentChatId,
    async selectCharacterById(id) {
      context.characterId = id;
      context.groupId = '';
    },
    setActiveCharacter(avatar) { activeCharacter = avatar; },
    setActiveGroup(id) { activeGroup = id; },
    saveSettingsDebounced() { savedSettings++; },
    async openCharacterChat(file) { currentChatId = file; },
  };
  const groupModule = {
    async openGroupById(id) { context.groupId = id; },
    async openGroupChat(id, file) { currentChatId = file; },
  };
  const hostAdapter = {
    getContext: () => context,
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'test-token' }),
    getThumbnailUrl: (type, file) => 'thumb://' + type + '/' + file,
    async fetch(url, options) {
      requests.push({ url, method: options.method, headers: options.headers, body: JSON.parse(options.body) });
      return { ok: true, status: 200, async json() { return records; } };
    },
    async importHostModule(path) {
      imports.push(path);
      if (path === '/script.js') return scriptModule;
      if (path === '/scripts/group-chats.js') return groupModule;
      throw new Error('Unexpected host module: ' + path);
    },
  };
  let activePage = '';
  const sessionPages = {
    list: () => [{ id: 'recent', label: '最近聊天', visible: true }],
    register: () => () => true,
    mountUI: (_root, handlers) => ({
      setActive(id) { activePage = id; handlers.onSelect?.(id); return true; },
      destroy: () => true,
    }),
    subscribe: () => () => true,
  };
  const chatContextService = {
    createModuleView: () => ({
      getActive: () => ({ chatKey: 'active-chat-session' }),
      subscribeLifecycle: () => () => true,
      destroy: () => true,
    }),
  };
  const ui = createChatToolsUI({
    hostWindow: win, hostDocument: win.document, sessionPages, chatContextService, hostAdapter,
    getActiveSurfaceOwner: () => '',
  });
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await Promise.resolve();
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
  };
  try {
    assert.equal(ui.open(), true);
    await settle();
    assert.equal(activePage, 'recent');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, '/api/chats/recent');
    assert.equal(requests[0].method, 'POST');
    assert.equal(requests[0].headers['X-CSRF-Token'], 'test-token');
    assert.equal(requests[0].body.max, 7);
    assert.deepEqual(requests[0].body.pinned, [
      { file_name: 'alpha.jsonl', avatar: 'alpha.png', group: '' },
    ]);

    const list = ui.panel.querySelector('[data-tle-recent-chat-list]');
    const rows = () => [...list.querySelectorAll('[data-tle-recent-chat-item]')];
    assert.equal(rows().length, 3);
    const alpha = rows().find(row => row.dataset.file === 'alpha');
    const beta = rows().find(row => row.dataset.file === 'beta');
    const group = rows().find(row => row.dataset.group === 'group-1');
    assert.ok(alpha?.querySelector('.recentChatPinned'), 'pinned chats retain the native pin marker');
    assert.equal(alpha?.dataset.current, 'true', 'the active chat keeps its current marker');
    alpha.click();
    await settle();
    assert.deepEqual(imports, [], 'clicking the already-current chat does not import or reselect it');
    assert.equal(ui.panel.hidden, false, 'the recent-chat picker stays open for the current row');
    assert.equal(list.classList.contains('recentChatList'), true, 'rows remain inside the native recentChatList');
    assert.equal(alpha.querySelector('.avatar img')?.getAttribute('src'), 'thumb://avatar/alpha.png');

    const search = ui.panel.querySelector('[data-chat-tools-recent-search]');
    search.value = 'Beta';
    search.dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.equal(alpha.classList.contains('hidden'), true);
    assert.equal(beta.classList.contains('hidden'), false);
    assert.equal(group.classList.contains('hidden'), true);
    search.value = '';
    search.dispatchEvent(new win.Event('input', { bubbles: true }));

    const currentFilter = ui.panel.querySelector('[data-chat-tools-current-filter]');
    currentFilter.click();
    assert.equal(currentFilter.getAttribute('aria-pressed'), 'true');
    assert.equal(currentFilter.classList.contains('active'), true, 'the current-only filter retains its active visual state');
    assert.equal(alpha.classList.contains('hidden'), false);
    assert.equal(beta.classList.contains('hidden'), true);
    assert.equal(group.classList.contains('hidden'), true);
    currentFilter.click();
    currentFilter.click();
    assert.equal(currentFilter.classList.contains('active'), true);
    ui.close();
    assert.equal(ui.open(), true);
    await settle();
    assert.equal(currentFilter.classList.contains('active'), false, 'reopening Chat Tools resets the current-only filter');
    assert.equal(currentFilter.getAttribute('aria-pressed'), 'false');

    const refreshButton = ui.panel.querySelector('[data-chat-tools-recent-refresh]');
    refreshButton.click();
    await settle();
    assert.equal(requests.length, 3, 'reopen and manual refresh each request a fresh recent-chat snapshot');

    const refreshedBeta = rows().find(row => row.dataset.file === 'beta');
    assert.ok(refreshedBeta);
    refreshedBeta.click();
    await settle();
    assert.equal(context.characterId, 1);
    assert.equal(context.groupId, '');
    assert.equal(activeCharacter, 'beta.png');
    assert.equal(currentChatId, 'beta');
    assert.equal(savedSettings, 1);
    assert.deepEqual(imports, ['/script.js'], 'only a non-current character chat imports the native chat module');
    assert.equal(ui.panel.hidden, true, 'successful character switching closes the picker');

    context.groupId = 'group-1';
    assert.equal(ui.open(), true);
    await settle();
    assert.equal(ui.panel.querySelector('[data-chat-tools-current-filter]').textContent, '当前群组');
    const groupRow = rows().find(row => row.dataset.group === 'group-1');
    const characterRow = rows().find(row => row.dataset.avatar === 'alpha.png');
    ui.panel.querySelector('[data-chat-tools-current-filter]').click();
    assert.equal(groupRow.classList.contains('hidden'), false);
    assert.equal(characterRow.classList.contains('hidden'), true);
    ui.panel.querySelector('[data-chat-tools-current-filter]').click();
    groupRow.click();
    await settle();
    assert.equal(context.groupId, 'group-1');
    assert.equal(activeGroup, 'group-1');
    assert.equal(currentChatId, 'group-chat');
    assert.equal(savedSettings, 2);
    assert.deepEqual(imports, ['/script.js', '/script.js', '/scripts/group-chats.js']);
    assert.equal(ui.panel.hidden, true, 'successful group switching closes the picker');
  } finally {
    ui.destroy();
    dom.window.close();
  }
});


test('Chat Tools opens the configured default tab and safely falls back when it is unavailable', () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  const pages = [
    { id: 'recent', label: '最近聊天', visible: true },
    { id: 'session.floor', label: '楼层侠', visible: true },
    { id: 'session.companion', label: '配套侠', visible: true },
  ];
  let activePage = '';
  const sessionPages = {
    list: () => pages.map(page => ({ ...page })),
    register: () => () => true,
    mountUI: () => ({
      setActive(id) { activePage = id; return true; },
      destroy() { return true; },
    }),
    subscribe: () => () => true,
  };
  const chatContextService = {
    createModuleView: () => ({
      getActive: () => ({ chatKey: 'chat-1', characterId: 0 }),
      subscribeLifecycle: () => () => true,
      destroy: () => true,
    }),
  };
  const ui = createChatToolsUI({ hostWindow: win, hostDocument: win.document, sessionPages, chatContextService });
  try {
    assert.deepEqual(ui.getStatus().pages.map(page => page.id), ['recent', 'session.floor', 'session.companion']);
    assert.equal(ui.getStatus().defaultPage, 'recent');
    assert.equal(ui.setDefaultPage('session.companion'), 'session.companion');
    assert.equal(win.localStorage.getItem('tle.chatTools.defaultPage'), 'session.companion');
    assert.equal(ui.open(), true);
    assert.equal(activePage, 'session.companion');
    assert.equal(ui.getStatus().activePage, 'session.companion');
    ui.close();

    pages.find(page => page.id === 'session.companion').visible = false;
    assert.equal(ui.setDefaultPage('session.companion'), false,
      'an unavailable page cannot be newly selected as the default');
    assert.equal(ui.getStatus().defaultPage, 'session.companion',
      'the previously saved preference is retained while its page is unavailable');
    assert.equal(ui.getStatus().resolvedDefaultPage, 'recent');
    assert.equal(ui.open(), true);
    assert.equal(activePage, 'recent', 'Chat Tools falls back to Recent Chats while the saved page is unavailable');
    ui.close();
    pages.find(page => page.id === 'session.companion').visible = true;
    assert.equal(ui.open(), true);
    assert.equal(activePage, 'session.companion', 'the saved default becomes active again when the page returns');
  } finally {
    ui.destroy();
    win.close();
  }
});


test('Chat Tools restores both corner controls after nested fullscreen surfaces are minimized or removed', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  const doc = win.document;
  const sessionPages = {
    list: () => [{ id: 'recent', label: '最近聊天', visible: true }],
    register: () => () => true,
    mountUI: () => ({ setActive: () => true, destroy: () => true }),
    subscribe: () => () => true,
  };
  const chatContextService = {
    createModuleView: () => ({
      getActive: () => ({ chatKey: 'chat-1', characterId: 0 }),
      subscribeLifecycle: () => () => true,
      destroy: () => true,
    }),
  };
  const ui = createChatToolsUI({
    hostWindow: win,
    hostDocument: doc,
    sessionPages,
    chatContextService,
    getActiveSurfaceOwner: () => null,
  });
  const settle = () => new Promise(resolve => win.setTimeout(resolve, 36));
  try {
    const appRoot = doc.createElement('section');
    appRoot.id = 'external-app-root';
    const fullscreenSurface = doc.createElement('div');
    fullscreenSurface.className = 'companion-surface';
    fullscreenSurface.style.cssText = 'position: fixed; inset: 0; visibility: visible; opacity: 1;';
    fullscreenSurface.getBoundingClientRect = () => ({
      width: win.innerWidth, height: win.innerHeight,
      left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight,
    });
    doc.head.insertAdjacentHTML('beforeend',
      '<style>.companion-surface.minimized { visibility: hidden !important; }</style>');
    appRoot.append(fullscreenSurface);
    doc.body.append(appRoot);

    let surfaceVisible = true;
    doc.elementsFromPoint = () => surfaceVisible ? [ui.button, fullscreenSurface] : [ui.button];
    await settle(); // Allow the existing body observer to attach to this app root.
    ui.refresh();
    assert.equal(ui.button.hidden, true, 'an active nested fullscreen surface hides the session button');
    assert.equal(doc.body.hasAttribute('data-tle-external-surface'), true);

    // The extension keeps its body-level root mounted and minimizes only the
    // nested fullscreen surface by changing that child's class.
    surfaceVisible = false;
    fullscreenSurface.classList.add('minimized');
    await settle();
    assert.equal(ui.button.hidden, false,
      'a nested class change that exits fullscreen restores the session button');
    assert.equal(doc.body.hasAttribute('data-tle-external-surface'), false,
      'the stale shared fullscreen marker is cleared after nested minimize');
    assert.equal(doc.body.hasAttribute('data-tle-chat-tools-blocked'), false,
      'the shared chat-corner blocking marker is cleared too');

    // Re-enter fullscreen, then close by removing only the nested surface.
    fullscreenSurface.classList.remove('minimized');
    surfaceVisible = true;
    ui.refresh();
    assert.equal(ui.button.hidden, true, 'the re-opened fullscreen surface is detected again');
    fullscreenSurface.remove();
    surfaceVisible = false;
    await settle();
    assert.equal(ui.button.hidden, false,
      'removing a nested fullscreen surface restores the session button without removing its app root');
    assert.equal(doc.body.hasAttribute('data-tle-external-surface'), false);
    assert.equal(doc.body.hasAttribute('data-tle-chat-tools-blocked'), false);
  } finally {
    ui.destroy();
    win.close();
  }
});

test('Chat Tools refreshes the fullscreen gate when body-level companion state changes', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  const doc = win.document;
  const sessionPages = {
    list: () => [{ id: 'recent', label: '最近聊天', visible: true }],
    register: () => () => true,
    mountUI: () => ({ setActive: () => true, destroy: () => true }),
    subscribe: () => () => true,
  };
  const chatContextService = {
    createModuleView: () => ({
      getActive: () => ({ chatKey: 'chat-1', characterId: 0 }),
      subscribeLifecycle: () => () => true,
      destroy: () => true,
    }),
  };
  const ui = createChatToolsUI({
    hostWindow: win, hostDocument: doc, sessionPages, chatContextService,
    getActiveSurfaceOwner: () => null,
  });
  const settle = () => new Promise(resolve => win.setTimeout(resolve, 36));
  try {
    const surface = doc.createElement('div');
    surface.style.cssText = 'position: fixed; inset: 0; visibility: visible; opacity: 1;';
    surface.getBoundingClientRect = () => ({
      width: win.innerWidth, height: win.innerHeight,
      left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight,
    });
    let visible = true;
    doc.elementsFromPoint = () => visible ? [ui.button, surface] : [ui.button];
    doc.body.append(surface);
    await settle();
    ui.refresh();
    assert.equal(ui.button.hidden, true);
    assert.equal(doc.body.hasAttribute('data-tle-external-surface'), true);

    visible = false;
    doc.body.classList.add('companion-minimized');
    await settle();
    assert.equal(ui.button.hidden, false,
      'body-level minimize signals restore the session button even when the fullscreen root remains mounted');
    assert.equal(doc.body.hasAttribute('data-tle-external-surface'), false);
  } finally {
    ui.destroy();
    win.close();
  }
});

test('Chat Tools clears stale external fullscreen state after sibling changes and CSS motion ends', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="sheld"><div id="chat"></div></div></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  const doc = win.document;
  const sessionPages = {
    list: () => [{ id: 'recent', label: '最近聊天', visible: true }],
    register: () => () => true,
    mountUI: () => ({ setActive: () => true, destroy: () => true }),
    subscribe: () => () => true,
  };
  const chatContextService = {
    createModuleView: () => ({
      getActive: () => ({ chatKey: 'chat-1', characterId: 0 }),
      subscribeLifecycle: () => () => true,
      destroy: () => true,
    }),
  };
  const ui = createChatToolsUI({
    hostWindow: win, hostDocument: doc, sessionPages, chatContextService,
    getActiveSurfaceOwner: () => null,
  });
  const settle = () => new Promise(resolve => win.setTimeout(resolve, 65));
  const assertBlocked = expected => {
    assert.equal(ui.button.hidden, expected);
    assert.equal(doc.body.hasAttribute('data-tle-external-surface'), expected);
    assert.equal(doc.body.hasAttribute('data-tle-chat-tools-blocked'), expected);
  };
  try {
    const root = doc.createElement('section');
    const controller = doc.createElement('div');
    const surface = doc.createElement('div');
    surface.style.cssText = 'position: fixed; inset: 0; visibility: visible; opacity: 1;';
    surface.getBoundingClientRect = () => ({
      width: win.innerWidth, height: win.innerHeight,
      left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight,
    });
    root.append(controller, surface);
    doc.body.append(root);
    let covering = true;
    const chat = doc.getElementById('chat');
    doc.elementsFromPoint = () => covering ? [ui.button, surface, chat] : [ui.button, chat];
    await settle();
    assertBlocked(true);

    // A sibling drives the CSS state, not the remembered fullscreen node.
    // No manual refresh or chat switch is allowed to rescue the stale marker.
    covering = false;
    controller.classList.add('minimized');
    await settle();
    assertBlocked(false);

    covering = true;
    controller.classList.remove('minimized');
    await settle();
    assertBlocked(true);

    // At the mutation refresh, the exiting surface still covers the corner.
    controller.classList.add('closing');
    await settle();
    assertBlocked(true);
    covering = false;
    surface.dispatchEvent(new win.Event('transitionend', { bubbles: true }));
    await settle();
    assertBlocked(false);

    covering = true;
    controller.classList.remove('closing');
    await settle();
    assertBlocked(true);
    covering = false;
    surface.dispatchEvent(new win.Event('animationend', { bubbles: true }));
    await settle();
    assertBlocked(false);
  } finally {
    ui.destroy();
    win.close();
  }
});

test('TT corner recovery follows the live surface through silent exits, shadow changes and replacement', async () => {
  const dom = new JSDOM('<body><div id="sheld"><div id="chat"><p></p></div></div><section></section></body>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  const doc = win.document;
  const chat = doc.querySelector('p');
  const host = doc.querySelector('section');
  const shadow = host.attachShadow({ mode: 'open' });
  const observers = [];
  win.IntersectionObserver = win.ResizeObserver = class {
    constructor(callback) { this.notify = callback; observers.push(this); }
    observe(node) { this.target = node; }
    disconnect() { this.target = null; }
  };
  const make = () => {
    const layer = doc.createElement('div');
    layer.style.cssText = 'position:fixed;inset:0;visibility:visible';
    layer.getBoundingClientRect = () => ({
      width: win.innerWidth, height: win.innerHeight, left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight,
    });
    return layer;
  };
  const first = make(), second = make();
  // A pointer-transparent, permanently fixed host also contains a restore bubble.
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;visibility:visible';
  host.getBoundingClientRect = first.getBoundingClientRect;
  shadow.elementFromPoint = () => first;
  shadow.append(first);
  doc.body.append(second);
  let hit = host;
  doc.elementsFromPoint = () => [hit, chat];
  const ui = createChatToolsUI({
    hostWindow: win, hostDocument: doc,
    sessionPages: {
      list: () => [{ id: 'recent', visible: true }], register: () => () => {},
      mountUI: () => ({ destroy() {} }), subscribe: () => () => {},
    },
    chatContextService: { createModuleView: () => ({
      getActive: () => ({ chatKey: 'tt' }), subscribeLifecycle: () => () => {}, destroy() {},
    }) },
  });
  const settle = () => new Promise(resolve => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
  async function expectLayer(layer) {
    await settle();
    assert.equal(doc.body.hasAttribute('data-tle-external-surface'), !!layer);
    assert.equal(doc.body.hasAttribute('data-tle-chat-tools-blocked'), !!layer);
    assert.equal(ui.button.hidden, !!layer);
    assert.equal(observers.length, 2);
    for (const observer of observers) assert.equal(observer.target, layer);
  }
  try {
    await expectLayer(first);
    hit = chat;
    first.hidden = true;
    await Promise.resolve();
    assert.equal(ui.button.hidden, false, 'the close mutation restores the corners before the next paint');
    assert.equal(doc.body.hasAttribute('data-tle-external-surface'), false);
    await expectLayer(null);
    hit = host;
    first.hidden = false;
    await expectLayer(first);

    // The browser moves the first layer away without a mutation or transitionend.
    // A second fullscreen layer takes over before the old observer fires.
    hit = second;
    observers[0].notify();
    await expectLayer(second);
    hit = chat;
    observers[1].notify();
    await expectLayer(null);

    hit = second;
    doc.dispatchEvent(new win.Event('webkitfullscreenchange'));
    await expectLayer(second);
    // A deferred pointer-events change can leave the same rectangle on screen.
    second.dispatchEvent(new win.Event('pointerup', { bubbles: true }));
    await settle();
    hit = chat;
    await new Promise(resolve => win.setTimeout(resolve, 500));
    await expectLayer(null);

    hit = host;
    win.dispatchEvent(new win.Event('pageshow'));
    await expectLayer(first);
    win.dispatchEvent(new win.Event('click'));
    ui.destroy();
    for (const observer of observers) {
      assert.equal(observer.target, null);
      observer.notify();
    }
    await settle();
    assert.equal(doc.body.hasAttribute('data-tle-external-surface'), false);
    assert.equal(doc.body.hasAttribute('data-tle-chat-tools-blocked'), false);
  } finally {
    ui.destroy();
    win.close();
  }
});

test('Chat Tools skips redundant button dataset mutations and ignores text ticks in external widgets', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="sheld"><div id="chat"></div></div><div id="tanuki-phone"><span id="tanuki-phone-time">00:00</span></div></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  const doc = win.document;
  const sessionPages = {
    list: () => [{ id: 'recent', label: '最近聊天', visible: true }],
    register: () => () => true,
    mountUI: () => ({ setActive: () => true, destroy: () => true }),
    subscribe: () => () => true,
  };
  const chatContextService = {
    createModuleView: () => ({
      getActive: () => ({ chatKey: 'chat-1', characterId: 0 }),
      subscribeLifecycle: () => () => true,
      destroy: () => true,
    }),
  };
  let hitTests = 0;
  doc.elementsFromPoint = () => {
    hitTests++;
    return [doc.getElementById('tle-chat-tools-toggle'), doc.getElementById('chat')];
  };
  const ui = createChatToolsUI({
    hostWindow: win, hostDocument: doc, sessionPages, chatContextService,
    getActiveSurfaceOwner: () => null,
  });
  try {
    ui.refresh();
    await new Promise(resolve => win.setTimeout(resolve, 40));
    const observer = new win.MutationObserver(() => {});
    observer.observe(ui.button, { attributes: true });
    observer.takeRecords();

    // Unchanged refresh must not emit attribute mutations on the toggle button.
    ui.refresh();
    assert.deepEqual(observer.takeRecords(), []);

    // Text-only clock ticks inside an external overlay must not hit-test or mutate the button.
    const hitsBeforeTick = hitTests;
    doc.getElementById('tanuki-phone-time').textContent = '00:01';
    await new Promise(resolve => win.setTimeout(resolve, 40));
    assert.equal(hitTests, hitsBeforeTick);
    assert.deepEqual(observer.takeRecords(), []);
    // Simulate a burst of nested attribute changes during the host load.
    // Even across mutation microtasks there must be no synchronous hit test.
    const widget = doc.getElementById('tanuki-phone-time');
    const beforeBurst = hitTests;
    for (let n = 0; n < 10; n++) {
      widget.className = 'state-' + n;
      await Promise.resolve();
    }
    assert.equal(hitTests, beforeBurst, 'nested mutation microtasks must not force layout');
    await new Promise(resolve => win.setTimeout(resolve, 40));
    assert.equal(hitTests, beforeBurst + 1, 'one frame-coalesced hit test, no full refresh');
    observer.disconnect();
  } finally {
    ui.destroy();
    win.close();
  }
});
