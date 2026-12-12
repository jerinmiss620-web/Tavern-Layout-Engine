import { compareVersions, validateCoreManifest, verifyCoreRecord } from './manifest.js';
import { createLoaderCache } from './cache.js';

const INSTANCE_KEY = '__TAVERN_LAYOUT_ENGINE_V02__';
const LOADER_KEY = '__TLE_REMOTE_LOADER_STABLE_V1__';
const BOOTSTRAP_KEY = '__TLE_REMOTE_BOOTSTRAP_V1__';
const AUTO_UPDATE_KEY = 'tle.loader.stable.autoUpdate.v1';
const AUTO_RESTORE_KEY = 'tle.loader.test.autoRestore.v1';
const MANIFEST_URL = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/main/latest.json';
const CHECK_INTERVAL = 6 * 60 * 60 * 1000;
const RETRY_INTERVAL = 60 * 1000;
const MAX_BYTES = 8 * 1024 * 1024;

export function createLoaderRuntime(options = {}) {
  const scriptWindow = options.scriptWindow;
  const hostWindow = options.hostWindow || scriptWindow?.parent;
  const scriptDocument = scriptWindow?.document;
  const hostDocument = hostWindow?.document;
  const version = String(options.version || '1.0.0');
  const fetcher = options.fetch || scriptWindow?.fetch?.bind(scriptWindow);
  const TextEncoderCtor = options.TextEncoder || scriptWindow?.TextEncoder || globalThis.TextEncoder;
  const AbortControllerCtor = options.AbortController || scriptWindow?.AbortController || globalThis.AbortController;
  const setTimer = scriptWindow?.setTimeout?.bind(scriptWindow) || setTimeout;
  const clearTimer = scriptWindow?.clearTimeout?.bind(scriptWindow) || clearTimeout;
  const digest = options.digest || (async source => {
    const subtle = hostWindow?.crypto?.subtle || scriptWindow?.crypto?.subtle || globalThis.crypto?.subtle;
    if (!subtle || typeof TextEncoderCtor !== 'function') throw new Error('当前环境没有可用的 SHA-256 实现。');
    const bytes = new TextEncoderCtor().encode(source);
    const result = await subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(result)].map(value => value.toString(16).padStart(2, '0')).join('');
  });
  const verify = record => verifyCoreRecord(record, { digest, TextEncoder: TextEncoderCtor, maxBytes: MAX_BYTES });
  const cache = options.cache || createLoaderCache({
    hostWindow, verify,
    onWarning: (message, error) => log('warn', message, error),
  });
  const manifestUrl = String(options.manifestUrl || MANIFEST_URL);
  const diagnostics = {
    version, channel: 'stable', startedAt: new Date().toISOString(),
    headless: true, busy: false, destroyed: false,
    activeVersion: null, availableVersion: null, updateAvailable: false,
    lastLoadMethod: null, lastStatus: null, remoteFailure: null,
    cache: { lkg: false, previous: false },
    autoRestoreAuthorized: false, autoUpdateEnabled: true, remoteCheckedAt: null,
  };

  if (!scriptWindow || !hostWindow || !scriptDocument || !hostDocument?.documentElement ||
      typeof fetcher !== 'function' || typeof AbortControllerCtor !== 'function') {
    throw new Error('[TLE Loader v1] 缺少宿主 window/document、fetch 或 AbortController。');
  }

  const controller = new AbortControllerCtor();
  let candidate = null;
  let busy = false;
  let closed = false;
  let checkTimer = 0;
  let checkPromise = null;
  let installing = false;
  const listeners = [];

  function log(method, message, error) {
    try { hostWindow.console?.[method]?.('[TLE Remote Loader v' + version + '] ' + message, error || ''); } catch {}
  }
  function notify() {
    try { hostWindow.dispatchEvent(new hostWindow.CustomEvent('tle-loader-state-change')); } catch {}
  }
  function setStatus(message, kind = 'info') {
    diagnostics.lastStatus = { message: String(message).slice(0, 1600), kind, at: new Date().toISOString() };
    notify();
    log(kind === 'error' ? 'error' : kind === 'warning' ? 'warn' : 'info', message);
  }
  function getStorage() {
    try { return hostWindow.localStorage || null; } catch { return null; }
  }
  function isAutoUpdateEnabled() {
    try { return getStorage()?.getItem(AUTO_UPDATE_KEY) !== 'false'; } catch { return true; }
  }
  function setAutoUpdateEnabled(enabled) {
    const storage = getStorage();
    if (!storage) throw new Error('宿主 localStorage 不可用，无法保存自动更新设置。');
    storage.setItem(AUTO_UPDATE_KEY, enabled ? 'true' : 'false');
    diagnostics.autoUpdateEnabled = isAutoUpdateEnabled();
    notify();
    try { hostWindow.dispatchEvent(new hostWindow.CustomEvent('tle-loader-auto-update-preference')); } catch {}
    setStatus(enabled ? '已开启自动更新。' : '已关闭自动更新；手动检查与安装仍可使用。');
    return diagnostics.autoUpdateEnabled;
  }
  function isAutoRestoreEnabled() {
    try { return getStorage()?.getItem(AUTO_RESTORE_KEY) === 'true'; } catch { return false; }
  }
  function setAutoRestore(enabled) {
    const storage = getStorage();
    if (!storage) throw new Error('宿主 localStorage 不可用，无法保存自动恢复设置。');
    storage.setItem(AUTO_RESTORE_KEY, enabled ? 'true' : 'false');
    diagnostics.autoRestoreAuthorized = isAutoRestoreEnabled();
    notify();
    return diagnostics.autoRestoreAuthorized;
  }
  function currentCore() {
    try { return hostWindow[INSTANCE_KEY] || null; } catch { return null; }
  }
  function isHealthy(core, expectedVersion) {
    return Boolean(core && core.version === expectedVersion &&
      core.ready !== false && core.state?.ready !== false && core.state?.destroyed === false &&
      core.hostWindow === hostWindow && core.hostDocument === hostDocument &&
      typeof core.destroy === 'function');
  }
  function getInfo() {
    const core = currentCore();
    return {
      loaderVersion: version,
      channel: 'stable',
      currentVersion: core?.version || null,
      availableVersion: candidate?.version || null,
      updateAvailable: Boolean(core && candidate && compareVersions(candidate.version, core.version) > 0),
      hasLastKnownGood: diagnostics.cache.lkg,
      autoRestoreAuthorized: isAutoRestoreEnabled(),
      autoUpdateEnabled: isAutoUpdateEnabled(),
      checkedAt: diagnostics.remoteCheckedAt,
      busy: busy || installing,
      lastStatus: diagnostics.lastStatus,
      lastLoadMethod: diagnostics.lastLoadMethod,
    };
  }
  function assertOpen() {
    if (closed || controller.signal.aborted) throw new Error('Loader 已关闭或请求已取消。');
  }
  function routesFor(url, mutable = false) {
    const prefix = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
    if (!String(url).startsWith(prefix)) throw new Error('下载地址不属于固定 TLE 仓库。');
    if (mutable) return [{ url, label: 'GitHub Raw' }];
    const tail = String(url).slice(prefix.length);
    const match = /^([a-f0-9]{40})\/(releases\/v\d+\.\d+\.\d+\/TLE\.js)$/.exec(tail);
    if (!match) throw new Error('Core 源码路径不是不可变 Commit 固定路径。');
    const path = 'jerinmiss620-web/Tavern-Layout-Engine@' + match[1] + '/' + match[2];
    return [
      { url: 'https://cdn.jsdelivr.net/gh/' + path, label: 'jsDelivr' },
      { url: 'https://fastly.jsdelivr.net/gh/' + path, label: 'Fastly' },
      { url, label: 'GitHub Raw' },
    ];
  }
  async function fetchText(url, stage, mutable = false) {
    const routes = routesFor(url, mutable);
    let lastError = null;
    for (const route of routes) {
      assertOpen();
      const requestController = new AbortControllerCtor();
      let timedOut = false;
      const abort = () => requestController.abort();
      const timer = setTimer(() => { timedOut = true; requestController.abort(); }, route.label === 'GitHub Raw' ? 18000 : 8000);
      controller.signal.addEventListener('abort', abort, { once: true });
      try {
        const response = await fetcher(route.url, {
          method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'follow',
          signal: requestController.signal,
        });
        assertOpen();
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const body = await response.text();
        assertOpen();
        if (timedOut) throw new Error('请求超时。');
        return body;
      } catch (error) {
        if (closed || controller.signal.aborted) throw error;
        lastError = new Error(stage + ' · ' + route.label + '：' + (error?.message || error));
      } finally {
        clearTimer(timer);
        controller.signal.removeEventListener('abort', abort);
      }
    }
    throw lastError || new Error(stage + ' 下载失败。');
  }
  async function checkRemoteOnce() {
    setStatus('正在检查 Core 版本清单……');
    const raw = await fetchText(manifestUrl + (manifestUrl.includes('?') ? '&' : '?') + '_tle=' + Date.now(),
      'Core 清单下载', true);
    assertOpen();
    const release = validateCoreManifest(JSON.parse(raw), { loaderVersion: version, maxBytes: MAX_BYTES });
    diagnostics.remoteCheckedAt = new Date().toISOString();
    const reusable = [candidate, await cache.read('lkg')].find(record => record &&
      ['version', 'source_commit', 'source_url', 'size_bytes', 'sha256'].every(key => record[key] === release[key]));
    let source = reusable?.source;
    if (typeof source !== 'string') source = await fetchText(release.source_url, 'Core 源码下载');
    const record = { ...release, source };
    await verify(record);
    candidate = record;
    diagnostics.availableVersion = record.version;
    diagnostics.updateAvailable = Boolean(currentCore() && compareVersions(record.version, currentCore().version) > 0);
    diagnostics.cache.lkg = Boolean(await cache.read('lkg'));
    diagnostics.cache.previous = Boolean(await cache.read('previous'));
    diagnostics.remoteFailure = null;
    setStatus('Core v' + record.version + ' 清单与源码校验通过。', 'success');
    return record;
  }
  function checkRemote() {
    if (closed) return Promise.resolve(null);
    if (checkPromise) return checkPromise;
    if (installing) return Promise.resolve(candidate);
    busy = true;
    diagnostics.busy = true;
    checkPromise = Promise.resolve().then(checkRemoteOnce).catch(error => {
      diagnostics.remoteFailure = { message: String(error?.message || error), at: new Date().toISOString() };
      setStatus('Core 更新检查失败，当前运行版本保持不变：' + (error?.message || error), 'warning');
      return null;
    }).finally(() => {
      busy = false;
      diagnostics.busy = false;
      checkPromise = null;
      notify();
    });
    notify();
    return checkPromise;
  }
  function sriFromHex(hex) {
    const bytes = [];
    for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    if (typeof scriptWindow.btoa !== 'function') throw new Error('SRI Base64 编码不可用。');
    return 'sha256-' + scriptWindow.btoa(binary);
  }
  function appendScript(src, integrity) {
    return new Promise((resolve, reject) => {
      const mount = scriptDocument.head || scriptDocument.documentElement;
      const script = scriptDocument.createElement('script');
      script.async = false;
      script.src = src;
      script.crossOrigin = 'anonymous';
      script.referrerPolicy = 'no-referrer';
      if (integrity) script.integrity = integrity;
      let settled = false;
      const finish = error => {
        if (settled) return;
        settled = true;
        clearTimer(timer);
        controller.signal.removeEventListener('abort', onAbort);
        script.onload = script.onerror = null;
        script.remove();
        if (error) reject(error); else resolve(true);
      };
      const onAbort = () => finish(new Error('Loader 已关闭。'));
      const timer = setTimer(() => finish(new Error('Core script 加载超时。')), 15000);
      controller.signal.addEventListener('abort', onAbort, { once: true });
      script.onload = () => finish(null);
      script.onerror = () => finish(new Error('Core script 加载失败或 SRI 校验未通过。'));
      try { mount.appendChild(script); } catch (error) { finish(error); }
    });
  }
  async function executeRecord(record, preferRemote = true) {
    await verify(record);
    assertOpen();
    if (typeof options.executeScript === 'function') {
      await options.executeScript(record, { preferRemote, hostWindow, hostDocument });
      return;
    }
    if (preferRemote) {
      try {
        await appendScript(routesFor(record.source_url)[0].url, sriFromHex(record.sha256));
        await waitForCore(record.version);
        return;
      } catch (error) { log('warn', '远程 script-src 或启动健康检查失败，改用已校验 Blob。', error); }
    }
    if (!scriptWindow.Blob || !scriptWindow.URL?.createObjectURL) throw new Error('Blob script 回退不可用。');
    const blob = new scriptWindow.Blob([record.source], { type: 'text/javascript;charset=utf-8' });
    const url = scriptWindow.URL.createObjectURL(blob);
    try {
      await appendScript(url, null);
      await waitForCore(record.version);
    } finally { scriptWindow.URL.revokeObjectURL(url); }
  }
  async function waitForCore(expectedVersion) {
    const deadline = Date.now() + Number(options.coreReadyTimeout || 15000);
    let lastError = null;
    while (Date.now() < deadline) {
      assertOpen();
      const current = currentCore();
      if (current?.ready && typeof current.ready.then === 'function') {
        let readinessTimer = 0;
        try {
          await Promise.race([
            current.ready,
            new Promise((_, reject) => {
              readinessTimer = setTimer(() => reject(new Error('Core ready 屏障超时。')),
                Math.max(1, deadline - Date.now()));
            }),
          ]);
        } catch (error) { lastError = error; }
        finally { if (readinessTimer) clearTimer(readinessTimer); }
      }
      const ready = currentCore();
      if (isHealthy(ready, expectedVersion)) return ready;
      await new Promise(resolve => setTimer(resolve, Math.min(30, Math.max(1, deadline - Date.now()))));
    }
    throw new Error('等待 Core v' + expectedVersion + ' 健康启动超时。' +
      (lastError ? ' 最近错误：' + (lastError.message || lastError) : ''));
  }
  async function loadRecord(record, loadOptions = {}) {
    if (closed || installing || busy) return false;
    installing = true;
    diagnostics.busy = true;
    notify();
    try {
      await verify(record);
      const previous = currentCore();
      const lkg = await cache.read('lkg');
      if (isHealthy(previous, record.version)) return true;
      if (previous && !lkg) {
        throw new Error('当前已有 Core，但没有可验证的 Last Known Good；为保护唯一可用实例，拒绝覆盖。');
      }
      if (previous && lkg && previous.version !== lkg.version) {
        throw new Error('当前 Core 与 Last Known Good 版本不一致，拒绝覆盖。');
      }
      if (loadOptions.manual && typeof scriptWindow.confirm === 'function' &&
          !scriptWindow.confirm('即将安装 TLE Core v' + record.version + '。已验证源码 SHA-256，安装失败会尝试恢复上一版本。继续吗？')) {
        return false;
      }
      if (lkg && lkg.sha256 !== record.sha256) {
        await cache.write('previous', lkg);
        diagnostics.cache.previous = true;
        const previousCheck = await cache.read('previous');
        if (!previousCheck || previousCheck.sha256 !== lkg.sha256) throw new Error('上一版本回滚副本读回校验失败，取消更新。');
      }
      await cache.write('candidate', record);
      assertOpen();
      if (loadOptions.automatic && previous && !isAutoUpdateEnabled()) return false;
      await executeRecord(record, loadOptions.preferRemote !== false);
      const current = await waitForCore(record.version);
      try { current.remoteLoaderManaged = true; } catch {}
      await cache.write('lkg', record);
      setAutoRestore(true);
      diagnostics.activeVersion = current.version;
      diagnostics.cache.lkg = true;
      setStatus('Core v' + current.version + ' 已启动；Last Known Good 已写入并验证。', 'success');
      return true;
    } catch (error) {
      if (closed) return false;
      const current = currentCore();
      const previous = current && current.version !== record.version ? current : null;
      if (current && current.version === record.version && current !== previous) {
        try { current.destroy?.(); } catch {}
      }
      if (previous && isHealthy(previous, previous.version)) {
        setStatus('候选 Core 启动失败，原版本仍在运行：' + (error?.message || error), 'warning');
        return false;
      }
      const fallbacks = [];
      for (const slot of ['lkg', 'previous']) {
        try {
          const fallback = await cache.read(slot);
          if (fallback && fallback.sha256 !== record.sha256 && !fallbacks.some(item => item.sha256 === fallback.sha256)) fallbacks.push(fallback);
        } catch (fallbackError) { log('warn', '读取 ' + slot + ' 回滚缓存失败。', fallbackError); }
      }
      for (const fallback of fallbacks) {
        try {
          await executeRecord(fallback, false);
          const restored = await waitForCore(fallback.version);
          try { restored.remoteLoaderManaged = true; } catch {}
          await cache.write('lkg', fallback);
          setStatus('候选版本失败，已恢复 Core v' + fallback.version + '。', 'warning');
          return false;
        } catch (rollbackError) { log('error', 'Core 回滚尝试失败。', rollbackError); }
      }
      setStatus('Core 更新和自动回滚均失败：' + (error?.message || error), 'error');
      return false;
    } finally {
      installing = false;
      diagnostics.busy = false;
      notify();
    }
  }
  async function loadRemote() {
    if (busy || installing || closed) return false;
    const record = candidate || await checkRemote();
    if (!record || closed) return false;
    return loadRecord(record, { manual: true, preferRemote: true });
  }
  async function rollback() {
    if (busy || installing || closed) return false;
    const record = await cache.read('previous');
    if (!record) { setStatus('没有可验证的上一版本缓存。', 'warning'); return false; }
    return loadRecord(record, { manual: true, preferRemote: false });
  }
  async function adoptCurrent() {
    const core = currentCore();
    const record = candidate || await checkRemote();
    if (!core || !record || !isHealthy(core, record.version)) {
      setStatus('接管失败：当前 Core 与已验证源码版本不一致。', 'warning');
      return false;
    }
    await verify(record);
    await cache.write('lkg', record);
    setAutoRestore(true);
    diagnostics.cache.lkg = true;
    setStatus('当前 Core 已建立可验证的 Last Known Good。', 'success');
    return true;
  }
  async function autoRestore() {
    if (isHealthy(currentCore(), currentCore()?.version)) return false;
    for (const slot of ['lkg', 'previous']) {
      const record = await cache.read(slot);
      if (!record) continue;
      try {
        await executeRecord(record, false);
        const core = await waitForCore(record.version);
        try { core.remoteLoaderManaged = true; } catch {}
        if (slot === 'previous') await cache.write('lkg', record);
        diagnostics.cache.lkg = true;
        setAutoRestore(true);
        setStatus('从 ' + slot + ' 缓存恢复 Core v' + record.version + '。', 'success');
        return true;
      } catch (error) { log('warn', slot + ' Core 缓存恢复失败。', error); }
    }
    return false;
  }
  async function refreshAutomatic() {
    if (closed || busy || installing) return;
    const record = await checkRemote();
    if (!record || closed) return;
    const running = currentCore();
    if (!running) {
      // Bootstrap's deliberate installation is allowed to install the first verified Core.
      await loadRecord(record, { automatic: true, confirmed: true, preferRemote: true });
      return;
    }
    if (!isAutoUpdateEnabled() || compareVersions(record.version, running.version) <= 0) return;
    if (!isAutoRestoreEnabled()) {
      setStatus('发现新 Core，但自动恢复尚未授权；为保护当前版本，未自动替换。', 'warning');
      return;
    }
    const lkg = await cache.read('lkg');
    if (!lkg || lkg.version !== running.version) {
      setStatus('发现新 Core，但回滚缓存与当前版本不一致；未自动替换。', 'warning');
      return;
    }
    await loadRecord(record, { automatic: true, confirmed: true, preferRemote: true });
  }
  function scheduleCheck(delay = CHECK_INTERVAL) {
    clearTimer(checkTimer);
    if (closed) return;
    checkTimer = setTimer(async () => {
      try { await refreshAutomatic(); }
      catch (error) { setStatus('自动更新检查失败：' + (error?.message || error), 'warning'); }
      finally { scheduleCheck(candidate ? CHECK_INTERVAL : RETRY_INTERVAL); }
    }, delay);
  }
  async function startup() {
    try {
      await autoRestore();
      if (!closed) await refreshAutomatic();
    } catch (error) { setStatus('Loader 启动恢复失败：' + (error?.message || error), 'warning'); }
    if (!closed) scheduleCheck(candidate ? CHECK_INTERVAL : RETRY_INTERVAL);
  }
  function destroy() {
    if (closed) return true;
    closed = true;
    try { controller.abort(); } catch {}
    clearTimer(checkTimer);
    for (const [target, type, handler] of listeners) {
      try { target.removeEventListener(type, handler); } catch {}
    }
    listeners.length = 0;
    diagnostics.destroyed = true;
    diagnostics.busy = false;
    try { cache.close(); } catch {}
    if (hostWindow[LOADER_KEY] === api) {
      try { delete hostWindow[LOADER_KEY]; } catch {}
    }
    return true;
  }

  const api = {
    version,
    channel: 'stable',
    bootstrapManaged: true,
    diagnostics,
    getInfo,
    checkRemote,
    loadRemote,
    rollback,
    adoptCurrent,
    setAutoUpdateEnabled,
    setAutoRestore,
    destroy,
    ready: null,
  };

  if (options.install !== false) {
    hostWindow[LOADER_KEY] = api;
    const onPageHide = () => destroy();
    const onOnline = () => scheduleCheck(0);
    const onStorage = event => {
      if (event.key === AUTO_UPDATE_KEY && isAutoUpdateEnabled()) scheduleCheck(0);
    };
    scriptWindow.addEventListener?.('pagehide', onPageHide, { once: true, signal: controller.signal });
    scriptWindow.addEventListener?.('beforeunload', onPageHide, { once: true, signal: controller.signal });
    hostWindow.addEventListener?.('pagehide', onPageHide, { once: true, signal: controller.signal });
    hostWindow.addEventListener?.('online', onOnline, { signal: controller.signal });
    hostWindow.addEventListener?.('storage', onStorage, { signal: controller.signal });
    listeners.push(
      [scriptWindow, 'pagehide', onPageHide], [scriptWindow, 'beforeunload', onPageHide],
      [hostWindow, 'pagehide', onPageHide], [hostWindow, 'online', onOnline],
      [hostWindow, 'storage', onStorage],
    );
    diagnostics.autoUpdateEnabled = isAutoUpdateEnabled();
    diagnostics.autoRestoreAuthorized = isAutoRestoreEnabled();
    api.ready = startup();
  } else {
    api.ready = Promise.resolve(true);
  }
  return api;
}
