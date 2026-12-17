import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';

function extractStablePickerRule(source, selector, declaration) {
  const firstSelector = source.indexOf(selector);
  assert.notEqual(firstSelector, -1, 'the picker selector exists in both source files');
  const declarationIndex = source.indexOf(declaration, firstSelector);
  assert.notEqual(declarationIndex, -1, 'the expected picker declaration exists after its selector');
  const selectorIndex = source.lastIndexOf(selector, declarationIndex);
  const closingBrace = source.indexOf('}', declarationIndex);
  assert.ok(closingBrace > declarationIndex, 'the picker declaration block is complete');
  return source.slice(selectorIndex, closingBrace + 1)
    .replaceAll('\\n', '\n')
    .replaceAll('\\\"', '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeHost(dom, extra = {}) {
  const document = dom.window.document;
  const hostWindow = dom.window;
  const imports = [];
  const adapter = Object.freeze({
    id: extra.id || 'st',
    hostWindow,
    hostDocument: document,
    getInfo() {
      return Object.freeze({
        id: extra.id || 'st',
        hostKind: extra.hostKind || 'web',
        extensionStoreAvailable: false,
        themeControlAvailable: Boolean(document.getElementById('themes')),
      });
    },
    getHostKind() { return extra.hostKind || 'web'; },
    fetch: async () => ({ ok: true }),
    getRequestHeaders: () => ({}),
    subscribe: () => () => {},
    withThemeControl(action) {
      const select = document.getElementById('themes');
      return action(select?.tagName === 'SELECT' && select.isConnected ? select : null);
    },
    getThemeSelect() { return document.getElementById('themes'); },
    listThemes() { return []; },
    getActiveTheme() { return ''; },
    saveSettingsDebounced: async () => true,
    resetActiveTheme: async () => true,
    importHostModule: async path => {
      imports.push(path);
      return { imported: path };
    },
  });
  return { adapter, imports };
}

function registerQuickUI(core, id = 'probe') {
  let quickUI = null;
  core.register({
    id,
    name: 'Quick UI Probe',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:quick-ui'],
    enabledByDefault: true,
    init(context) { quickUI = context.services.get('quick-ui'); },
  });
  return () => quickUI;
}

test('Quick UI creates safe DOM nodes and module-scoped buttons', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const { adapter } = makeHost(dom);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
  });
  const getQuickUI = registerQuickUI(core);
  let clicks = 0;
  try {
    await core.startAll();
    const quickUI = getQuickUI();
    const node = quickUI.node('p', 'sample', '<not html>');
    assert.equal(node.tagName, 'P');
    assert.equal(node.textContent, '<not html>');
    assert.equal(node.querySelector('*'), null);
    const nativeAddListener = dom.window.EventTarget.prototype.addEventListener;
    let buttonSignalRegistrations = 0;
    dom.window.EventTarget.prototype.addEventListener = function (type, listener, options) {
      if (this.tagName === 'BUTTON' && type === 'click' && options?.signal) buttonSignalRegistrations++;
      return nativeAddListener.call(this, type, listener, options);
    };
    const button = quickUI.button('Run', () => clicks++);
    for (let i = 0; i < 50; i++) {
      const temporary = quickUI.button('Temporary', () => {});
      dom.window.document.body.append(temporary);
      temporary.remove();
    }
    dom.window.EventTarget.prototype.addEventListener = nativeAddListener;
    assert.equal(buttonSignalRegistrations, 0, 'ephemeral buttons must not be rooted by the module signal');
    dom.window.document.body.append(button);
    button.click();
    assert.equal(clicks, 1);
    await core.stop('probe');
    button.click();
    assert.equal(clicks, 1, 'button callbacks must be inert after the owning module stops');
    assert.throws(() => quickUI.node('div'), /运行时引用已失效/);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('Quick UI modal is exclusive, closes on Escape/backdrop and restores focus state', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><button id="trigger"></button></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const { adapter } = makeHost(dom);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
  });
  const getQuickUI = registerQuickUI(core);
  try {
    await core.startAll();
    const quickUI = getQuickUI();
    const trigger = dom.window.document.getElementById('trigger');
    const first = quickUI.makePanel('First panel', trigger, 'probe-editor');
    assert.equal(first.node.isConnected, true);
    assert.equal(first.body.getAttribute('aria-label'), 'First panel');
    assert.equal(first.body.tagName, 'DIV',
      'quick popup bodies retain the Stable 0.3.369 div structure');
    assert.equal(trigger.getAttribute('aria-expanded'), 'true');
    assert.equal(dom.window.document.body.classList.contains('tle-quick-modal-open'), true);
    const quickStyle = dom.window.document.getElementById('tle-v3-quick-ui-style')?.textContent || '';
    assert.ok(quickStyle.includes('#tle-chat-tools-panel,'),
      'the shared opaque popup rule must target the actual Chat Tools panel ID');
    assert.ok(quickStyle.includes('#tle-quick-picker > .tle-quick-picker-surface'),
      'quick picker popups must use the Stable 0.3.369 width and height rules');
    assert.equal(quickStyle.includes('.tle-v3-quick-surface'), false,
      'the rebuilt popup surface must not override the Stable 0.3.369 popup skin');
    assert.equal(first.node.classList.contains('tle-v3-quick-overlay'), false);
    assert.equal(first.body.classList.contains('tle-v3-quick-surface'), false);
    assert.equal(first.body.classList.contains('tle-quick-picker-surface'), true);
    const closeButton = first.body.querySelector('.tle-quick-close');
    assert.ok(closeButton, 'the popup retains its dedicated Stable close control');
    assert.equal(closeButton.classList.contains('menu_button'), false,
      'the Stable 0.3.369 close control must not inherit the Tavern menu-button skin');
    assert.ok(quickStyle.includes('width: min(560px, calc(100vw - 32px));'));
    assert.ok(quickStyle.includes('height: min(680px, 70dvh);'));
    assert.ok(quickStyle.includes('translate: 0 clamp(16px, 2.5dvh, 24px);'));
    assert.ok(quickStyle.includes('width: 85dvw;'));
    assert.ok(quickStyle.includes('height: 80dvh;'),
      'desktop and iPhone picker dimensions match Stable 0.3.369');
    const quickUiSource = readFileSync(new URL('../../../runtime/core/quick-ui.js', import.meta.url), 'utf8');
    const stableCoreSource = readFileSync(new URL('../../../releases/v0.3.369/TLE.js', import.meta.url), 'utf8');
    assert.equal(
      extractStablePickerRule(
        quickUiSource,
        '#tle-quick-picker > .tle-quick-picker-surface {',
        'height: min(680px, 70dvh);',
      ),
      extractStablePickerRule(
        stableCoreSource,
        '#tle-quick-picker > .tle-quick-picker-surface {',
        'height: min(680px, 70dvh);',
      ),
      'desktop Quick Picker geometry remains identical to Stable 0.3.369',
    );
    assert.equal(
      extractStablePickerRule(
        quickUiSource,
        '.tle-quick-picker-surface {',
        'translate: 0 clamp(16px, 2.5dvh, 24px);',
      ).replace(/border-radius:\s*12px;/g, '').replace(/\s+/g, ' '),
      extractStablePickerRule(
        stableCoreSource,
        '.tle-quick-picker-surface {',
        'translate: 0 clamp(16px, 2.5dvh, 24px);',
      ).replace(/border-radius:\s*12px;/g, '').replace(/\s+/g, ' '),
      'mobile Quick Picker geometry remains identical to Stable 0.3.369 apart from the inherited native popup radius',
    );
    const mobileQuickStyle = quickStyle.split('@media (max-width: 700px)')[1] || '';
    const mobileSurfaceRule = mobileQuickStyle.match(/\.tle-quick-surface\s*\{([^}]*)\}/)?.[1] || '';
    const mobilePickerSurfaceRule = mobileQuickStyle.match(/\.tle-quick-picker-surface\s*\{([^}]*)\}/)?.[1] || '';
    assert.ok(mobileSurfaceRule, 'mobile Quick UI surface rule exists');
    assert.ok(mobilePickerSurfaceRule, 'mobile Quick Picker surface rule exists');
    assert.doesNotMatch(mobileSurfaceRule, /border-radius\s*:/,
      'group manager surface must inherit the Tavern popup radius');
    assert.doesNotMatch(mobilePickerSurfaceRule, /border-radius\s*:/,
      'quick picker surface must inherit the Tavern popup radius');
    assert.equal(quickStyle.includes('#${ID.chatToolsPanel}'), false,
      'the CSS string must not leave an unresolved template placeholder');
    const second = quickUI.makePanel('Second panel', trigger, 'probe-manager');
    assert.equal(first.node.isConnected, false, 'opening a new modal must close the previous one');
    assert.equal(second.node.isConnected, true);
    second.node.dispatchEvent(new dom.window.KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true,
    }));
    assert.equal(second.node.isConnected, false);
    assert.equal(dom.window.document.body.classList.contains('tle-quick-modal-open'), false);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');

    const third = quickUI.makePanel('Backdrop panel', trigger, 'probe-editor');
    third.node.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    assert.equal(third.node.isConnected, false);
    const manager = quickUI.makePanel('Group manager', trigger, 'groups');
    assert.equal(manager.body.classList.contains('tle-quick-manager'), true,
      'the original group manager keeps its wide Stable surface');
    assert.equal(manager.body.classList.contains('tle-quick-picker-surface'), false,
      'the wide group manager must not inherit the narrow picker surface');
    manager.node.dispatchEvent(new dom.window.KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true,
    }));
    assert.equal(manager.node.isConnected, false);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('Quick UI only closes panels owned by the calling package and abort closes its own panel', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const { adapter } = makeHost(dom);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
  });
  let firstUI, secondUI;
  core.register({
    id: 'probe.one', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:quick-ui'],
    init(context) { firstUI = context.services.get('quick-ui'); },
  });
  core.register({
    id: 'probe.two', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:quick-ui'],
    init(context) { secondUI = context.services.get('quick-ui'); },
  });
  try {
    await core.startAll();
    const panel = firstUI.makePanel('Owned', null, 'one-editor');
    assert.equal(secondUI.closePanel(false), false);
    assert.equal(secondUI.closeOwnedPanel('one-'), false);
    assert.equal(panel.node.isConnected, true);
    await core.stop('probe.one');
    assert.equal(panel.node.isConnected, false, 'module abort must close the module-owned modal');
    assert.throws(() => firstUI.makePanel('stale', null, 'one-editor'), /运行时引用已失效/);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('Quick UI exposes only allowlisted native selects and visible model selects', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body>' +
    '<select id="connection_profiles"><option value="profile-a">A</option></select>' +
    '<select id="private-select"></select>' +
    '<section id="rm_api_block"><select id="model_openai"></select><div hidden><select id="model_hidden"></select></div></section>' +
    '</body></html>', { url: 'https://st.test/', pretendToBeVisual: true });
  const { adapter } = makeHost(dom);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
  });
  const getQuickUI = registerQuickUI(core);
  try {
    await core.startAll();
    const quickUI = getQuickUI();
    assert.equal(quickUI.select('connection_profiles')?.value, 'profile-a');
    assert.equal(quickUI.select('private-select'), null);
    assert.deepEqual(quickUI.modelSelects().map(item => item.id), ['model_openai']);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('Quick UI host-control leases never touch TT private panel runtime and import through the adapter', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body>' +
    '<select id="themes"><option value="Cloudy">Cloudy</option></select>' +
    '<select id="world_info"></select>' +
    '</body></html>', { url: 'https://tt.test/', pretendToBeVisual: true });
  const { adapter, imports } = makeHost(dom, { id: 'tt', hostKind: 'mobile' });
  let privateRuntimeReads = 0;
  Object.defineProperty(dom.window, '__TAURITAVERN_PANEL_RUNTIME__', {
    configurable: true,
    get() { privateRuntimeReads++; throw new Error('private runtime must not be read'); },
  });
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
  });
  const getQuickUI = registerQuickUI(core);
  try {
    await core.startAll();
    const quickUI = getQuickUI();
    const theme = quickUI.withThemeControl(control => control);
    const worldInfo = quickUI.withWorldInfoControl(control => control);
    assert.equal(theme.id, 'themes');
    assert.equal(worldInfo.id, 'world_info');
    assert.equal(privateRuntimeReads, 0);
    const module = await quickUI.importScript('/scripts/openai.js');
    assert.deepEqual(module, { imported: '/scripts/openai.js' });
    assert.deepEqual(imports, ['/scripts/openai.js']);
    await assert.rejects(quickUI.importScript('/api/settings/get'), /仅允许导入酒馆/);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});

test('Quick UI closeChatTools hides only the known Session Parent panel and Core destroy removes its style', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><section id="legacy-chat-tools-panel"></section></body></html>', {
    url: 'https://st.test/', pretendToBeVisual: true,
  });
  const { adapter } = makeHost(dom);
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, hostAdapter: adapter, version: '0.3.377',
  });
  const getQuickUI = registerQuickUI(core);
  try {
    await core.startAll();
    const quickUI = getQuickUI();
    const panel = quickUI.makePanel('Panel', null, 'probe');
    assert.equal(panel.node.isConnected, true);
    core.chatTools.panel.hidden = false;
    assert.equal(quickUI.closeChatTools(), true);
    assert.equal(core.chatTools.panel.hidden, true);
    assert.equal(dom.window.document.getElementById('legacy-chat-tools-panel').hidden, false,
      'Quick UI must not hide an unrelated legacy element that merely resembles a Session Parent panel.');
    await core.destroy();
    assert.equal(panel.node.isConnected, false);
    assert.equal(dom.window.document.getElementById('tle-v3-quick-ui-style'), null);
  } finally {
    if (!core.state.destroyed) await core.destroy();
    dom.window.close();
  }
});
