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
  assert.equal(report.extensions.status, 'not-exposed-by-host');
  assert.equal(report.extensions.totalCount, 0);
  assert.equal(report.tavernHelperScripts.status, 'unavailable');
  service.destroy();
  dom.window.close();
});

test('Engine Diagnostics collects third-party extensions and sync/async TavernHelper script scopes without leaking code or URLs', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><head>' +
      '<link rel="stylesheet" href="https://tavern.test/scripts/extensions/third-party/Theme-Helper/style.css?token=LINK_SECRET">' +
    '</head><body><div id="chat"></div></body></html>',
    { url: 'https://tavern.test/', pretendToBeVisual: true, runScripts: 'outside-only' }
  );
  const { window } = dom;
  window.SillyTavern = {
    getContext() {
      return {
        extensionNames: ['caption', 'third-party/JS-Slash-Runner', 'third-party/yantai-memory'],
        extensionTypes: {
          caption: 'system',
          'third-party/JS-Slash-Runner': 'local',
          'third-party/yantai-memory': 'global',
        },
        extensionSettings: {
          disabled_extensions: ['third-party/Disabled-Ext'],
          unrelatedPrivateSettings: { secret: 'PRIVATE_EXT_SETTINGS_VALUE' },
        },
      };
    },
  };
  Object.defineProperty(window, 'performance', {
    configurable: true,
    value: {
      getEntriesByType(type) {
        if (type === 'resource') {
          return [
            { name: 'https://tavern.test/scripts/extensions/third-party/ST-Prompt-Template/index.js?v=123&auth=URL_SECRET' },
          ];
        }
        return [];
      },
    },
  });

  const syncTrees = {
    global: [
      { type: 'script', id: 'g1', name: '主题一键换图', enabled: true, content: 'PRIVATE_SCRIPT_SOURCE' },
      {
        type: 'folder',
        id: 'f1',
        name: '停用分组',
        enabled: false,
        scripts: [
          { type: 'script', id: 'g2', name: '组内开启但被父组停用', enabled: true, data: { token: 'PRIVATE_SCRIPT_DATA' } },
        ],
      },
      { type: 'script', id: 'g3', name: '已停用脚本', enabled: false },
    ],
    preset: [
      { type: 'script', id: 'p1', name: '预设配套助手', enabled: true },
    ],
  };

  window.TavernHelper = {
    version: '4.1.0',
    getScriptTrees({ type }) {
      if (type === 'character') throw new Error('No character selected');
      return syncTrees[type] || [];
    },
  };

  const service = createEngineDiagnosticsService({
    hostWindow: window,
    hostDocument: window.document,
    getCoreVersion: () => '0.3.525',
    getCoreStatus: () => [],
  });
  const syncReport = service.collectReport();

  assert.equal(syncReport.extensions.status, 'detected');
  assert.equal(syncReport.extensions.enabledCount, 4);
  assert.equal(syncReport.extensions.disabledCount, 1);
  assert.equal(syncReport.extensions.builtInSystemCount, 1);
  assert.deepEqual(
    syncReport.extensions.enabled.slice().sort(),
    ['JS-Slash-Runner', 'ST-Prompt-Template', 'Theme-Helper', 'yantai-memory']
  );
  assert.deepEqual(syncReport.extensions.disabled, ['Disabled-Ext']);

  assert.equal(syncReport.tavernHelperScripts.status, 'ready');
  assert.equal(syncReport.tavernHelperScripts.scopes.global.enabledCount, 1);
  assert.equal(syncReport.tavernHelperScripts.scopes.global.disabledCount, 2);
  assert.equal(syncReport.tavernHelperScripts.scopes.global.rawEnabledButBlockedCount, 1);
  assert.deepEqual(syncReport.tavernHelperScripts.scopes.global.enabled, ['主题一键换图']);
  assert.deepEqual(syncReport.tavernHelperScripts.scopes.global.disabled, [
    '组内开启但被父组停用（所在分组已停用）',
    '已停用脚本',
  ]);
  assert.equal(syncReport.tavernHelperScripts.scopes.preset.enabledCount, 1);
  assert.deepEqual(syncReport.tavernHelperScripts.scopes.preset.enabled, ['预设配套助手']);
  assert.equal(syncReport.tavernHelperScripts.scopes.character.status, 'unavailable');

  // Async getScriptTrees support via collectReportAsync
  window.TavernHelper.getScriptTrees = async ({ type }) => {
    if (type === 'character') return [{ type: 'script', id: 'c1', name: '角色卡小手机', enabled: true }];
    return syncTrees[type] || [];
  };
  const pendingReport = service.collectReport();
  assert.equal(pendingReport.tavernHelperScripts.status, 'async-pending');
  assert.equal(pendingReport.tavernHelperScripts.scopes.global.status, 'async-pending');

  const asyncReport = await service.collectReportAsync();
  assert.equal(asyncReport.tavernHelperScripts.status, 'ready');
  assert.equal(asyncReport.tavernHelperScripts.scopes.global.enabledCount, 1);
  assert.equal(asyncReport.tavernHelperScripts.scopes.character.enabledCount, 1);
  assert.deepEqual(asyncReport.tavernHelperScripts.scopes.character.enabled, ['角色卡小手机']);

  const serialized = JSON.stringify({ syncReport, asyncReport });
  assert.ok(!serialized.includes('LINK_SECRET'));
  assert.ok(!serialized.includes('URL_SECRET'));
  assert.ok(!serialized.includes('PRIVATE_EXT_SETTINGS_VALUE'));
  assert.ok(!serialized.includes('PRIVATE_SCRIPT_SOURCE'));
  assert.ok(!serialized.includes('PRIVATE_SCRIPT_DATA'));

  service.destroy();
  dom.window.close();
});

