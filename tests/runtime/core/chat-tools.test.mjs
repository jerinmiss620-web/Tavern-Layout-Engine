import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createChatToolsUI } from '../../../runtime/core/chat-tools.js';

test('Chat Tools restores the master toggle and native quick actions', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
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
    assert.equal(ui.getStatus().visible, true);
    assert.equal(ui.getStatus().chatShortcutDestination, 'chat');
    assert.equal(ui.returnButton.hidden, true);
    assert.equal(ui.panel.querySelector('[data-chat-quick-actions]').hidden, false);
    const recentList = ui.panel.querySelector('.welcomePanel.tle-chat-tools-recent-root .welcomeRecent > .recentChatList');
    assert.ok(recentList, 'Recent Chats must retain the original host-native list structure');
    assert.ok(recentList.classList.contains('recentChatList'));
    assert.equal(ui.panel.querySelector('.tle-recent-chat-row'), null,
      'Recent Chats must not use the replacement square-avatar row component');
    const chatToolsStyle = win.document.getElementById('tle-v3-chat-tools-style')?.textContent || '';
    assert.ok(chatToolsStyle.includes('#tle-chat-tools-panel .tle-chat-tools-recent-root .welcomeRecent'),
      'Recent Chats must use the original native welcomeRecent scrolling surface');
    assert.equal(chatToolsStyle.includes('.tle-recent-chat-avatar'), false,
      'TLE must not force a new fixed-size square avatar style');

    drawerContent.classList.add('openDrawer');
    ui.refresh();
    assert.equal(ui.returnButton.hidden, false, 'return-to-chat button appears while a native drawer is open');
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
  } finally {
    ui.destroy();
    dom.window.close();
  }
});
