import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('development/organizer/TLE.js');
const testManifest = JSON.parse(read('channels/test.json'));
const newline = String.fromCharCode(10);
const version = source.split('Host Diagnostics 2.0 · v')[1]?.split(newline)[0];
assert.equal(version, testManifest.release.version, 'Development Core must match the pinned Test Core candidate.');

function functionBlock(name) {
  const lines = source.split(newline);
  const signatures = ['  function ' + name + '(', '  async function ' + name + '('];
  const start = lines.findIndex(line => signatures.some(signature => line.startsWith(signature)));
  assert.notEqual(start, -1, 'Missing Core function: ' + name);
  let end = start + 1;
  while (end < lines.length && !lines[end].startsWith('  function ') && !lines[end].startsWith('  async function ')) end++;
  return lines.slice(start, end).join(newline);
}

const nativeControl = functionBlock('getNativeStreamingControl');
assert.ok(nativeControl.includes("querySelectorAll('#stream_toggle')"));
assert.ok(nativeControl.includes('control.isConnected'));
const sync = functionBlock('syncNativeStreamingToggleViews');
assert.ok(sync.includes('data-tle-stream-toggle'));
assert.ok(sync.includes('Boolean(native.checked)'));
const setter = functionBlock('setNativeStreamingEnabled');
assert.ok(setter.includes('native.checked = next'));
assert.ok(setter.includes("dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }))"));
const creator = functionBlock('createNativeStreamingToggle');
assert.ok(creator.includes('setNativeStreamingEnabled(input.checked)'));
assert.ok(creator.includes('syncNativeStreamingToggleViews()'));
assert.ok(creator.includes('input.checked = Boolean(native?.checked)'),
  'Each detached toggle must initialize from the native setting before it is mounted.');

const info = functionBlock('updateInfoStation');
assert.ok(info.includes("createNativeStreamingToggle('tle-info-stream-toggle', '流式')"));
assert.ok(info.includes('row.insertBefore(streamToggle, jumpButton)'));

const picker = functionBlock('makeQuickPanel');
assert.ok(picker.includes("module === 'preset'"));
assert.ok(picker.includes("createNativeStreamingToggle('tle-quick-stream-toggle', '流式输出')"));
assert.ok(picker.includes('heading.append(headingTitle)'));
assert.ok(picker.includes('heading.append(headingActions, closeButton)'));
const navigationClick = functionBlock('onClickCapture');
const streamGuardStart = navigationClick.indexOf("if (target.closest('.tle-info-stream-toggle'))");
assert.notEqual(streamGuardStart, -1, 'Info-station checkbox clicks must bypass row navigation.');
const streamGuardEnd = navigationClick.indexOf(newline, streamGuardStart);
assert.equal(navigationClick.slice(streamGuardStart, streamGuardEnd).trim(),
  "if (target.closest('.tle-info-stream-toggle')) return;",
  'The native checkbox click/default action must not be stopped in capture phase.');

const style = functionBlock('createStyle');
assert.ok(style.includes('tle-info-item[data-info-item="preset"]'));
assert.ok(style.includes('grid-template-columns: minmax(0, 1fr) auto 22px'));
assert.ok(style.includes('.tle-quick-picker-surface .tle-quick-stream-toggle'));
assert.ok(source.includes("event.target?.id === 'stream_toggle'"));
assert.ok(source.includes("nativeStreamingDocument.on('input.tleNativeStreamingSync', '#stream_toggle', syncNativeStreamingToggleViews)"),
  'OpenAI preset application emits a jQuery input event; synchronize after that native preset field is applied.');
assert.ok(source.includes("nativeStreamingDocument.off('.tleNativeStreamingSync')"),
  'The delegated preset-load listener must be removed with the Core lifecycle.');

console.log('TLE preset streaming controls: native state sync, info-station row, preset picker header and event-only lifecycle passed.');
