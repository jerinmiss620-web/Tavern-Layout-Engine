const ID_PATTERN = /^[a-z][a-z0-9.-]{0,63}$/;
const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

function round(value) {
  return Math.round(Math.max(0, Number(value) || 0) * 10) / 10;
}

function readLoader(hostWindow) {
  for (const key of ['__TLE_REMOTE_LOADER_TEST_V1__', '__TLE_REMOTE_LOADER_STABLE_V1__']) {
    let api = null;
    try { api = hostWindow?.[key] || null; } catch {}
    const diagnostics = api?.diagnostics || null;
    const startedAt = Date.parse(diagnostics?.startedAt || '');
    if (Number.isFinite(startedAt) && startedAt > 0) {
      return {
        version: VERSION_PATTERN.test(String(api?.version || '')) ? String(api.version) : null,
        channel: key.includes('_TEST_') ? 'test' : 'stable',
        startedAt,
        ready: api?.ready || null,
        diagnostics,
        injectionIdentity: diagnostics?.injectionIdentity ? { ...diagnostics.injectionIdentity } : null,
        loaderIdentity: diagnostics?.loaderIdentity ? { ...diagnostics.loaderIdentity } : null,
      };
    }
  }
  return null;
}

function cleanMetadata(input = {}) {
  const output = {};
  const packageId = String(input.packageId || '');
  const version = String(input.version || '');
  if (ID_PATTERN.test(packageId)) output.packageId = packageId;
  if (VERSION_PATTERN.test(version)) output.version = version;
  if (['indexeddb', 'network', 'lkg', 'memory', 'unknown'].includes(input.source)) output.source = input.source;
  if (['blob', 'jsdelivr', 'fastly', 'raw'].includes(input.route)) output.route = input.route;
  if (Number.isSafeInteger(input.bytes) && input.bytes >= 0) output.bytes = input.bytes;
  if (['success', 'failed', 'skipped', 'rollback'].includes(input.status)) output.status = input.status;
  return output;
}

