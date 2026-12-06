import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isNonMainBranch } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('development/organizer/TLE.js');
const testManifest = JSON.parse(read('channels/test.json'));
const version = source.match(/Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/)?.[1];
if (!isNonMainBranch()) {
  assert.equal(version, testManifest.release.version, 'Development Core must match the pinned Test Core candidate.');
}

function functionBlock(name) {
  const lines = source.split(String.fromCharCode(10));
  const signatures = ['  function ' + name + '(', '  async function ' + name + '('];
  const start = lines.findIndex(line => signatures.some(signature => line.startsWith(signature)));
  assert.notEqual(start, -1, 'Missing Core function: ' + name);
  let end = start + 1;
  while (end < lines.length && !lines[end].startsWith('  function ') && !lines[end].startsWith('  async function ')) end++;
  return lines.slice(start, end).join(String.fromCharCode(10));
}

const nativeControl = functionBlock('getNativeStreamingControl');
assert.ok(nativeControl.includes("querySelectorAll('#stream_toggle')"));
assert.ok(nativeControl.includes('control.isConnected'));

const nativeContext = functionBlock('getNativeStreamingContext');
assert.ok(nativeContext.includes('chatCompletionSettings'),
  'The setting must remain readable when TT parks the native settings panel.');
const nativeState = functionBlock('getNativeStreamingState');
assert.ok(nativeState.includes('stream_openai'));
assert.ok(nativeState.includes('saveSettingsDebounced'));

const sync = functionBlock('syncNativeStreamingToggleViews');
assert.ok(sync.includes('data-tle-stream-toggle'));
assert.ok(sync.includes('state.enabled'));
const setter = functionBlock('setNativeStreamingEnabled');
assert.ok(setter.includes('state.control.checked = next'));
assert.ok(setter.includes("dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }))"));
assert.ok(setter.includes('context.saveSettingsDebounced()'),
  'When TT has parked the native checkbox, use the host context save API.');
const creator = functionBlock('createNativeStreamingToggle');
assert.ok(creator.includes('input.checked = Boolean(state.enabled)'));
assert.ok(creator.includes('setNativeStreamingEnabled(input.checked)'));

const info = functionBlock('updateInfoStation');
assert.ok(info.includes("createNativeStreamingToggle('tle-info-stream-toggle', '流式')"));
assert.ok(info.includes('row.insertBefore(streamToggle, jumpButton)'),
  'The info-station switch must stay on the preset-name row.');

const picker = functionBlock('makeQuickPanel');
assert.ok(picker.includes("module === 'preset'"));
assert.ok(picker.includes("createNativeStreamingToggle('tle-quick-stream-toggle', '流式输出')"));
assert.ok(picker.includes('heading.append(headingTitle)'));
assert.ok(picker.includes('heading.append(headingActions, closeButton)'),
  'The quick-picker switch must share the title row.');

assert.ok(source.includes("if (target.closest('.tle-info-stream-toggle'))"),
  'Clicking the info-station switch must not open the preset picker.');
assert.ok(source.includes("event.target?.id === 'stream_toggle'"),
  'Native checkbox changes must synchronize both TLE controls.');
assert.ok(source.includes('tle-info-item[data-info-item="preset"]'));
assert.ok(source.includes('grid-template-columns: minmax(0, 1fr) auto 22px'));
assert.ok(source.includes('.tle-quick-picker-surface .tle-quick-stream-toggle'));

console.log('TLE preset streaming controls: native state sync, parked-panel fallback, info-station row and preset picker header passed.');
