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
