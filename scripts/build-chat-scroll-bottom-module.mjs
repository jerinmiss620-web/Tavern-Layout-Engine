import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const read = path => readFileSync(path, 'utf8');
const source = read('development/chat-scroll-bottom/chat-scroll-bottom.js').trimEnd();
const wrapper = read('modules/entries/chat-scroll-bottom-wrapper.js').trim();
assert.match(source, /^\/\/ TLE Chat Scroll Bottom Engine/);
assert.match(source, /^function createTLEChatScrollBottomEngine\(/m);
const generated = source + '\n\n' + wrapper + '\n';
const target = 'modules/src/chat-scroll-bottom.js';
if (process.argv.includes('--check')) {
  assert.equal(generated, read(target),
    'Chat Scroll Bottom module bundle is stale. Run npm run build:module:chat-scroll-bottom.');
  console.log('Chat Scroll Bottom module build check passed.');
} else {
  writeFileSync(target, generated);
  console.log('Generated self-contained Chat Scroll Bottom module.');
}
