import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';

function openDb(factory, name, stores) {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, 1);
    request.onupgradeneeded = () => {
      for (const [storeName, keyPath] of stores) {
        request.result.createObjectStore(storeName, { keyPath });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function putRecord(db, storeName, value) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    transaction.objectStore(storeName).put(value);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

test('Core storage inventory reports only allowlisted metadata and reads IndexedDB counts without returning user records', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  win.SillyTavern = { getContext: () => ({ getRequestHeaders: () => ({}) }) };

  win.localStorage.setItem('tle.companion.v1', 'PRIVATE_COMPANION_VALUE');
  win.localStorage.setItem('tle.maskHero.enabled', 'PRIVATE_MASK_ENABLED_VALUE');
  win.localStorage.setItem('tle.module.session.companion.settings.v1.plan', 'PRIVATE_MODULE_VALUE');
  win.localStorage.setItem('tle.v3.module.session.companion.settings.v1.plan', 'PRIVATE_V3_MODULE_VALUE');
  win.localStorage.setItem('gbr:browser-namespace:batch-config', 'PRIVATE_BATCH_VALUE');
  win.localStorage.setItem('tle.unclassified.legacy', 'PRIVATE_LEGACY_VALUE');
  win.localStorage.setItem('unrelated-secret-key', 'PRIVATE_UNRELATED_VALUE');
  win.sessionStorage.setItem('tle.organizer.content.resume.v1', 'PRIVATE_RESUME_VALUE');

  const accountValues = new Map([
    ['freesiaGallerySettings', 'PRIVATE_GALLERY_VALUE'],
    ['global-batch-replace-browser-key', 'PRIVATE_BROWSER_NAMESPACE'],
  ]);
  const storeCalls = [];
  const hostAdapter = {
    hostWindow: win,
    hostDocument: win.document,
    subscribe() { return () => {}; },
    getContext() {
      return {
        accountStorage: {
          getItem(key) { return accountValues.has(key) ? accountValues.get(key) : null; },
        },
      };
    },
    getInfo() { return { id: 'tt', hostKind: 'mobile', extensionStoreAvailable: true }; },
    getExtensionStore() { storeCalls.push('getExtensionStore'); throw new Error('must not be called by inventory'); },
  };

  const assets = await openDb(win.indexedDB, 'TLEMaskHeroAssets', [['assets', 'id']]);
  await putRecord(assets, 'assets', { id: 'avatar-private-id', blob: new Blob(['PRIVATE_IMAGE_BYTES']) });
  assets.close();
  const unknownDb = await openDb(win.indexedDB, 'UnrelatedAppDatabase', [['records', 'id']]);
  unknownDb.close();
  const floors = await openDb(win.indexedDB, 'TLEHiddenFloorGuard', [['chats', 'chatKey']]);
  await putRecord(floors, 'chats', { chatKey: 'private-chat-id', hidden: [1, 2, 3] });
  floors.close();

  let writes = 0;
  const storagePrototype = Object.getPrototypeOf(win.localStorage);
  const originalSetItem = storagePrototype.setItem;
  const originalRemoveItem = storagePrototype.removeItem;
  storagePrototype.setItem = function(...args) { writes++; return originalSetItem.apply(this, args); };
  storagePrototype.removeItem = function(...args) { writes++; return originalRemoveItem.apply(this, args); };

  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document, hostAdapter, version: '0.3.377',
  });
  let inventory;
  core.register({
    id: 'inventory-probe', name: 'Inventory Probe', version: '1.0.0', apiVersion: 3,
    enabledByDefault: true, permissions: ['service:storage-inventory'],
    init(context) {
      inventory = context.services.get('storage-inventory');
      assert.equal(typeof inventory.inspect, 'function');
      return () => {};
    },
  });

  try {
    const started = await core.startAll();
    assert.equal(started.every(result => result.status === 'fulfilled'), true);
    const report = await inventory.inspect();
    const serialized = JSON.stringify(report);

    assert.equal(report.schemaVersion, 1);
    assert.equal(report.host.id, 'tt');
    assert.equal(report.host.hostKind, 'mobile');
    assert.equal(report.localStorage.keys.find(item => item.key === 'tle.companion.v1').present, true);
    assert.equal(report.localStorage.keys.find(item => item.key === 'tle.maskHero.enabled').present, true);
    assert.equal(report.localStorage.moduleSettingsCount, 1);
    assert.equal(report.localStorage.v3ModuleSettingsCount, 1);
    assert.equal(report.localStorage.batchFallbackCount, 1);
    assert.equal(report.localStorage.unclassifiedTleKeyCount, 1);
    assert.equal(report.indexedDB.unclassifiedDatabaseCount, 1);
    assert.equal(serialized.includes('UnrelatedAppDatabase'), false, 'unclassified database names must not be exposed');
    assert.equal(report.sessionStorage.keys[0].present, true);
    assert.equal(report.accountStorage.keys.find(item => item.key === 'freesiaGallerySettings').present, true);
    assert.equal(report.ttExtensionStore.available, true);
    assert.equal(report.ttExtensionStore.recordKeysEnumerated, false);
    assert.equal(report.indexedDB.enumerationSupported, true);
    const assetDb = report.indexedDB.databases.find(item => item.name === 'TLEMaskHeroAssets');
    const floorDb = report.indexedDB.databases.find(item => item.name === 'TLEHiddenFloorGuard');
    assert.equal(assetDb.stores.find(item => item.name === 'assets').count, 1);
    assert.equal(floorDb.stores.find(item => item.name === 'chats').count, 1);

    for (const secret of [
      'PRIVATE_COMPANION_VALUE', 'PRIVATE_MASK_ENABLED_VALUE', 'PRIVATE_MODULE_VALUE', 'PRIVATE_BATCH_VALUE',
      'PRIVATE_LEGACY_VALUE', 'PRIVATE_UNRELATED_VALUE', 'PRIVATE_RESUME_VALUE',
      'PRIVATE_GALLERY_VALUE', 'PRIVATE_BROWSER_NAMESPACE', 'PRIVATE_IMAGE_BYTES', 'PRIVATE_V3_MODULE_VALUE',
      'avatar-private-id', 'private-chat-id',
    ]) assert.equal(serialized.includes(secret), false, 'report must not expose ' + secret);
    assert.equal(writes, 0, 'inventory must not write or remove localStorage values');
    assert.deepEqual(storeCalls, [], 'inventory must not open or read the TT backup store');
  } finally {
    storagePrototype.setItem = originalSetItem;
    storagePrototype.removeItem = originalRemoveItem;
    await core.destroy();
    dom.window.close();
  }
});

