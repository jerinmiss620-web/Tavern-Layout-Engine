import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createPackageUpdater } from '../../../runtime/core/package-updater.js';
import { PACKAGE_MANIFEST_URLS, getPackageManifestRoutes, resolvePackageFeed } from '../../../runtime/core/package-channel.js';

const runtimeManifest = JSON.parse(readFileSync(
  new URL('../../../runtime/packages.json', import.meta.url), 'utf8',
));
const CORE_VERSION = runtimeManifest.packages.find(item => item.id === 'core')?.version;
assert.ok(CORE_VERSION, 'Runtime catalog must declare the active Core version');

function activeTestLoader() {
  return {
    channel: 'test',
    diagnostics: { destroyed: false },
    destroy() {},
  };
}

test('package feed URLs are distinct and resolve only from an active Test Loader API', () => {
  assert.equal(
    PACKAGE_MANIFEST_URLS.stable,
    'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/main/runtime/packages/latest.json',
  );
  assert.equal(
    PACKAGE_MANIFEST_URLS.test,
    'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/integration/phase-3.6.3-scroll-bottom-20261130/channels/test-runtime-packages.json',
  );
  assert.notEqual(PACKAGE_MANIFEST_URLS.stable, PACKAGE_MANIFEST_URLS.test);
  assert.ok(Object.isFrozen(PACKAGE_MANIFEST_URLS));

  const stableRoutes = getPackageManifestRoutes('stable', PACKAGE_MANIFEST_URLS.stable, 'test-token');
  assert.deepEqual(stableRoutes, [
    'https://cdn.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@latest/runtime/packages/latest.json?_tle=test-token',
    'https://fastly.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@latest/runtime/packages/latest.json?_tle=test-token',
    PACKAGE_MANIFEST_URLS.stable + '?_tle=test-token',
  ]);
  assert.deepEqual(
    getPackageManifestRoutes('test', PACKAGE_MANIFEST_URLS.test, 'test-token'),
    [PACKAGE_MANIFEST_URLS.test + '?_tle=test-token'],
    'Test remains pinned to its dedicated compatibility feed.',
  );

  const stable = { __TLE_REMOTE_LOADER_STABLE_V1__: { channel: 'stable' } };
  const testAndStable = {
    __TLE_REMOTE_LOADER_STABLE_V1__: { channel: 'stable' },
    __TLE_REMOTE_LOADER_TEST_V1__: activeTestLoader(),
  };
  const destroyedTest = {
    __TLE_REMOTE_LOADER_TEST_V1__: {
      channel: 'test',
      diagnostics: { destroyed: true },
      destroy() {},
    },
  };
  const malformedTest = {
    __TLE_REMOTE_LOADER_TEST_V1__: { channel: 'test', diagnostics: { destroyed: false } },
  };

  assert.deepEqual(resolvePackageFeed(stable), {
    channel: 'stable', manifestUrl: PACKAGE_MANIFEST_URLS.stable,
  });
  assert.deepEqual(resolvePackageFeed(testAndStable), {
    channel: 'test', manifestUrl: PACKAGE_MANIFEST_URLS.test,
  });
  assert.deepEqual(resolvePackageFeed(destroyedTest), {
    channel: 'stable', manifestUrl: PACKAGE_MANIFEST_URLS.stable,
  });
  assert.deepEqual(resolvePackageFeed(malformedTest), {
    channel: 'stable', manifestUrl: PACKAGE_MANIFEST_URLS.stable,
  });
  assert.deepEqual(resolvePackageFeed({}), {
    channel: 'stable', manifestUrl: PACKAGE_MANIFEST_URLS.stable,
  });
});

async function assertResolvedManifestRoute(testLoader, expectedChannel, expectedUrl) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://package-feed-' + expectedChannel + '.test/',
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  if (testLoader) win.__TLE_REMOTE_LOADER_TEST_V1__ = testLoader;

  const requests = [];
  const fetcher = async url => {
    requests.push(String(url));
    const manifest = {
      schema_version: 1,
      project: 'Tavern Layout Engine',
      api_version: 3,
      version: '1.0.0',
      channel: expectedChannel,
      packages: [],
    };
    return { ok: true, status: 200, async text() { return JSON.stringify(manifest); } };
  };

  const feed = resolvePackageFeed(win);
  assert.equal(feed.channel, expectedChannel);
  assert.equal(feed.manifestUrl, expectedUrl);
  const core = createTLECoreRuntime({
    hostWindow: win,
    hostDocument: win.document,
    version: CORE_VERSION,
  });
  const updater = createPackageUpdater({
    hostWindow: win,
    hostDocument: win.document,
    ...feed,
    fetcher,
  });
  core.setPackageUpdater(updater);
  try {
    const report = await core.updatePackages();
    assert.equal(report.channel, expectedChannel);
    assert.deepEqual(report.updated, []);
    const expectedRouteBases = getPackageManifestRoutes(expectedChannel, expectedUrl, 'test')
    .map(url => url.split('?')[0]);
  assert.deepEqual(requests.map(url => url.split('?')[0]), expectedRouteBases);
  assert.match(requests[0], /\?_tle=\d+$/);
  } finally {
    await core.destroy();
    dom.window.close();
  }
}

