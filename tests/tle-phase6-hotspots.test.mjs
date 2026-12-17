import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { usesRuntimeV3 } from './helpers/core-test-context.mjs';

if (usesRuntimeV3()) {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const workspaceHeader = read('runtime/features/navigation/workspace-header.js');
  const informationStation = read('runtime/features/information-station/index.js');
  const hostService = read('runtime/core/host-service.js');
  const resourceCatalog = read('runtime/core/resource-catalog.js');
  const uiRegistries = read('runtime/core/ui-registries.js');
  const companionSource = read('modules/src/session-companion.js');

  function section(source, startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, 'Missing Companion source section: ' + startMarker);
    return source.slice(start, end);
  }

  // Dock and greeting behavior now belongs to the Navigation workspace header.
  assert.ok(workspaceHeader.includes('function applyDock()'));
  assert.ok(workspaceHeader.includes("body.dataset.tleV3Docked = String(docked)"));
  assert.ok(workspaceHeader.includes("dockButton.setAttribute('aria-pressed', String(docked))"));
  assert.ok(workspaceHeader.includes("function updateGreeting()"));
  assert.ok(workspaceHeader.includes("greetingLabel.textContent = 'Hello, ' + name + '.'"));

  // Information Station reads only visible providers and performs stable, no-op
  // DOM updates. Its former animation-frame queue is replaced by scoped events.
  assert.ok(uiRegistries.includes('function snapshot({ ids = null } = {})'));
  assert.ok(uiRegistries.includes('included.has(item.id)'));
  assert.ok(informationStation.includes('const visibleBuiltInIds = new Set(visibleIds)'));
  assert.ok(informationStation.includes('const snapshotIds = uiInfo.list()'));
  assert.ok(informationStation.includes('!providerById.has(item.id) || visibleBuiltInIds.has(item.id)'),
    'hidden built-in providers must stay unread while externally registered Core providers remain visible');
  assert.ok(informationStation.includes('uiInfo.snapshot({ ids: snapshotIds })'));
  assert.ok(informationStation.includes('function syncNativeStreamingModeView('));
  assert.ok(informationStation.includes('function toggleNativeStreamingMode('));
  assert.ok(informationStation.includes('host.setNativeStreamingEnabled(!state.enabled)'));
  assert.ok(informationStation.includes('station.append(heading, streamingModeRow, rows)'));
  assert.ok(informationStation.includes("streamingModeButton.addEventListener('click'"));
  assert.doesNotMatch(informationStation, /createNativeStreamingToggle|syncNativeStreamingToggleViews|data-tle-stream-toggle/);
  assert.ok(informationStation.includes('uiInfo.subscribe(event =>'));
  assert.ok(informationStation.includes("if (event?.type === 'invalidate') {"));
  assert.ok(informationStation.includes("invalidateProviderValues(id === 'preset' ? ['preset', 'preset-scheme', 'reasoning'] : id ? [id] : null)"),
    'Provider invalidation preserves unrelated cached values and still supports global invalidation.');
  assert.ok(informationStation.includes('scheduleRender()'),
    'Information Station coalesces registry invalidations into a scheduled render');
  assert.ok(informationStation.includes('observer?.disconnect()'));
  assert.ok(informationStation.includes("if (valueAction.getAttribute('aria-haspopup') !== 'dialog')"),
    'the right-side status action owns the quick-picker dialog semantics');
  assert.ok(informationStation.includes("if (value.textContent !== valueText) value.textContent = valueText"));

  // Native streaming remains a narrowly scoped Host capability, not raw Tavern
  // context access from a feature package.
  assert.ok(hostService.includes('function findNativeStreamingControl()'));
  assert.ok(hostService.includes('function readNativeStreamingState()'));
  assert.ok(hostService.includes('function writeNativeStreamingState(enabled)'));
  assert.ok(hostService.includes("if (ownerId === 'information-station')"));
  assert.ok(hostService.includes('view.getNativeStreamingState = () => readNativeStreamingState()'));

  // Reasoning cache and lazy disclosure now live in Resource Catalog. The
  // quick-catalog operation opens the native disclosure only when required.
  assert.ok(resourceCatalog.includes('let lastKnownReasoningFormat ='));
  assert.ok(resourceCatalog.includes('normalized === lastKnownReasoningFormat'));
  assert.ok(resourceCatalog.includes('async function withReasoningControl(action, signal)'));
  assert.ok(resourceCatalog.includes("nativeNavigation.openPanel('reasoning', { signal })"));
  assert.ok(resourceCatalog.includes("await waitForSelect('reasoning_select', signal, 2500)"));
  assert.ok(resourceCatalog.includes('if (disclosure && !wasOpen) disclosure.open = false'));

