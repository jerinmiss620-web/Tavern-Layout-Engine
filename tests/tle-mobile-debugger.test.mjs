import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createMobileDebugger } from '../runtime/core/mobile-debugger.js';
import { createEnginePanelUI } from '../runtime/core/engine-panel.js';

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

test('minimized debugger captures the incident before opening its own modal', () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  });
  const { window } = dom;
  let captureCalls = 0;
  let debuggerOpenDuringCapture = null;
  let reportCalls = 0;
  const service = createMobileDebugger({
    hostWindow: window,
    hostDocument: window.document,
    onCapture(metadata) {
      captureCalls++;
      debuggerOpenDuringCapture = window.document.getElementById('tle-mobile-debugger')?.open;
      return {
        reportType: 'incident-test',
        chatCornerIncident: { sessionButtonState: { hidden: true, visibilityReason: 'external-surface' } },
        captureMetadataReceived: metadata,
      };
    },
    async onReport() { reportCalls++; return true; },
  });
  const dialog = service.open();
  dialog.querySelector('[data-debug-action="minimize"]').click();
  assert.equal(dialog.open, false);
  const handle = window.document.getElementById('tle-debugger-restore');
  assert.ok(handle);
  assert.equal(handle.dataset.tleIncidentCapture, 'before-restore');

  handle.click();

  assert.equal(captureCalls, 1);
  assert.equal(debuggerOpenDuringCapture, false,
    'the snapshot must be collected before the debugger modal is opened');
  assert.equal(dialog.open, true, 'the same debugger panel is restored after capture');
  assert.equal(service.isMinimized, false);
  assert.equal(reportCalls, 0, 'incident capture must not depend on clipboard/report copy');
  const output = dialog.querySelector('[data-debug-output]');
  assert.equal(output.dataset.debugOutputKind, 'incident-snapshot');
  assert.match(output.textContent, /incident-test/);
  assert.match(output.textContent, /external-surface/);
  assert.match(output.textContent, /minimized-restore-handle/);
  assert.match(output.textContent, /"debuggerPanelOpenAtCapture": false/);
  assert.match(output.textContent, /"clipboardUsed": false/);

  service.destroy();
  dom.window.close();
});

test('mobile debugger can be minimized and restored without losing the investigation session', () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  });
  const { window } = dom;
  const service = createMobileDebugger({ hostWindow: window, hostDocument: window.document });
  const dialog = service.open();
  const code = dialog.querySelector('[data-debug-code]');
  const output = dialog.querySelector('[data-debug-output]');
  code.value = "return { scene: 'preserved' };";
  output.textContent = 'fullscreen-investigation-result';

  const minimizeButton = dialog.querySelector('[data-debug-action="minimize"]');
  assert.ok(minimizeButton, 'the debugger header exposes a dedicated minimize control');
  minimizeButton.click();

  assert.equal(dialog.hasAttribute('open'), false, 'minimize closes the modal surface');
  assert.equal(dialog.isConnected, true, 'minimize keeps the original debugger DOM mounted');
  assert.equal(service.isMinimized, true);
  assert.equal(dialog.dataset.tleMinimized, 'true');
  assert.equal(code.value, "return { scene: 'preserved' };");
  assert.equal(output.textContent, 'fullscreen-investigation-result');

  const restoreButton = window.document.getElementById('tle-debugger-restore');
  assert.ok(restoreButton, 'a compact restore handle remains available');
  assert.equal(restoreButton.parentElement, window.document.body);
  assert.equal(restoreButton.dataset.tlePositioning, 'fixed-document-root-fallback');
  assert.equal(restoreButton.getAttribute('aria-label'), '保存故障现场并展开 TLE 调试台');

  restoreButton.click();
  assert.equal(dialog.hasAttribute('open'), true, 'the restore handle reopens the same dialog');
  assert.equal(service.isMinimized, false);
  assert.equal(window.document.getElementById('tle-debugger-restore'), null);
  assert.equal(code.value, "return { scene: 'preserved' };");
  assert.equal(output.textContent, 'fullscreen-investigation-result');

  minimizeButton.click();
  assert.equal(service.open(), dialog, 'calling open() while minimized restores the existing debugger');
  assert.equal(dialog.hasAttribute('open'), true);
  assert.equal(window.document.getElementById('tle-debugger-restore'), null);

  dialog.querySelector('[data-debug-action="close"]').click();
  assert.equal(dialog.hasAttribute('open'), false, 'close remains distinct from minimize');
  assert.equal(service.isMinimized, false);
  assert.equal(window.document.getElementById('tle-debugger-restore'), null);
  assert.equal(service.destroy(), true);
  dom.window.close();
});

