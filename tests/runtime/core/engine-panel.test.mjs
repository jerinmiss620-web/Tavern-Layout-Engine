import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createSurfaceCoordinator } from '../../../runtime/core/index.js';
import { createUINavigationRegistry } from '../../../runtime/core/ui-registries.js';
import { createEnginePanelUI } from '../../../runtime/core/engine-panel.js';
import { createQuickUIService } from '../../../runtime/core/quick-ui.js';
import { createEngineDiagnosticsService } from '../../../runtime/core/engine-diagnostics.js';

function makeRouter() {
  const routes = new Map();
  return {
    register(id, handler) {
      if (routes.has(id)) throw new Error('duplicate route');
      routes.set(id, handler);
      return () => routes.delete(id);
    },
    dispatch(id, payload) {
      const handler = routes.get(id);
      if (!handler) throw new Error('missing route: ' + id);
      return handler(payload);
    },
    list() { return [...routes.keys()]; },
  };
}

test('Core Engine Hub registers a dedicated navigation entry, opens exclusively, refreshes and tears down', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  const tavernDrawerStyle = window.document.createElement('style');
  tavernDrawerStyle.textContent = `
    .drawer-content { transition: transform 240ms ease !important; transform: translateX(-100%) !important; }
    .drawer-content.openDrawer { transform: translateX(0) !important; animation: tavern-drawer-slide 240ms ease both !important; }
    @keyframes tavern-drawer-slide { from { transform: translateX(-100%); } to { transform: translateX(0); } }
  `;
  window.document.head.appendChild(tavernDrawerStyle);
  const router = makeRouter();
  const navigation = createUINavigationRegistry(router);
  const surfaces = createSurfaceCoordinator({ document: window.document });
  const navigationSurface = window.document.createElement('nav');
  navigationSurface.id = 'test-navigation-surface';
  navigationSurface.setAttribute('aria-hidden', 'false');
  navigationSurface.style.setProperty('display', 'grid', 'important');
  navigationSurface.style.setProperty('pointer-events', 'auto');
  navigationSurface.style.setProperty('visibility', 'visible');
  const navigationAction = window.document.createElement('button');
  navigationAction.textContent = 'navigation';
  navigationSurface.appendChild(navigationAction);
  const informationSurface = window.document.createElement('aside');
  informationSurface.id = 'test-information-surface';
  const informationAction = window.document.createElement('button');
  informationAction.textContent = 'information';
  informationSurface.appendChild(informationAction);
  const quickSwitchSurface = window.document.createElement('div');
  quickSwitchSurface.id = 'test-quick-switch-surface';
  const quickSwitchAction = window.document.createElement('button');
  quickSwitchAction.textContent = 'quick switch';
  quickSwitchSurface.appendChild(quickSwitchAction);
  const organizerSurface = window.document.createElement('main');
  organizerSurface.id = 'test-organizer-surface';
  window.document.body.append(navigationSurface, informationSurface, quickSwitchSurface, organizerSurface);
  let suspendedSurfaceClicks = 0;
  for (const target of [navigationAction, informationAction, quickSwitchAction]) {
    target.addEventListener('click', () => { suspendedSurfaceClicks += 1; });
  }
  surfaces.register('navigation', navigationSurface);
  surfaces.register('information-station', informationSurface);
  surfaces.register('quick-switch', quickSwitchSurface);
  surfaces.register('organizer', organizerSurface);
  const uiRoot = {
    mountToBody(element) {
      window.document.body.appendChild(element);
      return () => element.remove();
    },
  };
  let updateCalls = 0;
  let stopTestCalls = 0;
  let engine = null;
  window.__TLE_REMOTE_LOADER_TEST_V1__ = {
    async stopRuntime() {
      stopTestCalls++;
      engine?.destroy();
      return { ok: true, message: 'Test Core 已停止，酒馆原始布局已恢复。' };
    },
  };
  const updateManagementCalls = [];
  let coreUpdateAvailable = true;
  const updateManagement = {
    getStatus() {
      return {
        channel: 'test',
        coreVersion: '0.3.396',
        remoteCoreVersion: coreUpdateAvailable ? '0.3.397' : null,
        updateAvailable: coreUpdateAvailable,
        loaderLabel: 'Test Loader v0.3.11',
        bootstrapLabel: 'Bootstrap v1.0.6（固定）',
        autoUpdateSupported: false,
        autoUpdateEnabled: null,
        autoRestoreAuthorized: true,
        hasLastKnownGood: true,
        hasPrevious: true,
        busy: false,
        canCheckCore: true,
        canInstallCore: coreUpdateAvailable,
        canAdoptCurrent: false,
        canRollback: true,
        canCheckLoader: false,
        canInstallLoader: false,
        coreCheckLabel: '检查／安装 Test Core',
        coreInstallLabel: '安装 Test Core v0.3.397',
        policyText: 'Test Loader 需要手动确认；Bootstrap 1.0.6 固定。',
        statusText: 'Test Loader v0.3.11 · Test 通道 · Core v0.3.396',
      };
    },
    async checkCoreUpdate() {
      updateManagementCalls.push('check-core');
      return { ok: true, message: 'Test Core 更新检查完成。' };
    },
    async installCoreUpdate() {
      updateManagementCalls.push('install-core');
      coreUpdateAvailable = false;
      return { ok: true, message: 'Test Core 更新已交由 Loader 执行。' };
    },
    async rollback() {
      updateManagementCalls.push('rollback');
      return { ok: true, message: '已请求恢复上一版本。' };
    },
    setAutoUpdateEnabled() {
      updateManagementCalls.push('auto-update');
      return { ok: false, message: 'Test Loader 不支持静默自动安装。' };
    },
  };
  let chatToolsEnabled = true, quickActionsEnabled = true;
  let maskEnabled = false, fadeEnabled = false, fadePaddingEnabled = true, scrollEnabled = true;
  let pcHamburgerEnabled = false, globalSearchEnabled = true, edgeSwipeEnabled = false, railWidth = 220;
  let chatShortcutDestination = 'chat';
  let galleryHomeEnabled = true;
  const workspaceStatus = { presetApplied: true, characterApplied: false, desktop: true };
  let foldEnabled = false;
  const foldOptions = {
    'user-theme-toggles': false,
    'user-character': false,
    'user-misc': false,
    'user-chat': false,
    'preset-model-settings': false,
  };
  const nativeFolds = {
    getStatus() { return { enabled: foldEnabled, options: { ...foldOptions } }; },
    setEnabled(value) { foldEnabled = Boolean(value); return true; },
    setOption(key, value) {
      if (!Object.prototype.hasOwnProperty.call(foldOptions, key)) return false;
      foldOptions[key] = Boolean(value);
      return true;
    },
  };
  let informationAvailable = true;
  const optionalStates = {
    'theme-wallpaper': { mode: 'uninstalled', message: '未安装 · 只有点击安装才会下载脚本源码' },
    'freesia-override': { mode: 'disabled', message: '已安装但未启用' },
  };
  const optionalActions = [];
  const optionalScripts = {
    getStatus() { return { busy: false, packages: structuredClone(optionalStates) }; },
    async refresh() { return this.getStatus(); },
    async perform(key, action) {
      optionalActions.push([key, action]);
      if (action === 'install' || action === 'enable') optionalStates[key] = { mode: 'enabled', message: '已安装并启用' };
      else if (action === 'disable') optionalStates[key] = { mode: 'disabled', message: '已安装但未启用' };
      else if (action === 'remove') optionalStates[key] = { mode: 'uninstalled', message: '未安装' };
      return { ok: true, message: '模拟操作成功' };
    },
  };
  const compatibilitySettings = {
    layerRepair: false,
    navigationRepair: false,
    navIconOpacity: 0.7,
    structureRepair: false,
    panelBackground: false,
    panelBackgroundMode: 'smart',
    panelBackgroundColor: '#282027',
    navTextEnabled: false,
    navTextColor: '#ffffff',
  };
  const compatibilityChanges = [];
  const hostCompatibility = {
    getStatus() { return { settings: { ...compatibilitySettings } }; },
    setSetting(key, value) {
      if (!Object.prototype.hasOwnProperty.call(compatibilitySettings, key)) return false;
      compatibilitySettings[key] = key === 'navIconOpacity' ? Number(value) : value;
      compatibilityChanges.push([key, compatibilitySettings[key]]);
      return true;
    },
  };
  let diagnosticsEnabled = false;
  let diagnosticErrors = [{ time: '2026-12-07T00:00:00.000Z', type: 'error', message: 'test failure', source: '/app.js', line: 2, column: 3 }];
  let diagnosticReports = 0;
  const diagnostics = {
    getStatus() { return { enabled: diagnosticsEnabled, errorCount: diagnosticErrors.length, errorLimit: 30 }; },
    setEnabled(value) { diagnosticsEnabled = Boolean(value); return true; },
    getErrors() { return diagnosticErrors.map(item => ({ ...item })); },
    clearErrors() { diagnosticErrors = []; return true; },
    collectReport() { diagnosticReports++; return { reportType: 'test-diagnostic', errors: diagnosticErrors }; },
  };
  let sampleActive = false;
  let corePauseState = 'running';
  let emergencyRestoreCalls = 0;
  const performanceSampler = {
    snapshot() { return { active: sampleActive, startedAt: sampleActive ? '2026-12-07T00:00:00.000Z' : null }; },
    start() { sampleActive = true; return { active: true, startedAt: '2026-12-07T00:00:00.000Z' }; },
    stop() { if (!sampleActive) return null; sampleActive = false; return { reportType: 'test-performance', attribution: { sources: [] } }; },
  };
  const informationSettings = {
    preset: { visible: true, quick: true, jump: true },
    api: { visible: true, quick: true, jump: true },
    reasoning: { visible: true, quick: true, jump: true },
    'world-info': { visible: true, quick: true, jump: true },
    theme: { visible: true, quick: true, jump: true },
    character: { visible: true, quick: true, jump: true },
    'character-world-book': { visible: true, quick: false, jump: true },
  };
  const moduleApis = {
    'information-station': {
      getSettings() { return structuredClone(informationSettings); },
      setProviderSetting(id, key, value) {
        if (!informationSettings[id] || (key === 'quick' && id === 'character-world-book')) return false;
        informationSettings[id][key] = value;
        return true;
      },
    },
    navigation: {
      setPcHamburgerEnabled(value) { pcHamburgerEnabled = value; },
      setGlobalSearchEnabled(value) { globalSearchEnabled = value; },
      setEdgeSwipeEnabled(value) { edgeSwipeEnabled = value; },
      setRailWidth(value) { railWidth = value; return value; },
      getStatus: () => ({ pcHamburgerEnabled, globalSearchEnabled, edgeSwipeEnabled, railWidth }),
    },
    'session.mask': { setEnabled(value) { maskEnabled = value; }, getStatus: () => ({ enabled: maskEnabled }) },
    'chat.fade': {
      setEnabled(value) { fadeEnabled = value; },
      setBottomPaddingEnabled(value) { fadePaddingEnabled = value; },
      getStatus: () => ({ enabled: fadeEnabled, bottomPaddingEnabled: fadePaddingEnabled }),
    },
    'chat.scroll-bottom': { setEnabled(value) { scrollEnabled = value; }, getStatus: () => ({ enabled: scrollEnabled }) },
    'gallery.home': { setEnabled(value) { galleryHomeEnabled = Boolean(value); return galleryHomeEnabled; } },
    'host.workspaces': { getStatus() { return { ...workspaceStatus }; } },
  };
  window.document.addEventListener('change', event => {
    const key = event.target?.dataset?.tleSetting;
    if (key === 'chat-fade-enabled') moduleApis['chat.fade'].setEnabled(event.target.checked);
    if (key === 'chat-fade-bottom-padding') moduleApis['chat.fade'].setBottomPaddingEnabled(event.target.checked);
    if (key === 'scroll-bottom-enabled') moduleApis['chat.scroll-bottom'].setEnabled(event.target.checked);
  });
  const engineSurfaces = {
    register: (...args) => surfaces.register(...args),
    acquireExclusive(...args) {
      assert.equal(engine?.element?.hidden, true,
        'Engine Hub must acquire its surface lease before the panel becomes visible');
      return surfaces.acquireExclusive(...args);
    },
  };
  const quickUI = createQuickUIService({ hostWindow: window, hostDocument: window.document });
  engine = createEnginePanelUI({
    hostWindow: window,
    hostDocument: window.document,
    uiRoot,
    surfaces: engineSurfaces,
    router,
    navigation,
    getCoreVersion: () => '0.3.406',
    getApiVersion: () => 3,
    getModuleStatus: () => [
      { id: 'navigation', version: '1.0.12', status: 'active', enabled: true },
      { id: 'organizer', version: '1.0.11', status: 'active', enabled: true },
      { id: 'gallery.home', version: '1.0.0', status: 'active', enabled: true },
      { id: 'host.workspaces', version: '1.0.2', status: 'active', enabled: true },
      { id: 'session-companion', version: '1.0.1', status: 'active', enabled: true },
    ],
    async updatePackages() { updateCalls++; return { failed: [] }; },
    quickUI,
    nativeFolds,
    optionalScripts,
    hostCompatibility,
    diagnostics,
    performanceSampler,
    updateManagement,
    getCoreState: () => ({ state: corePauseState, paused: corePauseState === 'paused', destroyed: false }),
    async pauseCore() { corePauseState = 'paused'; return true; },
    async resumeCore() { corePauseState = 'running'; return true; },
    async emergencyRestore() { emergencyRestoreCalls += 1; return true; },
    chatTools: {
      setEnabled(value) { chatToolsEnabled = value; },
      setQuickActionsEnabled(value) { quickActionsEnabled = value; },
      setChatShortcutDestination(value) { chatShortcutDestination = value; return value; },
      getStatus() { return { chatShortcutDestination }; },
    },
    getModuleAPI(id) {
      if (id === 'information-station' && !informationAvailable) return null;
      return moduleApis[id] || null;
    },
  });

  assert.deepEqual(router.list(), ['engine-hub'], 'Engine Hub registers its dedicated Core route');
  const item = navigation.list().find(entry => entry.id === 'engine-hub');
  assert.ok(item);
  assert.equal(item.label, 'TLE 控制中心');
  assert.equal(item.order, 5);
  assert.equal(item.placement, 'after-info');
  assert.equal(item.icon, 'tle-engine-mark');
  assert.equal(engine.element.hidden, true);
  assert.equal(engine.element.id, 'tle-control-panel');
  const stopTestButton = engine.element.querySelector('[data-tle-test-stop]');
  assert.ok(stopTestButton, 'Test Loader exposes an explicit stop-and-restore action');
  assert.equal(stopTestButton.hidden, false);
  const engineStyle = window.document.getElementById('tle-v3-engine-panel-style')?.textContent || '';
  assert.equal(window.getComputedStyle(stopTestButton).whiteSpace, 'nowrap',
    'the actual Engine Hub controls inherit the shared button-text no-wrap rule');
  const futurePanel = window.document.createElement('section');
  futurePanel.id = 'tle-future-panel';
  futurePanel.className = 'drawer-content openDrawer';
  const futurePanelGroup = window.document.createElement('div');
  futurePanelGroup.style.display = 'flex';
  futurePanelGroup.style.flexWrap = 'wrap';
  const futurePanelButton = window.document.createElement('button');
  futurePanelButton.className = 'menu_button';
  futurePanelGroup.appendChild(futurePanelButton);
  futurePanel.appendChild(futurePanelGroup);
  window.document.body.appendChild(futurePanel);
  assert.equal(window.getComputedStyle(futurePanelButton).whiteSpace, 'nowrap',
    'any TLE-owned Drawer, modal or tool-panel ID must inherit the shared button-text no-wrap rule');
  assert.equal(window.getComputedStyle(futurePanelGroup).flexWrap, 'wrap',
    'the button text rule must not change its parent Flex wrapping');
  const futureDrawerStyle = window.getComputedStyle(futurePanel);
  assert.equal(futureDrawerStyle.getPropertyValue('transition'), 'none',
    'an arbitrary TLE drawer must override the host transition while open');
  assert.equal(futureDrawerStyle.getPropertyValue('transform'), 'none',
    'an arbitrary TLE drawer must override the host slide transform while open');
  futurePanel.classList.remove('openDrawer');
  const closedFutureDrawerStyle = window.getComputedStyle(futurePanel);
  assert.equal(closedFutureDrawerStyle.getPropertyValue('transition'), 'none',
    'an arbitrary TLE drawer must override the host transition while closed');
  assert.equal(closedFutureDrawerStyle.getPropertyValue('transform'), 'none',
    'an arbitrary TLE drawer must remain at its final position while closed');

  const noWrapPanelIds = [
    'tle-organizer-panel',
    'tle-global-search-panel',
    'tle-chat-tools-panel',
    'tle-v3-global-search',
    'tle-mobile-debugger',
  ];
  const noWrapRoots = [];
  for (const id of noWrapPanelIds) {
    const root = window.document.createElement('section');
    root.id = id;
    const button = window.document.createElement('button');
    button.className = 'menu_button';
    root.appendChild(button);
    window.document.body.appendChild(root);
    noWrapRoots.push(root);
    assert.equal(window.getComputedStyle(button).whiteSpace, 'nowrap',
      id + ' must inherit the shared button-text no-wrap rule');
  }
  const infoStation = window.document.createElement('aside');
  infoStation.className = 'tle-sidebar-info';
  const infoStationButton = window.document.createElement('button');
  infoStationButton.className = 'menu_button';
  infoStation.appendChild(infoStationButton);
  window.document.body.appendChild(infoStation);
  noWrapRoots.push(infoStation);
  assert.equal(window.getComputedStyle(infoStationButton).whiteSpace, 'nowrap',
    'Information Station buttons must inherit the shared button-text no-wrap rule');

  const quickPanel = window.document.createElement('section');
  quickPanel.dataset.tleQuickPanel = 'test';
  const quickPanelButton = window.document.createElement('button');
  quickPanelButton.className = 'menu_button';
  quickPanel.appendChild(quickPanelButton);
  window.document.body.appendChild(quickPanel);
  assert.equal(window.getComputedStyle(quickPanelButton).whiteSpace, 'nowrap',
    'Quick Picker buttons must inherit the shared button-text no-wrap rule');

  for (const id of [
    'tle-mobile-hamburger',
    'tle-navigation-dock-toggle',
    'tle-chat-shortcut',
    'tle-chat-tools-toggle',
    'tle-scroll-bottom',
    'tle-diagnostic-float',
  ]) {
    const button = window.document.createElement('button');
    button.id = id;
    button.className = 'menu_button';
    window.document.body.appendChild(button);
    noWrapRoots.push(button);
    assert.equal(window.getComputedStyle(button).whiteSpace, 'nowrap',
      id + ' must keep its TLE-owned button label on one line');
  }
  const hostButton = window.document.createElement('button');
  hostButton.className = 'menu_button';
  window.document.body.appendChild(hostButton);
  assert.notEqual(window.getComputedStyle(hostButton).whiteSpace, 'nowrap',
    'the shared rule must not leak into unrelated native Tavern panels');

  futurePanel.remove();
  for (const root of noWrapRoots) root.remove();
  quickPanel.remove();
  hostButton.remove();
  assert.equal(engine.element.parentElement, window.document.body,
    'Engine Hub must remain a direct body child so Tavern native drawer styles and dismissal rules apply');
  for (const rule of [
    'position: absolute !important;',
    'width: min(420px, calc(100vw - var(--tle-panel-left) - 12px)) !important;',
    'height: calc(100dvh - var(--tle-panel-top) - var(--tle-panel-bottom)) !important;',
    'padding: 14px !important;',
    'z-index: 3006 !important;',
    '#tle-control-panel.openDrawer:not([hidden]) { display: flex !important; }',
  ]) assert.ok(engineStyle.includes(rule), 'Stable-compatible drawer rule is missing: ' + rule);
  const drawerMotionRuleStart = engineStyle.indexOf("[id^='tle-'].drawer-content {");
  assert.ok(drawerMotionRuleStart >= 0, 'all TLE-owned drawer roots share one motion contract');
  const drawerMotionRuleEnd = engineStyle.indexOf('}', drawerMotionRuleStart);
  const drawerMotionRule = engineStyle.slice(drawerMotionRuleStart, drawerMotionRuleEnd + 1);
  assert.ok(drawerMotionRule.includes('transition: none !important;'),
    'TLE drawers must not inherit Tavern native transitions in either state');
  assert.ok(drawerMotionRule.includes('transform: none !important;'),
    'TLE drawers must remain at their final position instead of using Tavern slide transforms');
  assert.ok(drawerMotionRule.includes('translate: none !important;'),
    'TLE drawers must not inherit Tavern individual translate transforms');
  assert.ok(engineStyle.includes('@keyframes tle-drawer-surface-enter'),
    'the shared TLE drawer feedback may animate opacity only');
  assert.match(engineStyle, /@keyframes tle-drawer-surface-enter\s*\{\s*from\s*\{\s*opacity:\s*0;\s*\}\s*to\s*\{\s*opacity:\s*1;\s*\}\s*\}/,
    'the shared TLE drawer entrance must not animate position');
  assert.ok(engineStyle.includes("[id^='tle-'].drawer-content.openDrawer"),
    'every present and future TLE drawer receives the open-state motion rule');
  assert.ok(engineStyle.includes('@media (prefers-reduced-motion: reduce)'),
    'the shared TLE drawer feedback respects reduced-motion preferences');
  const menuButtonSelectors = [
    "[id^='tle-'] .menu_button",
    '[data-tle-quick-panel] .menu_button',
    '.tle-sidebar-info .menu_button',
    '#tle-mobile-hamburger.menu_button',
    '#tle-navigation-dock-toggle.menu_button',
    '#tle-chat-shortcut.menu_button',
    '#tle-chat-tools-toggle.menu_button',
    '#tle-scroll-bottom.menu_button',
    '#tle-diagnostic-float.menu_button',
  ];
  for (const selector of menuButtonSelectors) {
    assert.ok(engineStyle.includes(selector), 'menu-button text rule is present for ' + selector);
  }
  const menuButtonRuleStart = engineStyle.indexOf('/* All TLE-owned panel roots use the tle-* ID namespace.');
  const menuButtonRuleEnd = engineStyle.indexOf('/* Hide in place:', menuButtonRuleStart);
  assert.ok(menuButtonRuleStart >= 0 && menuButtonRuleEnd > menuButtonRuleStart,
    'TLE-owned menu-button text rules must remain a separately scoped CSS rule.');
  const menuButtonRule = engineStyle.slice(menuButtonRuleStart, menuButtonRuleEnd);
  assert.ok(menuButtonRule.includes('white-space: nowrap;'),
    'TLE-owned menu-button labels must remain on one line.');
  assert.equal(menuButtonRule.includes('flex-wrap:'), false,
    'The no-wrap contract must not change parent flex wrapping.');
  assert.equal(menuButtonRule.includes('flex-flow:'), false,
    'The no-wrap contract must not change parent flex flow.');
  assert.doesNotMatch(engineStyle, /flex-flow:\s*row nowrap\s*!important;/,
    'menu-button text wrapping must not alter parent flex-row layout');
  assert.doesNotMatch(engineStyle, /flex-wrap:\s*nowrap\s*!important;/,
    'menu-button text wrapping must not force parent flex containers onto one row');
  assert.ok(engine.element.querySelector('.tle-update-content'), 'Stable update-content styling is attached to the Core v3 update grid');
  assert.ok(engine.element.querySelector('.tle-optional-card'), 'Stable optional-package card styling is attached to the Core v3 cards');
  assert.ok(engineStyle.includes('.tle-v3-engine-panel-module {'), 'Core v3 module cards retain their dedicated layout styling');
  assert.ok(engine.element.querySelector('.tle-update-summary'), 'Stable update summary is restored in the disclosure header');
  assert.ok(engine.element.querySelector('.tle-update-alert'), 'Stable update availability badge is restored');
  assert.ok(engine.element.querySelector('.inline-drawer-icon'), 'Stable inline-drawer disclosure icon is restored');
  assert.equal(engine.element.querySelectorAll('details').length, 0,
    'Engine Hub disclosures use the Stable 0.3.369 native inline-drawer DOM, not a custom details card');
  const updateDrawer = engine.element.querySelector('.tle-v3-engine-panel-update-details');
  assert.ok(updateDrawer?.querySelector(':scope > .inline-drawer-toggle'), 'the update section uses the native inline-drawer heading');
  const updateDrawerContent = updateDrawer.querySelector(':scope > .inline-drawer-content');
  assert.equal(updateDrawerContent.style.display, 'none', 'the update drawer starts collapsed like Stable 0.3.369');
  const expectedEngineSections = [
    ['updates', false],
    ['module-versions', false],
    ['chat', true],
    ['information', false],
    ['fold', false],
    ['optional', false],
    ['diagnostics', false],
  ];
  for (const [section, expanded] of expectedEngineSections) {
    const drawer = engine.element.querySelector('[data-tle-engine-section="' + section + '"]');
    assert.ok(drawer, 'Stable Engine Hub disclosure exists: ' + section);
    const toggle = drawer.querySelector(':scope > .inline-drawer-toggle');
    const content = drawer.querySelector(':scope > .inline-drawer-content');
    assert.equal(toggle?.getAttribute('aria-expanded'), String(expanded),
      'Stable Engine Hub initial disclosure state: ' + section);
    assert.equal(content?.style.display, expanded ? 'block' : 'none',
      'Stable Engine Hub initial disclosure content state: ' + section);
    const icon = toggle?.querySelector('.inline-drawer-icon');
    assert.equal(icon?.classList.contains('fa-circle-chevron-up'), expanded,
      'Stable Engine Hub disclosure uses the matching up/down icon: ' + section);
    assert.equal(icon?.classList.contains('fa-circle-chevron-down'), !expanded,
      'Stable Engine Hub disclosure icon direction is correct: ' + section);
  }
  const moduleVersionDrawer = engine.element.querySelector('[data-tle-engine-section="module-versions"]');
  assert.ok(moduleVersionDrawer?.closest('.tle-update-content'),
    'module internal versions remain nested in the collapsed version-and-update drawer');

  updateDrawer.querySelector(':scope > .inline-drawer-toggle').click();
  assert.equal(updateDrawerContent.style.display, 'block', 'the native update drawer opens in place');
  assert.equal(updateDrawer.querySelector(':scope > .inline-drawer-toggle').getAttribute('aria-expanded'), 'true');
  updateDrawer.querySelector(':scope > .inline-drawer-toggle').dispatchEvent(
    new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
  );
  assert.equal(updateDrawerContent.style.display, 'none', 'the native update drawer supports keyboard collapse');
  assert.ok(engine.element.querySelector('.tle-module-health')?.closest('.tle-update-content'),
    'module internal versions remain nested inside the version-and-update drawer');
  assert.ok(engine.element.querySelector('[data-tle-module-health-summary]'),
    'the module version disclosure retains the Stable summary marker');
  assert.ok(engine.element.querySelector('[data-tle-host-window-status]')?.closest('.tle-v3-engine-panel-diagnostics-details'),
    'host environment status remains inside the Engine Diagnostics drawer');
  const coreStatus = engine.element.querySelector('[data-tle-status]');
  assert.ok(coreStatus?.closest('.tle-row')?.textContent.includes('引擎状态'),
    'the Engine Status row retains the Stable status marker and placement');
  assert.match(coreStatus.parentElement.nextElementSibling.textContent, /紧急恢复只卸载当前页面 Core/);
  const coreSafetyButton = engine.element.querySelector('[data-tle-diagnostics-action="pause-core"]');
  assert.ok(coreSafetyButton?.closest('.tle-section')?.querySelector('strong')?.textContent.includes('引擎状态'),
    'Core pause and restore controls remain in the Stable Engine Status section');
  assert.ok(engine.element.querySelector('footer.tle-author-credit'),
    'the Stable author-credit footer remains at the bottom of the control panel');
  assert.ok(engine.element.querySelectorAll('.menu_button').length >= 5, 'Tavern menu-button class is retained on Engine Hub controls');
  assert.ok(engine.element.querySelectorAll('.menu_button.tle-action').length >= 5, 'Engine Hub keeps its original TLE action styling class alongside menu_button');
  assert.ok(engineStyle.includes('[data-tle-quick-panel] .menu_button'), 'Quick UI panel markers receive the shared no-wrap contract');
  assert.equal(engineStyle.includes('${ID.'), false,
    'the Engine Hub stylesheet must not contain unresolved legacy ID placeholders');
  for (const id of ['preset', 'api', 'reasoning', 'world-info', 'theme', 'character', 'character-world-book']) {
    const row = engine.element.querySelector('[data-tle-info-setting="' + id + '"]');
    assert.ok(row, 'information setting row restored: ' + id);
    for (const key of ['visible', 'quick', 'jump']) {
      assert.ok(row.querySelector('[data-tle-info-option="' + key + '"]'), 'information setting: ' + id + '/' + key);
    }
  }
  assert.equal(engine.element.querySelector('[data-tle-info-id="character-world-book"][data-tle-info-option="quick"]').disabled, true);

  engine.refresh();
  const recordPreviewToggle = engine.element.querySelector('[data-tle-setting="record-preview-enabled"]');
  assert.ok(recordPreviewToggle, 'Engine Hub restores the Record Preview enable toggle');
  assert.equal(recordPreviewToggle.checked, true);
  assert.equal(recordPreviewToggle.disabled, false);
  recordPreviewToggle.checked = false;
  recordPreviewToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(galleryHomeEnabled, false);
  assert.equal(window.localStorage.getItem('tle.home.recordPreview.enabled'), 'false');
  recordPreviewToggle.checked = true;
  recordPreviewToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(galleryHomeEnabled, true);
  assert.equal(window.localStorage.getItem('tle.home.recordPreview.enabled'), 'true');

  const companionSave = engine.element.querySelector('[data-tle-companion-open="new"]');
  const companionManage = engine.element.querySelector('[data-tle-companion-open="manage"]');
  assert.ok(companionSave && companionManage, 'Engine Hub restores the Companion save/manage shortcuts');

  const presetLayoutStatus = engine.element.querySelector('[data-tle-layout-preset-status]');
  const characterLayoutStatus = engine.element.querySelector('[data-tle-layout-character-status]');
  assert.equal(presetLayoutStatus?.textContent, '已应用');
  assert.equal(characterLayoutStatus?.textContent, '等待角色面板');
  workspaceStatus.characterApplied = true;
  engine.refresh();
  assert.equal(characterLayoutStatus?.textContent, '已应用',
    'layout status refresh reflects the live Host Workspaces API');

  assert.equal(engine.element.querySelector('[data-tle-host-window-status]')?.textContent, '已连接');
  assert.equal(engine.element.querySelector('[data-tle-host-document-status]')?.textContent, '已连接');
  assert.ok([...engine.element.querySelectorAll('.tle-v3-engine-panel-module')].some(row => row.textContent.includes('session-companion') && row.textContent.includes('1.0.1')),
    'Runtime feature package versions remain available in the module health list');

  window.confirm = () => true;
  engine.refresh();
  const pauseCoreButton = engine.element.querySelector('[data-tle-diagnostics-action="pause-core"]');
  const resumeCoreButton = engine.element.querySelector('[data-tle-diagnostics-action="resume-core"]');
  const emergencyRestoreButton = engine.element.querySelector('[data-tle-diagnostics-action="emergency-restore"]');
  assert.ok(pauseCoreButton && resumeCoreButton && emergencyRestoreButton, 'Engine Diagnostics exposes Core safety controls');
  assert.equal(pauseCoreButton.disabled, false);
  assert.equal(resumeCoreButton.disabled, true);
  pauseCoreButton.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(corePauseState, 'paused');
  assert.equal(resumeCoreButton.disabled, false);
  resumeCoreButton.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(corePauseState, 'running');
  assert.equal(pauseCoreButton.disabled, false);
  window.confirm = () => false;
  emergencyRestoreButton.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(emergencyRestoreCalls, 0, 'emergency restore must not run when the user cancels confirmation');
  window.confirm = () => true;
  emergencyRestoreButton.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(emergencyRestoreCalls, 1, 'emergency restore action is wired only after confirmation');

  const updateSection = engine.element.querySelector('[data-tle-update-section]');
  const autoUpdateToggle = engine.element.querySelector('[data-tle-update-auto]');
  const checkCoreUpdate = engine.element.querySelector('[data-tle-update-action="check-core"]');
  const installCoreUpdate = engine.element.querySelector('[data-tle-update-action="install-core"]');
  const rollbackUpdate = engine.element.querySelector('[data-tle-update-action="rollback"]');
  assert.ok(updateSection && autoUpdateToggle && checkCoreUpdate && installCoreUpdate && rollbackUpdate,
    'Engine Hub exposes Loader update, auto-update and rollback controls');
  assert.match(updateSection.textContent, /Test Loader v0\.3\.11/);
  assert.match(updateSection.textContent, /Bootstrap v1\.0\.6/);
  assert.equal(autoUpdateToggle.disabled, true, 'Test Loader must not expose unsupported silent auto-install');
  assert.equal(checkCoreUpdate.hidden, false);
  assert.equal(installCoreUpdate.hidden, false);
  assert.equal(rollbackUpdate.hidden, false);
  assert.equal(engine.element.querySelector('[data-tle-update-action="check-loader"]').hidden, true,
    'Test channel must not run Stable Loader self-update');
  assert.equal(engine.element.querySelector('[data-tle-update-action="install-loader"]').hidden, true,
    'Test channel must not install Stable Loader over the Test Loader');
  assert.equal(engine.element.querySelector('[data-tle-update-action="adopt-current"]').hidden, true);
  assert.deepEqual(updateManagementCalls, [], 'refreshing Engine Hub never checks or installs updates');

  checkCoreUpdate.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(updateManagementCalls, ['check-core']);
  installCoreUpdate.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(updateManagementCalls, ['check-core', 'install-core']);
  assert.equal(installCoreUpdate.hidden, true, 'installed Core candidate is no longer offered');
  rollbackUpdate.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(updateManagementCalls, ['check-core', 'install-core', 'rollback']);

  await engine.refreshOptionalScripts();
  const wallpaperCard = engine.element.querySelector('[data-tle-optional-card="theme-wallpaper"]');
  const overrideCard = engine.element.querySelector('[data-tle-optional-card="freesia-override"]');
  assert.ok(wallpaperCard.querySelector('[data-tle-optional-action="details"]'),
    'the original optional-package card exposes its More details action');
  assert.ok(wallpaperCard.querySelector('.tle-optional-card-header .tle-optional-heading-copy'));
  assert.ok(wallpaperCard.querySelector('.tle-optional-meta .tle-optional-version'));
  wallpaperCard.querySelector('[data-tle-optional-action="details"]').click();
  const optionalDetailsPanel = window.document.querySelector('#tle-quick-picker');
  assert.ok(optionalDetailsPanel, 'More opens the original Quick UI popup surface');
  const optionalDetails = optionalDetailsPanel.querySelector('.tle-optional-detail-content');
  assert.ok(optionalDetails);
  assert.match(optionalDetails.textContent, /主题壁纸绑定|主要功能|使用方法|注意事项/);
  optionalDetailsPanel.querySelector('.tle-quick-close')?.click();

  assert.ok(wallpaperCard, 'Engine Hub exposes Theme Wallpaper package controls');
  assert.ok(overrideCard, 'Engine Hub exposes Freesia Override package controls');
  assert.equal(wallpaperCard.querySelector('[data-tle-optional-action="install"]').hidden, false);
  assert.equal(wallpaperCard.querySelector('[data-tle-optional-action="enable"]').hidden, true);
  assert.equal(overrideCard.querySelector('[data-tle-optional-action="enable"]').hidden, false);
  assert.equal(overrideCard.querySelector('[data-tle-optional-action="disable"]').hidden, true);
  assert.equal(optionalActions.length, 0, 'refreshing Engine Hub never auto-installs optional scripts');
  wallpaperCard.querySelector('[data-tle-optional-action="install"]').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(optionalActions[0], ['theme-wallpaper', 'install']);
  assert.equal(wallpaperCard.querySelector('[data-tle-optional-action="disable"]').hidden, false);
  overrideCard.querySelector('[data-tle-optional-action="enable"]').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(optionalActions[1], ['freesia-override', 'enable']);

  const layerRepair = engine.element.querySelector('[data-tle-compat-setting="layerRepair"]');
  const navigationRepair = engine.element.querySelector('[data-tle-compat-setting="navigationRepair"]');
  const navOpacity = engine.element.querySelector('[data-tle-compat-setting="navIconOpacity"]');
  const structureRepair = engine.element.querySelector('[data-tle-compat-setting="structureRepair"]');
  const panelBackground = engine.element.querySelector('[data-tle-compat-setting="panelBackground"]');
  const backgroundMode = engine.element.querySelector('[data-tle-compat-setting="panelBackgroundMode"]');
  const backgroundColor = engine.element.querySelector('[data-tle-compat-setting="panelBackgroundColor"]');
  const navTextEnabled = engine.element.querySelector('[data-tle-compat-setting="navTextEnabled"]');
  const navTextColor = engine.element.querySelector('[data-tle-compat-setting="navTextColor"]');
  for (const control of [layerRepair, navigationRepair, navOpacity, structureRepair, panelBackground, backgroundMode, backgroundColor, navTextEnabled, navTextColor]) {
    assert.ok(control, 'Engine Hub exposes every Host Compatibility control');
  }
  assert.equal(layerRepair.checked, false);
  assert.equal(navigationRepair.checked, false);
  assert.equal(structureRepair.checked, false);
  assert.equal(navOpacity.disabled, true);
  layerRepair.checked = true;
  layerRepair.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(compatibilitySettings.layerRepair, true);
  navigationRepair.checked = true;
  navigationRepair.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(navOpacity.disabled, false);
  navOpacity.value = '0.85';
  navOpacity.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(compatibilitySettings.navIconOpacity, 0.85);
  panelBackground.checked = true;
  panelBackground.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(backgroundMode.disabled, false);
  backgroundMode.value = 'custom';
  backgroundMode.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(backgroundColor.disabled, false);
  backgroundColor.value = '#aabbcc';
  backgroundColor.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(compatibilitySettings.panelBackgroundColor, '#aabbcc');
  navTextEnabled.checked = true;
  navTextEnabled.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(navTextColor.disabled, false);
  navTextColor.value = '#123456';
  navTextColor.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(compatibilitySettings.navTextColor, '#123456');
  structureRepair.checked = true;
  structureRepair.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(compatibilitySettings.structureRepair, true);
  assert.ok(compatibilityChanges.some(([key]) => key === 'structureRepair'));

  const diagnosticToggle = engine.element.querySelector('[data-tle-diagnostic-enabled]');
  const diagnosticStatus = engine.element.querySelector('[data-tle-diagnostics-status]');
  const diagnosticOutput = engine.element.querySelector('[data-tle-diagnostics-output]');
  assert.ok(diagnosticToggle && diagnosticStatus && diagnosticOutput, 'Engine Hub exposes Engine Diagnostics controls');
  assert.equal(diagnosticToggle.checked, false);
  assert.match(engine.element.querySelector('[data-tle-diagnostics-errors]').textContent, /test failure/);
  diagnosticToggle.checked = true;
  diagnosticToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(diagnosticsEnabled, true);
  engine.element.querySelector('[data-tle-diagnostics-action="copy-diagnostic"]').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(diagnosticReports, 1);
  assert.match(diagnosticOutput.value, /test-diagnostic/);
  const debuggerDrawer = engine.element.querySelector('.tle-v3-engine-panel-diagnostics-debugger');
  assert.equal(debuggerDrawer.querySelector(':scope > .inline-drawer-content').style.display, 'block',
    'copy fallback exposes the report in the debugger textarea when Clipboard API is unavailable');
  assert.equal(debuggerDrawer.querySelector(':scope > .inline-drawer-toggle').getAttribute('aria-expanded'), 'true');
  engine.element.querySelector('[data-tle-diagnostics-action="start-performance-sample"]').click();
  assert.equal(sampleActive, true);
  assert.equal(engine.element.querySelector('[data-tle-diagnostics-action="stop-performance-sample"]').disabled, false);
  engine.element.querySelector('[data-tle-diagnostics-action="stop-performance-sample"]').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(sampleActive, false);
  assert.match(diagnosticOutput.value, /test-performance/);
  engine.element.querySelector('[data-tle-diagnostics-action="clear-diagnostic-errors"]').click();
  assert.equal(diagnosticErrors.length, 0);
  assert.match(diagnosticStatus.textContent, /错误记录已清空/);

  const informationHint = engine.element.querySelector('[data-tle-info-hint]');
  assert.match(informationHint.textContent, /每个项目独立控制/);
  informationAvailable = false;
  engine.refresh();
  assert.match(informationHint.textContent, /尚未就绪/);
  assert.equal(engine.element.querySelector('[data-tle-info-id="preset"][data-tle-info-option="visible"]').disabled, true);
  informationAvailable = true;
  engine.refresh();
  assert.equal(engine.element.querySelector('[data-tle-info-id="preset"][data-tle-info-option="visible"]').disabled, false);
  const presetVisible = engine.element.querySelector('[data-tle-info-id="preset"][data-tle-info-option="visible"]');
  presetVisible.checked = false;
  presetVisible.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(informationSettings.preset.visible, false);
  const presetQuick = engine.element.querySelector('[data-tle-info-id="preset"][data-tle-info-option="quick"]');
  assert.equal(presetQuick.disabled, false, 'quick-switch preference remains independently configurable while the provider is hidden');
  presetQuick.checked = false;
  presetQuick.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(informationSettings.preset.quick, false);
  const presetJump = engine.element.querySelector('[data-tle-info-id="preset"][data-tle-info-option="jump"]');
  assert.equal(presetJump.disabled, false, 'jump preference remains independently configurable while the provider is hidden');
  presetJump.checked = false;
  presetJump.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(informationSettings.preset.jump, false);
  presetVisible.checked = true;
  presetVisible.dispatchEvent(new window.Event('change', { bubbles: true }));

  for (const key of ['pc-hamburger', 'global-search', 'nav-edge-swipe', 'nav-width',
    'chat-shortcut-destination', 'chat-tools-enabled', 'mask-hero-enabled', 'chat-quick-actions-enabled',
    'scroll-bottom-enabled', 'chat-fade-enabled', 'chat-fade-bottom-padding']) {
    assert.ok(engine.element.querySelector('[data-tle-setting="' + key + '"]'), 'legacy control restored: ' + key);
  }
  const pcHamburgerToggle = engine.element.querySelector('[data-tle-setting="pc-hamburger"]');
  pcHamburgerToggle.checked = true;
  pcHamburgerToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(pcHamburgerEnabled, true);
  const globalSearchToggle = engine.element.querySelector('[data-tle-setting="global-search"]');
  globalSearchToggle.checked = false;
  globalSearchToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(globalSearchEnabled, false);
  const edgeSwipeToggle = engine.element.querySelector('[data-tle-setting="nav-edge-swipe"]');
  edgeSwipeToggle.checked = true;
  edgeSwipeToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(edgeSwipeEnabled, true);
  const navWidth = engine.element.querySelector('[data-tle-setting="nav-width"]');
  const widthMode = engine.element.querySelector('[data-tle-engine-navigation-mode]');
  widthMode.value = 'labels';
  widthMode.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(navWidth.disabled, false);
  navWidth.value = '300';
  navWidth.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(railWidth, 300);
  assert.equal(engine.element.querySelector('output').textContent, '300px');
  widthMode.value = 'icons';
  widthMode.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(navWidth.disabled, true);
  const foldMaster = engine.element.querySelector('[data-tle-fold-master]');
  assert.ok(foldMaster, 'Engine Hub exposes the Fold Hero master setting');
  assert.equal(foldMaster.checked, false);
  const foldOptionKeys = ['user-theme-toggles', 'user-character', 'user-misc', 'user-chat', 'preset-model-settings'];
  for (const key of foldOptionKeys) {
    const input = engine.element.querySelector('[data-tle-fold-option="' + key + '"]');
    assert.ok(input, 'Engine Hub exposes the independent fold option: ' + key);
    assert.equal(input.disabled, true, 'per-area settings remain disabled until Fold Hero is enabled');
  }
  foldMaster.checked = true;
  foldMaster.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(foldEnabled, true);
  const themeFold = engine.element.querySelector('[data-tle-fold-option="user-theme-toggles"]');
  assert.equal(themeFold.disabled, false);
  themeFold.checked = true;
  themeFold.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(foldOptions['user-theme-toggles'], true);
  foldMaster.checked = false;
  foldMaster.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(foldEnabled, false);
  assert.equal(themeFold.checked, true, 'disabling the master retains each independent area preference');
  assert.equal(themeFold.disabled, true);

  const shortcutDestination = engine.element.querySelector('[data-tle-setting="chat-shortcut-destination"]');
  assert.equal(shortcutDestination.value, 'chat');
  shortcutDestination.value = 'welcome';
  shortcutDestination.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(chatShortcutDestination, 'welcome');
  assert.match(engine.element.querySelector('.tle-v3-engine-panel-status').textContent, /欢迎界面/);
  shortcutDestination.value = 'chat';
  shortcutDestination.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(chatShortcutDestination, 'chat');

  const chatToolsToggle = engine.element.querySelector('[data-tle-setting="chat-tools-enabled"]');
  chatToolsToggle.checked = false;
  chatToolsToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(chatToolsEnabled, false);
  assert.equal(maskEnabled, false);
  chatToolsToggle.checked = true;
  chatToolsToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  const quickToggle = engine.element.querySelector('[data-tle-setting="chat-quick-actions-enabled"]');
  quickToggle.checked = false;
  quickToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(quickActionsEnabled, false);
  const maskToggle = engine.element.querySelector('[data-tle-setting="mask-hero-enabled"]');
  maskToggle.checked = true;
  maskToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(maskEnabled, true);
  const fadeToggle = engine.element.querySelector('[data-tle-setting="chat-fade-enabled"]');
  fadeToggle.checked = true;
  fadeToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(fadeEnabled, true);
  const fadePaddingToggle = engine.element.querySelector('[data-tle-setting="chat-fade-bottom-padding"]');
  fadePaddingToggle.checked = false;
  fadePaddingToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(fadePaddingEnabled, false);
  const scrollToggle = engine.element.querySelector('[data-tle-setting="scroll-bottom-enabled"]');
  scrollToggle.checked = false;
  scrollToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(scrollEnabled, false);
  const navigationMode = engine.element.querySelector('[data-tle-engine-navigation-mode]');
  assert.ok(navigationMode);
  assert.equal(navigationMode.value, 'icons');
  navigationMode.value = 'info';
  navigationMode.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(navigation.getMode(), 'info');
  assert.equal(engine.element.querySelector('.tle-v3-engine-panel-status').textContent, '导航显示模式已更新。');
  navigationMode.value = 'icons';
  navigationMode.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(navigation.getMode(), 'icons');

  const organizerLease = surfaces.acquireExclusive('organizer');
  assert.equal(engine.open(), false, 'Engine Hub must not steal an active Organizer exclusive surface');
  assert.equal(engine.element.hidden, true);
  assert.equal(surfaces.getState().ownerId, 'organizer');
  organizerLease.release();

  navigation.activate('engine-hub');
  assert.equal(engine.element.hidden, false);
  assert.equal(surfaces.getState().ownerId, 'engine-hub');
  assert.equal(window.getComputedStyle(engine.element).display, 'flex', 'Engine Hub stylesheet is attached and active when opened');
  assert.equal(window.getComputedStyle(engine.element).flexDirection, 'column', 'Engine Hub retains its vertical panel layout');
  assert.deepEqual(surfaces.getState().suspended, ['quick-switch', 'organizer']);
  assert.equal(navigationSurface.hidden, false, 'the original navigation rail remains visible beside the drawer');
  assert.equal(navigationSurface.hasAttribute('inert'), false);
  assert.equal(informationSurface.hidden, false, 'Information Station remains visible beside the drawer');
  assert.equal(informationSurface.hasAttribute('inert'), false);
  for (const surface of [quickSwitchSurface, organizerSurface]) {
    assert.equal(surface.hidden, true, 'competing overlays are suspended while Engine Hub is open');
    assert.equal(surface.hasAttribute('inert'), true);
  }
  for (const target of [navigationAction, informationAction, quickSwitchAction]) {
    target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  }
  assert.equal(suspendedSurfaceClicks, 2, 'Navigation and Information Station remain actionable; only Quick Switch is blocked');
  assert.match(engine.element.textContent, /0\.3\.396/);
  assert.match(engine.element.textContent, /navigation/);
  assert.match(engine.element.textContent, /organizer/);

  // Simulate Tavern closing the drawer by mutating native drawer attributes, not by calling Core.close().
  engine.element.classList.remove('openDrawer');
  engine.element.classList.add('closedDrawer');
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(engine.element.hidden, true, 'host-driven class closure is normalized to a closed Engine Hub');
  assert.equal(surfaces.getState().ownerId, null, 'host-driven class closure releases the Engine Hub surface lease');
  navigation.activate('engine-hub');
  assert.equal(engine.element.hidden, false, 'Engine Hub reopens after a host-driven class closure');
  assert.equal(surfaces.getState().ownerId, 'engine-hub');

  // A host can also close a drawer with inline display:none; reopening must clear that stale style.
  engine.element.style.display = 'none';
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(engine.element.hidden, true, 'host-driven display:none closure is normalized');
  assert.equal(surfaces.getState().ownerId, null, 'display:none closure releases the Engine Hub surface lease');
  navigation.activate('engine-hub');
  assert.equal(engine.element.hidden, false, 'Engine Hub reopens after a host-driven display:none closure');
  assert.equal(engine.element.style.display, '');
  assert.equal(surfaces.getState().ownerId, 'engine-hub');

  engine.element.querySelector('[data-tle-engine-update]').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(updateCalls, 1);
  assert.match(engine.element.querySelector('.tle-v3-engine-panel-status').textContent, /检查完成/);

  engine.element.querySelector('[data-tle-engine-close]').click();
  assert.equal(engine.element.hidden, true);
  assert.equal(window.getComputedStyle(engine.element).display, 'none', 'the hidden attribute must win over the panel base display rule');
  assert.equal(surfaces.getState().ownerId, null);
  assert.equal(navigationSurface.hidden, false);
  assert.equal(navigationSurface.getAttribute('aria-hidden'), 'false');
  assert.equal(navigationSurface.hasAttribute('inert'), false);
  assert.equal(navigationSurface.style.getPropertyValue('display'), 'grid');
  assert.equal(navigationSurface.style.getPropertyPriority('display'), 'important');
  assert.equal(informationSurface.hidden, false);
  assert.equal(quickSwitchSurface.hidden, false);
  assert.equal(organizerSurface.hidden, false);

  navigation.activate('engine-hub');
  assert.equal(engine.element.hidden, false, 'Engine Hub can be reopened through its registered route');
  assert.equal(surfaces.getState().ownerId, 'engine-hub');
  assert.equal(engine.element.querySelector('[data-tle-compat-setting="layerRepair"]').checked, true,
    'reopening refreshes persisted Host Compatibility settings');
  assert.equal(engine.element.querySelector('[data-tle-compat-setting="navIconOpacity"]').value, '0.85');
  assert.equal(engine.element.querySelector('[data-tle-diagnostic-enabled]').checked, true);
  assert.equal(engine.element.querySelector('[data-tle-fold-option="user-theme-toggles"]').checked, true);
  assert.equal(engine.element.querySelector('[data-tle-engine-navigation-mode]').value, 'icons');
  navigation.activate('engine-hub');
  assert.equal(engine.element.hidden, true, 'the same navigation route closes an already-open Engine Hub');
  assert.equal(surfaces.getState().ownerId, null, 'closing through navigation releases the exclusive surface lease');
  navigation.activate('engine-hub');
  assert.equal(engine.element.hidden, false, 'the same navigation route opens Engine Hub again after closing');
  assert.equal(surfaces.getState().ownerId, 'engine-hub');
  // Native host closure does not invoke TLE's close button.
  engine.element.classList.remove('openDrawer');
  engine.element.classList.add('closedDrawer');
  await Promise.resolve();
  assert.equal(surfaces.getState().ownerId, null, 'native drawer closure releases Engine Hub lease');
  assert.equal(engine.element.hidden, true);
  navigation.activate('engine-hub');
  assert.equal(engine.element.hidden, false, 'one click reopens after native closure');
  engine.element.style.display = 'none';
  await Promise.resolve();
  assert.equal(surfaces.getState().ownerId, null, 'host inline display closure releases Engine Hub lease');
  navigation.activate('engine-hub');
  assert.equal(engine.element.style.display, '');
  assert.equal(engine.element.hidden, false);
  stopTestButton.click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(stopTestCalls, 1, 'the Engine Hub stop action delegates to the Test Loader shutdown API');
  assert.equal(engine.element.parentElement, null, 'successful Test shutdown removes the Engine Hub surface');
  assert.match(engine.element.querySelector('[data-tle-update-status]').textContent, /酒馆原始布局已恢复/);
  engine.destroy();
  quickUI.destroy();
  assert.equal(surfaces.getState().ownerId, null,
    'destroying an open Engine Hub must release its exclusive surface lease');
  assert.equal(navigationSurface.hidden, false);
  assert.equal(informationSurface.hidden, false);
  assert.equal(quickSwitchSurface.hidden, false);
  assert.equal(organizerSurface.hidden, false);
  assert.equal(router.list().includes('engine-hub'), false, 'Engine Hub route is removed during teardown');
  assert.equal(navigation.list().some(entry => entry.id === 'engine-hub'), false);
  assert.equal(window.document.getElementById('tle-v3-engine-panel-style'), null);
  assert.equal(window.document.querySelector('.tle-v3-engine-panel'), null);
  assert.equal(window.document.getElementById('tle-control-panel'), null);
  surfaces.destroy();
  navigation.destroy();
  dom.window.close();
});


