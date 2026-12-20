import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { providerControls } from '../../../runtime/features/information-station/providers.js';
import { createCoreRuntime, createSurfaceCoordinator } from '../../../runtime/core/index.js';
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
  // Model Tavern's native document-level delegate for .inline-drawer-toggle.
  // Engine Hub intentionally does not register a competing pointer-click handler.
  window.document.addEventListener('click', event => {
    const heading = event.target?.closest?.('.inline-drawer-toggle');
    if (!heading) return;
    const content = heading.nextElementSibling;
    if (!content?.classList.contains('inline-drawer-content')) return;
    const open = content.style.display !== 'block';
    content.style.display = open ? 'block' : 'none';
    heading.setAttribute('aria-expanded', String(open));
    const icon = heading.querySelector('.inline-drawer-icon');
    icon?.classList.toggle('fa-circle-chevron-up', open);
    icon?.classList.toggle('fa-circle-chevron-down', !open);
    icon?.classList.toggle('up', open);
    icon?.classList.toggle('down', !open);
  });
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
  let presetReasoningEnabled = true;
  let presetReasoningFail = false;
  const presetReasoningCalls = [];
  const groupingCalls = [];
  const groupingStates = { 'regex.grouping': false, 'preset.grouping': false, 'world-info.layout': false };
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
  let historyReads = 0;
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
    async getUpdateHistory() {
      historyReads++;
      return [
        { id: 'navigation@1.0.31', title: '侧边导航', version: '1.0.31', publishedAt: '2026-12-10T06:34:04Z', items: ['启动时默认收起导航。'] },
        { id: 'core@0.3.438', title: 'TLE', version: '0.3.438', publishedAt: '2026-12-10T06:15:29Z', items: ['新增默认标签页。'] },
      ];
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
  let pcHamburgerEnabled = false, globalSearchEnabled = true, edgeSwipeEnabled = false, railWidth = 260;
  let chatShortcutDestination = 'chat';
  let chatToolsDefaultPage = 'recent';
  const chatToolsPages = [
    { id: 'recent', label: '最近聊天', visible: true },
    { id: 'session.floor', label: '楼层侠', visible: true },
    { id: 'session.companion', label: '配套侠', visible: true },
  ];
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
    'freesia-mobile-edit': { mode: 'uninstalled', message: '未安装 · 只有点击安装才会下载脚本源码' },
  };
  const optionalManifest = JSON.parse(readFileSync(new URL('../../../optional-modules/manifest.json', import.meta.url)));
  const checks = [];
  let schemeOpens = 0;
  let schemeReady = false;
  const optionalActions = [];
  const optionalScripts = {
    getStatus() { return { busy: false, packages: structuredClone(optionalStates) }; },
    async refresh() { return this.getStatus(); },
    async checkCatalog(force) {
      checks.push(force);
      for (const pkg of optionalManifest.packages) Object.assign(optionalStates[pkg.key], {
        version: pkg.version, author: pkg.author, entry: pkg.entry_location, summary: pkg.description,
      });
    },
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
    panelBackground: true,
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
    'preset-scheme': { visible: true, quick: false, jump: true },
    api: { visible: true, quick: true, jump: true },
    reasoning: { visible: true, quick: true, jump: true },
    'world-info': { visible: true, quick: true, jump: true },
    theme: { visible: true, quick: true, jump: true },
    character: { visible: true, quick: true, jump: true },
    'character-world-book': { visible: true, quick: false, jump: true },
    streamingShortcut: { enabled: true },
  };
  const moduleApis = {
    'information-station': {
      getSettings() { return structuredClone(informationSettings); },
      setProviderSetting(id, key, value) {
        if (!informationSettings[id] || (key === 'quick' && ['preset-scheme', 'character-world-book'].includes(id))) return false;
        informationSettings[id][key] = value;
        return true;
      },
      setStreamingShortcutEnabled(value) {
        informationSettings.streamingShortcut.enabled = value;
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
      { id: 'session.companion', name: '配套侠', version: '1.0.5', status: 'active', enabled: true },
      { id: 'preset.companion', name: '预设配套', version: '1.0.7', status: presetReasoningEnabled ? 'active' : 'inactive', enabled: presetReasoningEnabled },
      ...Object.entries(groupingStates).map(([id, enabled]) => ({ id, name: id, version: '1.0.0', enabled, enabledByDefault: false, status: enabled ? 'active' : 'registered' })),
      { id: 'avatar.hd', name: '桃mini 高清头像引擎', version: '4.5.14', status: 'active', enabled: true },
    ],
    async updatePackages() { updateCalls++; return { failed: [] }; },
    async setPackageEnabled(id, enabled) {
      if (Object.hasOwn(groupingStates, id)) { groupingCalls.push([id, enabled]); groupingStates[id] = enabled; return { id, enabled }; }
      presetReasoningCalls.push([id, enabled]);
      if (presetReasoningFail) throw new Error('test failure');
      presetReasoningEnabled = enabled;
      return { id, enabled };
    },
    quickUI,
    nativeFolds,
    optionalScripts,
    openPresetSchemeManager() { if (!schemeReady) return false; schemeOpens++; return true; },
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
      setDefaultPage(value) {
        if (!chatToolsPages.some(page => page.id === value && page.visible)) return false;
        chatToolsDefaultPage = value;
        return value;
      },
      getStatus() {
        return {
          chatShortcutDestination,
          defaultPage: chatToolsDefaultPage,
          resolvedDefaultPage: chatToolsDefaultPage,
          pages: chatToolsPages.map(page => ({ ...page })),
        };
      },
    },
    getModuleAPI(id) {
      if (id === 'information-station' && !informationAvailable) return null;
      return moduleApis[id] || null;
    },
  });

  assert.deepEqual(router.list(), ['engine-hub'], 'Engine Hub registers its dedicated Core route');
  const item = navigation.list().find(entry => entry.id === 'engine-hub');
  assert.ok(item);
  assert.equal(item.label, 'Engine Hub');
  assert.equal(item.order, 5);
  assert.equal(item.placement, 'after-info');
  assert.equal(item.icon, 'tle-engine-mark');
  assert.equal(engine.element.hidden, true);
  assert.equal(engine.element.id, 'tle-control-panel');
  const stopTestButton = engine.element.querySelector('[data-tle-test-stop]');
  assert.ok(stopTestButton, 'Test Loader exposes an explicit stop-and-restore action');
  assert.equal(stopTestButton.hidden, false);
  const engineStyle = window.document.getElementById('tle-engine-panel-style')?.textContent || '';
  assert.equal(engine.element.querySelectorAll('.tle-section h3').length, 0);
  assert.match(engineStyle, /#tle-control-panel > section \{ margin-block: 5px 10px; \}/);
  const ordinarySectionTitles = [
    '导航交互', '导航栏样式', '首页功能', '折叠侠设置', '用户设置', '对话补全预设',
    '列表分组', '布局模块', '快捷聊天按钮', '聊天界面功能', '预设方案与配套',
    '可选功能包', '兼容性修复', '版本与更新', '引擎状态', '宿主环境',
  ];
  const ordinaryHeadings = [...engine.element.querySelectorAll('.tle-section .standoutHeader')];
  assert.deepEqual(ordinaryHeadings.map(node => node.textContent.trim()), ordinarySectionTitles);
  for (const heading of ordinaryHeadings) {
    assert.equal(heading.closest('.inline-drawer-header'), null, 'Ordinary headings are not drawers');
    assert.equal(heading.tagName, 'DIV', 'Ordinary headings use a plain element with the native standoutHeader class');
    assert.equal(heading.className, 'standoutHeader', 'Ordinary headings reuse Tavern native standoutHeader styling');
    assert.equal(heading.hasAttribute('style'), false);
    assert.equal(heading.hasAttribute('role'), false);
  }
  assert.doesNotMatch(engineStyle, /#tle-control-panel \.tle-section\s*\{[^}]*border-(?:top|bottom)/,
    'Engine Hub section dividers are removed');
  assert.doesNotMatch(engineStyle, /#tle-control-panel \.tle-section\s*\{[^}]*padding:\s*12px\s+0/,
    'Engine Hub no longer imposes the legacy 12px vertical section padding');
  assert.doesNotMatch(engineStyle, /(?:tle-info-subheading|tle-fold-options > strong)/);
  assert.doesNotMatch(engineStyle, /[^{}]*\bh4\b[^{}]*\{/,
    'Native h4 headings inherit host styling without additional CSS');
  const restoredHelpText = [
    '默认开启。开启后首页显示「记录预览」',
    '关闭时 PC 保持常驻侧边栏',
    '默认关闭。开启时自动关闭酒馆「用户设置」里的原生左右翻页手势',
    '极简模式固定为窄侧栏',
    '整理侠现在是独立导航项',
    '当前聊天模式只关闭抽屉和弹窗',
    '默认开启。关闭后停用会话侠面板',
    '只替换当前聊天的显示层',
    '会话侠标题栏提供「新建聊天」',
    '离开最新消息位置时显示快速回到底部按钮',
    '自动识别 #bg1 壁纸',
    '默认勾选。仅在渐隐侠开启时',
    '信息站由上方导航栏展示模式控制',
    '快切：点击信息打开居中选择弹窗',
    '按需下载独立脚本，安装到酒馆助手的全局脚本库',
    '默认全部关闭；不修改内部控件值、事件或设置逻辑',
    '正常模式不显示悬浮按钮',
    '不会收集聊天正文、提示词、角色设定、表单内容或密钥',
    '性能采样默认关闭',
    '错误记录仅保存在当前页面内存中，最多保留最近 30 条',
    '仅在遇到主题修改 TLE / 酒馆原生层级',
  ];
  for (const phrase of restoredHelpText) {
    assert.ok(engine.element.textContent.includes(phrase),
      'Engine Hub restores the Stable 0.3.369 user-facing explanation: ' + phrase);
  }
  assert.match(engineStyle, /#tle-control-panel \.tle-info-setting \{\s*display: grid;\s*grid-template-columns: minmax\(0,1fr\) repeat\(3,48px\);/,
    'Information Station settings must use the original three-option grid for provider rows');
  assert.doesNotMatch(engineStyle, /tle-info-streaming-setting\s*\{\s*grid-template-columns:/,
    'Streaming must not override the grid to place its only checkbox in the far-right jump column');
  assert.ok(engineStyle.includes('body[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {'),
    'Engine Hub keeps the exact Stable 0.3.369 drawer-root specificity');
  assert.ok(engineStyle.includes('body[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer {'),
    'Engine Hub keeps the exact Stable open-drawer selector');
  assert.ok(engineStyle.includes("body[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer input[type='checkbox'] {"),
    'open Engine Hub checkboxes explicitly reset host/theme transforms');
  assert.match(engineStyle, /input\[type='checkbox'\]\s*\{\s*transform:\s*none !important;/,
    'Engine Hub checkbox transforms are disabled only by the scoped open-drawer rule');
  assert.ok(engineStyle.includes('[data-tle-quick-panel] .menu_button,')
    && engineStyle.includes('white-space: nowrap;'),
    'TLE menu_button controls inherit the shared no-wrap rule');
  assert.ok(!engineStyle.includes('#tle-control-panel .tle-version-meta > button { white-space: nowrap; }'),
    'version metadata does not carry a separate generic button rule');
  assert.doesNotMatch(engineStyle, /small:not\(small#version_display\)\s*\{[^}]*white-space:\s*nowrap;/,
    'Engine Hub must not emit a global no-wrap rule for small text.');
  assert.match(engineStyle, /#tle-control-panel small:not\(#version_display\)\s*\{[^}]*white-space:\s*normal;[^}]*overflow-wrap:\s*anywhere;/,
    'help text inside the fixed-width Engine Hub must wrap instead of widening the panel.');
  assert.match(engineStyle, /#tle-control-panel \.tle-header\s*\{[^}]*flex-direction:\s*column;[^}]*align-items:\s*flex-start;[^}]*gap:\s*8px;[^}]*justify-content:\s*center;/,
    'Engine Hub title and author line use the requested vertical, left-aligned header layout.');
  assert.match(engineStyle, /#tle-control-panel \.tle-header \.tle-muted\s*\{[^}]*font-size:\s*\.76em;[^}]*opacity:\s*\.5;[^}]*letter-spacing:\s*\.015em;/,
    'Engine Hub author line uses the requested smaller, muted typography.');
  assert.match(engineStyle, /#tle-control-panel \.tle-title\s*\{[^}]*font-size:\s*1\.15rem;[^}]*font-weight:\s*700;/,
    'Engine Hub title retains the requested 1.15rem bold typography.');
  assert.match(engineStyle, /#tle-control-panel \.tle-fold-options \.tle-row\s*\{[^}]*justify-content:\s*flex-start;[^}]*gap:\s*10px;/,
    'Fold Assistant checkbox labels keep the text adjacent to the checkbox.');
  assert.match(engineStyle, /#tle-control-panel label\.tle-row\s*\{[^}]*justify-content:\s*flex-start;/,
    'all Engine Hub checkbox label rows align their text beside the checkbox.');
  assert.match(engineStyle, /#tle-control-panel \.tle-update-content \.tle-row\s*\{[^}]*width:\s*100%;[^}]*justify-content:\s*space-between;/,
    'version and update rows span the content width and align their labels and values at opposite ends.');
  assert.equal(window.getComputedStyle(stopTestButton).whiteSpace, 'nowrap',
    'the actual Engine Hub controls inherit the shared button-text no-wrap rule');
  const drawerCheckbox = engine.element.querySelector('.tle-fold-options input[type="checkbox"]');
  assert.ok(drawerCheckbox, 'Engine Hub exposes a Fold Assistant checkbox for the native-control regression.');
  window.document.body.setAttribute('data-tle-nav', '');
  engine.element.classList.add('openDrawer');
  drawerCheckbox.style.transform = 'scale(.72)';
  assert.equal(window.getComputedStyle(drawerCheckbox).transform, 'none',
    'the open Engine Hub resets host/theme transforms on native checkboxes.');
  drawerCheckbox.style.removeProperty('transform');
  engine.element.classList.remove('openDrawer');
  window.document.body.removeAttribute('data-tle-nav');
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
  assert.match(futureDrawerStyle.getPropertyValue('transition'), /^transform (?:240ms(?: ease)?|0\.24s)$/,
    'TLE drawers preserve the host native slide transition while open (JSDOM may normalize 240ms to 0.24s)');
  assert.match(futureDrawerStyle.getPropertyValue('transform'), /^translateX\(0(?:px)?\)$/,
    'TLE drawers preserve the host native open position (JSDOM may normalize zero to 0px)');
  futurePanel.classList.remove('openDrawer');
  const closedFutureDrawerStyle = window.getComputedStyle(futurePanel);
  assert.match(closedFutureDrawerStyle.getPropertyValue('transition'), /^transform (?:240ms(?: ease)?|0\.24s)$/,
    'TLE drawers preserve the host native slide transition while closed (JSDOM may normalize 240ms to 0.24s)');
  assert.equal(closedFutureDrawerStyle.getPropertyValue('transform'), 'translateX(-100%)',
    'TLE drawers preserve the host native closed position');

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
    'width: min(480px, calc(100vw - var(--tle-panel-left) - 12px)) !important;',
    'height: calc(100dvh - var(--tle-panel-top) - var(--tle-panel-bottom)) !important;',
    'padding: 14px !important;',
    'z-index: 3006 !important;',
    '#tle-control-panel.openDrawer:not([hidden]) { display: block !important; }',
  ]) assert.ok(engineStyle.includes(rule), 'Stable-compatible drawer rule is missing: ' + rule);
  assert.doesNotMatch(engineStyle, /Shared TLE drawer contract|tle-drawer-surface-enter/,
    'Engine Hub must not replace Tavern native drawer animation with a custom fade');
  assert.doesNotMatch(engineStyle, /\[id\^='tle-'\]\.drawer-content[^}]*transition:\s*none\s*!important;/s,
    'TLE panel styles must not disable the host drawer transition');

  const updateSectionRoot = engine.element.querySelector('[data-tle-engine-section="updates"]');
  assert.ok(updateSectionRoot?.querySelector(':scope > .standoutHeader')?.textContent.includes('版本与更新'),
    'Version and update uses a direct standoutHeader in the System tab');
  const moduleDrawer = engine.element.querySelector('[data-tle-engine-section="module-versions"]');
  const moduleDrawerContent = moduleDrawer?.querySelector(':scope > .inline-drawer-content');
  const moduleDrawerHeading = moduleDrawer?.querySelector(':scope > .inline-drawer-toggle');
  const moduleDrawerIcon = moduleDrawerHeading?.querySelector('.inline-drawer-icon');
  assert.ok(moduleDrawer && moduleDrawerContent && moduleDrawerHeading,
    'Module internal versions remain an inline-drawer inside Version and Update');

  const retainedDisclosures = [
    ['module-versions', false, '模块内部版本'],
    ['information', false, '侧栏信息站设置'],
    ['diagnostics', false, '引擎体检仪'],
  ];
  for (const [key, expanded, label] of retainedDisclosures) {
    const drawer = engine.element.querySelector('[data-tle-engine-section="' + key + '"]');
    const heading = drawer?.querySelector(':scope > .inline-drawer-toggle');
    const content = drawer?.querySelector(':scope > .inline-drawer-content');
    const icon = heading?.querySelector('.inline-drawer-icon');
    assert.ok(drawer && heading && content, 'Retained disclosure exists: ' + label);
    assert.ok(heading.classList.contains('inline-drawer-header'));
    assert.equal(heading.classList.contains('standoutHeader'), false, 'Retained drawer headers stay inline-drawer headers');
    assert.equal(heading.querySelector('h4'), null);
    assert.ok(heading.textContent.includes(label));
    assert.equal(content.style.display, expanded ? 'block' : 'none',
      'Retained initial disclosure state matches: ' + label);
    assert.equal(heading.getAttribute('aria-expanded'), String(expanded),
      'Retained disclosure accessibility state matches: ' + label);
    assert.equal(icon?.classList.contains(expanded ? 'fa-circle-chevron-up' : 'fa-circle-chevron-down'), true,
      'Retained disclosure chevron direction matches: ' + label);
  }
  for (const [key, label] of [
    ['grouping', '列表分组'],
    ['preset-scheme', '预设方案与配套'],
    ['optional', '可选功能包'],
    ['fold', '折叠侠设置'],
    ['compatibility', '兼容性修复'],
    ['chat', '聊天界面功能'],
    ['updates', '版本与更新'],
  ]) {
    const section = engine.element.querySelector('[data-tle-engine-section="' + key + '"]');
    assert.equal(section?.querySelector(':scope > .inline-drawer'), null,
      key + ' renders directly without a redundant outer inline-drawer');
    assert.ok(section?.querySelector(':scope > .standoutHeader')?.textContent.includes(label),
      key + ' exposes a direct standoutHeader: ' + label);
  }
  const infoDrawerContent = engine.element.querySelector('[data-tle-engine-section="information"] > .inline-drawer-content');
  assert.equal(infoDrawerContent?.querySelector('.standoutHeader'), null,
    'Information Station drawer must not repeat a section heading inside its collapsible content');
  assert.equal(infoDrawerContent?.textContent.includes('信息站项目设置'), false,
    'Duplicate Information Station subheading is removed');

  const foldOptionLabel = engine.element.querySelector('.tle-fold-options .tle-row');
  assert.ok(foldOptionLabel, 'Fold Assistant options retain their checkbox rows.');
  assert.equal(window.getComputedStyle(foldOptionLabel).justifyContent, 'flex-start',
    'Fold Assistant checkbox text stays next to its checkbox, not at the far edge.');
  const ordinarySettingCheckbox = engine.element.querySelector('input[data-tle-setting]');
  const ordinarySettingLabel = ordinarySettingCheckbox?.closest('label.tle-row');
  assert.ok(ordinarySettingLabel, 'ordinary Engine Hub settings retain their checkbox label row.');
  assert.equal(window.getComputedStyle(ordinarySettingLabel).justifyContent, 'flex-start',
    'ordinary Engine Hub checkbox labels align beside their checkbox, not at the far edge.');
  const versionRow = updateSectionRoot.querySelector('.tle-update-content > .tle-row');
  assert.ok(versionRow, 'the version section retains its version/value rows.');
  assert.equal(window.getComputedStyle(versionRow).justifyContent, 'space-between',
    'version labels and values align at opposite ends of the full-width row.');

  moduleDrawer.querySelector(':scope > .inline-drawer-toggle').click();
  assert.equal(moduleDrawerContent.style.display, 'block', 'the module version drawer opens in place');
  assert.equal(moduleDrawer.querySelector(':scope > .inline-drawer-toggle').getAttribute('aria-expanded'), 'true');
  assert.equal(moduleDrawerIcon?.classList.contains('fa-circle-chevron-up'), true,
    'an expanded drawer uses the upward chevron');
  moduleDrawer.querySelector(':scope > .inline-drawer-toggle').dispatchEvent(
    new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
  );
  assert.equal(moduleDrawerContent.style.display, 'none', 'the module version drawer supports keyboard collapse');
  assert.ok(engine.element.querySelector('.tle-module-health')?.closest('.tle-update-content'),
    'module internal versions remain nested inside the version-and-update section');
  assert.ok(engine.element.querySelector('[data-tle-module-health-summary]'),
    'the module version disclosure retains the Stable summary marker');
  assert.ok(engine.element.querySelector('[data-tle-host-window-status]')?.closest('[data-tle-engine-section="diagnostics"]'),
    'host environment status remains inside the Engine Diagnostics drawer');
  const compatibilityContent = engine.element.querySelector('[data-tle-engine-section="compatibility"]');
  assert.ok(compatibilityContent, 'Compatibility Repair is its own standalone section inside the Compat tab');
  assert.equal(compatibilityContent.querySelector(':scope > .inline-drawer'), null);
  assert.equal(compatibilityContent.querySelector('.tle-info-settings'), null,
    'Compatibility Repair must not be regrouped into the Information Station grid');
  assert.equal(compatibilityContent.querySelector('.tle-info-subheading'), null,
    'Compatibility Repair must retain the original single-column hierarchy');
  assert.match(compatibilityContent.querySelector(':scope > p.tle-muted')?.textContent || '',
    /仅在遇到主题修改 TLE \/ 酒馆原生层级/);
  for (const [key, phrase] of [
    ['layerRepair', '强制恢复：#left-nav-panel'],
    ['navigationRepair', '图标被主题隐藏、拉宽或点击区域错位'],
    ['structureRepair', '主题将 #chat 或 #form_sheld 设为 absolute / fixed'],
    ['panelBackground', '只处理 TLE 自己的侧边导航和引擎面板'],
    ['navTextEnabled', '仅覆盖侧边栏问候语、导航名称'],
  ]) {
    const input = compatibilityContent.querySelector('[data-tle-compat-setting="' + key + '"]');
    assert.ok(input, 'Compatibility setting exists: ' + key);
    assert.equal(input.closest('label')?.nextElementSibling?.tagName, 'P',
      'Each compatibility checkbox is followed by its own explanation: ' + key);
    assert.ok(input.closest('label')?.nextElementSibling?.textContent.includes(phrase),
      'Compatibility explanation matches its setting: ' + key);
  }
  const coreStatus = engine.element.querySelector('[data-tle-status]');
  assert.equal(coreStatus?.tagName, 'P', 'Engine Status uses its own normal text paragraph');
  assert.equal(coreStatus?.previousElementSibling?.className, 'standoutHeader');
  assert.equal(coreStatus?.previousElementSibling?.textContent, '引擎状态',
    'native heading stands on its own, with the status immediately below it');
  assert.equal(coreStatus?.closest('.tle-row'), null, 'status is no longer squeezed into the heading row');
  assert.match(coreStatus.nextElementSibling.textContent, /紧急恢复只卸载当前页面 Core/);
  const coreSafetyButton = engine.element.querySelector('[data-tle-diagnostics-action="pause-core"]');
  assert.ok(coreSafetyButton?.closest('.tle-section')?.querySelector('.standoutHeader')?.textContent.includes('引擎状态'),
    'Core pause and restore controls remain in the Stable Engine Status section');
  assert.ok(engine.element.querySelector('footer.tle-author-credit'),
    'the Stable author-credit footer remains at the bottom of the control panel');
  const engineTabs = [...engine.element.querySelectorAll('[data-tle-engine-tab]')];
  assert.deepEqual(engineTabs.map(tab => tab.textContent.trim()), ['导航·信息', '布局·分组', '聊天增强', '预设·扩展', '兼容修复', '更新·排查']);
  assert.ok(engineTabs.every(tab => tab.classList.contains('menu_button') && tab.classList.contains('menu_button_icon')),
    'Engine Hub tabs inherit Tavern menu_button styling just like Organizer.');
  assert.match(engineStyle, /\.tle-engine-tabs\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/);
  assert.equal(engineTabs[0].getAttribute('aria-pressed'), 'true');
  assert.match(engineStyle, /\.tle-engine-tab\[aria-pressed="true"\]\s*\{[^}]*color:\s*var\(--SmartThemeQuoteColor/);
  const panelShell = engine.element.querySelector('.tle-engine-shell');
  const panelTabs = engine.element.querySelector('[data-tle-engine-tabs]');
  const panelScroll = engine.element.querySelector('[data-tle-engine-scroll]');
  assert.ok(panelShell && panelTabs && panelScroll, 'Engine Hub separates fixed header/tabs from the scrollable body.');
  assert.equal(panelShell.contains(engine.element.querySelector('.tle-header')), true);
  assert.equal(panelScroll.contains(panelTabs), false, 'Tab bar must stay fixed outside the scrollable body.');
  assert.equal(panelScroll.contains(engine.element.querySelector('[data-tle-setting="pc-hamburger"]').closest('.tle-section')), true);
  assert.match(engineStyle, /#tle-control-panel \.tle-engine-scroll\s*\{[^}]*overflow-y:\s*auto;/);
  assert.equal(engine.element.querySelector('[data-tle-engine-tab-summary]'), null);
  assert.equal(engine.element.querySelector('[data-tle-setting="pc-hamburger"]').closest('.tle-section').hidden, false);
  assert.equal(engine.element.querySelector('[data-tle-setting="record-preview-enabled"]').closest('.tle-section').hidden, true);
  assert.equal(engine.element.querySelector('[data-tle-setting="chat-tools-enabled"]').closest('.tle-section').hidden, true);
  engine.element.querySelector('[data-tle-engine-tab="layout"]').click();
  assert.equal(engineTabs[1].getAttribute('aria-pressed'), 'true');
  assert.equal(engine.element.querySelector('[data-tle-setting="record-preview-enabled"]').closest('.tle-section').hidden, false);
  assert.equal(engine.element.querySelector('[data-tle-engine-section="grouping"]').hidden, false);
  assert.equal(engine.element.querySelector('[data-tle-setting="regex-grouping-enabled"]').closest('.tle-section').hidden, false);
  engine.element.querySelector('[data-tle-engine-tab="chat"]').click();
  assert.equal(engine.element.querySelector('[data-tle-setting="chat-tools-enabled"]').closest('.tle-section').hidden, false);
  assert.deepEqual(checks, []);
  engine.element.querySelector('[data-tle-engine-tab="extensions"]').click();
  assert.deepEqual(checks, [false]);
  assert.equal(engine.element.querySelector('[data-tle-engine-section="preset-scheme"]').hidden, false);
  assert.equal(engine.element.querySelector('[data-tle-engine-section="optional"]').hidden, false);
  engine.element.querySelector('[data-tle-open-preset-scheme-manager]').click();
  assert.match(engine.element.querySelector('[data-tle-engine-status]').textContent, /请先开启「预设推理配套」/);
  engine.element.querySelector('[data-tle-engine-tab="compat"]').click();
  assert.equal(engine.element.querySelector('[data-tle-engine-section="compatibility"]').hidden, false);
  engine.element.querySelector('[data-tle-engine-tab="system"]').click();
  assert.equal(coreSafetyButton.closest('.tle-section').hidden, false);
  assert.equal(engine.element.querySelector('[data-tle-tab-alert="system"]').hidden,
    engine.element.querySelector('.tle-update-alert').hidden,
    'Update alert badge mirrors onto the Update/System tab.');
  engine.element.querySelector('[data-tle-engine-tab="navigation"]').click();
  assert.ok(engine.element.querySelectorAll('.menu_button').length >= 5, 'Tavern menu-button class is retained on Engine Hub controls');
  assert.ok(engine.element.querySelectorAll('.tle-action').length >= 1, 'Engine Hub retains its original action treatment where the Stable panel uses it');
  assert.ok(engineStyle.includes('[data-tle-quick-panel] .menu_button'), 'Quick UI panel markers receive the shared no-wrap contract');
  assert.equal(engineStyle.includes('${ID.'), false,
    'the Engine Hub stylesheet must not contain unresolved legacy ID placeholders');
  const expectedInformationRows = [['preset', '预设'], ['preset-scheme', '预设方案'], ['reasoning', '推理格式'], ['api', '模型'], ['world-info', '全局世界书'], ['theme', 'UI 主题'], ['character', '角色'], ['character-world-book', '角色世界书']];
  for (const [id, label] of expectedInformationRows) {
    const row = engine.element.querySelector('[data-tle-info-setting="' + id + '"]');
    assert.ok(row, 'information setting row restored: ' + id);
    assert.equal(row.firstElementChild.textContent, label);
    for (const key of ['visible', 'quick', 'jump']) {
      assert.ok(row.querySelector('[data-tle-info-option="' + key + '"]'), 'information setting: ' + id + '/' + key);
    }
  }
  assert.equal(engine.element.querySelector('[data-tle-info-id="character-world-book"][data-tle-info-option="quick"]').disabled, true);
  const streamingSettingRow = engine.element.querySelector('[data-tle-info-streaming-setting]');
  assert.ok(streamingSettingRow, 'Information Station has a separate streaming visibility setting');
  assert.deepEqual([...streamingSettingRow.parentElement.children].map(row => row.dataset.tleInfoSetting || 'streaming-mode'), ['streaming-mode', ...expectedInformationRows.map(([id]) => id)]);
  assert.equal(engine.element.querySelector('[data-tle-info-id="preset-scheme"][data-tle-info-option="quick"]').disabled, true);
  assert.equal(engine.element.querySelector('[data-tle-info-id="preset-scheme"][data-tle-info-option="jump"]').disabled, false);
  assert.equal(streamingSettingRow.querySelectorAll('input').length, 1,
    'the streaming detail contains only one enable switch');
  assert.equal(streamingSettingRow.querySelector('small')?.textContent, '启用');
  assert.equal(streamingSettingRow.classList.contains('tle-info-streaming-setting'), false,
    'streaming uses the original provider grid rather than a separate two-column layout');

  engine.refresh();
  const presetReasoningToggle = engine.element.querySelector('[data-tle-setting="preset-reasoning-enabled"]');
  assert.ok(presetReasoningToggle.closest('[data-tle-engine-section="preset-scheme"]'));
  assert.equal(presetReasoningToggle.checked, true);
  engine.element.querySelector('[data-tle-open-preset-scheme-manager]').click();
  assert.match(engine.element.querySelector('[data-tle-engine-status]').textContent, /预设方案入口尚未就绪/);
  assert.equal(presetReasoningToggle.disabled, false);
  schemeReady = true;
  engine.element.querySelector('[data-tle-open-preset-scheme-manager]').click();
  assert.equal(schemeOpens, 1);
  schemeReady = false;
  presetReasoningToggle.checked = false;
  presetReasoningToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(presetReasoningToggle.disabled, true);
  assert.equal(engine.element.querySelector('[data-tle-setting="regex-grouping-enabled"]').disabled, true);
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(presetReasoningToggle.checked, false);
  assert.equal(presetReasoningToggle.disabled, false);
  assert.equal(presetReasoningEnabled, false);
  engine.refresh();
  assert.equal(presetReasoningToggle.checked, false);
  presetReasoningFail = true;
  presetReasoningToggle.checked = true;
  presetReasoningToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(presetReasoningToggle.checked, false);
  presetReasoningFail = false;
  presetReasoningToggle.checked = true;
  presetReasoningToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(presetReasoningToggle.checked, true);
  assert.deepEqual(presetReasoningCalls, [['preset.companion', false], ['preset.companion', true], ['preset.companion', true]]);
  const regexGroupingToggle = engine.element.querySelector('[data-tle-setting="regex-grouping-enabled"]');
  const presetGroupingToggle = engine.element.querySelector('[data-tle-setting="preset-grouping-enabled"]');
  assert.ok(Array.from(engine.element.querySelectorAll('.tle-muted')).some(node => node.textContent.includes('预设绑定脚本内置的同类功能') && node.textContent.includes('分组条目无法展开')), 'Engine Hub explains the conflict with preset-bound scripts that also group or hide native prompt rows');
  assert.equal(regexGroupingToggle.checked, false);
  assert.equal(presetGroupingToggle.checked, false);
  regexGroupingToggle.checked = true;
  regexGroupingToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(regexGroupingToggle.checked, true);
  assert.equal(presetGroupingToggle.checked, false);
  presetGroupingToggle.checked = true;
  presetGroupingToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  await new Promise(resolve => window.setTimeout(resolve, 0));
  regexGroupingToggle.checked = false;
  regexGroupingToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(regexGroupingToggle.checked, false);
  assert.equal(presetGroupingToggle.checked, true);
  assert.deepEqual(groupingCalls, [['regex.grouping', true], ['preset.grouping', true], ['regex.grouping', false]]);
  const worldInfoLayoutToggle = engine.element.querySelector('[data-tle-setting="world-info-layout-enabled"]');
  assert.ok(worldInfoLayoutToggle, 'Engine Hub exposes the optional World Info layout toggle in the Layout tab.');
  assert.equal(worldInfoLayoutToggle.checked, false);
  assert.equal(worldInfoLayoutToggle.closest('.tle-section').querySelector('.standoutHeader').textContent, '布局模块');
  assert.equal(regexGroupingToggle.closest('.tle-section').dataset.tleEngineSection, 'grouping');
  worldInfoLayoutToggle.checked = true;
  worldInfoLayoutToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(worldInfoLayoutToggle.checked, true);
  assert.deepEqual(groupingCalls.at(-1), ['world-info.layout', true]);
  worldInfoLayoutToggle.checked = false;
  worldInfoLayoutToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal(worldInfoLayoutToggle.checked, false);
  assert.deepEqual(groupingCalls.at(-1), ['world-info.layout', false]);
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
  const moduleHeader = engine.element.querySelector('[data-tle-module-health-header]');
  assert.deepEqual([...moduleHeader.children].map(node => node.textContent), ['名称', '版本号', '状态'],
    'module health uses the requested three-column layout.');
  const moduleRows = [...engine.element.querySelectorAll('.tle-module-health-row')];
  const companionRow = moduleRows.find(row => row.dataset.tleModuleId === 'session.companion');
  assert.deepEqual([...companionRow.children].map(node => node.textContent), ['配套侠', '1.0.5', 'active'],
    'module health shows the localized package name, version and state in separate columns.');
  const avatarRow = moduleRows.find(row => row.dataset.tleModuleId === 'avatar.hd');
  assert.deepEqual([...avatarRow.children].map(node => node.textContent), ['桃mini 高清头像引擎', '4.5.14', 'active'],
    'the HD avatar engine retains 桃mini attribution in its visible module name.');

  window.confirm = () => true;
  engine.refresh();
  assert.equal(engine.element.querySelector('[data-tle-tab-alert="system"]').hidden,
    engine.element.querySelector('.tle-update-alert').hidden,
    'Refreshing Engine Hub keeps the Update/System tab alert dot synchronized.');
  const pauseCoreButton = engine.element.querySelector('[data-tle-diagnostics-action="pause-core"]');
  const resumeCoreButton = engine.element.querySelector('[data-tle-diagnostics-action="resume-core"]');
  const emergencyRestoreButton = engine.element.querySelector('[data-tle-diagnostics-action="emergency-restore"]');
  assert.ok(pauseCoreButton && resumeCoreButton && emergencyRestoreButton, 'Engine Diagnostics exposes Core safety controls');
  assert.equal(pauseCoreButton.disabled, false);
  assert.equal(resumeCoreButton.disabled, true);
  pauseCoreButton.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(corePauseState, 'paused');
  assert.equal(presetReasoningToggle.disabled, true);
  assert.equal(worldInfoLayoutToggle.disabled, true);
  assert.equal(resumeCoreButton.disabled, false);
  resumeCoreButton.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(corePauseState, 'running');
  assert.equal(presetReasoningToggle.disabled, false);
  assert.equal(worldInfoLayoutToggle.disabled, false);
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
  const historyButton = engine.element.querySelector('[data-tle-update-history]');
  const historyContent = engine.element.querySelector('#tle-update-history-content');
  assert.ok(historyButton && historyContent);
  assert.equal(historyButton.hidden, false);
  assert.equal(historyContent.hidden, true);
  assert.equal(historyReads, 0, 'no history network call during ordinary panel refresh');
  historyButton.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(historyReads, 1);
  assert.equal(historyContent.hidden, false);
  assert.match(historyContent.textContent, /侧边导航 v1\.0\.31/);
  assert.match(historyContent.textContent, /启动时默认收起导航/);
  const historyDrawers = [...historyContent.querySelectorAll(':scope > .inline-drawer')];
  assert.equal(historyDrawers.length, 2);
  assert.equal(historyDrawers[0].querySelector('.inline-drawer-content').style.display, 'block');
  assert.equal(historyDrawers[1].querySelector('.inline-drawer-content').style.display, 'none');
  historyButton.click();
  assert.equal(historyContent.hidden, true);
  assert.deepEqual(updateManagementCalls, [], 'history does not trigger any update/install operation');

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
  const mobileEditCard = engine.element.querySelector('[data-tle-optional-card="freesia-mobile-edit"]');
  assert.ok(wallpaperCard.querySelector('[data-tle-optional-action="details"]'),
    'the original optional-package card exposes its More details action');
  assert.ok(wallpaperCard.querySelector('.tle-optional-card-header .tle-optional-heading-copy'));
  assert.ok(wallpaperCard.querySelector('.tle-optional-meta .tle-optional-version'));

  for (const card of [wallpaperCard, overrideCard, mobileEditCard]) {
    const pkg = optionalManifest.packages.find(item => item.key === card.dataset.tleOptionalCard);
    assert.equal(card.querySelector('.tle-optional-version').textContent, '版本：v' + pkg.version + ' · 作者：' + pkg.author);
  }
  assert.match(mobileEditCard.querySelector('.tle-optional-entry').textContent, /酒馆「扩展程序」面板 → Freesia 移动端编辑优化/);
  wallpaperCard.querySelector('[data-tle-optional-action="refresh"]').click();
  assert.equal(checks.at(-1), true);
  optionalStates['theme-wallpaper'].version = '9.99';
  await engine.refreshOptionalScripts();
  assert.match(wallpaperCard.querySelector('.tle-optional-version').textContent, /v9\.99/);
  wallpaperCard.querySelector('[data-tle-optional-action="details"]').click();
  const optionalDetailsPanel = window.document.querySelector('#tle-quick-picker');
  assert.ok(optionalDetailsPanel, 'More opens the original Quick UI popup surface');
  const optionalDetails = optionalDetailsPanel.querySelector('.tle-optional-detail-content');
  assert.ok(optionalDetails);
  assert.match(optionalDetails.textContent, /v9\.99/);
  assert.match(optionalDetails.textContent, /主题壁纸绑定|主要功能|使用方法|注意事项/);
  const optionalSurface = optionalDetailsPanel.querySelector('.tle-quick-picker-surface');
  assert.equal(window.getComputedStyle(optionalSurface).overflow, 'hidden',
    'optional-details modal clips within the popup shell so the detail body scrolls instead of overflowing');
  assert.equal(window.getComputedStyle(optionalDetails).overflowY, 'auto',
    'optional-details body provides a vertical scrollbar when content exceeds the modal height');
  assert.equal(window.getComputedStyle(optionalDetails).minHeight, '0px');
  optionalDetailsPanel.querySelector('.tle-quick-close')?.click();
  mobileEditCard.querySelector('[data-tle-optional-action="details"]').click();
  const mobileEditDetailsPanel = window.document.querySelector('#tle-quick-picker');
  assert.ok(mobileEditDetailsPanel);
  const mobileEditDetailsText = mobileEditDetailsPanel.querySelector('.tle-optional-detail-content')?.textContent || '';
  assert.match(mobileEditDetailsText, /先浏览后输入/);
  assert.match(mobileEditDetailsText, /酒馆「扩展程序」面板/);
  mobileEditDetailsPanel.querySelector('.tle-quick-close')?.click();

  assert.ok(wallpaperCard, 'Engine Hub exposes Theme Wallpaper package controls');
  assert.ok(overrideCard, 'Engine Hub exposes Freesia Override package controls');
  assert.equal(wallpaperCard.querySelector('[data-tle-optional-action="install"]').hidden, false);
  assert.equal(wallpaperCard.querySelector('[data-tle-optional-action="enable"]').hidden, true);
  assert.equal(overrideCard.querySelector('[data-tle-optional-action="enable"]').hidden, false);
  assert.equal(overrideCard.querySelector('[data-tle-optional-action="disable"]').hidden, true);
  assert.equal(mobileEditCard.querySelector('[data-tle-optional-action="install"]').hidden, false);
  assert.equal(optionalActions.length, 0, 'refreshing Engine Hub never auto-installs optional scripts');
  wallpaperCard.querySelector('[data-tle-optional-action="install"]').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(optionalActions[0], ['theme-wallpaper', 'install']);
  assert.equal(wallpaperCard.querySelector('[data-tle-optional-action="disable"]').hidden, false);
  overrideCard.querySelector('[data-tle-optional-action="enable"]').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(optionalActions[1], ['freesia-override', 'enable']);
  mobileEditCard.querySelector('[data-tle-optional-action="install"]').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(optionalActions[2], ['freesia-mobile-edit', 'install']);
  assert.equal(mobileEditCard.querySelector('[data-tle-optional-action="disable"]').hidden, false);

  const layerRepair = engine.element.querySelector('[data-tle-compat-setting="layerRepair"]');
  const navigationRepair = engine.element.querySelector('[data-tle-compat-setting="navigationRepair"]');
  const navOpacity = engine.element.querySelector('[data-tle-compat-setting="navIconOpacity"]');
  const structureRepair = engine.element.querySelector('[data-tle-compat-setting="structureRepair"]');
  const panelBackground = engine.element.querySelector('[data-tle-compat-setting="panelBackground"]');
  const backgroundMode = engine.element.querySelector('[data-tle-compat-setting="panelBackgroundMode"]');
  const backgroundColor = engine.element.querySelector('[data-tle-compat-setting="panelBackgroundColor"]');
  const backgroundColorHex = engine.element.querySelector('input[type="text"][data-tle-compat-setting="panelBackgroundColor"]');
  const navTextEnabled = engine.element.querySelector('[data-tle-compat-setting="navTextEnabled"]');
  const navTextColor = engine.element.querySelector('[data-tle-compat-setting="navTextColor"]');
  const navTextColorHex = engine.element.querySelector('input[type="text"][data-tle-compat-setting="navTextColor"]');
  const opacityField = engine.element.querySelector('[data-tle-compat-nav-opacity]');
  const customColorRow = engine.element.querySelector('[data-tle-compat-custom-color]');
  const navTextFields = engine.element.querySelector('[data-tle-compat-nav-text-fields]');
  for (const control of [layerRepair, navigationRepair, navOpacity, structureRepair, panelBackground, backgroundMode, backgroundColor, backgroundColorHex, navTextEnabled, navTextColor, navTextColorHex, opacityField, customColorRow, navTextFields]) {
    assert.ok(control, 'Engine Hub exposes every Host Compatibility control');
  }
  assert.equal(layerRepair.checked, false);
  assert.equal(navigationRepair.checked, false);
  assert.equal(structureRepair.checked, false);
  assert.equal(panelBackground.checked, true);
  assert.equal(backgroundMode.disabled, false);
  assert.equal(navOpacity.disabled, true);
  assert.equal(opacityField.hidden, true);
  assert.equal(customColorRow.hidden, true);
  assert.equal(navTextFields.hidden, true);
  layerRepair.checked = true;
  layerRepair.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(compatibilitySettings.layerRepair, true);
  navigationRepair.checked = true;
  navigationRepair.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(navOpacity.disabled, false);
  navOpacity.value = '0.85';
  navOpacity.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(compatibilitySettings.navIconOpacity, 0.85);
  assert.equal(engine.element.querySelector('[data-tle-nav-icon-opacity-value]').textContent, '85%');
  assert.equal(opacityField.hidden, false);
  panelBackground.checked = false;
  panelBackground.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(compatibilitySettings.panelBackground, false);
  assert.equal(backgroundMode.disabled, true);
  panelBackground.checked = true;
  panelBackground.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(compatibilitySettings.panelBackground, true);
  assert.equal(backgroundMode.disabled, false);
  backgroundMode.value = 'custom';
  backgroundMode.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(backgroundColor.disabled, false);
  assert.equal(customColorRow.hidden, false);
  backgroundColor.value = '#aabbcc';
  backgroundColor.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(compatibilitySettings.panelBackgroundColor, '#aabbcc');
  assert.equal(backgroundColorHex.value, '#aabbcc');
  backgroundColorHex.value = '#ddeeff';
  backgroundColorHex.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(compatibilitySettings.panelBackgroundColor, '#ddeeff');
  assert.equal(backgroundColor.value, '#ddeeff');
  navTextEnabled.checked = true;
  navTextEnabled.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(navTextColor.disabled, false);
  assert.equal(navTextFields.hidden, false);
  navTextColor.value = '#123456';
  navTextColor.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(compatibilitySettings.navTextColor, '#123456');
  assert.equal(navTextColorHex.value, '#123456');
  navTextColorHex.value = '#abcdef';
  navTextColorHex.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(compatibilitySettings.navTextColor, '#abcdef');
  assert.equal(navTextColor.value, '#abcdef');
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
  const debuggerDrawer = engine.element.querySelector('.tle-diagnostics-report-output');
  assert.equal(debuggerDrawer.querySelector(':scope > .inline-drawer-content').style.display, 'block',
    'copy fallback exposes the report in the debugger textarea when Clipboard API is unavailable');

  assert.equal(debuggerDrawer.querySelector(':scope > .inline-drawer-toggle').getAttribute('aria-expanded'), 'true');

  const toastCalls = [];
  window.toastr = { success(...args) { toastCalls.push(args); } };
  let copiedReportText = '';
  Object.defineProperty(window.navigator, 'clipboard', {
    configurable: true,
    value: { async writeText(value) { copiedReportText = String(value); } },
  });
  assert.equal(await engine.copyDiagnosticsReport(), true,
    'a successful diagnostic report copy returns success');
  assert.match(copiedReportText, /test-diagnostic/);
  assert.deepEqual(toastCalls, [['完整诊断报告已复制（1 KB）', 'TLE']],
    'successful diagnostic report copies restore the Stable success toast');

  const advancedFormattingDrawer = window.document.createElement('section');
  advancedFormattingDrawer.id = 'AdvancedFormatting';
  advancedFormattingDrawer.className = 'openDrawer';
  window.document.body.appendChild(advancedFormattingDrawer);
  engine.element.querySelector('[data-tle-diagnostics-action="open-debugger"]').click();
  const mobileDebugger = window.document.getElementById('tle-mobile-debugger');
  assert.ok(mobileDebugger, 'Open Debugger launches the dedicated mobile JavaScript dialog');
  assert.equal(mobileDebugger.parentElement, advancedFormattingDrawer,
    'the mobile debugger mounts inside TT Advanced Formatting when that native drawer is open');
  assert.ok(mobileDebugger.querySelector('[data-debug-code]'), 'the mobile debugger restores an editable code input');
  assert.ok(mobileDebugger.querySelector('[data-debug-action="run"]'), 'the mobile debugger restores the Run JS action');
  assert.equal(mobileDebugger.querySelector('[data-debug-code]').readOnly, false);
  mobileDebugger.querySelector('[data-debug-action="close"]').click();
  assert.equal(mobileDebugger.hasAttribute('open'), false);
  advancedFormattingDrawer.remove();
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
  assert.match(informationHint.textContent, /信息站由上方导航栏展示模式控制/);
  assert.match(informationHint.textContent, /预设方案直通方案管理，角色世界书仅支持跳转/);
  assert.match(informationHint.textContent, /流式传输.*不改变酒馆原生流式状态/);
  const streamingShortcutRow = engine.element.querySelector('[data-tle-info-streaming-setting]');
  assert.ok(streamingShortcutRow);
  assert.equal(streamingShortcutRow.children.length, 2,
    'the streaming row contains only its title and one Enable control, with no display/quick/jump placeholders');
  assert.equal(streamingShortcutRow.children[0].textContent.trim(), '流式传输');
  assert.equal(streamingShortcutRow.children[1].tagName, 'LABEL');
  assert.equal(streamingShortcutRow.children[1].querySelector('small')?.textContent.trim(), '启用',
    'the single streaming checkbox is labeled Enable');
  assert.equal(streamingShortcutRow.children[1].querySelectorAll('input[type="checkbox"]').length, 1);
  const streamingShortcutToggle = engine.element.querySelector('[data-tle-info-stream-option="enabled"]');
  assert.ok(streamingShortcutToggle);
  assert.equal(streamingShortcutToggle.checked, true);
  // Replace a legacy station with a provider from the package itself.
  const stationApi = moduleApis['information-station'];
  const extra = { id: 'example', label: '<b>示例</b>', quick: true, jump: false };
  informationSettings.example = { visible: true, quick: true, jump: true };
  stationApi.providerControls = { version: 1, items: [extra, ...providerControls.items] };
  engine.refresh();
  const extraRow = engine.element.querySelector('[data-tle-info-setting="example"]');
  assert.equal(extraRow.firstElementChild.textContent, extra.label);
  assert.equal(extraRow.querySelector('b'), null);
  assert.equal(extraRow.previousElementSibling, streamingSettingRow);
  const extraJump = extraRow.querySelector('[data-tle-info-option="jump"]');
  assert.equal(extraJump.disabled, true);
  assert.equal(extraJump.checked, false);
  engine.refresh();
  assert.equal(engine.element.querySelector('[data-tle-info-setting="example"]'), extraRow);
  stationApi.providerControls = { version: 1, items: [extra, extra] };
  engine.refresh();
  assert.equal(extraRow.isConnected, false);
  stationApi.providerControls = providerControls;
  engine.refresh();
  assert.deepEqual([...streamingSettingRow.parentElement.children].slice(1).map(node => node.dataset.tleInfoSetting),
    expectedInformationRows.map(([id]) => id));
  informationAvailable = false;
  engine.refresh();
  assert.match(informationHint.textContent, /尚未就绪/);
  assert.equal(engine.element.querySelector('[data-tle-info-id="preset"][data-tle-info-option="visible"]').disabled, true);
  assert.equal(streamingShortcutToggle.disabled, true);
  informationAvailable = true;
  engine.refresh();
  assert.equal(engine.element.querySelector('[data-tle-info-id="preset"][data-tle-info-option="visible"]').disabled, false);
  assert.equal(streamingShortcutToggle.disabled, false);
  streamingShortcutToggle.checked = false;
  streamingShortcutToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(informationSettings.streamingShortcut.enabled, false,
    'the Information Station setting persists only shortcut visibility');
  streamingShortcutToggle.checked = true;
  streamingShortcutToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(informationSettings.streamingShortcut.enabled, true);
  const presetVisible = engine.element.querySelector('[data-tle-info-id="preset"][data-tle-info-option="visible"]');
  presetVisible.checked = false;
  presetVisible.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(informationSettings.preset.visible, false);
  const schemeVisible = engine.element.querySelector('[data-tle-info-id="preset-scheme"][data-tle-info-option="visible"]');
  assert.equal(schemeVisible.checked, true, 'scheme visibility is independent of preset visibility');
  schemeVisible.checked = false;
  schemeVisible.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(informationSettings['preset-scheme'].visible, false);
  schemeVisible.checked = true;
  schemeVisible.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(informationSettings['preset-scheme'].visible, true);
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
    'chat-shortcut-destination', 'chat-tools-default-page', 'chat-tools-enabled', 'mask-hero-enabled', 'chat-quick-actions-enabled',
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
  const navWidthField = navWidth.closest('.tle-info-width-setting');
  assert.equal(navWidth.id, 'tle-info-nav-width');
  assert.equal(navWidthField.querySelector('label').htmlFor, navWidth.id);
  assert.deepEqual([...navWidthField.children].map(node => node.tagName), ['LABEL', 'OUTPUT', 'INPUT', 'SMALL'],
    'navigation width control retains the Stable label/output/range/help order');
  const homeRow = engine.element.querySelector('[data-tle-setting="record-preview-enabled"]').closest('label');
  assert.equal(homeRow.style.marginTop, '10px');
  assert.equal(homeRow.style.gap, '10px');
  const hamburgerRow = engine.element.querySelector('[data-tle-setting="pc-hamburger"]').closest('label');
  assert.equal(hamburgerRow.style.marginTop, '10px');
  const chatToolsRow = engine.element.querySelector('[data-tle-setting="chat-tools-enabled"]').closest('label');
  const maskRow = engine.element.querySelector('[data-tle-setting="mask-hero-enabled"]').closest('label');
  const fadePaddingRow = engine.element.querySelector('[data-tle-setting="chat-fade-bottom-padding"]').closest('label');
  assert.equal(chatToolsRow.style.marginTop, '10px');
  assert.equal(maskRow.style.marginTop, '12px');
  assert.equal(fadePaddingRow.style.marginLeft, '24px');
  assert.equal(fadePaddingRow.nextElementSibling.style.marginLeft, '24px');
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
  assert.match(engine.element.querySelector('[data-tle-engine-status]').textContent, /欢迎界面/);
  shortcutDestination.value = 'chat';
  shortcutDestination.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(chatShortcutDestination, 'chat');

  const defaultPageSelect = engine.element.querySelector('[data-tle-setting="chat-tools-default-page"]');
  assert.ok(defaultPageSelect);
  assert.equal(defaultPageSelect.value, 'recent');
  assert.deepEqual([...defaultPageSelect.options].map(option => option.textContent), ['最近聊天', '楼层侠', '配套侠']);
  defaultPageSelect.value = 'session.companion';
  defaultPageSelect.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(chatToolsDefaultPage, 'session.companion');
  assert.match(engine.element.querySelector('[data-tle-engine-status]').textContent, /下次打开时将默认显示「配套侠」/);
  chatToolsPages.find(page => page.id === 'session.companion').visible = false;
  engine.refresh();
  assert.equal([...defaultPageSelect.options].find(option => option.value === 'session.companion').disabled, true,
    'an unavailable page remains visible as a disabled saved preference');
  assert.equal(defaultPageSelect.value, 'session.companion');
  chatToolsPages.find(page => page.id === 'session.companion').visible = true;
  engine.refresh();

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
  assert.equal(engine.element.querySelector('[data-tle-engine-status]').textContent, '导航显示模式已更新。');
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
  assert.equal(window.getComputedStyle(engine.element).display, 'block', 'Engine Hub restores the Stable 0.3.369 block drawer surface');
  const stableHeader = engine.element.querySelector('.tle-header');
  assert.equal(stableHeader.children.length, 2, 'Engine Hub restores the original two-item header');
  assert.equal(stableHeader.children[0].classList.contains('tle-title'), true);
  assert.equal(stableHeader.children[1].tagName, 'SMALL');
  const stableHeaderStyle = window.getComputedStyle(stableHeader);
  assert.equal(stableHeaderStyle.flexDirection, 'column');
  assert.equal(stableHeaderStyle.alignItems, 'flex-start');
  assert.equal(stableHeaderStyle.justifyContent, 'center');
  assert.equal(stableHeaderStyle.gap, '8px');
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
  assert.match(engine.element.querySelector('[data-tle-engine-status]').textContent, /检查完成/);

  engine.close();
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
  // Native host closure is handled by the drawer observer without a custom close button.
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
  assert.equal(window.document.getElementById('tle-engine-panel-style'), null);
  assert.equal(window.document.querySelector('[class*="tle-v3-engine-panel"]'), null);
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
  assert.equal(report.reportVersion, 2);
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


test('registration, failed replacement and subsequent removal of a package toggle follow the active definition', async () => {
  const runtime = createCoreRuntime();
  let starts = 0;
  const spec = { version: 1, section: 'layout', label: '注册测试', help: '说明' };
  const def = { id: 'demo', apiVersion: 3, version: '1.0.0', enabledByDefault: false,
    engineToggle: spec, init() { starts++; } };
  runtime.register(def);
  spec.label = 'changed after registration';
  assert.equal(runtime.getEngineToggle('demo').label, '注册测试');
  assert.equal(starts, 0);
  await runtime.start('demo');
  await assert.rejects(runtime.replace('demo', { ...def, version: '1.0.1',
    engineToggle: { ...spec, label: 'bad' }, init() { throw new Error('startup failed'); } }));
  assert.equal(runtime.getEngineToggle('demo').label, '注册测试');
  assert.equal(runtime.getStatus('demo').status, 'active');
  await runtime.replace('demo', { ...def, version: '1.0.2', engineToggle: undefined });
  assert.equal(runtime.getEngineToggle('demo'), null);
  await runtime.destroy();
});
