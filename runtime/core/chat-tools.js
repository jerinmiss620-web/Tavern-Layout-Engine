import { openCurrentChatSearch } from './chat-search.js';
const STYLE_ID = 'tle-v3-chat-tools-style';
const BUTTON_ID = 'tle-chat-tools-toggle';
const PANEL_ID = 'tle-chat-tools-panel';
const RETURN_BUTTON_ID = 'tle-chat-shortcut';
const CHAT_SHORTCUT_DESTINATION_KEY = 'tle.chatShortcutDestination';
const SHORTCUTS_EVENT = 'tle-session-shortcuts-config-change';
const BEFORE_TOGGLE_EVENT = 'tle-chat-tools-before-toggle';
const NATIVE_DRAWER_SELECTOR = '#top-settings-holder > .drawer > .drawer-content.openDrawer:not([data-tle-quick-panel]), #left-nav-panel.openDrawer, #right-nav-panel.openDrawer, #tle-control-panel.openDrawer, #tle-organizer-panel.openDrawer, #completion_prompt_manager_popup.openDrawer';
const MODAL_SELECTOR = 'dialog[open], .popup, .modal, .modal-overlay, .ui-dialog, .swal2-container, [role="dialog"], [aria-modal="true"]';
const DEFAULT_PAGE_KEY = 'tle.chatTools.defaultPage';

const STYLE_TEXT = String.raw`
#${RETURN_BUTTON_ID} {
  position: fixed;
  inset: calc(env(safe-area-inset-top, 0px) + 4px) 8px auto auto;
  z-index: 10040;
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
body[data-tle-nav] #${RETURN_BUTTON_ID}:not([hidden]) { display: grid; }

#${BUTTON_ID} {
  position: fixed;
  inset: calc(env(safe-area-inset-top, 0px) + 4px) 8px auto auto;
  z-index: 10042;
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
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  transition: color .16s ease, background-color .16s ease, transform .16s ease;
}
#${BUTTON_ID}:not([hidden]) { display: grid; }
/* Keep both floating boxes laid out during external fullscreen only. The
   regular hidden rules still own disabled, drawer and no-chat states. */
body[data-tle-external-surface] #tle-mobile-hamburger.tle-v3-floating-hamburger:not([hidden]),
body[data-tle-external-surface] #${BUTTON_ID}[data-tle-chat-tools-visibility-reason="external-surface"] {
  display: grid !important;
  visibility: hidden !important;
  pointer-events: none !important;
  opacity: 0 !important;
  transition: none !important;
}
#${BUTTON_ID}:hover,
#${BUTTON_ID}:focus-visible,
#${BUTTON_ID}[aria-expanded="true"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  outline: none;
}
#${BUTTON_ID}:active { transform: translateY(1px); }

#${PANEL_ID} {
  position: fixed;
  inset: calc(env(safe-area-inset-top, 0px) + 46px) 8px auto auto;
  z-index: 10043 !important;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 0;
  width: min(460px, calc(100vw - 16px));
  height: auto;
  min-height: 0;
  max-height: min(80dvh, 700px);
  min-width: 0;
  box-sizing: border-box;
  overflow: visible;
  padding-block: 12px;
  text-align: start;
}
#${PANEL_ID}[hidden] { display: none !important; }
#${PANEL_ID}[data-page="recent"],
#${PANEL_ID}[data-page="plans"],
#${PANEL_ID}[data-page="session.mask"] { height: min(80dvh, 700px); }
#${PANEL_ID} [hidden] { display: none !important; }
#${PANEL_ID} .tle-chat-tools-header {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
#${PANEL_ID} .tle-chat-tools-header > strong {
  flex: 0 0 auto;
  white-space: nowrap;
}
#${PANEL_ID} .tle-chat-tools-header-actions {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  min-width: 0;
}
#${PANEL_ID} .tle-chat-tools-header-actions[hidden] { display: none !important; }
#${PANEL_ID} .tle-chat-quick-action {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  padding: 5px 7px;
  font-size: 12px;
  line-height: 1.2;
  white-space: nowrap;
}
#${PANEL_ID} .tle-chat-tools-header > [data-chat-tools-close] { flex: 0 0 auto; }
#${PANEL_ID} .tle-chat-tools-tabs {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#${PANEL_ID} .tle-chat-tools-tab[aria-pressed="true"] {
  color: var(--SmartThemeQuoteColor, inherit);
}
#${PANEL_ID} .tle-chat-tools-page {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  gap: 5px;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}
#${PANEL_ID} [data-chat-tools-page="recent"] {
  flex: 1 1 auto;
  overflow: hidden;
}




#${PANEL_ID} .tle-chat-tools-recent-toolbar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
#${PANEL_ID} [data-chat-tools-recent-search] {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
#${PANEL_ID} .tle-chat-tools-recent-count {
  flex: 0 0 auto;
  white-space: nowrap;
}
#${PANEL_ID} .welcomePanel { padding: 0; }
#${PANEL_ID} .tle-chat-tools-recent-root {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
#${PANEL_ID} .tle-chat-tools-recent-root .welcomeRecent {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
}
#${PANEL_ID} .tle-chat-tools-recent-root .recentChatList {
  min-width: 0;
}
@media (max-width: 480px) {
  #${PANEL_ID} {
    width: calc(100vw - 16px);
    max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 58px);
  }
  #${PANEL_ID}[data-page="recent"],
  #${PANEL_ID}[data-page="session.mask"] {
    height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 58px);
  }
  #${PANEL_ID} .tle-chat-tools-header { gap: 5px; }
  #${PANEL_ID} .tle-chat-tools-header-actions { gap: 3px; }
  #${PANEL_ID} .tle-chat-quick-action { gap: 3px; padding: 5px; font-size: 11px; }
}
`;

function report(onError, error, details = {}) {
  try { onError?.(error, details); } catch {}
}

