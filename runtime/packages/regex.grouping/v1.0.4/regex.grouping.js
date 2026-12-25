var TLEPackages;
(TLEPackages ||= {}).regexGrouping = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // runtime/features/regex-grouping/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/regex-grouping/index.js
  async function loadRegexNativeModules(load, parallel = false) {
    const tavern = await load("/script.js");
    let extensions, groupModule, utils, presets;
    if (parallel) {
      [extensions, groupModule] = await Promise.all([
        load("/scripts/extensions.js"),
        load("/scripts/group-chats.js")
      ]);
      [utils, presets] = await Promise.all([
        load("/scripts/utils.js"),
        load("/scripts/preset-manager.js")
      ]);
    } else {
      extensions = await load("/scripts/extensions.js");
      groupModule = await load("/scripts/group-chats.js");
      utils = await load("/scripts/utils.js");
      presets = await load("/scripts/preset-manager.js");
    }
    const engine = await load("/scripts/extensions/regex/engine.js");
    return { tavern, extensions, groupModule, utils, presets, engine };
  }
  function isNativeRegexListAlreadyFlat(list, rows) {
    if (list.childNodes.length !== rows.length) return false;
    return rows.every((row, index) => {
      const node = list.childNodes[index];
      return node?.nodeType === 1 && node.id === row.id && node.classList.contains("regex-script-label");
    });
  }
  function isRegexGroupingMutation(record) {
    const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
    if (!target) return false;
    if (target.closest?.("#chat, #chat-container, #chat-messages, .mes, #completion_prompt_manager_list, #bg1, #form_sheld")) return false;
    if (target.closest?.(".rgm-toolbar, .rgm-bulk-tools, .rgm-bulk-panels, .rgm-feedback, .rgm-search-bar, .rgm-startup-status, .rgm-header, .rgm-menu-line, .rgm-edit-line, .rgm-single-copy-menu, .rgm-button")) return false;
    const nativeStructure = "#regex_container, #saved_regex_scripts, #saved_preset_scripts, #saved_scoped_scripts";
    if (target.closest?.("#saved_regex_scripts, #saved_preset_scripts, #saved_scoped_scripts")) return true;
    const hasMatch = (nodes, selector) => {
      if (!nodes) return false;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (node?.nodeType === 1 && (node.matches?.(selector) || node.querySelector?.(selector))) return true;
      }
      return false;
    };
    if (hasMatch(record.addedNodes, nativeStructure) || hasMatch(record.removedNodes, nativeStructure)) return true;
    if (target.closest?.("#regex_container .regex_bulk_operations")) return true;
    const shell = '.regex_bulk_operations, .inline-drawer-header, label[for="regex_bulk_edit"], #open_regex_editor';
    return !!target.closest?.("#regex_container") && (hasMatch(record.addedNodes, shell) || hasMatch(record.removedNodes, shell));
  }
  async function startRegexGrouping(HOST, signal) {
    "use strict";
    function nativeModuleUrl(host, path) {
      return new URL(path, host.document.baseURI || host.location.href).href;
    }
    function createHelperStartup(host, { timeoutMs = 8e3, retryDelayMs = 500, attempts = 3 } = {}) {
      const doc = host.document, pending = /* @__PURE__ */ new Set();
      let disposed = false, status = "", failed = false, notice, watcher, sequence = 0;
      const session = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
      function showStatus() {
        if (disposed || !status) return;
        const root = doc.getElementById("regex_container");
        if (!root) return;
        if (!notice?.isConnected) {
          notice = doc.createElement("div");
          notice.className = "rgm-startup-status";
          notice.setAttribute("role", "status");
          notice.setAttribute("aria-live", "polite");
          notice.style.cssText = "color:var(--SmartThemeBodyColor);border:1px solid var(--SmartThemeBorderColor);padding:6px;margin:5px 0;overflow-wrap:anywhere;";
          root.prepend(notice);
        }
        if (notice.textContent !== status) notice.textContent = status;
        notice.dataset.error = String(failed);
      }
      function setStatus(text, error = false) {
        if (disposed) return;
        status = text;
        failed = error;
        showStatus();
        if (!watcher && host.MutationObserver && doc.documentElement) {
          watcher = new host.MutationObserver(showStatus);
          watcher.observe(doc.documentElement, { childList: true, subtree: true });
        }
      }
      function finishStatus() {
        status = "";
        watcher?.disconnect();
        watcher = null;
        notice?.remove();
        notice = null;
      }
      function checkActive() {
        if (disposed) throw new Error("\u6B63\u5219\u7BA1\u7406\u811A\u672C\u5DF2\u505C\u7528\u3002");
      }
      function deferred(start, label) {
        return new Promise((resolve, reject) => {
          let settled = false, teardown = () => {
          };
          const finish = (error, value) => {
            if (settled) return;
            settled = true;
            host.clearTimeout(timer);
            pending.delete(cancel);
            teardown();
            error ? reject(error) : resolve(value);
          };
          const cancel = () => finish(new Error("\u6B63\u5219\u7BA1\u7406\u811A\u672C\u5DF2\u505C\u7528\u3002"));
          const timer = host.setTimeout(() => finish(new Error(`${label}\u8D85\u65F6\u3002`)), timeoutMs);
          pending.add(cancel);
          try {
            teardown = start((value) => finish(null, value), (error) => finish(error instanceof Error ? error : new Error(String(error?.message || error)))) || teardown;
            if (settled) teardown();
          } catch (error) {
            finish(error);
          }
        });
      }
      function importThroughModuleTag(url) {
        return deferred((resolve, reject) => {
          const key = `__rgm_native_import_${session}_${++sequence}`;
          const script = doc.createElement("script");
          script.type = "module";
          const nonce = doc.querySelector("script[nonce]")?.nonce;
          if (nonce) script.nonce = nonce;
          host[key] = { resolve, reject };
          script.textContent = `const bridge=window[${JSON.stringify(key)}];if(bridge)import(${JSON.stringify(url)}).then(bridge.resolve,bridge.reject);`;
          script.addEventListener("error", () => reject(new Error("\u5BBF\u4E3B\u6A21\u5757\u52A0\u8F7D\u5668\u672A\u6267\u884C\u3002")), { once: true });
          (doc.head || doc.documentElement).append(script);
          return () => {
            script.remove();
            delete host[key];
          };
        }, "\u5BBF\u4E3B\u6A21\u5757\u52A0\u8F7D");
      }
      function importThroughEval(url) {
        return deferred((resolve, reject) => {
          Promise.resolve(host.eval(`import(${JSON.stringify(url)})`)).then(resolve, reject);
        }, "\u5BBF\u4E3B\u6A21\u5757\u5BFC\u5165");
      }
      function delay() {
        return new Promise((resolve, reject) => {
          const cancel = () => {
            host.clearTimeout(timer);
            pending.delete(cancel);
            reject(new Error("\u6B63\u5219\u7BA1\u7406\u811A\u672C\u5DF2\u505C\u7528\u3002"));
          };
          const timer = host.setTimeout(() => {
            pending.delete(cancel);
            resolve();
          }, retryDelayMs);
          pending.add(cancel);
        });
      }
      async function importModule(path) {
        const url = nativeModuleUrl(host, path);
        let lastError;
        for (let attempt = 0; attempt < attempts; attempt++) {
          checkActive();
          setStatus(`\u6B63\u5219\u7BA1\u7406\uFF1A\u6B63\u5728\u52A0\u8F7D${path}${attempt ? `\uFF08\u91CD\u8BD5 ${attempt}\uFF09` : ""}\u2026`);
          try {
            if (host.__TAURI_RUNNING__ || host.__TAURITAVERN__) {
              try {
                return await importThroughModuleTag(url);
              } catch (error) {
                checkActive();
                lastError = error;
                return await importThroughEval(url);
              }
            }
            try {
              return await importThroughEval(url);
            } catch (error) {
              checkActive();
              lastError = error;
              return await importThroughModuleTag(url);
            }
          } catch (error) {
            lastError = error;
            checkActive();
            if (attempt + 1 < attempts) await delay();
          }
        }
        throw new Error(`${path}\uFF1A${lastError?.message || lastError}`);
      }
      async function ready() {
        checkActive();
        setStatus("\u6B63\u5219\u7BA1\u7406\uFF1A\u6B63\u5728\u7B49\u5F85\u9152\u9986\u542F\u52A8\u2026");
        const signal2 = host.__TAURITAVERN__?.ready || host.__TAURITAVERN_MAIN_READY__;
        if (signal2?.then) await deferred((resolve, reject) => {
          Promise.resolve(signal2).then(resolve, reject);
        }, "TT \u5BBF\u4E3B\u542F\u52A8");
        if (!doc.head || !doc.body) {
          await deferred((resolve) => {
            const handler = () => resolve();
            doc.addEventListener("DOMContentLoaded", handler, { once: true });
            return () => doc.removeEventListener("DOMContentLoaded", handler);
          }, "\u9152\u9986\u9875\u9762\u542F\u52A8");
        }
        checkActive();
      }
      return {
        ready,
        importModule,
        setStatus,
        finishStatus,
        cleanup() {
          disposed = true;
          for (const cancel of [...pending]) cancel();
          finishStatus();
        }
      };
    }
    function cloneRegexData(value, host) {
      if (typeof host.structuredClone === "function") return host.structuredClone(value);
      const seen = /* @__PURE__ */ new Map();
      function clone(item) {
        if (!item || typeof item !== "object") return item;
        if (seen.has(item)) return seen.get(item);
        const result = Array.isArray(item) ? [] : {};
        seen.set(item, result);
        for (const key of Object.keys(item)) Object.defineProperty(result, key, { value: clone(item[key]), enumerable: true, writable: true, configurable: true });
        return result;
      }
      return clone(value);
    }
    const document = HOST.document;
    const SLOT = "__nativeRegexDataManagerHelperV2";
    if (signal?.aborted) throw new Error("\u6B63\u5219\u5206\u7EC4\u5DF2\u505C\u7528\u3002");
    if (HOST[SLOT] || document.getElementById("rgm_helper_styles")) throw new Error("\u8BF7\u5148\u5728\u9152\u9986\u52A9\u624B\u4E2D\u505C\u7528\u539F\u300C\u6B63\u5219\u7BA1\u7406\u300D\u811A\u672C\uFF0C\u518D\u542F\u7528 TLE \u6B63\u5219\u5206\u7EC4\u3002");
    const startup = createHelperStartup(HOST);
    const runtime = { disposed: false, cleanup: () => {
      runtime.disposed = true;
      startup.cleanup();
      signal?.removeEventListener("abort", abort);
      if (HOST[SLOT] === runtime) delete HOST[SLOT];
    } };
    HOST[SLOT] = runtime;
    const abort = () => runtime.cleanup();
    signal?.addEventListener("abort", abort, { once: true });
    const moduleFromHost = startup.importModule;
    let tavern, extensions, groupModule, utils, presets, engine;
    try {
      let clearRootEvents = function() {
        for (const { node, event, handler, options: options2 } of rootEvents.splice(0)) node.removeEventListener(event, handler, options2);
      }, listen = function(node, event, handler, options2) {
        node.addEventListener(event, handler, options2);
        rootEvents.push({ node, event, handler, options: options2 });
      }, ensureHelperStyle = function() {
        if (document.getElementById("rgm_helper_styles")) return;
        const style = document.createElement("style");
        style.id = "rgm_helper_styles";
        style.textContent = HELPER_CSS;
        document.head.append(style);
      }, splitRegexName = function(value, registered = []) {
        const name = String(value ?? "");
        const match = name.match(/^(?:【([^】]+)】|\[([^\]]+)\])(?:\s*[-_—–]\s*)?|^(.+?)(\s*[-_—–]\s*)/);
        let token = match?.[0];
        let label = match ? (match[1] ?? match[2] ?? match[3]).trim() : null;
        const custom = registered.filter((p) => p && name.startsWith(p)).sort((a, b) => b.length - a.length)[0];
        if (custom && (!token || custom.length > token.length)) {
          token = custom;
          label = custom.replace(/^(?:【|\[)|(?:】|\])$/g, "").replace(/\s*[-_—–]\s*$/, "").trim() || custom;
        }
        return token ? { token, label, body: name.slice(token.length), key: `group:${label}` } : { token: "", label: "\u672A\u5206\u7EC4", body: name, key: "ungrouped" };
      }, groupPrefix = function(value) {
        const input = String(value ?? "").trim();
        if (!input) throw new Error("\u8BF7\u586B\u5199\u5206\u7EC4\u540D\u79F0\u3002");
        const parsed = splitRegexName(input);
        return parsed.token && !parsed.body.trim() ? input : `\u3010${input}\u3011`;
      }, buildRegexGroups = function(rows, registered = []) {
        const groups = /* @__PURE__ */ new Map();
        for (const token of registered) {
          const info = splitRegexName(token, registered);
          groups.set(info.key, { ...info, rows: [] });
        }
        for (const row of rows) {
          const info = splitRegexName(row.scriptName, registered);
          if (!groups.has(info.key)) groups.set(info.key, { ...info, rows: [] });
          groups.get(info.key).rows.push(row);
        }
        return [...groups.values()].sort((a, b) => a.key === "ungrouped" ? 1 : b.key === "ungrouped" ? -1 : 0);
      }, regexMatchesSearch = function(row, query) {
        const keyword = String(query ?? "").trim().toLocaleLowerCase();
        if (!keyword) return true;
        return [row.scriptName, row.findRegex, row.replaceString, ...Array.isArray(row.trimStrings) ? row.trimStrings : []].some((value) => typeof value === "string" && value.toLocaleLowerCase().includes(keyword));
      }, searchRegexGroups = function(rows, registered = [], query = "") {
        const active = !!String(query ?? "").trim();
        const groups = buildRegexGroups(rows, registered).map((group) => ({
          ...group,
          totalCount: group.rows.length,
          rows: active ? group.rows.filter((row) => regexMatchesSearch(row, query)) : group.rows
        })).filter((group) => !active || group.rows.length);
        return { groups, active, totalCount: rows.length, matchedCount: groups.reduce((sum, group) => sum + group.rows.length, 0) };
      }, canonical = function(value) {
        if (Array.isArray(value)) return value.map(canonical);
        if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
        return value;
      }, depthValue = function(value) {
        if (value === void 0 || value === null || typeof value === "number" && Number.isNaN(value)) return null;
        return typeof value === "string" && Number.isFinite(Number(value)) ? Number(value) : value;
      }, validForDeduplication = function(row) {
        return row && typeof row === "object" && typeof row.findRegex === "string" && typeof row.replaceString === "string" && Array.isArray(row.placement) && row.placement.every((value) => typeof value === "number" && Number.isFinite(value)) && Array.isArray(row.trimStrings) && row.trimStrings.every((value) => typeof value === "string");
      }, regexFingerprint = function(row) {
        const { id, scriptName, ...data } = row;
        const normalized = {
          ...data,
          findRegex: row.findRegex ?? "",
          replaceString: row.replaceString ?? "",
          trimStrings: row.trimStrings ?? [],
          placement: [...new Set(row.placement ?? [])].sort((a, b) => a - b),
          disabled: !!row.disabled,
          markdownOnly: !!row.markdownOnly,
          promptOnly: !!row.promptOnly,
          runOnEdit: !!row.runOnEdit,
          substituteRegex: Number.isFinite(Number(row.substituteRegex ?? 0)) ? Number(row.substituteRegex ?? 0) : row.substituteRegex,
          minDepth: depthValue(row.minDepth),
          maxDepth: depthValue(row.maxDepth)
        };
        return JSON.stringify(canonical(normalized));
      }, deduplicateRegexes = function(rows, resumeEnabledIds = /* @__PURE__ */ new Set()) {
        const seen = /* @__PURE__ */ new Set(), kept = [], removed = [];
        let skipped = 0;
        rows.forEach((row, index) => {
          if (!validForDeduplication(row)) {
            kept.push(row);
            skipped++;
            return;
          }
          const key = regexFingerprint(row) + (resumeEnabledIds.has(row.id) ? ":resume-enabled" : ":resume-disabled");
          if (seen.has(key)) removed.push({ index, script: structuredClone(row) });
          else {
            seen.add(key);
            kept.push(row);
          }
        });
        return { kept, removed, skipped };
      }, sameStoredRegexes = function(actual, expected) {
        return Array.isArray(actual) && JSON.stringify(canonical(actual)) === JSON.stringify(canonical(expected));
      }, renameRegexGroup = function(rows, ids, prefix, registered) {
        return rows.map((row) => ids.has(row.id) ? { ...row, scriptName: prefix + splitRegexName(row.scriptName, registered).body } : row);
      }, appendRegexCopies = function(targetRows, sources, uuid, sameScope = false) {
        const names = new Set(targetRows.map((row) => row.scriptName));
        const ids = new Set(targetRows.map((row) => row.id));
        const copies = sources.map((source) => {
          const copy = structuredClone(source);
          do {
            copy.id = uuid();
          } while (ids.has(copy.id));
          ids.add(copy.id);
          if (sameScope) {
            let name = `${source.scriptName}\uFF08\u526F\u672C\uFF09`, index = 2;
            while (names.has(name)) name = `${source.scriptName}\uFF08\u526F\u672C ${index++}\uFF09`;
            copy.scriptName = name;
            names.add(name);
          }
          return copy;
        });
        return [...targetRows, ...copies];
      }, config = function() {
        const value = extensions.extension_settings.regex_group_manager;
        if (!value || value.version !== 1) extensions.extension_settings.regex_group_manager = { version: 1, grouped: true, scopes: {}, undo: null };
        const result = extensions.extension_settings.regex_group_manager;
        result.scopes ||= {};
        return result;
      }, target = function(type) {
        if (!TYPES.includes(type)) throw new Error("\u6B63\u5219\u4F5C\u7528\u57DF\u65E0\u6548\u3002");
        if (type === SCRIPT_TYPES.GLOBAL) return { type, key: "global" };
        if (type === SCRIPT_TYPES.SCOPED) {
          if (groupModule.selected_group || !tavern.characters[tavern.this_chid]) throw new Error("\u8BF7\u5148\u6253\u5F00\u8981\u4F7F\u7528\u7684\u89D2\u8272\u5361\uFF1B\u7FA4\u804A\u4E2D\u4E0D\u80FD\u64CD\u4F5C\u5C40\u90E8\u6B63\u5219\u3002");
          return { type, key: `character:${tavern.characters[tavern.this_chid].avatar}` };
        }
        const manager = getPresetManager(), name = getCurrentPresetName(), api = getCurrentPresetAPI();
        if (!manager || !name || !api) throw new Error("\u8BF7\u5148\u9009\u62E9\u8981\u4F7F\u7528\u7684\u9884\u8BBE\u3002");
        return { type, key: `preset:${api}:${name}` };
      }, scopeData = function(binding) {
        const scopes = config().scopes;
        if (!Object.prototype.hasOwnProperty.call(scopes, binding.key)) scopes[binding.key] = { prefixes: [], expanded: {} };
        const data = scopes[binding.key];
        data.prefixes ||= [];
        data.expanded ||= {};
        data.toggleMemory ||= {};
        return data;
      }, rowsFor = function(binding) {
        if (target(binding.type).key !== binding.key) throw new Error("\u89D2\u8272\u5361\u6216\u9884\u8BBE\u5DF2\u7ECF\u5207\u6362\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002");
        return getScriptsByType(binding.type);
      }, selectionKey = function(binding, id) {
        return JSON.stringify([binding.key, id]);
      }, say = function(text, error = false, { feedback = false, notify = false } = {}) {
        if (runtime.disposed) return;
        if (message) {
          message.textContent = text;
          message.dataset.error = String(error);
          message.hidden = false;
        }
        if (toolsButton) toolsButton.title = `\u5206\u7EC4\u5DE5\u5177 \xB7 ${text}`;
        if (feedback) {
          const root = document.getElementById("regex_container");
          if (root && !feedbackMessage?.isConnected) {
            feedbackMessage = element("div", void 0, "rgm-feedback");
            feedbackMessage.id = "rgm_feedback";
            feedbackMessage.setAttribute("role", "status");
            feedbackMessage.setAttribute("aria-live", "polite");
            const operations = root.querySelector(".regex_bulk_operations");
            if (operations) operations.after(feedbackMessage);
            else root.append(feedbackMessage);
          }
          if (feedbackMessage) {
            feedbackMessage.textContent = text;
            feedbackMessage.dataset.error = String(error);
            feedbackMessage.hidden = false;
          }
        }
        if (notify) {
          const host = HOST;
          host?.toastr?.[error ? "error" : "success"]?.(text, "\u6B63\u5219\u7BA1\u7406", { timeOut: 7e3, escapeHtml: true });
        }
        if (error && toolbar && !feedback) {
          toolbar.hidden = false;
          toolsButton?.setAttribute("aria-expanded", "true");
          panelState.tools = true;
        }
      }, element = function(tag, text, className) {
        const node = document.createElement(tag);
        if (text !== void 0) node.textContent = text;
        if (className) node.className = className;
        return node;
      }, button = function(label, action, icon) {
        const node = element("button", void 0, "menu_button rgm-button");
        node.type = "button";
        node.title = label;
        node.setAttribute("aria-label", label);
        const glyph = element("i");
        glyph.className = `fa-solid ${icon || "fa-wrench"}`;
        glyph.setAttribute("aria-hidden", "true");
        node.append(glyph);
        node.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!busy && !runtime.disposed) Promise.resolve().then(action).catch((error) => say(error.message, true));
        });
        return node;
      }, options = function(node, values) {
        for (const [value, label] of values) {
          const option = element("option", label);
          option.value = String(value);
          node.append(option);
        }
      }, rememberSelection = function() {
        for (const type of TYPES) {
          let binding;
          try {
            binding = target(type);
          } catch {
            continue;
          }
          const list = document.getElementById(LIST[type]);
          for (const row of list?.querySelectorAll(".regex-script-label") || []) {
            const key = selectionKey(binding, row.id);
            const checkbox = row.querySelector(".regex_bulk_checkbox");
            if (searchQuery.trim() && row.classList.contains("rgm-search-excluded")) {
              if (checkbox) checkbox.checked = false;
              selected.delete(key);
            } else checkbox?.checked ? selected.add(key) : selected.delete(key);
          }
        }
      }, chosen = function() {
        rememberSelection();
        const results = [];
        for (const type of TYPES) {
          let binding;
          try {
            binding = target(type);
          } catch {
            continue;
          }
          for (const row of rowsFor(binding)) if (regexMatchesSearch(row, searchQuery) && selected.has(selectionKey(binding, row.id))) results.push({ binding, script: row });
        }
        if (!results.length) throw new Error("\u8BF7\u5148\u52FE\u9009\u89C4\u5219\uFF0C\u6216\u52FE\u9009\u6574\u4E2A\u5206\u7EC4\u3002");
        return results;
      }, groupSelection = function(binding, ids) {
        const rows = rowsFor(binding).filter((row) => ids.has(row.id));
        if (!rows.length) throw new Error("\u8FD9\u4E2A\u5206\u7EC4\u6CA1\u6709\u6B63\u5219\u3002");
        return rows.map((script) => ({ binding, script }));
      }, saveConfig = function() {
        saveSettingsDebounced();
      }, regroupToggleMemory = function(meta, rows) {
        const remembered = new Set(Object.values(meta.toggleMemory).flatMap((state) => state.enabledIds || []));
        const next = {};
        for (const group of buildRegexGroups(rows, meta.prefixes)) {
          const enabledIds = group.rows.filter((row) => remembered.has(row.id)).map((row) => row.id);
          if (enabledIds.length) next[group.key] = { enabledIds };
        }
        meta.toggleMemory = next;
      }, exportRows = function(rows, name) {
        if (!rows.length) throw new Error("\u6CA1\u6709\u53EF\u5BFC\u51FA\u7684\u6B63\u5219\u3002");
        const safeName = String(name).replace(/[<>:"/\\|?*\x00-\x1f]/g, "_");
        download(JSON.stringify(rows, null, 2), `regex-${safeName}.json`, "application/json");
        say(`\u5DF2\u5BFC\u51FA ${rows.length} \u6761\u539F\u751F\u6B63\u5219\u3002`);
      }, bulkEditing = function() {
        return !!document.querySelector("#regex_container #regex_bulk_edit:checked");
      }, targetIcon = function(type) {
        return type === SCRIPT_TYPES.GLOBAL ? "fa-globe" : type === SCRIPT_TYPES.PRESET ? "fa-sliders" : "fa-address-card";
      }, snapshotNativeButton = function(node) {
        if (!nativeButtons.has(node)) nativeButtons.set(node, {
          title: node.getAttribute("title"),
          aria: node.getAttribute("aria-label"),
          background: node.style.background,
          labels: [],
          wrapped: [],
          icon: null,
          glyph: null
        });
        return nativeButtons.get(node);
      }, compactBulkButtons = function() {
        if (!bulkTools) return;
        for (const node of bulkTools.querySelectorAll(".menu_button, button")) {
          if (node.classList.contains("rgm-button")) continue;
          const snapshot = snapshotNativeButton(node);
          const text = node.textContent.trim();
          if (!node.title && text) node.title = text;
          if (!node.getAttribute("aria-label") && node.title) node.setAttribute("aria-label", node.title);
          node.classList.add("rgm-native-icon");
          for (const child of [...node.childNodes]) {
            if (child.nodeType === 3 && child.textContent.trim()) {
              const label = element("span", child.textContent, "rgm-native-label");
              child.replaceWith(label);
              snapshot.wrapped.push({ label, child });
            } else if (child.nodeType === 1 && (child.matches("small") || child.matches("span") && !child.querySelector("i") && !/\b(?:fa|fas|far|fa-solid|fa-regular|regex-toggle)/.test(child.className))) {
              if (!child.classList.contains("rgm-native-label")) {
                child.classList.add("rgm-native-label");
                snapshot.labels.push(child);
              }
            }
          }
          if (!node.matches(".fa-solid, .fa-regular, .fas, .far, .fa") && !node.querySelector(".fa-solid, .fa-regular, .fas, .far, .fa")) {
            snapshot.icon = element("i");
            snapshot.icon.className = "fa-solid fa-ellipsis";
            node.prepend(snapshot.icon);
          }
        }
      }, reuseBulkEntry = function(root, operations, kind, ids, words, label, action, icon) {
        const matches = [...root.querySelectorAll(".menu_button, button")].filter((node) => {
          if (node.closest(".rgm-toolbar, .rgm-bulk-panels") || node.classList.contains("rgm-button")) return false;
          if (kind === "copy" && !ids.includes(node.id) && /去重|dedup|remove.?duplicates?/i.test([node.title, node.textContent, node.id].join(" "))) return false;
          return ids.includes(node.id) || words.test([node.title, node.getAttribute("aria-label"), node.textContent, node.id].join(" ")) || kind === "copy" && !!node.querySelector(".fa-copy, .fa-clone");
        });
        const existing = matches.find((node) => node.closest(".regex_bulk_operations")) || matches[0];
        if (!existing) {
          const created = button(label, action, icon);
          created.dataset.rgmAction = kind;
          operations.append(created);
          return created;
        }
        const snapshot = snapshotNativeButton(existing);
        const glyph = existing.querySelector("i") || (existing.matches(".fa-solid, .fas, .fa") ? existing : null);
        if (glyph) {
          snapshot.glyph = { node: glyph, className: glyph.className };
          if (glyph === existing) {
            glyph.className = glyph.className.replace(/\bfa-[\w-]+\b/g, "").trim() + ` fa-solid ${icon}`;
          } else glyph.className = `fa-solid ${icon}`;
        } else {
          snapshot.icon = element("i");
          snapshot.icon.className = `fa-solid ${icon}`;
          existing.prepend(snapshot.icon);
        }
        relocatedEntries.push({ node: existing, parent: existing.parentNode, next: existing.nextSibling });
        existing.title = label;
        existing.setAttribute("aria-label", label);
        existing.style.background = "";
        existing.dataset.rgmAction = kind;
        existing.classList.add("rgm-reused-entry");
        operations.append(existing);
        actionClaims.set(existing, action);
        for (const duplicate of matches) if (duplicate !== existing) {
          duplicate.classList.add("rgm-suppressed-entry");
          suppressedEntries.push(duplicate);
        }
        return existing;
      }, syncBulkMode = function() {
        const root = document.getElementById("regex_container");
        if (!root) return;
        const enabled = bulkEditing();
        root.classList.toggle("rgm-bulk-edit", enabled);
        for (const { header, check } of groupsOnScreen) {
          if (enabled) {
            if (check.parentNode !== header) header.prepend(check);
          } else check.remove();
        }
        if (bulkTools) bulkTools.hidden = !enabled;
        if (bulkPanels) bulkPanels.hidden = !enabled;
        if (!enabled) for (const panel of root.querySelectorAll(".rgm-bulk-panel")) panel.hidden = true;
      }, mountSearch = function(root, header) {
        searchBar = element("section", void 0, "rgm-search-bar rgm-line");
        searchBar.id = "rgm_search";
        searchBar.hidden = !panelState.search;
        searchInput = element("input", void 0, "text_pole");
        searchInput.type = "search";
        searchInput.value = searchQuery;
        searchInput.placeholder = "\u641C\u7D22\u540D\u79F0\u3001\u67E5\u627E\u8868\u8FBE\u5F0F\u3001\u66FF\u6362\u5185\u5BB9\u2026";
        searchInput.setAttribute("aria-label", "\u641C\u7D22\u6B63\u5219");
        const update = () => applySearch(searchInput.value).catch((error) => say(error.message, true));
        searchInput.addEventListener("input", (event) => {
          if (!event.isComposing) void update();
        });
        searchInput.addEventListener("compositionend", update);
        searchInput.addEventListener("search", update);
        searchInput.addEventListener("keydown", (event) => {
          if (event.key === "Escape") {
            searchInput.value = "";
            void update();
            event.stopPropagation();
          }
        });
        const clear = button("\u6E05\u7A7A\u641C\u7D22\uFF0C\u6062\u590D\u5B8C\u6574\u5217\u8868", () => {
          searchInput.value = "";
          searchInput.focus();
          return applySearch("");
        }, "fa-xmark");
        searchSummary = element("small", "", "rgm-search-summary");
        searchSummary.setAttribute("role", "status");
        searchSummary.title = "\u641C\u7D22\u65F6\u5206\u7EC4\u6309\u94AE\u548C\u52FE\u9009\u4EC5\u5904\u7406\u5339\u914D\u9879\uFF1B\u53BB\u91CD\u4ECD\u68C0\u67E5\u5B8C\u6574\u4F5C\u7528\u57DF\u3002";
        searchBar.append(searchInput, clear, searchSummary);
        searchButton = button("\u641C\u7D22\u6B63\u5219", () => {
          searchBar.hidden = !searchBar.hidden;
          panelState.search = !searchBar.hidden;
          searchButton.setAttribute("aria-expanded", String(!searchBar.hidden));
          if (!searchBar.hidden) searchInput.focus();
          else {
            searchInput.value = "";
            return applySearch("");
          }
        }, "fa-magnifying-glass");
        searchButton.classList.add("menu_button_icon");
        searchButton.append(element("small", "\u641C\u7D22"));
        searchButton.setAttribute("aria-controls", searchBar.id);
        searchButton.setAttribute("aria-expanded", String(!searchBar.hidden));
        if (header) {
          header.append(searchButton);
          toolbar.before(searchBar);
        } else {
          root.prepend(searchBar);
          root.prepend(searchButton);
        }
      }, mountToolbar = function() {
        const root = document.getElementById("regex_container");
        if (!root) return;
        if (toolbar?.isConnected && root.contains(toolbar)) {
          syncBulkMode();
          return;
        }
        if (toolbar) {
          clearRootEvents();
          cleanupManagerChrome();
          toolbar.remove();
        }
        toolbar = element("section", void 0, "rgm-toolbar");
        toolbar.id = "regex_native_manager";
        toolbar.hidden = !panelState.tools;
        toolsButton = button("\u5206\u7EC4\u5DE5\u5177", () => {
          toolbar.hidden = !toolbar.hidden;
          panelState.tools = !toolbar.hidden;
          toolsButton.setAttribute("aria-expanded", String(!toolbar.hidden));
        }, "fa-folder-tree");
        toolsButton.classList.add("menu_button_icon", "rgm-tools-entry");
        toolsButton.append(element("small", "\u5206\u7EC4"));
        toolsButton.setAttribute("aria-expanded", String(!toolbar.hidden));
        toolsButton.setAttribute("aria-controls", toolbar.id);
        const nativeBulkButton = root.querySelector('label[for="regex_bulk_edit"]');
        const header = nativeBulkButton?.parentElement || root.querySelector("#open_regex_editor")?.parentElement;
        if (header) {
          header.append(toolsButton);
          header.after(toolbar);
        } else {
          root.prepend(toolbar);
          root.prepend(toolsButton);
        }
        mountSearch(root, header);
        const createLine = element("div", void 0, "rgm-line");
        scopeInput = element("select", void 0, "text_pole");
        options(scopeInput, TYPES.map((type) => [type, LABEL[type]]));
        scopeInput.setAttribute("aria-label", "\u65B0\u5206\u7EC4\u4F5C\u7528\u57DF");
        scopeInput.title = "\u65B0\u5206\u7EC4\u6240\u5728\u4F5C\u7528\u57DF";
        groupNameInput = element("input", void 0, "text_pole");
        groupNameInput.placeholder = "\u65B0\u5206\u7EC4\u540D\u79F0";
        groupNameInput.setAttribute("aria-label", "\u65B0\u5206\u7EC4\u540D\u79F0");
        const create = button("\u65B0\u5EFA\u5206\u7EC4", () => run(() => {
          const binding = target(Number(scopeInput.value)), prefix = groupPrefix(groupNameInput.value), meta = scopeData(binding);
          if (!meta.prefixes.includes(prefix)) meta.prefixes.push(prefix);
          groupNameInput.value = "";
          return { message: "\u5206\u7EC4\u5DF2\u5EFA\u7ACB\u3002\u5F00\u542F\u6279\u91CF\u7F16\u8F91\uFF0C\u52FE\u9009\u89C4\u5219\uFF0C\u518D\u7528\u6587\u4EF6\u5939\u56FE\u6807\u653E\u5165\u5206\u7EC4\u3002" };
        }), "fa-folder-plus");
        const view = button(config().grouped ? "\u5207\u6362\u5E73\u94FA" : "\u5207\u6362\u5206\u7EC4", () => run(() => {
          config().grouped = !config().grouped;
          return {};
        }), "fa-list");
        view.id = "rgm_view";
        const undo = button("\u64A4\u9500\u4E0A\u6B21\u53BB\u91CD\u6216\u6574\u7EC4\u5220\u9664", () => run(undoDelete), "fa-rotate-left");
        undo.id = "rgm_undo";
        createLine.append(scopeInput, groupNameInput, create, view, undo);
        message = element("div", "", "rgm-message");
        message.hidden = true;
        message.setAttribute("role", "status");
        toolbar.append(createLine, message);
        const operations = root.querySelector(".regex_bulk_operations");
        if (operations) {
          operations.classList.add("rgm-bulk-layout");
          bulkTools = element("div", void 0, "rgm-bulk-tools rgm-bulk-actions");
          bulkTools.hidden = !bulkEditing();
          operations.prepend(bulkTools);
          for (const node of [...operations.children]) if (node.matches(".menu_button, button")) {
            relocatedEntries.push({ node, parent: operations, next: node.nextSibling });
            bulkTools.append(node);
          }
          const panels = bulkPanels = element("div", void 0, "rgm-bulk-panels");
          panels.hidden = !bulkEditing();
          const suppress = (node) => {
            if (node && !suppressedEntries.includes(node)) {
              node.classList.add("rgm-suppressed-entry");
              suppressedEntries.push(node);
            }
          };
          suppress(root.querySelector("#custom_regex_tools"));
          for (const input of operations.querySelectorAll('input:not([type="checkbox"])')) {
            if (input.id === "input_batch_prefix" || /前缀|prefix/i.test(input.placeholder || input.id)) suppress(input);
          }
          for (const divider of operations.querySelectorAll(":scope > hr")) suppress(divider);
          const prefixPanel = element("div", void 0, "rgm-bulk-panel rgm-line");
          prefixPanel.hidden = true;
          prefixInput = element("input", void 0, "text_pole");
          prefixInput.placeholder = "\u540D\u79F0\u524D\u7F00\uFF0C\u5982\u3010\u6392\u7248\u3011\u6216 abcd - ";
          prefixInput.setAttribute("aria-label", "\u540D\u79F0\u524D\u7F00");
          prefixPanel.append(prefixInput, button("\u4FDD\u5B58\u6279\u91CF\u540D\u79F0\u524D\u7F00", () => run(() => changeNames(chosen(), prefixInput.value, false)), "fa-check"));
          panels.append(prefixPanel);
          reuseBulkEntry(
            root,
            bulkTools,
            "prefix",
            ["btn_batch_prefix", "bulk_regex_prefix", "bulk_add_prefix", "bulk_prefix_regex", "batch_prefix"],
            /前缀|prefix/i,
            "\u6279\u91CF\u589E\u52A0\u540D\u79F0\u524D\u7F00",
            () => {
              const hidden = prefixPanel.hidden;
              panels.querySelectorAll(".rgm-bulk-panel").forEach((node) => node.hidden = true);
              prefixPanel.hidden = !hidden;
              if (!prefixPanel.hidden) prefixInput.focus();
            },
            "fa-tag"
          );
          const copyPanel = element("div", void 0, "rgm-bulk-panel rgm-line");
          copyPanel.hidden = true;
          for (const type of TYPES) copyPanel.append(copyDestinationButton(type, () => run(() => transfer(chosen(), type, true))));
          panels.append(copyPanel);
          reuseBulkEntry(
            root,
            bulkTools,
            "copy",
            ["bulk_copy_regex", "bulk_regex_copy", "bulk_duplicate_regex", "bulk_copy_regex_scripts", "btn_batch_copy"],
            /复制|copy|duplicate/i,
            "\u6279\u91CF\u590D\u5236",
            () => {
              const hidden = copyPanel.hidden;
              panels.querySelectorAll(".rgm-bulk-panel").forEach((node) => node.hidden = true);
              copyPanel.hidden = !hidden;
            },
            "fa-copy"
          );
          const assignPanel = element("div", void 0, "rgm-bulk-panel rgm-line");
          assignPanel.hidden = true;
          groupInput = element("select", void 0, "text_pole");
          groupInput.setAttribute("aria-label", "\u76EE\u6807\u5206\u7EC4");
          const assignScope = element("select", void 0, "text_pole");
          options(assignScope, TYPES.map((type) => [type, LABEL[type]]));
          assignScope.title = "\u5206\u7EC4\u4F5C\u7528\u57DF";
          assignScope.setAttribute("aria-label", "\u5206\u7EC4\u4F5C\u7528\u57DF");
          assignScope.addEventListener("change", () => {
            scopeInput.value = assignScope.value;
            updateGroupOptions();
          });
          scopeInput.addEventListener("change", () => {
            assignScope.value = scopeInput.value;
            updateGroupOptions();
          });
          const assign = button("\u628A\u6240\u9009\u89C4\u5219\u653E\u5165\u5206\u7EC4", () => run(() => {
            if (!groupInput.value) throw new Error("\u8BF7\u9009\u62E9\u76EE\u6807\u5206\u7EC4\u3002");
            const items = chosen().filter((item) => item.binding.type === Number(scopeInput.value));
            if (!items.length) throw new Error("\u8BF7\u52FE\u9009\u6B64\u4F5C\u7528\u57DF\u7684\u89C4\u5219\uFF1B\u8DE8\u4F5C\u7528\u57DF\u8BF7\u4F7F\u7528\u590D\u5236\u6216\u79FB\u52A8\u3002");
            return changeNames(items, groupInput.value, true);
          }), "fa-check");
          assignPanel.append(assignScope, groupInput, assign);
          panels.append(assignPanel);
          bulkTools.append(button("\u653E\u5165\u5206\u7EC4", () => {
            const hidden = assignPanel.hidden;
            panels.querySelectorAll(".rgm-bulk-panel").forEach((node) => node.hidden = true);
            assignPanel.hidden = !hidden;
            updateGroupOptions();
          }, "fa-folder-open"));
          reuseBulkEntry(
            root,
            bulkTools,
            "dedupe",
            ["btn_dedupe_regex", "bulk_regex_dedupe", "bulk_dedupe_regex", "dedupe_regex", "regex_deduplicate"],
            /去重|dedup|remove.?duplicates/i,
            "\u4E00\u952E\u53BB\u91CD\uFF1A\u5404\u4F5C\u7528\u57DF\u5206\u522B\u4FDD\u7559\u9996\u6761\uFF0C\u53EF\u64A4\u9500",
            () => run(dedupe, { feedback: true, working: "\u6B63\u5728\u68C0\u67E5\u91CD\u590D\u6B63\u5219\u2026" }),
            "fa-broom"
          );
          selectionCount = element("span", "", "rgm-count");
          selectionCount.hidden = true;
          bulkTools.append(selectionCount);
          operations.append(panels);
        }
        listen(root, "click", (event) => {
          if (searchQuery.trim() && event.target.closest("#bulk_select_all_toggle")) {
            event.preventDefault();
            event.stopImmediatePropagation();
            const nodes = [...root.querySelectorAll(".regex-script-label")].filter((node) => !node.classList.contains("rgm-search-excluded"));
            const allChecked = nodes.length && nodes.every((node) => node.querySelector(".regex_bulk_checkbox")?.checked);
            setGroupSelection(nodes, !allChecked);
            rememberSelection();
            updateSelectionUI();
            const icon = root.querySelector("#bulk_select_all_toggle i");
            icon?.classList.toggle("fa-check-double", !nodes.length || !!allChecked);
            icon?.classList.toggle("fa-minus", !!nodes.length && !allChecked);
            return;
          }
          const entry = event.target.closest(".rgm-reused-entry");
          if (!entry || !actionClaims.has(entry)) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          if (!busy && !runtime.disposed) Promise.resolve().then(actionClaims.get(entry)).catch((error) => say(error.message, true));
        }, true);
        listen(root, "change", (event) => {
          if (event.target.id === "regex_bulk_edit") syncBulkMode();
          if (event.target.matches(".regex_bulk_checkbox")) rememberSelection();
          updateSelectionUI();
        });
        listen(root, "click", (event) => {
          if (event.target.matches(".rgm-group-select")) return;
          queueMicrotask(() => {
            syncBulkMode();
            rememberSelection();
            updateSelectionUI();
          });
        });
        listen(document, "click", (event) => {
          if (activeSingleCopyMenu && !activeSingleCopyMenu.menu.contains(event.target) && !activeSingleCopyMenu.trigger.contains(event.target)) closeSingleCopyMenu();
        }, true);
        listen(document, "keydown", (event) => {
          if (event.key === "Escape" && activeSingleCopyMenu) {
            const trigger = activeSingleCopyMenu.trigger;
            closeSingleCopyMenu();
            trigger.focus();
          }
        });
        syncBulkMode();
      }, cleanupManagerChrome = function() {
        closeSingleCopyMenu();
        actionClaims.clear();
        for (const node of suppressedEntries) node.classList.remove("rgm-suppressed-entry");
        for (const { node, parent, next } of [...relocatedEntries].reverse()) {
          delete node.dataset.rgmAction;
          node.classList.remove("rgm-reused-entry");
          if (parent?.isConnected) parent.insertBefore(node, next?.parentNode === parent ? next : null);
        }
        for (const [node, snapshot] of nativeButtons) {
          node.classList.remove("rgm-native-icon");
          snapshot.title === null ? node.removeAttribute("title") : node.setAttribute("title", snapshot.title);
          snapshot.aria === null ? node.removeAttribute("aria-label") : node.setAttribute("aria-label", snapshot.aria);
          node.style.background = snapshot.background;
          for (const label of snapshot.labels) label.classList.remove("rgm-native-label");
          for (const { label, child } of snapshot.wrapped) if (label.parentNode) label.replaceWith(child);
          snapshot.icon?.remove();
          if (snapshot.glyph) snapshot.glyph.node.className = snapshot.glyph.className;
        }
        document.querySelectorAll("#regex_container [data-rgm-action]").forEach((node) => {
          if (!node.classList.contains("rgm-reused-entry")) node.remove();
        });
        document.getElementById("regex_container")?.classList.remove("rgm-bulk-edit");
        document.querySelector("#regex_container .regex_bulk_operations")?.classList.remove("rgm-bulk-layout");
        bulkTools?.remove();
        bulkPanels?.remove();
        toolsButton?.remove();
        feedbackMessage?.remove();
        searchBar?.remove();
        searchButton?.remove();
        document.getElementById("regex_container")?.classList.remove("rgm-search-active");
        nativeButtons.clear();
        relocatedEntries.length = 0;
        suppressedEntries.length = 0;
      }, updateGroupOptions = function() {
        if (!groupInput) return;
        const current = groupInput.value;
        groupInput.replaceChildren();
        options(groupInput, [["", "\u9009\u62E9\u5206\u7EC4\u2026"]]);
        try {
          const binding = target(Number(scopeInput.value)), meta = scopeData(binding);
          options(groupInput, buildRegexGroups(rowsFor(binding), meta.prefixes).filter((group) => group.key !== "ungrouped").map((group) => [group.token || groupPrefix(group.label), group.label]));
          if ([...groupInput.options].some((option) => option.value === current)) groupInput.value = current;
        } catch {
        }
      }, updateSelectionUI = function() {
        if (runtime.disposed) return;
        syncBulkMode();
        if (selectionCount) {
          const count = document.querySelectorAll("#regex_container .regex-script-label .regex_bulk_checkbox:checked").length;
          selectionCount.textContent = String(count);
          selectionCount.hidden = count === 0;
          selectionCount.title = `\u5DF2\u9009\u62E9 ${count} \u6761\u6B63\u5219`;
          selectionCount.setAttribute("aria-label", selectionCount.title);
        }
        document.getElementById("rgm_undo")?.toggleAttribute("disabled", !config().undo);
        for (const record of groupsOnScreen) {
          const selectedCount = record.nodes.filter((node) => node.querySelector(".regex_bulk_checkbox")?.checked).length;
          record.check.checked = !!record.nodes.length && selectedCount === record.nodes.length;
          record.check.indeterminate = selectedCount > 0 && selectedCount < record.nodes.length;
        }
      }, otherTypes = function(source) {
        return TYPES.filter((type) => type !== source);
      }, copyDestinationButton = function(type, action) {
        const label = `\u590D\u5236\u81F3${LABEL[type]}`;
        const node = button(label, action, "fa-copy");
        node.classList.add("rgm-copy-choice");
        node.append(element("span", label));
        return node;
      }, closeSingleCopyMenu = function() {
        if (!activeSingleCopyMenu) return;
        activeSingleCopyMenu.menu.hidden = true;
        activeSingleCopyMenu.menu.parentElement?.classList.remove("rgm-copy-open");
        activeSingleCopyMenu.trigger.hidden = false;
        activeSingleCopyMenu.trigger.setAttribute("aria-expanded", "false");
        activeSingleCopyMenu = null;
      }, addSingleCopyButton = function(node, binding, id) {
        if (!node.querySelector(".regex_script_buttons") || node.querySelector(".rgm-copy-trigger")) return;
        const menu = element("div", void 0, "rgm-single-copy-menu");
        menu.hidden = true;
        menu.id = `rgm-copy-menu-${id}`;
        menu.setAttribute("role", "group");
        menu.setAttribute("aria-label", "\u590D\u5236\u76EE\u6807");
        const trigger = button("\u590D\u5236\uFF1A\u5C55\u5F00\u76EE\u6807\u9009\u9879", () => {
          closeSingleCopyMenu();
          const nativeToggle = node.querySelector('input[name="regex_expand"]');
          if (nativeToggle) nativeToggle.checked = false;
          menu.hidden = false;
          node.classList.add("rgm-copy-open");
          trigger.hidden = true;
          trigger.setAttribute("aria-expanded", "true");
          activeSingleCopyMenu = { menu, trigger };
          menu.firstElementChild?.focus();
        }, "fa-copy");
        trigger.classList.add("rgm-copy-trigger");
        trigger.setAttribute("aria-expanded", "false");
        trigger.setAttribute("aria-controls", menu.id);
        for (const type of otherTypes(binding.type)) {
          menu.append(copyDestinationButton(type, () => {
            closeSingleCopyMenu();
            return run(() => transfer(groupSelection(binding, /* @__PURE__ */ new Set([id])), type, true));
          }));
        }
        node.append(trigger, menu);
      }, sorting = function(list, enabled) {
        if (!$(list).hasClass("ui-sortable")) return;
        try {
          const instance = $(list).sortable("instance");
          if (!instance) return;
          if (!nativeSortStates.has(list) || nativeSortStates.get(list).instance !== instance)
            nativeSortStates.set(list, { instance, disabled: !!instance.options.disabled });
          const disabled = !enabled || nativeSortStates.get(list).disabled;
          if (Boolean(instance.options.disabled) !== disabled) {
            $(list).sortable(enabled ? "option" : "disable", ...enabled ? ["disabled", disabled] : []);
          }
        } catch {
        }
      }, restoreNativeSorting = function() {
        for (const [list, snapshot] of nativeSortStates) {
          try {
            if ($(list).sortable("instance") === snapshot.instance) $(list).sortable("option", "disabled", snapshot.disabled);
          } catch {
          }
        }
        nativeSortStates.clear();
      }, setGroupSelection = function(nodes, checked) {
        const checkboxes = nodes.map((node) => node.querySelector(".regex_bulk_checkbox")).filter(Boolean);
        const changed = checkboxes.filter((checkbox) => checkbox.checked !== checked);
        for (const checkbox of checkboxes) checkbox.checked = checked;
        for (const checkbox of changed) checkbox.dispatchEvent(new Event("change", { bubbles: true }));
      }, bindGroupSelection = function(check, nodes) {
        const apply = () => {
          const checked = check.checked;
          setGroupSelection(nodes, checked);
          rememberSelection();
          updateSelectionUI();
        };
        check.addEventListener("click", (event) => {
          event.stopPropagation();
          apply();
        });
        check.addEventListener("change", apply);
      }, groupHeader = function(group, binding, nodes) {
        const ids = new Set(group.rows.map((row) => row.id)), section = element("section", void 0, "rgm-group");
        const header = element("div", void 0, "rgm-header"), content = element("div", void 0, "rgm-content");
        const searching = !!searchQuery.trim(), expansionKey = JSON.stringify([binding.key, group.key]);
        const meta = scopeData(binding), check = element("input", void 0, "rgm-group-select");
        check.type = "checkbox";
        check.setAttribute("aria-label", `\u9009\u62E9${group.label}\u6574\u7EC4`);
        check.disabled = !nodes.length;
        bindGroupSelection(check, nodes);
        const title = button(`\u5C55\u5F00\u6216\u6298\u53E0\uFF1A${group.label}`, () => {
          const expanded = content.hidden;
          content.hidden = !expanded;
          title.setAttribute("aria-expanded", String(expanded));
          if (searching) searchExpanded.set(expansionKey, expanded);
          else {
            meta.expanded[group.key] = expanded;
            saveConfig();
          }
        }, "fa-chevron-right");
        title.classList.add("rgm-title");
        title.querySelector("i").classList.add("rgm-chevron");
        const enabled = group.rows.filter((row) => !row.disabled).length;
        const stats = element("small", `${enabled} / ${group.rows.length}`, "rgm-group-count");
        stats.title = `\u5F53\u524D\u663E\u793A ${group.rows.length} \u6761\uFF0C\u5DF2\u5F00\u542F ${enabled}${searching ? `\uFF1B\u539F\u5206\u7EC4\u603B\u6570 ${group.totalCount}` : ""}`;
        title.append(element("span", group.label), stats);
        content.hidden = !(searching ? searchExpanded.get(expansionKey) ?? true : meta.expanded[group.key] ?? group.key === "ungrouped");
        title.setAttribute("aria-expanded", String(!content.hidden));
        const anyOn = enabled > 0;
        const rememberedCount = group.rows.filter((row) => meta.toggleMemory[group.key]?.enabledIds?.includes(row.id)).length;
        const toggleHint = anyOn ? "\u70B9\u51FB\u5173\u95ED\u5206\u7EC4\u5E76\u8BB0\u4F4F\u5F53\u524D\u5F00\u542F\u9879" : rememberedCount ? `\u70B9\u51FB\u6062\u590D\u6B64\u524D\u5F00\u542F\u7684 ${rememberedCount} \u6761` : "\u6682\u65E0\u5173\u95ED\u8BB0\u5F55\uFF0C\u8BF7\u5148\u5355\u72EC\u5F00\u542F\u9700\u8981\u7684\u6B63\u5219";
        const toggle = button(
          `${group.label}\uFF1A${enabled}/${group.rows.length} \u5F00\u542F\uFF1B${toggleHint}`,
          () => run(() => toggleGroup(binding, group.key, searching ? ids : null)),
          anyOn ? "fa-toggle-on" : "fa-toggle-off"
        );
        toggle.classList.add("rgm-toggle");
        toggle.disabled = !group.rows.length;
        toggle.setAttribute("aria-pressed", anyOn && enabled < group.rows.length ? "mixed" : String(anyOn));
        toggle.querySelector("i").classList.add(anyOn ? "regex-toggle-on" : "regex-toggle-off");
        const moreLine = element("div", void 0, "rgm-menu-line");
        moreLine.hidden = true;
        const copyLine = element("div", void 0, "rgm-menu-line");
        copyLine.hidden = true;
        const more = button("\u66F4\u591A", () => {
          moreLine.hidden = !moreLine.hidden;
          copyLine.hidden = true;
          more.setAttribute("aria-expanded", String(!moreLine.hidden));
        }, "fa-ellipsis");
        more.setAttribute("aria-expanded", "false");
        const copy = button("\u590D\u5236", () => {
          copyLine.hidden = !copyLine.hidden;
          moreLine.hidden = true;
          copy.setAttribute("aria-expanded", String(!copyLine.hidden));
        }, "fa-copy");
        copy.setAttribute("aria-expanded", "false");
        for (const type of otherTypes(binding.type)) {
          moreLine.append(button(`\u79FB\u81F3${LABEL[type]}`, () => run(() => transfer(groupSelection(binding, ids), type, false)), targetIcon(type)));
          copyLine.append(copyDestinationButton(type, () => run(() => transfer(groupSelection(binding, ids), type, true))));
        }
        moreLine.append(button("\u5BFC\u51FA", () => exportRows(groupSelection(binding, ids).map((item) => item.script), group.label), "fa-file-export"));
        const editLine = element("div", void 0, "rgm-edit-line");
        editLine.hidden = true;
        const nameInput = element("input", void 0, "text_pole");
        nameInput.value = group.label;
        nameInput.setAttribute("aria-label", "\u4FEE\u6539\u5206\u7EC4\u540D\u79F0");
        const saveName = button("\u4FDD\u5B58\u7EC4\u540D", () => run(async () => {
          const prefix = groupPrefix(nameInput.value), oldPrefixList = [...meta.prefixes];
          if (ids.size) await changeNames(groupSelection(binding, ids), prefix, true);
          const currentMeta = scopeData(binding);
          const remainingOldGroup = buildRegexGroups(rowsFor(binding), currentMeta.prefixes).some((item) => item.key === group.key && item.rows.length);
          currentMeta.prefixes = remainingOldGroup ? oldPrefixList : oldPrefixList.filter((token) => splitRegexName(token, oldPrefixList).key !== group.key);
          if (!currentMeta.prefixes.includes(prefix)) currentMeta.prefixes.push(prefix);
          const nextKey = splitRegexName(prefix, [prefix]).key;
          if (nextKey !== group.key && !remainingOldGroup) delete currentMeta.expanded[group.key];
          if (!searching) currentMeta.expanded[nextKey] = !content.hidden;
          return { changed: !!ids.size, message: "\u5206\u7EC4\u5DF2\u6539\u540D\uFF0C\u7EC4\u5185\u7684\u5B9E\u9645\u6B63\u5219\u540D\u79F0\u5DF2\u540C\u6B65\u66F4\u65B0\u3002" };
        }), "fa-check");
        editLine.append(nameInput, saveName, button("\u53D6\u6D88", () => editLine.hidden = true, "fa-xmark"));
        const edit = button("\u7F16\u8F91", () => {
          editLine.hidden = !editLine.hidden;
          if (!editLine.hidden) nameInput.focus();
        }, "fa-pen");
        const remove = button("\u5220\u9664", () => run(() => deleteGroup(binding, ids, group.key)), "fa-trash");
        remove.title = `\u5220\u9664${searching ? "\u641C\u7D22\u7ED3\u679C\u4E2D" : ""}\u672C\u7EC4 ${group.rows.length} \u6761\u6B63\u5219\uFF1B\u53EF\u64A4\u9500`;
        remove.setAttribute("aria-label", remove.title);
        if (bulkEditing()) header.append(check);
        header.append(title, toggle, more, edit, remove, copy);
        for (const node of nodes) content.append(node);
        if (!nodes.length) content.append(element("div", "\u7A7A\u5206\u7EC4\uFF1A\u52FE\u9009\u89C4\u5219\u540E\uFF0C\u7528\u4E0A\u65B9\u300C\u653E\u5165\u5206\u7EC4\u300D\u52A0\u5165\u3002", "rgm-empty"));
        section.append(header, moreLine, copyLine, editLine, content);
        groupsOnScreen.push({ nodes, check, header });
        return section;
      }, enhanceRegexManager = function({ reload }) {
        refreshNative = reload;
        for (const [list, snapshot] of nativeSortStates) if (!list.isConnected) {
          try {
            if ($(list).sortable("instance") === snapshot.instance) $(list).sortable("option", "disabled", snapshot.disabled);
          } catch {
          }
          nativeSortStates.delete(list);
        }
        ensureHelperStyle();
        mountToolbar();
        groupsOnScreen = [];
        const searching = !!searchQuery.trim();
        let matchedTotal = 0, sourceTotal = 0;
        document.getElementById("regex_container")?.classList.toggle("rgm-search-active", searching);
        for (const type of TYPES) {
          const list = document.getElementById(LIST[type]);
          if (!list) continue;
          let binding;
          try {
            binding = target(type);
          } catch {
            continue;
          }
          const rows = rowsFor(binding), nodes = [...list.querySelectorAll(".regex-script-label")], byId = new Map(nodes.map((node) => [node.id, node]));
          if (rows.some((row) => !byId.has(row.id))) continue;
          const results = searchRegexGroups(rows, scopeData(binding).prefixes, searchQuery);
          matchedTotal += results.matchedCount;
          sourceTotal += results.totalCount;
          const matchedIds = new Set(results.groups.flatMap((group) => group.rows.map((row) => row.id)));
          for (const node of nodes) {
            node.classList.add("rgm-row");
            const excluded = searching && !matchedIds.has(node.id);
            node.classList.toggle("rgm-search-excluded", excluded);
            const key = selectionKey(binding, node.id);
            if (excluded) selected.delete(key);
            const checkbox = node.querySelector(".regex_bulk_checkbox");
            if (checkbox) checkbox.checked = !excluded && selected.has(key);
            addSingleCopyButton(node, binding, node.id);
          }
          sorting(list, !config().grouped && !searching);
          if (config().grouped || searching) {
            const fragment = document.createDocumentFragment();
            for (const group of results.groups) fragment.append(groupHeader(group, binding, group.rows.map((row) => byId.get(row.id))));
            if (searching) {
              if (!results.matchedCount && rows.length) fragment.append(element("div", "\u65E0\u5339\u914D\u6B63\u5219", "rgm-search-empty"));
              const cache = element("div", void 0, "rgm-search-cache");
              cache.hidden = true;
              for (const node of nodes) if (!matchedIds.has(node.id)) cache.append(node);
              if (cache.childNodes.length) fragment.append(cache);
            }
            list.replaceChildren(fragment);
          }
        }
        if (searchSummary) searchSummary.textContent = searching ? matchedTotal ? `${matchedTotal} / ${sourceTotal}` : "\u65E0\u5339\u914D\u6B63\u5219" : "";
        const view = document.getElementById("rgm_view");
        if (view) {
          view.title = config().grouped ? "\u5207\u6362\u5E73\u94FA" : "\u5207\u6362\u5206\u7EC4";
          view.setAttribute("aria-label", view.title);
          view.querySelector("i").className = `fa-solid ${config().grouped ? "fa-list" : "fa-layer-group"}`;
        }
        compactBulkButtons();
        updateGroupOptions();
        updateSelectionUI();
      }, flattenNativeLists = function(cleanup = false) {
        for (const type of TYPES) {
          const list = document.getElementById(LIST[type]);
          if (!list) continue;
          const currentRows = getScriptsByType(type);
          if (!cleanup && isNativeRegexListAlreadyFlat(list, currentRows)) continue;
          const nodes = [...list.querySelectorAll(".regex-script-label")];
          const byId = new Map(nodes.map((node) => [node.id, node]));
          if (!cleanup && (nodes.length !== currentRows.length || currentRows.some((row) => !byId.has(row.id)))) continue;
          const fragment = document.createDocumentFragment();
          for (const row of currentRows) {
            const node = byId.get(row.id);
            if (!node) continue;
            fragment.append(node);
            byId.delete(row.id);
          }
          for (const node of byId.values()) fragment.append(node);
          if (cleanup) {
            for (const node of fragment.querySelectorAll(".regex-script-label")) {
              node.querySelectorAll(".rgm-button, .rgm-single-copy-menu").forEach((button2) => button2.remove());
              node.classList.remove("rgm-row", "rgm-search-excluded", "rgm-copy-open");
            }
          }
          list.replaceChildren(fragment);
          if (cleanup) sorting(list, true);
        }
      }, watch = function() {
        if (runtime.disposed) return;
        const regexRoot = document.getElementById("regex_container");
        const holder = document.getElementById("rm_extensions_block") || document.getElementById("extensions_settings") || document.getElementById("top-settings-holder");
        const root = holder && (!regexRoot || holder.contains(regexRoot)) ? holder : document.body;
        observedRoot = root;
        if (root) observer.observe(root, { childList: true, subtree: true });
      }, renderExisting = function() {
        if (runtime.disposed || busy || !document.getElementById("regex_container")) return;
        observer?.disconnect();
        try {
          flattenNativeLists();
          enhanceRegexManager({ reload: refreshFromNative });
          startup.finishStatus();
        } catch (error) {
          startup.setStatus(`\u6B63\u5219\u7BA1\u7406\u542F\u52A8\u5931\u8D25\uFF1A${error.message}`, true);
          say(error.message, true);
        } finally {
          if (observer) watch();
        }
      };
      await startup.ready();
      const parallelImports = !HOST.__TAURI_RUNNING__ && !HOST.__TAURITAVERN__ && !HOST.__TAURITAVERN_MAIN_READY__ && HOST.matchMedia?.("(min-width: 1000px)")?.matches === true;
      ({ tavern, extensions, groupModule, utils, presets, engine } = await loadRegexNativeModules(moduleFromHost, parallelImports));
      if (runtime.disposed) throw new Error("\u6B63\u5219\u5206\u7EC4\u5DF2\u505C\u7528\u3002");
      const $ = HOST.jQuery || HOST.$;
      const Event = HOST.Event;
      const queueMicrotask = typeof HOST.queueMicrotask === "function" ? HOST.queueMicrotask.bind(HOST) : (callback) => Promise.resolve().then(callback);
      const structuredClone = (value) => cloneRegexData(value, HOST);
      const { getCurrentChatId, reloadCurrentChat, saveSettingsDebounced } = tavern;
      const { download, uuidv4 } = utils;
      const { getPresetManager } = presets;
      const { allowPresetScripts, allowScopedScripts, getCurrentPresetAPI, getCurrentPresetName, getScriptsByType, RegexProvider, saveScriptsByType, SCRIPT_TYPES } = engine;
      if (!$ || !saveScriptsByType || !getScriptsByType || !SCRIPT_TYPES) {
        throw new Error(!$ ? "\u9152\u9986\u7684 jQuery \u5C1A\u4E0D\u53EF\u7528\u3002" : "\u5F53\u524D\u9152\u9986\u7F3A\u5C11\u539F\u751F\u6B63\u5219\u8BFB\u5199\u63A5\u53E3\uFF0C\u8BF7\u66F4\u65B0 TT\uFF0F\u9152\u9986\u3002");
      }
      const rootEvents = [];
      const HELPER_CSS = '/* Native theme variables and native button styling; no custom color palette. */\n#regex_container .rgm-toolbar { margin: 6px 0; text-align: left; color: var(--SmartThemeBodyColor); }\n#regex_container .rgm-line { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }\n#regex_container .rgm-line input,\n#regex_container .rgm-edit-line input { flex: 1; min-width: 100px; width: auto; margin: 0; }\n#regex_container .rgm-line select { max-width: 100%; width: auto; margin: 0; }\n#regex_container .rgm-button { display: inline-flex; align-items: center; justify-content: center; cursor: pointer; margin: 5px 0; color: var(--SmartThemeBodyColor); }\n#regex_container .rgm-button { font: inherit; }\n#regex_container .rgm-bulk-actions .rgm-native-label,\n#regex_container .rgm-suppressed-entry { display: none !important; }\n#regex_container .rgm-tools-entry { gap: 10px; }\n#regex_container .regex_bulk_operations.rgm-bulk-layout { flex-direction: column; align-items: stretch; gap: 6px; }\n#regex_container .rgm-bulk-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-start; gap: 5px; width: 100%; min-width: 0; }\n#regex_container .rgm-bulk-actions > .menu_button,\n#regex_container .rgm-bulk-panel > .rgm-button { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; flex: 0 0 32px; width: 32px; height: 32px; min-width: 32px; min-height: 32px; max-height: 32px; padding: 0; margin: 0; line-height: 1; }\n#regex_container .rgm-copy-choice,\n#regex_container .rgm-bulk-panel > .rgm-copy-choice { gap: 5px; flex: 0 1 auto; width: auto; min-width: 0; height: auto; min-height: 25px; max-height: none; padding: 2px 5px; white-space: nowrap; }\n#regex_container .rgm-single-copy-menu { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; flex: 1 0 100%; width: 100%; box-sizing: border-box; gap: 5px; padding: 5px 0; }\n#regex_container .rgm-row:has(.rgm-single-copy-menu:not([hidden])) { flex-wrap: wrap; }\n#regex_container .rgm-bulk-panels { width: 100%; min-width: 0; }\n#regex_container .rgm-bulk-panels:not(:has(.rgm-bulk-panel:not([hidden]))) { display: none; }\n#regex_container .rgm-bulk-panel { margin: 0; width: 100%; }\n#regex_container .rgm-bulk-panel input { flex: 1 1 160px; min-width: 0; width: 0; max-width: 100%; box-sizing: border-box; }\n#regex_container .rgm-bulk-panel .text_pole { min-height: 32px; margin: 0; }\n#regex_container .rgm-bulk-panel select { flex: 1 1 100px; min-width: 0; }\n#regex_container .rgm-count { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 32px; padding: 0 3px; font-size: .85em; opacity: .8; font-variant-numeric: tabular-nums; }\n#regex_container .rgm-message { margin-top: 5px; font-size: .9em; overflow-wrap: anywhere; }\n#regex_container .rgm-message[data-error=true] { font-weight: bold; }\n#regex_container .rgm-group { border: 1px solid var(--SmartThemeBorderColor); border-radius: 8px; margin: 0; overflow: hidden; width: 100%; color: var(--SmartThemeBodyColor); }\n#regex_container .rgm-header { background-color: var(--SmartThemeBlurTintColor); display: flex; align-items: center; gap: 3px; padding: 2px 5px; }\n#regex_container .rgm-header button i { padding: 1px; }\n#regex_container .rgm-header button i:not(.fa-toggle-on, .fa-toggle-off, .rgm-chevron)::before { font-size: clamp(12px, 0.9em, 14px); }\n#regex_container .rgm-header .rgm-chevron { display: flex; flex: 0 0 auto; font-size: clamp(12px, 0.8em, 14px); }\n#regex_container .rgm-header .rgm-chevron::before { font-size: inherit; }\n#regex_container .rgm-title[aria-expanded="true"] > .rgm-chevron { transform: rotate(90deg); }\n#regex_container .rgm-header .rgm-title { flex: 1; min-width: 0; justify-content: flex-start; gap: 5px; text-align: left; border: 0; border: none !important; box-shadow: none !important; background: none !important; background-color: unset; }\n#regex_container .rgm-header .rgm-title:hover { background: none !important; background-color: unset !important; }\n#regex_container .rgm-title span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n#regex_container .rgm-title small { font-weight: normal; opacity: .7; }\n#regex_container .rgm-toggle { border: 0; box-shadow: none; background: none; }\n#regex_container .rgm-group-select { width: 16px; height: 16px; margin: 0; flex: 0 0 16px; }\n/* Read the native checkbox directly so a stale class cannot expose selectors. */\n#regex_container:not(:has(#regex_bulk_edit:checked)) .rgm-group-select,\n#regex_container:not(:has(#regex_bulk_edit:checked)) .regex_bulk_checkbox { display: none !important; }\n#regex_container:has(#regex_bulk_edit:checked) .rgm-group-select { display: inline-grid; }\n#regex_container .rgm-content { padding: 0 4px 4px; }\n#regex_container .rgm-content .drag-handle { display: none; }\n#regex_container .rgm-menu-line,\n#regex_container .rgm-edit-line { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding: 5px; border-top: 1px solid var(--SmartThemeBorderColor); }\n#regex_container .rgm-menu-line { justify-content: flex-end; }\n#regex_container .rgm-empty { padding: 8px; font-size: .9em; }\n#regex_container .rgm-copy-trigger[hidden],\n#regex_container .rgm-single-copy-menu[hidden],\n#regex_container .rgm-toolbar[hidden],\n#regex_container .rgm-bulk-tools[hidden],\n#regex_container .rgm-bulk-panels[hidden],\n#regex_container .rgm-count[hidden],\n#regex_container .rgm-bulk-panel[hidden],\n#regex_container .rgm-content[hidden],\n#regex_container .rgm-message[hidden],\n#regex_container .rgm-menu-line[hidden],\n#regex_container .rgm-edit-line[hidden] { display: none !important; }\n#regex_container[data-rgm-busy=true] { pointer-events: none; }\n@media (max-width: 600px) {\n    #regex_container .rgm-header .rgm-button { padding: 4px; }\n}\n\n/* Operation feedback is visible outside the collapsed grouping tools. */\n#regex_container .rgm-feedback { margin: 6px 0; padding: 5px 0; color: var(--SmartThemeBodyColor); font-size: .9em; overflow-wrap: anywhere; }\n#regex_container .rgm-feedback[data-error=true] { font-weight: bold; }\n#regex_container .rgm-feedback[hidden] { display: none !important; }\n\n/* Keep both group counts visible while allowing the name to truncate. */\n#regex_container .rgm-title .rgm-group-count { flex-shrink: 0; white-space: nowrap; font-variant-numeric: tabular-nums; }\n\n/* Search uses native theme controls and keeps unmatched native rows out of view. */\n#regex_container .rgm-search-bar { margin: 5px 0; }\n#regex_container .rgm-search-bar input { flex: 1; width: auto; min-width: 100px; margin: 0; }\n#regex_container .rgm-search-summary { white-space: nowrap; }\n#regex_container .rgm-search-empty { padding: 6px; opacity: .7; }\n#regex_container .rgm-search-bar[hidden],\n#regex_container .rgm-search-cache,\n#regex_container .rgm-search-excluded { display: none !important; }\n\n/* Older mobile WebViews can lack :has(); the existing change handler owns this class. */\n#regex_container:not(.rgm-bulk-edit) .regex_bulk_checkbox,\n#regex_container:not(.rgm-bulk-edit) .rgm-group-select { display: none !important; }\n#regex_container.rgm-bulk-edit .rgm-group-select { display: inline-grid; }\n#regex_container .rgm-row.rgm-copy-open { flex-wrap: wrap; }\n';
      const TYPES = [SCRIPT_TYPES.GLOBAL, SCRIPT_TYPES.PRESET, SCRIPT_TYPES.SCOPED];
      const LABEL = { [SCRIPT_TYPES.GLOBAL]: "\u5168\u5C40", [SCRIPT_TYPES.PRESET]: "\u9884\u8BBE", [SCRIPT_TYPES.SCOPED]: "\u5C40\u90E8" };
      const LIST = { [SCRIPT_TYPES.GLOBAL]: "saved_regex_scripts", [SCRIPT_TYPES.PRESET]: "saved_preset_scripts", [SCRIPT_TYPES.SCOPED]: "saved_scoped_scripts" };
      let refreshNative, busy = false, toolbar, message, selectionCount, scopeInput, prefixInput, groupNameInput, groupInput, toolsButton, bulkTools, bulkPanels, feedbackMessage, searchBar, searchInput, searchButton, searchSummary;
      let selected = /* @__PURE__ */ new Set(), groupsOnScreen = [], activeSingleCopyMenu;
      const actionClaims = /* @__PURE__ */ new Map(), nativeButtons = /* @__PURE__ */ new Map(), relocatedEntries = [], suppressedEntries = [];
      const panelState = { tools: false, search: false };
      let searchQuery = "";
      const searchExpanded = /* @__PURE__ */ new Map();
      async function commit(changes, verify = false) {
        const backups = changes.map((change) => ({ binding: change.binding, rows: structuredClone(rowsFor(change.binding)) }));
        const completed = [];
        try {
          for (const change of changes) {
            rowsFor(change.binding);
            completed.push(change);
            await saveScriptsByType(change.rows, change.binding.type);
            if (verify && !sameStoredRegexes(rowsFor(change.binding), change.rows)) throw new Error("\u6B63\u5219\u4FDD\u5B58\u540E\u7684\u539F\u751F\u6570\u636E\u4E0E\u9884\u671F\u4E0D\u4E00\u81F4\uFF0C\u5DF2\u5C1D\u8BD5\u6062\u590D\u539F\u5217\u8868\u3002");
          }
        } catch (error) {
          const rollbackErrors = [];
          for (const change of [...completed].reverse()) {
            const backup = backups.find((item) => item.binding.key === change.binding.key);
            try {
              rowsFor(backup.binding);
              await saveScriptsByType(backup.rows, backup.binding.type);
            } catch (rollbackError) {
              rollbackErrors.push(rollbackError.message);
            }
          }
          throw new Error(`${error.message}${rollbackErrors.length ? "\uFF1B\u90E8\u5206\u5199\u5165\u672A\u80FD\u64A4\u9500\uFF0C\u8BF7\u67E5\u770B\u6765\u6E90\u548C\u76EE\u6807\u5217\u8868\u3002" : ""}`);
        }
      }
      async function run(action, { feedback = false, working = "\u6B63\u5728\u5904\u7406\u2026" } = {}) {
        if (runtime.disposed) return;
        if (busy) {
          if (feedback) say("\u6B63\u5728\u5904\u7406\u4E0A\u4E00\u9879\u64CD\u4F5C\uFF0C\u8BF7\u7A0D\u5019\u518D\u8BD5\u3002", false, { feedback: true });
          return;
        }
        busy = true;
        rememberSelection();
        const root = document.getElementById("regex_container");
        root?.setAttribute("data-rgm-busy", "true");
        if (feedback) say(working, false, { feedback: true });
        let outcome, saved = false;
        try {
          outcome = await action();
          saveConfig();
          saved = true;
          if (feedback && outcome?.message) say(outcome.message, false, { feedback: true, notify: true });
          if (outcome?.changed) RegexProvider?.instance?.clear?.();
          root?.removeAttribute("data-rgm-busy");
          if (!runtime.disposed) await refreshNative(!!outcome?.changed);
          if (!feedback && outcome?.message) say(outcome.message);
        } catch (error) {
          const detail = saved ? `\u6570\u636E\u5904\u7406\u5DF2\u5B8C\u6210\uFF0C\u4F46\u9875\u9762\u5237\u65B0\u5931\u8D25\uFF1A${error.message}` : `\u5904\u7406\u5931\u8D25\uFF1A${error.message}`;
          say(detail, true, { feedback, notify: feedback });
          if (!saved && !runtime.disposed) {
            try {
              await refreshNative(true);
            } catch {
            }
          }
        } finally {
          busy = false;
          root?.removeAttribute("data-rgm-busy");
          if (!runtime.disposed) {
            updateSelectionUI();
            renderExisting();
          }
        }
      }
      async function transfer(items, toType, copy) {
        const destination = target(toType), destinationRows = structuredClone(rowsFor(destination));
        const eligible = copy ? items : items.filter((item) => item.binding.key !== destination.key);
        if (!eligible.length) throw new Error("\u6240\u9009\u89C4\u5219\u5DF2\u7ECF\u5728\u76EE\u6807\u4F5C\u7528\u57DF\u3002");
        const bySource = /* @__PURE__ */ new Map();
        for (const item of eligible) {
          rowsFor(item.binding);
          if (!bySource.has(item.binding.key)) bySource.set(item.binding.key, { binding: item.binding, ids: /* @__PURE__ */ new Set() });
          bySource.get(item.binding.key).ids.add(item.script.id);
        }
        let nextDestination = destinationRows;
        for (const source of bySource.values()) {
          const sources = rowsFor(source.binding).filter((row) => source.ids.has(row.id));
          if (copy) nextDestination = appendRegexCopies(nextDestination, sources, uuidv4, source.binding.key === destination.key);
          else {
            const usedIds = new Set(nextDestination.map((row) => row.id));
            nextDestination = [...nextDestination, ...sources.map((row) => {
              const moved = structuredClone(row);
              if (usedIds.has(moved.id)) moved.id = uuidv4();
              usedIds.add(moved.id);
              return moved;
            })];
          }
        }
        const changes = [{ binding: destination, rows: nextDestination }];
        if (!copy) for (const source of bySource.values()) changes.push({ binding: source.binding, rows: rowsFor(source.binding).filter((row) => !source.ids.has(row.id)) });
        await commit(changes);
        for (const source of bySource.values()) {
          const destMeta = scopeData(destination);
          for (const prefix of scopeData(source.binding).prefixes) if (!destMeta.prefixes.includes(prefix)) destMeta.prefixes.push(prefix);
        }
        if (!copy && toType === SCRIPT_TYPES.SCOPED) allowScopedScripts(tavern.characters[tavern.this_chid]);
        if (!copy && toType === SCRIPT_TYPES.PRESET) allowPresetScripts(getCurrentPresetAPI(), getCurrentPresetName());
        return { changed: true, message: `\u5DF2${copy ? "\u590D\u5236" : "\u79FB\u52A8"} ${eligible.length} \u6761\u6B63\u5219\u81F3${LABEL[toType]}${copy ? "\uFF0C\u6765\u6E90\u89C4\u5219\u4FDD\u7559" : ""}\u3002` };
      }
      async function changeNames(items, prefix, replacePrefix) {
        if (!prefix.trim()) throw new Error("\u8BF7\u8F93\u5165\u540D\u79F0\u524D\u7F00\u3002");
        const sources = /* @__PURE__ */ new Map();
        for (const item of items) {
          if (!sources.has(item.binding.key)) sources.set(item.binding.key, { binding: item.binding, ids: /* @__PURE__ */ new Set() });
          sources.get(item.binding.key).ids.add(item.script.id);
        }
        const changes = [...sources.values()].map(({ binding, ids }) => ({
          binding,
          rows: replacePrefix ? renameRegexGroup(structuredClone(rowsFor(binding)), ids, prefix, scopeData(binding).prefixes) : rowsFor(binding).map((row) => ids.has(row.id) && !row.scriptName.startsWith(prefix) ? { ...row, scriptName: prefix + row.scriptName } : row)
        }));
        await commit(changes);
        for (const change of changes) {
          const meta = scopeData(change.binding);
          if (!meta.prefixes.includes(prefix)) meta.prefixes.push(prefix);
          regroupToggleMemory(meta, change.rows);
        }
        return { changed: true, message: "\u5B9E\u9645\u6B63\u5219\u540D\u79F0\u5DF2\u4FDD\u5B58\uFF0C\u5206\u7EC4\u968F\u540D\u79F0\u66F4\u65B0\u3002" };
      }
      async function toggleGroup(binding, groupKey, onlyIds = null) {
        const rows = rowsFor(binding), meta = scopeData(binding);
        const originalGroup = buildRegexGroups(rows, meta.prefixes).find((item) => item.key === groupKey);
        const group = originalGroup && { ...originalGroup, rows: onlyIds ? originalGroup.rows.filter((row) => onlyIds.has(row.id)) : originalGroup.rows };
        if (!group?.rows.length) return { message: "\u8FD9\u4E2A\u5206\u7EC4\u6CA1\u6709\u6B63\u5219\u3002" };
        const ids = new Set(group.rows.map((row) => row.id));
        const currentlyEnabled = group.rows.filter((row) => !row.disabled).map((row) => row.id);
        if (currentlyEnabled.length) {
          await commit([{ binding, rows: rows.map((row) => ids.has(row.id) ? { ...row, disabled: true } : row) }], true);
          const previous = onlyIds ? (meta.toggleMemory[groupKey]?.enabledIds || []).filter((id) => !ids.has(id)) : [];
          meta.toggleMemory[groupKey] = { enabledIds: [...previous, ...currentlyEnabled] };
          saveConfig();
          return { changed: true, message: `\u5DF2\u5173\u95ED\u5206\u7EC4\uFF0C\u8BB0\u4F4F\u5173\u95ED\u524D\u5F00\u542F\u7684 ${currentlyEnabled.length} \u6761\u6B63\u5219\u3002` };
        }
        const remembered = meta.toggleMemory[groupKey]?.enabledIds;
        if (!remembered?.length) return { message: "\u6CA1\u6709\u5173\u95ED\u524D\u7684\u5F00\u542F\u8BB0\u5F55\u3002\u8BF7\u5148\u5355\u72EC\u5F00\u542F\u9700\u8981\u7684\u6B63\u5219\uFF0C\u7EC4\u5F00\u5173\u4E0D\u4F1A\u81EA\u52A8\u5168\u5F00\u3002" };
        const restoreIds = new Set(remembered.filter((id) => ids.has(id)));
        if (!restoreIds.size) return { message: "\u6B64\u524D\u5F00\u542F\u7684\u6B63\u5219\u5DF2\u4E0D\u5728\u8FD9\u4E2A\u5206\u7EC4\u4E2D\uFF0C\u4FDD\u6301\u5173\u95ED\u3002" };
        await commit([{ binding, rows: rows.map((row) => restoreIds.has(row.id) ? { ...row, disabled: false } : row) }], true);
        saveConfig();
        return { changed: true, message: `\u5DF2\u6062\u590D\u6B64\u524D\u5F00\u542F\u7684 ${restoreIds.size} \u6761\u6B63\u5219\uFF0C\u5176\u4F59\u4FDD\u6301\u5173\u95ED\u3002` };
      }
      async function deleteGroup(binding, ids, groupKey) {
        const before = structuredClone(rowsFor(binding)), removed = [], metadata = structuredClone(scopeData(binding));
        before.forEach((script, index) => {
          if (ids.has(script.id)) removed.push({ script, index });
        });
        const remaining = before.filter((script) => !ids.has(script.id));
        await commit([{ binding, rows: remaining }]);
        const meta = scopeData(binding);
        const stillExists = buildRegexGroups(remaining, meta.prefixes).some((group) => group.key === groupKey && group.rows.length);
        if (!stillExists) {
          meta.prefixes = meta.prefixes.filter((prefix) => splitRegexName(prefix, meta.prefixes).key !== groupKey);
          delete meta.expanded[groupKey];
          delete meta.toggleMemory[groupKey];
        } else if (meta.toggleMemory[groupKey]) {
          meta.toggleMemory[groupKey].enabledIds = meta.toggleMemory[groupKey].enabledIds.filter((id) => !ids.has(id));
        }
        config().undo = { entries: [{ binding, removed, metadata, groupKey }] };
        return { changed: !!removed.length, message: stillExists ? `\u5DF2\u5220\u9664\u672C\u7EC4\u7684 ${removed.length} \u6761\u6B63\u5219\uFF0C\u5176\u4F59\u4FDD\u7559\uFF0C\u53EF\u64A4\u9500\u3002` : `\u5DF2\u5220\u9664\u5206\u7EC4\u53CA ${removed.length} \u6761\u6B63\u5219\uFF0C\u53EF\u7528\u300C\u64A4\u9500\u4E0A\u6B21\u5220\u9664\u300D\u6062\u590D\u3002` };
      }
      async function dedupe() {
        const bindings = TYPES.flatMap((type) => {
          try {
            return [target(type)];
          } catch {
            return [];
          }
        });
        const entries = [], changes = [], checkedScopes = [];
        let skippedCount = 0;
        for (const binding of bindings) {
          const rows = rowsFor(binding), meta = scopeData(binding), resumeEnabledIds = /* @__PURE__ */ new Set();
          for (const group of buildRegexGroups(rows, meta.prefixes)) {
            if (group.rows.some((row) => !row.disabled)) continue;
            for (const id of meta.toggleMemory[group.key]?.enabledIds || []) resumeEnabledIds.add(id);
          }
          const { kept, removed, skipped } = deduplicateRegexes(rows, resumeEnabledIds);
          skippedCount += skipped;
          checkedScopes.push(`${LABEL[binding.type]} ${rows.length} \u6761`);
          if (removed.length) {
            entries.push({ binding, removed });
            changes.push({ binding, rows: kept });
          }
        }
        const checkedSummary = `\u5DF2\u68C0\u67E5${checkedScopes.join("\u3001")}`;
        const skippedSummary = skippedCount ? `\uFF1B${skippedCount} \u6761\u683C\u5F0F\u5F02\u5E38\u7684\u8BB0\u5F55\u4FDD\u7559` : "";
        if (!changes.length) return { message: `\u65E0\u91CD\u590D\u6B63\u5219\uFF1A${checkedSummary}${skippedSummary}\u3002\u542F\u505C\u53CA\u884C\u4E3A\u8BBE\u7F6E\u4E0D\u540C\u7684\u89C4\u5219\u4FDD\u7559\u3002` };
        await commit(changes, true);
        config().undo = { entries };
        saveConfig();
        return { changed: true, message: `\u53D1\u73B0\u5E76\u5220\u9664 ${entries.reduce((n, entry) => n + entry.removed.length, 0)} \u6761\u91CD\u590D\u6B63\u5219\uFF08${entries.map((entry) => `${LABEL[entry.binding.type]} ${entry.removed.length} \u6761`).join("\u3001")}\uFF09\uFF0C\u5404\u4F5C\u7528\u57DF\u4FDD\u7559\u6700\u65E9\u4E00\u6761\u3002\u53EF\u64A4\u9500${skippedSummary}\u3002` };
      }
      async function undoDelete() {
        const undo = config().undo;
        if (!undo?.entries?.length) throw new Error("\u6682\u65E0\u53EF\u64A4\u9500\u7684\u5220\u9664\u3002");
        const changes = [], restoreMemory = [];
        let restored = 0;
        for (const entry of undo.entries) {
          const rows = structuredClone(rowsFor(entry.binding)), ids = new Set(rows.map((row) => row.id)), remapped = /* @__PURE__ */ new Map();
          for (const item of entry.removed) {
            const script = structuredClone(item.script);
            if (ids.has(script.id)) script.id = uuidv4();
            remapped.set(item.script.id, script.id);
            rows.splice(Math.min(item.index, rows.length), 0, script);
            ids.add(script.id);
            restored++;
          }
          changes.push({ binding: entry.binding, rows });
          restoreMemory.push({ entry, remapped });
        }
        await commit(changes);
        for (const entry of undo.entries) if (entry.metadata) {
          const meta = scopeData(entry.binding);
          meta.prefixes = [.../* @__PURE__ */ new Set([...meta.prefixes, ...entry.metadata.prefixes])];
          Object.assign(meta.expanded, entry.metadata.expanded);
        }
        for (const { entry, remapped } of restoreMemory) {
          const saved = entry.metadata?.toggleMemory?.[entry.groupKey];
          if (!saved) continue;
          const meta = scopeData(entry.binding), current = meta.toggleMemory[entry.groupKey]?.enabledIds || [];
          meta.toggleMemory[entry.groupKey] = { enabledIds: [.../* @__PURE__ */ new Set([...current, ...saved.enabledIds.map((id) => remapped.get(id) || id)])] };
        }
        config().undo = null;
        return { changed: !!restored, message: `\u5DF2\u6062\u590D ${restored} \u6761\u6B63\u5219\u3002` };
      }
      async function applySearch(query) {
        const next = String(query ?? "");
        if (next === searchQuery) return;
        rememberSelection();
        closeSingleCopyMenu();
        searchQuery = next;
        searchExpanded.clear();
        if (!busy) await refreshNative(false);
      }
      const nativeSortStates = /* @__PURE__ */ new Map();
      let observer, renderTimer;
      let observedRoot = null;
      async function refreshFromNative(changed) {
        if (runtime.disposed) return;
        if (changed) {
          if (getCurrentChatId()) await reloadCurrentChat();
          else {
            const event = tavern.event_types?.CHAT_CHANGED;
            if (event) await tavern.eventSource.emit(event, getCurrentChatId());
          }
        } else {
          observer.disconnect();
          try {
            flattenNativeLists();
            enhanceRegexManager({ reload: refreshFromNative });
          } finally {
            watch();
          }
        }
      }
      observer = new HOST.MutationObserver((records) => {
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
        runtime.disposed = true;
        startup.cleanup();
        observer.disconnect();
        signal?.removeEventListener("abort", abort);
        HOST.clearTimeout(renderTimer);
        clearRootEvents();
        try {
          flattenNativeLists(true);
        } catch {
        }
        restoreNativeSorting();
        cleanupManagerChrome();
        toolbar?.remove();
        document.getElementById("rgm_helper_styles")?.remove();
        const root = document.getElementById("regex_container");
        root?.removeAttribute("data-rgm-busy");
        if (HOST[SLOT] === runtime) delete HOST[SLOT];
      };
      startup.setStatus("\u6B63\u5219\u7BA1\u7406\uFF1A\u5DF2\u52A0\u8F7D\uFF0C\u7B49\u5F85\u539F\u751F\u6B63\u5219\u9875\u9762\u2026");
      renderExisting();
      watch();
      return abort;
    } catch (error) {
      runtime.cleanup();
      throw error;
    }
  }

  // runtime/features/regex-grouping/entry.js
  var definition = Object.freeze({
    id: "regex.grouping",
    name: "\u6B63\u5219\u5206\u7EC4",
    version: "1.0.4",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: false,
    permissions: ["service:quick-ui"],
    async init(context) {
      const quickUI = context.services.get("quick-ui");
      const host = quickUI.node("div").ownerDocument.defaultView;
      if (!host?.document?.body || context.signal.aborted) throw new Error("\u6B63\u5219\u5206\u7EC4\u5BBF\u4E3B\u5C1A\u672A\u5C31\u7EEA\u3002");
      return await startRegexGrouping(host, context.signal);
    }
  });
  return __toCommonJS(entry_exports);
})();
