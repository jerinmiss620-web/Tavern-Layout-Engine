import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createMobileDebugger } from '../runtime/core/mobile-debugger.js';

test('mobile debugger executes in the host window, captures console and exposes Stable helpers', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><aside class="tle-sidebar-info"></aside></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  });
  const { window } = dom;
  const nativeDrawer = window.document.createElement('section');
  nativeDrawer.id = 'AdvancedFormatting';
  nativeDrawer.className = 'openDrawer';
  window.document.body.appendChild(nativeDrawer);

  const originalConsole = Object.fromEntries(
    ['log', 'info', 'warn', 'error', 'debug'].map(method => [method, window.console[method]])
  );
  let reportCalls = 0;
  const debuggerService = createMobileDebugger({
    hostWindow: window,
    hostDocument: window.document,
    async onReport() { reportCalls += 1; return true; },
  });

  const dialog = debuggerService.open();
  assert.equal(dialog.tagName, 'DIALOG');
  assert.ok(dialog.classList.contains('popup'), 'debugger surface inherits Tavern popup theme');
  assert.ok(dialog.classList.contains('left_aligned_dialogue_popup'), 'debugger content follows Tavern popup text alignment');
  assert.ok(dialog.querySelector('textarea[data-debug-code].text_pole'), 'editor inherits Tavern input colors');
  assert.ok(dialog.querySelector('pre[data-debug-output].text_pole'), 'result area inherits Tavern input colors');
  assert.ok([...dialog.querySelectorAll('button')].every(button => button.classList.contains('menu_button') && button.classList.contains('interactable')),
    'all debugger buttons inherit Tavern button and focus styles');
  assert.equal(dialog.parentElement, nativeDrawer,
    'TT Advanced Formatting owns the debugger event path while it is open');
  assert.equal(dialog.dataset.tleMount, 'advanced-formatting');
  assert.equal(dialog.querySelector('[data-debug-code]').readOnly, false);
  assert.ok(dialog.querySelector('[data-debug-action="run"]'));

  const code = dialog.querySelector('[data-debug-code]');
  const output = dialog.querySelector('[data-debug-output]');
  code.value = [
    "console.log('mobile-debugger-log');",
    "console.warn('mobile-debugger-warning');",
    'return {',
    '  sameWindow: window === globalThis,',
    '  sameDocument: document === window.document,',
    "  inspectCount: TLE.inspect('body').length,",
    "  stylesCount: TLE.styles('body').length,",
    "  ancestorsCount: TLE.ancestors('body').length",
    '};',
  ].join('\n');
  dialog.querySelector('[data-debug-action="run"]').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));

  assert.match(output.textContent, /"sameWindow": true/);
  assert.match(output.textContent, /"sameDocument": true/);
  assert.match(output.textContent, /"inspectCount": 1/);
  assert.match(output.textContent, /"stylesCount": 1/);
  assert.match(output.textContent, /"ancestorsCount":/);
  assert.match(output.textContent, /mobile-debugger-log/);
  assert.match(output.textContent, /mobile-debugger-warning/);
  assert.equal(window.console.log, originalConsole.log);
  assert.equal(window.console.warn, originalConsole.warn);

  dialog.querySelector('[data-debug-action="reasoning"]').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.match(code.value, /reasoning_select/);
  assert.equal(window.console.log, originalConsole.log);
  dialog.querySelector('[data-debug-action="station"]').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.match(code.value, /tle-sidebar-info/);
  assert.equal(window.console.log, originalConsole.log);

  dialog.querySelector('[data-debug-action="report"]').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(reportCalls, 1);

  output.textContent = 'clear-me';
  dialog.querySelector('[data-debug-action="clear"]').click();
  assert.equal(output.textContent, '');

  code.value = "throw new Error('mobile-debugger-error');";
  dialog.querySelector('[data-debug-action="run"]').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.match(output.textContent, /mobile-debugger-error/);
  assert.match(output.textContent, /Error/);
  assert.equal(window.console.log, originalConsole.log,
    'host console methods are restored even after a user script throws');

  dialog.querySelector('[data-debug-action="close"]').click();
  assert.equal(dialog.hasAttribute('open'), false);
  assert.equal(debuggerService.destroy(), true);
  assert.equal(window.document.getElementById('tle-mobile-debugger'), null);
  assert.equal(debuggerService.destroy(), false);
  dom.window.close();
});

test('mobile debugger inherits theme colors, keeps text left-aligned and gives close button a square hit area', () => {
  const source = readFileSync(new URL('../runtime/core/engine-panel.js', import.meta.url), 'utf8');
  const outputRule = source.split('#tle-mobile-debugger pre {')[1]?.split('}')[0] || '';
  assert.ok(outputRule, 'mobile debugger output layout rule exists');
  assert.equal(/background:|color:|border:/.test(outputRule), false,
    'output colors and borders must come from Tavern .text_pole');

  const alignmentStart = source.indexOf('#tle-mobile-debugger .tle-debug-head,');
  const closeStart = source.indexOf('#tle-mobile-debugger .tle-debug-head > .menu_button {', alignmentStart);
  const alignmentRules = source.slice(alignmentStart, closeStart);
  assert.match(alignmentRules, /#tle-mobile-debugger \.tle-debug-body/);
  assert.match(alignmentRules, /text-align: left/);
  assert.match(alignmentRules, /#tle-mobile-debugger \.tle-debug-label/);

  const closeRule = source.slice(closeStart, source.indexOf('}', closeStart));
  assert.match(closeRule, /width: 44px/);
  assert.match(closeRule, /min-width: 44px/);
  assert.match(closeRule, /height: 44px/);
  assert.match(closeRule, /min-height: 44px/);
  assert.match(closeRule, /place-items: center/);
});

test('mobile debugger falls back to the host body and can be destroyed before reopening', () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  });
  const { window } = dom;
  const debuggerService = createMobileDebugger({ hostWindow: window, hostDocument: window.document });
  const dialog = debuggerService.open();
  assert.equal(dialog.parentElement, window.document.body);
  assert.equal(dialog.dataset.tleMount, 'body-fallback');
  assert.equal(debuggerService.destroy(), true);
  assert.equal(window.document.getElementById('tle-mobile-debugger'), null);
  assert.equal(debuggerService.open(), null);
  dom.window.close();
});
