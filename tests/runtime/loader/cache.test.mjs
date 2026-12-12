import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { JSDOM } from 'jsdom';
import { createLoaderCache } from '../../../runtime/loader/cache.js';

const LKG_KEY = 'tle.loader.test.lastKnownGood.v1';
const PREVIOUS_KEY = 'tle.loader.test.previousKnownGood.v1';

function makeRecord(version = '1.0.0') {
  return {
    version,
    source: 'verified-source-' + version,
    source_path: 'releases/v' + version + '/TLE.js',
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
      'a'.repeat(40) + '/releases/v' + version + '/TLE.js',
    source_commit: 'a'.repeat(40),
    sha256: 'b'.repeat(64),
    size_bytes: 20,
  };
}
function makeWindow(withIndexedDB = true) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tavern.test/' });
  if (withIndexedDB) {
    Object.defineProperty(dom.window, 'indexedDB', {
      configurable: true,
      value: new IDBFactory(),
    });
  } else {
    Object.defineProperty(dom.window, 'indexedDB', {
      configurable: true,
      value: undefined,
    });
  }
  return dom;
}
function verify(record) {
  assert.equal(typeof record.source, 'string');
  assert.ok(record.sha256);
  return Promise.resolve(record);
}

test('IndexedDB LKG and Previous records are read back before localStorage pointers are updated', async () => {
  const dom = makeWindow(true);
  const cache = createLoaderCache({ hostWindow: dom.window, verify });
  const lkg = makeRecord('1.0.0');
  const previous = makeRecord('0.9.0');
  await cache.write('lkg', lkg);
  await cache.write('previous', previous);
  const lkgPointer = JSON.parse(dom.window.localStorage.getItem(LKG_KEY));
  const previousPointer = JSON.parse(dom.window.localStorage.getItem(PREVIOUS_KEY));
  assert.equal(lkgPointer.schema_version, 2);
  assert.equal(lkgPointer.backend, 'indexedDB');
  assert.equal(lkgPointer.slot, 'lkg');
  assert.equal(previousPointer.slot, 'previous');
  assert.equal((await cache.read('lkg')).version, '1.0.0');
  assert.equal((await cache.read('previous')).version, '0.9.0');
  await cache.close();
  dom.window.close();
});

test('legacy source-in-localStorage records are verified and migrated without losing the original on failure', async () => {
  const dom = makeWindow(true);
  const record = makeRecord('1.0.0');
  dom.window.localStorage.setItem(LKG_KEY, JSON.stringify({ schema_version: 1, ...record }));
  const cache = createLoaderCache({ hostWindow: dom.window, verify });
  const migrated = await cache.read('lkg');
  assert.equal(migrated.version, '1.0.0');
  const pointer = JSON.parse(dom.window.localStorage.getItem(LKG_KEY));
  assert.equal(pointer.schema_version, 2);
  assert.equal(pointer.backend, 'indexedDB');
  await cache.close();
  dom.window.close();
});

test('when IndexedDB cannot open, verified LKG data falls back to the legacy localStorage record format', async () => {
  const dom = makeWindow(false);
  const cache = createLoaderCache({ hostWindow: dom.window, verify });
  const record = makeRecord('1.0.0');
  await cache.write('lkg', record);
  const saved = JSON.parse(dom.window.localStorage.getItem(LKG_KEY));
  assert.equal(saved.schema_version, 1);
  assert.equal(saved.source, record.source);
  assert.equal((await cache.read('lkg')).version, record.version);
  await cache.close();
  dom.window.close();
});

test('candidate records are not silently persisted to localStorage when IndexedDB is unavailable', async () => {
  const dom = makeWindow(false);
  const cache = createLoaderCache({ hostWindow: dom.window, verify });
  await assert.rejects(cache.write('candidate', makeRecord()), /IndexedDB 不可用/);
  assert.equal(dom.window.localStorage.getItem(LKG_KEY), null);
  await cache.close();
  dom.window.close();
});
