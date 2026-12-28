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
  function createSearchDialog({ document, body, signal, title, placeholder, trigger, onClose }) {
    const overlay = makeElement(document, "section", "tle-global-search-overlay");
    overlay.id = "tle-global-search-panel";
    overlay.hidden = true;
    overlay.setAttribute("aria-label", "\u5168\u5C40\u641C\u7D22");
    overlay.setAttribute("aria-hidden", "true");
    const dialog = makeElement(document, "div", "popup tle-search-surface");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", title);
    const header = makeElement(document, "header", "tle-search-heading");
    const headingCopy = makeElement(document, "div", "tle-search-heading-copy");
    headingCopy.append(
      makeElement(document, "strong", "tle-search-title", title),
      makeElement(document, "span", "tle-search-subtitle", "\u641C\u7D22\u8BBE\u7F6E\u3001\u89D2\u8272\u3001User \u8EAB\u4EFD\u3001\u9884\u8BBE\u4E0E\u6B63\u5219")
    );
    header.appendChild(headingCopy);
    const organizerJump = makeElement(document, "button", "tle-search-organizer-jump");
    organizerJump.type = "button";
    organizerJump.dataset.searchOrganizerJump = "true";
    organizerJump.setAttribute("aria-label", "\u8FDB\u5165\u6574\u7406\u4FA0\u8D44\u6E90\u7BA1\u7406");
    organizerJump.title = "\u8FDB\u5165\u6574\u7406\u4FA0\u8D44\u6E90\u7BA1\u7406";
    organizerJump.innerHTML = '<i class="fa-solid fa-layer-group" aria-hidden="true"></i><span>\u6574\u7406\u4FA0</span>';
    header.appendChild(organizerJump);
    const close = makeElement(document, "button", "tle-search-close");
    close.type = "button";
    close.setAttribute("aria-label", "\u5173\u95ED\u5168\u5C40\u641C\u7D22");
    close.textContent = "\xD7";
    header.appendChild(close);
    const input = makeElement(document, "input", "tle-search-field text_pole");
    input.type = "search";
    input.placeholder = placeholder;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("role", "searchbox");
    input.setAttribute("enterkeyhint", "search");
    input.setAttribute("aria-label", "\u641C\u7D22\u8BBE\u7F6E\u3001\u89D2\u8272\u3001User \u8EAB\u4EFD\u3001\u9884\u8BBE\u548C\u6B63\u5219");
    input.setAttribute("aria-controls", "tle-search-results");
    const inputWrap = makeElement(document, "div", "tle-search-input-wrap tle-search-field-wrap");
    const searchIcon = makeElement(document, "i", "fa-solid fa-magnifying-glass");
    searchIcon.setAttribute("aria-hidden", "true");
    inputWrap.append(searchIcon, input);
    const resultsView = makeElement(document, "div", "tle-organizer-search-view");
    const results = makeElement(document, "div", "tle-search-results");
    results.id = "tle-search-results";
    results.setAttribute("role", "list");
    resultsView.appendChild(results);
    dialog.append(header, inputWrap, resultsView);
    overlay.appendChild(dialog);
    body.appendChild(overlay);
    function hide(restoreFocus = false) {
      overlay.hidden = true;
      overlay.setAttribute("aria-hidden", "true");
      body.classList.remove("tle-global-search-open");
      input.value = "";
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
    function show() {
      overlay.hidden = false;
      overlay.setAttribute("aria-hidden", "false");
      body.classList.add("tle-global-search-open");
      input.value = "";
      if (typeof input.focus === "function") {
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
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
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
    const resourceCatalog = options.resourceCatalog;
    const quickUI = options.quickUI;
    const holder = options.holder;
    const body = options.body;
    const drawerLabel2 = options.drawerLabel;
    const win = host?.hostWindow;
    const doc = host?.hostDocument;
    if (!context?.signal || !host?.importHostModule || !host?.getNavigationContext || !host?.getLegacyStorageItem || !resourceCatalog?.readGroups || !resourceCatalog?.groupsFor || !resourceCatalog?.assignmentFor || !resourceCatalog?.groupLabel || !quickUI?.makePanel || !quickUI?.node || !quickUI?.button || !quickUI?.closePanel || !quickUI?.getCurrentPanelModule || !quickUI?.isCurrentPanel || !quickUI?.closeOwnedPanel || !win || !doc || !holder || !body) {
      throw new Error("[TLE Workspace Header] \u7F3A\u5C11\u5DF2\u9A8C\u8BC1\u7684\u5BBF\u4E3B\u6216\u5BFC\u822A\u670D\u52A1\u3002");
    }
    const { signal } = context;
    const previousOverlay = body.getAttribute("data-tle-v3-overlay");
    const previousDocked = body.getAttribute("data-tle-v3-docked");
    const previousLegacyOverlay = body.getAttribute("data-tle-overlay");
    const previousLegacyDocked = body.getAttribute("data-tle-docked");
    const header = makeElement(doc, "header", "tle-v3-workspace-header tle-workspace-header");
    header.id = "tle-workspace-header";
    header.dataset.tleOwner = "navigation";
    const greeting = makeElement(doc, "button", "tle-workspace-greeting tle-v3-header-greeting");
    greeting.id = "tle-workspace-greeting-toggle";
    greeting.type = "button";
    greeting.setAttribute("aria-haspopup", "dialog");
    greeting.title = "Hello, User \xB7 \u5207\u6362 User \u8EAB\u4EFD";
    const greetingLabel = makeElement(doc, "span", "tle-v3-header-greeting-label", "Hello, User.");
    greetingLabel.setAttribute("data-tle-greeting-text", "");
    const greetingIcon = makeElement(doc, "i", "fa-solid fa-chevron-down");
    greetingIcon.setAttribute("aria-hidden", "true");
    greeting.append(greetingLabel, greetingIcon);
    const subtitle = makeElement(doc, "span", "tle-workspace-subtitle", "SILLYTAVERN WORKSPACE");
    const brand = makeElement(doc, "div", "tle-workspace-brand");
    brand.append(greeting, subtitle);
    const actions = makeElement(doc, "div", "tle-workspace-actions tle-v3-header-actions");
    const searchButton = makeElement(doc, "button", "tle-workspace-icon-button tle-v3-header-action");
    searchButton.id = "tle-workspace-search";
    searchButton.type = "button";
    searchButton.title = "\u5168\u5C40\u641C\u7D22";
    searchButton.setAttribute("aria-label", "\u5168\u5C40\u641C\u7D22");
    searchButton.innerHTML = '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>';
    const dockButton = makeElement(doc, "button", "tle-workspace-icon-button tle-v3-header-action");
    dockButton.id = "tle-navigation-dock-toggle";
    dockButton.type = "button";
    dockButton.title = "\u505C\u9760\u4FA7\u8FB9\u5BFC\u822A";
    dockButton.setAttribute("aria-label", "\u505C\u9760\u4FA7\u8FB9\u5BFC\u822A");
    dockButton.innerHTML = '<i class="fa-solid fa-thumbtack" aria-hidden="true"></i>';
    const hamburger = makeElement(doc, "button", "tle-workspace-icon-button tle-v3-header-action");
    hamburger.id = "tle-mobile-hamburger";
    hamburger.type = "button";
    hamburger.title = "\u5C55\u5F00\u6216\u6536\u8D77\u4FA7\u8FB9\u5BFC\u822A";
    hamburger.setAttribute("aria-label", "\u5C55\u5F00\u6216\u6536\u8D77\u4FA7\u8FB9\u5BFC\u822A");
    hamburger.innerHTML = '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
    actions.append(searchButton, dockButton, hamburger);
    header.append(brand, actions);
    holder.insertBefore(header, holder.firstChild);
    const searchDialog = createSearchDialog({
      document: doc,
      body,
      signal,
      title: "\u5168\u5C40\u641C\u7D22",
      placeholder: "\u641C\u7D22\u8BBE\u7F6E\u3001\u89D2\u8272\u3001User \u8EAB\u4EFD\u3001\u9884\u8BBE\u548C\u6B63\u5219\u2026",
      trigger: searchButton,
      onClose: () => {
        searchButton.setAttribute("aria-expanded", "false");
        searchEntries = [];
        searchLimit = 60;
      }
    });
    const organizerJump = searchDialog.dialog.querySelector("[data-search-organizer-jump]");
    organizerJump?.addEventListener("click", () => {
      searchDialog.close(false);
      try {
        uiNavigation.activate("organizer", { source: "global-search" });
      } catch (error) {
        context.reportError?.(error, { action: "navigation.global-search.organizer-jump" });
      }
    }, { signal });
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
    let overlayOpen = false;
    let personaData = null;
    let personaPanel = null;
    let personaSearch = null;
    let personaList = null;
    let personaStatus = null;
    let personaBusy = false;
    const collapsedPersonaGroups = /* @__PURE__ */ new Set();
    let searchEntries = [];
    let searchGeneration = 0;
    let searchLimit = 60;
    let searchComposing = false;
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
      let importedPowerUser = null;
      try {
        personaModule = await host.importHostModule("/scripts/personas.js");
      } catch {
      }
      try {
        const powerModule = await host.importHostModule("/scripts/power-user.js");
        importedPowerUser = powerModule?.power_user || null;
      } catch {
      }
      const powerUser = current?.powerUserSettings || importedPowerUser || {};
      const raw = powerUser?.personas || {};
      const descriptions = powerUser?.persona_descriptions || {};
      const entries = Object.entries(raw).map(([key, value]) => {
        const detail = descriptions?.[key] || {};
        const name = String(value || "\u672A\u547D\u540D\u8EAB\u4EFD");
        const remark = String(detail.title || "").trim();
        const description = String(detail.description || "");
        const rawTags = Array.isArray(detail.tags) ? detail.tags : Array.isArray(detail.tag) ? detail.tag : [];
        const tags = [...new Set(rawTags.map((tag) => typeof tag === "string" ? tag : String(tag?.name || "")).map((tag) => tag.trim()).filter(Boolean))].slice(0, 3);
        let avatarUrl = "";
        try {
          const thumbnail = current?.getThumbnailUrl || win.getThumbnailUrl;
          if (typeof thumbnail === "function") avatarUrl = String(thumbnail("persona", key) || "");
        } catch {
        }
        return {
          id: String(key),
          avatar: String(key),
          name,
          detail: "\u5907\u6CE8\uFF1A" + (remark || "\u672A\u586B\u5199"),
          tags,
          avatarUrl,
          search: [remark, description, ...tags].filter(Boolean).join(" ")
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
      const panel = personaPanel;
      if (!panel || personaBusy || !quickUI.isCurrentPanel(panel)) return;
      personaBusy = true;
      for (const button of personaList?.querySelectorAll("button[data-quick-key]") || []) button.disabled = true;
      try {
        const data = await getPersonaData();
        const setter = data.personaModule?.setUserAvatar;
        if (typeof setter !== "function") throw new Error("\u5F53\u524D\u9152\u9986\u6CA1\u6709\u63D0\u4F9B User \u8EAB\u4EFD\u5207\u6362\u63A5\u53E3\u3002");
        const current = getContext();
        const livePowerUser = current?.powerUserSettings || data.powerUser;
        if (livePowerUser && !Object.hasOwn(livePowerUser.personas || {}, item.avatar)) {
          personaData = null;
          throw new Error("\u8BE5 User \u8EAB\u4EFD\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u5217\u8868\u3002");
        }
        await setter(item.avatar);
        data.current = item.avatar;
        quickUI.closePanel(true);
        updateGreeting();
      } catch (error) {
        personaBusy = false;
        if (personaPanel === panel && quickUI.isCurrentPanel(panel)) {
          renderPersonaResults();
          if (personaStatus) personaStatus.textContent = "\u5207\u6362\u5931\u8D25\uFF1A" + (error?.message || "\u8BF7\u91CD\u8BD5\u3002");
        }
        throw error;
      }
    }
    function renderPersonaResults() {
      const panel = personaPanel;
      if (!panel || !quickUI.isCurrentPanel(panel) || !personaList || !personaStatus) return;
      const query = String(personaSearch?.value || "").trim().toLocaleLowerCase();
      const groupData = resourceCatalog.readGroups();
      const groups = resourceCatalog.groupsFor(groupData, "persona");
      const sections = [...groups, { id: "", name: "\u672A\u5206\u7EC4", icon: "", collapsed: false }];
      const sectionsById = new Map(sections.map((group) => [group.id, group]));
      const grouped = /* @__PURE__ */ new Map();
      for (const item of personaData?.entries || []) {
        const groupId = resourceCatalog.assignmentFor(groupData, "persona", item.avatar);
        const group = sectionsById.get(groupId) || sectionsById.get("");
        const haystack = [item.name, item.avatar, item.detail, item.search, group.name].filter(Boolean).join(" ").toLocaleLowerCase();
        if (query && !haystack.includes(query)) continue;
        if (!grouped.has(group.id)) grouped.set(group.id, []);
        grouped.get(group.id).push(item);
      }
      let matchCount = 0;
      const fragment = doc.createDocumentFragment();
      for (const group of sections) {
        const matches = grouped.get(group.id) || [];
        if (!matches.length) continue;
        matchCount += matches.length;
        const details = quickUI.node("details", "wide100p");
        details.open = Boolean(query) || !collapsedPersonaGroups.has(group.id);
        const summary = quickUI.node(
          "summary",
          "inline-drawer-header",
          resourceCatalog.groupLabel(group) + "\uFF08" + matches.length + "\uFF09"
        );
        details.appendChild(summary);
        details.addEventListener("toggle", () => {
          if (query) return;
          if (details.open) collapsedPersonaGroups.delete(group.id);
          else collapsedPersonaGroups.add(group.id);
        }, { signal: panel.abort.signal });
        for (const item of matches) {
          const selected = item.avatar === personaData.current;
          const button = quickUI.node("button", "tle-quick-option");
          button.type = "button";
          button.dataset.quickKey = item.avatar;
          button.setAttribute("aria-pressed", String(selected));
          button.classList.toggle("active", selected);
          button.disabled = personaBusy;
          const row = quickUI.node("span", "tle-quick-option-row");
          const avatar = quickUI.node("span", "tle-quick-avatar");
          avatar.dataset.kind = "persona";
          if (item.avatarUrl) {
            const image = quickUI.node("img");
            image.src = item.avatarUrl;
            image.alt = "";
            image.loading = "lazy";
            image.decoding = "async";
            image.addEventListener("error", () => {
              avatar.classList.add("is-fallback");
              image.remove();
            }, { once: true, signal: panel.abort.signal });
            avatar.appendChild(image);
          } else {
            avatar.classList.add("is-fallback");
          }
          const copy = quickUI.node("span", "tle-quick-option-copy");
          copy.append(
            quickUI.node("span", "tle-quick-option-name", (selected ? "\u2713 " : "") + item.name),
            quickUI.node("small", "", item.detail || "\u5907\u6CE8\uFF1A\u672A\u586B\u5199")
          );
          if (item.tags?.length) copy.appendChild(quickUI.node("small", "", "\u6807\u7B7E\uFF1A" + item.tags.join(" \xB7 ")));
          row.append(avatar, copy);
          button.appendChild(row);
          button.addEventListener("click", () => {
            void choosePersona(item).catch((error) => {
              host.notify?.("error", error?.message || "\u5207\u6362 User \u8EAB\u4EFD\u5931\u8D25\u3002");
            });
          }, { signal: panel.abort.signal });
          details.appendChild(button);
        }
        fragment.appendChild(details);
      }
      if (!matchCount) {
        fragment.appendChild(quickUI.node(
          "p",
          "",
          personaData?.entries?.length ? "\u6CA1\u6709\u5339\u914D\u7684 User \u8EAB\u4EFD\u3002" : "\u5F53\u524D\u9152\u9986\u6CA1\u6709\u53EF\u7528\u7684 User \u8EAB\u4EFD\u3002"
        ));
      }
      personaList.replaceChildren(fragment);
      personaStatus.textContent = personaData?.entries?.length ? matchCount + " \u9879" : "\u672A\u8BFB\u53D6\u5230\u53EF\u7528\u8EAB\u4EFD\uFF0C\u53EF\u5237\u65B0\u6216\u8DF3\u8F6C\u539F\u9762\u677F\u3002";
    }
    function personaJumpEnabled() {
      try {
        const saved = JSON.parse(readLegacy("tle.sidebarInfo.v1", "{}") || "{}");
        return saved?.persona?.jump !== false;
      } catch {
        return true;
      }
    }
    async function refreshPersonaPicker() {
      const query = String(personaSearch?.value || "");
      try {
        personaBusy = false;
        personaData = null;
        await getPersonaData();
        if (!personaPanel || !quickUI.isCurrentPanel(personaPanel)) return;
        if (personaSearch) personaSearch.value = query;
        renderPersonaResults();
      } catch (error) {
        if (personaStatus) personaStatus.textContent = "\u5237\u65B0\u5931\u8D25\uFF1A" + (error?.message || "\u8BF7\u91CD\u8BD5\u3002");
        host.notify?.("error", error?.message || "\u65E0\u6CD5\u5237\u65B0 User \u8EAB\u4EFD\u5217\u8868\u3002");
      }
    }
    async function openPersonaPicker(trigger = greeting) {
      try {
        if (quickUI.getCurrentPanelModule() === "persona") {
          quickUI.closePanel(true);
          return;
        }
        personaData = null;
        personaBusy = false;
        collapsedPersonaGroups.clear();
        const groupData = resourceCatalog.readGroups();
        for (const group of resourceCatalog.groupsFor(groupData, "persona")) {
          if (group.collapsed) collapsedPersonaGroups.add(group.id);
        }
        const panel = quickUI.makePanel("\u5F53\u524DUser\u8EAB\u4EFD \xB7 \u5FEB\u901F\u5207\u6362", trigger, "persona");
        personaPanel = panel;
        const search = quickUI.node("input", "text_pole");
        search.type = "search";
        search.placeholder = "\u641C\u7D22\u8EAB\u4EFD\u3001\u5907\u6CE8\u6216\u5206\u7EC4\u2026";
        search.setAttribute("aria-label", search.placeholder);
        search.autocomplete = "off";
        search.spellcheck = false;
        const searchWrap = quickUI.node("div", "tle-search-field-wrap");
        const searchIcon = quickUI.node("i", "fa-solid fa-magnifying-glass");
        searchIcon.setAttribute("aria-hidden", "true");
        searchWrap.append(searchIcon, search);
        const status = quickUI.node("small", "", "\u6B63\u5728\u8BFB\u53D6\u2026");
        status.setAttribute("role", "status");
        const list = quickUI.node("div", "flex-container flexFlowColumn flexNoGap scrollableInner");
        Object.assign(list.style, { overflowY: "auto", minHeight: "0", flex: "1 1 auto" });
        list.setAttribute("role", "group");
        const footer = quickUI.node("div", "flex-container");
        const refreshButton = quickUI.button("\u5237\u65B0", () => void refreshPersonaPicker());
        refreshButton.dataset.tlePersonaRefresh = "true";
        footer.appendChild(refreshButton);
        if (personaJumpEnabled()) {
          const jumpButton = quickUI.button("\u8DF3\u8F6C\u539F\u9762\u677F", () => {
            quickUI.closePanel(false);
            openDrawer("#PersonaManagement");
          });
          jumpButton.dataset.tlePersonaJump = "true";
          footer.appendChild(jumpButton);
        }
        panel.body.append(searchWrap, list, status, footer);
        personaSearch = search;
        personaList = list;
        personaStatus = status;
        panel.abort.signal.addEventListener("abort", () => {
          if (personaPanel === panel) {
            personaPanel = null;
            personaSearch = null;
            personaList = null;
            personaStatus = null;
            personaBusy = false;
          }
        }, { once: true });
        search.addEventListener("input", renderPersonaResults, { signal: panel.abort.signal });
        search.addEventListener("compositionend", renderPersonaResults, { signal: panel.abort.signal });
        panel.node.addEventListener("keydown", (event) => {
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
        }, { signal: panel.abort.signal });
        await getPersonaData();
        if (!quickUI.isCurrentPanel(panel)) return;
        renderPersonaResults();
      } catch (error) {
        if (personaStatus) personaStatus.textContent = "\u8BFB\u53D6\u5931\u8D25\uFF1A" + (error?.message || "\u8BF7\u91CD\u8BD5\u3002");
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
        ["saved_scoped_scripts", "\u5F53\u524D\u89D2\u8272\u6B63\u5219", currentCharacter?.data?.extensions?.regex_scripts],
        ["saved_preset_scripts", "\u5F53\u524D\u9884\u8BBE\u6B63\u5219", current?.regex?.preset]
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
      const rawQuery = String(searchDialog.input.value || "");
      const query = rawQuery.trim().toLocaleLowerCase();
      searchDialog.results.replaceChildren();
      if (!query) {
        searchEntries = [];
        const status = makeElement(
          doc,
          "div",
          "tle-search-status",
          "\u8F93\u5165\u5173\u952E\u8BCD\uFF0C\u641C\u7D22\u8BBE\u7F6E\u3001\u89D2\u8272\u3001\u8EAB\u4EFD\u3001\u9884\u8BBE\u548C\u6B63\u5219"
        );
        status.setAttribute("role", "status");
        searchDialog.results.appendChild(status);
        return;
      }
      try {
        const entries = await buildSearchEntries();
        if (generation !== searchGeneration || searchDialog.overlay.hidden) return;
        const tokens = query.split(/\s+/).filter(Boolean);
        searchEntries = entries.filter((item) => {
          const haystack = (item.label + " " + item.detail + " " + (item.search || "")).toLocaleLowerCase();
          return tokens.every((token) => haystack.includes(token));
        });
        const status = makeElement(
          doc,
          "div",
          "tle-search-status",
          searchEntries.length ? "\u627E\u5230 " + searchEntries.length + " \u9879" : "\u65E0\u7ED3\u679C"
        );
        status.setAttribute("role", "status");
        searchDialog.results.appendChild(status);
        for (const [index, item] of searchEntries.slice(0, searchLimit).entries()) {
          const button = makeElement(doc, "button", "tle-search-result");
          button.type = "button";
          button.dataset.searchResult = String(index);
          button.append(
            makeElement(doc, "span", "", item.label),
            makeElement(doc, "small", "", item.detail)
          );
          searchDialog.results.appendChild(button);
        }
        if (searchEntries.length > searchLimit) {
          const more = makeElement(
            doc,
            "button",
            "tle-search-more",
            "\u663E\u793A\u66F4\u591A\uFF08\u8FD8\u5269 " + (searchEntries.length - searchLimit) + " \u9879\uFF09"
          );
          more.type = "button";
          searchDialog.results.appendChild(more);
        }
      } catch (error) {
        searchDialog.results.replaceChildren(makeElement(
          doc,
          "div",
          "tle-search-status",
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
      const nextDocked = String(docked);
      const nextHidden = !(supportsHamburgerNavigation() || docked);
      if (body.dataset.tleV3Docked === nextDocked && body.dataset.tleDocked === nextDocked && dockButton.hidden === nextHidden && dockButton.getAttribute("aria-pressed") === nextDocked) {
        return;
      }
      body.dataset.tleV3Docked = String(docked);
      body.dataset.tleDocked = String(docked);
      dockButton.hidden = !(supportsHamburgerNavigation() || docked);
      dockButton.setAttribute("aria-pressed", String(docked));
      dockButton.title = docked ? "\u505C\u9760\u4FA0\uFF1A\u5DF2\u505C\u9760\uFF0C\u70B9\u51FB\u53D6\u6D88\u505C\u9760" : "\u505C\u9760\u4FA0\uFF1A\u56FA\u5B9A\u4FA7\u8FB9\u5BFC\u822A\u680F";
      dockButton.setAttribute("aria-label", docked ? "\u53D6\u6D88\u505C\u9760\u4FA7\u8FB9\u5BFC\u822A\u680F" : "\u505C\u9760\u4FA7\u8FB9\u5BFC\u822A\u680F");
      dockButton.classList.toggle("active", docked);
    }
    function applyOverlay(open) {
      const mode = usesHamburger();
      overlayOpen = mode ? Boolean(open) : true;
      const nextOverlay = overlayOpen ? "open" : "closed";
      const nextExpanded = String(overlayOpen);
      const targetParent = overlayOpen ? actions : body;
      if (mode && body.dataset.tleV3Overlay === nextOverlay && body.dataset.tleOverlay === nextOverlay && hamburger.parentElement === targetParent && hamburger.hidden === false && hamburger.getAttribute("aria-expanded") === nextExpanded) {
        return;
      }
      if (!mode && !body.hasAttribute("data-tle-v3-overlay") && !body.hasAttribute("data-tle-overlay") && hamburger.parentElement === targetParent && hamburger.hidden === true && hamburger.getAttribute("aria-expanded") === nextExpanded) {
        return;
      }
      if (mode) {
        body.dataset.tleV3Overlay = overlayOpen ? "open" : "closed";
        body.dataset.tleOverlay = overlayOpen ? "open" : "closed";
      } else {
        body.removeAttribute("data-tle-v3-overlay");
        body.removeAttribute("data-tle-overlay");
      }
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
    greeting.setAttribute("aria-controls", "tle-quick-picker");
    greeting.addEventListener("click", () => void openPersonaPicker(greeting), { signal });
    searchButton.hidden = !globalSearchEnabled;
    body.toggleAttribute("data-tle-search-available", globalSearchEnabled);
    searchButton.addEventListener("click", () => {
      if (!globalSearchEnabled) return;
      if (!searchDialog.overlay.hidden) {
        searchDialog.close(true);
        return;
      }
      if (quickUI.getCurrentPanelModule() === "persona") quickUI.closePanel(false);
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
    doc.addEventListener("click", (event) => {
      if (!overlayOpen || !usesHamburger()) return;
      const target = event.target;
      if (!target?.closest || holder.contains(target) || hamburger.contains(target)) return;
      if (target.closest("#tle-control-panel, [data-tle-quick-panel], #tle-global-search-panel, #tle-mobile-debugger, #tle-debugger-restore")) return;
      applyOverlay(false);
    }, { capture: true, signal });
    searchDialog.input.addEventListener("compositionstart", () => {
      searchComposing = true;
    }, { signal });
    searchDialog.input.addEventListener("input", () => {
      if (searchComposing) return;
      searchLimit = 60;
      void renderSearchResults();
    }, { signal });
    searchDialog.input.addEventListener("compositionend", () => {
      searchComposing = false;
      searchLimit = 60;
      void renderSearchResults();
    }, { signal });
    searchDialog.results.addEventListener("click", (event) => {
      const more = event.target?.closest?.(".tle-search-more");
      if (more && searchDialog.results.contains(more)) {
        searchLimit += 60;
        void renderSearchResults();
        return;
      }
      const button = event.target?.closest?.("[data-search-result]");
      if (!button || !searchDialog.results.contains(button)) return;
      void activateSearchResult(Number(button.dataset.searchResult));
    }, { signal });
    searchDialog.dialog.addEventListener("keydown", (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const buttons = [...searchDialog.results.querySelectorAll(".tle-search-result, .tle-search-more")];
        if (!buttons.length) return;
        event.preventDefault();
        const index = buttons.indexOf(doc.activeElement);
        const step = event.key === "ArrowDown" ? 1 : -1;
        const nextIndex = index < 0 ? step > 0 ? 0 : buttons.length - 1 : (index + step + buttons.length) % buttons.length;
        buttons[nextIndex]?.focus();
      } else if (event.key === "Enter" && event.target === searchDialog.input) {
        event.preventDefault();
        if (searchEntries.length) void activateSearchResult(0);
      }
    }, { signal });
    win.addEventListener("resize", () => {
      applyDock();
      applyOverlay(overlayOpen);
    }, { signal });
    updateGreeting();
    applyDock();
    applyOverlay(overlayOpen);
    return Object.freeze({
      header,
      updateGreeting,
      openSearch() {
        if (quickUI.getCurrentPanelModule() === "persona") quickUI.closePanel(false);
        if (!searchDialog.overlay.hidden) {
          searchDialog.close(true);
          return;
        }
        searchButton.setAttribute("aria-expanded", "true");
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
        try {
          quickUI.closeOwnedPanel("persona");
        } catch {
        }
        header.remove();
        hamburger.remove();
        if (previousOverlay === null) body.removeAttribute("data-tle-v3-overlay");
        else body.setAttribute("data-tle-v3-overlay", previousOverlay);
        if (previousLegacyOverlay === null) body.removeAttribute("data-tle-overlay");
        else body.setAttribute("data-tle-overlay", previousLegacyOverlay);
        if (previousDocked === null) body.removeAttribute("data-tle-v3-docked");
        else body.setAttribute("data-tle-v3-docked", previousDocked);
        if (previousLegacyDocked === null) body.removeAttribute("data-tle-docked");
        else body.setAttribute("data-tle-docked", previousLegacyDocked);
      }
    });
  }

  // runtime/features/navigation/index.js
  var STYLE_ID = "tle-v3-navigation-style";
  var MODE_SET = /* @__PURE__ */ new Set(["icons", "labels", "info"]);
  var STYLE = `
/* Navigation geometry. Native drawers are never wrapped or reparented. */
body[data-tle-nav] {
  --tle-rail-width: min(var(--tle-requested-width, 68px), calc(100vw - 16px));
  --tle-rail-top: env(safe-area-inset-top, 0px);
  --tle-rail-bottom: max(6px, env(safe-area-inset-bottom, 0px));
  --tle-rail-header: 72px;
  --tle-row-gap: 2px;
  --tle-row-preferred: 44px;
  --tle-engine-size: 36px;
  --tle-row-height: min(var(--tle-row-preferred), calc((100dvh - var(--tle-rail-top) - var(--tle-rail-bottom) - var(--tle-rail-header) - var(--tle-engine-size) - 22px) / var(--tle-rows, 10) - var(--tle-row-gap)));
  --tle-row-align: center;
  --tle-nav-item-gap: 8px;
  --tle-first-row-end: 0px;
  --tle-hamburger-left: 8px;
  --tle-native-left: var(--tle-rail-width);
  --tle-native-top: 0px;
  --tle-native-width: min(calc(var(--sheldWidth, 70vw) + 25vw), 75vw, calc(100vw - var(--tle-rail-width) - 12px));
  --tle-preset-panel-width: min(calc(var(--sheldWidth, 737px) + 20vw), 82vw, calc(100vw - var(--tle-rail-width) - 12px));
  --tle-panel-left: calc(var(--tle-rail-width) + 12px);
  --tle-panel-top: max(12px, var(--tle-rail-top));
  --tle-panel-bottom: max(12px, var(--tle-rail-bottom));
}
body[data-tle-nav]:not([data-tle-nav="icons"]) {
  --tle-row-align: flex-start;
  --tle-nav-item-gap: 8px;
  --tle-nav-item-inset: 2px;
}

body[data-tle-nav] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder) {
  position: absolute !important;
  inset: 0 auto auto 0 !important;
  width: var(--tle-rail-width) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: 100dvh !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  border-radius: 0 !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  transform: none !important;
  translate: none !important;
}
body[data-tle-nav] #top-bar#top-bar {
  display: block !important;
  z-index: 3005 !important;
  pointer-events: none !important;
}
body[data-tle-nav] #top-settings-holder#top-settings-holder {
    z-index: 3005 !important;
    display: flex !important;
    flex-flow: column nowrap !important;
    align-items: stretch !important;
    justify-content: flex-start !important;
    gap: var(--tle-row-gap) !important;
    padding: calc(var(--tle-rail-top) + 2px) 12px var(--tle-rail-bottom) !important;
}

/* Core stages its native rail before applying theme compatibility. Do not
   expose the relocated rail until the existing activation barrier opens. */
body[data-tle-nav]:has(> [data-tle-runtime-root="3"][hidden]) :is(#top-bar#top-bar#top-bar, #top-settings-holder#top-settings-holder#top-settings-holder) {
  display: none !important;
  pointer-events: none !important;
}

/* Separate native navigation actions from the information group, without a divider. */
body[data-tle-nav="info"] #top-settings-holder#top-settings-holder > .tle-sidebar-info {
  margin-block-start: 12px;
}

/* Workspace header: identity on the left, search and drawer control on the right. */
#tle-workspace-header {
  display: flex;
  flex: 0 0 var(--tle-rail-header);
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  min-width: 0;
  height: var(--tle-rail-header);
  margin: 0 0 2px;
  padding: 2px 8px 5px;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
}
#tle-workspace-header .tle-workspace-brand {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  gap: 4px;
}
#tle-workspace-header .tle-workspace-greeting {
  display: flex;
  align-items: center;
  gap: 7px;
  width: fit-content;
  max-width: 100%;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
  appearance: none;
  -webkit-appearance: none;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  box-shadow: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
#tle-workspace-header .tle-workspace-greeting [data-tle-greeting-text] {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: inherit;
  font-size: clamp(17px, 1.2em, 21px);
  font-weight: 650;
  line-height: 1.12;
  letter-spacing: -.025em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#tle-workspace-header .tle-workspace-greeting > i {
  flex: 0 0 auto;
  font-size: 10px;
  line-height: 1;
  opacity: .48;
  transition: transform .16s ease, opacity .16s ease;
}
#tle-workspace-header .tle-workspace-greeting:hover,
#tle-workspace-header .tle-workspace-greeting:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  outline: none;
}
#tle-workspace-header .tle-workspace-greeting:hover > i,
#tle-workspace-header .tle-workspace-greeting:focus-visible > i {
  opacity: .9;
}
#tle-workspace-header .tle-workspace-subtitle {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: var(--SmartThemeBodyColor, inherit);
  font-size: 9px;
  font-weight: 650;
  line-height: 1.2;
  letter-spacing: .105em;
  opacity: .55;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#tle-workspace-header .tle-workspace-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}
#tle-workspace-header [hidden] { display: none !important; }
#tle-workspace-header .tle-workspace-icon-button {
  display: grid;
  flex: 0 0 30px;
  place-items: center;
  width: 30px;
  min-width: 30px;
  height: 30px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  box-shadow: none;
  font-size: 15px;
  line-height: 1;
  opacity: .78;
  cursor: pointer;
  transition: color .16s ease, background .16s ease, opacity .16s ease;
}
#tle-workspace-header .tle-workspace-icon-button:hover,
#tle-workspace-header .tle-workspace-icon-button:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent);
  opacity: 1;
}
#tle-workspace-header #tle-mobile-hamburger {
  position: static;
  inset: auto;
  z-index: auto;
  flex: 0 0 30px;
  width: 30px;
  min-width: 30px;
  height: 30px;
  border-radius: 8px;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  font-size: 17px;
}
#tle-workspace-header #tle-mobile-hamburger:hover,
#tle-workspace-header #tle-mobile-hamburger:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent);
}
#tle-workspace-header #tle-navigation-dock-toggle[aria-pressed="true"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 13%, transparent);
  opacity: 1;
}
#tle-workspace-header #tle-navigation-dock-toggle > i { transition: transform .16s ease; }
#tle-workspace-header #tle-navigation-dock-toggle[aria-pressed="true"] > i { transform: rotate(-35deg); }
body[data-tle-nav="icons"] #tle-workspace-header {
  --tle-rail-header: 50px;
  justify-content: flex-end;
  padding-inline: 0;
}
body[data-tle-nav="icons"] #tle-workspace-header .tle-workspace-brand { display: none !important; }
body[data-tle-nav="icons"]:not([data-tle-overlay]) {
  --tle-rail-header: 0px;
}
body[data-tle-nav="icons"]:not([data-tle-overlay]) #tle-workspace-header { display: none !important; }
body[data-tle-nav="icons"][data-tle-docked]:not([data-tle-overlay]) { --tle-rail-header: 50px; }
body[data-tle-nav="icons"][data-tle-docked]:not([data-tle-overlay]) #tle-workspace-header { display: flex !important; }
body[data-tle-nav] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder)::before,
body[data-tle-nav] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder)::after { content: none !important; }
body[data-tle-overlay="closed"] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder) {
  visibility: hidden !important;
  pointer-events: none !important;
}
body[data-tle-overlay="closed"] #top-settings-holder#top-settings-holder > .drawer:not(:has(> .openDrawer)),
body[data-tle-overlay="closed"] #top-settings-holder > :is(.tle-sidebar-info, #tle-nav-entry) {
  display: none !important;
}
body[data-tle-overlay="closed"] #top-settings-holder > .drawer:has(> .openDrawer) {
  visibility: hidden !important;
  pointer-events: none !important;
}
body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer {
  position: static !important;
  display: flex !important;
  flex: 0 0 max(1px, var(--tle-row-height)) !important;
  flex-flow: row nowrap !important;
  align-items: center !important;
  justify-content: var(--tle-row-align) !important;
  gap: var(--tle-nav-item-gap) !important;
  width: 100% !important;
  min-width: 0 !important;
  height: auto !important;
  min-height: 0 !important;
  margin: 0 !important;
  overflow: visible !important;
  box-sizing: border-box !important;
}
body[data-tle-nav]:not([data-tle-nav="icons"]) #top-settings-holder#top-settings-holder > .drawer {
  padding-inline-start: var(--tle-nav-item-inset) !important;
}
body[data-tle-nav] #top-settings-holder > .drawer:first-child { padding-right: var(--tle-first-row-end); }
#top-settings-holder > .drawer > .tle-drawer-label {
  display: none;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: inherit;
  font: inherit;
  font-size: clamp(13px, 1em, 16px);
  line-height: 1.35;
  text-align: start;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
body[data-tle-nav]:not([data-tle-nav="icons"]) #top-settings-holder > .drawer > .tle-drawer-label {
  display: block;
}
/* Highlight the native Tavern navigation label while its own drawer is selected. */
body[data-tle-nav] #top-settings-holder > .drawer:has(> .drawer-content.openDrawer) > .tle-drawer-label {
  color: var(--SmartThemeQuoteColor, inherit);
  font-weight: 650;
}
body[data-tle-nav] #top-settings-holder > .drawer:has(> .drawer-content.openDrawer) > .drawer-toggle {
  color: var(--SmartThemeQuoteColor, inherit);
}
body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer > .drawer-content.openDrawer {
  position: absolute !important;
  inset: var(--tle-native-top) auto auto var(--tle-native-left) !important;
  width: var(--tle-drawer-width, var(--tle-native-width)) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: calc(100dvh - var(--tle-native-top)) !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  overflow: auto !important;
  visibility: visible !important;
  pointer-events: auto !important;
}
/* TLE repositions native drawers into the side rail. Disable the host's vertical reveal and height/display transition before that repositioning occurs. */
body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer > .drawer-content {
  animation: none !important;
  transition: none !important;
  transition-behavior: normal !important;
}

#tle-nav-entry {
  display: flex;
  flex: 0 0 var(--tle-engine-size);
  align-self: stretch;
  width: 100%;
  min-width: 0;
  height: var(--tle-engine-size);
  margin: auto 0 0;
  padding: 0 8px 6px;
  box-sizing: border-box;
}
#tle-nav-entry > button {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  width: 100%;
  min-width: 0;
  height: 100%;
  padding: 3px;
  border: 1px solid var(--SmartThemeBorderColor, currentColor);
  border-color: color-mix(in srgb, var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor)) 24%, transparent);
  border-radius: 12px;
  color: var(--SmartThemeBodyColor, inherit);
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 18%, transparent);
  cursor: pointer;
  transition: background .18s ease, border-color .18s ease, box-shadow .18s ease, transform .18s ease, color .18s ease;
}
#tle-nav-entry > button:hover, #tle-nav-entry > button:focus-visible {
  border-color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, #888)) 12%, var(--SmartThemeBlurTintColor, transparent));
  box-shadow: 0 0 12px color-mix(in srgb, var(--SmartThemeQuoteColor, #888) 18%, transparent);
}
#tle-nav-entry > button[aria-expanded="true"] {
  color: var(--SmartThemeQuoteColor, inherit);
  border-color: var(--SmartThemeQuoteColor, currentColor);
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, #888) 13%, var(--SmartThemeBlurTintColor, transparent));
  box-shadow: 0 0 12px color-mix(in srgb, var(--SmartThemeQuoteColor, #888) 16%, transparent);
}
#tle-nav-entry > button[aria-expanded="true"] .tle-engine-copy strong,
#tle-nav-entry > button[aria-expanded="true"] .tle-engine-copy small {
  color: var(--SmartThemeQuoteColor, inherit);
  opacity: 1;
}
#tle-nav-entry > button:active { transform: translateY(1px); }
#tle-nav-entry .tle-engine-mark { display: grid; place-items: center; flex: 0 0 30px; width: 30px; height: 30px; }
#tle-nav-entry .tle-engine-mark svg { display: block; width: 100%; height: 100%; overflow: visible; }
#tle-nav-entry .tle-engine-copy { display: flex; flex: 1 1 auto; min-width: 0; flex-direction: column; align-items: flex-start; gap: 1px; text-align: left; line-height: 1.1; }
#tle-nav-entry .tle-engine-copy strong { font-size: 11px; font-weight: 750; letter-spacing: .12em; }
#tle-nav-entry .tle-engine-copy small { font-size: 9px; opacity: .62; letter-spacing: .035em; }
body[data-tle-nav="icons"] #tle-nav-entry {
  align-self: center;
  justify-self: center;
  width: var(--tle-engine-size);
  margin-inline: auto;
  padding: 0;
}
body[data-tle-nav="icons"] #tle-nav-entry > button {
  justify-content: center;
  margin-inline: auto;
  padding: 2px;
  border-radius: 11px;
}
body[data-tle-nav="icons"] #tle-nav-entry .tle-engine-mark { width: 30px; height: 30px; flex-basis: 30px; }
body[data-tle-nav="icons"] #tle-nav-entry .tle-engine-copy { display: none !important; }
body[data-tle-nav="labels"] #tle-nav-entry, body[data-tle-nav="info"] #tle-nav-entry { --tle-engine-size: 48px; }
#tle-mobile-hamburger {
  position: absolute;
  inset: calc(var(--tle-rail-top) + 4px) auto auto var(--tle-hamburger-left);
  z-index: 3006;
  display: none;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background-color: var(--SmartThemeBlurTintColor, #282027);
  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1);
  box-shadow: 0 0 2px rgba(0 0 0 / 22%);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
body[data-tle-nav] #tle-mobile-hamburger:not([hidden]) { display: grid; }
/* A generic external fullscreen surface may suppress navigation toggles,
   but must never suppress the diagnostic escape hatch. */
body[data-tle-external-surface] #tle-mobile-hamburger {
  display: none !important;
  pointer-events: none !important;
}

/* Compact icon-only mode: reserve a dedicated hamburger row and center both controls. */
body[data-tle-nav="icons"] {
  --tle-rail-header: 50px;
  --tle-hamburger-left: calc((var(--tle-rail-width) - 36px) / 2);
}
body[data-tle-nav="icons"] #tle-mobile-hamburger {
  inset-inline-start: calc((var(--tle-rail-width) - 36px) / 2);
}
@media (max-width: 480px) {
  body[data-tle-nav]:not([data-tle-nav="icons"]) {
    --tle-rail-width: min(80dvw, calc(100vw - 44px));
  }
}

@media (max-height: 530px) {
  body[data-tle-nav][data-tle-compact] {
    --tle-row-height: min(var(--tle-row-preferred), calc((100dvh - var(--tle-rail-top) - var(--tle-rail-bottom) - var(--tle-rail-header) - var(--tle-engine-size) - 28px) / var(--tle-half-rows, 5) - var(--tle-row-gap)));
  }
  body[data-tle-nav="icons"][data-tle-compact] { --tle-rail-width: 96px; }
  body[data-tle-nav][data-tle-compact] #tle-workspace-header {
    position: absolute;
    inset: var(--tle-rail-top) 6px auto;
    width: auto;
    margin: 0;
  }
  body[data-tle-nav][data-tle-compact] #top-settings-holder#top-settings-holder {
    padding-top: calc(var(--tle-rail-top) + var(--tle-rail-header) + 2px) !important;
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(var(--tle-half-rows, 5), max(1px, var(--tle-row-height))) minmax(0, 1fr) auto;
    align-content: start;
    column-gap: 4px !important;
  }
  body[data-tle-compact] #top-settings-holder > .drawer:first-child { padding-right: 0; }
  body[data-tle-compact] #top-settings-holder > .tle-sidebar-info { grid-area: -3 / 1 / -2 / -1; align-self: start; max-height: 100%; }
  body[data-tle-compact] #tle-nav-entry { grid-area: -2 / 1 / -1 / -1; }
}



body.tle-global-search-open { overflow: hidden !important; }
#tle-global-search-panel {
  position: fixed;
  inset: 0;
  z-index: 10090;
  display: grid;
  place-items: center;
  padding: 16px;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background: rgb(from var(--SmartThemeBlurTintColor) r g b / .5);
}
#tle-global-search-panel[hidden] { display: none !important; }
#tle-global-search-panel .tle-search-surface {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(560px, calc(100vw - 32px));
  height: min(700px, 70dvh);
  max-height: calc(100dvh - 32px);
  min-height: 280px;
  min-width: 0;
  margin: 0;
  padding: 16px;
  box-sizing: border-box;
  overflow: hidden;
  text-align: left;
  color: var(--SmartThemeBodyColor, inherit);
}
#tle-global-search-panel .tle-search-heading,
#tle-organizer-panel.drawer-content > .tle-search-heading {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
}
#tle-global-search-panel .tle-search-heading-copy {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  gap: 3px;
}
#tle-global-search-panel .tle-search-title,
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-title { font-size: 1.08em; font-weight: 700; }
#tle-global-search-panel .tle-search-subtitle { font-size: .78em; opacity: .62; }
#tle-global-search-panel .tle-search-close {
  display: grid;
  flex: 0 0 34px;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 9px;
  color: inherit;
  background: rgb(127 127 127 / 12%);
  font-size: 21px;
  line-height: 1;
  cursor: pointer;
}
#tle-global-search-panel .tle-search-close:hover { background: rgb(127 127 127 / 22%); }
.tle-search-field-wrap {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.tle-search-field-wrap > .fa-magnifying-glass {
  flex: 0 0 auto;
  opacity: .68;
  font-size: 14px;
}
.tle-search-field-wrap input.tle-search-field { flex: 1 1 auto; }
#tle-global-search-panel button { color: inherit; border: 0; cursor: pointer; font: inherit; }
#tle-global-search-panel [hidden],
#tle-organizer-panel.drawer-content [hidden] { display: none !important; }
#tle-global-search-panel .tle-search-results {
  display: block;
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 4px 2px 10px;
}
#tle-global-search-panel .tle-search-status {
  padding: 10px 4px;
  font-size: 12px;
  opacity: .7;
}
#tle-global-search-panel .tle-search-result {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  min-height: 52px;
  padding: 10px;
  margin: 0 0 5px;
  border-radius: 10px;
  background: rgb(127 127 127 / 10%);
  text-align: start;
  overflow-wrap: anywhere;
}
#tle-global-search-panel .tle-search-result small { font-size: 11px; opacity: .65; }
#tle-global-search-panel .tle-search-result:hover,
#tle-global-search-panel .tle-search-result:focus-visible {
  background: rgb(127 127 127 / 25%);
  outline: 2px solid var(--SmartThemeQuoteColor, #8bbcff);
  outline-offset: -2px;
}
#tle-global-search-panel .tle-search-more {
  width: 100%;
  padding: 12px 4px;
  background: transparent;
}
#tle-global-search-panel .tle-search-organizer-jump {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 6px 10px !important;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%)) !important;
  border-radius: 9px;
  background: rgb(127 127 127 / 9%);
  font-size: .84em !important;
  white-space: nowrap;
}
#tle-global-search-panel .tle-search-organizer-jump:hover {
  border-color: var(--SmartThemeQuoteColor, currentColor) !important;
  background: rgb(127 127 127 / 15%);
}
#tle-global-search-panel .tle-organizer-search-view,
#tle-organizer-panel.drawer-content > .tle-organizer-resources {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
@media (max-width: 700px) {
#tle-global-search-panel .tle-search-surface { padding: 12px; gap: 10px; }
#tle-global-search-panel .tle-search-heading { flex-wrap: wrap; row-gap: 8px; }
#tle-global-search-panel .tle-search-heading-copy {
    order: 1;
    flex: 1 1 calc(100% - 48px);
  }
#tle-global-search-panel .tle-search-close {
    order: 3;
    margin-inline-start: auto;
  }
#tle-global-search-panel .tle-search-organizer-jump {
    order: 2;
    margin-inline-start: auto;
  }
}
.tle-search-highlight {
  outline: 3px solid var(--SmartThemeQuoteColor, #78b7ff) !important;
  outline-offset: -2px !important;
  box-shadow: 0 0 0 5px rgb(120 183 255 / 22%) !important;
  scroll-margin-block: 64px;
}
.tle-search-location {
  padding: 8px 10px;
  margin: 6px 0;
  border-radius: 8px;
  background: rgb(120 183 255 / 18%);
  overflow-wrap: anywhere;
}
#tle-v3-persona-picker .tle-v3-persona-result {
  display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; text-align: start;
}
#tle-v3-persona-picker .tle-v3-persona-avatar {
  display: inline-flex; flex: 0 0 32px; align-items: center; justify-content: center;
  width: 32px; height: 32px; overflow: hidden; border-radius: 7px; background: rgb(127 127 127 / 13%);
}
#tle-v3-persona-picker .tle-v3-persona-avatar img {
  display: block; width: 100%; height: 100%; object-fit: cover; object-position: center;
}
#tle-v3-persona-picker .tle-v3-persona-avatar.is-fallback::before { content: '\u2659'; font-size: 17px; opacity: .5; }
#tle-v3-persona-picker .tle-v3-persona-copy { display: grid; flex: 1 1 auto; gap: 2px; min-width: 0; }
#tle-v3-persona-picker .tle-v3-persona-copy strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#tle-v3-persona-picker .tle-v3-persona-copy small { overflow-wrap: anywhere; opacity: .68; }
#tle-v3-persona-picker .tle-v3-persona-tags { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
#tle-v3-persona-picker .tle-v3-persona-tag,
#tle-v3-persona-picker .tle-v3-persona-tag-chip {
  display: inline-flex; flex: 0 0 auto; align-items: center; max-width: 100%; padding: 2px 7px;
  border: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 55%, transparent);
  border-radius: 999px; background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 8%, transparent);
  font-size: .72em; line-height: 1.35; overflow-wrap: anywhere;
}
#tle-v3-persona-picker .tle-v3-persona-tag { white-space: nowrap; }


#tle-v3-persona-picker button { white-space: nowrap !important; }

/* TLE-owned panels keep button labels on one line. This does not constrain parent flex wrapping. */
[id^="tle-"] .menu_button,
.tle-sidebar-info .menu_button,
.tle-v3-command-dialog .menu_button { white-space: nowrap; }
`;
  var HOST_SHELL_STYLE = "/* Mobile prompt editor: keep the panel flush to the viewport and place safe-area\n   spacing inside the editor rather than adding an external bottom gap. */\n@media (max-width: 1000px) {\n  body[data-tle-nav] #completion_prompt_manager_popup.drawer-content.openDrawer {\n    top: 0 !important;\n    bottom: 0 !important;\n    height: auto !important;\n    box-sizing: border-box !important;\n    padding-block-start: var(--topBarBlockSize) !important;\n    padding-block-end: 0 !important;\n  }\n}\n\n#sheld#sheld#sheld {\n  position: absolute !important;\n  inset: 0 !important;\n  display: flex !important;\n  flex-direction: column !important;\n  height: 100dvh !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  overflow: hidden !important;\n}\n/* The shell is a definite-height column; the chat fills its remaining space.\n   A zero flex basis prevents each native chat insertion from using its entire\n   message tree as the intrinsic flex basis (particularly with cqw/cqi).\n   Do not modify the theme's container-type, inline size or message styles. */\n#sheld#sheld#sheld #chat {\n  flex: 1 1 0px !important;\n  height: auto !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  overflow-y: auto;\n}\n\n/*\n * ChatSurface-safe floor-0 clearance.\n * The extra space is real #chat padding, not an unmanaged child node.\n * TT's virtualizer already reads paddingBlockStart as part of its geometry.\n */\nbody[data-tle-nav] #chat:not([data-tle-floor-zero-measuring]) {\n  padding-block-start: calc(\n    var(--tle-floor-zero-padding-base, 0px) +\n    max(0px, env(safe-area-inset-top, 0px) + 48px\n      - var(--tle-floor-zero-message-margin, 0px)\n      - var(--tle-floor-zero-row-gap, 0px))\n  ) !important;\n}\n\n/* TLE_CHAT_FADE_STYLES_START */\n/* Fade Engine CSS is owned by the active chat.fade instance. */\n/* TLE_CHAT_FADE_STYLES_END */\n\n#sheld#sheld#sheld #form_sheld {\n  flex: 0 0 auto !important;\n  position: relative !important;\n  z-index: 31 !important;\n}\n\n/* Scroll Bottom CSS is owned by the active chat.scroll-bottom instance. */\n@media (width > 1000px) {\n  #sheld#sheld#sheld {\n    width: min(var(--sheldWidth, 100%), 100%) !important;\n    max-width: 100% !important;\n    margin: 0 auto !important;\n    box-sizing: border-box;\n  }\n  #sheld#sheld#sheld :is(#chat, #form_sheld) {\n    align-self: center !important;\n    width: 100% !important;\n    max-width: 100% !important;\n    margin-inline: auto !important;\n  }\n}\n@media screen and (min-width: 1000px) {\n  .zoomed_avatar.draggable { z-index: 31 !important; }\n}\n@media screen and (min-width: 1000px) {\n  .zoomed_avatar {\n    top: 50dvh;\n    --leftPosition: 50dvw !important;\n    translate: -50% -50% !important;\n    width: max(400px,30dvw);\n    height: max(600px,45dvw);\n  }\n}\n@media (max-width: 1000px) {\n  body[data-tle-nav] {\n    --tle-rail-width: min(var(--tle-requested-width, 68px), calc(100vw - 44px));\n    --tle-row-gap: 1px;\n    --tle-row-preferred: 36px;\n    --tle-panel-left: 12px;\n    --tle-panel-bottom: calc(var(--tle-rail-bottom) + var(--tle-engine-size) + 6px);\n    --tle-native-left: 0px;\n    --tle-native-top: 0px;\n    --tle-native-width: 100vw;\n  }\n  /* A native mobile Drawer is the active viewport, not another rail row.\n     Hide the underlying rail without hiding or reparenting its open drawer. */\n  body[data-tle-nav]:has(#top-settings-holder > .drawer > .drawer-content.openDrawer) #top-bar#top-bar,\n  body[data-tle-nav] #top-settings-holder#top-settings-holder:has(> .drawer > .drawer-content.openDrawer),\n  body[data-tle-nav]:has(#tle-control-panel.drawer-content.openDrawer:not([hidden])) :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder) {\n    visibility: hidden !important;\n    pointer-events: none !important;\n  }\n  body[data-tle-nav] #top-settings-holder#top-settings-holder:has(> .drawer > .drawer-content.openDrawer) > :not(.drawer:has(> .drawer-content.openDrawer)),\n  body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer:has(> .drawer-content.openDrawer) > :is(.drawer-toggle, .tle-drawer-label) {\n    display: none !important;\n    pointer-events: none !important;\n  }\n  /* All top-level mobile Drawers use the same viewport geometry, including\n     the body-mounted Engine Hub. Organizer already lives in a native Drawer. */\n  body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer > .drawer-content.openDrawer,\n  body[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer {\n    inset: 0 auto auto 0 !important;\n    width: 100vw !important;\n    height: 100dvh !important;\n    padding-block-start: calc(var(--tle-rail-top) + 44px) !important;\n    visibility: visible !important;\n    pointer-events: auto !important;\n  }\n  body[data-tle-nav]:has(#top-settings-holder > .drawer > .drawer-content.openDrawer:not([hidden]), #tle-control-panel.drawer-content.openDrawer:not([hidden])) #tle-mobile-hamburger {\n    display: none !important;\n  }\n  body[data-tle-nav]:not([data-tle-external-surface]):not(:has(dialog[open])):has(#top-settings-holder > .drawer > .drawer-content.openDrawer:not([hidden]):not([data-tle-quick-panel]), #tle-control-panel.drawer-content.openDrawer:not([hidden])) #tle-drawer-back {\n    display: inline-flex !important;\n  }\n  #sheld#sheld#sheld { padding-bottom: env(safe-area-inset-bottom, 0px); box-sizing: border-box; }\n}\n#tle-drawer-back {\n  display: none !important;\n  position: fixed;\n  inset: calc(env(safe-area-inset-top, 0px) + 4px) auto auto max(8px, env(safe-area-inset-left, 0px));\n  z-index: 10040;\n  width: 36px;\n  height: 36px;\n  min-width: 36px;\n  margin: 0;\n  padding: 0;\n  border: 0;\n  border-radius: 50%;\n  align-items: center;\n  justify-content: center;\n  box-sizing: border-box;\n  color: var(--SmartThemeBodyColor, inherit);\n  background-color: var(--SmartThemeBlurTintColor, #282027);\n  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1);\n  box-shadow: 0 0 2px rgba(0 0 0 / 22%);\n  font-size: 14px;\n  line-height: 1;\n  cursor: pointer;\n}\n";
  var DRAWER_LABELS_BY_PANEL = Object.freeze({
    "left-nav-panel": "AI\u54CD\u5E94\u914D\u7F6E",
    "sys-settings-panel": "API\u8FDE\u63A5\u914D\u7F6E",
    rm_api_block: "API\u8FDE\u63A5\u914D\u7F6E",
    API: "API\u8FDE\u63A5\u914D\u7F6E",
    AdvancedFormatting: "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E",
    WorldInfo: "\u4E16\u754C\u4E66",
    "user-settings-block": "\u7528\u6237\u8BBE\u7F6E",
    Backgrounds: "\u80CC\u666F",
    "bg-menu": "\u80CC\u666F",
    rm_extensions_block: "\u6269\u5C55\u7A0B\u5E8F",
    extensions_settings: "\u6269\u5C55\u7A0B\u5E8F",
    PersonaManagement: "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406",
    "right-nav-panel": "\u89D2\u8272\u7BA1\u7406"
  });
  var DRAWER_LABELS_BY_ID = Object.freeze({
    "ai-config-button": "AI\u54CD\u5E94\u914D\u7F6E",
    leftNavDrawer: "AI\u54CD\u5E94\u914D\u7F6E",
    "sys-settings-button": "API\u8FDE\u63A5\u914D\u7F6E",
    "api-config-button": "API\u8FDE\u63A5\u914D\u7F6E",
    "advanced-formatting-button": "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E",
    "WI-SP-button": "\u4E16\u754C\u4E66",
    "world-info-button": "\u4E16\u754C\u4E66",
    "user-settings-button": "\u7528\u6237\u8BBE\u7F6E",
    "backgrounds-button": "\u80CC\u666F",
    "extensions-settings-button": "\u6269\u5C55\u7A0B\u5E8F",
    "persona-management-button": "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406",
    "persona-drawer": "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406",
    rightNavHolder: "\u89D2\u8272\u7BA1\u7406",
    "character-management-button": "\u89D2\u8272\u7BA1\u7406"
  });
  var DRAWER_LABEL_ALIASES = /* @__PURE__ */ new Map([
    ["ai response configuration", "AI\u54CD\u5E94\u914D\u7F6E"],
    ["ai \u54CD\u5E94\u914D\u7F6E", "AI\u54CD\u5E94\u914D\u7F6E"],
    ["\u9884\u8BBE\u7BA1\u7406", "AI\u54CD\u5E94\u914D\u7F6E"],
    ["api connections", "API\u8FDE\u63A5\u914D\u7F6E"],
    ["api connection configuration", "API\u8FDE\u63A5\u914D\u7F6E"],
    ["api configuration", "API\u8FDE\u63A5\u914D\u7F6E"],
    ["api \u914D\u7F6E", "API\u8FDE\u63A5\u914D\u7F6E"],
    ["api \u8FDE\u63A5\u914D\u7F6E", "API\u8FDE\u63A5\u914D\u7F6E"],
    ["advanced formatting", "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E"],
    ["\u9AD8\u7EA7\u683C\u5F0F\u5316", "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E"],
    ["world info", "\u4E16\u754C\u4E66"],
    ["world lore", "\u4E16\u754C\u4E66"],
    ["world book", "\u4E16\u754C\u4E66"],
    ["\u4E16\u754C/\u77E5\u8BC6\u4E66", "\u4E16\u754C\u4E66"],
    ["\u4E16\u754C\u4E66\u7BA1\u7406", "\u4E16\u754C\u4E66"],
    ["user settings", "\u7528\u6237\u8BBE\u7F6E"],
    ["background", "\u80CC\u666F"],
    ["backgrounds", "\u80CC\u666F"],
    ["change background image", "\u80CC\u666F"],
    ["\u80CC\u666F\u8BBE\u7F6E", "\u80CC\u666F"],
    ["extension", "\u6269\u5C55\u7A0B\u5E8F"],
    ["extensions", "\u6269\u5C55\u7A0B\u5E8F"],
    ["\u6269\u5C55", "\u6269\u5C55\u7A0B\u5E8F"],
    ["persona management", "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406"],
    ["user persona", "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406"],
    ["user identity management", "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406"],
    ["user \u8EAB\u4EFD\u7BA1\u7406", "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406"],
    ["character management", "\u89D2\u8272\u7BA1\u7406"]
  ]);
  function normalizeDrawerLabel(value) {
    const label = String(value || "").replace(/\s+/g, " ").trim();
    if (!label) return "";
    return DRAWER_LABEL_ALIASES.get(label.toLowerCase()) || label;
  }
  function drawerLabel(drawer, index) {
    const panels = [...drawer.querySelectorAll(".drawer-content[id]")];
    const knownPanel = panels.map((panel) => DRAWER_LABELS_BY_PANEL[panel.id]).find(Boolean);
    const knownDrawer = DRAWER_LABELS_BY_ID[drawer.id];
    if (knownPanel || knownDrawer) return knownPanel || knownDrawer;
    const toggle = drawer.querySelector(":scope > .drawer-toggle");
    const title = [toggle, toggle?.querySelector(".drawer-icon"), drawer, ...panels].flatMap((node) => [
      node?.getAttribute("aria-label"),
      node?.getAttribute("title"),
      node?.getAttribute("data-i18n")?.replace(/^\[title\]/, "")
    ]).find((value) => value?.trim());
    return normalizeDrawerLabel(title) || "\u5BFC\u822A " + (index + 1);
  }
  var COMPATIBILITY_STYLE = '/* Stable Core compatibility layer: keep these opt-in layout repairs with the navigation surface. */\nbody[data-tle-compat-layer-repair] #top-settings-holder#top-settings-holder#top-settings-holder { z-index: 3005 !important; }\nbody[data-tle-compat-layer-repair] #top-bar#top-bar#top-bar { z-index: 3005 !important; }\nbody[data-tle-compat-layer-repair] #left-nav-panel#left-nav-panel#left-nav-panel { z-index: 3000 !important; }\nbody[data-tle-compat-layer-repair] .fillRight.fillRight.fillRight { z-index: 3000 !important; }\nbody[data-tle-compat-layer-repair] .popup { z-index: auto !important; }\nbody[data-tle-compat-layer-repair] .drawer-content.openDrawer:not(#tle-control-panel):not(#completion_prompt_manager_popup) { z-index: auto !important; }\nbody[data-tle-compat-layer-repair] #completion_prompt_manager_popup#completion_prompt_manager_popup#completion_prompt_manager_popup { z-index: 3010 !important; }\nbody[data-tle-compat-layer-repair] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content,\nbody[data-tle-compat-layer-repair] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer { z-index: 3006 !important; }\n\nbody[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle {\n  display: flex !important; position: relative !important;\n  flex: 0 0 min(44px, var(--tle-row-height)) !important;\n  width: min(44px, var(--tle-row-height)) !important;\n  min-width: min(44px, var(--tle-row-height)) !important;\n  max-width: min(44px, var(--tle-row-height)) !important;\n  height: min(44px, var(--tle-row-height)) !important;\n  min-height: min(44px, var(--tle-row-height)) !important;\n  max-height: min(44px, var(--tle-row-height)) !important;\n  align-self: center !important; align-items: center !important;\n  justify-content: center !important; padding: 0 !important;\n  margin: 0 !important; box-sizing: border-box !important;\n  pointer-events: auto !important;\n}\nbody[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon {\n  display: flex !important; position: relative !important;\n  flex: 0 0 100% !important; width: 100% !important; min-width: 100% !important;\n  max-width: 100% !important; height: 100% !important; min-height: 100% !important;\n  max-height: 100% !important; align-items: center !important;\n  justify-content: center !important; padding: 0 !important; margin: 0 !important;\n  box-sizing: border-box !important; pointer-events: auto !important;\n  visibility: visible !important; opacity: var(--tle-nav-icon-opacity, 0.7) !important;\n}\nbody[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon > *,\nbody[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon::before {\n  display: inline-block !important; visibility: visible !important; opacity: 1 !important;\n}\nbody[data-tle-nav][data-tle-compat-nav-repair]:not([data-tle-nav="icons"]) #top-settings-holder#top-settings-holder > .drawer > .tle-drawer-label {\n  display: block !important; flex: 1 1 auto !important; min-width: 0 !important;\n  margin: 0 !important; align-self: center !important; text-align: left !important;\n}\n\nbody[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > .drawer > .tle-drawer-label,\nbody[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > #tle-workspace-header :is(.tle-workspace-greeting, [data-tle-greeting-text], .tle-workspace-subtitle, .tle-workspace-icon-button, #tle-mobile-hamburger),\nbody[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > .tle-sidebar-info :is(.tle-info-title, .tle-info-value, .tle-info-copy, .tle-info-arrow, .tle-info-empty),\nbody[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > #tle-nav-entry .tle-engine-copy :is(strong, small) {\n  color: var(--tle-nav-text-color) !important;\n}\n\nbody[data-tle-compat-structure-repair="true"] #sheld#sheld#sheld #chat#chat {\n  position: relative !important; inset: auto !important; flex: 1 1 0px !important;\n  height: auto !important; min-height: 0 !important; max-height: none !important;\n  overflow-y: auto !important;\n}\nbody[data-tle-compat-structure-repair="true"] #sheld#sheld#sheld #form_sheld#form_sheld {\n  position: relative !important; inset: auto !important; flex: 0 0 auto !important;\n}\n\nbody[data-tle-compat-panel-bg] #top-settings-holder#top-settings-holder#top-settings-holder,\nbody[data-tle-compat-panel-bg] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {\n  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1) !important;\n}\nbody[data-tle-compat-panel-bg][data-tle-compat-panel-bg-mode="custom"] #top-settings-holder#top-settings-holder#top-settings-holder,\nbody[data-tle-compat-panel-bg][data-tle-compat-panel-bg-mode="custom"] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {\n  background-color: var(--tle-compat-panel-bg-custom, #282027) !important;\n}';
  function createNavigationModule(context) {
    const host = context.services.get("host");
    const uiNavigation = context.services.get("ui-navigation");
    const surfaces = context.services.get("ui-surface");
    const resourceCatalog = context.services.get("resource-catalog");
    const quickUI = context.services.get("quick-ui");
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
    const previousLegacyMode = body.getAttribute("data-tle-nav");
    const previousWidth = body.style.getPropertyValue("--tle-v3-rail-width");
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE + HOST_SHELL_STYLE + COMPATIBILITY_STYLE;
    (doc.head || doc.documentElement).appendChild(style);
    const workspaceHeader = createWorkspaceHeader({
      context,
      host,
      uiNavigation,
      resourceCatalog,
      quickUI,
      holder,
      body,
      drawerLabel
    });
    const drawerBack = doc.createElement("button");
    drawerBack.id = "tle-drawer-back";
    drawerBack.type = "button";
    drawerBack.title = "\u8FD4\u56DE\u4FA7\u8FB9\u5BFC\u822A";
    drawerBack.setAttribute("aria-label", "\u8FD4\u56DE\u4FA7\u8FB9\u5BFC\u822A");
    drawerBack.innerHTML = '<i class="fa-solid fa-chevron-left" aria-hidden="true"></i>';
    body.appendChild(drawerBack);
    function returnToNavigation() {
      const mobile = Number(win.innerWidth || 0) <= 1e3;
      if (!mobile || context.signal.aborted || body.hasAttribute("data-tle-external-surface") || doc.querySelector("dialog[open]")) return false;
      const engine = doc.querySelector("#tle-control-panel.drawer-content.openDrawer:not([hidden])");
      const native = [...holder.querySelectorAll(":scope > .drawer > .drawer-content.openDrawer:not([hidden]):not([data-tle-quick-panel])")];
      if (!engine && !native.length) return false;
      if (engine) uiNavigation.activate("engine-hub", { source: "drawer-back" });
      for (const panel of native) {
        if (!panel.classList.contains("openDrawer")) continue;
        const drawer = panel.parentElement;
        const toggle = drawer.querySelector(":scope > .drawer-toggle");
        if (drawer.dataset.tleOwner === "navigation") toggle?.click();
        else (toggle?.querySelector(".drawer-icon") || toggle)?.click();
      }
      workspaceHeader.setOverlayOpen(true);
      return true;
    }
    drawerBack.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      try {
        returnToNavigation();
      } catch (error) {
        context.reportError(error, { action: "navigation.drawer-back" });
      }
    }, { signal: context.signal });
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
        return Number.isFinite(value) && value >= 160 && value <= 420 ? value : 260;
      } catch {
        return 260;
      }
    }
    let railWidth = readStoredWidth();
    let edgeSwipeEnabled = readStoredBoolean(NAV_EDGE_SWIPE_KEY, false);
    let edgeSwipeController = null;
    const previousLabelWidth = body.style.getPropertyValue("--layout-nav-label-width");
    const previousInfoWidth = body.style.getPropertyValue("--layout-nav-info-width");
    const previousRequestedWidth = body.style.getPropertyValue("--tle-requested-width");
    function applyRailWidth() {
      for (const [property, value] of [
        ["--layout-nav-label-width", railWidth + "px"],
        ["--layout-nav-info-width", railWidth + "px"],
        ["--tle-requested-width", uiNavigation.getMode() === "icons" ? "68px" : railWidth + "px"]
      ]) {
        if (body.style.getPropertyValue(property) !== value) body.style.setProperty(property, value);
      }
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
    const FLOOR_ZERO_MEASURING_ATTRIBUTE = "data-tle-floor-zero-measuring";
    const FLOOR_ZERO_PADDING_BASE_VAR = "--tle-floor-zero-padding-base";
    const FLOOR_ZERO_MESSAGE_MARGIN_VAR = "--tle-floor-zero-message-margin";
    const FLOOR_ZERO_ROW_GAP_VAR = "--tle-floor-zero-row-gap";
    const floorZeroProperties = [
      FLOOR_ZERO_PADDING_BASE_VAR,
      FLOOR_ZERO_MESSAGE_MARGIN_VAR,
      FLOOR_ZERO_ROW_GAP_VAR
    ];
    let floorZeroClearanceFrame = 0;
    let floorZeroClearanceTimer = 0;
    let floorZeroClearanceChat = null;
    let previousFloorZeroProperties = null;
    let floorZeroObservedChat = null;
    let floorZeroClearanceObserver = null;
    let floorZeroHasResident = null;
    function clearFloorZeroClearance() {
      const chat = floorZeroClearanceChat;
      if (chat && previousFloorZeroProperties) {
        for (const [property, previous] of previousFloorZeroProperties) {
          if (chat.style.getPropertyValue(property) === previous.value && chat.style.getPropertyPriority(property) === previous.priority) continue;
          if (previous.value) chat.style.setProperty(property, previous.value, previous.priority);
          else chat.style.removeProperty(property);
        }
      }
      floorZeroClearanceChat = null;
      previousFloorZeroProperties = null;
      floorZeroHasResident = null;
    }
    function bindFloorZeroClearance(chat) {
      if (floorZeroClearanceChat === chat) return;
      clearFloorZeroClearance();
      floorZeroClearanceChat = chat;
      previousFloorZeroProperties = new Map(floorZeroProperties.map((property) => [property, {
        value: chat.style.getPropertyValue(property),
        priority: chat.style.getPropertyPriority(property)
      }]));
    }
    function syncFloorZeroClearance() {
      if (context.signal.aborted) return;
      const chat = doc.getElementById("chat");
      if (!body.hasAttribute("data-tle-nav") || !chat) {
        clearFloorZeroClearance();
        return;
      }
      bindFloorZeroClearance(chat);
      const residentMessage = chat.querySelector(":scope > .mes");
      floorZeroHasResident = Boolean(residentMessage);
      const wasMeasuring = chat.hasAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE);
      if (!wasMeasuring) chat.setAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE, "");
      let basePadding = 0;
      let messageMargin = 0;
      let rowGap = 0;
      try {
        const chatStyle = win.getComputedStyle(chat);
        const parsedPadding = Number.parseFloat(chatStyle.paddingBlockStart || chatStyle.paddingTop || "0");
        basePadding = Number.isFinite(parsedPadding) ? parsedPadding : 0;
        const display = chatStyle.display || "";
        const flexDirection = String(chatStyle.flexDirection || "");
        const isGrid = display === "grid" || display === "inline-grid";
        const isFlexColumn = display.includes("flex") && flexDirection.startsWith("column");
        const parsedRowGap = Number.parseFloat(chatStyle.rowGap || chatStyle.gap || "0");
        rowGap = (isGrid || isFlexColumn) && Number.isFinite(parsedRowGap) ? parsedRowGap : 0;
        if (residentMessage) {
          const messageStyle = win.getComputedStyle(residentMessage);
          const parsedMargin = Number.parseFloat(messageStyle.marginBlockStart || messageStyle.marginTop || "0");
          messageMargin = Number.isFinite(parsedMargin) ? parsedMargin : 0;
        }
      } finally {
        if (!wasMeasuring) chat.removeAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE);
      }
      for (const [property, value] of [
        [FLOOR_ZERO_PADDING_BASE_VAR, basePadding + "px"],
        [FLOOR_ZERO_MESSAGE_MARGIN_VAR, messageMargin + "px"],
        [FLOOR_ZERO_ROW_GAP_VAR, rowGap + "px"]
      ]) {
        if (chat.style.getPropertyValue(property) !== value || chat.style.getPropertyPriority(property)) chat.style.setProperty(property, value);
      }
    }
    function queueFloorZeroClearanceSync() {
      if (context.signal.aborted || floorZeroClearanceFrame || floorZeroClearanceTimer) return;
      const run = context.performance?.wrapCallback?.("navigation.floor-zero.frame", () => {
        floorZeroClearanceFrame = 0;
        floorZeroClearanceTimer = 0;
        syncFloorZeroClearance();
      }) || (() => {
        floorZeroClearanceFrame = 0;
        floorZeroClearanceTimer = 0;
        syncFloorZeroClearance();
      });
      if (typeof win.requestAnimationFrame === "function") {
        floorZeroClearanceFrame = win.requestAnimationFrame(run);
      } else {
        floorZeroClearanceTimer = win.setTimeout(run, 16);
      }
    }
    function observeFloorZeroChat() {
      const chat = doc.getElementById("chat");
      if (chat === floorZeroObservedChat) return;
      floorZeroClearanceObserver?.disconnect();
      floorZeroClearanceObserver = null;
      floorZeroObservedChat = chat;
      floorZeroHasResident = null;
      if (chat && typeof win.MutationObserver === "function") {
        floorZeroClearanceObserver = new win.MutationObserver(() => {
          if (context.signal.aborted || floorZeroObservedChat !== chat) return;
          const hasResident = Boolean(chat.querySelector(":scope > .mes"));
          if (hasResident !== floorZeroHasResident) queueFloorZeroClearanceSync();
        });
        floorZeroClearanceObserver.observe(chat, { childList: true });
      }
      queueFloorZeroClearanceSync();
    }
    function ensureRailLayout() {
      const nativeDrawers = [...holder.querySelectorAll(":scope > .drawer")].filter((drawer) => drawer.dataset.tleOwner !== "navigation");
      const anchor = nativeDrawers.at(-1) || holder.querySelector(":scope > #tle-workspace-header");
      const children = [...holder.children];
      const afterAnchor = anchor ? children.slice(children.indexOf(anchor) + 1) : children;
      const items = uiNavigation.list();
      const before = items.filter((item) => item.placement !== "after-info");
      const after = items.filter((item) => item.placement === "after-info");
      const findNode = (item) => holder.querySelector(':scope > [data-nav-id="' + item.id + '"]');
      const station = holder.querySelector(":scope > .tle-sidebar-info");
      const desired = [
        ...before.map(findNode).filter(Boolean),
        ...station ? [station] : [],
        ...after.map(findNode).filter(Boolean)
      ];
      if (desired.every((node, index) => afterAnchor[index] === node)) return;
      const managed = new Set(desired);
      const reference = afterAnchor.find((node) => !managed.has(node)) || null;
      for (const node of desired) holder.insertBefore(node, reference);
    }
    function applyMode(mode) {
      const next = MODE_SET.has(mode) ? mode : "icons";
      if (body.dataset.tleV3Nav !== next) body.dataset.tleV3Nav = next;
      if (body.dataset.tleNav !== next) body.dataset.tleNav = next;
      queueFloorZeroClearanceSync();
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
      const drawers = [...holder.querySelectorAll(":scope > .drawer")].filter((drawer) => drawer.dataset.tleOwner !== "navigation");
      for (const [index, drawer] of drawers.entries()) {
        const toggle = drawer.querySelector(":scope > .drawer-toggle");
        if (!toggle) continue;
        let label = drawer.querySelector(":scope > .tle-drawer-label");
        if (!label) {
          label = doc.createElement("span");
          label.className = "tle-drawer-label";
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
    function createNavigationNode(item) {
      const placement = item.placement === "after-info" ? "after-info" : "before-info";
      if (item.id === "engine-hub" || item.icon === "tle-engine-mark") {
        const section = doc.createElement("section");
        section.id = "tle-nav-entry";
        section.className = "tle-v3-nav-engine";
        section.dataset.tleOwner = "navigation";
        section.dataset.navId = item.id;
        section.dataset.placement = placement;
        const button = doc.createElement("button");
        button.type = "button";
        button.title = item.label;
        button.setAttribute("aria-label", item.label);
        button.setAttribute("aria-expanded", "false");
        button.setAttribute("aria-controls", "tle-control-panel");
        const copy = doc.createElement("span");
        copy.className = "tle-engine-copy";
        const strong = doc.createElement("strong");
        strong.textContent = "TLE";
        const small = doc.createElement("small");
        small.textContent = "Engine Hub";
        copy.append(strong, small);
        button.append(createTleEngineMark(), copy);
        button.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          try {
            uiNavigation.activate(item.id, { source: "navigation" });
          } catch (error) {
            context.reportError(error, { action: "navigation.activate", item: item.id });
          }
        });
        section.appendChild(button);
        return section;
      }
      const drawer = doc.createElement("div");
      drawer.className = "drawer tle-v3-nav-owned-drawer";
      drawer.dataset.tleOwner = "navigation";
      drawer.dataset.navId = item.id;
      drawer.dataset.placement = placement;
      if (item.id === "organizer") drawer.id = "tle-organizer-entry";
      const toggle = doc.createElement("div");
      toggle.className = "drawer-toggle interactable";
      toggle.tabIndex = 0;
      toggle.setAttribute("role", "button");
      toggle.title = item.label;
      toggle.setAttribute("aria-label", item.label);
      toggle.setAttribute("aria-expanded", "false");
      const icon = doc.createElement("div");
      icon.className = "drawer-icon " + String(item.icon || "fa-solid fa-circle") + " interactable closedIcon";
      if (item.id === "organizer") icon.id = "tle-organizer-toggle";
      icon.setAttribute("aria-hidden", "true");
      toggle.appendChild(icon);
      toggle.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        toggle.click();
      });
      toggle.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        try {
          uiNavigation.activate(item.id, { source: "navigation" });
        } catch (error) {
          context.reportError(error, { action: "navigation.activate", item: item.id });
        }
      });
      const label = doc.createElement("span");
      label.className = "tle-drawer-label";
      label.textContent = item.label;
      label.title = item.label;
      label.setAttribute("role", "button");
      label.tabIndex = 0;
      drawer.append(toggle, label);
      return drawer;
    }
    function renderItems() {
      const items = uiNavigation.list();
      const existing = new Map([...holder.children].filter((node) => node.dataset?.navId).map((node) => [node.dataset.navId, node]));
      for (const item of items) {
        let node = existing.get(item.id);
        if (!node) node = createNavigationNode(item);
        else {
          node.dataset.placement = item.placement === "after-info" ? "after-info" : "before-info";
          if (item.id === "engine-hub") {
            const button = node.querySelector("button");
            if (button) {
              button.title = item.label;
              button.setAttribute("aria-label", item.label);
            }
          } else {
            const label = node.querySelector(":scope > .tle-drawer-label");
            const toggle = node.querySelector(":scope > .drawer-toggle");
            const icon = toggle?.querySelector(":scope > .drawer-icon");
            if (label) {
              label.textContent = item.label;
              label.title = item.label;
            }
            const expanded = Boolean(node.querySelector(":scope > .drawer-content.openDrawer"));
            if (toggle) {
              toggle.title = item.label;
              toggle.setAttribute("aria-label", item.label);
              toggle.setAttribute("aria-expanded", String(expanded));
            }
            if (icon) {
              icon.className = "drawer-icon " + String(item.icon || "fa-solid fa-circle") + " interactable " + (expanded ? "openIcon" : "closedIcon");
              if (item.id === "organizer") icon.id = "tle-organizer-toggle";
            }
          }
        }
        if (node.parentElement !== holder) holder.appendChild(node);
        existing.delete(item.id);
      }
      for (const stale of existing.values()) stale.remove();
      ensureRailLayout();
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
      if (target.closest('input, textarea, select, button, a, [role="button"], [contenteditable], pre, code, table, .swipe_left, .swipe_right, [role="slider"], [data-tle-quick-panel], .popup, dialog, #form_sheld')) return true;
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
    const onFloorZeroChatChanged = () => {
      observeFloorZeroChat();
      queueFloorZeroClearanceSync();
    };
    win.addEventListener("chat_changed", onFloorZeroChatChanged, { signal: context.signal });
    win.addEventListener("resize", queueFloorZeroClearanceSync, { passive: true, signal: context.signal });
    doc.addEventListener("change", (event) => {
      if (event.target?.id === "themes") queueFloorZeroClearanceSync();
    }, { capture: true, signal: context.signal });
    observeFloorZeroChat();
    queueFloorZeroClearanceSync();
    const unregisterNavigationSurface = surfaces.register("navigation", holder);
    const unregisterTopBarSurface = surfaces.register("top-bar", topBar);
    const observedNativeDrawers = /* @__PURE__ */ new WeakSet();
    let observer = null;
    function isNavigationOwnedMutationNode(node) {
      return node?.nodeType === 1 && Boolean(node.matches?.('[data-tle-owner="navigation"], .tle-sidebar-info, .tle-drawer-label'));
    }
    function observeNativeDrawerChildren() {
      if (!observer) return;
      for (const drawer of holder.querySelectorAll(":scope > .drawer")) {
        if (drawer.dataset.tleOwner === "navigation" || observedNativeDrawers.has(drawer)) continue;
        observedNativeDrawers.add(drawer);
        observer.observe(drawer, { childList: true });
      }
    }
    let syncFrame = 0;
    function queueSync() {
      if (syncFrame || context.signal.aborted) return;
      syncFrame = win.requestAnimationFrame(() => {
        syncFrame = 0;
        if (context.signal.aborted) return;
        ensureRailLayout();
        syncNativeLabels();
        renderItems();
        observeNativeDrawerChildren();
        queueFloorZeroClearanceSync();
      });
    }
    observer = new win.MutationObserver((records) => {
      const relevant = records.some((record) => {
        const target = record.target;
        const isHolderChildList = target === holder;
        const isNativeDrawerChildList = target?.parentElement === holder && target.classList?.contains("drawer") && target.dataset.tleOwner !== "navigation";
        if (!isHolderChildList && !isNativeDrawerChildList) return false;
        const changedNodes = [...record.addedNodes || [], ...record.removedNodes || []];
        return changedNodes.some((node) => node.nodeType === 1 && !isNavigationOwnedMutationNode(node));
      });
      if (relevant) queueSync();
    });
    observer.observe(holder, { childList: true });
    observeNativeDrawerChildren();
    holder.addEventListener("click", (event) => {
      const label = event.target.closest?.(".tle-drawer-label");
      if (!label || !holder.contains(label)) return;
      event.preventDefault();
      event.stopPropagation();
      label.parentElement?.querySelector(":scope > .drawer-toggle")?.click();
    }, { signal: context.signal });
    holder.addEventListener("keydown", (event) => {
      const label = event.target.closest?.(".tle-drawer-label");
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
      floorZeroClearanceObserver?.disconnect();
      floorZeroClearanceObserver = null;
      if (floorZeroClearanceFrame && typeof win.cancelAnimationFrame === "function") win.cancelAnimationFrame(floorZeroClearanceFrame);
      if (floorZeroClearanceTimer) win.clearTimeout(floorZeroClearanceTimer);
      floorZeroClearanceFrame = 0;
      floorZeroClearanceTimer = 0;
      clearFloorZeroClearance();
      observer.disconnect();
      if (syncFrame) win.cancelAnimationFrame(syncFrame);
      unsubscribeItems();
      unregisterTopBarSurface();
      unregisterNavigationSurface();
      drawerBack.remove();
      workspaceHeader.destroy();
      holder.querySelectorAll(':scope > [data-tle-owner="navigation"]').forEach((node) => node.remove());
      holder.querySelectorAll(":scope > .drawer > .tle-drawer-label").forEach((node) => node.remove());
      style.remove();
      if (previousMode === null) body.removeAttribute("data-tle-v3-nav");
      else body.setAttribute("data-tle-v3-nav", previousMode);
      if (previousLegacyMode === null) body.removeAttribute("data-tle-nav");
      else body.setAttribute("data-tle-nav", previousLegacyMode);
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
    version: "1.0.44",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: ["service:host", "service:ui-navigation", "service:ui-surface", "service:resource-catalog", "service:quick-ui", "settings:read", "settings:write"],
    init: createNavigationModule
  });
  return __toCommonJS(entry_exports);
})();
