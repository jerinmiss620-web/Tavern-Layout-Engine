import test from 'node:test';
import assert from 'node:assert/strict';
import { createProviderSettings } from '../../../runtime/features/information-station/providers.js';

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
  const api = createProviderSettings({
    context, host,
    closeQuickPicker() { closeQuickPickerCalls++; },
    invalidateProviderValues() {},
    render() { renderCalls++; },
  });
  return {
    api,
    errors,
    get persistedConfig() { return persistedConfig; },
    get renderCalls() { return renderCalls; },
    get closeQuickPickerCalls() { return closeQuickPickerCalls; },
    get nativeStreamingWrites() { return nativeStreamingWrites; },
  };
}

test('Information Station streaming setting controls only its independent mode-row visibility', () => {
  const harness = createHarness();
  const stationRow = { hidden: false };

  assert.equal(harness.api.getSettings().streamingShortcut.enabled, true,
    'the mode row visibility preference defaults to enabled');
  harness.api.syncStreamingShortcutVisibility(stationRow);
  assert.equal(stationRow.hidden, false);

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
  assert.equal(stationRow.hidden, true,
    'disabling the setting hides only the independent Information Station mode row');

  assert.equal(harness.api.setStreamingShortcutEnabled(true), true);
  harness.api.syncStreamingShortcutVisibility(stationRow);
  assert.equal(stationRow.hidden, false);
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
});


test('provider settings reject unsupported actions and restore the previous value after a failed write', () => {
  const harness = createHarness();
  assert.equal(harness.api.setProviderSetting('preset-scheme', 'quick', true), false);
  assert.equal(harness.api.setProviderSetting('character-world-book', 'quick', true), false);
  assert.equal(harness.api.setProviderSetting('missing', 'visible', false), false);
  assert.equal(harness.persistedConfig, null);
  assert.equal(harness.api.setProviderSetting('preset', 'visible', false), true);
  assert.equal(harness.persistedConfig.preset.visible, false);
  assert.equal(harness.closeQuickPickerCalls, 1);
  assert.equal(harness.renderCalls, 1);
  const failed = createHarness(harness.persistedConfig, true);
  assert.equal(failed.api.setProviderSetting('preset', 'visible', true), false);
  assert.equal(failed.api.getSettings().preset.visible, false);
  assert.equal(failed.renderCalls, 0);
  assert.equal(failed.errors[0].metadata.action, 'information.settings.write');
});
