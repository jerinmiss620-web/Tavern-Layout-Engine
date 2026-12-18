const OWNER = 'jerinmiss620-web';
const REPOSITORY = 'Tavern-Layout-Engine';
const MANIFEST_COMMIT = '41735587f0faf62f4fc68c3fbc812e3a0ce4d972';
const MANIFEST_SOURCES = Object.freeze([
  { label: 'GitHub Raw · 固定快照', url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + MANIFEST_COMMIT + '/optional-modules/test-manifest.json' },
  { label: 'jsDelivr · 固定快照', url: 'https://cdn.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@' + MANIFEST_COMMIT + '/optional-modules/test-manifest.json' },
  { label: 'Fastly · 固定快照', url: 'https://fastly.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@' + MANIFEST_COMMIT + '/optional-modules/test-manifest.json' },
  { label: 'TestingCF · 固定快照', url: 'https://testingcf.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@' + MANIFEST_COMMIT + '/optional-modules/test-manifest.json' },
  { label: 'GitHub Raw · 正式清单', url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/refs/heads/main/optional-modules/manifest.json' },
]);
const PACKAGE_DEFINITIONS = Object.freeze({
  'theme-wallpaper': Object.freeze({
    key: 'theme-wallpaper',
    id: 'd354e7f5-1719-4942-a63d-71f6db16c059',
    displayName: '主题绑定壁纸',
    scriptName: '🎨 主题壁纸绑定 (终极存储版) · 原生图库多选 v4.1',
    version: '4.1',
    folder: 'theme-wallpaper',
    filename: 'theme-wallpaper-v4.1.json',
    sourceCommit: '0dce101ee37f53dbc1e324bb4f027ffba7908105',
    sizeBytes: 42582,
    sha256: 'e51d1a5be296a67d2c3d120e294111cc43b5830fd940f651d7f2c8ee64a608d8',
    minBytes: 1000,
    maxBytes: 200000,
    summary: '主题绑定壁纸／多图随机切换／跨文件夹选图／配套侠联动',
    entry: '酒馆原生「背景」面板 → 顶部工具栏 → 主题壁纸绑定管理器',
    description: '为不同 UI 主题绑定酒馆原生图库中的一张或多张背景图片；切换主题时可自动应用对应壁纸。',
    removeConfirm: '确认从酒馆助手卸载「主题绑定壁纸」？不会删除原生图库图片，也不会主动清空已保存的主题壁纸绑定数据。',
    cleanup(runtimeWindow) { try { runtimeWindow['theme-bg-binder']?.cleanup?.(); } catch {} },
  }),
  'freesia-override': Object.freeze({
    key: 'freesia-override',
    id: '66c0243c-e963-48a3-a960-ed641bbb332e',
    displayName: 'Freesia 覆盖侠',
    scriptName: 'Freesia 覆盖侠 v1.88.25',
    version: '1.88.25',
    folder: 'freesia-override',
    filename: 'freesia-override-v1.88.25.json',
    sourceCommit: 'c9cda58f0654528ef90162c32d82cd11dd7901de',
    sizeBytes: 340714,
    sha256: 'c719ef42a7697c59c20e137acb3bda3c5e9cce6f9c7f8b6232b41add35a06000',
    minBytes: 10000,
    maxBytes: 400000,
    summary: '气泡居中／自定义字体／行高与字间距／滚动条与头像定位',
    entry: '酒馆底栏 → 扩展菜单（魔法棒）→ Freesia 覆盖侠',
    description: '独立的主题调校工具，可调整聊天排版、字体、滚动条、Gutter 和头像定位。',
    removeConfirm: '确认卸载 Freesia 覆盖侠？已保存的字体、主题 CSS 和布局数据不会主动清除。',
    cleanup(runtimeWindow) { try { runtimeWindow.__FreesiaOverrideRuntime?.cleanup?.(); } catch {} },
  }),
  'freesia-mobile-edit': Object.freeze({
    key: 'freesia-mobile-edit',
    id: 'b6d9f4c2-8a3e-4b71-9e14-2c5f7a81d309',
    displayName: 'Freesia 移动端编辑优化',
    scriptName: 'Freesia Mobile Edit · 移动端消息编辑优化 v1.3.4',
    version: '1.3.4',
    folder: 'freesia-mobile-edit',
    filename: 'freesia-mobile-edit-v1.3.4.json',
    sourceCommit: 'fa38822b855d3a3badc0241a5461d05dc8471846',
    sizeBytes: 79909,
    sha256: '99d235072ce257bdb38e015223e1c35818d3e262956e6aaca52eb0cda5c84b01',
    minBytes: 10000,
    maxBytes: 250000,
    summary: '先浏览后输入／悬浮编辑栏／准星定位／编辑框限高／正文与思维链适配',
    entry: '酒馆底栏 → 扩展菜单（魔法棒）→ Freesia 移动端编辑优化',
    description: '专为手机与触屏平板优化酒馆原生消息与思维链编辑体验；桌面端自动休眠。',
    removeConfirm: '确认从酒馆助手卸载「Freesia 移动端编辑优化」？已保存的编辑栏外观与高度设置不会主动清除。',
    cleanup(runtimeWindow, hostWin) {
      try { runtimeWindow?.__freesiaMobileEditV1?.cleanup?.(); } catch {}
      try { if (hostWin && hostWin !== runtimeWindow) hostWin.__freesiaMobileEditV1?.cleanup?.(); } catch {}
    },
  }),
});
const ALLOWED_PACKAGE_HOSTS = new Set([
  'raw.githubusercontent.com',
  'cdn.jsdelivr.net',
  'fastly.jsdelivr.net',
  'testingcf.jsdelivr.net',
]);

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

function isManifestUrlAllowed(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash) return false;
    const rawMain = '/' + OWNER + '/' + REPOSITORY + '/refs/heads/main/optional-modules/manifest.json';
    const rawPinned = '/' + OWNER + '/' + REPOSITORY + '/' + MANIFEST_COMMIT + '/optional-modules/test-manifest.json';
    const cdnPinned = '/gh/' + OWNER + '/' + REPOSITORY + '@' + MANIFEST_COMMIT + '/optional-modules/test-manifest.json';
    if (parsed.hostname === 'raw.githubusercontent.com') {
      return parsed.pathname === rawMain || parsed.pathname === rawPinned;
    }
    return ['cdn.jsdelivr.net', 'fastly.jsdelivr.net', 'testingcf.jsdelivr.net'].includes(parsed.hostname) &&
      parsed.pathname === cdnPinned;
  } catch {
    return false;
  }
}

