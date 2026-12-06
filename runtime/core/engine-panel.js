const STYLE_ID = 'tle-v3-engine-panel-style';

const STYLE = `
.tle-v3-engine-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: min(760px, calc(100vw - 28px));
  max-height: min(86dvh, 820px);
  margin: 5vh auto;
  padding: 18px;
  overflow: auto;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeChatTintColor, #25212a));
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 24%));
  border-radius: 14px;
  box-shadow: 0 14px 48px rgb(0 0 0 / 28%);
  z-index: 10050;
}
.tle-v3-engine-panel[hidden] { display: none !important; }
.tle-v3-engine-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.tle-v3-engine-panel-header h2 { margin: 0; font-size: 1.12rem; }
.tle-v3-engine-panel-header p { margin: 3px 0 0; font-size: .82rem; opacity: .68; }
.tle-v3-engine-panel-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.tle-v3-engine-panel-stat {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 20%));
  border-radius: 10px;
}
.tle-v3-engine-panel-stat small { opacity: .65; }
.tle-v3-engine-panel-stat strong { overflow-wrap: anywhere; }
.tle-v3-engine-panel-section { display: grid; gap: 8px; min-width: 0; }
.tle-v3-engine-panel-section h3 { margin: 0; font-size: .94rem; }
.tle-v3-engine-panel-field { display: grid; gap: 5px; min-width: 0; }
.tle-v3-engine-panel-field label { font-size: .82em; opacity: .72; }
.tle-v3-engine-panel-field select { width: 100%; min-width: 0; }
.tle-v3-engine-panel-modules { display: grid; gap: 5px; }
.tle-v3-engine-panel-module {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 16%));
  border-radius: 8px;
}
.tle-v3-engine-panel-module strong { min-width: 0; overflow-wrap: anywhere; }
.tle-v3-engine-panel-module small { display: block; margin-top: 2px; opacity: .65; }
.tle-v3-engine-panel-status { min-height: 1.3em; font-size: .82rem; opacity: .75; }
.tle-v3-engine-panel-actions { display: flex; flex-wrap: wrap; gap: 8px; }
@media (max-width: 560px) {
  .tle-v3-engine-panel { width: calc(100vw - 16px); margin: 8px auto; padding: 12px; }
  .tle-v3-engine-panel-summary { grid-template-columns: 1fr; }
}
`;

