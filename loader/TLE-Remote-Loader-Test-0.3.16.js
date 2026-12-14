(() => {
  'use strict';

  // Tavern Layout Engine · Personal Test Loader 0.3.16 (visible startup)
  // Test-only fast track: take over Stable when explicitly enabled, isolate Test authorization, and keep verified rollback when available.

  const SCRIPT_WIN = window;
  const SCRIPT_DOC = SCRIPT_WIN.document;
  let HOST_WIN;
  let HOST_DOC;

function sameNode(left, right) {
  if (!left || !right) return false;
  if (left === right) return true;
  try {
    if (typeof left.isSameNode === 'function' && left.isSameNode(right) === true) return true;
  } catch {}
  try {
    if (typeof right.isSameNode === 'function' && right.isSameNode(left) === true) return true;
  } catch {}
  try {
    if (typeof left.compareDocumentPosition === 'function' && left.compareDocumentPosition(right) === 0) return true;
  } catch {}
  return false;
}

function sameHostDocument(left, right) {
  if (!left || !right) return false;
  if (left === right || sameNode(left, right)) return true;
  return sameNode(left.documentElement, right.documentElement);
}

function inspectCoreHealth(api, expectedVersion, hostWindow, hostDocument) {
  const checks = {
    instance: Boolean(api),
    version: api?.version === expectedVersion,
    ready: api?.ready !== false,
    destroy: typeof api?.destroy === 'function',
    state: Boolean(api?.state),
    alive: api?.state?.destroyed === false,
    stateReady: api?.state?.ready !== false,
    hostWindow: Boolean(api?.hostWindow && (api.hostWindow === hostWindow || sameHostDocument(api.hostWindow.document, hostDocument))),
    hostDocument: sameHostDocument(api?.hostDocument, hostDocument),
  };
  const failed = Object.keys(checks).filter(key => !checks[key]);
  return Object.freeze({
    healthy: failed.length === 0,
    checks: Object.freeze(checks),
    failed: Object.freeze(failed),
  });
}


/**
 * Resolve the canonical host Window through the host Document's defaultView.
 * Embedded WebKit hosts can expose distinct Window/Document wrappers from
 * iframe.parent and the script execution realm.
 */
function resolveHostContext(scriptWindow) {
  let parentWindow = null;
  let parentDocument = null;
  try { parentWindow = scriptWindow?.parent || null; } catch {}
  try { parentDocument = parentWindow?.document || null; } catch {}
  if (!parentWindow || !parentDocument?.documentElement || !parentDocument?.body) {
    throw new Error('无法访问酒馆宿主页面');
  }

  let defaultView = null;
  try { defaultView = parentDocument.defaultView || null; } catch {}
  if (defaultView) {
    let defaultDocument = null;
    try { defaultDocument = defaultView.document || null; } catch {}
    if (sameHostDocument(defaultDocument, parentDocument)) {
      return Object.freeze({
        hostWindow: defaultView,
        hostDocument: defaultDocument,
        source: 'document.defaultView',
      });
    }
  }

  return Object.freeze({
    hostWindow: parentWindow,
    hostDocument: parentDocument,
    source: 'parent-fallback',
  });
}


  let feedback = null;
  let feedbackText = null;
  let feedbackCopy = null;
  function reportEarly(message) {
    try { SCRIPT_WIN.alert('TLE Test Loader 0.3.16\n' + message); } catch {}
    try { SCRIPT_WIN.console.error('[TLE Test 0.3.16]', message); } catch {}
  }
  try {
    const ctx = resolveHostContext(SCRIPT_WIN);
    HOST_WIN = ctx.hostWindow;
    HOST_DOC = ctx.hostDocument;
    const old = HOST_DOC.getElementById('tle-test-loader-startup-feedback');
    old?.remove();
    feedback = HOST_DOC.createElement('div');
    feedback.id = 'tle-test-loader-startup-feedback';
    feedback.setAttribute('role','status');
    feedback.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);width:min(92vw,480px);z-index:2147483647;padding:12px;border:1px solid currentColor;border-radius:8px;background:var(--SmartThemeBlurTintColor,#292929);color:var(--SmartThemeBodyColor,#eee);box-sizing:border-box;font:14px/1.5 sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 4px 18px #0005;';
    const heading = HOST_DOC.createElement('strong');
    heading.textContent = 'TLE Test Loader 0.3.16';
    feedbackText = HOST_DOC.createElement('div');
    feedbackText.textContent = '脚本已执行，正在初始化……';
    feedbackCopy = HOST_DOC.createElement('button');
    feedbackCopy.textContent = '复制诊断';
    feedbackCopy.className = 'menu_button';
    feedbackCopy.addEventListener('click', async () => {
      const d = HOST_WIN.__TLE_REMOTE_LOADER_TEST_V1__?.diagnostics;
      const report = JSON.stringify({version:'0.3.16',status:feedbackText.textContent,diagnostics:d || null},null,2);
      try { await HOST_WIN.navigator.clipboard.writeText(report); feedbackCopy.textContent='已复制'; }
      catch { try { SCRIPT_WIN.prompt('复制诊断信息',report); } catch {} }
    });
    const close = HOST_DOC.createElement('button');
    close.textContent = '关闭';
    close.className = 'menu_button';
    close.addEventListener('click',()=>feedback?.remove());
    feedback.append(heading,feedbackText,feedbackCopy,close);
    HOST_DOC.body.appendChild(feedback);
  } catch (error) {
    reportEarly('宿主或启动提示初始化失败：' + (error?.message || error));
    if (!HOST_WIN || !HOST_DOC) return;
  }

  const LOADER_VERSION = '0.3.16';
  const PROJECT = 'Tavern Layout Engine';
  const CHANNEL = 'test';
  const MANIFEST_URL = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/integration/phase-3.6.3-scroll-bottom-20261130/channels/test.json';
  const INSTANCE_KEY = '__TAVERN_LAYOUT_ENGINE_V02__';
  const LOADER_KEY = '__TLE_REMOTE_LOADER_TEST_V1__';
  const BOOTSTRAP_KEY = '__TLE_REMOTE_BOOTSTRAP_V1__';
  const STABLE_LOADER_KEY = '__TLE_REMOTE_LOADER_STABLE_V1__';
  const LKG_KEY = 'tle.loader.personalTest.lastKnownGood.v1';
  const PREVIOUS_KEY = 'tle.loader.personalTest.previousKnownGood.v1';
  const AUTO_RESTORE_KEY = 'tle.loader.personalTest.autoRestore.v1';
  const LEGACY_AUTO_RESTORE_KEY = 'tle.loader.test.autoRestore.v1';
  const MANUAL_STOP_KEY = 'tle.loader.personalTest.manualStop.v1';
  const STARTUP_CHECK_KEY = 'tle.loader.personalTest.startupCheck.v1';
  const STARTUP_CHECK_INTERVAL = 120000;
  const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
  const CACHE_DB_NAME = 'TLE_Personal_Test_Cache_v1';
  const CACHE_DB_VERSION = 1;
  const CACHE_STORE_NAME = 'records';
  let cacheDbPromise = null;
  const cacheFlags = { lkg: false, previous: false };

  const previousLoader = HOST_WIN[LOADER_KEY];
  let previousLoaderStop = Promise.resolve();
  try {
    previousLoaderStop = Promise.resolve(previousLoader?.destroy?.({ preserveAutoRestore: true }))
      .catch(error => console.error('[TLE Remote Loader TEST] 替换旧 Loader 时停止旧运行实例失败。', error));
  } catch (error) {
    console.error('[TLE Remote Loader TEST] 替换旧 Loader 时停止旧运行实例失败。', error);
  }

  const controller = new SCRIPT_WIN.AbortController();
  let candidate = null;
  let busy = false;
  let scriptInjectionAvailable = false;
  let closed = false;
  let managedCore = null;
  let shutdownPromise = null;
  let startupPromise = null;
  let quietStartup = false;
  let sessionAuthorized = true;
  let loadPromise = null;

  // Headless mode: no DOM panel, no floating launcher, no Shadow DOM.
  const diagnosticState = {
    version: LOADER_VERSION,
    channel: CHANNEL,
    startedAt: new Date().toISOString(),
    headless: false,
    uiMounted: Boolean(feedback?.isConnected),
    scriptInjectionAvailable: false,
    lastLoadMethod: null,
    remoteScriptError: null,
    activeVersion: null,
    autoRestoreAuthorized: false,
    manualStop: false,
    coreShutdown: 'not-requested',
    cache: { lkg: false, previous: false },
    restoreGuard: { mode: 'not-started', competingOwner: null, activeCoreDetected: false, graceDelayMs: 0 },
    lastStatus: null,
    destroyed: false,
  };
  try { HOST_WIN.__TLE_REMOTE_LOADER_DIAGNOSTICS__ = diagnosticState; } catch {}

  function setStatus(message, kind = 'info', notify = false) {
    if (closed) return;
    const text = String(message || '');
    if (feedbackText) feedbackText.textContent = text;
    diagnosticState.lastStatus = { message: text.slice(0, 1600), kind, at: new Date().toISOString() };
    const method = kind === 'error' ? 'error' : (kind === 'warning' ? 'warn' : 'info');
    try { HOST_WIN.console?.[method]?.('[TLE Remote Loader TEST] ' + text); } catch {}
    if (kind !== 'info' && (!quietStartup || notify)) {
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

  async function takeOverStableChain() {
    let bootstrap = null;
    let stableLoader = null;
    try { bootstrap = HOST_WIN[BOOTSTRAP_KEY] || null; } catch {}
    try { stableLoader = HOST_WIN[STABLE_LOADER_KEY] || null; } catch {}
    const coreBefore = getActiveInstance();
    const stoppedOwners = [];

    if (bootstrap && typeof bootstrap.destroy === 'function') {
      try {
        await Promise.resolve(bootstrap.destroy());
        stoppedOwners.push('Permanent Bootstrap ' + (bootstrap.version || '1.0.6'));
      } catch (error) {
        throw new Error('无法停止 Stable Bootstrap：' + (error?.message || error));
      }
    }
    if (stableLoader && typeof stableLoader.destroy === 'function'
      && stableLoader.diagnostics?.destroyed !== true) {
      try {
        await Promise.resolve(stableLoader.destroy());
        stoppedOwners.push('Stable Loader ' + (stableLoader.version || 'unknown'));
      } catch (error) {
        throw new Error('无法停止 Stable Loader：' + (error?.message || error));
      }
    }

    // Bootstrap.destroy() may also destroy the Core. A direct Stable Loader
    // destroy does not, so remove any remaining non-Test Core before takeover.
    await delay(0);
    let active = getActiveInstance();
    if (managedCore && (active !== managedCore || managedCore.state?.destroyed === true)) {
      managedCore = null;
    }
    if (coreBefore && (active !== coreBefore || coreBefore.state?.destroyed === true)) {
      stoppedOwners.push('TLE Core v' + (coreBefore.version || 'unknown'));
    }
    if (active && active !== managedCore && active.state?.destroyed !== true) {
      if (typeof active.destroy !== 'function') {
        throw new Error('检测到 TLE v' + (active.version || '未知') + ' 仍在运行，但没有可用的 destroy() 接口');
      }
      try {
        await Promise.resolve(active.destroy());
        if (!stoppedOwners.some(owner => owner.startsWith('TLE Core '))) {
          stoppedOwners.push('TLE Core v' + (active.version || 'unknown'));
        }
      } catch (error) {
        throw new Error('无法卸载现有 TLE Core：' + (error?.message || error));
      }
      if (getActiveInstance() === active && active.state?.destroyed !== true) {
        throw new Error('现有 TLE Core 的 destroy() 已返回，但实例仍处于活动状态');
      }
    }

    await delay(0);
    active = getActiveInstance();
    if (active && active !== managedCore && active.state?.destroyed !== true) {
      throw new Error('Stable/Test 接管后仍检测到活动 Core v' + (active.version || '未知'));
    }

    diagnosticState.restoreGuard = {
      mode: 'test-takeover-complete',
      competingOwner: stoppedOwners.join(' + ') || null,
      activeCoreDetected: stoppedOwners.some(owner => owner.startsWith('TLE Core ')),
      graceDelayMs: 0,
      checkedAt: new Date().toISOString(),
    };
    // Keep the first real Stable takeover record; later Test-only updates call
    // this idempotent function again with no competing owner to stop.
    if (stoppedOwners.length || !diagnosticState.stableTakeover) {
      diagnosticState.stableTakeover = {
        completedAt: new Date().toISOString(),
        stoppedOwners,
      };
    }
    return stoppedOwners;
  }

  function setRestoreGuard(mode, competingOwner = null, activeCoreDetected = false) {
    diagnosticState.restoreGuard = {
      mode,
      competingOwner,
      activeCoreDetected: activeCoreDetected === true,
      graceDelayMs: 0,
      checkedAt: new Date().toISOString(),
    };
  }

  function isHealthy(api, expectedVersion) {
    try {
      const result = inspectCoreHealth(api, expectedVersion, HOST_WIN, HOST_DOC);
      diagnosticState.healthCheck = { failed: result.failed, checks: result.checks };
      return result.healthy;
    } catch (error) {
      diagnosticState.healthCheck = { failed: ['host identity'], error: String(error) };
      return false;
    }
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
        console.warn('[TLE Loader TEST] WebCrypto 不可用，切换纯 JS SHA-256。', error);
      }
    }
    return sha256Fallback(bytes);
  }

  async function verifySource(record) {
    if (!record || typeof record.source !== 'string') throw new Error('源码内容缺失');
    const bytes = encodeUtf8(record.source);
    if (bytes.byteLength > MAX_SOURCE_BYTES) throw new Error('源码超过安全大小限制');
    if (bytes.byteLength !== record.size_bytes) {
      throw new Error(`源码长度不匹配：期望 ${record.size_bytes}，实际 ${bytes.byteLength}`);
    }
    const actualHash = await sha256(record.source);
    if (actualHash !== record.sha256) throw new Error('SHA-256 校验失败');
    return true;
  }

  async function fetchText(url, timeoutMs = 20000) {
    const requestController = new SCRIPT_WIN.AbortController();
    const timer = SCRIPT_WIN.setTimeout(() => requestController.abort(), timeoutMs);
    try {
      const response = await SCRIPT_WIN.fetch(url, {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'follow',
        signal: requestController.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
      return await response.text();
    } finally {
      SCRIPT_WIN.clearTimeout(timer);
    }
  }

  function validateManifest(manifest) {
    if (!manifest || manifest.schema_version !== 1) throw new Error('版本清单 schema_version 不受支持');
    if (manifest.project !== PROJECT || manifest.channel !== CHANNEL) throw new Error('版本清单项目或更新通道不匹配');
    if (manifest.minimum_loader_version && compareVersions(LOADER_VERSION, manifest.minimum_loader_version) < 0) {
      throw new Error(`当前 Loader v${LOADER_VERSION} 低于清单要求的 v${manifest.minimum_loader_version}`);
    }
    // Use a real SemVer digit matcher; double-escaped regex literals reject valid values such as 0.3.369.
    if (manifest.stable_baseline_version && !/^[0-9]+\.[0-9]+\.[0-9]+$/.test(manifest.stable_baseline_version)) {
      throw new Error('Stable 基线版本字段无效');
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
    const expectedPath = /^\/jerinmiss620-web\/Tavern-Layout-Engine\/[a-f0-9]{40}\/test-releases\/v\d+\.\d+\.\d+\/TLE\.js$/;
    if (sourceUrl.protocol !== 'https:' || sourceUrl.hostname !== 'raw.githubusercontent.com' || !expectedPath.test(sourceUrl.pathname)) {
      throw new Error('源码地址不在受信任的仓库与版本路径内');
    }
    if (!sourceUrl.pathname.includes(`/test-releases/v${release.version}/TLE.js`)) {
      throw new Error('源码 URL 版本目录与清单版本号不一致');
    }
    if (release.source_path !== `test-releases/v${release.version}/TLE.js`) {
      throw new Error('源码路径字段与版本号不一致');
    }
    const commitMatch = sourceUrl.pathname.match(/^\/jerinmiss620-web\/Tavern-Layout-Engine\/([a-f0-9]{40})\/test-releases\/v\d+\.\d+\.\d+\/TLE\.js$/);
    if (!commitMatch || (release.source_commit && release.source_commit !== commitMatch[1])) {
      throw new Error('源码 Commit 与固定下载地址不一致');
    }
    return release;
  }

  function getStorage() {
    try { return HOST_WIN.localStorage; }
    catch { return null; }
  }

  function serializeRecord(record) {
    return {
      schema_version: 1,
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

  function getCacheDb() {
    if (!cacheDbPromise) {
      cacheDbPromise = new Promise((resolve, reject) => {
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
          db.onversionchange = () => { try { db.close(); } catch {} };
          resolve(db);
        };
        request.onerror = () => reject(request.error || new Error('IndexedDB 打开失败'));
        request.onblocked = () => reject(new Error('IndexedDB 数据库升级被其他页面阻塞'));
      });
    }
    return cacheDbPromise;
  }

  async function idbGet(slot) {
    const db = await getCacheDb();
    return new Promise((resolve, reject) => {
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
    });
  }

  async function idbPut(slot, record) {
    const db = await getCacheDb();
    const payload = { ...serializeRecord(record), slot };
    return new Promise((resolve, reject) => {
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
    });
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
      console.warn('[TLE Loader TEST] IndexedDB 缓存已验证，但 localStorage 索引写入失败。', error);
      return false;
    }
  }

  async function writeIndexedRecord(slot, record) {
    await verifySource(record);
    await idbPut(slot, record);
    const stored = await idbGet(slot);
    if (!stored) throw new Error('IndexedDB 写入后未能读取缓存记录');
    await verifySource(stored);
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
      console.warn('[TLE Loader TEST] IndexedDB 无法打开，已回退到 localStorage 源码缓存。', openError);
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
      console.warn(`[TLE Loader TEST] ${label} IndexedDB 读取失败，尝试兼容缓存。`, error);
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
        console.warn(`[TLE Loader TEST] ${label} 迁移到 IndexedDB 失败，暂时保留原始 localStorage 缓存。`, migrationError);
        return payload;
      }
    } catch (error) {
      cacheFlags[slot] = false;
      console.warn(`[TLE Loader TEST] ${label} 缓存校验失败。`, error);
      return null;
    }
  }

  async function saveLastKnownGood(record) {
    return bounded(saveRecord(LKG_KEY, record), 6000, 'Test 缓存写入超时');
  }

  async function readLastKnownGood() {
    try { return await bounded(readRecord(LKG_KEY, 'Last Known Good'), 3500, 'Test 缓存读取超时'); } catch { return null; }
  }

  async function savePreviousKnownGood(record) {
    return bounded(saveRecord(PREVIOUS_KEY, record), 6000, 'Test 上一版本缓存写入超时');
  }

  async function readPreviousKnownGood() {
    try { return await bounded(readRecord(PREVIOUS_KEY, 'Previous Known Good'), 3500, 'Test 上一版本缓存读取超时'); } catch { return null; }
  }

  function isAutoRestoreEnabled() { return sessionAuthorized; }

  function isManualStopEnabled() { return diagnosticState.manualStop === true; }

  function setManualStopEnabled(enabled) {
    diagnosticState.manualStop = Boolean(enabled);
    try { getStorage()?.setItem(MANUAL_STOP_KEY, enabled ? 'true' : 'false'); } catch {}
  }

  function setAutoRestoreEnabled(enabled) {
    sessionAuthorized = Boolean(enabled);
    diagnosticState.autoRestoreAuthorized = sessionAuthorized;
    if (enabled) setManualStopEnabled(false);
    try { getStorage()?.setItem(AUTO_RESTORE_KEY, enabled ? 'true' : 'false'); } catch {}
    refreshButtons();
  }

  async function ensureAutoRestorePermission() {
    return sessionAuthorized && !isManualStopEnabled();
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

  function sha256ToSri(hash) {
    if (!/^[a-f0-9]{64}$/i.test(hash || '')) throw new Error('SRI SHA-256 字段无效');
    const bytes = [];
    for (let i = 0; i < hash.length; i += 2) bytes.push(parseInt(hash.slice(i, i + 2), 16));
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    if (typeof SCRIPT_WIN.btoa !== 'function') throw new Error('当前浏览器不支持 SRI 编码');
    return 'sha256-' + SCRIPT_WIN.btoa(binary);
  }

  function appendClassicScript(src, integrity, method) {
    return new Promise((resolve, reject) => {
      const mount = SCRIPT_DOC.head || SCRIPT_DOC.documentElement;
      if (!mount?.appendChild) {
        reject(new Error('Tavern Helper script document 没有可用的 script 挂载点'));
        return;
      }
      const script = SCRIPT_DOC.createElement('script');
      script.async = false;
      script.src = src;
      script.dataset.tleRemoteLoader = LOADER_VERSION;
      script.referrerPolicy = 'no-referrer';
      if (integrity) {
        script.integrity = integrity;
        script.crossOrigin = 'anonymous';
      }
      let settled = false;
      const timer = SCRIPT_WIN.setTimeout(() => {
        if (settled) return;
        settled = true;
        script.onload = null;
        script.onerror = null;
        script.remove();
        reject(new Error('外部 script 加载超时（45 秒）'));
      }, 45000);
      script.onload = () => {
        if (settled) return;
        settled = true;
        SCRIPT_WIN.clearTimeout(timer);
        script.remove();
        resolve(method);
      };
      script.onerror = () => {
        if (settled) return;
        settled = true;
        SCRIPT_WIN.clearTimeout(timer);
        script.remove();
        reject(new Error('外部 script 加载失败：网络、CORS 或 Subresource Integrity 校验未通过'));
      };
      try { mount.appendChild(script); }
      catch (error) {
        if (!settled) {
          settled = true;
          SCRIPT_WIN.clearTimeout(timer);
          script.remove();
          reject(error);
        }
      }
    });
  }

  async function loadScriptRecord(record, options = {}) {
    await verifySource(record);
    const preferRemote = options.preferRemote !== false;
    if (preferRemote && record.source_url) {
      let remoteMethod = null;
      try {
        const integrity = sha256ToSri(record.sha256);
        remoteMethod = await appendClassicScript(record.source_url, integrity, 'remote-script-src+sri');
      } catch (error) {
        diagnosticState.remoteScriptError = String(error?.message || error).slice(0, 400);
        console.warn('[TLE Remote Loader TEST] 远程 script-src 不可用；改用已通过 SHA-256 校验的本地缓存源码。', error);
      }
      if (remoteMethod) {
        diagnosticState.lastLoadMethod = remoteMethod;
        diagnosticState.remoteScriptError = null;
        await waitForCore(record.version);
        return remoteMethod;
      }
    }
    if (!SCRIPT_WIN.Blob || !SCRIPT_WIN.URL?.createObjectURL) {
      throw new Error('当前浏览器不支持 Blob script 回退');
    }
    const blob = new SCRIPT_WIN.Blob([record.source], { type: 'text/javascript;charset=utf-8' });
    const blobUrl = SCRIPT_WIN.URL.createObjectURL(blob);
    try {
      const method = await appendClassicScript(blobUrl, null, 'verified-blob-script-fallback');
      diagnosticState.lastLoadMethod = method;
      await waitForCore(record.version);
      return method;
    } finally {
      SCRIPT_WIN.URL.revokeObjectURL(blobUrl);
    }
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
    diagnosticState.activeVersion = active?.state?.destroyed === false ? (active.version || null) : null;
    diagnosticState.autoRestoreAuthorized = isAutoRestoreEnabled();
    diagnosticState.manualStop = isManualStopEnabled();
    diagnosticState.cache = {
      lkg: hasStoredLkg() || cacheFlags.lkg,
      previous: hasStoredPrevious() || cacheFlags.previous,
    };
  }

  function recentStartupCheck(active) {
    if (!active || !isHealthy(active, active.version)) return false;
    try {
      const record = JSON.parse(getStorage()?.getItem(STARTUP_CHECK_KEY) || 'null');
      const elapsed = Date.now() - record?.at;
      return record?.version === active.version && elapsed >= 0 && elapsed < STARTUP_CHECK_INTERVAL;
    } catch { return false; }
  }

  function rememberStartupCheck(version) {
    try { getStorage()?.setItem(STARTUP_CHECK_KEY, JSON.stringify({ version, at: Date.now() })); }
    catch {} // Storage unavailability never suppresses a future check.
  }

  async function checkRemote(options = {}) {
    if (busy || loadPromise || closed) return candidate;
    const automatic = options.automatic === true;
    const promptUpdate = options.promptUpdate !== false;
    setBusy(true);
    candidate = null;
    let shouldLoad = false;
    try {
      setStatus('正在读取测试通道版本清单……');
      const manifestText = await fetchText(MANIFEST_URL + '?_tle=' + Date.now());
      let manifest;
      try { manifest = JSON.parse(manifestText); }
      catch { throw new Error('远程版本清单不是有效 JSON'); }
      const release = validateManifest(manifest);
      const running = getActiveInstance();
      if (automatic && running === managedCore && isHealthy(running, release.version)) {
        const cached = await readLastKnownGood();
        if (cached?.sha256 === release.sha256 && cached.size_bytes === release.size_bytes
          && cached.version === release.version) {
          managedCore = running;
          rememberStartupCheck(release.version);
          setStatus('当前运行版本已经是最新版本，无需重新下载。');
          return null;
        }
      }
      setStatus('已找到远程版本 v' + release.version + '，正在下载并校验源码……');
      const source = await fetchText(release.source_url);
      const record = {
        version: release.version,
        sha256: release.sha256,
        size_bytes: release.size_bytes,
        source_url: release.source_url,
        source_commit: release.source_commit || null,
        source,
      };
      await verifySource(record);
      const active = getActiveInstance();
      const activeVersion = active?.version || null;
      if (active === managedCore && activeVersion && compareVersions(release.version, activeVersion) < 0) {
        setStatus('远程版本 v' + release.version + ' 低于当前运行版本 v' + activeVersion + '，为避免意外降级已忽略。', 'warning');
        candidate = null;
        return null;
      }
      candidate = record;
      if (active === managedCore && isHealthy(active, record.version)) {
        managedCore = active;
        let cacheWarning = '';
        try {
          const currentLkg = await readLastKnownGood();
          if (currentLkg && currentLkg.sha256 !== record.sha256) await savePreviousKnownGood(currentLkg);
          if (!currentLkg || currentLkg.sha256 !== record.sha256) await saveLastKnownGood(record);
        } catch (cacheError) {
          cacheWarning = '；当前 TLE 健康运行，但缓存维护失败：' + (cacheError?.message || cacheError);
          console.warn('[TLE Remote Loader TEST] 当前实例健康；缓存维护失败，不影响运行。', cacheError);
        }
        if (automatic && !cacheWarning) rememberStartupCheck(record.version);
        setStatus('远程源码校验通过：v' + record.version + '。当前运行版本已经是最新版本，无需重新加载。' + cacheWarning, cacheWarning ? 'warning' : 'success');
      } else if (isManualStopEnabled() && options.forceLoad !== true) {
        setStatus('Test Core 已手动停止，酒馆原始布局保持恢复状态。远程候选已校验，但不会自动重新加载；如需恢复 Test，请手动执行加载。', 'info');
      } else {
        const lkg = await readLastKnownGood();
        const backupNote = active && (!lkg || compareVersions(active.version, lkg.version) !== 0)
          ? '\n当前 Core 没有匹配的 Last Known Good 缓存；Test 单用户通道仍允许继续，失败时会尝试所有可用历史缓存。'
          : '';
        shouldLoad = automatic
          ? isAutoRestoreEnabled() && !isManualStopEnabled()
          : promptUpdate;
        setStatus(
          (activeVersion ? '发现可用更新：v' + activeVersion + ' → v' + record.version + '。' : '发现可安装版本：v' + record.version + '。') +
          (automatic ? (shouldLoad ? '源码校验通过，将安装 Test 候选。' : '等待用户授权；不会自动替换。') : '源码校验通过。将使用浏览器原生确认框征求加载许可。') +
          backupNote,
          'info'
        );
      }
    } catch (error) {
      setStatus('检查失败：' + (error?.message || error) + '。现有 TLE 不会被修改。', 'error', true);
      console.error('[TLE Remote Loader TEST] 远程检查失败。', error);
    } finally {
      setBusy(false);
      refreshButtons();
    }
    if (shouldLoad && candidate) {
      const active = getActiveInstance();
      try {
        if (automatic && (!isAutoRestoreEnabled() || closed || isManualStopEnabled())) return candidate;
        const installed = await loadRecord(candidate, active ? '远程更新' : '首次远程安装', { preferRemote: true, confirmed: automatic });
        if (automatic && installed && isHealthy(getActiveInstance(), candidate.version) && diagnosticState.lastStatus?.kind === 'success') {
          rememberStartupCheck(candidate.version);
        }
      } catch (loadError) {
        setStatus('远程版本已校验，但本次未能加载：' + (loadError?.message || loadError), 'warning', true);
      }
    }
    return candidate;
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

  function loadRecord(record, label, options = {}) {
    if (loadPromise || busy || closed) return Promise.resolve(false);
    loadPromise = loadRecordOnce(record, label, options).finally(() => { loadPromise = null; });
    return loadPromise;
  }

  async function loadRecordOnce(record, label, options = {}) {
    if (busy || closed) return false;
    if (!scriptInjectionAvailable) throw new Error('当前环境没有可用的经典 script 引入能力');
    await verifySource(record);
    const lkg = await readLastKnownGood();
    if (closed) return false;
    if (managedCore && getActiveInstance() === managedCore && isHealthy(managedCore, record.version)) {
      setStatus('当前已经运行 Test TLE v' + record.version + '，无需再次加载。', 'success');
      return true;
    }
    if (options.confirmed === true && (!isAutoRestoreEnabled() || isManualStopEnabled())) return false;
    const confirmed = options.confirmed === true || SCRIPT_WIN.confirm(
      label + '\n\n即将加载 TLE v' + record.version + '。\n' +
      '优先通过不可变 GitHub script.src + SRI 引入；外部脚本失败时回退到已校验的本地缓存脚本。\n' +
      '会优先验证并保留上一版本缓存；若没有匹配备份，Test 仍会继续更新，失败时尝试恢复所有可用历史缓存。\n\n继续吗？'
    );
    if (!confirmed) {
      setStatus('用户取消了 TLE v' + record.version + ' 的加载；当前实例保持不变。', 'info');
      return false;
    }
    // Do not stop another channel until the source is verified and the user has confirmed.
    if (closed) return false;
    setStatus('远程 Core 已校验，正在停止旧更新链……');
    await bounded(takeOverStableChain(), 8000, '旧更新链停止超时');
    if (closed) return false;
    const previous = getActiveInstance();
    setBusy(true);
    setStatus('正在为 TLE v' + record.version + ' 准备回滚备份……');
    let rollbackBackupReady = false;
    try {
      if (lkg && lkg.sha256 !== record.sha256) {
        const existingPrevious = await readPreviousKnownGood();
        if (!existingPrevious || existingPrevious.sha256 !== lkg.sha256) await savePreviousKnownGood(lkg);
        const verifiedPrevious = await readPreviousKnownGood();
        if (!verifiedPrevious || verifiedPrevious.sha256 !== lkg.sha256) throw new Error('上一版本回滚备份未能完成读回校验；当前 TLE 保持不变。');
        rollbackBackupReady = true;
      } else if (lkg) {
        rollbackBackupReady = true;
      }
    } catch (backupError) {
      setStatus('Test 更新继续：上一版本备份维护失败。启动失败时仍会尝试读取现有 LKG / Previous 缓存。\n' + (backupError?.message || backupError), 'warning', true);
    }

    setStatus('回滚备份' + (rollbackBackupReady ? '已验证' : '无需更换') + '，正在通过经典 script 引入 TLE v' + record.version + '……');
    try {
      await loadScriptRecord(record, { preferRemote: options.preferRemote !== false });
      const loadedCore = getActiveInstance();
      if (!isHealthy(loadedCore, record.version)) throw new Error('script 已加载，但 TLE 实例、宿主引用或卸载接口健康检查未通过');
      managedCore = loadedCore;
    } catch (error) {
      console.error('[TLE Remote Loader TEST] 远程脚本启动或健康检查失败。', error);
      const current = getActiveInstance();
      if (current && current !== previous) {
        try { current.destroy?.(); }
        catch (destroyError) { console.error('[TLE Remote Loader TEST] 清理失败实例时发生错误。', destroyError); }
      }
      const previousStillRunning = previous && HOST_WIN[INSTANCE_KEY] === previous && previous.state?.destroyed === false;
      if (previousStillRunning) {
        managedCore = previous;
        setStatus('远程加载失败：' + (error?.message || error) + '。原有 TLE 仍在运行，没有执行回滚。', 'error', true);
      } else {
        const fallbacks = [await readLastKnownGood(), await readPreviousKnownGood()].filter(item => item && item.sha256 !== record.sha256);
        let recovered = false;
        const rollbackErrors = [];
        for (const fallback of fallbacks) {
          try {
            setStatus('新版本启动失败，正在从 IndexedDB 缓存恢复 TLE v' + fallback.version + '……', 'warning');
            await loadScriptRecord(fallback, { preferRemote: false });
            const restoredCore = getActiveInstance();
            if (!isHealthy(restoredCore, fallback.version)) throw new Error('缓存版本健康检查未通过');
            managedCore = restoredCore;
            try { await saveLastKnownGood(fallback); }
            catch (cacheError) { console.warn('[TLE Remote Loader TEST] 已恢复，但无法提升 LKG 缓存。', cacheError); }
            setStatus('新版本启动失败，已自动恢复到 TLE v' + fallback.version + '。\n原始错误：' + (error?.message || error), 'warning', true);
            recovered = true;
            break;
          } catch (rollbackError) {
            rollbackErrors.push('v' + fallback.version + ': ' + (rollbackError?.message || rollbackError));
            console.error('[TLE Remote Loader TEST] 尝试缓存回滚失败。', rollbackError);
          }
        }
        if (!recovered) setStatus('远程加载与自动回滚均失败。\n加载错误：' + (error?.message || error) + '\n回滚错误：' + (rollbackErrors.join('；') || '没有不同于候选版本的缓存源码') + '\n请重新启用原始 TLE 脚本并刷新酒馆。', 'error', true);
      }
      setBusy(false);
      refreshButtons();
      return false;
    }

    try { setManualStopEnabled(false); } catch (manualStopError) {
      console.warn('[TLE Remote Loader TEST] 新版已健康运行，但无法清除手动停止标记。', manualStopError);
    }
    const cacheWarnings = [];
    try { await saveLastKnownGood(record); }
    catch (cacheError) {
      cacheWarnings.push('新版源码缓存未能更新：' + (cacheError?.message || cacheError));
      console.warn('[TLE Remote Loader TEST] 新版 TLE 已健康运行，但 LKG 缓存写入失败。', cacheError);
    }
    try { if (!isAutoRestoreEnabled()) setAutoRestoreEnabled(true); }
    catch (authError) {
      cacheWarnings.push('自动恢复授权未能保存：' + (authError?.message || authError));
      console.warn('[TLE Remote Loader TEST] 新版 TLE 已健康运行，但自动恢复授权写入失败。', authError);
    }
    if (cacheWarnings.length) {
      setStatus('远程加载成功：TLE v' + record.version + '。实例健康检查通过。\n缓存维护警告：' + cacheWarnings.join('；') + '\n当前新版不会被销毁；刷新前请先处理缓存问题。', 'warning');
    } else {
      setStatus('远程加载成功：TLE v' + record.version + '。实例、宿主引用与卸载接口均通过检查。\nLast Known Good 已更新；自动恢复已授权。', 'success', true);
    }
    console.info('[TLE Remote Loader TEST] 远程加载成功：v' + record.version + '，方式：' + (diagnosticState.lastLoadMethod || 'unknown'));
    setBusy(false);
    refreshButtons();
    return true;
  }

  async function rollback() {
    if (busy) return false;
    const record = await readPreviousKnownGood();
    if (!record) {
      setStatus('没有通过完整性校验的上一版本缓存。', 'error');
      refreshButtons();
      return false;
    }
    try { return await loadRecord(record, '恢复上一版本 v' + record.version, { preferRemote: false }); }
    catch (error) {
      setStatus('回滚失败：' + (error?.message || error), 'error');
      return false;
    }
  }

  async function waitForCore(expectedVersion, timeoutMs = 45000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const current = getActiveInstance();
      if (current?.version === expectedVersion &&
          current.ready && typeof current.ready.then === 'function') {
        let timer = 0;
        try {
          await Promise.race([
            current.ready,
            new Promise((_, reject) => {
              timer = SCRIPT_WIN.setTimeout(() => reject(new Error('Core 启动就绪超时。')),
                Math.max(1, deadline - Date.now()));
            }),
          ]);
        } catch (error) {
          const failure = new Error('Core v' + expectedVersion + ' 启动失败：' + (error?.message || error));
          failure.code = 'TLE_CORE_STARTUP_FAILED';
          throw failure;
        } finally {
          if (timer) SCRIPT_WIN.clearTimeout(timer);
        }
      }
      const ready = getActiveInstance();
      if (isHealthy(ready, expectedVersion)) return ready;
      await delay(30);
    }
    const failure = new Error('等待 Core v' + expectedVersion + ' 健康启动超时。');
    failure.code = 'TLE_CORE_STARTUP_FAILED';
    throw failure;
  }

  function delay(ms) {
    return new Promise(resolve => SCRIPT_WIN.setTimeout(resolve, ms));
  }

  async function autoRestore() {
    if (isManualStopEnabled()) {
      setRestoreGuard('manual-stop');
      setStatus('Test Core 已被手动停止；自动恢复保持关闭，酒馆原始布局不会被重新覆盖。', 'info');
      return false;
    }
    if (!(await ensureAutoRestorePermission())) {
      setRestoreGuard('not-authorized');
      setStatus('Test 自动恢复尚未授权。若这是首次安装，将继续检查 Test Core 并请求加载许可。', 'info');
      return false;
    }

    let record = await readLastKnownGood();
    if (!record) {
      record = await readPreviousKnownGood();
      if (record) setStatus('主缓存不可用，尝试上一份已验证版本 v' + record.version + '……', 'warning');
    }
    if (!record) {
      setStatus('Test 自动恢复已授权，但没有可用的完整性校验缓存。将继续尝试获取远程 Test Core。', 'warning', true);
      return false;
    }

    try {
      await takeOverStableChain();
      if (closed) return false;
      const active = getActiveInstance();
      if (active && active.state?.destroyed === false && active !== managedCore) {
        throw new Error('Stable 接管后仍有 TLE Core 正在运行');
      }
      await loadScriptRecord(record, { preferRemote: false });
      const restoredCore = getActiveInstance();
      if (!isHealthy(restoredCore, record.version)) throw new Error('缓存源码已执行，但 TLE 健康检查未通过');
      managedCore = restoredCore;
      diagnosticState.activeVersion = restoredCore.version;
      setStatus('Test 缓存恢复成功：TLE v' + record.version + '。正在检查最新 Test Core。', 'success');
      return true;
    } catch (error) {
      console.error('[TLE Remote Loader TEST] 自动恢复失败。', error);
      try { getActiveInstance()?.destroy?.(); } catch {}
      const fallback = await readPreviousKnownGood();
      if (fallback && fallback.sha256 !== record.sha256) {
        try {
          setStatus('主缓存启动失败，正在尝试上一版本 v' + fallback.version + '……', 'warning', true);
          await loadScriptRecord(fallback, { preferRemote: false });
          const fallbackCore = getActiveInstance();
          if (!isHealthy(fallbackCore, fallback.version)) throw new Error('上一版本健康检查未通过');
          managedCore = fallbackCore;
          diagnosticState.activeVersion = fallbackCore.version;
          try { await saveLastKnownGood(fallback); }
          catch (cacheError) { console.warn('[TLE Remote Loader TEST] 已恢复上一版本，但无法更新 LKG 缓存。', cacheError); }
          setStatus('Test 已从上一版本恢复：TLE v' + fallback.version + '。主缓存错误：' + (error?.message || error), 'warning', true);
          return true;
        } catch (fallbackError) {
          console.error('[TLE Remote Loader TEST] 上一版本自动恢复也失败。', fallbackError);
        }
      }
      setStatus('Test 缓存恢复失败：' + (error?.message || error) + '。将继续检查远程 Test Core；若下载也失败，现有 Stable Core 不会被自动重新启用。', 'error', true);
      return false;
    }
  }

  function startup() {
    if (!startupPromise) startupPromise = startupOnce();
    return startupPromise;
  }

  async function startupOnce() {
    quietStartup = false;
    setStatus('脚本已执行，正在检查宿主和旧 Test 实例……');
    setBusy(true);
    try {
      await bounded(previousLoaderStop, 8000, '旧 Test Loader 停止超时');
      if (closed) return;
      testClassicScriptCapability();
      setAutoRestoreEnabled(true);
    } catch (error) {
      setStatus('启动失败：' + (error?.message || error), 'error', true);
      return;
    } finally { setBusy(false); }
    try {
      if (closed) return;
      await checkRemote({ promptUpdate: false, automatic: true });
      if (closed) return;
      if (managedCore && getActiveInstance() === managedCore && isHealthy(managedCore, managedCore.version)) {
        const version = managedCore.version;
        const last = diagnosticState.lastStatus;
        if (last?.kind === 'error' || last?.kind === 'warning') return;
        setStatus('Test Core v' + version + ' 已启动，健康检查通过。', 'success');
        SCRIPT_WIN.setTimeout(() => { if (!closed) feedback?.remove(); }, 2500);
        return;
      }
      const failure = diagnosticState.lastStatus?.message || '远程 Core 没有启动';
      // Only the new, isolated Test cache is eligible for fallback.
      if (!getActiveInstance() && await autoRestore()) {
        setStatus('远程 Test 更新失败，已恢复独立 Test 缓存。\n' + failure, 'warning', true);
      } else {
        setStatus('Test Core 未启动。\n' + failure, 'error', true);
      }
    } catch (error) {
      setStatus('启动失败：' + (error?.message || error), 'error', true);
    }
  }

  function bounded(promise, ms, label) {
    let timer;
    return Promise.race([promise, new Promise((_,reject) => {
      timer = SCRIPT_WIN.setTimeout(() => reject(new Error(label)), ms);
    })]).finally(() => SCRIPT_WIN.clearTimeout(timer));
  }

  async function stopRuntime() {
    if (busy) return { ok: false, message: '当前正在检查或更新 TLE；请等待操作结束后再停止。' };
    const active = getActiveInstance();
    const target = managedCore && active === managedCore ? managedCore : null;
    if (!target || typeof target.destroy !== 'function') {
      return { ok: false, message: '当前 Loader 没有可安全停止的 Test Core 实例。' };
    }
    setBusy(true);
    try {
      const persistenceWarnings = [];
      try { setManualStopEnabled(true); }
      catch (error) {
        persistenceWarnings.push('手动停止标记未能保存');
        console.warn('[TLE Remote Loader TEST] 无法保存手动停止标记。', error);
      }
      try { setAutoRestoreEnabled(false); }
      catch (error) {
        persistenceWarnings.push('自动恢复关闭状态未能保存');
        console.warn('[TLE Remote Loader TEST] 无法保存自动恢复关闭状态。', error);
      }
      await target.destroy();
      if (getActiveInstance() === target && target.state?.destroyed !== true) {
        throw new Error('Core destroy 返回后实例仍处于运行状态');
      }
      managedCore = null;
      diagnosticState.activeVersion = null;
      diagnosticState.coreShutdown = 'complete';
      const message = persistenceWarnings.length
        ? 'Test Core 已停止，酒馆原始布局已恢复；但' + persistenceWarnings.join('、') + '。'
        : 'Test Core 已停止，酒馆原始布局已恢复。';
      setStatus(message, persistenceWarnings.length ? 'warning' : 'success');
      return { ok: true, message };
    } catch (error) {
      managedCore = target;
      diagnosticState.coreShutdown = 'failed';
      const message = '停止 Test Core 失败：' + (error?.message || error);
      setStatus(message, 'error');
      return { ok: false, message };
    } finally {
      setBusy(false);
      refreshButtons();
    }
  }

  function destroy(options = {}) {
    if (shutdownPromise) return shutdownPromise;
    const preserveAutoRestore = options?.preserveAutoRestore === true;
    closed = true;
    feedback?.remove();
    controller.abort();
    diagnosticState.destroyed = true;
    diagnosticState.busy = false;
    if (!preserveAutoRestore) {
      try { setManualStopEnabled(true); } catch (error) {
        console.warn('[TLE Remote Loader TEST] 无法保存手动停止状态。', error);
      }
      try { setAutoRestoreEnabled(false); } catch (error) {
        console.warn('[TLE Remote Loader TEST] 无法关闭自动恢复授权。', error);
      }
    }
    const active = getActiveInstance();
    const target = managedCore && active === managedCore ? managedCore : null;
    managedCore = null;
    if (HOST_WIN[LOADER_KEY] === api) delete HOST_WIN[LOADER_KEY];
    shutdownPromise = (async () => {
      if (!target || typeof target.destroy !== 'function') {
        diagnosticState.coreShutdown = 'not-owned';
        return false;
      }
      try {
        await target.destroy();
        if (getActiveInstance() === target && target.state?.destroyed !== true) {
          throw new Error('Core destroy 返回后实例仍处于运行状态');
        }
        diagnosticState.activeVersion = null;
        diagnosticState.coreShutdown = 'complete';
        return true;
      } catch (error) {
        diagnosticState.coreShutdown = 'failed';
        console.error('[TLE Remote Loader TEST] 卸载 Core 并恢复酒馆布局失败。', error);
        return false;
      }
    })();
    return shutdownPromise;
  }

  const api = {
    version: LOADER_VERSION,
    channel: CHANNEL,
    diagnostics: diagnosticState,
    checkRemote: () => checkRemote({ promptUpdate: true }),
    loadRemote: () => candidate
      ? loadRecord(candidate, '手动加载远程 TLE', { preferRemote: true })
      : checkRemote({ promptUpdate: true, forceLoad: true }),
    stopRuntime,
    rollback,
    setAutoRestore: setAutoRestoreEnabled,
    destroy,
  };
  HOST_WIN[LOADER_KEY] = api;

  SCRIPT_WIN.addEventListener('pagehide', () => { void destroy({ preserveAutoRestore: true }); }, { once: true, signal: controller.signal });
  SCRIPT_WIN.addEventListener('beforeunload', () => { void destroy({ preserveAutoRestore: true }); }, { once: true, signal: controller.signal });

  setStatus('Headless Loader v' + LOADER_VERSION + ' 已启动。关闭 Test 时会卸载 Core 并恢复酒馆原始布局；页面刷新时仍按授权恢复已验证缓存。', 'info');
  refreshButtons();
  api.ready = startup().catch(error => { setStatus('未处理的启动异常：' + (error?.message || error), 'error', true); });
  console.info('[TLE Remote Loader TEST] Headless Loader v' + LOADER_VERSION + ' 已启动。远程加载方式：immutable script.src + SRI；缓存恢复方式：verified classic Blob script。', diagnosticState);
})();
