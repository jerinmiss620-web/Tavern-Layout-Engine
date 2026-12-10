import test from 'node:test';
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
