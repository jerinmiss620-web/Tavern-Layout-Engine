function makeElement(document, tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = String(text);
  return element;
}

function createSearchDialog({ document, body, signal, title, placeholder, trigger, onClose }) {
  const overlay = makeElement(document, 'section', 'tle-global-search-overlay');
  overlay.id = 'tle-global-search-panel';
  overlay.hidden = true;
  overlay.setAttribute('aria-label', '全局搜索');
  overlay.setAttribute('aria-hidden', 'true');

  const dialog = makeElement(document, 'div', 'popup tle-search-surface');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', title);

  const header = makeElement(document, 'header', 'tle-search-heading');
  const headingCopy = makeElement(document, 'div', 'tle-search-heading-copy');
  headingCopy.append(
    makeElement(document, 'strong', 'tle-search-title', title),
    makeElement(document, 'span', 'tle-search-subtitle', '搜索设置、角色、User 身份、预设与正则'),
  );
  header.appendChild(headingCopy);

  const organizerJump = makeElement(document, 'button', 'tle-search-organizer-jump');
  organizerJump.type = 'button';
  organizerJump.dataset.searchOrganizerJump = 'true';
  organizerJump.setAttribute('aria-label', '进入整理侠资源管理');
  organizerJump.title = '进入整理侠资源管理';
  organizerJump.innerHTML = '<i class="fa-solid fa-layer-group" aria-hidden="true"></i><span>整理侠</span>';
  header.appendChild(organizerJump);

  const close = makeElement(document, 'button', 'tle-search-close');
  close.type = 'button';
  close.setAttribute('aria-label', '关闭全局搜索');
  close.textContent = '×';
  header.appendChild(close);

  const input = makeElement(document, 'input', 'tle-search-field text_pole');
  input.type = 'search';
  input.placeholder = placeholder;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('role', 'searchbox');
  input.setAttribute('enterkeyhint', 'search');
  input.setAttribute('aria-label', '搜索设置、角色、User 身份、预设和正则');
  input.setAttribute('aria-controls', 'tle-search-results');

  const inputWrap = makeElement(document, 'div', 'tle-search-input-wrap tle-search-field-wrap');
  const searchIcon = makeElement(document, 'i', 'fa-solid fa-magnifying-glass');
  searchIcon.setAttribute('aria-hidden', 'true');
  inputWrap.append(searchIcon, input);

  const resultsView = makeElement(document, 'div', 'tle-organizer-search-view');
  const results = makeElement(document, 'div', 'tle-search-results');
  results.id = 'tle-search-results';
  results.setAttribute('role', 'list');
  resultsView.appendChild(results);

  dialog.append(header, inputWrap, resultsView);
  overlay.appendChild(dialog);
  body.appendChild(overlay);

  function hide(restoreFocus = false) {
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
    body.classList.remove('tle-global-search-open');
    input.value = '';
    try { onClose?.(); } catch {}
    if (restoreFocus && trigger?.isConnected) {
      try { trigger.focus({ preventScroll: true }); } catch { try { trigger.focus(); } catch {} }
    }
  }

  function show() {
    overlay.hidden = false;
    overlay.setAttribute('aria-hidden', 'false');
    body.classList.add('tle-global-search-open');
    input.value = '';
    if (typeof input.focus === 'function') {
      if (typeof document.defaultView?.requestAnimationFrame === 'function') {
        document.defaultView.requestAnimationFrame(() => { if (!overlay.hidden) input.focus(); });
      } else input.focus();
    }
  }

  close.addEventListener('click', () => hide(true), { signal });
  overlay.addEventListener('click', event => {
    if (event.target === overlay) hide(true);
  }, { signal });
  dialog.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      hide(true);
    }
  }, { signal });
  return Object.freeze({ overlay, dialog, input, results, open: show, close: hide, destroy() { overlay.remove(); } });
}

