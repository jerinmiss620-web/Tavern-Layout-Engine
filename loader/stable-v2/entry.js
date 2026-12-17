import { createLoaderStartupTiming } from './startup-timing.js';
import { resolveAutoRestoreGate } from './restore-policy.js';
import { createDistribution, compareRelease } from './distribution.js';
import { inspectCoreHealth, resolveHostContext } from './identity.js';
(() => {
  'use strict';
  // 简介：TLE 永久远程更新链。使用方式：仅导入并启用 Bootstrap，由它管理 Loader 与 Core。
  // 注意事项：首次迁移禁用旧独立脚本；首次安装需要联网，自动更新可在原有折叠区域关闭。作者：小松鼠 & ChatGPT（小松7）。

  // Tavern Layout Engine · Headless Remote Loader STABLE 2
  // Headless runtime owned by the immutable bootstrap. Future runtime revisions are fetched from the pinned loader manifest.
  // Auto update is default-on after verified rollback/restore authorization; manual update remains available.

  const SCRIPT_WIN = window;
  const SCRIPT_DOC = SCRIPT_WIN.document;
  let HOST_WIN;
  let HOST_DOC;
  let HOST_CONTEXT_SOURCE = 'unresolved';

  try {
    const hostContext = resolveHostContext(SCRIPT_WIN);
    HOST_WIN = hostContext.hostWindow;
    HOST_DOC = hostContext.hostDocument;
    HOST_CONTEXT_SOURCE = hostContext.source;
    if (!HOST_DOC?.documentElement || !HOST_DOC.body) {
      throw new Error('无法访问酒馆宿主页面');
    }
  } catch (error) {
    console.error('[TLE Loader STABLE] 无法访问宿主页面。', error);
    return;
  }

  const LOADER_VERSION = __CONFIG__.version;
  const PROJECT = 'Tavern Layout Engine';
  const CHANNEL = 'stable';
  const INSTANCE_KEY = '__TAVERN_LAYOUT_ENGINE_V02__';
  const LOADER_KEY = '__TLE_REMOTE_LOADER_STABLE_V1__';
  const LKG_KEY = 'tle.loader.test.lastKnownGood.v1';
  const PREVIOUS_KEY = 'tle.loader.test.previousKnownGood.v1';
  const AUTO_RESTORE_KEY = 'tle.loader.test.autoRestore.v1';
  const AUTO_UPDATE_KEY = 'tle.loader.stable.autoUpdate.v1';
  const STARTUP_CHECK_KEY = 'tle.loader.stable.startupCheck.v2' + (__CONFIG__.embedded ? '.' + LOADER_VERSION : '');
  const STARTUP_CHECK_INTERVAL = 120000;
  const AUTO_RESTORE_DELAY = 900;
  const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
  // Keep historical Test-named storage IDs unchanged so existing LKG/Previous caches remain readable.
  const CACHE_DB_NAME = 'TLE_Remote_Loader_Test_Cache';
  const CACHE_DB_VERSION = 1;
  const CACHE_STORE_NAME = 'records';

  // Official immutable Core artifacts used only to seed a missing first LKG.
  // Unknown Core versions remain protected by the original no-cache update gate.
  const LEGACY_CORE_BASELINES = Object.freeze({
    ...__BASELINES__,
    '0.3.304': Object.freeze({
      version: '0.3.304',
      source_commit: '68c1a1aec4c2e29c9cb4f2fc0446df05ee4b13dd',
      source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/68c1a1aec4c2e29c9cb4f2fc0446df05ee4b13dd/releases/v0.3.304/TLE.js',
      sha256: 'e8b589a59f130b21583b1c9a2c388ce887f3ad17a73c7c315ff71d5a84dde873',
      size_bytes: 1133611,
    }),
    '0.3.313': Object.freeze({
      version: '0.3.313',
      source_commit: 'ca7ae52d374e51f1dd8415a54d07e8940d8dbbc7',
      source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/ca7ae52d374e51f1dd8415a54d07e8940d8dbbc7/releases/v0.3.313/TLE.js',
      sha256: '4dbedca24e87114e78394f8a1d0dede0862667ae92359502f0441bccb34e7296',
      size_bytes: 1180938,
    }),
    '0.3.468': Object.freeze({
      version: '0.3.468',
      source_commit: 'a6efe5c952d686a0854214e2883cfb40b733b081',
      source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/a6efe5c952d686a0854214e2883cfb40b733b081/releases/v0.3.468/TLE.js',
      sha256: '63889d8e5d6d10777259ab2ef2992119627efaff8e977e9b82c8c6f9867f7987',
      size_bytes: 854283,
    }),
  });
  let cacheDbPromise = null;
  const cacheFlags = { lkg: false, previous: false };

  // Running Test and Stable Loaders together creates competing update checks.
  // Do not silently take over another Loader's active session.
  const oldTestLoader = HOST_WIN.__TLE_REMOTE_LOADER_TEST_V1__;
  if (oldTestLoader && !oldTestLoader.diagnostics?.destroyed) {
    console.warn('[TLE Remote Loader STABLE] 检测到 Test Loader 仍在运行。请先禁用旧 Loader 并刷新；Stable Loader 本次不启动。');
    return;
  }
  const previousLoader = HOST_WIN[LOADER_KEY];
  previousLoader?.destroy?.();

  const controller = new SCRIPT_WIN.AbortController();
  let candidate = null;
  let busy = false;
  let quietAutomaticCheck = false;
  let scriptInjectionAvailable = false;
  let startupConflict = false;
  let closed = false;
  let checkTimer = 0;
  const CHECK_INTERVAL = 6 * 60 * 60 * 1000;
  const RETRY_INTERVAL = 60 * 1000;

  // Headless mode: no DOM panel, no floating launcher, no Shadow DOM.
  const diagnosticState = {
    version: LOADER_VERSION,
    channel: CHANNEL,
    startedAt: new Date().toISOString(),
    hostContext: { source: HOST_CONTEXT_SOURCE, defaultViewMatches: HOST_DOC.defaultView === HOST_WIN },
    coreEntryHandshake: null,
    injectionIdentity: null,
    loaderIdentity: (() => {
      try {
        const value = HOST_WIN.__TLE_REMOTE_BOOTSTRAP_V1__?.getInfo?.()?.verifiedLoader;
        if (value?.version === LOADER_VERSION && /^[a-f0-9]{64}$/.test(value.sha256 || '')) {
          return { sha256: value.sha256, sourceCommit: /^[a-f0-9]{40}$/.test(value.sourceCommit || '') ? value.sourceCommit : null };
        }
      } catch {}
      return null;
    })(),
    headless: true,
    uiMounted: false,
    scriptInjectionAvailable: false,
    lastLoadMethod: null,
    remoteScriptError: null,
    activeVersion: null,
    autoRestoreAuthorized: false,
    autoUpdateEnabled: true,
    cache: { lkg: false, previous: false },
    availableVersion: null,
    remoteCheckedAt: null,
    updateAvailable: false,
    lastStatus: null,
    destroyed: false,
  };
  const startupTiming = createLoaderStartupTiming(diagnosticState,
    () => SCRIPT_WIN.performance?.now?.() ?? Date.now());
  const measureStartup = startupTiming.measure;
  try { HOST_WIN.__TLE_REMOTE_LOADER_DIAGNOSTICS__ = diagnosticState; } catch {}

  const distribution = createDistribution({
    config: __CONFIG__, win: SCRIPT_WIN, storage: getStorage, hash: sha256, encode: encodeUtf8,
    signal: controller.signal, diagnostics: diagnosticState,
  });
  let runningHash = null;
  const LOADER_STATE_EVENT = 'tle-loader-state-change';
  function notifyHostState() {
    try { HOST_WIN.dispatchEvent(new HOST_WIN.CustomEvent(LOADER_STATE_EVENT)); } catch {}
  }
  function setStatus(message, kind = 'info', notify = false) {
    if (closed) return;
    const text = String(message || '');
    diagnosticState.lastStatus = { message: text.slice(0, 1600), kind, at: new Date().toISOString() };
    notifyHostState();
    const method = kind === 'error' ? 'error' : (kind === 'warning' ? 'warn' : 'info');
    try { HOST_WIN.console?.[method]?.('[TLE Remote Loader STABLE] ' + text); } catch {}
    if (kind !== 'info' && (!quietAutomaticCheck || notify)) {
      try {
        const toast = HOST_WIN.toastr?.[kind === 'warning' ? 'warning' : kind];
        toast?.call(HOST_WIN.toastr, text.split('\n')[0].slice(0, 180), 'TLE Remote Loader');
      } catch {}
    }
  }

  function setMeta(message) {
    diagnosticState.summary = String(message || '').slice(0, 800);
  }

  function setBusy(value) {
    busy = Boolean(value);
    diagnosticState.busy = busy;
  }

    function getActiveInstance() {
    try { return HOST_WIN[INSTANCE_KEY] || null; }
    catch { return null; }
  }

  const HEALTH_LABELS = Object.freeze({
    instance: '实例不存在',
    version: '版本不匹配',
    ready: '就绪接口无效',
    destroy: '缺少销毁接口',
    state: '状态对象缺失',
    alive: '实例已销毁',
    stateReady: 'Core 尚未就绪',
    hostWindow: '宿主窗口不匹配',
    hostDocument: '宿主文档不匹配',
  });

  function inspectHealth(api, expectedVersion) {
    const report = inspectCoreHealth(api, expectedVersion, HOST_WIN, HOST_DOC);
    diagnosticState.healthCheck = {
      version: expectedVersion,
      checkedAt: new Date().toISOString(),
      checks: report.checks,
      failed: report.failed,
    };
    return report;
  }

  function healthError(report, prefix = 'Core 健康检查未通过') {
    const reasons = report.failed.map(key => HEALTH_LABELS[key] || key);
    return new Error(prefix + (reasons.length ? '：' + reasons.join('、') : ''));
  }

  function isHealthy(api, expectedVersion) {
    return inspectHealth(api, expectedVersion).healthy;
  }

  function encodeUtf8(value) {
    if (SCRIPT_WIN.TextEncoder) return new SCRIPT_WIN.TextEncoder().encode(value);
    const binary = unescape(encodeURIComponent(value));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function sha256Fallback(bytes) {
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
    ];
    const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const bitLength = bytes.length * 8;
    const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
    const data = new Uint8Array(paddedLength);
    data.set(bytes);
    data[bytes.length] = 0x80;
    for (let i = 0; i < 8; i++) data[paddedLength - 1 - i] = Math.floor(bitLength / (2 ** (8 * i))) & 0xff;
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < paddedLength; offset += 64) {
      for (let i = 0; i < 16; i++) {
        const j = offset + i * 4;
        w[i] = ((data[j] << 24) | (data[j + 1] << 16) | (data[j + 2] << 8) | data[j + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15];
        const y = w[i - 2];
        const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
        const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
    }
    return H.map(value => value.toString(16).padStart(8, '0')).join('');
  }

  async function sha256(text) {
    const bytes = encodeUtf8(text);
    const subtle = SCRIPT_WIN.crypto?.subtle;
    if (subtle?.digest) {
      try {
        const digest = await subtle.digest('SHA-256', bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
        return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
      } catch (error) {
        console.warn('[TLE Loader STABLE] WebCrypto 不可用，切换纯 JS SHA-256。', error);
      }
    }
    return sha256Fallback(bytes);
  }

  async function verifySource(record) {
    if (record?.proof) return distribution.verify(record);
    if (!record || typeof record.source !== 'string') throw new Error('源码内容缺失');
    validateManifest({ schema_version: 1, project: PROJECT, channel: CHANNEL,
      latest_version: record.version, release: { ...record,
        source_path: `releases/v${record.version}/TLE.js` } });
    const bytes = encodeUtf8(record.source);
    if (bytes.byteLength > MAX_SOURCE_BYTES) throw new Error('源码超过安全大小限制');
    if (bytes.byteLength !== record.size_bytes) {
      throw new Error(`源码长度不匹配：期望 ${record.size_bytes}，实际 ${bytes.byteLength}`);
    }
    const actualHash = await sha256(record.source);
    if (actualHash !== record.sha256) throw new Error('SHA-256 校验失败');
    return true;
  }


  // Mutable branch manifests stay authoritative: do not accept a stale CDN @main alias.
  // If Raw is unavailable in embedded WebKit hosts, use GitHub's Contents API at ref=main.
  // Immutable artifacts keep CDN-first transport, then Raw, then the same API at their pinned Commit.
  function downloadRoutes(originalUrl) {
    const root = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
    if (!originalUrl.startsWith(root)) throw new Error('下载来源仓库不受信任');
    const target = /^(main|[a-f0-9]{40})\/(loader\/latest\.json|channels\/stable\.json|loader\/runtime\/v\d+\.\d+\.\d+\/TLE-Remote-Loader\.js|releases\/v\d+\.\d+\.\d+\/TLE\.js)(\?.*)?$/.exec(originalUrl.slice(root.length));
    if (!target) throw new Error('下载路径或固定 Commit 无效');
    const cdnPath = 'jerinmiss620-web/Tavern-Layout-Engine@' + target[1] + '/' + target[2] + (target[3] || '');
    const official = { url: originalUrl, label: 'GitHub Raw', timeout: 20000 };
    const cdn = { url: 'https://cdn.jsdelivr.net/gh/' + cdnPath, label: 'jsDelivr', timeout: 8000 };
    const fastly = { url: 'https://fastly.jsdelivr.net/gh/' + cdnPath, label: 'Fastly', timeout: 8000 };
    const api = {
      url: 'https://api.github.com/repos/jerinmiss620-web/Tavern-Layout-Engine/contents/' +
        target[2] + '?ref=' + encodeURIComponent(target[1]),
      label: 'GitHub API',
      timeout: 12000,
      apiPath: target[2],
    };
    const mutableManifest = target[1] === 'main' &&
      (target[2] === 'channels/stable.json' || target[2] === 'loader/latest.json');
    return mutableManifest
      ? [{ ...official, timeout: 3500 }, { ...official, timeout: 5500 }, api]
      : [cdn, fastly, official, api];
  }
  function decodeGitHubApiContent(body, expectedPath) {
    let payload;
    try { payload = JSON.parse(body); }
    catch { throw new Error('GitHub API 返回无效 JSON'); }
    if (payload?.path !== expectedPath || payload?.encoding !== 'base64' ||
        typeof payload?.content !== 'string' || !payload.content.trim()) {
      throw new Error('GitHub API 返回的文件路径或 Base64 内容无效');
    }
    const binary = SCRIPT_WIN.atob(payload.content.replace(/\s/g, ''));
    const bytes = new Uint8Array(binary.length);
    let encoded = '';
    for (let i = 0; i < binary.length; i++) {
      const byte = binary.charCodeAt(i);
      bytes[i] = byte;
      encoded += '%' + byte.toString(16).padStart(2, '0');
    }
    if (SCRIPT_WIN.TextDecoder) {
      return new SCRIPT_WIN.TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }
    return decodeURIComponent(encoded);
  }
  async function fetchText(url, timeoutMs = 20000) {
    const routes = downloadRoutes(url);
    let lastError = null;
    for (const route of routes) {
      if (closed || controller.signal.aborted) throw new Error('Loader 已关闭');
      const requestController = new SCRIPT_WIN.AbortController();
      let timedOut = false;
      const abort = () => requestController.abort();
      const timer = SCRIPT_WIN.setTimeout(
        () => { timedOut = true; requestController.abort(); },
        Math.min(timeoutMs, route.timeout));
      controller.signal.addEventListener('abort', abort, { once: true });
      try {
        const response = await SCRIPT_WIN.fetch(route.url, {
          method: 'GET', cache: 'no-store', credentials: 'omit',
          redirect: 'follow', signal: requestController.signal,
        });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const responseBody = await response.text();
        const body = route.apiPath
          ? decodeGitHubApiContent(responseBody, route.apiPath)
          : responseBody;
        if (closed || controller.signal.aborted) throw new Error('Loader 已关闭');
        if (timedOut) throw new Error('下载超时');
        return body;
      } catch (error) {
        if (closed || controller.signal.aborted) throw error;
        lastError = new Error(route.label + (timedOut ? ' 请求超时' : ' 下载失败') + '：' + (error?.message || error));
      } finally {
        SCRIPT_WIN.clearTimeout(timer);
        controller.signal.removeEventListener('abort', abort);
      }
    }
    throw lastError || new Error('所有下载线路均不可用');
  }

  function validateManifest(manifest) {
    if (!manifest || manifest.schema_version !== 1) throw new Error('版本清单 schema_version 不受支持');
    if (manifest.project !== PROJECT || manifest.channel !== CHANNEL) throw new Error('版本清单项目或更新通道不匹配');
    if (manifest.minimum_loader_version && compareVersions(LOADER_VERSION, manifest.minimum_loader_version) < 0) {
      throw new Error(`当前 Loader v${LOADER_VERSION} 低于清单要求的 v${manifest.minimum_loader_version}`);
    }
    const release = manifest.release;
    if (!release || typeof release.version !== 'string' || release.version !== manifest.latest_version) {
      throw new Error('版本清单中的版本号不一致');
    }
    if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(release.version)) throw new Error('版本号格式无效');
    if (!/^([a-f0-9]{64})$/.test(release.sha256 || '')) throw new Error('SHA-256 字段无效');
    if (!Number.isSafeInteger(release.size_bytes) || release.size_bytes < 1 || release.size_bytes > MAX_SOURCE_BYTES) {
      throw new Error('源码大小字段无效');
    }
    let sourceUrl;
    try { sourceUrl = new URL(release.source_url); }
    catch { throw new Error('源码 URL 无效'); }
    const expectedPath = /^\/jerinmiss620-web\/Tavern-Layout-Engine\/[a-f0-9]{40}\/releases\/v\d+\.\d+\.\d+\/TLE\.js$/;
    if (sourceUrl.protocol !== 'https:' || sourceUrl.hostname !== 'raw.githubusercontent.com' || !expectedPath.test(sourceUrl.pathname)) {
      throw new Error('源码地址不在受信任的仓库与版本路径内');
    }
    if (!sourceUrl.pathname.includes(`/releases/v${release.version}/TLE.js`)) {
      throw new Error('源码 URL 版本目录与清单版本号不一致');
    }
    if (release.source_path !== `releases/v${release.version}/TLE.js`) {
      throw new Error('源码路径字段与版本号不一致');
    }
    const commitMatch = sourceUrl.pathname.match(/^\/jerinmiss620-web\/Tavern-Layout-Engine\/([a-f0-9]{40})\/releases\/v\d+\.\d+\.\d+\/TLE\.js$/);
    if (!commitMatch || !/^[a-f0-9]{40}$/.test(release.source_commit || '') || release.source_commit !== commitMatch[1] || sourceUrl.href !== `https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/${release.source_commit}/${release.source_path}`) {
      throw new Error('源码 Commit 与固定下载地址不一致');
    }
    return release;
  }

  function getStorage() {
    try { return HOST_WIN.localStorage; }
    catch { return null; }
  }

  function isAutoUpdateEnabled() {
    // Missing preference means enabled by default. Explicit 'false' always wins.
    try { return getStorage()?.getItem(AUTO_UPDATE_KEY) !== 'false'; }
    catch { return true; }
  }

  function setAutoUpdateEnabled(enabled) {
    const storage = getStorage();
    if (!storage) throw new Error('宿主 localStorage 不可用，无法保存自动更新选项');
    storage.setItem(AUTO_UPDATE_KEY, enabled ? 'true' : 'false');
    if (enabled) { try { storage.removeItem(STARTUP_CHECK_KEY); } catch {} }
    refreshButtons();
    setStatus(enabled
      ? '已开启自动安装更新：现在检查，页面运行期间也会定期检查。'
      : '已关闭自动安装更新：仍可在 TLE 面板手动检查和安装。');
    try { HOST_WIN.dispatchEvent(new HOST_WIN.CustomEvent('tle-loader-auto-update-preference')); } catch {}
    return isAutoUpdateEnabled();
  }

  function startupCheckRemaining(active) {
    if (!active || !isHealthy(active, active.version)) return 0;
    try {
      const record = JSON.parse(getStorage()?.getItem(STARTUP_CHECK_KEY) || 'null');
      const elapsed = Date.now() - record?.at;
      if (record?.version === active.version && Number.isFinite(elapsed)
        && elapsed >= 0 && elapsed < STARTUP_CHECK_INTERVAL) {
        return STARTUP_CHECK_INTERVAL - elapsed;
      }
    } catch {}
    return 0;
  }

  function rememberStartupCheck(version) {
    try { getStorage()?.setItem(STARTUP_CHECK_KEY, JSON.stringify({ version, at: Date.now() })); }
    catch {} // Storage failure must never suppress a future update check.
  }

  function serializeRecord(record) {
    return {
      schema_version: 1,
      ...(record.proof ? { proof: record.proof, revision: record.revision } : {}),
      version: record.version,
      sha256: record.sha256,
      size_bytes: record.size_bytes,
      source: record.source,
      source_url: record.source_url || null,
      source_commit: record.source_commit || null,
      saved_at: new Date().toISOString(),
    };
  }

  function slotForKey(key) {
    if (key === LKG_KEY) return 'lkg';
    if (key === PREVIOUS_KEY) return 'previous';
    throw new Error('未知的 Loader 缓存槽位');
  }

  function isLostDbConnection(error) {
    const message = String(error?.message || error || '');
    return /connection to indexed database server lost|database connection (?:is|has been) clos(?:ed|ing)|database (?:has been|is) closed|connection (?:was|is) closed|backing store.*(?:closed|disconnect)/i.test(message);
  }

  function invalidateCacheDb() {
    const previous = cacheDbPromise;
    cacheDbPromise = null;
    previous?.then(db => { try { db.close(); } catch {} }).catch(() => {});
  }

  function getCacheDb() {
    if (!cacheDbPromise) {
      const opening = new Promise((resolve, reject) => {
        let factory;
        try { factory = HOST_WIN.indexedDB; }
        catch (error) { reject(error); return; }
        if (!factory?.open) {
          reject(new Error('当前宿主不支持 IndexedDB'));
          return;
        }
        let request;
        try { request = factory.open(CACHE_DB_NAME, CACHE_DB_VERSION); }
        catch (error) { reject(error); return; }
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(CACHE_STORE_NAME)) {
            db.createObjectStore(CACHE_STORE_NAME, { keyPath: 'slot' });
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => {
            try { db.close(); } catch {}
            if (cacheDbPromise === opening) cacheDbPromise = null;
          };
          db.onclose = () => { if (cacheDbPromise === opening) cacheDbPromise = null; };
          resolve(db);
        };
        request.onerror = () => reject(request.error || new Error('IndexedDB 打开失败'));
        request.onblocked = () => reject(new Error('IndexedDB 数据库升级被其他页面阻塞'));
      });
      cacheDbPromise = opening;
      opening.catch(() => { if (cacheDbPromise === opening) cacheDbPromise = null; });
    }
    return cacheDbPromise;
  }

  async function withDbReconnect(operation) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try { return await operation(await getCacheDb()); }
      catch (error) {
        if (!isLostDbConnection(error)) throw error;
        invalidateCacheDb();
        if (attempt === 1) {
          throw new Error('IndexedDB 连接失效，重新连接后仍不可用。请彻底退出并重新打开 TT／酒馆；原缓存未删除。' +
            ' 原因：' + (error?.message || error));
        }
        setStatus('IndexedDB 连接中断，正在重新连接一次（保留原缓存）…', 'warning');
      }
    }
  }

  async function idbGet(slot) {
    return withDbReconnect(db => new Promise((resolve, reject) => {
      let result = null;
      let settled = false;
      const fail = error => {
        if (settled) return;
        settled = true;
        reject(error || new Error('IndexedDB 读取失败'));
      };
      let transaction;
      try {
        transaction = db.transaction(CACHE_STORE_NAME, 'readonly');
        const request = transaction.objectStore(CACHE_STORE_NAME).get(slot);
        request.onsuccess = () => { result = request.result || null; };
        request.onerror = () => fail(request.error);
        transaction.oncomplete = () => {
          if (settled) return;
          settled = true;
          resolve(result);
        };
        transaction.onerror = () => fail(transaction.error);
        transaction.onabort = () => fail(transaction.error || new Error('IndexedDB 读取事务中止'));
      } catch (error) { fail(error); }
    }));
  }

  async function idbPut(slot, record) {
    const payload = { ...serializeRecord(record), slot };
    return withDbReconnect(db => new Promise((resolve, reject) => {
      let settled = false;
      const fail = error => {
        if (settled) return;
        settled = true;
        reject(error || new Error('IndexedDB 写入失败'));
      };
      let transaction;
      try {
        transaction = db.transaction(CACHE_STORE_NAME, 'readwrite');
        transaction.objectStore(CACHE_STORE_NAME).put(payload);
        transaction.oncomplete = () => {
          if (settled) return;
          settled = true;
          resolve(true);
        };
        transaction.onerror = () => fail(transaction.error);
        transaction.onabort = () => fail(transaction.error || new Error('IndexedDB 写入事务中止'));
      } catch (error) { fail(error); }
    }));
  }

  function writeCachePointer(key, slot, record) {
    const storage = getStorage();
    if (!storage) return false;
    try {
      // The large legacy source is removed only after the IndexedDB copy has been read back and verified.
      storage.removeItem(key);
      storage.setItem(key, JSON.stringify({
        schema_version: 2,
        backend: 'indexedDB',
        slot,
        version: record.version,
        sha256: record.sha256,
        size_bytes: record.size_bytes,
        saved_at: new Date().toISOString(),
      }));
      return true;
    } catch (error) {
      // The IndexedDB record is already durable and verified; a tiny pointer is best-effort only.
      console.warn('[TLE Loader STABLE] IndexedDB 缓存已验证，但 localStorage 索引写入失败。', error);
      return false;
    }
  }

  async function writeIndexedRecord(slot, record) {
    await verifySource(record);
    await idbPut(slot, record);
    const stored = await idbGet(slot);
    if (!stored) throw new Error('IndexedDB 写入后未能读取缓存记录');
    await verifySource(stored);
    if (stored.version !== record.version || stored.sha256 !== record.sha256) throw new Error('缓存读回不是本次写入版本');
    return stored;
  }

  async function saveRecord(key, record) {
    const slot = slotForKey(key);
    await verifySource(record);

    // If IndexedDB opens, it is the authoritative backend. A quota/transaction error must not
    // create a newer localStorage copy that would be shadowed by an older IndexedDB record.
    let dbAvailable = false;
    let openError = null;
    try {
      await getCacheDb();
      dbAvailable = true;
    } catch (error) {
      openError = error;
    }

    if (dbAvailable) {
      try {
        const stored = await writeIndexedRecord(slot, record);
        cacheFlags[slot] = true;
        writeCachePointer(key, slot, stored);
        return true;
      } catch (indexedError) {
        throw new Error(`IndexedDB 已可用，但缓存写入或读回校验失败；为避免缓存版本分叉，没有改写 localStorage：${indexedError?.message || indexedError}`);
      }
    }

    // Compatibility fallback only when IndexedDB itself cannot be opened.
    const storage = getStorage();
    if (!storage) {
      throw new Error(`IndexedDB 不可用（${openError?.message || '未知原因'}），且 localStorage 不可用`);
    }
    try {
      storage.setItem(key, JSON.stringify(serializeRecord(record)));
      const readback = JSON.parse(storage.getItem(key) || 'null');
      await verifySource(readback);
      cacheFlags[slot] = true;
      console.warn('[TLE Loader STABLE] IndexedDB 无法打开，已回退到 localStorage 源码缓存。', openError);
      return true;
    } catch (storageError) {
      throw new Error(`IndexedDB 无法打开：${openError?.message || openError}；localStorage 回退也失败：${storageError?.message || storageError}`);
    }
  }

  async function readRecord(key, label) {
    const slot = slotForKey(key);

    // IndexedDB is the primary source store. A localStorage pointer is not required to read it.
    try {
      const indexedRecord = await idbGet(slot);
      if (indexedRecord) {
        await verifySource(indexedRecord);
        cacheFlags[slot] = true;
        writeCachePointer(key, slot, indexedRecord);
        return indexedRecord;
      }
    } catch (error) {
      console.warn(`[TLE Loader STABLE] ${label} IndexedDB 读取失败，尝试兼容缓存。`, error);
    }

    const storage = getStorage();
    if (!storage) return null;
    let payload;
    try { payload = JSON.parse(storage.getItem(key) || 'null'); }
    catch { return null; }
    if (!payload) return null;

    // Version-2 pointers only refer to IndexedDB. If IndexedDB cannot be read, do not mistake the pointer for source.
    if (payload.schema_version === 2 && payload.backend === 'indexedDB') return null;
    if (payload.schema_version !== 1 || typeof payload.source !== 'string') return null;

    try {
      await verifySource(payload);
      cacheFlags[slot] = true;
      // One-time migration: copy, read back, and hash-check before deleting the old localStorage source.
      try {
        const migrated = await writeIndexedRecord(slot, payload);
        writeCachePointer(key, slot, migrated);
        return migrated;
      } catch (migrationError) {
        console.warn(`[TLE Loader STABLE] ${label} 迁移到 IndexedDB 失败，暂时保留原始 localStorage 缓存。`, migrationError);
        return payload;
      }
    } catch (error) {
      cacheFlags[slot] = false;
      console.warn(`[TLE Loader STABLE] ${label} 缓存校验失败。`, error);
      return null;
    }
  }

  async function saveLastKnownGood(record) {
    return saveRecord(LKG_KEY, record);
  }

  async function readLastKnownGood() {
    return readRecord(LKG_KEY, 'Last Known Good');
  }

  // Rotate both slots in ONE transaction, only after the staged bytes have
  // passed startup. A failed transaction leaves both known-good slots intact.
  async function promote(staged, lkg, observed) {
    await withDbReconnect(db => new Promise((resolve, reject) => {
      const tx = db.transaction(CACHE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(CACHE_STORE_NAME);
      let failure;
      tx.onabort = () => reject(failure || tx.error || new Error('整包提交中止'));
      tx.oncomplete = () => resolve();
      const current = store.get('lkg');
      const pending = store.get('candidate');
      pending.onsuccess = () => {
        try {
          if (closed || current.result?.sha256 !== observed || pending.result?.sha256 !== staged.sha256 ||
              pending.result.source !== staged.source || !matches(getActiveInstance(), staged)) {
            throw new Error('其他窗口已更改缓存或候选实例已退出');
          }
          if (lkg && lkg.sha256 !== staged.sha256) store.put({ ...serializeRecord(lkg), slot: 'previous' });
          store.put({ ...serializeRecord(staged), slot: 'lkg' });
          store.delete('candidate');
          const confirm = store.get('lkg');
          confirm.onsuccess = () => {
            if (confirm.result?.source !== staged.source || confirm.result.sha256 !== staged.sha256) {
              failure = new Error('整包提交读回校验失败');
              tx.abort();
            }
          };
        } catch (error) { failure = error; tx.abort(); }
      };
    }));
    if (lkg && lkg.sha256 !== staged.sha256) {
      cacheFlags.previous = true;
      writeCachePointer(PREVIOUS_KEY, 'previous', lkg);
    }
    cacheFlags.lkg = true;
    writeCachePointer(LKG_KEY, 'lkg', staged);
  }

  async function readPreviousKnownGood() {
    return readRecord(PREVIOUS_KEY, 'Previous Known Good');
  }

  async function seedLegacyLastKnownGood(active) {
    const baseline = LEGACY_CORE_BASELINES[active?.version];
    if (!baseline) return null;
    if (!isHealthy(active, active.version)) {
      throw new Error('当前运行 TLE 健康检查未通过，不能建立回滚基线。');
    }

    setStatus('当前 TLE v' + active.version + ' 缺少回滚缓存，正在读取该版本的官方历史发布源码并验证……', 'warning');
    const source = await fetchText(baseline.source_url);
    const record = { ...baseline, source };
    await verifySource(record);

    if (closed || getActiveInstance() !== active || !isHealthy(active, active.version)) {
      throw new Error('建立回滚基线期间当前 TLE 实例发生变化；未写入缓存。');
    }

    await saveLastKnownGood(record);
    const saved = await readLastKnownGood();
    if (!saved || saved.version !== active.version || saved.sha256 !== baseline.sha256) {
      throw new Error('官方源码已校验，但回滚缓存写入后的读回校验失败；当前 TLE 未被替换。');
    }
    if (closed || getActiveInstance() !== active) {
      throw new Error('回滚基线建立期间当前 TLE 实例发生变化；未继续更新。');
    }

    setStatus('已为当前 TLE v' + active.version + ' 建立并验证官方回滚基线；当前运行实例未被替换。', 'success');
    return saved;
  }

  function isAutoRestoreEnabled() {
    try { return getStorage()?.getItem(AUTO_RESTORE_KEY) === 'true'; }
    catch { return false; }
  }

  function setAutoRestoreEnabled(enabled) {
    const storage = getStorage();
    if (!storage) throw new Error('宿主 localStorage 不可用，无法保存自动恢复设置');
    storage.setItem(AUTO_RESTORE_KEY, enabled ? 'true' : 'false');
    refreshButtons();
  }

  function testClassicScriptCapability() {
    const mount = SCRIPT_DOC.head || SCRIPT_DOC.documentElement;
    if (!SCRIPT_DOC.createElement || !mount?.appendChild) {
      throw new Error('当前 Tavern Helper 执行环境不支持经典 script 元素引入');
    }
    scriptInjectionAvailable = true;
    diagnosticState.scriptInjectionAvailable = true;
    return true;
  }

  function appendClassicScript(src, integrity, method, doc = SCRIPT_DOC) {
    return new Promise((resolve, reject) => {
      const mount = doc.head || doc.documentElement;
      if (!mount?.appendChild) {
        reject(new Error('Tavern Helper script document 没有可用的 script 挂载点'));
        return;
      }
      const script = doc.createElement('script');
      script.async = false;
      script.src = src;
      script.dataset.tleRemoteLoader = LOADER_VERSION;
      script.referrerPolicy = 'no-referrer';
      if (integrity) {
        script.integrity = integrity;
        script.crossOrigin = 'anonymous';
      }
      let settled = false;
      const onAbort = () => {
        if (settled) return;
        settled = true;
        SCRIPT_WIN.clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        reject(new Error('Loader 已关闭'));
      };
      controller.signal.addEventListener('abort', onAbort, { once: true });
      const timer = SCRIPT_WIN.setTimeout(() => {
        if (settled) return;
        settled = true;
        controller.signal.removeEventListener('abort', onAbort);
        script.onload = null;
        script.onerror = null;
        script.remove();
        reject(new Error('外部 script 加载超时（12 秒）'));
      }, 12000);
      script.onload = () => {
        if (settled) return;
        settled = true;
        controller.signal.removeEventListener('abort', onAbort);
        SCRIPT_WIN.clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        resolve(method);
      };
      script.onerror = () => {
        if (settled) return;
        settled = true;
        controller.signal.removeEventListener('abort', onAbort);
        SCRIPT_WIN.clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        reject(new Error('外部 script 加载失败：网络、CORS 或 Subresource Integrity 校验未通过'));
      };
      try { mount.appendChild(script); }
      catch (error) {
        if (!settled) {
          settled = true;
          controller.signal.removeEventListener('abort', onAbort);
          SCRIPT_WIN.clearTimeout(timer);
          script.remove();
          reject(error);
        }
      }
    });
  }

  // API v3 publishes a frozen pending instance before packages finish starting.
  // Only promote an active instance to LKG. Legacy synchronous v2 still works.
  async function loadScriptRecord(record, source = 'update') {
    diagnosticState.injectionIdentity = Object.freeze({
      version: record.version, revision: record.revision ?? null, sha256: record.sha256,
      format: record.proof ? 'signed-bundle' : 'legacy', source,
    });
    const before = getActiveInstance();
    if (record.proof) await injectBundle(record);
    else await injectScriptRecord(record);
    if (getActiveInstance() === before) {
      const handshake = diagnosticState.coreEntryHandshake;
      const registration = diagnosticState.coreRegistration;
      const startupError = diagnosticState.coreStartupError?.message || handshake?.startupError || '';
      const hostContext = [
        handshake?.hostContextSource || '',
        handshake?.defaultViewMatches === true ? 'defaultView 匹配' :
          handshake?.defaultViewMatches === false ? 'defaultView 不匹配' : '',
      ].filter(Boolean).join(' / ');
      const detail = handshake?.failure ||
        (startupError
          ? 'Core 启动失败，已保留原实例：' + startupError
          : registration?.observed === false
            ? 'Core 未在 Loader 指定的宿主 Window 登记实例' + (hostContext ? '（' + hostContext + '）' : '')
            : (handshake?.started && handshake?.completed
              ? 'Core 入口已执行，但宿主 Window 未观察到实例登记' + (hostContext ? '（' + hostContext + '）' : '')
              : '注入脚本未完成宿主 Window 握手'));
      throw new Error('Core 没有创建新实例：' + detail);
    }
    const pending = getActiveInstance();
    if (pending?.version === record.version && typeof pending.ready?.then === 'function') {
      let timer;
      const signal = controller.signal;
      let cancel;
      try {
        await Promise.race([pending.ready, new Promise((_, reject) => {
          cancel = () => reject(new Error('Loader 已关闭'));
          if (signal.aborted) return cancel();
          signal.addEventListener('abort', cancel, { once: true });
          timer = SCRIPT_WIN.setTimeout(() => reject(new Error('Core 启动就绪超时。')), 45000);
        })]);
      } finally {
        signal.removeEventListener('abort', cancel);
        SCRIPT_WIN.clearTimeout(timer);
      }
    }
    const active = getActiveInstance();
    if (closed) throw new Error('Loader 已关闭');
    const health = inspectHealth(active, record.version);
    if (!health.healthy) throw healthError(health);
    runningHash = record.sha256;
    diagnosticState.revision = record.revision ?? null;
    if (active.remoteLoaderManaged !== true) active.remoteLoaderManaged = true;
    mountOfflineAction();
  }

  async function injectBundle(record) {
    const { core, feed, sources } = await measureStartup('loader.bundle.unpack-verify', () => distribution.unpack(record));
    if (closed) throw new Error('Loader 已关闭');
    const key = '__tleStage_' + Date.now() + '_' + Math.random().toString(36).slice(2);
    // Use document.defaultView rather than the injected script's bare window:
    // embedded WebKit may expose distinct WindowProxy wrappers for one host.
    // Pass the canonical host Window explicitly into Core startup so its global
    // instance key is published on the exact object the Loader observes.
    const bridge = '(document.defaultView || window)[' + JSON.stringify(key) + ']';
    const source = '(function(){\n' +
      '  const __tleBridge = ' + bridge + ';\n' +
      '  try {\n' +
      '    if (!__tleBridge) throw new Error("无法读取宿主 Window 握手对象");\n' +
      '    __tleBridge.started = true;\n' +
      '    (function(tleScriptWindow,tleReleaseFeed,tleHostWindow){\n' + sources.join('\n;\n') +
      '\n;' + core.source + '\n})(' + '__tleBridge.frame,' + JSON.stringify(feed) + ',__tleBridge.host);\n' +
      '    __tleBridge.completed = true;\n' +
      '  } catch (error) {\n' +
      '    if (__tleBridge) __tleBridge.failure = String(error && (error.message || error) || error);\n' +
      '    else throw error;\n' +
      '  }\n' +
      '})();';
    diagnosticState.coreRegistration = null;
    diagnosticState.coreStartupError = null;
    diagnosticState.coreEntryHandshake = null;
    const stage = { frame: SCRIPT_WIN, host: HOST_WIN, started: false, completed: false, failure: null };
    const url = HOST_WIN.URL.createObjectURL(new HOST_WIN.Blob([source], { type: 'text/javascript;charset=utf-8' }));
    HOST_WIN[key] = stage;
    try {
      diagnosticState.lastLoadMethod = await measureStartup('loader.bundle.inject', () => appendClassicScript(url, null, 'verified-local-bundle', HOST_DOC));
      diagnosticState.coreEntryHandshake = {
        started: stage.started,
        completed: stage.completed,
        failure: stage.failure,
        hostContextSource: HOST_CONTEXT_SOURCE,
        defaultViewMatches: HOST_DOC.defaultView === HOST_WIN,
        registrationObserved: diagnosticState.coreRegistration?.observed ?? null,
        registeredVersion: diagnosticState.coreRegistration?.registeredVersion || null,
        startupError: diagnosticState.coreStartupError?.message || null,
      };
      if (!stage.started) throw new Error('宿主脚本已加载，但无法通过 document.defaultView 读取 Loader 握手对象');
      if (stage.failure) throw new Error(stage.failure);
      if (!stage.completed) throw new Error('宿主脚本执行中断，Core 入口未完成');
    } finally {
      delete HOST_WIN[key];
      HOST_WIN.URL.revokeObjectURL(url);
    }
  }
  async function injectScriptRecord(record) {
    await verifySource(record);
    if (closed) throw new Error('Loader 已关闭');
    const url = SCRIPT_WIN.URL.createObjectURL(new SCRIPT_WIN.Blob([record.source], { type: 'text/javascript;charset=utf-8' }));
    try { diagnosticState.lastLoadMethod = await appendClassicScript(url, null, 'verified-local-legacy'); }
    finally { SCRIPT_WIN.URL.revokeObjectURL(url); }
  }

  function matches(active, record) {
    return isHealthy(active, record.version) && (!record.proof || runningHash === record.sha256);
  }

  function hasStoredLkg() {
    if (cacheFlags.lkg) return true;
    try { return Boolean(getStorage()?.getItem(LKG_KEY)); }
    catch { return false; }
  }

  function hasStoredPrevious() {
    if (cacheFlags.previous) return true;
    try { return Boolean(getStorage()?.getItem(PREVIOUS_KEY)); }
    catch { return false; }
  }

  function refreshButtons() {
    const active = getActiveInstance();
    diagnosticState.activeVersion = active?.version || null;
    diagnosticState.autoRestoreAuthorized = isAutoRestoreEnabled();
    diagnosticState.autoUpdateEnabled = isAutoUpdateEnabled();
    diagnosticState.cache = {
      lkg: hasStoredLkg() || cacheFlags.lkg,
      previous: hasStoredPrevious() || cacheFlags.previous,
    };
    diagnosticState.availableVersion = candidate?.version || null;
    diagnosticState.updateAvailable = Boolean(candidate && (!active?.version || !matches(active, candidate) && compareVersions(candidate.version, active.version) >= 0));
    notifyHostState();
  }

  async function checkRemote(options = {}) {
    if (closed || busy) return null;
    setBusy(true);
    candidate = null;
    try {
      const active = getActiveInstance();
      let cached = await readLastKnownGood();
      if (active && !cached) cached = await seedLegacyLastKnownGood(active);
      if (active && (!cached || cached.version !== active.version ||
          (runningHash && runningHash !== cached.sha256))) throw new Error('无法确认当前实例的回滚副本');
      const next = await distribution.latest(cached, options.automatic, options.offline);
      if (closed) return null;
      diagnosticState.remoteCheckedAt = new Date().toISOString();
      if (!next) {
        setStatus('该发行包上次更新失败，已暂停自动重试。可手动检查。');
        return null;
      }
      if (active !== getActiveInstance()) throw new Error('检查期间运行实例已变更');
      candidate = next;
      if (matches(active, next)) {
        rememberStartupCheck(next.version);
        setStatus('当前已运行完整发行包 v' + next.version + ' · r' + next.revision);
      } else {
        setStatus('完整发行包已校验 v' + next.version + ' · r' + next.revision);
      }
      return next;
    } catch (error) {
      setStatus('整包检查失败 · ' + error.message, 'error');
      return null;
    } finally {
      setBusy(false);
      refreshButtons();
    }
  }

  let offlineAction;
  function mountOfflineAction() {
    const target = HOST_DOC.querySelector('#tle-control-panel .tle-update-content');
    if (!target || offlineAction?.parentNode === target) return;
    offlineAction?.remove();
    const button = HOST_DOC.createElement('button');
    button.type = 'button';
    button.className = 'menu_button';
    button.textContent = '导入离线整包';
    button.dataset.tleOfflineImport = '';
    button.onclick = () => {
      if (busy || closed) return;
      const input = HOST_DOC.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        try { await importBundle(file); }
        catch (error) { setStatus('离线整包导入失败 · ' + error.message, 'error'); }
      };
      input.click();
    };
    target.appendChild(button);
    offlineAction = button;
  }

  async function importBundle(file) {
    if (closed || busy) return false;
    if (file.size > MAX_SOURCE_BYTES * 2) throw new Error('离线整包过大');
    const offline = JSON.parse(await file.text());
    if (!offline?.proof || typeof offline.source !== 'string') throw new Error('请选择 TLE 离线整包');
    const next = await checkRemote({ offline });
    return next ? loadRecord(next, '导入离线整包') : false;
  }

  function compareVersions(a, b) {
    const parse = value => String(value).split(/[.-]/).slice(0, 3).map(part => Number(part) || 0);
    const av = parse(a);
    const bv = parse(b);
    for (let i = 0; i < 3; i++) {
      if (av[i] > bv[i]) return 1;
      if (av[i] < bv[i]) return -1;
    }
    return 0;
  }

  async function loadRecord(record, label, options = {}) {
    if (closed || busy) return false;
    setBusy(true);
    try {
      if (!scriptInjectionAvailable) throw new Error('当前环境没有可用的经典 script 引入能力');
      await verifySource(record);
      const previous = getActiveInstance();
      const lkg = await readLastKnownGood();
      if (options.firstInstall && previous) return false;
      if (previous && runningHash && lkg?.sha256 !== runningHash) throw new Error('缓存已被其他窗口修改');
      if (record.proof && !options.rollback && lkg && compareRelease(record, lkg) < 0) throw new Error('更新版本过旧');
      if (previous && !lkg && !matches(previous, record)) {
        throw new Error('当前已有 TLE 运行，但没有可验证的 Last Known Good 回滚缓存。为保护唯一可用实例，已拒绝升级。');
      }
      if (previous && lkg && compareVersions(previous.version, lkg.version) !== 0) {
        throw new Error('当前运行 TLE v' + previous.version + ' 与 Last Known Good 缓存 v' + lkg.version + ' 不一致，无法确认回滚备份对应当前实例，已拒绝升级。');
      }
      if (matches(previous, record)) {
        setStatus('当前已经运行 TLE v' + record.version + '，无需再次加载。', 'info');
        return true;
      }
      const confirmed = options.confirmed === true || SCRIPT_WIN.confirm(
        label + '\n\n即将加载 TLE v' + record.version + '。\n' +
        '仅从本地校验通过的缓存启动，启动检查成功后切换版本。\n' +
        '替换前会验证上一版本回滚备份；备份无法建立时不会替换当前 TLE。\n\n继续吗？'
      );
      if (!confirmed) {
        setStatus('用户取消了 TLE v' + record.version + ' 的加载；当前实例保持不变。', 'info');
        return false;
      }
      setStatus('正在为 TLE v' + record.version + ' 准备回滚备份……');
      const observed = (await idbGet('lkg'))?.sha256;
      if (lkg && observed !== lkg.sha256) throw new Error('缓存已变更，无法建立回滚备份');
      if (closed || (options.firstInstall && getActiveInstance()) || (options.automatic && !isAutoUpdateEnabled())) return false;
      // Stage and read back before replacing the only healthy instance.
      let staged;
      try { staged = await writeIndexedRecord('candidate', record); }
      catch (error) {
        distribution.cool(record, error);
        candidate = null;
        throw error;
      }

      if (getActiveInstance() !== previous) throw new Error('运行实例已变更');
      if (closed || (options.firstInstall && getActiveInstance()) || (options.automatic && !isAutoUpdateEnabled())) return false;
      setStatus('回滚备份' + (lkg ? '已验证' : '无需更换') + '，正在通过经典 script 引入 TLE v' + record.version + '……');
      try {
        await loadScriptRecord(staged, options.rollback ? 'rollback' : 'update');
        const health = inspectHealth(getActiveInstance(), record.version);
        if (!health.healthy) throw healthError(health, 'script 已加载，但 Core 健康检查未通过');
        await promote(staged, lkg, observed);
        distribution.accept(staged);
        if (!isAutoRestoreEnabled()) {
          try { setAutoRestoreEnabled(true); } catch (error) { distribution.log('preferences', 'autoRestore', error); }
        }
      } catch (error) {
        if (closed) return false;
        distribution.cool(record, error);
        candidate = null;
        console.error('[TLE Remote Loader STABLE] 远程脚本启动或健康检查失败。', error);
        const current = getActiveInstance();
        if (current && current !== previous) {
          try { await current.destroy?.(); }
          catch (destroyError) { console.error('[TLE Remote Loader STABLE] 清理失败实例时发生错误。', destroyError); }
        }
        const previousStillRunning = previous && HOST_WIN[INSTANCE_KEY] === previous && previous.state?.destroyed === false;
        if (previousStillRunning) {
          setStatus('远程加载失败：' + (error?.message || error) + '。原有 TLE 仍在运行，没有执行回滚。', 'error');
        } else {
          const fallbacks = [lkg, await readPreviousKnownGood()].filter((item, i, all) =>
            item && item.sha256 !== record.sha256 && all.findIndex(v => v?.sha256 === item.sha256) === i);
          let recovered = false;
          const rollbackErrors = [];
          for (const fallback of fallbacks) {
            try {
              setStatus('新版本启动失败，正在从 IndexedDB 缓存恢复 TLE v' + fallback.version + '……', 'warning');
              await loadScriptRecord(fallback, 'rollback');
              if (!isHealthy(getActiveInstance(), fallback.version)) throw new Error('缓存版本健康检查未通过');
              // An aborted promotion already preserved the old durable slots.
              // Never overwrite a concurrent successful update from another tab.
              setStatus('新版本启动失败，已自动恢复到 TLE v' + fallback.version + '。\n原始错误：' + (error?.message || error), 'warning');
              recovered = true;
              break;
            } catch (rollbackError) {
              rollbackErrors.push('v' + fallback.version + ': ' + (rollbackError?.message || rollbackError));
              console.error('[TLE Remote Loader STABLE] 尝试缓存回滚失败。', rollbackError);
            }
          }
          if (!recovered) setStatus('远程加载与自动回滚均失败。\n加载错误：' + (error?.message || error) + '\n回滚错误：' + (rollbackErrors.join('；') || '没有不同于候选版本的缓存源码') + '\n请重新启用原始 TLE 脚本并刷新酒馆。', 'error');
        }
        return false;
      }

      setStatus('更新成功：实际运行 TLE v' + getActiveInstance().version + '；Last Known Good 已持久保存并读回校验，刷新将恢复此版本。', 'success', true);
      return true;
    } finally { setBusy(false); if (!closed) refreshButtons(); }
  }

  async function rollback() {
    if (busy) return false;
    const record = await readPreviousKnownGood();
    if (!record) {
      setStatus('没有通过完整性校验的上一版本缓存。', 'error');
      refreshButtons();
      return false;
    }
    try {
      const current = await readLastKnownGood();
      const restored = await loadRecord(record, '恢复上一版本 v' + record.version, { rollback: true });
      if (restored) {
        distribution.cool(current, new Error('用户主动回滚'));
        candidate = null;
        refreshButtons();
      }
      return restored;
    }
    catch (error) {
      setStatus('回滚失败：' + (error?.message || error), 'error');
      return false;
    }
  }

  function delay(ms) {
    return new Promise(resolve => SCRIPT_WIN.setTimeout(resolve, ms));
  }

  async function waitForExistingCoreOrGrace(maxWaitMs) {
    const now = () => SCRIPT_WIN.performance?.now?.() ?? Date.now();
    const started = now();
    const deadline = started + Math.max(0, maxWaitMs);
    const isRunning = instance => Boolean(instance && instance.state?.destroyed === false);
    let active = getActiveInstance();
    const pollMs = maxWaitMs <= 120 ? 16 : 50;
    while (!closed && !isRunning(active)) {
      const remaining = deadline - now();
      if (remaining <= 0) break;
      await delay(Math.min(pollMs, remaining));
      active = getActiveInstance();
    }
    return {
      waitedMs: Math.max(0, now() - started),
      existingCoreObserved: isRunning(active),
    };
  }

  async function autoRestore() {
    if (!isAutoRestoreEnabled() && !HOST_WIN.__TLE_REMOTE_BOOTSTRAP_V1__) {
      setStatus('自动恢复未获授权。新版本只会在用户确认后加载。', 'info');
      return false;
    }
    let bootstrapInfo = null;
    try { bootstrapInfo = HOST_WIN.__TLE_REMOTE_BOOTSTRAP_V1__?.getInfo?.() || null; } catch {}
    const restoreGate = resolveAutoRestoreGate({
      bootstrapInfo,
      loaderVersion: LOADER_VERSION,
      legacyDelayMs: AUTO_RESTORE_DELAY,
      bootstrapGraceMs: 100,
    });
    const gateResult = await measureStartup('loader.restore.authorization-delay', () =>
      waitForExistingCoreOrGrace(restoreGate.maxWaitMs));
    diagnosticState.restoreGate = {
      mode: restoreGate.mode,
      bootstrapVersion: restoreGate.bootstrapVersion,
      maxWaitMs: restoreGate.maxWaitMs,
      waitedMs: gateResult.waitedMs,
      existingCoreObserved: gateResult.existingCoreObserved,
    };
    if (closed) return false;
    const active = getActiveInstance();
    if (active && active.state?.destroyed === false) {
      startupConflict = true;
      mountOfflineAction();
      setStatus('检测到已有 TLE v' + (active.version || '未知') + ' 正在运行。为避免重复实例，自动恢复已跳过。', 'warning');
      return false;
    }
    let record = await measureStartup('loader.restore.lkg-read-verify', readLastKnownGood);
    let restoreSource = 'lkg';
    if (!record) {
      restoreSource = 'previous';
      record = await measureStartup('loader.restore.previous-read-verify', readPreviousKnownGood);
      if (record) setStatus('主缓存不可用，尝试上一份已验证版本 v' + record.version + '……', 'warning');
    }
    if (!record) {
      setStatus('没有可恢复的 Core 缓存，将检查正式整包。', 'info');
      return false;
    }
    try {
      await loadScriptRecord(record, restoreSource);
      if (!isHealthy(getActiveInstance(), record.version)) throw new Error('缓存源码已执行，但 TLE 健康检查未通过');
      if (!isAutoRestoreEnabled()) {
        try { setAutoRestoreEnabled(true); } catch (error) { distribution.log('preferences', 'autoRestore', error); }
      }
      setStatus('自动恢复成功：实际运行 TLE v' + record.version + '。正在检查远程更新。', 'success');
      return true;
    } catch (error) {
      if (closed) return false;
      distribution.cool(record, error);
      console.error('[TLE Remote Loader STABLE] 自动恢复失败。', error);
      try { await getActiveInstance()?.destroy?.(); } catch {}
      const fallback = await readPreviousKnownGood();
      if (fallback && fallback.sha256 !== record.sha256) {
        try {
          setStatus('主缓存启动失败，正在尝试上一版本 v' + fallback.version + '……', 'warning');
          await loadScriptRecord(fallback, 'previous');
          if (!isHealthy(getActiveInstance(), fallback.version)) throw new Error('上一版本健康检查未通过');
          try { await saveLastKnownGood(fallback); } catch (cacheError) { console.warn('[TLE Remote Loader STABLE] 已恢复上一版本，但无法更新 LKG 缓存。', cacheError); }
          setStatus('已从上一版本恢复：TLE v' + fallback.version + '。主缓存错误：' + (error?.message || error), 'warning');
          return true;
        } catch (fallbackError) { console.error('[TLE Remote Loader STABLE] 上一版本自动恢复也失败。', fallbackError); }
      }
      setStatus('自动恢复失败：' + (error?.message || error) + '。请重新启用原始 TLE 脚本并刷新酒馆。', 'error');
      return false;
    }
  }

  async function maybeAutoInstallUpdate() {
    if (closed || busy || !candidate) return false;
    const active = getActiveInstance();
    // A first installation does not displace any running Core and therefore needs
    // no pre-existing rollback copy. The new validated release becomes the LKG.
    // Existing active Core instances always retain the stricter backup gate below.
    if (!active) {
      if (!HOST_WIN.__TLE_REMOTE_BOOTSTRAP_V1__) return false;
      setStatus('Bootstrap 首次安装：已验证的正式版 TLE v' + candidate.version + '，不会替换已有实例。');
      try {
        const installed = await loadRecord(candidate, '首次自动安装正式版 TLE', {
          confirmed: true, firstInstall: true
        });
        if (installed && candidate && matches(getActiveInstance(), candidate)) rememberStartupCheck(candidate.version);
        return installed;
      } catch (error) {
        setStatus('首次自动安装失败：' + (error?.message || error), 'warning');
        return false;
      }
    }
    if (!isAutoUpdateEnabled()) return false;
    if (matches(active, candidate) || compareVersions(candidate.version, active.version) < 0) return false;
    if (!isAutoRestoreEnabled()) {
      setStatus('检测到新版本，但当前 TLE 尚未授权 Loader 自动恢复；为保证首次更新安全，请先手动接管。', 'warning');
      return false;
    }
    if (!isHealthy(active, active.version)) {
      setStatus('检测到新版本，但当前 TLE 健康检查未通过；未执行自动安装。', 'warning');
      return false;
    }
    // Never displace an unbacked standalone instance. This is stricter than
    // manual updating and preserves the current version for emergency rollback.
    let previous;
    try { previous = await readLastKnownGood(); }
    catch (error) {
      setStatus('检测到新版本，但读取回滚缓存失败，已跳过自动安装：' + (error?.message || error), 'warning');
      return false;
    }
    if (!previous || previous.version !== active.version) {
      setStatus('检测到新版本，但回滚缓存与当前运行版本不一致；未执行自动安装。', 'warning');
      return false;
    }
    // Reconfirm the option after asynchronous storage access.
    if (closed || !isAutoUpdateEnabled() || getActiveInstance() !== active) return false;
    setStatus('正式版 v' + candidate.version + ' 校验通过，自动更新已开启；准备安全安装并保留上一版本。');
    try {
      const installed = await loadRecord(candidate, '自动更新', { confirmed: true, automatic: true });
      if (installed && candidate && matches(getActiveInstance(), candidate)) rememberStartupCheck(candidate.version);
      return installed;
    } catch (error) {
      setStatus('自动更新已中止；当前版本保持不变：' + (error?.message || error), 'warning');
      return false;
    }
  }

  // Last resort only: a verified, synchronous Core can show the normal update
  // controls even if Raw or the first API v3 package download is unreachable.
  async function restoreRescueCore() {
    if (closed || busy || !scriptInjectionAvailable || startupConflict || getActiveInstance() ||
        !HOST_WIN.__TLE_REMOTE_BOOTSTRAP_V1__) return false;
    const reason = diagnosticState.lastStatus?.message || '没有可用的 Core';
    const baseline = {"version": "0.3.369", "source_path": "releases/v0.3.369/TLE.js", "source_commit": "13cba196d752a6b28ceda41b8c86c82a9c46dc9b", "source_url": "https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/13cba196d752a6b28ceda41b8c86c82a9c46dc9b/releases/v0.3.369/TLE.js", "changelog_path": "releases/v0.3.369/CHANGELOG.md", "sha256": "2509d213d85d27d12c6a14367b4f00fc10aa93ea5b15dbd6fcc4cb3eaec070e3", "size_bytes": 1008594};
    let source;
    try {
      const packed = __RESCUE__;
      const bytes = Uint8Array.from(SCRIPT_WIN.atob(packed), ch => ch.charCodeAt(0));
      const stream = new SCRIPT_WIN.Blob([bytes]).stream().pipeThrough(new SCRIPT_WIN.DecompressionStream('gzip'));
      source = await new SCRIPT_WIN.Response(stream).text();
    } catch {
      if (closed || getActiveInstance()) return false;
      source = await fetchText(baseline.source_url);
    }
    const rescue = { ...baseline, source };
    await verifySource(rescue);
    if (closed || busy || getActiveInstance()) return false;
    const recovered = await loadRecord(rescue, '恢复内置正式版', {
      confirmed: true, firstInstall: true,
    });
    if (recovered) setStatus('已恢复 TLE v' + baseline.version + '，可在「版本与更新」重试。' + reason, 'warning', true);
    return recovered;
  }

  async function startup() {
    const previousQuiet = quietAutomaticCheck;
    let backgroundRefresh = null;
    try {
      quietAutomaticCheck = true;
      try {
        setBusy(true);
        try {
          measureStartup('loader.host.script-capability', testClassicScriptCapability);
          if (scriptInjectionAvailable) await measureStartup('loader.restore.total', autoRestore);
        } catch (error) {
          scriptInjectionAvailable = false;
          diagnosticState.scriptInjectionAvailable = false;
          setStatus('经典 script 引入环境检查失败：' + (error?.message || error) + '。当前不会替换 TLE。', 'error');
          console.error('[TLE Remote Loader STABLE] 启动环境检查或自动恢复失败。', error);
        } finally {
          setBusy(false);
          refreshButtons();
        }
      } finally {
        quietAutomaticCheck = previousQuiet;
      }

      // A healthy, ready Core is already usable. Its remote update check is
      // maintenance work and must not hold the Loader ready promise open.
      // If no ready Core exists yet, keep the check on the critical path:
      // it may be required to install the first Core or restore the rescue Core.
      const active = getActiveInstance();
      const coreReady = Boolean(active && isHealthy(active, active.version));
      if (!closed) {
        if (coreReady) backgroundRefresh = measureStartup('loader.refresh-automatic', refreshAutomatic);
        else await measureStartup('loader.refresh-automatic', refreshAutomatic);
      }
    } finally {
      // measure() retains its completion callback after stop(), so a
      // background stage remains measurable without blocking Core readiness.
      startupTiming.stop();
    }
    if (backgroundRefresh) {
      void backgroundRefresh.catch(error => {
        if (!closed) setStatus('后台自动更新检查失败：' + (error?.message || error), 'warning');
      });
    }
  }

  async function refreshAutomatic() {
    if (closed) return;
    if (busy) { scheduleCheck(RETRY_INTERVAL); return; }
    const previousQuiet = quietAutomaticCheck;
    quietAutomaticCheck = true;
    let nextDelay = RETRY_INTERVAL;
    try {
      const remaining = startupCheckRemaining(getActiveInstance());
      if (remaining > 0) {
        nextDelay = remaining;
        return;
      }
      await checkRemote({ automatic: true });
      if (!closed) await maybeAutoInstallUpdate();
      if (!closed && !getActiveInstance()) await restoreRescueCore();
      nextDelay = candidate && matches(getActiveInstance(), candidate)
        ? CHECK_INTERVAL : (candidate && !isAutoUpdateEnabled() ? CHECK_INTERVAL : RETRY_INTERVAL);
    } catch (error) {
      setStatus('自动更新或恢复失败：' + (error?.message || error), 'warning');
    } finally {
      quietAutomaticCheck = previousQuiet;
      if (!closed) scheduleCheck(!candidate && diagnosticState.cooldown?.until > Date.now()
        ? Math.min(CHECK_INTERVAL, Math.max(300000, diagnosticState.cooldown.until - Date.now())) : nextDelay);
    }
  }
  function scheduleCheck(ms = CHECK_INTERVAL) {
    SCRIPT_WIN.clearTimeout(checkTimer);
    if (!closed) checkTimer = SCRIPT_WIN.setTimeout(() => void refreshAutomatic(), ms);
  }

  function destroy() {
    if (closed) return;
    closed = true;
    offlineAction?.remove();
    controller.abort();
    SCRIPT_WIN.clearTimeout(checkTimer);
    invalidateCacheDb();
    diagnosticState.destroyed = true;
    diagnosticState.busy = false;
    if (HOST_WIN[LOADER_KEY] === api) delete HOST_WIN[LOADER_KEY];
  }

  function getInfo() {
    // Read-only snapshot. Never dispatch a state-change event here: TLE calls
    // getInfo() while handling that same event, so re-dispatch would recurse.
    return {
      loaderVersion: LOADER_VERSION,
      channel: CHANNEL,
      currentVersion: getActiveInstance()?.version || null,
      availableVersion: candidate?.version || null,
      updateAvailable: diagnosticState.updateAvailable,
      hasLastKnownGood: Boolean(diagnosticState.cache.lkg),
      autoRestoreAuthorized: isAutoRestoreEnabled(),
      autoUpdateEnabled: isAutoUpdateEnabled(),
      revision: diagnosticState.revision ?? null,
      availableRevision: candidate?.revision ?? null,
      checkedAt: diagnosticState.remoteCheckedAt,
      busy,
      restoreGate: diagnosticState.restoreGate ? { ...diagnosticState.restoreGate } : null,
      lastStatus: diagnosticState.lastStatus,
    };
  }

  async function adoptCurrent() {
    if (busy) return false;
    let record = candidate;
    if (!record) {
      record = await checkRemote();
    }
    if (!record || !matches(getActiveInstance(), record)) {
      setStatus('接管失败：当前运行的版本与已校验的正式源码版本不一致；原有 TLE 未被修改。', 'warning');
      return false;
    }
    if (!SCRIPT_WIN.confirm('确认让 Loader 接管当前已验证的 TLE v' + record.version + ' 吗？\n\n启用后会保存校验源码作为自动恢复版本。请先禁用单独导入的 TLE 脚本，避免刷新时重复启动；以后通过面板检查更新。')) return false;
    try {
      await verifySource(record);
      await saveLastKnownGood(record);
      const saved = await readLastKnownGood();
      if (!saved || saved.sha256 !== record.sha256) throw new Error('缓存回读校验失败');
      setAutoRestoreEnabled(true);
      setStatus('当前 TLE v' + record.version + ' 已交给 Loader 管理。请禁用原单独导入的 TLE 脚本后再刷新。', 'success');
      refreshButtons();
      return true;
    } catch (error) {
      setStatus('接管失败：' + (error?.message || error), 'error');
      return false;
    }
  }

  const api = {
    version: LOADER_VERSION,
    channel: CHANNEL,
    bootstrapManaged: true,
    diagnostics: diagnosticState,
    getInfo,
    checkRemote: async () => {
      const record = await checkRemote();
      if (!record && diagnosticState.lastStatus?.kind === 'error') throw new Error(diagnosticState.lastStatus.message);
      return record && { version: record.version, revision: record.revision, sha256: record.sha256 };
    },
    loadRemote: async () => {
      if (!candidate) await checkRemote();
      if (!candidate) return false;
      return loadRecord(candidate, '手动加载正式版 TLE');
    },
    importBundle,
    adoptCurrent,
    setAutoUpdateEnabled,
    rollback,
    setAutoRestore: setAutoRestoreEnabled,
    destroy,
    ready: null,
  };
  HOST_WIN[LOADER_KEY] = api;

  SCRIPT_WIN.addEventListener('pagehide', destroy, { once: true, signal: controller.signal });
  SCRIPT_WIN.addEventListener('beforeunload', destroy, { once: true, signal: controller.signal });

  setStatus('Headless Loader v' + LOADER_VERSION + ' 已启动。默认自动安装经过验证的正式版；可在 TLE 面板关闭。手动更新仍会要求确认。', 'info');
  refreshButtons();
  HOST_WIN.addEventListener('tle-loader-auto-update-preference', () => {
    if (isAutoUpdateEnabled()) scheduleCheck(0);
  }, { signal: controller.signal });
  HOST_WIN.addEventListener('online', () => scheduleCheck(0), { signal: controller.signal });
  HOST_WIN.addEventListener('storage', event => {
    if (event.key === AUTO_UPDATE_KEY) {
      refreshButtons();
      if (isAutoUpdateEnabled()) {
        try { getStorage()?.removeItem(STARTUP_CHECK_KEY); } catch {}
        scheduleCheck(0);
      }
    }
  }, { signal: controller.signal });
  api.ready = startup();
  console.info('[TLE Remote Loader STABLE] Headless Loader v' + LOADER_VERSION + ' 已启动。稳定通道自动更新；通过 TLE 面板查看运行版本与设置。', diagnosticState);
})();