test('Core Package Updater fetches only the Test manifest when the Test Loader is active', async () => {
  await assertResolvedManifestRoute(
    activeTestLoader(),
    'test',
    PACKAGE_MANIFEST_URLS.test,
  );
});

test('Core Package Updater fails closed to Stable when the Test Loader is absent or destroyed', async () => {
  await assertResolvedManifestRoute(null, 'stable', PACKAGE_MANIFEST_URLS.stable);
  await assertResolvedManifestRoute({
    channel: 'test',
    diagnostics: { destroyed: true },
    destroy() {},
  }, 'stable', PACKAGE_MANIFEST_URLS.stable);
});

test('Stable Package Updater falls through timed-out and failed manifest origins', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://package-feed-stable-fallback.test/',
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;

  const routes = getPackageManifestRoutes('stable', PACKAGE_MANIFEST_URLS.stable, 'fallback-test');
  const requests = [];
  const manifest = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    api_version: 3,
    version: '0.3.468',
    channel: 'stable',
    packages: [],
  };
  const fetcher = async url => {
    requests.push(String(url));
    if (requests.length === 1) return new Promise(() => {});
    if (requests.length === 2) return { ok: false, status: 503, async text() { return ''; } };
    return { ok: true, status: 200, async text() { return JSON.stringify(manifest); } };
  };

  const core = createTLECoreRuntime({
    hostWindow: win,
    hostDocument: win.document,
    version: CORE_VERSION,
  });
  const updater = createPackageUpdater({
    hostWindow: win,
    hostDocument: win.document,
    channel: 'stable',
    manifestUrl: PACKAGE_MANIFEST_URLS.stable,
    fetcher,
    manifestTimeoutMs: 8,
  });
  core.setPackageUpdater(updater);
  try {
    const report = await core.updatePackages();
    assert.equal(report.channel, 'stable');
    assert.deepEqual(report.updated, []);
    assert.deepEqual(
      requests.map(url => url.split('?')[0]),
      routes.map(url => url.split('?')[0]),
      'a timed-out jsDelivr route and failed Fastly route must fall through to GitHub Raw',
    );
    assert.ok(requests.every(url => /\?_tle=\d+$/.test(url)), 'every manifest request must bypass stale mutable-feed caches');
  } finally {
    updater.destroy();
    await core.destroy();
    win.close();
  }
});

test('Stable Package Updater rejects a stale CDN manifest and continues to the next origin', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://package-feed-stable-stale.test/',
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;

  const routes = getPackageManifestRoutes('stable', PACKAGE_MANIFEST_URLS.stable, 'stale-test');
  const requests = [];
  const currentManifest = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    api_version: 3,
    version: '0.3.468',
    channel: 'stable',
    packages: [],
  };
  const staleManifest = { ...currentManifest, version: '0.3.467' };
  const fetcher = async url => {
    requests.push(String(url));
    const manifest = requests.length === 1 ? staleManifest : currentManifest;
    return { ok: true, status: 200, async text() { return JSON.stringify(manifest); } };
  };

  const core = createTLECoreRuntime({
    hostWindow: win,
    hostDocument: win.document,
    version: '0.3.468',
  });
  const updater = createPackageUpdater({
    hostWindow: win,
    hostDocument: win.document,
    channel: 'stable',
    manifestUrl: PACKAGE_MANIFEST_URLS.stable,
    coreVersion: '0.3.468',
    fetcher,
  });
  core.setPackageUpdater(updater);
  try {
    const report = await core.updatePackages();
    assert.equal(report.channel, 'stable');
    assert.deepEqual(requests.map(url => url.split('?')[0]), routes.map(url => url.split('?')[0]));
  } finally {
    updater.destroy();
    await core.destroy();
    win.close();
  }
});


test('Stable chooses newest revision even when a same-Core CDN response arrives first', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://revision.test/' });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const base = { schema_version: 1, project: 'Tavern Layout Engine', api_version: 3,
    version: CORE_VERSION, channel: 'stable', packages: [] };
  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: CORE_VERSION });
  const updater = createPackageUpdater({ hostWindow: win, channel: 'stable', coreVersion: CORE_VERSION,
    fetcher: async url => ({ ok: true, async text() {
      const raw = String(url).includes('raw.githubusercontent.com');
      if (raw) await new Promise(resolve => win.setTimeout(resolve, 10));
      return JSON.stringify({ ...base, revision: raw ? 9 : 8 });
    } }) });
  core.setPackageUpdater(updater);
  try {
    const report = await core.updatePackages();
    assert.equal(report.manifestRevision, 9);
    assert.equal(report.manifestRoute, 'raw');
  } finally { await core.destroy(); win.close(); }
});
