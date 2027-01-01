var TLEPackages;
(TLEPackages ||= {}).sessionMask = (() => {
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

  // runtime/features/session-mask/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/session-mask/index.js
  var PAGE_ID = "session.mask";
  var PLAN_STORAGE_KEY = "tle.maskHero.plans.v1";
  var ENABLED_STORAGE_KEY = "tle.maskHero.enabled";
  var STYLE_ID = "tle-session-mask-style";
  var STYLE_TEXT = `
#tle-welcome-mask[open] {
  display:flex; flex-direction:column; gap:8px; box-sizing:border-box; text-align:start;
  width:min(460px,calc(100vw - 16px)); height:min(80dvh,700px); min-height:0; min-width:0; overflow:hidden;
  color:var(--SmartThemeBodyColor,inherit); background:rgb(from var(--SmartThemeBlurTintColor,#282027) r g b / 1);
  box-shadow:none; backdrop-filter:none; -webkit-backdrop-filter:none;
}
#tle-welcome-mask::backdrop { background:rgb(0 0 0 / 40%); backdrop-filter:none; -webkit-backdrop-filter:none; }
#tle-welcome-mask > section { position:relative; min-height:0; min-width:0; }
#tle-welcome-mask [hidden] { display:none !important; }
[data-chat-tools-page="session.mask"] { flex: 1 1 auto; overflow-y: auto; }
[data-chat-tools-page="session.mask"] > .tle-mask-hero-description { display:block; margin-top:8px; font-size:.82em; line-height:1.45; opacity:.78; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-root { display:flex; flex-direction:column; gap:4px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-toolbar,
[data-chat-tools-page="session.mask"] .tle-mask-hero-actions,
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-row { display:flex; align-items:center; flex-wrap:wrap; gap:6px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-toolbar > select,
[data-chat-tools-page="session.mask"] .tle-mask-hero-toolbar > input { flex:1 1 120px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-section { display:flex; flex-direction:column; gap:7px; min-width:0; padding-top:8px; border-top:1px solid var(--SmartThemeBorderColor,currentColor); }
[data-chat-tools-page="session.mask"] .tle-mask-hero-section[hidden] { display:none !important; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-field { display:flex; flex-direction:column; gap:4px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-toolbar > .tle-mask-hero-field,
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-row > .tle-mask-hero-field { flex:1 1 140px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-toggle { display:inline-flex; align-items:center; gap:6px; width:fit-content; max-width:100%; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-field > input,
[data-chat-tools-page="session.mask"] .tle-mask-hero-field > textarea,
[data-chat-tools-page="session.mask"] .tle-mask-hero-floor-row > input,
[data-chat-tools-page="session.mask"] .tle-mask-hero-floor-row > textarea,
[data-chat-tools-page="session.mask"] .tle-mask-hero-text-row > input { width:100%; min-width:0; box-sizing:border-box; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-floor-row { display:grid; grid-template-columns:minmax(76px,.28fr) minmax(0,1fr) auto; align-items:start; gap:6px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-text-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto; grid-template-areas:'find replace remove' 'options options options'; align-items:center; gap:6px; min-width:0; padding:8px; border:1px solid var(--SmartThemeBorderColor,currentColor); border-radius:8px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-find { grid-area:find; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-replace { grid-area:replace; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-remove { grid-area:remove; align-self:start; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-options { grid-area:options; display:flex; align-items:center; flex-wrap:wrap; gap:8px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-options label { display:inline-flex; align-items:center; gap:4px; white-space:nowrap; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-scope-row { display:grid; grid-template-columns:minmax(0,1fr); gap:6px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-scope-row [hidden] { display:none !important; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-history { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card { display:flex; flex-direction:column; gap:5px; min-width:0; padding:6px; border:1px solid var(--SmartThemeBorderColor,currentColor); border-radius:8px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card > img { display:block; width:100%; aspect-ratio:1; object-fit:cover; border-radius:6px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card-name { overflow-wrap:anywhere; font-size:.78em; line-height:1.3; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card-actions { display:flex; gap:4px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card-actions > button { flex:1 1 0; min-width:0; padding-inline:5px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-file-input { position:absolute !important; width:1px !important; height:1px !important; opacity:0 !important; pointer-events:none !important; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-status { min-height:1.3em; color:var(--SmartThemeQuoteColor,inherit); font-size:.85em; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-note { font-size:.82em; line-height:1.45; opacity:.78; }
@media (max-width:480px) {
  [data-chat-tools-page="session.mask"] .tle-mask-hero-text-row { grid-template-columns:minmax(0,1fr) auto; grid-template-areas:'find remove' 'replace replace' 'options options'; align-items:start; }
  [data-chat-tools-page="session.mask"] .tle-mask-hero-floor-row { grid-template-columns:minmax(64px,.32fr) minmax(0,1fr) auto; }
  [data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-history { grid-template-columns:repeat(3,minmax(0,1fr)); }
}`;
  function createSessionMaskModule(context) {
    if (context?.apiVersion !== 3) throw new Error("Session Mask requires Core API v3.");
    const host = context.services.get("host");
    const HOST_WIN = host?.hostWindow;
    const HOST_DOC = host?.hostDocument;
    const performanceSampler = HOST_WIN?.__TLE_PERFORMANCE_SAMPLER_V1__ || null;
    const signal = context.signal;
    const registry = context.services.get("session-pages");
    const chatContext = context.services.get("chat-context");
    const assetStore = host?.getLegacyAssetStore?.();
    if (!signal || signal.aborted) throw new Error("Session Mask requires an active module AbortSignal.");
    if (!host?.getLegacyStorageItem || !host?.setLegacyStorageItem || !assetStore || !HOST_WIN || !HOST_DOC || !registry?.register || !registry?.setVisible || !chatContext?.getActive || !chatContext?.subscribeLifecycle) {
      throw new Error("Session Mask is missing a required Core API v3 service.");
    }
    const maskHeroRuntime = {
      plans: maskHeroLoadPlans(),
      draft: maskHeroCreateEmptyDraft(),
      selectedPlanId: "",
      status: "\u9009\u62E9\u6216\u7F16\u8F91\u65B9\u6848\u540E\uFF0C\u70B9\u51FB\u300C\u5E94\u7528\u300D\u5373\u53EF\u9884\u89C8\u3002",
      scopeExpanded: false,
      assetHistory: [],
      assetHistoryUrls: /* @__PURE__ */ new Map(),
      assetHistoryRequest: 0
    };
    const runtime = {
      observer: null,
      frame: 0,
      pendingMessages: /* @__PURE__ */ new Set(),
      pendingScopeChangeCount: 0,
      pendingFullScan: false,
      orderedChat: null,
      orderedMessages: [],
      messageIndexes: /* @__PURE__ */ new Map(),
      latestScopeMessages: /* @__PURE__ */ new Set(),
      textNodes: /* @__PURE__ */ new Map(),
      nameElements: /* @__PURE__ */ new Map(),
      floorElements: /* @__PURE__ */ new Map(),
      imageElements: /* @__PURE__ */ new Map(),
      objectUrls: /* @__PURE__ */ new Map(),
      assetHistory: [],
      assetHistoryUrls: /* @__PURE__ */ new Map(),
      assetHistoryRequest: 0,
      listeners: [],
      applyGeneration: 0,
      appliedConfig: null,
      appliedChatKey: ""
    };
    const state = { destroyed: false, chatTools: { maskHero: runtime } };
    let maskHeroEnabled = (() => {
      try {
        return host.getLegacyStorageItem(ENABLED_STORAGE_KEY) === "true";
      } catch {
        return false;
      }
    })();
    let pageRoot = null;
    let unregisterPage = null;
    let destroyed = false;
    const identity = () => typeof chatContext.getIdentity === "function" ? chatContext.getIdentity() : chatContext.getActive();
    let welcome = null;
    let welcomeObserver = null;
    let unsubscribeWelcome = null;
    let editor = null;
    let dialog = null;
    function getActiveChatActionContext() {
      const chat = identity();
      if (chat) return chat;
      return welcome?.isConnected && HOST_DOC.getElementById("chat")?.contains(welcome) ? { chatKey: "welcome", welcome } : null;
    }
    function closeWelcomeEditor() {
      if (!dialog) return;
      const current = dialog;
      dialog = null;
      if (editor && pageRoot) pageRoot.append(editor);
      if (current.open) current.close();
      current.remove();
      welcomeButton.setAttribute("aria-expanded", "false");
    }
    function openWelcomeEditor() {
      if (!maskHeroEnabled || destroyed || !editor || dialog || !welcome || getActiveChatActionContext()?.welcome !== welcome) return;
      const modal = maskHeroCreateNode("dialog", "popup");
      modal.id = "tle-welcome-mask";
      modal.setAttribute("aria-label", "\u6B22\u8FCE\u9875\u4F2A\u88C5\u4FA0");
      const heading = maskHeroCreateNode("header", "flex-container alignItemsCenter justifySpaceBetween");
      const close = maskHeroCreateNode("button", "menu_button menu_button_icon");
      close.type = "button";
      close.setAttribute("aria-label", "\u5173\u95ED\u4F2A\u88C5\u4FA0");
      close.append(maskHeroCreateNode("i", "fa-solid fa-xmark"));
      close.addEventListener("click", closeWelcomeEditor);
      heading.append(maskHeroCreateNode("strong", "", "\u4F2A\u88C5\u4FA0"), close);
      const page = maskHeroCreateNode("section");
      page.dataset.chatToolsPage = PAGE_ID;
      page.append(maskHeroCreateNode(
        "small",
        "tle-mask-hero-description",
        "\u4EC5\u5904\u7406\u6B22\u8FCE\u52A9\u624B\u7B2C 0 \u697C\u3002\u7528 Char \u8BBE\u7F6E\u540D\u79F0\u548C\u5934\u50CF\uFF0C\u6B63\u6587\u89C4\u5219\u4F5C\u7528\u4E8E\u95EE\u5019\u8BED\u3002\u8BB0\u5F55\u9884\u89C8\u4E0D\u53D8\uFF0C\u8FDB\u5165\u804A\u5929\u540E\u81EA\u52A8\u5378\u9664\u3002"
      ));
      modal.append(heading, page);
      modal.addEventListener("close", () => {
        if (dialog === modal) closeWelcomeEditor();
      });
      modal.addEventListener("click", (event) => {
        if (event.target !== modal) return;
        const rect = modal.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeWelcomeEditor();
      });
      HOST_DOC.body.append(modal);
      dialog = modal;
      page.append(editor);
      welcomeButton.setAttribute("aria-expanded", "true");
      try {
        modal.showModal();
      } catch (error) {
        closeWelcomeEditor();
        throw error;
      }
    }
    const welcomeButton = maskHeroCreateNode("button", "mes_button");
    welcomeButton.type = "button";
    welcomeButton.dataset.tleWelcomeMask = "";
    welcomeButton.title = "\u6253\u5F00\u4F2A\u88C5\u4FA0";
    welcomeButton.setAttribute("aria-label", welcomeButton.title);
    welcomeButton.setAttribute("aria-haspopup", "dialog");
    welcomeButton.setAttribute("aria-expanded", "false");
    welcomeButton.append(maskHeroCreateNode("i", "fa-solid fa-mask fa-fw fa-lg"));
    welcomeButton.addEventListener("click", openWelcomeEditor, { signal });
    function setWelcome(panel) {
      if (welcome !== panel) {
        closeWelcomeEditor();
        welcomeButton.remove();
        if (runtime.appliedChatKey === "welcome") {
          maskHeroClearEffects();
          maskHeroSetStatus("\u5DF2\u79BB\u5F00\u539F\u6B22\u8FCE\u9875\uFF0C\u4F2A\u88C5\u6548\u679C\u5DF2\u5378\u9664\u3002");
        }
        welcome = panel;
      }
      const header = panel?.querySelector(".welcomeHeaderTitle") || panel?.querySelector(".welcomeHeader");
      if (header && welcomeButton.parentNode !== header) header.append(welcomeButton);
    }
    function syncWelcome() {
      welcomeObserver?.disconnect();
      welcomeObserver = null;
      const chat = maskHeroEnabled && !destroyed && !identity() && HOST_DOC.getElementById("chat");
      if (!chat) {
        setWelcome(null);
        return;
      }
      let panel = null;
      for (const child of chat.children) {
        if (child.matches(".mes")) continue;
        panel = child.matches(".welcomePanel") ? child : [...child.querySelectorAll(".welcomePanel")].find((node) => !node.closest(".mes"));
        if (panel) break;
      }
      setWelcome(panel || null);
      welcomeObserver = new HOST_WIN.MutationObserver((records) => {
        if (welcome && chat.contains(welcome) && welcome.contains(welcomeButton)) {
          if (runtime.appliedChatKey === "welcome" && !chat.contains(runtime.orderedMessages[0])) {
            maskHeroClearEffects();
            maskHeroSetStatus("\u6B22\u8FCE\u52A9\u624B\u5DF2\u66F4\u6362\uFF0C\u8BF7\u91CD\u65B0\u5E94\u7528\u65B9\u6848\u3002");
          }
          return;
        }
        if (!welcome && !records.some((record) => [...record.addedNodes].some((node) => node.nodeType === 1 && !node.matches(".mes") && (node.matches(".welcomePanel") || node.querySelector(".welcomePanel"))))) return;
        syncWelcome();
      });
      if (!panel) {
        welcomeObserver.observe(chat, { childList: true, subtree: true });
      } else {
        for (let node = panel; node && node !== chat.parentNode; node = node.parentNode) {
          welcomeObserver.observe(node, { childList: true });
        }
      }
    }
    function watchWelcome() {
      if (!maskHeroEnabled || destroyed) {
        unsubscribeWelcome?.();
        unsubscribeWelcome = null;
      } else if (!unsubscribeWelcome) {
        unsubscribeWelcome = chatContext.subscribeLifecycle(syncWelcome);
      }
      syncWelcome();
    }
    const notify = (kind, message) => {
      try {
        host.notify(kind, String(message || ""), "\u4F2A\u88C5\u4FA0");
      } catch (error) {
        try {
          HOST_WIN.console?.error?.("[TLE \u4F2A\u88C5\u4FA0]", error);
        } catch {
        }
      }
    };
    function maskHeroIsUnsafeRegex(pattern) {
      const value = String(pattern || "");
      if (value.length > 256) return true;
      if (/\\[1-9]/.test(value)) return true;
      if (/\([^)]*[+*{][^)]*\)[+*{]/.test(value)) return true;
      if (/\([^)]*\|[^)]*\)[+*{]/.test(value)) return true;
      return false;
    }
    function maskHeroApplyTextRules(text, rules) {
      const original = String(text ?? "");
      if (!original || original.length > 2e4 || !Array.isArray(rules) || !rules.length) return original;
      const matches = [];
      for (let ruleIndex = 0; ruleIndex < rules.length; ruleIndex++) {
        const rule = rules[ruleIndex] || {};
        const find = String(rule.find ?? "");
        if (!find) continue;
        const replacement = String(rule.replace ?? "");
        let expression;
        if (rule.regex) {
          if (maskHeroIsUnsafeRegex(find)) continue;
          try {
            expression = new RegExp(find, rule.caseInsensitive ? "gi" : "g");
          } catch {
            continue;
          }
          if (expression.test("")) continue;
          expression.lastIndex = 0;
        } else {
          const escaped = find.replace(/[.*+?^\x24{}()|[\]\\]/g, (character) => "\\" + character);
          try {
            expression = new RegExp(escaped, rule.caseInsensitive ? "gi" : "g");
          } catch {
            continue;
          }
        }
        let match;
        while (match = expression.exec(original)) {
          if (!match[0].length) {
            expression.lastIndex += 1;
            continue;
          }
          matches.push({ start: match.index, end: match.index + match[0].length, replacement, ruleIndex });
        }
      }
      if (!matches.length) return original;
      matches.sort((a, b) => a.start - b.start || a.ruleIndex - b.ruleIndex || b.end - a.end);
      const output = [];
      let cursor = 0;
      for (const match of matches) {
        if (match.start < cursor) continue;
        output.push(original.slice(cursor, match.start), match.replacement);
        cursor = match.end;
      }
      if (cursor === 0) return original;
      output.push(original.slice(cursor));
      return output.join("");
    }
    function maskHeroIsWithinScope(scopeConfig, message, index, total) {
      const mode = String(scopeConfig?.mode || "all");
      if (mode === "all") return true;
      if (mode === "latest") {
        const count = Math.max(1, Number(scopeConfig?.count) || 5);
        return index >= Math.max(0, total - count);
      }
      if (mode === "range") {
        const floor = Number(message?.getAttribute?.("mesid") ?? message?.dataset?.mesid);
        const start = Number(scopeConfig?.start), end = Number(scopeConfig?.end);
        return Number.isInteger(floor) && Number.isInteger(start) && Number.isInteger(end) && floor >= start && floor <= end;
      }
      return false;
    }
    function maskHeroValidateDraft(draft) {
      if (!draft || typeof draft !== "object") throw new Error("\u6253\u7801\u65B9\u6848\u683C\u5F0F\u65E0\u6548\u3002");
      if (String(draft.userName || "").length > 100 || String(draft.charName || "").length > 100) {
        throw new Error("\u540D\u79F0\u66FF\u6362\u5185\u5BB9\u6700\u591A 100 \u4E2A\u5B57\u7B26\u3002");
      }
      const floors = Array.isArray(draft.floorRules) ? draft.floorRules : [];
      const rules = Array.isArray(draft.textRules) ? draft.textRules : [];
      if (floors.length > 30) throw new Error("\u6307\u5B9A\u697C\u5C42\u89C4\u5219\u6700\u591A 30 \u6761\u3002");
      if (rules.length > 50) throw new Error("\u6B63\u6587\u66FF\u6362\u89C4\u5219\u6700\u591A 50 \u6761\u3002");
      const seenFloors = /* @__PURE__ */ new Set();
      for (const rule of floors) {
        if (rule?.floor === "" || rule?.floor === null || rule?.floor === void 0) {
          throw new Error("\u8BF7\u4E3A\u6BCF\u6761\u697C\u5C42\u66FF\u6362\u89C4\u5219\u586B\u5199\u697C\u5C42\u53F7\u3002");
        }
        const floor = Number(rule.floor);
        if (!Number.isInteger(floor) || floor < 0 || floor > 1e5) throw new Error("\u697C\u5C42\u53F7\u5FC5\u987B\u662F 0\u2013100000 \u7684\u6574\u6570\u3002");
        if (seenFloors.has(floor)) throw new Error("\u540C\u4E00\u4E2A\u697C\u5C42\u4E0D\u80FD\u91CD\u590D\u8BBE\u7F6E\u6574\u4F53\u66FF\u6362\u89C4\u5219\u3002");
        seenFloors.add(floor);
        if (String(rule?.replace ?? "").length > 5e3) throw new Error("\u5355\u6761\u697C\u5C42\u66FF\u6362\u5185\u5BB9\u6700\u591A 5000 \u4E2A\u5B57\u7B26\u3002");
      }
      const globalScope = draft.globalScope && typeof draft.globalScope === "object" ? draft.globalScope : {};
      const globalScopeMode = String(globalScope.mode || "all");
      if (!["all", "latest", "range"].includes(globalScopeMode)) throw new Error("\u7EDF\u4E00\u4F5C\u7528\u8303\u56F4\u65E0\u6548\u3002");
      if (globalScopeMode === "latest") {
        const count = Number(globalScope.count);
        if (!Number.isInteger(count) || count < 1 || count > 1e5) throw new Error("\u6700\u65B0\u5C42\u6570\u5FC5\u987B\u662F 1\u2013100000 \u7684\u6574\u6570\u3002");
      }
      if (globalScopeMode === "range") {
        if (globalScope.start === "" || globalScope.end === "" || globalScope.start === null || globalScope.end === null || globalScope.start === void 0 || globalScope.end === void 0) throw new Error("\u8BF7\u586B\u5199\u7EDF\u4E00\u4F5C\u7528\u8303\u56F4\u7684\u8D77\u59CB\u548C\u7ED3\u675F\u697C\u5C42\u3002");
        const start = Number(globalScope.start), end = Number(globalScope.end);
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > 1e5) {
          throw new Error("\u7EDF\u4E00\u4F5C\u7528\u8303\u56F4\u5FC5\u987B\u662F\u6709\u6548\u7684\u697C\u5C42\u533A\u95F4\uFF0C\u4E14\u8D77\u59CB\u697C\u5C42\u4E0D\u80FD\u5927\u4E8E\u7ED3\u675F\u697C\u5C42\u3002");
        }
      }
      const bodyRule = draft.bodyRule && typeof draft.bodyRule === "object" ? draft.bodyRule : {};
      if (bodyRule.enabled !== void 0 && typeof bodyRule.enabled !== "boolean") throw new Error("\u6B63\u6587\u6574\u4F53\u66FF\u6362\u5F00\u5173\u65E0\u6548\u3002");
      if (String(bodyRule.replace ?? "").length > 5e3) throw new Error("\u6B63\u6587\u6574\u4F53\u66FF\u6362\u5185\u5BB9\u6700\u591A 5000 \u4E2A\u5B57\u7B26\u3002");
      for (const rule of rules) {
        const find = String(rule?.find ?? "");
        if (!find) continue;
        if (find.length > (rule.regex ? 256 : 500)) throw new Error("\u67E5\u627E\u5185\u5BB9\u8FC7\u957F\uFF0C\u8BF7\u7F29\u77ED\u89C4\u5219\u3002");
        if (String(rule?.replace ?? "").length > 2e3) throw new Error("\u5355\u6761\u6B63\u6587\u66FF\u6362\u5185\u5BB9\u6700\u591A 2000 \u4E2A\u5B57\u7B26\u3002");
        if (rule.regex) {
          if (maskHeroIsUnsafeRegex(find)) throw new Error("\u8BE5\u6B63\u5219\u5305\u542B\u9AD8\u98CE\u9669\u7ED3\u6784\u6216\u8D85\u8FC7\u957F\u5EA6\u9650\u5236\uFF0C\u8BF7\u7B80\u5316\u8868\u8FBE\u5F0F\u3002");
          let expression;
          try {
            expression = new RegExp(find, "g");
          } catch (error) {
            throw new Error("\u6B63\u5219\u8868\u8FBE\u5F0F\u65E0\u6548\uFF1A" + (error?.message || error));
          }
          if (expression.test("")) throw new Error("\u6B63\u5219\u4E0D\u80FD\u5339\u914D\u7A7A\u5B57\u7B26\u4E32\uFF0C\u4EE5\u514D\u4EA7\u751F\u5927\u91CF\u65E0\u610F\u4E49\u5339\u914D\u3002");
        }
      }
      return true;
    }
    function maskHeroCreateEmptyDraft() {
      return {
        name: "",
        userName: "",
        charName: "",
        globalScope: { mode: "latest", count: 5, start: "", end: "" },
        bodyRule: { enabled: false, replace: "[\u6B63\u6587\u5DF2\u9690\u85CF]" },
        floorRules: [],
        textRules: [],
        avatarAssets: { user: "", char: "" },
        avatarNames: { user: "", char: "" }
      };
    }
    function maskHeroNormalizePlan(raw) {
      if (!raw || typeof raw !== "object") return null;
      const empty = maskHeroCreateEmptyDraft();
      const legacyBodyScope = String(raw.bodyRule?.scope || "none");
      const legacyScope = ["all", "latest", "range"].includes(legacyBodyScope) ? legacyBodyScope : "all";
      const globalScopeSource = raw.globalScope && typeof raw.globalScope === "object" ? raw.globalScope : {
        mode: legacyScope,
        count: raw.bodyRule?.count ?? empty.globalScope.count,
        start: raw.bodyRule?.start ?? "",
        end: raw.bodyRule?.end ?? ""
      };
      const globalScopeMode = ["all", "latest", "range"].includes(globalScopeSource.mode) ? globalScopeSource.mode : "all";
      const draft = {
        id: String(raw.id || ""),
        name: String(raw.name || "").slice(0, 40),
        userName: String(raw.userName || "").slice(0, 100),
        charName: String(raw.charName || "").slice(0, 100),
        globalScope: {
          mode: globalScopeMode,
          count: String(globalScopeSource.count ?? empty.globalScope.count),
          start: String(globalScopeSource.start ?? ""),
          end: String(globalScopeSource.end ?? "")
        },
        bodyRule: {
          enabled: typeof raw.bodyRule?.enabled === "boolean" ? raw.bodyRule.enabled : ["all", "latest", "range"].includes(legacyBodyScope),
          replace: String(raw.bodyRule?.replace ?? "[\u6B63\u6587\u5DF2\u9690\u85CF]").slice(0, 5e3)
        },
        floorRules: Array.isArray(raw.floorRules) ? raw.floorRules.slice(0, 30).map((rule) => ({
          floor: String(rule?.floor ?? ""),
          replace: String(rule?.replace ?? "").slice(0, 5e3)
        })) : empty.floorRules,
        textRules: Array.isArray(raw.textRules) ? raw.textRules.slice(0, 50).map((rule) => ({
          find: String(rule?.find ?? "").slice(0, 500),
          replace: String(rule?.replace ?? "").slice(0, 2e3),
          regex: Boolean(rule?.regex),
          caseInsensitive: Boolean(rule?.caseInsensitive)
        })) : empty.textRules,
        avatarAssets: {
          user: String(raw.avatarAssets?.user || ""),
          char: String(raw.avatarAssets?.char || "")
        },
        avatarNames: {
          user: String(raw.avatarNames?.user || ""),
          char: String(raw.avatarNames?.char || "")
        }
      };
      return draft.id && draft.name ? draft : null;
    }
    function maskHeroLoadPlans() {
      try {
        const raw = JSON.parse(host.getLegacyStorageItem(PLAN_STORAGE_KEY) || "[]");
        return Array.isArray(raw) ? raw.map(maskHeroNormalizePlan).filter(Boolean).slice(0, 30) : [];
      } catch {
        return [];
      }
    }
    function maskHeroPersistPlans() {
      try {
        host.setLegacyStorageItem(PLAN_STORAGE_KEY, JSON.stringify(maskHeroRuntime.plans));
      } catch {
        throw new Error("\u6253\u7801\u65B9\u6848\u4FDD\u5B58\u5931\u8D25\uFF1A\u672C\u5730\u5B58\u50A8\u7A7A\u95F4\u4E0D\u8DB3\u6216\u4E0D\u53EF\u7528\u3002");
      }
    }
    function maskHeroCreateNode(tag, className = "", text = "") {
      const node = HOST_DOC.createElement(tag);
      if (className) node.className = className;
      if (text !== void 0 && text !== null) node.textContent = String(text);
      return node;
    }
    function maskHeroCreateButton(label, action, extra = {}) {
      const button = maskHeroCreateNode("button", "menu_button", label);
      button.type = "button";
      button.dataset.maskHeroAction = action;
      if (extra.title) button.title = extra.title;
      if (extra.index !== void 0) button.dataset.index = String(extra.index);
      return button;
    }
    function maskHeroCreateField(labelText, field, value, type = "text") {
      const label = maskHeroCreateNode("label", "tle-mask-hero-field");
      label.append(maskHeroCreateNode("span", "", labelText));
      const input = HOST_DOC.createElement(type === "textarea" ? "textarea" : "input");
      input.className = "text_pole";
      if (type === "textarea") input.rows = 2;
      else input.type = type;
      input.dataset.maskField = field;
      input.value = String(value ?? "");
      label.append(input);
      return label;
    }
    function maskHeroSetStatus(message) {
      maskHeroRuntime.status = String(message || "");
      const status = editor?.querySelector("[data-mask-hero-status]");
      if (status) status.textContent = maskHeroRuntime.status;
    }
    function maskHeroReadDraftFromUI() {
      const root = editor;
      if (!root) return maskHeroRuntime.draft;
      const current = maskHeroRuntime.draft || maskHeroCreateEmptyDraft();
      const draft = {
        ...current,
        name: root.querySelector('[data-mask-field="planName"]')?.value || "",
        userName: root.querySelector('[data-mask-field="userName"]')?.value || "",
        charName: root.querySelector('[data-mask-field="charName"]')?.value || "",
        globalScope: {
          mode: root.querySelector('[data-mask-global-scope-field="mode"]')?.value || current.globalScope?.mode || "all",
          count: root.querySelector('[data-mask-global-scope-field="count"]')?.value ?? current.globalScope?.count ?? 5,
          start: root.querySelector('[data-mask-global-scope-field="start"]')?.value ?? current.globalScope?.start ?? "",
          end: root.querySelector('[data-mask-global-scope-field="end"]')?.value ?? current.globalScope?.end ?? ""
        },
        bodyRule: {
          enabled: Boolean(root.querySelector('[data-mask-body-field="enabled"]')?.checked ?? current.bodyRule?.enabled),
          replace: root.querySelector('[data-mask-body-field="replace"]')?.value ?? current.bodyRule?.replace ?? "[\u6B63\u6587\u5DF2\u9690\u85CF]"
        },
        floorRules: [...root.querySelectorAll("[data-mask-floor-row]")].map((row) => ({
          floor: row.querySelector('[data-mask-floor-field="floor"]')?.value ?? "",
          replace: row.querySelector('[data-mask-floor-field="replace"]')?.value ?? ""
        })).filter((rule) => rule.floor !== "" || rule.replace !== ""),
        textRules: [...root.querySelectorAll("[data-mask-text-row]")].map((row) => ({
          find: row.querySelector('[data-mask-text-field="find"]')?.value || "",
          replace: row.querySelector('[data-mask-text-field="replace"]')?.value || "",
          regex: Boolean(row.querySelector('[data-mask-text-field="regex"]')?.checked),
          caseInsensitive: Boolean(row.querySelector('[data-mask-text-field="caseInsensitive"]')?.checked)
        })).filter((rule) => rule.find)
      };
      maskHeroRuntime.draft = draft;
      return draft;
    }
    function maskHeroRenderPage() {
      const root = editor;
      if (!root) return;
      if (!maskHeroEnabled) {
        root.replaceChildren(maskHeroCreateNode("p", "tle-mask-hero-note", "\u8BF7\u5148\u5728 TLE \u5F15\u64CE\u9762\u677F\u4E2D\u542F\u7528\u4F2A\u88C5\u4FA0\u3002"));
        return;
      }
      const draft = maskHeroRuntime.draft || maskHeroCreateEmptyDraft();
      const toolbar = maskHeroCreateNode("div", "tle-mask-hero-toolbar");
      const select = HOST_DOC.createElement("select");
      select.className = "text_pole";
      select.dataset.maskPlanSelect = "";
      const emptyOption = HOST_DOC.createElement("option");
      emptyOption.value = "";
      emptyOption.textContent = "\u5F53\u524D\u7F16\u8F91\u5185\u5BB9\uFF08\u672A\u9009\u62E9\u65B9\u6848\uFF09";
      select.append(emptyOption);
      for (const plan of maskHeroRuntime.plans) {
        const option = HOST_DOC.createElement("option");
        option.value = plan.id;
        option.textContent = plan.name;
        select.append(option);
      }
      select.value = maskHeroRuntime.selectedPlanId || "";
      const nameInput = HOST_DOC.createElement("input");
      nameInput.className = "text_pole";
      nameInput.type = "text";
      nameInput.maxLength = 40;
      nameInput.placeholder = "\u65B9\u6848\u540D\u79F0";
      nameInput.dataset.maskField = "planName";
      nameInput.value = draft.name || "";
      toolbar.append(select, nameInput);
      const actions = maskHeroCreateNode("div", "tle-mask-hero-actions");
      const scopeToggle = maskHeroCreateButton("\u5E94\u7528\u8303\u56F4", "toggle-scope", { title: "\u5C55\u5F00\u6216\u6536\u8D77\u7EDF\u4E00\u4F5C\u7528\u8303\u56F4\u8BBE\u7F6E" });
      scopeToggle.setAttribute("aria-expanded", String(Boolean(maskHeroRuntime.scopeExpanded)));
      scopeToggle.setAttribute("aria-controls", "tle-mask-hero-scope-panel");
      actions.append(
        maskHeroCreateButton("\u5E94\u7528", "apply"),
        maskHeroCreateButton("\u5378\u9664", "restore"),
        maskHeroCreateButton("\u4FDD\u5B58\u65B9\u6848", "save"),
        maskHeroCreateButton("\u5220\u9664\u65B9\u6848", "delete"),
        scopeToggle
      );
      const status = maskHeroCreateNode("div", "tle-mask-hero-status", maskHeroRuntime.status);
      status.dataset.maskHeroStatus = "";
      const globalScope = draft.globalScope || maskHeroCreateEmptyDraft().globalScope;
      const bodyRule = draft.bodyRule || maskHeroCreateEmptyDraft().bodyRule;
      const createMaskInput = (labelText, field, value, type, dataKey) => {
        const label = maskHeroCreateNode("label", "tle-mask-hero-field");
        label.append(maskHeroCreateNode("span", "", labelText));
        const input = HOST_DOC.createElement(type === "textarea" ? "textarea" : "input");
        input.className = "text_pole";
        if (type === "textarea") input.rows = 2;
        else input.type = type;
        input.dataset[dataKey] = field;
        input.value = String(value ?? "");
        label.append(input);
        return label;
      };
      const scopeSection = maskHeroCreateNode("section", "tle-mask-hero-section");
      scopeSection.id = "tle-mask-hero-scope-panel";
      scopeSection.dataset.maskScopePanel = "";
      scopeSection.hidden = !maskHeroRuntime.scopeExpanded;
      scopeSection.append(maskHeroCreateNode("strong", "", "\u7EDF\u4E00\u4F5C\u7528\u8303\u56F4"));
      const scopeRow = maskHeroCreateNode("div", "tle-mask-hero-scope-row");
      const scopeLabel = maskHeroCreateNode("label", "tle-mask-hero-field");
      scopeLabel.append(maskHeroCreateNode("span", "", "\u4F5C\u7528\u8303\u56F4"));
      const scopeSelect = HOST_DOC.createElement("select");
      scopeSelect.className = "text_pole";
      scopeSelect.dataset.maskGlobalScopeField = "mode";
      for (const [value, label] of [
        ["all", "\u5168\u90E8\u697C\u5C42"],
        ["latest", "\u6700\u65B0 N \u5C42"],
        ["range", "\u6307\u5B9A\u697C\u5C42\u8303\u56F4"]
      ]) {
        const option = HOST_DOC.createElement("option");
        option.value = value;
        option.textContent = label;
        scopeSelect.append(option);
      }
      scopeSelect.value = globalScope.mode || "all";
      scopeLabel.append(scopeSelect);
      scopeRow.append(scopeLabel);
      const countField = createMaskInput("\u6700\u65B0 N \u5C42", "count", globalScope.count ?? 5, "number", "maskGlobalScopeField");
      countField.dataset.maskGlobalScopeCountWrap = "";
      countField.hidden = globalScope.mode !== "latest";
      const countInput = countField.querySelector("input");
      if (countInput) {
        countInput.min = "1";
        countInput.max = "100000";
        countInput.step = "1";
      }
      const rangeFields = maskHeroCreateNode("div", "tle-mask-hero-scope-row");
      rangeFields.dataset.maskGlobalScopeRangeWrap = "";
      rangeFields.hidden = globalScope.mode !== "range";
      rangeFields.append(
        createMaskInput("\u8D77\u59CB\u697C\u5C42\uFF08\u542B\uFF09", "start", globalScope.start, "number", "maskGlobalScopeField"),
        createMaskInput("\u7ED3\u675F\u697C\u5C42\uFF08\u542B\uFF09", "end", globalScope.end, "number", "maskGlobalScopeField")
      );
      for (const input of rangeFields.querySelectorAll("input")) {
        input.min = "0";
        input.max = "100000";
        input.step = "1";
      }
      scopeSection.append(
        scopeRow,
        countField,
        rangeFields,
        maskHeroCreateNode(
          "small",
          "tle-mask-hero-note",
          "\u6B64\u8303\u56F4\u7EDF\u4E00\u7EA6\u675F\u540D\u79F0\u3001\u5934\u50CF\u3001\u6B63\u6587\u6574\u4F53\u66FF\u6362\u3001\u6B63\u6587\u5C40\u90E8\u66FF\u6362\u53CA\u5355\u72EC\u697C\u5C42\u89C4\u5219\uFF1B\u9ED8\u8BA4\u5168\u90E8\u697C\u5C42\u3002\u6700\u65B0 N \u5C42\u6309\u5F53\u524D\u804A\u5929\u4E2D\u7684 User / Char \u6D88\u606F\u52A8\u6001\u8BA1\u7B97\uFF0C\u7CFB\u7EDF\u6D88\u606F\u4E0D\u8BA1\u5165\uFF1B\u6307\u5B9A\u697C\u5C42\u8303\u56F4\u6309 mesid \u542B\u9996\u5C3E\u3002\u9009\u62E9\u8303\u56F4\u4E0D\u4F1A\u81EA\u52A8\u5F00\u542F\u4EFB\u4F55\u6253\u7801\u529F\u80FD\u3002"
        )
      );
      const nameSection = maskHeroCreateNode("section", "tle-mask-hero-section");
      nameSection.append(maskHeroCreateNode("strong", "", "\u540D\u79F0\u66FF\u6362"));
      const nameFields = maskHeroCreateNode("div", "tle-mask-hero-toolbar");
      nameFields.append(
        maskHeroCreateField("User \u540D\u79F0 \u2192", "userName", draft.userName),
        maskHeroCreateField("Char \u540D\u79F0 \u2192", "charName", draft.charName)
      );
      nameSection.append(nameFields);
      const bodySection = maskHeroCreateNode("section", "tle-mask-hero-section");
      bodySection.append(maskHeroCreateNode("strong", "", "\u6B63\u6587\u6574\u4F53\u66FF\u6362"));
      const bodyEnabledLabel = maskHeroCreateNode("label", "tle-mask-hero-toggle");
      const bodyEnabled = HOST_DOC.createElement("input");
      bodyEnabled.type = "checkbox";
      bodyEnabled.checked = Boolean(bodyRule.enabled);
      bodyEnabled.dataset.maskBodyField = "enabled";
      bodyEnabledLabel.append(bodyEnabled, HOST_DOC.createTextNode("\u542F\u7528\u6B63\u6587\u6574\u4F53\u66FF\u6362"));
      const replacementField = createMaskInput("\u66FF\u6362\u540E\u663E\u793A", "replace", bodyRule.replace, "textarea", "maskBodyField");
      bodySection.append(
        bodyEnabledLabel,
        replacementField,
        maskHeroCreateNode("small", "tle-mask-hero-note", "\u53EA\u6709\u52FE\u9009\u542F\u7528\u540E\u624D\u4F1A\u66FF\u6362\u6B63\u6587\uFF1B\u672A\u542F\u7528\u65F6\uFF0C\u540D\u79F0\u3001\u5934\u50CF\u6216\u6B63\u6587\u5C40\u90E8\u89C4\u5219\u4ECD\u53EF\u72EC\u7ACB\u5DE5\u4F5C\u3002")
      );
      const floorSection = maskHeroCreateNode("section", "tle-mask-hero-section");
      floorSection.append(maskHeroCreateNode("strong", "", "\u5355\u72EC\u697C\u5C42\u66FF\u6362\uFF08\u53EF\u9009\uFF09"));
      const floorRows = maskHeroCreateNode("div");
      (draft.floorRules || []).forEach((rule, index) => {
        const row = maskHeroCreateNode("div", "tle-mask-hero-floor-row");
        row.dataset.maskFloorRow = "";
        const floor = HOST_DOC.createElement("input");
        floor.className = "text_pole";
        floor.type = "number";
        floor.min = "0";
        floor.max = "100000";
        floor.placeholder = "\u697C\u5C42\u53F7";
        floor.dataset.maskFloorField = "floor";
        floor.value = String(rule.floor ?? "");
        const replacement = HOST_DOC.createElement("textarea");
        replacement.className = "text_pole";
        replacement.rows = 2;
        replacement.placeholder = "\u8BE5\u697C\u5C42\u663E\u793A\u4E3A\u2026";
        replacement.dataset.maskFloorField = "replace";
        replacement.value = String(rule.replace ?? "");
        row.append(floor, replacement, maskHeroCreateButton("\xD7", "remove-floor", { title: "\u5220\u9664\u6B64\u697C\u5C42\u89C4\u5219", index }));
        floorRows.append(row);
      });
      floorSection.append(
        maskHeroCreateNode("small", "tle-mask-hero-note", "\u5355\u72EC\u697C\u5C42\u89C4\u5219\u53EA\u5728\u4E0A\u65B9\u7EDF\u4E00\u4F5C\u7528\u8303\u56F4\u5185\u751F\u6548\uFF1B\u540C\u4E00\u697C\u5C42\u547D\u4E2D\u65F6\uFF0C\u4F7F\u7528\u8FD9\u91CC\u7684\u66FF\u6362\u5185\u5BB9\u3002"),
        floorRows,
        maskHeroCreateButton("\u6DFB\u52A0\u5355\u72EC\u697C\u5C42\u89C4\u5219", "add-floor")
      );
      const textSection = maskHeroCreateNode("section", "tle-mask-hero-section");
      textSection.append(maskHeroCreateNode("strong", "", "\u6B63\u6587\u5C40\u90E8\u66FF\u6362"));
      const textRows = maskHeroCreateNode("div");
      (draft.textRules || []).forEach((rule, index) => {
        const row = maskHeroCreateNode("div", "tle-mask-hero-text-row");
        row.dataset.maskTextRow = "";
        const find = HOST_DOC.createElement("input");
        find.className = "text_pole tle-mask-hero-rule-find";
        find.type = "text";
        find.placeholder = "\u67E5\u627E\u5185\u5BB9";
        find.dataset.maskTextField = "find";
        find.value = String(rule.find ?? "");
        const replacement = HOST_DOC.createElement("input");
        replacement.className = "text_pole tle-mask-hero-rule-replace";
        replacement.type = "text";
        replacement.placeholder = "\u66FF\u6362\u4E3A";
        replacement.dataset.maskTextField = "replace";
        replacement.value = String(rule.replace ?? "");
        const options = maskHeroCreateNode("div", "tle-mask-hero-rule-options");
        const regexLabel = maskHeroCreateNode("label");
        const regex = HOST_DOC.createElement("input");
        regex.type = "checkbox";
        regex.checked = Boolean(rule.regex);
        regex.dataset.maskTextField = "regex";
        regexLabel.append(regex, HOST_DOC.createTextNode("\u6B63\u5219"));
        const caseLabel = maskHeroCreateNode("label");
        const caseInsensitive = HOST_DOC.createElement("input");
        caseInsensitive.type = "checkbox";
        caseInsensitive.checked = Boolean(rule.caseInsensitive);
        caseInsensitive.dataset.maskTextField = "caseInsensitive";
        caseLabel.append(caseInsensitive, HOST_DOC.createTextNode("\u5FFD\u7565\u5927\u5C0F\u5199"));
        options.append(regexLabel, caseLabel);
        const remove = maskHeroCreateButton("\xD7", "remove-text", { title: "\u5220\u9664\u6B64\u89C4\u5219", index });
        remove.classList.add("tle-mask-hero-rule-remove");
        row.append(find, replacement, remove, options);
        textRows.append(row);
      });
      textSection.append(textRows, maskHeroCreateButton("\u6DFB\u52A0\u66FF\u6362\u89C4\u5219", "add-text"));
      const avatarSection = maskHeroCreateNode("section", "tle-mask-hero-section");
      avatarSection.append(maskHeroCreateNode("strong", "", "\u5934\u50CF\u8986\u76D6"));
      for (const type of ["user", "char"]) {
        const row = maskHeroCreateNode("div", "tle-mask-hero-avatar-row");
        const label = maskHeroCreateNode("label", "tle-mask-hero-field");
        label.append(maskHeroCreateNode("span", "", type === "user" ? "User \u5934\u50CF" : "Char \u5934\u50CF"));
        const file = HOST_DOC.createElement("input");
        file.type = "file";
        file.className = "tle-mask-hero-file-input";
        file.accept = "image/png,image/jpeg,image/webp,image/gif,image/avif";
        file.dataset.maskAvatarType = type;
        file.setAttribute("aria-label", (type === "user" ? "User" : "Char") + " \u5934\u50CF\u56FE\u7247\u6587\u4EF6");
        label.append(file);
        row.append(label);
        const note2 = maskHeroCreateNode(
          "small",
          "tle-mask-hero-note",
          draft.avatarAssets?.[type] ? "\u5DF2\u9009\u56FE\u7247\uFF1A" + (draft.avatarNames?.[type] || "\u672C\u5730\u56FE\u7247") : "\u5C1A\u672A\u9009\u62E9\u56FE\u7247"
        );
        row.append(note2);
        const upload = maskHeroCreateButton("\u4E0A\u4F20\u56FE\u7247", "upload-avatar", { title: "\u9009\u62E9\u672C\u5730\u56FE\u7247" });
        upload.dataset.avatarType = type;
        row.append(upload);
        const clear = maskHeroCreateButton("\u6E05\u9664", "clear-avatar", { title: "\u6E05\u9664\u5934\u50CF\u8986\u76D6" });
        clear.dataset.avatarType = type;
        row.append(clear);
        avatarSection.append(row);
      }
      const historyHeading = maskHeroCreateNode("strong", "", "\u6700\u8FD1\u4E0A\u4F20\u7684\u56FE\u7247\uFF08\u6700\u591A 6 \u5F20\uFF09");
      const historyNote = maskHeroCreateNode("small", "tle-mask-hero-note", "\u70B9\u51FB\u56FE\u7247\u4E0B\u65B9\u7684 User / Char \u6309\u94AE\u5373\u53EF\u590D\u7528\uFF0C\u4E0D\u5FC5\u91CD\u590D\u4E0A\u4F20\u3002");
      const history = maskHeroCreateNode("div", "tle-mask-hero-avatar-history");
      history.dataset.maskAvatarHistory = "";
      history.textContent = "\u6B63\u5728\u8BFB\u53D6\u672C\u673A\u56FE\u7247\u8BB0\u5F55\u2026";
      avatarSection.append(historyHeading, historyNote, history);
      const note = maskHeroCreateNode(
        "p",
        "tle-mask-hero-note",
        "\u4EC5\u66F4\u6539\u5F53\u524D\u9875\u9762\u7684\u6D88\u606F\u663E\u793A\u3002\u539F\u59CB\u804A\u5929\u6587\u4EF6\u3001\u89D2\u8272\u5361\u548C\u6D88\u606F\u6570\u636E\u4E0D\u4F1A\u88AB\u5199\u5165\uFF1B\u5C40\u90E8\u66FF\u6362\u9010\u4E2A\u6587\u672C\u8282\u70B9\u6267\u884C\uFF0C\u4E0D\u8DE8\u5BCC\u6587\u672C\u6807\u7B7E\u62FC\u63A5\uFF1B\u66FF\u6362\u7ED3\u679C\u4E0D\u4F1A\u518D\u6B21\u53C2\u4E0E\u540E\u7EED\u89C4\u5219\u3002\u5934\u50CF\u6587\u4EF6\u4FDD\u5B58\u5728\u672C\u673A IndexedDB\u3002"
      );
      root.replaceChildren(toolbar, actions, scopeSection, status, nameSection, bodySection, floorSection, textSection, avatarSection, note);
      void maskHeroRenderAssetHistory();
    }
    function maskHeroSyncTabVisibility() {
      registry.setVisible(PAGE_ID, maskHeroEnabled);
    }
    function maskHeroLoadSelectedPlan(planId) {
      maskHeroRuntime.applyGeneration += 1;
      maskHeroRuntime.scopeExpanded = false;
      maskHeroRuntime.selectedPlanId = String(planId || "");
      const plan = maskHeroRuntime.plans.find((item) => item.id === maskHeroRuntime.selectedPlanId);
      if (plan) {
        maskHeroRuntime.draft = {
          ...maskHeroCreateEmptyDraft(),
          ...plan,
          globalScope: { ...plan.globalScope || maskHeroCreateEmptyDraft().globalScope },
          bodyRule: { ...plan.bodyRule || maskHeroCreateEmptyDraft().bodyRule },
          floorRules: plan.floorRules.map((rule) => ({ ...rule })),
          textRules: plan.textRules.map((rule) => ({ ...rule })),
          avatarAssets: { ...plan.avatarAssets },
          avatarNames: { ...plan.avatarNames }
        };
        maskHeroSetStatus("\u5DF2\u8F7D\u5165\u65B9\u6848\uFF1A" + plan.name);
      } else {
        maskHeroRuntime.draft = maskHeroCreateEmptyDraft();
        maskHeroSetStatus("\u5F53\u524D\u7F16\u8F91\u5185\u5BB9\u5C1A\u672A\u4FDD\u5B58\u4E3A\u65B9\u6848\u3002");
      }
      maskHeroRenderPage();
    }
    async function maskHeroStoreAsset(record) {
      return await assetStore.put(record);
    }
    async function maskHeroGetAsset(id) {
      if (!id) return null;
      return await assetStore.get(id) || null;
    }
    async function maskHeroRenderAssetHistory() {
      const container = editor?.querySelector("[data-mask-avatar-history]");
      if (!container) return;
      const requestId = ++maskHeroRuntime.assetHistoryRequest;
      try {
        const records = await assetStore.list();
        records.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0) || String(b.id).localeCompare(String(a.id)));
        const recent = records.filter((record) => record?.id && record.blob).slice(0, 6);
        if (requestId !== maskHeroRuntime.assetHistoryRequest || !container.isConnected) return;
        maskHeroRuntime.assetHistory = recent;
        const activeIds = new Set(recent.map((record) => record.id));
        for (const [id, url] of maskHeroRuntime.assetHistoryUrls) {
          if (activeIds.has(id)) continue;
          try {
            HOST_WIN.URL.revokeObjectURL(url);
          } catch {
          }
          maskHeroRuntime.assetHistoryUrls.delete(id);
        }
        if (!recent.length) {
          container.replaceChildren(maskHeroCreateNode("small", "tle-mask-hero-note", "\u6682\u65E0\u4E0A\u4F20\u8BB0\u5F55\u3002\u4E0A\u4F20\u7684\u56FE\u7247\u4F1A\u81EA\u52A8\u4FDD\u7559\u6700\u8FD1 6 \u5F20\u3002"));
          return;
        }
        const fragment = HOST_DOC.createDocumentFragment();
        for (const record of recent) {
          let url = maskHeroRuntime.assetHistoryUrls.get(record.id);
          if (!url) {
            url = HOST_WIN.URL.createObjectURL(record.blob);
            maskHeroRuntime.assetHistoryUrls.set(record.id, url);
          }
          const card = maskHeroCreateNode("div", "tle-mask-hero-avatar-card");
          const image = HOST_DOC.createElement("img");
          image.src = url;
          image.alt = record.name || "\u672C\u5730\u5934\u50CF";
          image.loading = "lazy";
          const name = maskHeroCreateNode("small", "tle-mask-hero-avatar-card-name", record.name || "\u672C\u5730\u56FE\u7247");
          name.title = record.name || "\u672C\u5730\u56FE\u7247";
          const actions = maskHeroCreateNode("div", "tle-mask-hero-avatar-card-actions");
          for (const type of ["user", "char"]) {
            const button = maskHeroCreateButton(type === "user" ? "User" : "Char", "use-avatar", {
              title: "\u5C06\u6B64\u56FE\u7247\u7528\u4E8E " + (type === "user" ? "User" : "Char") + " \u5934\u50CF"
            });
            button.dataset.assetId = record.id;
            button.dataset.avatarType = type;
            actions.append(button);
          }
          card.append(image, name, actions);
          fragment.append(card);
        }
        container.replaceChildren(fragment);
      } catch (error) {
        if (requestId === maskHeroRuntime.assetHistoryRequest && container.isConnected) {
          container.replaceChildren(maskHeroCreateNode(
            "small",
            "tle-mask-hero-note",
            "\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\u56FE\u7247\u5386\u53F2\uFF1A" + (error?.message || "\u672C\u5730\u5B58\u50A8\u4E0D\u53EF\u7528\u3002")
          ));
        }
      }
    }
    async function maskHeroUseRecentAsset(id, type) {
      if (!id || !["user", "char"].includes(type)) return;
      maskHeroReadDraftFromUI();
      const record = maskHeroRuntime.assetHistory.find((item) => item.id === id) || await maskHeroGetAsset(id);
      if (!record?.blob) throw new Error("\u8FD9\u5F20\u5386\u53F2\u56FE\u7247\u5DF2\u4E0D\u53EF\u7528\uFF0C\u8BF7\u91CD\u65B0\u4E0A\u4F20\u3002");
      maskHeroRuntime.applyGeneration += 1;
      maskHeroRuntime.draft.avatarAssets[type] = id;
      maskHeroRuntime.draft.avatarNames[type] = record.name || "\u672C\u5730\u56FE\u7247";
      maskHeroRenderPage();
      maskHeroSetStatus("\u5DF2\u5C06\u5386\u53F2\u56FE\u7247\u8BBE\u4E3A " + (type === "user" ? "User" : "Char") + " \u5934\u50CF\uFF1B\u4FDD\u5B58\u65B9\u6848\u540E\u53EF\u957F\u671F\u590D\u7528\u3002");
    }
    function maskHeroClearAssetHistoryPreviews() {
      maskHeroRuntime.assetHistoryRequest += 1;
      for (const url of maskHeroRuntime.assetHistoryUrls.values()) {
        try {
          HOST_WIN.URL.revokeObjectURL(url);
        } catch {
        }
      }
      maskHeroRuntime.assetHistoryUrls.clear();
      maskHeroRuntime.assetHistory = [];
    }
    async function maskHeroDeleteAsset(id) {
      if (!id) return;
      await assetStore.delete(id);
    }
    async function maskHeroCleanupUnusedAssets() {
      try {
        const used = /* @__PURE__ */ new Set();
        for (const plan of maskHeroRuntime.plans) {
          for (const id of Object.values(plan.avatarAssets || {})) if (id) used.add(id);
        }
        const records = await assetStore.list();
        const recentIds = new Set(records.slice().sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)).slice(0, 6).map((record) => record.id));
        for (const record of records) if (!used.has(record.id) && !recentIds.has(record.id)) await maskHeroDeleteAsset(record.id);
      } catch (error) {
        console.warn("[TLE Mask Hero] \u5934\u50CF\u8D44\u6E90\u6E05\u7406\u5931\u8D25", error);
      }
    }
    async function maskHeroHandleAvatarInput(input) {
      const type = input?.dataset?.maskAvatarType;
      const file = input?.files?.[0];
      if (!["user", "char"].includes(type) || !file) return;
      const selectedPlanId = maskHeroRuntime.selectedPlanId;
      const draftGeneration = state.chatTools.maskHero.applyGeneration;
      maskHeroReadDraftFromUI();
      if (!/^image\/(png|jpeg|webp|gif|avif)$/i.test(file.type || "")) {
        maskHeroSetStatus("\u5934\u50CF\u4EC5\u652F\u6301 PNG\u3001JPEG\u3001WebP\u3001GIF \u6216 AVIF \u56FE\u7247\u3002");
        input.value = "";
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        maskHeroSetStatus("\u5355\u5F20\u5934\u50CF\u56FE\u7247\u4E0D\u80FD\u8D85\u8FC7 5 MB\u3002");
        input.value = "";
        return;
      }
      try {
        const id = "mask-" + (HOST_WIN.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
        await maskHeroStoreAsset({ id, blob: file.slice(0, file.size, file.type), type: file.type, name: file.name || "avatar", createdAt: Date.now() });
        if (!maskHeroEnabled || selectedPlanId !== maskHeroRuntime.selectedPlanId || draftGeneration !== state.chatTools.maskHero.applyGeneration) {
          await maskHeroDeleteAsset(id);
          return;
        }
        maskHeroReadDraftFromUI();
        maskHeroRuntime.draft.avatarAssets[type] = id;
        maskHeroRuntime.draft.avatarNames[type] = file.name || "\u672C\u5730\u56FE\u7247";
        maskHeroSetStatus((type === "user" ? "User" : "Char") + " \u5934\u50CF\u5DF2\u4FDD\u5B58\u5230\u672C\u673A\uFF1B\u4FDD\u5B58\u65B9\u6848\u540E\u4F1A\u957F\u671F\u4FDD\u7559\u3002");
        maskHeroRenderPage();
      } catch (error) {
        maskHeroSetStatus(error?.message || "\u5934\u50CF\u4FDD\u5B58\u5931\u8D25\u3002");
      } finally {
        input.value = "";
      }
    }
    function isWelcomeAssistant(message) {
      return message.matches('.mes[mesid="0"]') && !message.matches('.is_user, [is_user="true"], [data-is-user="true"], .is_system, [is_system="true"]') && !message.closest(".welcomePanel") && !message.parentElement?.closest(".mes");
    }
    function maskHeroMessageKind(message) {
      if (!message) return "";
      if (runtime.appliedChatKey === "welcome") return isWelcomeAssistant(message) ? "char" : "";
      if (message.classList.contains("is_system") || message.getAttribute("is_system") === "true") return "";
      if (message.classList.contains("is_user") || message.getAttribute("is_user") === "true" || message.dataset.isUser === "true") return "user";
      return "char";
    }
    function maskHeroApplyNameReplacement(element, replacement) {
      if (!element) return;
      const records = state.chatTools.maskHero.nameElements;
      const previous = records.get(element);
      const replacementText = String(replacement ?? "");
      if (previous && element.contains(previous.appliedNode) && previous.appliedNode.nodeValue === replacementText) {
        if (element.childNodes.length === 1) return;
        const original2 = HOST_DOC.createDocumentFragment();
        for (const child of [...element.childNodes]) {
          if (child === previous.appliedNode) original2.appendChild(previous.original);
          else original2.appendChild(child);
        }
        const appliedNode2 = HOST_DOC.createTextNode(replacementText);
        element.replaceChildren(appliedNode2);
        records.set(element, { original: original2, appliedNode: appliedNode2 });
        return;
      }
      if (previous) records.delete(element);
      const original = HOST_DOC.createDocumentFragment();
      while (element.firstChild) original.appendChild(element.firstChild);
      const appliedNode = HOST_DOC.createTextNode(replacementText);
      element.appendChild(appliedNode);
      records.set(element, { original, appliedNode });
    }
    function maskHeroRestoreNameReplacement(element) {
      const records = state.chatTools.maskHero.nameElements;
      const record = records.get(element);
      if (!record) return;
      if (element && record.appliedNode && [...element.childNodes].includes(record.appliedNode)) {
        const before = [];
        const after = [];
        let passed = false;
        for (const child of [...element.childNodes]) {
          if (child === record.appliedNode) {
            passed = true;
            continue;
          }
          (passed ? after : before).push(child);
        }
        element.replaceChildren(...before, record.original, ...after);
      }
      records.delete(element);
    }
    function maskHeroApplyTextNode(node, rules) {
      if (!node || !node.isConnected || !node.nodeValue) return;
      const parent = node.parentElement;
      if (!parent || parent.closest('script,style,textarea,input,button,pre,code,[contenteditable="true"],[data-tle-mask-hero-ui]')) return;
      const records = state.chatTools.maskHero.textNodes;
      const previous = records.get(node);
      const original = previous && node.nodeValue === previous.applied ? previous.original : node.nodeValue;
      const output = maskHeroApplyTextRules(original, rules);
      if (output !== original) {
        records.set(node, { original, applied: output });
        if (node.nodeValue !== output) node.nodeValue = output;
      } else if (previous) {
        if (node.nodeValue === previous.applied) node.nodeValue = original;
        records.delete(node);
      }
    }
    function maskHeroRestoreTextNodes(body) {
      if (!body) return;
      const records = state.chatTools.maskHero.textNodes;
      if (!records.size) return;
      const walker = HOST_DOC.createTreeWalker(body, HOST_WIN.NodeFilter.SHOW_TEXT);
      let node;
      while (node = walker.nextNode()) {
        const record = records.get(node);
        if (!record) continue;
        if (node.nodeValue === record.applied) node.nodeValue = record.original;
        records.delete(node);
      }
    }
    function maskHeroApplyImage(img, objectUrl) {
      const records = state.chatTools.maskHero.imageElements;
      const previous = records.get(img);
      const current = {
        src: img.getAttribute("src"),
        srcset: img.getAttribute("srcset"),
        sizes: img.getAttribute("sizes"),
        alt: img.getAttribute("alt")
      };
      if (previous && current.src === previous.appliedSrc) return;
      records.set(img, { original: current, appliedSrc: objectUrl });
      img.setAttribute("src", objectUrl);
      img.removeAttribute("srcset");
    }
    function maskHeroRestoreImage(img) {
      const records = state.chatTools.maskHero.imageElements;
      const record = records.get(img);
      if (!record) return;
      if (img && img.getAttribute("src") === record.appliedSrc) {
        for (const key of ["src", "srcset", "sizes", "alt"]) {
          const value = record.original[key];
          if (value === null || value === void 0) img.removeAttribute(key);
          else img.setAttribute(key, value);
        }
      }
      records.delete(img);
    }
    function maskHeroApplyFloorReplacement(body, replacement) {
      const records = state.chatTools.maskHero.floorElements;
      const previous = records.get(body);
      const replacementText = String(replacement ?? "");
      if (previous && body.contains(previous.appliedNode) && previous.appliedNode.nodeValue === replacementText) {
        if (body.childNodes.length === 1) return;
        const original2 = HOST_DOC.createDocumentFragment();
        for (const child of [...body.childNodes]) {
          if (child === previous.appliedNode) original2.appendChild(previous.original);
          else original2.appendChild(child);
        }
        const appliedNode2 = HOST_DOC.createTextNode(replacementText);
        body.replaceChildren(appliedNode2);
        body.setAttribute("data-tle-mask-floor", "true");
        records.set(body, { original: original2, appliedNode: appliedNode2 });
        return;
      }
      if (previous) records.delete(body);
      const original = HOST_DOC.createDocumentFragment();
      while (body.firstChild) original.appendChild(body.firstChild);
      const appliedNode = HOST_DOC.createTextNode(replacementText);
      body.appendChild(appliedNode);
      body.setAttribute("data-tle-mask-floor", "true");
      records.set(body, { original, appliedNode });
    }
    function maskHeroRestoreFloorReplacement(body) {
      const records = state.chatTools.maskHero.floorElements;
      const record = records.get(body);
      if (!record) {
        body?.removeAttribute?.("data-tle-mask-floor");
        return;
      }
      if (body && record.appliedNode && [...body.childNodes].includes(record.appliedNode)) {
        const before = [];
        const after = [];
        let passed = false;
        for (const child of [...body.childNodes]) {
          if (child === record.appliedNode) {
            passed = true;
            continue;
          }
          (passed ? after : before).push(child);
        }
        body.replaceChildren(...before, record.original, ...after);
      }
      body?.removeAttribute?.("data-tle-mask-floor");
      records.delete(body);
    }
    function maskHeroRestoreMessage(message) {
      if (!message) return;
      const name = message.querySelector(".mes_block > .ch_name .name_text");
      if (name) maskHeroRestoreNameReplacement(name);
      const body = message.querySelector(".mes_text");
      if (body) {
        if (body.hasAttribute("data-tle-mask-floor")) maskHeroRestoreFloorReplacement(body);
        maskHeroRestoreTextNodes(body);
      }
      for (const img of message.querySelectorAll(".mesAvatarWrapper img, .avatar img")) maskHeroRestoreImage(img);
    }
    function maskHeroProcessChat(targetMessages = null, scopeChangeCount = 0) {
      const incremental = targetMessages instanceof Set && targetMessages.size <= 64 && scopeChangeCount <= 32;
      const run = () => maskHeroProcessChatImpl(targetMessages, scopeChangeCount);
      const label = incremental ? "session.mask.incremental" : "session.mask.full-chat-scan";
      return performanceSampler?.measure ? performanceSampler.measure(label, run) : run();
    }
    function maskHeroProcessChatImpl(targetMessages = null, scopeChangeCount = 0) {
      const runtime2 = state.chatTools.maskHero;
      const config = runtime2.appliedConfig;
      if (!maskHeroEnabled || !config) return;
      const context2 = getActiveChatActionContext();
      if (!context2 || runtime2.appliedChatKey && context2.chatKey !== runtime2.appliedChatKey) {
        maskHeroClearEffects();
        maskHeroSetStatus("\u5DF2\u5207\u6362\u6216\u79BB\u5F00\u804A\u5929\uFF0C\u6253\u7801\u6548\u679C\u5DF2\u81EA\u52A8\u5378\u9664\u3002");
        return;
      }
      const chat = HOST_DOC.getElementById("chat");
      if (!chat) return;
      const globalScope = config.globalScope || { mode: "all" };
      const bodyRule = config.bodyRule || { enabled: false, replace: "[\u6B63\u6587\u5DF2\u9690\u85CF]" };
      const floorRules = Array.isArray(config.floorRules) ? config.floorRules : [];
      const textRules = Array.isArray(config.textRules) ? config.textRules : [];
      let pending = targetMessages instanceof Set ? new Set(targetMessages) : null;
      if (pending && (pending.size > 64 || scopeChangeCount > 32)) pending = null;
      const latestMode = globalScope.mode === "latest";
      let allMessages = null;
      let messages;
      let indexByMessage = null;
      if (pending === null) {
        allMessages = maskHeroRebuildMessageOrder(chat);
        messages = allMessages;
        if (latestMode) {
          const count = Math.max(1, Number(globalScope.count) || 5);
          runtime2.latestScopeMessages = new Set(allMessages.slice(Math.max(0, allMessages.length - count)));
        } else {
          runtime2.latestScopeMessages.clear();
        }
      } else if (latestMode) {
        const hadCachedOrder = runtime2.orderedChat === chat && Array.isArray(runtime2.orderedMessages) && runtime2.messageIndexes;
        allMessages = maskHeroGetMessageOrder(chat);
        if (!hadCachedOrder) {
          messages = allMessages;
          const count = Math.max(1, Number(globalScope.count) || 5);
          runtime2.latestScopeMessages = new Set(allMessages.slice(Math.max(0, allMessages.length - count)));
        } else {
          indexByMessage = runtime2.messageIndexes;
          const selected = new Set([...pending].filter((message) => indexByMessage.has(message)));
          if (scopeChangeCount > 0) {
            const count = Math.max(1, Number(globalScope.count) || 5);
            const scopeStart = Math.max(0, allMessages.length - count);
            const nextScopeMessages = new Set(allMessages.slice(scopeStart));
            for (const message of runtime2.latestScopeMessages) {
              if (!nextScopeMessages.has(message)) selected.add(message);
            }
            for (const message of nextScopeMessages) {
              if (!runtime2.latestScopeMessages.has(message)) selected.add(message);
            }
            runtime2.latestScopeMessages = nextScopeMessages;
          }
          messages = [...selected];
        }
      } else {
        runtime2.latestScopeMessages.clear();
        messages = [...pending].filter((message) => chat.contains(message) && maskHeroMessageKind(message));
      }
      const totalMessages = latestMode ? allMessages?.length || 0 : 0;
      for (let messageIndex = 0; messageIndex < messages.length; messageIndex++) {
        const message = messages[messageIndex];
        const kind = maskHeroMessageKind(message);
        if (!kind) continue;
        const currentIndex = latestMode ? indexByMessage ? indexByMessage.get(message) : messageIndex : 0;
        if (latestMode && currentIndex === void 0) continue;
        const inScope = maskHeroIsWithinScope(globalScope, message, currentIndex, totalMessages);
        const nameReplacement = kind === "user" ? config.userName : config.charName;
        const name = message.querySelector(".mes_block > .ch_name .name_text");
        if (name) {
          if (inScope && nameReplacement) maskHeroApplyNameReplacement(name, nameReplacement);
          else maskHeroRestoreNameReplacement(name);
        }
        const floor = Number(message.getAttribute("mesid") ?? message.dataset.mesid);
        const floorRule = floorRules.find((rule) => Number(rule.floor) === floor);
        const body = message.querySelector(".mes_text");
        if (body) {
          if (!inScope) {
            if (body.hasAttribute("data-tle-mask-floor")) maskHeroRestoreFloorReplacement(body);
            maskHeroRestoreTextNodes(body);
          } else if (floorRule) {
            maskHeroApplyFloorReplacement(body, floorRule.replace);
          } else if (bodyRule.enabled) {
            maskHeroApplyFloorReplacement(body, bodyRule.replace);
          } else {
            if (body.hasAttribute("data-tle-mask-floor")) maskHeroRestoreFloorReplacement(body);
            if (textRules.length) {
              const walker = HOST_DOC.createTreeWalker(body, HOST_WIN.NodeFilter.SHOW_TEXT);
              let node;
              while (node = walker.nextNode()) maskHeroApplyTextNode(node, textRules);
            } else {
              maskHeroRestoreTextNodes(body);
            }
          }
        }
        const avatarUrl = inScope ? runtime2.objectUrls.get(kind) : "";
        const avatars = [...message.querySelectorAll(".mesAvatarWrapper img, .avatar img")];
        if (avatarUrl) {
          for (const img of avatars) maskHeroApplyImage(img, avatarUrl);
        } else {
          for (const img of avatars) maskHeroRestoreImage(img);
        }
      }
    }
    function maskHeroRebuildMessageOrder(chat) {
      const runtime2 = state.chatTools.maskHero;
      const selector = runtime2.appliedChatKey === "welcome" ? '.mes[mesid="0"]' : ".mes";
      const messages = [...chat.querySelectorAll(selector)].filter((message) => maskHeroMessageKind(message));
      runtime2.orderedChat = chat;
      runtime2.orderedMessages = messages;
      runtime2.messageIndexes = new Map(messages.map((message, index) => [message, index]));
      return messages;
    }
    function maskHeroGetMessageOrder(chat) {
      const runtime2 = state.chatTools.maskHero;
      if (runtime2.orderedChat !== chat || !Array.isArray(runtime2.orderedMessages) || !runtime2.messageIndexes) {
        return maskHeroRebuildMessageOrder(chat);
      }
      return runtime2.orderedMessages;
    }
    function maskHeroRemoveOrderedMessage(message) {
      const runtime2 = state.chatTools.maskHero;
      const index = runtime2.messageIndexes.get(message);
      if (index === void 0) return;
      runtime2.orderedMessages.splice(index, 1);
      runtime2.messageIndexes.delete(message);
      for (let current = index; current < runtime2.orderedMessages.length; current++) {
        runtime2.messageIndexes.set(runtime2.orderedMessages[current], current);
      }
    }
    function maskHeroInsertOrderedMessage(message, chat) {
      const runtime2 = state.chatTools.maskHero;
      if (!message || !chat.contains(message) || !maskHeroMessageKind(message)) return;
      if (runtime2.messageIndexes.has(message)) maskHeroRemoveOrderedMessage(message);
      const ordered = runtime2.orderedMessages;
      let low = 0;
      let high = ordered.length;
      while (low < high) {
        const middle = low + high >> 1;
        const relation = ordered[middle].compareDocumentPosition(message);
        if (relation & HOST_WIN.Node.DOCUMENT_POSITION_FOLLOWING) low = middle + 1;
        else high = middle;
      }
      ordered.splice(low, 0, message);
      for (let current = low; current < ordered.length; current++) {
        runtime2.messageIndexes.set(ordered[current], current);
      }
    }
    function maskHeroUpdateMessageOrder(chat, addedMessages, removedMessages) {
      const runtime2 = state.chatTools.maskHero;
      if (runtime2.orderedChat !== chat || !Array.isArray(runtime2.orderedMessages) || !runtime2.messageIndexes) return;
      for (const message of removedMessages) maskHeroRemoveOrderedMessage(message);
      const candidates = /* @__PURE__ */ new Set();
      for (const message of addedMessages) if (chat.contains(message)) candidates.add(message);
      for (const message of removedMessages) if (chat.contains(message)) candidates.add(message);
      const sorted = [...candidates].sort((left, right) => {
        if (left === right) return 0;
        return left.compareDocumentPosition(right) & HOST_WIN.Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
      for (const message of sorted) maskHeroInsertOrderedMessage(message, chat);
    }
    function maskHeroScheduleProcess(messages = null, scopeChangeCount = 0) {
      const runtime2 = state.chatTools.maskHero;
      if (!runtime2.appliedConfig || state.destroyed) return;
      if (messages === null) runtime2.pendingFullScan = true;
      else for (const message of messages) runtime2.pendingMessages.add(message);
      runtime2.pendingScopeChangeCount += Math.max(0, Number(scopeChangeCount) || 0);
      if (runtime2.frame) return;
      runtime2.frame = HOST_WIN.requestAnimationFrame(() => {
        runtime2.frame = 0;
        const fullScan = runtime2.pendingFullScan || runtime2.pendingMessages.size > 64 || runtime2.pendingScopeChangeCount > 32;
        const pending = fullScan ? null : new Set(runtime2.pendingMessages);
        const pendingScopeChangeCount = runtime2.pendingScopeChangeCount;
        runtime2.pendingMessages.clear();
        runtime2.pendingScopeChangeCount = 0;
        runtime2.pendingFullScan = false;
        maskHeroProcessChat(pending, pendingScopeChangeCount);
      });
    }
    function maskHeroBindChatEvents() {
      const runtime2 = state.chatTools.maskHero;
      if (runtime2.listeners.length || signal.aborted) return;
      const unsubscribe = chatContext.subscribeLifecycle((event) => {
        if (!runtime2.appliedConfig) return;
        const type = event?.type || "";
        if (!["chat-changed", "chat-loaded", "chat-root-changed"].includes(type)) return;
        if (runtime2.appliedChatKey === "welcome" && getActiveChatActionContext()?.welcome) return;
        const chatKey = event?.chatKey || "";
        if (!chatKey || chatKey !== runtime2.appliedChatKey) {
          maskHeroClearEffects();
          maskHeroSetStatus("\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u539F\u804A\u5929\u7684\u6253\u7801\u6548\u679C\u5DF2\u81EA\u52A8\u5378\u9664\u3002");
        }
      });
      if (typeof unsubscribe === "function") runtime2.listeners.push({ unsubscribe });
    }
    function maskHeroObserveChat() {
      const runtime2 = state.chatTools.maskHero;
      runtime2.observer?.disconnect();
      runtime2.observer = null;
      maskHeroBindChatEvents();
      const chat = HOST_DOC.getElementById("chat");
      if (!chat) return;
      const collectMessages = (node, target) => {
        if (!node || node.nodeType !== 1) return 0;
        let count = 0;
        const addMessage = (message) => {
          if (!maskHeroMessageKind(message)) return;
          if (!target.has(message)) {
            target.add(message);
            count++;
          }
        };
        if (node.matches?.(".mes")) addMessage(node);
        node.querySelectorAll?.(".mes").forEach(addMessage);
        return count;
      };
      const onMaskChatMutations = (records) => {
        if (!runtime2.appliedConfig || state.destroyed) return;
        const changedMessages = /* @__PURE__ */ new Set();
        const addedMessages = /* @__PURE__ */ new Set();
        const removedMessages = /* @__PURE__ */ new Set();
        let scopeChangeCount = 0;
        for (const record of records) {
          const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
          const message = target?.closest?.(".mes");
          if (message && maskHeroMessageKind(message)) changedMessages.add(message);
          if (record.type !== "childList") continue;
          for (const node of record.addedNodes) scopeChangeCount += collectMessages(node, addedMessages);
          for (const node of record.removedNodes) scopeChangeCount += collectMessages(node, removedMessages);
        }
        for (const message of addedMessages) changedMessages.add(message);
        maskHeroUpdateMessageOrder(chat, addedMessages, removedMessages);
        for (const message of removedMessages) {
          if (!chat.contains(message)) {
            maskHeroRestoreMessage(message);
            changedMessages.delete(message);
          } else {
            changedMessages.add(message);
          }
        }
        if (changedMessages.size || scopeChangeCount) {
          maskHeroScheduleProcess(changedMessages, scopeChangeCount);
        }
      };
      runtime2.observer = new HOST_WIN.MutationObserver(
        performanceSampler?.wrapObserver("session.mask.chat", onMaskChatMutations) || onMaskChatMutations
      );
      const observed = runtime2.appliedChatKey === "welcome" ? runtime2.orderedMessages[0] : chat;
      if (observed) runtime2.observer.observe(observed, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["src", "srcset"]
      });
    }
    function maskHeroClearEffects() {
      const runtime2 = state.chatTools.maskHero;
      runtime2.applyGeneration += 1;
      runtime2.observer?.disconnect();
      runtime2.observer = null;
      if (runtime2.frame) HOST_WIN.cancelAnimationFrame(runtime2.frame);
      runtime2.frame = 0;
      runtime2.pendingMessages?.clear();
      runtime2.pendingScopeChangeCount = 0;
      runtime2.pendingFullScan = false;
      runtime2.orderedChat = null;
      runtime2.orderedMessages.length = 0;
      runtime2.messageIndexes.clear();
      runtime2.latestScopeMessages.clear();
      for (const listener of runtime2.listeners.splice(0)) {
        try {
          if (typeof listener.unsubscribe === "function") listener.unsubscribe();
          else if (typeof listener.source?.removeListener === "function") listener.source.removeListener(listener.type, listener.handler);
          else listener.source?.off?.(listener.type, listener.handler);
        } catch {
        }
      }
      for (const [node, record] of runtime2.textNodes) {
        if (node && node.nodeValue === record.applied) node.nodeValue = record.original;
      }
      runtime2.textNodes.clear();
      for (const element of [...runtime2.nameElements.keys()]) maskHeroRestoreNameReplacement(element);
      runtime2.nameElements.clear();
      for (const element of [...runtime2.floorElements.keys()]) maskHeroRestoreFloorReplacement(element);
      runtime2.floorElements.clear();
      for (const img of [...runtime2.imageElements.keys()]) maskHeroRestoreImage(img);
      runtime2.imageElements.clear();
      for (const url of runtime2.objectUrls.values()) {
        try {
          HOST_WIN.URL.revokeObjectURL(url);
        } catch {
        }
      }
      runtime2.objectUrls.clear();
      runtime2.appliedConfig = null;
      runtime2.appliedChatKey = "";
    }
    async function maskHeroApplyDraft() {
      if (!maskHeroEnabled) throw new Error("\u8BF7\u5148\u5728 TLE \u5F15\u64CE\u9762\u677F\u542F\u7528\u4F2A\u88C5\u4FA0\u3002");
      const draft = maskHeroReadDraftFromUI();
      maskHeroValidateDraft(draft);
      const context2 = getActiveChatActionContext();
      const chat = HOST_DOC.getElementById("chat");
      if (!context2 || !chat || Boolean(dialog) !== Boolean(context2.welcome)) {
        throw new Error("\u9875\u9762\u5DF2\u5207\u6362\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u4F2A\u88C5\u4FA0\u3002");
      }
      if (context2.welcome) {
        const assistant = [...chat.querySelectorAll('.mes[mesid="0"]')].find(isWelcomeAssistant);
        if (!assistant) throw new Error("\u6B22\u8FCE\u52A9\u624B\u5C1A\u672A\u663E\u793A\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002");
        if (!maskHeroIsWithinScope(draft.globalScope, assistant, 0, 1)) {
          throw new Error("\u6B22\u8FCE\u52A9\u624B\u662F\u7B2C 0 \u697C\uFF0C\u8BF7\u5C06\u5E94\u7528\u8303\u56F4\u8BBE\u4E3A\u5305\u542B\u7B2C 0 \u697C\u3002");
        }
      }
      maskHeroClearEffects();
      const applyGeneration = state.chatTools.maskHero.applyGeneration;
      try {
        for (const type of context2.welcome ? ["char"] : ["user", "char"]) {
          const assetId = draft.avatarAssets?.[type];
          if (!assetId) continue;
          const asset = await maskHeroGetAsset(assetId);
          if (!maskHeroEnabled || state.chatTools.maskHero.applyGeneration !== applyGeneration) {
            throw new Error("\u4F2A\u88C5\u4FA0\u72B6\u6001\u5DF2\u6539\u53D8\uFF0C\u5DF2\u53D6\u6D88\u65E7\u7684\u5E94\u7528\u64CD\u4F5C\u3002");
          }
          if (!asset?.blob) throw new Error((type === "user" ? "User" : "Char") + " \u5934\u50CF\u6587\u4EF6\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u56FE\u7247\u3002");
          const url = HOST_WIN.URL.createObjectURL(asset.blob);
          state.chatTools.maskHero.objectUrls.set(type, url);
        }
        const latestContext = getActiveChatActionContext();
        if (!maskHeroEnabled || state.chatTools.maskHero.applyGeneration !== applyGeneration || !latestContext || latestContext.chatKey !== context2.chatKey || latestContext.welcome !== context2.welcome) {
          throw new Error("\u4F2A\u88C5\u4FA0\u72B6\u6001\u6216\u5F53\u524D\u804A\u5929\u5DF2\u6539\u53D8\uFF0C\u5DF2\u53D6\u6D88\u65E7\u7684\u5E94\u7528\u64CD\u4F5C\u3002");
        }
        state.chatTools.maskHero.appliedConfig = {
          ...draft,
          globalScope: { ...draft.globalScope || maskHeroCreateEmptyDraft().globalScope },
          bodyRule: { ...draft.bodyRule || maskHeroCreateEmptyDraft().bodyRule },
          floorRules: draft.floorRules.map((rule) => ({ ...rule })),
          textRules: draft.textRules.map((rule) => ({ ...rule }))
        };
        state.chatTools.maskHero.appliedChatKey = context2.chatKey || "";
        maskHeroProcessChat();
        maskHeroObserveChat();
        maskHeroSetStatus(context2.welcome ? "\u5DF2\u5E94\u7528\u5230\u6B22\u8FCE\u52A9\u624B\uFF0C\u8FDB\u5165\u804A\u5929\u540E\u81EA\u52A8\u5378\u9664\u3002" : "\u5DF2\u5E94\u7528\u5230\u5F53\u524D\u804A\u5929\u3002\u539F\u59CB\u804A\u5929\u6570\u636E\u672A\u4FEE\u6539\uFF1B\u5207\u6362\u804A\u5929\u4F1A\u81EA\u52A8\u5378\u9664\u3002");
      } catch (error) {
        if (runtime.applyGeneration === applyGeneration) maskHeroClearEffects();
        throw error;
      }
    }
    async function maskHeroSavePlan() {
      const draft = maskHeroReadDraftFromUI();
      maskHeroValidateDraft(draft);
      const name = String(draft.name || "").trim();
      if (!name) throw new Error("\u8BF7\u5148\u586B\u5199\u65B9\u6848\u540D\u79F0\u3002");
      if (name.length > 40) throw new Error("\u65B9\u6848\u540D\u79F0\u6700\u591A 40 \u4E2A\u5B57\u7B26\u3002");
      let plan = maskHeroRuntime.plans.find((item) => item.id === maskHeroRuntime.selectedPlanId);
      if (!plan && maskHeroRuntime.plans.length >= 30) throw new Error("\u6700\u591A\u4FDD\u5B58 30 \u5957\u6253\u7801\u65B9\u6848\u3002");
      const id = plan?.id || "mask-plan-" + (HOST_WIN.crypto?.randomUUID?.() || Date.now().toString(36));
      plan = { ...draft, id, name };
      const next = maskHeroNormalizePlan(plan);
      if (!next) throw new Error("\u65B9\u6848\u5185\u5BB9\u65E0\u6548\u3002");
      if (maskHeroRuntime.selectedPlanId) {
        const index = maskHeroRuntime.plans.findIndex((item) => item.id === maskHeroRuntime.selectedPlanId);
        if (index >= 0) maskHeroRuntime.plans[index] = next;
        else maskHeroRuntime.plans.push(next);
      } else maskHeroRuntime.plans.push(next);
      maskHeroRuntime.selectedPlanId = id;
      maskHeroRuntime.draft = {
        ...next,
        globalScope: { ...next.globalScope || maskHeroCreateEmptyDraft().globalScope },
        bodyRule: { ...next.bodyRule || maskHeroCreateEmptyDraft().bodyRule },
        floorRules: next.floorRules.map((rule) => ({ ...rule })),
        textRules: next.textRules.map((rule) => ({ ...rule })),
        avatarAssets: { ...next.avatarAssets },
        avatarNames: { ...next.avatarNames }
      };
      maskHeroPersistPlans();
      maskHeroRenderPage();
      maskHeroSetStatus("\u65B9\u6848\u300C" + name + "\u300D\u5DF2\u4FDD\u5B58\u3002");
      void maskHeroCleanupUnusedAssets();
    }
    async function maskHeroDeleteSelectedPlan() {
      maskHeroRuntime.applyGeneration += 1;
      const id = maskHeroRuntime.selectedPlanId;
      if (!id) throw new Error("\u8BF7\u5148\u9009\u62E9\u8981\u5220\u9664\u7684\u65B9\u6848\u3002");
      const plan = maskHeroRuntime.plans.find((item) => item.id === id);
      maskHeroRuntime.plans = maskHeroRuntime.plans.filter((item) => item.id !== id);
      maskHeroPersistPlans();
      if (state.chatTools.maskHero.appliedConfig && state.chatTools.maskHero.appliedConfig.id === id) maskHeroClearEffects();
      maskHeroRuntime.selectedPlanId = "";
      maskHeroRuntime.scopeExpanded = false;
      maskHeroRuntime.draft = maskHeroCreateEmptyDraft();
      maskHeroRenderPage();
      maskHeroSetStatus("\u65B9\u6848\u300C" + (plan?.name || "") + "\u300D\u5DF2\u5220\u9664\uFF1B\u5176\u4ED6\u65B9\u6848\u4E0D\u53D7\u5F71\u54CD\u3002");
      void maskHeroCleanupUnusedAssets();
    }
    function maskHeroAddRule(type) {
      maskHeroRuntime.applyGeneration += 1;
      maskHeroReadDraftFromUI();
      if (type === "floor") maskHeroRuntime.draft.floorRules.push({ floor: "", replace: "" });
      if (type === "text") maskHeroRuntime.draft.textRules.push({ find: "", replace: "", regex: false, caseInsensitive: false });
      maskHeroRenderPage();
    }
    function maskHeroRemoveRule(type, index) {
      maskHeroRuntime.applyGeneration += 1;
      maskHeroReadDraftFromUI();
      if (type === "floor") maskHeroRuntime.draft.floorRules.splice(index, 1);
      if (type === "text") maskHeroRuntime.draft.textRules.splice(index, 1);
      maskHeroRenderPage();
    }
    function mountPage(container) {
      const page = container;
      page.classList.add("tle-chat-tools-page");
      page.dataset.chatToolsPage = PAGE_ID;
      const description = maskHeroCreateNode("small", "tle-mask-hero-description", "\u81EA\u5B9A\u4E49\u804A\u5929\u663E\u793A\u5C42\uFF1A\u66FF\u6362\u540D\u79F0\u4E0E\u6B63\u6587\u3001\u8986\u76D6\u5934\u50CF\uFF1B\u652F\u6301\u591A\u65B9\u6848\u4FDD\u5B58\uFF0C\u5378\u9664\u540E\u6062\u590D\u539F\u663E\u793A\u3002");
      const root = HOST_DOC.createElement("div");
      root.className = "tle-mask-hero-root";
      root.dataset.maskHeroRoot = "";
      editor = root;
      page.replaceChildren(description, root);
      let style = HOST_DOC.getElementById(STYLE_ID);
      if (style) style.remove();
      style = HOST_DOC.createElement("style");
      style.id = STYLE_ID;
      style.textContent = STYLE_TEXT;
      (HOST_DOC.head || HOST_DOC.documentElement).appendChild(style);
      pageRoot = page;
      const onClick = (event) => {
        const actionButton = event.target?.closest?.("[data-mask-hero-action]");
        if (!actionButton || !root.contains(actionButton)) return;
        event.preventDefault();
        event.stopPropagation();
        const action = actionButton.dataset.maskHeroAction;
        const index = Number(actionButton.dataset.index);
        if (action === "toggle-scope") {
          const scope = root.querySelector("[data-mask-scope-panel]");
          const expanded = Boolean(scope?.hidden);
          maskHeroRuntime.scopeExpanded = expanded;
          if (scope) scope.hidden = !expanded;
          actionButton.setAttribute("aria-expanded", String(expanded));
          return;
        }
        if (action === "apply") void maskHeroApplyDraft().catch((error) => maskHeroSetStatus(error?.message || "\u5E94\u7528\u6253\u7801\u65B9\u6848\u5931\u8D25\u3002"));
        else if (action === "restore") {
          maskHeroClearEffects();
          maskHeroSetStatus("\u5DF2\u5378\u9664\u4F2A\u88C5\uFF0C\u539F\u59CB\u663E\u793A\u5DF2\u6062\u590D\u3002");
        } else if (action === "save") void maskHeroSavePlan().catch((error) => maskHeroSetStatus(error?.message || "\u4FDD\u5B58\u65B9\u6848\u5931\u8D25\u3002"));
        else if (action === "delete") void maskHeroDeleteSelectedPlan().catch((error) => maskHeroSetStatus(error?.message || "\u5220\u9664\u65B9\u6848\u5931\u8D25\u3002"));
        else if (action === "add-floor") maskHeroAddRule("floor");
        else if (action === "add-text") maskHeroAddRule("text");
        else if (action === "remove-floor") maskHeroRemoveRule("floor", index);
        else if (action === "remove-text") maskHeroRemoveRule("text", index);
        else if (action === "upload-avatar") {
          const type = actionButton.dataset.avatarType;
          if (["user", "char"].includes(type)) root.querySelector('[data-mask-avatar-type="' + type + '"]')?.click();
        } else if (action === "use-avatar") {
          void maskHeroUseRecentAsset(actionButton.dataset.assetId, actionButton.dataset.avatarType).catch((error) => maskHeroSetStatus(error?.message || "\u590D\u7528\u5386\u53F2\u5934\u50CF\u5931\u8D25\u3002"));
        } else if (action === "clear-avatar") {
          maskHeroReadDraftFromUI();
          const type = actionButton.dataset.avatarType;
          if (["user", "char"].includes(type)) {
            maskHeroRuntime.draft.avatarAssets[type] = "";
            maskHeroRuntime.draft.avatarNames[type] = "";
            maskHeroRenderPage();
            maskHeroSetStatus((type === "user" ? "User" : "Char") + " \u5934\u50CF\u8986\u76D6\u5DF2\u6E05\u9664\uFF1B\u4FDD\u5B58\u65B9\u6848\u540E\u751F\u6548\u3002");
          }
        }
      };
      const onChange = (event) => {
        const target = event.target;
        const avatarInput = target?.closest?.("[data-mask-avatar-type]");
        if (avatarInput) {
          void maskHeroHandleAvatarInput(avatarInput);
          return;
        }
        const planSelect = target?.closest?.("[data-mask-plan-select]");
        if (planSelect) {
          maskHeroLoadSelectedPlan(planSelect.value);
          return;
        }
        const scopeMode = target?.closest?.('[data-mask-global-scope-field="mode"]');
        if (scopeMode) {
          maskHeroReadDraftFromUI();
          const countWrap = root.querySelector("[data-mask-global-scope-count-wrap]");
          const rangeWrap = root.querySelector("[data-mask-global-scope-range-wrap]");
          if (countWrap) countWrap.hidden = scopeMode.value !== "latest";
          if (rangeWrap) rangeWrap.hidden = scopeMode.value !== "range";
        }
      };
      root.addEventListener("click", onClick);
      root.addEventListener("change", onChange);
      maskHeroSyncTabVisibility();
      maskHeroRenderPage();
      return () => {
        root.removeEventListener("click", onClick);
        root.removeEventListener("change", onChange);
        closeWelcomeEditor();
        editor = null;
        style?.remove();
        if (pageRoot === page) pageRoot = null;
      };
    }
    function setEnabled(enabled) {
      if (destroyed) return false;
      maskHeroEnabled = Boolean(enabled);
      try {
        host.setLegacyStorageItem(ENABLED_STORAGE_KEY, String(maskHeroEnabled));
      } catch {
      }
      maskHeroSyncTabVisibility();
      watchWelcome();
      if (!maskHeroEnabled) {
        maskHeroClearEffects();
        maskHeroRuntime.status = "\u4F2A\u88C5\u4FA0\u5DF2\u5173\u95ED\uFF1B\u5DF2\u4FDD\u5B58\u65B9\u6848\u4FDD\u7559\u3002";
      } else {
        maskHeroRuntime.status = "\u9009\u62E9\u6216\u7F16\u8F91\u65B9\u6848\u540E\uFF0C\u70B9\u51FB\u300C\u5E94\u7528\u300D\u5373\u53EF\u9884\u89C8\u3002";
        maskHeroRenderPage();
      }
      return maskHeroEnabled;
    }
    function destroy() {
      if (destroyed) return;
      destroyed = true;
      state.destroyed = true;
      watchWelcome();
      maskHeroClearEffects();
      maskHeroClearAssetHistoryPreviews();
      unregisterPage?.();
      unregisterPage = null;
      pageRoot?.remove();
      pageRoot = null;
    }
    unregisterPage = registry.register({
      id: PAGE_ID,
      label: "\u4F2A\u88C5\u4FA0",
      order: 40,
      visible: maskHeroEnabled,
      mount: mountPage,
      onActivate() {
        maskHeroRenderPage();
      }
    });
    watchWelcome();
    const unmaskBeforeNativeEdit = (event) => {
      if (!runtime.appliedConfig) return;
      if (event.target?.closest?.("#chat .mes_edit, #chat .mes_edit_button, #chat [data-mes-edit]")) {
        maskHeroClearEffects();
        maskHeroSetStatus("\u5DF2\u8FDB\u5165\u9152\u9986\u539F\u751F\u7F16\u8F91\uFF0C\u6253\u7801\u6548\u679C\u5DF2\u4E34\u65F6\u5378\u9664\u3002");
      }
    };
    HOST_DOC.addEventListener("pointerdown", unmaskBeforeNativeEdit, { capture: true, signal });
    HOST_DOC.addEventListener("click", unmaskBeforeNativeEdit, { capture: true, signal });
    signal.addEventListener("abort", destroy, { once: true });
    return {
      dispose: destroy,
      api: Object.freeze({
        version: "1.0.0",
        setEnabled,
        getStatus: () => Object.freeze({
          enabled: maskHeroEnabled,
          planCount: maskHeroRuntime.plans.length,
          applied: Boolean(runtime.appliedConfig),
          activeChatKey: runtime.appliedChatKey || null
        })
      }),
      destroy
    };
  }

  // runtime/features/session-mask/entry.js
  var definition = Object.freeze({
    id: "session.mask",
    name: "\u4F2A\u88C5\u4FA0",
    version: "1.0.4",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: [
      "service:host",
      "service:session-pages",
      "service:chat-context"
    ],
    init: createSessionMaskModule
  });
  return __toCommonJS(entry_exports);
})();
