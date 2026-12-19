import { approvalsUrl, approvalFrom, baseline, pinnedSources, policies, readCatalog } from './optional-catalog.js';

function runtimeWindowOf(hostWindow) {
  try {
    return hostWindow?.parent && hostWindow.parent !== hostWindow ? hostWindow.parent : hostWindow;
  } catch {
    return hostWindow;
  }
}

function utf8Bytes(text, hostWindow) {
  const runtimeWindow = runtimeWindowOf(hostWindow);
  const Encoder = hostWindow?.TextEncoder || runtimeWindow?.TextEncoder ||
    (typeof TextEncoder === 'function' ? TextEncoder : null);
  if (typeof Encoder === 'function') return new Encoder().encode(text);
  const output = [];
  for (const character of text) {
    let codePoint = character.codePointAt(0);
    if (codePoint >= 0xd800 && codePoint <= 0xdfff) codePoint = 0xfffd;
    if (codePoint < 0x80) output.push(codePoint);
    else if (codePoint < 0x800) output.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 63));
    else if (codePoint < 0x10000) output.push(0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 63), 0x80 | (codePoint & 63));
    else output.push(0xf0 | (codePoint >> 18), 0x80 | ((codePoint >> 12) & 63), 0x80 | ((codePoint >> 6) & 63), 0x80 | (codePoint & 63));
  }
  return new Uint8Array(output);
}

function sha256Fallback(bytes) {
  const constants = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
  ];
  const hash = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const length = bytes.length;
  const totalLength = Math.ceil((length + 9) / 64) * 64;
  const data = new Uint8Array(totalLength);
  data.set(bytes);
  data[length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(totalLength - 8, Math.floor(length / 0x20000000) >>> 0);
  view.setUint32(totalLength - 4, (length * 8) >>> 0);
  const rotateRight = (value, bits) => (value >>> bits) | (value << (32 - bits));
  for (let offset = 0; offset < totalLength; offset += 64) {
    const words = new Uint32Array(64);
    for (let index = 0; index < 16; index++) words[index] = view.getUint32(offset + 4 * index);
    for (let index = 16; index < 64; index++) {
      const x = words[index - 15], y = words[index - 2];
      const s0 = rotateRight(x, 7) ^ rotateRight(x, 18) ^ (x >>> 3);
      const s1 = rotateRight(y, 17) ^ rotateRight(y, 19) ^ (y >>> 10);
      words[index] = (words[index - 16] + s0 + words[index - 7] + s1) >>> 0;
    }
    let [a,b,c,d,e,f,g,h] = hash;
    for (let index = 0; index < 64; index++) {
      const s1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choice = (e & f) ^ (~e & g);
      const t1 = (h + s1 + choice + constants[index] + words[index]) >>> 0;
      const s0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + majority) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    const next = [a,b,c,d,e,f,g,h];
    for (let index = 0; index < 8; index++) hash[index] = (hash[index] + next[index]) >>> 0;
  }
  return hash.map(value => value.toString(16).padStart(8, '0')).join('');
}

async function sha256(bytes, hostWindow) {
  const runtimeWindow = runtimeWindowOf(hostWindow);
  const subtle = hostWindow?.crypto?.subtle || runtimeWindow?.crypto?.subtle;
  if (subtle) {
    try {
      const digest = await subtle.digest('SHA-256', bytes);
      return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
    } catch {}
  }
  return sha256Fallback(bytes);
}

function walkScripts(trees, visit) {
  for (const item of trees || []) {
    if (item?.type === 'script') visit(item);
    else if (item?.type === 'folder' && Array.isArray(item.scripts)) walkScripts(item.scripts, visit);
  }
}

function findScripts(trees, definition) {
  const ids = [];
  const names = [];
  walkScripts(trees, item => {
    if (item.id === definition.id) ids.push(item);
    else if (item.name === definition.prefix + definition.version ||
      (definition.key === 'theme-wallpaper' && item.name?.startsWith?.(definition.prefix)) ||
      (definition.key === 'freesia-override' && /^Freesia 覆盖侠 v\d+(?:\.\d+)+$/.test(item.name || '')) ||
      (definition.key === 'freesia-mobile-edit' && /^Freesia Mobile Edit · 移动端(?:消息)?编辑优化 v\d+(?:\.\d+)+$/.test(item.name || ''))) names.push(item);
  });
  return { ids, names };
}

