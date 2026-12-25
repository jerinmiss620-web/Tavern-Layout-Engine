/* Self-contained Tavern Helper global script; native modules stay in the host realm. */
// Load the host entry first. Desktop ST can overlap two independent cached
// native imports at a time; keep mobile and TT on the existing serial path.
export async function loadRegexNativeModules(load, parallel = false) {
    const tavern = await load('/script.js');
    let extensions, groupModule, utils, presets;
    if (parallel) {
        [extensions, groupModule] = await Promise.all([
            load('/scripts/extensions.js'), load('/scripts/group-chats.js'),
        ]);
        [utils, presets] = await Promise.all([
            load('/scripts/utils.js'), load('/scripts/preset-manager.js'),
        ]);
    } else {
        extensions = await load('/scripts/extensions.js');
        groupModule = await load('/scripts/group-chats.js');
        utils = await load('/scripts/utils.js');
        presets = await load('/scripts/preset-manager.js');
    }
    const engine = await load('/scripts/extensions/regex/engine.js');
    return { tavern, extensions, groupModule, utils, presets, engine };
}

// Skip the preliminary flattening pass when the native renderer has already
// supplied the exact flat list in the correct order. Never move nodes just to
// move them back into grouped fragments a second time.
export function isNativeRegexListAlreadyFlat(list, rows) {
    if (list.childNodes.length !== rows.length) return false;
    return rows.every((row, index) => {
        const node = list.childNodes[index];
        return node?.nodeType === 1 && node.id === row.id && node.classList.contains('regex-script-label');
    });
}
// Group chrome is operated by the grouping manager itself. Its text/menu
// edits do not change native scripts; explicit group actions already render.
export function isRegexGroupingMutation(record) {
    const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
    if (!target) return false;
    if (target.closest?.('#chat, #chat-container, #chat-messages, .mes, #completion_prompt_manager_list, #bg1, #form_sheld')) return false;
    if (target.closest?.('.rgm-toolbar, .rgm-bulk-tools, .rgm-bulk-panels, .rgm-feedback, .rgm-search-bar, .rgm-startup-status, .rgm-header, .rgm-menu-line, .rgm-edit-line, .rgm-single-copy-menu, .rgm-button')) return false;
    const nativeStructure = '#regex_container, #saved_regex_scripts, #saved_preset_scripts, #saved_scoped_scripts';
    if (target.closest?.('#saved_regex_scripts, #saved_preset_scripts, #saved_scoped_scripts')) return true;
    const hasMatch = (nodes, selector) => {
        if (!nodes) return false;
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            if (node?.nodeType === 1 && (node.matches?.(selector) || node.querySelector?.(selector))) return true;
        }
        return false;
    };
    if (hasMatch(record.addedNodes, nativeStructure) || hasMatch(record.removedNodes, nativeStructure)) return true;
    // Preserve native bulk-operation and header changes, including replacing
    // the buttons within the existing shell rather than the shell itself.
    if (target.closest?.('#regex_container .regex_bulk_operations')) return true;
    const shell = '.regex_bulk_operations, .inline-drawer-header, label[for="regex_bulk_edit"], #open_regex_editor';
    return !!target.closest?.('#regex_container') && (hasMatch(record.addedNodes, shell) || hasMatch(record.removedNodes, shell));
}
export async function startRegexGrouping(HOST, signal) {
    'use strict';
    // Startup compatibility for scripts running inside a Tavern Helper iframe.
function nativeModuleUrl(host, path) {
    // Resolve in the application document, not in about:srcdoc/blob: iframe URLs.
    return new URL(path, host.document.baseURI || host.location.href).href;
}

function createHelperStartup(host, { timeoutMs = 8000, retryDelayMs = 500, attempts = 3 } = {}) {
    const doc = host.document, pending = new Set();
    let disposed = false, status = '', failed = false, notice, watcher, sequence = 0;
    const session = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    function showStatus() {
        if (disposed || !status) return;
        const root = doc.getElementById('regex_container');
        if (!root) return;
        if (!notice?.isConnected) {
            notice = doc.createElement('div'); notice.className = 'rgm-startup-status';
            notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
            notice.style.cssText = 'color:var(--SmartThemeBodyColor);border:1px solid var(--SmartThemeBorderColor);padding:6px;margin:5px 0;overflow-wrap:anywhere;';
            root.prepend(notice);
        }
        if (notice.textContent !== status) notice.textContent = status;
        notice.dataset.error = String(failed);
    }
    function setStatus(text, error = false) {
        if (disposed) return;
        status = text; failed = error; showStatus();
        if (!watcher && host.MutationObserver && doc.documentElement) {
            watcher = new host.MutationObserver(showStatus);
            watcher.observe(doc.documentElement, { childList: true, subtree: true });
        }
    }
    function finishStatus() { status = ''; watcher?.disconnect(); watcher = null; notice?.remove(); notice = null; }
    function checkActive() { if (disposed) throw new Error('正则管理脚本已停用。'); }
    function deferred(start, label) {
        return new Promise((resolve, reject) => {
            let settled = false, teardown = () => {};
            const finish = (error, value) => {
                if (settled) return; settled = true;
                host.clearTimeout(timer); pending.delete(cancel); teardown();
                error ? reject(error) : resolve(value);
            };
            const cancel = () => finish(new Error('正则管理脚本已停用。'));
            const timer = host.setTimeout(() => finish(new Error(`${label}超时。`)), timeoutMs);
            pending.add(cancel);
            try {
                teardown = start(value => finish(null, value), error => finish(error instanceof Error ? error : new Error(String(error?.message || error)))) || teardown;
                if (settled) teardown();
            } catch (error) { finish(error); }
        });
    }
    function importThroughModuleTag(url) {
        return deferred((resolve, reject) => {
            const key = `__rgm_native_import_${session}_${++sequence}`;
            const script = doc.createElement('script'); script.type = 'module';
            const nonce = doc.querySelector('script[nonce]')?.nonce;
            if (nonce) script.nonce = nonce;
            host[key] = { resolve, reject };
            script.textContent = `const bridge=window[${JSON.stringify(key)}];if(bridge)import(${JSON.stringify(url)}).then(bridge.resolve,bridge.reject);`;
            script.addEventListener('error', () => reject(new Error('宿主模块加载器未执行。')), { once: true });
            (doc.head || doc.documentElement).append(script);
            return () => { script.remove(); delete host[key]; };
        }, '宿主模块加载');
    }
    function importThroughEval(url) {
        return deferred((resolve, reject) => {
            // This fallback remains in the host realm, sharing native module state.
            Promise.resolve(host.eval(`import(${JSON.stringify(url)})`)).then(resolve, reject);
        }, '宿主模块导入');
    }
    function delay() {
        return new Promise((resolve, reject) => {
            const cancel = () => { host.clearTimeout(timer); pending.delete(cancel); reject(new Error('正则管理脚本已停用。')); };
            const timer = host.setTimeout(() => { pending.delete(cancel); resolve(); }, retryDelayMs);
            pending.add(cancel);
        });
    }
    async function importModule(path) {
        const url = nativeModuleUrl(host, path); let lastError;
        for (let attempt = 0; attempt < attempts; attempt++) {
            checkActive();
            setStatus(`正则管理：正在加载${path}${attempt ? `（重试 ${attempt}）` : ''}…`);
            try {
                // Mobile WebViews may fail imports issued from an indirect eval.
                // A module tag in the host document also avoids duplicate iframe modules.
                if (host.__TAURI_RUNNING__ || host.__TAURITAVERN__) {
                    try { return await importThroughModuleTag(url); }
                    catch (error) { checkActive(); lastError = error; return await importThroughEval(url); }
                }
                try { return await importThroughEval(url); }
                catch (error) { checkActive(); lastError = error; return await importThroughModuleTag(url); }
            } catch (error) {
                lastError = error; checkActive();
                if (attempt + 1 < attempts) await delay();
            }
        }
        // Do not add cache-busting query strings to stateful native modules.
        throw new Error(`${path}：${lastError?.message || lastError}`);
    }
    async function ready() {
        checkActive(); setStatus('正则管理：正在等待酒馆启动…');
        const signal = host.__TAURITAVERN__?.ready || host.__TAURITAVERN_MAIN_READY__;
        if (signal?.then) await deferred((resolve, reject) => { Promise.resolve(signal).then(resolve, reject); }, 'TT 宿主启动');
        if (!doc.head || !doc.body) {
            await deferred(resolve => {
                const handler = () => resolve();
                doc.addEventListener('DOMContentLoaded', handler, { once: true });
                return () => doc.removeEventListener('DOMContentLoaded', handler);
            }, '酒馆页面启动');
        }
        checkActive();
    }
    return {
        ready, importModule, setStatus, finishStatus,
        cleanup() { disposed = true; for (const cancel of [...pending]) cancel(); finishStatus(); },
    };
}

function cloneRegexData(value, host) {
    // Settings/rules are JSON data. Older iframe realms can lack structuredClone
    // even when the application window already has a compatible implementation.
    if (typeof host.structuredClone === 'function') return host.structuredClone(value);
    const seen = new Map();
    function clone(item) {
        if (!item || typeof item !== 'object') return item;
        if (seen.has(item)) return seen.get(item);
        const result = Array.isArray(item) ? [] : {};
        seen.set(item, result);
        for (const key of Object.keys(item)) Object.defineProperty(result, key, { value: clone(item[key]), enumerable: true, writable: true, configurable: true });
        return result;
    }
    return clone(value);
}

    const document = HOST.document;
    const SLOT = '__nativeRegexDataManagerHelperV2';
    if (signal?.aborted) throw new Error('正则分组已停用。');
    if (HOST[SLOT] || document.getElementById('rgm_helper_styles')) throw new Error('请先在酒馆助手中停用原「正则管理」脚本，再启用 TLE 正则分组。');
    const startup = createHelperStartup(HOST);
    const runtime = { disposed: false, cleanup: () => {
        runtime.disposed = true; startup.cleanup();
        signal?.removeEventListener('abort', abort);
        if (HOST[SLOT] === runtime) delete HOST[SLOT];
    } };
    HOST[SLOT] = runtime;
    const abort = () => runtime.cleanup();
    signal?.addEventListener('abort', abort, { once: true });
    const moduleFromHost = startup.importModule;
    let tavern, extensions, groupModule, utils, presets, engine;
    try {
    await startup.ready();
    // Do not change WebView import concurrency; the desktop ST path uses two
    // concurrent imports only after the native app entry has resolved.
    const parallelImports = !HOST.__TAURI_RUNNING__ && !HOST.__TAURITAVERN__
        && !HOST.__TAURITAVERN_MAIN_READY__
        && HOST.matchMedia?.('(min-width: 1000px)')?.matches === true;
    ({ tavern, extensions, groupModule, utils, presets, engine } =
        await loadRegexNativeModules(moduleFromHost, parallelImports));
    if (runtime.disposed) throw new Error('正则分组已停用。');
    const $ = HOST.jQuery || HOST.$;
    const Event = HOST.Event;
    const queueMicrotask = typeof HOST.queueMicrotask === 'function' ? HOST.queueMicrotask.bind(HOST) : callback => Promise.resolve().then(callback);
    const structuredClone = value => cloneRegexData(value, HOST);
    const { getCurrentChatId, reloadCurrentChat, saveSettingsDebounced } = tavern;
    const { download, uuidv4 } = utils;
    const { getPresetManager } = presets;
    const { allowPresetScripts, allowScopedScripts, getCurrentPresetAPI, getCurrentPresetName, getScriptsByType, RegexProvider, saveScriptsByType, SCRIPT_TYPES } = engine;
    if (!$ || !saveScriptsByType || !getScriptsByType || !SCRIPT_TYPES) {
        throw new Error(!$ ? '酒馆的 jQuery 尚不可用。' : '当前酒馆缺少原生正则读写接口，请更新 TT／酒馆。');
    }
    const rootEvents = [];
    function clearRootEvents() {
        for (const { node, event, handler, options } of rootEvents.splice(0)) node.removeEventListener(event, handler, options);
    }
    function listen(node, event, handler, options) {
        node.addEventListener(event, handler, options);
        rootEvents.push({ node, event, handler, options });
    }
    const HELPER_CSS = "/* Native theme variables and native button styling; no custom color palette. */\n#regex_container .rgm-toolbar { margin: 6px 0; text-align: left; color: var(--SmartThemeBodyColor); }\n#regex_container .rgm-line { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }\n#regex_container .rgm-line input,\n#regex_container .rgm-edit-line input { flex: 1; min-width: 100px; width: auto; margin: 0; }\n#regex_container .rgm-line select { max-width: 100%; width: auto; margin: 0; }\n#regex_container .rgm-button { display: inline-flex; align-items: center; justify-content: center; cursor: pointer; margin: 5px 0; color: var(--SmartThemeBodyColor); }\n#regex_container .rgm-button { font: inherit; }\n#regex_container .rgm-bulk-actions .rgm-native-label,\n#regex_container .rgm-suppressed-entry { display: none !important; }\n#regex_container .rgm-tools-entry { gap: 10px; }\n#regex_container .regex_bulk_operations.rgm-bulk-layout { flex-direction: column; align-items: stretch; gap: 6px; }\n#regex_container .rgm-bulk-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-start; gap: 5px; width: 100%; min-width: 0; }\n#regex_container .rgm-bulk-actions > .menu_button,\n#regex_container .rgm-bulk-panel > .rgm-button { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; flex: 0 0 32px; width: 32px; height: 32px; min-width: 32px; min-height: 32px; max-height: 32px; padding: 0; margin: 0; line-height: 1; }\n#regex_container .rgm-copy-choice,\n#regex_container .rgm-bulk-panel > .rgm-copy-choice { gap: 5px; flex: 0 1 auto; width: auto; min-width: 0; height: auto; min-height: 25px; max-height: none; padding: 2px 5px; white-space: nowrap; }\n#regex_container .rgm-single-copy-menu { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; flex: 1 0 100%; width: 100%; box-sizing: border-box; gap: 5px; padding: 5px 0; }\n#regex_container .rgm-row:has(.rgm-single-copy-menu:not([hidden])) { flex-wrap: wrap; }\n#regex_container .rgm-bulk-panels { width: 100%; min-width: 0; }\n#regex_container .rgm-bulk-panels:not(:has(.rgm-bulk-panel:not([hidden]))) { display: none; }\n#regex_container .rgm-bulk-panel { margin: 0; width: 100%; }\n#regex_container .rgm-bulk-panel input { flex: 1 1 160px; min-width: 0; width: 0; max-width: 100%; box-sizing: border-box; }\n#regex_container .rgm-bulk-panel .text_pole { min-height: 32px; margin: 0; }\n#regex_container .rgm-bulk-panel select { flex: 1 1 100px; min-width: 0; }\n#regex_container .rgm-count { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 32px; padding: 0 3px; font-size: .85em; opacity: .8; font-variant-numeric: tabular-nums; }\n#regex_container .rgm-message { margin-top: 5px; font-size: .9em; overflow-wrap: anywhere; }\n#regex_container .rgm-message[data-error=true] { font-weight: bold; }\n#regex_container .rgm-group { border: 1px solid var(--SmartThemeBorderColor); border-radius: 8px; margin: 0; overflow: hidden; width: 100%; color: var(--SmartThemeBodyColor); }\n#regex_container .rgm-header { background-color: var(--SmartThemeBlurTintColor); display: flex; align-items: center; gap: 3px; padding: 2px 5px; }\n#regex_container .rgm-header button i { padding: 1px; }\n#regex_container .rgm-header button i:not(.fa-toggle-on, .fa-toggle-off, .rgm-chevron)::before { font-size: clamp(12px, 0.9em, 14px); }\n#regex_container .rgm-header .rgm-chevron { display: flex; flex: 0 0 auto; font-size: clamp(12px, 0.8em, 14px); }\n#regex_container .rgm-header .rgm-chevron::before { font-size: inherit; }\n#regex_container .rgm-title[aria-expanded=\"true\"] > .rgm-chevron { transform: rotate(90deg); }\n#regex_container .rgm-header .rgm-title { flex: 1; min-width: 0; justify-content: flex-start; gap: 5px; text-align: left; border: 0; border: none !important; box-shadow: none !important; background: none !important; background-color: unset; }\n#regex_container .rgm-header .rgm-title:hover { background: none !important; background-color: unset !important; }\n#regex_container .rgm-title span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n#regex_container .rgm-title small { font-weight: normal; opacity: .7; }\n#regex_container .rgm-toggle { border: 0; box-shadow: none; background: none; }\n#regex_container .rgm-group-select { width: 16px; height: 16px; margin: 0; flex: 0 0 16px; }\n/* Read the native checkbox directly so a stale class cannot expose selectors. */\n#regex_container:not(:has(#regex_bulk_edit:checked)) .rgm-group-select,\n#regex_container:not(:has(#regex_bulk_edit:checked)) .regex_bulk_checkbox { display: none !important; }\n#regex_container:has(#regex_bulk_edit:checked) .rgm-group-select { display: inline-grid; }\n#regex_container .rgm-content { padding: 0 4px 4px; }\n#regex_container .rgm-content .drag-handle { display: none; }\n#regex_container .rgm-menu-line,\n#regex_container .rgm-edit-line { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding: 5px; border-top: 1px solid var(--SmartThemeBorderColor); }\n#regex_container .rgm-menu-line { justify-content: flex-end; }\n#regex_container .rgm-empty { padding: 8px; font-size: .9em; }\n#regex_container .rgm-copy-trigger[hidden],\n#regex_container .rgm-single-copy-menu[hidden],\n#regex_container .rgm-toolbar[hidden],\n#regex_container .rgm-bulk-tools[hidden],\n#regex_container .rgm-bulk-panels[hidden],\n#regex_container .rgm-count[hidden],\n#regex_container .rgm-bulk-panel[hidden],\n#regex_container .rgm-content[hidden],\n#regex_container .rgm-message[hidden],\n#regex_container .rgm-menu-line[hidden],\n#regex_container .rgm-edit-line[hidden] { display: none !important; }\n#regex_container[data-rgm-busy=true] { pointer-events: none; }\n@media (max-width: 600px) {\n    #regex_container .rgm-header .rgm-button { padding: 4px; }\n}\n\n/* Operation feedback is visible outside the collapsed grouping tools. */\n#regex_container .rgm-feedback { margin: 6px 0; padding: 5px 0; color: var(--SmartThemeBodyColor); font-size: .9em; overflow-wrap: anywhere; }\n#regex_container .rgm-feedback[data-error=true] { font-weight: bold; }\n#regex_container .rgm-feedback[hidden] { display: none !important; }\n\n/* Keep both group counts visible while allowing the name to truncate. */\n#regex_container .rgm-title .rgm-group-count { flex-shrink: 0; white-space: nowrap; font-variant-numeric: tabular-nums; }\n\n/* Search uses native theme controls and keeps unmatched native rows out of view. */\n#regex_container .rgm-search-bar { margin: 5px 0; }\n#regex_container .rgm-search-bar input { flex: 1; width: auto; min-width: 100px; margin: 0; }\n#regex_container .rgm-search-summary { white-space: nowrap; }\n#regex_container .rgm-search-empty { padding: 6px; opacity: .7; }\n#regex_container .rgm-search-bar[hidden],\n#regex_container .rgm-search-cache,\n#regex_container .rgm-search-excluded { display: none !important; }\n\n/* Older mobile WebViews can lack :has(); the existing change handler owns this class. */\n#regex_container:not(.rgm-bulk-edit) .regex_bulk_checkbox,\n#regex_container:not(.rgm-bulk-edit) .rgm-group-select { display: none !important; }\n#regex_container.rgm-bulk-edit .rgm-group-select { display: inline-grid; }\n#regex_container .rgm-row.rgm-copy-open { flex-wrap: wrap; }\n";
    function ensureHelperStyle() {
        if (document.getElementById('rgm_helper_styles')) return;
        const style = document.createElement('style'); style.id = 'rgm_helper_styles'; style.textContent = HELPER_CSS; document.head.append(style);
    }

    // Data operations for the native regex extension. No Tavern Helper dependency.
function splitRegexName(value, registered = []) {
    const name = String(value ?? '');
    const match = name.match(/^(?:【([^】]+)】|\[([^\]]+)\])(?:\s*[-_—–]\s*)?|^(.+?)(\s*[-_—–]\s*)/);
    let token = match?.[0];
    let label = match ? (match[1] ?? match[2] ?? match[3]).trim() : null;
    const custom = registered.filter(p => p && name.startsWith(p)).sort((a, b) => b.length - a.length)[0];
    if (custom && (!token || custom.length > token.length)) {
        token = custom;
        label = custom.replace(/^(?:【|\[)|(?:】|\])$/g, '').replace(/\s*[-_—–]\s*$/, '').trim() || custom;
    }
    return token ? { token, label, body: name.slice(token.length), key: `group:${label}` } : { token: '', label: '未分组', body: name, key: 'ungrouped' };
}

function groupPrefix(value) {
    const input = String(value ?? '').trim();
    if (!input) throw new Error('请填写分组名称。');
    const parsed = splitRegexName(input);
    return parsed.token && !parsed.body.trim() ? input : `【${input}】`;
}

function buildRegexGroups(rows, registered = []) {
    const groups = new Map();
    for (const token of registered) {
        const info = splitRegexName(token, registered);
        groups.set(info.key, { ...info, rows: [] });
    }
    for (const row of rows) {
        const info = splitRegexName(row.scriptName, registered);
        if (!groups.has(info.key)) groups.set(info.key, { ...info, rows: [] });
        groups.get(info.key).rows.push(row);
    }
    return [...groups.values()].sort((a, b) => a.key === 'ungrouped' ? 1 : b.key === 'ungrouped' ? -1 : 0);
}

function regexMatchesSearch(row, query) {
    const keyword = String(query ?? '').trim().toLocaleLowerCase();
    if (!keyword) return true;
    return [row.scriptName, row.findRegex, row.replaceString, ...(Array.isArray(row.trimStrings) ? row.trimStrings : [])]
        .some(value => typeof value === 'string' && value.toLocaleLowerCase().includes(keyword));
}

function searchRegexGroups(rows, registered = [], query = '') {
    const active = !!String(query ?? '').trim();
    const groups = buildRegexGroups(rows, registered).map(group => ({
        ...group, totalCount: group.rows.length,
        rows: active ? group.rows.filter(row => regexMatchesSearch(row, query)) : group.rows,
    })).filter(group => !active || group.rows.length);
    return { groups, active, totalCount: rows.length, matchedCount: groups.reduce((sum, group) => sum + group.rows.length, 0) };
}

function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
    return value;
}

