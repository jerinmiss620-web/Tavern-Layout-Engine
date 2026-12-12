import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createStorageMigrationRegistry } from '../../../runtime/core/storage-migrations.js';
import { registerLegacySettingsMigrations } from '../../../runtime/core/legacy-settings-migrations.js';

function makeStorage(initial = {}, hooks = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    get length() { return values.size; },
    key(index) { return [...values.keys()][index] ?? null; },
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) {
      hooks.beforeSet?.(key, String(value), values);
      values.set(key, String(value));
    },
    removeItem(key) { values.delete(key); },
  };
}

function quotaError(message = 'Injected storage quota exceeded') {
  const error = new Error(message);
  error.name = 'QuotaExceededError';
  return error;
}

test('a quota failure during a multi-key legacy copy leaves sources intact and the partial copy safely retryable', async () => {
  const firstTarget = 'tle.v3.module.session.shortcuts.settings.v1.config';
  const secondTarget = 'tle.v3.module.session.shortcuts.settings.v1.doubleClickTarget';
  const markerKey = 'tle.storageMigration.v1.legacy.settings.session-shortcuts';
  let failSecondTargetOnce = true;
  const storage = makeStorage({
    'tle.sessionShortcuts.config.v2': JSON.stringify({ mobile: { mode: 'double', targets: ['helper'] } }),
    'tle.chatTools.doubleClickTarget.v1': 'helper',
  }, {
    beforeSet(key) {
      if (key === secondTarget && failSecondTargetOnce) {
        failSecondTargetOnce = false;
        throw quotaError('Quota exceeded while copying the second legacy setting');
      }
    },
  });
  const registry = createStorageMigrationRegistry({ storage });
  registerLegacySettingsMigrations(registry, storage);

  await assert.rejects(
    () => registry.run('legacy.settings.session-shortcuts', { confirm: true }),
    error => error?.name === 'QuotaExceededError',
  );
  assert.equal(storage.getItem('tle.sessionShortcuts.config.v2'),
    JSON.stringify({ mobile: { mode: 'double', targets: ['helper'] } }));
  assert.equal(storage.getItem('tle.chatTools.doubleClickTarget.v1'), 'helper');
  assert.deepEqual(JSON.parse(storage.getItem(firstTarget)), { mobile: { mode: 'double', targets: ['helper'] } });
  assert.equal(storage.getItem(secondTarget), null);
  assert.equal(storage.getItem(markerKey), null, 'a partial multi-key copy must never receive a completion marker');

  const plan = await registry.plan();
  assert.equal(plan.find(item => item.id === 'legacy.settings.session-shortcuts').status, 'ready');
  const retry = await registry.run('legacy.settings.session-shortcuts', { confirm: true });
  assert.equal(retry.status, 'completed');
  assert.equal(JSON.parse(storage.getItem(firstTarget)).mobile.mode, 'double');
  assert.equal(JSON.parse(storage.getItem(secondTarget)), 'helper');
  assert.ok(storage.getItem('tle.sessionShortcuts.config.v2'), 'the original config remains present');
  assert.equal(storage.getItem('tle.chatTools.doubleClickTarget.v1'), 'helper');
  assert.equal(JSON.parse(storage.getItem(markerKey)).verified, true);
  registry.destroy();
});

test('a quota failure while writing the completion marker never rolls back or deletes legacy data and can be retried', async () => {
  const markerKey = 'tle.storageMigration.v1.quota-marker';
  let failMarkerOnce = true;
  const storage = makeStorage({ 'legacy.setting': '{"mode":"compact"}' }, {
    beforeSet(key) {
      if (key === markerKey && failMarkerOnce) {
        failMarkerOnce = false;
        throw quotaError('Quota exceeded while writing the migration marker');
      }
    },
  });
  const registry = createStorageMigrationRegistry({ storage });
  let migrateCalls = 0;
  registry.register({
    id: 'quota-marker',
    version: '1.0.0',
    inspect() {
      return {
        sourcePresent: storage.getItem('legacy.setting') !== null,
        targetPresent: storage.getItem('v3.setting') !== null,
      };
    },
    migrate() {
      migrateCalls++;
      if (storage.getItem('v3.setting') === null) {
        storage.setItem('v3.setting', storage.getItem('legacy.setting'));
      }
    },
    verify() {
      const source = storage.getItem('legacy.setting');
      const target = storage.getItem('v3.setting');
      const matches = source !== null && target === source;
      return { verified: matches, sourceRetained: source !== null, targetReadBack: matches };
    },
  });

  await assert.rejects(
    () => registry.run('quota-marker', { confirm: true }),
    error => error?.name === 'QuotaExceededError',
  );
  assert.equal(storage.getItem('legacy.setting'), '{"mode":"compact"}');
  assert.equal(storage.getItem('v3.setting'), '{"mode":"compact"}');
  assert.equal(storage.getItem(markerKey), null, 'marker quota failure must not create a false completion record');

  const retry = await registry.run('quota-marker', { confirm: true });
  assert.equal(retry.status, 'completed');
  assert.equal(migrateCalls, 2, 'retry is idempotent and reuses the already-copied target');
  assert.equal(storage.getItem('legacy.setting'), '{"mode":"compact"}');
  assert.equal(JSON.parse(storage.getItem(markerKey)).verified, true);
  registry.destroy();
});

