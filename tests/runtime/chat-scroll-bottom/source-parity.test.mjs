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

test('Scroll Bottom uses the same borderless surface colors and shadow as the floating navigation buttons', () => {
  const source = read('../../../development/chat-scroll-bottom/chat-scroll-bottom.js');
  const nav = read('../../../runtime/features/navigation/index.js').replaceAll('\\n', '\n');
  const rule = source.match(/#tle-scroll-bottom\s*\{([^}]+)\}/)?.[1] || '';
  for (const selector of ['#tle-mobile-hamburger', '#tle-chat-shortcut']) {
    // The floating hamburger also has a header-specific rule. Select its
    // standalone rule, not the workspace-header variant.
    const start = nav.indexOf('\n' + selector + ' {');
    assert.ok(start >= 0, 'missing floating button style ' + selector);
    const reference = nav.slice(start, nav.indexOf('}', start));
    for (const declaration of [
      'border: 0',
      'border-radius: 50%',
      'color: var(--SmartThemeBodyColor, inherit)',
      'background-color: var(--SmartThemeBlurTintColor, #282027)',
      'background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1)',
      'box-shadow: 0 0 2px rgba(0 0 0 / 22%)',
    ]) {
      assert.ok(reference.includes(declaration + ';'), selector + ': ' + declaration);
      assert.ok(rule.includes(declaration + ' !important;'), 'Scroll Bottom: ' + declaration);
    }
  }
  assert.ok(rule.includes('width: 30px !important;'));
  assert.ok(rule.includes('height: 30px !important;'));
  assert.ok(rule.includes('inset: auto auto calc(100% + 10px) 50% !important;'));
});
