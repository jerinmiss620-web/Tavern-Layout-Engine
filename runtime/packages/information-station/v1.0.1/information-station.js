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
  var STYLE_ID = "tle-v3-information-station-style";
  var STYLE = `
.tle-v3-sidebar-info {
  display: grid;
  flex: 0 1 auto;
  align-content: start;
  gap: 3px;
  width: 100%;
  min-width: 0;
  max-height: min(38dvh, 320px);
  margin: 4px 0 0;
  padding: 5px 2px 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-top: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
  box-sizing: border-box;
}
.tle-v3-sidebar-info[hidden] { display: none !important; }
.tle-v3-info-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 22px;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 4px 1px;
}
.tle-v3-info-copy {
  display: grid;
  grid-template-columns: minmax(0, .7fr) minmax(0, 1fr);
  align-items: baseline;
  gap: 5px;
  min-width: 0;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: start;
  font: inherit;
}
.tle-v3-info-title {
  min-width: 0;
  overflow: hidden;
  font-size: .78em;
  line-height: 1.25;
  opacity: .58;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tle-v3-info-value {
  min-width: 0;
  overflow: hidden;
  font-size: .9em;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tle-v3-info-jump {
  display: grid;
  place-items: center;
  width: 22px;
  min-width: 22px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  color: inherit;
  background: transparent;
  opacity: .55;
}
.tle-v3-info-jump:hover,
.tle-v3-info-jump:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  opacity: 1;
  outline: none;
}
`;
  function createInformationStationModule(context) {
    const host = context.services.get("host");
    const uiInfo = context.services.get("ui-info");
    const uiNavigation = context.services.get("ui-navigation");
    const uiRouter = context.services.get("ui-router");
    const nativeNavigation = context.services.get("native-navigation");
    const surfaces = context.services.get("ui-surface");
    const doc = host.hostDocument;
    const holder = doc?.getElementById("top-settings-holder");
    if (!holder) throw new Error("\u4FE1\u606F\u7AD9\u521D\u59CB\u5316\u5931\u8D25\uFF1A\u672A\u627E\u5230\u539F\u751F #top-settings-holder\u3002");
    if (doc.getElementById(STYLE_ID)) throw new Error("\u68C0\u6D4B\u5230\u91CD\u590D\u7684 TLE v3 Information Station \u6837\u5F0F\u3002");
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    (doc.head || doc.documentElement).appendChild(style);
    const station = doc.createElement("section");
    station.className = "tle-v3-sidebar-info";
    station.setAttribute("aria-label", "\u4FA7\u680F\u4FE1\u606F\u7AD9");
    station.hidden = true;
    station.dataset.tleOwner = "information-station";
    const rows = doc.createElement("div");
    rows.className = "tle-v3-info-list";
    station.appendChild(rows);
    const customNavigation = holder.querySelector(":scope > .tle-v3-nav-items");
    if (customNavigation?.nextSibling) holder.insertBefore(station, customNavigation.nextSibling);
    else holder.appendChild(station);
    const unregisterSurface = surfaces.register("information-station", station);
    const unregisterProviders = [];
    function selectedLabel(selectorList) {
      for (const selector of selectorList) {
        const nodes = [...doc.querySelectorAll(selector)];
        if (!nodes.length) continue;
        const ranked = nodes.map((node, index) => {
          const value = node.tagName === "SELECT" ? String(node.selectedOptions?.[0]?.textContent || node.selectedOptions?.[0]?.label || node.value || "").trim() : String(node.value || node.textContent || node.getAttribute("aria-label") || "").trim();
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
    let tavernContextSnapshot = null;
    let tavernContextRead = false;
    function getTavernContext() {
      if (tavernContextRead) return tavernContextSnapshot;
      tavernContextRead = true;
      try {
        tavernContextSnapshot = host.getNavigationContext();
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
    function readApi() {
      const profile = selectedLabel(["#rm_api_block #connection_profiles", "#connection_profiles"]);
      const source = selectedLabel(["#rm_api_block #chat_completion_source", "#chat_completion_source"]);
      const apiPanel = doc.querySelector("#rm_api_block");
      let model = "";
      if (apiPanel) {
        const candidates = [...apiPanel.querySelectorAll("select")].filter((select) => {
          if (select.id === "connection_profiles" || select.id === "chat_completion_source" || select.disabled) return false;
          const id = String(select.id || "").toLowerCase();
          const label = select.labels?.[0]?.textContent || select.getAttribute("aria-label") || "";
          if (!/model/i.test(id) && !/model|模型/i.test(label)) return false;
          for (let node = select; node && node !== apiPanel; node = node.parentElement) {
            if (node.hidden) return false;
            try {
              if (host.hostWindow.getComputedStyle?.(node)?.display === "none") return false;
            } catch {
            }
          }
          return true;
        });
        const active = candidates.find((select) => {
          try {
            return Boolean(select.getClientRects().length && select.getBoundingClientRect().width > 0);
          } catch {
            return false;
          }
        }) || candidates[0];
        model = String(active?.selectedOptions?.[0]?.textContent || "").trim();
      }
      return [profile || "\u672A\u8BFB\u53D6\u5230\u8FDE\u63A5\u914D\u7F6E", model || source || "\u672A\u8BFB\u53D6\u5230\u6A21\u578B"].join(" \xB7 ");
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
        const group = context2.groups?.find((item) => String(item.id) === String(context2.groupId));
        return group?.name ? "\u7FA4\u7EC4\uFF1A" + group.name : "\u5F53\u524D\u7FA4\u804A";
      }
      const character = context2.characters?.[Number(context2.characterId)];
      return String(character?.name || "\u672A\u9009\u62E9\u89D2\u8272");
    }
    function readCharacterWorldBook() {
      const context2 = getTavernContext();
      if (!context2) return "\u672A\u8BFB\u53D6";
      if (context2.groupId != null) return "\u7FA4\u804A\u4E0D\u9002\u7528";
      const character = context2.characters?.[Number(context2.characterId)];
      const world = String(character?.data?.extensions?.world || "").trim();
      return world || "\u672A\u7ED1\u5B9A";
    }
    function readPersona() {
      const context2 = getTavernContext();
      return String(context2?.name1 || doc.querySelector("#your_name")?.value || doc.querySelector("#your_name")?.textContent || "User").trim();
    }
    function registerProvider(id, label, order, panelId, read) {
      const routeId = "information." + id;
      const unregisterRoute = uiRouter.register(routeId, () => {
        if (panelId === "characterWorldBook") return nativeNavigation.openCharacterWorldBook();
        return nativeNavigation.openPanel(panelId);
      });
      try {
        const unregisterInfo = uiInfo.register({ id, label, order, routeId, read });
        unregisterProviders.push(() => {
          unregisterInfo();
          unregisterRoute();
        });
      } catch (error) {
        unregisterRoute();
        throw error;
      }
    }
    registerProvider("preset", "\u5F53\u524D\u9884\u8BBE", 10, "preset", readPreset);
    registerProvider("api", "API \u8FDE\u63A5\u4E0E\u6A21\u578B", 20, "api", readApi);
    registerProvider("reasoning", "\u5F53\u524D\u63A8\u7406\u683C\u5F0F", 30, "reasoning", readReasoning);
    registerProvider("world-info", "\u5168\u5C40\u4E16\u754C\u4E66", 40, "worldInfo", readWorldInfo);
    registerProvider("theme", "\u5F53\u524D UI \u4E3B\u9898", 50, "theme", readTheme);
    registerProvider("character", "\u5F53\u524D\u89D2\u8272", 60, "character", readCharacter);
    registerProvider("character-world-book", "\u5F53\u524D\u89D2\u8272\u4E16\u754C\u4E66", 70, "characterWorldBook", readCharacterWorldBook);
    registerProvider("persona", "\u5F53\u524D User \u8EAB\u4EFD", 80, "persona", readPersona);
    function activateInfo(id) {
      const state = surfaces.getState();
      if (station.hidden || station.hasAttribute("inert") || state.ownerId && state.ownerId !== "information-station") return false;
      try {
        return uiInfo.activate(id, { source: "information-station" });
      } catch (error) {
        context.reportError(error, { action: "information.activate", item: id });
        return false;
      }
    }
    function render() {
      tavernContextSnapshot = null;
      tavernContextRead = false;
      const ownerId = surfaces.getState().ownerId;
      const visible = uiNavigation.getMode() === "info" && (!ownerId || ownerId === "information-station");
      if (!visible) {
        station.hidden = true;
        return;
      }
      const snapshot = uiInfo.snapshot();
      station.hidden = snapshot.length === 0;
      if (station.hidden) return;
      const existing = new Map([...rows.children].map((node) => [node.dataset.infoId, node]));
      for (const item of snapshot) {
        let row = existing.get(item.id);
        if (!row) {
          row = doc.createElement("div");
          row.className = "tle-v3-info-row";
          row.dataset.infoId = item.id;
          const copy = doc.createElement("button");
          copy.type = "button";
          copy.className = "tle-v3-info-copy";
          copy.addEventListener("click", () => activateInfo(item.id));
          const title = doc.createElement("span");
          title.className = "tle-v3-info-title";
          const value = doc.createElement("span");
          value.className = "tle-v3-info-value";
          copy.append(title, value);
          row.appendChild(copy);
          if (item.routeId) {
            const jump = doc.createElement("button");
            jump.type = "button";
            jump.className = "tle-v3-info-jump fa-solid fa-chevron-right";
            jump.setAttribute("aria-label", "\u6253\u5F00" + item.label);
            jump.addEventListener("click", () => activateInfo(item.id));
            row.appendChild(jump);
          }
          rows.appendChild(row);
        }
        row.querySelector(".tle-v3-info-title").textContent = item.label;
        row.querySelector(".tle-v3-info-value").textContent = item.error ? "\u6682\u4E0D\u53EF\u7528" : item.value || "\u2014";
        existing.delete(item.id);
      }
      for (const stale of existing.values()) stale.remove();
    }
    const unsubscribeInfo = uiInfo.subscribe(render);
    const unsubscribeNavigation = uiNavigation.subscribe(render);
    const onChange = () => render();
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
        if (!target || station.contains(target) || target.closest?.(".tle-v3-sidebar-info") || target.closest?.("#chat, #chat-container, #chat-messages, .mes")) return false;
        if (target.closest?.("#top-settings-holder, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement")) return true;
        return [...record.addedNodes || []].some((node) => {
          if (node.nodeType !== 1) return false;
          return node.matches?.(".drawer, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement") || Boolean(node.querySelector?.("#rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement"));
        });
      });
      if (relevant) render();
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
    return () => {
      observer?.disconnect();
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
      unsubscribeNavigation();
      unsubscribeInfo();
      unregisterSurface();
      station.remove();
      style.remove();
    };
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
    version: "1.0.1",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: ["service:host", "service:ui-info", "service:ui-navigation", "service:ui-router", "service:native-navigation", "service:ui-surface"],
    init: createInformationStationModule
  });
  return __toCommonJS(entry_exports);
})();