function rewriteTrees(trees, definition, action) {
  let changed = 0;
  const rewrite = items => items.flatMap(item => {
    if (item?.type === 'script' && item.id === definition.id) {
      changed++;
      if (action === 'remove') return [];
      return [{ ...item, enabled: action === 'enable' }];
    }
    if (item?.type === 'folder' && Array.isArray(item.scripts)) {
      return [{ ...item, scripts: rewrite(item.scripts) }];
    }
    return [item];
  });
  const result = rewrite(trees);
  if (changed !== 1) throw new Error('目标脚本 ID 不唯一或已被移除，操作取消。');
  return result;
}

function describeState(mode, definition, script) {
  if (mode === 'enabled' || mode === 'disabled') {
    const name = String(script?.name || '');
    const recognized = name.startsWith(definition.prefix) ||
      (definition.key === 'freesia-mobile-edit' && name.startsWith('Freesia Mobile Edit · 移动端编辑优化 v'));
    const installed = recognized && name.match(/ v(\d+(?:\.\d+)+)$/)?.[1];
    if (installed && installed !== definition.version) {
      return '已安装 v' + installed + (mode === 'enabled' ? ' · 已启用' : ' · 已停用') +
        '；本包提供 v' + definition.version + '，请在酒馆助手手动更新（不会覆盖现有脚本）。';
    }
  }
  if (mode === 'enabled') {
    return script?.name === definition.prefix + definition.version
      ? '已安装并启用 · 脚本由酒馆助手独立管理'
      : '已安装并启用 · 脚本已改名';
  }
  if (mode === 'disabled') {
    return script?.name === definition.prefix + definition.version
      ? '已安装但未启用 · 可通过 TLE 启用'
      : '已安装但未启用 · 脚本已改名';
  }
  if (mode === 'uninstalled') return '未安装 · 只有点击「安装并启用」才会下载脚本源码';
  if (mode === 'collision') return '检测到同名或重复 ID 冲突；为避免覆盖，TLE 已停用管理操作';
  if (mode === 'unavailable') return '未检测到酒馆助手全局脚本管理接口，请确认酒馆助手已启用';
  return '读取酒馆助手脚本库失败';
}