// Baseline restoration keeps the latest stored state and must not save if no
// active overlay record exists or if another plan owns it.
let reads = 0, writes = 0, renders = 0;
const roleOverlay = { roleKey: 'role', planId: 'plan', presetName: 'preset' };
const data = { promptActive: { role: { planId: 'plan' } }, promptBaselines: { preset: { a: true } } };
const manager = { render() { renders++; }, configuration: { promptOrder: { strategy: 'global' } } };
const overlay = {
  signal: { aborted: false },
  HOST_WIN: { SillyTavern: { getContext: () => ({}) } },
  companionRuntime: { promptOverlay: roleOverlay, promptManager: manager },
  companionRead() { reads++; return data; },
  companionSave(snapshot) { assert.equal(snapshot, data); writes++; },
  companionPromptCurrentPresetName: () => 'preset',
  companionPromptRestoreBaseline(mgr, preset, fallback, snapshot) {
    assert.equal(mgr, manager); assert.equal(preset, 'preset'); assert.equal(snapshot, data);
    return { result: { changed: ['a'] } };
  },
};
vm.runInNewContext(
  section(companionSource, '  function companionPromptClearActive(', '  function companionInstallPromptSaveBridge(') +
  section(companionSource, '  async function companionPromptResetOverlay()', '  async function companionEnsurePromptPreset(') +
  '\nglobalThis.reset = companionPromptResetOverlay; globalThis.clear = companionPromptClearActive;', overlay);
