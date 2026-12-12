const REPOSITORY = 'jerinmiss620-web/Tavern-Layout-Engine';
const PROJECT = 'Tavern Layout Engine';
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
const ID_PATTERN = /^[a-z][a-z0-9-]{0,63}$/;
const PERMISSION_PATTERN = /^(?:service:[a-z][a-z0-9.-]{0,95}|settings:(?:read|write)|events:subscribe)$/;
const MAX_PACKAGE_BYTES = 5 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 256 * 1024;

function toGlobalName(id) {
  const suffix = String(id).split('-').map((part, index) =>
    index === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)
  ).join('');
  return 'TLEPackages.' + suffix;
}

function exactSourceUrl(commit, sourcePath) {
  return 'https://raw.githubusercontent.com/' + REPOSITORY + '/' + commit + '/' + sourcePath;
}

export function validatePackageManifest(manifest, options = {}) {
  const expectedChannel = String(options.channel || 'stable');
  if (!manifest || manifest.schema_version !== 1 ||
      manifest.project !== PROJECT || manifest.channel !== expectedChannel ||
      manifest.core_api_version !== 3 || !Array.isArray(manifest.packages) ||
      manifest.packages.length > 64) {
    throw new Error('[TLE Package Loader] 功能包清单 schema、项目、通道或 Core API 版本无效。');
  }
  const seen = new Set();
  const packages = manifest.packages.map(input => {
    if (!input || typeof input !== 'object') throw new Error('功能包记录格式无效。');
    const id = String(input.id || '');
    const version = String(input.version || '');
    const sourcePath = String(input.source_path || '');
    const sourceCommit = String(input.source_commit || '');
    const sourceUrl = String(input.source_url || '');
    const globalName = String(input.global_name || '');
    const expectedPath = 'releases/packages/' + id + '/v' + version + '/' + id + '.js';
    if (!ID_PATTERN.test(id) || seen.has(id)) throw new Error('功能包 ID 无效或重复：' + id);
    seen.add(id);
    if (!VERSION_PATTERN.test(version)) throw new Error('功能包版本号无效：' + id);
    if (sourcePath !== expectedPath ||
        !/^[a-f0-9]{40}$/.test(sourceCommit) ||
        sourceUrl !== exactSourceUrl(sourceCommit, expectedPath) ||
        globalName !== toGlobalName(id)) {
      throw new Error('功能包 ' + id + ' 的不可变路径、Commit、URL 或全局导出名不匹配。');
    }
    if (!/^[a-f0-9]{64}$/.test(input.sha256 || '') ||
        !Number.isSafeInteger(input.size_bytes) ||
        input.size_bytes < 1 || input.size_bytes > MAX_PACKAGE_BYTES) {
      throw new Error('功能包 ' + id + ' 的 SHA-256 或字节数无效。');
    }
    if (input.format !== 'iife' || input.dependencies?.length !== 0) {
      throw new Error('功能包 ' + id + ' 必须是无依赖 IIFE。');
    }
    if (!Array.isArray(input.permissions) ||
        input.permissions.some(permission => !PERMISSION_PATTERN.test(String(permission))) ||
        new Set(input.permissions).size !== input.permissions.length) {
      throw new Error('功能包 ' + id + ' 的权限声明无效。');
    }
    if (typeof input.enabled_by_default !== 'boolean') {
      throw new Error('功能包 ' + id + ' 缺少 enabled_by_default 布尔值。');
    }
    return Object.freeze({
      id, version, source_path: expectedPath, source_commit: sourceCommit,
      source_url: sourceUrl, sha256: input.sha256, size_bytes: input.size_bytes,
      global_name: globalName, format: 'iife',
      enabled_by_default: input.enabled_by_default,
      permissions: Object.freeze([...input.permissions]),
    });
  });
  return Object.freeze({
    schema_version: 1,
    project: PROJECT,
    channel: expectedChannel,
    core_api_version: 3,
    packages: Object.freeze(packages),
  });
}

function getNestedGlobal(target, dottedPath) {
  const parts = String(dottedPath || '').split('.');
  let value = target;
  for (const part of parts) {
    if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(part)) return undefined;
    value = value?.[part];
  }
  return value;
}

function sriFromHex(hex, windowObject) {
  const bytes = [];
  for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  if (typeof windowObject.btoa !== 'function') throw new Error('SRI Base64 编码不可用。');
  return 'sha256-' + windowObject.btoa(binary);
}

