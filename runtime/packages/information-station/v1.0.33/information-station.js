var TLEPackages;
(TLEPackages ||= {}).informationStation = (() => {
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

  // runtime/features/information-station/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/information-station/index.js
  var STYLE_ID = "tle-information-station-style";
  var PERSISTENT_DRAWER_OWNERS = /* @__PURE__ */ new Set(["organizer", "engine-hub"]);
  var STYLE = `
#top-settings-holder > .tle-sidebar-info[hidden],
#top-settings-holder > .tle-sidebar-info .tle-info-item[hidden] { display: none !important; }
      #top-settings-holder > .tle-sidebar-info {
        pointer-events: auto;
        display: grid;
        flex: 0 1 auto;
        align-content: start;
        gap: 2px;
        width: 100%;
        min-width: 0;
        min-height: 0;
        max-height: none;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        margin: 2px 0 0;
        padding: 2px 0 0;
        box-sizing: border-box;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-item {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 22px;
        align-items: center;
        gap: 6px;
        width: 100%;
        min-width: 0;
        padding: 5px 2px;
        margin: 0;
        border: 0;
        border-radius: 0;
        color: inherit;
        background: transparent;
        text-align: left;
        font: inherit;
        box-shadow: none;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy {
        display: flex;
        flex-direction: row;
        align-items: baseline;
        justify-content: flex-start;
        gap: 6px;
        width: 100%;
        min-width: 0;
        margin: 0;
        padding: 1px 0;
        border: 0 !important;
        border-radius: 0 !important;
        color: inherit;
        background: transparent !important;
        box-shadow: none !important;
        font: inherit;
        text-align: left;
        cursor: default;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:enabled { cursor: pointer; }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:hover,
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:focus-visible {
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
        background: transparent !important;
        box-shadow: none !important;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:disabled {
        opacity: 1;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-copy { min-width: 0; }
      #top-settings-holder > .tle-sidebar-info .tle-info-title {
        display: block;
        flex: 0 1 auto;
        min-width: 0;
        max-width: 44%;
        margin: 0;
        overflow: hidden;
        font-size: .80em;
        line-height: 1.25;
        letter-spacing: .015em;
        opacity: .58;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-value {
        display: block;
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        font-size: .95em;
        line-height: 1.3;
        white-space: nowrap;
        text-overflow: ellipsis;
      }

      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow {
        display: grid;
        place-items: center;
        width: 22px;
        min-width: 22px;
        height: 26px;
        margin: 0;
        padding: 0;
        border: 0 !important;
        border-radius: 5px !important;
        color: inherit;
        background: transparent !important;
        box-shadow: none !important;
        font-size: .8em;
        line-height: 1;
        opacity: .52;
        cursor: pointer;
        transition: color .16s ease, opacity .16s ease, transform .16s ease;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow:hover,
      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow:focus-visible {
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
        background: transparent !important;
        opacity: 1;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-item[data-jump="false"] .tle-info-arrow { display: none; }
      #top-settings-holder > .tle-sidebar-info .tle-info-empty {
        margin: 2px 6px;
        font-size: .8em;
        opacity: .65;
      }


#top-settings-holder > .tle-sidebar-info .tle-info-streaming-mode {
  grid-template-columns: auto auto;
  justify-content: start;
}
#top-settings-holder > .tle-sidebar-info .tle-info-streaming-mode .tle-info-title {
  max-width: none;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  margin: 0;
  padding: 2px 9px;
  border: 1px solid color-mix(in srgb, var(--SmartThemeBodyColor, currentColor) 28%, transparent);
  border-radius: 999px;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  box-shadow: none;
  font: inherit;
  line-height: 1.2;
  opacity: .62;
  cursor: pointer;
  transition: background-color .16s ease, border-color .16s ease, color .16s ease, opacity .16s ease;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state {
  font-size: 0.8em;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state:hover,
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state:focus-visible {
  opacity: 1;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state.is-streaming {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  border-color: var(--SmartThemeQuoteColor, currentColor);
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 14%, transparent);
  opacity: 1;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state:disabled {
  cursor: default;
  opacity: .5;
}
`;
  function createInformationStationModule(context) {
    const host = context.services.get("host");
    const uiInfo = context.services.get("ui-info");
    const uiNavigation = context.services.get("ui-navigation");
    const uiRouter = context.services.get("ui-router");
    const nativeNavigation = context.services.get("native-navigation");
    const surfaces = context.services.get("ui-surface");
    const resourceCatalog = context.services.get("resource-catalog");
    const quickUI = context.services.get("quick-ui");
    const doc = host.hostDocument;
    const holder = doc?.getElementById("top-settings-holder");
    if (!holder) throw new Error("\u4FE1\u606F\u7AD9\u521D\u59CB\u5316\u5931\u8D25\uFF1A\u672A\u627E\u5230\u539F\u751F #top-settings-holder\u3002");
    if (doc.getElementById(STYLE_ID)) throw new Error("\u68C0\u6D4B\u5230\u91CD\u590D\u7684 TLE v3 Information Station \u6837\u5F0F\u3002");
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    (doc.head || doc.documentElement).appendChild(style);
    const station = doc.createElement("section");
    station.className = "tle-sidebar-info";
    station.setAttribute("aria-label", "\u4FA7\u680F\u4FE1\u606F\u7AD9");
    station.hidden = true;
    station.dataset.tleOwner = "information-station";
    const streamingModeRow = doc.createElement("div");
    streamingModeRow.className = "tle-info-item tle-info-streaming-mode";
    streamingModeRow.dataset.infoId = "streaming-mode";
    const streamingModeTitle = doc.createElement("span");
    streamingModeTitle.className = "tle-info-title";
    streamingModeTitle.textContent = "\u5F53\u524D\u4F20\u8F93\u6A21\u5F0F";
    const streamingModeButton = doc.createElement("button");
    streamingModeButton.type = "button";
    streamingModeButton.className = "tle-info-stream-state";
    streamingModeButton.dataset.tleStreamModeToggle = "true";
    const streamingModeValue = doc.createElement("span");
    streamingModeValue.className = "tle-info-stream-state-label";
    streamingModeButton.append(streamingModeValue);
    streamingModeRow.append(streamingModeTitle, streamingModeButton);
    const rows = doc.createElement("div");
    rows.className = "tle-info-list";
    station.append(streamingModeRow, rows);
    const engineHubEntry = holder.querySelector(":scope > #tle-nav-entry");
    if (engineHubEntry) holder.insertBefore(station, engineHubEntry);
    else holder.appendChild(station);
    const unregisterSurface = surfaces.register("information-station", station);
    const unregisterProviders = [];
    const PROVIDERS = Object.freeze([
      { id: "preset", key: "preset", label: "\u5F53\u524D\u9884\u8BBE", order: 10, panelId: "preset", catalogId: "preset", quick: true, jump: true },
      { id: "preset-scheme", key: "presetScheme", label: "\u5F53\u524D\u9884\u8BBE\u65B9\u6848", order: 15, panelId: "preset", catalogId: "preset-scheme", quick: false, jump: true },
      { id: "reasoning", key: "reasoning", label: "\u5F53\u524D\u63A8\u7406\u683C\u5F0F", order: 30, panelId: "reasoning", catalogId: "reasoning", quick: true, jump: true },
      { id: "api", key: "api", label: "\u5F53\u524D\u6A21\u578B", order: 20, panelId: "api", catalogId: "api", quick: true, jump: true },
      { id: "world-info", key: "worldInfo", label: "\u5168\u5C40\u4E16\u754C\u4E66", order: 40, panelId: "worldInfo", catalogId: "worldInfo", quick: true, jump: true },
      { id: "theme", key: "theme", label: "\u5F53\u524D UI \u4E3B\u9898", order: 50, panelId: "theme", catalogId: "theme", quick: true, jump: true },
      { id: "character", key: "character", label: "\u5F53\u524D\u89D2\u8272", order: 60, panelId: "character", catalogId: "character", quick: true, jump: true },
      { id: "character-world-book", key: "characterWorldBook", label: "\u5F53\u524D\u89D2\u8272\u4E16\u754C\u4E66", order: 70, panelId: "characterWorldBook", catalogId: null, quick: false, jump: true }
    ]);
    const providerById = new Map(PROVIDERS.map((item) => [item.id, item]));
    function normalizeSettings(raw) {
      const result = /* @__PURE__ */ Object.create(null);
      for (const provider of PROVIDERS) {
        const saved = raw && typeof raw === "object" ? raw[provider.key] ?? (provider.id === "preset-scheme" ? raw.preset : null) : null;
        result[provider.key] = saved && typeof saved === "object" ? {
          visible: saved.visible !== false,
          jump: provider.jump && saved.jump !== false,
          quick: provider.quick && saved.quick === true
        } : { visible: true, jump: provider.jump, quick: provider.quick };
      }
      result.streamingShortcutEnabled = raw?.streamingShortcutEnabled !== false;
      return result;
    }
    function readLegacySettings() {
      try {
        const raw = host.getLegacyStorageItem("tle.sidebarInfo.v1");
        return raw ? JSON.parse(raw) : null;
      } catch (error) {
        context.reportError(error, { action: "information.settings.legacy-read" });
        return null;
      }
    }
    const migratedSettings = context.settings.get("config", null);
    const providerSettings = normalizeSettings(
      migratedSettings && typeof migratedSettings === "object" ? migratedSettings : readLegacySettings()
    );
    function getSettings() {
      const result = Object.fromEntries(PROVIDERS.map((provider) => [
        provider.id,
        Object.freeze({ ...providerSettings[provider.key] })
      ]));
      result.streamingShortcut = Object.freeze({ enabled: providerSettings.streamingShortcutEnabled });
      return Object.freeze(result);
    }
    function getRenderSettings(id) {
      const provider = providerById.get(String(id || ""));
      return provider ? providerSettings[provider.key] : { visible: true, quick: false, jump: true };
    }
    function persistSettings() {
      context.settings.set("config", providerSettings);
    }
    function setProviderSetting(id, key, value) {
      const provider = providerById.get(String(id || ""));
      if (!provider || !["visible", "quick", "jump"].includes(String(key || "")) || typeof value !== "boolean") return false;
      if (key === "quick" && !provider.quick) return false;
      if (key === "jump" && !provider.jump) return false;
      const previous = providerSettings[provider.key][key];
      providerSettings[provider.key][key] = value;
      try {
        persistSettings();
        closeQuickPicker(false);
        invalidateProviderValues();
        render();
        return true;
      } catch (error) {
        providerSettings[provider.key][key] = previous;
        context.reportError(error, { action: "information.settings.write", item: provider.id, setting: key });
        return false;
      }
    }
    function setStreamingShortcutEnabled(value) {
      if (typeof value !== "boolean") return false;
      const previous = providerSettings.streamingShortcutEnabled;
      if (previous === value) return true;
      providerSettings.streamingShortcutEnabled = value;
      try {
        persistSettings();
      } catch (error) {
        providerSettings.streamingShortcutEnabled = previous;
        context.reportError(error, { action: "information.settings.streaming-shortcut" });
        return false;
      }
      try {
        render();
      } catch (error) {
        context.reportError(error, { action: "information.settings.streaming-shortcut.render" });
      }
      return true;
    }
    function selectedLabel(selectorList) {
      for (const selector of selectorList) {
        const nodes = doc.querySelectorAll(selector);
        if (!nodes.length) continue;
        const readValue = (node) => node.tagName === "SELECT" ? String(node.selectedOptions?.[0]?.textContent || node.selectedOptions?.[0]?.label || node.value || "").trim() : String(node.value || node.textContent || node.getAttribute("aria-label") || "").trim();
        if (nodes.length === 1) {
          const value = readValue(nodes[0]);
          if (value) return value;
          continue;
        }
        const ranked = [...nodes].map((node, index) => {
          const value = readValue(node);
          let visible = false;
          try {
            const rect = node.getBoundingClientRect();
            const style2 = host.hostWindow.getComputedStyle?.(node);
            visible = Boolean(node.getClientRects().length && rect.width > 0 && rect.height > 0 && style2?.display !== "none" && style2?.visibility !== "hidden");
          } catch {
          }
          return { value, visible, index };
        }).filter((item) => item.value);
        ranked.sort((a, b) => Number(b.visible) - Number(a.visible) || a.index - b.index);
        if (ranked[0]?.value) return ranked[0].value;
      }
      return "";
    }
    const providerReadCache = /* @__PURE__ */ new Map();
    let tavernContextSnapshot = null;
    let tavernContextRead = false;
    let renderFrame = 0;
    function invalidateProviderValues() {
      schemeRevision++;
      providerReadCache.clear();
      tavernContextSnapshot = null;
      tavernContextRead = false;
    }
    function getTavernContext() {
      if (tavernContextRead) return tavernContextSnapshot;
      tavernContextRead = true;
      try {
        tavernContextSnapshot = host.getInformationContext();
      } catch {
        tavernContextSnapshot = null;
      }
      return tavernContextSnapshot;
    }
    function readPreset() {
      return selectedLabel([
        "#settings_preset_openai",
        "#settings_preset_textgenerationwebui",
        "#settings_preset",
        "[data-preset-name]"
      ]) || "\u672A\u8BFB\u53D6";
    }
    const schemeButton = () => doc.querySelector("[data-tle-preset-scheme-entry]");
    let schemeRevision = 0;
    let schemeReadState = null;
    function readScheme() {
      const bridge = schemeButton()?.tlePresetSchemes;
      if (!bridge) {
        schemeReadState = null;
        return "\u9884\u8BBE\u914D\u5957\u672A\u5C31\u7EEA";
      }
      const name = readPreset();
      if (schemeReadState?.bridge === bridge && schemeReadState.name === name) {
        return schemeReadState.label || "\u8BFB\u53D6\u4E2D\u2026";
      }
      const revision = ++schemeRevision;
      schemeReadState = { bridge, name, label: "", revision };
      const update = (label) => {
        if (context.signal.aborted || revision !== schemeRevision || schemeReadState?.revision !== revision || bridge !== schemeButton()?.tlePresetSchemes) return;
        schemeReadState.label = label;
        providerReadCache.set("preset-scheme", label);
        scheduleRender();
      };
      void bridge.read(name).then((snapshot) => {
        const scheme = String(snapshot?.label || "").trim();
        update(scheme || "\u5C1A\u672A\u914D\u7F6E");
      }, () => update("\u5F53\u524D\u72B6\u6001\u672A\u8BFB\u53D6"));
      return "\u8BFB\u53D6\u4E2D\u2026";
    }
    function readApi() {
      const apiPanel = doc.querySelector("#rm_api_block");
      let model = "";
      if (apiPanel) {
        let isDisplayed = function(node) {
          if (!node || node === apiPanel) return true;
          if (visibility.has(node)) return visibility.get(node);
          let displayed = !node.hidden;
          if (displayed) {
            try {
              displayed = host.hostWindow.getComputedStyle?.(node)?.display !== "none";
            } catch {
            }
          }
          const result = displayed && isDisplayed(node.parentElement);
          visibility.set(node, result);
          return result;
        };
        const visibility = /* @__PURE__ */ new Map();
        const candidates = [...apiPanel.querySelectorAll("select")].filter((select) => {
          if (select.id === "connection_profiles" || select.id === "chat_completion_source" || select.disabled) return false;
          const id = String(select.id || "").toLowerCase();
          const label = select.labels?.[0]?.textContent || select.getAttribute("aria-label") || "";
          if (!/model/i.test(id) && !/model|模型/i.test(label)) return false;
          return isDisplayed(select);
        });
        const active = candidates.length === 1 ? candidates[0] : candidates.find((select) => {
          try {
            return Boolean(select.getClientRects().length && select.getBoundingClientRect().width > 0);
          } catch {
            return false;
          }
        }) || candidates[0];
        model = String(active?.selectedOptions?.[0]?.textContent || "").trim();
      }
      return model || "\u672A\u8BFB\u53D6\u5230\u6A21\u578B";
    }
    function readReasoning() {
      const current = selectedLabel(["#reasoning_select", "#reasoning_format_select", "#reasoning_format"]);
      if (current) {
        try {
          host.setLegacyStorageItem("tle.sidebarInfo.reasoningFormat.v1", current);
        } catch {
        }
        return current;
      }
      const context2 = getTavernContext();
      const active = String(context2?.powerUserSettings?.reasoning?.name || "").trim();
      if (active) return active;
      try {
        return String(host.getLegacyStorageItem("tle.sidebarInfo.reasoningFormat.v1") || "").trim() || "\u672A\u8BFB\u53D6";
      } catch {
        return "\u672A\u8BFB\u53D6";
      }
    }
    function readWorldInfo() {
      return selectedLabel(["#WorldInfo #world_info", "#world_info", "#world_editor_select"]) || "\u672A\u9009\u62E9\u5168\u5C40\u4E16\u754C\u4E66";
    }
    function readTheme() {
      const context2 = getTavernContext();
      const active = String(context2?.powerUserSettings?.theme || "").trim();
      return active || selectedLabel(["#themes"]) || "\u672A\u8BFB\u53D6";
    }
    function readCharacter() {
      const context2 = getTavernContext();
      if (!context2) return "\u672A\u8BFB\u53D6";
      if (context2.groupId != null) {
        return context2.group?.name ? "\u7FA4\u7EC4\uFF1A" + context2.group.name : "\u5F53\u524D\u7FA4\u804A";
      }
      return String(context2.character?.name || "\u672A\u9009\u62E9\u89D2\u8272");
    }
    function readCharacterWorldBook() {
      const context2 = getTavernContext();
      if (!context2) return "\u672A\u8BFB\u53D6";
      if (context2.groupId != null) return "\u7FA4\u804A\u4E0D\u9002\u7528";
      const world = String(context2.character?.world || "").trim();
      return world || "\u672A\u7ED1\u5B9A";
    }
    function readPersona() {
      const context2 = getTavernContext();
      return String(context2?.name1 || doc.querySelector("#your_name")?.value || doc.querySelector("#your_name")?.textContent || "User").trim();
    }
    function registerProvider(id, label, order, panelId, read) {
      const routeId = "information." + id;
      const unregisterRoute = uiRouter.register(routeId, () => {
        if (id === "preset-scheme") {
          const entry = schemeButton();
          if (!entry) return false;
          entry.click();
          return true;
        }
        if (panelId === "characterWorldBook") return nativeNavigation.openCharacterWorldBook();
        return nativeNavigation.openPanel(panelId);
      });
      try {
        const cachedRead = () => {
          if (providerReadCache.has(id)) return providerReadCache.get(id);
          const value = read();
          providerReadCache.set(id, value);
          return value;
        };
        const unregisterInfo = uiInfo.register({ id, label, order, routeId, read: cachedRead });
        unregisterProviders.push(() => {
          providerReadCache.delete(id);
          unregisterInfo();
          unregisterRoute();
        });
      } catch (error) {
        unregisterRoute();
        throw error;
      }
    }
    registerProvider("preset", "\u5F53\u524D\u9884\u8BBE", 10, "preset", readPreset);
    registerProvider("preset-scheme", "\u5F53\u524D\u9884\u8BBE\u65B9\u6848", 15, "preset", readScheme);
    registerProvider("reasoning", "\u5F53\u524D\u63A8\u7406\u683C\u5F0F", 30, "reasoning", readReasoning);
    registerProvider("api", "\u5F53\u524D\u6A21\u578B", 20, "api", readApi);
    registerProvider("world-info", "\u5168\u5C40\u4E16\u754C\u4E66", 40, "worldInfo", readWorldInfo);
    registerProvider("theme", "\u5F53\u524D UI \u4E3B\u9898", 50, "theme", readTheme);
    registerProvider("character", "\u5F53\u524D\u89D2\u8272", 60, "character", readCharacter);
    registerProvider("character-world-book", "\u5F53\u524D\u89D2\u8272\u4E16\u754C\u4E66", 70, "characterWorldBook", readCharacterWorldBook);
    function activateInfo(id) {
      const state = surfaces.getState();
      if (station.hidden || station.hasAttribute("inert") || state.ownerId && state.ownerId !== "information-station" && !PERSISTENT_DRAWER_OWNERS.has(state.ownerId)) return false;
      try {
        return uiInfo.activate(id, { source: "information-station" });
      } catch (error) {
        context.reportError(error, { action: "information.activate", item: id });
        return false;
      }
    }
    let activeQuickPanel = null;
    function closeQuickPicker(restoreFocus = false) {
      activeQuickPanel = null;
      return quickUI.closePanel(restoreFocus);
    }
    function openQuickPicker(id, trigger) {
      const provider = providerById.get(String(id || ""));
      if (!provider || !getRenderSettings(id).quick) return false;
      const moduleName = "information.quick." + id;
      if (quickUI.getCurrentPanelModule() === moduleName) {
        closeQuickPicker();
        return true;
      }
      closeQuickPicker(false);
      const current = quickUI.makePanel(provider.label + " \xB7 \u5FEB\u901F\u5207\u6362", trigger, moduleName);
      activeQuickPanel = current;
      current.abort.signal.addEventListener("abort", () => {
        if (activeQuickPanel === current) activeQuickPanel = null;
      }, { once: true });
      const search = doc.createElement("input");
      search.type = "search";
      search.className = "tle-search-field text_pole";
      search.placeholder = provider.id === "character" ? "\u641C\u7D22\u89D2\u8272\u2026" : "\u641C\u7D22\u9009\u9879\u6216\u5206\u7EC4\u2026";
      search.autocomplete = "off";
      search.spellcheck = false;
      search.setAttribute("aria-label", "\u641C\u7D22" + provider.label);
      const searchWrap = doc.createElement("div");
      searchWrap.className = "tle-search-field-wrap";
      const searchIcon = doc.createElement("i");
      searchIcon.className = "fa-solid fa-magnifying-glass";
      searchIcon.setAttribute("aria-hidden", "true");
      searchWrap.append(searchIcon, search);
      const list = doc.createElement("div");
      list.className = "flex-container flexFlowColumn flexNoGap scrollableInner";
      list.setAttribute("role", "group");
      list.style.overflowY = "auto";
      list.style.minHeight = "0";
      list.style.flex = "1 1 auto";
      const status = doc.createElement("small");
      status.setAttribute("role", "status");
      status.textContent = "\u6B63\u5728\u8BFB\u53D6\u2026";
      const footer = doc.createElement("div");
      footer.className = "flex-container";
      let entries = [];
      let busy = false;
      let mountCatalogOnLoad = true;
      let load = async () => false;
      async function loadEntries() {
        const mount = mountCatalogOnLoad;
        mountCatalogOnLoad = false;
        if (id === "preset-scheme") {
          const bridge = schemeButton()?.tlePresetSchemes;
          if (!bridge) throw new Error("\u8BF7\u5148\u542F\u7528\u6216\u66F4\u65B0\u9884\u8BBE\u914D\u5957\u3002");
          return (await bridge.read(readPreset())).entries;
        }
        return resourceCatalog.list(provider.catalogId, { mount });
      }
      const refreshButton = quickUI.button("\u5237\u65B0", () => {
        void load();
      });
      refreshButton.classList.remove("menu_button_icon");
      footer.appendChild(refreshButton);
      if (getRenderSettings(id).jump) {
        const jumpButton = quickUI.button(id === "preset-scheme" ? "\u7BA1\u7406\u65B9\u6848" : "\u8DF3\u8F6C\u539F\u9762\u677F", () => {
          closeQuickPicker();
          activateInfo(id);
        });
        jumpButton.classList.remove("menu_button_icon");
        footer.appendChild(jumpButton);
      }
      current.body.append(searchWrap, list, status, footer);
      const groupState = id === "preset-scheme" ? [] : resourceCatalog.groupsFor(resourceCatalog.readGroups(), provider.catalogId);
      const collapsed = new Set(groupState.filter((group) => group.collapsed).map((group) => group.id));
      function renderChoicesImpl() {
        if (!quickUI.isCurrentPanel(current)) return;
        const query = search.value.trim().toLocaleLowerCase();
        const groupData = id === "preset-scheme" ? null : resourceCatalog.readGroups();
        const groups = groupData ? resourceCatalog.groupsFor(groupData, provider.catalogId) : [];
        const grouped = new Map(groups.map((group) => [group.id, []]));
        grouped.set("ungrouped", []);
        const groupById = new Map(groups.map((group) => [group.id, group]));
        for (const item of entries) {
          const groupId = groupData && resourceCatalog.assignmentFor(groupData, provider.catalogId, item.key, item.legacyKey);
          const group = groupById.get(groupId) ? groupId : "ungrouped";
          const haystack = [item.label, item.detail, item.section, item.search, groupById.get(group)?.name].filter(Boolean).join(" ").toLocaleLowerCase();
          if (!query || haystack.includes(query)) grouped.get(group).push(item);
        }
        const fragment = doc.createDocumentFragment();
        let total = 0;
        const sections = [...groups, { id: "ungrouped", name: "\u672A\u5206\u7EC4", icon: "", collapsed: false }];
        for (const group of sections) {
          const matches = grouped.get(group.id) || [];
          if (!matches.length) continue;
          total += matches.length;
          const details = doc.createElement("details");
          details.className = "wide100p";
          details.open = Boolean(query) || !collapsed.has(group.id);
          const summary = doc.createElement("summary");
          summary.className = "inline-drawer-header";
          const groupLabel = id === "preset-scheme" ? "\u6761\u76EE\u65B9\u6848" : group.id === "ungrouped" ? "\u672A\u5206\u7EC4" : resourceCatalog.groupLabel(group);
          summary.textContent = groupLabel + "\uFF08" + matches.length + "\uFF09";
          details.appendChild(summary);
          details.addEventListener("toggle", () => {
            if (search.value.trim()) return;
            if (details.open) collapsed.delete(group.id);
            else collapsed.add(group.id);
          }, { signal: current.abort.signal });
          for (const item of matches) {
            const button = quickUI.button("", () => {
              void choose(item);
            }, "tle-quick-option");
            button.classList.remove("menu_button_icon");
            button.dataset.quickKey = String(item.key ?? item.value ?? item.id ?? "");
            button.setAttribute("aria-pressed", String(item.selected === true));
            button.disabled = busy || item.disabled === true;
            if (item.detail) button.title = item.detail;
            const row = doc.createElement("span");
            row.className = "tle-quick-option-row";
            if (item.avatarUrl) {
              const avatar = doc.createElement("span");
              avatar.className = "tle-quick-avatar";
              if (item.avatarKind) avatar.dataset.kind = item.avatarKind;
              const image = doc.createElement("img");
              image.src = item.avatarUrl;
              image.alt = "";
              image.loading = "lazy";
              avatar.appendChild(image);
              row.appendChild(avatar);
            }
            const copy = doc.createElement("span");
            copy.className = "tle-quick-option-copy";
            const name = doc.createElement("span");
            name.className = "tle-quick-option-name";
            const prefix = item.selected === true ? "\u2713 " : "";
            const section = item.section ? item.section + " \xB7 " : "";
            name.textContent = prefix + section + (item.label || item.value || "\u672A\u547D\u540D\u9009\u9879");
            copy.appendChild(name);
            if (item.detail) {
              const detail = doc.createElement("small");
              detail.textContent = item.detail;
              copy.appendChild(detail);
            }
            if (Array.isArray(item.tags) && item.tags.length) {
              const tags = doc.createElement("span");
              tags.className = "tle-quick-tags";
              for (const tagText of item.tags) {
                const tag = doc.createElement("small");
                tag.className = "tle-quick-tag";
                tag.textContent = String(tagText);
                tags.appendChild(tag);
              }
              copy.appendChild(tags);
            }
            row.appendChild(copy);
            button.appendChild(row);
            details.appendChild(button);
          }
          fragment.appendChild(details);
        }
        if (!total) {
          const empty = doc.createElement("p");
          empty.className = "tle-muted";
          empty.textContent = entries.length ? "\u6CA1\u6709\u5339\u914D\u7684\u9009\u9879\u3002" : "\u6CA1\u6709\u53EF\u7528\u9009\u9879\u3002";
          fragment.appendChild(empty);
        }
        list.replaceChildren(fragment);
        const countLabel = provider.catalogId === "worldInfo" ? " \u9879 \xB7 \u70B9\u51FB\u52FE\u9009\u6216\u53D6\u6D88\uFF0C\u4FDD\u7559\u5176\u4ED6\u4E16\u754C\u4E66" : " \u9879";
        status.textContent = entries.length ? total + countLabel : "\u672A\u8BFB\u53D6\u5230\u53EF\u7528\u9009\u9879\uFF0C\u53EF\u5237\u65B0\u6216\u8DF3\u8F6C\u539F\u9762\u677F\u3002";
      }
      const renderChoices = () => context.performanceSampler?.measure ? context.performanceSampler.measure("information.quick.render", renderChoicesImpl) : renderChoicesImpl();
      async function choose(item) {
        if (busy || item.disabled) return;
        const key = String(item.key ?? item.value ?? item.id ?? "");
        let statusAfterRender = "";
        busy = true;
        for (const button of list.querySelectorAll("button[data-quick-key]")) button.disabled = true;
        status.textContent = "\u6B63\u5728\u5E94\u7528\u2026";
        try {
          const fresh = await loadEntries();
          const candidate = fresh.find((entry) => String(entry.key ?? entry.value ?? entry.id ?? "") === key);
          if (!candidate) {
            entries = fresh;
            statusAfterRender = "\u9009\u9879\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002";
            return;
          }
          if (id === "preset-scheme") {
            if (!quickUI.isCurrentPanel(current) || item.presetName !== candidate.presetName) return;
            await schemeButton().tlePresetSchemes.choose(item.presetName, key);
          } else await resourceCatalog.apply(provider.catalogId, candidate);
          if (!quickUI.isCurrentPanel(current)) return;
          if (provider.catalogId === "api" || provider.catalogId === "worldInfo") {
            entries = await loadEntries();
          } else {
            closeQuickPicker();
          }
        } catch (error) {
          statusAfterRender = error?.message || "\u64CD\u4F5C\u5931\u8D25\u3002";
        } finally {
          if (id === "preset-scheme" || id === "preset") {
            invalidateProviderValues();
            scheduleRender();
          }
          busy = false;
          renderChoices();
          if (statusAfterRender && quickUI.isCurrentPanel(current)) status.textContent = statusAfterRender;
        }
      }
      load = async () => {
        if (busy || !quickUI.isCurrentPanel(current)) return false;
        busy = true;
        status.textContent = "\u6B63\u5728\u8BFB\u53D6\u2026";
        for (const button of footer.querySelectorAll("button")) button.disabled = true;
        renderChoices();
        try {
          entries = await loadEntries();
          status.textContent = entries.length ? entries.length + " \u9879" : "\u6CA1\u6709\u53EF\u7528\u9009\u9879\u3002";
          renderChoices();
          return true;
        } catch (error) {
          status.textContent = error?.message || "\u8BFB\u53D6\u5931\u8D25\u3002";
          list.replaceChildren();
          return false;
        } finally {
          busy = false;
          for (const button of footer.querySelectorAll("button")) button.disabled = false;
          renderChoices();
        }
      };
      search.addEventListener("input", renderChoices, { signal: current.abort.signal });
      search.addEventListener("compositionend", renderChoices, { signal: current.abort.signal });
      current.node.addEventListener("keydown", (event) => {
        if (event.isComposing || event.keyCode === 229) return;
        const buttons = [...list.querySelectorAll("button[data-quick-key]:not(:disabled)")];
        if (!buttons.length) return;
        const activeIndex = buttons.indexOf(doc.activeElement);
        if (event.key === "ArrowDown") {
          event.preventDefault();
          buttons[(activeIndex + 1 + buttons.length) % buttons.length].focus();
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          buttons[(activeIndex - 1 + buttons.length) % buttons.length].focus();
        } else if (event.key === "Enter" && event.target === search) {
          event.preventDefault();
          buttons[0].click();
        }
      }, { signal: current.abort.signal });
      void load();
      return true;
    }
    function readNativeStreamingState() {
      try {
        return host.getNativeStreamingState();
      } catch {
        return { enabled: null, writable: false };
      }
    }
    function syncNativeStreamingModeView(state = readNativeStreamingState()) {
      const enabled = typeof state?.enabled === "boolean" ? state.enabled : null;
      const label = enabled === null ? "\u4E0D\u53EF\u7528" : enabled ? "\u6D41\u5F0F" : "\u975E\u6D41\u5F0F";
      const active = enabled === true;
      const pressed = enabled === null ? "mixed" : String(enabled);
      const ariaLabel = enabled === null ? "\u5F53\u524D\u4F20\u8F93\u6A21\u5F0F\u4E0D\u53EF\u7528" : "\u5F53\u524D\u4F20\u8F93\u6A21\u5F0F " + label + "\uFF0C\u70B9\u51FB\u5207\u6362\u4E3A" + (active ? "\u975E\u6D41\u5F0F" : "\u6D41\u5F0F");
      const title = state?.writable && enabled !== null ? "\u70B9\u51FB\u5207\u6362\u4E3A" + (active ? "\u975E\u6D41\u5F0F" : "\u6D41\u5F0F") : "\u672A\u627E\u5230\u53EF\u7528\u7684\u9152\u9986\u539F\u751F\u6D41\u5F0F\u8F93\u51FA\u8BBE\u7F6E\u3002";
      if (streamingModeValue.textContent !== label) streamingModeValue.textContent = label;
      const disabled = !state?.writable || enabled === null;
      if (streamingModeButton.disabled !== disabled) streamingModeButton.disabled = disabled;
      if (streamingModeButton.classList.contains("is-streaming") !== active) {
        streamingModeButton.classList.toggle("is-streaming", active);
      }
      if (streamingModeButton.getAttribute("aria-pressed") !== pressed) {
        streamingModeButton.setAttribute("aria-pressed", pressed);
      }
      if (streamingModeButton.getAttribute("aria-label") !== ariaLabel) {
        streamingModeButton.setAttribute("aria-label", ariaLabel);
      }
      if (streamingModeButton.title !== title) streamingModeButton.title = title;
      return enabled;
    }
    function toggleNativeStreamingMode() {
      const state = readNativeStreamingState();
      if (!state?.writable || typeof state.enabled !== "boolean") {
        syncNativeStreamingModeView(state);
        return false;
      }
      try {
        host.setNativeStreamingEnabled(!state.enabled);
      } catch (error) {
        host.notify?.("error", error?.message || "\u4F20\u8F93\u6A21\u5F0F\u5207\u6362\u5931\u8D25\u3002", "TLE");
        syncNativeStreamingModeView();
        return false;
      }
      syncNativeStreamingModeView();
      return true;
    }
    function syncStreamingShortcutVisibility(row) {
      if (row && row.hidden !== !providerSettings.streamingShortcutEnabled) {
        row.hidden = !providerSettings.streamingShortcutEnabled;
      }
    }
    function render() {
      syncStreamingShortcutVisibility(streamingModeRow);
      const ownerId = surfaces.getState().ownerId;
      const visible = uiNavigation.getMode() === "info" && (!ownerId || ownerId === "information-station" || PERSISTENT_DRAWER_OWNERS.has(ownerId));
      if (!visible) {
        if (!station.hidden) station.hidden = true;
        if (station.getAttribute("aria-hidden") !== "true") station.setAttribute("aria-hidden", "true");
        return;
      }
      const visibleIds = PROVIDERS.filter((provider) => getRenderSettings(provider.id).visible).map((provider) => provider.id);
      const visibleBuiltInIds = new Set(visibleIds);
      const snapshotIds = uiInfo.list().filter((item) => !providerById.has(item.id) || visibleBuiltInIds.has(item.id)).map((item) => item.id);
      const snapshot = uiInfo.snapshot({ ids: snapshotIds });
      const hidden = snapshot.length === 0 && !providerSettings.streamingShortcutEnabled;
      if (station.hidden !== hidden) station.hidden = hidden;
      const ariaHidden = String(hidden);
      if (station.getAttribute("aria-hidden") !== ariaHidden) station.setAttribute("aria-hidden", ariaHidden);
      if (!streamingModeRow.hidden) syncNativeStreamingModeView();
      const existing = new Map([...rows.children].map((node) => [node.dataset.infoId, node]));
      const desiredIds = new Set(snapshot.map((item) => item.id));
      for (const [id, row] of existing) {
        if (!desiredIds.has(id)) {
          row.remove();
          existing.delete(id);
        }
      }
      let nextRow = rows.firstElementChild;
      for (const item of snapshot) {
        let row = existing.get(item.id);
        if (!row) {
          row = doc.createElement("div");
          row.className = "tle-info-item";
          row.dataset.infoId = item.id;
          const copy = doc.createElement("button");
          copy.type = "button";
          copy.className = "tle-info-copy";
          copy.addEventListener("click", () => {
            const setting2 = getRenderSettings(item.id);
            if (setting2.quick && providerById.has(item.id)) openQuickPicker(item.id, copy);
            else if (setting2.jump) activateInfo(item.id);
          });
          const title2 = doc.createElement("span");
          title2.className = "tle-info-title";
          const value2 = doc.createElement("span");
          value2.className = "tle-info-value";
          copy.append(title2, value2);
          row.appendChild(copy);
          const jump2 = doc.createElement("button");
          jump2.type = "button";
          jump2.className = "tle-info-arrow fa-solid fa-chevron-right";
          jump2.setAttribute("aria-label", "\u8DF3\u8F6C\u5230" + item.label);
          jump2.addEventListener("click", () => {
            if (item.routeId && getRenderSettings(item.id).jump) {
              closeQuickPicker(false);
              activateInfo(item.id);
            }
          });
          row.appendChild(jump2);
        }
        if (row !== nextRow) rows.insertBefore(row, nextRow);
        nextRow = row.nextElementSibling;
        const setting = getRenderSettings(item.id);
        const main = row.querySelector(".tle-info-copy");
        const jump = row.querySelector(".tle-info-arrow");
        const disabled = !setting.quick && !setting.jump;
        if (main.disabled !== disabled) main.disabled = disabled;
        const hasPopup = setting.quick ? "dialog" : "false";
        if (main.getAttribute("aria-haspopup") !== hasPopup) main.setAttribute("aria-haspopup", hasPopup);
        const expanded = String(quickUI.getCurrentPanelModule() === "information.quick." + item.id);
        if (main.getAttribute("aria-expanded") !== expanded) main.setAttribute("aria-expanded", expanded);
        const jumpHidden = !item.routeId || !setting.jump;
        if (jump && jump.hidden !== jumpHidden) jump.hidden = jumpHidden;
        const quick = String(setting.quick);
        const jumpSetting = String(setting.jump);
        if (row.dataset.quick !== quick) row.dataset.quick = quick;
        if (row.dataset.jump !== jumpSetting) row.dataset.jump = jumpSetting;
        const title = row.querySelector(".tle-info-title");
        if (title.textContent !== item.label) title.textContent = item.label;
        const value = row.querySelector(".tle-info-value");
        const valueText = item.error ? "\u6682\u4E0D\u53EF\u7528" : item.value || "\u2014";
        if (value.textContent !== valueText) value.textContent = valueText;
      }
    }
    streamingModeButton.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleNativeStreamingMode();
    }, { signal: context.signal });
    function scheduleRender() {
      if (renderFrame || context.signal.aborted) return;
      const requestFrame = host.hostWindow.requestAnimationFrame;
      if (typeof requestFrame !== "function") {
        render();
        return;
      }
      renderFrame = requestFrame.call(host.hostWindow, () => {
        renderFrame = 0;
        if (!context.signal.aborted) render();
      });
    }
    const unsubscribeInfo = uiInfo.subscribe((event) => {
      if (event?.type === "invalidate") invalidateProviderValues();
      scheduleRender();
    });
    station.addEventListener("tle-preset-scheme-change", () => {
      schemeRevision++;
      schemeReadState = null;
      providerReadCache.delete("preset-scheme");
      scheduleRender();
    }, { signal: context.signal });
    const unsubscribeNavigation = uiNavigation.subscribe(() => {
      providerReadCache.delete("preset-scheme");
      render();
    });
    const unsubscribeSurfaceChanges = surfaces.subscribe?.(render) || (() => {
    });
    const nativeInfoChangeRoots = "#top-settings-holder, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement";
    const onChange = (event) => {
      const target = event?.target?.nodeType === 1 ? event.target : event?.target?.parentElement;
      if (target) {
        if (station.contains(target) || target.closest?.(".tle-sidebar-info")) return;
        if (!target.closest?.(nativeInfoChangeRoots)) return;
      }
      invalidateProviderValues();
      scheduleRender();
    };
    doc.addEventListener("change", onChange, { signal: context.signal });
    doc.addEventListener("input", onChange, { signal: context.signal });
    let unsubscribeHostEvents = () => false;
    try {
      unsubscribeHostEvents = host.subscribeNavigationEvents(onChange);
    } catch {
    }
    const observer = host.hostWindow.MutationObserver ? new host.hostWindow.MutationObserver((records) => {
      const relevant = records.some((record) => {
        const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        if (!target || station.contains(target) || target.closest?.(".tle-sidebar-info") || target.closest?.("#chat, #chat-container, #chat-messages, .mes")) return false;
        if (target.closest?.("#top-settings-holder, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement")) return true;
        return [...record.addedNodes || []].some((node) => {
          if (node.nodeType !== 1) return false;
          return node.matches?.(".drawer, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement") || Boolean(node.querySelector?.("#rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement"));
        });
      });
      if (relevant) {
        invalidateProviderValues();
        scheduleRender();
      }
    }) : null;
    const observedRoots = /* @__PURE__ */ new Set([
      holder,
      ...doc.querySelectorAll("#rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement")
    ]);
    for (const root of observedRoots) {
      try {
        observer?.observe(root, { childList: true, subtree: true });
      } catch {
      }
    }
    render();
    function refresh() {
      invalidateProviderValues();
      render();
    }
    const api = Object.freeze({ getSettings, setProviderSetting, setStreamingShortcutEnabled, refresh });
    function dispose() {
      observer?.disconnect();
      if (renderFrame && typeof host.hostWindow.cancelAnimationFrame === "function") {
        host.hostWindow.cancelAnimationFrame(renderFrame);
      }
      renderFrame = 0;
      doc.removeEventListener("change", onChange);
      doc.removeEventListener("input", onChange);
      try {
        unsubscribeHostEvents?.();
      } catch {
      }
      for (const unregister of unregisterProviders.reverse()) {
        try {
          unregister();
        } catch {
        }
      }
      unsubscribeSurfaceChanges();
      unsubscribeNavigation();
      unsubscribeInfo();
      unregisterSurface();
      station.remove();
      style.remove();
    }
    return Object.freeze({ api, dispose });
  }
  var INFORMATION_STATION_PACKAGE = Object.freeze({
    id: "information-station",
    apiVersion: 3,
    dependencies: Object.freeze([]),
    description: "Independent information station rendering Core-registered status providers."
  });

  // runtime/features/information-station/entry.js
  var definition = Object.freeze({
    id: "information-station",
    name: "\u4FE1\u606F\u7AD9",
    version: "1.0.33",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: [
      "service:host",
      "service:ui-info",
      "service:ui-navigation",
      "service:ui-router",
      "service:native-navigation",
      "service:ui-surface",
      "service:resource-catalog",
      "service:quick-ui",
      "settings:read",
      "settings:write"
    ],
    init: createInformationStationModule
  });
  return __toCommonJS(entry_exports);
})();
