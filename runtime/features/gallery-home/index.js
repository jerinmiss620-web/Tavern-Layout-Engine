function createTLEGalleryHome(window, document, hostBridge) {
    'use strict';

    // TLE_GALLERY_DRAWER_VISIBILITY_FIX
    function getCharacterManagementDrawer() {
        const rightPanel = document.getElementById('right-nav-panel');
        const drawer = rightPanel?.closest?.('.drawer');
        const toggle = drawer?.querySelector?.(':scope > .drawer-toggle');
        const panel = drawer?.querySelector?.(':scope > .drawer-content') || rightPanel;
        return { rightPanel, drawer, toggle, panel };
    }

    function isElementVisible(element) {
        if (!element) return false;
        const style = window.getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const width = Number(rect.width ?? (rect.right - rect.left));
        const height = Number(rect.height ?? (rect.bottom - rect.top));
        const viewportWidth = Number(window.innerWidth || 0);
        const viewportHeight = Number(window.innerHeight || 0);
        return style.display !== 'none'
            && style.visibility !== 'hidden'
            && style.opacity !== '0'
            && width > 0
            && height > 0
            && (!viewportWidth || (rect.right > 0 && rect.left < viewportWidth))
            && (!viewportHeight || (rect.bottom > 0 && rect.top < viewportHeight));
    }

    function isCharacterManagementDrawerOpen() {
        const { panel } = getCharacterManagementDrawer();
        return Boolean(panel?.classList?.contains('openDrawer') && isElementVisible(panel));
    }

    function isCharacterManagementDrawerVisible() {
        const { rightPanel } = getCharacterManagementDrawer();
        return isCharacterManagementDrawerOpen() && isElementVisible(rightPanel);
    }

    async function openCharacterManagementDrawer(waitForNativeCondition) {
        const { toggle, panel } = getCharacterManagementDrawer();
        if (!panel || !toggle || typeof toggle.click !== 'function') {
            throw new Error('未找到酒馆原生角色管理抽屉及其开关按钮。');
        }
        // The caller conceals #right-nav-panel. Verify the outer drawer instead,
        // so the default character-management list never flashes onscreen.
        if (!panel.classList.contains('openDrawer')) toggle.click();
        const opened = await waitForNativeCondition(isCharacterManagementDrawerOpen, 5000);
        if (!opened) throw new Error('酒馆原生角色管理抽屉未能展开。');
    }

    async function selectCharacterForEditor(getContext, targetIndex, expectedAvatar, waitForNativeCondition) {
        let context = getContext();
        if (!context || !Array.isArray(context.characters)
            || typeof context.selectCharacterById !== 'function') {
            throw new Error('当前环境未提供酒馆原生角色选择 API。');
        }
        targetIndex = context.characters.findIndex(character => character?.avatar === expectedAvatar);
        if (targetIndex < 0) throw new Error('角色列表中已找不到目标角色。');

        const { rightPanel } = getCharacterManagementDrawer();
        if (!rightPanel?.style) throw new Error('未找到酒馆原生角色编辑面板。');
        const previousVisibility = rightPanel.style.visibility;
        let restored = false;
        const restorePanelVisibility = () => {
            if (restored) return;
            rightPanel.style.visibility = previousVisibility;
            restored = true;
        };

        // Keep the outer drawer as a transition cover, but hide its default
        // management screen. The native handler fills the target editor first.
        rightPanel.style.visibility = 'hidden';

        try {
            await openCharacterManagementDrawer(waitForNativeCondition);
            context = getContext();
            const currentIndex = context?.characterId ?? context?.this_chid;
            if (!context || !Array.isArray(context.characters)
                || typeof context.selectCharacterById !== 'function') {
                throw new Error('角色切换期间，酒馆原生角色上下文不可用。');
            }
            if (context.groupId != null || String(currentIndex) !== String(targetIndex)) {
                await context.selectCharacterById(targetIndex);
            }

            const selectionReady = await waitForNativeCondition(() => {
                const active = getContext();
                const activeIndex = active?.characterId ?? active?.this_chid;
                const activeCharacter = Array.isArray(active?.characters) && activeIndex != null
                    ? active.characters[Number(activeIndex)]
                    : null;
                return Boolean(active && activeCharacter?.avatar === expectedAvatar
                    && String(activeIndex) === String(targetIndex) && active?.groupId == null);
            }, 5000);
            if (!selectionReady) throw new Error('酒馆未能将目标角色切换为当前角色；已阻止打开错误的编辑对象。');

            context = getContext();
            const resolvedIndex = Array.isArray(context?.characters)
                ? context.characters.findIndex(character => character?.avatar === expectedAvatar) : -1;
            const activeIndex = context?.characterId ?? context?.this_chid;
            const activeCharacter = Array.isArray(context?.characters) && activeIndex != null
                ? context.characters[Number(activeIndex)] : null;
            if (!context || resolvedIndex < 0 || String(activeIndex) !== String(resolvedIndex)
                || activeCharacter?.avatar !== expectedAvatar || context.groupId != null) {
                throw new Error('目标角色状态在打开编辑器前发生变化。');
            }

            const expectedName = String(activeCharacter?.name || activeCharacter?.data?.name || '').trim();
            const editorFormReady = () => {
                const active = getContext();
                const index = active?.characterId ?? active?.this_chid;
                const character = Array.isArray(active?.characters) && index != null
                    ? active.characters[Number(index)] : null;
                const editPanel = document.getElementById('rm_ch_create_block');
                const nameField = document.getElementById('character_name_pole');
                return Boolean(character?.avatar === expectedAvatar
                    && String(index) === String(resolvedIndex) && active?.groupId == null
                    && isCharacterManagementDrawerOpen()
                    && rightPanel.dataset.menuType === 'character_edit'
                    && editPanel && window.getComputedStyle(editPanel).display !== 'none'
                    && editPanel.getBoundingClientRect().width > 0
                    && editPanel.getBoundingClientRect().height > 0
                    && nameField
                    && (!expectedName || String(nameField.value || '').trim() === expectedName));
            };

            const revealCompletedEditor = async () => {
                if (!await waitForNativeCondition(editorFormReady, 4000)) return false;
                restorePanelVisibility();
                return await waitForNativeCondition(() => {
                    const editPanel = document.getElementById('rm_ch_create_block');
                    return Boolean(editorFormReady() && isCharacterManagementDrawerVisible()
                        && editPanel && window.getComputedStyle(editPanel).visibility !== 'hidden');
                }, 4000);
            };

            const nativeHeader = document.getElementById('rm_button_selected_ch');
            if (nativeHeader && typeof nativeHeader.click === 'function') {
                nativeHeader.click();
                if (await revealCompletedEditor()) return resolvedIndex;
            }
            const fallbackContext = getContext();
            if (fallbackContext && typeof fallbackContext.selectCharacterById === 'function') {
                await fallbackContext.selectCharacterById(resolvedIndex, { switchMenu: true });
                if (await revealCompletedEditor()) return resolvedIndex;
            }
            throw new Error('已选中目标角色，但原生角色编辑表单未能在隐藏状态下就绪。');
        } finally {
            restorePanelVisibility();
        }
    }
    const GLOBAL_NAME = 'FreesiaGalleryHome';
    const VERSION = '1.1.22';
    const STYLE_ID = 'freesia-gallery-home-style';
    const ACTIVE_CLASS = 'freesia-gallery-active';
    const NATIVE_CLASS = 'freesia-gallery-native';
    const PAGE_CLASSES = ['freesia-gallery-page-gallery', 'freesia-gallery-page-detail', 'freesia-gallery-page-files'];
    const GRID_CLASS = 'freesia-gallery-grid';
    const API_RECENT = '/api/chats/recent';
    const API_CHARACTER_CHATS = '/api/characters/chats';
    const API_CHAT_SEARCH = '/api/chats/search';
    const DEFAULT_MAX_DISPLAYED = 15;
    const DEFAULT_COLLAPSED_DISPLAYED = 3;
    const GALLERY_SETTINGS_KEY = 'freesiaGallerySettings';
    const DETAIL_PINNED_CHATS_KEY = 'freesiaGalleryDetailPinnedChats';
    const DEFAULT_GALLERY_COLUMNS = 4;
    const DEFAULT_GALLERY_ROWS = 3;
    const DEFAULT_DISPLAY_MODE = 'chatted';
    const MAX_GALLERY_ROWS = 15;
    const MAX_GALLERY_RECENT_CHATS = 1000;

     const state = {
        started: false,
        enabled: true,
        panel: null,
        welcomeRecent: null,
        nativeList: null,
        grid: null,
        paginationRoot: null,
        columnsSelect: null,
        rowsSelect: null,
        displayModeSelect: null,
        settingsPopupObserver: null,
        settingsPopupDialog: null,
        settingsPopupClickHandler: null,
        greetingsDialogs: new Set(),
        greetingsDialogSequence: 0,
        detailRoot: null,
        filesRoot: null,
        title: null,
        titleGroup: null,
        nativeTitle: null,
        originalTitle: null,
        backButton: null,
        viewToggle: null,
        viewToggleIcon: null,
        summary: null,
        observer: null,
        waitObserver: null,
        observedChatRoot: null,
        pendingPanel: null,
        countObserver: null,
        refreshTimer: null,
        requestController: null,
        refreshPromise: null,
        refreshQueued: false,
        abortRetryCount: 0,
        generation: 0,
        eventCleanups: [],
        page: 'gallery',
        galleryPage: 0,
        galleryGroups: [],
        galleryBaseOrder: new Map(),
        layoutSettings: { columns: DEFAULT_GALLERY_COLUMNS, rows: DEFAULT_GALLERY_ROWS, displayMode: DEFAULT_DISPLAY_MODE },
        selectedAvatar: '',
        detailCharacter: null,
        detailChats: [],
        fileSearch: '',
        countCache: new Map(),
        countRequests: new Map(),
        resizeHandler: null,
        settings: { maxDisplayed: DEFAULT_MAX_DISPLAYED, collapsedDisplayed: DEFAULT_COLLAPSED_DISPLAYED },
        source: 'none',
        lastError: null,
        lastRenderError: null,
    };

    const CSS = [
        "#chat .welcomePanel." + ACTIVE_CLASS + " { --freesia-gallery-avatar-radius: 12px; --freesia-gallery-description-margin: 0; --freesia-gallery-description-padding: 8px 10px; --freesia-gallery-description-size: inherit; --freesia-gallery-description-line: 1.4; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeRecent > .recentChatList:not(." + GRID_CLASS + ") { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " ." + GRID_CLASS + " { display: grid; grid-template-columns: repeat(var(--freesia-gallery-columns, 4), minmax(0, 1fr)); grid-auto-rows: auto; align-items: start; align-content: start; justify-content: stretch; gap: clamp(5px, 0.7vw, 8px); width: 100%; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card { position: relative; display: block; width: 100%; min-width: 0; height: auto; min-height: 0; aspect-ratio: 2 / 3; align-self: start; margin: 0; padding: 0; box-sizing: border-box; --freesia-gallery-card-radius: var(--freesia-gallery-avatar-radius, 12px); border: 0 !important; border-image: none !important; border-image-source: none !important; border-radius: var(--freesia-gallery-card-radius) !important; box-shadow: none !important; filter: none !important; outline: 0 !important; background: transparent !important; overflow: hidden; cursor: default; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-render-error { display: flex !important; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 10px; border: 1px dashed var(--SmartThemeBorderColor, currentColor) !important; background: var(--SmartThemeBlurTintColor, transparent) !important; color: var(--SmartThemeBodyColor, inherit) !important; text-align: center; overflow-wrap: anywhere; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-render-error-name { max-width: 100%; font-weight: 600; overflow-wrap: anywhere; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-render-error-note { opacity: 0.72; font-size: 0.78em; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity { position: absolute; inset: 0; display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; border: 0 !important; border-image: none !important; border-image-source: none !important; border-radius: inherit !important; box-shadow: none !important; filter: none !important; outline: 0 !important; background: transparent !important; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity > .freesia-gallery-avatar-frame { position: absolute; inset: 0; display: block; width: 100% !important; height: 100% !important; min-width: 0 !important; max-width: none !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; padding: 0 !important; overflow: hidden; box-sizing: border-box; border: 0 !important; border-image: none !important; border-image-source: none !important; border-radius: inherit !important; box-shadow: none !important; filter: none !important; outline: 0 !important; background: transparent !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity > .freesia-gallery-avatar-frame > img { display: block; position: absolute; inset: 0; width: 100% !important; height: 100% !important; min-width: 0 !important; max-width: none !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; padding: 0 !important; box-sizing: border-box; border: 0 !important; border-image: none !important; border-image-source: none !important; border-radius: inherit !important; box-shadow: none !important; filter: none !important; outline: 0 !important; background: transparent !important; object-fit: cover !important; object-position: center !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity > .freesia-gallery-avatar-frame::before, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity > .freesia-gallery-avatar-frame::after { content: none !important; display: none !important; border: 0 !important; border-image: none !important; box-shadow: none !important; filter: none !important; background: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay { position: absolute; inset: auto 0 0; z-index: 2; display: flex; flex-direction: column; align-items: stretch; justify-content: flex-end; gap: 2px; width: auto; min-width: 0; min-height: 48%; height: auto; max-height: 60%; padding: 30px 5px 5px; box-sizing: border-box; overflow: hidden; border-bottom-left-radius: var(--freesia-gallery-card-radius); border-bottom-right-radius: var(--freesia-gallery-card-radius); --freesia-gallery-overlay-color: #fff; color: var(--freesia-gallery-overlay-color, #fff); background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.035) 14%, rgba(0, 0, 0, 0.12) 30%, rgba(0, 0, 0, 0.32) 46%, rgba(0, 0, 0, 0.56) 64%, rgba(0, 0, 0, 0.78) 82%, rgba(0, 0, 0, 0.92) 100%); pointer-events: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0; cursor: pointer; outline-offset: 3px; pointer-events: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-heading .chatName { display: block; flex: 1 1 auto; width: auto; min-width: 0; margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-heading .characterName { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; text-align: left !important; font-size: 0.94em; font-weight: 600; line-height: 1.25; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-count { display: block; flex: 0 0 auto; max-width: 42%; margin: 0; padding: 0; overflow: hidden; color: inherit; background: none; white-space: nowrap; text-overflow: ellipsis; font-size: clamp(10px,0.72em,12px); font-weight: 500; line-height: 1.3; pointer-events: auto; -webkit-user-select: text; user-select: text; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-date-row { display: flex; flex: 0 0 auto; align-items: center; justify-content: flex-start; gap: 0; width: 100%; min-width: 0; pointer-events: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-date-row .chatDate { display: block; flex: 1 1 auto; width: auto; min-width: 0; margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; text-align: left !important; font-size: 0.78em; line-height: 1.25; color: var(--freesia-gallery-overlay-color, #fff) !important; opacity: 0.92; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions { display: flex; flex: 0 0 auto; align-items: center; justify-content: flex-end; gap: 2px; margin-inline-start: 0; pointer-events: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button { display: inline-flex !important; flex: 0 0 24px; align-items: center; justify-content: center; width: 24px !important; min-width: 24px !important; max-width: 24px !important; height: 24px !important; min-height: 24px !important; max-height: 24px !important; margin: 0 !important; padding: 0 !important; box-sizing: border-box; font-size: 0.9em; line-height: 1; background: transparent !important; background-image: none !important; border: 0 !important; border-image: none !important; box-shadow: none !important; color: var(--freesia-gallery-overlay-color, #fff) !important; opacity: 0.92; transition: opacity 0.15s ease; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button > i, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button > svg { color: inherit !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button:hover, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button:focus-visible { opacity: 1; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions .freesia-gallery-character-pin.active { color: var(--freesia-gallery-overlay-color, #fff) !important; opacity: 1; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatMessageContainer { display: flex; flex: 0 0 auto; align-items: flex-start; justify-content: flex-start; width: 100%; min-width: 0; min-height: 0; max-height: 2.7em; margin: 0; overflow: hidden; pointer-events: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatMessageContainer > .chatMessage { display: -webkit-box !important; flex: 0 0 auto; width: 100%; min-width: 0; min-height: 0; max-height: 2.7em; margin: 0 !important; padding: 0; overflow: hidden; white-space: normal; overflow-wrap: anywhere; text-align: left !important; -webkit-box-orient: vertical; -webkit-box-pack: start; -webkit-line-clamp: 2; line-clamp: 2; line-height: 1.35em; font-size: 0.78em; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats { display: flex !important; flex: 0 0 auto; flex-direction: row; align-items: end !important; justify-content: flex-end !important; align-self: stretch !important; width: 100% !important; min-width: 0; min-height: 0.85em; margin: 0 !important; padding: 0 2px; box-sizing: border-box; overflow: visible; white-space: nowrap; text-align: right !important; font-size: 0.85em; gap: 6px; color: var(--freesia-gallery-overlay-color, #fff) !important; pointer-events: auto; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats * { color: inherit !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats .counterBlock { display: flex !important; flex: 0 0 auto; align-items: center !important; justify-content: flex-end !important; gap: 3px; margin: 0 !important; text-align: right !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats .fileSize { display: inline-block; flex: 0 0 auto; margin: 0 !important; text-align: right !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-summary { display: inline-block; margin-inline-end: var(--freesia-gallery-summary-gap, 8px); font-size: 0.78em; opacity: 0.7; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader > .freesia-gallery-back { order: 1; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader > .freesia-gallery-summary { order: 2; flex: 0 0 auto; white-space: nowrap; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader > .welcomeShortcuts { order: 3; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader { display: flex; align-items: center; justify-content: space-between; flex-wrap: var(--freesia-gallery-header-wrap, wrap); gap: var(--freesia-gallery-header-gap, 8px 12px); width: 100%; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader .welcomeShortcuts { display: flex; flex: 0 1 auto; align-items: center; justify-content: flex-end; margin-inline-start: auto; max-width: 100%; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-back { flex: 0 0 auto; margin-inline-end: 6px; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-view-toggle { cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " [hidden] { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-pagination { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px; margin-block: 10px; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-title-group { display: flex; flex: 1 1 auto; flex-direction: column; align-items: flex-start; justify-content: center; flex-wrap: nowrap; gap: 2px; min-width: 0; max-width: 100%; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-title-group > .welcomeHeaderVersionDisplay { display: block !important; flex: 0 1 auto; width: auto; max-width: 100%; margin: 0; font-size: 0.68em; font-weight: 400; line-height: 1.2; opacity: 0.62; white-space: normal; overflow-wrap: anywhere; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-title { display: inline; font-size: calc(var(--mainFontSize) * 1.3); font-weight: 600; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeaderLogo, #chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeaderVersionDisplay { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .recentChatsTitle { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeaderTitle { display: flex; align-items: center; justify-content: space-between; flex-wrap: nowrap; gap: 8px; width: 100%; min-width: 0; box-sizing: border-box; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeaderTitle > .mes_button { flex: 0 0 auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " ." + GRID_CLASS + ", #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-detail, #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-files, #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-pagination { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .welcomeRecent > .recentChatList:not(." + GRID_CLASS + ") { display: flex !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-summary, #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-back, #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-title-group { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .welcomeHeaderLogo { display: block !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .welcomeHeaderVersionDisplay { display: block !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .recentChatsTitle { display: block !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-gallery .freesia-gallery-detail, #chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-gallery .freesia-gallery-files { display: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-detail ." + GRID_CLASS + ", #chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-files ." + GRID_CLASS + " { display: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-detail .freesia-gallery-files, #chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-files .freesia-gallery-detail { display: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-detail .freesia-gallery-detail, #chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-files .freesia-gallery-files { display: block; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-hero { display: grid; grid-template-columns: var(--freesia-gallery-detail-columns, minmax(180px, 262px) minmax(0, 1fr)); gap: var(--freesia-gallery-detail-gap, 24px); align-items: stretch; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-avatar { display: block; align-self: start; grid-column: 1; grid-row: 1; width: 100% !important; height: auto !important; aspect-ratio: 2 / 3 !important; min-width: 0 !important; min-height: 0 !important; max-width: none !important; max-height: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; outline: 0 !important; box-sizing: border-box !important; overflow: hidden; position: relative; border-radius: var(--freesia-gallery-avatar-radius, 12px) !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-avatar > img { display: block; position: absolute; inset: 0; width: 100% !important; height: 100% !important; min-width: 0 !important; max-width: none !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; object-fit: cover !important; border-radius: inherit !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-main { display: flex; flex-direction: column; align-self: stretch; width: 100%; height: auto; min-width: 0; min-height: 0; gap: var(--freesia-gallery-detail-main-gap, 8px); box-sizing: border-box; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description-wrap { position: relative; display: flex; flex: 1 1 0; width: 100%; min-width: 0; min-height: 0; overflow: hidden; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description { display: block; flex: 1 1 auto; width: 100%; min-width: 0; min-height: 0 !important; height: 100% !important; max-height: none !important; margin: var(--freesia-gallery-description-margin, initial); padding: var(--freesia-gallery-description-padding, initial); padding-inline-end: 34px; box-sizing: border-box; font-size: var(--freesia-gallery-description-size, inherit); line-height: var(--freesia-gallery-description-line, normal); overflow: auto; resize: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description-edit { position: absolute; top: 5px; right: 6px; z-index: 2; display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; min-width: 22px; min-height: 22px; margin: 0; padding: 2px; border: 0; border-radius: 4px; background: transparent; box-shadow: none; color: inherit; opacity: 0.72; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description-edit:hover { opacity: 1; color: var(--SmartThemeQuoteColor, currentColor); }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-meta { display: flex; flex: 0 0 auto; align-items: center; flex-wrap: wrap; gap: 6px 10px; width: 100%; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-meta-status { display: inline-flex; flex: 0 1 auto; align-items: center; min-width: 0; color: inherit; font-size: 0.82em; line-height: 1.3; opacity: 0.78; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-favorite { flex: 0 0 auto; font-size: 0.62em; line-height: 1; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-attribution { overflow-wrap: anywhere; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-greetings-button { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; margin-inline-start: auto; font-size: 1em; white-space: nowrap; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-greetings-button:disabled { opacity: 0.5; cursor: not-allowed; }",
        "dialog.popup.freesia-gallery-greetings-popup { width: min(820px, calc(100vw - 28px)); min-width: 0; max-width: calc(100vw - 28px); max-height: min(88vh, 820px); max-height: min(88dvh, 820px); text-align: start; }",
        "dialog.popup.freesia-gallery-greetings-popup .popup-body { display: flex; flex-direction: column; min-height: 0; max-height: min(88vh, 820px); max-height: min(88dvh, 820px); }",
        "dialog.popup.freesia-gallery-greetings-popup .popup-content { display: flex; flex: 1 1 auto; flex-direction: column; gap: 12px; min-height: 0; max-height: min(84vh, 780px); max-height: min(84dvh, 780px); padding: 0 10px 10px; overflow: hidden; text-align: start; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; }",
        "dialog.popup.freesia-gallery-greetings-popup .popup-header { flex: 1 1 auto; min-width: 0; margin: 0; text-align: start; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-count { flex: 0 0 auto; font-size: 1em; line-height: 1.3; opacity: 0.72; white-space: nowrap; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-list { display: flex; flex: 1 1 auto; flex-direction: column; gap: 12px; min-height: 0; max-height: min(76vh, 700px); max-height: min(76dvh, 700px); overflow-y: auto; overscroll-behavior: contain; padding: 2px 4px 10px; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-footer { flex: 0 0 auto; justify-content: center; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-item { display: flex; flex: 0 0 auto; flex-direction: column; gap: 6px; min-width: 0; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-item-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-label { flex: 1 1 auto; min-width: 0; font-size: 1em; font-weight: 600; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-jump { flex: 0 0 auto; font-size: 1em; white-space: nowrap; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-preview { display: block; width: 100%; height: 9em; min-height: 9em; max-height: 12em; margin: 0; padding: 8px 10px; box-sizing: border-box; resize: none; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; font-size: 0.9em; line-height: 1.5; user-select: text; }",
        "@media screen and (max-width: 600px) { dialog.popup.freesia-gallery-greetings-popup { width: calc(100vw - 20px); min-width: 0; max-width: calc(100vw - 20px); max-height: 88vh; max-height: 88dvh; } dialog.popup.freesia-gallery-greetings-popup .popup-content { max-height: 86vh; max-height: 86dvh; padding-inline: 6px; } dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-list { max-height: 74vh; max-height: 74dvh; gap: 10px; } dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-preview { height: 8em; min-height: 8em; max-height: 10em; padding: 8px 10px; } dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-jump, dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-cancel { font-size: 1em; } }",
        "@media screen and (max-width: 820px) { #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-meta { gap: 4px 8px; } #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-greetings-button { font-size: 1em; } }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; text-align: left !important; flex-wrap: var(--freesia-gallery-detail-heading-wrap, wrap); gap: var(--freesia-gallery-detail-heading-gap, 8px 12px); width: 100%; min-width: 0; min-height: 0; overflow: var(--freesia-gallery-detail-heading-overflow, visible); }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-character-name { display: block; flex: 1 1 auto; min-width: 0; overflow: hidden; color: inherit; text-overflow: ellipsis; white-space: nowrap; cursor: default; }",

        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-lorebook:hover, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-chat-count:hover { color: var(--SmartThemeQuoteColor, currentColor); text-decoration: underline; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-card .chatNameContainer { display: flex; align-items: center; gap: 8px; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-card .chatName { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-session-card .chatName { text-align: left !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-file-session-card .chatName { text-align: left !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-card .chatDate { flex: 0 0 auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 3px; margin-inline-start: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-name { display: flex; flex: var(--freesia-gallery-detail-name-flex, 0 1 auto); align-items: center; gap: 6px; min-width: 0; max-width: var(--freesia-gallery-detail-name-max, 100%); margin: 0; font-size: var(--freesia-gallery-detail-name-size, 1.5em); font-weight: 500; line-height: var(--freesia-gallery-detail-name-line, normal); white-space: var(--freesia-gallery-detail-name-white-space, normal); overflow: var(--freesia-gallery-detail-name-overflow, visible); text-overflow: var(--freesia-gallery-detail-name-text-overflow, clip); overflow-wrap: var(--freesia-gallery-detail-name-wrap, anywhere); text-align: left !important; margin-inline-end: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-lorebook { flex: var(--freesia-gallery-lorebook-flex, 0 1 auto); min-width: 0; margin-inline-start: auto; color: inherit; font-size: 0.9em; opacity: 0.76; text-decoration: none; cursor: pointer; white-space: var(--freesia-gallery-lorebook-white-space, normal); overflow: var(--freesia-gallery-lorebook-overflow, visible); text-overflow: var(--freesia-gallery-lorebook-text-overflow, clip); overflow-wrap: anywhere; text-align: right !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-chat-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: var(--freesia-gallery-detail-chat-margin, 12px 0 10px); }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-chat-count { display: inline-flex; align-items: center; color: inherit; font-size: 1.05em; font-weight: 500; text-decoration: none; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-files-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; margin-bottom: 8px; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-file-search { flex: 1 1 12em; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-empty { padding: 24px 12px; text-align: center; opacity: 0.7; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-heading:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-date-row .chatDate:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatMessageContainer:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-card:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-file-row:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description-edit:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-lorebook:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-chat-count:focus-visible { outline: 2px solid var(--SmartThemeQuoteColor, currentColor); outline-offset: 3px; }",
        "@media screen and (min-width: 821px) { #chat .welcomePanel." + ACTIVE_CLASS + " { --freesia-gallery-header-wrap: nowrap; --freesia-gallery-header-gap: 8px; --freesia-gallery-summary-gap: 2px; } }",
        "@media screen and (max-width: 820px) { #chat .welcomePanel." + ACTIVE_CLASS + " { --freesia-gallery-detail-columns: 104px minmax(0, 1fr); --freesia-gallery-detail-gap: 8px; --freesia-gallery-detail-main-gap: 5px; --freesia-gallery-detail-heading-wrap: nowrap; --freesia-gallery-detail-heading-gap: 4px; --freesia-gallery-detail-heading-overflow: hidden; --freesia-gallery-detail-name-flex: 0 1 auto; --freesia-gallery-detail-name-max: 100%; --freesia-gallery-detail-name-size: 1.05em; --freesia-gallery-detail-name-line: 1.2; --freesia-gallery-detail-name-white-space: nowrap; --freesia-gallery-detail-name-overflow: hidden; --freesia-gallery-detail-name-text-overflow: ellipsis; --freesia-gallery-detail-name-wrap: normal; --freesia-gallery-lorebook-white-space: nowrap; --freesia-gallery-lorebook-overflow: hidden; --freesia-gallery-lorebook-text-overflow: ellipsis; --freesia-gallery-description-margin: 0; --freesia-gallery-description-padding: 6px 8px; --freesia-gallery-description-size: 0.86em; --freesia-gallery-description-line: 1.3; --freesia-gallery-detail-chat-margin: 10px 0 10px;  } }",
        "dialog.popup.freesia-gallery-description-editor-popup .popup-body { display: flex; flex: 1 1 auto; flex-direction: column; min-height: 0; height: 100%; }",
        "dialog.popup.freesia-gallery-description-editor-popup .popup-content { flex: 0 0 auto; flex-grow: 0; min-height: 0; }",
        "dialog.popup.freesia-gallery-description-editor-popup textarea.popup-input { flex: 1 1 auto; min-height: 0; height: auto; max-height: none; }",
        "dialog.popup.freesia-gallery-description-editor-popup .popup-controls { flex: 0 0 auto; }",
    ].join('\n');

    function createElement(tagName, className, text) {
        const element = document.createElement(tagName);
        if (className) element.className = className;
        if (text !== undefined && text !== null) element.textContent = String(text);
        return element;
    }

    function getContext() {
        try { return hostBridge.getGalleryHomeContext(); }
        catch (error) {
            console.warn('[Freesia Gallery] Could not read scoped Tavern context.', error);
            return null;
        }
    }

    function readSettings(context) {
        const defaults = { maxDisplayed: DEFAULT_MAX_DISPLAYED, collapsedDisplayed: DEFAULT_COLLAPSED_DISPLAYED };
        try {
            const raw = context && context.accountStorage && context.accountStorage.getItem('recentChatsSettings');
            if (!raw) return defaults;
            const parsed = JSON.parse(raw);
            const maxDisplayed = Math.min(1000, Math.max(1, parseInt(parsed.maxDisplayed, 10) || defaults.maxDisplayed));
            const collapsedDisplayed = Math.min(maxDisplayed, Math.max(1, parseInt(parsed.collapsedDisplayed, 10) || defaults.collapsedDisplayed));
            return { maxDisplayed, collapsedDisplayed };
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read native recent chat settings.', error);
            return defaults;
        }
    }

    function readGallerySettings(context) {
        const defaults = { columns: DEFAULT_GALLERY_COLUMNS, rows: DEFAULT_GALLERY_ROWS, displayMode: DEFAULT_DISPLAY_MODE };
        try {
            const raw = context && context.accountStorage && context.accountStorage.getItem(GALLERY_SETTINGS_KEY);
            if (!raw) return defaults;
            const parsed = JSON.parse(raw);
            const columnsValue = parseInt(parsed.columns, 10);
            const rowsValue = parseInt(parsed.rows, 10);
            return {
                columns: [2, 3, 4].includes(columnsValue) ? columnsValue : defaults.columns,
                rows: Math.min(MAX_GALLERY_ROWS, Math.max(1, Number.isFinite(rowsValue) ? rowsValue : defaults.rows)),
                displayMode: parsed.displayMode === 'all' ? 'all' : DEFAULT_DISPLAY_MODE,
            };
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read gallery layout settings.', error);
            return defaults;
        }
    }

    function saveGallerySettings() {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.setItem !== 'function') return false;
        try {
            storage.setItem(GALLERY_SETTINGS_KEY, JSON.stringify(state.layoutSettings));
            return true;
        } catch (error) {
            console.warn('[Freesia Gallery] Could not save gallery layout settings.', error);
            return false;
        }
    }

    function isNarrowGalleryViewport() {
        if (typeof window.matchMedia === 'function') return window.matchMedia('(max-width: 480px)').matches;
        return Number(window.innerWidth || 0) <= 480;
    }

    function getEffectiveGalleryColumns() {
        return isNarrowGalleryViewport() ? Math.min(2, state.layoutSettings.columns) : state.layoutSettings.columns;
    }

    function syncResponsiveLayoutControls() {
        const narrow = isNarrowGalleryViewport();
        if (state.columnsSelect) {
            [3, 4].forEach(value => {
                const option = state.columnsSelect.querySelector('option[value="' + value + '"]');
                if (!option) return;
                option.disabled = narrow;
                option.textContent = narrow ? value + ' 列（桌面）' : value + ' 列';
            });
        }
        if (state.displayModeSelect) state.displayModeSelect.value = state.layoutSettings.displayMode;
        if (state.grid) state.grid.style.setProperty('--freesia-gallery-columns', String(getEffectiveGalleryColumns()));
    }

    function getGalleryPageSize() {
        return getEffectiveGalleryColumns() * state.layoutSettings.rows;
    }

    function getPinnedCharacterState() {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.getItem !== 'function') return {};
        try {
            const raw = storage.getItem('freesiaGalleryPinnedCharacters');
            if (!raw) return {};
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read pinned character state.', error);
            return {};
        }
    }

    function savePinnedCharacterState(value) {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.setItem !== 'function') {
            reportError('当前环境无法保存角色置顶状态。');
            return false;
        }
        try {
            storage.setItem('freesiaGalleryPinnedCharacters', JSON.stringify(value));
            return true;
        } catch (error) {
            reportError('保存角色置顶状态失败。', error);
            return false;
        }
    }

    function isCharacterPinned(avatar) {
        return Object.prototype.hasOwnProperty.call(getPinnedCharacterState(), String(avatar || ''));
    }

    function toggleCharacterPin(avatar) {
        const pinned = getPinnedCharacterState();
        const key = String(avatar || '');
        if (!key) return;
        if (Object.prototype.hasOwnProperty.call(pinned, key)) delete pinned[key];
        else pinned[key] = Date.now();
        if (!savePinnedCharacterState(pinned)) return;
        renderGallery(state.galleryGroups, state.source, state.lastError);
    }

    function orderPinnedCharacters(groups) {
        const pinned = getPinnedCharacterState();
        const showAllCharacters = state.layoutSettings.displayMode === 'all';
        return (Array.isArray(groups) ? groups : [])
            .map((group, index) => ({
                group: group,
                hasChats: Array.isArray(group.chats) && group.chats.length > 0,
                index: state.galleryBaseOrder.has(String(group.avatar || ''))
                    ? state.galleryBaseOrder.get(String(group.avatar || ''))
                    : index,
                pinnedAt: Number(pinned[String(group.avatar || '')] || 0),
            }))
            .sort((a, b) => {
                if (showAllCharacters && a.hasChats !== b.hasChats) return a.hasChats ? -1 : 1;
                if (!!a.pinnedAt !== !!b.pinnedAt) return a.pinnedAt ? -1 : 1;
                if (a.pinnedAt && b.pinnedAt && a.pinnedAt !== b.pinnedAt) return b.pinnedAt - a.pinnedAt;
                return a.index - b.index;
            })
            .map(item => item.group);
    }

    function createCharacterPinButton(group) {
        const pinned = isCharacterPinned(group.avatar);
        const button = createElement('button', 'menu_button menu_button_icon freesia-gallery-character-pin');
        button.type = 'button';
        button.title = pinned ? '取消置顶角色' : '置顶角色';
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', pinned ? 'true' : 'false');
        button.classList.toggle('active', pinned);
        button.classList.toggle('active', pinned);
        button.append(createElement('i', 'fa-solid fa-thumbtack fa-fw'));
        button.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            toggleCharacterPin(group.avatar);
        });
        return button;
    }

    function getPinnedChats(context) {
        try {
            const value = context && context.accountStorage && context.accountStorage.getItem('pinnedChats');
            if (!value) return [];
            const parsed = typeof value === 'string' ? JSON.parse(value) : value;
            return parsed && typeof parsed === 'object' ? Object.values(parsed) : [];
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read native pinned chat state.', error);
            return [];
        }
    }

    function parseTimestamp(value) {
        if (typeof value === 'number' && Number.isFinite(value)) {
            return value > 0 && value < 1000000000000 ? value * 1000 : value;
        }
        const result = Date.parse(String(value || ''));
        return Number.isFinite(result) ? result : 0;
    }

    function formatDate(value) {
        const timestamp = parseTimestamp(value);
        if (!timestamp) return '日期未知';
        return new Date(timestamp).toLocaleDateString();
    }

    function formatLongDate(value) {
        const timestamp = parseTimestamp(value);
        if (!timestamp) return '';
        return new Date(timestamp).toLocaleString();
    }

    function chatNameOf(raw) {
        const source = raw && (raw.chat_name || raw.file_id || raw.file_name);
        return String(source || '').replace(/\.jsonl$/i, '');
    }

    function isPinned(raw, pinnedChats) {
        return pinnedChats.some(function (item) {
            if (!item) return false;
            const itemName = String(item.file_name || '').replace(/\.jsonl$/i, '');
            return String(item.avatar || '') === String(raw.avatar || '')
                && String(item.group || '') === String(raw.group || '')
                && itemName === chatNameOf(raw);
        }) || !!raw.pinned;
    }

    function normaliseRecentChat(raw, context, pinnedChats) {
        const avatar = String(raw.avatar || '');
        const chatName = chatNameOf(raw);
        const character = context && Array.isArray(context.characters)
            ? context.characters.find(item => item && item.avatar === avatar)
            : null;
        const fileName = String(raw.file_name || (chatName + '.jsonl'));
        return {
            avatar: avatar,
            chatName: chatName,
            fileName: fileName,
            characterName: String(raw.char_name || (character && character.name) || avatar.replace(/\.png$/i, '') || '未命名角色'),
            thumbnail: String(raw.char_thumbnail || ''),
            preview: String(raw.mes || raw.preview_message || ''),
            timestamp: parseTimestamp(raw.last_mes),
            dateShort: String(raw.date_short || formatDate(raw.last_mes)),
            dateLong: String(raw.date_long || formatLongDate(raw.last_mes)),
            messageCount: raw.chat_items == null ? '' : String(raw.chat_items),
            fileSize: String(raw.file_size || ''),
            pinned: isPinned(raw, pinnedChats),
        };
    }

    function findNativeEntry(chat) {
        if (!state.nativeList || !chat) return null;
        const rows = state.nativeList.querySelectorAll('.recentChat');
        for (const row of rows) {
            const file = row.getAttribute('data-file') || '';
            const avatar = row.getAttribute('data-avatar') || '';
            if (file === chat.chatName && avatar === chat.avatar) return row;
        }
        return null;
    }

    function groupCharacterChats(records, context, pinnedChats) {
        const recentByAvatar = new Map();
        (Array.isArray(records) ? records : []).forEach(function (raw) {
            if (!raw || !raw.avatar || raw.group) return;
            const chat = normaliseRecentChat(raw, context, pinnedChats);
            if (!chat.chatName) return;
            if (!recentByAvatar.has(chat.avatar)) recentByAvatar.set(chat.avatar, []);
            recentByAvatar.get(chat.avatar).push(chat);
        });

        const characters = context && Array.isArray(context.characters) ? context.characters : [];
        const result = [];
        const included = new Set();

        characters.forEach(function (character) {
            if (!character || !character.avatar || character.avatar === 'none') return;
            const avatar = String(character.avatar);
            const chats = recentByAvatar.get(avatar) || [];
            chats.sort((a, b) => b.timestamp - a.timestamp);
            result.push({
                avatar: avatar,
                name: String(character.name || chats[0]?.characterName || avatar.replace(/\.png$/i, '')),
                thumbnail: chats.find(chat => chat.thumbnail)?.thumbnail || '',
                chats: chats,
                latestChat: chats[0] || null,
                lastActive: chats.reduce((latest, chat) => Math.max(latest, chat.timestamp), 0),
                pinned: chats.some(chat => chat.pinned),
                totalCount: null,
            });
            included.add(avatar);
        });

        // If context.characters is unavailable or incomplete, retain characters
        // represented by the native recent-chat API rather than dropping them.
        recentByAvatar.forEach(function (chats, avatar) {
            if (included.has(avatar)) return;
            chats.sort((a, b) => b.timestamp - a.timestamp);
            result.push({
                avatar: avatar,
                name: chats[0]?.characterName || avatar.replace(/\.png$/i, ''),
                thumbnail: chats.find(chat => chat.thumbnail)?.thumbnail || '',
                chats: chats,
                latestChat: chats[0] || null,
                lastActive: chats.reduce((latest, chat) => Math.max(latest, chat.timestamp), 0),
                pinned: chats.some(chat => chat.pinned),
                totalCount: null,
            });
        });

        const showAllCharacters = state.layoutSettings.displayMode === 'all';
        const visibleResult = showAllCharacters ? result : result.filter(group => group.chats.length > 0);
        visibleResult.sort(function (a, b) {
            const aHasChats = a.chats.length > 0;
            const bHasChats = b.chats.length > 0;
            if (showAllCharacters && aHasChats !== bHasChats) return aHasChats ? -1 : 1;
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            if (a.lastActive !== b.lastActive) return b.lastActive - a.lastActive;
            return a.name.localeCompare(b.name);
        });
        visibleResult.forEach((group, index) => {
            group.hidden = index >= state.settings.collapsedDisplayed;
        });
        return visibleResult;
    }

    function groupFallbackChats() {
        if (!state.nativeList) return [];
        const records = [];
        state.nativeList.querySelectorAll('.recentChat[data-avatar]').forEach(function (row) {
            const avatar = row.getAttribute('data-avatar') || '';
            if (!avatar || row.getAttribute('data-group')) return;
            const file = row.getAttribute('data-file') || '';
            if (!file) return;
            const date = row.querySelector('.chatDate');
            const message = row.querySelector('.chatMessage');
            records.push({
                avatar: avatar,
                file_name: file + '.jsonl',
                char_name: (row.querySelector('.characterName') || {}).textContent || avatar,
                mes: message ? message.textContent : '',
                last_mes: date && (date.getAttribute('title') || date.textContent),
                chat_items: (row.querySelector('.counterBlock small') || {}).textContent || '',
                file_size: (row.querySelector('.fileSize') || {}).textContent || '',
                pinned: !!row.querySelector('.pinChat.active, .recentChatPinned'),
            });
        });
        return groupCharacterChats(records, getContext(), []);
    }

    function createAvatar(avatarKey, thumbnail, name, nativeRow) {
        const nativeImage = nativeRow && nativeRow.querySelector('.avatar img');
        const avatar = createElement('div', 'freesia-gallery-avatar-frame');
        avatar.title = name;
        avatar.setAttribute('aria-hidden', 'true');

        const image = nativeImage ? nativeImage.cloneNode(false) : createElement('img');
        ['id', 'class', 'style', 'width', 'height', 'border'].forEach(attribute => image.removeAttribute(attribute));
        image.alt = name;
        image.loading = 'lazy';
        image.decoding = 'async';

        if (!image.getAttribute('src') && !image.getAttribute('srcset')) {
            const context = getContext();
            image.src = thumbnail || (avatarKey === 'none' ? 'img/ai4.png' : (context && typeof context.getThumbnailUrl === 'function'
                ? context.getThumbnailUrl('avatar', avatarKey)
                : ''));
        }

        avatar.append(image);
        return avatar;
    }

    function createNativeActions(chat) {
        const nativeRow = findNativeEntry(chat);
        const nativeActions = nativeRow && nativeRow.querySelector('.chatActions');
        const actions = createElement('div', 'chatActions');
        if (nativeActions) {
            Array.from(nativeActions.querySelectorAll('button')).filter(button => !button.classList.contains('pinChat')).forEach(function (nativeButton) {
                const clone = nativeButton.cloneNode(true);
                clone.addEventListener('click', function (event) {
                    event.preventDefault();
                    event.stopPropagation();
                    nativeButton.click();
                    scheduleRefresh(300);
                });
                actions.append(clone);
            });
            return actions;
        }

        [
            { className: 'renameChat', icon: 'fa-solid fa-pen-to-square fa-fw', title: '重命名聊天' },
            { className: 'deleteChat', icon: 'fa-solid fa-trash fa-fw', title: '删除聊天' },
        ].forEach(function (item) {
            const button = createElement('button', 'menu_button menu_button_icon ' + item.className);
            button.type = 'button';
            button.title = item.title;
            button.append(createElement('i', item.icon));
            button.disabled = true;
            actions.append(button);
        });
        return actions;
    }

    function openCharacterChat(avatar, chatName) {
        const context = getContext();
        if (!context || !Array.isArray(context.characters)) return Promise.reject(new Error('当前酒馆上下文不可用。'));
        const characterIndex = context.characters.findIndex(character => character && character.avatar === avatar);
        if (characterIndex < 0) return Promise.reject(new Error('找不到对应角色。'));

        const nativeRow = findNativeEntry({ avatar: avatar, chatName: chatName });
        if (nativeRow) {
            nativeRow.click();
            return Promise.resolve(true);
        }

        return Promise.resolve(context.selectCharacterById(characterIndex))
            .then(() => {
                if (typeof context.openCharacterChat !== 'function') throw new Error('当前酒馆未提供打开聊天的方法。');
                return context.openCharacterChat(chatName);
            })
            .then(() => true);
    }

    function reportError(message, error) {
        console.error('[Freesia Gallery]', message, error || '');
        if (window.toastr && typeof window.toastr.error === 'function') window.toastr.error(message);
    }

    function activateSurface(element, callback) {
        element.setAttribute('role', 'button');
        element.setAttribute('tabindex', '0');
        element.addEventListener('click', callback);
        element.addEventListener('keydown', function (event) {
            if (event.target !== element && event.target.closest && event.target.closest('button, a, input, select, textarea, [contenteditable="true"]')) {
                return;
            }
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                callback(event);
            }
        });
    }

    function createNavigationLink(className, text, ariaLabel, callback) {
        const link = createElement('a', className, text);
        link.href = '#';
        link.title = ariaLabel || String(text || '');
        if (ariaLabel) link.setAttribute('aria-label', ariaLabel);
        link.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            if (typeof callback !== 'function') return;
            try {
                const result = callback(event);
                if (result && typeof result.catch === 'function') {
                    result.catch(error => reportError('页面跳转失败。', error));
                }
            } catch (error) {
                reportError('页面跳转失败。', error);
            }
        });
        return link;
    }

    function createGalleryCard(group) {
        const latest = group.latestChat;
        const nativeRow = latest && findNativeEntry(latest);
        const card = createElement('article', 'freesia-gallery-card');
        card.dataset.avatar = group.avatar;
        card.dataset.galleryAvatar = group.avatar;

        const identity = createElement('div', 'freesia-gallery-card-identity');
        identity.append(createAvatar(group.avatar, group.thumbnail, group.name, nativeRow));
        activateSurface(identity, function () { void openDetail(group.avatar); });

        const overlay = createElement('div', 'freesia-gallery-card-overlay');

        const heading = createElement('div', 'chatNameContainer freesia-gallery-card-heading');
        const name = createElement('div', 'chatName');
        name.append(createElement('strong', 'characterName', group.name));
        const count = createElement('span', 'freesia-gallery-chat-count', (group.totalCount ?? group.chats.length) + ' 个聊天');
        heading.append(name, count);
        activateSurface(heading, function () { void openDetail(group.avatar); });

        const dateRow = createElement('div', 'chatNameContainer freesia-gallery-card-date-row');
        const date = createElement('small', 'chatDate', latest ? latest.dateShort : '—');
        date.title = latest ? latest.dateLong : '';
        dateRow.append(date);

        const characterPin = createCharacterPinButton(group);
        const actions = latest ? createNativeActions(latest) : createElement('div', 'chatActions');
        actions.classList.add('freesia-gallery-chat-actions');
        actions.prepend(characterPin);
        dateRow.append(actions);

        const openLatestChat = function () {
            if (!latest) return;
            openCharacterChat(group.avatar, latest.chatName).catch(error => reportError('打开最近聊天失败。', error));
        };
        if (latest) activateSurface(date, openLatestChat);

        const messageContainer = createElement('div', 'chatMessageContainer');
        const preview = createElement('div', 'chatMessage', latest ? latest.preview : '暂无最近聊天记录');
        preview.title = latest ? latest.preview : '';
        messageContainer.append(preview);
        if (latest) activateSurface(messageContainer, openLatestChat);

        const stats = createElement('div', 'chatStats');
        if (latest && latest.messageCount) {
            const counter = createElement('div', 'counterBlock');
            counter.append(createElement('i', 'fa-solid fa-comment fa-xs'));
            counter.append(createElement('small', '', latest.messageCount));
            stats.append(counter);
        }
        if (latest && latest.fileSize) stats.append(createElement('small', 'fileSize', latest.fileSize));
        if (latest && (latest.messageCount || latest.fileSize)) activateSurface(stats, openLatestChat);

        overlay.append(heading, dateRow, messageContainer, stats);
        card.append(identity, overlay);
        return card;
    }

    function createGalleryCardFallback(group, error) {
        const avatar = String(group?.avatar || '');
        const name = String(group?.name || avatar || '未命名角色');
        const card = createElement('article', 'freesia-gallery-card freesia-gallery-card-render-error');
        card.dataset.avatar = avatar;
        card.dataset.galleryAvatar = avatar;
        card.setAttribute('role', 'listitem');
        card.title = String(error?.message || '角色预览卡片渲染失败。');
        card.append(
            createElement('strong', 'freesia-gallery-card-render-error-name', name),
            createElement('small', 'freesia-gallery-card-render-error-note', '预览暂不可用')
        );
        return card;
    }

    async function fetchChatCount(avatar) {
        if (state.countCache.has(avatar)) return state.countCache.get(avatar);
        if (state.countRequests.has(avatar)) return state.countRequests.get(avatar);
        const context = getContext();
        if (!context || typeof context.getRequestHeaders !== 'function') return null;

        const request = window.fetch(API_CHARACTER_CHATS, {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify({ avatar_url: avatar, simple: true }),
            cache: 'no-cache',
        }).then(async response => {
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            if (!Array.isArray(data)) throw new Error('聊天文件列表格式不正确。');
            state.countCache.set(avatar, data.length);
            return data.length;
        }).catch(error => {
            console.warn('[Freesia Gallery] Could not read total chat count for', avatar, error);
            return null;
        }).finally(() => state.countRequests.delete(avatar));

        state.countRequests.set(avatar, request);
        return request;
    }

    async function updateCardCount(card) {
        if (!card || !card.isConnected || card.dataset.countRequested === 'true') return;
        card.dataset.countRequested = 'true';
        const avatar = card.dataset.galleryAvatar;
        const count = await fetchChatCount(avatar);
        if (count === null || !card.isConnected) return;
        const label = card.querySelector('.freesia-gallery-chat-count');
        if (label) label.textContent = count + ' 个聊天';
    }

    function observeCardCounts() {
        if (state.countObserver) state.countObserver.disconnect();
        state.countObserver = null;
        if (!state.grid) return;

        const cards = Array.from(state.grid.querySelectorAll('.freesia-gallery-card:not(.freesia-gallery-collapsed)'));
        if (typeof window.IntersectionObserver === 'function') {
            state.countObserver = new window.IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    state.countObserver.unobserve(entry.target);
                    void updateCardCount(entry.target);
                });
            }, { root: document.getElementById('chat'), rootMargin: '120px' });
            cards.forEach(card => state.countObserver.observe(card));
        } else {
            cards.slice(0, 12).forEach(card => { void updateCardCount(card); });
        }
    }

    function renderPagination(total) {
        if (!state.paginationRoot) return;
        const pageSize = getGalleryPageSize();
        const pageCount = Math.max(1, Math.ceil(total / pageSize));
        state.galleryPage = Math.min(Math.max(0, state.galleryPage), pageCount - 1);
        state.paginationRoot.replaceChildren();
        state.paginationRoot.hidden = state.page !== 'gallery' || pageCount <= 1;

        if (pageCount <= 1) return;
        const previous = createElement('button', 'menu_button menu_button_icon');
        previous.type = 'button';
        previous.textContent = '‹ 上一页';
        previous.disabled = state.galleryPage <= 0;
        previous.addEventListener('click', function () {
            if (state.galleryPage <= 0) return;
            state.galleryPage -= 1;
            renderGallery(state.galleryGroups, state.source, state.lastError);
        });

        const pageLabel = createElement('small', '', '第 ' + (state.galleryPage + 1) + ' / ' + pageCount + ' 页');
        const next = createElement('button', 'menu_button menu_button_icon');
        next.type = 'button';
        next.textContent = '下一页 ›';
        next.disabled = state.galleryPage >= pageCount - 1;
        next.addEventListener('click', function () {
            if (state.galleryPage >= pageCount - 1) return;
            state.galleryPage += 1;
            renderGallery(state.galleryGroups, state.source, state.lastError);
        });
        state.paginationRoot.append(previous, pageLabel, next);
    }

    function renderGallery(groups, source, error) {
        if (!state.grid || !state.panel) return false;
        state.source = source;
        state.lastError = error || null;
        state.lastRenderError = null;
        state.galleryGroups = orderPinnedCharacters(groups);

        const pageSize = getGalleryPageSize();
        const pageCount = Math.max(1, Math.ceil(state.galleryGroups.length / pageSize));
        state.galleryPage = Math.min(Math.max(0, state.galleryPage), pageCount - 1);
        syncResponsiveLayoutControls();

        const start = state.galleryPage * pageSize;
        const visibleGroups = state.galleryGroups.slice(start, start + pageSize);
        const fragment = document.createDocumentFragment();
        const renderErrors = [];
        visibleGroups.forEach(function (group, index) {
            let card;
            try {
                card = createGalleryCard(group);
            } catch (renderError) {
                state.lastRenderError = renderError;
                renderErrors.push({ avatar: String(group?.avatar || ''), message: String(renderError?.message || renderError) });
                console.error('[Freesia Gallery] Could not render character card:', group?.avatar || group?.name || 'unknown', renderError);
                card = createGalleryCardFallback(group, renderError);
            }
            card.dataset.galleryIndex = String(start + index);
            fragment.append(card);
        });

        if (!state.galleryGroups.length) {
            fragment.append(createElement('div', 'freesia-gallery-empty', source === 'api'
                ? '还没有可展示的角色。'
                : '无法从原生角色列表中读取角色。'));
        }

        state.grid.replaceChildren(fragment);
        state.grid.dataset.renderedGroups = String(state.galleryGroups.length);
        state.grid.dataset.renderedCards = String(visibleGroups.length);
        state.grid.dataset.renderErrors = String(renderErrors.length);
        renderPagination(state.galleryGroups.length);

        if (state.summary) {
            state.summary.textContent = state.galleryGroups.length + ' 位角色'
                + (pageCount > 1 ? ' · 第 ' + (state.galleryPage + 1) + ' / ' + pageCount + ' 页' : '')
                + (renderErrors.length ? ' · ' + renderErrors.length + ' 项显示异常' : '');
            state.summary.title = state.layoutSettings.displayMode === 'all'
                ? '显示全部角色；有聊天记录的角色按最近聊天时间优先排列，未聊过的角色排在后面。每页显示 ' + pageSize + ' 位角色。'
                : '只显示有聊天记录的角色，按最近聊天时间排序。每页显示 ' + pageSize + ' 位角色。';
        }
        observeCardCounts();
        return Object.freeze({
            groupCount: state.galleryGroups.length,
            renderedCount: visibleGroups.length,
            errorCount: renderErrors.length,
        });
    }

    function renderGalleryError(error) {
        if (!state.grid || !state.grid.isConnected) return false;
        state.lastRenderError = error || new Error('Unknown Gallery Home rendering error.');
        const message = createElement('div', 'freesia-gallery-empty',
            '记录预览暂时无法渲染，请检查控制台中的 Freesia Gallery 错误。');
        message.setAttribute('role', 'status');
        message.title = String(state.lastRenderError?.message || state.lastRenderError);
        state.grid.replaceChildren(message);
        state.grid.dataset.renderedGroups = String(state.galleryGroups.length);
        state.grid.dataset.renderedCards = '0';
        state.grid.dataset.renderErrors = '1';
        if (state.summary) state.summary.textContent = '记录预览加载失败';
        return true;
    }

    function tryRenderGallery(groups, source, error) {
        try {
            renderGallery(groups, source, error);
            if (!state.grid || state.grid.childElementCount === 0) {
                throw new Error('Gallery Home render completed without cards or an empty-state element.');
            }
            return true;
        } catch (renderError) {
            console.error('[Freesia Gallery] Gallery rendering failed (' + source + ').', renderError);
            renderGalleryError(renderError);
            return false;
        }
    }

    async function fetchRecentChats(context, signal) {
        if (!context || typeof context.getRequestHeaders !== 'function') throw new Error('当前环境未提供酒馆请求上下文。');
        const response = await window.fetch(API_RECENT, {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify({ max: MAX_GALLERY_RECENT_CHATS, pinned: getPinnedChats(context) }),
            cache: 'no-cache',
            signal: signal,
        });
        if (!response.ok) throw new Error('读取最近聊天失败（HTTP ' + response.status + '）。');
        const records = await response.json();
        if (!Array.isArray(records)) throw new Error('最近聊天接口返回的数据格式不正确。');
        return records;
    }

    async function refresh() {
        if (!state.panel || !state.grid) {
            syncPanel();
            if (!state.panel || !state.grid) return false;
        }
        if (state.panel.classList.contains(NATIVE_CLASS) || state.page !== 'gallery') return false;

        // Coalesce overlapping lifecycle refreshes. A CHAT_CHANGED event must
        // not abort the request that is already loading the newly restored home.
        if (state.refreshPromise) {
            state.refreshQueued = true;
            return state.refreshPromise;
        }

        const generation = ++state.generation;
        const panel = state.panel;
        const grid = state.grid;
        const controller = window.AbortController ? new window.AbortController() : null;
        state.requestController = controller;
        const isCurrent = () => generation === state.generation
            && state.started
            && state.enabled
            && state.page === 'gallery'
            && state.panel === panel
            && state.grid === grid
            && Boolean(panel?.isConnected && grid?.isConnected)
            && Boolean(document.getElementById('chat')?.contains(panel))
            && !panel.classList.contains(NATIVE_CLASS);

        let task;
        task = (async () => {
            const context = getContext();
            state.settings = readSettings(context);
            state.countCache.clear();

            let records;
            try {
                records = await fetchRecentChats(context, controller ? controller.signal : undefined);
            } catch (error) {
                if (error && error.name === 'AbortError') {
                    if (isCurrent() && state.abortRetryCount < 2) {
                        state.abortRetryCount += 1;
                        state.refreshQueued = true;
                        console.warn('[Freesia Gallery] Recent chat request was cancelled while the homepage remained active; scheduling a bounded retry.', error);
                    }
                    return false;
                }
                if (!isCurrent()) return false;
                console.warn('[Freesia Gallery] Recent chat API failed; using native DOM fallback.', error);
                const fallbackGroups = groupFallbackChats();
                state.galleryBaseOrder = new Map(fallbackGroups.map((group, index) => [String(group.avatar || ''), index]));
                const rendered = tryRenderGallery(fallbackGroups, 'fallback', error);
                if (rendered) state.abortRetryCount = 0;
                return rendered && fallbackGroups.length > 0;
            }

            if (!isCurrent()) return false;

            let groups;
            try {
                groups = groupCharacterChats(records, context, getPinnedChats(context));
            } catch (error) {
                console.error('[Freesia Gallery] Could not group recent chat records; using native DOM fallback.', error);
                const fallbackGroups = groupFallbackChats();
                state.galleryBaseOrder = new Map(fallbackGroups.map((group, index) => [String(group.avatar || ''), index]));
                const rendered = tryRenderGallery(fallbackGroups, 'fallback', error);
                if (rendered) state.abortRetryCount = 0;
                return rendered && fallbackGroups.length > 0;
            }

            state.galleryBaseOrder = new Map(groups.map((group, index) => [String(group.avatar || ''), index]));
            if (tryRenderGallery(groups, 'api')) {
                state.abortRetryCount = 0;
                return true;
            }

            // A renderer failure must not be misreported as an API failure.
            // Try the native list once, then leave a visible diagnostic instead
            // of retaining an empty grid.
            const fallbackGroups = groupFallbackChats();
            state.galleryBaseOrder = new Map(fallbackGroups.map((group, index) => [String(group.avatar || ''), index]));
            if (tryRenderGallery(fallbackGroups, 'fallback', state.lastRenderError || state.lastError)) {
                state.abortRetryCount = 0;
                return fallbackGroups.length > 0;
            }
            renderGalleryError(state.lastRenderError || new Error('Gallery Home and native fallback rendering both failed.'));
            return false;
        })();

        state.refreshPromise = task;
        try {
            return await task;
        } finally {
            if (state.refreshPromise === task) state.refreshPromise = null;
            if (state.requestController === controller) state.requestController = null;
            if (generation === state.generation && state.panel === panel && state.grid === grid) {
                if (state.refreshQueued && isCurrent()) {
                    state.refreshQueued = false;
                    scheduleRefresh(120);
                } else if (!isCurrent()) {
                    state.refreshQueued = false;
                }
            }
        }
    }

    function setHeader(title, backLabel, backAction) {
        if (state.title) state.title.textContent = title;
        if (state.backButton) {
            state.backButton.hidden = !backAction;
            state.backButton.title = backLabel || '';
            state.backButton.setAttribute('aria-label', backLabel || '返回');
            state.backButton.onclick = backAction || null;
        }
        if (state.viewToggle) state.viewToggle.hidden = state.page !== 'gallery';
        if (state.panel) {
            PAGE_CLASSES.forEach(name => state.panel.classList.remove(name));
            state.panel.classList.add('freesia-gallery-page-' + state.page);
        }
        if (state.paginationRoot) state.paginationRoot.hidden = state.page !== 'gallery';
    }

    function setPage(page) {
        state.page = page;
        if (page === 'gallery') {
            setHeader('记录预览', '返回记录预览', null);
            if (state.summary) state.summary.hidden = false;
            renderPagination(state.galleryGroups.length);
            if (state.grid && state.grid.childElementCount === 0) scheduleRefresh(0);
        } else if (page === 'detail') {
            setHeader('记录详情', '返回记录预览', () => setPage('gallery'));
            if (state.summary) state.summary.hidden = true;
        } else {
            setHeader('聊天文件', '返回记录详情', () => setPage('detail'));
            if (state.summary) state.summary.hidden = true;
        }
    }

    function toggleView() {
        if (!state.panel || state.page !== 'gallery') return false;
        state.panel.classList.toggle(NATIVE_CLASS);
        const nativeMode = state.panel.classList.contains(NATIVE_CLASS);
        if (state.title) state.title.textContent = '记录预览';
        if (state.viewToggle) {
            const label = nativeMode ? '切换到记录预览' : '切换到酒馆默认首页';
            state.viewToggle.title = label;
            state.viewToggle.setAttribute('aria-label', label);
        }
        if (state.viewToggleIcon) state.viewToggleIcon.className = 'fa-solid ' + (nativeMode ? 'fa-images' : 'fa-list') + ' fa-fw fa-lg';
        if (state.paginationRoot) state.paginationRoot.hidden = nativeMode || state.galleryGroups.length <= getGalleryPageSize();
        if (state.summary) state.summary.hidden = nativeMode;
        if (!nativeMode && state.grid && state.grid.childElementCount === 0) scheduleRefresh(0);
        return !nativeMode;
    }

    function createViewToggle(header) {
        const toggle = createElement('div', 'mes_button freesia-gallery-view-toggle');
        toggle.setAttribute('role', 'button');
        toggle.setAttribute('tabindex', '0');
        toggle.title = '切换到酒馆默认首页';
        toggle.setAttribute('aria-label', toggle.title);
        const icon = createElement('i', 'fa-solid fa-list fa-fw fa-lg');
        toggle.append(icon);
        toggle.addEventListener('click', toggleView);
        toggle.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                toggleView();
            }
        });
        header.append(toggle);
        state.viewToggle = toggle;
        state.viewToggleIcon = icon;
    }

    function createBackButton(header) {
        const button = createElement('button', 'menu_button menu_button_icon freesia-gallery-back');
        button.type = 'button';
        button.hidden = true;
        button.append(createElement('i', 'fa-solid fa-arrow-left fa-fw'));
        const nativeTitle = header.querySelector('.recentChatsTitle');
        header.insertBefore(button, nativeTitle || header.firstChild);
        state.backButton = button;
    }

    function clearNativeSettingsPopup(dialog) {
        const target = dialog || state.settingsPopupDialog;
        if (!target) return;
        if (state.settingsPopupClickHandler) {
            target.removeEventListener('click', state.settingsPopupClickHandler, true);
        }
        target.querySelectorAll('.freesia-gallery-popup-layout-title, .freesia-gallery-popup-layout-inputs, .freesia-gallery-popup-display-inputs, .freesia-gallery-popup-layout-note').forEach(element => element.remove());
        delete target.dataset.freesiaGalleryLayoutAttached;
        if (!dialog || state.settingsPopupDialog === target) {
            state.settingsPopupDialog = null;
            state.settingsPopupClickHandler = null;
            state.columnsSelect = null;
            state.rowsSelect = null;
            state.displayModeSelect = null;
        }
    }

    function attachGallerySettingsToNativePopup(dialog) {
        if (!dialog || dialog.dataset.freesiaGalleryLayoutAttached === 'true') return false;
        if (!dialog.querySelector('#maxRecentChats') || !dialog.querySelector('#collapsedRecentChats')) return false;
        const nativeInputs = dialog.querySelector('.popup-inputs');
        const popupBody = dialog.querySelector('.popup-body');
        if (!nativeInputs || !popupBody) return false;

        const title = createElement('div', 'popup-content freesia-gallery-popup-layout-title', '记录预览设置');
        const displayInputs = createElement('div', 'popup-inputs freesia-gallery-popup-display-inputs');
        const displayModeLabel = createElement('label', 'text_label justifyCenter');
        displayModeLabel.append(createElement('span', '', '显示范围'));
        const displayMode = createElement('select', 'text_pole');
        displayMode.id = 'freesiaGalleryDisplayMode';
        displayMode.setAttribute('aria-label', '记录预览显示范围');
        [
            { value: 'chatted', label: '只显示有聊天记录的角色' },
            { value: 'all', label: '显示全部角色' },
        ].forEach(item => {
            const option = createElement('option', '', item.label);
            option.value = item.value;
            displayMode.append(option);
        });
        displayMode.value = state.layoutSettings.displayMode;
        displayModeLabel.append(displayMode);
        displayInputs.append(displayModeLabel);

        const galleryInputs = createElement('div', 'popup-inputs freesia-gallery-popup-layout-inputs');

        const columnsLabel = createElement('label', 'text_label justifyCenter');
        columnsLabel.append(createElement('span', '', '每行列数（手机端最多2列）'));
        const columns = createElement('select', 'text_pole');
        columns.id = 'freesiaGalleryColumns';
        columns.setAttribute('aria-label', '每行列数');
        [2, 3, 4].forEach(value => {
            const option = createElement('option', '', value === 4 ? '4 列' : value + ' 列');
            option.value = String(value);
            columns.append(option);
        });
        columns.value = String(state.layoutSettings.columns);
        columnsLabel.append(columns);

        const rowsLabel = createElement('label', 'text_label justifyCenter');
        rowsLabel.append(createElement('span', '', '每页显示行数（1–15）'));
        const rows = createElement('select', 'text_pole');
        rows.id = 'freesiaGalleryRows';
        rows.setAttribute('aria-label', '每页显示行数');
        for (let value = 1; value <= MAX_GALLERY_ROWS; value += 1) {
            const option = createElement('option', '', value + ' 行');
            option.value = String(value);
            rows.append(option);
        }
        rows.value = String(state.layoutSettings.rows);
        rowsLabel.append(rows);

        galleryInputs.append(columnsLabel, rowsLabel);
        const note = createElement('small', 'freesia-gallery-popup-layout-note', '每页显示数量由列数 × 行数决定；其他角色可通过分页查看。');
        const popupControls = popupBody.querySelector('.popup-controls');
        const insertBefore = popupControls || null;
        popupBody.insertBefore(title, insertBefore);
        popupBody.insertBefore(displayInputs, insertBefore);
        popupBody.insertBefore(galleryInputs, insertBefore);
        popupBody.insertBefore(note, insertBefore);

        state.settingsPopupDialog = dialog;
        state.columnsSelect = columns;
        state.rowsSelect = rows;
        state.displayModeSelect = displayMode;
        dialog.dataset.freesiaGalleryLayoutAttached = 'true';

        state.settingsPopupClickHandler = function (event) {
            const saveButton = event.target && event.target.closest
                ? event.target.closest('.popup-button-ok')
                : null;
            if (!saveButton || !dialog.contains(saveButton)) return;

            const nextColumns = parseInt(columns.value, 10);
            const nextRows = parseInt(rows.value, 10);
            const nextDisplayMode = displayMode.value;
            if (![2, 3, 4].includes(nextColumns) || !Number.isInteger(nextRows)
                || nextRows < 1 || nextRows > MAX_GALLERY_ROWS || !['chatted', 'all'].includes(nextDisplayMode)) {
                reportError('记录预览设置无效，请检查显示范围、列数和行数。');
                return;
            }

            const displayModeChanged = nextDisplayMode !== state.layoutSettings.displayMode;
            state.layoutSettings = { columns: nextColumns, rows: nextRows, displayMode: nextDisplayMode };
            state.galleryPage = 0;
            saveGallerySettings();
            syncResponsiveLayoutControls();
            if (displayModeChanged) void refresh();
            else renderGallery(state.galleryGroups, state.source, state.lastError);
        };
        dialog.addEventListener('click', state.settingsPopupClickHandler, true);

        const cleanup = function () { clearNativeSettingsPopup(dialog); };
        dialog.addEventListener('close', cleanup, { once: true });
        dialog.addEventListener('cancel', cleanup, { once: true });
        syncResponsiveLayoutControls();
        return true;
    }

    function observeNativeSettingsPopups() {
        if (state.settingsPopupObserver) state.settingsPopupObserver.disconnect();
        if (!document.body || !window.MutationObserver) return;

        const inspect = function (node) {
            if (!node || node.nodeType !== 1) return;
            const closestDialog = node.closest && node.closest('dialog.popup');
            if (closestDialog) attachGallerySettingsToNativePopup(closestDialog);
            if (node.matches && node.matches('dialog.popup')) attachGallerySettingsToNativePopup(node);
            if (node.querySelectorAll) {
                node.querySelectorAll('dialog.popup').forEach(attachGallerySettingsToNativePopup);
            }
        };

        // Native settings dialogs are mounted under document.body. Watching the
        // entire body subtree wakes this popup-only observer for ordinary chat
        // message rendering, so observe body-level insertions/removals only.
        state.settingsPopupObserver = new window.MutationObserver(function (records) {
            records.forEach(record => {
                record.addedNodes.forEach(inspect);
                record.removedNodes.forEach(node => {
                    if (state.settingsPopupDialog && node === state.settingsPopupDialog) {
                        clearNativeSettingsPopup(state.settingsPopupDialog);
                    } else if (state.settingsPopupDialog && node.nodeType === 1
                        && node.contains && node.contains(state.settingsPopupDialog)) {
                        clearNativeSettingsPopup(state.settingsPopupDialog);
                    }
                });
            });
        });
        state.settingsPopupObserver.observe(document.body, { childList: true });
        document.querySelectorAll('dialog.popup').forEach(attachGallerySettingsToNativePopup);
    }

    function findCharacter(avatar) {
        const context = getContext();
        if (!context || !Array.isArray(context.characters)) return { context, character: null, index: -1 };
        const index = context.characters.findIndex(item => item && item.avatar === avatar);
        return { context, character: index >= 0 ? context.characters[index] : null, index };
    }

    async function loadFullCharacter(avatar) {
        let found = findCharacter(avatar);
        if (found.index < 0) throw new Error('找不到对应角色。');
        if (found.character && found.character.shallow && found.context && typeof found.context.unshallowCharacter === 'function') {
            await found.context.unshallowCharacter(String(found.index));
            found = findCharacter(avatar);
        } else if (found.character && !found.character.data && found.context && typeof found.context.getOneCharacter === 'function') {
            await found.context.getOneCharacter(avatar);
            found = findCharacter(avatar);
        }
        return found;
    }

    async function fetchCharacterChatFiles(avatar) {
        const context = getContext();
        if (!context || typeof context.getRequestHeaders !== 'function') throw new Error('当前环境未提供请求头。');
        const response = await window.fetch(API_CHAT_SEARCH, {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify({ query: '', avatar_url: avatar, group_id: null }),
            cache: 'no-cache',
        });
        if (!response.ok) throw new Error('读取聊天文件失败（HTTP ' + response.status + '）。');
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error('聊天文件接口返回的数据格式不正确。');
        return data.map(function (item) {
            const chatName = String(item.file_name || item.file_id || '').replace(/\.jsonl$/i, '');
            return {
                chatName: chatName,
                fileName: chatName + '.jsonl',
                fileSize: String(item.file_size || ''),
                messageCount: item.message_count == null ? '' : String(item.message_count),
                timestamp: parseTimestamp(item.last_mes),
                dateShort: formatDate(item.last_mes),
                dateLong: formatLongDate(item.last_mes),
                preview: String(item.preview_message || ''),
            };
        }).filter(item => item.chatName).sort((a, b) => b.timestamp - a.timestamp);
    }

    function showLorebook(character, context) {
        const name = String(character && (character.data?.extensions?.world || character.extensions?.world) || '').trim();
        if (!name) return '';
        const names = context && typeof context.getWorldInfoNames === 'function' ? context.getWorldInfoNames() : [];
        if (Array.isArray(names) && names.length && !names.includes(name)) return name;
        return name;
    }

    function getDetailPinnedState() {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.getItem !== 'function') return {};
        try {
            const raw = storage.getItem(DETAIL_PINNED_CHATS_KEY);
            if (!raw) return {};
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read detail-page pinned chats.', error);
            return {};
        }
    }

    function setDetailPinnedState(value) {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.setItem !== 'function') return false;
        try {
            storage.setItem(DETAIL_PINNED_CHATS_KEY, JSON.stringify(value));
            return true;
        } catch (error) {
            console.warn('[Freesia Gallery] Could not save detail-page pinned chats.', error);
            reportError('保存聊天置顶状态失败。', error);
            return false;
        }
    }

    function detailPinnedKey(avatar, chatName) {
        return JSON.stringify([String(avatar || ''), String(chatName || '')]);
    }

    function isDetailChatPinned(chat) {
        return !!getDetailPinnedState()[detailPinnedKey(state.selectedAvatar, chat.chatName)];
    }

    function sortDetailChats() {
        const pinned = getDetailPinnedState();
        state.detailChats.sort(function (a, b) {
            const aPinned = !!pinned[detailPinnedKey(state.selectedAvatar, a.chatName)];
            const bPinned = !!pinned[detailPinnedKey(state.selectedAvatar, b.chatName)];
            if (aPinned !== bPinned) return aPinned ? -1 : 1;
            return b.timestamp - a.timestamp;
        });
    }

    function toggleDetailChatPin(chat) {
        const pinned = getDetailPinnedState();
        const key = detailPinnedKey(state.selectedAvatar, chat.chatName);
        if (pinned[key]) delete pinned[key];
        else pinned[key] = { avatar: state.selectedAvatar, chatName: chat.chatName };
        if (!setDetailPinnedState(pinned)) return;
        sortDetailChats();
        renderDetail();
    }

    function migrateDetailChatPin(oldName, newName) {
        const pinned = getDetailPinnedState();
        const oldKey = detailPinnedKey(state.selectedAvatar, oldName);
        if (!pinned[oldKey]) return;
        delete pinned[oldKey];
        pinned[detailPinnedKey(state.selectedAvatar, newName)] = {
            avatar: state.selectedAvatar,
            chatName: newName,
        };
        setDetailPinnedState(pinned);
    }

    function removeDetailChatPin(chatName) {
        const pinned = getDetailPinnedState();
        const key = detailPinnedKey(state.selectedAvatar, chatName);
        if (!pinned[key]) return;
        delete pinned[key];
        setDetailPinnedState(pinned);
    }

    async function requestChatRename(chatName) {
        const context = getContext();
        if (context && typeof context.callGenericPopup === 'function' && context.POPUP_TYPE) {
            const value = await context.callGenericPopup('重命名聊天文件', context.POPUP_TYPE.INPUT, chatName, {
                onOpen: popup => popup?.dlg?.setAttribute('data-tle-native-popup', ''),
            });
            return typeof value === 'string' ? value.trim() : '';
        }
        return typeof window.prompt === 'function' ? String(window.prompt('重命名聊天文件', chatName) || '').trim() : '';
    }

    async function requestChatDelete(chatName) {
        const context = getContext();
        if (context && typeof context.callGenericPopup === 'function' && context.POPUP_TYPE) {
            return !!(await context.callGenericPopup('确定删除聊天文件「' + chatName + '」？此操作不可撤销。', context.POPUP_TYPE.CONFIRM, '', {
                onOpen: popup => popup?.dlg?.setAttribute('data-tle-native-popup', ''),
            }));
        }
        return typeof window.confirm === 'function' && window.confirm('确定删除聊天文件「' + chatName + '」？此操作不可撤销。');
    }

    async function emitChatEvent(name, data) {
        await hostBridge.emitGalleryHomeEvent(name, data);
    }

    async function updateCharacterChatPointer(character, chatName, context) {
        const response = await window.fetch('/api/characters/merge-attributes', {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify({ avatar: character.avatar, chat: chatName }),
        });
        if (!response.ok) {
            console.warn('[Freesia Gallery] Could not update the character current-chat pointer.', response.status);
            return false;
        }
        if (typeof context.setCharacterChatPointer === 'function') {
            context.setCharacterChatPointer(character.avatar, chatName);
        }
        character.chat = chatName;
        return true;
    }

    async function renameDetailChat(chat) {
        const context = getContext();
        if (!context || typeof context.getRequestHeaders !== 'function') {
            reportError('当前环境无法重命名聊天文件。');
            return;
        }
        const requestedName = await requestChatRename(chat.chatName);
        if (!requestedName || requestedName === chat.chatName) return;

        const characterIndex = Array.isArray(context.characters)
            ? context.characters.findIndex(character => character && character.avatar === state.selectedAvatar)
            : -1;
        if (characterIndex < 0) {
            reportError('找不到当前角色，无法重命名聊天文件。');
            return;
        }

        try {
            const oldName = chat.chatName;
            const body = {
                is_group: false,
                avatar_url: state.selectedAvatar,
                original_file: oldName + '.jsonl',
                renamed_file: requestedName + '.jsonl',
            };
            const response = await window.fetch('/api/chats/rename', {
                method: 'POST',
                headers: context.getRequestHeaders(),
                body: JSON.stringify(body),
            });
            if (!response.ok) throw new Error('重命名请求失败（HTTP ' + response.status + '）。');
            const data = await response.json();
            if (data && data.error) throw new Error('酒馆拒绝了重命名请求。');

            const newName = String(data && data.sanitizedFileName || requestedName).replace(/\.jsonl$/i, '');
            const character = context.characters[characterIndex];
            if (character && character.chat === oldName) {
                await updateCharacterChatPointer(character, newName, context);
            }

            migrateDetailChatPin(oldName, newName);
            chat.chatName = newName;
            chat.fileName = newName + '.jsonl';
            await emitChatEvent('CHAT_RENAMED', {
                avatarId: state.selectedAvatar,
                oldFileName: body.original_file,
                newFileName: body.renamed_file,
            });
            sortDetailChats();
            renderDetail();
            scheduleRefresh(260);
            if (window.toastr && typeof window.toastr.success === 'function') window.toastr.success('聊天已重命名。');
        } catch (error) {
            reportError('重命名聊天失败。', error);
        }
    }

    async function deleteDetailChat(chat) {
        const context = getContext();
        if (!context || typeof context.getRequestHeaders !== 'function') {
            reportError('当前环境无法删除聊天文件。');
            return;
        }
        if (!(await requestChatDelete(chat.chatName))) return;

        const characterIndex = Array.isArray(context.characters)
            ? context.characters.findIndex(character => character && character.avatar === state.selectedAvatar)
            : -1;
        if (characterIndex < 0) {
            reportError('找不到当前角色，无法删除聊天文件。');
            return;
        }

        try {
            const character = context.characters[characterIndex];
            const response = await window.fetch('/api/chats/delete', {
                method: 'POST',
                headers: context.getRequestHeaders(),
                body: JSON.stringify({
                    chatfile: chat.chatName + '.jsonl',
                    avatar_url: state.selectedAvatar,
                }),
            });
            if (!response.ok) throw new Error('删除请求失败（HTTP ' + response.status + '）。');

            if (character && character.chat === chat.chatName) {
                const chatsResponse = await window.fetch(API_CHARACTER_CHATS, {
                    method: 'POST',
                    headers: context.getRequestHeaders(),
                    body: JSON.stringify({ avatar_url: state.selectedAvatar }),
                });
                if (!chatsResponse.ok) throw new Error('聊天已删除，但读取剩余聊天列表失败。');
                const remaining = Object.values(await chatsResponse.json()).filter(item => item && item.file_name);
                remaining.sort((a, b) => parseTimestamp(b.last_mes) - parseTimestamp(a.last_mes));
                const nextName = remaining.length
                    ? String(remaining[0].file_name).replace(/\.jsonl$/i, '')
                    : String(character.name || '新聊天') + ' - ' + new Date().toLocaleString();
                await updateCharacterChatPointer(character, nextName, context);
            }

            removeDetailChatPin(chat.chatName);
            state.detailChats = state.detailChats.filter(item => item.chatName !== chat.chatName);
            await emitChatEvent('CHAT_DELETED', chat.chatName);
            renderDetail();
            scheduleRefresh(260);
            if (window.toastr && typeof window.toastr.success === 'function') window.toastr.success('聊天已删除。');
        } catch (error) {
            reportError('删除聊天失败。', error);
        }
    }

    function createDetailChatActions(chat) {
        const actions = createElement('div', 'chatActions freesia-gallery-session-actions');
        const pin = createElement('button', 'menu_button menu_button_icon pinChat');
        pin.type = 'button';
        pin.title = isDetailChatPinned(chat) ? '取消置顶' : '置顶聊天';
        pin.setAttribute('aria-label', pin.title);
        pin.classList.toggle('active', isDetailChatPinned(chat));
        pin.append(createElement('i', 'fa-solid fa-thumbtack fa-fw'));
        pin.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            toggleDetailChatPin(chat);
        });

        const rename = createElement('button', 'menu_button menu_button_icon renameChat');
        rename.type = 'button';
        rename.title = '重命名聊天';
        rename.setAttribute('aria-label', rename.title);
        rename.append(createElement('i', 'fa-solid fa-pen-to-square fa-fw'));
        rename.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            void renameDetailChat(chat);
        });

        const remove = createElement('button', 'menu_button menu_button_icon deleteChat');
        remove.type = 'button';
        remove.title = '删除聊天';
        remove.setAttribute('aria-label', remove.title);
        remove.append(createElement('i', 'fa-solid fa-trash fa-fw'));
        remove.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            void deleteDetailChat(chat);
        });
        actions.append(pin, rename, remove);
        return actions;
    }

    function createNativeSessionCard(chat, label, index, variant) {
        const cardClass = variant === 'file'
            ? 'recentChat freesia-gallery-session-card freesia-gallery-file-session-card'
            : 'recentChat freesia-gallery-session-card freesia-gallery-detail-session-card';
        const card = createElement('article', cardClass);
        card.dataset.file = chat.chatName;
        card.dataset.avatar = state.selectedAvatar;
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');

        const info = createElement('div', 'recentChatInfo');
        const top = createElement('div', 'chatNameContainer');
        const name = createElement('div', 'chatName');
        name.append(createElement('strong', 'characterName', label || chat.chatName));
        const date = createElement('small', 'chatDate', chat.dateShort);
        date.title = chat.dateLong || '';
        top.append(name, date, createDetailChatActions(chat));

        const messageContainer = createElement('div', 'chatMessageContainer');
        const preview = createElement('div', 'chatMessage', chat.preview || '暂无消息预览');
        const stats = createElement('div', 'chatStats');
        if (chat.messageCount) {
            const counter = createElement('div', 'counterBlock');
            counter.append(createElement('i', 'fa-solid fa-comment fa-xs'));
            counter.append(createElement('small', '', chat.messageCount));
            stats.append(counter);
        }
        if (chat.fileSize) stats.append(createElement('small', 'fileSize', chat.fileSize));
        messageContainer.append(preview, stats);
        info.append(top, messageContainer);
        card.append(info);

        activateSurface(card, function () {
            openCharacterChat(state.selectedAvatar, chat.chatName).catch(error => reportError('打开聊天失败。', error));
        });
        return card;
    }

    function createDetailSession(chat, index) {
        return createNativeSessionCard(chat, chat.chatName, index, 'detail');
    }

    async function openDetail(avatar) {
        if (!state.panel) return false;
        closeAllGreetingsDialogs();
        state.selectedAvatar = avatar;
        state.fileSearch = '';
        state.detailCharacter = null;
        state.detailChats = [];
        setPage('detail');
        state.detailRoot.replaceChildren(createElement('div', 'freesia-gallery-empty', '正在读取角色资料与聊天文件…'));

        try {
            const found = await loadFullCharacter(avatar);
            const chats = await fetchCharacterChatFiles(avatar);
            if (!state.panel || state.selectedAvatar !== avatar) return false;
            state.detailCharacter = found.character;
            state.detailChats = chats;
            sortDetailChats();
            renderDetail();
            return true;
        } catch (error) {
            console.error('[Freesia Gallery] Could not load character details.', error);
            if (state.detailRoot) state.detailRoot.replaceChildren(createElement('div', 'freesia-gallery-empty', '角色资料读取失败：' + (error.message || '未知错误')));
            return false;
        }
    }

    const hostModulePromises = new Map();
    function importHostModule(path) {
        const key = String(path);
        if (key !== '/scripts/world-info.js') throw new Error('Gallery Home 只允许导入已登记的世界书编辑模块。');
        if (!hostModulePromises.has(key)) {
            const task = Promise.resolve().then(() => hostBridge.importGalleryHomeHostModule(key)).catch(error => {
                hostModulePromises.delete(key);
                throw error;
            });
            hostModulePromises.set(key, task);
        }
        return hostModulePromises.get(key);
    }

    async function openCharacterManagement(avatar) {
        const found = findCharacter(avatar);
        if (found.index < 0 || !found.context || typeof found.context.selectCharacterById !== 'function') {
            reportError('当前环境无法打开角色编辑界面。');
            return false;
        }

        const expectedAvatar = String(avatar);
        let targetIndex = found.index;
        let expectedName = String(found.character?.name || found.character?.data?.name || '').trim();
        let stage = '准备角色切换';

        try {
            stage = '调用酒馆原生角色按钮打开编辑表单';
            targetIndex = await selectCharacterForEditor(
                () => getContext(),
                targetIndex,
                expectedAvatar,
                waitForNativeCondition
            );

            const refreshed = findCharacter(expectedAvatar);
            const active = getContext();
            const activeIndex = active?.characterId ?? active?.this_chid;
            const activeCharacter = Array.isArray(active?.characters) && activeIndex != null
                ? active.characters[Number(activeIndex)]
                : null;
            if (refreshed.index < 0 || refreshed.character?.avatar !== expectedAvatar
                || String(activeIndex) !== String(refreshed.index)
                || activeCharacter?.avatar !== expectedAvatar
                || active?.groupId != null) {
                throw new Error('打开编辑面板前，目标角色不再是当前角色。');
            }

            targetIndex = refreshed.index;
            expectedName = String(refreshed.character?.name || refreshed.character?.data?.name || expectedName).trim();

            stage = '等待原生角色编辑面板就绪';
            const editorReady = await waitForNativeCondition(() => {
                const rightPanel = document.getElementById('right-nav-panel');
                const editPanel = document.getElementById('rm_ch_create_block');
                const nameField = document.getElementById('character_name_pole');
                return Boolean(isCharacterManagementDrawerVisible()
                    && rightPanel?.dataset.menuType === 'character_edit'
                    && editPanel
                    && window.getComputedStyle(editPanel).display !== 'none'
                    && window.getComputedStyle(editPanel).visibility !== 'hidden'
                    && editPanel.getBoundingClientRect().width > 0
                    && editPanel.getBoundingClientRect().height > 0
                    && nameField
                    && (!expectedName || String(nameField.value || '').trim() === expectedName));
            }, 4000);

            if (!editorReady) {
                const rightPanel = document.getElementById('right-nav-panel');
                const editPanel = document.getElementById('rm_ch_create_block');
                const nameField = document.getElementById('character_name_pole');
                const actualMenu = rightPanel?.dataset.menuType || '未知';
                const actualDisplay = editPanel ? window.getComputedStyle(editPanel).display : '不存在';
                const actualName = String(nameField?.value || '').trim() || '空';
                throw new Error('酒馆原生编辑面板未就绪（菜单=' + actualMenu
                    + '；编辑区=' + actualDisplay
                    + '；当前名称=' + actualName
                    + '；目标名称=' + (expectedName || '未知') + '）。');
            }
            return true;
        } catch (error) {
            const active = getContext();
            const rightPanel = document.getElementById('right-nav-panel');
            const editPanel = document.getElementById('rm_ch_create_block');
            const nameField = document.getElementById('character_name_pole');
            const actualIndex = active?.characterId ?? active?.this_chid;
            const actualName = String(nameField?.value || '').trim() || '空';
            const diagnostic = '（阶段=' + stage
                + '；目标索引=' + targetIndex
                + '；当前索引=' + (actualIndex ?? '无')
                + '；群组=' + (active?.groupId ?? '无')
                + '；菜单=' + (rightPanel?.dataset.menuType || '未知')
                + '；外层抽屉=' + (isCharacterManagementDrawerVisible() ? '已打开' : '未打开')
                + '；编辑区=' + (editPanel ? window.getComputedStyle(editPanel).display : '不存在')
                + '；名称=' + actualName + '）';
            reportError('打开角色编辑界面失败：' + (error?.message || '未知原因') + diagnostic, error);
            return false;
        }
    }

    async function openCharacterGreetingEditor(avatar, entry) {
        const opened = await openCharacterManagement(avatar);
        if (!opened) return false;
        try {
            if (entry?.kind === 'default') {
                const textarea = await waitForNativeElement('#firstmessage_textarea', 1200);
                if (!textarea) throw new Error('未找到酒馆原生默认开场白编辑框。');
                textarea.scrollIntoView?.({ block: 'center', behavior: 'auto' });
                textarea.focus();
                return true;
            }

            const alternateButton = document.querySelector('#firstMessageWrapper .open_alternate_greetings')
                || document.querySelector('.open_alternate_greetings');
            if (!alternateButton || typeof alternateButton.click !== 'function') {
                throw new Error('未找到酒馆原生备选开场白入口。');
            }
            alternateButton.click();

            const popup = await waitForNativeElement('.popup .alternate_grettings', 3000);
            if (!popup) throw new Error('酒馆没有打开原生备选开场白编辑窗口。');
            const fields = Array.from(popup.querySelectorAll('.alternate_greetings_list .alternate_greeting_text'));
            const index = entry?.alternateIndex;
            if (!Number.isInteger(index) || index < 0 || !fields[index]) {
                throw new Error('没有找到对应的备选开场白编辑框。');
            }

            const field = fields[index];
            const block = field.closest('.alternate_greeting');
            const details = block?.querySelector('details');
            if (details) details.open = true;
            (block || field).scrollIntoView?.({ block: 'center', behavior: 'auto' });
            field.focus();
            return true;
        } catch (error) {
            reportError('跳转到开场白编辑位置失败。', error);
            return false;
        }
    }

    async function openBoundLorebook(worldName) {
        const name = String(worldName || '').trim();
        if (!name) return false;
        const context = getContext();
        const names = context && typeof context.getWorldInfoNames === 'function'
            ? context.getWorldInfoNames()
            : [];
        if (Array.isArray(names) && names.length && !names.includes(name)) {
            reportError('当前角色绑定的世界书「' + name + '」未在酒馆世界书列表中找到。');
            return false;
        }

        let importError = null;
        try {
            const worldInfoModule = await importHostModule('/scripts/world-info.js');
            if (worldInfoModule && typeof worldInfoModule.openWorldInfoEditor === 'function') {
                worldInfoModule.openWorldInfoEditor(name);
                return true;
            }
            importError = new Error('当前酒馆未提供 openWorldInfoEditor 接口。');
        } catch (error) {
            importError = error;
        }

        // Compatibility fallback for TT builds that expose the native editor DOM
        // but do not expose the world-info module through the same import path.
        const drawer = document.getElementById('WIDrawerIcon');
        const worldInfo = document.getElementById('WorldInfo');
        const worldInfoVisible = !!worldInfo && worldInfo.getClientRects().length > 0
            && window.getComputedStyle(worldInfo).display !== 'none';
        if (drawer && !worldInfoVisible) drawer.click();

        const select = document.getElementById('world_editor_select');
        if (select) {
            const index = Array.isArray(names) ? names.indexOf(name) : -1;
            const option = Array.from(select.options || []).find(item => String(item.textContent || '').trim() === name);
            const value = index >= 0 ? String(index) : (option ? option.value : undefined);
            if (value !== undefined && Array.from(select.options || []).some(item => item.value === value)) {
                select.value = value;
                select.dispatchEvent(new window.Event('change', { bubbles: true }));
                return true;
            }
        }

        reportError('无法打开角色绑定的世界书「' + name + '」。', importError);
        return false;
    }


    function isCharacterFavorite(character) {
        const value = character && character.fav;
        const normalized = String(value ?? '').trim().toLowerCase();
        return value === true || value === 1 || normalized === 'true' || normalized === '1' || normalized === 'yes';
    }

    function getCharacterDescription(character) {
        if (typeof character?.description === 'string') return character.description;
        if (typeof character?.data?.description === 'string') return character.data.description;
        return '';
    }

    async function openCharacterDescriptionEditor(character, preview) {
        const context = getContext();
        const avatar = String(character?.avatar || '').trim();
        if (!avatar) {
            reportError('无法识别目标角色卡，未打开描述编辑器。');
            return false;
        }
        if (!context || typeof context.callGenericPopup !== 'function'
            || !context.POPUP_TYPE || context.POPUP_TYPE.INPUT === undefined
            || typeof context.getRequestHeaders !== 'function') {
            reportError('当前酒馆环境未提供原生文本编辑弹窗或角色保存接口。');
            return false;
        }

        const title = createElement('h3', 'freesia-gallery-description-popup-title',
            '角色描述 · ' + String(character?.name || '未命名角色'));
        const spec = String(character?.spec || character?.data?.spec || '').trim().toLowerCase();
        const isV2Card = /^chara_card_v[2-9]$/.test(spec);
        let saved = false;

        try {
            await context.callGenericPopup(title, context.POPUP_TYPE.INPUT, getCharacterDescription(character), {
                rows: 18,
                wide: true,
                large: true,
                okButton: '保存',
                cancelButton: '取消',
                onOpen: popup => {
                    popup.dlg.classList.add('freesia-gallery-description-editor-popup');
                },
                onClosing: async popup => {
                    if (Number(popup?.result) < 1) return true;
                    const value = String(popup?.value ?? '');
                    const payload = isV2Card
                        ? { avatar, data: { description: value } }
                        : { avatar, description: value };

                    try {
                        const response = await window.fetch('/api/characters/merge-attributes', {
                            method: 'POST',
                            headers: context.getRequestHeaders(),
                            body: JSON.stringify(payload),
                        });
                        if (!response?.ok) {
                            let message = '';
                            try {
                                const body = await response.json();
                                message = String(body?.error || body?.message || '').trim();
                            } catch (error) { /* Some host versions return an empty status response. */ }
                            throw new Error(message || 'HTTP ' + String(response?.status ?? '未知'));
                        }

                        const liveContext = getContext();
                        const liveCharacter = Array.isArray(liveContext?.characters)
                            ? liveContext.characters.find(item => item?.avatar === avatar) || character
                            : character;
                        if (typeof liveContext?.updateCharacterDescription === 'function') {
                            liveContext.updateCharacterDescription(avatar, value, isV2Card);
                        }
                        if (isV2Card) {
                            liveCharacter.data = {
                                ...(liveCharacter.data && typeof liveCharacter.data === 'object' ? liveCharacter.data : {}),
                                description: value,
                            };
                            liveCharacter.description = value;
                        } else {
                            liveCharacter.description = value;
                        }
                        if (state.detailCharacter?.avatar === avatar) state.detailCharacter = liveCharacter;
                        if (preview) preview.value = value || '暂无角色描述';
                        saved = true;
                        return true;
                    } catch (error) {
                        reportError('保存角色描述失败，编辑内容已保留。', error);
                        return false;
                    }
                },
            });
            return saved;
        } catch (error) {
            reportError('打开角色描述编辑器失败。', error);
            return false;
        }
    }

    function getCharacterAttributionLabel(character) {
        const creator = [character?.data?.creator, character?.creator]
            .map(value => String(value ?? '').trim()).find(Boolean);
        if (creator) return { text: '作者：' + creator, title: '角色卡作者：' + creator };
        const rawTags = [
            ...(Array.isArray(character?.data?.tags) ? character.data.tags : []),
            ...(Array.isArray(character?.tags) ? character.tags : []),
        ];
        const tags = [...new Set(rawTags.map(value => String(value ?? '').trim()).filter(Boolean))];
        if (tags.length) return { text: '标签：' + tags.join(' · '), title: '角色卡标签：' + tags.join('、') };
        return { text: '未填写作者/标签', title: '角色卡没有提供作者或标签信息' };
    }

    function getCharacterGreetingEntries(character) {
        const entries = [];
        const firstMessage = typeof character?.first_mes === 'string'
            ? character.first_mes
            : (typeof character?.data?.first_mes === 'string' ? character.data.first_mes : '');
        if (firstMessage.trim()) {
            entries.push({ label: '默认开场白', text: firstMessage, kind: 'default' });
        }
        const rawAlternates = character?.data?.alternate_greetings ?? character?.alternate_greetings;
        const alternates = Array.isArray(rawAlternates)
            ? rawAlternates
            : (typeof rawAlternates === 'string' ? [rawAlternates] : []);
        alternates.forEach((message, index) => {
            if (typeof message === 'string' && message.trim()) {
                entries.push({
                    label: '备选开场白 ' + (index + 1),
                    text: message,
                    kind: 'alternate',
                    alternateIndex: index,
                });
            }
        });
        return entries;
    }

    function waitForNativeCondition(predicate, timeoutMs = 2500) {
        return new Promise(resolve => {
            const startedAt = Date.now();
            let settled = false;
            let timerId = null;
            const finish = result => {
                if (settled) return;
                settled = true;
                if (timerId !== null) window.clearTimeout(timerId);
                resolve(Boolean(result));
            };
            const check = () => {
                if (settled) return;
                try {
                    if (predicate()) {
                        finish(true);
                        return;
                    }
                } catch (error) { /* The host may still be rebuilding its native panel. */ }
                if (Date.now() - startedAt >= timeoutMs) {
                    finish(false);
                    return;
                }
                timerId = window.setTimeout(check, 50);
            };
            check();
        });
    }

    function waitForNativeElement(selector, timeoutMs = 2200) {
        return new Promise(resolve => {
            const existing = document.querySelector(selector);
            if (existing) {
                resolve(existing);
                return;
            }
            if (typeof window.MutationObserver !== 'function' || !document.body) {
                resolve(null);
                return;
            }

            let settled = false;
            let timeoutId = null;
            const observer = new window.MutationObserver(() => {
                const target = document.querySelector(selector);
                if (target) finish(target);
            });
            const finish = target => {
                if (settled) return;
                settled = true;
                observer.disconnect();
                if (timeoutId !== null) window.clearTimeout(timeoutId);
                resolve(target || null);
            };
            observer.observe(document.body, { childList: true, subtree: true });
            timeoutId = window.setTimeout(() => finish(null), timeoutMs);
        });
    }

    function closeAllGreetingsDialogs() {
        for (const popup of [...state.greetingsDialogs]) {
            try {
                if (popup.open && typeof popup.close === 'function') popup.close();
                else popup.removeAttribute('open');
            } catch (error) { /* ignore */ }
            popup.remove();
        }
        state.greetingsDialogs.clear();
    }

    function openGreetingsDialog(character, entries) {
        if (!state.detailRoot || !Array.isArray(entries) || !entries.length || !document.body) return false;
        closeAllGreetingsDialogs();
        const popupTemplate = document.getElementById('popup_template');
        let popup = popupTemplate?.content ? popupTemplate.content.cloneNode(true).querySelector('.popup') : null;
        if (!popup) {
            popup = createElement('dialog', 'popup');
            const body = createElement('div', 'popup-body');
            const content = createElement('div', 'popup-content');
            const header = createElement('h3', 'popup-header');
            content.append(header); body.append(content); popup.append(body);
        }
        popup.classList.add('freesia-gallery-greetings-popup', 'left_aligned_dialogue_popup');
        popup.setAttribute('aria-modal', 'true');
        popup.setAttribute('data-tle-gallery-greetings', '');
        const sequence = ++state.greetingsDialogSequence;
        const titleId = 'freesia-gallery-greetings-title-' + sequence;
        popup.setAttribute('aria-labelledby', titleId);
        const popupContent = popup.querySelector('.popup-content');
        if (!popupContent) {
            popup.remove();
            reportError('当前酒馆的原生弹窗模板不完整，无法打开开场白列表。');
            return false;
        }
        const title = popupContent.querySelector('.popup-header') || createElement('h3', 'popup-header');
        title.id = titleId;
        title.textContent = (character.name || '未命名角色') + ' · 开场白';
        const heading = createElement('div', 'freesia-gallery-greetings-heading');
        const count = createElement('span', 'freesia-gallery-greetings-count', entries.length + ' 条');
        heading.append(title, count);
        const list = createElement('div', 'freesia-gallery-greetings-list');
        list.setAttribute('aria-label', '开场白只读预览列表');

        const close = () => {
            try {
                if (popup.open && typeof popup.close === 'function') popup.close();
                else popup.removeAttribute('open');
            } catch (error) { /* ignore */ }
            popup.remove();
            state.greetingsDialogs.delete(popup);
        };

        entries.forEach(entry => {
            const item = createElement('article', 'freesia-gallery-greeting-item');
            const itemHeading = createElement('div', 'freesia-gallery-greeting-item-heading');
            const label = createElement('div', 'freesia-gallery-greeting-label', entry.label);
            const jumpButton = createElement('button', 'menu_button freesia-gallery-greeting-jump', '跳转');
            jumpButton.type = 'button';
            jumpButton.title = '跳转到酒馆原生编辑器中的' + entry.label;
            jumpButton.setAttribute('aria-label', jumpButton.title);
            jumpButton.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                close();
                void openCharacterGreetingEditor(character.avatar, entry);
            });

            const preview = createElement('textarea', 'text_pole freesia-gallery-greeting-preview');
            preview.readOnly = true;
            preview.rows = 5;
            preview.value = entry.text;
            preview.spellcheck = false;
            preview.setAttribute('aria-label', entry.label + '正文预览');
            preview.setAttribute('aria-readonly', 'true');

            itemHeading.append(label, jumpButton);
            item.append(itemHeading, preview);
            list.append(item);
        });

        // Preview content remains read-only. The jump action only navigates to the native editor.
        popupContent.replaceChildren(heading, list);
        popup.querySelectorAll('.popup-crop-wrap, .popup-input, .popup-inputs, .popup-controls, .popup-button-close').forEach(element => element.remove());
        const footer = createElement('div', 'popup-controls freesia-gallery-greetings-footer');
        const cancelButton = createElement('button', 'menu_button freesia-gallery-greetings-cancel', '取消');
        cancelButton.type = 'button';
        cancelButton.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            close();
        });
        footer.append(cancelButton);
        popup.querySelector('.popup-body')?.append(footer);
        popup.addEventListener('click', event => { if (event.target === popup) close(); });
        popup.addEventListener('cancel', event => { event.preventDefault(); close(); });
        popup.addEventListener('close', () => { popup.remove(); state.greetingsDialogs.delete(popup); }, { once: true });
        state.greetingsDialogs.add(popup);
        document.body.append(popup);
        try {
            if (typeof popup.showModal === 'function') popup.showModal();
            else popup.setAttribute('open', '');
        } catch (error) {
            console.warn('[Freesia Gallery] Native popup could not be opened with showModal().', error);
            popup.setAttribute('open', '');
        }
        return true;
    }

    function renderDetail() {
        if (!state.detailRoot || !state.detailCharacter) return;
        const character = state.detailCharacter;
        const context = getContext();
        const fragment = document.createDocumentFragment();

        const hero = createElement('section', 'freesia-gallery-detail-hero');
        const nativeRow = state.nativeList && Array.from(state.nativeList.querySelectorAll('.recentChat[data-avatar]')).find(row => row.getAttribute('data-avatar') === character.avatar);
        const avatar = createAvatar(
            character.avatar,
            context && typeof context.getThumbnailUrl === 'function' ? context.getThumbnailUrl('avatar', character.avatar) : '',
            character.name,
            nativeRow
        );
        avatar.classList.add('freesia-gallery-detail-avatar');

        const main = createElement('div', 'freesia-gallery-detail-main');
        const heading = createElement('div', 'freesia-gallery-detail-heading');
        const nameHeading = createElement('h2', 'freesia-gallery-detail-name');
        const favorite = isCharacterFavorite(character);
        if (favorite) {
            const favoriteStar = createElement('i', 'fa-solid fa-star fav_on freesia-gallery-detail-favorite');
            favoriteStar.title = '已收藏';
            favoriteStar.setAttribute('aria-label', '已收藏');
            nameHeading.append(favoriteStar);
        }
        const characterName = createElement('span', 'freesia-gallery-character-name', character.name || '未命名角色');
        nameHeading.append(characterName);
        heading.append(nameHeading);

        const lorebook = showLorebook(character, context);
        if (lorebook) {
            heading.append(createNavigationLink(
                'freesia-gallery-lorebook',
                lorebook,
                '打开绑定世界书：' + lorebook,
                () => openBoundLorebook(lorebook)
            ));
        }
        const metadata = createElement('div', 'freesia-gallery-detail-meta');
        const attributionData = getCharacterAttributionLabel(character);
        const attribution = createElement(
            'span',
            'freesia-gallery-detail-meta-status freesia-gallery-detail-attribution',
            attributionData.text
        );
        attribution.title = attributionData.title;
        const greetings = getCharacterGreetingEntries(character);
        const greetingsButton = createElement(
            'button',
            'menu_button freesia-gallery-greetings-button',
            greetings.length ? '开场白 ' + greetings.length : '暂无开场白'
        );
        greetingsButton.type = 'button';
        greetingsButton.disabled = greetings.length === 0;
        greetingsButton.title = greetings.length
            ? '查看该角色已有的全部开场白'
            : '当前角色没有可读取的开场白';
        greetingsButton.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            openGreetingsDialog(character, greetings);
        });
        metadata.append(attribution, greetingsButton);

        const descriptionWrap = createElement('div', 'freesia-gallery-description-wrap');
        const description = createElement('textarea', 'text_pole freesia-gallery-description');
        description.readOnly = true;
        description.rows = 3;
        description.setAttribute('aria-label', '角色描述');
        description.spellcheck = false;
        const currentDescription = getCharacterDescription(character);
        description.value = currentDescription || '暂无角色描述';

        const nativeDescription = document.getElementById('description_textarea');
        if (nativeDescription && nativeDescription.className) {
            // Reuse native classes for theme styling, but never inherit its fixed height or inline sizing.
            description.className = nativeDescription.className + ' freesia-gallery-description';
        }

        const descriptionEditButton = createElement('button', 'freesia-gallery-description-edit');
        descriptionEditButton.type = 'button';
        descriptionEditButton.title = '放大查看与编辑角色描述';
        descriptionEditButton.setAttribute('aria-label', '放大查看与编辑角色描述');
        descriptionEditButton.append(createElement('i', 'fa-solid fa-expand'));
        descriptionEditButton.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            if (descriptionEditButton.disabled) return;
            descriptionEditButton.disabled = true;
            void openCharacterDescriptionEditor(character, description).finally(() => {
                if (descriptionEditButton.isConnected) descriptionEditButton.disabled = false;
            });
        });
        descriptionWrap.append(description, descriptionEditButton);

        main.append(heading, metadata, descriptionWrap);
        hero.append(avatar, main);
        fragment.append(hero);

        const chatHeader = createElement('div', 'freesia-gallery-detail-chat-header');
        chatHeader.append(createNavigationLink(
            'freesia-gallery-detail-chat-count',
            state.detailChats.length + ' 个聊天',
            '打开当前角色的全部聊天文件',
            function () {
                setPage('files');
                renderFiles();
            }
        ));
        fragment.append(chatHeader);

        const sessions = createElement('div', 'recentChatList freesia-gallery-session-list');
        if (!state.detailChats.length) {
            sessions.append(createElement('div', 'freesia-gallery-empty', '这个角色还没有聊天文件。'));
        } else {
            state.detailChats.slice(0, 3).forEach((chat, index) => sessions.append(createDetailSession(chat, index)));
        }
        fragment.append(sessions);
        state.detailRoot.replaceChildren(fragment);
    }

    function renderFiles() {
        if (!state.filesRoot) return;
        const fragment = document.createDocumentFragment();
        const toolbar = createElement('div', 'freesia-gallery-files-toolbar');
        const search = createElement('input', 'text_pole freesia-gallery-file-search');
        search.type = 'search';
        search.placeholder = '搜索聊天文件名称或内容';
        search.value = state.fileSearch;
        const count = createElement('small', '', state.detailChats.length + ' 个聊天文件');
        toolbar.append(search, count);
        fragment.append(toolbar);

        const list = createElement('div', 'recentChatList freesia-gallery-file-list');
        const query = state.fileSearch.trim().toLocaleLowerCase();
        const filtered = state.detailChats.filter(chat => !query
            || chat.chatName.toLocaleLowerCase().includes(query)
            || chat.preview.toLocaleLowerCase().includes(query));

        if (!filtered.length) {
            list.append(createElement('div', 'freesia-gallery-empty', query ? '没有匹配的聊天文件。' : '没有聊天文件。'));
        } else {
            filtered.forEach(function (chat) {
                list.append(createNativeSessionCard(chat, chat.chatName, -1, 'file'));
            });
        }

        fragment.append(list);
        state.filesRoot.replaceChildren(fragment);
        const input = state.filesRoot.querySelector('.freesia-gallery-file-search');
        if (input) {
            input.addEventListener('input', function () {
                state.fileSearch = input.value;
                const cursor = input.selectionStart;
                renderFiles();
                const nextInput = state.filesRoot.querySelector('.freesia-gallery-file-search');
                if (nextInput) {
                    nextInput.focus();
                    try { nextInput.setSelectionRange(cursor, cursor); } catch (error) { /* ignore */ }
                }
            });
        }
    }

    function scheduleRefresh(delay) {
        if (!state.started || !state.enabled || !state.panel || state.page !== 'gallery'
            || state.panel.classList.contains(NATIVE_CLASS)) return;
        if (state.refreshTimer) window.clearTimeout(state.refreshTimer);
        state.refreshTimer = window.setTimeout(function () {
            state.refreshTimer = null;
            void refresh();
        }, Number.isFinite(delay) ? delay : 180);
    }

    function mountPanel(panel) {
        const welcomeRecent = panel.querySelector('.welcomeRecent');
        if (!welcomeRecent) return;
        const nativeList = Array.from(welcomeRecent.children).find(element =>
            element.classList.contains('recentChatList') && !element.classList.contains(GRID_CLASS)
        );
        if (!nativeList) return;

        state.panel = panel;
        state.welcomeRecent = welcomeRecent;
        state.nativeList = nativeList;
        state.nativeTitle = panel.querySelector('.recentChatsTitle');
        state.originalTitle = state.nativeTitle ? state.nativeTitle.textContent : 'Recent Chats';
        state.layoutSettings = readGallerySettings(getContext());
        state.galleryPage = 0;
        state.resizeHandler = function () {
            syncResponsiveLayoutControls();
            if (state.page === 'gallery' && state.grid && state.panel && !state.panel.classList.contains(NATIVE_CLASS)) {
                renderGallery(state.galleryGroups, state.source, state.lastError);
            }
        };
        window.addEventListener('resize', state.resizeHandler, { passive: true });

        const grid = createElement('div', 'recentChatList ' + GRID_CLASS);
        grid.setAttribute('role', 'list');
        nativeList.insertAdjacentElement('afterend', grid);
        state.grid = grid;

        const pagination = createElement('div', 'freesia-gallery-pagination');
        grid.insertAdjacentElement('afterend', pagination);
        state.paginationRoot = pagination;

        const detailRoot = createElement('section', 'freesia-gallery-detail');
        const filesRoot = createElement('section', 'freesia-gallery-files');
        welcomeRecent.append(detailRoot, filesRoot);
        state.detailRoot = detailRoot;
        state.filesRoot = filesRoot;

        const headerTitle = panel.querySelector('.welcomeHeaderTitle');
        if (headerTitle) {
            const titleGroup = createElement('div', 'freesia-gallery-title-group');
            const galleryTitle = createElement('span', 'freesia-gallery-title', '记录预览');
            titleGroup.append(galleryTitle);
            const nativeVersion = headerTitle.querySelector('.welcomeHeaderVersionDisplay');
            if (nativeVersion) titleGroup.append(nativeVersion.cloneNode(true));
            headerTitle.insertBefore(titleGroup, headerTitle.firstChild);
            state.titleGroup = titleGroup;
            state.title = galleryTitle;
            createViewToggle(headerTitle);
        }

        const header = panel.querySelector('.welcomeHeader');
        if (header) {
            createBackButton(header);
            const summary = createElement('small', 'freesia-gallery-summary', '');
            const shortcuts = header.querySelector('.welcomeShortcuts');
            header.insertBefore(summary, shortcuts || null);
            state.summary = summary;
        }

        panel.classList.add(ACTIVE_CLASS);
        state.page = 'gallery';
        setPage('gallery');
        void refresh();
    }

    function unmountPanel() {
        if (state.refreshTimer) window.clearTimeout(state.refreshTimer);
        state.refreshTimer = null;
        if (state.resizeHandler) {
            window.removeEventListener('resize', state.resizeHandler);
            state.resizeHandler = null;
        }
        if (state.requestController) {
            try { state.requestController.abort(); } catch (error) { /* ignore */ }
        }
        state.requestController = null;
        state.generation += 1;
        state.refreshPromise = null;
        state.refreshQueued = false;
        state.abortRetryCount = 0;
        state.lastRenderError = null;
        if (state.countObserver) state.countObserver.disconnect();
        state.countObserver = null;

        if (state.grid) state.grid.remove();
        if (state.paginationRoot) state.paginationRoot.remove();
        if (state.detailRoot) state.detailRoot.remove();
        if (state.filesRoot) state.filesRoot.remove();
        if (state.viewToggle) state.viewToggle.remove();
        if (state.backButton) state.backButton.remove();
        if (state.summary) state.summary.remove();
        if (state.titleGroup) state.titleGroup.remove();
        if (state.panel) {
            state.panel.classList.remove(ACTIVE_CLASS, NATIVE_CLASS, ...PAGE_CLASSES);
        }

        state.panel = null;
        state.welcomeRecent = null;
        state.nativeList = null;
        state.grid = null;
        state.paginationRoot = null;
        state.detailRoot = null;
        state.filesRoot = null;
        state.title = null;
        state.titleGroup = null;
        state.nativeTitle = null;
        state.originalTitle = null;
        state.backButton = null;
        state.viewToggle = null;
        state.viewToggleIcon = null;
        state.summary = null;
        state.page = 'gallery';
        state.galleryPage = 0;
        state.galleryGroups = [];
        state.galleryBaseOrder = new Map();
        state.selectedAvatar = '';
        state.detailCharacter = null;
        state.detailChats = [];
        state.fileSearch = '';
    }

    const isMessageNode = node => node?.nodeType === 1 && node.matches('.mes');
    const isInsideMessage = node => node?.nodeType === 1 && Boolean(node.closest('.mes'));

    function findWelcomeShell(node) {
        if (node?.nodeType !== 1 || isInsideMessage(node)) return null;
        if (node.matches('.welcomePanel')) return node;
        // A wrapper may host the native welcome shell on TT. Never treat
        // message HTML (e.g. a regex template) as native homepage UI.
        for (const panel of node.querySelectorAll('.welcomePanel')) {
            if (!isInsideMessage(panel)) return panel;
        }
        return null;
    }

    function findChatWelcomeShell(root) {
        // Direct ST message rows are not candidates; don't descend into their
        // potentially huge rendered content. Keep nested non-message wrappers.
        for (const child of root?.children || []) {
            if (child.classList.contains('welcomePanel') && !isMessageNode(child)) return child;
        }
        for (const child of root?.children || []) {
            if (isMessageNode(child)) continue;
            const panel = findWelcomeShell(child);
            if (panel) return panel;
        }
        return null;
    }

    function syncPanel() {
        if (!state.started || !state.enabled || typeof document === 'undefined') return false;
        const root = document.getElementById('chat');
        const panel = findChatWelcomeShell(root);
        const recent = panel?.querySelector('.welcomeRecent') || null;
        const nativeList = recent && Array.from(recent.children).find(element =>
            element.classList.contains('recentChatList') && !element.classList.contains(GRID_CLASS));
        // ST/TT may insert the welcome shell first, replace #chat entirely, or
        // reuse the same shell and rebuild its children. Object identity alone
        // is not a sufficient mounting contract.
        const healthy = panel && panel === state.panel && recent === state.welcomeRecent &&
            nativeList === state.nativeList && panel.classList.contains(ACTIVE_CLASS) &&
            state.grid?.parentNode === recent && state.paginationRoot?.parentNode === recent &&
            state.detailRoot?.parentNode === recent && state.filesRoot?.parentNode === recent &&
            (!panel.querySelector('.welcomeHeaderTitle') || panel.contains(state.titleGroup)) &&
            (!panel.querySelector('.welcomeHeader') || (panel.contains(state.backButton) && panel.contains(state.summary)));
        if (healthy) {
            if (state.page === 'gallery' && state.grid?.childElementCount === 0) scheduleRefresh(180);
            return false;
        }
        if (state.panel) unmountPanel();
        state.pendingPanel = panel;
        if (!panel || !recent || !nativeList) return false;
        mountPanel(panel);
        state.pendingPanel = null;
        return true;
    }

    function observeChatRoot() {
        if (!state.started || typeof document === 'undefined' || !window.MutationObserver) return false;
        const chatRoot = document.getElementById('chat');
        if (state.waitObserver && chatRoot === state.observedChatRoot) return syncPanel();
        state.observer?.disconnect();
        state.waitObserver?.disconnect();
        state.observer = null;
        state.waitObserver = null;
        state.observedChatRoot = chatRoot;

        // Watch only the root's ancestor chain for replacement. The broad
        // subtree wait is used solely while #chat does not exist.
        state.waitObserver = new window.MutationObserver(() => {
            if (!state.started) return;
            if (document.getElementById('chat') !== state.observedChatRoot) observeChatRoot();
        });
        if (!chatRoot) {
            state.waitObserver.observe(document.body || document.documentElement, { childList: true, subtree: true });
            return syncPanel();
        }
        for (let ancestor = chatRoot.parentNode; ancestor; ancestor = ancestor.parentNode) {
            state.waitObserver.observe(ancestor, { childList: true });
        }

        const contains = (node, element) => Boolean(element && (node === element || node.contains?.(element)));
        const isNativeStructure = node => node.nodeType === 1 &&
            (node.matches('.welcomeRecent, .recentChatList:not(.freesia-gallery-grid), .welcomeHeader, .welcomeHeaderTitle') ||
             node.querySelector?.('.welcomeRecent, .recentChatList:not(.freesia-gallery-grid), .welcomeHeader, .welcomeHeaderTitle'));
        // Observe direct #chat children; only native non-message branches need
        // subtree observation for the delayed/rebuilt welcome panel. An ST
        // message's streaming/regex DOM mutations must never wake Gallery Home.
        const bindBranches = () => {
            state.observer.disconnect();
            state.observer.observe(chatRoot, { childList: true });
            for (const child of chatRoot.children) {
                if (!isMessageNode(child)) state.observer.observe(child, { childList: true, subtree: true });
            }
        };
        state.observer = new window.MutationObserver(records => {
            if (!state.started) return;
            if (document.getElementById('chat') !== chatRoot) { observeChatRoot(); return; }
            let changed = false;
            let departed = false;
            let rebind = false;
            for (const record of records) {
                // Nested host wrappers can also contain messages (e.g. a
                // virtualizer). Ignore mutations inside those rows as well.
                if (isInsideMessage(record.target)) continue;
                const removed = Array.from(record.removedNodes).filter(node => node.nodeType === 1 && !isMessageNode(node));
                const added = Array.from(record.addedNodes).filter(node => node.nodeType === 1 && !isMessageNode(node));
                if (record.target === chatRoot && (removed.length || added.length)) rebind = true;
                if (!removed.length && !added.length) continue;
                if (removed.some(node => contains(node, state.panel))) departed = true;
                if (departed || added.some(findWelcomeShell) || removed.some(findWelcomeShell)) changed = true;
                const panel = state.panel || state.pendingPanel;
                if (!panel || !(record.target === panel || panel.contains(record.target))) continue;
                if (state.pendingPanel || added.some(isNativeStructure) ||
                    removed.some(node => [state.welcomeRecent, state.nativeList, state.grid,
                        state.paginationRoot, state.detailRoot, state.filesRoot, state.titleGroup,
                        state.backButton, state.summary].some(element => contains(node, element)))) changed = true;
            }
            // Rebind before reconciliation: the old detached branch must no
            // longer retain a registration, and fresh delayed children need
            // observing before mountPanel modifies the new shell.
            if (rebind) bindBranches();
            // A shell can be detached and reinserted within a single mutation
            // batch. Clear old detail state and pending requests in that case.
            if (departed && state.panel) unmountPanel();
            if (changed) syncPanel();
        });
        bindBranches();
        return syncPanel();
    }

    function subscribeContextEvents() {
        if (!hostBridge.chatContext || typeof hostBridge.chatContext.subscribeEvents !== 'function') return;
        const unsubscribe = hostBridge.chatContext.subscribeEvents(
            ['APP_READY', 'CHAT_CHANGED', 'CHAT_RENAMED', 'CHAT_DELETED', 'CHARACTER_RENAMED', 'CHARACTER_DELETED'],
            () => {
                // The native event may arrive before or after the home DOM.
                // Always reconcile first, even when no panel is mounted.
                const mounted = observeChatRoot();
                if (!mounted) scheduleRefresh(220);
            }
        );
        state.eventCleanups.push(unsubscribe);
    }

    function start() {
        if (state.started || !state.enabled || typeof document === 'undefined') return api;
        state.started = true;
        if (!document.getElementById(STYLE_ID)) {
            const style = createElement('style');
            style.id = STYLE_ID;
            style.textContent = CSS;
            (document.head || document.documentElement).append(style);
        }
        observeChatRoot();
        observeNativeSettingsPopups();
        subscribeContextEvents();
        return api;
    }

    function stop() {
        state.started = false;
        if (state.settingsPopupObserver) state.settingsPopupObserver.disconnect();
        state.settingsPopupObserver = null;
        clearNativeSettingsPopup();
        closeAllGreetingsDialogs();
        if (state.observer) state.observer.disconnect();
        if (state.waitObserver) state.waitObserver.disconnect();
        state.observer = null;
        state.waitObserver = null;
        state.observedChatRoot = null;
        state.pendingPanel = null;
        if (state.refreshTimer) window.clearTimeout(state.refreshTimer);
        state.refreshTimer = null;
        state.eventCleanups.forEach(cleanup => {
            try { cleanup(); } catch (error) { /* ignore */ }
        });
        state.eventCleanups = [];
        unmountPanel();
        const style = document.getElementById(STYLE_ID);
        if (style) style.remove();
        return true;
    }

    const api = {
        version: VERSION,
        start: start,
        stop: stop,
        refresh: refresh,
        toggleView: toggleView,
        setEnabled: function (enabled) {
            const next = Boolean(enabled);
            if (state.enabled === next) return next;
            state.enabled = next;
            if (!next) stop();
            else start();
            return next;
        },
        openDetail: openDetail,
        openFiles: function () { setPage('files'); renderFiles(); },
        getSettings: function () { return Object.assign({}, state.settings); },
        getLayoutSettings: function () { return Object.assign({}, state.layoutSettings); },
        setLayoutSettings: function (settings) {
            if (!settings || typeof settings !== 'object') return false;
            const columns = parseInt(settings.columns, 10);
            const rows = parseInt(settings.rows, 10);
            const displayMode = settings.displayMode;
            if (settings.columns !== undefined && ![2, 3, 4].includes(columns)) return false;
            if (settings.rows !== undefined && (!Number.isInteger(rows) || rows < 1 || rows > MAX_GALLERY_ROWS)) return false;
            if (settings.displayMode !== undefined && !['chatted', 'all'].includes(displayMode)) return false;
            const displayModeChanged = settings.displayMode !== undefined && displayMode !== state.layoutSettings.displayMode;
            state.layoutSettings = {
                columns: settings.columns === undefined ? state.layoutSettings.columns : columns,
                rows: settings.rows === undefined ? state.layoutSettings.rows : rows,
                displayMode: settings.displayMode === undefined ? state.layoutSettings.displayMode : displayMode,
            };
            syncResponsiveLayoutControls();
            if (state.columnsSelect) state.columnsSelect.value = String(state.layoutSettings.columns);
            if (state.rowsSelect) state.rowsSelect.value = String(state.layoutSettings.rows);
            if (state.displayModeSelect) state.displayModeSelect.value = state.layoutSettings.displayMode;
            state.galleryPage = 0;
            saveGallerySettings();
            if (displayModeChanged && state.panel) void refresh();
            else renderGallery(state.galleryGroups, state.source, state.lastError);
            return Object.assign({}, state.layoutSettings);
        },
        getPage: function () { return state.page; },
        getDiagnostics: function () {
            return Object.freeze({
                started: state.started,
                enabled: state.enabled,
                page: state.page,
                source: state.source,
                generation: state.generation,
                groupCount: state.galleryGroups.length,
                gridChildCount: state.grid?.childElementCount ?? null,
                gridConnected: Boolean(state.grid?.isConnected),
                panelConnected: Boolean(state.panel?.isConnected),
                requestInFlight: Boolean(state.refreshPromise),
                requestAborted: Boolean(state.requestController?.signal?.aborted),
                refreshQueued: state.refreshQueued,
                abortRetryCount: state.abortRetryCount,
                renderErrorCount: Number(state.grid?.dataset?.renderErrors || 0),
                lastRenderError: state.lastRenderError?.message || null,
                lastFetchError: state.lastError?.message || null,
            });
        },
        _groupCharacterChats: groupCharacterChats,
        _groupFallbackChats: groupFallbackChats,
        _orderPinnedCharacters: orderPinnedCharacters,
    };

    return api;
}

