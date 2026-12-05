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
      const source = storage.getItem('legacy.shortcut.config');
      const target = storage.getItem('tle.module.session.shortcuts.settings.v1.config');
      return {
        verified: target === source,
        sourceRetained: source !== null,
        targetReadBack: target === source,
      };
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
      const source = storage.getItem('legacy.mask.plans');
      const target = storage.getItem('new.mask.plans');
      return {
        verified: allowVerification && target === source,
        sourceRetained: source !== null,
        targetReadBack: target === source,
      };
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


test('migration completion requires explicit source-retention and destination-readback attestations', async () => {
  const storage = makeStorage({ 'legacy.gallery.settings': '{"columns":3}' });
  const registry = createStorageMigrationRegistry({ storage });
  registry.register({
    id: 'gallery.home',
    version: '1.0.0',
    inspect() {
      return {
        sourcePresent: storage.getItem('legacy.gallery.settings') !== null,
        targetPresent: storage.getItem('tle.v3.module.gallery.home.settings.v1.settings') !== null,
      };
    },
    migrate() {
      storage.setItem(
        'tle.v3.module.gallery.home.settings.v1.settings',
        storage.getItem('legacy.gallery.settings'),
      );
    },
    verify() {
      return {
        verified: true,
        sourceRetained: false,
        targetReadBack: true,
      };
    },
  });

  await assert.rejects(
    () => registry.run('gallery.home', { confirm: true }),
    /明确通过目标读回校验并确认原始数据保留/,
  );
  assert.equal(storage.getItem('legacy.gallery.settings'), '{"columns":3}');
  assert.equal(storage.getItem('tle.v3.module.gallery.home.settings.v1.settings'), '{"columns":3}');
  assert.equal(storage.getItem('tle.storageMigration.v1.gallery.home'), null);
  registry.destroy();
});

test('migration refuses completion if a post-migration inspection cannot see the original source', async () => {
  const storage = makeStorage({ 'legacy.fade.enabled': 'true' });
  const registry = createStorageMigrationRegistry({ storage });
  registry.register({
    id: 'chat.fade',
    version: '1.0.0',
    inspect({ phase }) {
      return {
        sourcePresent: phase === 'post-migration' ? false : storage.getItem('legacy.fade.enabled') !== null,
        targetPresent: storage.getItem('tle.v3.module.chat.fade.settings.v1.enabled') !== null,
      };
    },
    migrate() {
      storage.setItem('tle.v3.module.chat.fade.settings.v1.enabled', 'true');
    },
    verify() {
      return { verified: true, sourceRetained: true, targetReadBack: true };
    },
  });

  await assert.rejects(
    () => registry.run('chat.fade', { confirm: true }),
    /迁移后原始数据不可见/,
  );
  assert.equal(storage.getItem('legacy.fade.enabled'), 'true');
  assert.equal(storage.getItem('tle.storageMigration.v1.chat.fade'), null);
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


test('a completed migration marker is rechecked against live source and target before it is trusted', async () => {
  const storage = makeStorage({
    'tle.storageMigration.v1.session.shortcuts': JSON.stringify({
      schemaVersion: 1,
      id: 'session.shortcuts',
      migrationVersion: '1.0.0',
      completedAt: '2026-12-05T00:00:00.000Z',
      verified: true,
    }),
  });
  let inspectCalls = 0;
  const registry = createStorageMigrationRegistry({ storage });
  registry.register({
    id: 'session.shortcuts',
    version: '1.0.0',
    description: 'Recheck completed marker',
    inspect() {
      inspectCalls++;
      return { sourcePresent: false, targetPresent: false };
    },
    migrate() { throw new Error('completed migration must not rerun'); },
    verify() { throw new Error('completed migration must not verify absent data'); },
  });

  const plan = await registry.plan();
  assert.equal(inspectCalls, 1);
  assert.equal(plan[0].status, 'conflict');
  assert.match(plan[0].reason, /迁移标记显示已完成/);
  await assert.rejects(
    () => registry.run('session.shortcuts', { confirm: true }),
    /迁移完成标记与实际数据状态不一致/,
  );
  assert.equal(inspectCalls, 2);
  assert.equal(storage.getItem('tle.storageMigration.v1.session.shortcuts') !== null, true);
  registry.destroy();
});
