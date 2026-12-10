import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTauriTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { createQuickUIService } from '../../../runtime/core/quick-ui.js';
import { createResourceCatalogService } from '../../../runtime/core/resource-catalog.js';

function makeTT({ open = false } = {}) {
  const dom = new JSDOM('<!doctype html><html><body>' +
    '<div id="user-settings-block" data-tt-runtime-slot-id="settings"' +
    (open ? ' class="openDrawer"' : '') + '></div>' +
    '</body></html>', { url: 'https://tt.test/', pretendToBeVisual: true });
  const { document } = dom.window;
  const panel = document.getElementById('user-settings-block');
  const context = {
    getRequestHeaders: () => ({}),
    powerUserSettings: { theme: 'Cloudy' },
  };
  dom.window.SillyTavern = { getContext: () => context };
  dom.window.fetch = async () => ({ ok: true });
  dom.window.__TAURITAVERN__ = {
    ready: Promise.resolve(),
    abiVersion: 2,
    api: { extension: { store: {
      tryGetJson() {}, getJson() {}, setJson() {}, listKeys() {}, getBlob() {}, setBlob() {},
    } } },
  };
  dom.window.__TAURITAVERN_HOST__ = { kind: 'desktop' };

  const calls = [];
  const changes = [];
  let visible = open;
  let select = null;
  function mountThemeSelect() {
    if (select?.isConnected) return;
    select = document.createElement('select');
    select.id = 'themes';
    select.innerHTML = '<option value="Cloudy" selected>Cloudy Sky</option>' +
      '<option value="Mint">Mint Garden</option>';
    select.addEventListener('change', () => {
      changes.push(select.value);
      context.powerUserSettings.theme = select.value;
    });
    panel.appendChild(select);
  }
  function unmountThemeSelect() {
    select?.remove();
    select = null;
  }
  if (open) mountThemeSelect();

  dom.window.__TAURITAVERN_PANEL_RUNTIME__ = {
    setVisible(slot, nextVisible) {
      assert.equal(slot, 'settings');
      visible = Boolean(nextVisible);
      calls.push(['setVisible', visible]);
    },
    reconcile() {
      calls.push(['reconcile', visible]);
      if (visible) mountThemeSelect();
      else unmountThemeSelect();
    },
  };
  return { dom, context, panel, calls, changes };
}

async function makeAdapter(env) {
  return createTauriTavernAdapter(env.dom.window, env.dom.window.document);
}

test('TT Quick UI can import the native OpenAI prompt manager used by Session Companion', async () => {
  const env = makeTT();
  const importedUrls = [];
  Object.defineProperty(env.dom.window, 'Function', {
    configurable: true,
    value: (...args) => {
      assert.deepEqual(args, ['url', 'return import(url)']);
      return url => {
        importedUrls.push(url);
        return Promise.resolve({ getPresetApplicationPromise: async () => true });
      };
    },
  });

  const adapter = await makeAdapter(env);
  const quickUIService = createQuickUIService({
    hostAdapter: adapter,
    hostWindow: env.dom.window,
    hostDocument: env.dom.window.document,
  });
  const controller = new env.dom.window.AbortController();
  const quickUI = quickUIService.createModuleView({ id: 'session.companion', signal: controller.signal });
  try {
    const module = await quickUI.importScript('/scripts/openai.js');
    assert.equal(typeof module.getPresetApplicationPromise, 'function');
    assert.equal(new URL(importedUrls[0]).pathname, '/scripts/openai.js');
    assert.equal(adapter.getInfo().themeControlAvailable, true,
      'a parked TT theme control is available through the verified lease');

    await assert.rejects(
      quickUI.importScript('/scripts/unapproved-module.js'),
      error => error?.code === 'TLE_HOST_CAPABILITY_UNSUPPORTED',
      'the OpenAI module exception must not broaden the host import allowlist',
    );
  } finally {
    quickUI.destroy();
    quickUIService.destroy();
    controller.abort();
    env.dom.window.close();
  }
});

test('Resource Catalog reads and applies TT themes while restoring the parked settings drawer', async () => {
  const env = makeTT();
  const adapter = await makeAdapter(env);
  const service = createResourceCatalogService({
    hostWindow: env.dom.window,
    hostDocument: env.dom.window.document,
    hostAdapter: adapter,
  });
  const controller = new env.dom.window.AbortController();
  const catalog = service.createModuleView({ id: 'session.companion', signal: controller.signal });
  try {
    const themes = await catalog.list('theme', { mount: false });
    assert.deepEqual(themes.map(item => item.value), ['Cloudy', 'Mint']);
    assert.equal(themes[0].label, 'Cloudy Sky');
    assert.equal(themes[0].selected, true);
    assert.equal(env.panel.querySelector('#themes'), null,
      'reading a theme list must not leave the native settings drawer mounted');
    assert.equal(env.panel.classList.contains('openDrawer'), false);
    assert.deepEqual(env.calls, [
      ['setVisible', true], ['reconcile', true], ['setVisible', false], ['reconcile', false],
    ]);

    env.calls.length = 0;
    const result = await catalog.apply('theme', { value: 'Mint' });
    assert.deepEqual(result, { applied: true, id: 'theme', value: 'Mint' });
    assert.deepEqual(env.changes, ['Mint'], 'applying a theme must dispatch the native select change event');
    assert.equal(env.context.powerUserSettings.theme, 'Mint');
    assert.equal(env.panel.querySelector('#themes'), null,
      'applying a theme must restore the parked settings drawer afterwards');
    assert.equal(env.panel.classList.contains('openDrawer'), false);
    assert.deepEqual(env.calls, [
      ['setVisible', true], ['reconcile', true], ['setVisible', false], ['reconcile', false],
    ]);
  } finally {
    catalog.destroy();
    service.destroy();
    controller.abort();
    env.dom.window.close();
  }
});

test('TT theme-control lease restores a closed drawer after callback failure and leaves an open drawer untouched', async () => {
  const closed = makeTT();
  const closedAdapter = await makeAdapter(closed);
  assert.throws(() => closedAdapter.withThemeControl(() => {
    throw new Error('theme read failed');
  }), /theme read failed/);
  assert.equal(closed.panel.querySelector('#themes'), null);
  assert.equal(closed.panel.classList.contains('openDrawer'), false);
  assert.deepEqual(closed.calls, [
    ['setVisible', true], ['reconcile', true], ['setVisible', false], ['reconcile', false],
  ]);
  closed.dom.window.close();

  const open = makeTT({ open: true });
  const openAdapter = await makeAdapter(open);
  const originalSelect = open.panel.querySelector('#themes');
  assert.equal(openAdapter.withThemeControl(select => select), originalSelect);
  assert.equal(open.panel.classList.contains('openDrawer'), true);
  assert.equal(open.panel.querySelector('#themes'), originalSelect);
  assert.deepEqual(open.calls, [], 'an already-open native drawer must not be toggled or reconciled');
  open.dom.window.close();
});

console.log('TT Companion host compatibility: native prompt-manager import, parked theme listing/application and drawer-state restoration passed.');
