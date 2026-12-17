const DEFAULT_LEGACY_DELAY_MS = 900;
const DEFAULT_BOOTSTRAP_GRACE_MS = 100;

function normalizeDelay(value, fallback) {
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

/**
 * The permanent Bootstrap owns Loader startup only while its own install
 * transaction is active and reports this exact Loader version. In that
 * path, use a short existing-Core detection window; unmanaged/legacy starts
 * retain the full compatibility grace period.
 */
export function resolveAutoRestoreGate({
  bootstrapInfo = null,
  loaderVersion = '',
  legacyDelayMs = DEFAULT_LEGACY_DELAY_MS,
  bootstrapGraceMs = DEFAULT_BOOTSTRAP_GRACE_MS,
} = {}) {
  const bootstrapOwnsThisStartup = bootstrapInfo?.bootstrapVersion === '1.0.6' &&
    typeof loaderVersion === 'string' && loaderVersion.length > 0 &&
    bootstrapInfo?.currentLoaderVersion === loaderVersion &&
    bootstrapInfo?.busy === true;

  return Object.freeze({
    mode: bootstrapOwnsThisStartup ? 'bootstrap-managed-short-grace' : 'legacy-compatibility-grace',
    bootstrapVersion: typeof bootstrapInfo?.bootstrapVersion === 'string'
      ? bootstrapInfo.bootstrapVersion : null,
    maxWaitMs: bootstrapOwnsThisStartup
      ? normalizeDelay(bootstrapGraceMs, DEFAULT_BOOTSTRAP_GRACE_MS)
      : normalizeDelay(legacyDelayMs, DEFAULT_LEGACY_DELAY_MS),
  });
}
