import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { createSillyTavernAdapter } from '../runtime/core/host-adapter.js';
import { createHostService } from '../runtime/core/host-service.js';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');
const start = source.indexOf('  function readNativeStreamingState() {');
const end = source.indexOf('  function render() {', start);
assert.ok(start >= 0 && end > start, 'Information Station native streaming controls must exist.');

assert.ok(source.includes("doc.addEventListener('change', onChange, { signal: context.signal });"));
assert.ok(source.includes("doc.addEventListener('input', onChange, { signal: context.signal });"),
  'native preset input events must refresh the Information Station through its module lifecycle.');
assert.ok(source.includes('if (streamingState) syncNativeStreamingToggleViews(streamingState);'),
  'render must synchronize the native streaming toggle without replacing its DOM node.');
assert.ok(source.includes("if (event?.target?.closest?.('[data-tle-stream-toggle]')) return;"),
  'the document input/change refresh must not overwrite a TLE checkbox before its native change handler saves it.');
assert.ok(source.includes('grid-column: 1;') && source.includes('grid-column: 2;') && source.includes('grid-column: 3;'),
  'the preset row must reserve separate grid tracks for the quick-picker button, streaming checkbox and jump button.');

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
const sandbox = { doc: document, host, context: moduleContext };
vm.runInNewContext(
  source.slice(start, end) +
  '\nglobalThis.streamingHelpers = { readNativeStreamingState, syncNativeStreamingToggleViews, createNativeStreamingToggle };',
  sandbox,
);
const api = sandbox.streamingHelpers;

const initialState = api.readNativeStreamingState();
assert.deepEqual({ ...initialState }, { enabled: true, writable: true });
const infoToggle = api.createNativeStreamingToggle(initialState);
const pickerToggle = api.createNativeStreamingToggle(initialState);
const infoInput = infoToggle.querySelector('input');
const pickerInput = pickerToggle.querySelector('input');
assert.equal(infoInput.checked, true);
assert.equal(pickerInput.checked, true);
assert.equal(infoInput.disabled, false);
assert.equal(pickerInput.disabled, false);

const presetRow = document.createElement('div');
presetRow.className = 'tle-info-item';
const presetCopyButton = document.createElement('button');
presetCopyButton.className = 'tle-info-copy';
let quickPickerOpenCalls = 0;
presetCopyButton.addEventListener('click', () => { quickPickerOpenCalls++; });
const presetJumpButton = document.createElement('button');
presetJumpButton.className = 'tle-info-arrow';
presetRow.append(presetCopyButton, infoToggle, presetJumpButton);
document.body.append(presetRow, pickerToggle);
let bubbledToggleClicks = 0;
document.addEventListener('click', event => {
  if (presetRow.contains(event.target)) bubbledToggleClicks++;
}, { signal: controller.signal });

const render = () => api.syncNativeStreamingToggleViews();
const onChange = event => {
  if (event?.target?.closest?.('[data-tle-stream-toggle]')) return;
  render();
};
document.addEventListener('input', onChange, { signal: controller.signal });
document.addEventListener('change', onChange, { signal: controller.signal });

// Simulate a real user click on the Information Station checkbox. The input event
// occurs before change; a premature render would restore the old native value.
infoToggle.querySelector('small').click();
assert.equal(visibleControl.checked, false);
assert.equal(hiddenControl.checked, true, 'a hidden duplicate native control is never selected');
assert.equal(context.chatCompletionSettings.stream_openai, false);
assert.equal(counters.nativeChange, 1);
assert.equal(counters.saves, 1);
assert.equal(infoInput.checked, false);
assert.equal(pickerInput.checked, false);
assert.equal(bubbledToggleClicks, 0, 'the streaming label/input click must not bubble into surrounding drawer or row handlers');
assert.equal(quickPickerOpenCalls, 0, 'clicking the streaming toggle must not open the preset quick picker');
context.chatCompletionSettings.stream_openai = true;
visibleControl.checked = true;
visibleControl.dispatchEvent(new window.Event('input', { bubbles: true }));
assert.equal(infoInput.checked, true);
assert.equal(pickerInput.checked, true);
assert.equal(counters.nativeChange, 1, 'preset input synchronization must not synthesize a second native change');
assert.equal(document.querySelectorAll('[data-tle-stream-toggle]').length, 2,
  'synchronization reuses the existing TLE controls');

hiddenControl.remove();
visibleControl.remove();
const parkedToggle = api.createNativeStreamingToggle(api.readNativeStreamingState());
document.body.append(parkedToggle);
const parkedInput = parkedToggle.querySelector('input');
assert.equal(parkedInput.checked, true);
assert.equal(parkedInput.disabled, false);
parkedInput.checked = false;
parkedInput.dispatchEvent(new window.Event('change', { bubbles: true }));
assert.equal(context.chatCompletionSettings.stream_openai, false);
assert.equal(counters.saves, 2);
api.syncNativeStreamingToggleViews();
assert.equal(infoInput.checked, false);
assert.equal(pickerInput.checked, false);
assert.equal(parkedInput.checked, false);

window.SillyTavern.getContext = () => null;
const unavailableState = api.readNativeStreamingState();
assert.deepEqual({ ...unavailableState }, { enabled: null, writable: false });
const unavailableToggle = api.createNativeStreamingToggle(unavailableState);
assert.equal(unavailableToggle.querySelector('input').disabled, true);

controller.abort();
const savesBeforeStaleChange = counters.saves;
parkedInput.checked = true;
parkedInput.dispatchEvent(new window.Event('change', { bubbles: true }));
assert.equal(counters.saves, savesBeforeStaleChange);
assert.throws(() => host.getNativeStreamingState(), /模块服务引用已失效/);
window.close();
console.log('TLE Information Station streaming runtime: scoped Host Service, native change/save, async preset input, duplicate-control selection, TT parked-panel fallback and module teardown passed.');
