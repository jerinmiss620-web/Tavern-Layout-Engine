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
  'The Host Service should prefer a visible native checkbox when Tavern renders duplicates.');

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

const toggleStart = information.indexOf('  function createNativeStreamingToggle(');
const renderStart = information.indexOf('  function render() {', toggleStart);
assert.ok(toggleStart >= 0 && renderStart > toggleStart);
const toggleFactory = information.slice(toggleStart, renderStart);
assert.ok(toggleFactory.includes('input.checked = Boolean(state?.enabled)'));
assert.ok(toggleFactory.includes('input.disabled = !state?.writable'));
assert.ok(toggleFactory.includes('host.setNativeStreamingEnabled(input.checked)'));
assert.ok(toggleFactory.includes('syncNativeStreamingToggleViews()'));
assert.ok(toggleFactory.includes('context.signal'),
  'Each toggle listener must be removed with the owning module.');

assert.ok(information.includes("doc.addEventListener('change', onChange, { signal: context.signal });"));
assert.ok(information.includes("doc.addEventListener('input', onChange, { signal: context.signal });"),
  'Asynchronous native preset input events must refresh the toggle views.');
assert.ok(information.includes('if (streamingState) syncNativeStreamingToggleViews(streamingState);'));
assert.ok(information.includes("if (item.id === 'preset') row.appendChild(createNativeStreamingToggle(streamingState || readNativeStreamingState()));"),
  'The Information Station toggle stays on the preset row.');

assert.ok(information.includes("if (provider.id === 'preset' && current.headingActions)"));
assert.ok(information.includes("createNativeStreamingToggle(readNativeStreamingState(), '流式输出')"));
assert.ok(information.includes("streamToggle.classList.add('tle-quick-stream-toggle')"));
assert.ok(information.includes('current.headingActions.appendChild(streamToggle)'));
assert.ok(information.includes('current.headingActions.hidden = false'),
  'The preset quick-picker toggle must remain in the header action row.');

assert.ok(quickUi.includes('heading.append(headingTitle, headingActions, closeButton)'));
assert.ok(quickUi.includes('current.headingActions = headingActions'));
assert.ok(quickUi.includes('.tle-quick-surface .tle-quick-stream-toggle'));
assert.ok(quickUi.includes('.tle-quick-surface .tle-quick-stream-toggle input'));
assert.equal(quickUi.includes('.tle-quick-surface .tle-quick-stream-toggle small'), false,
  'the streaming label typography inherits the host UI theme');
assert.equal(quickUi.includes('width: 14px'), false,
  'the streaming checkbox dimensions inherit the host UI theme');

console.log('TLE preset streaming controls: Core v3 Host Service ownership, native state/save, Information Station row, preset picker header and module cleanup passed.');
