export const PROVIDERS = Object.freeze([
  { id: 'preset', key: 'preset', label: '预设', order: 10, panelId: 'preset', catalogId: 'preset', quick: true, jump: true },
  { id: 'preset-scheme', key: 'presetScheme', label: '预设方案', order: 15, panelId: 'preset', catalogId: 'preset-scheme', quick: false, jump: true },
  { id: 'reasoning', key: 'reasoning', label: '推理格式', order: 20, panelId: 'reasoning', catalogId: 'reasoning', quick: true, jump: true },
  { id: 'api', key: 'api', label: '模型', order: 30, panelId: 'api', catalogId: 'api', quick: true, jump: true },
  { id: 'world-info', key: 'worldInfo', label: '全局世界书', order: 40, panelId: 'worldInfo', catalogId: 'worldInfo', quick: true, jump: true },
  { id: 'theme', key: 'theme', label: 'UI 主题', order: 50, panelId: 'theme', catalogId: 'theme', quick: true, jump: true },
  { id: 'character', key: 'character', label: '角色', order: 60, panelId: 'character', catalogId: 'character', quick: true, jump: true },
  { id: 'character-world-book', key: 'characterWorldBook', label: '角色世界书', order: 70, panelId: 'characterWorldBook', catalogId: null, quick: false, jump: true },
].map(Object.freeze));

// Only expose settings data, never routes, catalog operations or storage keys.
export const providerControls = Object.freeze({
  version: 1,
  items: Object.freeze(PROVIDERS.map(({ id, label, quick, jump }) => Object.freeze({ id, label, quick, jump }))),
});

function normalizeSettings(raw) {
  const result = Object.create(null);
  for (const provider of PROVIDERS) {
    const saved = raw && typeof raw === 'object'
      ? (raw[provider.key] ?? (provider.id === 'preset-scheme' ? raw.preset : null))
      : null;
    result[provider.key] = saved && typeof saved === 'object'
      ? {
        visible: saved.visible !== false,
        jump: provider.jump && saved.jump !== false,
        quick: provider.quick && saved.quick === true,
      }
      : { visible: true, jump: provider.jump, quick: provider.quick };
  }
  result.streamingShortcutEnabled = raw?.streamingShortcutEnabled !== false;
  return result;
}

export function createProviderSettings({ context, host, closeQuickPicker, invalidateProviderValues, render }) {
  const providerById = new Map(PROVIDERS.map(item => [item.id, item]));
  function readLegacySettings() {
    try {
      const raw = host.getLegacyStorageItem('tle.sidebarInfo.v1');
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      context.reportError(error, { action: 'information.settings.legacy-read' });
      return null;
    }
  }
  const migratedSettings = context.settings.get('config', null);
  const providerSettings = normalizeSettings(
    migratedSettings && typeof migratedSettings === 'object' ? migratedSettings : readLegacySettings(),
  );
  function getSettings() {
    const result = Object.fromEntries(PROVIDERS.map(provider => [
      provider.id, Object.freeze({ ...providerSettings[provider.key] }),
    ]));
    result.streamingShortcut = Object.freeze({ enabled: providerSettings.streamingShortcutEnabled });
    return Object.freeze(result);
  }
  function getRenderSettings(id) {
    const provider = providerById.get(String(id || ''));
    return provider
      ? providerSettings[provider.key]
      : { visible: true, quick: false, jump: true };
  }
  function persistSettings() {
    context.settings.set('config', providerSettings);
  }
  function setProviderSetting(id, key, value) {
    const provider = providerById.get(String(id || ''));
    if (!provider || !['visible', 'quick', 'jump'].includes(String(key || ''))
      || typeof value !== 'boolean') return false;
    if (key === 'quick' && !provider.quick) return false;
    if (key === 'jump' && !provider.jump) return false;
    const previous = providerSettings[provider.key][key];
    providerSettings[provider.key][key] = value;
    try {
      persistSettings();
      closeQuickPicker(false);
      invalidateProviderValues();
      render();
      return true;
    } catch (error) {
      providerSettings[provider.key][key] = previous;
      context.reportError(error, { action: 'information.settings.write', item: provider.id, setting: key });
      return false;
    }
  }
  function setStreamingShortcutEnabled(value) {
    if (typeof value !== 'boolean') return false;
    const previous = providerSettings.streamingShortcutEnabled;
    if (previous === value) return true;
    providerSettings.streamingShortcutEnabled = value;
    try {
      persistSettings();
    } catch (error) {
      providerSettings.streamingShortcutEnabled = previous;
      context.reportError(error, { action: 'information.settings.streaming-shortcut' });
      return false;
    }
    try { render(); }
    catch (error) {
      context.reportError(error, { action: 'information.settings.streaming-shortcut.render' });
    }
    return true;
  }
  function syncStreamingShortcutVisibility(row) {
    if (row && row.hidden !== !providerSettings.streamingShortcutEnabled) {
      row.hidden = !providerSettings.streamingShortcutEnabled;
    }
  }

  return Object.freeze({
    providerById, getSettings, getRenderSettings, setProviderSetting, setStreamingShortcutEnabled,
    syncStreamingShortcutVisibility,
    isStreamingShortcutEnabled: () => providerSettings.streamingShortcutEnabled,
  });
}