function openDatabase(factory, name, storeName) {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
    request.onblocked = () => reject(new Error('IndexedDB open blocked'));
  });
}

function putRecord(db, storeName, record) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    transaction.objectStore(storeName).put(record);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('IndexedDB write failed'));
    transaction.onabort = () => reject(transaction.error || new Error('IndexedDB write aborted'));
  });
}

async function readRecord(factory, name, storeName, id) {
  const databases = await factory.databases();
  if (!databases.some(item => item.name === name)) return null;
  const db = await new Promise((resolve, reject) => {
    const request = factory.open(name);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB read open failed'));
  });
  try {
    if (!db.objectStoreNames.contains(storeName)) return null;
    return await new Promise((resolve, reject) => {
      const request = db.transaction(storeName, 'readonly').objectStore(storeName).get(id);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error || new Error('IndexedDB read-back failed'));
    });
  } finally {
    db.close();
  }
}

test('an IndexedDB destination read-back failure blocks the marker, retains the source and permits a verified retry', async () => {
  const factory = new IDBFactory();
  const sourceName = 'TLE_Test_Migration_Source';
  const targetName = 'TLE_Test_Migration_Target';
  const sourceStore = 'assets';
  const targetStore = 'records';
  const sourceRecord = { id: 'avatar-1', payload: 'source-data', revision: 3 };
  const sourceDb = await openDatabase(factory, sourceName, sourceStore);
  await putRecord(sourceDb, sourceStore, sourceRecord);
  sourceDb.close();

  const markerStorage = makeStorage();
  const registry = createStorageMigrationRegistry({ storage: markerStorage });
  let failReadback = true;
  registry.register({
    id: 'indexeddb-readback',
    version: '1.0.0',
    async inspect() {
      const source = await readRecord(factory, sourceName, sourceStore, sourceRecord.id);
      const target = await readRecord(factory, targetName, targetStore, sourceRecord.id);
      return { sourcePresent: Boolean(source), targetPresent: Boolean(target) };
    },
    async migrate() {
      const existing = await readRecord(factory, targetName, targetStore, sourceRecord.id);
      if (existing) return { copied: false };
      const source = await readRecord(factory, sourceName, sourceStore, sourceRecord.id);
      if (!source) throw new Error('IndexedDB source disappeared before copy.');
      const targetDb = await openDatabase(factory, targetName, targetStore);
      try { await putRecord(targetDb, targetStore, source); }
      finally { targetDb.close(); }
      return { copied: true };
    },
    async verify() {
      const source = await readRecord(factory, sourceName, sourceStore, sourceRecord.id);
      if (failReadback) {
        return { verified: false, sourceRetained: Boolean(source), targetReadBack: false };
      }
      const target = await readRecord(factory, targetName, targetStore, sourceRecord.id);
      const matches = Boolean(source && target &&
        source.id === target.id && source.payload === target.payload && source.revision === target.revision);
      return { verified: matches, sourceRetained: Boolean(source), targetReadBack: matches };
    },
  });

  await assert.rejects(
    () => registry.run('indexeddb-readback', { confirm: true }),
    /读回校验未通过/,
  );
  assert.deepEqual(await readRecord(factory, sourceName, sourceStore, sourceRecord.id), sourceRecord);
  assert.deepEqual(await readRecord(factory, targetName, targetStore, sourceRecord.id), sourceRecord);
  const plan = await registry.plan();
  assert.equal(plan[0].status, 'ready');
  assert.equal(plan[0].markerVersion, null);
  assert.equal(markerStorage.getItem('tle.storageMigration.v1.indexeddb-readback'), null);

  failReadback = false;
  const retry = await registry.run('indexeddb-readback', { confirm: true });
  assert.equal(retry.status, 'completed');
  assert.deepEqual(await readRecord(factory, sourceName, sourceStore, sourceRecord.id), sourceRecord);
  assert.deepEqual(await readRecord(factory, targetName, targetStore, sourceRecord.id), sourceRecord);
  assert.equal(JSON.parse(markerStorage.getItem('tle.storageMigration.v1.indexeddb-readback')).verified, true);
  registry.destroy();
});
