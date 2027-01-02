import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createOrganizerResourceView } from '../../../runtime/features/organizer/resource-workspace.js';

test('mobile directory searches all entries, preserves group selection and switches back to a desktop sidebar', async t => {
  const { window: win } = new JSDOM('<body></body>', { pretendToBeVisual: true });
  const media = new win.EventTarget();
  media.matches = true;
  win.matchMedia = () => media;
  const controller = new win.AbortController();
  const characters = Array.from({ length: 500 }, (_, i) => ({
    key: String(i), avatar: 'card' + i + '.png', characterName: i >= 498 ? '同名' : '角色' + i, chatName: '存档' + i,
  }));
  const groups = characters.map(item => ({ id: 'g' + item.key, name: '分组' + item.key }));
  const view = createOrganizerResourceView({
    signal: controller.signal, deleteThemes() {},
    host: { hostDocument: win.document, listThemes: () => [], getActiveTheme: () => '', confirm: () => true },
    resourceCatalog: { readGroups: () => ({}), groupsFor: () => groups, listForManagement: () => [],
      assignmentFor: () => '', readThemeManagerSource() {}, deleteGroups() {} },
    resourceManagement: { listBackgrounds: () => [], listCharacterChatFiles: () => ({ entries: characters, failures: [] }) },
  });
  t.after(() => { controller.abort(); view.dispose(); win.close(); });
  const panel = view.element;
  panel.hidden = false;
  win.document.body.append(panel);
  const get = selector => panel.querySelector(selector);
  const trigger = get('.tle-directory-trigger');
  const nativeSelect = get('.tle-directory-trigger > select');
  assert.ok(nativeSelect instanceof win.HTMLSelectElement);
  assert.ok(nativeSelect.hasAttribute('inert'));
  assert.equal(nativeSelect.tabIndex, -1);
  assert.equal(nativeSelect.options.length, 1);
  const side = get('[data-role="groups"]');
  const search = text => {
    const input = get('.tle-directory-popup input[type="search"]');
    input.value = text;
    input.dispatchEvent(new win.Event('input', { bubbles: true }));
  };
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.ok(side.hidden);
  assert.equal(side.childElementCount, 0);
  get('[data-action="manage-groups"]').click();
  let searchFocuses = 0;
  panel.addEventListener('focusin', event => {
    if (event.target.matches('.tle-directory-popup input[type="search"]')) searchFocuses++;
  });
  const checkOpen = () => {
    const prior = searchFocuses;
    trigger.click();
    assert.equal(searchFocuses, prior);
    assert.equal(trigger.getAttribute('role'), 'combobox');
    assert.equal(trigger.matches('button,.menu_button,.menu_button_icon'), false);
    assert.equal(get('.tle-directory-popup .menu_button, .tle-directory-popup .menu_button_icon'), null);
    assert.ok(get('[role="listbox"] [role="option"][aria-selected="true"]'));
    assert.equal(get('.tle-quick-filter-item button'), null);
  };
  checkOpen();
  get('.tle-directory-popup input[type="search"]').focus();
  assert.equal(searchFocuses, 1);
  search('分组49');
  get('[data-group-select-id="g491"]').click();
  search('分组30');
  get('[data-group-select-id="g301"]').click();
  assert.equal(get('[data-action="delete-selected-groups"]').disabled, false);
  assert.equal(get('[data-action="rename-selected-group"]').disabled, true);
  search('分组491');
  assert.ok(get('[data-group-select-id="g491"]').checked);
  get('[data-role="directory-results"] [role="option"][data-group-id="g491"]').click();
  assert.equal(nativeSelect.value, 'g491');
  assert.match(nativeSelect.selectedOptions[0].textContent, /分组491/);
  assert.equal(get('.tle-directory-popup'), null);
  get('[data-category="chats"]').click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  get('[data-role="search"]').value = '存档';
  checkOpen();
  assert.equal(panel.querySelectorAll('[data-role="directory-results"] .tle-quick-filter-item').length, 40);
  search('没有此角色');
  assert.match(get('[data-role="directory-results"]').textContent, /没有匹配/);
  search('同名');
  assert.match(get('[data-role="directory-results"]').textContent, /card498.png/);
  search('CARD499');
  get('[data-character-id="card499.png"]').click();
  assert.equal(get('[data-role="search"]').value, '存档');
  assert.equal(panel.querySelectorAll('.tle-quick-item').length, 1);
  assert.match(get('.tle-quick-item').textContent, /存档499/);
  trigger.click();
  assert.equal(get('.tle-directory-popup input').value, '');
  win.document.body.dispatchEvent(new win.Event('pointerdown', { bubbles: true }));
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  media.matches = false;
  media.dispatchEvent(new win.Event('change'));
  assert.equal(side.querySelectorAll('button').length, 501);
  assert.ok(trigger.hidden);
  media.matches = true;
  media.dispatchEvent(new win.Event('change'));
  trigger.click();
  search('角色313');
  const result = get('[data-character-id="card313.png"]');
  assert.ok(result);
  const key = (target, key) => target.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true }));
  key(trigger, 'ArrowDown');
  assert.equal(win.document.activeElement, result);
  key(result, 'Enter');
  assert.equal(nativeSelect.value, 'card313.png');
  assert.equal(nativeSelect.options.length, 1);
  assert.match(nativeSelect.selectedOptions[0].textContent, /角色313/);
  key(trigger, 'Enter');
  key(trigger, 'Escape');
  assert.equal(get('.tle-directory-popup'), null);
  trigger.click();
  view.closeDirectory();
  assert.equal(get('.tle-directory-popup'), null);
});