export function createGalleryHomeModule(context) {
    if (context?.apiVersion !== 3) throw new Error('Gallery Home requires Core API v3.');
    const host = context.services.get('host');
    const chatContext = context.services.get('chat-context');
    if (!host?.hostWindow || !host?.hostDocument || !host.getGalleryHomeContext ||
        !host.fetchGalleryHome || !host.emitGalleryHomeEvent || !host.importGalleryHomeHostModule ||
        !chatContext?.subscribeEvents) {
        throw new Error('Gallery Home 缺少 Core API v3 宿主或聊天事件能力。');
    }

    const moduleWindow = Object.create(host.hostWindow);
    const toastr = Object.freeze({
        error: (message, title) => host.notify('error', message, title || '记录预览'),
        success: (message, title) => host.notify('success', message, title || '记录预览'),
    });
    Object.defineProperties(moduleWindow, {
        fetch: { enumerable: true, value: (path, init) => host.fetchGalleryHome(path, init) },
        confirm: { enumerable: true, value: host.confirm },
        prompt: { enumerable: true, value: host.prompt },
        toastr: { enumerable: true, value: toastr },
    });

    const instance = createTLEGalleryHome(moduleWindow, host.hostDocument, {
        getGalleryHomeContext: host.getGalleryHomeContext,
        fetchGalleryHome: host.fetchGalleryHome,
        emitGalleryHomeEvent: host.emitGalleryHomeEvent,
        importGalleryHomeHostModule: host.importGalleryHomeHostModule,
        chatContext,
    });
    const legacyEnabled = host.getLegacyStorageItem('tle.home.recordPreview.enabled');
    if (legacyEnabled === 'false') instance.setEnabled(false);
    instance.start();
    return {
        api: Object.freeze({
            version: instance.version,
            setEnabled: enabled => instance.setEnabled(enabled),
            getDiagnostics: () => instance.getDiagnostics(),
        }),
        dispose: () => instance.stop(),
    };
}