export function createChatToolsUI(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  const sessionPages = options.sessionPages || null;
  const chatContextService = options.chatContextService || null;
  const hostAdapter = options.hostAdapter || null;
  const mountTarget = options.mountTarget || hostDocument?.body || null;
  const onError = typeof options.onError === 'function' ? options.onError : null;
  const surfaceRoot = options.surfaceRoot || null;
  if (!hostWindow || !hostDocument?.createElement || !mountTarget
    || !sessionPages?.mountUI || !sessionPages?.list || !chatContextService?.createModuleView) {
    throw new Error('[TLE Chat Tools] 缺少宿主 UI、Session Pages 或 Chat Context 服务。');
  }
  const AbortControllerCtor = hostWindow.AbortController;
  if (typeof AbortControllerCtor !== 'function') {
    throw new Error('[TLE Chat Tools] 当前宿主不支持 AbortController。');
  }

  const controller = new AbortControllerCtor();
  const { signal } = controller;
  const chatContext = chatContextService.createModuleView({ id: 'core.chat-tools', signal });
  const style = hostDocument.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE_TEXT;



  const returnButton = hostDocument.createElement('button');
  returnButton.id = RETURN_BUTTON_ID;
  returnButton.type = 'button';
  returnButton.hidden = true;
  returnButton.title = '返回聊天界面';
  returnButton.setAttribute('aria-label', '返回聊天界面');
  // User-approved TLE rounded outline chat bubble. Independent of icon fonts.
  returnButton.innerHTML = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" width=\"18px\" height=\"18px\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M7 3.5H17A4.8 4.8 0 0 1 21.8 8.3V13A4.8 4.8 0 0 1 17 17.8H11.8L6.8 21V17.8A4.8 4.8 0 0 1 2.2 13V8.3A4.8 4.8 0 0 1 7 3.5Z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.95\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>";

  const button = hostDocument.createElement('button');
  button.id = BUTTON_ID;
  button.type = 'button';
  button.hidden = true;
  button.title = '打开会话侠';
  button.setAttribute('aria-label', '打开会话侠');
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', PANEL_ID);
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = '<i class="fa-solid fa-ellipsis" aria-hidden="true"></i>';

  const panel = hostDocument.createElement('section');
  panel.id = PANEL_ID;
  panel.className = 'popup';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', '会话侠');
  panel.setAttribute('aria-modal', 'false');
  panel.dataset.tleChatToolsPanel = '';
  panel.innerHTML = `
    <header class="tle-chat-tools-header">
      <strong>会话侠</strong>
      <div class="tle-chat-tools-header-actions" data-chat-quick-actions hidden>
        <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="search" title="搜索当前聊天" aria-label="搜索当前聊天"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span>搜索</span></button>
        <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="new" title="新建聊天" aria-label="新建聊天"><i class="fa-solid fa-comments" aria-hidden="true"></i><span>新建</span></button>
        <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="close" title="关闭当前聊天" aria-label="关闭当前聊天"><i class="fa-solid fa-times" aria-hidden="true"></i><span>关闭</span></button>
        <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="files" title="管理聊天文件" aria-label="管理聊天文件"><i class="fa-solid fa-address-book" aria-hidden="true"></i><span>文件</span></button>
      </div>
      <button type="button" class="menu_button menu_button_icon" data-chat-tools-close aria-label="关闭会话侠">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <nav class="tle-chat-tools-tabs" aria-label="会话侠页面"></nav>
    <section class="tle-chat-tools-page" data-chat-tools-page="recent" hidden>
      <div class="tle-chat-tools-recent-toolbar">
        <input type="search" class="tle-search-field text_pole" data-chat-tools-recent-search placeholder="搜索角色名、聊天名称或消息" autocomplete="off" spellcheck="false" aria-label="搜索最近聊天">
        <button type="button" class="menu_button" data-chat-tools-current-filter aria-pressed="false">当前角色</button>
        <button type="button" class="menu_button menu_button_icon" data-chat-tools-recent-refresh title="刷新最近聊天" aria-label="刷新最近聊天">
          <i class="fa-solid fa-rotate" aria-hidden="true"></i>
        </button>
        <small class="tle-chat-tools-recent-count" data-tle-recent-count>—</small>
      </div>
      <div class="welcomePanel tle-chat-tools-recent-root">
        <div class="welcomeRecent">
          <div class="recentChatList" data-tle-recent-chat-list>
            <div class="noRecentChat">切换到此页面后读取最近聊天</div>
          </div>
        </div>
      </div>
    </section>
  `;

  function readStoredBoolean(key, fallback) {
    try {
      const value = hostWindow.localStorage.getItem(key);
      return value === null ? fallback : value === 'true';
    } catch { return fallback; }
  }
  function writeStoredBoolean(key, value) {
    try { hostWindow.localStorage.setItem(key, String(Boolean(value))); } catch {}
  }
  let enabled = readStoredBoolean('tle.chatTools.enabled', true);
  let quickActionsEnabled = readStoredBoolean('tle.chatQuickActions.enabled', true);
  const quickActions = panel.querySelector('[data-chat-quick-actions]');
  if (quickActions) quickActions.hidden = !quickActionsEnabled;

  const recent = {
    list: panel.querySelector('[data-tle-recent-chat-list]'),
    search: panel.querySelector('[data-chat-tools-recent-search]'),
    refreshButton: panel.querySelector('[data-chat-tools-recent-refresh]'),
    filterButton: panel.querySelector('[data-chat-tools-current-filter]'),
    count: panel.querySelector('[data-tle-recent-count]'),
    items: [],
    onlyCurrent: false,
    requestId: 0,
    loading: false,
  };
  let destroyed = false;
  let searchSession = null;
  function closeSearch() { searchSession?.close(); searchSession = null; }
  let activePage = '';
  let activeChatKey = '';
  let refreshFrame = 0;
  let refreshTimer = 0;
  let surfaceFrame = 0;
  let surfaceTimer = 0;
  let unsubscribePages = null;
  let unsubscribeChat = null;
  let pageUI = null;
  let overlayObserver = null;
  let surfaceObserver = null;
  let activeExternalSurfaceMutationTargets = new WeakSet();
  let ownsExternalSurfaceAttribute = false;
  let ownsBlockingSurfaceAttribute = false;
  let lastVisibilityState = Object.freeze({
    visibilityReason: 'not-refreshed',
    contextAvailable: false,
    visiblePageCount: 0,
    blockingSurface: false,
    blockingReasons: Object.freeze([]),
    activeSurfaceOwner: null,
    externalSurface: false,
    nativeDrawer: false,
    modal: false,
    tleOverlay: false,
    tleV3Overlay: false,
  });

  function getSnapshot() {
    try {
      if (typeof chatContext.getIdentity === 'function') return chatContext.getIdentity() || null;
      return chatContext.getActive() || null;
    } catch { return null; }
  }

  function getRegisteredPages() {
    try {
      return sessionPages.list().map(page => Object.freeze({
        id: String(page.id || ''),
        label: String(page.label || page.id || ''),
        visible: page.visible !== false,
      })).filter(page => page.id);
    } catch { return []; }
  }
  function getVisiblePages() {
    return getRegisteredPages().filter(page => page.visible);
  }
  function getStoredDefaultPage() {
    try { return String(hostWindow.localStorage.getItem(DEFAULT_PAGE_KEY) || 'recent'); }
    catch { return 'recent'; }
  }
  function setDefaultPage(value) {
    if (destroyed || signal.aborted) return false;
    const id = String(value || '').trim();
    if (!id || !getVisiblePages().some(page => page.id === id)) return false;
    try {
      hostWindow.localStorage.setItem(DEFAULT_PAGE_KEY, id);
      return id;
    } catch { return false; }
  }

  function getRecentIdentity(context) {
    const currentId = typeof context?.getCurrentChatId === 'function'
      ? context.getCurrentChatId() : context?.chatId;
    const characterId = Number(context?.characterId);
    const character = Number.isInteger(characterId) && characterId >= 0
      ? context?.characters?.[characterId] : null;
    return {
      chatId: String(currentId || ''),
      groupId: String(context?.groupId || ''),
      avatar: String(character?.avatar || ''),
    };
  }

  function readRecentChatSettings(accountStorage) {
    try {
      const raw = accountStorage?.getItem?.('recentChatsSettings');
      const parsed = raw ? JSON.parse(raw) : {};
      const max = Number.parseInt(parsed?.maxDisplayed, 10);
      return { maxDisplayed: Number.isFinite(max) ? Math.min(1000, Math.max(1, max)) : 15 };
    } catch { return { maxDisplayed: 15 }; }
  }

  function readPinnedRecentChats(accountStorage) {
    try {
      const raw = accountStorage?.getItem?.('pinnedChats');
      const parsed = raw ? JSON.parse(raw) : {};
      const values = Array.isArray(parsed) ? parsed : Object.values(parsed || {});
      return values.filter(item => item && typeof item.file_name === 'string');
    } catch { return []; }
  }

  function formatRecentDate(timestamp, context) {
    try {
      const value = context?.timestampToMoment?.(timestamp);
      if (value?.format && (typeof value.isValid !== 'function' || value.isValid())) {
        return { short: value.format('l'), long: value.format('LL LT') };
      }
    } catch {}
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return { short: '', long: '' };
    return { short: date.toLocaleDateString(), long: date.toLocaleString() };
  }

  async function fetchRecentChatItems() {
    if (!hostAdapter?.getContext || !hostAdapter?.getRequestHeaders || !hostAdapter?.fetch) {
      throw new Error('最近聊天需要可用的 ST/TT Host Adapter。');
    }
    const context = hostAdapter.getContext();
    if (!context?.accountStorage) throw new Error('当前酒馆未提供账户存储，无法读取最近聊天。');
    const settings = readRecentChatSettings(context.accountStorage);
    const pinned = readPinnedRecentChats(context.accountStorage);
    const response = await hostAdapter.fetch('/api/chats/recent', {
      method: 'POST',
      headers: hostAdapter.getRequestHeaders(),
      body: JSON.stringify({ max: settings.maxDisplayed, pinned }),
      cache: 'no-cache',
      signal,
    });
    if (!response?.ok) throw new Error('最近聊天读取失败（HTTP ' + String(response?.status || 0) + '）。');
    const records = await response.json();
    if (!Array.isArray(records)) throw new Error('酒馆返回的最近聊天数据格式无效。');
    const characters = Array.isArray(context.characters) ? context.characters : [];
    const groups = Array.isArray(context.groups) ? context.groups : [];
    return records.map(record => {
      const character = record?.avatar ? characters.find(item => item.avatar === record.avatar) : null;
      const group = record?.group ? groups.find(item => String(item.id) === String(record.group)) : null;
      if (!character && !group) return null;
      const fileName = String(record.file_name || '');
      const chatName = String(record.file_id || fileName.replace(/\.jsonl$/i, ''));
      const isPinned = pinned.some(item => item.file_name === fileName
        && String(item.avatar || '') === String(record.avatar || '')
        && String(item.group || '') === String(record.group || ''));
      const date = formatRecentDate(record.last_mes, context);
      return {
        file_name: fileName,
        chat_name: chatName,
        avatar: String(record.avatar || ''),
        group: String(record.group || ''),
        is_group: Boolean(record.group),
        char_name: character?.name || group?.name || '未知角色',
        character_data: character,
        group_data: group,
        date_short: date.short,
        date_long: date.long,
        pinned: isPinned,
        mes: String(record.mes || ''),
        chat_items: Number(record.chat_items) || 0,
        file_size: String(record.file_size || ''),
      };
    }).filter(Boolean);
  }

  function createRecentNode(tag, className = '', text = '') {
    const node = hostDocument.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function createRecentChatAvatar(item, context) {
    const group = item.group_data;
    if (group) {
      const groupRow = [...hostDocument.querySelectorAll('.group_select[data-grid]')]
        .find(node => node.getAttribute('data-grid') === String(group.id));
      const nativeAvatar = groupRow?.querySelector('.avatar, .missing-avatar');
      if (nativeAvatar) return nativeAvatar.cloneNode(true);

      const customAvatar = typeof group.avatar_url === 'string'
        && (group.avatar_url.startsWith('data:') || group.avatar_url.startsWith('user') || group.avatar_url.startsWith('/user'))
        ? group.avatar_url : '';
      if (customAvatar) {
        const avatar = createRecentNode('div', 'avatar');
        avatar.title = '[Group] ' + group.name;
        const image = createRecentNode('img');
        image.src = customAvatar;
        image.alt = group.name || '';
        avatar.appendChild(image);
        return avatar;
      }

      const memberUrls = (Array.isArray(group.members) ? group.members : [])
        .map(member => context.characters?.find(character => character.avatar === member))
        .filter(character => character && character.avatar && character.avatar !== 'none')
        .slice(0, 4)
        .map(character => hostAdapter?.getThumbnailUrl?.('avatar', character.avatar, context)
          || context.getThumbnailUrl?.('avatar', character.avatar) || '');
      const collageTemplate = memberUrls.length
        ? hostDocument.querySelector('#group_avatars_template .collage_' + memberUrls.length)
        : null;
      if (collageTemplate) {
        const avatar = collageTemplate.cloneNode(true);
        avatar.title = '[Group] ' + group.name;
        memberUrls.forEach((url, index) => {
          const image = avatar.querySelector('.img_' + (index + 1));
          if (image) image.src = url;
        });
        return avatar;
      }

      if (!memberUrls.length) {
        const missing = createRecentNode('div', 'missing-avatar fa-solid fa-user-slash');
        missing.title = '[Group] ' + group.name;
        return missing;
      }
      const fallback = createRecentNode('div', 'avatar');
      fallback.title = '[Group] ' + group.name;
      const image = createRecentNode('img');
      image.src = memberUrls[0];
      image.alt = group.name || '';
      fallback.appendChild(image);
      return fallback;
    }

    const avatar = createRecentNode('div', 'avatar');
    avatar.title = '[Character] ' + item.char_name + '\nFile: ' + item.avatar;
    const image = createRecentNode('img');
    image.alt = item.char_name || '';
    const source = item.character_data?.avatar;
    if (source && source !== 'none') {
      image.src = hostAdapter?.getThumbnailUrl?.('avatar', source, context)
        || context.getThumbnailUrl?.('avatar', source) || '';
    }
    avatar.appendChild(image);
    return avatar;
  }

  function createRecentChatRow(item, context, currentIdentity) {
    const row = createRecentNode('div', 'recentChat' + (item.is_group ? ' group' : ''));
    row.dataset.recentChatItem = '';
    row.dataset.tleRecentChatItem = '';
    row.dataset.file = item.chat_name;
    row.dataset.avatar = item.avatar;
    row.dataset.group = item.group;
    row.setAttribute('role', 'button');
    row.tabIndex = 0;

    const isCurrent = item.chat_name === currentIdentity.chatId
      && (item.is_group
        ? item.group === currentIdentity.groupId
        : !currentIdentity.groupId && item.avatar === currentIdentity.avatar);
    row.dataset.current = String(isCurrent);
    row.title = isCurrent ? '当前聊天' : '点击切换到此聊天';
    row.setAttribute('aria-label', (isCurrent ? '当前聊天：' : '打开聊天：')
      + item.char_name + ' - ' + item.chat_name);
    row.dataset.searchText = [item.char_name, item.chat_name, item.mes, item.file_name]
      .join(' ').toLocaleLowerCase();

    if (item.pinned) {
      const pinned = createRecentNode('div', 'recentChatPinned');
      const icon = createRecentNode('i', 'fa-solid fa-thumbtack fa-fw fa-xs');
      icon.title = '已置顶';
      pinned.appendChild(icon);
      row.appendChild(pinned);
    }

    row.appendChild(createRecentChatAvatar(item, context));

    const info = createRecentNode('div', 'recentChatInfo');
    const nameLine = createRecentNode('div', 'chatNameContainer');
    const name = createRecentNode('div', 'chatName');
    name.title = item.file_name;
    const characterName = createRecentNode('strong', 'characterName', item.char_name);
    const separator = createRecentNode('span', '', '–');
    const chatName = createRecentNode('span', '', item.chat_name);
    name.append(characterName, separator, chatName);
    const date = createRecentNode('small', 'chatDate', isCurrent ? '当前' : item.date_short);
    date.title = isCurrent ? '当前聊天' : item.date_long;
    nameLine.append(name, date);

    const messageLine = createRecentNode('div', 'chatMessageContainer');
    const preview = createRecentNode('div', 'chatMessage', item.mes || '（暂无消息预览）');
    preview.title = item.mes || '';
    const stats = createRecentNode('div', 'chatStats');
    const counter = createRecentNode('div', 'counterBlock');
    counter.appendChild(createRecentNode('i', 'fa-solid fa-comment fa-xs'));
    counter.appendChild(createRecentNode('small', '', String(item.chat_items)));
    stats.append(counter, createRecentNode('small', 'fileSize', item.file_size));
    messageLine.append(preview, stats);
    info.append(nameLine, messageLine);
    row.appendChild(info);
    return row;
  }

  function filterRecentChatRows() {
    if (!recent.list) return;
    const term = String(recent.search?.value || '').trim().toLocaleLowerCase();
    const context = hostAdapter?.getContext?.() || null;
    const identity = getRecentIdentity(context);
    const rows = [...recent.list.querySelectorAll('[data-tle-recent-chat-item]')];
    let visible = 0;
    for (const row of rows) {
      const matchesSearch = !term || String(row.dataset.searchText || '').includes(term);
      const matchesCurrent = !recent.onlyCurrent || (identity.groupId
        ? row.dataset.group === identity.groupId
        : Boolean(identity.avatar) && !row.dataset.group && row.dataset.avatar === identity.avatar);
      const matches = matchesSearch && matchesCurrent;
      row.classList.toggle('hidden', !matches);
      if (matches) visible++;
    }
    const empty = recent.list.querySelector('[data-tle-recent-no-results]');
    if (empty) empty.hidden = (!term && !recent.onlyCurrent) || visible > 0;
    if (recent.count) recent.count.textContent = visible === rows.length
      ? rows.length + ' 条' : visible + '/' + rows.length + ' 条';
  }

  function renderRecentChatRows(items, context) {
    if (!recent.list) return;
    recent.items = items;
    recent.list.replaceChildren();
    if (!items.length) {
      const empty = hostDocument.createElement('div');
      empty.className = 'noRecentChat';
      empty.textContent = '暂无最近聊天';
      recent.list.appendChild(empty);
      if (recent.count) recent.count.textContent = '0 条';
      return;
    }
    const identity = getRecentIdentity(context);
    if (recent.filterButton) {
      recent.filterButton.textContent = identity.groupId ? '当前群组' : '当前角色';
      recent.filterButton.disabled = !identity.groupId && !identity.avatar;
    }
    for (const item of items) recent.list.appendChild(createRecentChatRow(item, context, identity));
    const empty = hostDocument.createElement('div');
    empty.className = 'noRecentChat';
    empty.dataset.tleRecentNoResults = '';
    empty.textContent = '没有匹配的聊天';
    empty.hidden = true;
    recent.list.appendChild(empty);
    filterRecentChatRows();
  }

  async function openRecentChatItem(row) {
    if (!row || row.dataset.opening === 'true' || !hostAdapter?.importHostModule) return;
    const avatarId = row.dataset.avatar || '';
    const groupId = row.dataset.group || '';
    const fileName = row.dataset.file || '';
    if (!fileName || (!avatarId && !groupId)) return;
    const initialContext = hostAdapter.getContext?.();
    if (!initialContext) {
      notify('error', '无法读取酒馆上下文。');
      return;
    }
    const currentId = typeof initialContext.getCurrentChatId === 'function'
      ? initialContext.getCurrentChatId() : initialContext.chatId;
    const currentCharacter = initialContext.characters?.[Number(initialContext.characterId)];
    const alreadyCurrent = String(currentId || '') === fileName
      && (groupId ? String(initialContext.groupId || '') === groupId
        : !initialContext.groupId && currentCharacter?.avatar === avatarId);
    if (alreadyCurrent) {
      notify('info', '当前已经是这个聊天。');
      return;
    }
    const initialSnapshot = getSnapshot();
    row.dataset.opening = 'true';
    try {
      const scriptModule = await hostAdapter.importHostModule('/script.js');
      if (signal.aborted || scriptModule.isGenerating?.()) {
        throw new Error('请等待当前生成结束后再切换聊天。');
      }
      if (initialSnapshot?.chatKey && getSnapshot()?.chatKey !== initialSnapshot.chatKey) {
        throw new Error('当前聊天已变化，已取消切换。');
      }
      const context = hostAdapter.getContext();
      if (groupId) {
        const group = context.groups?.find(item => String(item.id) === groupId);
        if (!group) throw new Error('找不到对应的群组，可能已被删除。');
        const groupModule = await hostAdapter.importHostModule('/scripts/group-chats.js');
        await groupModule.openGroupById(groupId);
        if (String(hostAdapter.getContext()?.groupId || '') !== groupId) {
          throw new Error('酒馆暂时无法切换群组，请确认当前聊天已保存后重试。');
        }
        scriptModule.setActiveGroup(groupId);
        scriptModule.saveSettingsDebounced();
        if (scriptModule.getCurrentChatId() !== fileName) await groupModule.openGroupChat(groupId, fileName);
      } else {
        const characterId = context.characters?.findIndex(item => item.avatar === avatarId) ?? -1;
        if (characterId < 0) throw new Error('找不到对应的角色，可能已被删除。');
        await scriptModule.selectCharacterById(characterId);
        const selectedContext = hostAdapter.getContext();
        const selectedCharacter = selectedContext?.characters?.[Number(selectedContext.characterId)];
        if (selectedCharacter?.avatar !== avatarId || selectedContext?.groupId) {
          throw new Error('酒馆暂时无法切换角色，请确认当前聊天已保存后重试。');
        }
        scriptModule.setActiveCharacter(avatarId);
        scriptModule.saveSettingsDebounced();
        if (scriptModule.getCurrentChatId() !== fileName) await scriptModule.openCharacterChat(fileName);
      }
      close(false);
      scheduleRefresh();
    } catch (error) {
      delete row.dataset.opening;
      notify('error', error?.message || '切换聊天失败。');
    }
  }

  async function refreshRecentChats() {
    if (destroyed || signal.aborted || panel.hidden || activePage !== 'recent' || recent.loading) return false;
    const requestId = ++recent.requestId;
    recent.loading = true;
    if (recent.refreshButton) recent.refreshButton.disabled = true;
    if (recent.list) {
      const loading = hostDocument.createElement('div');
      loading.className = 'noRecentChat';
      loading.textContent = '正在读取最近聊天…';
      recent.list.replaceChildren(loading);
    }
    try {
      const context = hostAdapter?.getContext?.();
      if (!context) throw new Error('无法读取酒馆上下文。');
      const items = await fetchRecentChatItems();
      if (requestId !== recent.requestId || destroyed || signal.aborted || activePage !== 'recent') return false;
      renderRecentChatRows(items, context);
      return true;
    } catch (error) {
      if (requestId !== recent.requestId || destroyed || signal.aborted || activePage !== 'recent') return false;
      if (recent.list) {
        const message = hostDocument.createElement('div');
        message.className = 'noRecentChat';
        message.textContent = error?.message || '最近聊天读取失败。';
        recent.list.replaceChildren(message);
      }
      if (recent.count) recent.count.textContent = '读取失败';
      return false;
    } finally {
      if (requestId === recent.requestId) {
        recent.loading = false;
        if (recent.refreshButton) recent.refreshButton.disabled = false;
      }
    }
  }

  function getDefaultPage() {
    const pages = getVisiblePages();
    const preferred = getStoredDefaultPage();
    return pages.find(page => page.id === preferred)?.id
      || pages.find(page => page.id === 'recent')?.id
      || pages.find(page => page.id === 'session.floor')?.id
      || pages[0]?.id || '';
  }

  function getActiveSurfaceOwner() {
    try { return String(options.getActiveSurfaceOwner?.() || ''); } catch { return ''; }
  }
  const TLE_OWNED_OVERLAY_SELECTOR = [
    '[data-tle-runtime-root="3"]',
    '#tle-chat-tools-toggle',
    '#tle-chat-tools-return',
    '#tle-chat-tools-panel',
    '#tle-chat-shortcut',
    '#tle-nav-entry',
    '#tle-organizer-entry',
    '#tle-organizer-panel',
    '#tle-workspace-header',
    '#tle-mobile-hamburger',
    '#tle-navigation-dock-toggle',
    '#tle-diagnostic-float',
    '#tle-debugger-restore',
    '#tle-scroll-bottom',
    '#tle-global-search-panel',
    '#tle-mobile-debugger',
    '#tle-quick-picker',
    '#tle-sidebar-info',
  ].join(',');

  function isTleOwnedOverlayElement(element) {
    return Boolean(
      element?.matches?.(TLE_OWNED_OVERLAY_SELECTOR) ||
      element?.closest?.(TLE_OWNED_OVERLAY_SELECTOR)
    );
  }

  function isActuallyVisible(element, elementStyle = null, elementRect = null) {
    if (!element || element.hidden) return false;
    const initialStyle = elementStyle || hostWindow.getComputedStyle(element);
    if (initialStyle.visibility !== 'visible') return false;
    let node = element;
    while (node && node !== hostDocument) {
      const style = node === element ? initialStyle : hostWindow.getComputedStyle(node);
      if (style.display === 'none' || (style.opacity !== '' && Number(style.opacity) === 0)) return false;
      node = node.parentElement;
    }
    const rect = elementRect || element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isHostChatSurfaceElement(element) {
    return Boolean(element?.matches?.('#sheld, #chat, #form_sheld, #top-bar'));
  }

  function isViewportCoveringFixedSurface(element, viewportWidth, viewportHeight) {
    if (!element || element.id === 'bg1' || element.closest?.('#bg1')
      || element.matches?.(NATIVE_DRAWER_SELECTOR)
      || isHostChatSurfaceElement(element) || isTleOwnedOverlayElement(element)) return false;
    const style = hostWindow.getComputedStyle(element);
    if (style.position !== 'fixed' || style.display === 'none'
      || style.visibility === 'hidden' || Number(style.opacity || 1) <= 0.01) return false;
    const rect = element.getBoundingClientRect();
    const horizontalTolerance = Math.max(8, viewportWidth * 0.08);
    const verticalTolerance = Math.max(8, viewportHeight * 0.08);
    return rect.width >= viewportWidth * 0.84
      && rect.height >= viewportHeight * 0.84
      && rect.left <= horizontalTolerance
      && rect.top <= verticalTolerance
      && rect.right >= viewportWidth - horizontalTolerance
      && rect.bottom >= viewportHeight - verticalTolerance
      && isActuallyVisible(element, style, rect);
  }

  function findExternalFullscreenSurface(element, viewportWidth, viewportHeight) {
    let node = element;
    while (node && node !== hostDocument.body && node !== hostDocument.documentElement) {
      if (isViewportCoveringFixedSurface(node, viewportWidth, viewportHeight)) return node;
      node = node.parentElement;
    }
    return null;
  }

  function isExternalFullscreenSurface(element, viewportWidth, viewportHeight) {
    return Boolean(findExternalFullscreenSurface(element, viewportWidth, viewportHeight));
  }

  function findExternalFullscreenSurfaceInShadowTree(shadowRoot, viewportWidth, viewportHeight) {
    if (!shadowRoot?.querySelectorAll) return null;
    // Inspect only a hit element's open Shadow DOM; never scan every shadow root on the page.
    const pendingRoots = [shadowRoot];
    while (pendingRoots.length) {
      const root = pendingRoots.pop();
      for (const candidate of root.querySelectorAll('*')) {
        if (candidate.shadowRoot) pendingRoots.push(candidate.shadowRoot);
        if (isViewportCoveringFixedSurface(candidate, viewportWidth, viewportHeight)) return candidate;
      }
    }
    return null;
  }

  function rememberExternalSurfaceMutationPath(element) {
    let node = element;
    const visited = new Set();
    while (node && node !== hostDocument.body && node !== hostDocument.documentElement) {
      if (visited.has(node)) break;
      visited.add(node);
      activeExternalSurfaceMutationTargets.add(node);
      if (node.parentElement) {
        node = node.parentElement;
        continue;
      }
      // Preserve the composed path for a surface inside an open Shadow DOM.
      const root = node.getRootNode?.();
      if (root?.host) {
        activeExternalSurfaceMutationTargets.add(root);
        // A subtree observer on the host cannot see inside its shadow tree.
        if (!shellRoots.has(root) || node.parentNode !== root) observeHitShadowRoot(root);
        node = root.host;
        continue;
      }
      break;
    }
  }

  let detectedExternalSurface = null;
  function hasExternalFullscreenSurfaceAtChatToolsButton() {
    detectedExternalSurface = null;
    activeExternalSurfaceMutationTargets = new WeakSet();
    if (!button?.isConnected) return false;
    const viewportWidth = hostDocument.documentElement.clientWidth || hostWindow.innerWidth;
    const viewportHeight = hostDocument.documentElement.clientHeight || hostWindow.innerHeight;
    if (!viewportWidth || !viewportHeight) return false;

    // Read the actual CSS position so safe-area insets and theme overrides are respected.
    const buttonStyle = hostWindow.getComputedStyle(button);
    const readPx = (value, fallback) => {
      const parsed = Number.parseFloat(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    };
    const width = readPx(buttonStyle.width, 36);
    const height = readPx(buttonStyle.height, 36);
    const right = readPx(buttonStyle.right, 8);
    const top = readPx(buttonStyle.top, 4);
    const x = Math.min(viewportWidth - 1, Math.max(0, viewportWidth - right - width / 2));
    const y = Math.min(viewportHeight - 1, Math.max(0, top + height / 2));

    const temporarilyDisabled = [
      button,
      returnButton,
      panel,
      hostDocument.getElementById('tle-chat-shortcut'),
    ].filter(element => element?.isConnected);
    const inspectHit = hit => {
      if (!hit) return false;
      // A permanent fixed shell can own both a fullscreen window and a small
      // restore bubble. Follow the actual hit path before testing its host.
      const shadowHit = hit.shadowRoot?.elementFromPoint?.(x, y);
      const surface = (shadowHit && shadowHit !== hit
        && findExternalFullscreenSurface(shadowHit, viewportWidth, viewportHeight))
        || findExternalFullscreenSurface(hit, viewportWidth, viewportHeight)
        || findExternalFullscreenSurfaceInShadowTree(hit.shadowRoot, viewportWidth, viewportHeight);
      if (!surface) return false;
      detectedExternalSurface = surface;
      rememberExternalSurfaceMutationPath(surface);
      return true;
    };

    if (typeof hostDocument.elementsFromPoint === 'function') {
      try {
        const hits = hostDocument.elementsFromPoint(x, y);
        for (const hit of hits) {
          if (temporarilyDisabled.some(control => control === hit || control.contains(hit))) continue;
          return inspectHit(hit);
        }
        return false;
      } catch {
        // Incomplete host implementations use the exact-style-restoring fallback below.
      }
    }

    const previousPointerEvents = temporarilyDisabled.map(element => ({
      element,
      value: element.style.getPropertyValue('pointer-events'),
      priority: element.style.getPropertyPriority('pointer-events'),
    }));
    try {
      for (const element of temporarilyDisabled) {
        element.style.setProperty('pointer-events', 'none', 'important');
      }
      return inspectHit(hostDocument.elementFromPoint(x, y));
    } catch {
      return false;
    } finally {
      for (const previous of previousPointerEvents) {
        if (previous.value) {
          previous.element.style.setProperty('pointer-events', previous.value, previous.priority);
        } else {
          previous.element.style.removeProperty('pointer-events');
        }
      }
    }
  }

  function syncExternalSurfaceAttribute() {
    const body = hostDocument.body;
    if (!body) return false;
    const detected = hasExternalFullscreenSurfaceAtChatToolsButton();
    if (body.hasAttribute('data-tle-external-surface') !== detected) {
      body.toggleAttribute('data-tle-external-surface', detected);
    }
    ownsExternalSurfaceAttribute = detected;
    return detected;
  }

  function getBlockingSurfaceState() {
    syncExternalSurfaceAttribute();
    const body = hostDocument.body;
    const tleOverlay = body?.dataset?.tleOverlay === 'open';
    const tleV3Overlay = body?.dataset?.tleV3Overlay === 'open';
    const externalSurface = body?.hasAttribute('data-tle-external-surface') === true;
    const activeSurfaceOwner = getActiveSurfaceOwner();
    const nativeDrawer = hasOpenNativeDrawer();
    const modal = hasOpenModal();
    const reasons = [];
    // The navigation rail alone does not replace chat. Native drawers and
    // actual modal/fullscreen surfaces do; the chat-only ellipsis must yield.
    if (externalSurface) reasons.push('external-surface');
    if (modal) reasons.push('modal');
    if (nativeDrawer) reasons.push('native-drawer');
    if (activeSurfaceOwner) reasons.push('surface-owner:' + activeSurfaceOwner);
    return Object.freeze({
      blocking: reasons.length > 0,
      reason: reasons[0] || '',
      reasons: Object.freeze(reasons),
      activeSurfaceOwner: activeSurfaceOwner || null,
      externalSurface,
      nativeDrawer,
      modal,
      tleOverlay,
      tleV3Overlay,
    });
  }

  function isBlockingSurface() {
    return getBlockingSurfaceState().blocking;
  }
  function isVisibleOverlay(element) {
    if (!element?.isConnected || element.hidden) return false;
    let style = null;
    try { style = hostWindow.getComputedStyle(element); } catch {}
    return !style || (style.display !== 'none' && style.visibility !== 'hidden' && style.contentVisibility !== 'hidden');
  }
  function hasOpenNativeDrawer() {
    for (const element of hostDocument.querySelectorAll(NATIVE_DRAWER_SELECTOR)) {
      if (!element.closest?.('#' + PANEL_ID) && isVisibleOverlay(element)) return true;
    }
    return false;
  }
  function hasOpenModal() {
    for (const element of hostDocument.querySelectorAll(MODAL_SELECTOR)) {
      // The mobile debugger is a TLE-owned diagnostic surface, not an external app.
      if (element.closest?.('#' + PANEL_ID)
        || element.closest?.('#tle-mobile-debugger')
        || element.matches?.(NATIVE_DRAWER_SELECTOR)) continue;
      try { if (isActuallyVisible(element)) return true; } catch {}
    }
    return false;
  }
  function readChatShortcutDestination() {
    try { return hostWindow.localStorage.getItem(CHAT_SHORTCUT_DESTINATION_KEY) === 'welcome' ? 'welcome' : 'chat'; }
    catch { return 'chat'; }
  }
  let chatShortcutDestination = readChatShortcutDestination();
  function setChatShortcutDestination(value) {
    if (destroyed || signal.aborted) return false;
    chatShortcutDestination = value === 'welcome' ? 'welcome' : 'chat';
    try { hostWindow.localStorage.setItem(CHAT_SHORTCUT_DESTINATION_KEY, chatShortcutDestination); } catch {}
    return chatShortcutDestination;
  }
  function closePromptEditorSafely(element) {
    if (!element?.isConnected) return;
    const closeControl = element.querySelector(
      '.fa-xmark.interactable, .fa-times.interactable, [aria-label="关闭"], [title="关闭"], [aria-label="Close"], [title="Close"]'
    );
    closeControl?.click();
  }
  function closeNativeDrawers() {
    const openContents = [...hostDocument.querySelectorAll(
      '#top-settings-holder > .drawer > .drawer-content.openDrawer, #left-nav-panel.openDrawer, #right-nav-panel.openDrawer'
    )];
    for (const content of openContents) {
      const drawer = content.closest('.drawer');
      const toggle = drawer?.querySelector(':scope > .drawer-toggle .drawer-icon')
        || drawer?.querySelector(':scope > .drawer-toggle');
      if (toggle) toggle.click();
    }
  }
  function returnToChat() {
    if (destroyed || signal.aborted) return false;
    close(false);
    try { options.closeOwnedSurfaces?.(); } catch (error) { report(onError, error, { type: 'chat-shortcut-close-surfaces' }); }
    closeNativeDrawers();
    closePromptEditorSafely(hostDocument.getElementById('completion_prompt_manager_popup'));
    try {
      hostDocument.dispatchEvent(new hostWindow.KeyboardEvent('keydown', {
        key: 'Escape', code: 'Escape', bubbles: true, cancelable: true,
      }));
    } catch {}
    const finish = () => {
      if (destroyed || signal.aborted) return;
      try { options.closeNavigationOverlay?.(); } catch (error) { report(onError, error, { type: 'chat-shortcut-close-navigation' }); }
      if (chatShortcutDestination === 'welcome') {
        const snapshot = getSnapshot();
        if (!snapshot?.chatKey) {
          notify('warning', '当前没有可关闭的角色或群聊。');
        } else if (typeof hostAdapter?.executeSlashCommand === 'function') {
          Promise.resolve(hostAdapter.executeSlashCommand('/closechat', snapshot.chatKey, { signal }))
            .then(scheduleRefresh)
            .catch(error => notify('error', error?.message || '无法返回欢迎界面。'));
        } else {
          const candidates = [...hostDocument.querySelectorAll('#options [id="option_close_chat"]')];
          const target = candidates.find(element => !element.classList.contains('displayNone'))
            || candidates[candidates.length - 1];
          if (target) target.click();
          else notify('error', '当前酒馆没有可用的原生关闭聊天入口。');
        }
      }
      hostDocument.getElementById('send_textarea')?.blur();
      scheduleRefresh();
    };
    if (typeof hostWindow.requestAnimationFrame === 'function') hostWindow.requestAnimationFrame(finish);
    else hostWindow.setTimeout(finish, 16);
    return true;
  }

  function notify(type, message) {
    const text = String(message || '');
    const toastr = hostWindow.toastr;
    const toast = toastr?.[String(type || 'info')];
    if (typeof toast === 'function') {
      try { toast.call(toastr, text, 'TLE 会话侠'); return true; } catch {}
    }
    try { hostWindow.console?.[type === 'error' ? 'error' : 'info']?.('[TLE 会话侠] ' + text); } catch {}
    return false;
  }

  function setEnabled(next) {
    if (destroyed) return false;
    enabled = Boolean(next);
    writeStoredBoolean('tle.chatTools.enabled', enabled);
    if (!enabled) { closeSearch(); close(false); }
    refreshNow();
    return enabled;
  }
  function setQuickActionsEnabled(next) {
    if (destroyed) return false;
    quickActionsEnabled = Boolean(next);
    if (!quickActionsEnabled) closeSearch();
    writeStoredBoolean('tle.chatQuickActions.enabled', quickActionsEnabled);
    if (quickActions) quickActions.hidden = !quickActionsEnabled;
    return quickActionsEnabled;
  }
  function getNativeChatMenuActionElement(id) {
    const candidates = [...hostDocument.querySelectorAll('#options [id="' + id + '"]')];
    if (!candidates.length) return null;
    return candidates.find(element => !element.classList.contains('displayNone'))
      || (id === 'option_close_chat' ? candidates[candidates.length - 1] : candidates[0]);
  }
  function runChatQuickAction(actionId) {
    if (!enabled || !quickActionsEnabled) return;
    const snapshot = getSnapshot();
    if (!snapshot?.chatKey) {
      notify('error', '请先进入一个角色或群聊。');
      return;
    }
    if (actionId === 'search') {
      if (typeof options.getQuickUI !== 'function') {
        notify('error', '聊天搜索弹窗服务不可用。'); return;
      }
      closeSearch();
      close(false);
      try {
        searchSession = openCurrentChatSearch({
          hostWindow, hostDocument, hostAdapter, chatContextService,
          quickUIService: options.getQuickUI(), expectedChatKey: snapshot.chatKey,
          onClose: () => { searchSession = null; scheduleRefresh(); },
        });
      } catch (error) {
        notify('error', error?.message || '无法打开聊天搜索。');
      }
      return;
    }
    const nativeIds = { new: 'option_start_new_chat', close: 'option_close_chat', files: 'option_select_chat' };
    const nativeId = nativeIds[actionId];
    if (!nativeId) return;
    const target = getNativeChatMenuActionElement(nativeId);
    if (!target) {
      notify('error', '当前酒馆未找到对应的原生聊天操作入口。');
      return;
    }
    close(false);
    try { target.click(); scheduleRefresh(); }
    catch (error) { notify('error', error?.message || '无法调用酒馆原生聊天操作。'); }
  }

  function close(restoreFocus = false) {
    if (destroyed) return false;
    const wasOpen = !panel.hidden;
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', '打开会话侠');
    button.title = '打开会话侠';
    if (restoreFocus && button.isConnected && !button.hidden) {
      try { button.focus({ preventScroll: true }); } catch { try { button.focus(); } catch {} }
    }
    return wasOpen;
  }

  function open() {
    if (destroyed || signal.aborted || !enabled) return false;
    const snapshot = getSnapshot();
    if (!snapshot || isBlockingSurface()) return false;
    const page = getDefaultPage();
    if (!page) return false;
    activeChatKey = String(snapshot.chatKey || '');
    activePage = page;
    recent.onlyCurrent = false;
    if (recent.filterButton) {
      recent.filterButton.classList.remove('active');
      recent.filterButton.setAttribute('aria-pressed', 'false');
    }
    if (!pageUI?.setActive(page)) return false;
    panel.hidden = false;
    if (activePage === 'recent') void refreshRecentChats();
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-label', '关闭会话侠');
    button.title = '关闭会话侠';
    return true;
  }

  function toggle() {
    if (destroyed || signal.aborted || !enabled) return false;
    return panel.hidden ? open() : close(false);
  }

  function scheduleRefresh() {
    if (destroyed || signal.aborted || refreshFrame || refreshTimer) return;
    if (typeof hostWindow.requestAnimationFrame === 'function') {
      refreshFrame = hostWindow.requestAnimationFrame(() => {
        refreshFrame = 0;
        refreshNow();
      });
    } else {
      refreshTimer = hostWindow.setTimeout(() => {
        refreshTimer = 0;
        refreshNow();
      }, 16);
    }
  }

  function refreshNow() {
    if (destroyed || signal.aborted) return false;
    if (refreshFrame && typeof hostWindow.cancelAnimationFrame === 'function') {
      hostWindow.cancelAnimationFrame(refreshFrame);
      refreshFrame = 0;
    }
    if (refreshTimer) {
      hostWindow.clearTimeout(refreshTimer);
      refreshTimer = 0;
    }
    const snapshot = getSnapshot();
    const visiblePages = getVisiblePages();
    const blockingState = getBlockingSurfaceState();
    trackExternalSurface(detectedExternalSurface);
    const available = Boolean(snapshot && visiblePages.length);
    const hidden = !enabled || !available || blockingState.blocking;
    const visibilityReason = !enabled ? 'disabled'
      : !snapshot ? 'no-chat-context'
        : !visiblePages.length ? 'no-visible-pages'
          : blockingState.reason || '';
    lastVisibilityState = Object.freeze({
      visibilityReason: visibilityReason || 'visible',
      contextAvailable: Boolean(snapshot),
      visiblePageCount: visiblePages.length,
      blockingSurface: blockingState.blocking,
      blockingReasons: blockingState.reasons,
      activeSurfaceOwner: blockingState.activeSurfaceOwner,
      externalSurface: blockingState.externalSurface,
      nativeDrawer: blockingState.nativeDrawer,
      modal: blockingState.modal,
      tleOverlay: blockingState.tleOverlay,
      tleV3Overlay: blockingState.tleV3Overlay,
    });
    // Publish one shared blocking state for independent chat-corner shortcut
    // packages. Disabling Chat Tools alone is not a blocking surface.
    const body = hostDocument.body;
    if (body && body.hasAttribute('data-tle-chat-tools-blocked') !== blockingState.blocking) {
      body.toggleAttribute('data-tle-chat-tools-blocked', blockingState.blocking);
      ownsBlockingSurfaceAttribute = true;
    }
    const blockedValue = String(blockingState.blocking);
    if (button.dataset.tleChatToolsBlocked !== blockedValue) {
      button.dataset.tleChatToolsBlocked = blockedValue;
    }
    // The return-to-chat control is the only chat-corner control allowed on a
    // native Drawer. It yields to external apps and modal dialogs.
    const ownedDrawer = ['engine-hub', 'organizer'].includes(blockingState.activeSurfaceOwner);
    const showReturn = !blockingState.externalSurface && !blockingState.modal
      && (blockingState.nativeDrawer || ownedDrawer);
    if (returnButton.hidden === showReturn) returnButton.hidden = !showReturn;
    const availableValue = String(Boolean(snapshot));
    const enabledValue = String(enabled);
    const reasonValue = lastVisibilityState.visibilityReason;
    if (button.dataset.tleChatContextAvailable !== availableValue) {
      button.dataset.tleChatContextAvailable = availableValue;
    }
    if (button.dataset.tleChatToolsEnabled !== enabledValue) {
      button.dataset.tleChatToolsEnabled = enabledValue;
    }
    if (button.dataset.tleChatToolsVisibilityReason !== reasonValue) {
      button.dataset.tleChatToolsVisibilityReason = reasonValue;
    }
    if (button.hidden !== hidden) button.hidden = hidden;
    if (!panel.hidden && (!snapshot || blockingState.blocking
      || (activeChatKey && String(snapshot.chatKey || '') !== activeChatKey))) {
      close(false);
    }
    return !hidden;
  }

  function onButtonClick(event) {
    if (destroyed || signal.aborted) return;
    const beforeToggle = new hostWindow.CustomEvent(BEFORE_TOGGLE_EVENT, {
      bubbles: false,
      cancelable: true,
      detail: Object.freeze({
        event,
        toggle,
        close: () => close(false),
        notify,
      }),
    });
    button.dispatchEvent(beforeToggle);
    if (beforeToggle.defaultPrevented) {
      event.preventDefault();
      return;
    }
    toggle();
  }

  function onPanelClick(event) {
    const quickAction = event.target?.closest?.('[data-chat-quick-action]');
    if (quickAction) {
      event.preventDefault();
      event.stopPropagation();
      runChatQuickAction(quickAction.dataset.chatQuickAction);
      return;
    }
    if (event.target?.closest?.('[data-chat-tools-close]')) {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  }

  function onReturnButtonClick(event) {
    event.preventDefault();
    event.stopPropagation();
    returnToChat();
  }

  function onOutsidePointerDown(event) {
    if (panel.hidden) return;
    const target = event.target;
    if (target?.closest?.('#' + PANEL_ID + ', #' + BUTTON_ID + ', #' + RETURN_BUTTON_ID + ', #tle-mobile-debugger, #tle-debugger-restore')) return;
    close(false);
  }

  function onEscape(event) {
    if (event.key === 'Escape' && !panel.hidden) close(true);
  }

  function onProtectedDrawerPress(event) {
    const target = event.target;
    if (!target?.closest) return;
    if (target.closest('#' + RETURN_BUTTON_ID + ', #' + BUTTON_ID + ', #' + PANEL_ID + ', .tle-session-shortcuts-rail, [data-tle-session-shortcut]')) {
      event.stopPropagation();
    }
  }

  function onChatLifecycle(event) {
    if (['chat-changed', 'chat-loaded', 'chat-root-changed'].includes(event?.type)) {
      const chatKey = event?.chatKey || '';
      if (!chatKey || (activeChatKey && chatKey !== activeChatKey)) close(false);
    }
    scheduleRefresh();
  }

  button.addEventListener('click', onButtonClick, { signal });
  returnButton.addEventListener('click', onReturnButtonClick, { signal });
  panel.addEventListener('click', onPanelClick, { signal });
  recent.search?.addEventListener('input', filterRecentChatRows, { signal });
  recent.refreshButton?.addEventListener('click', () => void refreshRecentChats(), { signal });
  recent.filterButton?.addEventListener('click', () => {
    recent.onlyCurrent = !recent.onlyCurrent;
    recent.filterButton?.classList.toggle('active', recent.onlyCurrent);
    recent.filterButton?.setAttribute('aria-pressed', String(recent.onlyCurrent));
    filterRecentChatRows();
  }, { signal });
  recent.list?.addEventListener('click', event => {
    const row = event.target?.closest?.('[data-tle-recent-chat-item]');
    if (row && recent.list.contains(row)) void openRecentChatItem(row);
  }, { signal });
  hostDocument.addEventListener('pointerdown', onOutsidePointerDown, true);
  hostDocument.addEventListener('keydown', onEscape);
  hostDocument.addEventListener('touchstart', onProtectedDrawerPress, true);
  hostDocument.addEventListener('mousedown', onProtectedDrawerPress, true);
  hostDocument.addEventListener(SHORTCUTS_EVENT, scheduleRefresh);
  hostWindow.addEventListener('resize', scheduleRefresh);

  const observeOverlayChanges = records => {
    if (records.some(record => record.target === hostDocument.body && record.type === 'childList')) observeExternalRoots();
    const relevant = records.some(record => {
      const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
      if (!target) return false;
      if (target === hostDocument.body || externalRoots.has(target)) return true;
      if (target.matches?.(MODAL_SELECTOR) || target.closest?.(MODAL_SELECTOR)) return true;
      return Boolean(target.closest?.(
        '#top-settings-holder, #left-nav-panel, #right-nav-panel, #completion_prompt_manager_popup'
      ));
    });
    if (relevant) scheduleRefresh();
  };
  let externalObserver = null;
  let externalRoots = new Set();
  let hitShadowRoots = new WeakSet();
  let shellRoots = new WeakSet();
  let pendingShadowChecks = new Set();
  let pendingShadowTimer = 0;
  const isTransientHostNode = root => {
    if (!root || root.nodeType !== 1) return false;
    const id = String(root.id || '');
    if (/^(?:autoComplete|autocomplete|select2-|tippy-|ui-id-|toast-|extensionsMenu|qr--)/i.test(id)) return true;
    const cls = typeof root.className === 'string' ? root.className : '';
    return Boolean(cls && /(?:^|\s)(?:autoComplete\w*|autocomplete\w*|select2-(?:container|dropdown)|ui-(?:menu|autocomplete|tooltip|dialog)|tippy-box|toast-container|ctx-menu|extensions_menu)(?:\s|$)/i.test(cls));
  };
  function flushPendingShadowChecks() {
    pendingShadowTimer = 0;
    if (!externalObserver) {
      pendingShadowChecks.clear();
      return;
    }
    const batch = Array.from(pendingShadowChecks);
    pendingShadowChecks.clear();
    for (const root of batch) {
      if (!root?.isConnected || root.parentElement !== hostDocument.body || !root.shadowRoot) continue;
      if (hitShadowRoots.has(root.shadowRoot) || shellRoots.has(root.shadowRoot)) continue;
      let isFixed = root.style?.position === 'fixed';
      if (!isFixed) {
        try { isFixed = hostWindow.getComputedStyle(root).position === 'fixed'; } catch {}
      }
      if (isFixed) observeShadowShell(root.shadowRoot);
    }
  }
  function queueShadowCheck(root) {
    if (!root?.shadowRoot) return;
    pendingShadowChecks.add(root);
    if (pendingShadowTimer) return;
    pendingShadowTimer = hostWindow.setTimeout?.(flushPendingShadowChecks, 80) || 0;
  }
  const externalMutationOptions = {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ['class', 'style', 'hidden', 'inert', 'open', 'aria-hidden'],
  };
  function observeHitShadowRoot(root) {
    if (!externalObserver || hitShadowRoots.has(root)) return;
    externalObserver.observe(root, externalMutationOptions);
    hitShadowRoots.add(root);
  }
  // Watch only the immediate window controls of a fixed shadow host. Its
  // outer geometry may never change, even when the window closes.
  function observeShadowShell(root) {
    if (!root || hitShadowRoots.has(root)) return;
    shellRoots.add(root);
    externalObserver.observe(root, { childList: true });
    for (const child of root.children) {
      if (child.matches('style, script, link')) continue;
      externalObserver.observe(child, {
        attributes: true, attributeFilter: externalMutationOptions.attributeFilter,
      });
    }
  }
  function observeExternalRoots() {
    if (!externalObserver) return;
    const nextRoots = new Set();
    // Direct body-level app roots can toggle visibility without being inserted
    // again. Observe their own state, not the chat/message subtree.
    for (const root of hostDocument.body.children) {
      if (root.matches('#sheld, #chat, #form_sheld, #bg1, #top-bar, #top-settings-holder, style, script, link, [data-tle-runtime-root]') || isTleOwnedOverlayElement(root) || isTransientHostNode(root)) continue;
      nextRoots.add(root);
    }
    if (nextRoots.size === externalRoots.size && [...nextRoots].every(root => externalRoots.has(root))) return;
    externalObserver.disconnect();
    const previousShadowRoots = hitShadowRoots;
    hitShadowRoots = new WeakSet();
    shellRoots = new WeakSet();
    externalRoots = nextRoots;
    for (const root of externalRoots) {
      externalObserver.observe(root, externalMutationOptions);
      if (previousShadowRoots.has(root.shadowRoot)) observeHitShadowRoot(root.shadowRoot);
      else if (root.shadowRoot) {
        // Avoid synchronous getComputedStyle inside MutationObserver microtasks.
        if (root.style?.position === 'fixed') observeShadowShell(root.shadowRoot);
        else queueShadowCheck(root);
      }
    }
  }
  function isWithinExternalRoot(target) {
    if (!target) return false;
    if (hitShadowRoots.has(target.getRootNode?.())) return true;
    for (const root of externalRoots) {
      if (root === target || root.contains?.(target)) return true;
    }
    return false;
  }

  function scheduleExternalHitTest() {
    if (destroyed || signal.aborted || refreshFrame || refreshTimer || surfaceFrame || surfaceTimer) return;
    const run = () => {
      surfaceFrame = 0;
      surfaceTimer = 0;
      if (destroyed || signal.aborted || refreshFrame || refreshTimer) return;
      const previous = hostDocument.body?.hasAttribute('data-tle-external-surface') === true;
      const detected = hasExternalFullscreenSurfaceAtChatToolsButton();
      if (detected !== previous || detectedExternalSurface !== trackedSurface) refreshNow();
    };
    if (typeof hostWindow.requestAnimationFrame === 'function') surfaceFrame = hostWindow.requestAnimationFrame(run);
    else surfaceTimer = hostWindow.setTimeout(run, 16);
  }

  function observeExternalMutations(records) {
    // A direct window state change can occur inside a requestAnimationFrame.
    // Clear stale blocking in its mutation microtask, before this frame paints.
    // Refresh the full UI only if the covering element really changed.
    let shellChanged = false;
    for (const { target } of records) {
      if (target?.host) {
        observeShadowShell(target);
        shellChanged = true;
      } else if (target?.parentNode?.host) {
        shellChanged = true;
      }
    }
    if (shellChanged && trackedSurface && !destroyed && !signal.aborted) {
      hasExternalFullscreenSurfaceAtChatToolsButton();
      if (trackedSurface !== detectedExternalSurface) {
        refreshNow();
        return;
      }
    }
    let relevant = shellChanged;
    let needsSurfaceHitTest = false;
    for (const record of records) {
      const target = record.target?.nodeType === 1
        ? record.target
        : record.target?.host || record.target?.parentElement;
      if (!target) continue;

      if (record.type === 'attributes') {
        if (externalRoots.has(target)
          || activeExternalSurfaceMutationTargets.has(target)
          || target.matches?.(MODAL_SELECTOR)
          || target.closest?.(MODAL_SELECTOR)) {
          relevant = true;
          break;
        }
        // A nested child may become a fullscreen surface when its own class,
        // style or visibility state changes. Hit-test only the chat-corner
        // point once per mutation batch; do not scan the page or chat subtree.
        if (isWithinExternalRoot(target)) needsSurfaceHitTest = true;
        continue;
      }

      let hasElementChildMutation = false;
      for (const list of [record.addedNodes, record.removedNodes]) {
        if (!list) continue;
        for (let index = 0; index < list.length; index++) {
          const node = list[index];
          if (node?.nodeType !== 1) continue;
          hasElementChildMutation = true;
          if (node.matches?.(MODAL_SELECTOR) || node.querySelector?.(MODAL_SELECTOR)) {
            relevant = true;
            break;
          }
        }
        if (relevant) break;
      }
      if (relevant) break;
      if (!hasElementChildMutation) continue;
      if (activeExternalSurfaceMutationTargets.has(target)) {
        relevant = true;
        break;
      }
      if (isWithinExternalRoot(target)) needsSurfaceHitTest = true;
    }

    if (!relevant && needsSurfaceHitTest) {
      // Loading a chat can mutate several external UI roots before the native
      // transaction completes. Never read clientWidth / computed style /
      // elementsFromPoint from those mutation microtasks. The regular frame
      // refresh already performs this hit test once with the final layout.
      // For ordinary nested activity, perform only the bounded hit test.
      scheduleExternalHitTest();
    }
    if (relevant) scheduleRefresh();
  }

  // Web Animations and compositor-only exits need not emit a DOM mutation or
  // transitionend. Watch just the surface that actually won the corner hit.
  // An observer notification never clears either flag directly: a second
  // fullscreen app may already have replaced the first.
  let trackedSurface = null;
  let intersectionObserver = null;
  let sizeObserver = null;
  let exitTimer = 0;
  function trackExternalSurface(surface) {
    if (trackedSurface === surface) return;
    intersectionObserver?.disconnect();
    sizeObserver?.disconnect();
    if (exitTimer) hostWindow.clearTimeout(exitTimer);
    exitTimer = 0;
    trackedSurface = surface;
    if (!surface) return;
    if (typeof hostWindow.IntersectionObserver === 'function') {
      intersectionObserver ??= new hostWindow.IntersectionObserver(recheckExternalSurface, {
        threshold: [0, 0.9, 1],
      });
      intersectionObserver.observe(surface);
    }
    if (typeof hostWindow.ResizeObserver === 'function') {
      sizeObserver ??= new hostWindow.ResizeObserver(recheckExternalSurface);
      sizeObserver.observe(surface);
    }
  }

  function recheckExternalSurface() {
    if (!trackedSurface || destroyed || signal.aborted) return;
    // Don't refresh chat context or scan dialogs while the same app still covers us.
    hasExternalFullscreenSurfaceAtChatToolsButton();
    if (detectedExternalSurface !== trackedSurface) scheduleRefresh();
  }

  // A tap can make a still-mounted layer stop receiving pointer events after
  // the handler returns. One trailing check covers delayed hit-test changes.
  function onExternalInteraction() {
    if (!trackedSurface) return;
    // The app handler runs after this capture listener. Check immediately
    // after dispatch as well as keeping the delayed fallback for animations.
    hostWindow.queueMicrotask?.(recheckExternalSurface);
    if (exitTimer) hostWindow.clearTimeout(exitTimer);
    exitTimer = hostWindow.setTimeout(() => {
      exitTimer = 0;
      recheckExternalSurface();
    }, 450);
  }
  for (const type of ['pointerup', 'click', 'keyup', 'pointercancel']) {
    hostWindow.addEventListener(type, onExternalInteraction, { capture: true, passive: true, signal });
  }
  for (const type of ['fullscreenchange', 'webkitfullscreenchange', 'visibilitychange']) {
    hostDocument.addEventListener(type, scheduleRefresh, { signal });
  }
  hostWindow.addEventListener('pageshow', scheduleRefresh, { signal });

  // CSS motion can finish after the mutation refresh, without a new mutation.
  // Restrict rechecks to the active external gate and observed app paths.
  function onExternalSurfaceMotionEnd(event) {
    if (!hostDocument.body?.hasAttribute('data-tle-external-surface')) return;
    const target = event.target;
    if (activeExternalSurfaceMutationTargets.has(target) || isWithinExternalRoot(target)) {
      scheduleRefresh();
    }
  }

  const externalMotionEvents = ['transitionend', 'transitioncancel', 'animationend', 'animationcancel'];
  for (const type of externalMotionEvents) {
    hostDocument.addEventListener(type, onExternalSurfaceMotionEnd, true);
  }

  if (typeof hostWindow.MutationObserver === 'function' && hostDocument.body) {
    overlayObserver = new hostWindow.MutationObserver(observeOverlayChanges);
    overlayObserver.observe(hostDocument.body, {
      childList: true,
      attributes: true,
      // External companions may signal minimize/close by toggling body-level
      // state while keeping their fullscreen root mounted.
      attributeFilter: [
        'class', 'style', 'hidden', 'inert', 'aria-hidden',
        'data-tle-v3-overlay', 'data-tle-overlay', 'data-tle-external-surface',
      ],
    });
    externalObserver = new hostWindow.MutationObserver(observeExternalMutations);
    observeExternalRoots();
    const nativeHolder = hostDocument.getElementById('top-settings-holder');
    if (nativeHolder) overlayObserver.observe(nativeHolder, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
    });
    for (const id of ['left-nav-panel', 'right-nav-panel', 'completion_prompt_manager_popup']) {
      const element = hostDocument.getElementById(id);
      if (element) overlayObserver.observe(element, {
        attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'open'],
      });
    }
  }
  if (surfaceRoot && typeof hostWindow.MutationObserver === 'function') {
    surfaceObserver = new hostWindow.MutationObserver(scheduleRefresh);
    surfaceObserver.observe(surfaceRoot, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  }

  mountTarget.append(style, returnButton, button, panel);
  const unregisterRecentPage = sessionPages.register({
    id: 'recent',
    label: '最近聊天',
    order: 20,
    onActivate() { void refreshRecentChats(); },
  });
  pageUI = sessionPages.mountUI(panel, {
    getActivePage: () => activePage,
    onFallback: id => { activePage = id; },
    onSelect: id => { activePage = id; },
  });
  unsubscribePages = sessionPages.subscribe(scheduleRefresh);
  unsubscribeChat = chatContext.subscribeLifecycle(onChatLifecycle);
  scheduleRefresh();

  function destroy() {
    if (destroyed) return false;
    closeSearch();
    destroyed = true;
    close(false);
    if (refreshFrame && typeof hostWindow.cancelAnimationFrame === 'function') {
      hostWindow.cancelAnimationFrame(refreshFrame);
    }
    if (refreshTimer) hostWindow.clearTimeout(refreshTimer);
    refreshFrame = 0;
    refreshTimer = 0;
    try { controller.abort(); } catch {}
    try { unsubscribePages?.(); } catch {}
    try { unsubscribeChat?.(); } catch {}
    try { chatContext.destroy?.(); } catch {}
    unsubscribePages = null;
    unsubscribeChat = null;
    try { pageUI?.destroy(); } catch (error) { report(onError, error, { type: 'chat-tools-ui-destroy' }); }
    pageUI = null;
    recent.requestId++;
    try { unregisterRecentPage?.(); } catch {}
    hostDocument.removeEventListener('pointerdown', onOutsidePointerDown, true);
    hostDocument.removeEventListener('keydown', onEscape);
    overlayObserver?.disconnect();
    overlayObserver = null;
    trackExternalSurface(null);
    detectedExternalSurface = null;
    externalObserver?.disconnect();
    externalObserver = null;
    if (pendingShadowTimer) hostWindow.clearTimeout?.(pendingShadowTimer);
    pendingShadowTimer = 0;
    pendingShadowChecks.clear();
    if (surfaceFrame) hostWindow.cancelAnimationFrame?.(surfaceFrame);
    if (surfaceTimer) hostWindow.clearTimeout(surfaceTimer);
    surfaceFrame = 0;
    surfaceTimer = 0;
    externalRoots.clear();
    if (ownsExternalSurfaceAttribute) {
      hostDocument.body?.removeAttribute('data-tle-external-surface');
    }
    ownsExternalSurfaceAttribute = false;
    if (ownsBlockingSurfaceAttribute) {
      hostDocument.body?.removeAttribute('data-tle-chat-tools-blocked');
    }
    ownsBlockingSurfaceAttribute = false;
    surfaceObserver?.disconnect();
    surfaceObserver = null;
    hostDocument.removeEventListener('touchstart', onProtectedDrawerPress, true);
    hostDocument.removeEventListener('mousedown', onProtectedDrawerPress, true);
    hostDocument.removeEventListener(SHORTCUTS_EVENT, scheduleRefresh);
    hostWindow.removeEventListener('resize', scheduleRefresh);
    for (const type of externalMotionEvents) {
      hostDocument.removeEventListener(type, onExternalSurfaceMotionEnd, true);
    }
    returnButton.remove();
    button.remove();
    panel.remove();
    style.remove();
    return true;
  }

  return Object.freeze({
    button,
    returnButton,
    panel,
    open,
    close,
    toggle,
    setEnabled,
    setQuickActionsEnabled,
    setChatShortcutDestination,
    setDefaultPage,
    refresh: refreshNow,
    destroy,
    getStatus() {
      return Object.freeze({
        destroyed,
        enabled,
        quickActionsEnabled,
        open: !panel.hidden,
        visible: !button.hidden,
        chatShortcutVisible: !returnButton.hidden,
        chatShortcutDestination,
        defaultPage: getStoredDefaultPage(),
        resolvedDefaultPage: getDefaultPage(),
        pages: Object.freeze(getRegisteredPages()),
        activePage: activePage || null,
        chatKey: activeChatKey || null,
        ...lastVisibilityState,
      });
    },
  });
}