function makeService(options = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="chat">PRIVATE CHAT CONTENT</div><input value="PRIVATE FORM VALUE"></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const { window } = dom;
  const actions = [];
  const service = createEngineDiagnosticsService({
    hostWindow: window,
    hostDocument: window.document,
    performanceSampler: { snapshot: () => ({ active: false, elapsedMs: 0 }) },
    getCoreVersion: () => '0.3.395',
    getCoreStatus: () => [
      { id: 'navigation', name: '侧边导航', version: '1.0.5', status: 'active', enabled: true, error: 'must not serialize' },
    ],
    onFloatingAction: () => actions.push('report'),
    ...options,
  });
  return { dom, window, service, actions };
}

test('Engine Diagnostics is opt-in and installs no listeners or floating UI until enabled', () => {
  const { dom, window, service } = makeService();
  assert.equal(service.getStatus().enabled, false);
  assert.equal(service.getStatus().listenersAttached, false);
  assert.equal(window.document.getElementById('tle-diagnostic-float'), null);
  service.start();
  assert.equal(service.getStatus().started, true);
  assert.equal(service.getStatus().listenersAttached, false);
  assert.equal(window.document.getElementById('tle-diagnostic-float'), null);
  service.destroy();
  dom.window.close();
});

test('diagnostic mode records only bounded sanitized errors and removes its listeners/button when disabled', () => {
  const { dom, window, service } = makeService();
  service.start();
  assert.equal(service.setEnabled(true), true);
  assert.equal(service.getStatus().listenersAttached, true);
  assert.ok(window.document.getElementById('tle-diagnostic-float'));

  window.dispatchEvent(new window.ErrorEvent('error', {
    message: 'Request failed api_key=super-secret Bearer abcdefghijklmnop',
    filename: 'https://tavern.test/extensions/example.js?token=secret#private',
    lineno: 12,
    colno: 4,
  }));
  const firstError = service.getErrors()[0];
  assert.ok(!JSON.stringify(firstError).includes('super-secret'));
  assert.ok(!JSON.stringify(firstError).includes('abcdefghijklmnop'));
  assert.ok(!JSON.stringify(firstError).includes('?token='));
  const rejection = new window.Event('unhandledrejection');
  Object.defineProperty(rejection, 'reason', { value: 'PRIVATE REJECTION STRING' });
  window.dispatchEvent(rejection);
  assert.ok(!JSON.stringify(service.getErrors()).includes('PRIVATE REJECTION STRING'));
  for (let index = 0; index < 35; index++) service.recordCoreError(new Error('core failure ' + index), { type: 'module-start', module: 'navigation' });

  const errors = service.getErrors();
  assert.equal(errors.length, 30);
  assert.ok(errors.every(item => item.message.length <= 500));
  assert.equal(service.clearErrors(), true);
  assert.equal(service.getStatus().errorCount, 0);

  service.setEnabled(false);
  assert.equal(service.getStatus().listenersAttached, false);
  assert.equal(window.document.getElementById('tle-diagnostic-float'), null);
  service.destroy();
  dom.window.close();
});

