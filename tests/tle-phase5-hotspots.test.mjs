import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { usesRuntimeV3 } from './helpers/core-test-context.mjs';

if (usesRuntimeV3()) {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const navigationSource = read('runtime/features/navigation/index.js');
  const chatToolsSource = read('runtime/core/chat-tools.js');
  const informationSource = read('runtime/features/information-station/index.js');
  const companionSource = read('modules/src/session-companion.js');

  function sourceSection(source, startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    assert.ok(start >= 0 && end > start, 'Missing Core API v3 source section: ' + startMarker);
    return source.slice(start, end);
  }

  // Floor-zero geometry is owned by the Navigation package. Keep all computed
  // style reads inside the temporary measuring state and restore it on failure.
  const attributes = new Set(['data-tle-nav']);
  const properties = new Map();
  const priorities = new Map();
  const trace = [];
  const body = {
    parentElement: null,
    hasAttribute: name => attributes.has(name),
    getAttribute: name => attributes.has(name) ? '' : null,
    setAttribute: name => { attributes.add(name); trace.push('attribute:set'); },
    removeAttribute: name => { attributes.delete(name); trace.push('attribute:remove'); },
    style: {
      getPropertyValue: name => properties.get(name) || '',
      getPropertyPriority: name => priorities.get(name) || '',
      setProperty: (name, value, priority = '') => {
        properties.set(name, value); priorities.set(name, priority); trace.push('property:set');
      },
      removeProperty: name => { properties.delete(name); priorities.delete(name); },
    },
  };
  const message = {};
  const chat = { querySelector: () => message };
  let failRead = false;
  const geometry = {
    body,
    doc: { getElementById: () => chat },
    win: { getComputedStyle(element) {
      assert.ok(attributes.has('data-tle-floor-zero-measuring'),
        'all geometry reads precede restoring the measuring attribute');
      trace.push(element === chat ? 'read:chat' : 'read:message');
      if (element === message && failRead) throw new Error('measurement failed');
      return element === chat
        ? { paddingBlockStart: '12px', display: 'flex', flexDirection: 'column', rowGap: '3px' }
        : { marginBlockStart: '5px' };
    }},
    context: { signal: { aborted: false } },
  };
  vm.runInNewContext(
    sourceSection(navigationSource, '  const FLOOR_ZERO_MEASURING_ATTRIBUTE', '  function queueFloorZeroClearanceSync')
      + '\nglobalThis.sync = syncFloorZeroClearance;',
    geometry,
  );
  geometry.sync();
  assert.deepEqual(trace.slice(0, 4), ['attribute:set', 'read:chat', 'read:message', 'attribute:remove']);
  assert.equal(properties.get('--tle-floor-zero-padding-base'), '12px');
  assert.equal(properties.get('--tle-floor-zero-message-margin'), '5px');
  assert.equal(properties.get('--tle-floor-zero-row-gap'), '3px');
  trace.length = 0;
  geometry.sync();
  assert.ok(!trace.includes('property:set'), 'unchanged geometry must not write CSS variables');
  failRead = true;
  assert.throws(() => geometry.sync(), /measurement failed/);
  assert.ok(!attributes.has('data-tle-floor-zero-measuring'),
    'measurement attribute is restored on failure');

  // Chat Tools owns external fullscreen hit testing. The hit stack is inspected
  // in paint order; the fallback restores the exact original inline declarations.
  const child = {};
  const external = {
    id: 'external',
    isConnected: true,
    hidden: false,
    style: { position: 'fixed', display: 'block', visibility: 'visible', opacity: '1' },
    parentElement: null,
    closest: () => null,
    matches: () => false,
    getBoundingClientRect: () => ({
      width: 1000, height: 800, left: 0, top: 0, right: 1000, bottom: 800,
    }),
  };
  let pointerWrites = 0;
  let pointerValue = 'auto';
  let pointerPriority = 'important';
  const button = {
    id: 'tle-chat-tools-toggle',
    isConnected: true,
    hidden: false,
    contains: node => node === child,
    matches: () => true,
    closest: () => null,
    style: {
      getPropertyValue: () => pointerValue,
      getPropertyPriority: () => pointerPriority,
      setProperty: (_name, value, priority) => {
        pointerValue = value; pointerPriority = priority; pointerWrites++;
      },
      removeProperty: () => { pointerValue = ''; pointerPriority = ''; pointerWrites++; },
    },
  };
  const returnButton = { id: 'tle-chat-shortcut', isConnected: false };
  const chatToolsPanel = { id: 'tle-chat-tools-panel', isConnected: false };
  const ordinary = {
    id: 'ordinary',
    style: { position: 'static', display: 'block', visibility: 'visible', opacity: '1' },
    closest: () => null,
    matches: () => false,
  };
  const surfaceAttributes = new Set();
  const html = {
    parentElement: null,
    style: { display: 'block', visibility: 'visible', opacity: '1' },
    clientWidth: 1000,
    clientHeight: 800,
  };
  const surfaceBody = {
    parentElement: html,
    dataset: {},
    style: { display: 'block', visibility: 'visible', opacity: '1' },
    hasAttribute: name => surfaceAttributes.has(name),
    toggleAttribute: (name, force) => {
      if (force) surfaceAttributes.add(name);
      else surfaceAttributes.delete(name);
    },
  };
  const queryResults = new Map();
  let hits = [child, button, external];
  const hostDocument = {
    body: surfaceBody,
    documentElement: html,
    getElementById: id => id === 'tle-chat-shortcut' ? returnButton : null,
    elementsFromPoint: () => hits,
    querySelectorAll: selector => queryResults.get(selector) || [],
  };
  html.parentElement = hostDocument;
  external.parentElement = surfaceBody;
  const buttonStyle = {
    width: '36px', height: '36px', right: '8px', top: '4px',
    display: 'block', visibility: 'visible', opacity: '1',
  };
  let activeOwner = '';
  const hostWindow = {
    innerWidth: 1000,
    innerHeight: 800,
    getComputedStyle(element) {
      if (element === button) return buttonStyle;
      return element?.style || { display: 'block', visibility: 'visible', opacity: '1' };
    },
  };
  const surfaceFixture = {
    hostDocument,
    hostWindow,
    options: { getActiveSurfaceOwner: () => activeOwner },
    initialExternalSurfaceAttribute: false,
    ownsExternalSurfaceAttribute: false,
    button,
    returnButton,
    panel: chatToolsPanel,
    PANEL_ID: 'tle-chat-tools-panel',
  };
  vm.runInNewContext(
    sourceSection(chatToolsSource, 'const NATIVE_DRAWER_SELECTOR =', 'const STYLE_TEXT =')
      + sourceSection(chatToolsSource, '  function getActiveSurfaceOwner()', '  function readChatShortcutDestination()')
      + '\nglobalThis.detect = hasExternalFullscreenSurfaceAtChatToolsButton;'
      + '\nglobalThis.visible = isActuallyVisible;'
      + '\nglobalThis.covering = isViewportCoveringFixedSurface;'
      + '\nglobalThis.syncExternal = syncExternalSurfaceAttribute;'
      + '\nglobalThis.blocking = isBlockingSurface;'
      + '\nglobalThis.hasDrawer = hasOpenNativeDrawer;'
      + '\nglobalThis.hasModal = hasOpenModal;'
      + '\nglobalThis.drawerSelector = NATIVE_DRAWER_SELECTOR;'
      + '\nglobalThis.modalSelector = MODAL_SELECTOR;',
    surfaceFixture,
  );
  assert.equal(surfaceFixture.detect(), true);
  assert.equal(pointerWrites, 0, 'elementsFromPoint must not modify inline styles');
  assert.equal(surfaceFixture.syncExternal(), true);
  assert.ok(surfaceAttributes.has('data-tle-external-surface'));
  assert.equal(surfaceFixture.blocking(), true);

  const hostShell = {
    id: 'sheld',
    isConnected: true,
    hidden: false,
    style: { position: 'fixed', display: 'block', visibility: 'visible', opacity: '1' },
    parentElement: null,
    closest: () => null,
    matches: selector => selector.split(',').some(item => item.trim() === '#sheld'),
    getBoundingClientRect: () => ({
      width: 1000, height: 800, left: 0, top: 0, right: 1000, bottom: 800,
    }),
  };
  assert.equal(surfaceFixture.covering(hostShell, 1000, 800), false,
    'the host chat shell itself is not an external fullscreen overlay');

  const nestedExternal = {
    id: 'nested-external',
    isConnected: true,
    hidden: false,
    style: { position: 'fixed', display: 'block', visibility: 'visible', opacity: '1' },
    parentElement: hostShell,
    closest: () => null,
    matches: () => false,
    getBoundingClientRect: () => ({
      width: 1000, height: 800, left: 0, top: 0, right: 1000, bottom: 800,
    }),
  };
  assert.equal(surfaceFixture.covering(nestedExternal, 1000, 800), true,
    'a real fullscreen overlay nested inside the host shell remains detectable');

  hits = [button, ordinary, external];
  assert.equal(surfaceFixture.detect(), false,
    'do not detect a fullscreen surface behind a different first host hit');
  assert.equal(pointerWrites, 0);
  assert.equal(surfaceFixture.syncExternal(), false);
  assert.ok(!surfaceAttributes.has('data-tle-external-surface'));

  delete hostDocument.elementsFromPoint;
  hostDocument.elementFromPoint = () => external;
  assert.equal(surfaceFixture.detect(), true);
  assert.equal(pointerValue, 'auto');
  assert.equal(pointerPriority, 'important');
  assert.equal(pointerWrites, 2, 'fallback restores the original pointer-events declaration');

  const surface = {
    id: 'external-fullscreen',
    isConnected: true,
    hidden: false,
    parentElement: surfaceBody,
    style: { position: 'fixed', visibility: 'visible', display: 'block', opacity: '1' },
    matches: () => false,
    closest: () => null,
    getBoundingClientRect() {
      this.rectReads++;
      return { width: 1000, height: 800, left: 0, top: 0, right: 1000, bottom: 800 };
    },
    rectReads: 0,
  };
  let styleReads = 0;
  const originalGetComputedStyle = hostWindow.getComputedStyle;
  hostWindow.getComputedStyle = element => {
    if (element === surface) styleReads++;
    return originalGetComputedStyle(element);
  };
  assert.equal(surfaceFixture.covering(surface, 1000, 800), true);
  assert.equal(styleReads, 1, 'fixed-surface visibility reuses its computed style');
  assert.equal(surface.rectReads, 1, 'fixed-surface visibility reuses its measured rect');

  hostDocument.elementFromPoint = () => ordinary;
  assert.equal(surfaceFixture.syncExternal(), false);
  activeOwner = 'engine-hub';
  assert.equal(surfaceFixture.blocking(), true,
    'the explicit Core surface owner also blocks Chat Tools');
  activeOwner = '';
  assert.equal(surfaceFixture.hasDrawer(), false);
  assert.equal(surfaceFixture.hasModal(), false);

  const debuggerModal = {
    id: 'tle-mobile-debugger',
    isConnected: true,
    hidden: false,
    parentElement: surfaceBody,
    style: { display: 'block', visibility: 'visible', contentVisibility: 'visible', opacity: '1' },
    closest: selector => selector === '#tle-mobile-debugger' ? debuggerModal : null,
    matches: () => false,
    getBoundingClientRect: () => ({ width: 900, height: 700 }),
  };
  queryResults.set(surfaceFixture.modalSelector, [debuggerModal]);
  assert.equal(surfaceFixture.hasModal(), false,
    'the TLE mobile debugger must not classify itself as an external modal');
  assert.equal(surfaceFixture.blocking(), false,
    'opening the diagnostic debugger must not make Chat Tools hide itself');
  queryResults.delete(surfaceFixture.modalSelector);

  const popup = {
    isConnected: true,
    hidden: false,
    parentElement: surfaceBody,
    style: { display: 'block', visibility: 'visible', contentVisibility: 'visible', opacity: '1' },
    closest: () => null,
    matches: () => false,
    getBoundingClientRect: () => ({ width: 500, height: 400 }),
  };
  queryResults.set(surfaceFixture.modalSelector, [popup]);
  assert.equal(surfaceFixture.hasModal(), true);
  popup.style.display = 'none';
  assert.equal(surfaceFixture.hasModal(), false,
    'invisible host popups must not be treated as blocking overlays');
  popup.style.display = 'block';
  queryResults.delete(surfaceFixture.modalSelector);
  queryResults.set(surfaceFixture.drawerSelector, [popup]);
  assert.equal(surfaceFixture.hasDrawer(), true);
  assert.equal(surfaceFixture.blocking(), true, 'native drawers block the chat-only ellipsis');
  queryResults.delete(surfaceFixture.drawerSelector);

  // Information Station quick picker preserves grouped ordering, unknown
  // assignments, filtering, fresh identity validation and existing row nodes.
  const dom = new JSDOM('<!doctype html><body></body>');
  const { window } = dom;
  const doc = window.document;
  const entries = [
    { key: 'b', value: 'B', label: 'Beta', selected: false },
    { key: 'a', value: 'A', label: 'Alpha', selected: true },
    { key: 'c', value: 'C', label: 'Gamma', disabled: true },
  ];
  const groupData = {
    groupsByModule: { character: [{ id: 'first', name: 'First', collapsed: false }] },
    assignments: { character: { a: 'first', b: 'removed-group' } },
  };
  let activePanel = null;
  let panel = null;
  let applied = null;
  const listCalls = [];
  let pickerRenders = 0;
  const quickUI = {
    getCurrentPanelModule() { return activePanel?.module || null; },
    closePanel() {
      const current = activePanel;
      if (!current) return false;
      activePanel = null;
      current.abort.abort();
      current.node.remove();
      return true;
    },
    makePanel(_title, _trigger, moduleName) {
      const node = doc.createElement('div');
      const body = doc.createElement('section');
      node.appendChild(body);
      doc.body.appendChild(node);
      const current = { node, body, abort: new window.AbortController(), module: moduleName };
      activePanel = current;
      panel = current;
      return current;
    },
    isCurrentPanel(current) { return activePanel === current; },
    button(label, action) {
      const button = doc.createElement('button');
      button.textContent = label;
      button.addEventListener('click', action);
      return button;
    },
  };
  const picker = {
    doc,
    providerById: new Map([['character', {
      id: 'character', key: 'character', label: 'Characters',
      quick: true, catalogId: 'character',
    }]]),
    providerSettings: { character: { quick: true, jump: false } },
    getRenderSettings(id) {
      const provider = picker.providerById.get(id);
      return provider
        ? (picker.providerSettings[provider.key] || { visible: true, quick: false, jump: true })
        : { visible: true, quick: false, jump: true };
    },
    quickUI,
    resourceCatalog: {
      readGroups: () => groupData,
      groupsFor: (data, id) => data.groupsByModule[id] || [],
      assignmentFor: (data, id, key) => data.assignments[id]?.[key] || '',
      groupLabel: group => group.name,
      async list(_id, options) {
        listCalls.push(options?.mount);
        return entries.map(item => ({ ...item }));
      },
      async apply(_id, choice) { applied = choice.key; },
    },
    context: {
      signal: new window.AbortController().signal,
      performance: { wrapCallback: (_label, callback) => callback },
      performanceSampler: { measure(label, callback) {
        if (label === 'information.quick.render') pickerRenders++;
        return callback();
      } },
      reportError(error) { throw error; },
    },
    activateInfo() {},
  };
  vm.runInNewContext(
    sourceSection(informationSource, '  let activeQuickPanel = null;', '  function render()')
      + '\nglobalThis.open = openQuickPicker;',
    picker,
  );
  assert.equal(picker.open('character', null), true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(pickerRenders, 1, 'a successful catalog load renders the picker only once');
  const list = panel.body.querySelector('.scrollableInner');
  assert.deepEqual([...list.querySelectorAll('button[data-quick-key]')].map(item => item.dataset.quickKey), ['a', 'b', 'c']);
  assert.equal(list.querySelector('[data-quick-key="a"]').getAttribute('aria-pressed'), 'true');
  assert.equal(list.querySelector('[data-quick-key="c"]').disabled, true);

  const search = panel.body.querySelector('input');
  search.value = 'first';
  search.dispatchEvent(new window.Event('input'));
  assert.deepEqual([...list.querySelectorAll('button[data-quick-key]')].map(item => item.dataset.quickKey), ['a']);
  search.value = '';
  search.dispatchEvent(new window.Event('input'));
  const choose = list.querySelector('[data-quick-key="a"]');
  choose.click();
  assert.equal(list.querySelector('[data-quick-key="a"]'), choose,
    'busy selection preserves the existing option node');
  assert.equal(choose.disabled, true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(applied, 'a');
  assert.deepEqual(listCalls, [true, false]);
  assert.equal(activePanel, null);
  dom.window.close();

  // Role changes use one snapshot for both the visible list and auto-selection.
  const changeStart = companionSource.indexOf('  function companionOnChatChanged(');
  const changeEnd = companionSource.indexOf('  function companionQueueStartupRestore(', changeStart);
  assert.ok(changeStart >= 0 && changeEnd > changeStart);
  let pendingRoleChange, reads = 0, reset = 0;
  const role = { key: 'new-role', name: 'New role' };
  const data = { plans: [], scheduleTokens: {} };
  const companion = {
    HOST_WIN: { clearTimeout() {}, setTimeout(fn) { pendingRoleChange = fn; return 1; } },
    companionRuntime: { timer: 0, lastRole: 'old-role', lastScheduleToken: '', startupRestorePending: false },
    signal: { aborted: false },
    PAGE_ID: 'session.companion',
    state: { chatTools: { open: true, page: 'session.companion' } },
    companionCurrentRole: () => role,
    companionRead: () => { reads++; return data; },
    companionRefreshList: (snapshot, current) => { assert.equal(snapshot, data); assert.equal(current, role); },
    companionAutoTarget: (snapshot, current) => { assert.equal(snapshot, data); assert.equal(current, role); return null; },
    companionArmSchedule() {},
    companionShouldAutoApply: () => false,
    chatContext: { isGenerating: () => false },
    companionPromptResetOverlay: () => { reset++; },
  };
  vm.runInNewContext(
    companionSource.slice(changeStart, changeEnd) + '\nglobalThis.onChange = companionOnChatChanged;',
    companion,
  );
  companion.onChange();
  pendingRoleChange();
  assert.equal(reads, 1);
  assert.equal(reset, 1, 'a real role change must still restore the prior overlay');
  assert.equal(companion.companionRuntime.lastRole, role.key);

  console.log('TLE Phase 5 Core API v3 geometry, external-surface hit testing, Information Station quick picker and Companion regressions passed.');
} else {
const source = readFileSync(new URL('../development/organizer/TLE.js', import.meta.url), 'utf8');
new vm.Script(source, { filename: 'development/organizer/TLE.js' });
function section(startMarker, endMarker) {
  const start = source.indexOf(startMarker), end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, 'Missing source section: ' + startMarker);
  return source.slice(start, end);
}

// Geometry reads stay together while the natural chat padding is exposed.
const attributes = new Set(['data-tle-nav']);
const properties = new Map();
const trace = [];
const body = {
  hasAttribute: name => attributes.has(name),
  setAttribute: name => { attributes.add(name); trace.push('attribute:set'); },
  removeAttribute: name => { attributes.delete(name); trace.push('attribute:remove'); },
  style: {
    getPropertyValue: name => properties.get(name) || '',
    setProperty: (name, value) => { properties.set(name, value); trace.push('property:set'); },
    removeProperty: name => properties.delete(name),
  },
};
const message = {};
const chat = { querySelector: () => message };
let failRead = false;
const geometry = {
  HOST_DOC: { body, getElementById: () => chat },
  HOST_WIN: { getComputedStyle(element) {
    assert.ok(attributes.has('data-tle-floor-zero-measuring'), 'all geometry reads precede restoring the measuring attribute');
    trace.push(element === chat ? 'read:chat' : 'read:message');
    if (element === message && failRead) throw new Error('measurement failed');
    return element === chat
      ? { paddingBlockStart: '12px', display: 'flex', flexDirection: 'column', rowGap: '3px' }
      : { marginBlockStart: '5px' };
  }},
  state: { destroyed: false },
};
vm.runInNewContext(section("  const FLOOR_ZERO_MEASURING_ATTRIBUTE", "  function queueFloorZeroClearanceSync") +
  '\nglobalThis.sync = syncFloorZeroClearance;', geometry);
geometry.sync();
assert.deepEqual(trace.slice(0, 4), ['attribute:set', 'read:chat', 'read:message', 'attribute:remove']);
assert.equal(properties.get('--tle-floor-zero-padding-base'), '12px');
assert.equal(properties.get('--tle-floor-zero-message-margin'), '5px');
assert.equal(properties.get('--tle-floor-zero-row-gap'), '3px');
trace.length = 0;
geometry.sync();
assert.ok(!trace.includes('property:set'), 'unchanged geometry must not write CSS variables');
failRead = true;
assert.throws(() => geometry.sync(), /measurement failed/);
assert.ok(!attributes.has('data-tle-floor-zero-measuring'), 'measurement attribute is restored on failure');

// Read-only hit stack preserves the first non-TLE surface; fallback restores
// existing inline declarations exactly if elementsFromPoint is unavailable.
const child = {}, external = { fullscreen: true }, ordinary = {};
let pointerWrites = 0;
let pointerValue = 'auto', pointerPriority = 'important';
const button = {
  isConnected: true, contains: node => node === child,
  style: {
    getPropertyValue: () => pointerValue,
    getPropertyPriority: () => pointerPriority,
    setProperty: (_name, value, priority) => { pointerValue = value; pointerPriority = priority; pointerWrites++; },
    removeProperty: () => { pointerValue = ''; pointerPriority = ''; pointerWrites++; },
  },
};
const hits = {
  HOST_DOC: { documentElement: { clientWidth: 1000, clientHeight: 800 }, elementsFromPoint: () => [child, button, external] },
  HOST_WIN: { getComputedStyle: () => ({ width: '36px', height: '36px', right: '8px', top: '4px' }) },
  state: { chatTools: { button, panel: null }, chatShortcut: null },
  isExternalFullscreenSurface: node => Boolean(node.fullscreen),
  hasExternalFullscreenSurfaceInShadowTree: () => false,
};
vm.runInNewContext(section("  function hasExternalFullscreenSurfaceAtChatToolsButton()", "  function queueChatShortcutRefresh()") +
  '\nglobalThis.detect = hasExternalFullscreenSurfaceAtChatToolsButton;', hits);
assert.equal(hits.detect(), true);
assert.equal(pointerWrites, 0);
hits.HOST_DOC.elementsFromPoint = () => [button, ordinary, external];
assert.equal(hits.detect(), false, 'do not detect an external surface behind a different host hit');
assert.equal(pointerWrites, 0);
delete hits.HOST_DOC.elementsFromPoint;
hits.HOST_DOC.elementFromPoint = () => external;
assert.equal(hits.detect(), true);
assert.equal(pointerValue, 'auto');
assert.equal(pointerPriority, 'important');
assert.equal(pointerWrites, 2);

// Visibility and fixed-surface checks reuse the candidate's style and rect.
const ancestor = { parentElement: null, style: { visibility: 'visible', display: 'block', opacity: '1' } };
let rectReads = 0, styleReads = 0;
const surface = {
  id: 'external', hidden: false, parentElement: ancestor, closest: () => null,
  style: { position: 'fixed', visibility: 'visible', display: 'block', opacity: '1' },
  getBoundingClientRect() { rectReads++; return { width: 1000, height: 800, left: 0, top: 0, right: 1000, bottom: 800 }; },
};
const visibility = {
  HOST_DOC: {}, HOST_WIN: { getComputedStyle: element => { if (element === surface) styleReads++; return element.style; } },
  isTleOwnedOverlayElement: () => false,
};
vm.runInNewContext(section('  function isActuallyVisible(', '  function hasOpenChatOverlay()') +
  section('  function isViewportCoveringFixedSurface(', '  function isExternalFullscreenSurface(') +
  '\nglobalThis.detect = isViewportCoveringFixedSurface;', visibility);
assert.equal(visibility.detect(surface, 1000, 800), true);
assert.equal(styleReads, 1);
assert.equal(rectReads, 1);

// Quick picker keeps group order, unknown assignments, filtering and fresh
// identity revalidation. Busy state disables existing rows, not rebuilding them.
const dom = new JSDOM('<!doctype html><body></body>');
const { window } = dom;
const doc = window.document;
const labels = [];
const entries = [
  { key: 'b', label: 'Beta', selected: false },
  { key: 'a', label: 'Alpha', selected: true },
  { key: 'c', label: 'Gamma', disabled: true },
];
const groupData = {
  groupsByModule: { character: [{ id: 'first', name: 'First' }] },
  assignments: { character: { a: 'first', b: 'removed-group' } },
};
let applied = null, panel;
function node(tag, className = '', value = '') {
  const el = doc.createElement(tag);
  el.className = className; el.textContent = value; return el;
}
const picker = {
  HOST_DOC: doc, HOST_WIN: window, quickPanel: null, state: { destroyed: false },
  QUICK_MODULES: [{ id: 'character', title: 'Characters' }],
  infoSettings: { character: { jump: false } },
  quickNode: node,
  quickButton(value, action, cls = 'menu_button') { const el = node('button', cls, value); el.addEventListener('click', action); return el; },
  quickSearchBox: () => node('input'),
  quickScrollList: () => node('div', 'list'),
  readQuickGroups: () => groupData,
  quickGroupsFor: (data, id) => data.groupsByModule[id],
  quickGroupLabel: group => group.name,
  makeQuickPanel(_title, _trigger, module) {
    const n = node('section'), b = node('div');
    n.append(b); doc.body.append(n);
    panel = { node: n, body: b, module, abort: new window.AbortController() };
    picker.quickPanel = panel; return panel;
  },
  closeQuickPanel() { picker.quickPanel = null; },
  quickCatalog: async () => entries,
  applyQuickChoice: async (_id, choice) => { applied = choice.key; },
  performanceSampler: {
    wrapCallback(label, cb) { return (...args) => { labels.push(label); return cb(...args); }; },
    measure(label, cb) { labels.push(label); return cb(); },
  },
};
vm.runInNewContext(section('  async function openQuickPicker(', '  const QUICK_DELETE_MODULES') +
  '\nglobalThis.open = openQuickPicker;', picker);
await picker.open('character', null);
const list = panel.body.querySelector('.list');
assert.deepEqual([...list.querySelectorAll('button[data-quick-key]')].map(b => b.dataset.quickKey), ['a', 'b', 'c']);
assert.equal(list.querySelector('[data-quick-key="a"]').getAttribute('aria-pressed'), 'true');
assert.equal(list.querySelector('[data-quick-key="c"]').disabled, true);
const search = panel.body.querySelector('input');
search.value = 'first'; search.dispatchEvent(new window.Event('input'));
assert.deepEqual([...list.querySelectorAll('button[data-quick-key]')].map(b => b.dataset.quickKey), ['a']);
search.value = ''; search.dispatchEvent(new window.Event('input'));
const choose = list.querySelector('[data-quick-key="a"]');
choose.click();
assert.equal(list.querySelector('[data-quick-key="a"]'), choose, 'busy selection preserves the existing option node');
assert.equal(choose.disabled, true);
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(applied, 'a');
assert.ok(labels.includes('core.quick-picker.character.catalog'));
assert.ok(labels.includes('core.quick-picker.character.render'));
assert.ok(labels.includes('core.quick-picker.character.catalog-revalidate'));
assert.ok(labels.includes('core.quick-picker.character.apply'));
dom.window.close();

// Role change reads one snapshot for both the visible list and auto-selection.
const companionSource = readFileSync(new URL('../modules/src/session-companion.js', import.meta.url), 'utf8');
const changeStart = companionSource.indexOf('  function companionOnChatChanged(');
const changeEnd = companionSource.indexOf('  function companionQueueStartupRestore(', changeStart);
assert.ok(changeStart >= 0 && changeEnd > changeStart);
let pendingRoleChange, reads = 0, reset = 0;
const role = { key: 'new-role', name: 'New role' }, data = { plans: [], scheduleTokens: {} };
const companion = {
  HOST_WIN: { clearTimeout() {}, setTimeout(fn) { pendingRoleChange = fn; return 1; } },
  companionRuntime: { timer: 0, lastRole: 'old-role', lastScheduleToken: '', startupRestorePending: false },
  signal: { aborted: false }, PAGE_ID: 'session.companion',
  state: { chatTools: { open: true, page: 'session.companion' } },
  companionCurrentRole: () => role,
  companionRead: () => { reads++; return data; },
  companionRefreshList: (snapshot, current) => { assert.equal(snapshot, data); assert.equal(current, role); },
  companionAutoTarget: (snapshot, current) => { assert.equal(snapshot, data); assert.equal(current, role); return null; },
  companionArmSchedule() {},
  companionShouldAutoApply: () => false,
  chatContext: { isGenerating: () => false },
  companionPromptResetOverlay: () => { reset++; },
};
vm.runInNewContext(companionSource.slice(changeStart, changeEnd) + '\nglobalThis.onChange = companionOnChatChanged;', companion);
companion.onChange();
pendingRoleChange();
assert.equal(reads, 1);
assert.equal(reset, 1, 'a real role change must still restore the prior overlay');
assert.equal(companion.companionRuntime.lastRole, role.key);

console.log('TLE Phase 5 Core geometry, shortcut hit tests, quick picker and Companion regressions passed.');

}
