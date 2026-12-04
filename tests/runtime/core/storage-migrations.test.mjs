import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createStorageMigrationRegistry } from '../../../runtime/core/storage-migrations.js';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';

function makeStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

test('migration plan is read-only and an explicitly confirmed migration verifies before writing its marker', async () => {
  const storage = makeStorage({ 'legacy.shortcut.config': '{"mode":"double"}' });
  let migrateCalls = 0;
  let verifyCalls = 0;
  const registry = createStorageMigrationRegistry({
    storage,
    now: () => '2026-12-05T00:00:00.000Z',
  });
  registry.register({
    id: 'session.shortcuts',
    version: '1.0.0',
    description: 'Move shortcut configuration into its module settings namespace',
    inspect() {
      return {
        sourcePresent: storage.getItem('legacy.shortcut.config') !== null,
        targetPresent: storage.getItem('tle.module.session.shortcuts.settings.v1.config') !== null,
        sourceSchemaVersion: 2,
        targetSchemaVersion: null,
        status: 'ready',
      };
    },
    migrate() {
      migrateCalls++;
      storage.setItem(
        'tle.module.session.shortcuts.settings.v1.config',
        storage.getItem('legacy.shortcut.config'),
      );
      return { copied: true };
    },
    verify() {
      verifyCalls++;
      return storage.getItem('tle.module.session.shortcuts.settings.v1.config') ===
        storage.getItem('legacy.shortcut.config');
    },
  });

  const plan = await registry.plan();
  assert.equal(plan[0].status, 'ready');
  assert.equal(migrateCalls, 0);
  assert.equal(storage.getItem('tle.module.session.shortcuts.settings.v1.config'), null);
  await assert.rejects(() => registry.run('session.shortcuts'), /明确确认/);

  const result = await registry.run('session.shortcuts', { confirm: true });
  assert.equal(result.status, 'completed');
  assert.equal(result.verified, true);
  assert.equal(migrateCalls, 1);
  assert.equal(verifyCalls, 1);
  assert.equal(storage.getItem('legacy.shortcut.config'), '{"mode":"double"}', 'legacy source must remain untouched');
  const marker = JSON.parse(storage.getItem('tle.storageMigration.v1.session.shortcuts'));
  assert.equal(marker.verified, true);
  assert.equal(marker.migrationVersion, '1.0.0');

  const repeated = await registry.run('session.shortcuts', { confirm: true });
  assert.equal(repeated.status, 'already-completed');
  assert.equal(migrateCalls, 1, 'completed migrations must be idempotently skipped');
  registry.destroy();
});

test('failed verification leaves the original source and migration marker untouched so a retry can succeed', async () => {
  const storage = makeStorage({ 'legacy.mask.plans': '{"schema":1,"plans":[1,2]}' });
  let allowVerification = false;
  let calls = 0;
  const registry = createStorageMigrationRegistry({ storage });
  registry.register({
    id: 'session.mask',
    version: '1.0.0',
    inspect() {
      return { sourcePresent: true, targetPresent: storage.getItem('new.mask.plans') !== null };
    },
    migrate() {
      calls++;
      storage.setItem('new.mask.plans', storage.getItem('legacy.mask.plans'));
      return true;
    },
    verify() {
      return allowVerification &&
        storage.getItem('new.mask.plans') === storage.getItem('legacy.mask.plans');
    },
  });

  await assert.rejects(() => registry.run('session.mask', { confirm: true }), /读回校验未通过/);
  assert.equal(storage.getItem('legacy.mask.plans'), '{"schema":1,"plans":[1,2]}');
  assert.equal(storage.getItem('tle.storageMigration.v1.session.mask'), null);

  allowVerification = true;
  const retry = await registry.run('session.mask', { confirm: true });
  assert.equal(retry.status, 'completed');
  assert.equal(calls, 2);
  assert.equal(storage.getItem('legacy.mask.plans'), '{"schema":1,"plans":[1,2]}');
  registry.destroy();
});

test('migration conflicts and corrupt markers fail closed; absent sources are not rewritten', async () => {
  const storage = makeStorage({
    'tle.storageMigration.v1.corrupt': '{"schemaVersion":9}',
  });
  const registry = createStorageMigrationRegistry({ storage });
  registry.register({
    id: 'corrupt',
    version: '1.0.0',
    inspect() { return { sourcePresent: true }; },
    migrate() { throw new Error('must not run'); },
    verify() { return true; },
  });
  registry.register({
    id: 'empty',
    version: '1.0.0',
    inspect() { return { sourcePresent: false }; },
    migrate() { throw new Error('must not run'); },
    verify() { return true; },
  });
  const plan = await registry.plan();
  assert.equal(plan.find(item => item.id === 'corrupt').status, 'inspect-error');
  assert.equal(plan.find(item => item.id === 'empty').status, 'not-needed');
  await assert.rejects(() => registry.run('corrupt', { confirm: true }), /迁移标记校验失败/);
  const empty = await registry.run('empty', { confirm: true });
  assert.equal(empty.status, 'not-needed');
  assert.equal(storage.getItem('tle.storageMigration.v1.empty'), null);
  registry.destroy();
});

test('Core exposes the migration registry only to a package declaring its service permission', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, version: '0.3.377',
  });
  let migrations;
  core.register({
    id: 'migration-probe', name: 'Migration Probe', version: '1.0.0', apiVersion: 3,
    enabledByDefault: true, permissions: ['service:storage-migrations'],
    init(context) {
      migrations = context.services.get('storage-migrations');
      assert.equal(typeof migrations.register, 'function');
      assert.equal(typeof migrations.plan, 'function');
      return () => {};
    },
  });
  try {
    const result = await core.startAll();
    assert.equal(result[0].status, 'fulfilled');
    assert.deepEqual(await migrations.plan(), []);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});
