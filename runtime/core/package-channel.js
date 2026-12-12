const REPOSITORY = 'jerinmiss620-web/Tavern-Layout-Engine';
const RAW = 'https://raw.githubusercontent.com/' + REPOSITORY + '/main/';
const TEST_RAW = 'https://raw.githubusercontent.com/' + REPOSITORY + '/integration/phase-3.6.3-scroll-bottom-20261130/';

export const PACKAGE_MANIFEST_URLS = Object.freeze({
  stable: RAW + 'runtime/packages/latest.json',
  test: TEST_RAW + 'channels/test-runtime-packages.json',
});

export function resolvePackageFeed(hostWindow) {
  const testLoader = hostWindow?.__TLE_REMOTE_LOADER_TEST_V1__;
  const isActiveTestLoader = testLoader?.channel === 'test' &&
    typeof testLoader?.destroy === 'function' &&
    Boolean(testLoader?.diagnostics) &&
    testLoader.diagnostics.destroyed !== true;
  const channel = isActiveTestLoader ? 'test' : 'stable';
  return Object.freeze({ channel, manifestUrl: PACKAGE_MANIFEST_URLS[channel] });
}