test('Engine Diagnostics discovers all installed SillyTavern third-party extensions and uses camelCase disabledExtensions + manifest display names', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><div id="chat"></div></body></html>',
    { url: 'https://tavern.test/', pretendToBeVisual: true, runScripts: 'outside-only' }
  );
  const { window } = dom;
  const manifests = {
    'third-party/ThemeInspector': { display_name: 'Freesia 诊断侠', version: '0.9.9-forensics.4' },
    'third-party/Burnt-chicken-wings': { display_name: '焦香鸡翅', version: '3.0.9' },
    'third-party/LittleWhiteBox': { display_name: 'LittleWhiteBox', version: '3.2.9' },
    caption: { display_name: 'Image Captioning', version: '1.0.0' },
  };
  window.SillyTavern = {
    getContext() {
      return {
        extensionSettings: {
          disabledExtensions: [
            'third-party/Burnt-chicken-wings',
            'third-party/LittleWhiteBox',
            'third-party/Already-Uninstalled-Legacy-Ext',
          ],
        },
        getExtensionManifest(name) {
          return manifests[name] || manifests['third-party/' + name] || null;
        },
      };
    },
  };
  // Even if SillyTavern fetched manifest.json for a disabled extension (e.g. Burnt-chicken-wings),
  // disabledExtensions must still classify it as disabled.
  Object.defineProperty(window, 'performance', {
    configurable: true,
    value: {
      getEntriesByType(type) {
        if (type === 'resource') {
          return [
            { name: 'https://tavern.test/scripts/extensions/third-party/Burnt-chicken-wings/manifest.json' },
            { name: 'https://tavern.test/scripts/extensions/third-party/ThemeInspector/index.js' },
          ];
        }
        return [];
      },
    },
  });
  window.fetch = async url => {
    assert.equal(url, '/api/extensions/discover');
    return {
      ok: true,
      async json() {
        return [
          { name: 'caption', type: 'system' },
          { name: 'third-party/ThemeInspector', type: 'local' },
          { name: 'third-party/Burnt-chicken-wings', type: 'local' },
          { name: 'third-party/LittleWhiteBox', type: 'local' },
        ];
      },
    };
  };

  const service = createEngineDiagnosticsService({
    hostWindow: window,
    hostDocument: window.document,
    getCoreVersion: () => '0.3.526',
    getCoreStatus: () => [],
  });
  const asyncReport = await service.collectReportAsync();
  assert.equal(asyncReport.extensions.status, 'detected');
  assert.equal(asyncReport.extensions.enabledCount, 1);
  assert.equal(asyncReport.extensions.disabledCount, 2);
  assert.equal(asyncReport.extensions.totalCount, 3);
  assert.equal(asyncReport.extensions.builtInSystemCount, 1);
  assert.equal(asyncReport.extensions.staleDisabledCount, 1);
  assert.deepEqual(asyncReport.extensions.staleDisabledEntries, ['Already-Uninstalled-Legacy-Ext']);
  assert.deepEqual(asyncReport.extensions.enabled, ['Freesia 诊断侠 (ThemeInspector) v0.9.9-forensics.4']);
  assert.deepEqual(asyncReport.extensions.disabled.slice().sort(), [
    'LittleWhiteBox v3.2.9',
    '焦香鸡翅 (Burnt-chicken-wings) v3.0.9',
  ]);

  service.destroy();
  dom.window.close();
});
