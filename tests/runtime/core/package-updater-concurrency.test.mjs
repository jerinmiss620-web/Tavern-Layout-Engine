import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createPackageUpdater } from '../../../runtime/core/package-updater.js';

test('package enable and disable operations are serialized per Core updater', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://package-updater-lock.test/',
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.380' });
  const source = 'serialized-package-v1';
  const path = 'runtime/packages/serialized/v1.0.0/TLE-serialized.js';
  const commit = 'e'.repeat(40);
  const record = {
    id: 'serialized', name: 'serialized', version: '1.0.0', api_version: 3,
    settings_schema_version: 1, enabled_by_default: true, permissions: [],
    global_name: 'TLEPackages.serialized', source_path: path, source_commit: commit,
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + commit + '/' + path,
    sha256: createHash('sha256').update(source).digest('hex'),
    size_bytes: Buffer.byteLength(source), dependencies: [],
  };
  const updater = createPackageUpdater({
    hostWindow: win, hostDocument: win.document, channel: 'test',
    fetcher: async url => String(url).includes(path)
      ? { ok: true, status: 200, async text() { return source; } }
      : { ok: false, status: 404, async text() { return ''; } },
    executeSource: async () => {
      win.TLEPackages ||= {};
      win.TLEPackages.serialized = {
        definition: {
          id: 'serialized', name: 'serialized', version: '1.0.0', apiVersion: 3,
          settingsSchemaVersion: 1, enabledByDefault: true, permissions: [],
          init() { return () => {}; },
        },
      };
      return win.TLEPackages.serialized;
    },
  });
  core.setPackageUpdater(updater);
  await core.updatePackages({
    schema_version: 1, project: 'Tavern Layout Engine', api_version: 3,
    version: '1.0.0', channel: 'test', packages: [record],
  });

  const first = core.setPackageEnabled('serialized', false);
  await assert.rejects(
    () => core.setPackageEnabled('serialized', true),
    /不能并行切换模块状态/,
  );
  await first;
  assert.equal(core.getStatus('serialized').status, 'inactive');
  assert.equal(core.getStatus('serialized').enabled, false);
  await core.destroy();
  dom.window.close();
});
