import test from 'node:test';
import assert from 'node:assert/strict';
import { createStorageMigrationRegistry } from '../../../runtime/core/storage-migrations.js';

function makeStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

function migrationDefinition(storage, controller, interruptAfterFirstWrite) {
  const sources = [['legacy.first', 'v3.first'], ['legacy.second', 'v3.second']];
  return {
    id: 'multi-key-interruption',
    version: '1.0.0',
    signal: controller.signal,
    inspect() {
      const sourcePresent = sources.every(([source]) => storage.getItem(source) !== null);
      const targetPresent = sources.every(([, target]) => storage.getItem(target) !== null);
      return { sourcePresent, targetPresent };
    },
    migrate({ signal }) {
      let copied = 0;
      for (const [source, target] of sources) {
        if (signal.aborted) {
          const error = new Error('Injected interruption after a partial multi-key copy');
          error.name = 'AbortError';
          throw error;
        }
        if (storage.getItem(target) === null) {
          storage.setItem(target, storage.getItem(source));
          copied++;
          if (interruptAfterFirstWrite && copied === 1) controller.abort();
        }
      }
      return { copied };
    },
    verify() {
      const sourceRetained = sources.every(([source]) => storage.getItem(source) !== null);
      const targetReadBack = sources.every(([source, target]) =>
        storage.getItem(target) === storage.getItem(source));
      return { verified: sourceRetained && targetReadBack, sourceRetained, targetReadBack };
    },
  };
}

test('an aborted multi-key migration leaves original keys and partial target intact, writes no marker, and resumes with a fresh owner signal', async () => {
  const storage = makeStorage({
    'legacy.first': '{"first":1}',
    'legacy.second': '{"second":2}',
  });
  const registry = createStorageMigrationRegistry({ storage });
  const firstController = new AbortController();
  const unregister = registry.register(migrationDefinition(storage, firstController, true));

  await assert.rejects(
    () => registry.run('multi-key-interruption', { confirm: true }),
    error => error?.name === 'AbortError',
  );
  assert.equal(storage.getItem('legacy.first'), '{"first":1}');
  assert.equal(storage.getItem('legacy.second'), '{"second":2}');
  assert.equal(storage.getItem('v3.first'), '{"first":1}');
  assert.equal(storage.getItem('v3.second'), null);
  assert.equal(storage.getItem('tle.storageMigration.v1.multi-key-interruption'), null);
  unregister();

  const retryController = new AbortController();
  registry.register(migrationDefinition(storage, retryController, false));
  const retry = await registry.run('multi-key-interruption', { confirm: true });
  assert.equal(retry.status, 'completed');
  assert.equal(storage.getItem('legacy.first'), '{"first":1}');
  assert.equal(storage.getItem('legacy.second'), '{"second":2}');
  assert.equal(storage.getItem('v3.first'), '{"first":1}');
  assert.equal(storage.getItem('v3.second'), '{"second":2}');
  assert.equal(JSON.parse(storage.getItem('tle.storageMigration.v1.multi-key-interruption')).verified, true);
  registry.destroy();
});