function depthValue(value) {
    // The engine accepts numeric strings. Do not turn "2" into an absent limit.
    if (value === undefined || value === null || (typeof value === 'number' && Number.isNaN(value))) return null;
    return typeof value === 'string' && Number.isFinite(Number(value)) ? Number(value) : value;
}

function validForDeduplication(row) {
    return row && typeof row === 'object' && typeof row.findRegex === 'string'
        && typeof row.replaceString === 'string' && Array.isArray(row.placement)
        && row.placement.every(value => typeof value === 'number' && Number.isFinite(value))
        && Array.isArray(row.trimStrings) && row.trimStrings.every(value => typeof value === 'string');
}

// Ignore identity and labels; include every setting that can change execution.
function regexFingerprint(row) {
    const { id, scriptName, ...data } = row;
    const normalized = {
        ...data,
        findRegex: row.findRegex ?? '', replaceString: row.replaceString ?? '',
        trimStrings: row.trimStrings ?? [],
        placement: [...new Set(row.placement ?? [])].sort((a, b) => a - b),
        disabled: !!row.disabled, markdownOnly: !!row.markdownOnly,
        promptOnly: !!row.promptOnly, runOnEdit: !!row.runOnEdit,
        substituteRegex: Number.isFinite(Number(row.substituteRegex ?? 0)) ? Number(row.substituteRegex ?? 0) : row.substituteRegex,
        minDepth: depthValue(row.minDepth),
        maxDepth: depthValue(row.maxDepth),
    };
    return JSON.stringify(canonical(normalized));
}

