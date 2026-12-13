var TLEPackages;
(TLEPackages ||= {}).presetCompanion = (() => {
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

  // runtime/features/preset-companion/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/preset-companion/index.js
  var PAGE_ID = "preset.companion";
  function createPresetCompanionModule(context) {
    const signal = context.signal;
    const services = context.services;
    const resourceCatalog = services.get("resource-catalog");
    const registry = services.get("session-pages");
    const quickUI = services.get("quick-ui");
    if (!signal || signal.aborted || !resourceCatalog?.list || !resourceCatalog?.getPresetBinding || !resourceCatalog?.setPresetBinding || !resourceCatalog?.activatePresetBindings || !registry?.register || !quickUI?.node || !quickUI?.button) {
      throw new Error("Preset Companion requires Core API v3 preset-binding services.");
    }
    let unregisterPage = null;
    let deactivateBindings = null;
    let pageState = null;
    let renderSequence = 0;
    let destroyed = false;
    function setStatus(state, message) {
      if (pageState !== state || signal.aborted) return;
      state.status.textContent = String(message || "");
    }
    function makeTextButton(label, action) {
      const button = quickUI.button(label, action, "menu_button");
      button.classList.remove("menu_button_icon");
      return button;
    }
    async function render(state) {
      if (!state || pageState !== state || signal.aborted || destroyed) return;
      const sequence = ++renderSequence;
      state.refresh.disabled = true;
      setStatus(state, "\u6B63\u5728\u8BFB\u53D6\u9884\u8BBE\u548C\u63A8\u7406\u683C\u5F0F\u2026");
      try {
        const presets = await resourceCatalog.list("preset", { mount: true });
        const formats = await resourceCatalog.list("reasoning", { mount: true });
        if (sequence !== renderSequence || pageState !== state || signal.aborted) return;
        state.list.replaceChildren();
        if (!presets.length) {
          setStatus(state, "\u5F53\u524D\u65E0\u6CD5\u8BFB\u53D6\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u3002\u8BF7\u6253\u5F00\u9152\u9986\u9884\u8BBE\u8BBE\u7F6E\u540E\u5237\u65B0\u3002");
          return;
        }
        const usableFormats = formats.filter((item) => !item.disabled);
        for (const preset of presets) {
          const row = quickUI.node("div", "tle-preset-companion-row");
          row.style.display = "flex";
          row.style.flexWrap = "wrap";
          row.style.alignItems = "center";
          row.style.gap = "8px";
          row.style.padding = "7px 0";
          row.style.borderBottom = "1px solid var(--SmartThemeBorderColor, currentColor)";
          const name = quickUI.node("span", "tle-preset-companion-name", preset.label || preset.identity || "\u672A\u547D\u540D\u9884\u8BBE");
          name.style.flex = "1 1 140px";
          name.style.minWidth = "0";
          name.style.overflowWrap = "anywhere";
          const select = quickUI.node("select", "text_pole");
          select.style.flex = "1 1 180px";
          select.style.minWidth = "0";
          select.setAttribute("aria-label", "\u9884\u8BBE\u300C" + String(preset.label || preset.identity || "") + "\u300D\u7684\u63A8\u7406\u683C\u5F0F\u7ED1\u5B9A");
          const unbound = quickUI.node("option", "", "\u4E0D\u7ED1\u5B9A\uFF08\u7531\u89D2\u8272\u65B9\u6848\u51B3\u5B9A\uFF09");
          unbound.value = "";
          select.appendChild(unbound);
          const binding = resourceCatalog.getPresetBinding(preset);
          for (const format of usableFormats) {
            const option = quickUI.node("option", "", format.label || format.value);
            option.value = String(format.value);
            select.appendChild(option);
          }
          if (binding && !usableFormats.some((item) => String(item.value) === String(binding.value))) {
            const stale = quickUI.node("option", "", "\u539F\u7ED1\u5B9A\u683C\u5F0F\u4E0D\u53EF\u7528\uFF08\u53EF\u89E3\u9664\u7ED1\u5B9A\uFF09");
            stale.value = String(binding.value);
            stale.disabled = true;
            select.appendChild(stale);
          }
          select.value = binding?.value == null ? "" : String(binding.value);
          select.disabled = Boolean(preset.disabled);
          select.addEventListener("change", async () => {
            const selected = usableFormats.find((item) => String(item.value) === String(select.value)) || null;
            const previousValue = binding?.value == null ? "" : String(binding.value);
            select.disabled = true;
            try {
              const result = await resourceCatalog.setPresetBinding(preset, selected);
              if (pageState === state && !signal.aborted) {
                state.status.textContent = result.changed ? "\u5DF2\u4FDD\u5B58\u300C" + String(preset.label || preset.identity || "\u5F53\u524D\u9884\u8BBE") + "\u300D\u7684\u63A8\u7406\u683C\u5F0F\u7ED1\u5B9A\u3002" : "\u7ED1\u5B9A\u6CA1\u6709\u53D8\u5316\uFF0C\u65E0\u9700\u5199\u5165\u3002";
              }
            } catch (error) {
              select.value = previousValue;
              setStatus(state, "\u4FDD\u5B58\u5931\u8D25\uFF1A" + (error?.message || String(error)));
            } finally {
              if (pageState === state && !signal.aborted) select.disabled = Boolean(preset.disabled);
            }
          }, { signal });
          row.append(name, select);
          state.list.appendChild(row);
        }
        setStatus(state, "\u5DF2\u8BFB\u53D6 " + presets.length + " \u4E2A\u9884\u8BBE\u3001" + usableFormats.length + " \u4E2A\u53EF\u7528\u63A8\u7406\u683C\u5F0F\u3002");
      } catch (error) {
        setStatus(state, "\u8BFB\u53D6\u5931\u8D25\uFF1A" + (error?.message || String(error)));
      } finally {
        if (pageState === state && sequence === renderSequence && !signal.aborted) {
          state.refresh.disabled = false;
        }
      }
    }
    function mountPage(container) {
      const root = quickUI.node("div", "tle-preset-companion");
      const description = quickUI.node(
        "p",
        "notes",
        "\u4E3A\u6BCF\u4E2A\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u72EC\u7ACB\u7ED1\u5B9A\u63A8\u7406\u683C\u5F0F\u3002\u624B\u52A8\u5207\u6362\u9884\u8BBE\u65F6\u751F\u6548\uFF1B\u901A\u8FC7\u914D\u5957\u4FA0\u5E94\u7528\u89D2\u8272\u65B9\u6848\u65F6\uFF0C\u7531\u7EDF\u4E00\u4E8B\u52A1\u4EF2\u88C1\uFF0C\u4E0D\u4F1A\u91CD\u590D\u5207\u6362\u3002"
      );
      const toolbar = quickUI.node("div", "flex-container alignItemsCenter");
      const status = quickUI.node("p", "notes", "\u7B49\u5F85\u8BFB\u53D6\u2026");
      const list = quickUI.node("div", "tle-preset-companion-list");
      const state = { root, status, list, refresh: null };
      const refresh = makeTextButton("\u5237\u65B0\u9884\u8BBE\u4E0E\u683C\u5F0F", () => void render(state));
      state.refresh = refresh;
      toolbar.appendChild(refresh);
      root.append(description, toolbar, status, list);
      container.replaceChildren(root);
      pageState = state;
      void render(state);
      return () => {
        if (pageState === state) {
          pageState = null;
          renderSequence++;
        }
        root.remove();
      };
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      renderSequence++;
      try {
        deactivateBindings?.();
      } catch {
      }
      deactivateBindings = null;
      try {
        unregisterPage?.();
      } catch {
      }
      unregisterPage = null;
      pageState?.root?.remove();
      pageState = null;
      return true;
    }
    try {
      deactivateBindings = resourceCatalog.activatePresetBindings();
      unregisterPage = registry.register({
        id: PAGE_ID,
        label: "\u9884\u8BBE\u914D\u5957",
        order: 34,
        mount: mountPage,
        onActivate() {
          if (pageState) void render(pageState);
        }
      });
    } catch (error) {
      destroy();
      throw error;
    }
    signal.addEventListener("abort", destroy, { once: true });
    return destroy;
  }

  // runtime/features/preset-companion/entry.js
  var definition = Object.freeze({
    id: "preset.companion",
    name: "\u9884\u8BBE\u914D\u5957",
    version: "1.0.0",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: [
      "service:session-pages",
      "service:resource-catalog",
      "service:quick-ui"
    ],
    init: createPresetCompanionModule
  });
  return __toCommonJS(entry_exports);
})();