export function createOptionalScriptManager(options = {}) {
  const hostWindow = options.hostWindow || null;
  let definitions = policies;
  let release = baseline;
  let checking = null;
  let checked = false;
  let catalogError = '';
  let busy = false;
  let destroyed = false;
  let source = '';
  let lastError = '';
  let controller = null;
  const states = new Map(Object.entries(definitions).map(([key, definition]) => [
    key,
    { mode: 'unknown', message: '等待读取酒馆助手脚本库' },
  ]));

  function getRuntimeWindow() {
    return runtimeWindowOf(hostWindow);
  }

  function getBridge() {
    if (!hostWindow) return null;
    let lexicalRead = null;
    let lexicalWrite = null;
    try { if (typeof getScriptTrees === 'function') lexicalRead = getScriptTrees; } catch {}
    try { if (typeof updateScriptTreesWith === 'function') lexicalWrite = updateScriptTreesWith; } catch {}
    const runtimeWindow = getRuntimeWindow();
    let candidates = [hostWindow];
    try {
      candidates.push(hostWindow.TavernHelper, runtimeWindow, runtimeWindow?.TavernHelper);
    } catch {}
    for (const candidate of candidates) {
      const read = lexicalRead || candidate?.getScriptTrees;
      const write = lexicalWrite || candidate?.updateScriptTreesWith;
      if (typeof read === 'function' && typeof write === 'function') {
        const owner = lexicalRead || lexicalWrite ? hostWindow : candidate;
        return { read: read.bind(owner), write: write.bind(owner) };
      }
    }
    return null;
  }

  function getStatus() {
    const packages = {};
    for (const [key, definition] of Object.entries(definitions)) {
      const state = states.get(key) || {};
      packages[key] = Object.freeze({
        key,
        name: definition.displayName,
        version: definition.version,
        author: definition.author,
        summary: definition.summary,
        entry: definition.entry,
        mode: state.mode || 'unknown',
        message: state.message || '',
      });
    }
    return Object.freeze({
      busy,
      checking: !!checking,
      catalogError,
      catalogCommit: release.commit,
      destroyed,
      source,
      lastError,
      packages: Object.freeze(packages),
    });
  }

  async function readTrees(bridge) {
    const trees = await Promise.resolve(bridge.read({ type: 'global' }));
    if (!Array.isArray(trees)) throw new Error('酒馆助手全局脚本列表不可用。');
    return trees;
  }

  function setAllUnavailable(message) {
    for (const [key, definition] of Object.entries(definitions)) {
      states.set(key, { mode: 'unavailable', message: message || describeState('unavailable', definition) });
    }
  }

  async function refresh() {
    if (destroyed) return getStatus();
    const bridge = getBridge();
    if (!bridge) {
      setAllUnavailable();
      return getStatus();
    }
    try {
      const trees = await readTrees(bridge);
      for (const [key, definition] of Object.entries(definitions)) {
        const matches = findScripts(trees, definition);
        let mode = 'uninstalled';
        let script = null;
        if (matches.ids.length > 1 || matches.names.length > 0) mode = 'collision';
        else if (matches.ids.length === 1) {
          script = matches.ids[0];
          mode = script.enabled === true ? 'enabled' : 'disabled';
        }
        states.set(key, { mode, message: describeState(mode, definition, script) });
      }
    } catch (error) {
      const message = '读取酒馆助手脚本库失败：' + String(error?.message || error).slice(0, 220);
      for (const [key, definition] of Object.entries(definitions)) {
        states.set(key, { mode: 'error', message });
      }
      lastError = message;
    }
    return getStatus();
  }

  function getFetchContext() {
    const runtimeWindow = getRuntimeWindow();
    if (typeof hostWindow?.fetch === 'function') return { fetcher: hostWindow.fetch.bind(hostWindow), window: hostWindow };
    if (typeof runtimeWindow?.fetch === 'function') return { fetcher: runtimeWindow.fetch.bind(runtimeWindow), window: runtimeWindow };
    return null;
  }

  async function trySources(sources, validate, timeoutMs = 8000) {
    const errors = [];
    for (let index = 0; index < sources.length; index++) {
      if (destroyed) throw new Error('TLE 已销毁，取消下载。');
      const sourceRecord = sources[index];
      const context = getFetchContext();
      if (!context) throw new Error('当前宿主不支持 fetch，无法下载可选功能包。');
      const Controller = hostWindow?.AbortController || getRuntimeWindow()?.AbortController ||
        (typeof AbortController === 'function' ? AbortController : null);
      const requestController = typeof Controller === 'function' ? new Controller() : null;
      controller = requestController;
      const setTimer = hostWindow?.setTimeout?.bind(hostWindow) || getRuntimeWindow()?.setTimeout?.bind(getRuntimeWindow());
      const clearTimer = hostWindow?.clearTimeout?.bind(hostWindow) || getRuntimeWindow()?.clearTimeout?.bind(getRuntimeWindow());
      const timeout = setTimer ? setTimer(() => requestController?.abort?.(), timeoutMs) : null;
      try {
        const response = await context.fetcher(sourceRecord.url, {
          method: 'GET',
          redirect: 'error',
          cache: 'no-store',
          credentials: 'omit',
          ...(requestController ? { signal: requestController.signal } : {}),
        });
        if (!response?.ok) throw new Error('HTTP ' + String(response?.status || '未知'));
        const text = await response.text();
        if (text.length > 500000) throw new Error('响应内容超过 500 KB 限制。');
        const value = await validate(text, sourceRecord);
        if (destroyed || requestController?.signal.aborted) throw new Error('下载已取消。');
        if (!checking) source = sourceRecord.label;
        return value;
      } catch (error) {
        errors.push(sourceRecord.label + '：' + String(error?.message || error));
      } finally {
        if (timeout !== null && clearTimer) clearTimer(timeout);
        if (controller === requestController) controller = null;
      }
    }
    throw new Error('所有可信镜像均失败。' + errors.join('；'));
  }

  async function downloadCatalog(pin) {
    return trySources(pinnedSources(pin.commit, 'manifest.json'), async text => {
      if (text.length > 32768 || await sha256(utf8Bytes(text, hostWindow), hostWindow) !== pin.digest) {
        throw new Error('清单 SHA-256 校验失败。');
      }
      return readCatalog(JSON.parse(text), definitions);
    }, 3000);
  }

  // Local refreshes, startup and enable/disable never discover or import remote code.
  function checkCatalog(force = false) {
    if (checking) return checking;
    if (busy || destroyed || (checked && !force)) return refresh();
    checked = true;
    checking = (async () => {
      try {
        const pin = await trySources([{ label: 'GitHub Actions', url: approvalsUrl }],
          text => approvalFrom(JSON.parse(text)), 3500);
        if (pin.run < release.run || (pin.run === release.run && pin.commit !== release.commit)) {
          throw new Error('收到过期的可选脚本发行记录。');
        }
        if (pin.commit !== release.commit) {
          const next = await downloadCatalog(pin);
          if (destroyed) return;
          definitions = next;
          release = pin;
        }
        catalogError = '';
      } catch {
        catalogError = '未能核实新版，保留当前所示版本。';
      } finally {
        checking = null;
      }
      return refresh();
    })();
    return checking;
  }

  async function getVerifiedPackage(policy) {
    const definition = policy.sources ? policy : (await downloadCatalog(release))[policy.key];
    return trySources(definition.sources, async text => {
      const bytes = utf8Bytes(text, hostWindow);
      if (bytes.length !== definition.sizeBytes) throw new Error('文件字节长度与清单不符。');
      if ((await sha256(bytes, hostWindow)) !== definition.sha256) throw new Error('SHA-256 校验失败。');
      const file = JSON.parse(text);
      if (file.type !== 'script' || file.id !== definition.id || file.name !== definition.scriptName ||
        typeof file.content !== 'string' || file.content.length < 100 ||
        !file.button || !file.data || !file.export_with) {
        throw new Error('下载内容不是清单指定的原版酒馆助手脚本。');
      }
      return file;
    });
  }

  async function perform(key, action) {
    if (destroyed) return { ok: false, message: '可选功能包管理器已销毁。' };
    const definition = Object.prototype.hasOwnProperty.call(definitions, key) && definitions[key];
    if (!definition || !['install', 'enable', 'disable', 'remove'].includes(action)) {
      return { ok: false, message: '未知的可选功能包或操作。' };
    }
    if (busy || (checking && action === 'install')) return { ok: false, message: '另一个可选功能包操作正在执行，请稍后重试。' };
    const bridge = getBridge();
    if (!bridge) return { ok: false, message: describeState('unavailable', definition) };
    if (action === 'remove') {
      const confirm = getRuntimeWindow()?.confirm;
      if (typeof confirm !== 'function' || !confirm.call(getRuntimeWindow(), definition.removeConfirm)) {
        return { ok: false, cancelled: true, message: '已取消卸载。' };
      }
    }

    busy = true;
    lastError = '';
    source = '';
    try {
      const trees = await readTrees(bridge);
      const matches = findScripts(trees, definition);
      if (matches.ids.length > 1 || matches.names.length > 0) {
        throw new Error('脚本 ID 或名称冲突；为避免覆盖其他脚本，操作已取消。');
      }
      if (action === 'install') {
        if (matches.ids.length) throw new Error('该脚本已经安装，不会重复导入。');
        const file = await getVerifiedPackage(definition);
        if (destroyed) throw new Error('TLE 已销毁，取消导入。');
        await Promise.resolve(bridge.write(existing => {
          const current = findScripts(existing, definition);
          if (current.ids.length || current.names.length) {
            throw new Error('安装期间检测到重复脚本，不会覆盖现有内容。');
          }
          return [...existing, { ...file, enabled: true }];
        }, { type: 'global' }));
      } else {
        if (matches.ids.length !== 1) throw new Error('没有检测到目标脚本。');
        await Promise.resolve(bridge.write(existing => {
          const current = findScripts(existing, definition);
          if (current.ids.length !== 1 || current.names.length) {
            throw new Error('脚本库在操作期间发生变化；请刷新后重试。');
          }
          return rewriteTrees(existing, definition, action);
        }, { type: 'global' }));
      }

      const after = await readTrees(bridge);
      const finalMatches = findScripts(after, definition);
      const success = action === 'remove'
        ? finalMatches.ids.length === 0
        : finalMatches.ids.length === 1 && finalMatches.ids[0].enabled === (action !== 'disable');
      if (!success) throw new Error('酒馆助手尚未确认最终脚本状态，请刷新脚本库检查。');

      if (action === 'disable' || action === 'remove') definition.cleanup(getRuntimeWindow(), hostWindow);
      const label = action === 'install' ? '安装并启用' : action === 'enable' ? '启用'
        : action === 'disable' ? '停用' : '卸载';
      const message = definition.displayName + '已' + label +
        (action === 'remove' ? '；保存的数据不会主动清除。' : '；建议刷新酒馆确认脚本运行状态。');
      try { getRuntimeWindow()?.toastr?.success?.(message, 'TLE 可选功能'); } catch {}
      return { ok: true, message, mode: action === 'remove' ? 'uninstalled' : action === 'disable' ? 'disabled' : 'enabled' };
    } catch (error) {
      lastError = String(error?.message || error).slice(0, 340);
      const message = '操作未完成：' + lastError;
      try { getRuntimeWindow()?.toastr?.error?.(message, 'TLE 可选功能'); } catch {}
      return { ok: false, message, error: lastError };
    } finally {
      busy = false;
      await refresh();
    }
  }

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    try { controller?.abort?.(); } catch {}
    controller = null;
    return true;
  }

  return Object.freeze({ getStatus, refresh, checkCatalog, perform, destroy });
}
