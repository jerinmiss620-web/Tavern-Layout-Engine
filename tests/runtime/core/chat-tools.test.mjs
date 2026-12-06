import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createChatToolsUI } from '../../../runtime/core/chat-tools.js';

test('Chat Tools restores the master toggle and native quick actions', () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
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
  const ui = createChatToolsUI({ hostWindow: win, hostDocument: win.document, sessionPages, chatContextService, hostAdapter: {} });
  try {
    ui.refresh();
    assert.equal(ui.getStatus().enabled, true);
    assert.equal(ui.getStatus().visible, true);
    assert.equal(ui.panel.querySelector('[data-chat-quick-actions]').hidden, false);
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
  } finally {
    ui.destroy();
    dom.window.close();
  }
});
