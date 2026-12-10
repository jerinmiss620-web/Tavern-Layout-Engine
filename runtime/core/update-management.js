import { readUpdateHistory } from './update-history.js';

const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
const LOADER_STATE_EVENT = 'tle-loader-state-change';
const BOOTSTRAP_STATE_EVENT = 'tle-loader-bootstrap-state-change';

function normalizeVersion(value) {
  const version = String(value || '').trim();
  return VERSION_PATTERN.test(version) ? version : null;
}

function compareVersions(left, right) {
  const a = String(left || '').split(/[+-]/, 1)[0].split('.').map(value => Number(value) || 0);
  const b = String(right || '').split(/[+-]/, 1)[0].split('.').map(value => Number(value) || 0);
  for (let index = 0; index < 3; index += 1) {
    if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) > (b[index] || 0) ? 1 : -1;
  }
  return 0;
}

function safeCall(callback, fallback = null) {
  try { return typeof callback === 'function' ? callback() : fallback; }
  catch { return fallback; }
}

function safeStatusText(value, limit = 240) {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').slice(0, limit);
}

export function createUpdateManagementService(options = {}) {
  const hostWindow = options.hostWindow || null;
  const getCoreVersion = typeof options.getCoreVersion === 'function'
    ? options.getCoreVersion : () => hostWindow?.__TAVERN_LAYOUT_ENGINE_V02__?.version || null;
  const onChange = typeof options.onChange === 'function' ? options.onChange : () => {};
  let destroyed = false;
  let testCandidate = null;
  let lastCoreCheckAt = null;
  const now = typeof options.now === 'function' ? options.now : () => new Date().toISOString();

  function getActiveLoader() {
    let testLoader = null;
    let stableLoader = null;
    try { testLoader = hostWindow?.__TLE_REMOTE_LOADER_TEST_V1__ || null; } catch {}
    try { stableLoader = hostWindow?.__TLE_REMOTE_LOADER_STABLE_V1__ || null; } catch {}

    // Match Core Package Channel selection: an active Test Loader takes precedence.
    if (testLoader?.channel === 'test' &&
        typeof testLoader.checkRemote === 'function' &&
        typeof testLoader.destroy === 'function' &&
        testLoader.diagnostics &&
        testLoader.diagnostics.destroyed !== true) {
      return { channel: 'test', api: testLoader, diagnostics: testLoader.diagnostics };
    }
    if (stableLoader?.channel === 'stable' &&
        typeof stableLoader.getInfo === 'function' &&
        typeof stableLoader.checkRemote === 'function') {
      return { channel: 'stable', api: stableLoader, diagnostics: stableLoader.diagnostics || null };
    }
    return null;
  }

  function getBootstrap() {
    try {
      const bootstrap = hostWindow?.__TLE_REMOTE_BOOTSTRAP_V1__ || null;
      return bootstrap && typeof bootstrap.getInfo === 'function' ? bootstrap : null;
    } catch { return null; }
  }

  function getStatus() {
    const loader = getActiveLoader();
    const bootstrap = getBootstrap();
    const loaderInfo = loader?.channel === 'stable'
      ? safeCall(loader.api.getInfo?.bind(loader.api), {})
      : loader?.diagnostics || {};
    const bootstrapInfo = bootstrap
      ? safeCall(bootstrap.getInfo.bind(bootstrap), {}) || {}
      : {};
    const coreVersion = normalizeVersion(
      safeCall(getCoreVersion, null) ||
      hostWindow?.__TAVERN_LAYOUT_ENGINE_V02__?.version ||
      loaderInfo.currentVersion ||
      loaderInfo.activeVersion
    );
    const loaderVersion = normalizeVersion(
      loader?.api?.version || loaderInfo.loaderVersion || loaderInfo.version
    );
    const remoteCoreVersion = loader?.channel === 'test'
      ? normalizeVersion(testCandidate?.version)
      : normalizeVersion(loaderInfo.availableVersion);
    const updateAvailable = loader?.channel === 'test'
      ? Boolean(remoteCoreVersion && coreVersion && compareVersions(remoteCoreVersion, coreVersion) > 0)
      : loader?.channel === 'stable' && loaderInfo.updateAvailable === true;

    const autoUpdateSupported = Boolean(loader?.channel === 'stable'
      && typeof loader.api.setAutoUpdateEnabled === 'function');
    const autoUpdateEnabled = autoUpdateSupported ? loaderInfo.autoUpdateEnabled !== false : null;
    const autoRestoreAuthorized = loader?.channel === 'stable'
      ? loaderInfo.autoRestoreAuthorized === true
      : loader?.channel === 'test' && loaderInfo.autoRestoreAuthorized === true;
    const hasLastKnownGood = loader?.channel === 'stable'
      ? loaderInfo.hasLastKnownGood === true || loader.diagnostics?.cache?.lkg === true
      : loader?.channel === 'test' && loaderInfo.cache?.lkg === true;
    const hasPrevious = Boolean(loader?.diagnostics?.cache?.previous || loaderInfo.cache?.previous);
    const busy = Boolean(loaderInfo.busy || (loader?.channel === 'stable' && bootstrapInfo.busy));
    const bootstrapVersion = normalizeVersion(bootstrapInfo.bootstrapVersion || bootstrap?.version);
    const bootstrapCurrentLoaderVersion = normalizeVersion(bootstrapInfo.currentLoaderVersion);
    const bootstrapAvailableLoaderVersion = normalizeVersion(bootstrapInfo.availableLoaderVersion);
    const bootstrapUpdateAvailable = bootstrapInfo.updateAvailable === true;

    const canCheckCore = Boolean(loader && typeof loader.api.checkRemote === 'function');
    const canInstallCore = Boolean(updateAvailable && loader && typeof loader.api.loadRemote === 'function');
    const canAdoptCurrent = Boolean(loader?.channel === 'stable' &&
      typeof loader.api.adoptCurrent === 'function' &&
      !autoRestoreAuthorized &&
      remoteCoreVersion && coreVersion && remoteCoreVersion === coreVersion);
    const canRollback = Boolean(loader && typeof loader.api.rollback === 'function' && hasPrevious);
    const canCheckLoader = Boolean(loader?.channel === 'stable' && bootstrap
      && typeof bootstrap.checkRemote === 'function');
    const canInstallLoader = Boolean(loader?.channel === 'stable' && bootstrapUpdateAvailable
      && typeof bootstrap?.loadRemote === 'function');

    const loaderLabel = loader
      ? (loader.channel === 'test' ? 'Test Loader v' : 'Stable Loader v') + (loaderVersion || '未知')
      : '未连接';
    let bootstrapLabel = bootstrap
      ? 'Bootstrap v' + (bootstrapVersion || '未知') + '（固定）'
      : '未连接';
    if (bootstrap && loader?.channel === 'test') {
      bootstrapLabel += ' · Test Loader 独立运行';
    } else if (bootstrap && loader?.channel === 'stable') {
      bootstrapLabel += ' · Stable Loader ' + (bootstrapCurrentLoaderVersion ? 'v' + bootstrapCurrentLoaderVersion : '未运行');
      if (bootstrapAvailableLoaderVersion) bootstrapLabel += ' · GitHub v' + bootstrapAvailableLoaderVersion;
    }

    const lastStatus = loaderInfo.lastStatus || null;
    const lastStatusMessage = safeStatusText(lastStatus?.message || '', 220);
    const bootstrapStatusMessage = safeStatusText(bootstrapInfo.lastStatus?.message || '', 180);
    const statusParts = [
      loaderLabel,
      coreVersion ? 'Core v' + coreVersion : 'Core 版本未识别',
      loader?.channel === 'test' ? 'Test 通道' : loader?.channel === 'stable' ? 'Stable 通道' : 'Loader 未连接',
      autoRestoreAuthorized ? '自动恢复已授权' : '自动恢复未授权',
      hasLastKnownGood ? 'LKG 已缓存' : 'LKG 未缓存',
      hasPrevious ? '有上一版本回滚缓存' : '无上一版本回滚缓存',
      lastStatusMessage,
      loader?.channel === 'stable' && bootstrapStatusMessage ? 'Bootstrap：' + bootstrapStatusMessage : '',
    ].filter(Boolean);

    let policyText = '未检测到活动 Loader。不会自动安装、切换通道或修改 Bootstrap。';
    if (loader?.channel === 'test') {
      policyText = 'Test Loader 0.3.9 不支持静默自动安装或自更新；检查 Test Core 时可能弹出原生确认框。当前不提供 Stable Loader 更新操作。Bootstrap 1.0.6 保持固定。';
    } else if (loader?.channel === 'stable') {
      policyText = 'Stable Loader 可自动安装已校验的 Stable Core 更新（默认开启）；关闭后仍可手动检查与安装。Loader 自更新由固定 Bootstrap 1.0.6 执行；Bootstrap 本身不会更新。';
    }

    return Object.freeze({
      channel: loader?.channel || 'unavailable',
      coreVersion,
      remoteCoreVersion,
      updateAvailable,
      loaderVersion,
      loaderLabel,
      bootstrapVersion,
      bootstrapLabel,
      bootstrapCurrentLoaderVersion,
      bootstrapAvailableLoaderVersion,
      bootstrapUpdateAvailable,
      autoUpdateSupported,
      autoUpdateEnabled,
      autoRestoreAuthorized,
      hasLastKnownGood,
      hasPrevious,
      busy,
      lastStatusMessage,
      lastStatusKind: lastStatus?.kind || null,
      checkedAt: loaderInfo.checkedAt || lastCoreCheckAt || null,
      canCheckCore,
      canInstallCore,
      canAdoptCurrent,
      canRollback,
      canCheckLoader,
      canInstallLoader,
      coreCheckLabel: loader?.channel === 'test' ? '检查／安装 Test Core' : '检查 Core 更新',
      coreInstallLabel: remoteCoreVersion ? '安装 Core v' + remoteCoreVersion : '安装 Core 更新',
      loaderCheckLabel: '检查 Stable Loader 更新',
      loaderInstallLabel: bootstrapAvailableLoaderVersion
        ? '更新 Stable Loader v' + bootstrapAvailableLoaderVersion : '更新 Stable Loader',
      policyText,
      statusText: statusParts.join(' · ').slice(0, 700),
    });
  }

  function notify() {
    if (destroyed) return;
    try { onChange(getStatus()); } catch {}
  }

  async function checkCoreUpdate() {
    if (destroyed) return { ok: false, message: '更新管理服务已销毁。' };
    const loader = getActiveLoader();
    if (!loader) return { ok: false, message: '没有可用的 Stable/Test Loader。' };
    try {
      const candidate = await loader.api.checkRemote();
      if (!destroyed) lastCoreCheckAt = now();
      if (loader.channel === 'test') {
        testCandidate = candidate && normalizeVersion(candidate.version) ? candidate : null;
      }
      notify();
      const status = getStatus();
      return {
        ok: true,
        updateAvailable: status.updateAvailable,
        remoteVersion: status.remoteCoreVersion,
        message: status.updateAvailable
          ? '发现 Core v' + status.remoteCoreVersion + ' 更新。'
          : 'Core 更新检查完成；当前没有可用的新版本。',
      };
    } catch (error) {
      notify();
      return { ok: false, message: 'Core 更新检查失败：' + safeStatusText(error?.message || error, 220) };
    }
  }

  async function installCoreUpdate() {
    if (destroyed) return { ok: false, message: '更新管理服务已销毁。' };
    const loader = getActiveLoader();
    if (!loader || !getStatus().canInstallCore) {
      return { ok: false, message: '当前没有可安装的 Core 更新。' };
    }
    try {
      const result = await loader.api.loadRemote();
      if (loader.channel === 'test' && result !== false) testCandidate = null;
      notify();
      return {
        ok: result !== false,
        message: result === false ? 'Loader 未完成 Core 更新。' : 'Core 更新已交由 Loader 执行。',
      };
    } catch (error) {
      notify();
      return { ok: false, message: 'Core 更新失败：' + safeStatusText(error?.message || error, 220) };
    }
  }

  async function adoptCurrent() {
    if (destroyed) return { ok: false, message: '更新管理服务已销毁。' };
    const loader = getActiveLoader();
    if (loader?.channel !== 'stable' || !getStatus().canAdoptCurrent) {
      return { ok: false, message: '当前 Stable Core 不满足接管条件；不会修改正在运行的 Core。' };
    }
    try {
      const result = await loader.api.adoptCurrent();
      notify();
      return { ok: result === true, message: result === true ? '当前 Core 已交给 Stable Loader 管理。' : 'Loader 未完成接管。' };
    } catch (error) {
      notify();
      return { ok: false, message: 'Loader 接管失败：' + safeStatusText(error?.message || error, 220) };
    }
  }

  async function checkLoaderUpdate() {
    if (destroyed) return { ok: false, message: '更新管理服务已销毁。' };
    const loader = getActiveLoader();
    const bootstrap = getBootstrap();
    if (loader?.channel !== 'stable' || !bootstrap || typeof bootstrap.checkRemote !== 'function') {
      return { ok: false, message: '当前 Test 通道不执行 Stable Loader 更新检查。' };
    }
    try {
      await bootstrap.checkRemote();
      notify();
      const status = getStatus();
      return {
        ok: true,
        updateAvailable: status.bootstrapUpdateAvailable,
        message: status.bootstrapUpdateAvailable
          ? '发现 Stable Loader v' + status.bootstrapAvailableLoaderVersion + ' 更新。'
          : 'Stable Loader 更新检查完成；当前没有可用的新版本。',
      };
    } catch (error) {
      notify();
      return { ok: false, message: 'Loader 更新检查失败：' + safeStatusText(error?.message || error, 220) };
    }
  }

  async function installLoaderUpdate() {
    if (destroyed) return { ok: false, message: '更新管理服务已销毁。' };
    const loader = getActiveLoader();
    const bootstrap = getBootstrap();
    if (loader?.channel !== 'stable' || !bootstrap || !getStatus().canInstallLoader) {
      return { ok: false, message: '当前没有可安装的 Stable Loader 更新。' };
    }
    try {
      const result = await bootstrap.loadRemote();
      notify();
      return { ok: result !== false, message: result === false ? 'Bootstrap 未完成 Loader 更新。' : 'Loader 更新已交由固定 Bootstrap 执行。' };
    } catch (error) {
      notify();
      return { ok: false, message: 'Loader 更新失败：' + safeStatusText(error?.message || error, 220) };
    }
  }

  async function rollback() {
    if (destroyed) return { ok: false, message: '更新管理服务已销毁。' };
    const loader = getActiveLoader();
    if (!loader || !getStatus().canRollback) return { ok: false, message: '没有可验证的上一版本缓存。' };
    try {
      const result = await loader.api.rollback();
      notify();
      return { ok: result !== false, message: result === false ? 'Loader 未完成回滚。' : '已请求 Loader 恢复上一份已验证版本。' };
    } catch (error) {
      notify();
      return { ok: false, message: 'Core 回滚失败：' + safeStatusText(error?.message || error, 220) };
    }
  }

  function setAutoUpdateEnabled(enabled) {
    if (destroyed) return { ok: false, message: '更新管理服务已销毁。' };
    const loader = getActiveLoader();
    if (loader?.channel !== 'stable' || typeof loader.api.setAutoUpdateEnabled !== 'function') {
      return { ok: false, message: '当前 Test Loader 不支持静默自动安装。' };
    }
    try {
      const requested = Boolean(enabled);
      const result = loader.api.setAutoUpdateEnabled(requested);
      const succeeded = result === undefined || result === requested;
      notify();
      return {
        ok: succeeded,
        enabled: requested,
        message: requested ? '已开启 Stable 自动安装更新。' : '已关闭自动安装；仍可手动检查和安装。',
      };
    } catch (error) {
      notify();
      return { ok: false, message: '自动更新设置失败：' + safeStatusText(error?.message || error, 220) };
    }
  }

  async function getUpdateHistory() {
    if (destroyed) return [];
    const channel = getActiveLoader()?.channel;
    if (!channel) return [];
    const fetcher = options.fetcher || hostWindow?.fetch?.bind(hostWindow);
    const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(12000) : undefined;
    const entries = await readUpdateHistory(channel, fetcher, signal);
    if (destroyed || getActiveLoader()?.channel !== channel) return [];
    return entries;
  }

  function onLoaderStateChange() { notify(); }
  try { hostWindow?.addEventListener?.(LOADER_STATE_EVENT, onLoaderStateChange); } catch {}
  try { hostWindow?.addEventListener?.(BOOTSTRAP_STATE_EVENT, onLoaderStateChange); } catch {}

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    testCandidate = null;
    lastCoreCheckAt = null;
    try { hostWindow?.removeEventListener?.(LOADER_STATE_EVENT, onLoaderStateChange); } catch {}
    try { hostWindow?.removeEventListener?.(BOOTSTRAP_STATE_EVENT, onLoaderStateChange); } catch {}
    return true;
  }

  return Object.freeze({
    getStatus,
    getUpdateHistory,
    checkCoreUpdate,
    installCoreUpdate,
    adoptCurrent,
    checkLoaderUpdate,
    installLoaderUpdate,
    rollback,
    setAutoUpdateEnabled,
    destroy,
  });
}
