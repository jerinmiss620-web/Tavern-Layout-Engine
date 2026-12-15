var TLEPackages;
(TLEPackages ||= {}).sessionCompanion = (() => {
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

  // runtime/features/session-companion/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/session-companion/index.js
  var PAGE_ID = "session.companion";
  var STYLE_ID = "tle-session-companion-style";
  var PAGE_HTML = '<small class="tle-companion-description">\u4E3A\u4E0D\u540C\u89D2\u8272\u4FDD\u5B58\u4E13\u5C5E\u914D\u7F6E\uFF1B\u5207\u6362\u89D2\u8272\u65F6\u81EA\u52A8\u5E94\u7528\uFF0C\u4E5F\u53EF\u8BBE\u7F6E\u9ED8\u8BA4\u65B9\u6848\u548C\u65E5\u591C\u65F6\u6BB5\u65B9\u6848\u3002</small>\n<div class="tle-companion-toolbar">\n  <strong data-companion-role>\u5F53\u524D\u89D2\u8272</strong>\n  <button type="button" class="menu_button" data-companion-action="save">\u4FDD\u5B58\u5F53\u524D</button>\n</div>\n<label class="flex-container alignItemsCenter" data-companion-prompt-quick-row><span class="flex1">\u9884\u8BBE\u6761\u76EE\u65B9\u6848</span><select class="text_pole flex1" aria-label="\u9884\u8BBE\u6761\u76EE\u65B9\u6848" data-companion-prompt-quick disabled><option value="">\u8BFB\u53D6\u4E2D</option></select></label>\n<div data-companion-list class="tle-companion-list"></div>\n<div class="tle-companion-actions">\n  <button type="button" class="menu_button" data-companion-action="manager">\u7BA1\u7406\u65B9\u6848</button>\n</div>';
  var STYLE_TEXT = String.raw`[data-chat-tools-page="session.companion"] { flex: 1 1 auto; overflow-y: auto; }
[data-chat-tools-page="session.companion"] .tle-companion-description { display:block; margin-top:8px; font-size:.82em; line-height:1.45; opacity:.78; }
[data-chat-tools-page="session.companion"] .tle-companion-toolbar,
.tle-companion-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.tle-companion-reasoning-options { display: grid; gap: 8px; min-width: 0; }
.tle-companion-reasoning-option { display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
.tle-companion-reasoning-option input { flex: 0 0 auto; margin-top: .2em; }
[data-chat-tools-page="session.companion"] .tle-companion-toolbar > strong { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.tle-companion-plan { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; min-width: 0; padding: 5px 0; }
.tle-companion-copy { display: flex; flex: 1 1 170px; flex-direction: column; min-width: 0; gap: 2px; overflow-wrap: anywhere; }
.tle-companion-copy > small { opacity: .8; }
.tle-companion-manager > .tle-companion-plan { flex-direction: column; align-items: stretch; flex-wrap: nowrap; }
.tle-companion-manager > .tle-companion-plan > .tle-companion-copy { flex: 0 1 auto; }
.tle-companion-manager > .tle-companion-plan > .tle-companion-actions { justify-content: flex-end; }
.tle-companion-preview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 128px), 1fr));
  gap: 2px 8px;
  width: 100%;
  min-width: 0;
  margin-top: 2px;
}
.tle-companion-preview-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  padding: 1px 0;
}
.tle-companion-preview-label {
  color: var(--SmartThemeQuoteColor, inherit);
  font-size: .72em;
  line-height: 1.1;
  opacity: .7;
}
.tle-companion-preview-value {
  min-width: 0;
  font-size: .82em;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.tle-companion-preview-item.is-world-info { grid-column: 1 / -1; }
.tle-companion-preview-empty { grid-column: 1 / -1; opacity: .72; }
.tle-companion-list { min-height: 0; }
.tle-companion-plan.is-default {
  border-inline-start: 3px solid var(--SmartThemeQuoteColor, currentColor);
  padding-inline-start: 10px;
}
.tle-companion-title { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.tle-companion-heading-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 10px; width: 100%; min-width: 0; }
.tle-companion-heading-row > .tle-companion-title { flex: 1 1 140px; }
.tle-companion-heading-row > .tle-companion-actions { display: flex; flex: 0 0 auto; align-items: center; justify-content: flex-end; flex-wrap: nowrap; gap: 6px; margin-inline-start: auto; }
.tle-companion-default-badge {
  display: inline-flex; align-items: center; gap: 3px;
  padding: 2px 7px; border: 1px solid currentColor; border-radius: 20px;
  color: var(--SmartThemeQuoteColor, currentColor);
  font-size: .75em; font-weight: 700; line-height: 1.4; white-space: nowrap;
}
.tle-companion-editor, .tle-companion-manager { display: flex; flex-direction: column; gap: 12px; min-width: 0; min-height: 0; max-width: 100%; box-sizing: border-box; overflow-wrap: anywhere; max-height: min(70dvh, 640px); overflow-y: auto; overscroll-behavior: contain; }
.tle-companion-editor > label { display: flex; flex-direction: column; gap: 5px; }
.tle-companion-field { display: grid; grid-template-columns: auto minmax(64px, .6fr) minmax(0, 2fr); align-items: center; gap: 7px; min-width: 0; }
.tle-companion-field > .text_pole { width: 100%; min-width: 0; }
.tle-companion-field-label { font-size: .88em; }

.tle-companion-field > .tle-companion-worldbook-picker { width: 100%; min-width: 0; }
.tle-companion-worldbook-picker { position: relative; width: 100%; min-width: 0; }
.tle-companion-worldbook-trigger {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  width: 100%; min-width: 0; max-width: 100%; text-align: left; font: inherit;
}
.tle-companion-worldbook-trigger > .tle-companion-worldbook-trigger-label {
  display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.tle-companion-worldbook-trigger > i { flex: 0 0 auto; font-size: .8em; }
.tle-companion-worldbook-menu {
  display: none; position: absolute; inset-inline: 0; top: calc(100% + 4px); z-index: 10040;
  flex-direction: column; gap: 2px; min-width: 0; max-height: min(300px, 45dvh);
  overflow: auto; overscroll-behavior: contain; padding: 6px;
  border: 1px solid var(--SmartThemeBorderColor, currentColor); border-radius: 6px;
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeChatTintColor, transparent));
  color: var(--SmartThemeBodyColor, inherit);
}
.tle-companion-worldbook-menu.is-open { display: flex; }
.tle-companion-worldbook-menu[popover] { position: fixed; inset: auto; margin: 0; }
.tle-companion-worldbook-option {
  display: flex; align-items: flex-start; gap: 8px; min-width: 0; margin: 0; padding: 5px 7px;
  cursor: pointer;
}
.tle-companion-worldbook-option > input { flex: 0 0 auto; margin: 2px 0 0; }
.tle-companion-worldbook-option > span { min-width: 0; overflow-wrap: anywhere; }
.tle-companion-worldbook-option.is-disabled { opacity: .65; cursor: not-allowed; }
.tle-companion-worldbook-picker > select[hidden] { display: none !important; }

.tle-companion-prompt-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px; min-width: 0; }
.tle-companion-prompt-tools > small { min-width: 0; overflow-wrap: anywhere; }
.tle-companion-default { display: flex; flex-direction: row !important; align-items: center; gap: 8px; }
.tle-companion-actions > .menu_button { white-space: nowrap; }
.tle-companion-default-action {
  border-color: var(--SmartThemeQuoteColor, currentColor);
  font-weight: 700;
}
.tle-companion-default-action[aria-pressed="true"] {
  color: var(--SmartThemeQuoteColor, inherit);
}

.tle-companion-schedule {
  display: flex; flex-direction: column; gap: 10px; min-width: 0; padding-block: 12px;
  border-top: 1px solid var(--SmartThemeBorderColor, #8886);
}
.tle-companion-schedule > .tle-companion-title { justify-content: space-between; }
.tle-companion-schedule-row {
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.5fr);
  align-items: center; gap: 7px; min-width: 0;
}
.tle-companion-schedule-row > select.text_pole {
  width: 100%; min-width: 0; max-width: 100%; box-sizing: border-box;
}
#tle-quick-picker#tle-quick-picker .tle-companion-schedule-row > input[type="time"].text_pole {
  box-sizing: border-box !important;
  width: auto !important;
  min-width: 0 !important;
  max-width: 100% !important;
  justify-self: stretch !important;
  margin-inline: 0 !important;
}
.tle-companion-schedule-badge {
  display: inline-flex; border-radius: 20px; padding: 2px 7px;
  background: var(--SmartThemeQuoteColor, #8883); color: var(--SmartThemeBodyColor, inherit);
  font-size: .75em; font-weight: 650; line-height: 1.4; white-space: nowrap;
}
@media (max-width: 600px) {
  .tle-companion-schedule-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .tle-companion-schedule-row > select { grid-column: 1 / -1; }
}`;
  function createSessionCompanionModule(context) {
    if (context.apiVersion !== 3) throw new Error("Session Companion requires Core API v3.");
    const host = context.services.get("host");
    const HOST_WIN = host?.hostWindow;
    const HOST_DOC = host?.hostDocument;
    const performanceSampler = HOST_WIN?.__TLE_PERFORMANCE_SAMPLER_V1__ || null;
    const signal = context.signal;
    const registry = context.services.get("session-pages");
    const chatContext = context.services.get("chat-context");
    const resourceCatalog = context.services.get("resource-catalog");
    const quickUI = context.services.get("quick-ui");
    if (!host?.getTavernContext || !host?.getLegacyStorageItem || !host?.setLegacyStorageItem || !host?.getRuntimeFlag || !host?.setRuntimeFlag || !HOST_WIN || !HOST_DOC || !signal || signal.aborted || !registry?.register || !chatContext?.getCurrentRole || !chatContext?.subscribeLifecycle || !chatContext?.subscribeEvents || !resourceCatalog?.list || !resourceCatalog?.apply || !resourceCatalog?.getPromptEntrySchemes || !resourceCatalog?.getPromptEntryScheme || !resourceCatalog?.getPresetPromptEntryScheme || !resourceCatalog?.registerPromptEntrySchemeApplier || !resourceCatalog?.beginRoleTransition || !resourceCatalog?.getRoleTransitionSignal || !resourceCatalog?.waitForRolePreset || !resourceCatalog?.finishRoleTransition || !resourceCatalog?.cancelRoleTransition || !resourceCatalog?.isRoleTransitionCurrent || !quickUI?.makePanel) {
      throw new Error("Session Companion is missing a required Core API v3 service.");
    }
    let pageRoot = null;
    let unregisterPage = null;
    let unsubscribeChatLifecycle = null;
    let styleNode = null;
    const state = {
      get destroyed() {
        return signal.aborted;
      },
      abort: { signal },
      chatTools: {
        get panel() {
          return pageRoot;
        },
        get open() {
          return Boolean(pageRoot?.isConnected && !pageRoot.hidden && !pageRoot.closest("#tle-chat-tools-panel")?.hidden);
        },
        get page() {
          return PAGE_ID;
        }
      }
    };
    const COMPANION_KEY = "tle.companion.v1";
    const COMPANION_PAGE_STARTUP_KEY = "__TLE_COMPANION_PAGE_STARTUP_V1__";
    const COMPANION_PROMPT_BRIDGE_KEY = "__TLE_COMPANION_PROMPT_SAVE_BRIDGE_V1__";
    const COMPANION_FIELDS = [
      { id: "profile", name: "\u8FDE\u63A5\u914D\u7F6E", type: "api" },
      { id: "model", name: "\u6A21\u578B", type: "api" },
      { id: "preset", name: "\u9884\u8BBE", type: "preset" },
      { id: "promptEntries", name: "\u6761\u76EE\u65B9\u6848", type: "promptEntries" },
      { id: "reasoning", name: "\u63A8\u7406\u683C\u5F0F", type: "reasoning" },
      { id: "worldInfo", name: "\u5168\u5C40\u4E16\u754C\u4E66", type: "worldInfo" },
      { id: "theme", name: "UI \u4E3B\u9898", type: "theme" }
    ];
    const companionPickerCleanups = /* @__PURE__ */ new Set();
    const companionRuntime = {
      lastRole: "",
      lastApplied: /* @__PURE__ */ new Map(),
      applying: false,
      timer: 0,
      pending: null,
      source: null,
      listeners: [],
      scheduleTimer: 0,
      generationRetryTimer: 0,
      lastScheduleToken: "",
      startupRestorePending: false,
      startupRetryTimer: 0,
      promptOverlay: null,
      promptManager: null,
      promptBridge: null,
      promptResetPending: false,
      promptSuppressSettingsEvent: false,
      promptModule: null,
      promptModulePromise: null,
      promptManagerRequest: null,
      promptLastPresetName: "",
      promptSchemeApplierCleanup: null,
      reasoningToken: null
    };
    function companionIsFreshHostStartup(previousInstance, pageAlreadyInitialized) {
      return !previousInstance && !pageAlreadyInitialized;
    }
    function companionCurrentRole() {
      try {
        return chatContext.getCurrentRole() || null;
      } catch {
        return null;
      }
    }
    function companionRead() {
      try {
        const raw = JSON.parse(host.getLegacyStorageItem(COMPANION_KEY) || "null");
        if (raw?.schema === 1 && Array.isArray(raw.plans)) {
          return {
            schema: 1,
            plans: raw.plans.filter((p) => p && typeof p.id === "string" && typeof p.name === "string" && Array.isArray(p.roles) && p.fields && typeof p.fields === "object"),
            defaults: raw.defaults && typeof raw.defaults === "object" ? raw.defaults : {},
            schedules: raw.schedules && typeof raw.schedules === "object" ? raw.schedules : {},
            manualHolds: raw.manualHolds && typeof raw.manualHolds === "object" ? raw.manualHolds : {},
            scheduleTokens: raw.scheduleTokens && typeof raw.scheduleTokens === "object" ? raw.scheduleTokens : {},
            promptBaselines: raw.promptBaselines && typeof raw.promptBaselines === "object" ? raw.promptBaselines : {},
            promptActive: raw.promptActive && typeof raw.promptActive === "object" ? raw.promptActive : {}
          };
        }
      } catch (error) {
        console.warn("[\u914D\u5957\u4FA0] \u8BFB\u53D6\u65B9\u6848\u5931\u8D25", error);
      }
      return { schema: 1, plans: [], defaults: {}, schedules: {}, manualHolds: {}, scheduleTokens: {}, promptBaselines: {}, promptActive: {} };
    }
    function companionSave(data) {
      try {
        data.promptBaselines = data.promptBaselines && typeof data.promptBaselines === "object" ? data.promptBaselines : {};
        data.promptActive = data.promptActive && typeof data.promptActive === "object" ? data.promptActive : {};
        host.setLegacyStorageItem(COMPANION_KEY, JSON.stringify(data));
        return true;
      } catch (error) {
        host.notify("error", "\u65B9\u6848\u4FDD\u5B58\u5931\u8D25\uFF1A\u6D4F\u89C8\u5668\u5B58\u50A8\u7A7A\u95F4\u4E0D\u8DB3\u6216\u88AB\u7981\u7528\u3002", "\u914D\u5957\u4FA0");
        console.warn("[\u914D\u5957\u4FA0] \u4FDD\u5B58\u5931\u8D25", error);
        return false;
      }
    }
    function companionOnPresetRenamed(event) {
      if (event?.apiId && event.apiId !== "openai") return;
      const oldName = String(event?.oldName || "").trim();
      const newName = String(event?.newName || "").trim();
      if (!oldName || !newName || oldName === newName) return;
      if (companionRuntime.reasoningToken !== null) {
        try {
          resourceCatalog.cancelRoleTransition(companionRuntime.reasoningToken);
        } catch {
        }
        companionRuntime.reasoningToken = null;
      }
      const data = companionRead();
      let changed = false;
      for (const plan of data.plans) {
        const savedPreset = plan.fields?.preset;
        if (savedPreset && (savedPreset.identity === oldName || !savedPreset.identity && savedPreset.label === oldName || !savedPreset.identity && String(savedPreset.value ?? "") === oldName)) {
          plan.fields.preset = { ...savedPreset, identity: newName, label: newName };
          changed = true;
        }
        const byRole = plan.fields?.promptEntries?.byRole;
        if (byRole && typeof byRole === "object") {
          for (const roleState of Object.values(byRole)) {
            if (roleState && roleState.presetName === oldName) {
              roleState.presetName = newName;
              changed = true;
            }
          }
        }
      }
      if (Object.hasOwn(data.promptBaselines, oldName) && !Object.hasOwn(data.promptBaselines, newName)) {
        data.promptBaselines[newName] = data.promptBaselines[oldName];
        delete data.promptBaselines[oldName];
        changed = true;
      }
      for (const active of Object.values(data.promptActive)) {
        if (active && active.presetName === oldName) {
          active.presetName = newName;
          changed = true;
        }
      }
      if (companionRuntime.promptOverlay?.presetName === oldName) {
        companionRuntime.promptOverlay.presetName = newName;
      }
      if (companionRuntime.promptLastPresetName === oldName) {
        companionRuntime.promptLastPresetName = newName;
      }
      if (changed && !companionSave(data)) {
        companionNotice("warning", "\u9884\u8BBE\u5DF2\u91CD\u547D\u540D\uFF0C\u4F46\u914D\u5957\u4FA0\u65B9\u6848\u5F15\u7528\u672A\u80FD\u540C\u6B65\u4FDD\u5B58\uFF1B\u8BF7\u91CD\u65B0\u6253\u5F00\u65B9\u6848\u7BA1\u7406\u68C0\u67E5\u3002");
      }
    }
    function companionNotice(type, message) {
      try {
        host.notify(type, String(message || ""), "\u914D\u5957\u4FA0");
      } catch (error) {
        console.info("[\u914D\u5957\u4FA0]", message, error);
      }
    }
    function companionId() {
      return "kit-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
    }
    function companionForRole(role = companionCurrentRole()) {
      return role ? companionRead().plans.filter((p) => p.roles.includes(role.key)) : [];
    }
    function companionEntryId(field, item) {
      if (field.id === "profile") return item.selectId === "connection_profiles";
      if (field.id === "model") return item.section === "\u6A21\u578B";
      return true;
    }
    function companionPromptMergeStateMaps(existing, current) {
      const merged = /* @__PURE__ */ Object.create(null);
      for (const [id, enabled] of Object.entries(existing || {})) if (id) merged[id] = Boolean(enabled);
      for (const [id, enabled] of Object.entries(current || {})) if (id) merged[id] = Boolean(enabled);
      return merged;
    }
    function companionPromptExtendStateMap(existing, current) {
      const extended = companionPromptMergeStateMaps(existing, {});
      for (const [id, enabled] of Object.entries(current || {})) {
        if (id && !Object.prototype.hasOwnProperty.call(extended, id)) extended[id] = Boolean(enabled);
      }
      return extended;
    }
    function companionPromptBuildIndex(order, prompts) {
      const entries = Array.isArray(order) ? order : [];
      const promptList = Array.isArray(prompts) ? prompts : [];
      const byId = /* @__PURE__ */ new Map();
      const promptMap = /* @__PURE__ */ new Map();
      for (const entry of entries) {
        if (entry?.identifier == null) continue;
        const id = String(entry.identifier);
        if (!byId.has(id)) byId.set(id, entry);
      }
      for (const prompt of promptList) {
        if (prompt?.identifier == null) continue;
        promptMap.set(String(prompt.identifier), prompt);
      }
      return { byId, promptMap };
    }
    function companionPromptApplyStateMap(order, states, promptMap, canToggle, indexedById = null) {
      const entries = Array.isArray(order) ? order : [];
      const byId = indexedById || companionPromptBuildIndex(entries, []).byId;
      const result = { applied: [], changed: [], missing: [], locked: [], newEntries: [] };
      for (const [id, enabled] of Object.entries(states || {})) {
        const entry = byId.get(id);
        const prompt = promptMap.get(id);
        if (!entry || !prompt) {
          result.missing.push(id);
          continue;
        }
        if (!canToggle(prompt)) {
          result.locked.push(id);
          continue;
        }
        result.applied.push(id);
        const next = Boolean(enabled);
        if (Boolean(entry.enabled) !== next) {
          entry.enabled = next;
          result.changed.push(id);
        }
      }
      for (const entry of entries) {
        if (entry?.identifier == null) continue;
        const id = String(entry.identifier);
        if (!Object.prototype.hasOwnProperty.call(states || {}, id) && promptMap.has(id) && canToggle(promptMap.get(id))) {
          result.newEntries.push(id);
        }
      }
      return result;
    }
    function companionPromptBaselineRestoreIssue(order, prompts, states, canToggle, indexed = null) {
      const entries = Array.isArray(order) ? order : [];
      const maps = indexed || companionPromptBuildIndex(entries, prompts);
      const byId = maps.byId;
      const promptMap = maps.promptMap;
      const missing = [];
      const locked = [];
      for (const [id, enabled] of Object.entries(states || {})) {
        const entry = byId.get(id);
        const prompt = promptMap.get(id);
        if (!entry || !prompt) {
          missing.push(id);
          continue;
        }
        if (!canToggle(prompt) && Boolean(entry.enabled) !== Boolean(enabled)) locked.push(id);
      }
      return { missing, locked };
    }
    function companionPromptCurrentPresetName(context2, manager) {
      try {
        const presetManager = context2?.getPresetManager?.("openai");
        const selected = presetManager?.getSelectedPresetName?.();
        if (typeof selected === "string" && selected.trim()) return selected.trim();
      } catch {
      }
      const configured = context2?.chatCompletionSettings?.preset_settings_openai ?? manager?.serviceSettings?.preset_settings_openai;
      if (typeof configured === "string" && configured.trim()) return configured.trim();
      const select = quickUI.select("settings_preset_openai");
      const option = select?.selectedOptions?.[0] || select?.options[select.selectedIndex];
      const label = String(option?.textContent || "").trim();
      return label && label !== "\u2014" ? label : "";
    }
    function companionPromptOrder(manager) {
      if (!manager) return null;
      const strategy = manager.configuration?.promptOrder?.strategy || "global";
      if (strategy === "global") {
        const dummyId = manager.configuration?.promptOrder?.dummyId;
        const promptOrders = manager.serviceSettings?.prompt_order;
        const list = Array.isArray(promptOrders) ? promptOrders.find((item) => dummyId != null && String(item?.character_id) === String(dummyId)) : null;
        if (Array.isArray(list?.order)) return list.order;
      }
      try {
        const order = manager.getPromptOrderForCharacter?.(manager.activeCharacter);
        if (Array.isArray(order)) return order;
      } catch {
      }
      return null;
    }
    function companionPromptCanToggle(manager, prompt) {
      if (!prompt || !prompt.identifier) return false;
      try {
        if (typeof manager.isPromptToggleAllowed === "function") return Boolean(manager.isPromptToggleAllowed(prompt));
      } catch {
        return false;
      }
      if (prompt.marker) return false;
      const disabled = manager.configuration?.toggleDisabled;
      return !(Array.isArray(disabled) ? disabled : []).includes(prompt.identifier);
    }
    function companionPromptSnapshotFromManager(manager, presetName) {
      const order = companionPromptOrder(manager);
      const prompts = manager?.serviceSettings?.prompts;
      if (!Array.isArray(order) || !Array.isArray(prompts) || !prompts.length) {
        throw new Error("\u539F\u751F\u9884\u8BBE\u6761\u76EE\u5217\u8868\u5C1A\u672A\u5C31\u7EEA\u3002\u8BF7\u5148\u5728\u9152\u9986\u52A0\u8F7D\u4E00\u4E2A\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u3002");
      }
      const promptMap = new Map(prompts.filter((prompt) => prompt?.identifier != null).map((prompt) => [String(prompt.identifier), prompt]));
      const states = /* @__PURE__ */ Object.create(null);
      for (const entry of order) {
        if (entry?.identifier == null) continue;
        const id = String(entry.identifier);
        const prompt = promptMap.get(id);
        if (!prompt || !companionPromptCanToggle(manager, prompt)) continue;
        states[id] = Boolean(entry.enabled);
      }
      if (!Object.keys(states).length) throw new Error("\u5F53\u524D\u9884\u8BBE\u6CA1\u6709\u53EF\u8BB0\u5F55\u7684\u53EF\u5207\u6362\u6761\u76EE\u3002");
      return { presetName, states };
    }
    function companionPromptApplyToManager(manager, states, indexed = null) {
      const order = companionPromptOrder(manager);
      const prompts = manager?.serviceSettings?.prompts;
      if (!Array.isArray(order) || !Array.isArray(prompts)) throw new Error("\u539F\u751F\u9884\u8BBE\u6761\u76EE\u5217\u8868\u5C1A\u672A\u5C31\u7EEA\u3002");
      const maps = indexed || companionPromptBuildIndex(order, prompts);
      return companionPromptApplyStateMap(
        order,
        states,
        maps.promptMap,
        (prompt) => companionPromptCanToggle(manager, prompt),
        maps.byId
      );
    }
    function companionPromptStoreBaseline(presetName, states, extend = false) {
      if (!presetName) return false;
      const data = companionRead();
      const next = extend ? companionPromptExtendStateMap(data.promptBaselines[presetName], states) : companionPromptMergeStateMaps({}, states);
      if (JSON.stringify(data.promptBaselines[presetName] || {}) === JSON.stringify(next)) return true;
      data.promptBaselines[presetName] = next;
      return companionSave(data);
    }
    function companionPromptEnsureBaseline(manager, presetName) {
      const current = companionPromptSnapshotFromManager(manager, presetName);
      const data = companionRead();
      const existing = data.promptBaselines[presetName];
      const baseline = existing ? companionPromptExtendStateMap(existing, current.states) : companionPromptMergeStateMaps({}, current.states);
      if (JSON.stringify(existing || {}) !== JSON.stringify(baseline)) {
        data.promptBaselines[presetName] = baseline;
        if (!companionSave(data)) throw new Error("\u65E0\u6CD5\u4FDD\u5B58\u9884\u8BBE\u539F\u59CB\u6761\u76EE\u72B6\u6001\uFF0C\u5DF2\u505C\u6B62\u8986\u76D6\u3002");
      }
      return baseline;
    }
    function companionPromptRestoreBaseline(manager, presetName, fallbackBaseline = null, snapshot = null) {
      const fail = (message) => {
        const error = new Error(message);
        error.code = "TLE_PROMPT_BASELINE_RESTORE_FAILED";
        return error;
      };
      let baseline = null;
      try {
        baseline = (snapshot || companionRead()).promptBaselines[presetName];
      } catch {
      }
      if (!baseline || typeof baseline !== "object" || !Object.keys(baseline).length) baseline = fallbackBaseline;
      if (!baseline || typeof baseline !== "object" || !Object.keys(baseline).length) {
        throw fail("\u627E\u4E0D\u5230\u9884\u8BBE\u300C" + (presetName || "\u672A\u77E5") + "\u300D\u7684\u539F\u59CB\u6761\u76EE\u72B6\u6001\u3002");
      }
      const order = companionPromptOrder(manager);
      const prompts = manager?.serviceSettings?.prompts;
      if (!Array.isArray(order) || !Array.isArray(prompts)) {
        throw fail("\u9884\u8BBE\u300C" + (presetName || "\u672A\u77E5") + "\u300D\u7684\u539F\u59CB\u6761\u76EE\u5217\u8868\u5C1A\u672A\u5C31\u7EEA\uFF0C\u65E0\u6CD5\u5B89\u5168\u6062\u590D\u3002");
      }
      const canToggle = (prompt) => companionPromptCanToggle(manager, prompt);
      const index = companionPromptBuildIndex(order, prompts);
      const issue = companionPromptBaselineRestoreIssue(order, prompts, baseline, canToggle, index);
      if (issue.missing.length || issue.locked.length) {
        const details = [];
        if (issue.missing.length) details.push("\u627E\u4E0D\u5230\u6761\u76EE\u6807\u8BC6\uFF1A" + issue.missing.slice(0, 8).join("\u3001") + (issue.missing.length > 8 ? " \u7B49" : ""));
        if (issue.locked.length) details.push("\u6761\u76EE\u88AB\u9501\u5B9A\u4E14\u5F53\u524D\u72B6\u6001\u4E0E\u539F\u59CB\u72B6\u6001\u4E0D\u540C\uFF1A" + issue.locked.slice(0, 8).join("\u3001") + (issue.locked.length > 8 ? " \u7B49" : ""));
        throw fail("\u9884\u8BBE\u300C" + (presetName || "\u672A\u77E5") + "\u300D\u7684\u539F\u59CB\u6761\u76EE\u72B6\u6001\u65E0\u6CD5\u5B8C\u6574\u6062\u590D\uFF08" + details.join("\uFF1B") + "\uFF09\u3002\u4E3A\u907F\u514D\u89D2\u8272\u4E13\u5C5E\u72B6\u6001\u4E32\u7528\uFF0C\u5DF2\u505C\u6B62\u540E\u7EED\u64CD\u4F5C\u3002");
      }
      const result = companionPromptApplyStateMap(order, baseline, index.promptMap, canToggle, index.byId);
      const verify = companionPromptBaselineRestoreIssue(order, prompts, baseline, canToggle, index);
      if (verify.missing.length || verify.locked.length) {
        const details = [];
        if (verify.missing.length) details.push("\u627E\u4E0D\u5230\u6761\u76EE\u6807\u8BC6\uFF1A" + verify.missing.join("\u3001"));
        if (verify.locked.length) details.push("\u65E0\u6CD5\u6062\u590D\u7684\u9501\u5B9A\u6761\u76EE\u6807\u8BC6\uFF1A" + verify.locked.join("\u3001"));
        throw fail("\u9884\u8BBE\u300C" + (presetName || "\u672A\u77E5") + "\u300D\u6062\u590D\u540E\u6838\u9A8C\u5931\u8D25\uFF08" + details.join("\uFF1B") + "\uFF09\u3002\u4E3A\u907F\u514D\u89D2\u8272\u4E13\u5C5E\u72B6\u6001\u4E32\u7528\uFF0C\u5DF2\u505C\u6B62\u540E\u7EED\u64CD\u4F5C\u3002");
      }
      return { baseline, result };
    }
    function companionPromptMarkActive(overlay) {
      if (!overlay?.roleKey || !overlay.presetName) return;
      const data = companionRead();
      data.promptActive[overlay.roleKey] = {
        planId: overlay.planId || null,
        presetName: overlay.presetName,
        source: overlay.source || "custom",
        ...overlay.schemeId ? { schemeId: overlay.schemeId } : {}
      };
      companionSave(data);
    }
    function companionPromptClearActive(overlay, snapshot = null) {
      if (!overlay?.roleKey) return;
      const data = snapshot || companionRead();
      const active = data.promptActive[overlay.roleKey];
      const sameIdentity = overlay.planId ? active?.planId === overlay.planId : !active?.planId && (!overlay.source || active?.source === overlay.source);
      if (active && sameIdentity) {
        delete data.promptActive[overlay.roleKey];
        companionSave(data);
      }
    }
    function companionInstallPromptSaveBridge(manager) {
      if (!manager || typeof manager.saveServiceSettings !== "function") return;
      const previous = manager[COMPANION_PROMPT_BRIDGE_KEY];
      if (previous?.wrapper === manager.saveServiceSettings && previous.owner === state) {
        companionRuntime.promptManager = manager;
        companionRuntime.promptBridge = { manager, ...previous };
        return;
      }
      if (previous?.wrapper === manager.saveServiceSettings && typeof previous.original === "function") {
        manager.saveServiceSettings = previous.original;
      }
      const original = manager.saveServiceSettings;
      const wrapper = function(...args) {
        if (signal.aborted || companionRuntime.applying || companionRuntime.promptSuppressSettingsEvent) {
          return original.apply(this, args);
        }
        const context2 = host.getTavernContext?.() || {};
        const role = companionCurrentRole();
        const presetName = companionPromptCurrentPresetName(context2, manager);
        const strategy = manager.configuration?.promptOrder?.strategy || "global";
        const overlay = companionRuntime.promptOverlay;
        const ownsOverlay = Boolean(overlay && role?.key === overlay.roleKey && presetName === overlay.presetName);
        if (strategy !== "global") {
          if (overlay && !ownsOverlay) {
            companionRuntime.promptOverlay = null;
            companionPromptClearActive(overlay);
          }
          return original.apply(this, args);
        }
        if (!presetName) {
          if (overlay) {
            companionNotice("warning", "\u65E0\u6CD5\u8BC6\u522B\u5F53\u524D\u9884\u8BBE\u540D\u79F0\uFF1B\u5DF2\u53D6\u6D88\u539F\u751F\u4FDD\u5B58\uFF0C\u4EE5\u514D\u89D2\u8272\u4E13\u5C5E\u6761\u76EE\u5F00\u5173\u6C61\u67D3\u9884\u8BBE\u3002");
            return Promise.reject(new Error("\u65E0\u6CD5\u8BC6\u522B\u5F53\u524D\u9884\u8BBE\u540D\u79F0\uFF0C\u5DF2\u53D6\u6D88\u4FDD\u5B58\u3002"));
          }
          return original.apply(this, args);
        }
        const restoreBaseline = (fallback = null) => {
          const restored = companionPromptRestoreBaseline(manager, presetName, fallback);
          manager.render?.(false);
          return restored.baseline;
        };
        const restoreLiveSnapshot = (snapshot2) => {
          if (signal.aborted || !overlay || companionRuntime.promptOverlay !== overlay) return;
          const currentRole = companionCurrentRole();
          const currentPreset = companionPromptCurrentPresetName(host.getTavernContext?.() || {}, manager);
          if (currentRole?.key !== overlay.roleKey || currentPreset !== overlay.presetName) return;
          try {
            companionPromptApplyToManager(manager, snapshot2.states);
            manager.render?.(false);
          } catch (error) {
            companionNotice("warning", "\u539F\u751F\u4FDD\u5B58\u5DF2\u5B8C\u6210\uFF0C\u4F46\u672A\u80FD\u6062\u590D\u5F53\u524D\u6761\u76EE\u754C\u9762\u72B6\u6001\uFF1A" + (error?.message || String(error)));
            console.warn("[\u914D\u5957\u4FA0] \u4FDD\u5B58\u540E\u6062\u590D\u5F53\u524D\u6761\u76EE\u754C\u9762\u72B6\u6001\u5931\u8D25", error);
          }
        };
        const callOriginal = () => {
          companionRuntime.promptSuppressSettingsEvent = true;
          let pending2;
          try {
            pending2 = original.apply(this, args);
          } catch (error) {
            companionRuntime.promptSuppressSettingsEvent = false;
            throw error;
          }
          return Promise.resolve(pending2).finally(() => {
            if (companionRuntime.promptSuppressSettingsEvent) companionRuntime.promptSuppressSettingsEvent = false;
          });
        };
        if (overlay && !ownsOverlay) {
          if (presetName === overlay.presetName) {
            try {
              restoreBaseline();
            } catch (error) {
              companionNotice("error", "\u65E0\u6CD5\u6062\u590D\u9884\u8BBE\u539F\u59CB\u6761\u76EE\u72B6\u6001\uFF0C\u672C\u6B21\u539F\u751F\u4FDD\u5B58\u5DF2\u53D6\u6D88\uFF0C\u4EE5\u514D\u6C61\u67D3\u9884\u8BBE\u3002");
              return Promise.reject(error);
            }
            manager.render?.(false);
          }
          companionRuntime.promptOverlay = null;
          companionPromptClearActive(overlay);
        }
        let snapshot;
        try {
          snapshot = companionPromptSnapshotFromManager(manager, presetName);
        } catch (error) {
          if (!ownsOverlay) return original.apply(this, args);
          try {
            restoreBaseline();
          } catch (restoreError) {
            companionNotice("error", "\u65E0\u6CD5\u6062\u590D\u9884\u8BBE\u539F\u59CB\u6761\u76EE\u72B6\u6001\uFF0C\u672C\u6B21\u539F\u751F\u4FDD\u5B58\u5DF2\u53D6\u6D88\uFF0C\u4EE5\u514D\u6C61\u67D3\u9884\u8BBE\u3002");
            console.warn("[\u914D\u5957\u4FA0] \u4FDD\u5B58\u524D\u6062\u590D\u9884\u8BBE\u539F\u59CB\u6761\u76EE\u72B6\u6001\u5931\u8D25", restoreError);
            return Promise.reject(restoreError);
          }
          companionNotice("warning", "\u5F53\u524D\u6761\u76EE\u5217\u8868\u6682\u4E0D\u53EF\u8BFB\u53D6\uFF1B\u5DF2\u6062\u590D\u9884\u8BBE\u539F\u59CB\u5F00\u5173\uFF0C\u672C\u6B21\u53EA\u4FDD\u5B58\u539F\u59CB\u72B6\u6001\u3002");
          return callOriginal();
        }
        if (!ownsOverlay) {
          companionPromptStoreBaseline(presetName, snapshot.states, false);
          return callOriginal();
        }
        try {
          const baseline = companionRead().promptBaselines[presetName];
          if (!baseline || typeof baseline !== "object" || !Object.keys(baseline).length) {
            throw new Error("\u627E\u4E0D\u5230\u9884\u8BBE\u539F\u59CB\u6761\u76EE\u72B6\u6001\uFF0C\u5DF2\u53D6\u6D88\u4FDD\u5B58\u3002");
          }
          if (!companionPromptStoreBaseline(presetName, snapshot.states, true)) {
            throw new Error("\u65E0\u6CD5\u8BB0\u5F55\u65B0\u6761\u76EE\u7684\u539F\u59CB\u72B6\u6001\uFF0C\u5DF2\u53D6\u6D88\u4FDD\u5B58\u3002");
          }
          const nextBaseline = companionRead().promptBaselines[presetName] || baseline;
          restoreBaseline(nextBaseline);
        } catch (error) {
          companionNotice("error", "\u65E0\u6CD5\u5B89\u5168\u6062\u590D\u9884\u8BBE\u539F\u59CB\u6761\u76EE\u72B6\u6001\uFF0C\u672C\u6B21\u539F\u751F\u4FDD\u5B58\u5DF2\u53D6\u6D88\uFF0C\u4EE5\u514D\u6C61\u67D3\u9884\u8BBE\u3002");
          console.warn("[\u914D\u5957\u4FA0] \u4FDD\u5B58\u524D\u6062\u590D\u539F\u59CB\u9884\u8BBE\u6761\u76EE\u72B6\u6001\u5931\u8D25", error);
          return Promise.reject(error);
        }
        manager.render?.(false);
        companionRuntime.promptSuppressSettingsEvent = true;
        let pending;
        try {
          pending = original.apply(this, args);
        } catch (error) {
          companionRuntime.promptSuppressSettingsEvent = false;
          restoreLiveSnapshot(snapshot);
          throw error;
        }
        return Promise.resolve(pending).finally(() => {
          if (companionRuntime.promptSuppressSettingsEvent) companionRuntime.promptSuppressSettingsEvent = false;
          restoreLiveSnapshot(snapshot);
        });
      };
      const bridge = { owner: state, original, wrapper };
      try {
        manager[COMPANION_PROMPT_BRIDGE_KEY] = bridge;
        manager.saveServiceSettings = wrapper;
        companionRuntime.promptManager = manager;
        companionRuntime.promptBridge = { manager, ...bridge };
      } catch (error) {
        console.warn("[\u914D\u5957\u4FA0] \u65E0\u6CD5\u63A5\u5165\u539F\u751F\u63D0\u793A\u8BCD\u4FDD\u5B58\u63A5\u53E3", error);
      }
    }
    async function companionPromptLoadModule() {
      if (companionRuntime.promptModule) return companionRuntime.promptModule;
      if (!companionRuntime.promptModulePromise) {
        companionRuntime.promptModulePromise = Promise.resolve().then(() => quickUI.importScript("/scripts/openai.js"));
      }
      const pending = companionRuntime.promptModulePromise;
      try {
        const module = await pending;
        if (!module) throw new Error("\u539F\u751F\u5BF9\u8BDD\u8865\u5168\u7BA1\u7406\u5668\u6A21\u5757\u4E3A\u7A7A\u3002");
        companionRuntime.promptModule = module;
        return module;
      } catch (error) {
        if (companionRuntime.promptModulePromise === pending) companionRuntime.promptModulePromise = null;
        throw error;
      }
    }
    async function companionPromptManager(waitForReady = true) {
      const active = companionRuntime.promptManagerRequest;
      if (active && (active.waitForReady || !waitForReady)) return active.promise;
      const request = (async () => {
        let module;
        try {
          module = await companionPromptLoadModule();
        } catch (error) {
          throw new Error("\u65E0\u6CD5\u8BFB\u53D6\u9152\u9986\u539F\u751F\u5BF9\u8BDD\u8865\u5168\u7BA1\u7406\u5668\uFF1A" + (error?.message || error));
        }
        try {
          await module?.getPresetApplicationPromise?.();
        } catch (error) {
          throw new Error("\u9884\u8BBE\u5207\u6362\u5C1A\u672A\u5B8C\u6210\uFF1A" + (error?.message || error));
        }
        const attempts = waitForReady ? 20 : 1;
        for (let i = 0; i < attempts && !signal.aborted; i++) {
          const manager = module?.promptManager;
          const order = companionPromptOrder(manager);
          if (manager && Array.isArray(manager.serviceSettings?.prompts) && Array.isArray(order) && order.length) {
            companionInstallPromptSaveBridge(manager);
            const context2 = host.getTavernContext?.() || {};
            return {
              manager,
              context: context2,
              order,
              presetName: companionPromptCurrentPresetName(context2, manager),
              strategy: manager.configuration?.promptOrder?.strategy || "global"
            };
          }
          if (i + 1 < attempts) await new Promise((resolve) => HOST_WIN.setTimeout(resolve, 50));
        }
        throw new Error("\u539F\u751F\u5BF9\u8BDD\u8865\u5168\u6761\u76EE\u7BA1\u7406\u5668\u5C1A\u672A\u5C31\u7EEA\u3002\u8BF7\u5148\u5728\u9152\u9986\u52A0\u8F7D\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\uFF0C\u518D\u91CD\u8BD5\u3002");
      })();
      const record = { waitForReady, promise: request };
      companionRuntime.promptManagerRequest = record;
      try {
        return await request;
      } finally {
        if (companionRuntime.promptManagerRequest === record) companionRuntime.promptManagerRequest = null;
      }
    }
    function companionPromptContextSignature(manager, order = companionPromptOrder(manager)) {
      const prompts = manager?.serviceSettings?.prompts;
      if (!Array.isArray(order) || !Array.isArray(prompts)) return "";
      const configuration = manager.configuration || {};
      const promptOrder = configuration.promptOrder || {};
      const toggleDisabled = Array.isArray(configuration.toggleDisabled) ? configuration.toggleDisabled.map((id) => String(id)).sort() : [];
      return JSON.stringify({
        strategy: promptOrder.strategy || "global",
        dummyId: promptOrder.dummyId == null ? null : String(promptOrder.dummyId),
        activeCharacter: manager.activeCharacter == null ? null : String(manager.activeCharacter),
        toggleDisabled,
        order: order.map((entry) => [
          entry?.identifier == null ? null : String(entry.identifier),
          Boolean(entry?.enabled)
        ]),
        prompts: prompts.map((prompt) => [
          prompt?.identifier == null ? null : String(prompt.identifier),
          Boolean(prompt?.marker),
          companionPromptCanToggle(manager, prompt)
        ])
      });
    }
    async function companionPromptReadCurrentState() {
      const { manager, presetName } = await companionPromptManager(true);
      if (!presetName) throw new Error("\u65E0\u6CD5\u8BC6\u522B\u5F53\u524D\u52A0\u8F7D\u7684\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u540D\u79F0\u3002");
      return companionPromptSnapshotFromManager(manager, presetName);
    }
    async function companionPromptResetOverlay() {
      if (!companionRuntime.promptOverlay) return { changed: 0 };
      try {
        const manager = companionRuntime.promptManager || (await companionPromptManager(true)).manager;
        companionRuntime.promptManager = manager;
        const context2 = host.getTavernContext?.() || {};
        const presetName = companionPromptCurrentPresetName(context2, manager);
        const strategy = manager.configuration?.promptOrder?.strategy || "global";
        const overlay = companionRuntime.promptOverlay;
        if (!overlay || signal.aborted) return { changed: 0 };
        const data = companionRead();
        let result = { changed: [] };
        if (strategy === "global" && !presetName) {
          throw new Error("\u65E0\u6CD5\u8BC6\u522B\u5F53\u524D\u9884\u8BBE\u540D\u79F0\uFF0C\u4E0D\u80FD\u5B89\u5168\u6062\u590D\u4E0A\u4E00\u89D2\u8272\u7684\u539F\u59CB\u6761\u76EE\u72B6\u6001\u3002");
        }
        if (strategy === "global" && presetName === overlay.presetName) {
          const restored = companionPromptRestoreBaseline(manager, overlay.presetName, null, data);
          result = restored.result;
        }
        companionRuntime.promptOverlay = null;
        companionPromptClearActive(overlay, data);
        if (result.changed?.length) manager.render?.(false);
        return { changed: result.changed?.length || 0 };
      } catch (error) {
        return { changed: 0, issue: error?.message || String(error) };
      }
    }
    function companionPromptPresetDescriptor(presetName) {
      const name = String(presetName || "").trim();
      return {
        selectId: "settings_preset_openai",
        identity: name,
        label: name,
        value: name
      };
    }
    async function companionEnsurePromptPreset(plan, role, saved, reasoningToken = null) {
      const mode = saved?.mode || "custom";
      let targetPreset = String(saved?.presetName || "").trim();
      if (mode === "shared") {
        const scheme = resourceCatalog.getPromptEntryScheme(saved?.schemeId);
        if (!scheme) throw new Error("\u89D2\u8272\u914D\u5957\u5F15\u7528\u7684\u516C\u5171\u6761\u76EE\u65B9\u6848\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u65B9\u6848\u3002");
        targetPreset = scheme.presetName;
      } else if (mode === "followPreset") {
        const explicit = plan?.fields?.preset;
        const explicitName = String(explicit?.identity || explicit?.label || explicit?.value || "").trim();
        targetPreset = explicitName || targetPreset;
      }
      if (mode === "followPreset") {
        const currentName = targetPreset || companionPromptCurrentPresetName(
          host.getTavernContext?.() || {},
          companionRuntime.promptManager
        );
        if (currentName && !resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(currentName))) {
          return { changed: false, prepared: { presetName: currentName } };
        }
        targetPreset = currentName;
      }
      let current = await companionPromptManager(true);
      if (!targetPreset) throw new Error("\u89D2\u8272\u4E13\u5C5E\u6761\u76EE\u6CA1\u6709\u8BB0\u5F55\u6240\u5C5E\u9884\u8BBE\uFF0C\u65E0\u6CD5\u5B89\u5168\u5E94\u7528\u3002");
      const explicitPreset = plan?.fields?.preset;
      if (explicitPreset) {
        const explicitNames = [explicitPreset.identity, explicitPreset.label, explicitPreset.value].map((value) => String(value ?? "").trim()).filter(Boolean);
        if (!explicitNames.includes(targetPreset)) {
          throw new Error("\u65B9\u6848\u9884\u8BBE\u300C" + (explicitPreset.label || explicitPreset.value || "\u672A\u77E5") + "\u300D\u4E0E\u89D2\u8272\u4E13\u5C5E\u6761\u76EE\u8BB0\u5F55\u7684\u9884\u8BBE\u300C" + targetPreset + "\u300D\u4E0D\u4E00\u81F4\u3002\u4E3A\u907F\u514D\u6062\u590D\u5230\u9519\u8BEF\u9884\u8BBE\uFF0C\u5DF2\u505C\u6B62\u8BE5\u9879\u3002");
        }
      }
      if (current.presetName === targetPreset) return { changed: false, prepared: current };
      const catalog = await resourceCatalog.list("preset", { mount: true, signal });
      if (signal.aborted || companionCurrentRole()?.key !== role.key) throw new Error("\u89D2\u8272\u5DF2\u5207\u6362\uFF0C\u505C\u6B62\u52A0\u8F7D\u65B9\u6848\u9884\u8BBE\u3002");
      const choice = (Array.isArray(catalog) ? catalog : []).find((item) => item.selectId === "settings_preset_openai" && !item.disabled && [item.identity, item.label, item.value].some((value) => String(value ?? "").trim() === targetPreset));
      if (!choice) throw new Error("\u5F53\u524D\u9152\u9986\u7684\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u5217\u8868\u4E2D\u627E\u4E0D\u5230\u300C" + targetPreset + "\u300D\u3002\u8BF7\u786E\u8BA4\u8BE5\u9884\u8BBE\u4ECD\u5B58\u5728\u3002");
      await resourceCatalog.apply("preset", choice, reasoningToken == null ? signal : {
        transitionToken: reasoningToken,
        transitionSignal: resourceCatalog.getRoleTransitionSignal(reasoningToken)
      });
      if (signal.aborted || companionCurrentRole()?.key !== role.key || reasoningToken != null && !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
        const error = new Error("\u89D2\u8272\u65B9\u6848\u4E8B\u52A1\u5DF2\u53D6\u6D88\uFF0C\u505C\u6B62\u52A0\u8F7D\u65B9\u6848\u9884\u8BBE\u3002");
        error.code = "TLE_COMPANION_TRANSITION_SUPERSEDED";
        throw error;
      }
      const presetWait = await resourceCatalog.waitForRolePreset(reasoningToken);
      if (presetWait.status === "superseded") {
        const error = new Error("\u89D2\u8272\u65B9\u6848\u9884\u8BBE\u52A0\u8F7D\u5DF2\u88AB\u65B0\u7684\u64CD\u4F5C\u53D6\u4EE3\u3002");
        error.code = "TLE_COMPANION_TRANSITION_SUPERSEDED";
        throw error;
      }
      if (presetWait.status === "preset-timeout") {
        throw new Error("\u5BBF\u4E3B\u672A\u786E\u8BA4\u9884\u8BBE\u300C" + targetPreset + "\u300D\u52A0\u8F7D\u5B8C\u6210\uFF1B\u4E3A\u907F\u514D\u5E94\u7528\u9519\u8BEF\u683C\u5F0F\uFF0C\u5DF2\u505C\u6B62\u540E\u7EED\u63A8\u7406\u683C\u5F0F\u64CD\u4F5C\u3002");
      }
      current = await companionPromptManager(true);
      if (current.presetName === targetPreset) return { changed: true, prepared: current };
      throw new Error("\u5BBF\u4E3B\u5DF2\u786E\u8BA4\u9884\u8BBE\u5207\u6362\uFF0C\u4F46\u539F\u751F\u6761\u76EE\u7BA1\u7406\u5668\u5F53\u524D\u8BFB\u53D6\u5230\u300C" + (current.presetName || "\u672A\u77E5\u9884\u8BBE") + "\u300D\uFF0C\u4E0E\u76EE\u6807\u300C" + targetPreset + "\u300D\u4E0D\u4E00\u81F4\u3002");
    }
    function companionPromptResolveRoleState(saved, plan, currentPresetName = "") {
      const mode = saved?.mode || "custom";
      if (mode === "shared") {
        const scheme = resourceCatalog.getPromptEntryScheme(saved?.schemeId);
        if (!scheme) throw new Error("\u89D2\u8272\u914D\u5957\u5F15\u7528\u7684\u516C\u5171\u6761\u76EE\u65B9\u6848\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u65B9\u6848\u3002");
        return {
          presetName: scheme.presetName,
          states: companionPromptMergeStateMaps({}, scheme.states),
          source: "shared",
          schemeId: scheme.id
        };
      }
      if (mode === "followPreset") {
        const targetPreset = String(saved?.presetName || plan?.fields?.preset?.identity || plan?.fields?.preset?.label || plan?.fields?.preset?.value || currentPresetName || "").trim();
        const scheme = targetPreset ? resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(targetPreset)) : null;
        if (!scheme) return null;
        return {
          presetName: scheme.presetName,
          states: companionPromptMergeStateMaps({}, scheme.states),
          source: "preset-default",
          schemeId: scheme.id
        };
      }
      return {
        presetName: String(saved?.presetName || "").trim(),
        states: companionPromptMergeStateMaps({}, saved?.states),
        source: "custom"
      };
    }
    async function companionPromptPreflight(resolvedState, prepared = null) {
      if (!resolvedState?.presetName || !resolvedState?.states || !Object.keys(resolvedState.states).length) return null;
      try {
        const resolved = prepared?.manager && prepared.presetName === resolvedState.presetName ? prepared : await companionPromptManager(true);
        const { manager, presetName, strategy } = resolved;
        if (resolvedState.presetName !== presetName) {
          return { skippedReason: "\u65B9\u6848\u8BB0\u5F55\u7684\u9884\u8BBE\u4E3A\u300C" + resolvedState.presetName + "\u300D\uFF0C\u5F53\u524D\u52A0\u8F7D\u7684\u662F\u300C" + (presetName || "\u672A\u77E5\u9884\u8BBE") + "\u300D\u3002\u8BF7\u5148\u52A0\u8F7D\u65B9\u6848\u5BF9\u5E94\u7684\u9884\u8BBE\uFF0C\u6216\u91CD\u65B0\u8BFB\u53D6\u5F53\u524D\u6761\u76EE\u72B6\u6001\u3002" };
        }
        if (strategy === "global") {
          companionPromptEnsureBaseline(manager, presetName);
          companionPromptRestoreBaseline(manager, presetName);
        }
        return {
          manager,
          presetName,
          strategy,
          signature: companionPromptContextSignature(manager),
          baselinePrepared: strategy === "global"
        };
      } catch (error) {
        if (error?.code === "TLE_PROMPT_BASELINE_RESTORE_FAILED") throw error;
        return { skippedReason: error?.message || "\u5F53\u524D\u65E0\u6CD5\u8BFB\u53D6\u539F\u751F\u9884\u8BBE\u6761\u76EE\u72B6\u6001\u3002" };
      }
    }
    async function companionPromptApplyPromptEntries(resolvedState, role, planId, prepared = null) {
      if (!resolvedState?.states || !Object.keys(resolvedState.states).length) {
        return { noRoleState: true, applied: [], changed: [], missing: [], locked: [], newEntries: [] };
      }
      let resolved = null;
      let baselinePrepared = false;
      if (prepared?.manager) {
        try {
          const module = await companionPromptLoadModule();
          await module?.getPresetApplicationPromise?.();
          const manager2 = module?.promptManager;
          if (manager2 === prepared.manager) {
            const context2 = host.getTavernContext?.() || {};
            const presetName2 = companionPromptCurrentPresetName(context2, manager2);
            const strategy2 = manager2.configuration?.promptOrder?.strategy || "global";
            const order = companionPromptOrder(manager2);
            const signature = companionPromptContextSignature(manager2, order);
            if (presetName2 === prepared.presetName && strategy2 === prepared.strategy && signature && signature === prepared.signature) {
              resolved = { manager: manager2, context: context2, order, presetName: presetName2, strategy: strategy2 };
              baselinePrepared = prepared.baselinePrepared === true && strategy2 === "global";
              companionInstallPromptSaveBridge(manager2);
            }
          }
        } catch {
        }
      }
      if (!resolved) {
        resolved = await companionPromptManager(true);
        baselinePrepared = false;
      }
      const { manager, presetName, strategy } = resolved;
      if (signal.aborted || companionCurrentRole()?.key !== role.key) {
        throw new Error("\u89D2\u8272\u5DF2\u5207\u6362\uFF0C\u505C\u6B62\u5E94\u7528\u65E7\u65B9\u6848\u3002");
      }
      if (!resolvedState.presetName || resolvedState.presetName !== presetName) {
        throw new Error("\u65B9\u6848\u8BB0\u5F55\u7684\u9884\u8BBE\u4E3A\u300C" + (resolvedState.presetName || "\u672A\u77E5") + "\u300D\uFF0C\u5F53\u524D\u52A0\u8F7D\u7684\u662F\u300C" + (presetName || "\u672A\u77E5\u9884\u8BBE") + "\u300D\u3002\u8BF7\u5148\u52A0\u8F7D\u65B9\u6848\u5BF9\u5E94\u7684\u9884\u8BBE\uFF0C\u6216\u91CD\u65B0\u8BFB\u53D6\u5F53\u524D\u6761\u76EE\u72B6\u6001\u3002");
      }
      if (strategy === "global" && !baselinePrepared) {
        companionPromptEnsureBaseline(manager, presetName);
        companionPromptRestoreBaseline(manager, presetName);
      }
      const result = companionPromptApplyToManager(manager, resolvedState.states);
      manager.render?.(false);
      const overlay = {
        roleKey: role.key,
        planId,
        presetName,
        source: resolvedState.source || "custom",
        ...resolvedState.schemeId ? { schemeId: resolvedState.schemeId } : {}
      };
      if (result.applied.length) {
        companionRuntime.promptOverlay = overlay;
        companionPromptMarkActive(overlay);
      }
      if (strategy !== "global" && result.changed.length && typeof manager.saveServiceSettings === "function") {
        await manager.saveServiceSettings();
      }
      return result;
    }
    async function companionPromptApplyPresetDefault(presetName, options = {}) {
      const targetPreset = String(presetName || "").trim();
      if (!targetPreset) return { noScheme: true, applied: [], changed: [], missing: [], locked: [] };
      if (options.resetExisting !== false && companionRuntime.promptOverlay) {
        const reset = await companionPromptResetOverlay();
        if (reset.issue) throw new Error(reset.issue);
      }
      const scheme = resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(targetPreset));
      if (!scheme) return { noScheme: true, applied: [], changed: [], missing: [], locked: [] };
      const resolved = options.prepared?.manager ? options.prepared : await companionPromptManager(true);
      const { manager, presetName: loadedPreset, strategy } = resolved;
      if (loadedPreset !== scheme.presetName) {
        throw new Error("\u9ED8\u8BA4\u6761\u76EE\u65B9\u6848\u5C5E\u4E8E\u9884\u8BBE\u300C" + scheme.presetName + "\u300D\uFF0C\u5F53\u524D\u52A0\u8F7D\u7684\u662F\u300C" + (loadedPreset || "\u672A\u77E5") + "\u300D\u3002");
      }
      if (strategy === "global") {
        companionPromptEnsureBaseline(manager, loadedPreset);
        companionPromptRestoreBaseline(manager, loadedPreset);
      }
      const result = companionPromptApplyToManager(manager, scheme.states);
      if (options.preserveUnrecorded) {
        companionPromptApplyToManager(manager, options.preserveUnrecorded);
      }
      manager.render?.(false);
      const role = options.role || companionCurrentRole();
      if (result.applied.length && role?.key) {
        const overlay = {
          roleKey: role.key,
          planId: options.planId || null,
          presetName: loadedPreset,
          source: "preset-default",
          schemeId: scheme.id
        };
        companionRuntime.promptOverlay = overlay;
        companionPromptMarkActive(overlay);
      }
      if (strategy !== "global" && result.changed.length && typeof manager.saveServiceSettings === "function") {
        await manager.saveServiceSettings();
      }
      return { ...result, scheme };
    }
    async function companionPromptApplySharedScheme(schemeId, options = {}) {
      const scheme = resourceCatalog.getPromptEntryScheme(schemeId);
      if (!scheme) throw new Error("\u6240\u9009\u516C\u5171\u6761\u76EE\u65B9\u6848\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u65B9\u6848\u5217\u8868\u3002");
      if (options.resetExisting !== false && companionRuntime.promptOverlay) {
        const reset = await companionPromptResetOverlay();
        if (reset.issue) throw new Error(reset.issue);
      }
      const resolved = options.prepared?.manager ? options.prepared : await companionPromptManager(true);
      const { manager, presetName, strategy } = resolved;
      if (presetName !== scheme.presetName) {
        throw new Error("\u65B9\u6848\u300C" + scheme.name + "\u300D\u5C5E\u4E8E\u9884\u8BBE\u300C" + scheme.presetName + "\u300D\uFF0C\u5F53\u524D\u52A0\u8F7D\u7684\u662F\u300C" + (presetName || "\u672A\u77E5\u9884\u8BBE") + "\u300D\u3002");
      }
      if (strategy === "global") {
        companionPromptEnsureBaseline(manager, presetName);
        companionPromptRestoreBaseline(manager, presetName);
      }
      const result = companionPromptApplyToManager(manager, scheme.states);
      if (options.preserveUnrecorded) {
        companionPromptApplyToManager(manager, options.preserveUnrecorded);
      }
      manager.render?.(false);
      const role = options.role || companionCurrentRole();
      if (result.applied.length && role?.key) {
        const overlay = {
          roleKey: role.key,
          planId: options.planId || null,
          presetName,
          source: "shared",
          schemeId: scheme.id
        };
        companionRuntime.promptOverlay = overlay;
        companionPromptMarkActive(overlay);
      }
      if (strategy !== "global" && result.changed.length && typeof manager.saveServiceSettings === "function") {
        await manager.saveServiceSettings();
      }
      return { ...result, scheme };
    }
    function companionPromptOnSettingsUpdated() {
      if (signal.aborted) return;
      if (companionRuntime.promptSuppressSettingsEvent) {
        companionRuntime.promptSuppressSettingsEvent = false;
      }
      if (companionRuntime.applying) return;
      const context2 = host.getTavernContext?.() || {};
      const presetName = companionPromptCurrentPresetName(context2, companionRuntime.promptManager);
      if (!presetName) return;
      if (!companionRuntime.promptLastPresetName) {
        companionRuntime.promptLastPresetName = presetName;
        return;
      }
      if (presetName === companionRuntime.promptLastPresetName) {
        if (state.chatTools.open && companionRuntime.promptOverlay?.schemeId) void companionRefreshQuickPrompt();
        return;
      }
      const previousPreset = companionRuntime.promptLastPresetName;
      companionRuntime.promptLastPresetName = presetName;
      quickCustom = null;
      if (state.chatTools.open) {
        const select = pageRoot?.querySelector("[data-companion-prompt-quick]");
        if (select) select.disabled = true;
      }
      void companionPromptApplyPresetDefault(presetName).catch((error) => {
        if (signal.aborted) return;
        if (companionPromptCurrentPresetName(host.getTavernContext?.() || {}, companionRuntime.promptManager) === presetName) {
          companionRuntime.promptLastPresetName = previousPreset;
        }
        companionNotice("warning", "\u9884\u8BBE\u300C" + presetName + "\u300D\u7684\u9ED8\u8BA4\u6761\u76EE\u65B9\u6848\u672A\u80FD\u5E94\u7528\uFF1A" + (error?.message || String(error)));
      }).finally(() => {
        if (state.chatTools.open) void companionRefreshQuickPrompt();
      });
    }
    async function companionCatalogs() {
      const run = async () => {
        const catalogs = {};
        for (const type of ["api", "preset", "reasoning", "worldInfo", "theme"]) {
          try {
            catalogs[type] = await resourceCatalog.list(type, { mount: false, signal });
          } catch (error) {
            catalogs[type] = [];
            console.warn("[\u914D\u5957\u4FA0] \u65E0\u6CD5\u8BFB\u53D6 " + type + " \u5217\u8868", error);
          }
        }
        try {
          catalogs.promptEntries = await companionPromptReadCurrentState();
        } catch (error) {
          catalogs.promptEntries = null;
          catalogs.promptEntriesError = error?.message || String(error);
          console.info("[\u914D\u5957\u4FA0] \u5F53\u524D\u65E0\u6CD5\u8BFB\u53D6\u539F\u751F\u9884\u8BBE\u6761\u76EE\u72B6\u6001\uFF1A" + catalogs.promptEntriesError);
        }
        try {
          catalogs.promptEntrySchemes = resourceCatalog.getPromptEntrySchemes();
        } catch (error) {
          catalogs.promptEntrySchemes = [];
          console.info("[\u914D\u5957\u4FA0] \u5F53\u524D\u65E0\u6CD5\u8BFB\u53D6\u516C\u5171\u6761\u76EE\u65B9\u6848\uFF1A" + (error?.message || String(error)));
        }
        return catalogs;
      };
      return performanceSampler?.measure ? performanceSampler.measure("session.companion.catalogs", run) : run();
    }
    function companionSnapshot(catalogs, role) {
      const fields = {};
      for (const field of COMPANION_FIELDS) {
        if (field.id === "promptEntries") {
          if (role && catalogs.promptEntries) {
            fields.promptEntries = { byRole: { [role.key]: {
              mode: "custom",
              presetName: catalogs.promptEntries.presetName,
              states: companionPromptMergeStateMaps({}, catalogs.promptEntries.states)
            } } };
          }
          continue;
        }
        if (field.id === "worldInfo") {
          const selected = (catalogs.worldInfo || []).filter((item2) => item2.selected && !item2.disabled && item2.value != null && String(item2.value) !== "");
          const items = selected.map((item2) => ({ value: String(item2.value), label: item2.label }));
          fields.worldInfo = {
            selectId: "world_info",
            value: items.map((item2) => item2.value),
            items,
            label: items.length ? `\u5DF2\u9009 ${items.length} \u672C\uFF1A${items.map((item2) => item2.label).join("\u3001")}` : "\u672A\u542F\u7528\u5168\u5C40\u4E16\u754C\u4E66"
          };
          continue;
        }
        const item = (catalogs[field.type] || []).find((e) => e.selected && companionEntryId(field, e));
        if (item) fields[field.id] = {
          selectId: item.selectId,
          value: item.value,
          label: item.label,
          ...field.id === "preset" && item.identity ? { identity: item.identity } : {}
        };
      }
      return fields;
    }
    function companionPlanPreview(plan, role) {
      const preview = quickUI.node("div", "tle-companion-preview");
      const fields = COMPANION_FIELDS.filter((field) => field.id === "promptEntries" ? Boolean(plan.fields?.promptEntries?.byRole?.[role?.key]) : Boolean(plan.fields?.[field.id]));
      if (!fields.length) {
        preview.append(quickUI.node("small", "tle-companion-preview-empty", "\u7A7A\u65B9\u6848"));
        return preview;
      }
      for (const field of fields) {
        const saved = field.id === "promptEntries" ? plan.fields.promptEntries.byRole[role.key] : plan.fields[field.id] || {};
        const item = quickUI.node("div", "tle-companion-preview-item" + (field.id === "worldInfo" ? " is-world-info" : ""));
        const label = quickUI.node("span", "tle-companion-preview-label", field.name);
        const rawValue = field.id === "promptEntries" ? saved.mode === "followPreset" ? "\u8DDF\u968F\u9884\u8BBE\u9ED8\u8BA4\u65B9\u6848" : saved.mode === "shared" ? (resourceCatalog.getPromptEntryScheme(saved.schemeId)?.name || "\u5DF2\u4FDD\u5B58\u65B9\u6848") + " \xB7 " + (saved.presetName || "\u672A\u77E5\u9884\u8BBE") : "\u81EA\u5B9A\u4E49 \xB7 " + Object.keys(saved.states || {}).length + " \u9879 \xB7 " + (saved.presetName || "\u672A\u77E5\u9884\u8BBE") : saved.label ?? saved.value;
        const valueText = Array.isArray(rawValue) ? rawValue.map((value2) => String(value2)).join("\u3001") : rawValue == null || rawValue === "" ? "\u2014" : String(rawValue);
        const value = quickUI.node("span", "tle-companion-preview-value", valueText);
        item.append(label, value);
        preview.append(item);
      }
      return preview;
    }
    function companionTextButton(label, action) {
      const button = quickUI.button(label, action, "menu_button");
      button.classList.remove("menu_button_icon");
      return button;
    }
    function companionChooseReasoningConflict({ roleTarget, presetTarget, preset, signal: signal2 }) {
      return new Promise((resolve) => {
        let settled = false;
        let shell = null;
        const onPanelAbort = () => finish(null);
        const finish = (value) => {
          if (settled) return;
          settled = true;
          signal2?.removeEventListener?.("abort", onAbort);
          shell?.abort?.signal?.removeEventListener?.("abort", onPanelAbort);
          try {
            if (shell && quickUI.isCurrentPanel(shell)) quickUI.closePanel(false);
          } catch {
          }
          resolve(value);
        };
        const onAbort = () => finish(null);
        if (signal2?.aborted || !quickUI?.makePanel) {
          resolve(null);
          return;
        }
        shell = quickUI.makePanel("\u63A8\u7406\u683C\u5F0F\u7ED1\u5B9A\u51B2\u7A81", null, "preset-reasoning-conflict");
        shell?.abort?.signal?.addEventListener?.("abort", onPanelAbort, { once: true });
        shell?.abort?.signal?.addEventListener("abort", onAbort, { once: true });
        const description = quickUI.node(
          "p",
          "tle-muted",
          "\u5F53\u524D\u89D2\u8272\u65B9\u6848\u4E0E\u9884\u8BBE\u300C" + String(preset?.label || preset?.identity || "\u5F53\u524D\u9884\u8BBE") + "\u300D\u7ED1\u5B9A\u7684\u63A8\u7406\u683C\u5F0F\u4E0D\u4E00\u81F4\u3002\u8BF7\u9009\u62E9\u672C\u6B21\u5E94\u7528\u4F7F\u7528\u7684\u683C\u5F0F\u3002"
        );
        const options = quickUI.node("div", "tle-companion-reasoning-options");
        const roleLabel = quickUI.node("label", "tle-companion-reasoning-option");
        const roleRadio = quickUI.node("input");
        roleRadio.type = "radio";
        roleRadio.name = "tle-companion-reasoning-choice";
        roleRadio.value = "role";
        roleRadio.checked = true;
        roleLabel.append(roleRadio, quickUI.node("span", "", "\u4F7F\u7528\u89D2\u8272\u65B9\u6848 \xB7 " + String(roleTarget?.label || roleTarget?.value || "\u539F\u6709\u683C\u5F0F")));
        const presetLabel = quickUI.node("label", "tle-companion-reasoning-option");
        const presetRadio = quickUI.node("input");
        presetRadio.type = "radio";
        presetRadio.name = "tle-companion-reasoning-choice";
        presetRadio.value = "preset";
        presetLabel.append(presetRadio, quickUI.node("span", "", "\u4F7F\u7528\u9884\u8BBE\u7ED1\u5B9A \xB7 " + String(presetTarget?.label || presetTarget?.value || "\u9884\u8BBE\u683C\u5F0F")));
        options.append(roleLabel, presetLabel);
        const note = quickUI.node("small", "tle-muted", "\u9009\u62E9\u9884\u8BBE\u7ED1\u5B9A\u4F1A\u540C\u6B65\u4FDD\u5B58\u5230\u5F53\u524D\u89D2\u8272\u914D\u5957\u65B9\u6848\uFF1B\u9009\u62E9\u89D2\u8272\u65B9\u6848\u5219\u4FDD\u7559\u539F\u914D\u7F6E\u3002\u4E24\u79CD\u9009\u62E9\u90FD\u4E0D\u4F1A\u4FEE\u6539\u9884\u8BBE\u81EA\u8EAB\u7684\u7ED1\u5B9A\u5173\u7CFB\u3002");
        const actions = quickUI.node("div", "tle-companion-actions");
        actions.append(
          companionTextButton("\u786E\u5B9A", () => finish(roleRadio.checked ? "role" : "preset")),
          companionTextButton("\u53D6\u6D88", () => finish(null))
        );
        shell.body.append(description, options, note, actions);
        signal2?.addEventListener?.("abort", onAbort, { once: true });
      });
    }
    function companionSaveRoleReasoning(planId, roleKey, target, meta) {
      if (signal.aborted || companionCurrentRole()?.key !== roleKey || !resourceCatalog.isRoleTransitionCurrent(meta?.token)) return false;
      const data = companionRead();
      const plan = data.plans.find((item) => item.id === planId && item.roles.includes(roleKey));
      if (!plan) return false;
      const current = plan.fields?.reasoning;
      if (current?.selectId === "reasoning_select" && current.value === target.value) return true;
      plan.fields = {
        ...plan.fields,
        reasoning: { selectId: "reasoning_select", value: target.value, label: target.label || target.value }
      };
      return companionSave(data);
    }
    function companionClockTime(value) {
      if (typeof value !== "string" || !/^\d{2}:\d{2}$/.test(value)) return null;
      const h = Number(value.slice(0, 2)), m = Number(value.slice(3, 5));
      return h <= 23 && m <= 59 ? [h, m] : null;
    }
    function companionScheduleState(data, role, now = /* @__PURE__ */ new Date()) {
      const rule = data.schedules?.[role?.key];
      if (!rule?.enabled || !role) return null;
      const day = companionClockTime(rule.dayStart), night = companionClockTime(rule.nightStart);
      if (!day || !night || rule.dayStart === rule.nightStart) return null;
      const valid = (id) => data.plans.some((p) => p.id === id && p.roles.includes(role.key));
      if (!valid(rule.dayPlanId) || !valid(rule.nightPlanId)) return null;
      const boundaries = [];
      for (let offset = -1; offset <= 2; offset++) {
        for (const [period, [h, m], id] of [
          ["day", day, rule.dayPlanId],
          ["night", night, rule.nightPlanId]
        ]) {
          const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, h, m).getTime();
          boundaries.push({ period, id, at });
        }
      }
      boundaries.sort((a, b) => a.at - b.at);
      const current = [...boundaries].reverse().find((p) => p.at <= now.getTime());
      const next = boundaries.find((p) => p.at > now.getTime());
      return current && next ? {
        period: current.period,
        planId: current.id,
        startedAt: current.at,
        nextAt: next.at,
        nextPeriod: next.period,
        nextPlanId: next.id,
        token: role.key + "|" + current.at + "|" + current.period
      } : null;
    }
    function companionManualHold(data, role, slot, now = Date.now()) {
      const hold = data.manualHolds?.[role?.key];
      return Boolean(slot && hold && Number(hold.until) > now && Number(hold.until) <= slot.nextAt);
    }
    function companionAutoTarget(data, role, now = /* @__PURE__ */ new Date()) {
      if (!role) return null;
      const slot = companionScheduleState(data, role, now);
      const id = slot?.planId || (!data.schedules?.[role.key]?.enabled ? data.defaults[role.key] : "");
      const plan = data.plans.find((p) => p.id === id && p.roles.includes(role.key));
      return plan ? { id: plan.id, plan, slot } : null;
    }
    function companionArmSchedule(slot) {
      HOST_WIN.clearTimeout(companionRuntime.scheduleTimer);
      companionRuntime.scheduleTimer = 0;
      if (!slot || signal.aborted) return;
      const delay = Math.min(2147e6, Math.max(250, slot.nextAt - Date.now() + 120));
      companionRuntime.scheduleTimer = HOST_WIN.setTimeout(() => {
        companionRuntime.scheduleTimer = 0;
        companionOnChatChanged();
      }, delay);
    }
    function companionQueueGenerationRetry() {
      if (signal.aborted || companionRuntime.generationRetryTimer) return;
      companionRuntime.generationRetryTimer = HOST_WIN.setTimeout(() => {
        companionRuntime.generationRetryTimer = 0;
        if (signal.aborted || !companionRuntime.pending) return;
        if (chatContext.isGenerating()) companionQueueGenerationRetry();
        else companionOnChatChanged(true);
      }, 12e3);
    }
    function companionScheduleStatus(data, role) {
      const slot = companionScheduleState(data, role);
      if (!slot) return "";
      const plan = data.plans.find((p) => p.id === slot.planId);
      const next = data.plans.find((p) => p.id === slot.nextPlanId);
      const nextTime = new Date(slot.nextAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return (slot.period === "day" ? "\u2600 \u65E5\u95F4" : "\u263E \u591C\u95F4") + "\uFF1A" + (plan?.name || "\u672A\u77E5\u65B9\u6848") + " \xB7 \u4E0B\u6B21 " + nextTime + " \u2192 " + (next?.name || "\u672A\u77E5\u65B9\u6848");
    }
    function companionToggleDefault(planId, role = companionCurrentRole()) {
      if (!role) return false;
      const data = companionRead();
      const plan = data.plans.find((item) => item.id === planId && item.roles.includes(role.key));
      if (!plan) {
        companionNotice("warning", "\u8BE5\u65B9\u6848\u5DF2\u5931\u6548\u6216\u4E0D\u5C5E\u4E8E\u5F53\u524D\u89D2\u8272\u3002");
        return false;
      }
      const wasDefault = data.defaults[role.key] === planId;
      if (wasDefault) delete data.defaults[role.key];
      else data.defaults[role.key] = planId;
      if (!companionSave(data)) return false;
      companionRefreshList();
      const scheduleActive = data.schedules?.[role.key]?.enabled === true;
      companionNotice("success", wasDefault ? "\u5DF2\u53D6\u6D88\u89D2\u8272\u9ED8\u8BA4\u65B9\u6848\u3002" : "\u5DF2\u8BBE\u4E3A\u89D2\u8272\u9ED8\u8BA4\u300C" + plan.name + "\u300D\uFF1B\u5176\u4ED6\u65B9\u6848\u7684\u9ED8\u8BA4\u72B6\u6001\u5DF2\u81EA\u52A8\u53D6\u6D88\u3002" + (scheduleActive ? " \u5F53\u524D\u542F\u7528\u4E86\u65E5\u591C\u5B9A\u65F6\uFF0C\u5B9E\u9645\u5E94\u7528\u4ECD\u4EE5\u65F6\u6BB5\u65B9\u6848\u4E3A\u51C6\u3002" : ""));
      return true;
    }
    let quickPromptRevision = 0, quickPromptBusy = false, quickPromptPreset = "";
    let quickCustom = null;
    function quickPromptChoices(presetName) {
      return (resourceCatalog.getPromptEntrySchemes(companionPromptPresetDescriptor(presetName)) || []).filter((scheme) => scheme.presetName === presetName);
    }
    function quickPromptMatches(states, scheme) {
      const keys = Object.keys(scheme?.states || {});
      return keys.length > 0 && keys.every((id) => Object.hasOwn(states, id) && states[id] === scheme.states[id]);
    }
    async function companionRefreshQuickPrompt() {
      const select = pageRoot?.querySelector("[data-companion-prompt-quick]");
      if (!select || !state.chatTools.open || signal.aborted || quickPromptBusy) return;
      const revision = ++quickPromptRevision;
      const role = companionCurrentRole();
      const name = companionPromptCurrentPresetName(host.getTavernContext?.() || {}, companionRuntime.promptManager);
      function option(value, label, disabled = false) {
        const node = quickUI.node("option", "", label);
        node.value = value;
        node.disabled = disabled;
        return node;
      }
      function unavailable(label) {
        select.replaceChildren(option("", label));
        select.disabled = true;
        quickPromptPreset = "";
      }
      if (!role?.key || !name) {
        unavailable("\u5F53\u524D\u9884\u8BBE\u4E0D\u53EF\u7528");
        return;
      }
      if (companionRuntime.applying) {
        unavailable("\u65B9\u6848\u5E94\u7528\u4E2D");
        return;
      }
      select.disabled = true;
      try {
        const prepared = await companionPromptManager(false);
        if (revision !== quickPromptRevision || signal.aborted || !state.chatTools.open || pageRoot?.querySelector("[data-companion-prompt-quick]") !== select || companionCurrentRole()?.key !== role.key) return;
        if (prepared.presetName !== name || companionPromptCurrentPresetName(host.getTavernContext?.() || {}, prepared.manager) !== name) {
          unavailable("\u9884\u8BBE\u5DF2\u5207\u6362\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00");
          return;
        }
        const schemes = quickPromptChoices(name);
        const defaultScheme = resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(name));
        const states = companionPromptSnapshotFromManager(prepared.manager, name).states;
        const overlay = companionRuntime.promptOverlay;
        const current = overlay?.roleKey === role.key && overlay.presetName === name ? overlay : null;
        const isCustom = quickCustom?.roleKey === role.key && quickCustom.presetName === name && quickCustom.overlay === current;
        const applied = !isCustom && current?.schemeId ? schemes.find((scheme) => scheme.id === current.schemeId && quickPromptMatches(states, scheme)) : null;
        const follows = applied && current.source === "preset-default" && defaultScheme?.id === applied.id;
        select.replaceChildren(
          option("custom", "\u81EA\u5B9A\u4E49\u65B9\u6848"),
          option("default", "\u8DDF\u968F\u9884\u8BBE\u9ED8\u8BA4\u65B9\u6848" + (defaultScheme ? "" : "\uFF08\u65E0\uFF09"), !defaultScheme),
          ...schemes.map((scheme) => option("scheme:" + scheme.id, scheme.name))
        );
        select.value = follows ? "default" : applied ? "scheme:" + applied.id : "custom";
        quickPromptPreset = name;
        select.disabled = companionRuntime.applying || chatContext.isGenerating();
      } catch {
        if (revision === quickPromptRevision && !signal.aborted) unavailable("\u6761\u76EE\u5C1A\u672A\u5C31\u7EEA");
      }
    }
    async function companionChangeQuickPrompt(select) {
      if (quickPromptBusy || signal.aborted) return;
      const value = select.value, expectedPreset = quickPromptPreset, role = companionCurrentRole();
      ++quickPromptRevision;
      quickPromptBusy = true;
      select.disabled = true;
      try {
        if (!role?.key || !expectedPreset || companionRuntime.applying || chatContext.isGenerating()) {
          throw new Error("\u5F53\u524D\u6B63\u5728\u5207\u6362\u89D2\u8272\u6216\u751F\u6210\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
        }
        const prepared = await companionPromptManager(false);
        if (signal.aborted || companionRuntime.applying || chatContext.isGenerating() || companionCurrentRole()?.key !== role.key || prepared.presetName !== expectedPreset || companionPromptCurrentPresetName(host.getTavernContext?.() || {}, prepared.manager) !== expectedPreset) {
          throw new Error("\u5F53\u524D\u89D2\u8272\u6216\u9884\u8BBE\u5DF2\u53D8\u5316\uFF0C\u672A\u5E94\u7528\u65E7\u65B9\u6848\u3002");
        }
        const overlay = companionRuntime.promptOverlay;
        if (overlay && (overlay.roleKey !== role.key || overlay.presetName !== expectedPreset)) {
          throw new Error("\u4E0A\u4E00\u89D2\u8272\u6216\u9884\u8BBE\u7684\u6761\u76EE\u72B6\u6001\u5C1A\u672A\u6062\u590D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
        }
        if (value === "custom") {
          quickCustom = { roleKey: role.key, presetName: expectedPreset, overlay: overlay || null };
          return;
        }
        const schemes = quickPromptChoices(expectedPreset);
        const scheme = value === "default" ? resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(expectedPreset)) : value.startsWith("scheme:") ? schemes.find((item) => item.id === value.slice(7)) : null;
        if (!scheme || !schemes.some((item) => item.id === scheme.id)) throw new Error("\u5F53\u524D\u9884\u8BBE\u6CA1\u6709\u8BE5\u6761\u76EE\u65B9\u6848\u3002");
        const currentStates = companionPromptSnapshotFromManager(prepared.manager, expectedPreset).states;
        const source = value === "default" ? "preset-default" : "shared";
        if (overlay?.schemeId === scheme.id && overlay.source === source && quickPromptMatches(currentStates, scheme)) {
          quickCustom = null;
          return;
        }
        const preserveUnrecorded = Object.fromEntries(Object.entries(currentStates).filter(([id]) => !Object.hasOwn(scheme.states || {}, id)));
        const opts = { prepared, role, resetExisting: false, preserveUnrecorded };
        const result = value === "default" ? await companionPromptApplyPresetDefault(expectedPreset, opts) : await companionPromptApplySharedScheme(scheme.id, opts);
        const observed = companionPromptSnapshotFromManager(prepared.manager, expectedPreset).states;
        const mismatched = Object.keys(scheme.states || {}).filter((id) => Object.hasOwn(observed, id) && observed[id] !== scheme.states[id]);
        if (!result.applied?.length || mismatched.length) {
          throw new Error("\u65B9\u6848\u300C" + scheme.name + "\u300D\u672A\u6B63\u786E\u5207\u6362\uFF1A" + (mismatched.length ? "\u6761\u76EE\u72B6\u6001\u4E0D\u4E00\u81F4\uFF1A" + mismatched.slice(0, 5).join("\u3001") : "\u6CA1\u6709\u53EF\u5E94\u7528\u7684\u6761\u76EE"));
        }
        quickCustom = null;
        if (result.missing?.length || result.locked?.length) {
          companionNotice("warning", "\u5DF2\u5207\u6362\u300C" + scheme.name + "\u300D\uFF0C\u4F46\u6709 " + ((result.missing?.length || 0) + (result.locked?.length || 0)) + " \u4E2A\u6761\u76EE\u7F3A\u5931\u6216\u9501\u5B9A\uFF1B\u65B0\u589E\u6761\u76EE\u4FDD\u6301\u539F\u72B6\u6001\u3002");
        } else {
          companionNotice("success", "\u5DF2\u5207\u6362\u300C" + scheme.name + "\u300D\uFF1A" + (result.changed?.length || 0) + " \u4E2A\u6761\u76EE\u72B6\u6001\u53D1\u751F\u53D8\u5316\uFF0C\u5176\u4F59\u6761\u76EE\u4FDD\u7559\u3002");
        }
      } catch (error) {
        if (!signal.aborted) companionNotice("warning", error?.message || String(error));
      } finally {
        quickPromptBusy = false;
        void companionRefreshQuickPrompt();
      }
    }
    function companionRefreshList(data = null, role = void 0) {
      const list = state.chatTools.panel?.querySelector("[data-companion-list]");
      const heading = state.chatTools.panel?.querySelector("[data-companion-role]");
      if (!list) return;
      void companionRefreshQuickPrompt();
      if (role === void 0) role = companionCurrentRole();
      data ||= companionRead();
      const plans = role ? data.plans.filter((p) => p.roles.includes(role.key)) : [];
      const headingText = role ? role.name + " \xB7 " + plans.length + " \u5957\u65B9\u6848" : "\u5F53\u524D\u4E0D\u662F\u5355\u89D2\u8272\u804A\u5929";
      if (heading && heading.textContent !== headingText) heading.textContent = headingText;
      if (!role) {
        list.replaceChildren(quickUI.node("p", "tle-quick-empty", "\u8BF7\u5148\u5207\u6362\u5230\u4E00\u4E2A\u89D2\u8272\u3002\u7FA4\u804A\u6682\u4E0D\u5173\u8054\u914D\u5957\u65B9\u6848\u3002"));
        return;
      }
      if (!plans.length) {
        list.replaceChildren(quickUI.node("p", "tle-quick-empty", "\u8FD8\u6CA1\u6709\u7ED1\u5B9A\u65B9\u6848\u3002\u53EF\u5C06\u5F53\u524D\u914D\u7F6E\u76F4\u63A5\u4FDD\u5B58\u4E3A\u7B2C\u4E00\u5957\u65B9\u6848\u3002"));
        return;
      }
      const fragment = HOST_DOC.createDocumentFragment();
      for (const plan of plans) {
        const isDefault = data.defaults[role.key] === plan.id;
        const rule = data.schedules?.[role.key];
        const isDay = rule?.enabled && rule.dayPlanId === plan.id;
        const isNight = rule?.enabled && rule.nightPlanId === plan.id;
        const row = quickUI.node("div", "tle-companion-plan" + (isDefault ? " is-default" : ""));
        const summary = quickUI.node("div", "tle-companion-copy");
        const headingRow = quickUI.node("div", "tle-companion-heading-row");
        const titleRow = quickUI.node("div", "tle-companion-title");
        titleRow.append(quickUI.node("strong", "", plan.name));
        if (isDefault) titleRow.append(quickUI.node("span", "tle-companion-default-badge", "\u2605 \u89D2\u8272\u9ED8\u8BA4"));
        if (isDay) titleRow.append(quickUI.node("span", "tle-companion-schedule-badge", "\u2600 \u65E5\u95F4"));
        if (isNight) titleRow.append(quickUI.node("span", "tle-companion-schedule-badge", "\u263E \u591C\u95F4"));
        const controls = quickUI.node("div", "tle-companion-actions");
        const setDefault = companionTextButton(isDefault ? "\u53D6\u6D88\u9ED8\u8BA4" : "\u8BBE\u4E3A\u9ED8\u8BA4", () => {
          companionToggleDefault(plan.id, role);
        });
        setDefault.classList.add("tle-companion-default-action");
        setDefault.classList.toggle("active", isDefault);
        setDefault.setAttribute("aria-pressed", String(isDefault));
        const apply = companionTextButton("\u5E94\u7528", () => {
          void companionApply(plan.id);
        });
        apply.disabled = companionRuntime.applying;
        controls.append(setDefault, apply);
        headingRow.append(titleRow, controls);
        summary.append(headingRow);
        summary.append(companionPlanPreview(plan, role));
        row.append(summary);
        fragment.append(row);
      }
      list.replaceChildren(fragment);
    }
    function companionBuildWorldInfoPicker(select, toggle) {
      const wrapper = quickUI.node("div", "tle-companion-worldbook-picker");
      const trigger = quickUI.node("button", "text_pole tle-companion-worldbook-trigger");
      trigger.type = "button";
      trigger.setAttribute("aria-label", "\u5168\u5C40\u4E16\u754C\u4E66");
      trigger.setAttribute("aria-haspopup", "true");
      trigger.setAttribute("aria-expanded", "false");
      const triggerLabel = quickUI.node("span", "tle-companion-worldbook-trigger-label");
      const arrow = quickUI.node("i", "fa-solid fa-chevron-down");
      arrow.setAttribute("aria-hidden", "true");
      trigger.append(triggerLabel, arrow);
      const menu = quickUI.node("div", "tle-companion-worldbook-menu");
      menu.setAttribute("role", "group");
      menu.setAttribute("aria-label", "\u5168\u5C40\u4E16\u754C\u4E66");
      menu.id = "tle-companion-worldbook-menu-" + quickUI.nextSequence();
      trigger.setAttribute("aria-controls", menu.id);
      const supportsPopover = typeof menu.showPopover === "function";
      if (supportsPopover) menu.setAttribute("popover", "auto");
      select.hidden = true;
      select.tabIndex = -1;
      select.setAttribute("aria-hidden", "true");
      const controls = [];
      for (const option of [...select.options]) {
        const row = quickUI.node("label", "checkbox_label tle-companion-worldbook-option");
        const checkbox = quickUI.node("input", "checkbox");
        checkbox.type = "checkbox";
        checkbox.checked = option.selected;
        checkbox.disabled = option.disabled || !toggle.checked;
        checkbox.setAttribute("aria-label", option.textContent || option.value);
        const label = quickUI.node("span", "", option.textContent || option.value);
        row.append(checkbox, label);
        menu.append(row);
        controls.push({ option, checkbox, row });
        checkbox.addEventListener("change", () => {
          if (option.disabled || !toggle.checked) {
            checkbox.checked = option.selected;
            return;
          }
          option.selected = checkbox.checked;
          updateSummary();
          select.dispatchEvent(new HOST_WIN.Event("change", { bubbles: true }));
        });
      }
      function updateSummary() {
        const selected = [...select.selectedOptions];
        triggerLabel.textContent = selected.length ? "\u5DF2\u9009 " + selected.length + " \u672C\u4E16\u754C\u4E66" : "\u9009\u62E9\u4E16\u754C\u4E66";
        trigger.title = selected.length ? selected.map((option) => option.textContent.trim()).join("\u3001") : "\u70B9\u51FB\u9009\u62E9\u5168\u5C40\u4E16\u754C\u4E66";
      }
      let open = false;
      let nativePopoverOpen = false;
      const removeOpenListeners = () => {
        HOST_DOC.removeEventListener("pointerdown", handleOutsidePointer, true);
        HOST_DOC.removeEventListener("keydown", handleEscape, true);
        HOST_WIN.removeEventListener("resize", positionMenu);
        HOST_DOC.removeEventListener("scroll", positionMenu, true);
      };
      const positionMenu = () => {
        if (!nativePopoverOpen) return;
        const rect = trigger.getBoundingClientRect();
        const viewportWidth = Math.max(1, Number(HOST_WIN.innerWidth) || HOST_DOC.documentElement.clientWidth || rect.right);
        const viewportHeight = Math.max(1, Number(HOST_WIN.innerHeight) || HOST_DOC.documentElement.clientHeight || rect.bottom);
        const width = Math.max(160, Math.min(Math.max(rect.width, 220), viewportWidth - 16));
        const left = Math.max(8, Math.min(rect.left, viewportWidth - width - 8));
        const below = Math.max(0, viewportHeight - rect.bottom - 8);
        const above = Math.max(0, rect.top - 8);
        const openAbove = below < Math.min(220, above) && above > below;
        const available = Math.max(100, Math.min(300, openAbove ? above : Math.max(below, above)));
        const top = openAbove ? Math.max(8, rect.top - available - 4) : Math.min(Math.max(8, viewportHeight - available - 8), rect.bottom + 4);
        menu.style.left = left + "px";
        menu.style.top = top + "px";
        menu.style.width = width + "px";
        menu.style.maxHeight = available + "px";
      };
      const handleOutsidePointer = (event) => {
        if (!wrapper.contains(event.target)) setOpen(false);
      };
      const handleEscape = (event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        setOpen(false);
        trigger.focus();
      };
      function setOpen(next) {
        if (next === open) return;
        open = next;
        menu.classList.toggle("is-open", open);
        trigger.setAttribute("aria-expanded", String(open));
        if (open) {
          if (supportsPopover) {
            try {
              menu.showPopover();
              nativePopoverOpen = true;
            } catch {
              nativePopoverOpen = false;
              menu.removeAttribute("popover");
            }
          }
          if (nativePopoverOpen) {
            positionMenu();
            HOST_WIN.addEventListener("resize", positionMenu, { passive: true });
            HOST_DOC.addEventListener("scroll", positionMenu, true);
          } else {
            HOST_DOC.addEventListener("pointerdown", handleOutsidePointer, true);
            HOST_DOC.addEventListener("keydown", handleEscape, true);
          }
        } else {
          if (nativePopoverOpen) {
            try {
              if (menu.matches(":popover-open")) menu.hidePopover();
            } catch {
              try {
                menu.hidePopover();
              } catch {
              }
            }
          }
          nativePopoverOpen = false;
          removeOpenListeners();
        }
      }
      const handlePopoverToggle = (event) => {
        if (!supportsPopover) return;
        const next = event.newState === "open";
        if (next === open) return;
        open = next;
        menu.classList.toggle("is-open", open);
        trigger.setAttribute("aria-expanded", String(open));
        if (open) {
          nativePopoverOpen = true;
          positionMenu();
          HOST_WIN.addEventListener("resize", positionMenu, { passive: true });
          HOST_DOC.addEventListener("scroll", positionMenu, true);
        } else {
          nativePopoverOpen = false;
          removeOpenListeners();
        }
      };
      const handleTriggerClick = () => setOpen(!open);
      const handleToggleChange = () => setEnabled(toggle.checked);
      menu.addEventListener("toggle", handlePopoverToggle);
      trigger.addEventListener("click", handleTriggerClick);
      wrapper.append(trigger, menu, select);
      updateSummary();
      const setEnabled = (enabled) => {
        select.disabled = !enabled;
        trigger.disabled = !enabled || !select.options.length;
        for (const { option, checkbox, row } of controls) {
          checkbox.disabled = !enabled || option.disabled;
          row.classList.toggle("is-disabled", checkbox.disabled);
        }
        if (!enabled) setOpen(false);
      };
      toggle.addEventListener("change", handleToggleChange);
      setEnabled(toggle.checked);
      let disposed = false;
      let removalObserver = null;
      const cleanup = () => {
        if (disposed) return;
        disposed = true;
        setOpen(false);
        menu.removeEventListener("toggle", handlePopoverToggle);
        trigger.removeEventListener("click", handleTriggerClick);
        toggle.removeEventListener("change", handleToggleChange);
        removalObserver?.disconnect();
        removalObserver = null;
        companionPickerCleanups.delete(cleanup);
      };
      companionPickerCleanups.add(cleanup);
      if (typeof HOST_WIN.MutationObserver === "function") {
        removalObserver = new HOST_WIN.MutationObserver(() => {
          if (!wrapper.isConnected) cleanup();
        });
        removalObserver.observe(HOST_DOC.documentElement, { childList: true, subtree: true });
      }
      return { node: wrapper, trigger, menu, setEnabled, updateSummary, destroy: cleanup };
    }
    function companionEditorRow(field, catalogs, saved, role, capturePromptDefault = false, targetPresetName = "") {
      if (field.id === "promptEntries") {
        let refreshPromptControls = function() {
          const mode = promptState.mode;
          const expectedPreset = String(promptState.targetPresetName || savedRole?.presetName || catalogs.promptEntries?.presetName || "").trim();
          const matching = (catalogs.promptEntrySchemes || []).filter((item) => !expectedPreset || item.presetName === expectedPreset);
          const option = (value, label, disabled = false) => {
            const node = quickUI.node("option", "", label);
            node.value = value;
            node.disabled = disabled;
            return node;
          };
          modeSelect.replaceChildren(option("custom", "\u81EA\u5B9A\u4E49\u65B9\u6848"));
          for (const scheme of matching) {
            modeSelect.appendChild(option("scheme:" + scheme.id, scheme.name));
          }
          if (mode === "shared" && !matching.some((item) => item.id === promptState.schemeId)) {
            modeSelect.appendChild(option(
              "scheme:" + promptState.schemeId,
              "\u539F\u65B9\u6848\u4E0D\u53EF\u7528\u6216\u5C5E\u4E8E\u5176\u4ED6\u9884\u8BBE",
              true
            ));
          }
          modeSelect.appendChild(option("followPreset", "\u8DDF\u968F\u9884\u8BBE\u9ED8\u8BA4\u65B9\u6848"));
          modeSelect.value = mode === "shared" ? "scheme:" + promptState.schemeId : mode;
          readButton.hidden = mode !== "custom";
          if (mode === "shared") {
            const selected = matching.find((item) => item.id === promptState.schemeId);
            status.textContent = selected ? selected.presetName + " \xB7 " + Object.keys(selected.states || {}).length + " \u9879" : "\u539F\u65B9\u6848\u4E0D\u53EF\u7528\uFF0C\u8BF7\u9009\u62E9\u6709\u6548\u65B9\u6848";
            status.title = selected ? "\u516C\u5171\u65B9\u6848\u53EA\u4FDD\u5B58\u4E00\u4EFD\uFF0C\u591A\u4E2A\u89D2\u8272\u53EF\u4EE5\u5F15\u7528\uFF1B\u4FEE\u6539\u540E\u53EA\u5F71\u54CD\u4EE5\u540E\u660E\u786E\u5E94\u7528\u7684\u64CD\u4F5C" : "\u516C\u5171\u65B9\u6848\u5FC5\u987B\u5C5E\u4E8E\u89D2\u8272\u65B9\u6848\u6240\u4F7F\u7528\u7684\u9884\u8BBE";
          } else if (mode === "followPreset") {
            status.textContent = "\u8DDF\u968F\u76EE\u6807\u9884\u8BBE\u7ED1\u5B9A\u7684\u9ED8\u8BA4\u6761\u76EE\u65B9\u6848";
            status.title = "\u76EE\u6807\u9884\u8BBE\u6CA1\u6709\u9ED8\u8BA4\u65B9\u6848\u65F6\uFF0C\u4E0D\u989D\u5916\u4FEE\u6539\u6761\u76EE\u72B6\u6001";
          } else if (promptState.snapshot) {
            status.textContent = Object.keys(promptState.snapshot.states || {}).length + " \u9879 \xB7 " + (promptState.snapshot.presetName || "\u672A\u77E5\u9884\u8BBE");
            status.title = expectedPreset && expectedPreset !== promptState.snapshot.presetName ? "\u8BFB\u53D6\u72B6\u6001\u6765\u81EA\u53E6\u4E00\u4E2A\u9884\u8BBE\uFF1B\u8BF7\u91CD\u65B0\u8BFB\u53D6\u76EE\u6807\u9884\u8BBE\u7684\u6761\u76EE\u72B6\u6001" : "\u89D2\u8272\u72EC\u7ACB\u4FDD\u5B58\u7684\u6761\u76EE\u6807\u8BC6\u4E0E\u542F\u7528\u72B6\u6001";
          } else {
            status.textContent = catalogs.promptEntriesError ? "\u539F\u751F\u6761\u76EE\u672A\u5C31\u7EEA" : "\u5C1A\u672A\u8BB0\u5F55\uFF0C\u8BF7\u70B9\u51FB\u8BFB\u53D6";
            status.title = catalogs.promptEntriesError || "\u6CBF\u7528\u539F\u6709\u914D\u5957\u4FA0\u65B9\u5F0F\uFF0C\u4E3A\u5F53\u524D\u89D2\u8272\u72EC\u7ACB\u4FDD\u5B58\u6761\u76EE\u5F00\u5173";
          }
        };
        const line2 = quickUI.node("div", "tle-companion-field");
        const toggle2 = quickUI.node("input");
        toggle2.type = "checkbox";
        const savedRole = saved?.byRole?.[role?.key] || null;
        const initialMode = savedRole?.mode || "custom";
        const initialSnapshot = initialMode === "custom" && savedRole?.states ? { presetName: savedRole.presetName, states: companionPromptMergeStateMaps({}, savedRole.states) } : capturePromptDefault ? catalogs.promptEntries : null;
        const promptState = {
          mode: initialMode,
          snapshot: initialSnapshot ? {
            presetName: initialSnapshot.presetName,
            states: companionPromptMergeStateMaps({}, initialSnapshot.states)
          } : null,
          schemeId: savedRole?.schemeId || "",
          targetPresetName: String(targetPresetName || savedRole?.presetName || catalogs.promptEntries?.presetName || "").trim()
        };
        toggle2.checked = Boolean(savedRole || capturePromptDefault && catalogs.promptEntries);
        const name2 = quickUI.node("span", "tle-companion-field-label", field.name);
        const tools = quickUI.node("div", "tle-companion-prompt-tools");
        const status = quickUI.node("small", "", "");
        const modeSelect = quickUI.node("select", "text_pole");
        modeSelect.setAttribute("aria-label", "\u9884\u8BBE\u6761\u76EE\u65B9\u6848");
        const readButton = companionTextButton(promptState.snapshot ? "\u91CD\u8BFB" : "\u8BFB\u53D6", async () => {
          readButton.disabled = true;
          status.textContent = "\u6B63\u5728\u8BFB\u53D6\u2026";
          try {
            const snapshot = await companionPromptReadCurrentState();
            promptState.snapshot = {
              presetName: snapshot.presetName,
              states: companionPromptMergeStateMaps({}, snapshot.states)
            };
            promptState.mode = "custom";
            promptState.schemeId = "";
            toggle2.checked = true;
            refreshPromptControls();
            status.textContent = Object.keys(snapshot.states).length + " \u9879 \xB7 " + snapshot.presetName;
            status.title = "\u53EA\u4FDD\u5B58\u6761\u76EE\u6807\u8BC6\u4E0E\u542F\u7528\u72B6\u6001\uFF1B\u6B63\u6587\u3001\u540D\u79F0\u548C\u6392\u5E8F\u8DDF\u968F\u539F\u751F\u9884\u8BBE";
          } catch (error) {
            status.textContent = "\u6682\u4E0D\u53EF\u8BFB\u53D6";
            status.title = error?.message || String(error);
            companionNotice("warning", status.title);
          } finally {
            readButton.disabled = false;
          }
        });
        readButton.title = "\u4ECE\u5F53\u524D\u5DF2\u52A0\u8F7D\u7684\u539F\u751F\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u8BFB\u53D6\u6761\u76EE\u542F\u7528\u72B6\u6001";
        modeSelect.addEventListener("change", () => {
          const selected = modeSelect.value;
          promptState.mode = selected.startsWith("scheme:") ? "shared" : selected;
          promptState.schemeId = promptState.mode === "shared" ? selected.slice(7) : "";
          refreshPromptControls();
        });
        toggle2.addEventListener("change", () => {
          if (!toggle2.checked) return;
          if (promptState.mode === "custom" && !promptState.snapshot) status.textContent = "\u8BF7\u5148\u8BFB\u53D6\u5F53\u524D\u72B6\u6001";
          if (promptState.mode === "shared" && !promptState.schemeId) status.textContent = "\u8BF7\u5148\u9009\u62E9\u5DF2\u4FDD\u5B58\u65B9\u6848";
        });
        refreshPromptControls();
        tools.append(status, modeSelect, readButton);
        line2.append(toggle2, name2, tools);
        return {
          line: line2,
          toggle: toggle2,
          select: null,
          choices: [],
          saved,
          promptState,
          modeSelect,
          setTargetPreset(value) {
            promptState.targetPresetName = String(value || "").trim();
            refreshPromptControls();
          }
        };
      }
      const line = quickUI.node("div", "tle-companion-field");
      const toggle = quickUI.node("input");
      toggle.type = "checkbox";
      toggle.checked = Boolean(saved);
      const isWorldInfo = field.id === "worldInfo";
      const name = quickUI.node(
        "span",
        "tle-companion-field-label",
        isWorldInfo && !saved ? "\u5168\u5C40\u4E16\u754C\u4E66\uFF08\u672A\u4FDD\u5B58\uFF09" : field.name
      );
      const select = quickUI.node("select", "text_pole");
      select.setAttribute("aria-label", field.name);
      const choices = (catalogs[field.type] || []).filter((item) => companionEntryId(field, item) && !item.disabled && (field.id !== "worldInfo" || item.value != null && String(item.value) !== ""));
      const known = /* @__PURE__ */ new Set();
      if (isWorldInfo) {
        select.multiple = true;
        const savedValues = saved && Array.isArray(saved.value) ? new Set(saved.value.map((value) => String(value))) : null;
        for (const item of choices) {
          const value = String(item.value);
          known.add(value);
          const option = quickUI.node("option", "", item.label);
          option.value = value;
          option.selected = savedValues ? savedValues.has(value) : Boolean(item.selected);
          select.append(option);
        }
        if (savedValues) {
          const savedItems = new Map((Array.isArray(saved.items) ? saved.items : []).map((item) => [String(item.value), String(item.label || item.value)]));
          for (const value of savedValues) {
            if (known.has(value)) continue;
            const option = quickUI.node("option", "", "\u539F\u914D\u7F6E\uFF08\u5F53\u524D\u672A\u8BFB\u53D6\uFF09\uFF1A" + (savedItems.get(value) || value));
            option.value = value;
            option.disabled = true;
            option.selected = true;
            select.append(option);
          }
        }
      } else {
        for (const item of choices) {
          const signature = JSON.stringify([item.selectId, item.value]);
          if (known.has(signature)) continue;
          known.add(signature);
          const option = quickUI.node("option", "", item.label);
          option.value = signature;
          select.append(option);
        }
        const savedPresetChoice = field.id === "preset" && saved?.identity ? choices.find((item) => item.identity === saved.identity) : field.id === "preset" && saved?.label ? choices.find((item) => item.label === saved.label) : null;
        const savedSignature = savedPresetChoice ? JSON.stringify([savedPresetChoice.selectId, savedPresetChoice.value]) : saved && JSON.stringify([saved.selectId, saved.value]);
        if (savedSignature && !known.has(savedSignature)) {
          const old = quickUI.node("option", "", "\u539F\u914D\u7F6E\uFF08\u5F53\u524D\u672A\u8BFB\u53D6\uFF09\uFF1A" + (saved.label || saved.value));
          old.value = savedSignature;
          select.prepend(old);
        }
        if (savedSignature) select.value = savedSignature;
        else {
          const active = choices.find((item) => item.selected);
          if (active) select.value = JSON.stringify([active.selectId, active.value]);
        }
      }
      if (!select.options.length) {
        const missing = quickUI.node("option", "", "\u5F53\u524D\u65E0\u6CD5\u8BFB\u53D6\u8BE5\u9879\uFF0C\u8BF7\u5148\u6253\u5F00\u539F\u751F\u8BBE\u7F6E");
        missing.value = "";
        missing.disabled = true;
        select.append(missing);
        toggle.checked = false;
        toggle.disabled = true;
      }
      const picker = isWorldInfo ? companionBuildWorldInfoPicker(select, toggle) : null;
      if (!isWorldInfo) {
        select.disabled = !toggle.checked;
        toggle.addEventListener("change", () => {
          select.disabled = !toggle.checked;
        });
      }
      line.append(toggle, name, picker?.node || select);
      if (isWorldInfo) line.title = saved ? "\u53EF\u591A\u9009\uFF1B\u5E94\u7528\u65B9\u6848\u65F6\u4F1A\u6309\u6B64\u6E05\u5355\u540C\u6B65\u5168\u5C40\u4E16\u754C\u4E66" : "\u8BE5\u65E7\u65B9\u6848\u5C1A\u672A\u8BB0\u5F55\u5168\u5C40\u4E16\u754C\u4E66\uFF1B\u52FE\u9009\u5DE6\u4FA7\u5E76\u4FDD\u5B58\uFF0C\u5373\u53EF\u8BB0\u5F55\u5F53\u524D\u5DF2\u9009\u4E66\u76EE";
      return { line, toggle, select, choices, saved, picker };
    }
    async function companionOpenEditor(planId = "", duplicate = false, replaceCurrent = false) {
      const role = companionCurrentRole();
      if (!role) {
        companionNotice("warning", "\u8BF7\u5148\u8FDB\u5165\u5355\u89D2\u8272\u804A\u5929\u3002");
        return;
      }
      if (companionRuntime.applying) return;
      if (companionRuntime.promptOverlay && companionRuntime.promptOverlay.roleKey !== role.key) {
        await companionPromptResetOverlay();
      }
      quickUI.closeChatTools();
      const savedData = companionRead();
      const source = savedData.plans.find((p) => p.id === planId && p.roles.includes(role.key));
      if (planId && !source) {
        companionNotice("warning", "\u65B9\u6848\u5DF2\u4E0D\u5B58\u5728\u3002");
        return;
      }
      const shell = quickUI.makePanel(source ? duplicate ? "\u590D\u5236\u914D\u5957\u65B9\u6848" : "\u7F16\u8F91\u914D\u5957\u65B9\u6848" : "\u4FDD\u5B58\u5F53\u524D\u914D\u5957\u65B9\u6848", null, "companion-editor");
      const pending = quickUI.node("p", "tle-muted", "\u8BFB\u53D6\u5F53\u524D\u5FEB\u5207\u9879\u76EE\u4E2D\u2026");
      shell.body.append(pending);
      const catalogs = await companionCatalogs();
      if (!quickUI.isCurrentPanel(shell) || signal.aborted) return;
      pending.remove();
      const fields = source && !replaceCurrent ? source.fields : companionSnapshot(catalogs, role);
      if (!source) delete fields.reasoning;
      const form = quickUI.node("div", "tle-companion-editor");
      const nameLabel = quickUI.node("label", "", "\u65B9\u6848\u540D\u79F0");
      const nameInput = quickUI.node("input", "text_pole");
      nameInput.maxLength = 64;
      nameInput.value = source ? source.name + (duplicate ? " \xB7 \u526F\u672C" : "") : "\u65B0\u65B9\u6848";
      nameLabel.append(nameInput);
      form.append(nameLabel, quickUI.node(
        "p",
        "tle-muted",
        "\u672A\u52FE\u9009\u7684\u9879\u76EE\u4FDD\u6301\u539F\u6837\u3002\u6761\u76EE\u65B9\u6848\u53EF\u76F4\u63A5\u9009\u62E9\u300C\u81EA\u5B9A\u4E49\u65B9\u6848\u300D\u3001\u5DF2\u4FDD\u5B58\u65B9\u6848\u7684\u540D\u79F0\u6216\u300C\u8DDF\u968F\u9884\u8BBE\u9ED8\u8BA4\u65B9\u6848\u300D\u3002\u5E94\u7528\u540E\u4E0D\u4F1A\u6301\u7EED\u8986\u76D6\u624B\u52A8\u8C03\u6574\uFF0C\u624B\u52A8\u8C03\u6574\u4E5F\u4E0D\u4F1A\u81EA\u52A8\u56DE\u5199\u5DF2\u4FDD\u5B58\u65B9\u6848\uFF1B\u5168\u5C40\u4E16\u754C\u4E66\u652F\u6301\u591A\u9009\uFF0C\u58C1\u7EB8\u81EA\u52A8\u8DDF\u968F UI \u4E3B\u9898\u3002"
      ));
      const targetPresetName = String(fields.preset?.identity || fields.preset?.label || fields.preset?.value || catalogs.promptEntries?.presetName || "").trim();
      const rows = COMPANION_FIELDS.map((field) => {
        const item = companionEditorRow(
          field,
          catalogs,
          fields[field.id],
          role,
          !source || replaceCurrent,
          targetPresetName
        );
        form.append(item.line);
        return { field, ...item };
      });
      const presetRow = rows.find((row) => row.field.id === "preset");
      const promptRow = rows.find((row) => row.field.id === "promptEntries");
      if (presetRow?.select && promptRow?.setTargetPreset) {
        presetRow.select.addEventListener("change", () => {
          let signature;
          try {
            signature = JSON.parse(presetRow.select.value);
          } catch {
          }
          const selected = signature ? presetRow.choices.find((item) => item.selectId === signature[0] && item.value === signature[1]) : null;
          promptRow.setTargetPreset(selected?.identity || selected?.label || selected?.value || "");
        });
      }
      const actions = quickUI.node("div", "tle-companion-actions");
      const saveButton = companionTextButton("\u4FDD\u5B58\u65B9\u6848", () => {
        const name = nameInput.value.trim();
        if (!name) {
          companionNotice("warning", "\u8BF7\u586B\u5199\u65B9\u6848\u540D\u79F0\u3002");
          return;
        }
        const nextFields = {};
        for (const row of rows) {
          if (row.field.id === "promptEntries") {
            const baseByRole = source && !duplicate ? { ...source.fields?.promptEntries?.byRole || {} } : {};
            if (row.toggle.checked) {
              const mode = row.promptState?.mode || "custom";
              const targetPreset = String(nextFields.preset?.identity || nextFields.preset?.label || nextFields.preset?.value || catalogs.promptEntries?.presetName || "").trim();
              if (mode === "custom") {
                const snapshot = row.promptState?.snapshot;
                if (!snapshot?.presetName || !snapshot.states || !Object.keys(snapshot.states).length) {
                  companionNotice("warning", "\u81EA\u5B9A\u4E49\u65B9\u6848\u5C1A\u672A\u8BFB\u53D6\u6709\u6548\u7684\u9884\u8BBE\u6761\u76EE\u72B6\u6001\u3002\u8BF7\u5148\u52A0\u8F7D\u76EE\u6807\u9884\u8BBE\uFF0C\u518D\u70B9\u51FB\u8BFB\u53D6\u3002");
                  return;
                }
                if (targetPreset && targetPreset !== snapshot.presetName) {
                  companionNotice("warning", "\u65B9\u6848\u9009\u62E9\u7684\u9884\u8BBE\u4E3A\u300C" + targetPreset + "\u300D\uFF0C\u4F46\u8BFB\u53D6\u72B6\u6001\u6765\u81EA\u300C" + snapshot.presetName + "\u300D\u3002\u8BF7\u5148\u52A0\u8F7D\u76EE\u6807\u9884\u8BBE\uFF0C\u518D\u91CD\u65B0\u8BFB\u53D6\u6761\u76EE\u72B6\u6001\u3002");
                  return;
                }
                baseByRole[role.key] = {
                  mode: "custom",
                  presetName: snapshot.presetName,
                  states: companionPromptMergeStateMaps({}, snapshot.states)
                };
              } else if (mode === "shared") {
                const scheme = resourceCatalog.getPromptEntryScheme(row.promptState?.schemeId);
                if (!scheme) {
                  companionNotice("warning", "\u8BF7\u5148\u9009\u62E9\u4E00\u5957\u6709\u6548\u7684\u5DF2\u4FDD\u5B58\u6761\u76EE\u65B9\u6848\u3002");
                  return;
                }
                if (targetPreset && targetPreset !== scheme.presetName) {
                  companionNotice("warning", "\u6240\u9009\u516C\u5171\u65B9\u6848\u5C5E\u4E8E\u9884\u8BBE\u300C" + scheme.presetName + "\u300D\uFF0C\u4F46\u89D2\u8272\u65B9\u6848\u9009\u62E9\u7684\u662F\u300C" + targetPreset + "\u300D\u3002\u8BF7\u7EDF\u4E00\u9884\u8BBE\u540E\u518D\u4FDD\u5B58\u3002");
                  return;
                }
                baseByRole[role.key] = {
                  mode: "shared",
                  presetName: scheme.presetName,
                  schemeId: scheme.id
                };
              } else if (mode === "followPreset") {
                const explicitPreset = String(nextFields.preset?.identity || nextFields.preset?.label || nextFields.preset?.value || "").trim();
                baseByRole[role.key] = {
                  mode: "followPreset",
                  ...explicitPreset ? { presetName: explicitPreset } : {}
                };
              } else {
                companionNotice("warning", "\u65E0\u6CD5\u8BC6\u522B\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u6A21\u5F0F\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002");
                return;
              }
            } else {
              delete baseByRole[role.key];
            }
            if (Object.keys(baseByRole).length) nextFields.promptEntries = { byRole: baseByRole };
            continue;
          }
          if (!row.toggle.checked) continue;
          if (row.field.id === "worldInfo") {
            const items = [...row.select.selectedOptions].map((option) => ({
              value: String(option.value),
              label: String(option.textContent || option.value).replace(/^原配置（当前未读取）：/, "")
            }));
            nextFields.worldInfo = {
              selectId: "world_info",
              value: items.map((item) => item.value),
              items,
              label: items.length ? `\u5DF2\u9009 ${items.length} \u672C\uFF1A${items.map((item) => item.label).join("\u3001")}` : "\u672A\u542F\u7528\u5168\u5C40\u4E16\u754C\u4E66"
            };
            continue;
          }
          let signature;
          try {
            signature = JSON.parse(row.select.value);
          } catch {
          }
          if (!signature || !signature[0] || signature[1] == null) continue;
          const selected = row.choices.find((item) => item.selectId === signature[0] && item.value === signature[1]);
          nextFields[row.field.id] = {
            selectId: signature[0],
            value: signature[1],
            label: selected?.label || (row.saved?.label || String(signature[1])),
            ...row.field.id === "preset" && selected?.identity ? { identity: selected.identity } : {}
          };
        }
        if (!Object.keys(nextFields).length) {
          companionNotice("warning", "\u6CA1\u6709\u53EF\u4FDD\u5B58\u7684\u914D\u7F6E\u9879\u3002");
          return;
        }
        const fresh = companionRead();
        const id = source && !duplicate ? source.id : companionId();
        const old = fresh.plans.find((p) => p.id === id);
        const next = { id, name, roles: old?.roles || [role.key], fields: nextFields };
        fresh.plans = old ? fresh.plans.map((p) => p.id === id ? next : p) : [...fresh.plans, next];
        if (!companionSave(fresh)) return;
        if (companionRuntime.promptOverlay?.planId === id && !nextFields.promptEntries?.byRole?.[role.key]) void companionPromptResetOverlay();
        quickUI.closePanel(false);
        companionRefreshList();
        companionNotice("success", "\u65B9\u6848\u5DF2\u4FDD\u5B58\uFF1A" + name);
      });
      const cancel = companionTextButton("\u53D6\u6D88", () => quickUI.closePanel(false));
      actions.append(saveButton, cancel);
      form.append(actions);
      shell.body.append(form);
    }
    function companionRenderSchedule(host2, role, data, rerender) {
      const section = quickUI.node("section", "tle-companion-schedule");
      const heading = quickUI.node("div", "tle-companion-title");
      heading.append(quickUI.node("strong", "", "\u65E5\u591C\u5B9A\u65F6 \xB7 \u5F53\u524D\u89D2\u8272"));
      const rule = data.schedules?.[role.key] || {};
      const enableLabel = quickUI.node("label", "tle-companion-default");
      const enabled = quickUI.node("input");
      enabled.type = "checkbox";
      enabled.checked = rule.enabled === true;
      enableLabel.append(enabled, quickUI.node("span", "", "\u542F\u7528\u81EA\u52A8\u5207\u6362"));
      heading.append(enableLabel);
      section.append(heading);
      const plans = data.plans.filter((p) => p.roles.includes(role.key));
      const rows = [];
      for (const part of [
        { period: "day", label: "\u2600 \u65E5\u95F4\u5F00\u59CB", time: rule.dayStart || "07:00", planId: rule.dayPlanId || data.defaults[role.key] || plans[0]?.id || "" },
        { period: "night", label: "\u263E \u591C\u95F4\u5F00\u59CB", time: rule.nightStart || "19:00", planId: rule.nightPlanId || plans.find((p) => p.id !== data.defaults[role.key])?.id || plans[0]?.id || "" }
      ]) {
        const row = quickUI.node("label", "tle-companion-schedule-row");
        const caption = quickUI.node("span", "", part.label);
        const time = quickUI.node("input", "text_pole");
        time.type = "time";
        time.value = part.time;
        time.setAttribute("aria-label", part.label + "\u65F6\u95F4");
        const select = quickUI.node("select", "text_pole");
        select.setAttribute("aria-label", part.label + "\u65B9\u6848");
        const empty = quickUI.node("option", "", "\u9009\u62E9\u65B9\u6848");
        empty.value = "";
        select.append(empty);
        for (const plan of plans) {
          const option = quickUI.node("option", "", plan.name);
          option.value = plan.id;
          select.append(option);
        }
        select.value = part.planId;
        row.append(caption, time, select);
        rows.push({ period: part.period, time, select });
        section.append(row);
      }
      section.append(quickUI.node(
        "small",
        "tle-muted",
        "\u65E5\u95F4\u3001\u591C\u95F4\u53EA\u662F\u65F6\u95F4\u6BB5\u540D\u79F0\uFF0C\u53EF\u4EFB\u610F\u642D\u914D\u65B9\u6848\u3002\u624B\u52A8\u5E94\u7528\u5176\u4ED6\u65B9\u6848\u540E\uFF0C\u4F1A\u4FDD\u6301\u5230\u4E0B\u4E00\u6B21\u65F6\u95F4\u70B9\u3002"
      ));
      const status = quickUI.node("small", "tle-muted", rule.enabled ? companionScheduleStatus(data, role) || "\u5B9A\u65F6\u65B9\u6848\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u5E76\u4FDD\u5B58\u3002" : "\u672A\u542F\u7528\uFF1A\u5207\u6362\u89D2\u8272\u65F6\u4F7F\u7528\u89D2\u8272\u9ED8\u8BA4\u65B9\u6848\u3002");
      section.append(status);
      const save = companionTextButton("\u4FDD\u5B58\u65E5\u591C\u8BBE\u7F6E", () => {
        const next = {
          enabled: enabled.checked,
          dayStart: rows[0].time.value,
          nightStart: rows[1].time.value,
          dayPlanId: rows[0].select.value,
          nightPlanId: rows[1].select.value
        };
        if (next.enabled && (!companionClockTime(next.dayStart) || !companionClockTime(next.nightStart) || next.dayStart === next.nightStart || !plans.some((p) => p.id === next.dayPlanId) || !plans.some((p) => p.id === next.nightPlanId))) {
          companionNotice("warning", "\u8BF7\u9009\u62E9\u4E0D\u540C\u7684\u65E5\u95F4/\u591C\u95F4\u65F6\u95F4\uFF0C\u5E76\u5206\u522B\u6307\u5B9A\u6709\u6548\u65B9\u6848\u3002");
          return;
        }
        const fresh = companionRead();
        fresh.schedules[role.key] = next;
        delete fresh.manualHolds[role.key];
        delete fresh.scheduleTokens[role.key];
        if (!companionSave(fresh)) return;
        companionRuntime.lastScheduleToken = "";
        companionNotice("success", next.enabled ? "\u65E5\u591C\u5B9A\u65F6\u5DF2\u4FDD\u5B58\uFF0C\u73B0\u5728\u6309\u5F53\u524D\u65F6\u6BB5\u5E94\u7528\u65B9\u6848\u3002" : "\u65E5\u591C\u5B9A\u65F6\u5DF2\u5173\u95ED\uFF1B\u539F\u6709\u89D2\u8272\u9ED8\u8BA4\u65B9\u6848\u4ECD\u4FDD\u7559\u3002");
        companionOnChatChanged(next.enabled);
        companionRefreshList();
        rerender();
      });
      save.disabled = !plans.length;
      section.append(save);
      host2.append(section);
    }
    function companionOpenManager() {
      quickUI.closeChatTools();
      const role = companionCurrentRole();
      const shell = quickUI.makePanel("\u914D\u5957\u4FA0 \xB7 \u65B9\u6848\u7BA1\u7406", null, "companion-manager");
      shell.node.classList.add("tle-companion-manager-modal");
      shell.body.classList.add("tle-companion-manager-surface");
      const body = quickUI.node("div", "tle-companion-manager");
      shell.body.append(body);
      const render = () => {
        if (!quickUI.isCurrentPanel(shell)) return;
        body.replaceChildren();
        const data = companionRead();
        body.append(quickUI.node("p", "tle-muted", role ? "\u5F53\u524D\u89D2\u8272\uFF1A" + role.name : "\u8BF7\u5148\u8FDB\u5165\u4E00\u4E2A\u89D2\u8272\uFF0C\u624D\u80FD\u5173\u8054\u548C\u7F16\u8F91\u914D\u5957\u65B9\u6848\u3002"));
        body.append(quickUI.node("p", "tle-muted", "\u89D2\u8272\u9ED8\u8BA4\u65B9\u6848\uFF1A\u672A\u542F\u7528\u65E5\u591C\u5B9A\u65F6\u65F6\u81EA\u52A8\u5E94\u7528\u3002\u542F\u7528\u65E5\u591C\u5B9A\u65F6\u540E\uFF0C\u4EE5\u5F53\u524D\u65F6\u6BB5\u8BBE\u7F6E\u4E3A\u51C6\u3002"));
        if (!role) return;
        const add = companionTextButton("\u4FDD\u5B58\u5F53\u524D\u914D\u7F6E", () => void companionOpenEditor());
        body.append(add);
        const plans = data.plans.filter((p) => p.roles.includes(role.key));
        for (const plan of plans) {
          const isDefault = data.defaults[role.key] === plan.id;
          const card = quickUI.node("section", "tle-companion-plan" + (isDefault ? " is-default" : ""));
          const copy = quickUI.node("div", "tle-companion-copy");
          const titleRow = quickUI.node("div", "tle-companion-title");
          titleRow.append(quickUI.node("strong", "", plan.name));
          if (isDefault) titleRow.append(quickUI.node("span", "tle-companion-default-badge", "\u2605 \u89D2\u8272\u9ED8\u8BA4"));
          if (data.schedules?.[role.key]?.enabled && data.schedules[role.key].dayPlanId === plan.id)
            titleRow.append(quickUI.node("span", "tle-companion-schedule-badge", "\u2600 \u65E5\u95F4"));
          if (data.schedules?.[role.key]?.enabled && data.schedules[role.key].nightPlanId === plan.id)
            titleRow.append(quickUI.node("span", "tle-companion-schedule-badge", "\u263E \u591C\u95F4"));
          copy.append(titleRow);
          copy.append(companionPlanPreview(plan, role));
          const actions = quickUI.node("div", "tle-companion-actions");
          const defaultButton = companionTextButton(isDefault ? "\u53D6\u6D88\u9ED8\u8BA4" : "\u8BBE\u4E3A\u9ED8\u8BA4", () => {
            if (companionToggleDefault(plan.id, role)) render();
          });
          defaultButton.classList.add("tle-companion-default-action");
          defaultButton.setAttribute("aria-pressed", String(isDefault));
          actions.append(defaultButton);
          const buttons = [
            ["\u7F16\u8F91", () => void companionOpenEditor(plan.id)],
            ["\u590D\u5236", () => void companionOpenEditor(plan.id, true)],
            ["\u8986\u76D6\u5F53\u524D", () => void companionOpenEditor(plan.id, false, true)],
            ["\u5220\u9664", () => {
              if (!host.confirm("\u786E\u8BA4\u5220\u9664\u65B9\u6848\u300C" + plan.name + "\u300D\uFF1F\u4E0D\u4F1A\u5220\u9664\u89D2\u8272\u6216\u539F\u751F\u914D\u7F6E\u3002")) return;
              const fresh = companionRead();
              fresh.plans = fresh.plans.filter((p) => p.id !== plan.id);
              for (const key of Object.keys(fresh.defaults)) if (fresh.defaults[key] === plan.id) delete fresh.defaults[key];
              for (const key of Object.keys(fresh.schedules)) {
                const slot = fresh.schedules[key];
                if (slot && (slot.dayPlanId === plan.id || slot.nightPlanId === plan.id)) slot.enabled = false;
              }
              if (companionSave(fresh)) {
                render();
                companionOnChatChanged();
                companionRefreshList();
              }
            }]
          ];
          for (const [label, handler] of buttons) actions.append(companionTextButton(label, handler));
          card.append(copy, actions);
          body.append(card);
        }
        if (!plans.length) body.append(quickUI.node("p", "tle-quick-empty", "\u5F53\u524D\u89D2\u8272\u6CA1\u6709\u914D\u5957\u65B9\u6848\u3002"));
        companionRenderSchedule(body, role, data, render);
      };
      render();
    }
    function companionUnavailableReason(field, target, error) {
      const errorText = String(error?.message || "").trim();
      if (errorText) return errorText;
      if (field.id === "worldInfo") {
        const select = quickUI.withWorldInfoControl((control) => control);
        if (!select) return "\u5168\u5C40\u4E16\u754C\u4E66\u63A7\u4EF6\u5C1A\u672A\u6302\u8F7D\uFF1BTT \u539F\u751F\u4E16\u754C\u4E66\u9762\u677F\u6682\u672A\u5C31\u7EEA";
        if (!select.multiple) return "\u5F53\u524D\u5168\u5C40\u4E16\u754C\u4E66\u63A7\u4EF6\u4E0D\u662F\u591A\u9009\u63A7\u4EF6\uFF0C\u65E0\u6CD5\u5B89\u5168\u540C\u6B65\u6574\u5957\u6E05\u5355";
        if (select.disabled) return "\u5168\u5C40\u4E16\u754C\u4E66\u63A7\u4EF6\u5F53\u524D\u4E0D\u53EF\u7528";
        return "\u65B9\u6848\u4E2D\u7684\u90E8\u5206\u5168\u5C40\u4E16\u754C\u4E66\u5F53\u524D\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u7528";
      }
      if (field.id === "promptEntries") {
        return "\u539F\u751F\u5BF9\u8BDD\u8865\u5168\u6761\u76EE\u7BA1\u7406\u5668\u5C1A\u672A\u5C31\u7EEA\uFF0C\u6216\u65B9\u6848\u7ED1\u5B9A\u7684\u9884\u8BBE\u4E0E\u5F53\u524D\u9884\u8BBE\u4E0D\u4E00\u81F4";
      }
      if (field.id === "theme") {
        const select = quickUI.withThemeControl((control) => control);
        if (!select) return "UI \u4E3B\u9898\u63A7\u4EF6\u5C1A\u672A\u6302\u8F7D\uFF1BTT \u7528\u6237\u8BBE\u7F6E\u9762\u677F\u6682\u672A\u5C31\u7EEA";
        if (![...select.options].some((option) => option.value)) return "UI \u4E3B\u9898\u5217\u8868\u5C1A\u672A\u52A0\u8F7D\u6216\u4E3A\u7A7A";
        return "\u65B9\u6848\u7ED1\u5B9A\u7684 UI \u4E3B\u9898\u5F53\u524D\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u7528";
      }
      if (field.id === "profile") {
        const select = quickUI.select("connection_profiles");
        if (!select) return "\u8FDE\u63A5\u914D\u7F6E\u63A7\u4EF6\u5C1A\u672A\u52A0\u8F7D\uFF1B\u539F\u751F API \u8BBE\u7F6E\u5C1A\u672A\u5C31\u7EEA";
        if (![...select.options].some((option) => option.value)) return "\u8FDE\u63A5\u914D\u7F6E\u5217\u8868\u5C1A\u672A\u52A0\u8F7D\u6216\u4E3A\u7A7A";
        return "\u5F53\u524D\u8FDE\u63A5\u914D\u7F6E\u5217\u8868\u4E2D\u627E\u4E0D\u5230\u8BE5\u914D\u7F6E";
      }
      if (field.id === "model") {
        const modelSelects = quickUI.modelSelects();
        const hasModelOptions = modelSelects.some((select) => [...select.options].some((option) => option.value));
        return hasModelOptions ? "\u5F53\u524D\u5DF2\u52A0\u8F7D\u7684\u6A21\u578B\u5217\u8868\u4E2D\u627E\u4E0D\u5230\u8BE5\u6A21\u578B\uFF1B\u53EF\u80FD\u662F\u6A21\u578B\u540D\u79F0\u5DF2\u53D8\u5316\u6216\u5F53\u524D API \u672A\u63D0\u4F9B\u8BE5\u6A21\u578B" : "\u6A21\u578B\u5217\u8868\u5C1A\u672A\u52A0\u8F7D\uFF1BAPI \u53EF\u80FD\u672A\u8FDE\u63A5\u3001\u6A21\u578B\u63A7\u4EF6\u5C1A\u672A\u6302\u8F7D\u6216\u670D\u52A1\u5546\u5C1A\u672A\u8FD4\u56DE\u6A21\u578B";
      }
      return "\u5F53\u524D\u5217\u8868\u4E2D\u4E0D\u5B58\u5728\u8BE5\u9879\uFF0C\u6216\u5BF9\u5E94\u539F\u751F\u63A7\u4EF6\u6682\u4E0D\u53EF\u7528";
    }
    function companionShouldAutoApply({ choice, force = false, changed = false, boundaryChanged = false, manualHold = false, startupRestore = false }) {
      if (!choice || !force && !changed && !boundaryChanged && !startupRestore) return false;
      if (choice.slot && manualHold) return false;
      if (!choice.slot && !changed && !force && !startupRestore) return false;
      return true;
    }
    function companionApplyWorldInfo(target) {
      const requested = (Array.isArray(target.value) ? target.value.map((value) => String(value)) : target.value == null ? [] : [String(target.value)]).filter((value) => value !== "");
      const uniqueRequested = [...new Set(requested)];
      const result = quickUI.withWorldInfoControl((select) => {
        if (!select) throw new Error("\u5168\u5C40\u4E16\u754C\u4E66\u63A7\u4EF6\u5C1A\u672A\u6302\u8F7D\uFF1BTT \u539F\u751F\u4E16\u754C\u4E66\u9762\u677F\u6682\u672A\u5C31\u7EEA\u3002");
        if (select.disabled) throw new Error("\u5168\u5C40\u4E16\u754C\u4E66\u63A7\u4EF6\u5F53\u524D\u4E0D\u53EF\u7528\u3002");
        if (!select.multiple) throw new Error("\u5F53\u524D\u5168\u5C40\u4E16\u754C\u4E66\u63A7\u4EF6\u4E0D\u662F\u591A\u9009\u63A7\u4EF6\uFF0C\u5DF2\u505C\u6B62\u4FEE\u6539\u4EE5\u907F\u514D\u8BEF\u9009\u3002");
        const options = [...select.options];
        const available = options.filter((option) => !option.hidden && !option.disabled && !option.parentElement?.disabled);
        const availableValues = new Set(available.map((option) => String(option.value)));
        const requestedSet = new Set(uniqueRequested);
        const issues = uniqueRequested.filter((value) => !availableValues.has(value)).map((value) => ({
          value,
          label: target.items?.find((item) => String(item.value) === value)?.label || value
        }));
        for (const option of options) {
          if (availableValues.has(String(option.value))) {
            option.selected = requestedSet.has(String(option.value));
          } else if (option.selected && !requestedSet.has(String(option.value))) {
            issues.push({ value: String(option.value), label: String(option.textContent || option.value) });
          }
        }
        for (const option of available) option.selected = requestedSet.has(String(option.value));
        select.dispatchEvent(new HOST_WIN.Event("change", { bubbles: true }));
        return { issues };
      });
      if (!result) throw new Error("\u65E0\u6CD5\u53D6\u5F97\u5168\u5C40\u4E16\u754C\u4E66\u63A7\u4EF6\u3002");
      return result;
    }
    async function companionApply(id, automatic = false, snapshot = null) {
      if (signal.aborted) return;
      const role = companionCurrentRole();
      const plan = (snapshot || companionRead()).plans.find((p) => p.id === id && role && p.roles.includes(role.key));
      if (!plan) {
        if (!automatic) companionNotice("warning", "\u8BE5\u65B9\u6848\u5DF2\u5931\u6548\u6216\u4E0D\u5C5E\u4E8E\u5F53\u524D\u89D2\u8272\u3002");
        return;
      }
      if (companionRuntime.applying) {
        if (automatic) companionRuntime.pending = { id, roleKey: role.key };
        else companionNotice("info", "\u6B63\u5728\u5E94\u7528\u53E6\u4E00\u5957\u65B9\u6848\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
        return;
      }
      if (chatContext.isGenerating()) {
        if (automatic) {
          companionRuntime.pending = { id, roleKey: role.key };
          companionQueueGenerationRetry();
        } else companionNotice("warning", "\u6B63\u5728\u751F\u6210\u56DE\u590D\uFF0C\u8BF7\u5728\u7ED3\u675F\u540E\u624B\u52A8\u5E94\u7528\u3002");
        return;
      }
      if (automatic) companionRuntime.pending = null;
      companionRuntime.applying = true;
      if (state.chatTools.open && state.chatTools.page === PAGE_ID) companionRefreshList();
      let finished = 0;
      let reasoningToken = null;
      try {
        const skipped = [];
        const resetResult = await companionPromptResetOverlay();
        if (resetResult.issue) {
          throw new Error("\u65E0\u6CD5\u5B89\u5168\u6062\u590D\u4E0A\u4E00\u89D2\u8272\u7684\u539F\u59CB\u9884\u8BBE\u6761\u76EE\u72B6\u6001\uFF0C\u5DF2\u505C\u6B62\u5E94\u7528\u65B0\u65B9\u6848\uFF0C\u907F\u514D\u89D2\u8272\u72B6\u6001\u4E32\u7528\u6216\u6C61\u67D3\u539F\u59CB\u9884\u8BBE\u3002" + resetResult.issue);
        }
        if (resetResult.changed) finished++;
        let presetFieldApplied = false;
        const savedPromptState = plan.fields?.promptEntries?.byRole?.[role.key];
        const presetIntent = Boolean(plan.fields?.preset || savedPromptState?.presetName || savedPromptState?.mode === "followPreset" || savedPromptState?.mode === "shared");
        let presetReady = false;
        reasoningToken = resourceCatalog.beginRoleTransition({
          ...plan.fields,
          __tlePresetIntent: presetIntent
        }, {
          chooseConflict: companionChooseReasoningConflict,
          saveRoleReasoning: (target, meta) => companionSaveRoleReasoning(id, role.key, target, meta)
        });
        companionRuntime.reasoningToken = reasoningToken;
        for (const field of COMPANION_FIELDS) {
          const target = plan.fields[field.id];
          if (!target) continue;
          if (field.id === "reasoning") continue;
          if (signal.aborted || companionCurrentRole()?.key !== role.key || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
            const error = new Error("\u89D2\u8272\u65B9\u6848\u4E8B\u52A1\u5DF2\u53D6\u6D88\uFF0C\u505C\u6B62\u5E94\u7528\u65E7\u65B9\u6848\u3002");
            error.code = "TLE_COMPANION_TRANSITION_SUPERSEDED";
            throw error;
          }
          try {
            if (field.id === "promptEntries") {
              if (!savedPromptState) continue;
              const promptPresetResult = await companionEnsurePromptPreset(plan, role, savedPromptState, reasoningToken);
              presetReady = true;
              if (promptPresetResult.changed && !presetFieldApplied) finished++;
              const resolvedState = companionPromptResolveRoleState(savedPromptState, plan, promptPresetResult.prepared?.presetName);
              if (!resolvedState) continue;
              const promptPreflight = await companionPromptPreflight(resolvedState, promptPresetResult.prepared);
              if (signal.aborted || companionCurrentRole()?.key !== role.key || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
                const error = new Error("\u89D2\u8272\u65B9\u6848\u4E8B\u52A1\u5DF2\u53D6\u6D88\uFF0C\u505C\u6B62\u5E94\u7528\u65E7\u9884\u8BBE\u6761\u76EE\u3002");
                error.code = "TLE_COMPANION_TRANSITION_SUPERSEDED";
                throw error;
              }
              if (promptPreflight?.skippedReason) {
                skipped.push({ name: field.name, target: "\u89D2\u8272\u6761\u76EE\u65B9\u6848", reason: promptPreflight.skippedReason });
                continue;
              }
              if (!promptPreflight) continue;
              const result = await companionPromptApplyPromptEntries(resolvedState, role, id, promptPreflight);
              if (signal.aborted || companionCurrentRole()?.key !== role.key || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
                const error = new Error("\u89D2\u8272\u65B9\u6848\u4E8B\u52A1\u5DF2\u53D6\u6D88\uFF0C\u505C\u6B62\u5E94\u7528\u65E7\u9884\u8BBE\u6761\u76EE\u3002");
                error.code = "TLE_COMPANION_TRANSITION_SUPERSEDED";
                throw error;
              }
              if (result.noRoleState) continue;
              if (result.applied.length) finished++;
              const details = [];
              if (result.missing.length) details.push("\u627E\u4E0D\u5230 " + result.missing.length + " \u4E2A\u5DF2\u8BB0\u5F55\u6761\u76EE\u6807\u8BC6\uFF08" + result.missing.slice(0, 5).join("\u3001") + (result.missing.length > 5 ? " \u7B49" : "") + "\uFF09");
              if (result.locked.length) details.push(result.locked.length + " \u4E2A\u6761\u76EE\u5F53\u524D\u88AB\u539F\u751F\u7BA1\u7406\u5668\u9501\u5B9A");
              if (details.length) skipped.push({ name: field.name, target: result.missing.length + result.locked.length + " \u9879", reason: details.join("\uFF1B") + "\uFF1B\u5176\u4F59\u5339\u914D\u9879\u5DF2\u72EC\u7ACB\u5E94\u7528\uFF0C\u65B0\u6761\u76EE\u4FDD\u6301\u5F53\u524D\u72B6\u6001" });
              continue;
            }
            if (field.id === "worldInfo") {
              await resourceCatalog.list("worldInfo", { mount: false, signal });
              if (signal.aborted || companionCurrentRole()?.key !== role.key || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
                const error = new Error("\u89D2\u8272\u65B9\u6848\u4E8B\u52A1\u5DF2\u53D6\u6D88\uFF0C\u505C\u6B62\u5E94\u7528\u65E7\u65B9\u6848\u3002");
                error.code = "TLE_COMPANION_TRANSITION_SUPERSEDED";
                throw error;
              }
              const result = companionApplyWorldInfo(target);
              finished++;
              if (result.issues.length) {
                skipped.push({
                  name: field.name,
                  target: result.issues.map((item) => item.label).join("\u3001"),
                  reason: "\u8FD9\u4E9B\u4E16\u754C\u4E66\u5F53\u524D\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u7528\uFF0C\u6216\u5BBF\u4E3B\u63A7\u4EF6\u7981\u6B62\u4FEE\u6539\uFF1B\u5176\u4F59\u53EF\u7528\u9879\u76EE\u5DF2\u6309\u65B9\u6848\u540C\u6B65"
                });
              }
              continue;
            }
            const catalog = await resourceCatalog.list(field.type, { mount: field.type === "api" || field.type === "preset", signal });
            if (signal.aborted || companionCurrentRole()?.key !== role.key || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
              const error = new Error("\u89D2\u8272\u65B9\u6848\u4E8B\u52A1\u5DF2\u53D6\u6D88\uFF0C\u505C\u6B62\u5E94\u7528\u65E7\u65B9\u6848\u3002");
              error.code = "TLE_COMPANION_TRANSITION_SUPERSEDED";
              throw error;
            }
            const fresh = (Array.isArray(catalog) ? catalog : []).find((item) => item.selectId === target.selectId && (field.id === "preset" ? target.identity ? item.identity === target.identity : item.label === target.label || item.value === target.value : item.value === target.value) && companionEntryId(field, item));
            if (!fresh) throw new Error("");
            if (fresh.disabled) throw new Error("\u8BE5\u9009\u9879\u5F53\u524D\u88AB\u5BBF\u4E3B\u63A7\u4EF6\u7981\u7528");
            if (field.id === "preset") {
              await resourceCatalog.apply("preset", fresh, {
                transitionToken: reasoningToken,
                transitionSignal: resourceCatalog.getRoleTransitionSignal(reasoningToken)
              });
              presetFieldApplied = true;
              presetReady = true;
            } else {
              await resourceCatalog.apply(field.type, fresh, signal);
            }
            finished++;
          } catch (error) {
            if (signal.aborted || companionCurrentRole()?.key !== role.key || error?.code === "TLE_COMPANION_TRANSITION_SUPERSEDED" || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) throw error;
            if (error?.code === "TLE_PROMPT_BASELINE_RESTORE_FAILED") throw error;
            skipped.push({
              name: field.name,
              target: String(target.label || target.value || "\u672A\u547D\u540D\u9879\u76EE"),
              reason: companionUnavailableReason(field, target, error)
            });
            console.warn("[\u914D\u5957\u4FA0] \u8DF3\u8FC7\u4E0D\u53EF\u7528\u9879\u76EE\uFF1A" + field.name, error);
          }
        }
        if (!savedPromptState) {
          const currentPreset = companionPromptCurrentPresetName(host.getTavernContext?.() || {}, companionRuntime.promptManager);
          if (currentPreset && resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(currentPreset))) {
            try {
              const prepared = await companionPromptManager(true);
              const result = await companionPromptApplyPresetDefault(currentPreset, {
                role,
                planId: null,
                resetExisting: false,
                prepared
              });
              if (result.scheme && result.applied?.length) finished++;
              const details = [];
              if (result.missing?.length) details.push("\u627E\u4E0D\u5230 " + result.missing.length + " \u4E2A\u5DF2\u8BB0\u5F55\u6761\u76EE\u6807\u8BC6");
              if (result.locked?.length) details.push(result.locked.length + " \u4E2A\u6761\u76EE\u5F53\u524D\u88AB\u539F\u751F\u7BA1\u7406\u5668\u9501\u5B9A");
              if (details.length) skipped.push({
                name: "\u9884\u8BBE\u6761\u76EE\u65B9\u6848",
                target: result.scheme?.name || currentPreset,
                reason: details.join("\uFF1B") + "\uFF1B\u5176\u4F59\u5339\u914D\u9879\u5DF2\u5E94\u7528"
              });
            } catch (error) {
              if (signal.aborted || companionCurrentRole()?.key !== role.key || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) throw error;
              skipped.push({ name: "\u9884\u8BBE\u6761\u76EE\u65B9\u6848", target: currentPreset, reason: error?.message || "\u5E94\u7528\u5931\u8D25" });
            }
          }
        }
        if (signal.aborted || companionCurrentRole()?.key !== role.key || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
          const error = new Error("\u89D2\u8272\u65B9\u6848\u4E8B\u52A1\u5DF2\u53D6\u6D88\uFF0C\u505C\u6B62\u5E94\u7528\u65E7\u65B9\u6848\u3002");
          error.code = "TLE_COMPANION_TRANSITION_SUPERSEDED";
          throw error;
        }
        const reasoningResult = await resourceCatalog.finishRoleTransition(reasoningToken, { comparePreset: presetReady });
        if (reasoningResult.status === "superseded") {
          const error = new Error("\u63A8\u7406\u683C\u5F0F\u9009\u62E9\u5DF2\u88AB\u65B0\u7684\u64CD\u4F5C\u53D6\u4EE3\uFF0C\u505C\u6B62\u5E94\u7528\u65E7\u65B9\u6848\u3002");
          error.code = "TLE_COMPANION_TRANSITION_SUPERSEDED";
          throw error;
        }
        if (reasoningResult.status === "applied" || reasoningResult.status === "unchanged" && reasoningResult.roleSaved) finished++;
        else if (reasoningResult.status === "cancelled") skipped.push({ name: "\u63A8\u7406\u683C\u5F0F", target: "\u7ED1\u5B9A\u51B2\u7A81", reason: "\u5DF2\u53D6\u6D88\u9009\u62E9\uFF0C\u4FDD\u7559\u539F\u6709\u683C\u5F0F\u3002" });
        else if (reasoningResult.status === "unavailable") skipped.push({ name: "\u63A8\u7406\u683C\u5F0F", target: "\u7ED1\u5B9A\u8D44\u6E90", reason: "\u7ED1\u5B9A\u683C\u5F0F\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u7528\uFF0C\u672A\u8986\u76D6\u5F53\u524D\u914D\u7F6E\u3002" });
        else if (reasoningResult.status === "preset-timeout") skipped.push({ name: "\u63A8\u7406\u683C\u5F0F", target: "\u9884\u8BBE\u52A0\u8F7D", reason: "\u5BBF\u4E3B\u672A\u786E\u8BA4\u9884\u8BBE\u5207\u6362\u5B8C\u6210\uFF0C\u672A\u6267\u884C\u63A8\u7406\u683C\u5F0F\u5207\u6362\u3002" });
        else if (reasoningResult.status === "failed") skipped.push({ name: "\u63A8\u7406\u683C\u5F0F", target: "\u5E94\u7528\u5931\u8D25", reason: reasoningResult.error?.message || "\u63A8\u7406\u683C\u5F0F\u5E94\u7528\u5931\u8D25\u3002" });
        else if (reasoningResult.status === "conflict") skipped.push({ name: "\u63A8\u7406\u683C\u5F0F", target: "\u7ED1\u5B9A\u51B2\u7A81", reason: "\u51B2\u7A81\u4EF2\u88C1\u754C\u9762\u4E0D\u53EF\u7528\uFF0C\u672A\u81EA\u52A8\u8986\u76D6\u4EFB\u4E00\u914D\u7F6E\u3002" });
        companionRuntime.promptLastPresetName = companionPromptCurrentPresetName(
          host.getTavernContext?.() || {},
          companionRuntime.promptManager
        );
        if (finished > 0) companionRuntime.lastApplied.set(role.key, id);
        if (!automatic && finished > 0) {
          const fresh = companionRead();
          const slot = companionScheduleState(fresh, role);
          if (slot) {
            fresh.manualHolds[role.key] = { until: slot.nextAt, selectedId: id };
            companionSave(fresh);
          }
        }
        if (skipped.length) {
          const details = skipped.map((item) => item.name + "\u300C" + item.target + "\u300D\uFF1A" + item.reason).join("\uFF1B");
          const status = finished > 0 ? "\u90E8\u5206\u5E94\u7528\u5B8C\u6210" : "\u672A\u80FD\u5E94\u7528\u4EFB\u4F55\u9879\u76EE";
          companionNotice("warning", "\u300C" + plan.name + "\u300D" + status + "\uFF1A\u6210\u529F " + finished + " \u9879\uFF0C\u8DF3\u8FC7 " + skipped.length + " \u9879\u3002\u672A\u5E94\u7528\u9879\u76EE\uFF1A" + details);
        } else if (finished > 0) {
          companionNotice("success", "\u5DF2\u5E94\u7528\u300C" + plan.name + "\u300D\uFF1B\u7ED1\u5B9A\u58C1\u7EB8\u8DDF\u968F UI \u4E3B\u9898\u3002");
        } else {
          companionNotice("warning", "\u8BE5\u65B9\u6848\u6CA1\u6709\u53EF\u5E94\u7528\u7684\u914D\u7F6E\u9879\u3002");
        }
      } catch (error) {
        const superseded = automatic && companionCurrentRole()?.key !== role.key || error?.code === "TLE_COMPANION_TRANSITION_SUPERSEDED";
        if (superseded) {
          console.info("[\u914D\u5957\u4FA0] \u5DF2\u53D6\u6D88\u524D\u4E00\u89D2\u8272\u7684\u5F85\u5B8C\u6210\u65B9\u6848\u3002");
        } else {
          companionNotice("warning", "\u65B9\u6848\u53EA\u5B8C\u6210 " + finished + " \u9879\uFF0C\u5DF2\u505C\u6B62\uFF1A" + (error?.message || error));
          console.warn("[\u914D\u5957\u4FA0] \u5E94\u7528\u4E2D\u65AD", error);
        }
      } finally {
        if (reasoningToken !== null) {
          try {
            resourceCatalog.cancelRoleTransition(reasoningToken);
          } catch {
          }
          if (companionRuntime.reasoningToken === reasoningToken) companionRuntime.reasoningToken = null;
        }
        companionRuntime.applying = false;
        if (state.chatTools.open && state.chatTools.page === PAGE_ID) companionRefreshList();
        const next = companionRuntime.pending;
        companionRuntime.pending = null;
        if (!signal.aborted && next && companionCurrentRole()?.key === next.roleKey) {
          const data = companionRead();
          const roleNow = companionCurrentRole();
          const choice = companionAutoTarget(data, roleNow);
          if (choice?.id === next.id && !companionManualHold(data, roleNow, choice.slot)) {
            void companionApply(next.id, true);
          }
        }
      }
    }
    function companionOnChatChanged(force = false) {
      HOST_WIN.clearTimeout(companionRuntime.timer);
      companionRuntime.timer = HOST_WIN.setTimeout(() => {
        companionRuntime.timer = 0;
        if (signal.aborted) return;
        const role = companionCurrentRole();
        const key = role?.key || "";
        const changed = key !== companionRuntime.lastRole;
        if (changed && companionRuntime.reasoningToken !== null) {
          try {
            resourceCatalog.cancelRoleTransition(companionRuntime.reasoningToken);
          } catch {
          }
          companionRuntime.reasoningToken = null;
        }
        companionRuntime.lastRole = key;
        const data = companionRead();
        if (state.chatTools.open && state.chatTools.page === PAGE_ID) companionRefreshList(data, role);
        const choice = companionAutoTarget(data, role);
        companionArmSchedule(choice?.slot);
        if (!key) {
          if (changed || companionRuntime.promptResetPending) {
            if (chatContext.isGenerating()) companionRuntime.promptResetPending = true;
            else {
              companionRuntime.promptResetPending = false;
              void companionPromptResetOverlay();
            }
          }
          companionRuntime.lastScheduleToken = "";
          const context2 = host.getTavernContext?.();
          if (context2?.groupId != null) {
            companionRuntime.startupRestorePending = false;
            HOST_WIN.clearTimeout(companionRuntime.startupRetryTimer);
            companionRuntime.startupRetryTimer = 0;
          }
          return;
        }
        if (companionRuntime.startupRetryTimer) {
          HOST_WIN.clearTimeout(companionRuntime.startupRetryTimer);
          companionRuntime.startupRetryTimer = 0;
        }
        const startupRestore = companionRuntime.startupRestorePending;
        companionRuntime.startupRestorePending = false;
        const token = choice?.slot?.token || "";
        const storedToken = data.scheduleTokens?.[key] || "";
        const runtimeToken = companionRuntime.lastScheduleToken.startsWith(key + "|") ? companionRuntime.lastScheduleToken : "";
        const previousToken = storedToken || runtimeToken;
        const boundaryChanged = Boolean(token && previousToken !== token);
        companionRuntime.lastScheduleToken = token;
        if (token && boundaryChanged) {
          data.scheduleTokens[key] = token;
          companionSave(data);
        }
        const manualHold = Boolean(choice?.slot && companionManualHold(data, role, choice.slot));
        if (!companionShouldAutoApply({ choice, force, changed, boundaryChanged, manualHold, startupRestore })) {
          if (changed || companionRuntime.promptResetPending || startupRestore && !choice) {
            if (chatContext.isGenerating()) companionRuntime.promptResetPending = true;
            else {
              companionRuntime.promptResetPending = false;
              void companionPromptResetOverlay().then(async (reset) => {
                if (reset.issue) {
                  companionNotice("warning", "\u65E0\u6CD5\u6062\u590D\u4E0A\u4E00\u89D2\u8272\u7684\u9884\u8BBE\u6761\u76EE\u539F\u59CB\u72B6\u6001\uFF1A" + reset.issue);
                  return;
                }
                if (choice || !changed && !startupRestore || signal.aborted || companionCurrentRole()?.key !== role.key) return;
                const presetName = companionPromptCurrentPresetName(
                  host.getTavernContext?.() || {},
                  companionRuntime.promptManager
                );
                if (!presetName) return;
                try {
                  const result = await companionPromptApplyPresetDefault(presetName, {
                    role,
                    resetExisting: false
                  });
                  companionRuntime.promptLastPresetName = presetName;
                  if (result.scheme && result.applied?.length) {
                    companionNotice("success", "\u5DF2\u5E94\u7528\u9884\u8BBE\u300C" + presetName + "\u300D\u7684\u9ED8\u8BA4\u6761\u76EE\u65B9\u6848\u300C" + result.scheme.name + "\u300D\u3002");
                  }
                } catch (error) {
                  companionNotice("warning", "\u9884\u8BBE\u9ED8\u8BA4\u6761\u76EE\u65B9\u6848\u672A\u80FD\u5E94\u7528\uFF1A" + (error?.message || String(error)));
                }
              }).finally(() => {
                if (state.chatTools.open) void companionRefreshQuickPrompt();
              });
            }
          }
          return;
        }
        console.info("[\u914D\u5957\u4FA0] \u81EA\u52A8\u5E94\u7528\u89D2\u8272\u300C" + role.name + "\u300D\u65B9\u6848\uFF1A" + choice.plan.name);
        void companionApply(choice.id, true, data);
      }, 350);
    }
    function companionQueueStartupRestore(attempt = 0) {
      if (signal.aborted || !companionRuntime.startupRestorePending || companionRuntime.startupRetryTimer) return;
      if (attempt >= 30) {
        companionRuntime.startupRestorePending = false;
        console.info("[\u914D\u5957\u4FA0] \u542F\u52A8\u540E\u4ECD\u672A\u53D6\u5F97\u5DF2\u6062\u590D\u7684\u89D2\u8272\u4E0A\u4E0B\u6587\uFF0C\u8DF3\u8FC7\u672C\u6B21\u81EA\u52A8\u6062\u590D\u3002");
        return;
      }
      companionRuntime.startupRetryTimer = HOST_WIN.setTimeout(() => {
        companionRuntime.startupRetryTimer = 0;
        if (signal.aborted || !companionRuntime.startupRestorePending) return;
        const context2 = host.getTavernContext?.();
        if (context2?.groupId != null) {
          companionRuntime.startupRestorePending = false;
          return;
        }
        if (companionCurrentRole()) {
          companionOnChatChanged();
          return;
        }
        companionQueueStartupRestore(attempt + 1);
      }, 500);
    }
    function companionBindEvents() {
      const freshHostStartup = companionIsFreshHostStartup(
        false,
        Boolean(host.getRuntimeFlag(COMPANION_PAGE_STARTUP_KEY))
      );
      host.setRuntimeFlag(COMPANION_PAGE_STARTUP_KEY, true);
      companionRuntime.startupRestorePending = freshHostStartup;
      unsubscribeChatLifecycle = chatContext.subscribeLifecycle((event) => {
        if (["chat-changed", "chat-loaded", "chat-root-changed"].includes(event?.type)) {
          companionOnChatChanged();
        }
      });
      companionRuntime.promptSchemeApplierCleanup = resourceCatalog.registerPromptEntrySchemeApplier(
        (schemeId) => companionPromptApplySharedScheme(schemeId)
      );
      const optionalEvents = [
        ["GENERATION_ENDED", () => {
          if (companionRuntime.pending || companionRuntime.promptResetPending) companionOnChatChanged(true);
          if (state.chatTools.open) void companionRefreshQuickPrompt();
        }],
        ["GENERATION_STOPPED", () => {
          if (companionRuntime.pending || companionRuntime.promptResetPending) companionOnChatChanged(true);
          if (state.chatTools.open) void companionRefreshQuickPrompt();
        }],
        ["SETTINGS_UPDATED", () => companionPromptOnSettingsUpdated()],
        ["PRESET_RENAMED", (event) => {
          companionOnPresetRenamed(event);
          if (state.chatTools.open) void companionRefreshQuickPrompt();
        }]
      ];
      for (const [eventKey, handler] of optionalEvents) {
        try {
          const unsubscribe = chatContext.subscribeEvents([eventKey], handler);
          companionRuntime.listeners.push({ type: eventKey, unsubscribe });
        } catch (error) {
          if (error?.code !== "TLE_HOST_CAPABILITY_UNSUPPORTED") throw error;
        }
      }
      const resume = () => {
        if (HOST_DOC.visibilityState !== "hidden") companionOnChatChanged();
      };
      HOST_DOC.addEventListener("visibilitychange", resume, { signal });
      HOST_WIN.addEventListener("focus", resume, { signal });
      HOST_WIN.addEventListener("pageshow", resume, { signal });
      const initialRole = companionCurrentRole();
      const initialData = companionRead();
      const initialContext = host.getTavernContext?.() || {};
      if (freshHostStartup && Object.keys(initialData.promptActive || {}).length) {
        initialData.promptActive = {};
        companionSave(initialData);
      } else if (!freshHostStartup && initialRole) {
        const active = initialData.promptActive?.[initialRole.key];
        const presetName = companionPromptCurrentPresetName(initialContext, null);
        const activePlan = active?.planId ? initialData.plans.find((plan) => plan.id === active.planId && plan.roles.includes(initialRole.key)) : null;
        const activeIsKnown = active?.source === "preset-default" || active?.source === "shared" || Boolean(activePlan?.fields?.promptEntries?.byRole?.[initialRole.key]);
        if (active?.presetName && active.presetName === presetName && activeIsKnown) {
          companionRuntime.promptOverlay = {
            roleKey: initialRole.key,
            planId: active.planId || null,
            presetName,
            source: active.source || "custom",
            ...active.schemeId ? { schemeId: active.schemeId } : {}
          };
        }
      }
      const initialChoice = companionAutoTarget(initialData, initialRole);
      const savedScheduleToken = initialRole ? initialData.scheduleTokens?.[initialRole.key] || "" : "";
      if (initialRole && initialChoice?.slot && !savedScheduleToken) {
        initialData.scheduleTokens[initialRole.key] = initialChoice.slot.token;
        companionSave(initialData);
      }
      companionRuntime.lastRole = initialRole?.key || "";
      companionRuntime.lastScheduleToken = savedScheduleToken || initialChoice?.slot?.token || "";
      companionRuntime.promptLastPresetName = companionPromptCurrentPresetName(initialContext, null);
      companionOnChatChanged();
      if (companionRuntime.promptOverlay) void companionPromptManager(true).catch(() => {
      });
      if (freshHostStartup && !initialRole) companionQueueStartupRestore();
    }
    function companionCleanup() {
      HOST_WIN.clearTimeout(companionRuntime.timer);
      HOST_WIN.clearTimeout(companionRuntime.scheduleTimer);
      HOST_WIN.clearTimeout(companionRuntime.generationRetryTimer);
      HOST_WIN.clearTimeout(companionRuntime.startupRetryTimer);
      companionRuntime.timer = 0;
      companionRuntime.scheduleTimer = 0;
      companionRuntime.generationRetryTimer = 0;
      companionRuntime.startupRetryTimer = 0;
      companionRuntime.startupRestorePending = false;
      companionRuntime.pending = null;
      if (companionRuntime.reasoningToken !== null) {
        try {
          resourceCatalog.cancelRoleTransition(companionRuntime.reasoningToken);
        } catch {
        }
        companionRuntime.reasoningToken = null;
      }
      const bridge = companionRuntime.promptBridge;
      if (bridge?.manager) {
        try {
          if (bridge.manager.saveServiceSettings === bridge.wrapper) bridge.manager.saveServiceSettings = bridge.original;
          if (bridge.manager[COMPANION_PROMPT_BRIDGE_KEY]?.wrapper === bridge.wrapper) delete bridge.manager[COMPANION_PROMPT_BRIDGE_KEY];
        } catch {
        }
      }
      try {
        companionRuntime.promptSchemeApplierCleanup?.();
      } catch {
      }
      companionRuntime.promptSchemeApplierCleanup = null;
      companionRuntime.promptBridge = null;
      companionRuntime.promptManager = null;
      companionRuntime.promptModule = null;
      companionRuntime.promptModulePromise = null;
      companionRuntime.promptManagerRequest = null;
      for (const item of companionRuntime.listeners) {
        try {
          item.unsubscribe?.();
        } catch {
        }
      }
      companionRuntime.listeners = [];
      companionRuntime.source = null;
    }
    function mountPage(container) {
      pageRoot = container;
      container.innerHTML = PAGE_HTML;
      const handleClick = (event) => {
        const action = event.target?.closest?.("[data-companion-action]")?.dataset?.companionAction;
        if (!action) return;
        event.preventDefault();
        event.stopPropagation();
        if (action === "save") void companionOpenEditor();
        if (action === "manager") companionOpenManager();
      };
      const handleChange = (event) => {
        if (event.target?.matches?.("[data-companion-prompt-quick]")) void companionChangeQuickPrompt(event.target);
      };
      container.addEventListener("click", handleClick);
      container.addEventListener("change", handleChange);
      return () => {
        ++quickPromptRevision;
        container.removeEventListener("click", handleClick);
        container.removeEventListener("change", handleChange);
        if (pageRoot === container) pageRoot = null;
      };
    }
    function handleOptionalCompanionClick(event) {
      const action = event.target?.closest?.("[data-tle-companion-open]")?.dataset?.tleCompanionOpen;
      if (!action || action !== "new" && action !== "manage") return;
      event.preventDefault();
      event.stopPropagation();
      if (action === "new") void companionOpenEditor();
      if (action === "manage") companionOpenManager();
    }
    let destroyed = false;
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      companionCleanup();
      for (const cleanup of [...companionPickerCleanups]) cleanup();
      unsubscribeChatLifecycle?.();
      unsubscribeChatLifecycle = null;
      unregisterPage?.();
      unregisterPage = null;
      styleNode?.remove();
      styleNode = null;
      pageRoot = null;
      HOST_DOC.removeEventListener("click", handleOptionalCompanionClick, true);
      return true;
    }
    styleNode = HOST_DOC.createElement("style");
    styleNode.id = STYLE_ID;
    styleNode.textContent = STYLE_TEXT + '@media (min-width: 701px) {\n      #tle-quick-picker.tle-companion-manager-modal > .tle-quick-picker-surface.tle-companion-manager-surface {\n        width: min(500px, calc(100vw - 32px));\n        max-width: min(500px, calc(100vw - 32px));\n        height: auto;\n        min-height: 0;\n        max-height: min(80dvh, 700px);\n      }\n      #tle-quick-picker[data-tle-quick-panel="companion-editor"] > .tle-quick-picker-surface {\n        width: min(800px, calc(100vw - 32px));\n        max-width: min(800px, calc(100vw - 32px));\n        height: auto;\n        min-height: 0;\n        max-height: min(80dvh, 700px);\n      }\n    }\n.tle-quick-picker-surface .tle-quick-heading {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  min-width: 0;\n  padding-bottom: 10px;\n  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n}\n.tle-quick-picker-surface .tle-quick-title {\n  min-width: 0;\n  font-size: 1.08em;\n  font-weight: 700;\n}\n.tle-quick-picker-surface .tle-quick-close {\n  display: grid;\n  flex: 0 0 34px;\n  place-items: center;\n  width: 34px;\n  height: 34px;\n  padding: 0;\n  border: 0;\n  border-radius: 9px;\n  color: inherit;\n  background: rgb(127 127 127 / 12%);\n  font-size: 21px;\n  line-height: 1;\n  cursor: pointer;\n}\n.tle-quick-picker-surface .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }\n.tle-quick-picker-surface .tle-search-field { flex: 0 0 auto; }\n.tle-quick-picker-surface .scrollableInner {\n  flex: 1 1 auto;\n  min-height: 0 !important;\n  overflow: auto;\n  overscroll-behavior: contain;\n}\n\n      .tle-quick-manager .tle-quick-heading {\n        display: flex;\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        align-items: center;\n        gap: 6px;\n        min-width: 0;\n        padding-bottom: 8px;\n        border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n      }\n      .tle-quick-manager .tle-quick-title {\n        flex: 1 1 auto;\n        min-width: 0;\n        overflow: hidden;\n        text-overflow: ellipsis;\n        white-space: nowrap;\n        font-size: 1.12em;\n        font-weight: 700;\n      }\n      .tle-quick-manager .tle-quick-heading-actions {\n        display: flex;\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        align-items: center;\n        justify-content: flex-end;\n        gap: 4px;\n        min-width: 0;\n        margin-left: auto;\n      }\n      .tle-quick-manager .tle-quick-heading-actions[hidden] { display: none !important; }\n      .tle-quick-manager .tle-quick-heading-actions > button {\n        flex: 0 0 auto;\n        white-space: nowrap;\n      }\n      .tle-quick-manager .tle-quick-close {\n        display: grid;\n        place-items: center;\n        flex: 0 0 36px;\n        width: 36px;\n        height: 36px;\n        padding: 0;\n        border: 0;\n        border-radius: 8px;\n        color: inherit;\n        background: rgb(127 127 127 / 12%);\n        font-size: 20px;\n        line-height: 1;\n        cursor: pointer;\n      }\n      .tle-quick-manager .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }\n      .tle-quick-manager .tle-quick-hint,\n      .tle-quick-manager .tle-quick-status {\n        flex: 0 0 auto;\n        opacity: .68;\n        font-size: .82em;\n      }\n      .tle-quick-manager .tle-quick-tabs,\n      .tle-quick-manager .tle-quick-operations {\n        flex: 0 0 auto;\n        gap: 5px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-tabs {\n        flex-wrap: nowrap;\n        overflow-x: auto;\n        padding-bottom: 3px;\n      }\n      .tle-quick-manager .tle-quick-tabs > button { flex: 0 0 auto; }\n      .tle-quick-manager .tle-quick-tabs > button[aria-pressed="true"],\n      .tle-quick-manager .tle-quick-group-bar > button[aria-pressed="true"] {\n        border-color: var(--SmartThemeQuoteColor, currentColor);\n        color: var(--SmartThemeQuoteColor, inherit);\n      }\n      .tle-quick-manager .tle-quick-group-bar {\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        gap: 6px;\n        min-width: 0;\n        overflow-x: auto;\n        padding: 3px 0 8px;\n        border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 18%));\n      }\n      .tle-quick-manager .tle-quick-group-bar > button { flex: 0 0 auto; }\n      .tle-quick-manager .tle-quick-edit {\n        display: grid;\n        grid-template-columns: minmax(0, 1fr) repeat(3, auto);\n        align-items: center;\n        gap: 8px;\n        flex: 0 0 auto;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-edit > input { width: 100%; min-width: 0; }\n      .tle-quick-manager .tle-quick-list .checkbox_label {\n        display: flex;\n        align-items: flex-start;\n        gap: 10px;\n        width: 100%;\n        min-width: 0;\n        margin: 0;\n        padding: 8px 4px;\n        border-bottom: 1px solid rgb(127 127 127 / 12%);\n        box-sizing: border-box;\n      }\n      .tle-quick-manager .tle-quick-list .checkbox_label:last-child { border-bottom: 0; }\n      .tle-quick-manager .tle-quick-list .checkbox_label > span {\n        min-width: 0;\n        overflow-wrap: anywhere;\n      }\n\n      @media (max-width: 700px) {\n        /* Companion panels retain their existing usable mobile width. */\n        #tle-quick-picker:is([data-tle-quick-panel="companion-manager"], [data-tle-quick-panel="companion-editor"]) > .tle-quick-picker-surface {\n          width: calc(100vw - 16px);\n          max-width: calc(100vw - 16px);\n        }\n      }\n\n      ';
    HOST_DOC.head.appendChild(styleNode);
    unregisterPage = registry.register({
      id: PAGE_ID,
      label: "\u914D\u5957\u65B9\u6848",
      order: 30,
      mount: mountPage,
      onActivate() {
        companionRefreshList();
        void Promise.resolve().then(() => companionRefreshQuickPrompt());
        companionOnChatChanged();
      }
    });
    HOST_DOC.addEventListener("click", handleOptionalCompanionClick, true);
    signal.addEventListener("abort", destroy, { once: true });
    companionBindEvents();
    return {
      dispose: destroy,
      api: Object.freeze({
        version: "1.0.0",
        getStatus: () => Object.freeze({
          roleKey: companionRuntime.lastRole || null,
          planCount: companionRead().plans.length,
          applying: Boolean(companionRuntime.applying),
          scheduleActive: Boolean(companionRuntime.scheduleTimer),
          promptBridgeInstalled: Boolean(companionRuntime.promptBridge)
        }),
        refresh: () => companionRefreshList()
      }),
      destroy
    };
  }

  // runtime/features/session-companion/entry.js
  var definition = Object.freeze({
    id: "session.companion",
    name: "\u914D\u5957\u4FA0",
    version: "1.0.13",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: [
      "service:host",
      "service:session-pages",
      "service:chat-context",
      "service:resource-catalog",
      "service:quick-ui"
    ],
    init: createSessionCompanionModule
  });
  return __toCommonJS(entry_exports);
})();