function deduplicateRegexes(rows, resumeEnabledIds = new Set()) {
    const seen = new Set(), kept = [], removed = []; let skipped = 0;
    rows.forEach((row, index) => {
        // Leave malformed/legacy records intact rather than guessing their behavior.
        if (!validForDeduplication(row)) { kept.push(row); skipped++; return; }
        // Temporarily paused rules can have different states when the group resumes.
        const key = regexFingerprint(row) + (resumeEnabledIds.has(row.id) ? ':resume-enabled' : ':resume-disabled');
        if (seen.has(key)) removed.push({ index, script: structuredClone(row) });
        else { seen.add(key); kept.push(row); }
    });
    return { kept, removed, skipped };
}

function sameStoredRegexes(actual, expected) {
    // Verify the actual saved records, including identity, order and unknown fields.
    return Array.isArray(actual) && JSON.stringify(canonical(actual)) === JSON.stringify(canonical(expected));
}

function renameRegexGroup(rows, ids, prefix, registered) {
    return rows.map(row => ids.has(row.id) ? { ...row, scriptName: prefix + splitRegexName(row.scriptName, registered).body } : row);
}

function appendRegexCopies(targetRows, sources, uuid, sameScope = false) {
    const names = new Set(targetRows.map(row => row.scriptName));
    const ids = new Set(targetRows.map(row => row.id));
    const copies = sources.map(source => {
        const copy = structuredClone(source);
        do { copy.id = uuid(); } while (ids.has(copy.id));
        ids.add(copy.id);
        if (sameScope) {
            let name = `${source.scriptName}（副本）`, index = 2;
            while (names.has(name)) name = `${source.scriptName}（副本 ${index++}）`;
            copy.scriptName = name; names.add(name);
        }
        return copy;
    });
    return [...targetRows, ...copies];
}


    
const TYPES = [SCRIPT_TYPES.GLOBAL, SCRIPT_TYPES.PRESET, SCRIPT_TYPES.SCOPED];
const LABEL = { [SCRIPT_TYPES.GLOBAL]: '全局', [SCRIPT_TYPES.PRESET]: '预设', [SCRIPT_TYPES.SCOPED]: '局部' };
const LIST = { [SCRIPT_TYPES.GLOBAL]: 'saved_regex_scripts', [SCRIPT_TYPES.PRESET]: 'saved_preset_scripts', [SCRIPT_TYPES.SCOPED]: 'saved_scoped_scripts' };
let refreshNative, busy = false, toolbar, message, selectionCount, scopeInput, prefixInput, groupNameInput, groupInput, toolsButton, bulkTools, bulkPanels, feedbackMessage, searchBar, searchInput, searchButton, searchSummary;
let selected = new Set(), groupsOnScreen = [], activeSingleCopyMenu;
const actionClaims = new Map(), nativeButtons = new Map(), relocatedEntries = [], suppressedEntries = [];
const panelState = { tools: false, search: false };
let searchQuery = '';
const searchExpanded = new Map();

function config() {
    const value = extensions.extension_settings.regex_group_manager;
    if (!value || value.version !== 1) extensions.extension_settings.regex_group_manager = { version: 1, grouped: true, scopes: {}, undo: null };
    const result = extensions.extension_settings.regex_group_manager;
    result.scopes ||= {};
    return result;
}

function target(type) {
    if (!TYPES.includes(type)) throw new Error('正则作用域无效。');
    if (type === SCRIPT_TYPES.GLOBAL) return { type, key: 'global' };
    if (type === SCRIPT_TYPES.SCOPED) {
        if (groupModule.selected_group || !tavern.characters[tavern.this_chid]) throw new Error('请先打开要使用的角色卡；群聊中不能操作局部正则。');
        return { type, key: `character:${tavern.characters[tavern.this_chid].avatar}` };
    }
    const manager = getPresetManager(), name = getCurrentPresetName(), api = getCurrentPresetAPI();
    if (!manager || !name || !api) throw new Error('请先选择要使用的预设。');
    return { type, key: `preset:${api}:${name}` };
}

function scopeData(binding) {
    const scopes = config().scopes;
    if (!Object.prototype.hasOwnProperty.call(scopes, binding.key)) scopes[binding.key] = { prefixes: [], expanded: {} };
    const data = scopes[binding.key]; data.prefixes ||= []; data.expanded ||= {}; data.toggleMemory ||= {};
    return data;
}

function rowsFor(binding) {
    if (target(binding.type).key !== binding.key) throw new Error('角色卡或预设已经切换，请重新选择。');
    return getScriptsByType(binding.type);
}

function selectionKey(binding, id) { return JSON.stringify([binding.key, id]); }
function say(text, error = false, { feedback = false, notify = false } = {}) {
    if (runtime.disposed) return;
    if (message) { message.textContent = text; message.dataset.error = String(error); message.hidden = false; }
    if (toolsButton) toolsButton.title = `分组工具 · ${text}`;
    if (feedback) {
        const root = document.getElementById('regex_container');
        if (root && !feedbackMessage?.isConnected) {
            feedbackMessage = element('div', undefined, 'rgm-feedback'); feedbackMessage.id = 'rgm_feedback';
            feedbackMessage.setAttribute('role', 'status'); feedbackMessage.setAttribute('aria-live', 'polite');
            const operations = root.querySelector('.regex_bulk_operations');
            if (operations) operations.after(feedbackMessage); else root.append(feedbackMessage);
        }
        if (feedbackMessage) { feedbackMessage.textContent = text; feedbackMessage.dataset.error = String(error); feedbackMessage.hidden = false; }
    }
    if (notify) {
        const host = HOST;
        host?.toastr?.[error ? 'error' : 'success']?.(text, '正则管理', { timeOut: 7000, escapeHtml: true });
    }
    if (error && toolbar && !feedback) { toolbar.hidden = false; toolsButton?.setAttribute('aria-expanded', 'true'); panelState.tools = true; }
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
}
function button(label, action, icon) {
    const node = element('button', undefined, 'menu_button rgm-button'); node.type = 'button'; node.title = label;
    node.setAttribute('aria-label', label);
    const glyph = element('i'); glyph.className = `fa-solid ${icon || 'fa-wrench'}`; glyph.setAttribute('aria-hidden', 'true'); node.append(glyph);
    node.addEventListener('click', event => {
        event.preventDefault(); event.stopPropagation();
        if (!busy && !runtime.disposed) Promise.resolve().then(action).catch(error => say(error.message, true));
    });
    return node;
}
function options(node, values) {
    for (const [value, label] of values) { const option = element('option', label); option.value = String(value); node.append(option); }
}
function rememberSelection() {
    for (const type of TYPES) {
        let binding; try { binding = target(type); } catch { continue; }
        const list = document.getElementById(LIST[type]);
        for (const row of list?.querySelectorAll('.regex-script-label') || []) {
            const key = selectionKey(binding, row.id);
            const checkbox = row.querySelector('.regex_bulk_checkbox');
            if (searchQuery.trim() && row.classList.contains('rgm-search-excluded')) { if (checkbox) checkbox.checked = false; selected.delete(key); }
            else checkbox?.checked ? selected.add(key) : selected.delete(key);
        }
    }
}
function chosen() {
    rememberSelection();
    const results = [];
    for (const type of TYPES) {
        let binding; try { binding = target(type); } catch { continue; }
        for (const row of rowsFor(binding)) if (regexMatchesSearch(row, searchQuery) && selected.has(selectionKey(binding, row.id))) results.push({ binding, script: row });
    }
    if (!results.length) throw new Error('请先勾选规则，或勾选整个分组。');
    return results;
}
function groupSelection(binding, ids) {
    const rows = rowsFor(binding).filter(row => ids.has(row.id));
    if (!rows.length) throw new Error('这个分组没有正则。');
    return rows.map(script => ({ binding, script }));
}
function saveConfig() { saveSettingsDebounced(); }

