// Snapshot only the known package preference keys, not the module cache.
// A failed batch falls back to the original exact-key path; errors there
// still propagate rather than silently enabling packages.
export function openBundledStartupPreferenceCache(cache, startupTrace = null) {
  const open = () => cache.open();
  return typeof startupTrace?.measure === 'function'
    ? startupTrace.measure('bundle.preferences.cache-open', open, { source: 'indexeddb' })
    : open();
}

// Snapshot only the known package preference keys, not the module cache.
export async function readBundledStartupPreferences(cache, definitions, measure = (_, fn) => fn()) {
  const ids = definitions.map(def => def.id);
  if (typeof cache.getStates !== 'function') return null;
  const keys = ids.flatMap(id => [{ channel: 'stable-bundle', id }, { channel: 'stable', id }]);
  let values;
  try {
    values = await measure('bundle.preferences.batch-read', () => cache.getStates(keys));
    if (!Array.isArray(values) || values.length !== keys.length) throw new Error('Preference batch mismatch');
  } catch { return null; }
  return new Map(ids.map((id, i) => {
    // Match existing getState semantics: a present bundled record takes
    // precedence, even if its enabled field is invalid.
    const saved = values[i * 2] || values[i * 2 + 1];
    return [id, typeof saved?.enabled === 'boolean' ? saved.enabled : null];
  }));
}
