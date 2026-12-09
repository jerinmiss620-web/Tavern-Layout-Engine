import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { createSillyTavernAdapter } from '../runtime/core/host-adapter.js';
import { createHostService } from '../runtime/core/host-service.js';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');
const start = source.indexOf('  function readNativeStreamingState() {');
const end = source.indexOf('  function render() {', start);
const listenerStart = source.indexOf("  streamingModeButton.addEventListener('click', event => {");
const listenerEnd = source.indexOf('\n\n  const unsubscribeInfo', listenerStart);
assert.ok(start >= 0 && end > start, 'Information Station native streaming mode helpers must exist.');
assert.ok(listenerStart >= 0 && listenerEnd > listenerStart,
  'the independent mode button must own its click handler.');

assert.ok(source.includes("doc.addEventListener('change', onChange, { signal: context.signal });"));
assert.ok(source.includes("doc.addEventListener('input', onChange, { signal: context.signal });"),
  'native host input/change events must refresh the independent Information Station mode.');
assert.ok(source.includes("station.append(streamingModeRow, rows)"),
  'the mode row must be independent of and precede Current Preset.');
assert.doesNotMatch(source, /createNativeStreamingToggle|syncNativeStreamingToggleViews|data-tle-stream-toggle/,
  'the old streaming checkboxes must not remain in the Information Station.');

const dom = new JSDOM('<!doctype html><html><body>' +
  '<input id="stream_toggle" type="checkbox" checked style="display:none">' +
  '<input id="stream_toggle" type="checkbox" checked>' +
  '</body></html>', { url: 'https://tavern.test/', pretendToBeVisual: true });
const { window } = dom;
const { document } = window;
const [hiddenControl, visibleControl] = document.querySelectorAll('#stream_toggle');
visibleControl.getClientRects = () => [{ width: 16, height: 16 }];
visibleControl.getBoundingClientRect = () => ({ width: 16, height: 16, top: 0, left: 0, right: 16, bottom: 16 });
const counters = { nativeChange: 0, saves: 0 };
const context = {
  chatCompletionSettings: { stream_openai: true },
  async saveSettingsDebounced() { counters.saves++; return true; },
};
window.SillyTavern = { getContext: () => context };
context.getRequestHeaders = () => ({});
window.fetch = async () => ({ ok: true });
visibleControl.addEventListener('change', () => {
  counters.nativeChange++;
  context.chatCompletionSettings.stream_openai = visibleControl.checked;
  context.saveSettingsDebounced();
});

const adapter = createSillyTavernAdapter(window, document);
const hostService = createHostService(adapter);
const controller = new window.AbortController();
const host = hostService.createModuleView({ id: 'information-station', signal: controller.signal });
const moduleContext = { signal: controller.signal };
const modeRow = document.createElement('div');
modeRow.className = 'tle-info-item tle-info-streaming-mode';
const streamingModeButton = document.createElement('button');
streamingModeButton.type = 'button';
streamingModeButton.className = 'tle-info-stream-state';
const streamingModeDot = document.createElement('span');
streamingModeDot.className = 'tle-info-stream-dot';
streamingModeDot.textContent = '·';
const streamingModeValue = document.createElement('span');
streamingModeValue.className = 'tle-info-stream-state-label';
streamingModeButton.append(streamingModeDot, streamingModeValue);
modeRow.appendChild(streamingModeButton);
const presetRow = document.createElement('div');
presetRow.className = 'tle-info-item';
const presetCopyButton = document.createElement('button');
presetCopyButton.className = 'tle-info-copy';
let quickPickerOpenCalls = 0;
presetCopyButton.addEventListener('click', () => { quickPickerOpenCalls++; });
presetRow.appendChild(presetCopyButton);
document.body.append(modeRow, presetRow);

