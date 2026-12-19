import { createStartupPerformanceTrace } from './startup-performance.js';
import { createTLEPerformanceSampler } from './performance-sampler.js';

// These user-selected enhancements are not required for the Core layout to start.
// Package manifests still verify every distributed artifact.
export const isOptionalGroupingPackage = id => id === 'regex.grouping' || id === 'preset.grouping' || id === 'world-info.layout';

const TEST_STARTUP_SAMPLE_KEY = 'tle.test.startupPerformanceSampleOnce';

function consumeTestStartupSampleRequest(hostWindow) {
  try {
    if (!hostWindow?.__TLE_REMOTE_LOADER_TEST_V1__) return false;
    const storage = hostWindow.localStorage;
    if (storage?.getItem(TEST_STARTUP_SAMPLE_KEY) !== 'true') return false;
    try { storage.removeItem(TEST_STARTUP_SAMPLE_KEY); }
    catch { try { storage.setItem(TEST_STARTUP_SAMPLE_KEY, 'false'); } catch {} }
    return true;
  } catch { return false; }
}

export function recordCoreStartupRegistration(hostWindow, startupHandle) {
  let diagnostics = null;
  try { diagnostics = hostWindow?.__TLE_REMOTE_LOADER_DIAGNOSTICS__ || null; } catch {}
  if (!diagnostics || typeof diagnostics !== 'object') return false;
  let instance = null;
  try { instance = hostWindow.__TAVERN_LAYOUT_ENGINE_V02__ || null; } catch {}
  diagnostics.coreRegistration = Object.freeze({
    observed: instance === startupHandle?.pendingApi,
    registeredVersion: instance?.version || null,
    defaultViewMatches: (() => {
      try { return hostWindow.document?.defaultView === hostWindow; } catch { return false; }
    })(),
  });
  return true;
}

export function recordCoreStartupError(hostWindow, error) {
  let diagnostics = null;
  try { diagnostics = hostWindow?.__TLE_REMOTE_LOADER_DIAGNOSTICS__ || null; } catch {}
  if (!diagnostics || typeof diagnostics !== 'object') return false;
  diagnostics.coreStartupError = Object.freeze({
    name: String(error?.name || 'Error').slice(0, 80),
    message: String(error?.message || error || '未知错误').slice(0, 1200),
    at: new Date().toISOString(),
  });
  return true;
}

