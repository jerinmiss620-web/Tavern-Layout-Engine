import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const host = read('runtime/core/host-service.js');
const information = read('runtime/features/information-station/index.js');
const quickUi = read('runtime/core/quick-ui.js');

const nativeControl = host.slice(
  host.indexOf('      function findNativeStreamingControl() {'),
  host.indexOf('      function readNativeStreamingState()', host.indexOf('      function findNativeStreamingControl() {')),
);
assert.ok(nativeControl.includes("querySelectorAll('#stream_toggle')"));
assert.ok(nativeControl.includes('control.isConnected'));
assert.ok(nativeControl.includes('getBoundingClientRect()'),
  'The Host Service should prefer a visible native control when Tavern renders duplicates.');

const nativeState = host.slice(
  host.indexOf('      function readNativeStreamingState() {'),
  host.indexOf('      function writeNativeStreamingState(', host.indexOf('      function readNativeStreamingState() {')),
);
assert.ok(nativeState.includes('chatCompletionSettings'));
assert.ok(nativeState.includes('saveSettingsDebounced'),
  'The native state remains writable when TT parks the checkbox.');

const nativeSetter = host.slice(
  host.indexOf('      function writeNativeStreamingState('),
  host.indexOf('      function ', host.indexOf('      function writeNativeStreamingState(') + 20),
);
assert.ok(nativeSetter.includes('control.checked = next'));
assert.ok(nativeSetter.includes("dispatchEvent(new rawWindow.Event('change', { bubbles: true }))"));
assert.ok(nativeSetter.includes('context.saveSettingsDebounced()'));

assert.ok(host.includes("if (ownerId !== 'information-station')"),
  'Only Information Station may access the native streaming bridge.');
assert.ok(host.includes('view.getNativeStreamingState = () => readNativeStreamingState()'));
assert.ok(host.includes('view.setNativeStreamingEnabled = value => writeNativeStreamingState(value)'));

// Information Station owns one independent status row. The button writes through the same
// scoped Host Service bridge and updates the active/inactive appearance without a checkbox.
assert.ok(information.includes("station.append(heading, streamingModeRow, rows)"));
assert.ok(information.includes("streamingModeTitle.textContent = '流式传输'"));
assert.doesNotMatch(information, /当前传输模式：/);
assert.ok(information.includes("streamingModeButton.className = 'tle-info-stream-state'"));
assert.ok(information.includes("function syncNativeStreamingModeView(state = readNativeStreamingState())"));
assert.ok(information.includes("function toggleNativeStreamingMode()"));
assert.ok(information.includes("host.setNativeStreamingEnabled(!state.enabled)"));
assert.ok(information.includes("streamingModeButton.addEventListener('click'"));
assert.ok(information.includes("if (!streamingModeRow.hidden) syncNativeStreamingModeView();"));
assert.ok(information.includes("doc.addEventListener('change', onChange, { signal: context.signal });"));
assert.ok(information.includes("doc.addEventListener('input', onChange, { signal: context.signal });"));
assert.ok(information.includes("const onChange = event => {"));
assert.ok(information.includes("scheduleRender();"));
assert.ok(information.includes("host.subscribeNavigationEvents(onChange)"));
assert.doesNotMatch(information, /createNativeStreamingToggle|syncNativeStreamingToggleViews|data-tle-stream-toggle|tle-v3-info-stream-toggle|tle-quick-stream-toggle/);

// Quick UI still exposes its generic heading-actions slot, but has no streaming-specific control
// or checkbox styling: stream mode no longer belongs to the Current Preset quick picker.
assert.ok(quickUi.includes('heading.append(headingTitle, headingActions, closeButton)'));
assert.ok(quickUi.includes('current.headingActions = headingActions'));
assert.doesNotMatch(quickUi, /tle-quick-stream-toggle|streaming checkbox|streaming toggle/);

console.log('TLE streaming mode: Core v3 Host Service ownership, native state/save, independent Information Station status control, one-click switching and removal of preset-picker checkbox styling passed.');
