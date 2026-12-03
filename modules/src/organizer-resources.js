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
  let moduleApi = null;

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

  function createResourceWorkspace({ organizerPanel, body, current, isCurrentPanel, contentAPI = null }) {
    assertModuleActive();
    if (!organizerPanel || !body || !current?.abort?.signal || typeof isCurrentPanel !== 'function') {
      throw new Error('Organizer Resources requires a live Organizer panel.');
    }
    const panelSignal = current.abort.signal;
    if (panelSignal.aborted) throw new Error('Organizer panel is already closed.');
    const state = { organizerPanel, abort: current.abort };
    const resourceCatalog = context.services.get('resource-catalog');
    const quickUI = context.services.get('quick-ui');
    const HOST_WIN = win;
    const HOST_DOC = doc;
    const QUICK_RESOURCE_MODULES = resourceCatalog.resourceModules(panelSignal);
    let worldInfoCatalogMeta = resourceCatalog.worldInfoMeta(panelSignal);
    const THEME_MANAGER_GROUP_KEY = '__ThemeManagerLite_groups_v2';
    const THEME_MANAGER_LEGACY_FAV_KEY = '__ThemeManagerLite_favs';
    const THEME_MANAGER_LEGACY_ICON_KEY = '__ThemeManagerLite_icon';
    const quickImport = path => quickUI.importScript(String(path || ''));
    const quickNode = (tag, className = '', text = '') => {
      const node = doc.createElement(tag);
      node.className = className;
      node.textContent = text;
      return node;
    };
    const quickButton = (text, action, className = 'menu_button') => {
      const button = quickNode('button', className, text);
      if (button.classList.contains('menu_button')) button.classList.add('menu_button_icon');
      button.type = 'button';
      button.addEventListener('click', action, { signal: panelSignal });
      return button;
    };
    const quickScrollList = () => {
      const list = quickNode('div', 'flex-container flexFlowColumn flexNoGap scrollableInner');
      Object.assign(list.style, { overflowY: 'auto', minHeight: '0', flex: '1 1 auto' });
      return list;
    };
    const quickResourceItemFrame = (entry, tag = 'div') => ({
      row: quickNode(tag, 'tle-quick-item'),
      checkbox: quickNode('input', 'tle-quick-item-check'),
      copy: quickNode('div', 'tle-quick-item-copy'),
      title: quickNode('span', 'tle-quick-item-title', (entry.section ? entry.section + ' · ' : '') + entry.label),
    });
    const quickAvatarNode = entry => {
      const holder = quickNode('span', 'tle-quick-avatar');
      holder.dataset.kind = entry.avatarKind || '';
      if (entry.avatarUrl) {
        const image = quickNode('img');
        image.src = entry.avatarUrl;
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        image.addEventListener('error', () => {
          holder.classList.add('is-fallback');
          image.remove();
        }, { once: true });
        holder.append(image);
      } else {
        holder.classList.add('is-fallback');
      }
      return holder;
    };
    const quickGroupLabel = group => {
      const icon = typeof group?.icon === 'string' ? group.icon.trim() : '';
      return (icon ? icon + ' ' : '') + (group?.name || '');
    };
    const quickGroupsFor = (data, moduleId) =>
      Array.isArray(data.groupsByModule?.[moduleId]) ? data.groupsByModule[moduleId] : [];
    const quickAssignment = (data, moduleId, key) => {
      const id = data.assignments?.[moduleId]?.[key];
      return quickGroupsFor(data, moduleId).some(group => group.id === id) ? id : '';
    };
    const quickCatalog = (id, mount = true, signal = panelSignal) =>
      resourceCatalog.list(String(id || ''), { mount, signal });
    const quickManagerCatalog = async (id, signal = panelSignal) => {
      const entries = await resourceCatalog.listForManagement(String(id || ''), signal);
      if (id === 'worldInfo') worldInfoCatalogMeta = resourceCatalog.worldInfoMeta(signal);
      return entries;
    };
    const quickDeleteDisabledReason = (moduleId, selectedEntries = []) =>
      resourceCatalog.deleteDisabledReason(moduleId, selectedEntries, panelSignal);
    const quickThemeItems = () => resourceCatalog.themeItems(panelSignal);
    const readQuickGroups = () => resourceCatalog.readBackup(panelSignal);
    const saveQuickGroups = data => resourceCatalog.replaceBackup(data, panelSignal);
    const normalizeTLEGroupBackup = raw => resourceCatalog.normalizeBackup(raw, panelSignal);
    const getCurrentThemeInfo = () => resourceCatalog.currentThemeName(panelSignal);
    const removeWorldInfoExtraLinks = (worldInfo, worldName) =>
      resourceCatalog.removeWorldInfoExtraLinks(worldInfo, worldName, panelSignal);
    const executeTLESlashCommand = (command, currentContext) =>
      resourceCatalog.executeSlashCommand(command, currentContext, panelSignal);
    const withQuickThemeControl = action => quickUI.withThemeControl(action);
        function convertThemeManagerGroups(raw) {
      if (!raw || raw.version !== 2 || !Array.isArray(raw.groups) ||
          !raw.map || typeof raw.map !== 'object' || Array.isArray(raw.map) ||
          typeof raw.enabled !== 'boolean') {
        throw new Error('不是有效的美化主题管理 v2 分组备份。');
      }

      const ids = new Set();
      const names = new Set();
      const groups = raw.groups.map(group => {
        if (!group || typeof group.id !== 'string' || !group.id || ids.has(group.id) ||
            typeof group.name !== 'string' || !group.name.trim() ||
            names.has(group.name.trim())) {
          throw new Error('主题管理分组名称或 ID 无效、重复。');
        }
        if (group.icon !== undefined && typeof group.icon !== 'string') {
          throw new Error('主题管理分组图标格式错误。');
        }
        if (group.keyword !== undefined && typeof group.keyword !== 'string') {
          throw new Error('主题管理分组关键词格式错误。');
        }
        ids.add(group.id);
        names.add(group.name.trim());
        return {
          id: group.id,
          name: group.name.trim(),
          keyword: typeof group.keyword === 'string' ? group.keyword : '',
          icon: typeof group.icon === 'string' ? group.icon.trim() : '',
          collapsed: group.collapsed === true
        };
      });

      const assignments = Object.create(null);
      for (const [themeName, groupId] of Object.entries(raw.map)) {
        if (!themeName || typeof groupId !== 'string' || !ids.has(groupId)) {
          throw new Error('主题管理中存在无效的主题分组归属。');
        }
        // TLE's preset catalog key is JSON.stringify(['themes', themeName]).
        assignments[JSON.stringify(['themes', themeName])] = groupId;
      }
      return { groups, assignments };
    }

    function readThemeManagerLocalGroups() {
      const stored = HOST_WIN.localStorage.getItem(THEME_MANAGER_GROUP_KEY);
      if (stored !== null) return JSON.parse(stored);

      // Compatibility with Theme Manager Lite's older single "已标记" group.
      const legacyText = HOST_WIN.localStorage.getItem(THEME_MANAGER_LEGACY_FAV_KEY);
      if (legacyText !== null) {
        const names = JSON.parse(legacyText);
        if (!Array.isArray(names) || names.some(name => typeof name !== 'string')) {
          throw new Error('旧版主题标记数据格式错误。');
        }
        const icon = HOST_WIN.localStorage.getItem(THEME_MANAGER_LEGACY_ICON_KEY) || '★';
        const map = Object.create(null);
        names.filter(Boolean).forEach(name => { map[name] = 'legacy'; });
        return {
          version: 2,
          enabled: true,
          groups: names.length ? [{ id: 'legacy', name: '已标记', icon, keyword: '', collapsed: false }] : [],
          map
        };
      }

      throw new Error('没有找到美化主题管理的本机分组数据。请先运行该脚本，或先在它的分组管理中导出备份。');
    }

function matchesWorldInfoFilter(entry, filter, unloadedCount = 0) {
      const binding = entry?.binding || {};
      const hasOrphan = entry?.statusLabel === '疑似孤儿' || entry?.statusLabel === '含遗留关联';
      if (filter === 'bound') return Boolean(binding.bound);
      if (filter === 'unbound') return !binding.bound && !binding.orphan?.length && !unloadedCount;
      if (filter === 'orphan') return hasOrphan;
      if (filter === 'global') return Boolean(binding.global);
      return true;
    }

    let module = 'preset';
    let targetGroup = '';
    let viewGroup = '*';
    let editingGroupId = '';
    let deletingGroupIds = [];
    let managingGroups = false;
    const selectedGroups = new Set();
    let entries = [];
    let loading = 0;
    let statusMessage = '';
    let scanBusy = false;
    let scanProgress = '';
    let worldInfoFilter = 'all';
    const selected = new Set();
    let content = null;
    let activeView = "resources";
    let contentReloading = false;
    const resumeKey = 'tle.organizer.content.resume.v1';
    let resume = null;
    try {
      resume = JSON.parse(HOST_WIN.sessionStorage.getItem(resumeKey) || 'null');
      HOST_WIN.sessionStorage.removeItem(resumeKey);
      if (resume && Date.now() - resume.at < 60000) {
        module = QUICK_RESOURCE_MODULES.some(item => item.id === resume.module) ? resume.module : module;
        viewGroup = resume.viewGroup; targetGroup = resume.targetGroup; worldInfoFilter = resume.worldInfoFilter;
        statusMessage = resume.message || '';
      } else resume = null;
    } catch { resume = null; }

    const hint = quickNode(
      'small',
      'tle-quick-hint',
      '仅管理酒馆原生支持删除的资源；背景图片可分组但不加入快切；聊天文件在独立页面批量管理。'
    );
    hint.title = '背景图片仅在整理侠中分组与管理，不会加入信息站或快速切换。聊天文件单独列出角色聊天，不包含群聊；当前打开的聊天受保护。右上角图标可导入/导出全部整理分组方案。';
    const tabs = quickNode('div', 'flex-container flexWrap tle-quick-tabs');
    tabs.setAttribute('aria-label', '资源类型');
    const worldFilterBar = quickNode('div', 'tle-worldbook-filter-bar');
    worldFilterBar.hidden = true;
    worldFilterBar.setAttribute('aria-label', '世界书绑定状态筛选');
    const groupFilters = quickNode('div', 'flex-container flexWrap tle-quick-filter-bar');
    groupFilters.setAttribute('aria-label', '当前资源类型的分组目录');

    const horizontalScrollTargets = [tabs, groupFilters, worldFilterBar];
    function updateQuickHorizontalIndicator(element) {
      if (!element) return;
      const clientWidth = element.clientWidth;
      const scrollWidth = element.scrollWidth;
      const maxScroll = scrollWidth - clientWidth;
      if (clientWidth <= 0 || maxScroll <= 1) {
        element.classList.remove('tle-has-horizontal-overflow');
        return;
      }
      const thumbWidth = Math.max(20, Math.round(clientWidth * clientWidth / scrollWidth));
      const thumbLeft = Math.round((element.scrollLeft / maxScroll) * Math.max(0, clientWidth - thumbWidth));
      element.style.setProperty('--tle-scrollbar-thumb-width', thumbWidth + 'px');
      element.style.setProperty('--tle-scrollbar-thumb-left', thumbLeft + 'px');
      element.classList.add('tle-has-horizontal-overflow');
    }
    function refreshQuickHorizontalIndicators() {
      horizontalScrollTargets.forEach(updateQuickHorizontalIndicator);
    }
    for (const element of horizontalScrollTargets) {
      element.addEventListener('scroll', () => updateQuickHorizontalIndicator(element), {
        passive: true,
        signal: current.abort.signal,
      });
    }
    const horizontalIndicatorResizeObserver = typeof HOST_WIN.ResizeObserver === 'function'
      ? new HOST_WIN.ResizeObserver(refreshQuickHorizontalIndicators)
      : null;
    horizontalScrollTargets.forEach(element => horizontalIndicatorResizeObserver?.observe(element));
    current.abort.signal.addEventListener('abort', () => horizontalIndicatorResizeObserver?.disconnect(), { once: true });

    const newGroupName = quickNode('input', 'text_pole');
    newGroupName.placeholder = '输入新分组名称';
    newGroupName.size = 1;
    newGroupName.setAttribute('aria-label', '新分组名称');
    const createButton = quickButton('创建', () => createGroup());
    const cancelCreateButton = quickButton('取消', () => {
      createRow.hidden = true;
      newGroupName.value = '';
      newGroupToggle.setAttribute('aria-expanded', 'false');
    });
    const createRow = quickNode('div', 'tle-quick-group-create-row flex-container flexWrap alignItemsCenter');
    createRow.hidden = true;
    createRow.append(newGroupName, createButton, cancelCreateButton);

    const groupManagementHint = quickNode(
      'small',
      'tle-quick-group-management-hint',
      '勾选 1 个自定义分组后点铅笔重命名；勾选多个后点垃圾桶批量删除。「全部项目」和「未分组」不可操作。'
    );
    const selectedGroupSummary = quickNode('div', 'flex-container flexWrap alignItemsCenter tle-quick-group-selection-summary');
    const selectedGroupLabel = quickNode('small', '', '当前视图：');
    const selectedGroupName = quickNode('strong', 'tle-quick-group-selection-name', '全部项目');
    const selectedGroupCount = quickNode('small', 'tle-quick-group-selection-count', '系统目录不可操作');
    selectedGroupSummary.append(selectedGroupLabel, selectedGroupName, selectedGroupCount);

    const renameGroupButton = quickButton('', () => beginRenameGroup(), 'menu_button tle-quick-icon-action');
    renameGroupButton.title = '重命名已勾选的分组';
    renameGroupButton.setAttribute('aria-label', '重命名已勾选的分组');
    renameGroupButton.setAttribute('aria-description', '仅当恰好勾选一个自定义分组时可用。');
    const renameGroupIcon = quickNode('i', 'fa-solid fa-pen-to-square');
    renameGroupIcon.setAttribute('aria-hidden', 'true');
    renameGroupButton.append(renameGroupIcon);
    renameGroupButton.hidden = true;

    const deleteGroupsButton = quickButton('', () => beginDeleteGroups(), 'menu_button tle-quick-icon-action');
    deleteGroupsButton.title = '批量删除已勾选的分组';
    deleteGroupsButton.setAttribute('aria-label', '批量删除已勾选的分组');
    deleteGroupsButton.setAttribute('aria-description', '可同时删除多个自定义分组；不会删除其中的资源。');
    const deleteGroupsIcon = quickNode('i', 'fa-solid fa-trash-can');
    deleteGroupsIcon.setAttribute('aria-hidden', 'true');
    deleteGroupsButton.append(deleteGroupsIcon);
    deleteGroupsButton.hidden = true;

    const renameInput = quickNode('input', 'text_pole');
    renameInput.placeholder = '输入新的分组名称';
    renameInput.size = 1;
    renameInput.setAttribute('aria-label', '修改后的分组名称');
    const renameConfirmButton = quickButton('', () => renameGroup(), 'menu_button tle-quick-icon-action');
    renameConfirmButton.title = '确认改名';
    renameConfirmButton.setAttribute('aria-label', '确认改名');
    const renameConfirmIcon = quickNode('i', 'fa-solid fa-check');
    renameConfirmIcon.setAttribute('aria-hidden', 'true');
    renameConfirmButton.append(renameConfirmIcon);
    const renameCancelButton = quickButton('', () => cancelRenameGroup(), 'menu_button tle-quick-icon-action');
    renameCancelButton.title = '取消重命名';
    renameCancelButton.setAttribute('aria-label', '取消重命名');
    const renameCancelIcon = quickNode('i', 'fa-solid fa-xmark');
    renameCancelIcon.setAttribute('aria-hidden', 'true');
    renameCancelButton.append(renameCancelIcon);
    const renameEditor = quickNode('div', 'tle-quick-group-rename-row flex-container alignItemsCenter');
    renameEditor.hidden = true;
    renameEditor.append(renameInput, renameConfirmButton, renameCancelButton);

    const groupDeleteMessage = quickNode('small', 'tle-quick-group-delete-message');
    const groupDeleteConfirmButton = quickButton('', () => deleteGroups(), 'menu_button tle-quick-icon-action');
    groupDeleteConfirmButton.title = '确认删除所选分组';
    groupDeleteConfirmButton.setAttribute('aria-label', '确认删除所选分组');
    groupDeleteConfirmButton.setAttribute('aria-description', '确认后删除已选自定义分组；其中的资源不会删除，会移回「未分组」。');
    const groupDeleteConfirmIcon = quickNode('i', 'fa-solid fa-check');
    groupDeleteConfirmIcon.setAttribute('aria-hidden', 'true');
    groupDeleteConfirmButton.append(groupDeleteConfirmIcon);

    const groupDeleteCancelButton = quickButton('', () => cancelDeleteGroups(), 'menu_button tle-quick-icon-action');
    groupDeleteCancelButton.title = '取消删除';
    groupDeleteCancelButton.setAttribute('aria-label', '取消删除');
    const groupDeleteCancelIcon = quickNode('i', 'fa-solid fa-xmark');
    groupDeleteCancelIcon.setAttribute('aria-hidden', 'true');
    groupDeleteCancelButton.append(groupDeleteCancelIcon);

    const groupDeleteActions = quickNode('div', 'flex-container alignItemsCenter tle-quick-group-delete-actions');
    groupDeleteActions.append(groupDeleteConfirmButton, groupDeleteCancelButton);
    const groupDeleteConfirm = quickNode('div', 'flex-container flexFlowColumn tle-quick-group-delete-confirm');
    groupDeleteConfirm.hidden = true;
    groupDeleteConfirm.append(groupDeleteMessage, groupDeleteActions);

    const groupSelection = quickNode('div', 'flex-container flexFlowColumn tle-quick-group-selection');
    groupSelection.hidden = true;
    groupSelection.append(groupManagementHint, selectedGroupSummary, renameEditor, groupDeleteConfirm);
    const groupEditor = quickNode('div', 'tle-quick-group-editor flex-container flexFlowColumn');
    groupEditor.append(createRow, groupSelection);

    const search = state.organizerPanel.querySelector('.tle-search-field');
    if (!search?.parentElement) return;
    current.searchWrap = search.parentElement;
    const originalSearchPlaceholder = search.placeholder;
    const originalSearchLabel = search.getAttribute('aria-label');
    const resourceSearchRow = quickNode('div', 'tle-organizer-resource-search-row');
    resourceSearchRow.append(current.searchWrap);
    search.placeholder = '筛选当前分类资源名称、备注或标签…';
    search.setAttribute('aria-label', '筛选当前分类资源名称、备注或标签');

    const targetSelect = quickNode('select', 'text_pole');
    targetSelect.setAttribute('aria-label', '批量操作目标分组');

    const newGroupToggle = quickButton('', () => {
      if (managingGroups) setGroupManagementMode(false);
      const opening = createRow.hidden;
      createRow.hidden = !opening;
      newGroupToggle.setAttribute('aria-expanded', String(opening));
      if (opening) {
        editingGroupId = '';
        deletingGroupIds = [];
        renameEditor.hidden = true;
        groupDeleteConfirm.hidden = true;
        newGroupName.focus({ preventScroll: true });
      } else newGroupName.value = '';
    }, 'menu_button tle-quick-icon-action');
    newGroupToggle.title = '新建分组';
    newGroupToggle.setAttribute('aria-label', '新建分组');
    newGroupToggle.setAttribute('aria-expanded', 'false');
    const newGroupIcon = quickNode('i', 'fa-solid fa-folder-plus');
    newGroupIcon.setAttribute('aria-hidden', 'true');
    newGroupToggle.append(newGroupIcon);

    const manageGroupsToggle = quickButton('', () => setGroupManagementMode(!managingGroups), 'menu_button tle-quick-icon-action');
    manageGroupsToggle.title = '管理分组';
    manageGroupsToggle.setAttribute('aria-label', '管理分组');
    manageGroupsToggle.setAttribute('aria-pressed', 'false');
    const manageGroupsIcon = quickNode('i', 'fa-solid fa-folder-open');
    manageGroupsIcon.setAttribute('aria-hidden', 'true');
    manageGroupsToggle.append(manageGroupsIcon);

    const autoGroupButton = quickButton('', () => {
      if (managingGroups) setGroupManagementMode(false);
      autoGroupByPrefix();
    }, 'menu_button tle-quick-icon-action');
    autoGroupButton.title = '自动分组';
    autoGroupButton.setAttribute('aria-label', '自动分组');
    const autoGroupIcon = quickNode('i', 'fa-solid fa-wand-magic-sparkles');
    autoGroupIcon.setAttribute('aria-hidden', 'true');
    autoGroupButton.append(autoGroupIcon);

    const toolbar = quickNode('div', 'tle-quick-toolbar');
    toolbar.append(targetSelect);

    const groupActions = quickNode('div', 'tle-quick-group-actions');
    groupActions.append(newGroupToggle, autoGroupButton, manageGroupsToggle, renameGroupButton, deleteGroupsButton);

    const operations = quickNode('div', 'flex-container flexWrap tle-quick-operations');
    const selectVisibleButton = quickButton('全选当前结果', () => {
      const data = readQuickGroups();
      getVisibleEntries(data).filter(entry => entry.disabled !== true).forEach(entry => selected.add(entry.key));
      render();
    });
    const clearSelectionButton = quickButton('清空选择', () => {
      selected.clear();
      render();
    });
    const assignButton = quickButton('归入目标分组', () => assignSelected());
    const ungroupButton = quickButton('移回未分组', () => ungroupSelected());
    const deleteSelectedButton = quickButton('批量删除资源', () => requestDeleteSelected());
    const deleteScopeHint = '可批量删除：角色卡、世界书、预设、推理格式、User 身份、UI 主题、背景图片。背景图片不加入快切；API/模型及其他不可删除配置仅支持搜索；正则继续由正则侠管理。';
    deleteSelectedButton.title = deleteScopeHint;
    deleteSelectedButton.setAttribute('aria-description', deleteScopeHint);
    const refreshButton = quickButton('刷新列表', () => void load());
    const scanButton = quickButton('扫描绑定', () => void scanWorldInfoBindings());
    scanButton.hidden = true;
    scanButton.title = '逐张加载尚未读取的角色卡元数据，以核对主要世界书绑定。只读取、不修改角色卡；可能增加当前会话内存占用。';
    operations.append(selectVisibleButton, clearSelectionButton, assignButton, ungroupButton, deleteSelectedButton, refreshButton, scanButton);

    const backupRow = quickNode('div', 'tle-quick-backup-row');
    const importBackupButton = quickButton('', () => backupFile.click(), 'menu_button tle-quick-icon-action');
    importBackupButton.title = '导入方案文件（全部整理分类）';
    importBackupButton.setAttribute('aria-label', '导入全部整理分组方案文件');
    const importIcon = quickNode('i', 'fa-solid fa-file-import');
    importIcon.setAttribute('aria-hidden', 'true');
    importBackupButton.append(importIcon);
    const exportBackupButton = quickButton('', () => exportQuickGroupBackup(), 'menu_button tle-quick-icon-action');
    exportBackupButton.title = '导出全部分组';
    exportBackupButton.setAttribute('aria-label', '导出全部整理分类的分组方案');
    const exportIcon = quickNode('i', 'fa-solid fa-file-export');
    exportIcon.setAttribute('aria-hidden', 'true');
    exportBackupButton.append(exportIcon);
    const backupFile = quickNode('input');
    backupFile.type = 'file';
    backupFile.accept = '.json,application/json';
    backupFile.hidden = true;
    backupFile.setAttribute('aria-label', '导入分组方案文件');
    backupRow.append(importBackupButton, exportBackupButton, backupFile);

    const themeImportRow = quickNode('div', 'tle-quick-theme-import');
    const readThemeManagerButton = quickButton('', () => void importThemeManagerGroups());
    readThemeManagerButton.title = '同步 UI 主题分组：从主题管理读取现有分组与归属';
    readThemeManagerButton.setAttribute('aria-label', '同步 UI 主题分组，仅替换 TLE 当前 UI 主题分类');
    const themeImportIcon = quickNode('i', 'fa-solid fa-arrows-rotate');
    themeImportIcon.setAttribute('aria-hidden', 'true');
    readThemeManagerButton.append(themeImportIcon, HOST_DOC.createTextNode('同步'));
    themeImportRow.append(readThemeManagerButton);
    const headingTools = state.organizerPanel.querySelector('.tle-search-heading-tools');
    if (!headingTools) return;
    // This header survives manager open/close cycles; replace the session-owned
    // controls instead of appending a fresh copy every time the drawer is opened.
    headingTools.replaceChildren(themeImportRow, backupRow);
    headingTools.hidden = false;
    const organizerHeading = state.organizerPanel.querySelector('.tle-search-heading');
    organizerHeading?.querySelector('.tle-organizer-tabs')?.remove();
    const viewTabs = quickNode('div', 'tle-organizer-tabs');
    viewTabs.setAttribute('role', 'group');
    viewTabs.setAttribute('aria-label', '整理侠功能');
    const resourceTab = quickButton('资源整理', () => switchOrganizerView('resources'), 'menu_button tle-organizer-tab');
    resourceTab.setAttribute('aria-pressed', 'true');
    resourceTab.dataset.organizerView = 'resources';
    const chatFilesTab = quickButton('聊天文件', () => switchOrganizerView('chats'), 'menu_button tle-organizer-tab');
    chatFilesTab.setAttribute('aria-pressed', 'false');
    chatFilesTab.dataset.organizerView = 'chats';
    const findReplaceTab = quickButton('查找替换', () => switchOrganizerView('findreplace'), 'menu_button tle-organizer-tab');
    findReplaceTab.setAttribute('aria-pressed', 'false');
    findReplaceTab.dataset.organizerView = 'findreplace';
    viewTabs.append(resourceTab, chatFilesTab, findReplaceTab);
    organizerHeading?.insertBefore(viewTabs, headingTools);
    current.viewTabs = viewTabs;

    const categoryRow = quickNode('div', 'tle-quick-category-row');
    categoryRow.title = hint.title;
    categoryRow.setAttribute('aria-label', '资源分类');
    categoryRow.append(tabs);

    const deleteConfirm = quickNode('div', 'tle-quick-transfer-confirm tle-quick-delete-confirm');
    deleteConfirm.hidden = true;
    const deleteMessage = quickNode('p', 'tle-quick-transfer-message');
    const deleteActions = quickNode('div', 'tle-quick-transfer-actions flex-container');
    const deleteCancelButton = quickButton('取消', () => { deleteConfirm.hidden = true; });
    const deleteConfirmButton = quickButton('确认删除', () => void deleteSelectedResources());
    deleteActions.append(deleteCancelButton, deleteConfirmButton);
    deleteConfirm.append(deleteMessage, deleteActions);
    let deleteBusy = false;

    const transferConfirm = quickNode('div', 'tle-quick-transfer-confirm tle-quick-import-confirm');
    transferConfirm.hidden = true;
    const transferMessage = quickNode('p', 'tle-quick-transfer-message');
    const transferActions = quickNode('div', 'tle-quick-transfer-actions flex-container');
    const transferCancelButton = quickButton('取消', () => settleTransferConfirm(false));
    const transferConfirmButton = quickButton('确认导入', () => settleTransferConfirm(true));
    transferActions.append(transferCancelButton, transferConfirmButton);
    transferConfirm.append(transferMessage, transferActions);
    let resolveTransferConfirm = null;

    const list = quickScrollList();
    list.classList.add('tle-quick-list');
    const status = quickNode('small', 'tle-quick-status');
    status.setAttribute('role', 'status');
    const contentList = quickScrollList();
    contentList.classList.add('tle-quick-list', 'tle-content-result-list');
    const contentStatus = quickNode('small', 'tle-quick-status tle-content-status');
    contentStatus.setAttribute('role', 'status');

    const workspace = quickNode('div', 'tle-organizer-workspace');
    const categoryPane = quickNode('section', 'tle-organizer-pane tle-organizer-category-pane');
    categoryPane.setAttribute('aria-label', '资源类型');
    const categoryHeading = quickNode('strong', 'tle-organizer-pane-title standoutHeader', '资源类型');
    const groupPane = quickNode('section', 'tle-organizer-pane tle-organizer-group-pane');
    groupPane.setAttribute('aria-label', '分组目录');
    const groupHeading = quickNode('strong', 'tle-organizer-pane-title standoutHeader', '分组目录');
    const groupHeader = quickNode('div', 'tle-quick-group-heading');
    groupHeader.setAttribute('aria-label', '分组目录');
    groupHeader.append(groupHeading);
    const resourcePane = quickNode('section', 'tle-organizer-pane tle-organizer-resource-pane');
    resourcePane.setAttribute('aria-label', '资源列表');
    const resourceHeading = quickNode('strong', '', '资源列表');
    const resourceHeader = quickNode('div', 'tle-content-heading standoutHeader flex-container alignItemsCenter justifySpaceBetween');
    resourceHeader.append(resourceHeading);
    const resourcePage = quickNode('section', 'tle-organizer-resource-page');
    resourcePage.id = 'tle-organizer-resource-page';
    resourcePage.setAttribute('aria-label', '资源整理');
    const findReplacePage = quickNode('section', 'tle-organizer-findreplace-page');
    findReplacePage.id = 'tle-organizer-findreplace-page';
    findReplacePage.setAttribute('aria-label', '查找替换');
    const organizerResourcesAPI = moduleApi;
    const chatFilesController = organizerResourcesAPI?.createChatFilesPage?.({
      signal: current.abort.signal,
      isActive: () => isCurrentPanel() && activeView === 'chats',
    }) || null;
    const chatFilesPage = chatFilesController?.page || quickNode('section', 'tle-organizer-chat-files-page');
    if (!chatFilesController) {
      chatFilesPage.id = 'tle-organizer-chat-files-page';
      chatFilesPage.setAttribute('aria-label', '角色聊天文件批量管理');
      chatFilesPage.append(quickNode('p', 'tle-quick-empty', '聊天文件管理模块未能加载；其他资源整理功能仍可使用。'));
    }
    chatFilesPage.hidden = true;
        const contentSearchWrap = quickNode('div', 'tle-search-input-wrap flex-container flexnowrap flex1');
    const contentSearchIcon = quickNode('i', 'fa-solid fa-magnifying-glass');
    contentSearchIcon.setAttribute('aria-hidden', 'true');
    const contentSearch = quickNode('input', 'text_pole flex1 tle-content-search-field');
    contentSearch.type = 'search';
    contentSearch.size = 1;
    contentSearch.autocomplete = 'off';
    contentSearch.spellcheck = false;
    contentSearch.setAttribute('enterkeyhint', 'search');
    contentSearch.setAttribute('aria-label', '查找内容');
    contentSearch.placeholder = '查找内容（普通文本）…';
    contentSearchWrap.append(contentSearchIcon, contentSearch);

    for (const item of QUICK_RESOURCE_MODULES) {
      const button = quickButton(item.title, () => {
        if (module === item.id) return;
        module = item.id;
        worldInfoFilter = 'all';
        targetGroup = '';
        viewGroup = '*';
        selected.clear();
        selectedGroups.clear();
        managingGroups = false;
        groupSelection.hidden = true;
        manageGroupsToggle.setAttribute('aria-pressed', 'false');
        manageGroupsToggle.title = '管理分组';
        manageGroupsToggle.setAttribute('aria-label', '管理分组');
        manageGroupsToggle.querySelector('i').className = 'fa-solid fa-folder-open';
        editingGroupId = '';
        deletingGroupIds = [];
        newGroupName.value = '';
        renameInput.value = '';
        createRow.hidden = true;
        renameEditor.hidden = true;
        groupDeleteConfirm.hidden = true;
        newGroupToggle.setAttribute('aria-expanded', 'false');
        search.value = '';
        content?.contextChanged();
        deleteConfirm.hidden = true;
        statusMessage = '';
        void load();
      });
      button.dataset.quickCategory = item.id;
      tabs.append(button);
    }

    function currentGroups(data = readQuickGroups()) {
      return quickGroupsFor(data, module);
    }

    function refreshTargetSelect(data = readQuickGroups()) {
      const groups = currentGroups(data);
      targetSelect.replaceChildren();
      const placeholder = quickNode('option', '', '选择目标分组…');
      placeholder.value = '';
      targetSelect.append(placeholder);
      for (const group of groups) {
        const option = quickNode('option', '', quickGroupLabel(group));
        option.value = group.id;
        targetSelect.append(option);
      }
      if (!groups.some(group => group.id === targetGroup)) targetGroup = '';
      targetSelect.value = targetGroup;
      targetSelect.disabled = groups.length === 0;
      assignButton.disabled = !targetGroup || selected.size === 0;
      ungroupButton.disabled = selected.size === 0;
      clearSelectionButton.disabled = selected.size === 0;
      const selectedEntries = entries.filter(entry => selected.has(entry.key));
      const blockedReason = quickDeleteDisabledReason(module, selectedEntries, entries.length);
      deleteSelectedButton.disabled = deleteBusy || selectedEntries.length === 0 || Boolean(blockedReason);
      deleteSelectedButton.title = blockedReason || (selectedEntries.length
        ? '删除所选资源。' + deleteScopeHint
        : '请先勾选需要删除的资源。' + deleteScopeHint);
    }

    function syncManageGroupsToggle() {
      manageGroupsToggle.setAttribute('aria-pressed', String(managingGroups));
      manageGroupsToggle.title = managingGroups ? '完成分组管理' : '管理分组';
      manageGroupsToggle.setAttribute('aria-label', manageGroupsToggle.title);
      const icon = manageGroupsToggle.querySelector('i');
      if (icon) icon.className = 'fa-solid fa-folder-open';
    }

    function setGroupManagementMode(enabled) {
      const next = Boolean(enabled);
      if (next === managingGroups) return;
      managingGroups = next;
      createRow.hidden = true;
      newGroupName.value = '';
      newGroupToggle.setAttribute('aria-expanded', 'false');
      selectedGroups.clear();
      editingGroupId = '';
      deletingGroupIds = [];
      renameEditor.hidden = true;
      groupDeleteConfirm.hidden = true;
      groupSelection.hidden = !managingGroups;
      syncManageGroupsToggle();
      render();
    }

    function refreshGroupManagement(data = readQuickGroups()) {
      const groups = currentGroups(data);
      for (const id of [...selectedGroups]) {
        if (!groups.some(group => group.id === id)) selectedGroups.delete(id);
      }
      const managedGroup = groups.find(group => group.id === viewGroup);
      const managedCount = managedGroup
        ? entries.filter(entry => quickAssignment(data, module, entry.key) === managedGroup.id).length
        : 0;
      const selectedManagedGroups = groups.filter(group => selectedGroups.has(group.id));
      const renameTarget = selectedManagedGroups.length === 1 ? selectedManagedGroups[0] : null;
      selectedGroupName.textContent = managedGroup?.name || (viewGroup === '*' ? '全部项目' : '未分组');
      selectedGroupCount.textContent = managedGroup
        ? `${managedCount} 项资源 · 已勾选 ${selectedManagedGroups.length} 个分组`
        : `系统目录视图 · 已勾选 ${selectedManagedGroups.length} 个自定义分组`;
      groupSelection.hidden = !managingGroups;
      if (editingGroupId && (
        !selectedGroups.has(editingGroupId) ||
        selectedManagedGroups.length !== 1 ||
        selectedManagedGroups[0].id !== editingGroupId
      )) editingGroupId = '';
      const editingGroup = groups.find(group => group.id === editingGroupId) || null;
      renameEditor.hidden = !managingGroups || !editingGroup;
      if (editingGroup && !renameEditor.hidden && HOST_DOC.activeElement !== renameInput) renameInput.value = editingGroup.name;

      const deletingGroups = groups.filter(group => deletingGroupIds.includes(group.id) && selectedGroups.has(group.id));
      if (!deletingGroups.length) deletingGroupIds = [];
      groupDeleteConfirm.hidden = !managingGroups || !deletingGroups.length;
      if (deletingGroups.length) {
        const ids = new Set(deletingGroups.map(group => group.id));
        const assignments = data.assignments[module] || Object.create(null);
        const movedCount = Object.values(assignments).filter(id => ids.has(id)).length;
        const names = deletingGroups.slice(0, 5).map(group => group.name).join('、');
        const extra = deletingGroups.length > 5 ? ` 等另外 ${deletingGroups.length - 5} 个分组` : '';
        groupDeleteMessage.textContent = `确认删除 ${deletingGroups.length} 个自定义分组（${names}${extra}）？不会删除其中的资源；${movedCount} 项资源将移回「未分组」。`;
      }

      const busy = Boolean(content?.busy || deleteBusy || scanBusy);
      renameInput.disabled = !editingGroup || busy;
      renameGroupButton.hidden = !managingGroups;
      deleteGroupsButton.hidden = !managingGroups;
      renameGroupButton.disabled = !managingGroups || !renameTarget || busy;
      deleteGroupsButton.disabled = !managingGroups || !selectedManagedGroups.length || busy;
      renameGroupButton.title = renameTarget
        ? `重命名已勾选分组「${renameTarget.name}」`
        : selectedManagedGroups.length > 1
          ? '重命名一次只能勾选一个分组；请取消多余勾选。'
          : '请先勾选一个自定义分组，再点击重命名。';
      deleteGroupsButton.title = selectedManagedGroups.length
        ? `批量删除已勾选的 ${selectedManagedGroups.length} 个自定义分组`
        : '请勾选需要删除的自定义分组。';
      groupFilters.querySelectorAll('.tle-quick-filter-select input').forEach(input => { input.disabled = busy; });
      renameConfirmButton.disabled = !editingGroup || busy;
      groupDeleteConfirmButton.disabled = !deletingGroups.length || busy;
    }

    function getVisibleEntries(data = readQuickGroups()) {
      const query = search.value.trim().toLocaleLowerCase();
      const groups = currentGroups(data);
      return entries.filter(entry => {
        if (module === 'worldInfo' && !matchesWorldInfoFilter(entry, worldInfoFilter, worldInfoCatalogMeta.unloadedCount)) return false;
        const assigned = quickAssignment(data, module, entry.key);
        if (viewGroup !== '*' && assigned !== viewGroup) return false;
        if (!query) return true;
        const group = groups.find(item => item.id === assigned);
        const haystack = `${entry.label} ${entry.detail || ''} ${entry.search || ''} ${entry.section || ''} ${group?.name || '未分组'}`.toLocaleLowerCase();
        return haystack.includes(query);
      });
    }

    function setViewGroup(id) {
      viewGroup = id;
      editingGroupId = '';
      deletingGroupIds = [];
      renameEditor.hidden = true;
      groupDeleteConfirm.hidden = true;
      createRow.hidden = true;
      newGroupToggle.setAttribute('aria-expanded', 'false');
      search.value = '';
      selected.clear();
      content?.contextChanged();
      statusMessage = '';
      render();
    }

    function renderGroupFilters(data) {
      const groups = currentGroups(data);
      const assignedCount = new Map(groups.map(group => [group.id, 0]));
      let ungroupedCount = 0;
      for (const entry of entries) {
        const id = quickAssignment(data, module, entry.key);
        if (id) assignedCount.set(id, (assignedCount.get(id) || 0) + 1);
        else ungroupedCount++;
      }
      groupFilters.replaceChildren();
      const filters = [
        { id: '*', label: '全部项目', count: entries.length },
        { id: '', label: '未分组', count: ungroupedCount },
        ...groups.map(group => ({ id: group.id, label: quickGroupLabel(group), count: assignedCount.get(group.id) || 0 })),
      ];
      for (const filter of filters) {
        const group = groups.find(item => item.id === filter.id);
        const item = quickNode('div', 'tle-quick-filter-item');
        item.dataset.groupId = filter.id;
        const button = quickButton('', () => setViewGroup(filter.id), 'menu_button tle-quick-filter');
        button.dataset.groupId = filter.id;
        button.append(
          quickNode('span', 'tle-quick-filter-label', filter.label),
          quickNode('small', 'tle-quick-filter-count', String(filter.count))
        );
        button.title = group
          ? (managingGroups ? `查看「${group.name}」；勾选右侧复选框可加入批量删除。` : `查看「${group.name}」；点击「管理分组」可重命名或批量删除。`)
          : filter.id === '' ? '查看尚未归组的项目；系统目录不可重命名或删除。' : '查看全部项目；系统目录不可重命名或删除。';
        button.setAttribute('aria-label', `${filter.label}，${filter.count} 项`);
        button.setAttribute('aria-pressed', String(viewGroup === filter.id));
        item.append(button);
        if (group) {
          const selectLabel = quickNode('label', 'tle-quick-filter-select');
          selectLabel.hidden = !managingGroups;
          const checkbox = quickNode('input');
          checkbox.type = 'checkbox';
          checkbox.checked = selectedGroups.has(group.id);
          checkbox.setAttribute('aria-label', `选择分组「${group.name}」用于批量删除`);
          checkbox.addEventListener('change', () => {
            if (checkbox.checked) selectedGroups.add(group.id);
            else selectedGroups.delete(group.id);
            refreshGroupManagement(data);
          });
          selectLabel.append(checkbox);
          item.append(selectLabel);
        }
        groupFilters.append(item);
      }
      updateQuickHorizontalIndicator(groupFilters);
    }

    function renderWorldInfoFilters() {
      worldFilterBar.hidden = module !== 'worldInfo';
      if (module !== 'worldInfo') {
        worldFilterBar.replaceChildren();
        updateQuickHorizontalIndicator(worldFilterBar);
        return;
      }
      const counts = {
        all: entries.filter(entry => matchesWorldInfoFilter(entry, 'all', worldInfoCatalogMeta.unloadedCount)).length,
        bound: entries.filter(entry => matchesWorldInfoFilter(entry, 'bound', worldInfoCatalogMeta.unloadedCount)).length,
        unbound: entries.filter(entry => matchesWorldInfoFilter(entry, 'unbound', worldInfoCatalogMeta.unloadedCount)).length,
        orphan: entries.filter(entry => matchesWorldInfoFilter(entry, 'orphan', worldInfoCatalogMeta.unloadedCount)).length,
        global: entries.filter(entry => matchesWorldInfoFilter(entry, 'global', worldInfoCatalogMeta.unloadedCount)).length,
      };
      const filters = [
        { id: 'all', label: '全部', title: '显示全部世界书。' },
        { id: 'bound', label: '已绑定', title: '至少绑定一张现存角色卡，包括主要绑定和额外绑定。' },
        { id: 'unbound', label: '未绑定', title: '没有角色卡绑定，也没有已知遗留关联；全局启用状态独立计算。扫描未完成时不会把未知项目误判为未绑定。' },
        { id: 'orphan', label: '疑似孤儿', title: '存在失效角色卡的遗留绑定记录；若扫描不完整则暂列待核对。' },
        { id: 'global', label: '全局启用', title: '当前已加入全局启用列表；可同时属于已绑定或未绑定。' },
      ];
      worldFilterBar.replaceChildren();
      for (const filter of filters) {
        const button = quickButton(`${filter.label} · ${counts[filter.id]}`, () => {
          worldInfoFilter = filter.id;
          content?.contextChanged();
          render();
        }, 'tle-worldbook-filter');
        button.title = filter.title;
        button.setAttribute('aria-pressed', String(worldInfoFilter === filter.id));
        worldFilterBar.append(button);
      }
      updateQuickHorizontalIndicator(worldFilterBar);
    }

    function renderList(data) {
      const previousScrollTop = list.scrollTop;
      list.replaceChildren();
      const visible = getVisibleEntries(data);
      for (const entry of visible) {
        const { row, checkbox, copy, title } = quickResourceItemFrame(entry);
        checkbox.type = 'checkbox';
        if (entry.disabled === true) selected.delete(entry.key);
        checkbox.checked = selected.has(entry.key);
        checkbox.disabled = entry.disabled === true;
        checkbox.title = checkbox.disabled ? (entry.statusLabel || '当前使用的背景图片受保护。') : '';
        checkbox.setAttribute('aria-label', `选择 ${entry.label}`);
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) selected.add(entry.key);
          else selected.delete(entry.key);
          statusMessage = '';
          assignButton.disabled = !targetGroup || selected.size === 0;
          ungroupButton.disabled = selected.size === 0;
          clearSelectionButton.disabled = selected.size === 0;
          refreshTargetSelect();
          content?.syncScope?.();
          status.textContent = `${getVisibleEntries().length} / ${entries.length} 项 · 已选 ${selected.size} 项${viewGroup === '*' ? '' : ' · 已按分组筛选'}`;
        });
        row.append(checkbox);

        if (entry.avatarKind) row.append(quickAvatarNode(entry));

        copy.title = entry.detail || entry.label;
        if (entry.statusLabel) {
          const titleRow = quickNode('div', 'tle-quick-item-title-row');
          titleRow.append(title);
          const statusBadge = quickNode('span', 'tle-quick-item-status is-' + (entry.statusTone || 'neutral'), entry.statusLabel);
          statusBadge.title = entry.detail || entry.statusLabel;
          titleRow.append(statusBadge);
          if (entry.binding?.global) {
            const globalBadge = quickNode('span', 'tle-quick-item-status is-global', '全局启用');
            globalBadge.title = '已加入全局启用列表；此状态与角色卡绑定相互独立。';
            titleRow.append(globalBadge);
          }
          copy.append(titleRow);
        } else {
          copy.append(title);
        }
        if (entry.detail) copy.append(quickNode('small', 'tle-quick-item-detail', entry.detail));
        row.classList.toggle('tle-quick-item-worldbook', module === 'worldInfo');
        row.append(copy);

        const assigned = quickAssignment(data, module, entry.key);
        const group = currentGroups(data).find(item => item.id === assigned);
        const tag = quickButton(group ? quickGroupLabel(group) : '未分组', () => setViewGroup(assigned), 'tle-quick-group-tag');
        tag.title = '点击查看该分组中的全部项目';
        tag.setAttribute('aria-label', `筛选分组：${group?.name || '未分组'}`);
        row.append(tag);
        list.append(row);
      }

      if (!visible.length) {
        list.append(quickNode('p', 'tle-quick-empty', entries.length
          ? '当前筛选条件下没有项目。'
          : '该分类暂时没有读取到项目。'));
      }
      list.scrollTop = previousScrollTop;
      status.textContent = `${visible.length} / ${entries.length} 项 · 已选 ${selected.size} 项${viewGroup === '*' ? '' : ' · 已按分组筛选'}`;
      if (module === 'worldInfo' && worldInfoCatalogMeta.unloadedCount) status.textContent += ` · ${worldInfoCatalogMeta.unloadedCount} 张角色卡尚未加载，主要绑定待核对`;
      if (statusMessage) status.textContent += ` · ${statusMessage}`;
    }

    function render() {
      if (!isCurrentPanel()) return;
      const clear = state.organizerPanel?.querySelector('.tle-search-clear');
      if (clear) clear.hidden = !search.value;
      const data = readQuickGroups();
      const groups = currentGroups(data);
      resourceHeading.textContent = QUICK_RESOURCE_MODULES.find(item => item.id === module)?.title || '资源列表';

      tabs.querySelectorAll('button').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.quickCategory === module));
      });
      scanButton.hidden = module !== 'worldInfo' || !worldInfoCatalogMeta.unloadedCount;
      scanButton.disabled = scanBusy;
      scanButton.textContent = scanBusy ? '扫描 ' + scanProgress : '扫描绑定';

      if (viewGroup !== '*' && viewGroup !== '' && !groups.some(group => group.id === viewGroup)) viewGroup = '*';
      renderWorldInfoFilters();
      renderGroupFilters(data);
      refreshTargetSelect(data);

      refreshGroupManagement(data);
      content?.syncScope?.();
      renderList(data);
      if (activeView === 'findreplace') content?.renderList();
    }

    function saveAndRender(data, message) {
      try {
        saveQuickGroups(data);
        statusMessage = message || '已保存。';
        render();
      } catch (error) {
        statusMessage = `保存失败：${error.message}`;
        render();
      }
    }

    function requestDeleteSelected() {
      if (activeView !== 'resources' || content?.busy) return;
      const chosen = entries.filter(entry => selected.has(entry.key));
      if (!chosen.length) {
        statusMessage = '请先勾选需要删除的资源。';
        render();
        return;
      }
      const blockedReason = quickDeleteDisabledReason(module, chosen);
      if (blockedReason) {
        statusMessage = blockedReason;
        render();
        return;
      }
      if (resolveTransferConfirm) settleTransferConfirm(false);
      const isGuiPreset = module === 'preset' || module === 'reasoning';
      const deletable = chosen.filter(entry => !(isGuiPreset &&
        (String(entry.value).toLocaleLowerCase() === 'gui' ||
         String(entry.label).toLocaleLowerCase() === 'gui')
      ) && !(module === 'backgrounds' && entry.active));
      const protectedCount = chosen.length - deletable.length;
      if (!deletable.length && module === 'backgrounds' && protectedCount) {
        statusMessage = '当前正在使用的背景图片受保护；请先切换到其他背景再删除。';
        render();
        return;
      }
      const names = deletable.slice(0, 5).map(entry => entry.label).join('、');
      const extra = deletable.length > 5 ? ` 等另外 ${deletable.length - 5} 项` : '';
      const warnings = {
        character: '通过酒馆原生角色删除接口处理；聊天记录会保留，当前会话由酒馆原生逻辑关闭或切换。',
        worldInfo: '将通过酒馆原生世界书删除接口处理，并同步清理额外世界书绑定记录。删除前请核对列表中的角色主绑定关系。',
        preset: '将通过酒馆原生预设管理器删除；若包含当前预设，酒馆会按原生逻辑切换，GUI 预设受原生保护。',
        reasoning: '将通过酒馆原生推理格式管理器删除；GUI 预设受原生保护。',
        persona: '将通过酒馆原生 User 身份删除命令处理；默认身份及聊天绑定信息由酒馆原生逻辑清理。',
        theme: '将通过酒馆原生 UI 主题删除接口处理；若删除当前主题，将按原生逻辑切换到剩余主题。',
        backgrounds: '只管理酒馆 backgrounds 目录中的背景图片；当前正在使用的背景会跳过。分组只保存在本机，不会加入快切。',
      };
      deleteMessage.textContent = `确认删除 ${deletable.length} 项资源？${names ? `（${names}${extra}）` : ''}${protectedCount ? `；另有 ${protectedCount} 项酒馆保留项将跳过` : ''}。 ${warnings[module] || '此操作不可撤销。'}`;
      deleteConfirmButton.textContent = `确认删除 ${deletable.length} 项`;
      deleteConfirm.hidden = false;
      deleteConfirmButton.disabled = false;
      deleteCancelButton.disabled = false;
    }

    async function deleteSelectedResources() {
      if (deleteBusy || scanBusy || activeView !== 'resources' || content?.busy) return;
      const selectedKeys = [...selected];
      const chosen = entries.filter(entry => selected.has(entry.key));
      const blockedReason = quickDeleteDisabledReason(module, chosen);
      if (!chosen.length || blockedReason) {
        statusMessage = blockedReason || '请先勾选需要删除的资源。';
        deleteConfirm.hidden = true;
        render();
        return;
      }

      deleteBusy = true;
      deleteConfirm.hidden = true;
      deleteConfirmButton.disabled = true;
      deleteCancelButton.disabled = true;
      const busyControls = [
        ...tabs.querySelectorAll('button'),
        ...operations.querySelectorAll('button'),
        ...groupEditor.querySelectorAll('button,input'),
        targetSelect, newGroupToggle, manageGroupsToggle, autoGroupButton,
        ...groupFilters.querySelectorAll('.tle-quick-filter-select input'),
      ];
      const busyDisabled = busyControls.map(control => control.disabled);
      busyControls.forEach(control => { control.disabled = true; });
      statusMessage = '正在通过酒馆原生接口删除资源…';
      render();

      const successfulKeys = new Set();
      let failed = 0;
      let skipped = 0;
      let reloadAfterThemeDelete = false;
      try {
        const freshEntries = await quickManagerCatalog(module, current.abort.signal);
        const freshChosen = freshEntries.filter(entry => selectedKeys.includes(entry.key));
        skipped += chosen.length - freshChosen.length;
        const freshDeletable = module === 'backgrounds' ? freshChosen.filter(entry => !entry.active) : freshChosen;
        skipped += freshChosen.length - freshDeletable.length;
        if (!freshDeletable.length) throw new Error(module === 'backgrounds'
          ? '所选背景图片均为当前使用中的背景，已安全跳过。'
          : '所选资源已变化或不存在，请刷新列表后重试。');
        const freshBlockedReason = quickDeleteDisabledReason(module, freshChosen);
        if (freshBlockedReason) throw new Error(freshBlockedReason);

        if (module === 'character') {
          const native = await quickImport('/script.js');
          if (typeof native.deleteCharacter !== 'function') {
            throw new Error('当前酒馆未提供可用的原生角色卡删除接口，未执行删除。');
          }
          const ok = await native.deleteCharacter(freshChosen.map(entry => entry.value), { deleteChats: false });
          if (!ok) {
            failed += freshChosen.length;
          } else {
            const remaining = await quickCatalog('character', false, state.abort.signal);
            const remainingKeys = new Set(remaining.map(entry => entry.key));
            for (const entry of freshChosen) if (!remainingKeys.has(entry.key)) successfulKeys.add(entry.key);
          }
        } else if (module === 'worldInfo') {
          const native = await quickImport('/scripts/world-info.js');
          if (typeof native.deleteWorldInfo !== 'function') {
            throw new Error('当前酒馆未提供可用的原生世界书删除接口，未执行删除。');
          }
          const context = HOST_WIN.SillyTavern?.getContext?.() || {};
          for (const entry of freshChosen) {
            try {
              const hasExtraLink = Array.isArray(native.world_info?.charLore) && native.world_info.charLore.some(record => Array.isArray(record?.extraBooks) && record.extraBooks.includes(entry.value));
              if (hasExtraLink && typeof context.saveSettingsDebounced !== 'function') {
                throw new Error('无法保存世界书额外绑定清理，已跳过该项删除。');
              }
              if (removeWorldInfoExtraLinks(native.world_info, entry.value)) context.saveSettingsDebounced();
              if (await native.deleteWorldInfo(entry.value)) successfulKeys.add(entry.key);
              else failed++;
            } catch { failed++; }
          }
        } else if (module === 'preset' || module === 'reasoning') {
          const context = HOST_WIN.SillyTavern?.getContext?.() || {};
          const apiId = module === 'preset' ? 'openai' : 'reasoning';
          const native = context.getPresetManager?.(apiId) ||
            (await quickImport('/scripts/preset-manager.js')).getPresetManager(apiId);
          if (typeof native?.deletePreset !== 'function') {
            throw new Error('当前酒馆未提供可用的原生预设删除接口，未执行删除。');
          }
          for (const entry of freshChosen) {
            if (String(entry.value).toLocaleLowerCase() === 'gui' ||
                String(entry.label).toLocaleLowerCase() === 'gui') {
              skipped++;
              continue;
            }
            try {
              if (await native.deletePreset(entry.label.trim())) successfulKeys.add(entry.key);
              else failed++;
            } catch { failed++; }
          }
        } else if (module === 'persona') {
          const context = HOST_WIN.SillyTavern?.getContext?.() || {};
          for (const entry of freshChosen) {
            try {
              const command = `/persona-delete persona=${JSON.stringify(String(entry.value))} silent=true`;
              const result = await executeTLESlashCommand(command, context);
              if (result?.isError) throw new Error(result.errorMessage || '酒馆原生身份删除命令执行失败。');
              if (result?.isAborted || result?.isQuietlyAborted) {
                throw new Error(result.abortReason || '身份删除命令已中止。');
              }
              successfulKeys.add(entry.key);
            } catch { failed++; }
          }
        } else if (module === 'backgrounds') {
          const resources = moduleApi;
          if (typeof resources?.deleteBackgrounds !== 'function') {
            throw new Error('背景图片管理模块尚未加载，未执行删除。');
          }
          const result = await resources.deleteBackgrounds(freshDeletable, { signal: current.abort.signal });
          for (const key of result.successfulKeys || []) successfulKeys.add(key);
          failed += Number(result.failed || 0);
          skipped += Number(result.skipped || 0);
        } else if (module === 'theme') {
          const context = HOST_WIN.SillyTavern?.getContext?.() || {};
          if (typeof context.getRequestHeaders !== 'function') {
            throw new Error('当前酒馆未提供原生请求凭证，未执行主题删除。');
          }
          const hasThemeControl = withQuickThemeControl(select => Boolean(select));
          if (!hasThemeControl) throw new Error('当前酒馆主题控件不可用，未执行主题删除。');
          for (const entry of freshChosen) {
            const themeName = String(entry.value);
            try {
              const wasActive = getCurrentThemeInfo() === themeName;
              const response = await HOST_WIN.fetch('/api/themes/delete', {
                method: 'POST',
                headers: context.getRequestHeaders(),
                body: JSON.stringify({ name: themeName }),
                cache: 'no-cache',
              });
              if (!response.ok) {
                failed++;
                continue;
              }
              reloadAfterThemeDelete = true;
              withQuickThemeControl(select => {
                if (!select) return;
                const option = [...select.options].find(option => option.value === themeName);
                if (option) option.remove();
                if (wasActive) {
                  const fallback = [...select.options].find(option => Boolean(option.value));
                  if (fallback) {
                    select.value = fallback.value;
                    select.dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }));
                  } else {
                    const powerUser = context.powerUserSettings || win.power_user || win.powerUserSettings;
                    if (powerUser) powerUser.theme = undefined;
                    if (typeof context.saveSettingsDebounced === 'function') context.saveSettingsDebounced();
                  }
                }
              });
              successfulKeys.add(entry.key);
            } catch { failed++; }
          }
        }
        const refreshed = await quickManagerCatalog(module, current.abort.signal);
        const refreshedKeys = new Set(refreshed.map(entry => entry.key));
        const removedKeys = [...successfulKeys].filter(key => !refreshedKeys.has(key));
        failed += successfulKeys.size - removedKeys.length;
        const data = readQuickGroups();
        const map = data.assignments[module] || Object.create(null);
        for (const key of removedKeys) delete map[key];
        data.assignments[module] = map;
        try { saveQuickGroups(data); }
        catch (error) { statusMessage = `资源已删除，但分组归属清理失败：${error.message}`; }
        entries = refreshed;
        selected.clear();
        for (const key of selectedKeys) if (refreshedKeys.has(key)) selected.add(key);
        if (!statusMessage.startsWith('资源已删除')) {
          statusMessage = `批量删除完成：成功 ${removedKeys.length} 项${failed ? `，失败或未确认 ${failed} 项` : ''}${skipped ? `，跳过 ${skipped} 项` : ''}。`;
        }
        if (reloadAfterThemeDelete) statusMessage += ' 酒馆将自动刷新以同步原生主题列表。';
      } catch (error) {
        statusMessage = `批量删除未完成：${error?.message || error}`;
        try { entries = await quickManagerCatalog(module, current.abort.signal); } catch {}
      } finally {
        deleteBusy = false;
        busyControls.forEach((control, index) => { control.disabled = busyDisabled[index]; });
        deleteConfirmButton.disabled = false;
        deleteCancelButton.disabled = false;
        if (isCurrentPanel()) render();
        if (reloadAfterThemeDelete) {
          HOST_WIN.setTimeout(() => HOST_WIN.location.reload(), 900);
        }
      }
    }

    function createGroup() {
      const name = newGroupName.value.trim();
      if (!name) { statusMessage = '请填写新分组名称。'; render(); return; }
      const data = readQuickGroups();
      const groups = currentGroups(data);
      if (groups.some(group => group.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        statusMessage = '当前分类中已有同名分组。';
        render();
        return;
      }
      const id = HOST_WIN.crypto?.randomUUID?.() || `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
      groups.push({ id, name, keyword: '' });
      viewGroup = id;
      targetGroup = id;
      editingGroupId = '';
      deletingGroupIds = [];
      createRow.hidden = true;
      newGroupName.value = '';
      newGroupToggle.setAttribute('aria-expanded', 'false');
      saveAndRender(data, `已创建「${name}」分组。`);
    }

    function beginRenameGroup() {
      if (!managingGroups) { statusMessage = '请先点击「管理分组」。'; render(); return; }
      const selectedForRename = currentGroups().filter(group => selectedGroups.has(group.id));
      if (selectedForRename.length !== 1) {
        statusMessage = selectedForRename.length
          ? '重命名一次只能选择一个自定义分组，请取消多余勾选。'
          : '请先勾选一个自定义分组，再点击铅笔图标。';
        render();
        return;
      }
      const group = selectedForRename[0];
      editingGroupId = group.id;
      deletingGroupIds = [];
      groupDeleteConfirm.hidden = true;
      renameInput.value = group.name;
      render();
      renameInput.focus({ preventScroll: true });
      renameInput.select();
    }

    function cancelRenameGroup() {
      editingGroupId = '';
      renameEditor.hidden = true;
      render();
    }

    function renameGroup() {
      const data = readQuickGroups();
      const groups = currentGroups(data);
      const group = groups.find(item => item.id === editingGroupId && selectedGroups.has(item.id));
      const name = renameInput.value.trim();
      if (!group) { statusMessage = '「全部项目」和「未分组」是系统目录，不可重命名。'; render(); return; }
      if (!name) { statusMessage = '分组名称不能为空。'; render(); return; }
      if (groups.some(item => item.id !== group.id && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        statusMessage = '当前分类中已有同名分组。';
        render();
        return;
      }
      group.name = name;
      editingGroupId = '';
      saveAndRender(data, '分组名称已更新。');
    }

    function beginDeleteGroups() {
      if (!managingGroups) { statusMessage = '请先点击「管理分组」。'; render(); return; }
      const groups = currentGroups().filter(group => selectedGroups.has(group.id));
      if (!groups.length) { statusMessage = '请先勾选需要删除的自定义分组。'; render(); return; }
      deletingGroupIds = groups.map(group => group.id);
      editingGroupId = '';
      renameEditor.hidden = true;
      render();
    }

    function cancelDeleteGroups() {
      deletingGroupIds = [];
      groupDeleteConfirm.hidden = true;
      render();
    }

    function deleteGroups() {
      if (!managingGroups) { statusMessage = '请先点击「管理分组」。'; render(); return; }
      const data = readQuickGroups();
      const groups = currentGroups(data);
      const removing = groups.filter(group => deletingGroupIds.includes(group.id) && selectedGroups.has(group.id));
      if (!removing.length) {
        statusMessage = '没有勾选可删除的自定义分组。';
        deletingGroupIds = [];
        render();
        return;
      }
      const removedIds = new Set(removing.map(group => group.id));
      const names = removing.slice(0, 5).map(group => group.name).join('、');
      const extra = removing.length > 5 ? ` 等另外 ${removing.length - 5} 个分组` : '';
      const map = data.assignments[module] || Object.create(null);
      let movedCount = 0;
      for (const key of Object.keys(map)) {
        if (removedIds.has(map[key])) {
          delete map[key];
          movedCount++;
        }
      }
      data.assignments[module] = map;
      for (const group of removing) groups.splice(groups.indexOf(group), 1);
      if (removedIds.has(targetGroup)) targetGroup = '';
      if (removedIds.has(viewGroup)) viewGroup = '*';
      selectedGroups.clear();
      editingGroupId = '';
      deletingGroupIds = [];
      renameEditor.hidden = true;
      groupDeleteConfirm.hidden = true;
      saveAndRender(data, `已删除 ${removing.length} 个自定义分组（${names}${extra}）；资源没有删除，${movedCount} 项已移回「未分组」。`);
    }

    function assignSelected() {
      if (!targetGroup) { statusMessage = '请先选择目标分组。'; render(); return; }
      if (!selected.size) { statusMessage = '请先勾选需要归组的项目。'; render(); return; }
      const data = readQuickGroups();
      const map = data.assignments[module] || Object.create(null);
      let moved = 0;
      for (const key of selected) {
        if (map[key] !== targetGroup) { map[key] = targetGroup; moved++; }
      }
      data.assignments[module] = map;
      selected.clear();
      viewGroup = targetGroup;
      search.value = '';
      saveAndRender(data, `已将 ${moved} 项归入「${currentGroups(data).find(group => group.id === targetGroup)?.name || '目标分组'}」。`);
    }

    function ungroupSelected() {
      if (!selected.size) { statusMessage = '请先勾选需要移出分组的项目。'; render(); return; }
      const data = readQuickGroups();
      const map = data.assignments[module] || Object.create(null);
      let moved = 0;
      for (const key of selected) {
        if (map[key]) { delete map[key]; moved++; }
      }
      data.assignments[module] = map;
      selected.clear();
      viewGroup = '';
      search.value = '';
      saveAndRender(data, `已将 ${moved} 项移回未分组。`);
    }

    function inferQuickGroupPrefix(label) {
      const text = String(label || '').trim();
      if (!text) return '';

      // Bracketed creator/provider tags are strong, unambiguous prefixes:
      // [ako] Preset v1, 【秦素】主题 A, etc.
      const bracketPatterns = [
        /^\[([^\]]{1,32})\]\s*/u,
        /^【([^】]{1,32})】\s*/u,
        /^（([^）]{1,32})）\s*/u,
        /^\(([^)]{1,32})\)\s*/u,
        /^《([^》]{1,32})》\s*/u,
        /^「([^」]{1,32})」\s*/u,
        /^『([^』]{1,32})』\s*/u,
      ];
      for (const pattern of bracketPatterns) {
        const match = text.match(pattern);
        const prefix = match?.[1]?.trim();
        if (prefix) return prefix;
      }

      // Otherwise use the leading name segment before a common separator.
      // Examples: 秦素-主题, Gemini-v3, Gemini 2.5, LiK_主题.
      const match = text.match(/^(.{2,28}?)(?=[\s\-‐‑‒–—_＿|｜:：/／·•])/u);
      const prefix = match?.[1]?.trim() || '';
      if (Array.from(prefix).length < 2 || /^\d+$/u.test(prefix)) return '';
      return prefix;
    }

    function autoGroupByPrefix() {
      const data = readQuickGroups();
      const groups = currentGroups(data);
      const map = data.assignments[module] || Object.create(null);
      let keywordMoved = 0;

      // Imported Theme Manager keyword rules are retained and applied first.
      // Existing assignments are never overwritten; unmatched new entries can
      // therefore be organized without disturbing the user's manual grouping.
      for (const group of groups) {
        const keyword = String(group.keyword || '').trim().toLocaleLowerCase();
        if (!keyword) continue;
        for (const entry of entries) {
          if (quickAssignment(data, module, entry.key)) continue;
          if (String(entry.label || '').toLocaleLowerCase().includes(keyword)) {
            map[entry.key] = group.id;
            keywordMoved++;
          }
        }
      }
      data.assignments[module] = map;

      const buckets = new Map();
      for (const entry of entries) {
        const prefix = inferQuickGroupPrefix(entry.label);
        if (!prefix) continue;
        const normalized = prefix.toLocaleLowerCase();
        if (!buckets.has(normalized)) buckets.set(normalized, { name: prefix, entries: [] });
        buckets.get(normalized).entries.push(entry);
      }

      const candidates = [...buckets.values()]
        .filter(bucket => bucket.entries.length >= 2)
        .sort((a, b) => b.entries.length - a.entries.length);

      if (!candidates.length && !keywordMoved) {
        statusMessage = '没有发现可应用的分组关键词，也没有至少两个项目共享的名称开头。';
        render();
        return;
      }

      let created = 0;
      let moved = 0;
      let preserved = 0;
      let skipped = 0;

      for (const bucket of candidates) {
        let group = groups.find(item =>
          item.name.toLocaleLowerCase() === bucket.name.toLocaleLowerCase()
        );
        const ungrouped = bucket.entries.filter(entry =>
          !quickAssignment(data, module, entry.key)
        );

        // Do not create one-item groups, and never overwrite a user's
        // existing manual assignment. Existing same-name groups are reused.
        if (!group && ungrouped.length < 2) {
          skipped += bucket.entries.length;
          continue;
        }

        if (!group) {
          const id = HOST_WIN.crypto?.randomUUID?.() ||
            `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
          group = { id, name: bucket.name, keyword: '', icon: '', collapsed: false };
          groups.push(group);
          created++;
        }

        for (const entry of bucket.entries) {
          const assigned = quickAssignment(data, module, entry.key);
          if (assigned === group.id) {
            preserved++;
            continue;
          }
          if (assigned) {
            preserved++;
            continue;
          }
          map[entry.key] = group.id;
          moved++;
        }
      }

      data.assignments[module] = map;
      selected.clear();
      viewGroup = '*';
      search.value = '';

      if (!created && !moved && !keywordMoved) {
        statusMessage = `识别到 ${candidates.length} 组共同开头，但没有可自动归组的未分组项目；已有分组归属保持不变。`;
      } else {
        statusMessage = `自动分组完成：关键词规则归入 ${keywordMoved} 项；识别 ${candidates.length} 组共同开头，创建 ${created} 个分组，按前缀归入 ${moved} 项；保留 ${preserved + skipped} 项已有归属或不足以成组的项目。`;
      }
      saveAndRender(data, statusMessage);
    }

    async function load() {
      const token = ++loading;
      statusMessage = '正在读取当前分类…';
      status.textContent = statusMessage;
      try {
        // Only read the active category's existing catalog; never open or mutate
        // native resource panels just to manage grouping metadata.
        const next = await quickManagerCatalog(module, current.abort.signal);
        if (!isCurrentPanel() || token !== loading) return;
        entries = next;
        content?.contextChanged();
        statusMessage = '';
        render();
        if (!entries.length) statusMessage = '列表尚未加载；可先打开该分类的原生面板，再回来刷新。';
        if (!entries.length) render();
      } catch (error) {
        if (isCurrentPanel()) {
          statusMessage = `读取失败：${error.message}`;
          render();
        }
      }
    }

    async function scanWorldInfoBindings() {
      if (scanBusy || deleteBusy || module !== 'worldInfo') return;
      const context = HOST_WIN.SillyTavern?.getContext?.() || {};
      const characters = Array.isArray(context.characters) ? context.characters : [];
      const pending = characters
        .map((character, index) => ({ character, index }))
        .filter(item => item.character?.shallow === true);
      if (!pending.length) {
        statusMessage = '没有尚未加载的角色卡需要扫描。';
        await load();
        render();
        return;
      }
      if (typeof context.unshallowCharacter !== 'function') {
        statusMessage = '当前酒馆未提供角色卡懒加载读取接口，无法完整扫描。';
        render();
        return;
      }

      scanBusy = true;
      const controls = [
        ...tabs.querySelectorAll('button'),
        ...operations.querySelectorAll('button'),
        ...groupEditor.querySelectorAll('button,input'),
        targetSelect, newGroupToggle, manageGroupsToggle, autoGroupButton,
        ...groupFilters.querySelectorAll('.tle-quick-filter-select input'),
      ].filter(Boolean);
      const disabledBefore = controls.map(control => control.disabled);
      controls.forEach(control => { control.disabled = true; });
      let loaded = 0;
      let failed = 0;
      try {
        for (let index = 0; index < pending.length; index++) {
          if (!isCurrentPanel() || current.abort.signal.aborted) break;
          scanProgress = (index + 1) + '/' + pending.length;
          scanButton.textContent = '扫描 ' + scanProgress;
          status.textContent = '正在读取角色卡元数据 ' + scanProgress + '…';
          try {
            await context.unshallowCharacter(pending[index].index);
            loaded++;
          } catch {
            failed++;
          }
        }
        if (!isCurrentPanel() || current.abort.signal.aborted) return;
        await load();
        const remaining = worldInfoCatalogMeta.unloadedCount || 0;
        statusMessage = remaining
          ? '扫描结束：已读取 ' + loaded + ' 张，仍有 ' + remaining + ' 张未加载。'
          : '已读取 ' + loaded + ' 张角色卡，主要世界书绑定已重新核对。';
        if (failed) statusMessage += ' 读取失败 ' + failed + ' 张。';
        render();
      } catch (error) {
        statusMessage = '扫描失败：' + (error?.message || error);
        render();
      } finally {
        scanBusy = false;
        scanProgress = '';
        controls.forEach((control, index) => { control.disabled = disabledBefore[index]; });
        if (isCurrentPanel()) render();
      }
    }

    function settleTransferConfirm(confirmed) {
      const resolve = resolveTransferConfirm;
      resolveTransferConfirm = null;
      transferConfirm.hidden = true;
      resolve?.(confirmed);
    }

    function confirmGroupTransfer(message, okButton) {
      if (resolveTransferConfirm) settleTransferConfirm(false);
      deleteConfirm.hidden = true;
      transferMessage.textContent = message;
      transferConfirmButton.textContent = okButton;
      transferConfirm.hidden = false;
      return new Promise(resolve => { resolveTransferConfirm = resolve; });
    }

    current.abort.signal.addEventListener(
      'abort',
      () => settleTransferConfirm(false),
      { once: true }
    );

    function countAssignments(map) {
      return Object.keys(map || {}).length;
    }

    async function applyThemeManagerGroupImport(converted, statusText) {
      const data = readQuickGroups();
      data.groupsByModule.theme = converted.groups;
      data.assignments.theme = converted.assignments;
      saveQuickGroups(data);
      module = 'theme';
      targetGroup = '';
      viewGroup = '*';
      selected.clear();
      search.value = '';
      await load();
      if (isCurrentPanel()) {
        statusMessage = statusText;
        render();
      }
    }

    async function importThemeManagerGroups() {
      try {
        const converted = convertThemeManagerGroups(readThemeManagerLocalGroups());
        const assignmentCount = countAssignments(converted.assignments);
        if (!converted.groups.length) {
          throw new Error('本机主题管理分组为空，没有可导入的分组。');
        }
        const present = new Set(quickThemeItems().map(entry => entry.key));
        const missing = Object.keys(converted.assignments).filter(key => !present.has(key)).length;
        const current = readQuickGroups();
        const message = [
          `检测到 ${converted.groups.length} 个分组、${assignmentCount} 条主题归属。`,
          `将替换 TLE「当前 UI 主题」分类现有的 ${current.groupsByModule.theme?.length || 0} 个分组及其归属；其他整理分类不会改变。`,
          missing
            ? `${missing} 个主题目前未安装或未出现在主题列表中；它们的归属仍会保留，日后出现同名主题即可生效。`
            : '所有主题归属均能在当前主题列表中找到。'
        ].join('\\n');
        if (!await confirmGroupTransfer(message, '导入 UI 主题分组')) return;
        await applyThemeManagerGroupImport(
          converted,
          `已导入 ${converted.groups.length} 个 UI 主题分组、${assignmentCount} 条主题归属。`
        );
      } catch (error) {
        statusMessage = `读取失败：${error.message}`;
        render();
      }
    }

    function exportQuickGroupBackup() {
      try {
        const data = readQuickGroups();
        const backup = {
          app: 'Tavern Layout Engine',
          type: 'quick-group-backup',
          schema: 2,
          exportedAt: new Date().toISOString(),
          groupsByModule: data.groupsByModule,
          assignments: data.assignments
        };
        const blob = new HOST_WIN.Blob([JSON.stringify(backup, null, 2)], {
          type: 'application/json'
        });
        const url = HOST_WIN.URL.createObjectURL(blob);
        const anchor = HOST_DOC.createElement('a');
        anchor.href = url;
        anchor.download = `TLE-整理侠分组备份-${new Date().toISOString().slice(0, 10)}.json`;
        HOST_DOC.body.append(anchor);
        anchor.click();
        anchor.remove();
        HOST_WIN.setTimeout(() => HOST_WIN.URL.revokeObjectURL(url), 1000);
        statusMessage = '已导出全部分类的分组方案。';
        render();
      } catch (error) {
        statusMessage = `导出失败：${error.message}`;
        render();
      }
    }

    async function importQuickGroupFile(file) {
      try {
        const raw = JSON.parse(await file.text());

        if (raw?.type === 'script' && /美化主题管理/.test(raw?.name || '')) {
          throw new Error('你选择的是脚本本体，不包含浏览器里的实际分组数据。若脚本已安装，请点「读取主题管理分组」；跨设备迁移则先在原脚本中导出分组备份。');
        }

        if (raw?.schema === 2 && raw.groupsByModule && raw.assignments) {
          const incoming = normalizeTLEGroupBackup(raw);
          const groupCount = Object.values(incoming.groupsByModule).reduce((sum, groups) => sum + groups.length, 0);
          const assignmentCount = Object.values(incoming.assignments).reduce((sum, map) => sum + countAssignments(map), 0);
          const current = readQuickGroups();
          const currentCount = Object.values(current.groupsByModule).reduce((sum, groups) => sum + groups.length, 0);
          const message = [
            `备份包含 ${groupCount} 个分组、${assignmentCount} 条项目归属，覆盖范围为全部整理分类。`,
            `导入将替换 TLE 当前全部整理分类的 ${currentCount} 个分组及归属；未包含在备份中的分类将清空。`,
            '建议先导出当前方案作为备份。'
          ].join('\\n');
          if (!await confirmGroupTransfer(message, '替换全部分组')) return;
          saveQuickGroups(incoming);
          statusMessage = `已恢复全部分类：${groupCount} 个分组、${assignmentCount} 条项目归属。`;
          render();
          return;
        }

        if (raw?.version === 2 && Array.isArray(raw.groups) && raw.map &&
            typeof raw.map === 'object' && !Array.isArray(raw.map)) {
          const converted = convertThemeManagerGroups(raw);
          if (!converted.groups.length) throw new Error('备份中没有可导入的主题分组。');
          const assignmentCount = countAssignments(converted.assignments);
          const present = new Set(quickThemeItems().map(entry => entry.key));
          const missing = Object.keys(converted.assignments).filter(key => !present.has(key)).length;
          const current = readQuickGroups();
          const message = [
            `备份包含 ${converted.groups.length} 个主题分组、${assignmentCount} 条主题归属。`,
            `导入只替换 TLE「当前 UI 主题」分类现有的 ${current.groupsByModule.theme?.length || 0} 个分组；其他整理分类不会改变。`,
            missing
              ? `${missing} 个主题当前未安装或不可见，归属会保留，之后可自动匹配同名主题。`
              : '所有主题归属均能在当前主题列表中找到。'
          ].join('\\n');
          if (!await confirmGroupTransfer(message, '导入 UI 主题分组')) return;
          await applyThemeManagerGroupImport(
            converted,
            `已导入 ${converted.groups.length} 个 UI 主题分组、${assignmentCount} 条主题归属。`
          );
          return;
        }

        throw new Error('无法识别文件格式。请选择美化主题管理 v2 分组备份，或 TLE 整理侠分组备份。');
      } catch (error) {
        statusMessage = `导入失败：${error.message}`;
        render();
      }
    }

    backupFile.addEventListener('change', async () => {
      const file = backupFile.files?.[0];
      backupFile.value = '';
      if (file) await importQuickGroupFile(file);
    });

    targetSelect.addEventListener('change', () => {
      targetGroup = targetSelect.value;
      render();
    });
    renameInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        renameGroup();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        cancelRenameGroup();
      }
    });
    newGroupName.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        createGroup();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        createRow.hidden = true;
        newGroupName.value = '';
        newGroupToggle.setAttribute('aria-expanded', 'false');
      }
    });
    current.onSearchInput = () => {
      if (!isCurrentPanel()) return;
      list.scrollTop = 0;
      if (content?.scope === 'filtered') content.contextChanged();
      else render();
    };

    const organizerContentAPI = contentAPI;
    if (organizerContentAPI?.create) {
      content = organizerContentAPI.create({
      window: HOST_WIN, signal: current.abort.signal, search: contentSearch, searchWrap: contentSearchWrap,
      node: quickNode, button: quickButton, list: contentList, status: contentStatus,
      context: () => HOST_WIN.SillyTavern?.getContext?.() || {},
      scopeState: () => ({ module, entries, filtered: getVisibleEntries(), selected }),
      render,
      lock(locked) {
        for (const el of body.querySelectorAll('button,input,select,textarea')) {
          if (content.controls.contains(el) || content.searchRow.contains(el)) continue;
          if (locked) {
            if (el.dataset.contentLockDisabled === undefined) el.dataset.contentLockDisabled = String(el.disabled);
            el.disabled = true;
          } else if (el.dataset.contentLockDisabled !== undefined) {
            el.disabled = el.dataset.contentLockDisabled === 'true';
            delete el.dataset.contentLockDisabled;
          }
        }
        list.inert = locked;
        contentList.inert = locked;
      },
      resourceRow(entry, selection) {
        const { row, checkbox, copy, title } = quickResourceItemFrame(entry, 'summary');
        checkbox.type = 'checkbox';
        checkbox.checked = selection.checked; checkbox.indeterminate = selection.indeterminate;
        checkbox.setAttribute('aria-label', '选择 ' + entry.label + ' 的全部匹配');
        checkbox.addEventListener('click', event => event.stopPropagation());
        checkbox.addEventListener('change', () => selection.onSelect(checkbox.checked));
        row.append(checkbox);
        if (entry.avatarKind) row.append(quickAvatarNode(entry));
        copy.append(title, quickNode('small', 'tle-quick-item-detail', selection.detail));
        row.append(copy); return row;
      },
      saveResume(message) {
        try { HOST_WIN.sessionStorage.setItem(resumeKey, JSON.stringify({ at: Date.now(), module, viewGroup, targetGroup, worldInfoFilter, nameQuery: search.value, message })); } catch {}
      },
      reloading: () => contentReloading,
      reload() { contentReloading = true; HOST_WIN.setTimeout(() => HOST_WIN.location.reload(), 1800); },
      async download(blob, name, host) {
        if (host === 'tt') {
          const native = await quickImport('/scripts/utils.js');
          const result = await native.download(blob, name, 'application/zip', { throwOnFailure: true });
          if (!result?.delivered) throw Error('备份保存未完成。');
        } else {
          const url = HOST_WIN.URL.createObjectURL(blob), a = HOST_DOC.createElement('a');
          a.href = url; a.download = name; HOST_DOC.body.append(a); a.click(); a.remove();
          HOST_WIN.setTimeout(() => HOST_WIN.URL.revokeObjectURL(url), 1000);
        }
      },
      });
    } else {
      findReplaceTab.disabled = true;
      contentStatus.textContent = '内容查找模块未能加载；资源整理功能仍可使用。';
      content = {
        scope: 'all',
        writing: false,
        searchRow: quickNode('div'),
        controls: quickNode('div'),
        contextChanged() {},
        syncScope() {},
        renderList() {},
        async activate() { throw new Error('Organizer Content module is unavailable.'); },
        async run(action) { try { await action(); } catch (error) { contentStatus.textContent = error?.message || String(error); } },
      };
    }
    current.content = content;
    HOST_WIN.addEventListener('beforeunload', event => { if (content.writing) { event.preventDefault(); event.returnValue = ''; } }, { signal: current.abort.signal });
    if (resume) search.value = resume.nameQuery || '';

    function switchOrganizerView(view) {
      if (!isCurrentPanel()) return;
      activeView = view === 'findreplace' ? 'findreplace' : view === 'chats' ? 'chats' : 'resources';
      resourcePage.hidden = activeView !== 'resources';
      chatFilesPage.hidden = activeView !== 'chats';
      findReplacePage.hidden = activeView !== 'findreplace';
      resourceTab.setAttribute('aria-pressed', String(activeView === 'resources'));
      chatFilesTab.setAttribute('aria-pressed', String(activeView === 'chats'));
      findReplaceTab.setAttribute('aria-pressed', String(activeView === 'findreplace'));
      headingTools.hidden = activeView !== 'resources';
      if (activeView === 'findreplace') {
        content.renderList();
        void content.run(() => content.activate());
      } else if (activeView === 'chats') {
        void chatFilesController?.load?.();
      } else {
        render();
      }
    }

    categoryPane.append(categoryHeading, categoryRow);
    groupPane.append(groupHeader, groupActions, groupEditor, groupFilters);
    resourcePane.append(
      resourceHeader, resourceSearchRow, worldFilterBar, toolbar, transferConfirm, deleteConfirm,
      operations, list, status
    );
    workspace.append(categoryPane, groupPane, resourcePane);
    resourcePage.append(workspace);
    findReplacePage.append(content.searchRow, content.controls, contentList, contentStatus);
    body.append(resourcePage, chatFilesPage, findReplacePage);
    refreshQuickHorizontalIndicators();
    void load().then(() => { if (resume?.message) { statusMessage = resume.message; render(); } });
    // Resource-name filtering and content search use separate inputs on separate tabs.
    let disposed = false;
    const workspaceRecord = {
      dispose() {
        if (disposed) return;
        disposed = true;
        try { chatFilesController?.destroy?.(); } catch {}
        try { content?.destroy?.(); } catch {}
        // The native Organizer search wrapper is temporarily moved into this
        // workspace. Restore it before removing the page so the drawer can be
        // opened again and Core can still close the panel using current.searchWrap.
        if (current.searchWrap && current.node && current.body?.parentNode === current.node) {
          current.node.insertBefore(current.searchWrap, current.body);
        }
        if (search) {
          search.placeholder = originalSearchPlaceholder;
          if (originalSearchLabel == null) search.removeAttribute('aria-label');
          else search.setAttribute('aria-label', originalSearchLabel);
        }
        resourcePage?.remove();
        chatFilesPage?.remove();
        findReplacePage?.remove();
        instances.delete(workspaceRecord);
      },
    };
    instances.add(workspaceRecord);
    panelSignal.addEventListener('abort', () => workspaceRecord.dispose(), { once: true });
    return Object.freeze({
      resourcePage,
      chatFilesPage,
      findReplacePage,
      destroy: () => workspaceRecord.dispose(),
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
  moduleApi = Object.freeze({
    version: '1.1.3',
    listBackgrounds,
    deleteBackgrounds,
    createChatFilesPage,
    createResourceWorkspace,
    getStatus: () => Object.freeze({ version: '1.1.3', activeInstances: instances.size }),
  });
  return { api: moduleApi, destroy };
}
