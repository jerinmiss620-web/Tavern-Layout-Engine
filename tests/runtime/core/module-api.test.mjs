import test from 'node:test';
import assert from 'node:assert/strict';
import { createCoreRuntime } from '../../../runtime/core/index.js';

test('Core exposes a module API only while its owner package is active', async () => {
  const runtime = createCoreRuntime({ coreVersion: '0.3.387', apiVersion: 3 });
  const api = Object.freeze({ ping: () => 'pong' });
  let disposed = 0;
  runtime.register({
    id: 'api-probe', name: 'API probe', version: '1.0.0',
    apiVersion: 3, settingsSchemaVersion: 1, enabledByDefault: true,
    permissions: [],
    init() { return { api, dispose() { disposed++; } }; },
  });
  assert.equal(runtime.getAPI('api-probe'), null);
  await runtime.start('api-probe');
  assert.equal(runtime.getAPI('api-probe'), api);
  assert.equal(runtime.getAPI('missing'), null);
  await runtime.stop('api-probe');
  assert.equal(runtime.getAPI('api-probe'), null);
  assert.equal(disposed, 1);
  await runtime.destroy();
});
