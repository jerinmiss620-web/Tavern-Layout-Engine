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

test('Scroll Bottom uses the same borderless theme surface colors as the floating navigation buttons', () => {
  const source = read('../../../development/chat-scroll-bottom/chat-scroll-bottom.js');
  const nav = read('../../../runtime/features/navigation/index.js').replaceAll('\\\\n', '\\n');
  // The return-to-chat shortcut is owned by Core Chat Tools now, not Navigation.
  // Keep each reference tied to the module that actually supplies its style.
  const chatTools = read('../../../runtime/core/chat-tools.js')
    .replace('#${RETURN_BUTTON_ID} {', '#tle-chat-shortcut {');
  const rule = source.match(/#tle-scroll-bottom\s*\{([^}]+)\}/)?.[1] || '';
  for (const [selector, owner] of [
    ['#tle-mobile-hamburger', nav],
    ['#tle-chat-shortcut', chatTools],
  ]) {
    // The floating hamburger also has a header-specific rule. Select its
    // standalone rule, not the workspace-header variant.
    const lineBreak = owner === nav ? '\\n' : '\n';
    const start = owner.indexOf(lineBreak + selector + ' {');
    assert.ok(start >= 0, 'missing floating button style ' + selector);
    const reference = owner.slice(start, owner.indexOf('}', start));
    for (const declaration of [
      'border: 0',
      'border-radius: 50%',
      'color: var(--SmartThemeBodyColor, inherit)',
      'background-color: var(--SmartThemeBlurTintColor, #282027)',
      'background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1)',
    ]) {
      assert.ok(reference.includes(declaration + ';'), selector + ': ' + declaration);
      assert.ok(rule.includes(declaration + ' !important;'), 'Scroll Bottom: ' + declaration);
    }
  }
  assert.doesNotMatch(rule, /box-shadow\s*:/i, 'Scroll Bottom must not add a custom shadow.');
  assert.ok(rule.includes('width: 30px !important;'));
  assert.ok(rule.includes('height: 30px !important;'));
  assert.ok(rule.includes('inset: auto auto calc(100% + 10px) 50% !important;'));
});
