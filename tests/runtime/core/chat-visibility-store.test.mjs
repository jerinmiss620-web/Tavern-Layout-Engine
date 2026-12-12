import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createChatVisibilityStore } from '../../../runtime/core/chat-visibility-store.js';

test('Chat Visibility Store writes and reads back chat-scoped hidden message fingerprints', async () => {
  const store = createChatVisibilityStore({ indexedDB: new IDBFactory() });
  const controller = new AbortController();
  const view = store.createModuleView({ id: 'session.floor', signal: controller.signal });
  assert.equal(await view.read('character:1:chat-a'), null);
  const record = {
    schemaVersion: 1,
    chatKey: 'character:1:chat-a',
    records: [
      { recordId: 'hidden-a', index: 0, genId: 'gen-a', contentHash: 'hash-a' },
      { recordId: 'hidden-b', index: 2, genId: 'gen-b', contentHash: 'hash-b' },
    ],
    updatedAt: 123456,
  };
  assert.equal(await view.write(record), true);
  assert.deepEqual(await view.read(record.chatKey), record);
  assert.equal(await view.read('character:1:chat-b'), null);
  controller.abort();
  await assert.rejects(() => view.read(record.chatKey), { name: 'AbortError' });
  assert.equal(store.destroy(), true);
});

test('Chat Visibility Store resolves readonly reads at request success without waiting for transaction completion', async () => {
  const transactions = [];
  const database = {
    close() {},
    transaction() {
      const transaction = {
        error: null,
        objectStore() {
          return {
            get(key) {
              const request = { result: {
                schemaVersion: 1, chatKey: key, records: [], updatedAt: 123,
              } };
              queueMicrotask(() => request.onsuccess?.());
              return request;
            },
          };
        },
      };
      transactions.push(transaction);
      return transaction;
    },
  };
  const indexedDB = {
    open() {
      const request = { result: database };
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  };
  const store = createChatVisibilityStore({ indexedDB });
  const view = store.createModuleView({ id: 'session.floor', signal: new AbortController().signal });
  const result = await Promise.race([
    view.read('character:1:chat-a'),
    new Promise(resolve => setImmediate(() => resolve('pending'))),
  ]);
  assert.notEqual(result, 'pending',
    'readonly read must not wait for transaction.oncomplete after IDBRequest.onsuccess.');
  assert.equal(result.chatKey, 'character:1:chat-a');
  assert.equal(transactions.length, 1);
  assert.equal(typeof transactions[0].oncomplete, 'function');
  store.destroy();
});

test('Chat Visibility Store still waits for transaction completion before acknowledging writes', async () => {
  const transactions = [];
  const database = {
    close() {},
    transaction() {
      const transaction = {
        error: null,
        objectStore() {
          return {
            put() {
              const request = { result: undefined };
              queueMicrotask(() => request.onsuccess?.());
              return request;
            },
          };
        },
      };
      transactions.push(transaction);
      return transaction;
    },
  };
  const indexedDB = {
    open() {
      const request = { result: database };
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  };
  const store = createChatVisibilityStore({ indexedDB });
  const view = store.createModuleView({ id: 'session.floor', signal: new AbortController().signal });
  const writePromise = view.write({
    schemaVersion: 1, chatKey: 'character:1:chat-a', records: [], updatedAt: 123,
  });
  await new Promise(resolve => setImmediate(resolve));
  let settled = false;
  writePromise.then(() => { settled = true; });
  await Promise.resolve();
  assert.equal(settled, false, 'write must not resolve on IDBRequest.onsuccess alone.');
  assert.equal(transactions.length, 1);
  transactions[0].oncomplete?.();
  assert.equal(await writePromise, true);
  store.destroy();
});

test('Chat Visibility Store rejects malformed writes and aborts active transactions safely', async () => {
  const store = createChatVisibilityStore({ indexedDB: new IDBFactory() });
  const controller = new AbortController();
  const view = store.createModuleView({ id: 'session.floor', signal: controller.signal });
  await assert.rejects(() => view.write({ chatKey: 'x', records: [] }), /格式无效/);
  controller.abort();
  await assert.rejects(() => view.write({
    schemaVersion: 1, chatKey: 'character:1:chat-a', records: [], updatedAt: Date.now(),
  }), { name: 'AbortError' });
  store.destroy();
});