// Destination-first writes mean a failed move never removes the only copy.
async function commit(changes, verify = false) {
    const backups = changes.map(change => ({ binding: change.binding, rows: structuredClone(rowsFor(change.binding)) }));
    const completed = [];
    try {
        for (const change of changes) {
            rowsFor(change.binding);
            completed.push(change);
            await saveScriptsByType(change.rows, change.binding.type);
            if (verify && !sameStoredRegexes(rowsFor(change.binding), change.rows)) throw new Error('正则保存后的原生数据与预期不一致，已尝试恢复原列表。');
        }
    } catch (error) {
        const rollbackErrors = [];
        for (const change of [...completed].reverse()) {
            const backup = backups.find(item => item.binding.key === change.binding.key);
            try { rowsFor(backup.binding); await saveScriptsByType(backup.rows, backup.binding.type); }
            catch (rollbackError) { rollbackErrors.push(rollbackError.message); }
        }
        throw new Error(`${error.message}${rollbackErrors.length ? '；部分写入未能撤销，请查看来源和目标列表。' : ''}`);
    }
}

async function run(action, { feedback = false, working = '正在处理…' } = {}) {
    if (runtime.disposed) return;
    if (busy) {
        if (feedback) say('正在处理上一项操作，请稍候再试。', false, { feedback: true });
        return;
    }
    busy = true; rememberSelection(); const root = document.getElementById('regex_container');
    root?.setAttribute('data-rgm-busy', 'true');
    if (feedback) say(working, false, { feedback: true });
    let outcome, saved = false;
    try {
        outcome = await action();
        saveConfig(); saved = true;
        // Report the actual data result before a chat reload can dispose the helper frame.
        if (feedback && outcome?.message) say(outcome.message, false, { feedback: true, notify: true });
        if (outcome?.changed) RegexProvider?.instance?.clear?.();
        root?.removeAttribute('data-rgm-busy');
        if (!runtime.disposed) await refreshNative(!!outcome?.changed);
        if (!feedback && outcome?.message) say(outcome.message);
    } catch (error) {
        const detail = saved ? `数据处理已完成，但页面刷新失败：${error.message}` : `处理失败：${error.message}`;
        say(detail, true, { feedback, notify: feedback });
        if (!saved && !runtime.disposed) { try { await refreshNative(true); } catch { /* The original failure has already been reported. */ } }
    } finally { busy = false; root?.removeAttribute('data-rgm-busy'); if (!runtime.disposed) { updateSelectionUI(); renderExisting(); } }
}

async function transfer(items, toType, copy) {
    const destination = target(toType), destinationRows = structuredClone(rowsFor(destination));
    const eligible = copy ? items : items.filter(item => item.binding.key !== destination.key);
    if (!eligible.length) throw new Error('所选规则已经在目标作用域。');
    const bySource = new Map();
    for (const item of eligible) {
        rowsFor(item.binding);
        if (!bySource.has(item.binding.key)) bySource.set(item.binding.key, { binding: item.binding, ids: new Set() });
        bySource.get(item.binding.key).ids.add(item.script.id);
    }
    let nextDestination = destinationRows;
    for (const source of bySource.values()) {
        const sources = rowsFor(source.binding).filter(row => source.ids.has(row.id));
        if (copy) nextDestination = appendRegexCopies(nextDestination, sources, uuidv4, source.binding.key === destination.key);
        else {
            const usedIds = new Set(nextDestination.map(row => row.id));
            nextDestination = [...nextDestination, ...sources.map(row => {
                const moved = structuredClone(row);
                if (usedIds.has(moved.id)) moved.id = uuidv4();
                usedIds.add(moved.id); return moved;
            })];
        }
    }
    const changes = [{ binding: destination, rows: nextDestination }];
    if (!copy) for (const source of bySource.values()) changes.push({ binding: source.binding, rows: rowsFor(source.binding).filter(row => !source.ids.has(row.id)) });
    await commit(changes);
    for (const source of bySource.values()) {
        const destMeta = scopeData(destination);
        for (const prefix of scopeData(source.binding).prefixes) if (!destMeta.prefixes.includes(prefix)) destMeta.prefixes.push(prefix);
    }
    // Copying for packaging keeps the destination's existing allowance unchanged.
    if (!copy && toType === SCRIPT_TYPES.SCOPED) allowScopedScripts(tavern.characters[tavern.this_chid]);
    if (!copy && toType === SCRIPT_TYPES.PRESET) allowPresetScripts(getCurrentPresetAPI(), getCurrentPresetName());
    return { changed: true, message: `已${copy ? '复制' : '移动'} ${eligible.length} 条正则至${LABEL[toType]}${copy ? '，来源规则保留' : ''}。` };
}

async function changeNames(items, prefix, replacePrefix) {
    if (!prefix.trim()) throw new Error('请输入名称前缀。');
    const sources = new Map();
    for (const item of items) {
        if (!sources.has(item.binding.key)) sources.set(item.binding.key, { binding: item.binding, ids: new Set() });
        sources.get(item.binding.key).ids.add(item.script.id);
    }
    const changes = [...sources.values()].map(({ binding, ids }) => ({
        binding,
        rows: replacePrefix ? renameRegexGroup(structuredClone(rowsFor(binding)), ids, prefix, scopeData(binding).prefixes)
            : rowsFor(binding).map(row => ids.has(row.id) && !row.scriptName.startsWith(prefix) ? { ...row, scriptName: prefix + row.scriptName } : row),
    }));
    await commit(changes);
    for (const change of changes) {
        const meta = scopeData(change.binding);
        if (!meta.prefixes.includes(prefix)) meta.prefixes.push(prefix);
        regroupToggleMemory(meta, change.rows);
    }
    return { changed: true, message: '实际正则名称已保存，分组随名称更新。' };
}

function regroupToggleMemory(meta, rows) {
    const remembered = new Set(Object.values(meta.toggleMemory).flatMap(state => state.enabledIds || []));
    const next = {};
    for (const group of buildRegexGroups(rows, meta.prefixes)) {
        const enabledIds = group.rows.filter(row => remembered.has(row.id)).map(row => row.id);
        if (enabledIds.length) next[group.key] = { enabledIds };
    }
    meta.toggleMemory = next;
}

async function toggleGroup(binding, groupKey, onlyIds = null) {
    const rows = rowsFor(binding), meta = scopeData(binding);
    const originalGroup = buildRegexGroups(rows, meta.prefixes).find(item => item.key === groupKey);
    const group = originalGroup && { ...originalGroup, rows: onlyIds ? originalGroup.rows.filter(row => onlyIds.has(row.id)) : originalGroup.rows };
    if (!group?.rows.length) return { message: '这个分组没有正则。' };
    const ids = new Set(group.rows.map(row => row.id));
    const currentlyEnabled = group.rows.filter(row => !row.disabled).map(row => row.id);
    if (currentlyEnabled.length) {
        await commit([{ binding, rows: rows.map(row => ids.has(row.id) ? { ...row, disabled: true } : row) }], true);
        // Store only after the native write succeeds; a failed close keeps the prior memory.
        const previous = onlyIds ? (meta.toggleMemory[groupKey]?.enabledIds || []).filter(id => !ids.has(id)) : [];
        meta.toggleMemory[groupKey] = { enabledIds: [...previous, ...currentlyEnabled] }; saveConfig();
        return { changed: true, message: `已关闭分组，记住关闭前开启的 ${currentlyEnabled.length} 条正则。` };
    }
    const remembered = meta.toggleMemory[groupKey]?.enabledIds;
    if (!remembered?.length) return { message: '没有关闭前的开启记录。请先单独开启需要的正则，组开关不会自动全开。' };
    const restoreIds = new Set(remembered.filter(id => ids.has(id)));
    if (!restoreIds.size) return { message: '此前开启的正则已不在这个分组中，保持关闭。' };
    await commit([{ binding, rows: rows.map(row => restoreIds.has(row.id) ? { ...row, disabled: false } : row) }], true);
    saveConfig();
    return { changed: true, message: `已恢复此前开启的 ${restoreIds.size} 条正则，其余保持关闭。` };
}

async function deleteGroup(binding, ids, groupKey) {
    const before = structuredClone(rowsFor(binding)), removed = [], metadata = structuredClone(scopeData(binding));
    before.forEach((script, index) => { if (ids.has(script.id)) removed.push({ script, index }); });
    const remaining = before.filter(script => !ids.has(script.id));
    await commit([{ binding, rows: remaining }]);
    const meta = scopeData(binding);
    const stillExists = buildRegexGroups(remaining, meta.prefixes).some(group => group.key === groupKey && group.rows.length);
    if (!stillExists) {
        meta.prefixes = meta.prefixes.filter(prefix => splitRegexName(prefix, meta.prefixes).key !== groupKey);
        delete meta.expanded[groupKey]; delete meta.toggleMemory[groupKey];
    } else if (meta.toggleMemory[groupKey]) {
        meta.toggleMemory[groupKey].enabledIds = meta.toggleMemory[groupKey].enabledIds.filter(id => !ids.has(id));
    }
    config().undo = { entries: [{ binding, removed, metadata, groupKey }] };
    return { changed: !!removed.length, message: stillExists ? `已删除本组的 ${removed.length} 条正则，其余保留，可撤销。` : `已删除分组及 ${removed.length} 条正则，可用「撤销上次删除」恢复。` };
}

