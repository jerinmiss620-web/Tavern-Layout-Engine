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

  // runtime/features/navigation/workspace-header.js
  function makeElement(document, tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== void 0) element.textContent = String(text);
    return element;
  }
  function createDialog({ document, body, signal, id, title, placeholder, trigger, autoFocus = true, onClose }) {
    const overlay = makeElement(document, "div", "tle-v3-command-overlay");
    overlay.id = id + "-overlay";
    overlay.hidden = true;
    const dialog = makeElement(document, "section", "tle-v3-command-dialog");
    dialog.id = id;
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", title);
    const header = makeElement(document, "header", "tle-v3-command-header");
    header.appendChild(makeElement(document, "strong", "", title));
    const close = makeElement(document, "button", "menu_button menu_button_icon");
    close.type = "button";
    close.setAttribute("aria-label", "\u5173\u95ED");
    close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
    header.appendChild(close);
    const input = makeElement(document, "input", "text_pole tle-v3-command-input");
    input.type = "search";
    input.placeholder = placeholder;
    input.autocomplete = "off";
    input.spellcheck = false;
    const results = makeElement(document, "div", "tle-v3-command-results");
    dialog.append(header, input, results);
    overlay.appendChild(dialog);
    body.appendChild(overlay);
    function hide(restoreFocus = false) {
      overlay.hidden = true;
      try {
        onClose?.();
      } catch {
      }
      if (restoreFocus && trigger?.isConnected) {
        try {
          trigger.focus({ preventScroll: true });
        } catch {
          try {
            trigger.focus();
          } catch {
          }
        }
      }
    }
    function show(options = {}) {
      overlay.hidden = false;
      input.value = "";
      const focus = options.focus ?? autoFocus;
      if (focus && typeof input.focus === "function") {
        if (typeof document.defaultView?.requestAnimationFrame === "function") {
          document.defaultView.requestAnimationFrame(() => {
            if (!overlay.hidden) input.focus();
          });
        } else input.focus();
      }
    }
    close.addEventListener("click", () => hide(true), { signal });
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) hide(true);
    }, { signal });
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        hide(true);
      }
    }, { signal });
    return Object.freeze({ overlay, dialog, input, results, open: show, close: hide, destroy() {
      overlay.remove();
    } });
  }
  function createWorkspaceHeader(options = {}) {
    const context = options.context;
    const host = options.host;
    const uiNavigation = options.uiNavigation;
    const holder = options.holder;
    const body = options.body;
    const drawerLabel2 = options.drawerLabel;
    const win = host?.hostWindow;
    const doc = host?.hostDocument;
    if (!context?.signal || !host?.importHostModule || !host?.getNavigationContext || !host?.getLegacyStorageItem || !win || !doc || !holder || !body) {
      throw new Error("[TLE Workspace Header] \u7F3A\u5C11\u5DF2\u9A8C\u8BC1\u7684\u5BBF\u4E3B\u6216\u5BFC\u822A\u670D\u52A1\u3002");
    }
    const { signal } = context;
    const previousOverlay = body.getAttribute("data-tle-v3-overlay");
    const previousDocked = body.getAttribute("data-tle-v3-docked");
    const header = makeElement(doc, "header", "tle-v3-workspace-header");
    header.dataset.tleOwner = "navigation";
    const greeting = makeElement(doc, "button", "tle-v3-header-greeting");
    greeting.type = "button";
    greeting.setAttribute("aria-haspopup", "dialog");
    greeting.title = "Hello, User \xB7 \u5207\u6362 User \u8EAB\u4EFD";
    const greetingLabel = makeElement(doc, "span", "tle-v3-header-greeting-label", "Hello, User.");
    const greetingIcon = makeElement(doc, "i", "fa-solid fa-chevron-down");
    greetingIcon.setAttribute("aria-hidden", "true");
    greeting.append(greetingLabel, greetingIcon);
    const actions = makeElement(doc, "div", "tle-v3-header-actions");
    const searchButton = makeElement(doc, "button", "tle-v3-header-action");
    searchButton.type = "button";
    searchButton.title = "\u5168\u5C40\u641C\u7D22";
    searchButton.setAttribute("aria-label", "\u5168\u5C40\u641C\u7D22");
    searchButton.innerHTML = '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>';
    const dockButton = makeElement(doc, "button", "tle-v3-header-action");
    dockButton.type = "button";
    dockButton.title = "\u505C\u9760\u4FA7\u8FB9\u5BFC\u822A";
    dockButton.setAttribute("aria-label", "\u505C\u9760\u4FA7\u8FB9\u5BFC\u822A");
    dockButton.innerHTML = '<i class="fa-solid fa-thumbtack" aria-hidden="true"></i>';
    const hamburger = makeElement(doc, "button", "tle-v3-header-action");
    hamburger.type = "button";
    hamburger.title = "\u5C55\u5F00\u6216\u6536\u8D77\u4FA7\u8FB9\u5BFC\u822A";
    hamburger.setAttribute("aria-label", "\u5C55\u5F00\u6216\u6536\u8D77\u4FA7\u8FB9\u5BFC\u822A");
    hamburger.innerHTML = '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
    actions.append(searchButton, dockButton, hamburger);
    header.append(greeting, actions);
    holder.insertBefore(header, holder.firstChild);
    const searchDialog = createDialog({
      document: doc,
      body,
      signal,
      id: "tle-v3-global-search",
      title: "\u5168\u5C40\u641C\u7D22",
      placeholder: "\u641C\u7D22\u8BBE\u7F6E\u3001\u529F\u80FD\u3001\u89D2\u8272\u3001User \u8EAB\u4EFD\u3001\u9884\u8BBE\u4E0E\u6B63\u5219\u2026",
      trigger: searchButton,
      onClose: () => searchButton.setAttribute("aria-expanded", "false")
    });
    const personaDialog = createDialog({
      document: doc,
      body,
      signal,
      id: "tle-v3-persona-picker",
      title: "\u5207\u6362 User \u8EAB\u4EFD",
      placeholder: "\u641C\u7D22 User \u8EAB\u4EFD\u2026",
      trigger: greeting,
      autoFocus: false
    });
    function readLegacy(key, fallback = null) {
      try {
        const value = host.getLegacyStorageItem(key);
        return value == null ? fallback : value;
      } catch {
        return fallback;
      }
    }
    function readBooleanSetting(name, legacyKey, fallback) {
      const stored = context.settings.get(name, null);
      if (stored === true || stored === "true") return true;
      if (stored === false || stored === "false") return false;
      const legacy = readLegacy(legacyKey, null);
      return legacy == null ? fallback : legacy === "true";
    }
    let docked = readBooleanSetting("docked", "tle.navigationDocked", false);
    let pcHamburgerEnabled = readBooleanSetting("pcHamburgerEnabled", "tle.pcHamburgerEnabled", false);
    let globalSearchEnabled = readBooleanSetting("globalSearchEnabled", "tle.globalSearch.enabled", true);
    let overlayOpen = true;
    let personaData = null;
    let searchEntries = [];
    let searchGeneration = 0;
    function getContext() {
      try {
        return host.getNavigationContext();
      } catch {
        return null;
      }
    }
    function updateGreeting() {
      const current = getContext();
      const name = String(current?.name1 || doc.querySelector("#your_name")?.value || doc.querySelector("#your_name")?.textContent || "User").trim() || "User";
      greetingLabel.textContent = "Hello, " + name + ".";
      greeting.title = "Hello, " + name + " \xB7 \u5207\u6362 User \u8EAB\u4EFD";
      greeting.setAttribute("aria-label", "Hello, " + name + "\uFF0C\u5207\u6362 User \u8EAB\u4EFD");
    }
    async function getPersonaData() {
      if (personaData) return personaData;
      const current = getContext();
      let personaModule = {};
      let powerUser = current?.powerUserSettings || {};
      try {
        personaModule = await host.importHostModule("/scripts/personas.js");
      } catch {
      }
      try {
        const powerModule = await host.importHostModule("/scripts/power-user.js");
        powerUser = powerModule?.power_user || powerUser;
      } catch {
      }
      const raw = powerUser?.personas || current?.powerUserSettings?.personas || {};
      const descriptions = powerUser?.persona_descriptions || current?.powerUserSettings?.persona_descriptions || {};
      const entries = Object.entries(raw).map(([key, value]) => {
        const detail = descriptions?.[key] || {};
        const name = String(value || "\u672A\u547D\u540D\u8EAB\u4EFD");
        const remark = String(detail.title || "").trim();
        const description = String(detail.description || "");
        return {
          id: String(key),
          avatar: String(key),
          name,
          detail: "\u5907\u6CE8\uFF1A" + (remark || "\u672A\u586B\u5199"),
          search: [remark, description].filter(Boolean).join(" ")
        };
      }).filter((item) => item.avatar && item.name);
      personaData = {
        personaModule,
        powerUser,
        entries,
        current: String(personaModule?.user_avatar || powerUser?.user_avatar || "")
      };
      return personaData;
    }
    async function choosePersona(item) {
      const data = await getPersonaData();
      const setter = data.personaModule?.setUserAvatar;
      if (typeof setter !== "function") throw new Error("\u5F53\u524D\u9152\u9986\u6CA1\u6709\u63D0\u4F9B User \u8EAB\u4EFD\u5207\u6362\u63A5\u53E3\u3002");
      if (!data.entries.some((entry) => entry.avatar === item.avatar)) {
        personaData = null;
        throw new Error("\u8BE5 User \u8EAB\u4EFD\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u5217\u8868\u3002");
      }
      await setter(item.avatar);
      data.current = item.avatar;
      personaDialog.close(true);
      updateGreeting();
    }
    function renderPersonaResults() {
      const query = String(personaDialog.input.value || "").trim().toLocaleLowerCase();
      const entries = (personaData?.entries || []).filter((item) => !query || (item.name + " " + item.avatar + " " + (item.detail || "") + " " + (item.search || "")).toLocaleLowerCase().includes(query));
      personaDialog.results.replaceChildren();
      if (!entries.length) {
        personaDialog.results.appendChild(makeElement(
          doc,
          "div",
          "tle-v3-command-empty",
          personaData?.entries?.length ? "\u6CA1\u6709\u5339\u914D\u7684 User \u8EAB\u4EFD\u3002" : "\u5F53\u524D\u9152\u9986\u6CA1\u6709\u53EF\u7528\u7684 User \u8EAB\u4EFD\u3002"
        ));
        return;
      }
      for (const item of entries) {
        const button = makeElement(doc, "button", "tle-v3-command-result");
        button.type = "button";
        const copy = makeElement(doc, "span", "tle-v3-command-result-copy");
        copy.append(
          makeElement(doc, "strong", "", item.name),
          makeElement(doc, "small", "", item.detail || (item.avatar === personaData.current ? "\u5F53\u524D\u8EAB\u4EFD" : "User \u8EAB\u4EFD"))
        );
        const icon = makeElement(doc, "i", item.avatar === personaData.current ? "fa-solid fa-check" : "fa-solid fa-user");
        icon.setAttribute("aria-hidden", "true");
        button.append(copy, icon);
        button.addEventListener("click", () => {
          void choosePersona(item).catch((error) => host.notify?.("error", error?.message || "\u5207\u6362 User \u8EAB\u4EFD\u5931\u8D25\u3002"));
        }, { signal });
        personaDialog.results.appendChild(button);
      }
    }
    async function openPersonaPicker() {
      try {
        await getPersonaData();
        renderPersonaResults();
        personaDialog.open();
        renderPersonaResults();
      } catch (error) {
        host.notify?.("error", error?.message || "\u65E0\u6CD5\u8BFB\u53D6 User \u8EAB\u4EFD\u5217\u8868\u3002");
      }
    }
    function openDrawer(target) {
      const node = typeof target === "string" ? doc.querySelector(target) : target;
      const drawer = node?.closest?.(".drawer");
      const toggle = drawer?.querySelector(":scope > .drawer-toggle");
      if (!toggle) return false;
      const panel = drawer.querySelector(":scope > .drawer-content");
      if (panel?.classList.contains("openDrawer")) return true;
      toggle.click();
      return true;
    }
    async function buildSearchEntries() {
      const entries = [];
      for (const item of uiNavigation.list()) {
        entries.push({
          id: "nav:" + item.id,
          label: item.label,
          detail: "TLE \u529F\u80FD",
          action: () => uiNavigation.activate(item.id, { source: "global-search" })
        });
      }
      const drawers = [...holder.querySelectorAll(":scope > .drawer")];
      for (const [index, drawer] of drawers.entries()) {
        const label = drawerLabel2(drawer, index);
        entries.push({
          id: "drawer:" + index,
          label,
          detail: "\u9152\u9986\u539F\u751F\u9762\u677F",
          action: () => openDrawer(drawer.querySelector(":scope > .drawer-content"))
        });
      }
      const current = getContext();
      const characters = Array.isArray(current?.characters) ? current.characters : [];
      for (const [index, character] of characters.entries()) {
        if (!character?.name || !character?.avatar) continue;
        entries.push({
          id: "character:" + index,
          label: character.name,
          detail: "\u89D2\u8272",
          action: async () => {
            const script = await host.importHostModule("/script.js");
            if (script.isGenerating?.()) throw new Error("\u8BF7\u7B49\u5F85\u5F53\u524D\u751F\u6210\u7ED3\u675F\u540E\u518D\u5207\u6362\u89D2\u8272\u3002");
            await script.selectCharacterById(index);
            script.setActiveCharacter?.(character.avatar);
            script.saveSettingsDebounced?.();
          }
        });
      }
      const groups = Array.isArray(current?.groups) ? current.groups : [];
      for (const group of groups) {
        if (!group?.name || group.id == null) continue;
        entries.push({
          id: "group:" + group.id,
          label: group.name,
          detail: "\u7FA4\u7EC4",
          action: async () => {
            const script = await host.importHostModule("/script.js");
            if (script.isGenerating?.()) throw new Error("\u8BF7\u7B49\u5F85\u5F53\u524D\u751F\u6210\u7ED3\u675F\u540E\u518D\u5207\u6362\u7FA4\u7EC4\u3002");
            const groupModule = await host.importHostModule("/scripts/group-chats.js");
            await groupModule.openGroupById(String(group.id));
            script.setActiveGroup?.(String(group.id));
            script.saveSettingsDebounced?.();
          }
        });
      }
      try {
        const data = await getPersonaData();
        for (const persona of data.entries) {
          entries.push({
            id: "persona:" + persona.id,
            label: persona.name,
            detail: "User \u8EAB\u4EFD",
            action: () => choosePersona(persona)
          });
        }
      } catch {
      }
      const presetSelects = [
        "#settings_preset_openai",
        "#settings_preset_textgenerationwebui",
        "#settings_preset",
        "#context_presets",
        "#instruct_presets",
        "#sysprompt_select",
        "#reasoning_select"
      ];
      for (const selector of presetSelects) {
        const select = doc.querySelector(selector);
        if (!select || select.tagName !== "SELECT") continue;
        for (const option of [...select.options]) {
          if (!option.value || !option.textContent?.trim()) continue;
          entries.push({
            id: "preset:" + selector + ":" + option.value,
            label: option.textContent.trim(),
            detail: "\u9884\u8BBE",
            action: () => {
              openDrawer(select);
              select.value = option.value;
              select.dispatchEvent(new win.Event("change", { bubbles: true }));
            }
          });
        }
      }
      const worldSelect = doc.querySelector("#world_editor_select, #WorldInfo #world_info, #world_info");
      if (worldSelect?.tagName === "SELECT") {
        for (const option of [...worldSelect.options]) {
          if (!option.value || !option.textContent?.trim()) continue;
          entries.push({
            id: "world:" + option.value,
            label: option.textContent.trim(),
            detail: "\u4E16\u754C\u4E66",
            action: () => {
              openDrawer(worldSelect);
              worldSelect.value = option.value;
              worldSelect.dispatchEvent(new win.Event("change", { bubbles: true }));
            }
          });
        }
      }
      const currentCharacter = current?.characters?.[Number(current?.characterId)] || null;
      const regexGroups = [
        ["saved_regex_scripts", "\u5168\u5C40\u6B63\u5219", current?.regex?.global],
        ["saved_scoped_scripts", "\u5F53\u524D\u89D2\u8272\u6B63\u5219", currentCharacter?.data?.extensions?.regex_scripts]
      ];
      for (const [container, detail, rules] of regexGroups) {
        for (const rule of Array.isArray(rules) ? rules : []) {
          const name = String(rule?.scriptName || "").trim();
          if (!name) continue;
          const row = [...doc.querySelectorAll("#" + container + " .regex-script-label")].find((node) => (node.querySelector(".regex_script_name")?.textContent || "").trim() === name);
          entries.push({
            id: "regex:" + container + ":" + String(rule.id || name),
            label: name,
            detail,
            search: "regex \u6B63\u5219\u8868\u8FBE\u5F0F",
            action: () => {
              const drawer = doc.querySelector("#rm_extensions_block, #extensions_settings");
              if (drawer) openDrawer(drawer);
              row?.scrollIntoView?.({ block: "center", behavior: "instant" });
            }
          });
        }
      }
      for (const row of doc.querySelectorAll("#regex_container .regex-script-label")) {
        const container = row.closest("#saved_regex_scripts, #saved_scoped_scripts, #saved_preset_scripts");
        const name = row.querySelector(".regex_script_name")?.textContent?.trim() || row.getAttribute("title") || "";
        if (!container || !name) continue;
        entries.push({
          id: "regex:" + (container.id || "regex") + ":" + (row.id || name),
          label: name,
          detail: container.id === "saved_scoped_scripts" ? "\u5F53\u524D\u89D2\u8272\u6B63\u5219" : container.id === "saved_preset_scripts" ? "\u5F53\u524D\u9884\u8BBE\u6B63\u5219" : "\u5168\u5C40\u6B63\u5219",
          action: () => {
            const drawer = doc.querySelector("#rm_extensions_block, #extensions_settings");
            if (drawer) openDrawer(drawer);
            row.scrollIntoView?.({ block: "center", behavior: "instant" });
          }
        });
      }
      const panelNames = /* @__PURE__ */ new Map([
        ["left-nav-panel", "\u9884\u8BBE\u7BA1\u7406"],
        ["rm_api_block", "API \u8FDE\u63A5\u914D\u7F6E"],
        ["AdvancedFormatting", "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E"],
        ["advanced_formatting", "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E"],
        ["WorldInfo", "\u4E16\u754C\u4E66\u7BA1\u7406"],
        ["user-settings-block", "\u7528\u6237\u8BBE\u7F6E"],
        ["rm_extensions_block", "\u6269\u5C55\u7A0B\u5E8F"],
        ["extensions_settings", "\u6269\u5C55\u7A0B\u5E8F"],
        ["PersonaManagement", "User \u8EAB\u4EFD\u7BA1\u7406"],
        ["right-nav-panel", "\u89D2\u8272\u7BA1\u7406"]
      ]);
      for (const [panelId, panelName] of panelNames) {
        const root = doc.getElementById(panelId);
        if (!root) continue;
        for (const control of root.querySelectorAll('input[id]:not([type="hidden"]):not([type="password"]):not([type="file"]), select[id], textarea[id], button[id], [role="button"][id]')) {
          if (control.closest(".popup, #tle-v3-global-search, #tle-v3-persona-picker")) continue;
          const label = doc.querySelector('label[for="' + control.id.replace(/"/g, '\\"') + '"]') || control.closest("label");
          const title = String(label?.textContent || control.getAttribute("aria-label") || control.getAttribute("title") || control.getAttribute("placeholder") || "").replace(/\s+/g, " ").trim();
          if (!title || title.length > 120) continue;
          entries.push({
            id: "setting:" + panelId + ":" + control.id,
            label: title,
            detail: panelName + "\u8BBE\u7F6E",
            action: () => {
              openDrawer(control);
              control.scrollIntoView?.({ block: "center", behavior: "instant" });
              if (typeof control.focus === "function") control.focus({ preventScroll: true });
            }
          });
        }
      }
      return entries;
    }
    async function renderSearchResults() {
      const generation = ++searchGeneration;
      const query = String(searchDialog.input.value || "").trim().toLocaleLowerCase();
      try {
        const entries = await buildSearchEntries();
        if (generation !== searchGeneration || searchDialog.overlay.hidden) return;
        const tokens = query.split(/\s+/).filter(Boolean);
        searchEntries = entries.filter((item) => {
          const haystack = (item.label + " " + item.detail + " " + (item.search || "")).toLocaleLowerCase();
          return !tokens.length || tokens.every((token) => haystack.includes(token));
        });
        searchDialog.results.replaceChildren();
        if (!searchEntries.length) {
          searchDialog.results.appendChild(makeElement(doc, "div", "tle-v3-command-empty", "\u6CA1\u6709\u5339\u914D\u7684\u529F\u80FD\u6216\u9879\u76EE\u3002"));
          return;
        }
        for (const [index, item] of searchEntries.entries()) {
          const button = makeElement(doc, "button", "tle-v3-command-result");
          button.type = "button";
          button.dataset.searchResult = String(index);
          const copy = makeElement(doc, "span", "tle-v3-command-result-copy");
          copy.append(
            makeElement(doc, "strong", "", item.label),
            makeElement(doc, "small", "", item.detail)
          );
          button.append(copy, makeElement(doc, "i", "fa-solid fa-arrow-up-right-from-square"));
          searchDialog.results.appendChild(button);
        }
      } catch (error) {
        searchDialog.results.replaceChildren(makeElement(
          doc,
          "div",
          "tle-v3-command-empty",
          error?.message || "\u641C\u7D22\u7D22\u5F15\u6682\u65F6\u4E0D\u53EF\u7528\u3002"
        ));
      }
    }
    async function activateSearchResult(index) {
      const item = searchEntries[index];
      if (!item) return;
      searchDialog.close(true);
      try {
        await item.action();
      } catch (error) {
        host.notify?.("error", error?.message || "\u6267\u884C\u641C\u7D22\u7ED3\u679C\u5931\u8D25\u3002");
      }
      updateGreeting();
    }
    function isMobile() {
      try {
        if (typeof win.matchMedia === "function" && win.matchMedia("(max-width: 1000px)")?.matches) return true;
      } catch {
      }
      return Number(win.innerWidth || 0) > 0 && Number(win.innerWidth) <= 1e3;
    }
    function supportsHamburgerNavigation() {
      return isMobile() || pcHamburgerEnabled;
    }
    function usesHamburger() {
      return supportsHamburgerNavigation() && !docked;
    }
    function closeNativeDrawers() {
      const openDrawers = holder.querySelectorAll(":scope > .drawer > .drawer-content.openDrawer:not(.pinnedOpen)");
      for (const content of openDrawers) {
        content.closest(".drawer")?.querySelector(":scope > .drawer-toggle")?.click();
      }
    }
    function applyDock() {
      body.dataset.tleV3Docked = String(docked);
      dockButton.hidden = !(supportsHamburgerNavigation() || docked);
      dockButton.setAttribute("aria-pressed", String(docked));
      dockButton.title = docked ? "\u505C\u9760\u4FA0\uFF1A\u5DF2\u505C\u9760\uFF0C\u70B9\u51FB\u53D6\u6D88\u505C\u9760" : "\u505C\u9760\u4FA0\uFF1A\u56FA\u5B9A\u4FA7\u8FB9\u5BFC\u822A\u680F";
      dockButton.setAttribute("aria-label", docked ? "\u53D6\u6D88\u505C\u9760\u4FA7\u8FB9\u5BFC\u822A\u680F" : "\u505C\u9760\u4FA7\u8FB9\u5BFC\u822A\u680F");
      dockButton.classList.toggle("active", docked);
    }
    function applyOverlay(open) {
      const mode = usesHamburger();
      overlayOpen = mode ? Boolean(open) : true;
      if (mode) body.dataset.tleV3Overlay = overlayOpen ? "open" : "closed";
      else body.removeAttribute("data-tle-v3-overlay");
      if (overlayOpen) actions.appendChild(hamburger);
      else body.appendChild(hamburger);
      hamburger.classList.toggle("tle-v3-floating-hamburger", !overlayOpen);
      hamburger.hidden = !mode;
      hamburger.setAttribute("aria-expanded", String(overlayOpen));
      hamburger.title = overlayOpen ? "\u6536\u8D77\u5BFC\u822A" : "\u5C55\u5F00\u5BFC\u822A";
      hamburger.setAttribute("aria-label", hamburger.title);
      hamburger.innerHTML = overlayOpen ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i>' : '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
    }
    function setPcHamburgerEnabled(enabled) {
      pcHamburgerEnabled = Boolean(enabled);
      context.settings.set("pcHamburgerEnabled", pcHamburgerEnabled);
      try {
        host.setLegacyStorageItem("tle.pcHamburgerEnabled", String(pcHamburgerEnabled));
      } catch {
      }
      if (!pcHamburgerEnabled && !isMobile()) overlayOpen = false;
      applyDock();
      applyOverlay(overlayOpen);
      return pcHamburgerEnabled;
    }
    function setGlobalSearchEnabled(enabled) {
      globalSearchEnabled = Boolean(enabled);
      context.settings.set("globalSearchEnabled", globalSearchEnabled);
      try {
        host.setLegacyStorageItem("tle.globalSearch.enabled", String(globalSearchEnabled));
      } catch {
      }
      searchButton.hidden = !globalSearchEnabled;
      body.toggleAttribute("data-tle-search-available", globalSearchEnabled);
      if (!globalSearchEnabled && !searchDialog.overlay.hidden) searchDialog.close(false);
      return globalSearchEnabled;
    }
    function getSettings() {
      return Object.freeze({ pcHamburgerEnabled, globalSearchEnabled, docked, overlayOpen });
    }
    greeting.addEventListener("click", () => void openPersonaPicker(), { signal });
    searchButton.hidden = !globalSearchEnabled;
    body.toggleAttribute("data-tle-search-available", globalSearchEnabled);
    searchButton.addEventListener("click", () => {
      if (!globalSearchEnabled) return;
      if (!personaDialog.overlay.hidden) personaDialog.close(false);
      closeNativeDrawers();
      searchButton.setAttribute("aria-expanded", "true");
      searchDialog.open();
      void renderSearchResults();
      if (usesHamburger() && overlayOpen) applyOverlay(false);
    }, { signal });
    dockButton.addEventListener("click", () => {
      docked = !docked;
      context.settings.set("docked", docked);
      try {
        host.setLegacyStorageItem("tle.navigationDocked", String(docked));
      } catch {
      }
      applyDock();
      if (docked) closeNativeDrawers();
      applyOverlay(false);
    }, { signal });
    hamburger.addEventListener("click", () => {
      if (!overlayOpen) closeNativeDrawers();
      applyOverlay(!overlayOpen);
    }, { signal });
    searchDialog.input.addEventListener("input", () => void renderSearchResults(), { signal });
    searchDialog.results.addEventListener("click", (event) => {
      const button = event.target?.closest?.("[data-search-result]");
      if (!button || !searchDialog.results.contains(button)) return;
      void activateSearchResult(Number(button.dataset.searchResult));
    }, { signal });
    personaDialog.input.addEventListener("input", renderPersonaResults, { signal });
    win.addEventListener("resize", () => {
      applyDock();
      applyOverlay(overlayOpen);
    }, { signal });
    updateGreeting();
    applyDock();
    applyOverlay(true);
    return Object.freeze({
      header,
      updateGreeting,
      openSearch() {
        searchDialog.open();
        void renderSearchResults();
      },
      openPersonaPicker,
      setPcHamburgerEnabled,
      setGlobalSearchEnabled,
      getSettings,
      isHamburgerActive: usesHamburger,
      isOverlayOpen() {
        return overlayOpen;
      },
      setOverlayOpen(open) {
        applyOverlay(open);
        return overlayOpen;
      },
      isSearchOpen() {
        return !searchDialog.overlay.hidden;
      },
      destroy() {
        searchGeneration++;
        searchDialog.destroy();
        personaDialog.destroy();
        header.remove();
        hamburger.remove();
        if (previousOverlay === null) body.removeAttribute("data-tle-v3-overlay");
        else body.setAttribute("data-tle-v3-overlay", previousOverlay);
        if (previousDocked === null) body.removeAttribute("data-tle-v3-docked");
        else body.setAttribute("data-tle-v3-docked", previousDocked);
      }
    });
  }

  // runtime/features/navigation/index.js
  var STYLE_ID = "tle-v3-navigation-style";
  var MODE_SET = /* @__PURE__ */ new Set(["icons", "labels", "info"]);
  var STYLE = `
/* Keep the 68px rail for icon-only mode. Text modes must allocate real label space.
   The rail is fixed-position, so widening it does not reflow the reading column. */
body[data-tle-v3-nav] {
  --tle-v3-rail-width: min(var(--layout-nav-width, 68px), calc(100vw - 16px));
  --tle-v3-item-size: 44px;
}
body[data-tle-v3-nav="labels"] {
  --tle-v3-rail-width: min(var(--layout-nav-label-width, 184px), calc(100vw - 16px));
}
body[data-tle-v3-nav="info"] {
  --tle-v3-rail-width: min(var(--layout-nav-info-width, 232px), calc(100vw - 16px));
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
.tle-v3-nav-items[data-placement="before-info"],
.tle-v3-nav-items[data-placement="after-info"] { position: relative; }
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
.tle-v3-nav-item > .tle-engine-mark { display: grid; flex: 0 0 30px; place-items: center; width: 30px; height: 30px; }
.tle-v3-nav-item > .tle-engine-mark svg { display: block; width: 100%; height: 100%; overflow: visible; }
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

body[data-tle-v3-nav] #top-settings-holder { transition: transform .18s ease; }
body[data-tle-v3-nav][data-tle-v3-overlay="closed"] #top-settings-holder,
body[data-tle-v3-nav][data-tle-v3-overlay="closed"] #top-bar {
  transform: translateX(-110%) !important;
  pointer-events: none !important;
}
body[data-tle-v3-nav][data-tle-v3-docked="true"] #top-settings-holder { transform: none !important; }
.tle-v3-workspace-header {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  gap: 2px;
  width: 100%;
  min-width: 0;
  padding: 0 1px 3px;
  box-sizing: border-box;
}
.tle-v3-header-greeting,
.tle-v3-header-action {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: auto;
  min-width: 0;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  cursor: pointer;
}
.tle-v3-header-greeting { flex: 0 0 25px; justify-content: flex-start; min-width: 0; width: 100%; height: 25px; padding: 0 4px; }
.tle-v3-header-greeting > i,
.tle-v3-header-action > i { display: grid; flex: 0 0 18px; place-items: center; font-size: 14px; }
.tle-v3-header-action[hidden],
.tle-v3-floating-hamburger[hidden] { display: none !important; }
.tle-v3-header-greeting-label {
  display: block;
  min-width: 0;
  overflow: hidden;
  font-size: .68em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
body[data-tle-v3-nav="labels"] .tle-v3-header-greeting-label,
body[data-tle-v3-nav="info"] .tle-v3-header-greeting-label { display: block; }
.tle-v3-header-actions { display: flex; flex: 0 0 24px; align-items: center; justify-content: space-between; gap: 1px; width: 100%; }
.tle-v3-header-greeting:hover,
.tle-v3-header-action:hover,
.tle-v3-header-greeting:focus-visible,
.tle-v3-header-action:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent);
  outline: none;
}
.tle-v3-floating-hamburger {
  position: fixed !important;
  inset: calc(env(safe-area-inset-top, 0px) + 8px) auto auto 8px !important;
  z-index: 3020 !important;
  display: grid !important;
  flex: 0 0 36px !important;
  width: 36px !important;
  min-width: 36px !important;
  height: 36px !important;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 28%)) !important;
  border-radius: 10px !important;
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeChatTintColor, #28232b)) !important;
  box-shadow: 0 3px 14px rgb(0 0 0 / 18%);
}
.tle-v3-command-overlay {
  position: fixed;
  inset: 0;
  z-index: 10070;
  display: grid;
  place-items: start center;
  padding: max(8vh, env(safe-area-inset-top, 0px) + 12px) 10px 12px;
  background: rgb(0 0 0 / 38%);
  box-sizing: border-box;
}
.tle-v3-command-overlay[hidden] { display: none !important; }
.tle-v3-command-dialog {
  display: flex;
  flex-direction: column;
  gap: 9px;
  width: min(560px, calc(100vw - 20px));
  max-height: min(78dvh, 720px);
  padding: 12px;
  overflow: hidden;
  color: var(--SmartThemeBodyColor, inherit);
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeChatTintColor, #28232b));
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 24%));
  border-radius: 13px;
  box-shadow: 0 14px 48px rgb(0 0 0 / 32%);
}
.tle-v3-command-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tle-v3-command-header strong { font-size: .95rem; }
.tle-v3-command-input { width: 100%; min-width: 0; box-sizing: border-box; }
.tle-v3-command-results { display: grid; gap: 4px; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.tle-v3-command-result {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-width: 0;
  padding: 9px 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 16%));
  border-radius: 8px;
  color: inherit;
  background: transparent;
  text-align: start;
  cursor: pointer;
}
.tle-v3-command-result:hover,
.tle-v3-command-result:focus-visible {
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 10%, transparent);
  outline: none;
}
.tle-v3-command-result-copy { display: grid; gap: 2px; min-width: 0; }
.tle-v3-command-result-copy strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .88em; }
.tle-v3-command-result-copy small { opacity: .62; font-size: .75em; }
.tle-v3-command-empty { padding: 14px 8px; text-align: center; opacity: .66; font-size: .84em; }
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
    const beforeInfoItems = doc.createElement("div");
    beforeInfoItems.className = "tle-v3-nav-items";
    beforeInfoItems.dataset.tleOwner = "navigation";
    beforeInfoItems.dataset.placement = "before-info";
    const afterInfoItems = doc.createElement("div");
    afterInfoItems.className = "tle-v3-nav-items";
    afterInfoItems.dataset.tleOwner = "navigation";
    afterInfoItems.dataset.placement = "after-info";
    holder.append(beforeInfoItems, afterInfoItems);
    const workspaceHeader = createWorkspaceHeader({
      context,
      host,
      uiNavigation,
      holder,
      body,
      drawerLabel
    });
    const NAV_EDGE_SWIPE_KEY = "tle.navigation.edgeSwipe";
    const NAV_WIDTH_KEY = "tle.sidebarInfo.navWidth";
    function readStoredBoolean(key, fallback) {
      try {
        const value = host.getLegacyStorageItem(key);
        return value == null ? fallback : value === "true";
      } catch {
        return fallback;
      }
    }
    function readStoredWidth() {
      try {
        const value = Number(host.getLegacyStorageItem(NAV_WIDTH_KEY));
        return Number.isFinite(value) && value >= 160 && value <= 420 ? value : 220;
      } catch {
        return 220;
      }
    }
    let railWidth = readStoredWidth();
    let edgeSwipeEnabled = readStoredBoolean(NAV_EDGE_SWIPE_KEY, false);
    let edgeSwipeController = null;
    const previousLabelWidth = body.style.getPropertyValue("--layout-nav-label-width");
    const previousInfoWidth = body.style.getPropertyValue("--layout-nav-info-width");
    const previousRequestedWidth = body.style.getPropertyValue("--tle-requested-width");
    function applyRailWidth() {
      body.style.setProperty("--layout-nav-label-width", railWidth + "px");
      body.style.setProperty("--layout-nav-info-width", railWidth + "px");
      body.style.setProperty("--tle-requested-width", uiNavigation.getMode() === "icons" ? "68px" : railWidth + "px");
    }
    function setRailWidth(value) {
      const next = Number(value);
      if (!Number.isFinite(next) || next < 160 || next > 420) return false;
      railWidth = Math.round(next);
      try {
        host.setLegacyStorageItem(NAV_WIDTH_KEY, String(railWidth));
      } catch {
      }
      applyRailWidth();
      return railWidth;
    }
    function ensureRailLayout() {
      const nativeDrawers = [...holder.querySelectorAll(":scope > .drawer")].filter((drawer) => drawer.id !== "tle-organizer-entry" && drawer.dataset.tleOwner !== "navigation");
      const lastNativeDrawer = nativeDrawers.at(-1);
      const header = holder.querySelector(":scope > .tle-v3-workspace-header");
      const anchor = lastNativeDrawer || header;
      const beforeReference = anchor ? anchor.nextSibling : holder.firstChild;
      if (beforeReference !== beforeInfoItems) holder.insertBefore(beforeInfoItems, beforeReference);
      const station = holder.querySelector(":scope > .tle-v3-sidebar-info");
      const stationReference = beforeInfoItems.nextSibling;
      if (station && stationReference !== station) holder.insertBefore(station, stationReference);
      const afterReference = station ? station.nextSibling : beforeInfoItems.nextSibling;
      if (afterReference !== afterInfoItems) holder.insertBefore(afterInfoItems, afterReference);
    }
    function applyMode(mode) {
      const next = MODE_SET.has(mode) ? mode : "icons";
      body.dataset.tleV3Nav = next;
      return next;
    }
    const storedMode = context.settings.get("mode", null);
    let legacyMode = null;
    let legacyDesktopLabels = false;
    try {
      legacyMode = host.getLegacyStorageItem("tle.navigationMode");
    } catch {
    }
    try {
      legacyDesktopLabels = host.getLegacyStorageItem("tle.desktopNavLabels") === "true";
    } catch {
    }
    const initialMode = MODE_SET.has(storedMode) ? storedMode : MODE_SET.has(legacyMode) ? legacyMode : legacyDesktopLabels ? "labels" : "icons";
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
        if (label.title !== value) label.title = value;
      }
    }
    function createTleEngineMark() {
      const mark = doc.createElement("span");
      mark.className = "tle-engine-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.innerHTML = `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
      <defs>
        <linearGradient id="tle-v3-engine-petal" x1="20" y1="14" x2="45" y2="51" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="var(--SmartThemeQuoteColor, #E8C7D4)"/>
          <stop offset=".55" stop-color="var(--SmartThemeQuoteColor, #C994A7)" stop-opacity=".82"/>
          <stop offset="1" stop-color="var(--SmartThemeBodyColor, #986176)" stop-opacity=".72"/>
        </linearGradient>
        <linearGradient id="tle-v3-engine-ring" x1="15" y1="13" x2="49" y2="51" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="var(--SmartThemeQuoteColor, #E8C7D4)"/>
          <stop offset="1" stop-color="var(--SmartThemeBodyColor, #89566A)"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="24" fill="none" stroke="url(#tle-v3-engine-ring)" stroke-width="1.7" opacity=".9"/>
      <circle cx="32" cy="32" r="18.5" fill="none" stroke="currentColor" stroke-opacity=".16"/>
      <g transform="translate(32 32)" fill="url(#tle-v3-engine-petal)">
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z"/>
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(90)"/>
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(180)"/>
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(270)"/>
      </g>
      <rect x="27.5" y="27.5" width="9" height="9" rx="2" transform="rotate(45 32 32)" fill="var(--SmartThemeBodyColor, #FFF4F8)" stroke="var(--SmartThemeQuoteColor, #A9788B)" stroke-width=".8"/>
      <circle cx="49" cy="48" r="4.2" fill="var(--SmartThemeBlurTintColor, #21181D)" stroke="var(--SmartThemeQuoteColor, #C994A7)" stroke-width="1.3"/>
      <circle cx="49" cy="48" r="2" fill="var(--SmartThemeQuoteColor, #E6B5C5)"/>
    </svg>`;
      return mark;
    }
    function renderItems() {
      const items = uiNavigation.list();
      const globalSearchEnabled = workspaceHeader.getSettings().globalSearchEnabled;
      for (const [placement, container] of [
        ["before-info", beforeInfoItems],
        ["after-info", afterInfoItems]
      ]) {
        const existing = new Map([...container.children].map((node) => [node.dataset.navId, node]));
        for (const item of items.filter((entry) => entry.placement === placement && (entry.id !== "organizer" || globalSearchEnabled))) {
          let button = existing.get(item.id);
          if (!button) {
            button = doc.createElement("button");
            button.type = "button";
            button.className = "tle-v3-nav-item";
            button.dataset.navId = item.id;
            button.setAttribute("aria-label", item.label);
            const icon = item.icon === "tle-engine-mark" ? createTleEngineMark() : doc.createElement("i");
            if (icon.tagName.toLowerCase() === "i") icon.className = item.icon;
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
            container.appendChild(button);
          }
          button.querySelector(".tle-v3-nav-label").textContent = item.label;
          button.setAttribute("aria-label", item.label);
          button.title = item.label;
          container.appendChild(button);
          existing.delete(item.id);
        }
        for (const stale of existing.values()) stale.remove();
      }
    }
    function edgeSwipeDirection(start, end, elapsed) {
      if (!start || !end || elapsed > 800 || elapsed < 0) return false;
      const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
      return (start.open ? dx <= -64 : dx >= 64) && Math.abs(dy) <= 38 && Math.abs(dx) >= Math.abs(dy) * 1.8;
    }
    function edgeSwipeAllowed() {
      if (!edgeSwipeEnabled || !workspaceHeader.isHamburgerActive() || workspaceHeader.getSettings().docked || workspaceHeader.isSearchOpen()) return false;
      if (body.hasAttribute("data-tle-external-surface") || body.classList.contains("tle-global-search-open") || body.classList.contains("tle-quick-modal-open") || doc.querySelector("dialog[open], .popup.openDrawer")) return false;
      const nativeGesture = doc.querySelector('#swipe_navigation, [data-setting="swipe_navigation"]');
      if (nativeGesture?.checked) return false;
      for (const drawer of doc.querySelectorAll(".drawer-content.openDrawer:not(.pinnedOpen)")) {
        if (drawer.closest("#top-settings-holder")) continue;
        const style2 = win.getComputedStyle(drawer);
        if (drawer.getClientRects().length && style2.display !== "none" && style2.visibility !== "hidden") return false;
      }
      const viewport = win.visualViewport;
      if (viewport && (viewport.scale > 1.05 || viewport.height < doc.documentElement.clientHeight * 0.75)) return false;
      return true;
    }
    function blockedSwipeTarget(target) {
      if (!target?.closest) return true;
      if (target.closest('input, textarea, select, button, a, [contenteditable], pre, code, table, .swipe_left, .swipe_right, [role="slider"], [data-tle-quick-panel], .popup, dialog, #form_sheld')) return true;
      for (let element = target; element && element !== body; element = element.parentElement) {
        if (element.scrollWidth <= element.clientWidth + 2) continue;
        const overflow = win.getComputedStyle(element).overflowX;
        if (overflow === "auto" || overflow === "scroll") return true;
      }
      return false;
    }
    function syncEdgeSwipe() {
      edgeSwipeController?.abort();
      edgeSwipeController = null;
      if (!edgeSwipeEnabled || context.signal.aborted) return;
      const controller = new win.AbortController();
      edgeSwipeController = controller;
      const listenerOptions = { capture: true, passive: true, signal: controller.signal };
      let start = null;
      const clear = () => {
        start = null;
      };
      const findTouch = (list, identifier) => Array.from(list || []).find((touch) => touch.identifier === identifier);
      doc.addEventListener("touchstart", (event) => {
        clear();
        if (!edgeSwipeAllowed() || event.touches.length !== 1) return;
        const touch = event.touches[0];
        const open = workspaceHeader.isOverlayOpen();
        if (open) {
          if (!event.target?.closest?.("#top-settings-holder")) return;
        } else if (touch.clientX < 0 || touch.clientX > 28) return;
        if (blockedSwipeTarget(event.target)) return;
        start = {
          identifier: touch.identifier,
          clientX: touch.clientX,
          clientY: touch.clientY,
          open,
          time: win.performance?.now?.() ?? Date.now()
        };
      }, listenerOptions);
      doc.addEventListener("touchmove", (event) => {
        if (!start) return;
        const touch = findTouch(event.touches, start.identifier);
        if (event.touches.length !== 1 || !touch) return clear();
        const dx = touch.clientX - start.clientX, dy = touch.clientY - start.clientY;
        if (Math.abs(dy) > 38 || Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.2 || (start.open ? dx > 16 : dx < -16)) clear();
      }, listenerOptions);
      doc.addEventListener("touchend", (event) => {
        const origin = start;
        clear();
        if (!origin || event.touches.length || !edgeSwipeAllowed() || origin.open !== workspaceHeader.isOverlayOpen()) return;
        const touch = findTouch(event.changedTouches, origin.identifier);
        const elapsed = (win.performance?.now?.() ?? Date.now()) - origin.time;
        if (edgeSwipeDirection(origin, touch, elapsed)) workspaceHeader.setOverlayOpen(!origin.open);
      }, listenerOptions);
      doc.addEventListener("touchcancel", clear, listenerOptions);
      win.addEventListener("blur", clear, listenerOptions);
      context.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }
    function setEdgeSwipeEnabled(value) {
      edgeSwipeEnabled = Boolean(value);
      try {
        host.setLegacyStorageItem(NAV_EDGE_SWIPE_KEY, String(edgeSwipeEnabled));
      } catch {
      }
      syncEdgeSwipe();
      return edgeSwipeEnabled;
    }
    function setGlobalSearchEnabled(value) {
      const enabled = workspaceHeader.setGlobalSearchEnabled(value);
      renderItems();
      return enabled;
    }
    function setPcHamburgerEnabled(value) {
      return workspaceHeader.setPcHamburgerEnabled(value);
    }
    function setOverlayOpen(open) {
      return workspaceHeader.setOverlayOpen(Boolean(open));
    }
    function getStatus() {
      return Object.freeze({ mode: uiNavigation.getMode(), ...workspaceHeader.getSettings(), edgeSwipeEnabled, railWidth });
    }
    const unsubscribeItems = uiNavigation.subscribe((change) => {
      if (change.type === "mode") {
        applyMode(change.mode);
        context.settings.set("mode", change.mode);
        try {
          host.setLegacyStorageItem("tle.navigationMode", change.mode);
        } catch {
        }
        applyRailWidth();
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
        ensureRailLayout();
        syncNativeLabels();
        renderItems();
      });
    }
    const observer = new win.MutationObserver((records) => {
      if (records.some((record) => {
        const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        return target !== beforeInfoItems && target !== afterInfoItems && !target?.closest?.(".tle-v3-nav-items");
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
    ensureRailLayout();
    syncNativeLabels();
    renderItems();
    applyRailWidth();
    syncEdgeSwipe();
    const api = Object.freeze({ setGlobalSearchEnabled, setPcHamburgerEnabled, setEdgeSwipeEnabled, setRailWidth, setOverlayOpen, getStatus });
    const dispose = () => {
      edgeSwipeController?.abort();
      edgeSwipeController = null;
      observer.disconnect();
      if (syncFrame) win.cancelAnimationFrame(syncFrame);
      unsubscribeItems();
      unregisterTopBarSurface();
      unregisterNavigationSurface();
      workspaceHeader.destroy();
      beforeInfoItems.remove();
      afterInfoItems.remove();
      holder.querySelectorAll(":scope > .drawer > .tle-v3-drawer-label").forEach((node) => node.remove());
      style.remove();
      if (previousMode === null) body.removeAttribute("data-tle-v3-nav");
      else body.setAttribute("data-tle-v3-nav", previousMode);
      if (previousWidth) body.style.setProperty("--tle-v3-rail-width", previousWidth);
      else body.style.removeProperty("--tle-v3-rail-width");
      if (previousLabelWidth) body.style.setProperty("--layout-nav-label-width", previousLabelWidth);
      else body.style.removeProperty("--layout-nav-label-width");
      if (previousInfoWidth) body.style.setProperty("--layout-nav-info-width", previousInfoWidth);
      else body.style.removeProperty("--layout-nav-info-width");
      if (previousRequestedWidth) body.style.setProperty("--tle-requested-width", previousRequestedWidth);
      else body.style.removeProperty("--tle-requested-width");
    };
    return Object.freeze({ api, dispose });
  }
  var NAVIGATION_PACKAGE = Object.freeze({
    id: "navigation",
    apiVersion: 3,
    dependencies: Object.freeze([]),
    description: "Native left navigation shell with deterministic pre/post Information Station mount slots."
  });

  // runtime/features/navigation/entry.js
  var definition = Object.freeze({
    id: "navigation",
    name: "\u4FA7\u8FB9\u5BFC\u822A",
    version: "1.0.5",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: ["service:host", "service:ui-navigation", "service:ui-surface", "settings:read", "settings:write"],
    init: createNavigationModule
  });
  return __toCommonJS(entry_exports);
})();