export function createStartupPerformanceTrace(hostWindow, coreVersion = null) {
  const performance = hostWindow?.performance || globalThis.performance || null;
  const now = () => {
    try {
      if (typeof performance?.now === 'function') return Number(performance.now()) || 0;
    } catch {}
    return Date.now();
  };
  const wallStart = Date.now();
  const loader = readLoader(hostWindow);
  const loaderElapsed = loader ? Math.max(0, wallStart - loader.startedAt) : 0;
  const startedAtPerformance = now() - loaderElapsed;
  const coreEntryAt = now();
  const stages = [];
  let coreReadyAt = null;
  let loaderCompleteAt = null;
  let loaderCompletionStatus = null;

  function record(name, durationMs, metadata = {}, explicitStartOffset = null) {
    if (stages.length >= 256) return false;
    const safeName = String(name || '').replace(/[^a-z0-9._-]/gi, '').slice(0, 96);
    if (!safeName) return false;
    const duration = round(durationMs);
    const startOffsetMs = explicitStartOffset == null
      ? round(Math.max(0, now() - startedAtPerformance - duration))
      : round(explicitStartOffset);
    stages.push({ name: safeName, startOffsetMs, durationMs: duration, ...cleanMetadata(metadata) });
    return true;
  }

  function measure(name, callback, metadata = {}) {
    if (typeof callback !== 'function') throw new TypeError('Startup measurement callback must be a function.');
    const started = now();
    const startOffset = Math.max(0, started - startedAtPerformance);
    const finish = status => record(name, now() - started, { ...metadata, status }, startOffset);
    let result;
    try { result = callback(); }
    catch (error) { finish('failed'); throw error; }
    if (result && typeof result.then === 'function') {
      return result.then(value => { finish('success'); return value; }, error => { finish('failed'); throw error; });
    }
    finish('success');
    return result;
  }

  function finishCoreReady() {
    if (coreReadyAt !== null) return false;
    coreReadyAt = now();
    record('core.ready', 0, { status: 'success' }, coreReadyAt - startedAtPerformance);
    return true;
  }

  function finishLoaderReady(status = 'success') {
    if (loaderCompleteAt !== null) return false;
    loaderCompleteAt = now();
    loaderCompletionStatus = status === 'failed' ? 'failed' : 'success';
    record('loader.startup-complete', 0, { status: loaderCompletionStatus }, loaderCompleteAt - startedAtPerformance);
    return true;
  }

  if (loader?.ready && typeof loader.ready.then === 'function') {
    Promise.resolve(loader.ready).then(
      () => finishLoaderReady('success'),
      () => finishLoaderReady('failed'),
    );
  }

  record('loader.pre-core', loaderElapsed, { status: loader ? 'success' : 'skipped' }, 0);

  function snapshot() {
    const elapsedAtReportMs = round(now() - startedAtPerformance);
    const coreReadyMs = coreReadyAt === null ? null : round(coreReadyAt - startedAtPerformance);
    const loaderCompleteMs = loaderCompleteAt === null ? null : round(loaderCompleteAt - startedAtPerformance);
    const byPackage = new Map();
    for (const stage of stages) {
      if (stage.name !== 'runtime.package.init' || !stage.packageId) continue;
      const current = byPackage.get(stage.packageId) || {
        packageId: stage.packageId, version: stage.version || null, initMs: 0, initCount: 0, failedInits: 0,
      };
      current.initMs += stage.durationMs;
      current.initCount += 1;
      if (stage.status === 'failed') current.failedInits += 1;
      byPackage.set(stage.packageId, current);
    }
    // Stable Loader candidate exposes bounded startup-only records. Capture
    // them at snapshot time, since inject/restore complete after Core entry.
    const loaderStages = (Array.isArray(loader?.diagnostics?.startupStages)
      ? loader.diagnostics.startupStages.slice(0, 32) : [])
      .filter(item => typeof item?.name === 'string' && /^loader\.[a-z0-9.-]{1,80}$/.test(item.name)
        && Number.isFinite(item.startOffsetMs) && Number.isFinite(item.durationMs)
        && ['success', 'failed'].includes(item.status))
      .map(item => ({ name: item.name, startOffsetMs: round(item.startOffsetMs),
        durationMs: round(item.durationMs), status: item.status }));
    const combined = [...loaderStages, ...stages].slice(0, 256);
    const chronological = combined.map(item => ({ ...item })).sort((a, b) => a.startOffsetMs - b.startOffsetMs);
    const slowestStages = combined.map(item => ({ ...item })).sort((a, b) => b.durationMs - a.durationMs).slice(0, 24);
    const slowestPackages = [...byPackage.values()]
      .map(item => ({ ...item, initMs: round(item.initMs) }))
      .sort((a, b) => b.initMs - a.initMs);
    return {
      schemaVersion: 1,
      coreVersion: VERSION_PATTERN.test(String(coreVersion || '')) ? String(coreVersion) : null,
      loader: loader ? { channel: loader.channel, version: loader.version } : null,
      buildIdentity: loader ? {
        bundleSha256: /^[a-f0-9]{64}$/.test(loader.injectionIdentity?.sha256 || '') ? loader.injectionIdentity.sha256 : null,
        revision: Number.isSafeInteger(loader.injectionIdentity?.revision) ? loader.injectionIdentity.revision : null,
        bundleVersion: VERSION_PATTERN.test(loader.injectionIdentity?.version || '') ? loader.injectionIdentity.version : null,
        source: ['lkg', 'previous', 'update', 'rollback'].includes(loader.injectionIdentity?.source) ? loader.injectionIdentity.source : null,
        format: ['signed-bundle', 'legacy'].includes(loader.injectionIdentity?.format) ? loader.injectionIdentity.format : null,
        loaderSha256: /^[a-f0-9]{64}$/.test(loader.loaderIdentity?.sha256 || '') ? loader.loaderIdentity.sha256 : null,
        loaderSourceCommit: /^[a-f0-9]{40}$/.test(loader.loaderIdentity?.sourceCommit || '') ? loader.loaderIdentity.sourceCommit : null,
      } : null,
      startSource: loader ? 'loader.diagnostics.startedAt' : 'core.entry.fallback',
      loaderToCoreEntryMs: round(coreEntryAt - startedAtPerformance),
      coreToReadyMs: coreReadyAt === null ? null : round(coreReadyAt - coreEntryAt),
      totalToCoreReadyMs: coreReadyMs,
      loaderStartupTotalMs: loaderCompleteMs,
      postCoreReadyLoaderMs: coreReadyAt !== null && loaderCompleteAt !== null
        ? round(loaderCompleteAt - coreReadyAt) : null,
      loaderCompletionStatus,
      elapsedAtReportMs,
      stages: chronological,
      slowestStages,
      packages: slowestPackages,
      notes: [
        '起点来自 Loader diagnostics.startedAt；不包含酒馆助手在执行 Loader 前的脚本调度时间。',
        'Core ready 表示必需功能包已 active 且 Engine Hub UI Root 已激活；缓存满足启动条件时不等待远程更新。',
        '缓存可用时，远程功能包更新在 Core Ready 后后台执行，单独记录为 core.packages.update.background。',
        'Loader startup completion 单独记录 Loader 自身的收尾阶段，不代表后台功能包更新已经结束。',
        '网络、缓存与模块 init 分阶段统计；本报告不推断 CPU 时间。',
        '热启动时当前版本缓存读取采用有界 IndexedDB 只读批次；单包 cache-read 记录请求响应，cache-batch-read 记录整批事务完成。',
      ],
    };
  }

  return Object.freeze({ measure, record, finishCoreReady, finishLoaderReady, snapshot });
}
