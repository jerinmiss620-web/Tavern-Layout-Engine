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

export function normalizeSettings(raw) {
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
