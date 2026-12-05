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
    function render() {
      const visible = uiNavigation.getMode() === "info";
      const snapshot = uiInfo.snapshot();
      station.hidden = !visible || snapshot.length === 0;
      if (station.hidden) return;
      const existing = new Map([...rows.children].map((node) => [node.dataset.infoId, node]));
      for (const item of snapshot) {
        let row = existing.get(item.id);
        if (!row) {
          row = doc.createElement("div");
          row.className = "tle-v3-info-row";
          row.dataset.infoId = item.id;
          const copy = doc.createElement("div");
          copy.className = "tle-v3-info-copy";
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
            jump.addEventListener("click", () => {
              try {
                uiInfo.activate(item.id, { source: "information-station" });
              } catch (error) {
                context.reportError(error, { action: "information.activate", item: item.id });
              }
            });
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
    render();
    return () => {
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
    version: "1.0.0",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: ["service:host", "service:ui-info", "service:ui-navigation", "service:ui-surface"],
    init: createInformationStationModule
  });
  return __toCommonJS(entry_exports);
})();