async function dedupe() {
    const bindings = TYPES.flatMap(type => { try { return [target(type)]; } catch { return []; } });
    const entries = [], changes = [], checkedScopes = []; let skippedCount = 0;
    for (const binding of bindings) {
        const rows = rowsFor(binding), meta = scopeData(binding), resumeEnabledIds = new Set();
        for (const group of buildRegexGroups(rows, meta.prefixes)) {
            if (group.rows.some(row => !row.disabled)) continue;
            for (const id of meta.toggleMemory[group.key]?.enabledIds || []) resumeEnabledIds.add(id);
        }
        const { kept, removed, skipped } = deduplicateRegexes(rows, resumeEnabledIds);
        skippedCount += skipped; checkedScopes.push(`${LABEL[binding.type]} ${rows.length} 条`);
        if (removed.length) { entries.push({ binding, removed }); changes.push({ binding, rows: kept }); }
    }
    const checkedSummary = `已检查${checkedScopes.join('、')}`;
    const skippedSummary = skippedCount ? `；${skippedCount} 条格式异常的记录保留` : '';
    if (!changes.length) return { message: `无重复正则：${checkedSummary}${skippedSummary}。启停及行为设置不同的规则保留。` };
    await commit(changes, true); config().undo = { entries }; saveConfig();
    return { changed: true, message: `发现并删除 ${entries.reduce((n, entry) => n + entry.removed.length, 0)} 条重复正则（${entries.map(entry => `${LABEL[entry.binding.type]} ${entry.removed.length} 条`).join('、')}），各作用域保留最早一条。可撤销${skippedSummary}。` };
}

async function undoDelete() {
    const undo = config().undo; if (!undo?.entries?.length) throw new Error('暂无可撤销的删除。');
    const changes = [], restoreMemory = []; let restored = 0;
    for (const entry of undo.entries) {
        const rows = structuredClone(rowsFor(entry.binding)), ids = new Set(rows.map(row => row.id)), remapped = new Map();
        for (const item of entry.removed) {
            const script = structuredClone(item.script);
            if (ids.has(script.id)) script.id = uuidv4();
            remapped.set(item.script.id, script.id);
            rows.splice(Math.min(item.index, rows.length), 0, script); ids.add(script.id); restored++;
        }
        changes.push({ binding: entry.binding, rows });
        restoreMemory.push({ entry, remapped });
    }
    await commit(changes);
    for (const entry of undo.entries) if (entry.metadata) {
        const meta = scopeData(entry.binding);
        meta.prefixes = [...new Set([...meta.prefixes, ...entry.metadata.prefixes])];
        Object.assign(meta.expanded, entry.metadata.expanded);
    }
    for (const { entry, remapped } of restoreMemory) {
        const saved = entry.metadata?.toggleMemory?.[entry.groupKey];
        if (!saved) continue;
        const meta = scopeData(entry.binding), current = meta.toggleMemory[entry.groupKey]?.enabledIds || [];
        meta.toggleMemory[entry.groupKey] = { enabledIds: [...new Set([...current, ...saved.enabledIds.map(id => remapped.get(id) || id)])] };
    }
    config().undo = null;
    return { changed: !!restored, message: `已恢复 ${restored} 条正则。` };
}

function exportRows(rows, name) {
    if (!rows.length) throw new Error('没有可导出的正则。');
    const safeName = String(name).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
    download(JSON.stringify(rows, null, 2), `regex-${safeName}.json`, 'application/json');
    say(`已导出 ${rows.length} 条原生正则。`);
}

function bulkEditing() {
    return !!document.querySelector('#regex_container #regex_bulk_edit:checked');
}

function targetIcon(type) {
    return type === SCRIPT_TYPES.GLOBAL ? 'fa-globe' : type === SCRIPT_TYPES.PRESET ? 'fa-sliders' : 'fa-address-card';
}

function snapshotNativeButton(node) {
    if (!nativeButtons.has(node)) nativeButtons.set(node, {
        title: node.getAttribute('title'), aria: node.getAttribute('aria-label'),
        background: node.style.background, labels: [], wrapped: [], icon: null, glyph: null,
    });
    return nativeButtons.get(node);
}

function compactBulkButtons() {
    if (!bulkTools) return;
    for (const node of bulkTools.querySelectorAll('.menu_button, button')) {
        if (node.classList.contains('rgm-button')) continue;
        const snapshot = snapshotNativeButton(node);
        const text = node.textContent.trim();
        if (!node.title && text) node.title = text;
        if (!node.getAttribute('aria-label') && node.title) node.setAttribute('aria-label', node.title);
        node.classList.add('rgm-native-icon');
        for (const child of [...node.childNodes]) {
            if (child.nodeType === 3 && child.textContent.trim()) {
                const label = element('span', child.textContent, 'rgm-native-label');
                child.replaceWith(label); snapshot.wrapped.push({ label, child });
            } else if (child.nodeType === 1 && (child.matches('small') || (child.matches('span') && !child.querySelector('i') && !/\b(?:fa|fas|far|fa-solid|fa-regular|regex-toggle)/.test(child.className)))) {
                if (!child.classList.contains('rgm-native-label')) {
                    child.classList.add('rgm-native-label'); snapshot.labels.push(child);
                }
            }
        }
        if (!node.matches('.fa-solid, .fa-regular, .fas, .far, .fa') && !node.querySelector('.fa-solid, .fa-regular, .fas, .far, .fa')) {
            snapshot.icon = element('i'); snapshot.icon.className = 'fa-solid fa-ellipsis'; node.prepend(snapshot.icon);
        }
    }
}

function reuseBulkEntry(root, operations, kind, ids, words, label, action, icon) {
    const matches = [...root.querySelectorAll('.menu_button, button')].filter(node => {
        if (node.closest('.rgm-toolbar, .rgm-bulk-panels') || node.classList.contains('rgm-button')) return false;
        if (kind === 'copy' && !ids.includes(node.id) && /去重|dedup|remove.?duplicates?/i.test([node.title, node.textContent, node.id].join(' '))) return false;
        return ids.includes(node.id) || words.test([node.title, node.getAttribute('aria-label'), node.textContent, node.id].join(' '))
            || (kind === 'copy' && !!node.querySelector('.fa-copy, .fa-clone'));
    });
    const existing = matches.find(node => node.closest('.regex_bulk_operations')) || matches[0];
    if (!existing) {
        const created = button(label, action, icon);
        created.dataset.rgmAction = kind;
        operations.append(created); return created;
    }
    const snapshot = snapshotNativeButton(existing);
    const glyph = existing.querySelector('i') || (existing.matches('.fa-solid, .fas, .fa') ? existing : null);
    if (glyph) {
        snapshot.glyph = { node: glyph, className: glyph.className };
        if (glyph === existing) {
            glyph.className = glyph.className.replace(/\bfa-[\w-]+\b/g, '').trim() + ` fa-solid ${icon}`;
        } else glyph.className = `fa-solid ${icon}`;
    } else {
        snapshot.icon = element('i'); snapshot.icon.className = `fa-solid ${icon}`; existing.prepend(snapshot.icon);
    }
    relocatedEntries.push({ node: existing, parent: existing.parentNode, next: existing.nextSibling });
    existing.title = label; existing.setAttribute('aria-label', label); existing.style.background = '';
    existing.dataset.rgmAction = kind; existing.classList.add('rgm-reused-entry');
    operations.append(existing); actionClaims.set(existing, action);
    for (const duplicate of matches) if (duplicate !== existing) {
        duplicate.classList.add('rgm-suppressed-entry'); suppressedEntries.push(duplicate);
    }
    return existing;
}

function syncBulkMode() {
    const root = document.getElementById('regex_container'); if (!root) return;
    const enabled = bulkEditing(); root.classList.toggle('rgm-bulk-edit', enabled);
    // A group selector exists in the layout only while native bulk edit is on.
    for (const { header, check } of groupsOnScreen) {
        if (enabled) { if (check.parentNode !== header) header.prepend(check); }
        else check.remove();
    }
    if (bulkTools) bulkTools.hidden = !enabled;
    if (bulkPanels) bulkPanels.hidden = !enabled;
    if (!enabled) for (const panel of root.querySelectorAll('.rgm-bulk-panel')) panel.hidden = true;
}

async function applySearch(query) {
    const next = String(query ?? '');
    if (next === searchQuery) return;
    rememberSelection(); closeSingleCopyMenu(); searchQuery = next; searchExpanded.clear();
    // A search only rebuilds the view; it does not save or reorder native regex data.
    if (!busy) await refreshNative(false);
}

function mountSearch(root, header) {
    searchBar = element('section', undefined, 'rgm-search-bar rgm-line'); searchBar.id = 'rgm_search';
    searchBar.hidden = !panelState.search;
    searchInput = element('input', undefined, 'text_pole'); searchInput.type = 'search'; searchInput.value = searchQuery;
    searchInput.placeholder = '搜索名称、查找表达式、替换内容…'; searchInput.setAttribute('aria-label', '搜索正则');
    const update = () => applySearch(searchInput.value).catch(error => say(error.message, true));
    searchInput.addEventListener('input', event => { if (!event.isComposing) void update(); });
    searchInput.addEventListener('compositionend', update);
    searchInput.addEventListener('search', update);
    searchInput.addEventListener('keydown', event => {
        if (event.key === 'Escape') { searchInput.value = ''; void update(); event.stopPropagation(); }
    });
    const clear = button('清空搜索，恢复完整列表', () => { searchInput.value = ''; searchInput.focus(); return applySearch(''); }, 'fa-xmark');
    searchSummary = element('small', '', 'rgm-search-summary'); searchSummary.setAttribute('role', 'status');
    searchSummary.title = '搜索时分组按钮和勾选仅处理匹配项；去重仍检查完整作用域。';
    searchBar.append(searchInput, clear, searchSummary);
    searchButton = button('搜索正则', () => {
        searchBar.hidden = !searchBar.hidden; panelState.search = !searchBar.hidden;
        searchButton.setAttribute('aria-expanded', String(!searchBar.hidden));
        if (!searchBar.hidden) searchInput.focus();
        else { searchInput.value = ''; return applySearch(''); }
    }, 'fa-magnifying-glass');
    searchButton.classList.add('menu_button_icon'); searchButton.append(element('small', '搜索'));
    searchButton.setAttribute('aria-controls', searchBar.id); searchButton.setAttribute('aria-expanded', String(!searchBar.hidden));
    if (header) { header.append(searchButton); toolbar.before(searchBar); }
    else { root.prepend(searchBar); root.prepend(searchButton); }
}