export function startTLECore(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  const globalKey = String(options.globalKey || '__TAVERN_LAYOUT_ENGINE_V02__');
  const version = String(options.version || '');
  const requiredPackageIds = Array.isArray(options.requiredPackageIds)
    ? [...new Set(options.requiredPackageIds.map(value => String(value || '').trim()).filter(Boolean))]
    : [];
  const AbortControllerCtor = options.AbortController || hostWindow?.AbortController || globalThis.AbortController;
  if (!hostWindow || !hostDocument || !version || !requiredPackageIds.length ||
      typeof AbortControllerCtor !== 'function' ||
      typeof options.resolveHostAdapter !== 'function' ||
      typeof options.createCore !== 'function' ||
      typeof options.createPackageUpdater !== 'function' ||
      typeof options.resolvePackageFeed !== 'function') throw new Error('[TLE Core v3] 启动参数或宿主能力不完整。');

  const startupTrace = options.startupTrace || createStartupPerformanceTrace(hostWindow, version);
  const controller = new AbortControllerCtor();
  const performanceSampler = options.performanceSampler
    || createTLEPerformanceSampler(hostWindow, () => version);
  const previous = hostWindow[globalKey] || null;
  const pendingState = { destroyed: true, ready: false };
  let core = null;
  let exposedCore = null;
  let settled = false;
  let resolveReady;
  let rejectReady;
  const ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
  ready.catch(() => {});
  function assertActive() {
    if (controller.signal.aborted) {
      const error = new Error('[TLE Core v3] 启动已取消。');
      error.name = 'AbortError';
      throw error;
    }
  }
  async function destroyPending() {
    if (!controller.signal.aborted) controller.abort();
    pendingState.destroyed = true;
    pendingState.ready = false;
    if (core) {
      if (core.state) core.state.ready = false;
      try { await core.destroy(); } finally { try { performanceSampler.destroy(); } catch {} }
      return true;
    }
    try { performanceSampler.destroy(); } catch {}
    return true;
  }
  const pendingApi = Object.freeze({
    version, apiVersion: 3, remoteLoaderManaged: true, ready,
    state: pendingState, hostWindow, hostDocument, destroy: destroyPending,
  });
  // Test Loader 0.3.9 waits for ready; older Test Loaders fail closed on this placeholder.
  hostWindow[globalKey] = pendingApi;

  // Explicit one-shot Test-only opt-in. Start the existing bounded sampler before
  // package restore so buffered:false Long Task / LoAF observers see startup work.
  if (consumeTestStartupSampleRequest(hostWindow)) {
    try {
      startupTrace.measure('core.startup-performance-sampler.start', () => performanceSampler.start());
    } catch {}
  }

  const startup = (async () => {
    try {
      assertActive();
      const hostAdapter = await startupTrace.measure('core.host-adapter.resolve', () => options.resolveHostAdapter(hostWindow, hostDocument));
      assertActive();
      const packageFeed = startupTrace.measure('core.package-feed.resolve', () => options.resolvePackageFeed(hostWindow));
      const packageUpdater = startupTrace.measure('core.package-updater.create', () => options.createPackageUpdater({
        hostWindow,
        hostDocument,
        ...packageFeed,
        coreVersion: version,
        startupTrace,
        startupSignal: controller.signal,
        onVerifiedModuleSource: (url, id, moduleVersion) => {
          performanceSampler.registerVerifiedModuleSource(url, id, moduleVersion);
        },
      }));
      // Retire the old owner before starting any v3 package. On failure, the
      // channel Loader restores its verified LKG artifact; runtimes never overlap.
      if (previous && previous.state?.destroyed !== true) {
        if (typeof previous.destroy !== 'function') throw new Error('[TLE Core v3] 旧 Core 缺少 destroy()；拒绝并行启动两个运行时。');
        await startupTrace.measure('core.previous-runtime.destroy', () => previous.destroy());
        assertActive();
        if (previous.state && previous.state.destroyed !== true) {
          throw new Error('[TLE Core v3] 旧 Core 未确认销毁；拒绝启动第二个运行时。');
        }
      }
      const coreState = { destroyed: false, ready: false };
      core = startupTrace.measure('core.runtime.create', () => options.createCore({
        hostWindow, hostDocument, hostAdapter, scriptWindow: options.scriptWindow || hostWindow, version,
        rootId: 'tle-v3-root-' + version.replaceAll('.', '-'),
        staged: true, ready, state: coreState, performanceSampler, startupTrace,
      }));
      if (!core || typeof core.setPackageUpdater !== 'function' ||
          typeof core.restorePackages !== 'function' || typeof core.updatePackages !== 'function' ||
          typeof core.getStatus !== 'function' || typeof core.activate !== 'function' ||
          typeof core.destroy !== 'function') throw new Error('[TLE Core v3] Core runtime 未提供完整的启动契约。');
      exposedCore = Object.freeze({
        ...core,
        destroy: async () => {
          if (!controller.signal.aborted) controller.abort();
          return core.destroy();
        },
      });
      hostWindow[globalKey] = exposedCore;
      core.setPackageUpdater(packageUpdater);
      let restoreError = null;
      let restoreResult = null;
      try { restoreResult = await startupTrace.measure('core.packages.restore', () => core.restorePackages()); }
      catch (error) { restoreError = error; }
      assertActive();

      const checkUnavailable = () => startupTrace.measure('core.required-package-check', () => requiredPackageIds.filter(id => {
        if (isOptionalGroupingPackage(id)) return false;
        const status = core.getStatus(id);
        return !status || (status.enabled !== false && status.status !== 'active');
      }));
      let unavailable = checkUnavailable();
      let updateError = null;
      let updateResult = null;
      let updateWasRequiredForStartup = false;

      // A verified LKG cache is sufficient for a warm start. Only block on the
      // remote feed when cache restore left a required package unavailable.
      if (unavailable.length) {
        updateWasRequiredForStartup = true;
        try { updateResult = await startupTrace.measure('core.packages.update', () => core.updatePackages()); }
        catch (error) { updateError = error; }
        assertActive();
        unavailable = checkUnavailable();
      }

      const navigation = core.getStatus('navigation');
      if (unavailable.length || navigation?.status !== 'active') {
        const details = unavailable.length ? '未就绪功能包：' + unavailable.join(', ') : '侧边导航未进入 active 状态';
        const failures = [...(restoreResult?.failed || []), ...(updateResult?.failed || [])];
        const failureGroups = new Map();
        for (const item of failures) {
          const id = String(item?.id || 'unknown-package');
          const reason = String(item?.error || item?.message || '未知错误').slice(0, 180);
          if (!failureGroups.has(reason)) failureGroups.set(reason, new Set());
          failureGroups.get(reason).add(id);
        }
        const packageFailureDetails = [...failureGroups]
          .map(([reason, ids]) => [...ids].join(', ') + '：' + reason)
          .join('；');
        const diagnostics = [
          restoreError ? '缓存恢复错误：' + String(restoreError?.message || restoreError) : '',
          updateError ? '远程更新错误：' + String(updateError?.message || updateError) : '',
          packageFailureDetails ? '功能包错误：' + packageFailureDetails : '',
        ].filter(Boolean).join('；');
        throw new Error('[TLE Core v3] 必需功能包未通过启动检查：' + details +
          (diagnostics ? '；诊断：' + diagnostics : ''));
      }

      const updateFailureDetail = (error, result) => error?.message ||
        result?.failed?.map(item => item.id + ': ' + (item.error || item.message || '更新失败')).join('；') ||
        '使用已验证的 LKG 功能包继续运行';
      const warnUpdateFailure = (error, result) => {
        if (core?.state?.destroyed || controller.signal.aborted) return;
        if (!error && !result?.failed?.length) return;
        try {
          options.onWarning?.('[TLE Core v3] 远程更新未完全成功，已验证的功能包仍然健康：' +
            updateFailureDetail(error, result));
        } catch {}
      };

      const startupFailures = [...(restoreResult?.failed || []), ...(updateResult?.failed || [])];
      if (restoreError || updateError || startupFailures.length) {
        warnUpdateFailure(updateError || restoreError, { failed: startupFailures });
      }

      startupTrace.measure('core.activate', () => core.activate());
      core.state.ready = true;
      startupTrace.finishCoreReady();
      settled = true;
      resolveReady(true);
      try { packageUpdater?.startDeferredOptionalPackages?.(core); }
      catch (error) {
        try {
          options.onWarning?.('[TLE Core v3] 可选功能包延迟启动调度失败：' +
            String(error?.message || error).slice(0, 240));
        } catch {}
      }

      // On warm starts, remote package checks run after Core Ready. The
      // verified local packages stay usable even if the network is slow.
      if (!updateWasRequiredForStartup) {
        try {
          const backgroundUpdate = startupTrace.measure(
            'core.packages.update.background',
            () => core.updatePackages(),
          );
          Promise.resolve(backgroundUpdate).then(
            result => warnUpdateFailure(null, result),
            error => warnUpdateFailure(error, null),
          );
        } catch (error) {
          warnUpdateFailure(error, null);
        }
      }
      return exposedCore;
    } catch (error) {
      try { startupTrace.record('core.startup-failed', 0, { status: 'failed' }); } catch {}
      try {
        if (core) {
          if (core.state) core.state.ready = false;
          await core.destroy();
        } else {
          pendingState.destroyed = true;
          pendingState.ready = false;
        }
      } catch {}
      try { performanceSampler.destroy(); } catch {}
      if (hostWindow[globalKey] === pendingApi || hostWindow[globalKey] === exposedCore) {
        if (previous) hostWindow[globalKey] = previous;
        else { try { delete hostWindow[globalKey]; } catch { hostWindow[globalKey] = null; } }
      }
      if (!settled) { settled = true; rejectReady(error); }
      try { options.onError?.(error); } catch {}
      return null;
    }
  })();
  return Object.freeze({ ready, startup, cancel: destroyPending, pendingApi, performance: startupTrace });
}
