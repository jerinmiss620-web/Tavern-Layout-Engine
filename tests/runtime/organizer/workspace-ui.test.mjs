import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { definition as organizerDefinition } from '../../../runtime/features/organizer/entry.js';

test('Organizer workspace protects the active UI theme and deletes an inactive theme without reload', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div>
    <div id="top-settings-holder">
      <div class="drawer" data-nav-id="organizer">
        <div class="drawer-toggle interactable" role="button" tabindex="0" aria-expanded="false" aria-controls="tle-organizer-panel">
          <div class="drawer-icon fa-solid fa-layer-group interactable closedIcon" aria-hidden="true"></div>
        </div>
      </div>
    </div>
    <select id="themes">
      <option value="Vanilla">Vanilla</option>
      <option value="Cloudy">Cloudy</option>
    </select>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  const select = win.document.getElementById('themes');
  let activeTheme = 'Cloudy';
  select.value = activeTheme;
  let saved = 0;
  let requestCount = 0;
  let changeEvents = 0;
  let reloads = 0;
  win.confirm = () => true;
  select.addEventListener('change', () => {
    changeEvents += 1;
    reloads += 1;
    activeTheme = select.value;
  });

  const host = {
    hostWindow: win,
    hostDocument: win.document,
    listThemes() {
      return [...select.options].filter(option => option.value).map(option => ({
        key: JSON.stringify(['themes', option.value]),
        value: option.value,
        label: option.textContent,
        disabled: option.disabled,
      }));
    },
    getRequestHeaders() { return { 'X-CSRF-Token': 'test' }; },
    // This test validates theme operations; chat lifecycle events are intentionally inert.
    subscribe() { return () => {}; },
    getActiveTheme() { return activeTheme; },
    withThemeControl(action) { return action(select); },
    getPowerUserSettings() { return { theme: activeTheme }; },
    async saveSettingsDebounced() { saved++; },
    async fetch(path, init) {
      assert.equal(path, '/api/themes/delete');
      assert.equal(init.method, 'POST');
      assert.deepEqual(JSON.parse(init.body), { name: 'Vanilla' });
      requestCount++;
      return { ok: true };
    },
  };

  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document, hostAdapter: host, version: '0.3.377',
  });
  let navigation;
  core.register(organizerDefinition);
  core.register({
    id: 'test-navigation-bridge', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:ui-navigation'],
    init(context) { navigation = context.services.get('ui-navigation'); },
  });
  try {
    const results = await core.startAll();
    assert.equal(results.every(result => result.status === 'fulfilled'), true,
      JSON.stringify(results.map(result => ({ id: result.id, status: result.status, reason: result.reason?.message }))));
    assert.deepEqual(navigation.list().map(item => item.id), ['engine-hub', 'organizer']);

    navigation.activate('organizer');
    const panel = win.document.getElementById('tle-organizer-panel');
    assert.ok(panel);
    assert.equal(panel.hidden, false);
    await new Promise(resolve => win.setTimeout(resolve, 0));
    const rows = [...panel.querySelectorAll('.tle-quick-item')];
    assert.equal(rows.length, 2, 'theme entries use the original Stable resource-row class');
    const cloudyRow = rows.find(row => row.textContent.includes('Cloudy'));
    const activeCheckbox = cloudyRow.querySelector('input[type="checkbox"]');
    assert.equal(activeCheckbox.disabled, true);
    assert.match(cloudyRow.textContent, /正在使用/);
    const vanillaRow = rows.find(row => row.textContent.includes('Vanilla'));
    const checkbox = vanillaRow.querySelector('input[type="checkbox"]');
    assert.equal(checkbox.disabled, false);
    checkbox.checked = true;
    checkbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    panel.querySelector('[data-action="delete"]').click();
    const deleteConfirm = panel.querySelector('[data-role="delete-confirm"]');
    assert.equal(deleteConfirm?.hidden, false, 'theme deletion uses the original inline confirmation panel');
    deleteConfirm.querySelector('[data-action="cancel-delete"]').click();
    assert.equal(requestCount, 0);
    assert.equal(select.value, 'Cloudy');
    assert.equal(reloads, 0);
    // Re-select explicitly: cancellation may clear the selection.
    const currentCheckbox = [...panel.querySelectorAll('.tle-quick-item')]
      .find(row => row.textContent.includes('Vanilla')).querySelector('input[type="checkbox"]');
    currentCheckbox.checked = true;
    currentCheckbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    panel.querySelector('[data-action="delete"]').click();
    deleteConfirm.querySelector('[data-action="confirm-delete"]').click();

    for (let attempt = 0; attempt < 10 && !panel.querySelector('[data-role="status"]').textContent.includes('删除完成'); attempt++) {
      await new Promise(resolve => win.setTimeout(resolve, 0));
    }
    assert.equal(requestCount, 1);
    assert.equal(select.querySelector('option[value="Vanilla"]'), null);
    assert.ok(select.querySelector('option[value="Cloudy"]'));
    assert.equal(select.value, 'Cloudy');
    assert.equal(activeTheme, 'Cloudy');
    assert.equal(changeEvents, 0);
    assert.equal(reloads, 0);
    assert.equal(panel.querySelectorAll('.tle-quick-item').length, 1);
    assert.match(panel.querySelector('[data-role="status"]').textContent, /成功 1 个，失败 0 个/);
    assert.equal(win.location.href, 'https://tavern.test/');
    assert.equal(saved, 0, 'theme deletion must not reset or save native preferences');

    navigation.activate('organizer');
    assert.equal(panel.hidden, true, 'the native Organizer Drawer toggle closes the workspace');
  } finally {
    await core.destroy();
    assert.equal(win.document.getElementById('tle-v3-organizer-style'), null);
    dom.window.close();
  }
});
