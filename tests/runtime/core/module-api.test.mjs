import test from 'node:test';
import assert from 'node:assert/strict';
import { createCoreRuntime } from '../../../runtime/core/index.js';

test('Core exposes a module API only while its owner package is active', async () => {
  const notifications = [];
  const runtime = createCoreRuntime({
    coreVersion: '0.3.387', apiVersion: 3,
    onModuleAPIChange(id, api) { notifications.push({ id, api }); },
  });
  const api = Object.freeze({ ping: () => 'pong' });
  let disposed = 0;
  runtime.register({
    id: 'api-probe', name: 'API probe', version: '1.0.0',
    apiVersion: 3, settingsSchemaVersion: 1, enabledByDefault: true,
    permissions: [],
    init() { return { api, dispose() { disposed++; } }; },
  });
  assert.equal(runtime.getAPI, undefined, 'module API registry is not exposed to feature packages');
  await runtime.start('api-probe');
  assert.equal(notifications.at(-1).id, 'api-probe');
  assert.equal(notifications.at(-1).api, api);
  await runtime.stop('api-probe');
  assert.equal(notifications.at(-1).api, null);
  assert.equal(disposed, 1);
  await runtime.destroy();
});