function mountToolbar() {
    const root = document.getElementById('regex_container'); if (!root) return;
    if (toolbar?.isConnected && root.contains(toolbar)) { syncBulkMode(); return; }
    if (toolbar) {
        // Native redraws may replace the entire regex panel. Release handlers
        // and relocated controls from the previous panel before mounting again.
        clearRootEvents();
        cleanupManagerChrome();
        toolbar.remove();
    }
    toolbar = element('section', undefined, 'rgm-toolbar'); toolbar.id = 'regex_native_manager';
    toolbar.hidden = !panelState.tools;
    toolsButton = button('分组工具', () => {
        toolbar.hidden = !toolbar.hidden; panelState.tools = !toolbar.hidden;
        toolsButton.setAttribute('aria-expanded', String(!toolbar.hidden));
    }, 'fa-folder-tree');
    toolsButton.classList.add('menu_button_icon', 'rgm-tools-entry');
    toolsButton.append(element('small', '分组'));
    toolsButton.setAttribute('aria-expanded', String(!toolbar.hidden));
    toolsButton.setAttribute('aria-controls', toolbar.id);
    const nativeBulkButton = root.querySelector('label[for="regex_bulk_edit"]');
    const header = nativeBulkButton?.parentElement || root.querySelector('#open_regex_editor')?.parentElement;
    if (header) { header.append(toolsButton); header.after(toolbar); }
    else { root.prepend(toolbar); root.prepend(toolsButton); }

    mountSearch(root, header);

    const createLine = element('div', undefined, 'rgm-line');
    scopeInput = element('select', undefined, 'text_pole');
    options(scopeInput, TYPES.map(type => [type, LABEL[type]])); scopeInput.setAttribute('aria-label', '新分组作用域'); scopeInput.title = '新分组所在作用域';
    groupNameInput = element('input', undefined, 'text_pole'); groupNameInput.placeholder = '新分组名称'; groupNameInput.setAttribute('aria-label', '新分组名称');
    const create = button('新建分组', () => run(() => {
        const binding = target(Number(scopeInput.value)), prefix = groupPrefix(groupNameInput.value), meta = scopeData(binding);
        if (!meta.prefixes.includes(prefix)) meta.prefixes.push(prefix);
        groupNameInput.value = ''; return { message: '分组已建立。开启批量编辑，勾选规则，再用文件夹图标放入分组。' };
    }), 'fa-folder-plus');
    const view = button(config().grouped ? '切换平铺' : '切换分组', () => run(() => { config().grouped = !config().grouped; return {}; }), 'fa-list');
    view.id = 'rgm_view';
    const undo = button('撤销上次去重或整组删除', () => run(undoDelete), 'fa-rotate-left'); undo.id = 'rgm_undo';
    createLine.append(scopeInput, groupNameInput, create, view, undo);
    message = element('div', '', 'rgm-message'); message.hidden = true; message.setAttribute('role', 'status');
    toolbar.append(createLine, message);

    const operations = root.querySelector('.regex_bulk_operations');
    if (operations) {
        operations.classList.add('rgm-bulk-layout');
        bulkTools = element('div', undefined, 'rgm-bulk-tools rgm-bulk-actions');
        bulkTools.hidden = !bulkEditing(); operations.prepend(bulkTools);
        // Keep native handlers and IDs; only batch controls enter the compact row.
        for (const node of [...operations.children]) if (node.matches('.menu_button, button')) {
            relocatedEntries.push({ node, parent: operations, next: node.nextSibling });
            bulkTools.append(node);
        }
        const panels = bulkPanels = element('div', undefined, 'rgm-bulk-panels');
        panels.hidden = !bulkEditing();
        const suppress = node => {
            if (node && !suppressedEntries.includes(node)) {
                node.classList.add('rgm-suppressed-entry'); suppressedEntries.push(node);
            }
        };
        // A reused prefix button must not leave its old input/spacer panel behind.
        suppress(root.querySelector('#custom_regex_tools'));
        for (const input of operations.querySelectorAll('input:not([type="checkbox"])')) {
            if (input.id === 'input_batch_prefix' || /前缀|prefix/i.test(input.placeholder || input.id)) suppress(input);
        }
        for (const divider of operations.querySelectorAll(':scope > hr')) suppress(divider);


        const prefixPanel = element('div', undefined, 'rgm-bulk-panel rgm-line'); prefixPanel.hidden = true;
        prefixInput = element('input', undefined, 'text_pole'); prefixInput.placeholder = '名称前缀，如【排版】或 abcd - '; prefixInput.setAttribute('aria-label', '名称前缀');
        prefixPanel.append(prefixInput, button('保存批量名称前缀', () => run(() => changeNames(chosen(), prefixInput.value, false)), 'fa-check'));
        panels.append(prefixPanel);
        reuseBulkEntry(root, bulkTools, 'prefix',
            ['btn_batch_prefix', 'bulk_regex_prefix', 'bulk_add_prefix', 'bulk_prefix_regex', 'batch_prefix'],
            /前缀|prefix/i, '批量增加名称前缀', () => {
                const hidden = prefixPanel.hidden; panels.querySelectorAll('.rgm-bulk-panel').forEach(node => node.hidden = true);
                prefixPanel.hidden = !hidden; if (!prefixPanel.hidden) prefixInput.focus();
            }, 'fa-tag');

        const copyPanel = element('div', undefined, 'rgm-bulk-panel rgm-line'); copyPanel.hidden = true;
        for (const type of TYPES) copyPanel.append(copyDestinationButton(type, () => run(() => transfer(chosen(), type, true))));
        panels.append(copyPanel);
        reuseBulkEntry(root, bulkTools, 'copy',
            ['bulk_copy_regex', 'bulk_regex_copy', 'bulk_duplicate_regex', 'bulk_copy_regex_scripts', 'btn_batch_copy'],
            /复制|copy|duplicate/i, '批量复制', () => {
                const hidden = copyPanel.hidden; panels.querySelectorAll('.rgm-bulk-panel').forEach(node => node.hidden = true); copyPanel.hidden = !hidden;
            }, 'fa-copy');

        const assignPanel = element('div', undefined, 'rgm-bulk-panel rgm-line'); assignPanel.hidden = true;
        groupInput = element('select', undefined, 'text_pole'); groupInput.setAttribute('aria-label', '目标分组');
        const assignScope = element('select', undefined, 'text_pole'); options(assignScope, TYPES.map(type => [type, LABEL[type]])); assignScope.title = '分组作用域'; assignScope.setAttribute('aria-label', '分组作用域');
        assignScope.addEventListener('change', () => { scopeInput.value = assignScope.value; updateGroupOptions(); });
        scopeInput.addEventListener('change', () => { assignScope.value = scopeInput.value; updateGroupOptions(); });
        const assign = button('把所选规则放入分组', () => run(() => {
            if (!groupInput.value) throw new Error('请选择目标分组。');
            const items = chosen().filter(item => item.binding.type === Number(scopeInput.value));
            if (!items.length) throw new Error('请勾选此作用域的规则；跨作用域请使用复制或移动。');
            return changeNames(items, groupInput.value, true);
        }), 'fa-check');
        assignPanel.append(assignScope, groupInput, assign); panels.append(assignPanel);
        bulkTools.append(button('放入分组', () => {
            const hidden = assignPanel.hidden; panels.querySelectorAll('.rgm-bulk-panel').forEach(node => node.hidden = true);
            assignPanel.hidden = !hidden; updateGroupOptions();
        }, 'fa-folder-open'));

        reuseBulkEntry(root, bulkTools, 'dedupe',
            ['btn_dedupe_regex', 'bulk_regex_dedupe', 'bulk_dedupe_regex', 'dedupe_regex', 'regex_deduplicate'],
            /去重|dedup|remove.?duplicates/i, '一键去重：各作用域分别保留首条，可撤销', () => run(dedupe, { feedback: true, working: '正在检查重复正则…' }), 'fa-broom');
        selectionCount = element('span', '', 'rgm-count'); selectionCount.hidden = true;
        bulkTools.append(selectionCount); operations.append(panels);
    }

    listen(root, 'click', event => {
        if (searchQuery.trim() && event.target.closest('#bulk_select_all_toggle')) {
            event.preventDefault(); event.stopImmediatePropagation();
            const nodes = [...root.querySelectorAll('.regex-script-label')].filter(node => !node.classList.contains('rgm-search-excluded'));
            const allChecked = nodes.length && nodes.every(node => node.querySelector('.regex_bulk_checkbox')?.checked);
            setGroupSelection(nodes, !allChecked); rememberSelection(); updateSelectionUI();
            const icon = root.querySelector('#bulk_select_all_toggle i');
            icon?.classList.toggle('fa-check-double', !nodes.length || !!allChecked); icon?.classList.toggle('fa-minus', !!nodes.length && !allChecked);
            return;
        }
        const entry = event.target.closest('.rgm-reused-entry');
        if (!entry || !actionClaims.has(entry)) return;
        event.preventDefault(); event.stopImmediatePropagation();
        if (!busy && !runtime.disposed) Promise.resolve().then(actionClaims.get(entry)).catch(error => say(error.message, true));
    }, true);
    listen(root, 'change', event => {
        if (event.target.id === 'regex_bulk_edit') syncBulkMode();
        if (event.target.matches('.regex_bulk_checkbox')) rememberSelection();
        updateSelectionUI();
    });
    listen(root, 'click', event => {
        if (event.target.matches('.rgm-group-select')) return;
        queueMicrotask(() => { syncBulkMode(); rememberSelection(); updateSelectionUI(); });
    });
    listen(document, 'click', event => {
        if (activeSingleCopyMenu && !activeSingleCopyMenu.menu.contains(event.target)
            && !activeSingleCopyMenu.trigger.contains(event.target)) closeSingleCopyMenu();
    }, true);
    listen(document, 'keydown', event => {
        if (event.key === 'Escape' && activeSingleCopyMenu) {
            const trigger = activeSingleCopyMenu.trigger; closeSingleCopyMenu(); trigger.focus();
        }
    });
    syncBulkMode();
}