test('diagnostic report is privacy-filtered and contains only bounded module health metadata', () => {
  const { dom, window, service } = makeService();
  window.localStorage.setItem('unrelated.private', 'PRIVATE STORAGE CONTENT');
  service.start();
  service.setEnabled(true);
  service.recordCoreError(new Error('API key=top-secret failure'), { type: 'module-start', module: 'navigation' });
  service.recordCoreError(new Error('chat prompt content: PRIVATE CHAT ERROR'), { type: 'module-start', module: 'navigation' });
  service.recordCoreError(new Error('Cannot read properties of undefined'), { type: 'module-start', module: 'navigation' });
  const report = service.collectReport();
  const serialized = JSON.stringify(report);
  assert.equal(report.reportType, 'Tavern Layout Engine Diagnostics');
  assert.equal(report.reportVersion, 1);
  assert.equal(report.core.version, '0.3.395');
  assert.equal(report.core.modules[0].id, 'navigation');
  assert.equal(report.core.modules[0].error, undefined);
  assert.ok(!serialized.includes('PRIVATE CHAT CONTENT'));
  assert.ok(!serialized.includes('PRIVATE FORM VALUE'));
  assert.ok(!serialized.includes('PRIVATE STORAGE CONTENT'));
  assert.ok(!serialized.includes('top-secret'));
  assert.ok(!serialized.includes('PRIVATE CHAT ERROR'));
  assert.ok(serialized.includes('Cannot read properties of undefined'));
  assert.ok(!serialized.includes('tavern.test/'));
  assert.deepEqual(report.privacy.excluded.includes('聊天正文、消息内容、角色卡、世界书正文、提示词'), true);
  service.destroy();
  dom.window.close();
});

test('legacy diagnostic preference is restored on start and the floating button invokes the report callback', () => {
  const { dom, window, service } = makeService();
  service.destroy();
  window.localStorage.setItem('tle.diagnosticMode', 'true');
  const actions = [];
  const restored = createEngineDiagnosticsService({
    hostWindow: window,
    hostDocument: window.document,
    onFloatingAction: () => actions.push('report'),
  });
  restored.start();
  assert.equal(restored.getStatus().enabled, true);
  assert.equal(restored.getStatus().listenersAttached, true);
  window.document.getElementById('tle-diagnostic-float').click();
  assert.deepEqual(actions, ['report']);
  restored.destroy();
  dom.window.close();
});
