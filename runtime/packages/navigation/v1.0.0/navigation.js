var TLEPackages;
(TLEPackages ||= {}).navigation = (() => {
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

  // runtime/features/navigation/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/navigation/index.js
  var STYLE_ID = "tle-v3-navigation-style";
  var MODE_SET = /* @__PURE__ */ new Set(["icons", "labels", "info"]);
  var STYLE = `
body[data-tle-v3-nav] {
  --tle-v3-rail-width: min(var(--layout-nav-width, 68px), calc(100vw - 16px));
  --tle-v3-item-size: 44px;
}
body[data-tle-v3-nav] :is(#top-bar, #top-settings-holder) {
  position: fixed !important;
  inset: 0 auto auto 0 !important;
  width: var(--tle-v3-rail-width) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: 100dvh !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  transform: none !important;
  translate: none !important;
}
body[data-tle-v3-nav] #top-bar {
  display: block !important;
  z-index: 3005 !important;
  pointer-events: none !important;
}
body[data-tle-v3-nav] #top-settings-holder {
  z-index: 3005 !important;
  display: flex !important;
  flex-flow: column nowrap !important;
  align-items: stretch !important;
  justify-content: flex-start !important;
  gap: 3px !important;
  padding: calc(env(safe-area-inset-top, 0px) + 4px) 6px max(6px, env(safe-area-inset-bottom, 0px)) !important;
  overflow: visible !important;
  border-radius: 0 !important;
}
body[data-tle-v3-nav] #top-settings-holder > .drawer {
  position: static !important;
  display: flex !important;
  flex: 0 0 var(--tle-v3-item-size) !important;
  flex-flow: row nowrap !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  width: 100% !important;
  min-width: 0 !important;
  height: var(--tle-v3-item-size) !important;
  min-height: 0 !important;
  margin: 0 !important;
  overflow: visible !important;
  box-sizing: border-box !important;
}
body[data-tle-v3-nav] #top-settings-holder > .drawer > .drawer-toggle {
  display: grid !important;
  flex: 0 0 var(--tle-v3-item-size) !important;
  place-items: center !important;
  width: var(--tle-v3-item-size) !important;
  min-width: var(--tle-v3-item-size) !important;
  height: var(--tle-v3-item-size) !important;
  margin: 0 !important;
}
body[data-tle-v3-nav] #top-settings-holder > .drawer > .drawer-content.openDrawer {
  position: fixed !important;
  inset: 0 auto auto var(--tle-v3-rail-width) !important;
  width: min(var(--sheldWidth, 70vw), calc(100vw - var(--tle-v3-rail-width) - 12px)) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: 100dvh !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  overflow: auto !important;
  box-sizing: border-box !important;
  z-index: 3010 !important;
}
.tle-v3-drawer-label { display: none; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
body[data-tle-v3-nav="labels"] .tle-v3-drawer-label,
body[data-tle-v3-nav="info"] .tle-v3-drawer-label { display: block; flex: 1 1 auto; }
body[data-tle-v3-nav="labels"] #top-settings-holder > .drawer,
body[data-tle-v3-nav="info"] #top-settings-holder > .drawer { justify-content: flex-start !important; }
.tle-v3-nav-items { display: grid; flex: 0 0 auto; gap: 3px; min-width: 0; margin-top: 4px; }
.tle-v3-nav-item {
  display: flex !important;
  flex: 0 0 var(--tle-v3-item-size) !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 7px !important;
  width: 100% !important;
  min-width: 0 !important;
  height: var(--tle-v3-item-size) !important;
  min-height: var(--tle-v3-item-size) !important;
  margin: 0 !important;
  padding: 0 7px !important;
  overflow: hidden !important;
  color: var(--SmartThemeBodyColor, inherit) !important;
  background: transparent !important;
  border: 0 !important;
  border-radius: 9px !important;
  box-shadow: none !important;
  cursor: pointer;
}
.tle-v3-nav-item > i { display: grid; flex: 0 0 28px; place-items: center; width: 28px; font-size: 17px; }
.tle-v3-nav-label { display: none; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
body[data-tle-v3-nav="labels"] .tle-v3-nav-item,
body[data-tle-v3-nav="info"] .tle-v3-nav-item { justify-content: flex-start !important; }
body[data-tle-v3-nav="labels"] .tle-v3-nav-label,
body[data-tle-v3-nav="info"] .tle-v3-nav-label { display: block; flex: 1 1 auto; }
.tle-v3-nav-item:hover,
.tle-v3-nav-item:focus-visible,
.tle-v3-nav-item[aria-current="page"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit)) !important;
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent) !important;
  outline: none;
}
`;
  function drawerLabel(drawer, index) {
    const panel = drawer.querySelector(":scope > .drawer-content");
    const toggle = drawer.querySelector(":scope > .drawer-toggle");
    const known = {
      WorldInfo: "\u4E16\u754C/\u77E5\u8BC6\u4E66",
      "user-settings-block": "\u7528\u6237\u8BBE\u7F6E",
      extensions_settings: "\u6269\u5C55",
      API: "API \u914D\u7F6E"
    };
    if (known[panel?.id]) return known[panel.id];
    const title = [toggle, toggle?.querySelector(".drawer-icon"), drawer, panel].flatMap((node) => [node?.getAttribute("aria-label"), node?.getAttribute("title")]).find((value) => value?.trim());
    return title?.trim() || "\u5BFC\u822A " + (index + 1);
  }
  function createNavigationModule(context) {
    const host = context.services.get("host");
    const uiNavigation = context.services.get("ui-navigation");
    const surfaces = context.services.get("ui-surface");
    const doc = host.hostDocument;
    const win = host.hostWindow;
    const body = doc?.body;
    const topBar = doc?.getElementById("top-bar");
    const holder = doc?.getElementById("top-settings-holder");
    if (!body || !topBar || !holder) {
      throw new Error("\u5BFC\u822A\u521D\u59CB\u5316\u5931\u8D25\uFF1A\u672A\u627E\u5230\u9152\u9986\u539F\u751F #top-bar / #top-settings-holder\u3002");
    }
    if (doc.getElementById(STYLE_ID)) throw new Error("\u68C0\u6D4B\u5230\u91CD\u590D\u7684 TLE v3 Navigation \u6837\u5F0F\u3002");
    const previousMode = body.getAttribute("data-tle-v3-nav");
    const previousWidth = body.style.getPropertyValue("--tle-v3-rail-width");
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    (doc.head || doc.documentElement).appendChild(style);
    const customItems = doc.createElement("div");
    customItems.className = "tle-v3-nav-items";
    customItems.dataset.tleOwner = "navigation";
    holder.appendChild(customItems);
    function applyMode(mode) {
      const next = MODE_SET.has(mode) ? mode : "icons";
      body.dataset.tleV3Nav = next;
      return next;
    }
    const storedMode = context.settings.get("mode", null);
    const legacyDesktopLabels = context.settings.get("desktopLabels", false);
    const initialMode = MODE_SET.has(storedMode) ? storedMode : legacyDesktopLabels === true || legacyDesktopLabels === "true" ? "labels" : "icons";
    uiNavigation.setMode(initialMode);
    applyMode(uiNavigation.getMode());
    function syncNativeLabels() {
      const drawers = [...holder.querySelectorAll(":scope > .drawer")];
      for (const [index, drawer] of drawers.entries()) {
        const toggle = drawer.querySelector(":scope > .drawer-toggle");
        if (!toggle) continue;
        let label = drawer.querySelector(":scope > .tle-v3-drawer-label");
        if (!label) {
          label = doc.createElement("span");
          label.className = "tle-v3-drawer-label";
          label.setAttribute("role", "button");
          label.tabIndex = 0;
          drawer.appendChild(label);
        }
        const value = drawerLabel(drawer, index);
        if (label.textContent !== value) label.textContent = value;
      }
    }
    function renderItems() {
      const items = uiNavigation.list();
      const existing = new Map([...customItems.children].map((node) => [node.dataset.navId, node]));
      for (const item of items) {
        let button = existing.get(item.id);
        if (!button) {
          button = doc.createElement("button");
          button.type = "button";
          button.className = "tle-v3-nav-item";
          button.dataset.navId = item.id;
          button.setAttribute("aria-label", item.label);
          const icon = doc.createElement("i");
          icon.className = item.icon;
          icon.setAttribute("aria-hidden", "true");
          const label = doc.createElement("span");
          label.className = "tle-v3-nav-label";
          button.append(icon, label);
          button.addEventListener("click", () => {
            try {
              uiNavigation.activate(item.id, { source: "navigation" });
            } catch (error) {
              context.reportError(error, { action: "navigation.activate", item: item.id });
            }
          });
          customItems.appendChild(button);
        }
        button.querySelector(".tle-v3-nav-label").textContent = item.label;
        button.setAttribute("aria-label", item.label);
        customItems.appendChild(button);
        existing.delete(item.id);
      }
      for (const stale of existing.values()) stale.remove();
    }
    const unsubscribeItems = uiNavigation.subscribe((change) => {
      if (change.type === "mode") {
        applyMode(change.mode);
        context.settings.set("mode", change.mode);
      }
      renderItems();
    });
    const unregisterNavigationSurface = surfaces.register("navigation", holder);
    const unregisterTopBarSurface = surfaces.register("top-bar", topBar);
    let syncFrame = 0;
    function queueSync() {
      if (syncFrame || context.signal.aborted) return;
      syncFrame = win.requestAnimationFrame(() => {
        syncFrame = 0;
        if (context.signal.aborted) return;
        syncNativeLabels();
        renderItems();
      });
    }
    const observer = new win.MutationObserver((records) => {
      if (records.some((record) => {
        const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        return target !== customItems && !target?.closest?.(".tle-v3-nav-items");
      })) queueSync();
    });
    observer.observe(holder, { childList: true, subtree: true });
    holder.addEventListener("click", (event) => {
      const label = event.target.closest?.(".tle-v3-drawer-label");
      if (!label || !holder.contains(label)) return;
      event.preventDefault();
      label.parentElement?.querySelector(":scope > .drawer-toggle")?.click();
    }, { signal: context.signal });
    holder.addEventListener("keydown", (event) => {
      const label = event.target.closest?.(".tle-v3-drawer-label");
      if (!label || !holder.contains(label) || !["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) label.parentElement?.querySelector(":scope > .drawer-toggle")?.click();
    }, { signal: context.signal });
    syncNativeLabels();
    renderItems();
    return () => {
      observer.disconnect();
      if (syncFrame) win.cancelAnimationFrame(syncFrame);
      unsubscribeItems();
      unregisterTopBarSurface();
      unregisterNavigationSurface();
      customItems.remove();
      holder.querySelectorAll(":scope > .drawer > .tle-v3-drawer-label").forEach((node) => node.remove());
      style.remove();
      if (previousMode === null) body.removeAttribute("data-tle-v3-nav");
      else body.setAttribute("data-tle-v3-nav", previousMode);
      if (previousWidth) body.style.setProperty("--tle-v3-rail-width", previousWidth);
      else body.style.removeProperty("--tle-v3-rail-width");
    };
  }
  var NAVIGATION_PACKAGE = Object.freeze({
    id: "navigation",
    apiVersion: 3,
    dependencies: Object.freeze([]),
    description: "Native left navigation shell with Core-owned route contributions."
  });

  // runtime/features/navigation/entry.js
  var definition = Object.freeze({
    id: "navigation",
    name: "\u4FA7\u8FB9\u5BFC\u822A",
    version: "1.0.0",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: ["service:host", "service:ui-navigation", "service:ui-surface", "settings:read", "settings:write"],
    init: createNavigationModule
  });
  return __toCommonJS(entry_exports);
})();
