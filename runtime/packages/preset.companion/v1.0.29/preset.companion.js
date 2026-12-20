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

  // runtime/features/preset-companion/prompt-entries.js
  function promptOrder(manager) {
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
  function promptCanToggle(manager, prompt) {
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
  function snapshot(manager, order, prompts) {
    const definitions = /* @__PURE__ */ new Map();
    for (const item of prompts) {
      if (item?.identifier != null) definitions.set(String(item.identifier), item);
    }
    const states = /* @__PURE__ */ Object.create(null);
    const lockedIds = /* @__PURE__ */ new Set();
    for (const entry of order) {
      if (entry?.identifier == null) continue;
      const id = String(entry.identifier);
      const prompt = definitions.get(id);
      if (!prompt) continue;
      if (promptCanToggle(manager, prompt)) states[id] = Boolean(entry.enabled);
      else lockedIds.add(id);
    }
    if (!Object.keys(states).length) throw new Error("\u5F53\u524D\u9884\u8BBE\u6CA1\u6709\u53EF\u8BB0\u5F55\u7684\u53EF\u5207\u6362\u6761\u76EE\u3002");
    return { states, lockedIds };
  }
  function inheritancePreview({ states: current, lockedIds }, source) {
    const states = { ...current };
    let matched = 0, missing = 0, locked = 0, added = 0;
    for (const [id, enabled] of Object.entries(source.states)) {
      if (Object.hasOwn(current, id)) {
        states[id] = enabled;
        matched++;
      } else if (lockedIds.has(id)) locked++;
      else missing++;
    }
    for (const id of Object.keys(current)) if (!Object.hasOwn(source.states, id)) added++;
    return { states, matched, missing, locked, added };
  }
  function createPromptEntryReader({ loadModule, selectedName, assertActive }) {
    let pending = null;
    async function resolve(expectedName, mismatch, capture) {
      assertActive();
      if (!pending) {
        pending = loadModule().catch((error) => {
          pending = null;
          throw error;
        });
      }
      const module = await pending;
      await module?.getPresetApplicationPromise?.();
      assertActive();
      if (!expectedName || String(selectedName() || "").trim() !== expectedName) throw new Error(mismatch);
      const manager = module?.promptManager;
      const prompts = manager?.serviceSettings?.prompts;
      const order = promptOrder(manager);
      if (!Array.isArray(prompts) || !Array.isArray(order)) {
        throw new Error("\u539F\u751F\u5BF9\u8BDD\u8865\u5168\u6761\u76EE\u7BA1\u7406\u5668\u5C1A\u672A\u5C31\u7EEA\u3002\u8BF7\u5148\u52A0\u8F7D\u76EE\u6807\u9884\u8BBE\u540E\u91CD\u8BD5\u3002");
      }
      if (capture) return snapshot(manager, order, prompts);
    }
    return {
      check: (name) => resolve(name, "\u5F53\u524D\u539F\u751F\u6761\u76EE\u7BA1\u7406\u5668\u52A0\u8F7D\u7684\u9884\u8BBE\u4E0E\u9009\u4E2D\u7684\u9884\u8BBE\u4E0D\u4E00\u81F4\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002", false),
      read: (name, mismatch = "\u4FDD\u5B58\u671F\u95F4\u5F53\u524D\u9884\u8BBE\u53D1\u751F\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u540E\u518D\u4FDD\u5B58\u3002") => resolve(name, mismatch, true)
    };
  }

  // runtime/features/preset-companion/index.js
  var ENTRY_SELECTOR = "[data-tle-preset-scheme-entry], [data-tle-preset-reasoning-entry]";
  function createPresetCompanionModule(context) {
    const signal = context.signal;
    const services = context.services;
    const resourceCatalog = services.get("resource-catalog");
    const quickUI = services.get("quick-ui");
    if (!signal || signal.aborted || !resourceCatalog?.list || !resourceCatalog?.getPresetBinding || !resourceCatalog?.setPresetBinding || !resourceCatalog?.applyCurrentPresetBinding || !resourceCatalog?.activatePresetBindings || !resourceCatalog?.getPromptEntrySchemes || !resourceCatalog?.getPresetPromptEntryScheme || !resourceCatalog?.savePromptEntryScheme || !resourceCatalog?.savePresetConfiguration || !resourceCatalog?.renamePromptEntryScheme || !resourceCatalog?.deletePromptEntryScheme || !resourceCatalog?.setPresetPromptEntryScheme || !resourceCatalog?.applyPromptEntryScheme || !quickUI?.node || !quickUI?.button || !quickUI?.select || !quickUI?.importScript) {
      throw new Error("Preset Companion requires Core API v3 preset and prompt-entry scheme services.");
    }
    let entryButton = null;
    let deactivateBindings = null;
    let modalState = null;
    let renderSequence = 0;
    let destroyed = false;
    let utilsPromise = null;
    const activePopupClosers = /* @__PURE__ */ new Set();
    function assertActive() {
      if (destroyed || signal.aborted) throw new Error("\u9884\u8BBE\u65B9\u6848\u6A21\u5757\u5DF2\u505C\u7528\u3002");
    }
    function nativeContext() {
      const anchor = quickUI.select("settings_preset_openai") || quickUI.select("reasoning_select");
      const hostWindow = anchor?.ownerDocument?.defaultView;
      const getter = hostWindow?.SillyTavern?.getContext;
      if (typeof getter !== "function") {
        throw new Error("\u5F53\u524D\u9152\u9986\u6CA1\u6709\u63D0\u4F9B\u5DF2\u9A8C\u8BC1\u7684\u539F\u751F\u4E0A\u4E0B\u6587\uFF0C\u65E0\u6CD5\u6253\u5F00\u539F\u751F\u5F39\u7A97\u3002");
      }
      const native = getter.call(hostWindow.SillyTavern);
      if (!native?.Popup && typeof native?.callGenericPopup !== "function" || !native?.POPUP_TYPE || !native?.POPUP_RESULT || typeof native.getPresetManager !== "function") {
        throw new Error("\u5F53\u524D\u9152\u9986\u6CA1\u6709\u63D0\u4F9B\u5B8C\u6574\u7684\u539F\u751F\u5F39\u7A97\u6216\u63A8\u7406\u683C\u5F0F\u7BA1\u7406\u63A5\u53E3\u3002");
      }
      return native;
    }
    function openNativePopup(content, type, options = {}) {
      assertActive();
      const native = nativeContext();
      content.dataset.tleNativePopup = "";
      const popupType = native.POPUP_TYPE[type];
      if (popupType == null) throw new Error("\u9152\u9986\u539F\u751F\u5F39\u7A97\u7C7B\u578B\u4E0D\u53EF\u7528\uFF1A" + type);
      if (typeof native.Popup !== "function") {
        return {
          popup: null,
          promise: Promise.resolve(native.callGenericPopup(content, popupType, "", options)),
          affirmative: native.POPUP_RESULT.AFFIRMATIVE,
          close: () => false
        };
      }
      const popup = new native.Popup(content, popupType, "", options);
      let closed = false;
      const close = () => {
        if (closed) return false;
        closed = true;
        activePopupClosers.delete(close);
        try {
          void popup.completeCancelled?.();
        } catch {
        }
        return true;
      };
      activePopupClosers.add(close);
      signal.addEventListener("abort", close, { once: true });
      let shown;
      try {
        shown = popup.show();
      } catch (error) {
        close();
        signal.removeEventListener("abort", close);
        throw error;
      }
      const promise = Promise.resolve(shown).finally(() => {
        closed = true;
        activePopupClosers.delete(close);
        signal.removeEventListener("abort", close);
      });
      return {
        popup,
        promise,
        affirmative: native.POPUP_RESULT.AFFIRMATIVE,
        close
      };
    }
    function setStatus(state, message) {
      if (modalState !== state || signal.aborted) return;
      state.status.textContent = String(message || "");
    }
    function makeTextButton(label, action) {
      const button = quickUI.button(label, action, "menu_button");
      button.classList.remove("menu_button_icon");
      return button;
    }
    function makeIconButton(label, iconClass, action) {
      const button = quickUI.button("", action, "menu_button menu_button_icon");
      button.setAttribute("aria-label", label);
      button.title = label;
      const icon = quickUI.node("i", iconClass);
      icon.setAttribute("aria-hidden", "true");
      button.appendChild(icon);
      return button;
    }
    function normalizeName(value) {
      return String(value || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
    }
    async function getUtils() {
      if (!utilsPromise) utilsPromise = quickUI.importScript("/scripts/utils.js");
      return await utilsPromise;
    }
    const promptEntries = createPromptEntryReader({
      loadModule: () => quickUI.importScript("/scripts/openai.js"),
      selectedName: () => nativeContext().getPresetManager("openai")?.getSelectedPresetName?.() || quickUI.select("settings_preset_openai")?.selectedOptions?.[0]?.textContent,
      assertActive
    });
    function countStates(states) {
      const values = Object.values(states);
      return values.filter(Boolean).length + "/" + values.length;
    }
    function lastSchemeSnapshot(name, candidates = null) {
      const active = resourceCatalog.getLastPromptEntryScheme?.(name);
      const schemes = candidates ?? resourceCatalog.getPromptEntrySchemes(name);
      return {
        label: active?.name || "\u5C1A\u672A\u5E94\u7528",
        activeId: active?.id,
        entries: schemes.map((item) => ({
          key: item.id,
          label: item.name,
          detail: countStates(item.states),
          selected: item.id === active?.id,
          presetName: name
        }))
      };
    }
    async function applyAndVerify(id, name) {
      const result = await resourceCatalog.applyPromptEntryScheme(id, name);
      if (!result?.applied?.length) throw new Error("\u6CA1\u6709\u53EF\u5E94\u7528\u7684\u5339\u914D\u6761\u76EE\uFF0C\u65B9\u6848\u672A\u5E94\u7528\u3002");
      return result;
    }
    function promptSchemePresetName(preset) {
      return String(preset?.identity || preset?.label || preset?.value || "").trim();
    }
    async function promptSchemeNameDialog(state, title, initialValue = "", destinationSchemes = null) {
      const content = quickUI.node("div", "");
      content.style.textAlign = "left";
      const label = quickUI.node("p", "notes", title);
      const input = quickUI.node("input", "text_pole");
      input.type = "text";
      input.autocomplete = "off";
      input.value = String(initialValue || "");
      content.appendChild(label);
      let destination = null;
      if (Array.isArray(destinationSchemes)) {
        const choiceLabel = quickUI.node("label", "", "\u4FDD\u5B58\u65B9\u5F0F");
        destination = quickUI.node("select", "text_pole");
        destination.dataset.tlePromptEntrySaveDestination = "true";
        const newOption = quickUI.node("option", "", "\u65B0\u5EFA\u65B9\u6848");
        newOption.value = "";
        destination.appendChild(newOption);
        for (const scheme of destinationSchemes) {
          const option = quickUI.node("option", "", "\u66F4\u65B0\u5DF2\u6709\u65B9\u6848\uFF1A" + scheme.name);
          option.value = scheme.id;
          destination.appendChild(option);
        }
        destination.addEventListener("change", () => {
          const selected = destinationSchemes.find((scheme) => scheme.id === destination.value);
          input.value = selected?.name || String(initialValue || "");
        }, { signal });
        choiceLabel.appendChild(destination);
        content.appendChild(choiceLabel);
      }
      content.appendChild(input);
      const dialog = openNativePopup(content, "CONFIRM", {
        okButton: "\u4FDD\u5B58",
        cancelButton: "\u53D6\u6D88",
        wide: true,
        allowVerticalScrolling: true
      });
      state.childPopup = dialog;
      let result;
      try {
        result = await dialog.promise;
      } finally {
        if (state.childPopup === dialog) state.childPopup = null;
      }
      if (result !== dialog.affirmative || signal.aborted || modalState !== state) return null;
      const name = input.value.trim();
      if (!name) throw new Error("\u65B9\u6848\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\u3002");
      return destination ? { name, id: destination.value || null } : name;
    }
    async function saveCurrentPromptScheme(state, preset, existing = null) {
      const actualName = promptSchemePresetName(preset);
      await promptEntries.check(actualName);
      if (modalState !== state) return null;
      const name = await promptSchemeNameDialog(
        state,
        existing ? "\u5C06\u5F53\u524D\u6761\u76EE\u5F00\u5173\u8986\u76D6\u5230\u65B9\u6848\uFF1A" + existing.name : "\u4FDD\u5B58\u5F53\u524D\u9884\u8BBE\u7684\u6761\u76EE\u542F\u7528\u72B6\u6001\u4E3A\u65B0\u65B9\u6848\u3002",
        existing?.name || actualName + " \u6761\u76EE\u65B9\u6848"
      );
      if (!name) return false;
      const { states } = await promptEntries.read(actualName);
      if (modalState !== state || signal.aborted) return false;
      await resourceCatalog.savePromptEntryScheme({
        preset,
        name,
        states,
        id: existing?.id || null
      });
      return true;
    }
    async function saveCurrentPresetConfiguration(state, preset) {
      const actualName = promptSchemePresetName(preset);
      await promptEntries.check(actualName);
      if (modalState !== state) return null;
      const destination = await promptSchemeNameDialog(
        state,
        "\u540C\u65F6\u4FDD\u5B58\u5F53\u524D\u63A8\u7406\u683C\u5F0F\u4E0E\u5168\u90E8\u53EF\u5207\u6362\u6761\u76EE\u3002\u9009\u62E9\u5DF2\u6709\u65B9\u6848\u53EF\u539F\u4F4D\u66F4\u65B0\uFF0C\u65E0\u9700\u53E6\u5B58\u4E3A\u65B0\u65B9\u6848\u3002",
        actualName + " \u914D\u7F6E\u65B9\u6848",
        resourceCatalog.getPromptEntrySchemes(preset)
      );
      if (!destination) return null;
      const { name, id } = destination;
      const formats = await resourceCatalog.list("reasoning", { mount: true });
      const reasoningSelect = quickUI.select("reasoning_select");
      const selectedValue = String(reasoningSelect?.value || "");
      const reasoning = formats.find((item) => String(item.value) === selectedValue && item.disabled !== true);
      if (!reasoning) {
        throw new Error("\u65E0\u6CD5\u786E\u8BA4\u5F53\u524D\u5B9E\u9645\u5E94\u7528\u7684\u63A8\u7406\u683C\u5F0F\uFF0C\u8BF7\u5148\u5207\u6362\u5230\u6709\u6548\u683C\u5F0F\u540E\u91CD\u8BD5\u3002");
      }
      const { states } = await promptEntries.read(actualName);
      if (modalState !== state || signal.aborted) return null;
      if (String(quickUI.select("reasoning_select")?.value || "") !== selectedValue) {
        throw new Error("\u4FDD\u5B58\u671F\u95F4\u5F53\u524D\u9884\u8BBE\u6216\u63A8\u7406\u683C\u5F0F\u53D1\u751F\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u540E\u518D\u4FDD\u5B58\u3002");
      }
      return resourceCatalog.savePresetConfiguration({ preset, reasoning, name, states, id });
    }
    async function inheritPromptScheme(state, preset, sources) {
      const targetName = promptSchemePresetName(preset);
      const target = await promptEntries.read(targetName, "\u9884\u8BBE\u5DF2\u5207\u6362\uFF0C\u8BF7\u5237\u65B0\u3002");
      if (modalState !== state || signal.aborted) return false;
      const content = quickUI.node("div", "");
      const select = quickUI.node("select", "text_pole");
      select.dataset.tlePromptEntryInheritanceSource = "true";
      for (const item of sources) {
        const option = quickUI.node("option", "", item.presetName + " \xB7 " + item.name);
        option.value = item.id;
        select.appendChild(option);
      }
      const name = quickUI.node("input", "text_pole");
      name.type = "text";
      name.placeholder = "\u65B0\u65B9\u6848\u540D\u79F0";
      const preview = quickUI.node("p", "notes");
      preview.dataset.tlePromptEntryInheritancePreview = "true";
      const selection = () => sources.find((item) => item.id === select.value);
      let shown = null;
      const update = () => {
        const source2 = selection();
        if (!source2) return;
        shown = inheritancePreview(target, source2);
        name.value = source2.name;
        preview.textContent = "\u7CBE\u786E\u5339\u914D " + shown.matched + " \u9879\uFF1B\u7F3A\u5931 " + shown.missing + " \u9879\uFF1B\u9501\u5B9A " + shown.locked + " \u9879\uFF1B\u65B0\u589E " + shown.added + " \u9879\u4FDD\u7559\u5F53\u524D\u72B6\u6001\u3002" + (shown.matched ? "" : " \u6CA1\u6709\u5339\u914D\u6761\u76EE\uFF0C\u4E0D\u53EF\u7EE7\u627F\u3002");
      };
      select.addEventListener("change", update);
      content.append(
        quickUI.node("p", "notes", "\u4ECE\u53E6\u4E00\u9884\u8BBE\u590D\u5236\u6761\u76EE\u65B9\u6848\u5230\u300C" + targetName + "\u300D\u3002\u53EA\u6309\u6761\u76EE\u6807\u8BC6\u7EE7\u627F\uFF0C\u4FDD\u7559\u539F\u65B9\u6848\uFF0C\u4E0D\u5207\u6362\u4EFB\u4F55\u6761\u76EE\uFF0C\u4E5F\u4E0D\u4FEE\u6539\u9ED8\u8BA4\u7ED1\u5B9A\u3002"),
        quickUI.node("label", "", "\u6765\u6E90\u65B9\u6848"),
        select,
        quickUI.node("label", "", "\u65B0\u65B9\u6848\u540D\u79F0"),
        name,
        preview
      );
      update();
      const dialog = openNativePopup(content, "CONFIRM", { okButton: "\u521B\u5EFA\u65B0\u65B9\u6848", cancelButton: "\u53D6\u6D88", wide: true });
      state.childPopup = dialog;
      let result;
      try {
        result = await dialog.promise;
      } finally {
        select.removeEventListener("change", update);
        if (state.childPopup === dialog) state.childPopup = null;
      }
      if (result !== dialog.affirmative || modalState !== state || signal.aborted) return false;
      const source = selection();
      if (!source || !shown?.matched) throw new Error("\u6CA1\u6709\u7CBE\u786E\u5339\u914D\u7684\u6761\u76EE\uFF0C\u672A\u521B\u5EFA\u65B9\u6848\u3002");
      if (!name.value.trim()) throw new Error("\u65B9\u6848\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\u3002");
      const finalTarget = await promptEntries.read(targetName, "\u9884\u8BBE\u5DF2\u5207\u6362\uFF0C\u8BF7\u91CD\u65B0\u9884\u89C8\u3002");
      if (modalState !== state || signal.aborted) return false;
      const freshSource = resourceCatalog.getPromptEntrySchemes().find((item) => item.id === source.id);
      if (!freshSource || JSON.stringify(freshSource.states) !== JSON.stringify(source.states) || freshSource.presetName !== source.presetName) throw new Error("\u6765\u6E90\u65B9\u6848\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9884\u89C8\u3002");
      const final = inheritancePreview(finalTarget, freshSource);
      if (JSON.stringify(final) !== JSON.stringify(shown)) throw new Error("\u76EE\u6807\u6761\u76EE\u72B6\u6001\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9884\u89C8\u3002");
      await resourceCatalog.savePromptEntryScheme({ preset, name: name.value.trim(), states: final.states });
      return true;
    }
    async function renamePromptScheme(state, scheme) {
      const name = await promptSchemeNameDialog(state, "\u91CD\u547D\u540D\u6761\u76EE\u65B9\u6848\uFF1A" + scheme.name, scheme.name);
      if (!name) return false;
      await resourceCatalog.renamePromptEntryScheme(scheme.id, name);
      return true;
    }
    async function deletePromptScheme(state, scheme) {
      const content = quickUI.node("div", "");
      content.style.textAlign = "left";
      content.appendChild(quickUI.node(
        "p",
        "notes",
        "\u786E\u5B9A\u5220\u9664\u300C" + scheme.name + "\u300D\uFF1F\u5220\u9664\u540E\uFF0C\u5F15\u7528\u8BE5\u65B9\u6848\u7684\u9884\u8BBE\u9ED8\u8BA4\u7ED1\u5B9A\u4E5F\u4F1A\u89E3\u9664\u3002"
      ));
      const dialog = openNativePopup(content, "CONFIRM", {
        okButton: "\u5220\u9664",
        cancelButton: "\u53D6\u6D88",
        wide: true
      });
      state.childPopup = dialog;
      let result;
      try {
        result = await dialog.promise;
      } finally {
        if (state.childPopup === dialog) state.childPopup = null;
      }
      if (result !== dialog.affirmative || signal.aborted || modalState !== state) return false;
      await resourceCatalog.deletePromptEntryScheme(scheme.id);
      return true;
    }
    async function getFormatDefaults(sourceFormat) {
      assertActive();
      const native = nativeContext();
      const manager = native.getPresetManager("reasoning");
      const sourceName = String(sourceFormat?.label || sourceFormat?.value || "").trim();
      let source = null;
      if (sourceName && typeof manager?.getCompletionPresetByName === "function") {
        source = manager.getCompletionPresetByName(sourceName);
      }
      const fallback = native.powerUserSettings?.reasoning || {};
      const value = source && typeof source === "object" ? source : fallback;
      return {
        sourceName,
        prefix: String(value.prefix ?? ""),
        suffix: String(value.suffix ?? ""),
        separator: String(value.separator ?? "")
      };
    }
    async function createReasoningFormat(values) {
      assertActive();
      const native = nativeContext();
      const manager = native.getPresetManager("reasoning");
      const select = quickUI.select("reasoning_select");
      if (!manager || typeof manager.savePreset !== "function" || typeof manager.getPresetList !== "function" || !select) {
        throw new Error("\u9AD8\u7EA7\u683C\u5F0F\u5316\u7684\u539F\u751F\u63A8\u7406\u683C\u5F0F\u7BA1\u7406\u5668\u5C1A\u672A\u5C31\u7EEA\u3002\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
      }
      const utils = await getUtils();
      assertActive();
      if (typeof utils?.getSanitizedFilename !== "function") {
        throw new Error("\u9152\u9986\u539F\u751F\u6587\u4EF6\u540D\u6821\u9A8C\u63A5\u53E3\u4E0D\u53EF\u7528\u3002");
      }
      const name = String(await utils.getSanitizedFilename(String(values.name || "").trim()) || "").trim();
      if (!name) throw new Error("\u63A8\u7406\u683C\u5F0F\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\u3002");
      if (normalizeName(name) === "gui") throw new Error("GUI \u662F\u9152\u9986\u4FDD\u7559\u540D\u79F0\uFF0C\u8BF7\u6362\u4E00\u4E2A\u540D\u79F0\u3002");
      const currentList = manager.getPresetList("reasoning");
      const presets = currentList?.presets;
      const names = Array.isArray(currentList?.preset_names) ? currentList.preset_names : Array.isArray(presets) ? presets.map((item) => item?.name).filter(Boolean) : [];
      if (!Array.isArray(presets)) throw new Error("\u65E0\u6CD5\u8BFB\u53D6\u9152\u9986\u539F\u751F\u63A8\u7406\u683C\u5F0F\u5217\u8868\u3002");
      if (names.some((existing) => normalizeName(existing) === normalizeName(name))) {
        throw new Error("\u63A8\u7406\u683C\u5F0F\u300C" + name + "\u300D\u5DF2\u7ECF\u5B58\u5728\uFF0C\u8BF7\u4F7F\u7528\u5176\u4ED6\u540D\u79F0\u3002");
      }
      const template = {
        name,
        prefix: String(values.prefix ?? ""),
        suffix: String(values.suffix ?? ""),
        separator: String(values.separator ?? "")
      };
      await manager.savePreset(name, template, { skipUpdate: true });
      assertActive();
      const refreshed = manager.getPresetList("reasoning");
      if (!refreshed?.presets?.some((item) => normalizeName(item?.name) === normalizeName(name))) {
        refreshed.presets.push(template);
      }
      let option = [...select.options].find((item) => item.value === name || item.textContent.trim() === name);
      if (!option) {
        option = select.ownerDocument.createElement("option");
        option.value = name;
        option.textContent = name;
        select.appendChild(option);
      }
      return Object.freeze({
        selectId: "reasoning_select",
        value: name,
        label: name,
        selected: false,
        disabled: false,
        multiple: false
      });
    }
    function createField(label, fieldName, value, multiline = false, helpText = "") {
      const wrapper = quickUI.node("label", "");
      wrapper.dataset.tleReasoningEditorRow = fieldName;
      Object.assign(wrapper.style, {
        display: "grid",
        gridTemplateColumns: "4em minmax(0, 1fr)",
        alignItems: "center",
        columnGap: "0.5rem",
        rowGap: "0.15rem",
        width: "100%",
        minWidth: "0",
        textAlign: "left"
      });
      const caption = quickUI.node("span", "", label);
      caption.style.textAlign = "left";
      const input = quickUI.node(multiline ? "textarea" : "input", "text_pole");
      Object.assign(input.style, {
        width: "100%",
        minWidth: "0",
        maxWidth: "100%",
        boxSizing: "border-box",
        margin: "0",
        textAlign: "left"
      });
      if (multiline) {
        input.rows = 2;
      } else {
        input.type = "text";
        input.autocomplete = "off";
        if (fieldName === "name") input.autofocus = true;
      }
      input.value = String(value ?? "");
      input.dataset.tleReasoningField = fieldName;
      wrapper.append(caption, input);
      if (helpText) {
        const help = quickUI.node("small", "notes", helpText);
        help.dataset.tleReasoningFieldHelp = fieldName;
        Object.assign(help.style, {
          gridColumn: "1 / -1",
          display: "block",
          textAlign: "left",
          whiteSpace: "normal",
          overflowWrap: "anywhere"
        });
        wrapper.appendChild(help);
      }
      return { wrapper, input };
    }
    async function createAndBindFormat(preset, state, formats, select, button) {
      if (signal.aborted || modalState !== state) return;
      button.disabled = true;
      let created = null;
      let bindingSaved = false;
      try {
        const sourceFormat = formats.find((item) => String(item.value) === String(select.value)) || formats.find((item) => item.selected) || null;
        const defaults = await getFormatDefaults(sourceFormat);
        if (signal.aborted || modalState !== state) return;
        const content = quickUI.node("div", "");
        content.dataset.tleReasoningEditor = "true";
        content.style.textAlign = "left";
        const note = quickUI.node(
          "p",
          "notes",
          "\u65B0\u683C\u5F0F\u4F1A\u4FDD\u5B58\u5230\u9AD8\u7EA7\u683C\u5F0F\u5316\u7684\u539F\u751F\u63A8\u7406\u683C\u5F0F\u5217\u8868\uFF0C\u5E76\u81EA\u52A8\u7ED1\u5B9A\u5230\u6240\u9009\u9884\u8BBE\uFF1B\u5982\u679C\u662F\u5F53\u524D\u9884\u8BBE\uFF0C\u4F1A\u7ACB\u5373\u5207\u6362\u5230\u65B0\u683C\u5F0F\uFF0C\u5176\u4ED6\u9884\u8BBE\u5219\u5728\u5207\u6362\u65F6\u81EA\u52A8\u5E94\u7528\u3002"
        );
        note.style.textAlign = "left";
        const purpose = quickUI.node("p", "notes");
        const purposeText = quickUI.node(
          "small",
          "",
          "\u7528\u9014\uFF1A\u5B9A\u4E49\u9152\u9986\u5982\u4F55\u6807\u8BB0\u548C\u7EC4\u7EC7\u63A8\u7406\u533A\u5757\u3002\u5F00\u542F\u9AD8\u7EA7\u683C\u5F0F\u5316\u4E2D\u7684\u300C\u81EA\u52A8\u89E3\u6790\u300D\u540E\uFF0C\u82E5\u6A21\u578B\u56DE\u590D\u4EE5\u524D\u7F00\u5F00\u5934\uFF0C\u4E14\u63A8\u7406\u533A\u5757\u4EE5\u540E\u7F00\u7ED3\u675F\uFF0C\u9152\u9986\u4F1A\u5C06\u4E24\u8005\u4E4B\u95F4\u7684\u6587\u672C\u63D0\u53D6\u4E3A\u72EC\u7ACB\u63A8\u7406\u5185\u5BB9\uFF0C\u540E\u7F00\u4E4B\u540E\u7684\u6587\u672C\u4ECD\u4E3A\u666E\u901A\u56DE\u590D\u3002\u8FD9\u53EA\u6574\u7406\u6A21\u578B\u5B9E\u9645\u8FD4\u56DE\u7684\u6587\u672C\uFF0C\u4E0D\u4F1A\u5F3A\u5236\u6A21\u578B\u8F93\u51FA\u9690\u85CF\u601D\u7EF4\u94FE\u3002"
        );
        purpose.appendChild(purposeText);
        purpose.style.textAlign = "left";
        const fields = quickUI.node("div", "popup-inputs");
        Object.assign(fields.style, {
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: "0.7rem",
          width: "100%",
          minWidth: "0",
          textAlign: "left"
        });
        const defaultName = defaults.sourceName ? defaults.sourceName + " \u526F\u672C" : "\u65B0\u5EFA\u63A8\u7406\u683C\u5F0F";
        const nameField = createField(
          "\u683C\u5F0F\u540D\u79F0",
          "name",
          defaultName,
          false,
          "\u7528\u4E8E\u5728\u9152\u9986\u7684\u63A8\u7406\u683C\u5F0F\u5217\u8868\u4E2D\u8BC6\u522B\u8BE5\u683C\u5F0F\u3002"
        );
        const prefixField = createField(
          "\u524D\u7F00",
          "prefix",
          defaults.prefix,
          true,
          "\u63A8\u7406\u533A\u5757\u7684\u5F00\u59CB\u6807\u8BB0\uFF0C\u987B\u4E0E\u6A21\u578B\u5B9E\u9645\u8F93\u51FA\u4E00\u81F4\uFF0C\u4F8B\u5982 <think>\u3002"
        );
        const suffixField = createField(
          "\u540E\u7F00",
          "suffix",
          defaults.suffix,
          true,
          "\u63A8\u7406\u533A\u5757\u7684\u7ED3\u675F\u6807\u8BB0\uFF0C\u987B\u4E0E\u6A21\u578B\u5B9E\u9645\u8F93\u51FA\u4E00\u81F4\uFF0C\u4F8B\u5982 </think>\u3002"
        );
        const separatorField = createField(
          "\u5206\u9694\u7B26",
          "separator",
          defaults.separator,
          true,
          "\u9152\u9986\u62FC\u63A5\u5BF9\u8BDD\u4E0A\u4E0B\u6587\u65F6\uFF0C\u63D2\u5728\u63A8\u7406\u533A\u5757\u4E0E\u666E\u901A\u56DE\u590D\u4E4B\u95F4\uFF1B\u901A\u5E38\u4F7F\u7528\u6362\u884C\uFF0C\u4E0D\u53C2\u4E0E\u63A8\u7406\u533A\u5757\u8BC6\u522B\u3002"
        );
        const { input: nameInput } = nameField;
        const { input: prefixInput } = prefixField;
        const { input: suffixInput } = suffixField;
        const { input: separatorInput } = separatorField;
        fields.append(nameField.wrapper, prefixField.wrapper, suffixField.wrapper, separatorField.wrapper);
        content.append(note, purpose, fields);
        const dialog = openNativePopup(content, "CONFIRM", {
          okButton: "\u521B\u5EFA\u5E76\u7ED1\u5B9A",
          cancelButton: "\u53D6\u6D88",
          wide: true,
          allowVerticalScrolling: true
        });
        state.childPopup = dialog;
        let result;
        try {
          result = await dialog.promise;
        } finally {
          if (state.childPopup === dialog) state.childPopup = null;
        }
        if (result !== dialog.affirmative || signal.aborted || modalState !== state) return;
        created = await createReasoningFormat({
          name: nameInput.value,
          prefix: prefixInput.value,
          suffix: suffixInput.value,
          separator: separatorInput.value
        });
        if (signal.aborted || modalState !== state) return;
        await resourceCatalog.setPresetBinding(preset, created);
        bindingSaved = true;
        const applied = await resourceCatalog.applyCurrentPresetBinding(preset);
        if (applied.status === "failed") {
          throw new Error("\u7ED1\u5B9A\u5DF2\u4FDD\u5B58\uFF0C\u4F46\u7ACB\u5373\u5E94\u7528\u5931\u8D25\uFF1A" + (applied.error?.message || "\u9152\u9986\u672A\u80FD\u786E\u8BA4\u63A8\u7406\u683C\u5F0F\u5207\u6362\u3002"));
        }
        if (applied.status === "unavailable") {
          throw new Error("\u7ED1\u5B9A\u5DF2\u4FDD\u5B58\uFF0C\u4F46\u65B0\u683C\u5F0F\u5F53\u524D\u4E0D\u53EF\u7528\uFF1B\u5F53\u524D\u683C\u5F0F\u672A\u5207\u6362\u3002");
        }
        if (signal.aborted || modalState !== state) return;
        await render(state);
        const applyMessage = applied.status === "applied" || applied.status === "unchanged" ? "\u5F53\u524D\u9884\u8BBE\u5DF2\u7ACB\u5373\u5207\u6362\u5230\u65B0\u683C\u5F0F\u3002" : "\u5207\u6362\u5230\u8BE5\u9884\u8BBE\u65F6\u4F1A\u81EA\u52A8\u5E94\u7528\u65B0\u683C\u5F0F\u3002";
        setStatus(state, "\u5DF2\u521B\u5EFA\u63A8\u7406\u683C\u5F0F\u300C" + created.label + "\u300D\uFF0C\u5E76\u7ED1\u5B9A\u5230\u9884\u8BBE\u300C" + String(preset.label || preset.identity || "\u5F53\u524D\u9884\u8BBE") + "\u300D\u3002" + applyMessage);
      } catch (error) {
        if (created && bindingSaved) {
          setStatus(state, "\u683C\u5F0F\u300C" + created.label + "\u300D\u5DF2\u521B\u5EFA\u5E76\u7ED1\u5B9A\uFF0C\u4F46\u7ACB\u5373\u5E94\u7528\u5931\u8D25\uFF1A" + (error?.message || String(error)));
        } else if (created) {
          setStatus(state, "\u683C\u5F0F\u300C" + created.label + "\u300D\u5DF2\u521B\u5EFA\uFF0C\u4F46\u7ED1\u5B9A\u5931\u8D25\uFF1A" + (error?.message || String(error)));
        } else {
          setStatus(state, "\u65B0\u5EFA\u5931\u8D25\uFF1A" + (error?.message || String(error)));
        }
      } finally {
        if (modalState === state && !signal.aborted) button.disabled = false;
      }
    }
    async function render(state) {
      if (!state || modalState !== state || signal.aborted || destroyed) return;
      const sequence = ++renderSequence;
      state.refresh.disabled = true;
      setStatus(state, "\u6B63\u5728\u8BFB\u53D6\u9884\u8BBE\u914D\u5957\u2026");
      try {
        const [presets, formats] = await Promise.all([
          resourceCatalog.list("preset", { mount: true }),
          resourceCatalog.list("reasoning", { mount: true })
        ]);
        const schemes = resourceCatalog.getPromptEntrySchemes();
        if (sequence !== renderSequence || modalState !== state || signal.aborted) return;
        state.list.replaceChildren();
        if (!presets.length) {
          setStatus(state, "\u5F53\u524D\u65E0\u6CD5\u8BFB\u53D6\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u3002\u8BF7\u6253\u5F00\u9152\u9986\u9884\u8BBE\u8BBE\u7F6E\u540E\u5237\u65B0\u3002");
          return;
        }
        const currentPreset = presets.find((item) => item.selected) || null;
        if (!currentPreset) {
          setStatus(state, "\u5F53\u524D\u65E0\u6CD5\u8BC6\u522B\u5DF2\u52A0\u8F7D\u7684\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u3002\u8BF7\u6253\u5F00\u9884\u8BBE\u8BBE\u7F6E\u540E\u5237\u65B0\u3002");
          return;
        }
        const currentName = promptSchemePresetName(currentPreset);
        const usableFormats = formats.filter((item) => !item.disabled);
        const presetSchemes = /* @__PURE__ */ new Map();
        const matchedSchemeIds = /* @__PURE__ */ new Set();
        for (const preset of presets) {
          const presetName = promptSchemePresetName(preset);
          const matchingSchemes = schemes.filter((scheme) => {
            if (scheme.presetIdentity) return String(scheme.presetIdentity) === String(preset.key);
            return String(scheme.presetName || "") === presetName;
          });
          presetSchemes.set(preset, matchingSchemes);
          for (const scheme of matchingSchemes) matchedSchemeIds.add(scheme.id);
        }
        const live = lastSchemeSnapshot(currentName, presetSchemes.get(currentPreset));
        if (sequence !== renderSequence || modalState !== state || signal.aborted) return;
        const description = quickUI.node(
          "p",
          "notes",
          "\u63A8\u7406\u683C\u5F0F\u6309\u9884\u8BBE\u72EC\u7ACB\u7ED1\u5B9A\uFF0C\u5207\u6362\u65F6\u81EA\u52A8\u5E94\u7528\uFF1B\u65B0\u5EFA\u683C\u5F0F\u4FDD\u5B58\u5230\u9152\u9986\u539F\u751F\u9AD8\u7EA7\u683C\u5F0F\u5316\u5217\u8868\u3002\u6761\u76EE\u65B9\u6848\u53EA\u4FDD\u5B58\u6761\u76EE\u6807\u8BC6\u4E0E\u542F\u7528\u72B6\u6001\uFF1B\u300C\u5E94\u7528\u300D\u53EA\u4FEE\u6539\u5F53\u524D\u9884\u8BBE\u7684\u6761\u76EE\u5F00\u5173\uFF0C\u300C\u8BBE\u4E3A\u9ED8\u8BA4\u300D\u53EA\u4FEE\u6539\u8BE5\u9884\u8BBE\u7684\u9ED8\u8BA4\u7ED1\u5B9A\uFF0C\u4E24\u8005\u4E92\u4E0D\u5F71\u54CD\u3002\u300C\u4FDD\u5B58\u5F53\u524D\u914D\u7F6E\u4E3A\u65B9\u6848\u300D\u540C\u65F6\u4FDD\u5B58\u5F53\u524D\u63A8\u7406\u683C\u5F0F\u548C\u6761\u76EE\u72B6\u6001\uFF0C\u4F46\u4E0D\u6539\u53D8\u9ED8\u8BA4\u65B9\u6848\u3002\u4E0A\u6B21\u5E94\u7528\u540D\u79F0\u4E0D\u4EE3\u8868\u5B9E\u65F6\u72B6\u6001\u3002\u624B\u52A8\u8C03\u6574\u9700\u4E3B\u52A8\u4FDD\u5B58\u6216\u8986\u76D6\u3002"
        );
        description.dataset.tlePresetManagerDescription = "true";
        description.style.textAlign = "left";
        description.style.fontSize = "clamp(12px, 0.85em, 14px)";
        description.style.margin = "0.35rem 0 0.45rem";
        state.list.appendChild(description);
        const createReasoningRow = (preset, isCurrentPreset) => {
          const row = quickUI.node("div", "flex-container alignItemsCenter");
          row.dataset.tlePresetReasoningRow = "true";
          row.dataset.tlePresetReasoningPreset = promptSchemePresetName(preset);
          if (isCurrentPreset) row.dataset.tlePresetReasoningCurrent = "true";
          row.style.gap = "0.5rem";
          const label = quickUI.node("span", "", "\u63A8\u7406\u683C\u5F0F");
          label.dataset.tlePresetReasoningLabel = "true";
          label.style.whiteSpace = "nowrap";
          const select = quickUI.node("select", "text_pole flex1");
          select.dataset.tlePresetReasoningSelect = "true";
          select.setAttribute(
            "aria-label",
            "\u9884\u8BBE\u300C" + String(preset.label || preset.identity || "") + "\u300D\u7684\u63A8\u7406\u683C\u5F0F"
          );
          const unbound = quickUI.node("option", "", "\u672A\u7ED1\u5B9A");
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
          let currentValue = binding?.value == null ? "" : String(binding.value);
          select.value = currentValue;
          select.disabled = Boolean(preset.disabled);
          select.addEventListener("change", async () => {
            const selected = usableFormats.find((item) => String(item.value) === String(select.value)) || null;
            const previousValue = currentValue;
            let bindingSaved = false;
            select.disabled = true;
            try {
              const result = await resourceCatalog.setPresetBinding(preset, selected);
              bindingSaved = true;
              currentValue = selected?.value == null ? "" : String(selected.value);
              let applyMessage = "";
              if (isCurrentPreset && selected) {
                const applied = await resourceCatalog.applyCurrentPresetBinding(preset);
                if (applied.status === "failed") {
                  throw new Error(applied.error?.message || "\u9152\u9986\u672A\u80FD\u786E\u8BA4\u63A8\u7406\u683C\u5F0F\u5207\u6362\u3002");
                }
                if (applied.status === "unavailable") {
                  throw new Error("\u8BE5\u63A8\u7406\u683C\u5F0F\u5F53\u524D\u4E0D\u53EF\u7528\uFF1B\u5F53\u524D\u683C\u5F0F\u672A\u5207\u6362\u3002");
                }
                if (applied.status === "applied" || applied.status === "unchanged") {
                  applyMessage = "\u5DF2\u7ACB\u5373\u5E94\u7528\u5F53\u524D\u9884\u8BBE\u7684\u63A8\u7406\u683C\u5F0F\u3002";
                } else if (applied.status === "not-current" || applied.status === "superseded") {
                  applyMessage = "\u7ED1\u5B9A\u5DF2\u4FDD\u5B58\uFF1B\u5F53\u524D\u9884\u8BBE\u6216\u63A8\u7406\u683C\u5F0F\u5DF2\u53D8\u5316\uFF0C\u6CA1\u6709\u8986\u76D6\u540E\u7EED\u64CD\u4F5C\u3002";
                }
              } else if (isCurrentPreset && !selected) {
                applyMessage = "\u5DF2\u89E3\u9664\u63A8\u7406\u683C\u5F0F\u7ED1\u5B9A\uFF0C\u5F53\u524D\u5B9E\u9645\u683C\u5F0F\u4FDD\u6301\u4E0D\u53D8\u3002";
              }
              if (modalState === state && !signal.aborted) {
                state.status.textContent = applyMessage || (result.changed ? "\u5DF2\u4FDD\u5B58\u300C" + String(preset.label || preset.identity || "\u5F53\u524D\u9884\u8BBE") + "\u300D\u7684\u63A8\u7406\u683C\u5F0F\u7ED1\u5B9A\u3002" : "\u7ED1\u5B9A\u6CA1\u6709\u53D8\u5316\uFF0C\u65E0\u9700\u5199\u5165\u3002");
              }
            } catch (error) {
              if (!bindingSaved) select.value = previousValue;
              setStatus(state, (bindingSaved ? "\u7ED1\u5B9A\u5DF2\u4FDD\u5B58\uFF0C\u4F46\u5E94\u7528\u5931\u8D25\uFF1A" : "\u4FDD\u5B58\u5931\u8D25\uFF1A") + (error?.message || String(error)));
            } finally {
              if (modalState === state && !signal.aborted) select.disabled = Boolean(preset.disabled);
            }
          }, { signal });
          const createButton = makeTextButton("\u65B0\u5EFA", () => void createAndBindFormat(preset, state, usableFormats, select, createButton));
          createButton.disabled = Boolean(preset.disabled);
          createButton.dataset.tlePresetReasoningCreate = "true";
          row.append(label, select, createButton);
          return row;
        };
        const appendSchemeRows = (container, schemeList, preset, isCurrentPreset, lastAppliedId = null) => {
          if (!schemeList.length) return;
          for (const scheme of schemeList) {
            const row = quickUI.node("div", "flex-container alignItemsCenter");
            row.dataset.tlePromptEntrySchemeRow = "true";
            row.style.gap = "0.5rem";
            row.style.marginBottom = "0.35rem";
            const copy = quickUI.node("div", "flex1");
            copy.style.minWidth = "0";
            copy.style.overflowWrap = "anywhere";
            const name = quickUI.node("strong", "", scheme.name);
            const stateValues = Object.values(scheme.states || {});
            const enabledCount = stateValues.filter((enabled) => enabled === true).length;
            const totalCount = stateValues.length;
            const detail = quickUI.node("small", "notes", enabledCount + "/" + totalCount);
            detail.dataset.tlePromptEntrySchemeCount = "true";
            detail.style.marginLeft = "0.45rem";
            detail.style.whiteSpace = "nowrap";
            detail.title = "\u5F00\u542F\u6761\u76EE\u6570/\u6761\u76EE\u603B\u6570";
            detail.setAttribute("aria-label", enabledCount + " \u4E2A\u5DF2\u5F00\u542F\uFF0C" + totalCount + " \u4E2A\u6761\u76EE");
            copy.append(name, detail);
            const actions = quickUI.node("div", "flex-container alignItemsCenter");
            actions.dataset.tlePromptEntrySchemeActions = "true";
            actions.style.flexShrink = "0";
            actions.style.gap = "0.25rem";
            const belongsToPreset = Boolean(preset && (String(scheme.presetIdentity) === String(preset.key) || !scheme.presetIdentity && scheme.presetName === promptSchemePresetName(preset)));
            const belongsToCurrentPreset = Boolean(isCurrentPreset && belongsToPreset);
            const presetDefault = belongsToPreset ? resourceCatalog.getPresetPromptEntryScheme(preset) : null;
            const isDefaultScheme = belongsToPreset && presetDefault?.id === scheme.id;
            const isLastAppliedScheme = Boolean(belongsToCurrentPreset && lastAppliedId && scheme.id === lastAppliedId);
            if (isLastAppliedScheme) {
              row.dataset.tlePromptEntryLastApplied = "true";
              row.style.borderLeft = "2px solid var(--SmartThemeQuoteColor, currentColor)";
              row.style.paddingLeft = "0.45rem";
              const lastAppliedTag = quickUI.node("span", "", "\u5F53\u524D\uFF08\u4E0A\u6B21\u5E94\u7528\uFF09");
              lastAppliedTag.dataset.tlePromptEntryLastAppliedBadge = "true";
              lastAppliedTag.style.display = "inline-block";
              lastAppliedTag.style.marginLeft = "0.45rem";
              lastAppliedTag.style.fontSize = "0.8em";
              lastAppliedTag.style.fontWeight = "600";
              lastAppliedTag.style.color = "var(--SmartThemeQuoteColor, inherit)";
              lastAppliedTag.style.border = "1px solid var(--SmartThemeQuoteColor, inherit)";
              lastAppliedTag.style.borderRadius = "999px";
              lastAppliedTag.style.padding = "0.05em 0.5em";
              lastAppliedTag.style.whiteSpace = "nowrap";
              lastAppliedTag.title = "\u5F53\u524D\u9884\u8BBE\u6700\u8FD1\u4E00\u6B21\u5E94\u7528\u7684\u65B9\u6848\uFF08\u624B\u52A8\u8C03\u6574\u5355\u6761\u5F00\u5173\u4E0D\u4F1A\u81EA\u52A8\u53D8\u66F4\u6B64\u6807\u8BB0\uFF09";
              copy.appendChild(lastAppliedTag);
            }
            if (isDefaultScheme) {
              const currentTag = quickUI.node("span", "", "\u9ED8\u8BA4");
              currentTag.dataset.tlePromptEntryCurrent = "true";
              currentTag.style.color = "var(--SmartThemeQuoteColor, inherit)";
              currentTag.style.border = "1px solid var(--SmartThemeQuoteColor, inherit)";
              currentTag.style.borderRadius = "999px";
              currentTag.style.padding = "0.1em 0.55em";
              currentTag.style.whiteSpace = "nowrap";
              actions.appendChild(currentTag);
            }
            if (belongsToCurrentPreset) {
              const applyButton = makeTextButton("\u5E94\u7528", async () => {
                if (applyButton.disabled) return;
                applyButton.disabled = true;
                let resultMessage = "";
                try {
                  const result = await applyAndVerify(scheme.id, currentName);
                  resultMessage = "\u5DF2\u5E94\u7528\u300C" + scheme.name + "\u300D\uFF1A\u6210\u529F " + (result?.applied?.length ?? 0) + " \u9879\uFF0C\u8DF3\u8FC7 " + ((result?.missing?.length ?? 0) + (result?.locked?.length ?? 0)) + " \u9879\uFF08\u7F3A\u5931 " + (result?.missing?.length ?? 0) + "\uFF0C\u9501\u5B9A " + (result?.locked?.length ?? 0) + "\uFF09\uFF1B\u65B0\u589E " + (result?.newEntries?.length ?? 0) + " \u9879\u4FDD\u6301\u539F\u72B6\u6001\u3002\u9ED8\u8BA4\u65B9\u6848\u672A\u6539\u53D8\u3002";
                } catch (error) {
                  resultMessage = "\u5E94\u7528\u5931\u8D25\uFF1A" + (error?.message || String(error));
                } finally {
                  if (modalState === state && !signal.aborted) {
                    await render(state);
                    if (resultMessage) setStatus(state, resultMessage);
                  }
                }
              });
              applyButton.dataset.tlePromptEntryApply = "true";
              applyButton.title = isLastAppliedScheme ? "\u91CD\u65B0\u5E94\u7528\u8BE5\u65B9\u6848\u7684\u6761\u76EE\u5F00\u5173" : "\u5C06\u8BE5\u65B9\u6848\u7684\u6761\u76EE\u5F00\u5173\u5E94\u7528\u5230\u5F53\u524D\u9884\u8BBE";
              actions.appendChild(applyButton);
            }
            if (belongsToPreset && !isDefaultScheme) {
              const defaultButton = makeTextButton("\u8BBE\u4E3A\u9ED8\u8BA4", async () => {
                if (defaultButton.disabled) return;
                defaultButton.disabled = true;
                try {
                  await resourceCatalog.setPresetPromptEntryScheme(preset, scheme.id);
                  if (modalState === state && !signal.aborted) {
                    await render(state);
                    setStatus(state, "\u5DF2\u5C06\u300C" + scheme.name + "\u300D\u8BBE\u4E3A\u9884\u8BBE\u300C" + promptSchemePresetName(preset) + "\u300D\u7684\u9ED8\u8BA4\u65B9\u6848\uFF1B\u5F53\u524D\u6761\u76EE\u72B6\u6001\u672A\u6539\u53D8\u3002");
                  }
                } catch (error) {
                  setStatus(state, "\u8BBE\u7F6E\u9ED8\u8BA4\u5931\u8D25\uFF1A" + (error?.message || String(error)));
                } finally {
                  if (modalState === state && !signal.aborted) defaultButton.disabled = false;
                }
              });
              defaultButton.dataset.tlePromptEntrySetDefault = "true";
              actions.appendChild(defaultButton);
            }
            const overwriteButton = makeIconButton("\u8986\u76D6", "fa-solid fa-floppy-disk fa-fw", async () => {
              if (!belongsToCurrentPreset) return;
              overwriteButton.disabled = true;
              try {
                if (await saveCurrentPromptScheme(state, currentPreset, scheme)) {
                  await render(state);
                  setStatus(state, "\u5DF2\u7528\u5F53\u524D\u5B8C\u6574\u6761\u76EE\u72B6\u6001\u66F4\u65B0\u300C" + scheme.name + "\u300D\uFF0C\u65B9\u6848 ID \u4E0E\u89D2\u8272\u5F15\u7528\u4FDD\u6301\u4E0D\u53D8\u3002");
                }
              } catch (error) {
                setStatus(state, "\u8986\u76D6\u5931\u8D25\uFF1A" + (error?.message || String(error)));
              } finally {
                if (modalState === state && !signal.aborted) overwriteButton.disabled = false;
              }
            });
            overwriteButton.disabled = !belongsToCurrentPreset;
            if (!belongsToCurrentPreset) overwriteButton.title = "\u5207\u6362\u5230\u8BE5\u9884\u8BBE\u540E\u624D\u80FD\u8986\u76D6";
            const renameButton = makeIconButton("\u91CD\u547D\u540D", "fa-solid fa-pen-to-square fa-fw", async () => {
              renameButton.disabled = true;
              try {
                if (await renamePromptScheme(state, scheme)) {
                  setStatus(state, "\u5DF2\u91CD\u547D\u540D\u6761\u76EE\u65B9\u6848\u3002");
                  await render(state);
                }
              } catch (error) {
                setStatus(state, "\u91CD\u547D\u540D\u5931\u8D25\uFF1A" + (error?.message || String(error)));
              } finally {
                if (modalState === state && !signal.aborted) renameButton.disabled = false;
              }
            });
            const deleteButton = makeIconButton("\u5220\u9664", "fa-solid fa-trash-can fa-fw", async () => {
              deleteButton.disabled = true;
              try {
                if (await deletePromptScheme(state, scheme)) {
                  setStatus(state, "\u5DF2\u5220\u9664\u6761\u76EE\u65B9\u6848\u3002");
                  await render(state);
                }
              } catch (error) {
                setStatus(state, "\u5220\u9664\u5931\u8D25\uFF1A" + (error?.message || String(error)));
              } finally {
                if (modalState === state && !signal.aborted) deleteButton.disabled = false;
              }
            });
            actions.append(overwriteButton, renameButton, deleteButton);
            row.append(copy, actions);
            container.appendChild(row);
          }
        };
        const createEntryHeader = (hasSchemes) => {
          const header = quickUI.node("div", "flex-container alignItemsCenter");
          header.dataset.tlePromptEntryHeading = "true";
          header.style.justifyContent = "space-between";
          header.style.gap = "0.5rem";
          header.style.margin = "0.35rem 0 0.15rem";
          header.appendChild(quickUI.node("span", "", "\u6761\u76EE\u65B9\u6848"));
          if (!hasSchemes) {
            const empty = quickUI.node("small", "notes", "\u65E0");
            empty.dataset.tlePromptEntryEmpty = "true";
            empty.style.marginLeft = "auto";
            empty.style.whiteSpace = "nowrap";
            header.appendChild(empty);
          }
          return header;
        };
        const createPresetSection = (preset, isCurrentPreset, schemeList) => {
          const section = quickUI.node("div", "");
          section.dataset.tlePromptEntryPresetGroup = String(preset.key || "");
          if (isCurrentPreset) section.dataset.tlePresetManagerCurrentPreset = "true";
          const heading = quickUI.node("p", "");
          heading.dataset.tlePromptEntryPresetHeading = "true";
          heading.style.textAlign = "left";
          heading.style.margin = "0.4rem 0 0.15rem";
          if (isCurrentPreset) {
            heading.append(
              quickUI.node("strong", "", "\u5F53\u524D\u9884\u8BBE\uFF1A"),
              quickUI.node("strong", "", promptSchemePresetName(preset))
            );
          } else {
            heading.appendChild(quickUI.node("strong", "", promptSchemePresetName(preset)));
          }
          section.appendChild(heading);
          section.appendChild(createReasoningRow(preset, isCurrentPreset));
          const entryHeader = createEntryHeader(schemeList.length > 0);
          const hasMatchedLastApplied = Boolean(isCurrentPreset && live.activeId && schemeList.some((scheme) => scheme.id === live.activeId));
          if (isCurrentPreset && schemeList.length && !hasMatchedLastApplied) {
            entryHeader.appendChild(quickUI.node("small", "notes", "\u4E0A\u6B21\u5E94\u7528\uFF1A" + live.label));
          }
          section.appendChild(entryHeader);
          appendSchemeRows(section, schemeList, preset, isCurrentPreset, isCurrentPreset ? live.activeId : null);
          if (isCurrentPreset) {
            const saveButton = makeTextButton("\u4FDD\u5B58\u5F53\u524D\u914D\u7F6E\u4E3A\u65B9\u6848", async () => {
              saveButton.disabled = true;
              try {
                const saved = await saveCurrentPresetConfiguration(state, currentPreset);
                if (saved && modalState === state && !signal.aborted) {
                  setStatus(state, "\u5DF2\u4FDD\u5B58\u5F53\u524D\u9884\u8BBE\u7684\u63A8\u7406\u683C\u5F0F\u4E0E\u6761\u76EE\u65B9\u6848\uFF1B\u9ED8\u8BA4\u65B9\u6848\u672A\u6539\u53D8\u3002");
                  await render(state);
                }
              } catch (error) {
                setStatus(state, "\u4FDD\u5B58\u5931\u8D25\uFF1A" + (error?.message || String(error)));
              } finally {
                if (modalState === state && !signal.aborted) saveButton.disabled = false;
              }
            });
            saveButton.dataset.tlePromptEntrySaveCurrent = "true";
            const actions = quickUI.node("div", "flex-container alignItemsCenter");
            actions.dataset.tlePresetConfigurationActions = "true";
            actions.style.justifyContent = "center";
            actions.appendChild(saveButton);
            const sources = schemes.filter((item) => item.presetName !== currentName);
            if (sources.length) {
              const inherit = makeTextButton("\u7EE7\u627F\u65B9\u6848", async () => {
                inherit.disabled = true;
                try {
                  if (await inheritPromptScheme(state, currentPreset, sources)) {
                    await render(state);
                    setStatus(state, "\u5DF2\u521B\u5EFA\u7EE7\u627F\u65B9\u6848\uFF0C\u539F\u65B9\u6848\u4E0E\u5F53\u524D\u6761\u76EE\u72B6\u6001\u5747\u672A\u4FEE\u6539\u3002");
                  }
                } catch (error) {
                  setStatus(state, "\u7EE7\u627F\u5931\u8D25\uFF1A" + (error?.message || String(error)));
                } finally {
                  inherit.disabled = false;
                }
              });
              inherit.dataset.tlePromptEntryInherit = "true";
              actions.appendChild(inherit);
            }
            section.appendChild(actions);
          }
          return section;
        };
        const currentSection = createPresetSection(
          currentPreset,
          true,
          presetSchemes.get(currentPreset) || []
        );
        state.list.appendChild(currentSection);
        const otherPresets = presets.filter((preset) => preset !== currentPreset);
        if (otherPresets.length) {
          const divider = quickUI.node("hr", "");
          divider.dataset.tlePromptEntryDivider = "true";
          divider.style.margin = "0.45rem 0";
          const otherHeading = quickUI.node("p", "");
          otherHeading.dataset.tlePresetManagerOtherHeading = "true";
          otherHeading.style.textAlign = "left";
          otherHeading.style.margin = "0.4rem 0 0.15rem";
          otherHeading.appendChild(quickUI.node("strong", "", "\u5176\u4ED6\u9884\u8BBE"));
          state.list.append(divider, otherHeading);
          for (const [index, preset] of otherPresets.entries()) {
            const section = createPresetSection(preset, false, presetSchemes.get(preset) || []);
            if (index > 0) {
              section.dataset.tlePromptEntryGroupBorder = "true";
              section.style.borderTop = "1px solid var(--SmartThemeBorderColor, currentColor)";
              section.style.marginTop = "0.35rem";
              section.style.paddingTop = "0.35rem";
            }
            state.list.appendChild(section);
          }
        }
        const orphanSchemes = schemes.filter((scheme) => !matchedSchemeIds.has(scheme.id));
        if (orphanSchemes.length) {
          const orphanHeading = quickUI.node("p", "");
          orphanHeading.dataset.tlePresetManagerOrphanHeading = "true";
          orphanHeading.style.textAlign = "left";
          orphanHeading.style.margin = "0.5rem 0 0.15rem";
          orphanHeading.appendChild(quickUI.node("strong", "", "\u672A\u5339\u914D\u9884\u8BBE\u7684\u6761\u76EE\u65B9\u6848"));
          state.list.appendChild(orphanHeading);
          const orphanGroups = /* @__PURE__ */ new Map();
          for (const scheme of orphanSchemes) {
            const key = String(scheme.presetIdentity || scheme.presetName || "\u672A\u77E5\u9884\u8BBE");
            let group = orphanGroups.get(key);
            if (!group) {
              group = { name: String(scheme.presetName || key), schemes: [] };
              orphanGroups.set(key, group);
            }
            group.schemes.push(scheme);
          }
          for (const [index, group] of orphanGroups.values().entries()) {
            const section = quickUI.node("div", "");
            section.dataset.tlePromptEntryPresetGroup = "orphan:" + index;
            if (index > 0) {
              section.style.borderTop = "1px solid var(--SmartThemeBorderColor, currentColor)";
              section.style.marginTop = "0.35rem";
              section.style.paddingTop = "0.35rem";
            }
            const heading = quickUI.node("p", "");
            heading.dataset.tlePromptEntryPresetHeading = "true";
            heading.style.textAlign = "left";
            heading.style.margin = "0.4rem 0 0.15rem";
            heading.appendChild(quickUI.node("strong", "", group.name));
            section.appendChild(heading);
            section.appendChild(createEntryHeader(true));
            appendSchemeRows(section, group.schemes, null, false);
            state.list.appendChild(section);
          }
        }
        setStatus(state, "\u5DF2\u8BFB\u53D6 " + presets.length + " \u4E2A\u9884\u8BBE\u3001" + usableFormats.length + " \u4E2A\u53EF\u7528\u63A8\u7406\u683C\u5F0F\u3001" + schemes.length + " \u5957\u6761\u76EE\u65B9\u6848\u3002");
      } catch (error) {
        setStatus(state, "\u8BFB\u53D6\u5931\u8D25\uFF1A" + (error?.message || String(error)));
      } finally {
        if (modalState === state && sequence === renderSequence && !signal.aborted) {
          state.refresh.disabled = false;
        }
      }
    }
    async function openModal() {
      if (signal.aborted || destroyed || modalState) return;
      const root = quickUI.node("div", "");
      root.dataset.tlePresetReasoningManager = "true";
      root.dataset.tlePresetSchemeManager = "true";
      root.style.display = "flex";
      root.style.flexDirection = "column";
      root.style.height = "100%";
      root.style.minHeight = "0";
      root.style.boxSizing = "border-box";
      root.style.paddingInline = "4px";
      root.style.overflow = "hidden";
      const mobileLayout = quickUI.node("style", "");
      mobileLayout.dataset.tlePresetReasoningMobile = "true";
      mobileLayout.textContent = `
      @media (max-width: 700px) {
        [data-tle-preset-reasoning-manager="true"] [data-tle-preset-reasoning-row="true"] {
          display: grid !important;
          grid-template-columns: 4.5em minmax(0, 1fr) auto;
          grid-template-areas: "label select create";
          align-items: center;
          column-gap: 0.5rem;
          row-gap: 0.1rem;
          margin-bottom: 0.45rem;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-preset-reasoning-label="true"] {
          grid-area: label;
          min-width: 0;
          text-align: left;
          white-space: nowrap;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-preset-reasoning-select="true"] {
          grid-area: select;
          width: 100%;
          min-width: 0;
          max-width: 100%;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-preset-reasoning-create="true"] {
          grid-area: create;
          justify-self: end;
          white-space: nowrap;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-row="true"] {
          display: flex !important;
          flex-direction: column !important;
          align-items: stretch !important;
          gap: 0.3rem !important;
          margin-bottom: 0.55rem !important;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-row="true"] > .flex1 {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.25rem 0.45rem;
          width: 100%;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-row="true"] [data-tle-prompt-entry-scheme-count="true"],
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-row="true"] [data-tle-prompt-entry-last-applied-badge="true"] {
          margin-left: 0 !important;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-actions="true"] {
          display: flex !important;
          flex-wrap: wrap !important;
          align-items: center !important;
          justify-content: flex-end !important;
          gap: 0.25rem !important;
          width: 100%;
        }
      }
    `;
      const header = quickUI.node("div", "flex-container alignItemsCenter");
      header.dataset.tlePresetReasoningHeader = "true";
      header.style.display = "flex";
      header.style.alignItems = "center";
      header.style.justifyContent = "space-between";
      header.style.gap = "0.35rem";
      header.style.flexWrap = "wrap";
      header.style.paddingBlock = "2px";
      header.style.marginBottom = "0.2rem";
      header.style.width = "100%";
      header.style.flex = "0 0 auto";
      header.style.paddingBottom = "0.35rem";
      header.style.borderBottom = "1px solid var(--SmartThemeBorderColor, currentColor)";
      const heading = quickUI.node("h3", "", "\u9884\u8BBE\u65B9\u6848\u7BA1\u7406");
      heading.style.margin = "0";
      heading.style.textAlign = "left";
      const headerActions = quickUI.node("div", "flex-container alignItemsCenter");
      headerActions.dataset.tlePresetSchemeHeaderActions = "true";
      headerActions.style.display = "flex";
      headerActions.style.alignItems = "center";
      headerActions.style.justifyContent = "flex-end";
      headerActions.style.gap = "0.35rem";
      headerActions.style.marginLeft = "auto";
      headerActions.style.flexShrink = "0";
      const status = quickUI.node("p", "notes", "\u7B49\u5F85\u8BFB\u53D6\u2026");
      status.style.textAlign = "left";
      status.style.margin = "0.2rem 0 0.25rem";
      const list = quickUI.node("div", "");
      list.dataset.tlePresetManagerList = "true";
      list.style.textAlign = "left";
      list.style.marginTop = "0";
      const scrollArea = quickUI.node("div", "");
      scrollArea.dataset.tlePresetSchemeScrollArea = "true";
      scrollArea.style.display = "block";
      scrollArea.style.marginInline = "-4px";
      scrollArea.style.paddingInline = "4px";
      scrollArea.style.flex = "1 1 auto";
      scrollArea.style.minHeight = "0";
      scrollArea.style.overflowY = "auto";
      scrollArea.style.overflowX = "hidden";
      scrollArea.style.webkitOverflowScrolling = "touch";
      scrollArea.append(status, list);
      const state = {
        root,
        heading,
        status,
        list,
        scrollArea,
        refresh: null,
        popup: null,
        closePopup: null,
        childPopup: null
      };
      const refresh = makeTextButton("\u5237\u65B0", () => void render(state));
      refresh.dataset.tlePresetSchemeRefresh = "true";
      refresh.style.margin = "0";
      state.refresh = refresh;
      const close = makeTextButton("\u5173\u95ED", () => state.closePopup?.());
      close.dataset.tlePresetSchemeClose = "true";
      close.setAttribute("aria-label", "\u5173\u95ED\u9884\u8BBE\u65B9\u6848\u7BA1\u7406");
      close.style.margin = "0";
      headerActions.append(refresh, close);
      header.append(heading, headerActions);
      root.append(mobileLayout, header, scrollArea);
      modalState = state;
      entryButton?.setAttribute("aria-expanded", "true");
      try {
        const dialog = openNativePopup(root, "TEXT", {
          okButton: false,
          wide: true,
          large: true,
          allowVerticalScrolling: false
        });
        state.popup = dialog.popup;
        state.closePopup = dialog.close;
        const popupContent = dialog.popup?.content || root.closest(".popup-content");
        if (popupContent) {
          popupContent.style.display = "flex";
          popupContent.style.flexDirection = "column";
          popupContent.style.minHeight = "0";
          popupContent.style.overflow = "hidden";
        }
        void render(state);
        await dialog.promise;
      } catch (error) {
        console.error("[\u9884\u8BBE\u65B9\u6848] \u65E0\u6CD5\u6253\u5F00\u9152\u9986\u539F\u751F\u5F39\u7A97\uFF1A", error);
      } finally {
        state.childPopup?.close?.();
        if (modalState === state) {
          modalState = null;
          renderSequence++;
        }
        root.remove();
        entryButton?.setAttribute("aria-expanded", "false");
      }
    }
    const useService = resourceCatalog.presetSchemeServiceVersion === 1;
    let unregisterManager = null;
    let legacyBridge = null;
    function readLegacyBridge() {
      if (destroyed || signal.aborted || useService && resourceCatalog.hasPresetSchemeSubscriber()) return void 0;
      return legacyBridge ??= Object.freeze({
        label: schemeManager.label,
        read: schemeManager.read,
        choose: schemeManager.choose
      });
    }
    const schemeManager = Object.freeze({
      open: () => {
        void openModal();
      },
      label: (name) => resourceCatalog.getLastPromptEntryScheme?.(name)?.name || "\u5C1A\u672A\u5E94\u7528",
      read: (name) => lastSchemeSnapshot(name),
      choose: (name, id) => applyAndVerify(id, name)
    });
    function notifyStation() {
      if (destroyed ? !legacyBridge : useService && resourceCatalog.hasPresetSchemeSubscriber()) return;
      const doc = entryButton?.ownerDocument;
      const station = doc?.querySelector('[data-tle-owner="information-station"]');
      station?.dispatchEvent(new doc.defaultView.Event("tle-preset-scheme-change"));
    }
    function mountEntryButton() {
      const presetSelect = quickUI.select("settings_preset_openai");
      const section = presetSelect?.closest("#openai_api-presets");
      const actions = section?.querySelector(".standoutHeader > .flex-container.gap3px");
      if (!actions) return false;
      const stale = actions.querySelector(ENTRY_SELECTOR);
      if (stale) stale.remove();
      const button = quickUI.button("\u65B9\u6848", () => {
        void openModal();
      }, "margin0 menu_button");
      button.type = "button";
      button.dataset.tlePresetSchemeEntry = "true";
      Object.defineProperty(button, "tlePresetSchemes", { configurable: true, get: readLegacyBridge });
      button.title = "\u7BA1\u7406\u9884\u8BBE\u63A8\u7406\u683C\u5F0F\u4E0E\u6761\u76EE\u542F\u7528\u65B9\u6848";
      button.setAttribute("aria-label", "\u65B9\u6848");
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-expanded", "false");
      const icon = quickUI.node("i", "fa-solid fa-sliders");
      icon.setAttribute("aria-hidden", "true");
      const label = quickUI.node("span", "", "\u65B9\u6848");
      button.replaceChildren(icon, label);
      const connectionBinding = actions.querySelector("#bind_preset_to_connection")?.closest("label");
      actions.insertBefore(button, connectionBinding || actions.firstChild);
      entryButton = button;
      notifyStation();
      return true;
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      renderSequence++;
      for (const close of [...activePopupClosers]) close();
      modalState?.root?.remove();
      modalState = null;
      entryButton?.setAttribute("aria-expanded", "false");
      unregisterManager?.();
      unregisterManager = null;
      if (entryButton) delete entryButton.tlePresetSchemes;
      entryButton?.remove();
      notifyStation();
      legacyBridge = null;
      entryButton = null;
      try {
        deactivateBindings?.();
      } catch {
      }
      deactivateBindings = null;
      return true;
    }
    try {
      deactivateBindings = resourceCatalog.activatePresetBindings();
      if (useService) unregisterManager = resourceCatalog.registerPresetSchemeManager(schemeManager);
      if (!mountEntryButton()) {
        console.warn("[\u9884\u8BBE\u65B9\u6848] \u672A\u627E\u5230\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u6807\u9898\u680F\uFF0C\u672A\u6CE8\u5165\u65B9\u6848\u5165\u53E3\u3002");
      }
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
    version: "1.0.29",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    engineToggle: Object.freeze({
      version: 1,
      section: "preset-scheme",
      label: "\u9884\u8BBE\u63A8\u7406\u914D\u5957",
      help: "\u9ED8\u8BA4\u5F00\u542F\u3002\u4E3A\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u7ED1\u5B9A\u63A8\u7406\u683C\u5F0F\uFF0C\u5207\u6362\u9884\u8BBE\u65F6\u81EA\u52A8\u5E94\u7528\uFF0C\u652F\u6301\u76F4\u63A5\u65B0\u5EFA\u539F\u751F\u63A8\u7406\u683C\u5F0F\u3002\u5173\u95ED\u540E\u505C\u6B62\u81EA\u52A8\u5E94\u7528\u5E76\u79FB\u9664\u5165\u53E3\uFF0C\u4FDD\u7559\u5DF2\u6709\u683C\u5F0F\u53CA\u7ED1\u5B9A\u3002"
    }),
    permissions: [
      "service:session-pages",
      "service:resource-catalog",
      "service:quick-ui"
    ],
    init: createPresetCompanionModule
  });
  return __toCommonJS(entry_exports);
})();
