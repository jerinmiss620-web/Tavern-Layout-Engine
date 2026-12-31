import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');

test('Core API v3 Chat Fade engine is generated from the single authoritative implementation', () => {
  const source = read('development/chat-fade/chat-fade.js');
  const generated = read('runtime/features/chat-fade/engine.js');
  const expected = '// Generated from development/chat-fade/chat-fade.js. Edit the authoritative source, then regenerate this module copy.\n'
    + source.replace(/^function createTLEChatFadeEngine\(/m, 'export function createTLEChatFadeEngine(');
  assert.equal(generated, expected,
    'Update development/chat-fade/chat-fade.js first, then regenerate runtime/features/chat-fade/engine.js.');

  const manifest = JSON.parse(read('runtime/packages.json'));
  const pkg = manifest.packages.find(item => item.id === 'chat.fade');
  assert.ok(pkg, 'Chat Fade must be registered as an independent runtime package.');
  assert.equal(pkg.version, '1.0.10');
  assert.equal(pkg.api_version, 3);
  assert.equal(pkg.root, 'runtime/features/chat-fade');
  assert.deepEqual(pkg.dependencies, [], 'Chat Fade must not depend on another feature package.');
});