await overlay.reset();
assert.equal(reads, 1);
assert.equal(writes, 1);
assert.equal(renders, 1);
assert.equal(overlay.companionRuntime.promptOverlay, null);
assert.equal(data.promptActive.role, undefined);
overlay.clear(roleOverlay, data);
assert.equal(writes, 1, 'already-absent record must not save');
data.promptActive.role = { planId: 'different-plan' };
overlay.clear(roleOverlay, data);
assert.equal(writes, 1, 'must not delete another plan record');
assert.equal(data.promptActive.role.planId, 'different-plan');
// Auto-application receives the snapshot from the current role callback;
// a deferred or manual application must still read its own current snapshot.
let roleCallback, roleReads = 0, applied = 0;
const autoRole = { key: 'role-b', name: 'Role B' };
const autoPlan = { id: 'plan-b', name: 'Plan B', roles: ['role-b'] };
const autoData = { plans: [autoPlan], scheduleTokens: {} };
const roleSwitch = {
  HOST_WIN: { clearTimeout() {}, setTimeout(fn) { roleCallback = fn; return 19; } },
  companionRuntime: { timer: 0, lastRole: 'role-a', lastScheduleToken: '', startupRestorePending: false },
  signal: { aborted: false }, PAGE_ID: 'session.companion',
  state: { chatTools: { open: false } },
  companionCurrentRole: () => autoRole,
  companionRead() { roleReads++; return autoData; },
  companionAutoTarget: () => ({ id: autoPlan.id, plan: autoPlan }),
  companionArmSchedule() {},
  companionShouldAutoApply: ({ changed }) => changed,
  companionApply(id, automatic, snapshot) { assert.equal(id, autoPlan.id); assert.equal(automatic, true); assert.equal(snapshot, autoData); applied++; },
  console: { info() {} },
};
vm.runInNewContext(section(companionSource, '  function companionOnChatChanged(', '  function companionQueueStartupRestore(') + '\nglobalThis.switchRole = companionOnChatChanged;', roleSwitch);
roleSwitch.switchRole();
assert.equal(roleSwitch.companionRuntime.timer, 19);
roleCallback();
assert.equal(roleSwitch.companionRuntime.timer, 0);
assert.equal(roleReads, 1);
assert.equal(applied, 1);
roleSwitch.switchRole();
roleCallback();
assert.equal(applied, 1, 'same-role chat change must not auto-apply a role default');


  console.log('TLE Phase 6 Core API v3 ownership, hidden-read isolation, no-op rendering, native streaming, reasoning lifecycle and Companion snapshot tests passed.');
} else {
const source = readFileSync(new URL('../development/organizer/TLE.js', import.meta.url), 'utf8');
const companionSource = readFileSync(new URL('../modules/src/session-companion.js', import.meta.url), 'utf8');
function section(text, startMarker, endMarker) {
  const a = text.indexOf(startMarker), b = text.indexOf(endMarker, a + startMarker.length);
  assert.ok(a >= 0 && b > a, 'Missing source: ' + startMarker);
  return text.slice(a, b);
}
const dom = new JSDOM('<body><div id="top-settings-holder"><div class="tle-sidebar-info"><div data-tle-info-list></div></div></div><div id="header"><span data-tle-greeting-text></span><button id="dock"></button></div></body>');
const { window } = dom, doc = window.document;
const station = doc.querySelector('.tle-sidebar-info'), list = station.firstElementChild;
const dock = doc.getElementById('dock'), header = doc.getElementById('header');
const sandbox = {
  HOST_DOC: doc, HOST_WIN: window, navigationMode: 'info', quickPanel: null,
  INFO_STATION_MODULES: [{ id: 'api', title: '当前模型' }, { id: 'character', title: '当前角色' }],
  infoSettings: { api: { visible: true, jump: true, quick: true }, character: { visible: true, jump: true, quick: false } },
  state: { workspaceHeader: header, mobileNav: { dockToggle: dock, docked: false } },
  supportsHamburgerNavigation: () => true,
  getCurrentPersonaInfo: () => 'User',
  getInfoValues: () => ({ api: { model: 'Model A' }, character: 'Role A' }),
};
vm.runInNewContext(
  section(source, '  function updateDockToggle()', '  function setNavigationDocked(') +
  section(source, '  function updateWorkspaceHeader()', '\n  function ') +
  section(source, '  function getNativeStreamingControl()', '  function getActiveChatActionContext()') +
  section(source, '  function updateInfoStation()', '  function openCharacterWorldBook()') +
  '\nglobalThis.refresh = updateInfoStation;', sandbox);
sandbox.refresh();
const api = list.querySelector('[data-info-item="api"]'), character = list.querySelector('[data-info-item="character"]');
assert.ok(api && character);
assert.equal(api.querySelector('.tle-info-value').textContent, 'Model A');
assert.equal(api.querySelector('.tle-info-copy').getAttribute('aria-haspopup'), 'dialog');
assert.equal(character.querySelector('.tle-info-copy').getAttribute('aria-haspopup'), 'false');
assert.equal(dock.getAttribute('aria-pressed'), 'false');
const mutations = new window.MutationObserver(() => {});
mutations.observe(doc.body, { subtree: true, attributes: true, childList: true, characterData: true });
api.querySelector('.tle-info-copy').focus();
sandbox.refresh();
assert.equal(mutations.takeRecords().length, 0, 'unchanged station and header must not write DOM');
assert.equal(doc.activeElement, api.querySelector('.tle-info-copy'), 'stable refresh preserves focus');
list.prepend(character);
mutations.takeRecords();
sandbox.refresh();
assert.equal(list.firstElementChild, api);
assert.equal(list.lastElementChild, character);
sandbox.infoSettings.character.visible = false;
sandbox.quickPanel = { module: 'api' };
sandbox.refresh();
assert.equal(list.children.length, 1);
assert.equal(list.firstElementChild, api);
assert.equal(api.querySelector('.tle-info-copy').getAttribute('aria-expanded'), 'true');
sandbox.navigationMode = 'icons';
sandbox.refresh();
assert.equal(station.hidden, true);
mutations.disconnect();
dom.window.close();

// Disabled information items must not query native model controls or other hidden resources.
let apiReads = 0;
const fields = Object.fromEntries(['preset','api','reasoning','worldInfo','theme','character','characterWorldBook'].map(id => [id, { visible: false }]));
const values = {
  infoSettings: fields,
  getApiInfo: () => { apiReads++; return { model: 'A' }; },
  selectedText: () => { throw Error('hidden preset read'); },
  getCurrentThemeInfo: () => { throw Error('hidden theme read'); },
  getReasoningFormat: () => { throw Error('hidden reasoning read'); },
  getWorldInfo: () => { throw Error('hidden world read'); },
  getCurrentCharacterInfo: () => { throw Error('hidden character read'); },
  getCurrentCharacterWorldBookInfo: () => { throw Error('hidden character world read'); },
};
vm.runInNewContext(section(source, '  function getInfoValues()', '\n  function ') + '\nglobalThis.read = getInfoValues;', values);
assert.equal(values.read().api, '');
assert.equal(apiReads, 0);
fields.api.visible = true;
assert.equal(values.read().api.model, 'A');
assert.equal(apiReads, 1);

// Information station frame is coalesced, checks current navigation mode, and is
// cancelled on unload rather than keeping the host window/DOM alive for a frame.
let nextId = 0, refreshes = 0;
const frames = new Map();
const abort = new AbortController();
const scheduler = {
  HOST_WIN: {
    requestAnimationFrame(fn) { frames.set(++nextId, fn); return nextId; },
    cancelAnimationFrame(id) { frames.delete(id); },
  },
  state: { destroyed: false, abort }, navigationMode: 'info',
  updateInfoStation() { refreshes++; },
};
vm.runInNewContext(section(source, '  let infoRefreshFrame = 0;', '  // Initialize the nested reasoning disclosure') + '\nglobalThis.queue = queueInfoRefresh;', scheduler);
scheduler.queue(); scheduler.queue();
assert.equal(frames.size, 1);
const callback = frames.get(1); frames.delete(1);
scheduler.navigationMode = 'icons'; callback();
assert.equal(refreshes, 0);
scheduler.navigationMode = 'info'; scheduler.queue();
assert.equal(frames.size, 1);
abort.abort();
assert.equal(frames.size, 0);

// Baseline restoration keeps the latest stored state and must not save if no
// active overlay record exists or if another plan owns it.
let reads = 0, writes = 0, renders = 0;
const roleOverlay = { roleKey: 'role', planId: 'plan', presetName: 'preset' };
const data = { promptActive: { role: { planId: 'plan' } }, promptBaselines: { preset: { a: true } } };
const manager = { render() { renders++; }, configuration: { promptOrder: { strategy: 'global' } } };
const overlay = {
  signal: { aborted: false },
  HOST_WIN: { SillyTavern: { getContext: () => ({}) } },
  companionRuntime: { promptOverlay: roleOverlay, promptManager: manager },
  companionRead() { reads++; return data; },
  companionSave(snapshot) { assert.equal(snapshot, data); writes++; },
  companionPromptCurrentPresetName: () => 'preset',
  companionPromptRestoreBaseline(mgr, preset, fallback, snapshot) {
    assert.equal(mgr, manager); assert.equal(preset, 'preset'); assert.equal(snapshot, data);
    return { result: { changed: ['a'] } };
  },
};
vm.runInNewContext(
  section(companionSource, '  function companionPromptClearActive(', '  function companionInstallPromptSaveBridge(') +
  section(companionSource, '  async function companionPromptResetOverlay()', '  async function companionEnsurePromptPreset(') +
  '\nglobalThis.reset = companionPromptResetOverlay; globalThis.clear = companionPromptClearActive;', overlay);
await overlay.reset();
assert.equal(reads, 1);
assert.equal(writes, 1);
assert.equal(renders, 1);
assert.equal(overlay.companionRuntime.promptOverlay, null);
assert.equal(data.promptActive.role, undefined);
overlay.clear(roleOverlay, data);
assert.equal(writes, 1, 'already-absent record must not save');
data.promptActive.role = { planId: 'different-plan' };
overlay.clear(roleOverlay, data);
assert.equal(writes, 1, 'must not delete another plan record');
assert.equal(data.promptActive.role.planId, 'different-plan');
// Repeated reasoning events should not serialize the same preference.
let storageWrites = 0;
const reasoning = {
  HOST_WIN: { localStorage: { setItem(key, value) { assert.equal(key, 'reasoning-cache'); assert.equal(value, 'B'); storageWrites++; } } },
  REASONING_CACHE_KEY: 'reasoning-cache', lastKnownReasoningFormat: 'A',
};
vm.runInNewContext(section(source, '  function rememberReasoningFormat(', '  function getActiveReasoningName(') + '\nglobalThis.remember = rememberReasoningFormat;', reasoning);
assert.equal(reasoning.remember(' A '), 'A');
assert.equal(reasoning.remember(''), 'A');
assert.equal(storageWrites, 0);
assert.equal(reasoning.remember('B'), 'B');
assert.equal(reasoning.remember(' B '), 'B');
assert.equal(storageWrites, 1);

// Auto-application receives the snapshot from the current role callback;
// a deferred or manual application must still read its own current snapshot.
let roleCallback, roleReads = 0, applied = 0;
const autoRole = { key: 'role-b', name: 'Role B' };
const autoPlan = { id: 'plan-b', name: 'Plan B', roles: ['role-b'] };
const autoData = { plans: [autoPlan], scheduleTokens: {} };
const roleSwitch = {
  HOST_WIN: { clearTimeout() {}, setTimeout(fn) { roleCallback = fn; return 19; } },
  companionRuntime: { timer: 0, lastRole: 'role-a', lastScheduleToken: '', startupRestorePending: false },
  signal: { aborted: false }, PAGE_ID: 'session.companion',
  state: { chatTools: { open: false } },
  companionCurrentRole: () => autoRole,
  companionRead() { roleReads++; return autoData; },
  companionAutoTarget: () => ({ id: autoPlan.id, plan: autoPlan }),
  companionArmSchedule() {},
  companionShouldAutoApply: ({ changed }) => changed,
  companionApply(id, automatic, snapshot) { assert.equal(id, autoPlan.id); assert.equal(automatic, true); assert.equal(snapshot, autoData); applied++; },
  console: { info() {} },
};
vm.runInNewContext(section(companionSource, '  function companionOnChatChanged(', '  function companionQueueStartupRestore(') + '\nglobalThis.switchRole = companionOnChatChanged;', roleSwitch);
roleSwitch.switchRole();
assert.equal(roleSwitch.companionRuntime.timer, 19);
roleCallback();
assert.equal(roleSwitch.companionRuntime.timer, 0);
assert.equal(roleReads, 1);
assert.equal(applied, 1);
roleSwitch.switchRole();
roleCallback();
assert.equal(applied, 1, 'same-role chat change must not auto-apply a role default');

// A TT reasoning disclosure can be temporarily opened across two frames.
// Unloading at either frame must cancel the work and restore the original
// state even if TT has parked the disclosure outside the live document.
for (const mode of ['abort-before-first', 'abort-before-second', 'normal', 'already-open']) {
  const lifecycle = new AbortController();
  const queue = new Map();
  let id = 0, reads = 0, refreshes = 0, initialized = 0;
  const detail = { open: mode === 'already-open', isConnected: false, querySelector: () => ({ textContent: 'Reasoning Format' }) };
  const panel = { querySelector: () => reads++ ? { value: 'reasoning', selectedOptions: [] } : null, querySelectorAll: () => [detail] };
  const initial = {
    HOST_DOC: { querySelector: selector => selector.includes('openDrawer') ? panel : null },
    HOST_WIN: {
      requestAnimationFrame(fn) { queue.set(++id, fn); return id; },
      cancelAnimationFrame(frame) { queue.delete(frame); },
    },
    state: { destroyed: false, abort: lifecycle },
    reasoningDisclosureInitPending: false, reasoningDisclosureInitDone: false,
    rememberReasoningFormat() {},
    markReasoningDisclosureInitialized() { initialized++; },
    queueInfoRefresh() { refreshes++; },
  };
  vm.runInNewContext(section(source, '  function initializeReasoningDisclosure()', '  // Capture change before TT parks/unmounts') + '\nglobalThis.initialize = initializeReasoningDisclosure;', initial);
  initial.initialize();
  assert.equal(detail.open, true);
  assert.equal(queue.size, 1);
  if (mode !== 'abort-before-first') {
    const [frame, callback] = queue.entries().next().value;
    queue.delete(frame); callback();
  }
  if (mode.startsWith('abort')) {
    initial.state.destroyed = true;
    lifecycle.abort();
    assert.equal(initialized, 0);
    assert.equal(refreshes, 0);
  } else {
    const [frame, callback] = queue.entries().next().value;
    queue.delete(frame); callback();
    assert.equal(initialized, 1);
    assert.equal(refreshes, 1);
  }
  assert.equal(queue.size, 0);
  assert.equal(initial.reasoningDisclosureInitPending, false);
  assert.equal(detail.open, mode === 'already-open');
}

console.log('TLE Phase 6 station no-op writes, hidden reads, frame cleanup and Companion snapshot tests passed.');

}