test('inventory does not open IndexedDB when safe database enumeration is unavailable', async () => {
  let opens = 0;
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const hostWindow = dom.window;
  Object.defineProperty(hostWindow, 'indexedDB', { configurable: true, value: { open() { opens++; throw new Error('open must not be called'); } } });
  const core = createTLECoreRuntime({ hostWindow, hostDocument: hostWindow.document, version: '0.3.377' });
  let inventory;
  core.register({
    id: 'inventory-probe', name: 'Inventory Probe', version: '1.0.0', apiVersion: 3,
    enabledByDefault: true, permissions: ['service:storage-inventory'],
    init(context) { inventory = context.services.get('storage-inventory'); },
  });
  try {
    await core.startAll();
    const report = await inventory.inspect();
    assert.equal(report.indexedDB.enumerationSupported, false);
    assert.deepEqual(report.indexedDB.databases, []);
    assert.equal(opens, 0);
  } finally {
    await core.destroy();
    dom.window.close();
  }
});


test('inventory aborts a stale IndexedDB open instead of recreating a database removed after enumeration', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const hostWindow = dom.window;
  const factory = new IDBFactory();
  let firstEnumeration = true;
  const safeFactory = {
    open: (...args) => factory.open(...args),
    async databases() {
      if (firstEnumeration) {
        firstEnumeration = false;
        return [{ name: 'TLEMaskHeroAssets', version: 1 }];
      }
      return factory.databases();
    },
  };
  Object.defineProperty(hostWindow, 'indexedDB', { configurable: true, value: safeFactory });
  const core = createTLECoreRuntime({ hostWindow, hostDocument: hostWindow.document, version: '0.3.377' });
  let inventory;
  core.register({
    id: 'inventory-probe', name: 'Inventory Probe', version: '1.0.0', apiVersion: 3,
    enabledByDefault: true, permissions: ['service:storage-inventory'],
    init(context) { inventory = context.services.get('storage-inventory'); },
  });
  try {
    await core.startAll();
    const report = await inventory.inspect();
    const database = report.indexedDB.databases.find(item => item.name === 'TLEMaskHeroAssets');
    assert.equal(database.present, true);
    assert.equal(database.readable, false);
    assert.deepEqual(await factory.databases(), [], 'diagnostic scan must not recreate the deleted database');
  } finally {
    await core.destroy();
    dom.window.close();
  }
});