export function createFeaturePackageLoader(options = {}) {
  const scriptWindow = options.scriptWindow;
  const scriptDocument = scriptWindow?.document;
  const fetcher = options.fetch || scriptWindow?.fetch?.bind(scriptWindow);
  const TextEncoderCtor = options.TextEncoder || scriptWindow?.TextEncoder || globalThis.TextEncoder;
  const AbortControllerCtor = options.AbortController || scriptWindow?.AbortController || globalThis.AbortController;
  const digest = options.digest || (async source => {
    const subtle = scriptWindow?.crypto?.subtle || globalThis.crypto?.subtle;
    if (!subtle || typeof TextEncoderCtor !== 'function') throw new Error('SHA-256 实现不可用。');
    const bytes = new TextEncoderCtor().encode(source);
    const result = await subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(result)].map(value => value.toString(16).padStart(2, '0')).join('');
  });
  const channel = String(options.channel || 'stable');
  const timeoutMs = Number(options.timeoutMs || 12000);
  const warn = typeof options.onWarning === 'function' ? options.onWarning : () => {};
  const loadedVersions = new Map();

  if (!scriptWindow || !scriptDocument?.createElement || typeof fetcher !== 'function' ||
      typeof TextEncoderCtor !== 'function' || typeof AbortControllerCtor !== 'function') {
    throw new Error('[TLE Package Loader] 缺少脚本 window/document、fetch、TextEncoder 或 AbortController。');
  }

  async function verifyText(source, record, stage, maxBytes) {
    if (typeof source !== 'string') throw new Error(stage + ' 源码缺失。');
    const bytes = new TextEncoderCtor().encode(source);
    if (bytes.byteLength !== record.size_bytes || bytes.byteLength > maxBytes) {
      throw new Error(stage + ' UTF-8 字节数不匹配。');
    }
    if (await digest(source) !== record.sha256) throw new Error(stage + ' SHA-256 校验失败。');
    return source;
  }

  function immutableRoutes(commit, sourcePath) {
    const packagePath = REPOSITORY + '@' + commit + '/' + sourcePath;
    return [
      'https://cdn.jsdelivr.net/gh/' + packagePath,
      'https://fastly.jsdelivr.net/gh/' + packagePath,
      exactSourceUrl(commit, sourcePath),
    ];
  }

  async function fetchImmutable(record, stage, maxBytes) {
    let lastError = null;
    for (const url of immutableRoutes(record.source_commit, record.source_path)) {
      const controller = new AbortControllerCtor();
      let timedOut = false;
      const timer = scriptWindow.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      try {
        const response = await fetcher(url, {
          method: 'GET', cache: 'no-store', credentials: 'omit',
          redirect: 'follow', signal: controller.signal,
        });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const source = await response.text();
        if (timedOut) throw new Error('请求超时。');
        return await verifyText(source, record, stage, maxBytes);
      } catch (error) {
        lastError = new Error(stage + ' · ' + url + '：' + (error?.message || error));
        if (timedOut) warn(stage + ' 请求超时，尝试下一条固定源。');
      } finally {
        scriptWindow.clearTimeout(timer);
      }
    }
    throw lastError || new Error(stage + ' 下载失败。');
  }

  function appendScript(url, integrity) {
    return new Promise((resolve, reject) => {
      const mount = scriptDocument.head || scriptDocument.documentElement;
      const script = scriptDocument.createElement('script');
      script.async = false;
      script.src = url;
      script.crossOrigin = 'anonymous';
      script.referrerPolicy = 'no-referrer';
      if (integrity) script.integrity = integrity;
      let settled = false;
      const finish = error => {
        if (settled) return;
        settled = true;
        script.onload = script.onerror = null;
        script.remove();
        if (error) reject(error); else resolve(true);
      };
      const timer = scriptWindow.setTimeout(() => finish(new Error('功能包 script 加载超时。')), 18000);
      script.onload = () => { scriptWindow.clearTimeout(timer); finish(null); };
      script.onerror = () => { scriptWindow.clearTimeout(timer); finish(new Error('功能包 script 加载失败或 SRI 校验未通过。')); };
      try { mount.appendChild(script); }
      catch (error) { scriptWindow.clearTimeout(timer); finish(error); }
    });
  }

  async function executePackage(item, source) {
    if (typeof options.executePackage === 'function') {
      await options.executePackage(item, source, { scriptWindow, scriptDocument });
      return;
    }
    const remoteUrl = immutableRoutes(item.source_commit, item.source_path)[0];
    try {
      await appendScript(remoteUrl, sriFromHex(item.sha256, scriptWindow));
      return;
    } catch (error) {
      warn('远程功能包 script-src 失败，改用已校验 Blob：' + item.id, error);
    }
    if (!scriptWindow.Blob || !scriptWindow.URL?.createObjectURL) {
      throw new Error('功能包 ' + item.id + ' 的 Blob 回退不可用。');
    }
    const blob = new scriptWindow.Blob([source], { type: 'text/javascript;charset=utf-8' });
    const url = scriptWindow.URL.createObjectURL(blob);
    try { await appendScript(url, null); }
    finally { scriptWindow.URL.revokeObjectURL(url); }
  }

  function validateDefinition(item, exported) {
    const definition = exported?.definition;
    if (!definition || definition.id !== item.id || definition.version !== item.version ||
        definition.apiVersion !== 3 || definition.enabledByDefault !== item.enabled_by_default ||
        !Array.isArray(definition.permissions)) {
      throw new Error('功能包 ' + item.id + ' 的 Core definition 与清单不一致。');
    }
    const actual = [...definition.permissions].sort();
    const expected = [...item.permissions].sort();
    if (actual.length !== expected.length || actual.some((value, index) => value !== expected[index])) {
      throw new Error('功能包 ' + item.id + ' 的权限与清单不一致。');
    }
    return definition;
  }

  function validateManifestRecord(manifestRecord) {
    if (!manifestRecord || typeof manifestRecord.source_path !== 'string' ||
        !/^[a-f0-9]{40}$/.test(manifestRecord.source_commit || '') ||
        !/^[a-f0-9]{64}$/.test(manifestRecord.sha256 || '') ||
        !Number.isSafeInteger(manifestRecord.size_bytes) ||
        manifestRecord.size_bytes < 1 || manifestRecord.size_bytes > MAX_MANIFEST_BYTES) {
      throw new Error('[TLE Package Loader] 缺少已验证的功能包清单定位信息。');
    }
    const match = /^releases\/packages-manifest\/v(\d+\.\d+\.\d+)\.json$/.exec(manifestRecord.source_path);
    if (!match || manifestRecord.version !== match[1] ||
        manifestRecord.source_url !== exactSourceUrl(manifestRecord.source_commit, manifestRecord.source_path)) {
      throw new Error('[TLE Package Loader] 功能包清单 URL、Commit 或版本路径不匹配。');
    }
    return manifestRecord;
  }

  async function readManifest(manifestRecord) {
    validateManifestRecord(manifestRecord);
    const source = await fetchImmutable(manifestRecord, '功能包清单', MAX_MANIFEST_BYTES);
    return validatePackageManifest(JSON.parse(source), { channel });
  }

  async function fetchDefinition(item) {
    const source = await fetchImmutable(item, '功能包 ' + item.id, MAX_PACKAGE_BYTES);
    await executePackage(item, source);
    const exported = getNestedGlobal(scriptWindow, item.global_name);
    return validateDefinition(item, exported);
  }

  async function load(core, manifestRecord) {
    if (!core || typeof core.register !== 'function' || typeof core.startAll !== 'function') {
      throw new Error('[TLE Package Loader] Core API v3 实例无效。');
    }
    const manifest = await readManifest(manifestRecord);
    const loaded = [];

    for (const item of manifest.packages) {
      const definition = await fetchDefinition(item);
      core.register(definition);
      loaded.push(item);
    }

    const results = await core.startAll();
    const failures = results.filter(result => result.status !== 'fulfilled' || result.value !== true);
    if (failures.length) {
      const failed = failures.map((result, index) => result.reason?.message || '启动失败 #' + (index + 1));
      throw new Error('[TLE Package Loader] 功能包启动失败：' + failed.join('；'));
    }
    for (const item of loaded) {
      const status = core.getStatus(item.id);
      if (item.enabled_by_default && status?.status !== 'active') {
        throw new Error('功能包未进入 active 状态：' + item.id);
      }
      loadedVersions.set(item.id, item.version);
    }
    return Object.freeze(loaded.map(item => Object.freeze({ id: item.id, version: item.version })));
  }

  async function update(core, manifestRecord) {
    if (!core || typeof core.register !== 'function' || typeof core.replace !== 'function' ||
        typeof core.start !== 'function' || typeof core.getStatus !== 'function') {
      throw new Error('[TLE Package Loader] Core 不支持独立功能包更新。');
    }
    const manifest = await readManifest(manifestRecord);
    const updated = [];
    const skipped = [];
    const failed = [];
    for (const item of manifest.packages) {
      if (loadedVersions.get(item.id) === item.version) {
        skipped.push(item.id);
        continue;
      }
      try {
        const definition = await fetchDefinition(item);
        const existing = core.getStatus(item.id);
        if (!existing) {
          core.register(definition);
          if (item.enabled_by_default) await core.start(item.id);
        } else {
          const wasActive = existing.status === 'active';
          const wasFailed = existing.status === 'failed';
          await core.replace(item.id, definition);
          if (!wasActive && wasFailed && item.enabled_by_default) await core.start(item.id);
        }
        const status = core.getStatus(item.id);
        if (item.enabled_by_default && status?.status !== 'active' &&
            !(existing && existing.status === 'registered')) {
          throw new Error('功能包未进入 active 状态：' + item.id);
        }
        loadedVersions.set(item.id, item.version);
        updated.push(item.id);
      } catch (error) {
        failed.push(Object.freeze({ id: item.id, message: String(error?.message || error) }));
      }
    }
    const manifestIds = new Set(manifest.packages.map(item => item.id));
    const retained = [...loadedVersions.keys()].filter(id => !manifestIds.has(id));
    return Object.freeze({
      manifestVersion: manifestRecord.version,
      updated: Object.freeze(updated),
      skipped: Object.freeze(skipped),
      failed: Object.freeze(failed),
      retained: Object.freeze(retained),
    });
  }

  return Object.freeze({ load, update, validatePackageManifest });
}
