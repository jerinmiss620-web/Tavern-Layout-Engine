import test from 'node:test';
import assert from 'node:assert/strict';
import { createHostAdapter, selectHostAdapter } from '../../../runtime/host/index.js';

test('host adapters expose only explicitly registered capabilities', async () => {
  const adapter = createHostAdapter({
    id: 'st',
    capabilities: { 'themes.delete': async name => name, 'themes.list': () => [] },
  });
  assert.equal(adapter.id, 'st');
  assert.equal(adapter.has('themes.delete'), true);
  assert.deepEqual(adapter.list(), ['themes.delete', 'themes.list']);
  assert.equal(await adapter.get('themes.delete')('Dreamy'), 'Dreamy');
  assert.throws(() => adapter.require('chat.delete'), error =>
    error.code === 'TLE_HOST_CAPABILITY_UNSUPPORTED' && error.host === 'st');
});

test('ST and TT adapters must be selected explicitly instead of guessed', () => {
  const st = createHostAdapter({ id: 'st', capabilities: { 'chat.read': () => [] } });
  const tt = createHostAdapter({ id: 'tt', capabilities: { 'chat.read': () => ['tt'] } });
  assert.equal(selectHostAdapter('st', { st, tt }), st);
  assert.equal(selectHostAdapter('tt', { st, tt }), tt);
  assert.throws(() => selectHostAdapter('', { st, tt }), /明确指定 st 或 tt/);
  assert.throws(() => selectHostAdapter('tt', { st }), /未提供匹配/);
});
