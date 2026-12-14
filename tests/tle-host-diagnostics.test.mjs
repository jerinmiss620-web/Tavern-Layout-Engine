import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createEngineDiagnosticsService } from '../runtime/core/engine-diagnostics.js';

test('Engine Diagnostics restores the full host snapshot without collecting private page content', () => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body class="tavern-body" data-tle-external-surface data-tle-chat-tools-blocked="true" data-tle-overlay="open">' +
      '<div id="chat"><div class="mes">PRIVATE CHAT CONTENT</div></div>' +
      '<form id="send_form"><textarea id="send_textarea">PRIVATE INPUT VALUE</textarea></form>' +
      '<nav id="top-settings-holder"></nav><aside id="left-nav-panel"></aside>' +
      '<aside class="tle-sidebar-info"><button id="private-button">Visible control</button></aside>' +
      '<section id="AdvancedFormatting" class="drawer-content openDrawer">' +
        '<select id="reasoning_select"><option>Test</option></select></section>' +
      '<section id="tle-control-panel" class="drawer-content"></section>' +
      '<button id="tle-diagnostic-float"></button>' +
      '<button id="tle-mobile-hamburger" hidden></button>' +
      '<button id="tle-chat-tools-toggle" hidden data-tle-chat-tools-blocked="true" data-tle-chat-tools-visibility-reason="external-surface"></button>' +
      '<div id="external-fullscreen-app" role="dialog" aria-modal="true" style="position:fixed;display:block;visibility:visible;opacity:1"></div>' +
      '<dialog id="tle-mobile-debugger" data-tle-minimized="true" data-tle-mount="body-fallback"></dialog>' +
      '<button id="tle-debugger-restore" data-tle-mount="body-fallback" data-tle-positioning="fixed-document-root-fallback"></button>' +
    '</body></html>',
    { url: 'https://tavern.test/', pretendToBeVisual: true, runScripts: 'outside-only' }
  );
  const { window } = dom;
  let slashExecutions = 0;
  window.SillyTavern = {
    version: '1.2.3',
    getContext() {
      return {
        getRequestHeaders() { return {}; },
        executeSlashCommandsWithOptions() { slashExecutions++; },
      };
    },
  };
  window.__TAURITAVERN__ = { version: '2.3.4' };
  const externalApp = window.document.getElementById('external-fullscreen-app');
  externalApp.getBoundingClientRect = () => ({
    x: 0, y: 0, top: 0, left: 0, right: 390, bottom: 844, width: 390, height: 844,
  });
  window.document.elementsFromPoint = () => [externalApp];

  const service = createEngineDiagnosticsService({
    hostWindow: window,
    hostDocument: window.document,
    getCoreVersion: () => '0.3.448',
    getCoreStatus: () => [
      { id: 'navigation', name: '侧边导航', version: '1.0.1', status: 'active', enabled: true },
      { id: 'session.mask', name: '伪装侠', version: '1.0.0', status: 'active', enabled: true },
    ],
  });
  service.start();
  service.setEnabled(true);
  service.recordCoreError(new Error('diagnostic-test-error'), { type: 'test', module: 'navigation' });
  const report = service.collectReport();

  assert.equal(report.reportVersion, 2);
  assert.equal(report.core.version, '0.3.448');
  assert.equal(report.environment.host.name, 'TauriTavern');
  assert.equal(report.environment.host.version.value, '2.3.4');
  assert.ok(report.environment.viewport.window);
  assert.ok(report.environment.viewport.safeAreaInsets);
  assert.ok(report.environment.viewport.keyboard);
  assert.ok(report.environment.browser.engine);
  assert.ok(report.environment.capabilities);
  assert.ok(report.slashCommands.executeSlashCommandsWithOptions);
  assert.equal(report.slashCommands.commandsExecuted, false);
  assert.equal(slashExecutions, 0);
  assert.equal(report.moduleRuntime.count, 2);
  assert.ok(report.engine.navigation);
  assert.ok(report.engine.informationStation.present);
  assert.ok(report.engine.diagnostics);
  assert.equal(report.engine.diagnostics.debuggerPanel.minimized, true);
  assert.deepEqual(report.engine.diagnostics.debuggerPanel.restoreHandle, {
    present: true,
    mount: 'body-fallback',
    positioning: 'fixed-document-root-fallback',
  });
  assert.ok(report.keyElements.some(item => item.selector === '#tle-debugger-restore'));
  assert.equal(report.chatCornerIncident.bodyFlags.externalSurface, true);
  assert.equal(report.chatCornerIncident.bodyFlags.chatToolsBlocked, true);
  assert.equal(report.chatCornerIncident.sessionButtonState.hidden, true);
  assert.equal(report.chatCornerIncident.sessionButtonState.visibilityReason, 'external-surface');
  assert.equal(report.chatCornerIncident.buttons.hamburger.hiddenAttribute, true);
  assert.equal(report.chatCornerIncident.debuggerSelf.open, false);
  assert.equal(report.chatCornerIncident.debuggerSelf.excludedFromExternalBlockerClassification, true);
  assert.equal(report.chatCornerIncident.hitTests.sessionButton.topHit.id, 'external-fullscreen-app');
  assert.ok(report.chatCornerIncident.overlayCandidates.some(item =>
    item.id === 'external-fullscreen-app' && item.classification === 'host-or-third-party-overlay-candidate'
  ));
  assert.ok(Array.isArray(report.drawers));
  assert.ok(report.drawers.some(item => item.id === 'AdvancedFormatting'));
  assert.ok(Array.isArray(report.keyElements));
  assert.ok(report.keyElements.some(item => item.selector === '#send_textarea'));
  assert.ok(Array.isArray(report.ancestorChains));
  assert.ok(Array.isArray(report.occlusion));
  assert.ok(report.visualCandidates.scannedNodes <= 3500);
  assert.ok(report.performance);
  assert.ok(report.recentErrors.some(item => item.message === 'diagnostic-test-error'));

  const serialized = JSON.stringify(report);
  assert.ok(!serialized.includes('PRIVATE CHAT CONTENT'));
  assert.ok(!serialized.includes('PRIVATE INPUT VALUE'));
  assert.ok(!serialized.includes('Visible control'));
  assert.ok(report.privacy.excluded.includes('input/textarea 内容、表单值、API Key、访问令牌、Cookie、密码'));
  assert.ok(!('value' in report.keyElements.find(item => item.selector === '#send_textarea')));
  service.destroy();
  dom.window.close();
});
