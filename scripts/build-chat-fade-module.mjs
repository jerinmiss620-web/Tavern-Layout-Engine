import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const read = path => readFileSync(path, 'utf8');
const source = read('development/chat-fade/chat-fade.js').trimEnd();
const wrapper = read('modules/entries/chat-fade-wrapper.js').trim();
assert.match(source, /^\/\/ TLE Chat Fade Engine/);
assert.match(source, /^function createTLEChatFadeEngine\(/m);
const generated = source + '\n\n' + wrapper + '\n';
const target = 'modules/src/chat-fade.js';

if (process.argv.includes('--check')) {
  assert.equal(generated, read(target),
    'Chat Fade module bundle is stale. Run npm run build:module:chat-fade.');
  console.log('Chat Fade module build check passed.');
} else {
  writeFileSync(target, generated);
  console.log('Generated self-contained Chat Fade module.');
}