function cleanupManagerChrome() {
    closeSingleCopyMenu(); actionClaims.clear();
    for (const node of suppressedEntries) node.classList.remove('rgm-suppressed-entry');
    for (const { node, parent, next } of [...relocatedEntries].reverse()) {
        delete node.dataset.rgmAction; node.classList.remove('rgm-reused-entry');
        if (parent?.isConnected) parent.insertBefore(node, next?.parentNode === parent ? next : null);
    }
    for (const [node, snapshot] of nativeButtons) {
        node.classList.remove('rgm-native-icon');
        snapshot.title === null ? node.removeAttribute('title') : node.setAttribute('title', snapshot.title);
        snapshot.aria === null ? node.removeAttribute('aria-label') : node.setAttribute('aria-label', snapshot.aria);
        node.style.background = snapshot.background;
        for (const label of snapshot.labels) label.classList.remove('rgm-native-label');
        for (const { label, child } of snapshot.wrapped) if (label.parentNode) label.replaceWith(child);
        snapshot.icon?.remove();
        if (snapshot.glyph) snapshot.glyph.node.className = snapshot.glyph.className;
    }
    document.querySelectorAll('#regex_container [data-rgm-action]').forEach(node => {
        if (!node.classList.contains('rgm-reused-entry')) node.remove();
    });
    document.getElementById('regex_container')?.classList.remove('rgm-bulk-edit');
    document.querySelector('#regex_container .regex_bulk_operations')?.classList.remove('rgm-bulk-layout');
    bulkTools?.remove(); bulkPanels?.remove(); toolsButton?.remove(); feedbackMessage?.remove(); searchBar?.remove(); searchButton?.remove();
    document.getElementById('regex_container')?.classList.remove('rgm-search-active');
    nativeButtons.clear(); relocatedEntries.length = 0; suppressedEntries.length = 0;
}
function updateGroupOptions() {
    if (!groupInput) return; const current = groupInput.value; groupInput.replaceChildren(); options(groupInput, [['', '选择分组…']]);
    try {
        const binding = target(Number(scopeInput.value)), meta = scopeData(binding);
        options(groupInput, buildRegexGroups(rowsFor(binding), meta.prefixes).filter(group => group.key !== 'ungrouped').map(group => [group.token || groupPrefix(group.label), group.label]));
        if ([...groupInput.options].some(option => option.value === current)) groupInput.value = current;
    } catch { /* Keep an empty menu for unavailable character/preset contexts. */ }
}
function updateSelectionUI() {
    if (runtime.disposed) return;
    syncBulkMode();
    if (selectionCount) {
        const count = document.querySelectorAll('#regex_container .regex-script-label .regex_bulk_checkbox:checked').length;
        selectionCount.textContent = String(count); selectionCount.hidden = count === 0;
        selectionCount.title = `已选择 ${count} 条正则`; selectionCount.setAttribute('aria-label', selectionCount.title);
    }
    document.getElementById('rgm_undo')?.toggleAttribute('disabled', !config().undo);
    for (const record of groupsOnScreen) {
        const selectedCount = record.nodes.filter(node => node.querySelector('.regex_bulk_checkbox')?.checked).length;
        record.check.checked = !!record.nodes.length && selectedCount === record.nodes.length;
        record.check.indeterminate = selectedCount > 0 && selectedCount < record.nodes.length;
    }
}

function otherTypes(source) { return TYPES.filter(type => type !== source); }
function copyDestinationButton(type, action) {
    const label = `复制至${LABEL[type]}`;
    const node = button(label, action, 'fa-copy');
    node.classList.add('rgm-copy-choice'); node.append(element('span', label));
    return node;
}
function closeSingleCopyMenu() {
    if (!activeSingleCopyMenu) return;
    activeSingleCopyMenu.menu.hidden = true;
    activeSingleCopyMenu.menu.parentElement?.classList.remove('rgm-copy-open');
    activeSingleCopyMenu.trigger.hidden = false;
    activeSingleCopyMenu.trigger.setAttribute('aria-expanded', 'false');
    activeSingleCopyMenu = null;
}
function addSingleCopyButton(node, binding, id) {
    if (!node.querySelector('.regex_script_buttons') || node.querySelector('.rgm-copy-trigger')) return;
    const menu = element('div', undefined, 'rgm-single-copy-menu'); menu.hidden = true;
    menu.id = `rgm-copy-menu-${id}`; menu.setAttribute('role', 'group'); menu.setAttribute('aria-label', '复制目标');
    const trigger = button('复制：展开目标选项', () => {
        closeSingleCopyMenu();
        // Collapse the native More menu without changing its contents or handlers.
        const nativeToggle = node.querySelector('input[name="regex_expand"]');
        if (nativeToggle) nativeToggle.checked = false;
        menu.hidden = false; node.classList.add('rgm-copy-open'); trigger.hidden = true; trigger.setAttribute('aria-expanded', 'true');
        activeSingleCopyMenu = { menu, trigger }; menu.firstElementChild?.focus();
    }, 'fa-copy');
    trigger.classList.add('rgm-copy-trigger'); trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', menu.id);
    for (const type of otherTypes(binding.type)) {
        menu.append(copyDestinationButton(type, () => {
            closeSingleCopyMenu();
            return run(() => transfer(groupSelection(binding, new Set([id])), type, true));
        }));
    }
    // The copy control is a sibling of the original controls, never a child of More.
    node.append(trigger, menu);
}

const nativeSortStates = new Map();
function sorting(list, enabled) {
    if (!$(list).hasClass('ui-sortable')) return;
    try {
        const instance = $(list).sortable('instance');
        if (!instance) return;
        if (!nativeSortStates.has(list) || nativeSortStates.get(list).instance !== instance)
            nativeSortStates.set(list, { instance, disabled: !!instance.options.disabled });
        const disabled = !enabled || nativeSortStates.get(list).disabled;
        if (Boolean(instance.options.disabled) !== disabled) {
            $(list).sortable(enabled ? 'option' : 'disable', ...(enabled ? ['disabled', disabled] : []));
        }
    } catch { /* The host may have recreated its sortable. */ }
}
function restoreNativeSorting() {
    for (const [list, snapshot] of nativeSortStates) {
        try { if ($(list).sortable('instance') === snapshot.instance) $(list).sortable('option', 'disabled', snapshot.disabled); } catch {}
    }
    nativeSortStates.clear();
}

function setGroupSelection(nodes, checked) {
    const checkboxes = nodes.map(node => node.querySelector('.regex_bulk_checkbox')).filter(Boolean);
    const changed = checkboxes.filter(checkbox => checkbox.checked !== checked);
    // Update all checkboxes before any native handler can recompute the group state.
    for (const checkbox of checkboxes) checkbox.checked = checked;
    for (const checkbox of changed) checkbox.dispatchEvent(new Event('change', { bubbles: true }));
}

function bindGroupSelection(check, nodes) {
    const apply = () => {
        const checked = check.checked;
        setGroupSelection(nodes, checked);
        rememberSelection(); updateSelectionUI();
    };
    // Apply during click, before an outer click listener can reset the group control
    // from the still-unchanged child checkboxes while waiting for change.
    check.addEventListener('click', event => { event.stopPropagation(); apply(); });
    check.addEventListener('change', apply);
}

