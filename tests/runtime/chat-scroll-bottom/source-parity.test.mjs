import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

test('Scroll Bottom runtime engine and remote bundle are generated from the authoritative source', () => {
  const source = read('../../../development/chat-scroll-bottom/chat-scroll-bottom.js').trimEnd();
  const wrapper = read('../../../modules/entries/chat-scroll-bottom-wrapper.js').trim();
  const runtimeEngine = read('../../../runtime/features/chat-scroll-bottom/engine.js');
  const remoteBundle = read('../../../modules/src/chat-scroll-bottom.js');
  const expectedEngine =
    '// Generated from development/chat-scroll-bottom/chat-scroll-bottom.js. Edit the authoritative source, then regenerate this module copy.\n' +
    source.replace('function createTLEChatScrollBottomEngine(', 'export function createTLEChatScrollBottomEngine(') + '\n';
  const expectedBundle = source + '\n\n' + wrapper + '\n';
  assert.equal(runtimeEngine, expectedEngine, 'Core runtime engine must match the authoritative engine source');
  assert.equal(remoteBundle, expectedBundle, 'remote module bundle must match the authoritative source and wrapper');
});
