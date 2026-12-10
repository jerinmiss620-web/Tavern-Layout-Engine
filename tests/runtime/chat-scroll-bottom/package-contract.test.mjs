import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { definition } from '../../../runtime/features/chat-scroll-bottom/entry.js';

test('Scroll Bottom is registered as an independent Core API v3 package', () => {
  const manifest = JSON.parse(readFileSync(
    fileURLToPath(new URL('../../../runtime/packages.json', import.meta.url)),
    'utf8',
  ));
  const registered = manifest.packages.find(item => item.id === 'chat.scroll-bottom');
  assert.ok(registered, 'the independent package must be present in the Runtime manifest');
  assert.equal(registered.version, '1.0.1');
  assert.equal(definition.version, registered.version);
  assert.equal(registered.root, 'runtime/features/chat-scroll-bottom');
  assert.equal(registered.entry, 'runtime/features/chat-scroll-bottom/entry.js');
  assert.deepEqual(registered.dependencies, [], 'Scroll Bottom must not depend on Chat Fade or another feature package');
  assert.equal(registered.api_version, 3);
  assert.equal(registered.enabled_by_default, true);
  assert.deepEqual(registered.permissions, ['service:host', 'service:chat-context']);
  assert.equal(definition.id, registered.id);
  assert.equal(definition.apiVersion, registered.api_version);
  assert.deepEqual(definition.permissions, registered.permissions);
});