test('minimized debugger restore handle follows native fullscreen changes', () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  });
  const { window } = dom;
  const doc = window.document;
  const fullscreenRoot = doc.createElement('section');
  fullscreenRoot.id = 'external-fullscreen-root';
  doc.body.appendChild(fullscreenRoot);
  const service = createMobileDebugger({ hostWindow: window, hostDocument: doc });
  const dialog = service.open();
  dialog.querySelector('[data-debug-action="minimize"]').click();
  const restoreButton = doc.getElementById('tle-debugger-restore');
  assert.equal(restoreButton.parentElement, doc.body);

  Object.defineProperty(doc, 'fullscreenElement', { configurable: true, value: fullscreenRoot });
  doc.dispatchEvent(new window.Event('fullscreenchange'));
  assert.equal(restoreButton.parentElement, fullscreenRoot,
    'the restore handle moves into the active native fullscreen element');
  assert.equal(restoreButton.dataset.tleMount, 'fullscreen-element');

  fullscreenRoot.remove();
  assert.equal(restoreButton.isConnected, false);
  Object.defineProperty(doc, 'fullscreenElement', { configurable: true, value: null });
  doc.dispatchEvent(new window.Event('fullscreenchange'));
  assert.equal(restoreButton.parentElement, doc.body,
    'the restore handle returns to the host body when fullscreen exits');
  assert.equal(restoreButton.dataset.tleMount, 'body-fallback');

  assert.equal(service.destroy(), true);
  assert.equal(doc.getElementById('tle-debugger-restore'), null);
  dom.window.close();
});