function makeNode(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

export function createEnginePanelUI(options = {}) {
  const hostWindow = options.hostWindow;
  const hostDocument = options.hostDocument || hostWindow?.document;
  const uiRoot = options.uiRoot;
  const surfaces = options.surfaces;
  const router = options.router;
  const navigation = options.navigation;
  if (!hostWindow || !hostDocument?.createElement || !uiRoot?.mount
    || !surfaces?.register || !surfaces?.acquireExclusive
    || !router?.register || !navigation?.register) {
    throw new Error('[TLE Engine Panel] 缺少 Core UI、Surface 或 Navigation 服务。');
  }

  const style = hostDocument.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE;
  hostDocument.head?.appendChild(style);

  const panel = makeNode(hostDocument, 'section', 'tle-v3-engine-panel');
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'false');
  panel.setAttribute('aria-label', 'TLE 控制中心');
  panel.dataset.tleEnginePanel = '';

  const header = makeNode(hostDocument, 'header', 'tle-v3-engine-panel-header');
  const heading = hostDocument.createElement('div');
  heading.append(
    makeNode(hostDocument, 'h2', '', 'Tavern Layout Engine'),
    makeNode(hostDocument, 'p', '', 'Core API v3 · Runtime 控制中心'),
  );
  const closeButton = makeNode(hostDocument, 'button', 'menu_button menu_button_icon');
  closeButton.type = 'button';
  closeButton.dataset.tleEngineClose = '';
  closeButton.setAttribute('aria-label', '关闭 TLE 控制中心');
  closeButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
  header.append(heading, closeButton);

  const summary = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-summary');
  const coreStat = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-stat');
  coreStat.append(makeNode(hostDocument, 'small', '', 'Core 版本'));
  const coreVersion = makeNode(hostDocument, 'strong', '', '读取中…');
  coreStat.appendChild(coreVersion);
  const apiStat = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-stat');
  apiStat.append(makeNode(hostDocument, 'small', '', 'Runtime API'));
  const apiVersion = makeNode(hostDocument, 'strong', '', 'v3');
  apiStat.appendChild(apiVersion);
  const loaderStat = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-stat');
  loaderStat.append(makeNode(hostDocument, 'small', '', 'Loader'));
  const loaderVersion = makeNode(hostDocument, 'strong', '', 'Remote Loader 管理');
  loaderStat.appendChild(loaderVersion);
  summary.append(coreStat, apiStat, loaderStat);

  const navigationSection = makeNode(hostDocument, 'section', 'tle-v3-engine-panel-section');
  navigationSection.appendChild(makeNode(hostDocument, 'h3', '', '侧边导航'));
  const navigationField = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-field');
  const navigationLabel = makeNode(hostDocument, 'label', '', '导航显示模式');
  const navigationMode = hostDocument.createElement('select');
  navigationMode.dataset.tleEngineNavigationMode = '';
  for (const [value, label] of [
    ['icons', '仅图标'],
    ['labels', '图标 + 文字'],
    ['info', '信息站'],
  ]) {
    const option = hostDocument.createElement('option');
    option.value = value;
    option.textContent = label;
    navigationMode.appendChild(option);
  }
  navigationLabel.htmlFor = 'tle-v3-engine-navigation-mode';
  navigationMode.id = 'tle-v3-engine-navigation-mode';
  navigationField.append(navigationLabel, navigationMode);
  navigationSection.appendChild(navigationField);

  const section = makeNode(hostDocument, 'section', 'tle-v3-engine-panel-section');
  section.appendChild(makeNode(hostDocument, 'h3', '', 'Runtime 功能包'));
  const modules = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-modules');
  section.appendChild(modules);

  const actions = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-actions');
  const refreshButton = makeNode(hostDocument, 'button', 'menu_button', '刷新状态');
  refreshButton.type = 'button';
  refreshButton.dataset.tleEngineRefresh = '';
  const updateButton = makeNode(hostDocument, 'button', 'menu_button', '检查并修复功能包');
  updateButton.type = 'button';
  updateButton.dataset.tleEngineUpdate = '';
  actions.append(refreshButton, updateButton);
  const status = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-status');
  status.setAttribute('role', 'status');
  panel.append(header, summary, navigationSection, section, actions, status);

  let destroyed = false;
  let busy = false;
  let lease = null;
  const unmount = uiRoot.mount('engine-hub', panel);
  const unregisterSurface = surfaces.register('engine-hub', panel);
  const unregisterRoute = router.register('engine-hub', open);
  const unregisterNavigation = navigation.register({
    id: 'engine-hub',
    label: 'TLE 控制中心',
    icon: 'tle-engine-mark',
    routeId: 'engine-hub',
    order: 5,
    placement: 'after-info',
  });

  function getLoaderLabel() {
    try {
      const testLoader = hostWindow.__TLE_REMOTE_LOADER_TEST_V1__;
      const stableLoader = hostWindow.__TLE_REMOTE_LOADER_STABLE_V1__;
      const info = testLoader?.getInfo?.() || stableLoader?.getInfo?.() || null;
      const version = info?.version || info?.loaderVersion || info?.diagnostics?.loaderVersion;
      const channel = info?.channel || info?.diagnostics?.channel;
      if (version) return 'v' + version + (channel ? ' · ' + channel : '');
    } catch {}
    return 'Remote Loader 管理';
  }

  function renderModules() {
    const result = typeof options.getModuleStatus === 'function' ? options.getModuleStatus() : [];
    const list = Array.isArray(result) ? result : [];
    modules.replaceChildren();
    if (!list.length) {
      modules.appendChild(makeNode(hostDocument, 'div', 'tle-v3-engine-panel-status', '当前尚未读取到功能包状态。'));
      return;
    }
    for (const item of list) {
      const row = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-module');
      const copy = hostDocument.createElement('div');
      const label = makeNode(hostDocument, 'strong', '', item.id || 'unknown');
      const meta = makeNode(hostDocument, 'small', '', [
        item.version ? 'v' + item.version : '',
        item.enabled === false ? '已停用' : '',
      ].filter(Boolean).join(' · ') || '版本信息未提供');
      copy.append(label, meta);
      const state = makeNode(hostDocument, 'span', '', item.status || (item.enabled === false ? 'inactive' : 'unknown'));
      row.append(copy, state);
      modules.appendChild(row);
    }
  }

  function refresh() {
    if (destroyed) return false;
    coreVersion.textContent = 'v' + String(options.getCoreVersion?.() || '—');
    apiVersion.textContent = 'v' + String(options.getApiVersion?.() || 3);
    loaderVersion.textContent = getLoaderLabel();
    navigationMode.value = navigation.getMode();
    renderModules();
    return true;
  }

  function open() {
    if (destroyed) return false;
    if (lease && !lease.released) return true;
    panel.hidden = false;
    try {
      lease = surfaces.acquireExclusive('engine-hub');
      refresh();
      status.textContent = 'Runtime 状态已刷新。';
      return true;
    } catch (error) {
      panel.hidden = true;
      lease = null;
      status.textContent = error?.message || '无法打开 TLE 控制中心。';
      return false;
    }
  }

  function close() {
    if (destroyed) return false;
    const wasOpen = Boolean(lease && !lease.released);
    panel.hidden = true;
    try { lease?.release?.(); } catch {}
    lease = null;
    return wasOpen;
  }

  async function update() {
    if (destroyed || busy) return false;
    if (typeof options.updatePackages !== 'function') {
      status.textContent = 'Package Updater 尚未就绪。';
      return false;
    }
    busy = true;
    updateButton.disabled = true;
    refreshButton.disabled = true;
    status.textContent = '正在检查并修复远程 Runtime 功能包…';
    try {
      const result = await options.updatePackages();
      const failed = Array.isArray(result?.failed) ? result.failed : [];
      status.textContent = failed.length
        ? '更新完成，但有 ' + failed.length + ' 个功能包失败；请查看诊断信息。'
        : '远程 Runtime 检查完成。';
      refresh();
      return failed.length === 0;
    } catch (error) {
      status.textContent = '更新失败：' + (error?.message || error);
      return false;
    } finally {
      busy = false;
      updateButton.disabled = false;
      refreshButton.disabled = false;
    }
  }

  navigationMode.addEventListener('change', () => {
    try {
      navigation.setMode(navigationMode.value);
      status.textContent = '导航显示模式已更新。';
    } catch (error) {
      navigationMode.value = navigation.getMode();
      status.textContent = error?.message || '导航显示模式更新失败。';
    }
  });

  const onClick = event => {
    if (event.target?.closest?.('[data-tle-engine-close]')) {
      event.preventDefault();
      close();
    } else if (event.target?.closest?.('[data-tle-engine-refresh]')) {
      event.preventDefault();
      refresh();
      status.textContent = 'Runtime 状态已刷新。';
    } else if (event.target?.closest?.('[data-tle-engine-update]')) {
      event.preventDefault();
      void update();
    }
  };
  panel.addEventListener('click', onClick);

  function destroy() {
    if (destroyed) return false;
    close();
    destroyed = true;
    panel.removeEventListener('click', onClick);
    try { unregisterNavigation?.(); } catch {}
    try { unregisterRoute?.(); } catch {}
    try { unregisterSurface?.(); } catch {}
    try { unmount?.(); } catch {}
    style.remove();
    return true;
  }

  return Object.freeze({ open, close, refresh, update, destroy, get element() { return panel; }, get isOpen() { return !panel.hidden; } });
}
