const REPOSITORY = 'jerinmiss620-web/Tavern-Layout-Engine';
const RAW = 'https://raw.githubusercontent.com/' + REPOSITORY + '/main/';
const TEST_RAW = 'https://raw.githubusercontent.com/' + REPOSITORY + '/integration/phase-3.6.3-scroll-bottom-20261130/';

export const PACKAGE_MANIFEST_URLS = Object.freeze({
  stable: RAW + 'runtime/packages/latest.json',
  test: TEST_RAW + 'channels/test-runtime-packages.json',
});

// The Stable manifest is the only mutable feed fetched during a cold Core v3
// install. Do not make that install depend on a single GitHub Raw edge.
// Both CDN routes resolve the same purgeable @latest SemVer alias; every
// package entry inside the feed remains pinned to an immutable commit + SHA-256.
export function getPackageManifestRoutes(channel, manifestUrl = PACKAGE_MANIFEST_URLS[channel], cacheBuster = Date.now()) {
  if (!Object.hasOwn(PACKAGE_MANIFEST_URLS, channel) || typeof manifestUrl !== 'string' || !manifestUrl) {
    throw new Error('Unsupported package manifest route: ' + channel);
  }
  const token = '_tle=' + encodeURIComponent(String(cacheBuster));
  const appendToken = url => url + (url.includes('?') ? '&' : '?') + token;
  if (channel === 'stable' && manifestUrl === PACKAGE_MANIFEST_URLS.stable) {
    // jsDelivr branch aliases are cached for up to 12 hours and cannot be reliably purged.
    // Runtime feed delivery publishes a new SemVer transport tag for every revision and purges @latest.
    const path = REPOSITORY + '@latest/runtime/packages/latest.json';
    return Object.freeze([
      appendToken('https://cdn.jsdelivr.net/gh/' + path),
      appendToken('https://fastly.jsdelivr.net/gh/' + path),
      appendToken(manifestUrl),
    ]);
  }
  return Object.freeze([appendToken(manifestUrl)]);
}

export function resolvePackageFeed(hostWindow) {
  const testLoader = hostWindow?.__TLE_REMOTE_LOADER_TEST_V1__;
  const isActiveTestLoader = testLoader?.channel === 'test' &&
    typeof testLoader?.destroy === 'function' &&
    Boolean(testLoader?.diagnostics) &&
    testLoader.diagnostics.destroyed !== true;
  const channel = isActiveTestLoader ? 'test' : 'stable';
  return Object.freeze({ channel, manifestUrl: PACKAGE_MANIFEST_URLS[channel] });
}
