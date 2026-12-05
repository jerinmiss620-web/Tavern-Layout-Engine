import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createPackageUpdater } from '../../../runtime/core/package-updater.js';
import { PACKAGE_MANIFEST_URLS, resolvePackageFeed } from '../../../runtime/core/package-channel.js';

test('package feed resolution prefers the active Test Loader and otherwise uses Stable', () => {
  const stable = { __TLE_REMOTE_LOADER_STABLE_V1__: { channel: 'stable' } };
  const testAndStable = {
    __TLE_REMOTE_LOADER_STABLE_V1__: { channel: 'stable' },
    __TLE_REMOTE_LOADER_TEST_V1__: { channel: 'test', diagnostics: { destroyed: false } },
  };
  const destroyedTest = {
    __TLE_REMOTE_LOADER_TEST_V1__: { channel: 'test', diagnostics: { destroyed: true } },
  };
  assert.deepEqual(resolvePackageFeed(stable), { channel: 'stable', manifestUrl: PACKAGE_MANIFEST_URLS.stable });
  assert.deepEqual(resolvePackageFeed(testAndStable), { channel: 'test', manifestUrl: PACKAGE_MANIFEST_URLS.test });
  assert.deepEqual(resolvePackageFeed(destroyedTest), { channel: 'stable', manifestUrl: PACKAGE_MANIFEST_URLS.stable });
  assert.deepEqual(resolvePackageFeed({}), { channel: 'stable', manifestUrl: PACKAGE_MANIFEST_URLS.stable });
});

async function assertDefaultManifestRoute(channel, expectedUrl) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://package-feed-' + channel + '.test/',
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const requests = [];
  const fetcher = async url => {
    requests.push(String(url));
    const manifest = {
      schema_version: 1,
      project: 'Tavern Layout Engine',
      api_version: 3,
      version: '1.0.0',
      channel,
      packages: [],
    };
    return { ok: true, status: 200, async text() { return JSON.stringify(manifest); } };
  };
  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.380' });
  const updater = createPackageUpdater({ hostWindow: win, hostDocument: win.document, channel, fetcher });
  core.setPackageUpdater(updater);
  const report = await core.updatePackages();
  assert.deepEqual(report.updated, []);
  assert.deepEqual(requests, [expectedUrl]);
  await core.destroy();
  dom.window.close();
}

test('Stable and Test Package Updaters fetch their own default manifest routes', async () => {
  await assertDefaultManifestRoute('stable', PACKAGE_MANIFEST_URLS.stable);
  await assertDefaultManifestRoute('test', PACKAGE_MANIFEST_URLS.test);
});
