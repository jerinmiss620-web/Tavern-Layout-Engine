import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createPackageUpdater } from '../../../runtime/core/package-updater.js';

test('a Test package updater rejects a Stable manifest before registering or changing any package', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://package-channel-guard.test/',
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.380' });
  const updater = createPackageUpdater({
    hostWindow: win,
    hostDocument: win.document,
    channel: 'test',
    fetcher: async () => ({ ok: true, status: 200, async text() { return '{}'; } }),
  });
  core.setPackageUpdater(updater);
  await assert.rejects(() => core.updatePackages({
    schema_version: 1,
    project: 'Tavern Layout Engine',
    api_version: 3,
    version: '1.0.0',
    channel: 'stable',
    packages: [],
  }), /channel does not match/);
  assert.deepEqual(core.getStatus(), []);
  await core.destroy();
  dom.window.close();
});
