import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const source = readFileSync(new URL('../../../runtime/features/information-station/index.js', import.meta.url), 'utf8');
const settingsStart = source.indexOf('  const PROVIDERS = Object.freeze([');
const settingsEnd = source.indexOf('  function selectedLabel(', settingsStart);
const visibilityStart = source.indexOf('  function syncStreamingShortcutVisibility(', settingsEnd);
const visibilityEnd = source.indexOf('\n  function render()', visibilityStart);

assert.ok(settingsStart >= 0 && settingsEnd > settingsStart,
  'Information Station settings API must be present.');
assert.ok(visibilityStart >= 0 && visibilityEnd > visibilityStart,
  'Information Station must own visibility of its streaming shortcut.');

function createHarness(initialConfig = null, failSave = false) {
  let persistedConfig = null;
  let renderCalls = 0;
  let closeQuickPickerCalls = 0;
  let nativeStreamingWrites = 0;
  const errors = [];
  const context = {
    settings: {
      get() { return initialConfig; },
      set(key, value) {
        if (failSave) throw new Error('simulated storage failure');
        assert.equal(key, 'config');
        persistedConfig = JSON.parse(JSON.stringify(value));
      },
    },
    reportError(error, metadata) { errors.push({ error, metadata }); },
  };
  const host = {
    getLegacyStorageItem() { return null; },
    setNativeStreamingEnabled() { nativeStreamingWrites++; },
  };
  const sandbox = {
    context,
    host,
    closeQuickPicker() { closeQuickPickerCalls++; },
    render() { renderCalls++; },
  };
  const extracted = source.slice(settingsStart, settingsEnd)
    + '\n'
    + source.slice(visibilityStart, visibilityEnd)
    + '\nglobalThis.__api = { getSettings, setStreamingShortcutEnabled, syncStreamingShortcutVisibility, providerSettings };';
  vm.runInNewContext(extracted, sandbox);
  return {
    api: sandbox.__api,
    errors,
    get persistedConfig() { return persistedConfig; },
    get renderCalls() { return renderCalls; },
    get closeQuickPickerCalls() { return closeQuickPickerCalls; },
    get nativeStreamingWrites() { return nativeStreamingWrites; },
  };
}

test('Information Station streaming setting controls only its own shortcut visibility', () => {
  const harness = createHarness();
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const { document } = dom.window;
  const stationRow = document.createElement('div');
  const stationToggle = document.createElement('label');
  stationToggle.className = 'tle-v3-info-stream-toggle';
  stationRow.appendChild(stationToggle);
  const quickPickerToggle = document.createElement('label');
  quickPickerToggle.className = 'tle-v3-info-stream-toggle tle-quick-stream-toggle';
  document.body.append(stationRow, quickPickerToggle);

  assert.equal(harness.api.getSettings().streamingShortcut.enabled, true,
    'the shortcut visibility preference defaults to enabled');
  harness.api.syncStreamingShortcutVisibility(stationRow);
  assert.equal(stationToggle.hidden, false);
  assert.equal(quickPickerToggle.hidden, false);

  assert.equal(harness.api.setStreamingShortcutEnabled(false), true);
  assert.equal(harness.api.getSettings().streamingShortcut.enabled, false);
  assert.equal(harness.persistedConfig.streamingShortcutEnabled, false,
    'the visibility preference is persisted in the Information Station module settings');
  assert.equal(harness.renderCalls, 1);
  assert.equal(harness.closeQuickPickerCalls, 0,
    'changing Information Station visibility must not close or alter the preset quick picker');
  assert.equal(harness.nativeStreamingWrites, 0,
    'the visibility setting must never write the native stream_openai state');

  harness.api.syncStreamingShortcutVisibility(stationRow);
  assert.equal(stationToggle.hidden, true,
    'disabling the setting hides only the Information Station shortcut');
  assert.equal(quickPickerToggle.hidden, false,
    'the preset quick-picker streaming control remains visible and independent');

  assert.equal(harness.api.setStreamingShortcutEnabled(true), true);
  harness.api.syncStreamingShortcutVisibility(stationRow);
  assert.equal(stationToggle.hidden, false);
  assert.equal(quickPickerToggle.hidden, false);
  assert.equal(harness.persistedConfig.streamingShortcutEnabled, true);
  assert.equal(harness.nativeStreamingWrites, 0);

  const migrated = createHarness({ streamingShortcutEnabled: false });
  assert.equal(migrated.api.getSettings().streamingShortcut.enabled, false,
    'a saved disabled preference survives module initialization');

  const failed = createHarness(null, true);
  assert.equal(failed.api.setStreamingShortcutEnabled(false), false);
  assert.equal(failed.api.getSettings().streamingShortcut.enabled, true,
    'a failed settings write rolls back the in-memory preference');
  assert.equal(failed.errors[0]?.metadata?.action, 'information.settings.streaming-shortcut');

  dom.window.close();
});
