import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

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
