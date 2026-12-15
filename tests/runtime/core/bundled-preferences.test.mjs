import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createPackageCache } from '../../../runtime/core/package-updater.js';
import { openBundledStartupPreferenceCache, readBundledStartupPreferences } from '../../../runtime/core/bundled-preferences.js';
import { createStartupPerformanceTrace } from '../../../runtime/core/startup-performance.js';

test('bundled startup reads exact preference keys in one readonly transaction', async () => {
  const idb = new IDBFactory();
  let reads = 0;
  const factory = { open(...args) {
    const request = idb.open(...args);
    request.addEventListener('success', () => {
      const db = request.result, transaction = db.transaction.bind(db);
      db.transaction = (names, mode, ...rest) => {
        if (names === 'states' && mode === 'readonly') reads++;
        return transaction(names, mode, ...rest);
      };
    }, {once:true});
    return request;
  }};
  const cache = createPackageCache(factory);
  const save = (channel, id, enabled) => cache.putState({
    key:'v3:'+channel+':'+id+':state',channel,id,activeVersion:'1.0.0',previousVersion:null,enabled
  });
  try {
    await save('stable','alpha',true);
    await save('stable-bundle','alpha',false);
    await save('stable','beta',true);
    await save('test','gamma',true);
    reads=0;
    const prefs = await readBundledStartupPreferences(cache,[{id:'alpha'},{id:'beta'},{id:'gamma'}]);
    assert.deepEqual([...prefs],[['alpha',false],['beta',true],['gamma',null]]);
    assert.equal(reads,1);
  } finally {cache.close();}
});
test('batch failure allows original per-key fallback; malformed current record does not select legacy', async () => {
  assert.equal(await readBundledStartupPreferences({getStates:async()=>{throw Error('failed');}},[{id:'alpha'}]),null);
  const p=await readBundledStartupPreferences({getStates:async()=>[{enabled:'invalid'},{enabled:true}]},[{id:'alpha'}]);
  assert.equal(p.get('alpha'),null);
});


test('bundled preference cache open is recorded as its own startup stage', async () => {
  let clock = 100;
  const trace = createStartupPerformanceTrace({ performance: { now: () => clock } }, '0.3.494');
  const cache = {
    async open() { clock += 17; return { ready: true }; },
  };
  const db = await openBundledStartupPreferenceCache(cache, trace);
  assert.deepEqual(db, { ready: true });
  const stage = trace.snapshot().stages.find(item => item.name === 'bundle.preferences.cache-open');
  assert.equal(stage?.durationMs, 17);
  assert.equal(stage?.source, 'indexeddb');
  assert.equal(stage?.status, 'success');
});

test('failed bundled preference cache open is recorded and remains rejectable for fallback', async () => {
  const trace = createStartupPerformanceTrace({ performance: { now: () => 100 } }, '0.3.494');
  const cache = { async open() { throw new Error('IndexedDB blocked'); } };
  await assert.rejects(openBundledStartupPreferenceCache(cache, trace), /IndexedDB blocked/);
  const stage = trace.snapshot().stages.find(item => item.name === 'bundle.preferences.cache-open');
  assert.equal(stage?.status, 'failed');
});