function isPackageUrlAllowed(url, definition) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash ||
      !ALLOWED_PACKAGE_HOSTS.has(parsed.hostname)) return false;
    const parts = parsed.pathname.split('/');
    if (parsed.hostname === 'raw.githubusercontent.com') {
      return parts.length === 7 && parts[1] === OWNER && parts[2] === REPOSITORY &&
        parts[3] === definition.sourceCommit && parts[4] === 'optional-modules' &&
        parts[5] === definition.folder && parts[6] === definition.filename;
    }
    return parts.length === 7 && parts[1] === 'gh' && parts[2] === OWNER &&
      parts[3].startsWith(REPOSITORY + '@') &&
      parts[3].slice(REPOSITORY.length + 1) === definition.sourceCommit &&
      parts[4] === 'optional-modules' && parts[5] === definition.folder &&
      parts[6] === definition.filename;
  } catch {
    return false;
  }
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
    else if (item.name === definition.scriptName ||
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
  if ((mode === 'enabled' || mode === 'disabled') && definition.key === 'freesia-override') {
    const installed = String(script?.name || '').match(/^Freesia 覆盖侠 v(\d+(?:\.\d+)+)$/)?.[1];
    if (installed && installed !== definition.version) {
      return '已安装 v' + installed + (mode === 'enabled' ? ' · 已启用' : ' · 已停用') +
        '；本包提供 v' + definition.version + '，请在酒馆助手手动更新（不会覆盖现有脚本）。';
    }
  }
  if ((mode === 'enabled' || mode === 'disabled') && definition.key === 'freesia-mobile-edit') {
    const installed = String(script?.name || '').match(/^Freesia Mobile Edit · 移动端(?:消息)?编辑优化 v(\d+(?:\.\d+)+)$/)?.[1];
    if (installed && installed !== definition.version) {
      return '已安装 v' + installed + (mode === 'enabled' ? ' · 已启用' : ' · 已停用') +
        '；本包提供 v' + definition.version + '，请在酒馆助手手动更新（不会覆盖现有脚本）。';
    }
  }
  if (mode === 'enabled') {
    return script?.name === definition.scriptName
      ? '已安装并启用 · 脚本由酒馆助手独立管理'
      : '已安装并启用 · 脚本已改名';
  }
  if (mode === 'disabled') {
    return script?.name === definition.scriptName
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
  let busy = false;
  let destroyed = false;
  let source = '';
  let lastError = '';
  let controller = null;
  const states = new Map(Object.entries(PACKAGE_DEFINITIONS).map(([key, definition]) => [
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
    for (const [key, definition] of Object.entries(PACKAGE_DEFINITIONS)) {
      const state = states.get(key) || {};
      packages[key] = Object.freeze({
        key,
        name: definition.displayName,
        version: definition.version,
        mode: state.mode || 'unknown',
        message: state.message || '',
      });
    }
    return Object.freeze({
      busy,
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
    for (const [key, definition] of Object.entries(PACKAGE_DEFINITIONS)) {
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
      for (const [key, definition] of Object.entries(PACKAGE_DEFINITIONS)) {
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
      for (const [key, definition] of Object.entries(PACKAGE_DEFINITIONS)) {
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

  async function trySources(sources, validate) {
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
      const timeout = setTimer ? setTimer(() => requestController?.abort?.(), 8000) : null;
      try {
        const response = await context.fetcher(sourceRecord.url, {
          method: 'GET',
          redirect: 'follow',
          cache: 'no-store',
          credentials: 'omit',
          ...(requestController ? { signal: requestController.signal } : {}),
        });
        if (!response?.ok) throw new Error('HTTP ' + String(response?.status || '未知'));
        const text = await response.text();
        if (text.length > 500000) throw new Error('响应内容超过 500 KB 限制。');
        const value = await validate(text, sourceRecord);
        source = sourceRecord.label;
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

  async function getManifestEntry(definition) {
    const trustedSources = MANIFEST_SOURCES.filter(item => isManifestUrlAllowed(item.url));
    if (!trustedSources.length) throw new Error('没有可用的可信清单地址。');
    return trySources(trustedSources, async text => {
      const manifest = JSON.parse(text);
      const entry = manifest?.packages?.find(item => item?.key === definition.key);
      if (manifest?.schema !== 1 || !entry || entry.script_id !== definition.id ||
        entry.filename !== definition.filename || String(entry.version) !== definition.version ||
        entry.name !== definition.displayName || entry.independent !== true ||
        entry.sha256 !== definition.sha256 || entry.size_bytes !== definition.sizeBytes ||
        !Number.isInteger(entry.size_bytes) || entry.size_bytes < definition.minBytes ||
        entry.size_bytes > definition.maxBytes || !Array.isArray(entry.sources) ||
        entry.sources.length < 2 || entry.sources.some(item =>
          !item?.label || !isPackageUrlAllowed(item.url, definition))) {
        throw new Error('功能包清单不合法或包含非受信任下载地址。');
      }
      return entry;
    });
  }

  async function getVerifiedPackage(definition) {
    const entry = await getManifestEntry(definition);
    return trySources(entry.sources, async text => {
      const bytes = utf8Bytes(text, hostWindow);
      if (bytes.length !== entry.size_bytes) throw new Error('文件字节长度与清单不符。');
      if ((await sha256(bytes, hostWindow)) !== entry.sha256) throw new Error('SHA-256 校验失败。');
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
    const definition = PACKAGE_DEFINITIONS[String(key || '')];
    if (!definition || !['install', 'enable', 'disable', 'remove'].includes(action)) {
      return { ok: false, message: '未知的可选功能包或操作。' };
    }
    if (busy) return { ok: false, message: '另一个可选功能包操作正在执行，请稍后重试。' };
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

  return Object.freeze({ getStatus, refresh, perform, destroy });
}