export function createWorkspaceHeader(options = {}) {
  const context = options.context;
  const host = options.host;
  const uiNavigation = options.uiNavigation;
  const resourceCatalog = options.resourceCatalog;
  const quickUI = options.quickUI;
  const holder = options.holder;
  const body = options.body;
  const drawerLabel = options.drawerLabel;
  const win = host?.hostWindow;
  const doc = host?.hostDocument;
  if (!context?.signal || !host?.importHostModule || !host?.getNavigationContext
    || !host?.getLegacyStorageItem || !resourceCatalog?.readGroups || !resourceCatalog?.groupsFor
    || !resourceCatalog?.assignmentFor || !resourceCatalog?.groupLabel
    || !quickUI?.makePanel || !quickUI?.node || !quickUI?.button || !quickUI?.closePanel
    || !quickUI?.getCurrentPanelModule || !quickUI?.isCurrentPanel || !quickUI?.closeOwnedPanel
    || !win || !doc || !holder || !body) {
    throw new Error('[TLE Workspace Header] 缺少已验证的宿主或导航服务。');
  }
  const { signal } = context;
  const previousOverlay = body.getAttribute('data-tle-v3-overlay');
  const previousDocked = body.getAttribute('data-tle-v3-docked');
  const previousLegacyOverlay = body.getAttribute('data-tle-overlay');
  const previousLegacyDocked = body.getAttribute('data-tle-docked');

  const header = makeElement(doc, 'header', 'tle-v3-workspace-header tle-workspace-header');
  header.id = 'tle-workspace-header';
  header.dataset.tleOwner = 'navigation';
  const greeting = makeElement(doc, 'button', 'tle-workspace-greeting tle-v3-header-greeting');
  greeting.id = 'tle-workspace-greeting-toggle';
  greeting.type = 'button';
  greeting.setAttribute('aria-haspopup', 'dialog');
  greeting.title = 'Hello, User · 切换 User 身份';
  const greetingLabel = makeElement(doc, 'span', 'tle-v3-header-greeting-label', 'Hello, User.');
  greetingLabel.setAttribute('data-tle-greeting-text', '');
  const greetingIcon = makeElement(doc, 'i', 'fa-solid fa-chevron-down');
  greetingIcon.setAttribute('aria-hidden', 'true');
  greeting.append(greetingLabel, greetingIcon);
  const subtitle = makeElement(doc, 'span', 'tle-workspace-subtitle', 'SILLYTAVERN WORKSPACE');
  const brand = makeElement(doc, 'div', 'tle-workspace-brand');
  brand.append(greeting, subtitle);

  const actions = makeElement(doc, 'div', 'tle-workspace-actions tle-v3-header-actions');
  const searchButton = makeElement(doc, 'button', 'tle-workspace-icon-button tle-v3-header-action');
  searchButton.id = 'tle-workspace-search';
  searchButton.type = 'button';
  searchButton.title = '全局搜索';
  searchButton.setAttribute('aria-label', '全局搜索');
  searchButton.innerHTML = '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>';
  const dockButton = makeElement(doc, 'button', 'tle-workspace-icon-button tle-v3-header-action');
  dockButton.id = 'tle-navigation-dock-toggle';
  dockButton.type = 'button';
  dockButton.title = '停靠侧边导航';
  dockButton.setAttribute('aria-label', '停靠侧边导航');
  dockButton.innerHTML = '<i class="fa-solid fa-thumbtack" aria-hidden="true"></i>';
  const hamburger = makeElement(doc, 'button', 'tle-workspace-icon-button tle-v3-header-action');
  hamburger.id = 'tle-mobile-hamburger';
  hamburger.type = 'button';
  hamburger.title = '展开或收起侧边导航';
  hamburger.setAttribute('aria-label', '展开或收起侧边导航');
  hamburger.innerHTML = '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
  actions.append(searchButton, dockButton, hamburger);
  header.append(brand, actions);
  holder.insertBefore(header, holder.firstChild);

  const searchDialog = createSearchDialog({
    document: doc, body, signal,
    title: '全局搜索', placeholder: '搜索设置、角色、User 身份、预设和正则…', trigger: searchButton,
    onClose: () => {
      searchButton.setAttribute('aria-expanded', 'false');
      searchEntries = [];
      searchLimit = 60;
    },
  });
  const organizerJump = searchDialog.dialog.querySelector('[data-search-organizer-jump]');
  organizerJump?.addEventListener('click', () => {
    searchDialog.close(false);
    try { uiNavigation.activate('organizer', { source: 'global-search' }); }
    catch (error) { context.reportError?.(error, { action: 'navigation.global-search.organizer-jump' }); }
  }, { signal });

  function readLegacy(key, fallback = null) {
    try {
      const value = host.getLegacyStorageItem(key);
      return value == null ? fallback : value;
    } catch { return fallback; }
  }
  function readBooleanSetting(name, legacyKey, fallback) {
    const stored = context.settings.get(name, null);
    if (stored === true || stored === 'true') return true;
    if (stored === false || stored === 'false') return false;
    const legacy = readLegacy(legacyKey, null);
    return legacy == null ? fallback : legacy === 'true';
  }
  let docked = readBooleanSetting('docked', 'tle.navigationDocked', false);
  let pcHamburgerEnabled = readBooleanSetting('pcHamburgerEnabled', 'tle.pcHamburgerEnabled', false);
  let globalSearchEnabled = readBooleanSetting('globalSearchEnabled', 'tle.globalSearch.enabled', true);
  // Overlay navigation starts closed on every mount; pinned/desktop rails stay visible.
  let overlayOpen = false;
  let personaData = null;
  let personaPanel = null;
  let personaSearch = null;
  let personaList = null;
  let personaStatus = null;
  let personaBusy = false;
  const collapsedPersonaGroups = new Set();
  let searchEntries = [];
  let searchGeneration = 0;
  let searchLimit = 60;
  let searchComposing = false;

  function getContext() {
    try { return host.getNavigationContext(); }
    catch { return null; }
  }

  function updateGreeting() {
    const current = getContext();
    const name = String(current?.name1 || doc.querySelector('#your_name')?.value
      || doc.querySelector('#your_name')?.textContent || 'User').trim() || 'User';
    greetingLabel.textContent = 'Hello, ' + name + '.';
    greeting.title = 'Hello, ' + name + ' · 切换 User 身份';
    greeting.setAttribute('aria-label', 'Hello, ' + name + '，切换 User 身份');
  }

  async function getPersonaData() {
    if (personaData) return personaData;
    const current = getContext();
    let personaModule = {};
    let importedPowerUser = null;
    try { personaModule = await host.importHostModule('/scripts/personas.js'); } catch {}
    try {
      const powerModule = await host.importHostModule('/scripts/power-user.js');
      importedPowerUser = powerModule?.power_user || null;
    } catch {}
    // Prefer the current Tavern context; the imported module may still hold an older object.
    const powerUser = current?.powerUserSettings || importedPowerUser || {};
    const raw = powerUser?.personas || {};
    const descriptions = powerUser?.persona_descriptions || {};
    const entries = Object.entries(raw).map(([key, value]) => {
      const detail = descriptions?.[key] || {};
      const name = String(value || '未命名身份');
      const remark = String(detail.title || '').trim();
      const description = String(detail.description || '');
      const rawTags = Array.isArray(detail.tags) ? detail.tags : Array.isArray(detail.tag) ? detail.tag : [];
      const tags = [...new Set(rawTags.map(tag => typeof tag === 'string' ? tag : String(tag?.name || ''))
        .map(tag => tag.trim()).filter(Boolean))].slice(0, 3);
      let avatarUrl = '';
      try {
        const thumbnail = current?.getThumbnailUrl || win.getThumbnailUrl;
        if (typeof thumbnail === 'function') avatarUrl = String(thumbnail('persona', key) || '');
      } catch {}
      return {
        id: String(key),
        avatar: String(key),
        name,
        detail: '备注：' + (remark || '未填写'),
        tags,
        avatarUrl,
        search: [remark, description, ...tags].filter(Boolean).join(' '),
      };
    }).filter(item => item.avatar && item.name);
    personaData = {
      personaModule,
      powerUser,
      entries,
      current: String(personaModule?.user_avatar || powerUser?.user_avatar || ''),
    };
    return personaData;
  }

  async function choosePersona(item) {
    const panel = personaPanel;
    if (!panel || personaBusy || !quickUI.isCurrentPanel(panel)) return;
    personaBusy = true;
    for (const button of personaList?.querySelectorAll('button[data-quick-key]') || []) button.disabled = true;
    try {
      const data = await getPersonaData();
      const setter = data.personaModule?.setUserAvatar;
      if (typeof setter !== 'function') throw new Error('当前酒馆没有提供 User 身份切换接口。');
      const current = getContext();
      const livePowerUser = current?.powerUserSettings || data.powerUser;
      if (livePowerUser && !Object.hasOwn(livePowerUser.personas || {}, item.avatar)) {
        personaData = null;
        throw new Error('该 User 身份已不存在，请重新打开列表。');
      }
      await setter(item.avatar);
      data.current = item.avatar;
      quickUI.closePanel(true);
      updateGreeting();
    } catch (error) {
      personaBusy = false;
      if (personaPanel === panel && quickUI.isCurrentPanel(panel)) {
        renderPersonaResults();
        if (personaStatus) personaStatus.textContent = '切换失败：' + (error?.message || '请重试。');
      }
      throw error;
    }
  }

  function renderPersonaResults() {
    const panel = personaPanel;
    if (!panel || !quickUI.isCurrentPanel(panel) || !personaList || !personaStatus) return;
    const query = String(personaSearch?.value || '').trim().toLocaleLowerCase();
    const groupData = resourceCatalog.readGroups();
    const groups = resourceCatalog.groupsFor(groupData, 'persona');
    const sections = [...groups, { id: '', name: '未分组', icon: '', collapsed: false }];
    const sectionsById = new Map(sections.map(group => [group.id, group]));
    const grouped = new Map();

    for (const item of personaData?.entries || []) {
      const groupId = resourceCatalog.assignmentFor(groupData, 'persona', item.avatar);
      const group = sectionsById.get(groupId) || sectionsById.get('');
      const haystack = [item.name, item.avatar, item.detail, item.search, group.name]
        .filter(Boolean).join(' ').toLocaleLowerCase();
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
      const details = quickUI.node('details', 'wide100p');
      details.open = Boolean(query) || !collapsedPersonaGroups.has(group.id);
      const summary = quickUI.node('summary', 'inline-drawer-header',
        resourceCatalog.groupLabel(group) + '（' + matches.length + '）');
      details.appendChild(summary);
      details.addEventListener('toggle', () => {
        if (query) return;
        if (details.open) collapsedPersonaGroups.delete(group.id);
        else collapsedPersonaGroups.add(group.id);
      }, { signal: panel.abort.signal });

      for (const item of matches) {
        const selected = item.avatar === personaData.current;
        const button = quickUI.node('button', 'tle-quick-option');
        button.type = 'button';
        button.dataset.quickKey = item.avatar;
        button.setAttribute('aria-pressed', String(selected));
        button.classList.toggle('active', selected);
        button.disabled = personaBusy;

        const row = quickUI.node('span', 'tle-quick-option-row');
        const avatar = quickUI.node('span', 'tle-quick-avatar');
        avatar.dataset.kind = 'persona';
        if (item.avatarUrl) {
          const image = quickUI.node('img');
          image.src = item.avatarUrl;
          image.alt = '';
          image.loading = 'lazy';
          image.decoding = 'async';
          image.addEventListener('error', () => {
            avatar.classList.add('is-fallback');
            image.remove();
          }, { once: true, signal: panel.abort.signal });
          avatar.appendChild(image);
        } else {
          avatar.classList.add('is-fallback');
        }

        const copy = quickUI.node('span', 'tle-quick-option-copy');
        copy.append(
          quickUI.node('span', 'tle-quick-option-name', (selected ? '✓ ' : '') + item.name),
          quickUI.node('small', '', item.detail || '备注：未填写'),
        );
        if (item.tags?.length) copy.appendChild(quickUI.node('small', '', '标签：' + item.tags.join(' · ')));
        row.append(avatar, copy);
        button.appendChild(row);
        button.addEventListener('click', () => {
          void choosePersona(item).catch(error => {
            host.notify?.('error', error?.message || '切换 User 身份失败。');
          });
        }, { signal: panel.abort.signal });
        details.appendChild(button);
      }
      fragment.appendChild(details);
    }

    if (!matchCount) {
      fragment.appendChild(quickUI.node('p', '',
        personaData?.entries?.length ? '没有匹配的 User 身份。' : '当前酒馆没有可用的 User 身份。'));
    }
    personaList.replaceChildren(fragment);
    personaStatus.textContent = personaData?.entries?.length
      ? matchCount + ' 项'
      : '未读取到可用身份，可刷新或跳转原面板。';
  }

  function personaJumpEnabled() {
    try {
      const saved = JSON.parse(readLegacy('tle.sidebarInfo.v1', '{}') || '{}');
      return saved?.persona?.jump !== false;
    } catch { return true; }
  }

  async function refreshPersonaPicker() {
    const query = String(personaSearch?.value || '');
    try {
      personaBusy = false;
      personaData = null;
      await getPersonaData();
      if (!personaPanel || !quickUI.isCurrentPanel(personaPanel)) return;
      if (personaSearch) personaSearch.value = query;
      renderPersonaResults();
    } catch (error) {
      if (personaStatus) personaStatus.textContent = '刷新失败：' + (error?.message || '请重试。');
      host.notify?.('error', error?.message || '无法刷新 User 身份列表。');
    }
  }

  async function openPersonaPicker(trigger = greeting) {
    try {
      if (quickUI.getCurrentPanelModule() === 'persona') {
        quickUI.closePanel(true);
        return;
      }
      personaData = null;
      personaBusy = false;
      collapsedPersonaGroups.clear();
      const groupData = resourceCatalog.readGroups();
      for (const group of resourceCatalog.groupsFor(groupData, 'persona')) {
        if (group.collapsed) collapsedPersonaGroups.add(group.id);
      }

      const panel = quickUI.makePanel('当前User身份 · 快速切换', trigger, 'persona');
      personaPanel = panel;

      const search = quickUI.node('input', 'text_pole');
      search.type = 'search';
      search.placeholder = '搜索身份、备注或分组…';
      search.setAttribute('aria-label', search.placeholder);
      search.autocomplete = 'off';
      search.spellcheck = false;

      const searchWrap = quickUI.node('div', 'tle-search-field-wrap');
      const searchIcon = quickUI.node('i', 'fa-solid fa-magnifying-glass');
      searchIcon.setAttribute('aria-hidden', 'true');
      searchWrap.append(searchIcon, search);

      const status = quickUI.node('small', '', '正在读取…');
      status.setAttribute('role', 'status');
      const list = quickUI.node('div', 'flex-container flexFlowColumn flexNoGap scrollableInner');
      Object.assign(list.style, { overflowY: 'auto', minHeight: '0', flex: '1 1 auto' });
      list.setAttribute('role', 'group');

      const footer = quickUI.node('div', 'flex-container');
      const refreshButton = quickUI.button('刷新', () => void refreshPersonaPicker());
      refreshButton.dataset.tlePersonaRefresh = 'true';
      footer.appendChild(refreshButton);
      if (personaJumpEnabled()) {
        const jumpButton = quickUI.button('跳转原面板', () => {
          quickUI.closePanel(false);
          openDrawer('#PersonaManagement');
        });
        jumpButton.dataset.tlePersonaJump = 'true';
        footer.appendChild(jumpButton);
      }

      panel.body.append(searchWrap, list, status, footer);
      personaSearch = search;
      personaList = list;
      personaStatus = status;
      panel.abort.signal.addEventListener('abort', () => {
        if (personaPanel === panel) {
          personaPanel = null;
          personaSearch = null;
          personaList = null;
          personaStatus = null;
          personaBusy = false;
        }
      }, { once: true });

      search.addEventListener('input', renderPersonaResults, { signal: panel.abort.signal });
      search.addEventListener('compositionend', renderPersonaResults, { signal: panel.abort.signal });
      panel.node.addEventListener('keydown', event => {
        if (event.isComposing || event.keyCode === 229) return;
        const buttons = [...list.querySelectorAll('button[data-quick-key]:not(:disabled)')];
        if (!buttons.length) return;
        const activeIndex = buttons.indexOf(doc.activeElement);
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          buttons[(activeIndex + 1 + buttons.length) % buttons.length].focus();
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          buttons[(activeIndex - 1 + buttons.length) % buttons.length].focus();
        } else if (event.key === 'Enter' && event.target === search) {
          event.preventDefault();
          buttons[0].click();
        }
      }, { signal: panel.abort.signal });

      await getPersonaData();
      if (!quickUI.isCurrentPanel(panel)) return;
      renderPersonaResults();
    } catch (error) {
      if (personaStatus) personaStatus.textContent = '读取失败：' + (error?.message || '请重试。');
      host.notify?.('error', error?.message || '无法读取 User 身份列表。');
    }
  }

  function openDrawer(target) {
    const node = typeof target === 'string' ? doc.querySelector(target) : target;
    const drawer = node?.closest?.('.drawer');
    const toggle = drawer?.querySelector(':scope > .drawer-toggle');
    if (!toggle) return false;
    const panel = drawer.querySelector(':scope > .drawer-content');
    if (panel?.classList.contains('openDrawer')) return true;
    toggle.click();
    return true;
  }

  async function buildSearchEntries() {
    const entries = [];
    for (const item of uiNavigation.list()) {
      entries.push({
        id: 'nav:' + item.id, label: item.label, detail: 'TLE 功能',
        action: () => uiNavigation.activate(item.id, { source: 'global-search' }),
      });
    }
    const drawers = [...holder.querySelectorAll(':scope > .drawer')];
    for (const [index, drawer] of drawers.entries()) {
      const label = drawerLabel(drawer, index);
      entries.push({
        id: 'drawer:' + index, label, detail: '酒馆原生面板',
        action: () => openDrawer(drawer.querySelector(':scope > .drawer-content')),
      });
    }

    const current = getContext();
    const characters = Array.isArray(current?.characters) ? current.characters : [];
    for (const [index, character] of characters.entries()) {
      if (!character?.name || !character?.avatar) continue;
      entries.push({
        id: 'character:' + index, label: character.name, detail: '角色',
        action: async () => {
          const script = await host.importHostModule('/script.js');
          if (script.isGenerating?.()) throw new Error('请等待当前生成结束后再切换角色。');
          await script.selectCharacterById(index);
          script.setActiveCharacter?.(character.avatar);
          script.saveSettingsDebounced?.();
        },
      });
    }
    const groups = Array.isArray(current?.groups) ? current.groups : [];
    for (const group of groups) {
      if (!group?.name || group.id == null) continue;
      entries.push({
        id: 'group:' + group.id, label: group.name, detail: '群组',
        action: async () => {
          const script = await host.importHostModule('/script.js');
          if (script.isGenerating?.()) throw new Error('请等待当前生成结束后再切换群组。');
          const groupModule = await host.importHostModule('/scripts/group-chats.js');
          await groupModule.openGroupById(String(group.id));
          script.setActiveGroup?.(String(group.id));
          script.saveSettingsDebounced?.();
        },
      });
    }

    try {
      const data = await getPersonaData();
      for (const persona of data.entries) {
        entries.push({
          id: 'persona:' + persona.id, label: persona.name, detail: 'User 身份',
          action: () => choosePersona(persona),
        });
      }
    } catch {}

    const presetSelects = [
      '#settings_preset_openai', '#settings_preset_textgenerationwebui', '#settings_preset',
      '#context_presets', '#instruct_presets', '#sysprompt_select', '#reasoning_select',
    ];
    for (const selector of presetSelects) {
      const select = doc.querySelector(selector);
      if (!select || select.tagName !== 'SELECT') continue;
      for (const option of [...select.options]) {
        if (!option.value || !option.textContent?.trim()) continue;
        entries.push({
          id: 'preset:' + selector + ':' + option.value,
          label: option.textContent.trim(), detail: '预设',
          action: () => {
            openDrawer(select);
            select.value = option.value;
            select.dispatchEvent(new win.Event('change', { bubbles: true }));
          },
        });
      }
    }
    const worldSelect = doc.querySelector('#world_editor_select, #WorldInfo #world_info, #world_info');
    if (worldSelect?.tagName === 'SELECT') {
      for (const option of [...worldSelect.options]) {
        if (!option.value || !option.textContent?.trim()) continue;
        entries.push({
          id: 'world:' + option.value, label: option.textContent.trim(), detail: '世界书',
          action: () => {
            openDrawer(worldSelect);
            worldSelect.value = option.value;
            worldSelect.dispatchEvent(new win.Event('change', { bubbles: true }));
          },
        });
      }
    }
    const currentCharacter = current?.characters?.[Number(current?.characterId)] || null;
    const regexGroups = [
      ['saved_regex_scripts', '全局正则', current?.regex?.global],
      ['saved_scoped_scripts', '当前角色正则', currentCharacter?.data?.extensions?.regex_scripts],
      ['saved_preset_scripts', '当前预设正则', current?.regex?.preset],
    ];
    for (const [container, detail, rules] of regexGroups) {
      for (const rule of Array.isArray(rules) ? rules : []) {
        const name = String(rule?.scriptName || '').trim();
        if (!name) continue;
        const row = [...doc.querySelectorAll('#' + container + ' .regex-script-label')]
          .find(node => (node.querySelector('.regex_script_name')?.textContent || '').trim() === name);
        entries.push({
          id: 'regex:' + container + ':' + String(rule.id || name),
          label: name,
          detail,
          search: 'regex 正则表达式',
          action: () => {
            const drawer = doc.querySelector('#rm_extensions_block, #extensions_settings');
            if (drawer) openDrawer(drawer);
            row?.scrollIntoView?.({ block: 'center', behavior: 'instant' });
          },
        });
      }
    }

    for (const row of doc.querySelectorAll('#regex_container .regex-script-label')) {
      const container = row.closest('#saved_regex_scripts, #saved_scoped_scripts, #saved_preset_scripts');
      const name = row.querySelector('.regex_script_name')?.textContent?.trim()
        || row.getAttribute('title') || '';
      if (!container || !name) continue;
      entries.push({
        id: 'regex:' + (container.id || 'regex') + ':' + (row.id || name),
        label: name,
        detail: container.id === 'saved_scoped_scripts' ? '当前角色正则'
          : container.id === 'saved_preset_scripts' ? '当前预设正则' : '全局正则',
        action: () => {
          const drawer = doc.querySelector('#rm_extensions_block, #extensions_settings');
          if (drawer) openDrawer(drawer);
          row.scrollIntoView?.({ block: 'center', behavior: 'instant' });
        },
      });
    }

    const panelNames = new Map([
      ['left-nav-panel', '预设管理'],
      ['rm_api_block', 'API 连接配置'],
      ['AdvancedFormatting', '高级格式化设置'],
      ['advanced_formatting', '高级格式化设置'],
      ['WorldInfo', '世界书管理'],
      ['user-settings-block', '用户设置'],
      ['rm_extensions_block', '扩展程序'],
      ['extensions_settings', '扩展程序'],
      ['PersonaManagement', 'User 身份管理'],
      ['right-nav-panel', '角色管理'],
    ]);
    for (const [panelId, panelName] of panelNames) {
      const root = doc.getElementById(panelId);
      if (!root) continue;
      for (const control of root.querySelectorAll('input[id]:not([type="hidden"]):not([type="password"]):not([type="file"]), select[id], textarea[id], button[id], [role="button"][id]')) {
        if (control.closest('.popup, #tle-v3-global-search, #tle-v3-persona-picker')) continue;
        const label = doc.querySelector('label[for="' + control.id.replace(/"/g, '\\"') + '"]')
          || control.closest('label');
        const title = String(label?.textContent || control.getAttribute('aria-label')
          || control.getAttribute('title') || control.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim();
        if (!title || title.length > 120) continue;
        entries.push({
          id: 'setting:' + panelId + ':' + control.id,
          label: title,
          detail: panelName + '设置',
          action: () => {
            openDrawer(control);
            control.scrollIntoView?.({ block: 'center', behavior: 'instant' });
            if (typeof control.focus === 'function') control.focus({ preventScroll: true });
          },
        });
      }
    }
    return entries;
  }

  async function renderSearchResults() {
    const generation = ++searchGeneration;
    const rawQuery = String(searchDialog.input.value || '');
    const query = rawQuery.trim().toLocaleLowerCase();
    searchDialog.results.replaceChildren();

    if (!query) {
      searchEntries = [];
      const status = makeElement(doc, 'div', 'tle-search-status',
        '输入关键词，搜索设置、角色、身份、预设和正则');
      status.setAttribute('role', 'status');
      searchDialog.results.appendChild(status);
      return;
    }

    try {
      const entries = await buildSearchEntries();
      if (generation !== searchGeneration || searchDialog.overlay.hidden) return;
      const tokens = query.split(/\s+/).filter(Boolean);
      searchEntries = entries.filter(item => {
        const haystack = (item.label + ' ' + item.detail + ' ' + (item.search || '')).toLocaleLowerCase();
        return tokens.every(token => haystack.includes(token));
      });
      const status = makeElement(doc, 'div', 'tle-search-status',
        searchEntries.length ? '找到 ' + searchEntries.length + ' 项' : '无结果');
      status.setAttribute('role', 'status');
      searchDialog.results.appendChild(status);

      for (const [index, item] of searchEntries.slice(0, searchLimit).entries()) {
        const button = makeElement(doc, 'button', 'tle-search-result');
        button.type = 'button';
        button.dataset.searchResult = String(index);
        button.append(
          makeElement(doc, 'span', '', item.label),
          makeElement(doc, 'small', '', item.detail),
        );
        searchDialog.results.appendChild(button);
      }
      if (searchEntries.length > searchLimit) {
        const more = makeElement(doc, 'button', 'tle-search-more',
          '显示更多（还剩 ' + (searchEntries.length - searchLimit) + ' 项）');
        more.type = 'button';
        searchDialog.results.appendChild(more);
      }
    } catch (error) {
      searchDialog.results.replaceChildren(makeElement(doc, 'div', 'tle-search-status',
        error?.message || '搜索索引暂时不可用。'));
    }
  }

  async function activateSearchResult(index) {
    const item = searchEntries[index];
    if (!item) return;
    searchDialog.close(true);
    try { await item.action(); }
    catch (error) { host.notify?.('error', error?.message || '执行搜索结果失败。'); }
    updateGreeting();
  }

  function isMobile() {
    try {
      if (typeof win.matchMedia === 'function' && win.matchMedia('(max-width: 1000px)')?.matches) return true;
    } catch {}
    return Number(win.innerWidth || 0) > 0 && Number(win.innerWidth) <= 1000;
  }
  function supportsHamburgerNavigation() {
    return isMobile() || pcHamburgerEnabled;
  }
  function usesHamburger() {
    return supportsHamburgerNavigation() && !docked;
  }
  function closeNativeDrawers() {
    const openDrawers = holder.querySelectorAll(':scope > .drawer > .drawer-content.openDrawer:not(.pinnedOpen)');
    for (const content of openDrawers) {
      content.closest('.drawer')?.querySelector(':scope > .drawer-toggle')?.click();
    }
  }
  function applyDock() {
    const nextDocked = String(docked);
    const nextHidden = !(supportsHamburgerNavigation() || docked);
    if (body.dataset.tleV3Docked === nextDocked
      && body.dataset.tleDocked === nextDocked
      && dockButton.hidden === nextHidden
      && dockButton.getAttribute('aria-pressed') === nextDocked) {
      return;
    }
    body.dataset.tleV3Docked = String(docked);
    body.dataset.tleDocked = String(docked);
    dockButton.hidden = !(supportsHamburgerNavigation() || docked);
    dockButton.setAttribute('aria-pressed', String(docked));
    dockButton.title = docked ? '停靠侠：已停靠，点击取消停靠' : '停靠侠：固定侧边导航栏';
    dockButton.setAttribute('aria-label', docked ? '取消停靠侧边导航栏' : '停靠侧边导航栏');
    dockButton.classList.toggle('active', docked);
  }
  function applyOverlay(open) {
    const mode = usesHamburger();
    overlayOpen = mode ? Boolean(open) : true;
    const nextOverlay = overlayOpen ? 'open' : 'closed';
    const nextExpanded = String(overlayOpen);
    const targetParent = overlayOpen ? actions : body;
    if (mode
      && body.dataset.tleV3Overlay === nextOverlay
      && body.dataset.tleOverlay === nextOverlay
      && hamburger.parentElement === targetParent
      && hamburger.hidden === false
      && hamburger.getAttribute('aria-expanded') === nextExpanded) {
      return;
    }
    if (!mode
      && !body.hasAttribute('data-tle-v3-overlay')
      && !body.hasAttribute('data-tle-overlay')
      && hamburger.parentElement === targetParent
      && hamburger.hidden === true
      && hamburger.getAttribute('aria-expanded') === nextExpanded) {
      return;
    }
    if (mode) {
      body.dataset.tleV3Overlay = overlayOpen ? 'open' : 'closed';
      body.dataset.tleOverlay = overlayOpen ? 'open' : 'closed';
    } else {
      body.removeAttribute('data-tle-v3-overlay');
      body.removeAttribute('data-tle-overlay');
    }
    if (overlayOpen) actions.appendChild(hamburger);
    else body.appendChild(hamburger);
    hamburger.classList.toggle('tle-v3-floating-hamburger', !overlayOpen);
    hamburger.hidden = !mode;
    hamburger.setAttribute('aria-expanded', String(overlayOpen));
    hamburger.title = overlayOpen ? '收起导航' : '展开导航';
    hamburger.setAttribute('aria-label', hamburger.title);
    hamburger.innerHTML = overlayOpen
      ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i>'
      : '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
  }

  function setPcHamburgerEnabled(enabled) {
    pcHamburgerEnabled = Boolean(enabled);
    context.settings.set('pcHamburgerEnabled', pcHamburgerEnabled);
    try { host.setLegacyStorageItem('tle.pcHamburgerEnabled', String(pcHamburgerEnabled)); } catch {}
    if (!pcHamburgerEnabled && !isMobile()) overlayOpen = false;
    applyDock();
    applyOverlay(overlayOpen);
    return pcHamburgerEnabled;
  }
  function setGlobalSearchEnabled(enabled) {
    globalSearchEnabled = Boolean(enabled);
    context.settings.set('globalSearchEnabled', globalSearchEnabled);
    try { host.setLegacyStorageItem('tle.globalSearch.enabled', String(globalSearchEnabled)); } catch {}
    searchButton.hidden = !globalSearchEnabled;
    body.toggleAttribute('data-tle-search-available', globalSearchEnabled);
    if (!globalSearchEnabled && !searchDialog.overlay.hidden) searchDialog.close(false);
    return globalSearchEnabled;
  }
  function getSettings() {
    return Object.freeze({ pcHamburgerEnabled, globalSearchEnabled, docked, overlayOpen });
  }

  greeting.setAttribute('aria-controls', 'tle-quick-picker');
  greeting.addEventListener('click', () => void openPersonaPicker(greeting), { signal });
  searchButton.hidden = !globalSearchEnabled;
  body.toggleAttribute('data-tle-search-available', globalSearchEnabled);
  searchButton.addEventListener('click', () => {
    if (!globalSearchEnabled) return;
    if (!searchDialog.overlay.hidden) {
      searchDialog.close(true);
      return;
    }
    if (quickUI.getCurrentPanelModule() === 'persona') quickUI.closePanel(false);
    closeNativeDrawers();
    searchButton.setAttribute('aria-expanded', 'true');
    searchDialog.open();
    void renderSearchResults();
    if (usesHamburger() && overlayOpen) applyOverlay(false);
  }, { signal });
  dockButton.addEventListener('click', () => {
    docked = !docked;
    context.settings.set('docked', docked);
    try { host.setLegacyStorageItem('tle.navigationDocked', String(docked)); } catch {}
    applyDock();
    if (docked) closeNativeDrawers();
    applyOverlay(false);
  }, { signal });
  hamburger.addEventListener('click', () => {
    if (!overlayOpen) closeNativeDrawers();
    applyOverlay(!overlayOpen);
  }, { signal });
  // Match Stable outside-click dismissal without intercepting native click actions.
  doc.addEventListener('click', event => {
    if (!overlayOpen || !usesHamburger()) return;
    const target = event.target;
    if (!target?.closest || holder.contains(target) || hamburger.contains(target)) return;
    if (target.closest('#tle-control-panel, [data-tle-quick-panel], #tle-global-search-panel, #tle-mobile-debugger, #tle-debugger-restore')) return;
    applyOverlay(false);
  }, { capture: true, signal });
  searchDialog.input.addEventListener('compositionstart', () => { searchComposing = true; }, { signal });
  searchDialog.input.addEventListener('input', () => {
    if (searchComposing) return;
    searchLimit = 60;
    void renderSearchResults();
  }, { signal });
  searchDialog.input.addEventListener('compositionend', () => {
    searchComposing = false;
    searchLimit = 60;
    void renderSearchResults();
  }, { signal });
  searchDialog.results.addEventListener('click', event => {
    const more = event.target?.closest?.('.tle-search-more');
    if (more && searchDialog.results.contains(more)) {
      searchLimit += 60;
      void renderSearchResults();
      return;
    }
    const button = event.target?.closest?.('[data-search-result]');
    if (!button || !searchDialog.results.contains(button)) return;
    void activateSearchResult(Number(button.dataset.searchResult));
  }, { signal });
  searchDialog.dialog.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const buttons = [...searchDialog.results.querySelectorAll('.tle-search-result, .tle-search-more')];
      if (!buttons.length) return;
      event.preventDefault();
      const index = buttons.indexOf(doc.activeElement);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = index < 0
        ? (step > 0 ? 0 : buttons.length - 1)
        : (index + step + buttons.length) % buttons.length;
      buttons[nextIndex]?.focus();
    } else if (event.key === 'Enter' && event.target === searchDialog.input) {
      event.preventDefault();
      if (searchEntries.length) void activateSearchResult(0);
    }
  }, { signal });
  win.addEventListener('resize', () => {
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
      if (quickUI.getCurrentPanelModule() === 'persona') quickUI.closePanel(false);
      if (!searchDialog.overlay.hidden) {
        searchDialog.close(true);
        return;
      }
      searchButton.setAttribute('aria-expanded', 'true');
      searchDialog.open();
      void renderSearchResults();
    },
    openPersonaPicker,
    setPcHamburgerEnabled,
    setGlobalSearchEnabled,
    getSettings,
    isHamburgerActive: usesHamburger,
    isOverlayOpen() { return overlayOpen; },
    setOverlayOpen(open) { applyOverlay(open); return overlayOpen; },
    isSearchOpen() { return !searchDialog.overlay.hidden; },
    destroy() {
      searchGeneration++;
      searchDialog.destroy();
      try { quickUI.closeOwnedPanel('persona'); } catch {}
      header.remove();
      hamburger.remove();
      if (previousOverlay === null) body.removeAttribute('data-tle-v3-overlay');
      else body.setAttribute('data-tle-v3-overlay', previousOverlay);
      if (previousLegacyOverlay === null) body.removeAttribute('data-tle-overlay');
      else body.setAttribute('data-tle-overlay', previousLegacyOverlay);
      if (previousDocked === null) body.removeAttribute('data-tle-v3-docked');
      else body.setAttribute('data-tle-v3-docked', previousDocked);
      if (previousLegacyDocked === null) body.removeAttribute('data-tle-docked');
      else body.setAttribute('data-tle-docked', previousLegacyDocked);
    },
  });
}
