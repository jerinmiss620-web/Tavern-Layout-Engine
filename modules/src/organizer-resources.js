/**
 * TLE Organizer Resources module.
 *
 * Owns Organizer-only background catalog/deletion and character chat-file
 * management. It deliberately does not own the shared resource picker or
 * quick-switch UI; those remain Core services used by the Information Station
 * and Session Companion.
 */
export default function createOrganizerResourcesModule(context) {
  const win = context?.host?.window;
  const doc = context?.host?.document;
  const moduleSignal = context?.signal;
  if (!win || !doc || !moduleSignal || typeof moduleSignal.addEventListener !== 'function') {
    throw new Error('Organizer Resources requires Core host access and a module AbortSignal.');
  }

  const instances = new Set();
  let destroyed = false;

  const GROUP_STORAGE_KEY = 'tle.quickGroups.v2';
  const GROUP_LEGACY_STORAGE_KEY = 'tle.quickGroups.v1';
  const GROUP_API_VERSION = '1.1.0';

  function normalizeGroupModules(modules) {
    if (!Array.isArray(modules) || !modules.length) {
      throw new Error('Organizer group storage requires a non-empty module catalog.');
    }
    const seen = new Set();
    return modules.map(item => {
      const id = String(item?.id || '').trim();
      if (!id || seen.has(id)) throw new Error('Organizer group module IDs must be non-empty and unique.');
      seen.add(id);
      return { id, title: String(item?.title || id) };
    });
  }

  function cleanGroupList(value) {
    return Array.isArray(value)
      ? value.filter(group => group && typeof group.id === 'string' && typeof group.name === 'string')
        .map(group => ({
          id: group.id,
          name: group.name,
          keyword: typeof group.keyword === 'string' ? group.keyword : '',
          icon: typeof group.icon === 'string' ? group.icon.trim() : '',
          collapsed: group.collapsed === true,
        }))
      : [];
  }

  function emptyGroupState(modules) {
    const groupsByModule = Object.create(null);
    const assignments = Object.create(null);
    for (const item of modules) {
      groupsByModule[item.id] = [];
      assignments[item.id] = Object.create(null);
    }
    return { schema: 2, groupsByModule, assignments };
  }

  function readGroups({ modules, storageKey = GROUP_STORAGE_KEY, legacyStorageKey = GROUP_LEGACY_STORAGE_KEY } = {}) {
    assertModuleActive();
    const definitions = normalizeGroupModules(modules);
    try {
      const current = JSON.parse(win.localStorage.getItem(storageKey) || 'null');
      if (current?.schema === 2 && current.groupsByModule && typeof current.groupsByModule === 'object') {
        const groupsByModule = Object.create(null);
        for (const item of definitions) groupsByModule[item.id] = cleanGroupList(current.groupsByModule[item.id]);
        const assignments = Object.create(null);
        for (const item of definitions) {
          const map = current.assignments?.[item.id];
          assignments[item.id] = map && typeof map === 'object' ? { ...map } : Object.create(null);
        }
        return { schema: 2, groupsByModule, assignments };
      }

      // One-time migration from v1's shared group list. Preserve all existing
      // assignments and retain unassigned legacy groups under Presets.
      const legacy = JSON.parse(win.localStorage.getItem(legacyStorageKey) || '{}');
      const legacyGroups = cleanGroupList(legacy.groups);
      const legacyAssignments = legacy.assignments && typeof legacy.assignments === 'object'
        ? legacy.assignments : {};
      const groupsByModule = Object.create(null);
      const assignments = Object.create(null);
      const usedGroupIds = new Set();

      for (const item of definitions) {
        const map = legacyAssignments[item.id] && typeof legacyAssignments[item.id] === 'object'
          ? { ...legacyAssignments[item.id] } : Object.create(null);
        const assignedIds = new Set(Object.values(map).filter(value => typeof value === 'string' && value));
        groupsByModule[item.id] = legacyGroups.filter(group => assignedIds.has(group.id)).map(group => ({ ...group }));
        for (const group of groupsByModule[item.id]) usedGroupIds.add(group.id);
        assignments[item.id] = map;
      }

      const orphaned = legacyGroups.filter(group => !usedGroupIds.has(group.id));
      if (orphaned.length) {
        const preset = groupsByModule.preset || (groupsByModule.preset = []);
        const existing = new Set(preset.map(group => group.id));
        for (const group of orphaned) if (!existing.has(group.id)) preset.push({ ...group });
      }

      const migrated = { schema: 2, groupsByModule, assignments };
      try {
        win.localStorage.setItem(storageKey, JSON.stringify(migrated));
      } catch (saveError) {
        console.warn('[TLE Organizer] Group migration is available for this session but could not be persisted.', saveError);
      }
      return migrated;
    } catch (error) {
      console.warn('[TLE Organizer] Group data could not be read; using an empty in-memory configuration.', error);
      return emptyGroupState(definitions);
    }
  }

  function saveGroups(data, { modules, storageKey = GROUP_STORAGE_KEY } = {}) {
    assertModuleActive();
    normalizeGroupModules(modules);
    const payload = {
      schema: 2,
      groupsByModule: data?.groupsByModule || {},
      assignments: data?.assignments || {},
    };
    win.localStorage.setItem(storageKey, JSON.stringify(payload));
    return payload;
  }

  function normalizeGroupBackup(raw, { modules } = {}) {
    assertModuleActive();
    const definitions = normalizeGroupModules(modules);
    if (!raw || raw.schema !== 2 ||
        !raw.groupsByModule || typeof raw.groupsByModule !== 'object' || Array.isArray(raw.groupsByModule) ||
        !raw.assignments || typeof raw.assignments !== 'object' || Array.isArray(raw.assignments)) {
      throw new Error('不是有效的 TLE 整理侠分组备份。');
    }

    const groupsByModule = Object.create(null);
    const assignments = Object.create(null);
    for (const item of definitions) {
      const rawGroups = raw.groupsByModule[item.id] ?? [];
      if (!Array.isArray(rawGroups)) throw new Error('「' + item.title + '」分组列表格式错误。');
      const groups = cleanGroupList(rawGroups);
      if (groups.length !== rawGroups.length) throw new Error('「' + item.title + '」包含无效分组。');

      const ids = new Set();
      const names = new Set();
      for (const group of groups) {
        const name = group.name.trim().toLocaleLowerCase();
        if (!group.id || !group.name.trim() || ids.has(group.id) || names.has(name)) {
          throw new Error('「' + item.title + '」存在重复或空白的分组名称 / ID。');
        }
        ids.add(group.id);
        names.add(name);
        group.name = group.name.trim();
      }
      groupsByModule[item.id] = groups;

      const rawMap = raw.assignments[item.id] ?? {};
      if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
        throw new Error('「' + item.title + '」资源归属数据格式错误。');
      }
      const map = Object.create(null);
      for (const [key, groupId] of Object.entries(rawMap)) {
        if (typeof key === 'string' && typeof groupId === 'string' && ids.has(groupId)) {
          map[key] = groupId;
        }
      }
      assignments[item.id] = map;
    }
    return { schema: 2, groupsByModule, assignments };
  }

  function createGroupBackup(data, { modules, exportedAt = new Date().toISOString() } = {}) {
    const normalized = normalizeGroupBackup(data, { modules });
    return {
      app: 'Tavern Layout Engine',
      type: 'quick-group-backup',
      schema: 2,
      exportedAt: String(exportedAt),
      groupsByModule: normalized.groupsByModule,
      assignments: normalized.assignments,
    };
  }

  function getGroupSummary({ modules, storageKey = GROUP_STORAGE_KEY, legacyStorageKey = GROUP_LEGACY_STORAGE_KEY } = {}) {
    assertModuleActive();
    const definitions = normalizeGroupModules(modules);
    try {
      const raw = JSON.parse(win.localStorage.getItem(storageKey) || 'null');
      if (!raw || raw.schema !== 2 || !raw.groupsByModule) {
        return {
          status: raw ? 'unrecognized-schema' : 'not-configured',
          groupCounts: {},
          assignmentCounts: {},
        };
      }
      const groupCounts = {};
      const assignmentCounts = {};
      for (const item of definitions) {
        groupCounts[item.id] = Array.isArray(raw.groupsByModule[item.id]) ? raw.groupsByModule[item.id].length : 0;
        assignmentCounts[item.id] = raw.assignments?.[item.id] && typeof raw.assignments[item.id] === 'object'
          ? Object.keys(raw.assignments[item.id]).length : 0;
      }
      return {
        status: 'schema-v2',
        groupCounts,
        assignmentCounts,
        legacyV1Present: win.localStorage.getItem(legacyStorageKey) !== null,
      };
    } catch {
      return { status: 'unavailable', groupCounts: {}, assignmentCounts: {} };
    }
  }

  function assertModuleActive() {
    if (destroyed || moduleSignal.aborted) {
      throw new Error('Organizer Resources module is not active.');
    }
  }

  function getContext() {
    try { return win.SillyTavern?.getContext?.() || {}; }
    catch { return {}; }
  }

  function combineSignal(parentSignal) {
    assertModuleActive();
    if (!parentSignal || typeof parentSignal.addEventListener !== 'function') {
      throw new Error('Organizer Resources requires a live panel AbortSignal.');
    }
    const Controller = win.AbortController || AbortController;
    const controller = new Controller();
    const abort = () => controller.abort();
    if (moduleSignal.aborted || parentSignal.aborted) controller.abort();
    else {
      moduleSignal.addEventListener('abort', abort, { once: true });
      parentSignal.addEventListener('abort', abort, { once: true });
    }
    let disposed = false;
    return {
      signal: controller.signal,
      dispose() {
        if (disposed) return;
        disposed = true;
        moduleSignal.removeEventListener('abort', abort);
        parentSignal.removeEventListener('abort', abort);
        if (!controller.signal.aborted) controller.abort();
      },
    };
  }

  async function importScript(path) {
    assertModuleActive();
    const importer = win.Function('url', 'return import(url)');
    return importer(new URL(path, win.location.href).href);
  }

  async function post(path, body, signal) {
    assertModuleActive();
    if (signal?.aborted) throw new Error('Organizer Resources operation was cancelled.');
    const current = getContext();
    if (typeof current.getRequestHeaders !== 'function') {
      throw new Error('当前酒馆未提供资源请求凭证。');
    }
    const response = await win.fetch(path, {
      method: 'POST',
      headers: current.getRequestHeaders(),
      body: JSON.stringify(body),
      cache: 'no-store',
      ...(signal ? { signal } : {}),
    });
    if (signal?.aborted || moduleSignal.aborted) throw new Error('Organizer Resources operation was cancelled.');
    return response;
  }

  function parseTimestamp(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return value < 1e12 ? value * 1000 : value;
    const numeric = Number(value);
    if (value !== '' && value != null && Number.isFinite(numeric)) return numeric < 1e12 ? numeric * 1000 : numeric;
    const parsed = Date.parse(String(value || ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  async function listBackgrounds({ signal } = {}) {
    assertModuleActive();
    const lease = combineSignal(signal);
    try {
      if (lease.signal.aborted) return [];
      const current = getContext();
      const native = await importScript('/scripts/backgrounds.js');
      if (lease.signal.aborted) return [];
      if (!native?.background_settings || typeof native.getBackgroundPath !== 'function') {
        throw new Error('当前酒馆未提供可核对使用状态的原生背景管理器，未读取背景图片。');
      }
      const response = await post('/api/backgrounds/all', {}, lease.signal);
      if (!response.ok) throw new Error('读取背景图片失败（HTTP ' + response.status + '）。');
      const data = await response.json();
      if (lease.signal.aborted) return [];
      if (!Array.isArray(data?.images)) throw new Error('背景图片接口返回的数据格式不正确。');
      const activeName = String(native.background_settings.name || '');
      const activeChatBackgroundUrl = String(current.chatMetadata?.custom_background || '');
      return data.images.map(image => {
        const filename = (typeof image === 'string' ? image : String(image?.filename || '')).trim();
        const isAnimated = typeof image === 'object' && image?.isAnimated === true;
        const globalActive = Boolean(filename && filename === activeName);
        const chatActive = Boolean(filename && activeChatBackgroundUrl
          && activeChatBackgroundUrl === 'url("' + native.getBackgroundPath(filename) + '")');
        const active = globalActive || chatActive;
        return {
          key: JSON.stringify(['background', filename]),
          value: filename,
          label: filename,
          detail: isAnimated ? '动画背景' : '背景图片',
          search: filename + (isAnimated ? ' 动画' : ''),
          active,
          disabled: active,
          statusLabel: chatActive ? '当前聊天使用' : active ? '当前使用' : '',
          statusTone: 'neutral',
        };
      }).filter(entry => entry.value);
    } finally {
      lease.dispose();
    }
  }

  async function deleteBackgrounds(entries, { signal } = {}) {
    assertModuleActive();
    const lease = combineSignal(signal);
    try {
      if (lease.signal.aborted) throw new Error('背景图片删除已取消。');
      const selected = Array.isArray(entries) ? entries : [];
      if (!selected.length) return { successfulKeys: [], failed: 0, skipped: 0 };
      const fresh = await listBackgrounds({ signal: lease.signal });
      const freshByName = new Map(fresh.map(entry => [entry.value, entry]));
      const current = getContext();
      const native = await importScript('/scripts/backgrounds.js');
      if (lease.signal.aborted) throw new Error('背景图片删除已取消。');
      if (!native?.background_settings || typeof native.getBackgroundPath !== 'function') {
        throw new Error('无法确认当前使用的背景图片，未执行删除。');
      }
      const activeName = String(native.background_settings.name || '');
      const activeChatBackgroundUrl = String(current.chatMetadata?.custom_background || '');
      const successfulKeys = [];
      let failed = 0;
      let skipped = 0;
      for (const entry of selected) {
        if (lease.signal.aborted) break;
        const freshEntry = freshByName.get(String(entry.value || ''));
        if (!freshEntry) { skipped++; continue; }
        const chatActive = activeChatBackgroundUrl
          && activeChatBackgroundUrl === 'url("' + native.getBackgroundPath(freshEntry.value) + '")';
        if (freshEntry.active || freshEntry.value === activeName || chatActive) {
          skipped++;
          continue;
        }
        try {
          const response = await post('/api/backgrounds/delete', { bg: freshEntry.value }, lease.signal);
          if (!response.ok) throw new Error('HTTP ' + response.status);
          successfulKeys.push(entry.key);
        } catch {
          if (lease.signal.aborted) break;
          failed++;
        }
      }
      if (successfulKeys.length && doc.getElementById('bg_menu_content') && typeof native.getBackgrounds === 'function') {
        try { await native.getBackgrounds(); } catch {}
      }
      return { successfulKeys, failed, skipped };
    } finally {
      lease.dispose();
    }
  }

  function isCurrentChat(entry, activeAvatar, activeChatId) {
    const chatId = String(activeChatId || '').replace(/\.jsonl$/i, '');
    return Boolean(entry && activeAvatar && String(entry.avatar || '') === String(activeAvatar)
      && chatId && String(entry.chatName || '') === chatId);
  }

  async function listCharacterChats(avatar, signal) {
    const response = await post('/api/chats/search', {
      query: '',
      avatar_url: String(avatar),
      group_id: null,
    }, signal);
    if (!response.ok) throw new Error('读取角色聊天文件失败（HTTP ' + response.status + '）。');
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('聊天文件接口返回的数据格式不正确。');
    return data.map(item => {
      const fileName = String(item?.file_name || item?.chatfile || '').trim();
      const chatName = fileName.replace(/\.jsonl$/i, '');
      if (!chatName) return null;
      return {
        chatName,
        fileName: fileName.toLowerCase().endsWith('.jsonl') ? fileName : fileName + '.jsonl',
        fileSize: String(item?.file_size || item?.size || ''),
        messageCount: Number(item?.message_count || item?.mes_count || 0) || 0,
        timestamp: parseTimestamp(item?.last_mes ?? item?.mtime ?? item?.last_modified ?? 0),
        preview: String(item?.preview_message || item?.preview || ''),
      };
    }).filter(Boolean).sort((a, b) => b.timestamp - a.timestamp);
  }

  async function deleteCharacterChat(avatar, chatName, signal) {
    const response = await post('/api/chats/delete', {
      chatfile: String(chatName).replace(/\.jsonl$/i, '') + '.jsonl',
      avatar_url: String(avatar),
    }, signal);
    if (!response.ok) throw new Error('删除角色聊天文件失败（HTTP ' + response.status + '）。');
    return true;
  }

  async function updateDefaultChatPointer(avatar, chatName, signal) {
    const response = await post('/api/characters/merge-attributes', {
      avatar: String(avatar),
      chat: String(chatName || ''),
    }, signal);
    if (!response.ok) throw new Error('更新角色默认聊天指针失败（HTTP ' + response.status + '）。');
  }

  async function emitChatDeleted(chatName, scriptModule, current) {
    const eventSource = scriptModule?.eventSource || current?.eventSource;
    const eventTypes = scriptModule?.event_types || current?.eventTypes || current?.event_types;
    const type = eventTypes?.CHAT_DELETED;
    if (eventSource && typeof eventSource.emit === 'function' && type) {
      await eventSource.emit(type, String(chatName || ''));
    }
  }

  function removeGalleryChatPin(current, avatar, chatName) {
    const storage = current?.accountStorage;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') return;
    try {
      const raw = storage.getItem('freesiaGalleryDetailPinnedChats');
      const pinned = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw || {};
      const key = JSON.stringify([String(avatar || ''), String(chatName || '')]);
      if (pinned && typeof pinned === 'object' && Object.hasOwn(pinned, key)) {
        delete pinned[key];
        storage.setItem('freesiaGalleryDetailPinnedChats', JSON.stringify(pinned));
      }
    } catch (error) {
      console.warn('[TLE Organizer] Could not clear deleted chat pin.', error);
    }
  }

  function createChatFilesPage({ signal, isActive = () => true } = {}) {
    assertModuleActive();
    const lease = combineSignal(signal);
    const pageSignal = lease.signal;
    if (pageSignal.aborted) { lease.dispose(); throw new Error('Organizer panel is already closed.'); }
    const page = doc.createElement('section');
    page.className = 'tle-organizer-chat-files-page';
    page.id = 'tle-organizer-chat-files-page';
    page.setAttribute('aria-label', '角色聊天文件批量管理');
    page.hidden = true;

    const node = (tag, className = '', text = '') => {
      const element = doc.createElement(tag);
      element.className = className;
      element.textContent = text;
      return element;
    };
    const button = (text, action, className = 'menu_button') => {
      const element = node('button', className, text);
      if (element.classList.contains('menu_button')) element.classList.add('menu_button_icon');
      element.type = 'button';
      element.addEventListener('click', action, { signal: pageSignal });
      return element;
    };
    const itemFrame = label => {
      const row = node('div', 'tle-quick-item');
      const checkbox = node('input', 'tle-quick-item-check');
      const copy = node('div', 'tle-quick-item-copy');
      const title = node('span', 'tle-quick-item-title', label);
      return { row, checkbox, copy, title };
    };

    const searchRow = node('div', 'tle-organizer-chat-files-search-row');
    const search = node('input', 'text_pole flex1');
    search.type = 'search';
    search.placeholder = '搜索角色名称或聊天文件名…';
    search.setAttribute('aria-label', '搜索角色名称或聊天文件名');
    search.autocomplete = 'off';
    searchRow.append(search);
    const hint = node('small', 'tle-quick-hint',
      '仅列出角色卡聊天文件，不包含群聊；当前打开的聊天不可删除。删除不可撤销。');
    const toolbar = node('div', 'flex-container flexWrap tle-quick-operations tle-organizer-chat-files-toolbar');
    const selectVisibleButton = button('全选当前结果', () => {
      const query = search.value.trim().toLocaleLowerCase();
      chats.filter(entry => !entry.isCurrent && (!query
        || (entry.characterName + ' ' + entry.chatName + ' ' + entry.fileName + ' ' + entry.preview)
          .toLocaleLowerCase().includes(query)))
        .forEach(entry => selected.add(entry.key));
      render();
    });
    const clearSelectionButton = button('清空选择', () => { selected.clear(); render(); });
    const deleteButton = button('批量删除聊天文件', () => requestDelete());
    const refreshButton = button('刷新列表', () => void load());
    toolbar.append(selectVisibleButton, clearSelectionButton, deleteButton, refreshButton);
    const confirm = node('div', 'tle-quick-transfer-confirm tle-quick-delete-confirm');
    confirm.hidden = true;
    const confirmMessage = node('p', 'tle-quick-transfer-message');
    const confirmActions = node('div', 'tle-quick-transfer-actions flex-container');
    const cancelButton = button('取消', () => { confirm.hidden = true; });
    const confirmButton = button('确认删除', () => void removeSelected());
    confirmActions.append(cancelButton, confirmButton);
    confirm.append(confirmMessage, confirmActions);
    const list = node('div', 'tle-quick-list tle-organizer-chat-files-list');
    const status = node('small', 'tle-quick-status');
    status.setAttribute('role', 'status');
    page.append(searchRow, hint, toolbar, confirm, list, status);

    let chats = [];
    const selected = new Set();
    let loading = false;
    let deleting = false;
    let loadMessage = '';
    let actionMessage = '';
    let destroyedPage = false;

    function active() {
      return !destroyedPage && !pageSignal.aborted && isActive();
    }

    function render() {
      if (!active()) return;
      const query = search.value.trim().toLocaleLowerCase();
      const visible = chats.filter(entry => !query
        || (entry.characterName + ' ' + entry.chatName + ' ' + entry.fileName + ' ' + entry.preview)
          .toLocaleLowerCase().includes(query));
      list.replaceChildren();
      for (const entry of visible) {
        if (entry.isCurrent) selected.delete(entry.key);
        const { row, checkbox, copy, title } = itemFrame(entry.characterName + ' · ' + entry.chatName);
        checkbox.type = 'checkbox';
        checkbox.checked = selected.has(entry.key);
        checkbox.disabled = entry.isCurrent || loading || deleting;
        checkbox.title = entry.isCurrent ? '当前打开的聊天受保护，不能删除。' : '选择此聊天文件';
        checkbox.setAttribute('aria-label', '选择 ' + entry.characterName + ' · ' + entry.chatName);
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) selected.add(entry.key);
          else selected.delete(entry.key);
          actionMessage = '';
          render();
        }, { signal: pageSignal });
        row.append(checkbox);
        const titleRow = node('div', 'tle-quick-item-title-row');
        titleRow.append(title);
        if (entry.isCurrent) {
          const protectedBadge = node('span', 'tle-quick-item-status is-neutral', '当前聊天');
          protectedBadge.title = '当前正在打开的聊天，禁止删除。';
          titleRow.append(protectedBadge);
        }
        copy.append(titleRow);
        const details = [
          entry.timestamp ? new Date(entry.timestamp).toLocaleString() : '',
          entry.messageCount ? entry.messageCount + ' 条消息' : '',
          entry.fileSize,
        ].filter(Boolean).join(' · ');
        if (details) copy.append(node('small', 'tle-quick-item-detail', details));
        if (entry.preview) copy.append(node('small', 'tle-quick-item-detail', entry.preview.slice(0, 140)));
        row.append(copy);
        list.append(row);
      }
      if (!visible.length) {
        list.append(node('p', 'tle-quick-empty', loading
          ? '正在读取角色聊天文件…'
          : chats.length ? '当前搜索条件下没有聊天文件。' : '没有读取到角色聊天文件。'));
      }
      const selectedCount = chats.filter(entry => selected.has(entry.key) && !entry.isCurrent).length;
      selectVisibleButton.disabled = loading || deleting || !visible.some(entry => !entry.isCurrent);
      clearSelectionButton.disabled = loading || deleting || selected.size === 0;
      deleteButton.disabled = loading || deleting || selectedCount === 0;
      refreshButton.disabled = loading || deleting;
      status.textContent = loading
        ? '正在读取角色聊天文件…'
        : '共 ' + chats.length + ' 个聊天文件 · 当前显示 ' + visible.length + ' 个 · 已选 ' + selectedCount + ' 个';
      if (loadMessage) status.textContent += ' · ' + loadMessage;
      if (actionMessage) status.textContent += ' · ' + actionMessage;
    }

    async function load() {
      if (!active() || loading || deleting) return;
      loading = true;
      loadMessage = '';
      actionMessage = '';
      confirm.hidden = true;
      render();
      try {
        const current = getContext();
        if (!Array.isArray(current.characters)) throw new Error('当前酒馆未提供角色列表。');
        const scriptModule = await importScript('/script.js');
        const rawIndex = current.characterId ?? current.this_chid;
        const activeIndex = rawIndex == null || rawIndex === '' ? -1 : Number(rawIndex);
        const activeCharacter = current.groupId == null && Number.isInteger(activeIndex)
          ? current.characters[activeIndex] : null;
        const activeAvatar = String(activeCharacter?.avatar || '');
        const activeChatId = typeof scriptModule?.getCurrentChatId === 'function'
          ? String(scriptModule.getCurrentChatId() || '')
          : '';
        const characters = current.characters.filter(character => character?.avatar);
        const found = [];
        const failures = [];
        let cursor = 0;
        const worker = async () => {
          while (cursor < characters.length && !pageSignal.aborted && active()) {
            const character = characters[cursor++];
            const avatar = String(character.avatar);
            try {
              const entries = await listCharacterChats(avatar, pageSignal);
              for (const chat of entries) {
                const entry = {
                  ...chat,
                  avatar,
                  characterId: current.characters.indexOf(character),
                  characterName: String(character.name || avatar),
                  key: JSON.stringify([avatar, chat.chatName]),
                };
                entry.isCurrent = isCurrentChat(entry, activeAvatar, activeChatId);
                found.push(entry);
              }
            } catch (error) {
              if (pageSignal.aborted) return;
              failures.push(String(character.name || avatar) + '：' + (error?.message || error));
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(4, characters.length) }, worker));
        if (pageSignal.aborted || !active()) return;
        found.sort((a, b) => b.timestamp - a.timestamp || a.characterName.localeCompare(b.characterName));
        chats = found;
        loadMessage = failures.length
          ? failures.length + ' 个角色读取失败，列表可能不完整：' + failures.slice(0, 3).join('；')
          : '当前仅列出角色聊天，不包含群聊。';
        const existing = new Set(chats.map(entry => entry.key));
        for (const key of [...selected]) if (!existing.has(key)) selected.delete(key);
      } catch (error) {
        if (!pageSignal.aborted) loadMessage = '读取失败：' + (error?.message || error);
      } finally {
        loading = false;
        if (active()) render();
      }
    }

    function requestDelete() {
      if (!active() || loading || deleting) return;
      const chosen = chats.filter(entry => selected.has(entry.key));
      const deletable = chosen.filter(entry => !entry.isCurrent);
      if (!deletable.length) {
        actionMessage = chosen.length ? '当前打开的聊天受保护，不能删除。' : '请先勾选需要删除的聊天文件。';
        render();
        return;
      }
      const characters = new Set(deletable.map(entry => entry.avatar));
      const names = deletable.slice(0, 6).map(entry => entry.characterName + ' · ' + entry.chatName).join('；');
      const extra = deletable.length > 6 ? '；另有 ' + (deletable.length - 6) + ' 项' : '';
      confirmMessage.textContent = '确认永久删除 ' + deletable.length + ' 个角色聊天文件，涉及 '
        + characters.size + ' 个角色？（' + names + extra + '）。此操作不可撤销；当前打开的聊天会被保护。';
      confirmButton.textContent = '确认删除 ' + deletable.length + ' 项';
      confirm.hidden = false;
    }

    async function removeSelected() {
      if (!active() || deleting || loading) return;
      const chosen = chats.filter(entry => selected.has(entry.key));
      if (!chosen.length) return;
      deleting = true;
      confirm.hidden = true;
      actionMessage = '正在重新核对文件并删除…';
      render();
      let success = 0;
      let skipped = 0;
      const failures = [];
      const pointerWarnings = [];
      try {
        const current = getContext();
        const scriptModule = await importScript('/script.js');
        const rawIndex = current.characterId ?? current.this_chid;
        const activeIndex = rawIndex == null || rawIndex === '' ? -1 : Number(rawIndex);
        const activeCharacter = current.groupId == null && Number.isInteger(activeIndex)
          ? current.characters?.[activeIndex] : null;
        const activeAvatar = String(activeCharacter?.avatar || '');
        const activeChatId = typeof scriptModule?.getCurrentChatId === 'function'
          ? String(scriptModule.getCurrentChatId() || '')
          : '';
        const byAvatar = new Map();
        for (const avatar of new Set(chosen.map(entry => entry.avatar))) {
          try { byAvatar.set(avatar, await listCharacterChats(avatar, pageSignal)); }
          catch (error) { failures.push({ label: avatar, message: '重新读取失败：' + (error?.message || error) }); }
        }
        const freshChosen = chosen.filter(entry => {
          const latest = byAvatar.get(entry.avatar) || [];
          return latest.some(chat => chat.chatName === entry.chatName)
            && !isCurrentChat(entry, activeAvatar, activeChatId);
        });
        skipped = chosen.length - freshChosen.length;
        for (const entry of freshChosen) {
          if (pageSignal.aborted || !active()) break;
          try {
            const characterId = Number.isInteger(entry.characterId)
              ? entry.characterId
              : current.characters?.findIndex(item => item?.avatar === entry.avatar);
            if (!Number.isInteger(characterId) || characterId < 0) {
              throw new Error('找不到对应角色卡，已跳过该聊天文件。');
            }
            if (typeof scriptModule?.unshallowCharacter === 'function') {
              await scriptModule.unshallowCharacter(characterId);
              const character = current.characters[characterId];
              if (character?.shallow === true) throw new Error('角色聊天信息尚未加载完成，未执行删除。');
              const defaultChat = String(character?.chat || '').replace(/\.jsonl$/i, '');
              await deleteCharacterChat(entry.avatar, entry.chatName, pageSignal);
              if (defaultChat === entry.chatName) {
                const remaining = await listCharacterChats(entry.avatar, pageSignal);
                const nextName = remaining[0]?.chatName
                  || String(character?.name || '新聊天') + ' - ' + new Date().toLocaleString();
                try { await updateDefaultChatPointer(entry.avatar, nextName, pageSignal); }
                catch (error) { pointerWarnings.push(entry.characterName + '：' + (error?.message || error)); }
                character.chat = nextName;
              }
              try { await emitChatDeleted(entry.chatName, scriptModule, current); } catch {}
            } else if (typeof scriptModule?.deleteCharacterChatByName === 'function') {
              await scriptModule.deleteCharacterChatByName(characterId, entry.chatName);
              const remaining = await listCharacterChats(entry.avatar, pageSignal);
              if (remaining.some(chat => chat.chatName === entry.chatName)) {
                throw new Error('酒馆未确认删除，文件仍存在。');
              }
            } else {
              throw new Error('当前酒馆未提供安全删除聊天文件所需的原生接口。');
            }
            success++;
            selected.delete(entry.key);
            removeGalleryChatPin(current, entry.avatar, entry.chatName);
          } catch (error) {
            failures.push({ label: entry.characterName + ' · ' + entry.chatName, message: error?.message || String(error) });
          }
        }
      } catch (error) {
        failures.push({ label: '批量删除', message: error?.message || String(error) });
      } finally {
        deleting = false;
      }
      await load();
      actionMessage = '批量删除完成：成功 ' + success + ' 项'
        + (failures.length ? '，失败 ' + failures.length + ' 项' : '')
        + (skipped ? '，跳过或已不存在 ' + skipped + ' 项' : '')
        + (pointerWarnings.length ? '，默认聊天指针保存失败 ' + pointerWarnings.length + ' 项' : '')
        + (failures.length ? '；失败项：' + failures.slice(0, 4).map(item => item.label + '（' + item.message + '）').join('；') : '')
        + (pointerWarnings.length ? '；指针警告：' + pointerWarnings.slice(0, 3).join('；') : '');
      render();
    }

    search.addEventListener('input', render, { signal: pageSignal });
    pageSignal.addEventListener('abort', () => {
      destroyedPage = true;
      instances.delete(controllerRecord);
    }, { once: true });
    const controllerRecord = { dispose: lease.dispose, page };
    instances.add(controllerRecord);

    return Object.freeze({
      page,
      load,
      destroy() {
        if (destroyedPage) return;
        destroyedPage = true;
        lease.dispose();
        instances.delete(controllerRecord);
        page.remove();
      },
    });
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const instance of [...instances]) {
      try { instance.dispose?.(); } catch {}
      try { instance.page?.remove(); } catch {}
    }
    instances.clear();
  }

  moduleSignal.addEventListener('abort', destroy, { once: true });
  return {
    api: Object.freeze({
      version: GROUP_API_VERSION,
      readGroups,
      saveGroups,
      normalizeGroupBackup,
      createGroupBackup,
      getGroupSummary,
      listBackgrounds,
      deleteBackgrounds,
      createChatFilesPage,
      getStatus: () => Object.freeze({ version: GROUP_API_VERSION, activeInstances: instances.size }),
    }),
    destroy,
  };
}