const sandbox = {
  doc: document,
  host,
  context: moduleContext,
  streamingModeButton,
  streamingModeValue,
  streamingModeDot,
};
vm.runInNewContext(
  source.slice(start, end) +
  '\nglobalThis.streamingHelpers = { readNativeStreamingState, syncNativeStreamingModeView, toggleNativeStreamingMode };',
  sandbox,
);
const api = sandbox.streamingHelpers;
vm.runInNewContext(source.slice(listenerStart, listenerEnd), {
  streamingModeButton,
  context: moduleContext,
  toggleNativeStreamingMode: api.toggleNativeStreamingMode,
});

const initialState = api.readNativeStreamingState();
assert.deepEqual({ ...initialState }, { enabled: true, writable: true });
api.syncNativeStreamingModeView(initialState);
assert.equal(streamingModeValue.textContent, '流式');
assert.equal(streamingModeDot.hidden, false);
assert.equal(streamingModeButton.disabled, false);
assert.equal(streamingModeButton.classList.contains('is-streaming'), true);
assert.equal(modeRow.querySelector('input[type="checkbox"]'), null);
assert.equal(document.querySelector('[data-tle-stream-toggle]'), null);

let bubbledModeClicks = 0;
document.addEventListener('click', event => {
  if (modeRow.contains(event.target)) bubbledModeClicks++;
}, { signal: controller.signal });
const onNativeChange = () => api.syncNativeStreamingModeView();
document.addEventListener('input', onNativeChange, { signal: controller.signal });
document.addEventListener('change', onNativeChange, { signal: controller.signal });

// One click on the state pill switches the actual native setting and updates its label.
streamingModeButton.click();
assert.equal(visibleControl.checked, false);
assert.equal(hiddenControl.checked, true, 'a hidden duplicate native control is never selected');
assert.equal(context.chatCompletionSettings.stream_openai, false);
assert.equal(counters.nativeChange, 1);
assert.equal(counters.saves, 1);
assert.equal(streamingModeValue.textContent, '非流式');
assert.equal(streamingModeDot.hidden, true);
assert.equal(streamingModeButton.classList.contains('is-streaming'), false);
assert.equal(streamingModeButton.getAttribute('aria-pressed'), 'false');
assert.equal(bubbledModeClicks, 0, 'the state button click must not bubble into surrounding drawer handlers');
assert.equal(quickPickerOpenCalls, 0, 'the independent state row must not open the Current Preset picker');

// A native Tavern control change is reflected by the status pill without a second write.
context.chatCompletionSettings.stream_openai = true;
visibleControl.checked = true;
visibleControl.dispatchEvent(new window.Event('input', { bubbles: true }));
assert.equal(streamingModeValue.textContent, '流式');
visibleControl.dispatchEvent(new window.Event('change', { bubbles: true }));
assert.equal(streamingModeButton.getAttribute('aria-pressed'), 'true');
assert.equal(counters.nativeChange, 2);
assert.equal(counters.saves, 2);

// When the native checkbox is absent, the Host Service still uses the saved Tavern setting.
hiddenControl.remove();
visibleControl.remove();
context.chatCompletionSettings.stream_openai = false;
api.syncNativeStreamingModeView(api.readNativeStreamingState());
assert.deepEqual({ ...api.readNativeStreamingState() }, { enabled: false, writable: true });
streamingModeButton.click();
assert.equal(context.chatCompletionSettings.stream_openai, true);
assert.equal(counters.saves, 3);
assert.equal(streamingModeValue.textContent, '流式');

window.SillyTavern.getContext = () => null;
const unavailableState = api.readNativeStreamingState();
assert.deepEqual({ ...unavailableState }, { enabled: null, writable: false });
api.syncNativeStreamingModeView(unavailableState);
assert.equal(streamingModeButton.disabled, true);
assert.equal(streamingModeValue.textContent, '不可用');
assert.equal(streamingModeDot.hidden, true);

controller.abort();
const savesBeforeStaleClick = counters.saves;
streamingModeButton.click();
assert.equal(counters.saves, savesBeforeStaleClick, 'module teardown removes the state button click handler');
assert.throws(() => host.getNativeStreamingState(), /模块服务引用已失效/);
window.close();
console.log('TLE Information Station streaming mode: one-click native state switching, duplicate-control selection, external synchronization, parked-panel fallback and module teardown passed.');