test('mobile debugger close control matches the workspace hamburger size and icon scale', () => {
  const source = readFileSync(new URL('../runtime/core/engine-panel.js', import.meta.url), 'utf8');
  const outputRule = source.split('#tle-mobile-debugger pre {')[1]?.split('}')[0] || '';
  const debuggerMarkup = readFileSync(new URL('../runtime/core/mobile-debugger.js', import.meta.url), 'utf8');
  const navigationSource = readFileSync(new URL('../runtime/features/navigation/index.js', import.meta.url), 'utf8');
  const chatToolsSource = readFileSync(new URL('../runtime/core/chat-tools.js', import.meta.url), 'utf8');
  const hamburgerStart = navigationSource.indexOf('#tle-workspace-header #tle-mobile-hamburger {');
  const hamburgerRule = navigationSource.slice(hamburgerStart, navigationSource.indexOf('}', hamburgerStart));
  // Match the 30px workspace-header control, not the separate 36px floating hamburger hit area.
  assert.ok(hamburgerStart >= 0, 'workspace hamburger sizing rule exists');
  assert.match(debuggerMarkup, /<i class="fa-solid fa-xmark" aria-hidden="true"><\/i>/,
    'debugger close control uses the same Font Awesome close glyph as the navigation hamburger state');
  assert.match(hamburgerRule, /width: 30px/);
  assert.match(hamburgerRule, /height: 30px/);
  assert.match(hamburgerRule, /font-size: 17px/);
  assert.ok(outputRule, 'mobile debugger output layout rule exists');
  assert.equal(/background:|color:|border:/.test(outputRule), false,
    'output colors and borders must come from Tavern .text_pole');

  const alignmentStart = source.indexOf('#tle-mobile-debugger .tle-debug-head,');
  const alignmentEnd = source.indexOf('#tle-mobile-debugger .tle-debug-hint {', alignmentStart);
  const closeStart = source.indexOf('#tle-mobile-debugger .tle-debug-window-actions > .menu_button {');
  const alignmentRules = source.slice(alignmentStart, alignmentEnd);
  assert.match(alignmentRules, /#tle-mobile-debugger \.tle-debug-body/);
  assert.match(alignmentRules, /text-align: left !important/);
  assert.match(alignmentRules, /#tle-mobile-debugger \.tle-debug-label/);
  assert.match(alignmentRules, /justify-content: flex-start !important/);

  const closeRule = source.slice(closeStart, source.indexOf('}', closeStart));
  assert.match(closeRule, /width: 30px !important/);
  assert.match(closeRule, /min-width: 30px !important/);
  assert.match(closeRule, /height: 30px !important/);
  assert.match(closeRule, /min-height: 30px !important/);
  assert.match(closeRule, /font-size: 17px !important/);
  assert.match(closeRule, /aspect-ratio: 1 \/ 1 !important/);
  const restoreRule = source.split('#tle-debugger-restore {')[1]?.split('}')[0] || '';
  assert.match(restoreRule, /position: fixed !important/);
  assert.match(restoreRule, /z-index: 2147483647 !important/);
  assert.match(restoreRule, /width: 42px !important/);
  assert.match(restoreRule, /\+ 104px/);
  assert.match(chatToolsSource, /'#tle-debugger-restore'/,
    'Chat Tools excludes the minimized debugger handle from third-party overlay roots');
  assert.equal(/background:|color:|border:/.test(restoreRule), false,
    'the restore handle inherits the Tavern theme instead of introducing a new skin');
  assert.match(closeRule, /box-sizing: border-box !important/);
  assert.match(closeRule, /place-items: center !important/);
  assert.equal(source.includes("style.textContent += '\\n#tle-mobile-debugger"), false,
    'debugger layout rules belong to the primary stylesheet, not a trailing patch');

  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  });
  const { window } = dom;
  const hostTheme = window.document.createElement('style');
  hostTheme.textContent = `
    #tle-mobile-debugger .tle-debug-body { text-align: center !important; }
    #tle-mobile-debugger .tle-debug-hint,
    #tle-mobile-debugger .tle-debug-label,
    #tle-mobile-debugger pre,
    #tle-mobile-debugger textarea.text_pole { text-align: center !important; }
    #tle-mobile-debugger .tle-debug-actions { justify-content: center !important; }
    #tle-mobile-debugger .tle-debug-head > .menu_button {
      width: 26px !important; min-width: 26px !important;
      height: 34px !important; min-height: 34px !important;
      font-size: 10px !important;
    }
  `;
  window.document.head.appendChild(hostTheme);

  const noop = () => {};
  const engineUI = createEnginePanelUI({
    hostWindow: window,
    hostDocument: window.document,
    uiRoot: {
      mountToBody(element) {
        window.document.body.appendChild(element);
        return () => element.remove();
      },
    },
    surfaces: {
      register() { return noop; },
      acquireExclusive() { return { released: false, release() { this.released = true; } }; },
    },
    router: { register() { return noop; } },
    navigation: { register() { return noop; }, getMode() { return 'icons'; }, setMode() { return true; } },
  });
  try {
    const openButton = engineUI.element.querySelector('[data-tle-diagnostics-action="open-debugger"]');
    assert.ok(openButton, 'Engine Hub exposes the real debugger open action');
    openButton.click();

    const dialog = window.document.getElementById('tle-mobile-debugger');
    assert.ok(dialog, 'the debugger dialog opens through the Engine Hub action');
    const closeButton = dialog.querySelector('[data-debug-action="close"]');
    const body = dialog.querySelector('.tle-debug-body');
    const hint = dialog.querySelector('.tle-debug-hint');
    const label = dialog.querySelector('.tle-debug-label');
    const editor = dialog.querySelector('textarea.text_pole');
    const output = dialog.querySelector('pre');
    const actions = dialog.querySelector('.tle-debug-actions');

    const closeStyle = window.getComputedStyle(closeButton);
    const closeIcon = closeButton.querySelector('i.fa-solid.fa-xmark');
    assert.ok(closeIcon, 'debugger close button renders the visible xmark icon');
    assert.equal(closeButton.getAttribute('aria-label'), '关闭');
    const minimizeButton = dialog.querySelector('[data-debug-action="minimize"]');
    assert.ok(minimizeButton?.querySelector('i.fa-solid.fa-minus'),
      'the debugger exposes a distinct minimize icon');
    assert.equal(minimizeButton.getAttribute('aria-label'), '最小化');
    assert.equal(closeStyle.width, '30px');
    assert.equal(closeStyle.minWidth, '30px');
    assert.equal(closeStyle.height, '30px');
    assert.equal(closeStyle.minHeight, '30px');
    assert.equal(closeStyle.fontSize, '17px');
    assert.equal(window.getComputedStyle(closeIcon).fontSize, '17px');
    for (const element of [body, hint, label, editor, output]) {
      assert.equal(window.getComputedStyle(element).textAlign, 'left');
    }
    assert.equal(window.getComputedStyle(actions).justifyContent, 'flex-start');
  } finally {
    engineUI.destroy();
    dom.window.close();
  }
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

test('debugger floating restore handle and modal clicks never leak to host drawer outside-click dismissal', () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><section id="WorldInfo" class="drawer-content openDrawer"></section></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  });
  const { window } = dom;
  const worldInfoDrawer = window.document.getElementById('WorldInfo');
  let hostClickReached = 0;
  let hostPointerDownReached = 0;
  window.document.addEventListener('click', event => {
    if (!event.target?.closest?.('.openDrawer')) {
      hostClickReached++;
      worldInfoDrawer.classList.remove('openDrawer');
      worldInfoDrawer.classList.add('closedDrawer');
    }
  });
  window.document.addEventListener('pointerdown', event => {
    if (!event.target?.closest?.('.openDrawer')) hostPointerDownReached++;
  });

  const service = createMobileDebugger({ hostWindow: window, hostDocument: window.document });
  const dialog = service.open();
  dialog.querySelector('[data-debug-action="minimize"]').click();
  const handle = window.document.getElementById('tle-debugger-restore');
  assert.ok(handle);

  handle.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
  handle.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(hostClickReached, 0);
  assert.equal(hostPointerDownReached, 0);
  assert.equal(worldInfoDrawer.classList.contains('openDrawer'), true, 'clicking floating restore handle keeps open drawer visible');

  const runBtn = dialog.querySelector('[data-debug-action="run"]');
  runBtn.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
  runBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  dialog.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(hostClickReached, 0);
  assert.equal(hostPointerDownReached, 0);
  assert.equal(worldInfoDrawer.classList.contains('openDrawer'), true, 'clicking inside debugger dialog keeps open drawer visible');

  service.destroy();
  dom.window.close();
});