function groupHeader(group, binding, nodes) {
    const ids = new Set(group.rows.map(row => row.id)), section = element('section', undefined, 'rgm-group');
    const header = element('div', undefined, 'rgm-header'), content = element('div', undefined, 'rgm-content');
    const searching = !!searchQuery.trim(), expansionKey = JSON.stringify([binding.key, group.key]);
    const meta = scopeData(binding), check = element('input', undefined, 'rgm-group-select'); check.type = 'checkbox'; check.setAttribute('aria-label', `选择${group.label}整组`);
    check.disabled = !nodes.length;
    bindGroupSelection(check, nodes);
    const title = button(`展开或折叠：${group.label}`, () => {
        const expanded = content.hidden; content.hidden = !expanded;
        title.setAttribute('aria-expanded', String(expanded));
        if (searching) searchExpanded.set(expansionKey, expanded);
        else { meta.expanded[group.key] = expanded; saveConfig(); }
    }, 'fa-chevron-right'); title.classList.add('rgm-title');
    title.querySelector('i').classList.add('rgm-chevron');
    const enabled = group.rows.filter(row => !row.disabled).length;
    const stats = element('small', `${enabled} / ${group.rows.length}`, 'rgm-group-count');
    stats.title = `当前显示 ${group.rows.length} 条，已开启 ${enabled}${searching ? `；原分组总数 ${group.totalCount}` : ''}`;
    title.append(element('span', group.label), stats);
    content.hidden = !(searching ? searchExpanded.get(expansionKey) ?? true : meta.expanded[group.key] ?? group.key === 'ungrouped'); title.setAttribute('aria-expanded', String(!content.hidden));
    const anyOn = enabled > 0;
    const rememberedCount = group.rows.filter(row => meta.toggleMemory[group.key]?.enabledIds?.includes(row.id)).length;
    const toggleHint = anyOn ? '点击关闭分组并记住当前开启项'
        : rememberedCount ? `点击恢复此前开启的 ${rememberedCount} 条` : '暂无关闭记录，请先单独开启需要的正则';
    const toggle = button(`${group.label}：${enabled}/${group.rows.length} 开启；${toggleHint}`,
        () => run(() => toggleGroup(binding, group.key, searching ? ids : null)), anyOn ? 'fa-toggle-on' : 'fa-toggle-off');
    toggle.classList.add('rgm-toggle'); toggle.disabled = !group.rows.length;
    toggle.setAttribute('aria-pressed', anyOn && enabled < group.rows.length ? 'mixed' : String(anyOn));
    toggle.querySelector('i').classList.add(anyOn ? 'regex-toggle-on' : 'regex-toggle-off');
    const moreLine = element('div', undefined, 'rgm-menu-line'); moreLine.hidden = true;
    const copyLine = element('div', undefined, 'rgm-menu-line'); copyLine.hidden = true;
    const more = button('更多', () => { moreLine.hidden = !moreLine.hidden; copyLine.hidden = true; more.setAttribute('aria-expanded', String(!moreLine.hidden)); }, 'fa-ellipsis'); more.setAttribute('aria-expanded', 'false');
    const copy = button('复制', () => { copyLine.hidden = !copyLine.hidden; moreLine.hidden = true; copy.setAttribute('aria-expanded', String(!copyLine.hidden)); }, 'fa-copy'); copy.setAttribute('aria-expanded', 'false');
    for (const type of otherTypes(binding.type)) {
        moreLine.append(button(`移至${LABEL[type]}`, () => run(() => transfer(groupSelection(binding, ids), type, false)), targetIcon(type)));
        copyLine.append(copyDestinationButton(type, () => run(() => transfer(groupSelection(binding, ids), type, true))));
    }
    moreLine.append(button('导出', () => exportRows(groupSelection(binding, ids).map(item => item.script), group.label), 'fa-file-export'));
    const editLine = element('div', undefined, 'rgm-edit-line'); editLine.hidden = true;
    const nameInput = element('input', undefined, 'text_pole'); nameInput.value = group.label; nameInput.setAttribute('aria-label', '修改分组名称');
    const saveName = button('保存组名', () => run(async () => {
        const prefix = groupPrefix(nameInput.value), oldPrefixList = [...meta.prefixes];
        if (ids.size) await changeNames(groupSelection(binding, ids), prefix, true);
        const currentMeta = scopeData(binding);
        const remainingOldGroup = buildRegexGroups(rowsFor(binding), currentMeta.prefixes).some(item => item.key === group.key && item.rows.length);
        currentMeta.prefixes = remainingOldGroup ? oldPrefixList : oldPrefixList.filter(token => splitRegexName(token, oldPrefixList).key !== group.key);
        if (!currentMeta.prefixes.includes(prefix)) currentMeta.prefixes.push(prefix);
        const nextKey = splitRegexName(prefix, [prefix]).key;
        if (nextKey !== group.key && !remainingOldGroup) delete currentMeta.expanded[group.key];
        if (!searching) currentMeta.expanded[nextKey] = !content.hidden;
        return { changed: !!ids.size, message: '分组已改名，组内的实际正则名称已同步更新。' };
    }), 'fa-check');
    editLine.append(nameInput, saveName, button('取消', () => editLine.hidden = true, 'fa-xmark'));
    const edit = button('编辑', () => { editLine.hidden = !editLine.hidden; if (!editLine.hidden) nameInput.focus(); }, 'fa-pen');
    const remove = button('删除', () => run(() => deleteGroup(binding, ids, group.key)), 'fa-trash');
    remove.title = `删除${searching ? '搜索结果中' : ''}本组 ${group.rows.length} 条正则；可撤销`; remove.setAttribute('aria-label', remove.title);
    if (bulkEditing()) header.append(check);
    header.append(title, toggle, more, edit, remove, copy);
    for (const node of nodes) content.append(node);
    if (!nodes.length) content.append(element('div', '空分组：勾选规则后，用上方「放入分组」加入。', 'rgm-empty'));
    section.append(header, moreLine, copyLine, editLine, content); groupsOnScreen.push({ nodes, check, header });
    return section;
}

// Called by index.js immediately after its native renderer finishes.
function enhanceRegexManager({ reload }) {
    refreshNative = reload;
    for (const [list, snapshot] of nativeSortStates) if (!list.isConnected) {
        try { if ($(list).sortable('instance') === snapshot.instance) $(list).sortable('option', 'disabled', snapshot.disabled); } catch {}
        nativeSortStates.delete(list);
    }
    ensureHelperStyle();
    mountToolbar(); groupsOnScreen = [];
    const searching = !!searchQuery.trim(); let matchedTotal = 0, sourceTotal = 0;
    document.getElementById('regex_container')?.classList.toggle('rgm-search-active', searching);
    for (const type of TYPES) {
        const list = document.getElementById(LIST[type]); if (!list) continue;
        let binding; try { binding = target(type); } catch { continue; }
        const rows = rowsFor(binding), nodes = [...list.querySelectorAll('.regex-script-label')], byId = new Map(nodes.map(node => [node.id, node]));
        if (rows.some(row => !byId.has(row.id))) continue;
        const results = searchRegexGroups(rows, scopeData(binding).prefixes, searchQuery);
        matchedTotal += results.matchedCount; sourceTotal += results.totalCount;
        const matchedIds = new Set(results.groups.flatMap(group => group.rows.map(row => row.id)));
        for (const node of nodes) {
            node.classList.add('rgm-row');
            const excluded = searching && !matchedIds.has(node.id);
            node.classList.toggle('rgm-search-excluded', excluded);
            const key = selectionKey(binding, node.id);
            if (excluded) selected.delete(key);
            const checkbox = node.querySelector('.regex_bulk_checkbox');
            if (checkbox) checkbox.checked = !excluded && selected.has(key);
            addSingleCopyButton(node, binding, node.id);
        }
        sorting(list, !config().grouped && !searching);
        if (config().grouped || searching) {
            const fragment = document.createDocumentFragment();
            for (const group of results.groups) fragment.append(groupHeader(group, binding, group.rows.map(row => byId.get(row.id))));
            if (searching) {
                if (!results.matchedCount && rows.length) fragment.append(element('div', '无匹配正则', 'rgm-search-empty'));
                const cache = element('div', undefined, 'rgm-search-cache'); cache.hidden = true;
                for (const node of nodes) if (!matchedIds.has(node.id)) cache.append(node);
                if (cache.childNodes.length) fragment.append(cache);
            }
            list.replaceChildren(fragment);
        }
    }
    if (searchSummary) searchSummary.textContent = searching ? (matchedTotal ? `${matchedTotal} / ${sourceTotal}` : '无匹配正则') : '';
    const view = document.getElementById('rgm_view');
    if (view) {
        view.title = config().grouped ? '切换平铺' : '切换分组'; view.setAttribute('aria-label', view.title);
        view.querySelector('i').className = `fa-solid ${config().grouped ? 'fa-list' : 'fa-layer-group'}`;
    }
    compactBulkButtons();
    updateGroupOptions(); updateSelectionUI();
}


    let observer, renderTimer;
    function flattenNativeLists(cleanup = false) {
        for (const type of TYPES) {
            const list = document.getElementById(LIST[type]); if (!list) continue;
            const currentRows = getScriptsByType(type);
            if (!cleanup && isNativeRegexListAlreadyFlat(list, currentRows)) continue;
            const nodes = [...list.querySelectorAll('.regex-script-label')];
            const byId = new Map(nodes.map(node => [node.id, node]));
            if (!cleanup && (nodes.length !== currentRows.length || currentRows.some(row => !byId.has(row.id)))) continue;
            const fragment = document.createDocumentFragment();
            for (const row of currentRows) {
                const node = byId.get(row.id); if (!node) continue;
                fragment.append(node); byId.delete(row.id);
            }
            for (const node of byId.values()) fragment.append(node);
            if (cleanup) {
                for (const node of fragment.querySelectorAll('.regex-script-label')) {
                    node.querySelectorAll('.rgm-button, .rgm-single-copy-menu').forEach(button => button.remove());
                    node.classList.remove('rgm-row', 'rgm-search-excluded', 'rgm-copy-open');
                }
            }
            list.replaceChildren(fragment);
            if (cleanup) sorting(list, true);
        }
    }
    let observedRoot = null;
    function watch() {
        if (runtime.disposed) return;
        const regexRoot = document.getElementById('regex_container');
        const holder = document.getElementById('rm_extensions_block')
            || document.getElementById('extensions_settings')
            || document.getElementById('top-settings-holder');
        const root = (holder && (!regexRoot || holder.contains(regexRoot))) ? holder : document.body;
        observedRoot = root;
        if (root) observer.observe(root, { childList: true, subtree: true });
    }
    function renderExisting() {
        if (runtime.disposed || busy || !document.getElementById('regex_container')) return;
        observer?.disconnect();
        try {
            flattenNativeLists();
            enhanceRegexManager({ reload: refreshFromNative });
            startup.finishStatus();
        } catch (error) { startup.setStatus(`正则管理启动失败：${error.message}`, true); say(error.message, true); }
        finally { if (observer) watch(); }
    }
    async function refreshFromNative(changed) {
        if (runtime.disposed) return;
        if (changed) {
            if (getCurrentChatId()) await reloadCurrentChat();
            else {
                const event = tavern.event_types?.CHAT_CHANGED;
                if (event) await tavern.eventSource.emit(event, getCurrentChatId());
            }
        } else {
            // A grouping-only operation does not need a chat reload.
            observer.disconnect();
            try { flattenNativeLists(); enhanceRegexManager({ reload: refreshFromNative }); }
            finally { watch(); }
        }
    }
    observer = new HOST.MutationObserver(records => {
        if (runtime.disposed || busy) return;
        if (observedRoot && !observedRoot.isConnected) {
            observer.disconnect();
            watch();
        }
        const relevant = records.some(isRegexGroupingMutation);
        if (relevant) {
            HOST.clearTimeout(renderTimer);
            renderTimer = HOST.setTimeout(renderExisting, 100);
        }
    });
    runtime.cleanup = () => {
        if (runtime.disposed) return;
        runtime.disposed = true; startup.cleanup(); observer.disconnect();
        signal?.removeEventListener('abort', abort);
        HOST.clearTimeout(renderTimer);
        clearRootEvents();
        try { flattenNativeLists(true); } catch { /* The page may already be gone. */ }
        restoreNativeSorting();
        cleanupManagerChrome(); toolbar?.remove(); document.getElementById('rgm_helper_styles')?.remove();
        const root = document.getElementById('regex_container'); root?.removeAttribute('data-rgm-busy');
        if (HOST[SLOT] === runtime) delete HOST[SLOT];
    };
    startup.setStatus('正则管理：已加载，等待原生正则页面…');
    renderExisting(); watch();
    return abort;
    } catch (error) {
        runtime.cleanup();
        throw error;
    }
}
