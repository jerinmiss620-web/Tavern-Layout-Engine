// TLE Chat Fade Engine — authoritative source for Core fallback and remote module.
// Preserves wallpaper mirroring, CSS-only theme backgrounds, observer rebinding and local settings.
function createTLEChatFadeEngine(HOST_WIN, HOST_DOC, options = {}) {
  if (!HOST_WIN || !HOST_DOC) throw new Error('Chat Fade requires a host window and document.');
  const CHAT_FADE_ENABLED_KEY = 'tle.chatFade.enabled';
  const CHAT_FADE_BOTTOM_PADDING_KEY = 'tle.chatFade.bottomPadding';
  const STYLE_ID = 'tle-chat-fade-engine-style';
  const STYLE_TEXT = "/* Optional Fade Engine: active only when the user enables 渐隐侠. */\n#chat.tle-chat-fade-active:not(.tle-chat-fade-glass-safe) {\n  --tle-chat-fade-edge: clamp(28px, 8vh, 76px);\n  -webkit-mask-image: linear-gradient(\n    to bottom,\n    transparent 0,\n    #000 var(--tle-chat-fade-edge),\n    #000 calc(100% - var(--tle-chat-fade-edge)),\n    transparent 100%\n  ) !important;\n  mask-image: linear-gradient(\n    to bottom,\n    transparent 0,\n    #000 var(--tle-chat-fade-edge),\n    #000 calc(100% - var(--tle-chat-fade-edge)),\n    transparent 100%\n  ) !important;\n  -webkit-mask-repeat: no-repeat !important;\n  mask-repeat: no-repeat !important;\n  -webkit-mask-size: 100% 100% !important;\n  mask-size: 100% 100% !important;\n  mask-mode: alpha;\n}\n\n/* Optional latest-message clearance. Applied only while 渐隐侠 is enabled and its sub-option is checked. */\n#chat.tle-chat-fade-bottom-padding {\n  padding-block-end: 35px !important;\n}\n\n/*\n * Wallpaper mirror is painted by a free #chat pseudo-element.\n * It never creates a DOM child, so TT's bounded ChatSurface projection stays owned by TT.\n */\n#chat.tle-chat-fade-active.tle-chat-fade-pseudo-before::before,\n#chat.tle-chat-fade-active.tle-chat-fade-pseudo-after::after {\n  content: \"\" !important;\n  position: sticky !important;\n  inset-block-start: 0 !important;\n  order: -2147483648 !important;\n  display: block !important;\n  flex: 0 0 auto !important;\n  align-self: flex-start !important;\n  box-sizing: border-box !important;\n  width: var(--tle-chat-fade-wallpaper-width, 0px) !important;\n  height: var(--tle-chat-fade-wallpaper-height, 0px) !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  margin-block: 0 calc(-1 * var(--tle-chat-fade-wallpaper-height, 0px)) !important;\n  margin-inline: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  overflow: hidden !important;\n  transform: translate(\n    var(--tle-chat-fade-wallpaper-left, 0px),\n    var(--tle-chat-fade-wallpaper-top, 0px)\n  ) !important;\n  z-index: -1 !important;\n  pointer-events: none !important;\n  contain: none !important;\n  background-color: var(--tle-chat-fade-wallpaper-color, transparent) !important;\n  background-image: var(--tle-chat-fade-wallpaper-image, none) !important;\n  background-size: var(--tle-chat-fade-wallpaper-size, auto) !important;\n  background-position: var(--tle-chat-fade-wallpaper-position, 0 0) !important;\n  background-repeat: var(--tle-chat-fade-wallpaper-repeat, repeat) !important;\n  background-attachment: var(--tle-chat-fade-wallpaper-attachment, scroll) !important;\n  background-origin: var(--tle-chat-fade-wallpaper-origin, padding-box) !important;\n  background-clip: var(--tle-chat-fade-wallpaper-clip, border-box) !important;\n  background-blend-mode: var(--tle-chat-fade-wallpaper-blend, normal) !important;\n  filter: var(--tle-chat-fade-wallpaper-filter, none) !important;\n  opacity: var(--tle-chat-fade-wallpaper-opacity, 1) !important;\n  mix-blend-mode: var(--tle-chat-fade-wallpaper-mix, normal) !important;\n}\n\n/* Grid/row layouts use a fixed pseudo-layer and are clipped to the chat viewport. */\n#chat.tle-chat-fade-active.tle-chat-fade-fixed.tle-chat-fade-pseudo-before::before,\n#chat.tle-chat-fade-active.tle-chat-fade-fixed.tle-chat-fade-pseudo-after::after {\n  position: fixed !important;\n  inset: auto !important;\n  left: var(--tle-chat-fade-wallpaper-left, 0px) !important;\n  top: var(--tle-chat-fade-wallpaper-top, 0px) !important;\n  width: var(--tle-chat-fade-wallpaper-width, 0px) !important;\n  height: var(--tle-chat-fade-wallpaper-height, 0px) !important;\n  margin: 0 !important;\n  transform: none !important;\n  clip-path: inset(\n    var(--tle-chat-fade-clip-top, 0px)\n    var(--tle-chat-fade-clip-right, 0px)\n    var(--tle-chat-fade-clip-bottom, 0px)\n    var(--tle-chat-fade-clip-left, 0px)\n  ) !important;\n}\n\n/* Only used when both theme pseudo-elements are occupied and #chat has no image of its own. */\n#chat.tle-chat-fade-active.tle-chat-fade-background-fallback {\n  background-image: var(--tle-chat-fade-wallpaper-image, none) !important;\n  background-size: var(--tle-chat-fade-wallpaper-size, auto) !important;\n  background-position: var(--tle-chat-fade-wallpaper-position, 0 0) !important;\n  background-repeat: var(--tle-chat-fade-wallpaper-repeat, no-repeat) !important;\n  background-attachment: fixed !important;\n  background-origin: var(--tle-chat-fade-wallpaper-origin, padding-box) !important;\n  background-clip: var(--tle-chat-fade-wallpaper-clip, border-box) !important;\n  background-blend-mode: var(--tle-chat-fade-wallpaper-blend, normal) !important;\n}\n/* Glass-safe fade: mask the background replica, never the chat or its descendants. */\n.tle-chat-fade-edge-overlay {\n  position: fixed !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  pointer-events: none !important;\n  user-select: none !important;\n  z-index: 1 !important;\n  -webkit-mask-repeat: no-repeat !important;\n  mask-repeat: no-repeat !important;\n  -webkit-mask-mode: alpha;\n  mask-mode: alpha;\n}\n";
  let chatFadeEnabled = Boolean(options.enabled);
  let chatFadeBottomPaddingEnabled = options.bottomPaddingEnabled !== false;
  const state = {
    destroyed: false,
    get panel() {
      try { return typeof options.getPanel === 'function' ? options.getPanel() : null; }
      catch { return null; }
    },
    chatFade: {
      active: false, chat: null, paddingChat: null, bg1: null, bgCustom: null, pseudo: null,
      renderMode: null, backgroundSource: null, edgeOverlay: null,
      wallpaperObserver: null, wallpaperParentObserver: null, wallpaperThemeObserver: null,
      wallpaperParent: null, customWallpaperParent: null, themeSurface: null, resizeObserver: null, resizeChat: null,
      wallpaperRaf: 0,
    },
  };

  function ensureStyle() {
    let style = HOST_DOC.getElementById(STYLE_ID);
    if (!style) {
      style = HOST_DOC.createElement('style');
      style.id = STYLE_ID;
      style.textContent = STYLE_TEXT;
      (HOST_DOC.head || HOST_DOC.documentElement).appendChild(style);
    }
    return style;
  }

  function removeStyle() {
    HOST_DOC.getElementById(STYLE_ID)?.remove();
  }

  // Optional Fade Engine. No mask, mirror DOM, or wallpaper observer is created
  // unless the user explicitly enables this feature in the TLE settings panel.
  const CHAT_FADE_CLASS = 'tle-chat-fade-active';
  const GLASS_SAFE_CLASS = 'tle-chat-fade-glass-safe';
  const CHAT_FADE_BOTTOM_PADDING_CLASS = 'tle-chat-fade-bottom-padding';

  function setChatFadeStatus(message) {
    const status = state.panel?.querySelector('[data-tle-fade-status]');
    if (status && status.textContent !== message) status.textContent = message;
  }

  function getChatFadeChat() {
    return HOST_DOC.getElementById('chat');
  }

  function getChatFadeBg1() {
    return HOST_DOC.getElementById('bg1');
  }

  function chatFadeAlphaOf(color) {
    const value = String(color || '').trim();
    if (!value || value === 'transparent') return 0;
    const match = value.match(/\/\s*([0-9.]+)(%?)\s*\)$/)
      || (/^rgba?\(/i.test(value) && value.split(',').length === 4 ? value.match(/,\s*([0-9.]+)(%?)\s*\)$/) : null);
    return match ? Number(match[1]) / (match[2] ? 100 : 1) : 1;
  }

  function chatFadeIsTransparentColor(color) {
    const value = String(color || '').trim();
    return !value || value === 'transparent' || chatFadeAlphaOf(value) < 0.01;
  }

  function chatFadeHasPaintedBackground(style) {
    if (!style) return false;
    const image = String(style.backgroundImage || '').trim();
    const hasImage = Boolean(image && image !== 'none');
    const hasColor = !chatFadeIsTransparentColor(style.backgroundColor);
    return hasImage || hasColor;
  }

  // 主题明确设置 CSS 背景图（包括渐变）时优先透出主题背景，不复制壁纸镜像覆盖主题。
  function getChatFadePageBackground() {
    const elements = [HOST_DOC.body, HOST_DOC.documentElement];
    for (const element of elements) {
      if (!element) continue;
      let style;
      try {
        style = HOST_WIN.getComputedStyle(element);
      } catch {
        continue;
      }
      if (chatFadeHasPaintedBackground(style)) return { element, style };
    }
    return null;
  }

  function chatFadeSelectBackgroundMode(hasWallpaperImage, pageBackground, hasWallpaperSurface = hasWallpaperImage) {
    const pageHasImage = Boolean(
      pageBackground?.style?.backgroundImage &&
      pageBackground.style.backgroundImage !== 'none'
    );
    // Wallpaper images still win over default document tints; a color-only #bg1
    // must not conceal a deliberate solid-color CSS theme background.
    if (pageHasImage) return 'page';
    if (hasWallpaperImage) return 'wallpaper';
    if (pageBackground) return 'page';
    if (hasWallpaperSurface) return 'wallpaper';
    return 'none';
  }

  const CHAT_FADE_PSEUDO_BEFORE_CLASS = 'tle-chat-fade-pseudo-before';
  const CHAT_FADE_PSEUDO_AFTER_CLASS = 'tle-chat-fade-pseudo-after';
  const CHAT_FADE_FIXED_CLASS = 'tle-chat-fade-fixed';
  const CHAT_FADE_BACKGROUND_FALLBACK_CLASS = 'tle-chat-fade-background-fallback';
  const CHAT_FADE_WALLPAPER_VARIABLES = Object.freeze([
    '--tle-chat-fade-wallpaper-image',
    '--tle-chat-fade-wallpaper-size',
    '--tle-chat-fade-wallpaper-position',
    '--tle-chat-fade-wallpaper-repeat',
    '--tle-chat-fade-wallpaper-attachment',
    '--tle-chat-fade-wallpaper-origin',
    '--tle-chat-fade-wallpaper-clip',
    '--tle-chat-fade-wallpaper-color',
    '--tle-chat-fade-wallpaper-blend',
    '--tle-chat-fade-wallpaper-filter',
    '--tle-chat-fade-wallpaper-opacity',
    '--tle-chat-fade-wallpaper-mix',
    '--tle-chat-fade-wallpaper-left',
    '--tle-chat-fade-wallpaper-top',
    '--tle-chat-fade-wallpaper-width',
    '--tle-chat-fade-wallpaper-height',
    '--tle-chat-fade-clip-top',
    '--tle-chat-fade-clip-right',
    '--tle-chat-fade-clip-bottom',
    '--tle-chat-fade-clip-left',
  ]);

  function stopChatFadeWallpaperObservers() {
    state.chatFade.wallpaperObserver?.disconnect();
    state.chatFade.wallpaperObserver = null;
    state.chatFade.wallpaperParentObserver?.disconnect();
    state.chatFade.wallpaperParentObserver = null;
    state.chatFade.wallpaperThemeObserver?.disconnect();
    state.chatFade.wallpaperThemeObserver = null;
    state.chatFade.resizeObserver?.disconnect();
    state.chatFade.resizeObserver = null;
    state.chatFade.resizeChat = null;
    state.chatFade.wallpaperParent = null;
    state.chatFade.customWallpaperParent = null;
    state.chatFade.themeSurface = null;
    state.chatFade.bg1 = null;
    state.chatFade.bgCustom = null;
    state.chatFade.backgroundSource = null;

    if (state.chatFade.wallpaperRaf) {
      HOST_WIN.cancelAnimationFrame(state.chatFade.wallpaperRaf);
      state.chatFade.wallpaperRaf = 0;
    }
  }

  function clearChatFadeWallpaperVariables(chat) {
    if (!chat) return;
    for (const property of CHAT_FADE_WALLPAPER_VARIABLES) {
      if (chat.style.getPropertyValue(property)) chat.style.removeProperty(property);
    }
  }

  function syncChatFadeBottomPadding() {
    const chat = getChatFadeChat();
    const previous = state.chatFade.paddingChat;
    if (previous && previous !== chat) previous.classList.remove(CHAT_FADE_BOTTOM_PADDING_CLASS);
    if (chat) {
      const enabled = chatFadeEnabled && chatFadeBottomPaddingEnabled;
      if (chat.classList.contains(CHAT_FADE_BOTTOM_PADDING_CLASS) !== enabled) {
        chat.classList.toggle(CHAT_FADE_BOTTOM_PADDING_CLASS, enabled);
      }
    }
    state.chatFade.paddingChat = chat || null;
  }

  function clearChatFadeBottomPadding() {
    state.chatFade.paddingChat?.classList.remove(CHAT_FADE_BOTTOM_PADDING_CLASS);
    getChatFadeChat()?.classList.remove(CHAT_FADE_BOTTOM_PADDING_CLASS);
    state.chatFade.paddingChat = null;
  }

  function setChatFadeBottomPaddingEnabled(enabled) {
    chatFadeBottomPaddingEnabled = Boolean(enabled);
    try {
      HOST_WIN.localStorage.setItem(CHAT_FADE_BOTTOM_PADDING_KEY, String(chatFadeBottomPaddingEnabled));
    } catch {}
    const input = state.panel?.querySelector('[data-tle-setting="chat-fade-bottom-padding"]');
    if (input) input.checked = chatFadeBottomPaddingEnabled;
    syncChatFadeBottomPadding();
  }

  function clearChatFadeVisual(preserveWallpaperVariablesFor = null) {
    state.chatFade.edgeOverlay?.remove();
    state.chatFade.edgeOverlay = null;
    const chats = new Set([state.chatFade.chat, getChatFadeChat()]);
    for (const chat of chats) {
      if (!chat) continue;
      chat.classList.remove(
        CHAT_FADE_CLASS,
        GLASS_SAFE_CLASS,
        CHAT_FADE_PSEUDO_BEFORE_CLASS,
        CHAT_FADE_PSEUDO_AFTER_CLASS,
        CHAT_FADE_FIXED_CLASS,
        CHAT_FADE_BACKGROUND_FALLBACK_CLASS
      );
      if (chat !== preserveWallpaperVariablesFor) clearChatFadeWallpaperVariables(chat);
    }
    state.chatFade.active = false;
    state.chatFade.chat = null;
    state.chatFade.pseudo = null;
    state.chatFade.renderMode = null;
    state.chatFade.backgroundSource = null;
  }

  function chatFadePseudoIsFree(chat, pseudo) {
    try {
      const style = HOST_WIN.getComputedStyle(chat, '::' + pseudo);
      const content = String(style?.content || '').trim();
      return !content || content === 'none' || content === 'normal';
    } catch {
      return false;
    }
  }

  function chatFadeHasFixedContainingBlock(chat) {
    let current = chat;
    while (current && current !== HOST_DOC.documentElement) {
      const style = HOST_WIN.getComputedStyle(current);
      const backdrop = style.backdropFilter || style.webkitBackdropFilter || 'none';
      if (
        (style.transform || 'none') !== 'none'
        || (style.perspective || 'none') !== 'none'
        || (style.filter || 'none') !== 'none'
        || backdrop !== 'none'
        || /paint|layout|strict|content/.test(style.contain || '')
        || /\b(transform|perspective|filter)\b/.test(style.willChange || '')
      ) return true;
      current = current.parentElement;
    }
    return false;
  }

  function setChatFadeWallpaperVariables(chat, bgCss, sourceImg, geometry, mode) {
    let image = bgCss.backgroundImage;
    let size = bgCss.backgroundSize;
    let position = bgCss.backgroundPosition;
    let repeat = bgCss.backgroundRepeat;
    let attachment = bgCss.backgroundAttachment;
    let origin = bgCss.backgroundOrigin;
    let clip = bgCss.backgroundClip;
    let color = bgCss.backgroundColor;
    let blend = bgCss.backgroundBlendMode;

    if ((!image || image === 'none') && sourceImg) {
      const rawUrl = String(sourceImg.currentSrc || sourceImg.src || '');
      const safeUrl = rawUrl.replace(/["\\\n\r]/g, '\\$&');
      image = 'url("' + safeUrl + '")';
      const imageStyle = HOST_WIN.getComputedStyle(sourceImg);
      const objectFit = imageStyle.objectFit || 'cover';
      size = objectFit === 'fill'
        ? '100% 100%'
        : (objectFit === 'none' ? 'auto' : (objectFit === 'scale-down' ? 'contain' : objectFit));
      position = imageStyle.objectPosition || '50% 50%';
      repeat = 'no-repeat';
      attachment = 'scroll';
      origin = 'border-box';
      clip = 'border-box';
    }

    const chatRect = geometry.chatRect;
    const bgRect = geometry.bgRect;
    let left;
    let top;
    let clipTop = 0;
    let clipRight = 0;
    let clipBottom = 0;
    let clipLeft = 0;

    if (mode === 'sticky') {
      const borderLeft = Number.parseFloat(geometry.chatCss.borderLeftWidth) || 0;
      const borderTop = Number.parseFloat(geometry.chatCss.borderTopWidth) || 0;
      const paddingLeft = Number.parseFloat(geometry.chatCss.paddingLeft) || 0;
      const paddingTop = Number.parseFloat(geometry.chatCss.paddingTop) || 0;
      left = bgRect.left - (chatRect.left + borderLeft + paddingLeft);
      top = bgRect.top - (chatRect.top + borderTop + paddingTop);
    } else {
      left = bgRect.left;
      top = bgRect.top;
      clipTop = Math.max(0, chatRect.top - bgRect.top);
      clipRight = Math.max(0, bgRect.right - chatRect.right);
      clipBottom = Math.max(0, bgRect.bottom - chatRect.bottom);
      clipLeft = Math.max(0, chatRect.left - bgRect.left);
    }

    const values = [
      ['--tle-chat-fade-wallpaper-image', image || 'none'],
      ['--tle-chat-fade-wallpaper-size', size || 'auto'],
      ['--tle-chat-fade-wallpaper-position', position || '0 0'],
      ['--tle-chat-fade-wallpaper-repeat', repeat || 'repeat'],
      ['--tle-chat-fade-wallpaper-attachment', attachment || 'scroll'],
      ['--tle-chat-fade-wallpaper-origin', origin || 'padding-box'],
      ['--tle-chat-fade-wallpaper-clip', clip || 'border-box'],
      ['--tle-chat-fade-wallpaper-color', color || 'transparent'],
      ['--tle-chat-fade-wallpaper-blend', blend || 'normal'],
      ['--tle-chat-fade-wallpaper-filter', bgCss.filter || 'none'],
      ['--tle-chat-fade-wallpaper-opacity', bgCss.opacity || '1'],
      ['--tle-chat-fade-wallpaper-mix', bgCss.mixBlendMode || 'normal'],
      ['--tle-chat-fade-wallpaper-left', left + 'px'],
      ['--tle-chat-fade-wallpaper-top', top + 'px'],
      ['--tle-chat-fade-wallpaper-width', bgRect.width + 'px'],
      ['--tle-chat-fade-wallpaper-height', bgRect.height + 'px'],
      ['--tle-chat-fade-clip-top', clipTop + 'px'],
      ['--tle-chat-fade-clip-right', clipRight + 'px'],
      ['--tle-chat-fade-clip-bottom', clipBottom + 'px'],
      ['--tle-chat-fade-clip-left', clipLeft + 'px'],
    ];
    for (const [property, value] of values) {
      const nextValue = String(value);
      if (chat.style.getPropertyValue(property) !== nextValue) {
        chat.style.setProperty(property, nextValue);
      }
    }
  }

  function bindChatFadeWallpaperSync(bg1 = getChatFadeBg1()) {
    const chat = getChatFadeChat();
    const hasResizeObserver = typeof HOST_WIN.ResizeObserver === 'function';
    const parent = bg1?.parentElement || null;
    const bgCustom = HOST_DOC.getElementById('bg_custom');
    const customParent = bgCustom?.parentElement || null;
    const hostSurface = HOST_DOC.getElementById('sheld');
    const resizeBindingReady = !hasResizeObserver
      || Boolean(state.chatFade.resizeObserver && state.chatFade.resizeChat === chat);
    const wallpaperBindingReady = (bg1 || bgCustom)
      ? Boolean(state.chatFade.wallpaperObserver)
      : !state.chatFade.wallpaperObserver;
    const parentBindingReady = (parent || customParent)
      ? Boolean(state.chatFade.wallpaperParentObserver)
      : !state.chatFade.wallpaperParentObserver;
    const themeBindingReady = Boolean(state.chatFade.wallpaperThemeObserver);

    if (state.chatFade.bg1 === bg1 && state.chatFade.bgCustom === bgCustom &&
        state.chatFade.wallpaperParent === parent && state.chatFade.customWallpaperParent === customParent &&
        state.chatFade.themeSurface === hostSurface &&
        wallpaperBindingReady &&
        parentBindingReady &&
        resizeBindingReady &&
        themeBindingReady) return;

    state.chatFade.wallpaperObserver?.disconnect();
    state.chatFade.wallpaperParentObserver?.disconnect();
    state.chatFade.wallpaperThemeObserver?.disconnect();
    state.chatFade.resizeObserver?.disconnect();
    state.chatFade.wallpaperObserver = null;
    state.chatFade.wallpaperParentObserver = null;
    state.chatFade.wallpaperThemeObserver = null;
    state.chatFade.resizeObserver = null;
    state.chatFade.resizeChat = null;
    state.chatFade.bg1 = bg1 || null;
    state.chatFade.bgCustom = bgCustom || null;
    state.chatFade.wallpaperParent = parent;
    state.chatFade.customWallpaperParent = customParent;
    state.chatFade.themeSurface = hostSurface || null;

    if (bg1 || bgCustom) {
      const observer = new HOST_WIN.MutationObserver(scheduleChatFadeWallpaperSync);
      const options = {
        attributes: true,
        attributeFilter: ['style', 'class', 'src', 'srcset'],
        childList: true,
        subtree: true,
      };
      for (const layer of new Set([bg1, bgCustom].filter(Boolean))) observer.observe(layer, options);
      state.chatFade.wallpaperObserver = observer;
    }

    if (parent || customParent) {
      const parentObserver = new HOST_WIN.MutationObserver(() => {
        const currentBg = getChatFadeBg1();
        const currentCustom = HOST_DOC.getElementById('bg_custom');
        if (currentBg !== state.chatFade.bg1 || currentCustom !== state.chatFade.bgCustom ||
          (currentBg?.parentElement || null) !== state.chatFade.wallpaperParent ||
          (currentCustom?.parentElement || null) !== state.chatFade.customWallpaperParent) {
          bindChatFadeWallpaperSync(currentBg);
          scheduleChatFadeWallpaperSync();
        }
      });
      for (const node of new Set([parent, customParent].filter(Boolean))) parentObserver.observe(node, { childList: true });
      state.chatFade.wallpaperParentObserver = parentObserver;
    }

    // Observe page-level theme backgrounds independently from #bg1. This keeps
    // CSS-only themes working even when no wallpaper layer exists.
    const themeAncestors = new Set([HOST_DOC.documentElement, HOST_DOC.body].filter(Boolean));
    if (hostSurface) themeAncestors.add(hostSurface);
    for (const start of [parent, customParent]) {
      for (let ancestor = start; ancestor; ancestor = ancestor.parentElement) {
        themeAncestors.add(ancestor);
        if (ancestor === HOST_DOC.documentElement) break;
      }
    }

    const isStylesheetNode = node => node?.nodeType === 1 && (
      node.tagName === 'STYLE'
      || (node.tagName === 'LINK' && node.relList?.contains('stylesheet'))
    );
    // A temporary stylesheet that only pauses message animations/transitions
    // or clears message backdrop-filter cannot change the chat box, its
    // pseudo ownership, or the page wallpaper. Some scroll guards insert
    // and remove precisely these sheets at scroll boundaries. Treating every
    // insertion as a theme change tears down and rebuilds the entire mask.
    // This is a deliberately narrow allowlist, NOT a general CSS parser:
    // unknown selectors, at-rules, values, or declarations still refresh.
    // Edits to an existing sheet still refresh, since its OLD rules may
    // have affected the theme. Only whole-sheet insertions/removals qualify.
    const isMessageOnlyVisualSheet = node => {
      if (node?.tagName !== 'STYLE') return false;
      const text = node.textContent || '';
      if (!text.length || text.length > 4096) return false;
      const rules = text.trim().split('}');
      if (rules.length < 2 || rules.pop().trim()) return false;
      const messageSelector = /^#chat\s*>\s*\.mes(?::not\(\.[\w-]+\))?(?:\s+\.[\w-]+)*$/;
      const visualDeclaration = /^(?:(?:transition|(?:-webkit-)?backdrop-filter)\s*:\s*none|animation-play-state\s*:\s*paused)\s*(?:!important)?$/i;
      return rules.every(rule => {
        const parts = rule.split('{');
        if (parts.length !== 2) return false;
        const selectors = parts[0].split(',').map(value => value.trim());
        const declarations = parts[1].split(';').map(value => value.trim()).filter(Boolean);
        return selectors.every(selector => messageSelector.test(selector))
          && declarations.length > 0
          && declarations.every(declaration => visualDeclaration.test(declaration));
      });
    };
    const containsStylesheetNode = node => isStylesheetNode(node)
      ? !isMessageOnlyVisualSheet(node)
      : Boolean(node?.querySelector?.('style, link[rel~="stylesheet"]'));
    const containsWallpaperNode = node => node?.nodeType === 1 && (
      node.id === 'bg1' || node.id === 'bg_custom'
      || Boolean(node.querySelector?.('#bg1, #bg_custom'))
    );
    const containsHostSurfaceNode = node => node?.nodeType === 1 && (
      node.id === 'sheld' || Boolean(node.querySelector?.('#sheld'))
    );

    const themeObserver = new HOST_WIN.MutationObserver(records => {
      const relevant = records.some(record => {
        if (record.type === 'attributes' && themeAncestors.has(record.target)) return true;

        const target = record.target?.nodeType === 1
          ? record.target
          : record.target?.parentElement;
        if (isStylesheetNode(target)) return true;

        const changedNodes = [...record.addedNodes, ...record.removedNodes];
        if ((record.target === HOST_DOC.body || record.target === hostSurface) && record.type === 'childList') {
          if (changedNodes.some(node => containsWallpaperNode(node) || containsHostSurfaceNode(node) || containsStylesheetNode(node))) return true;
        }
        return changedNodes.some(containsStylesheetNode);
      });
      if (relevant) scheduleChatFadeWallpaperSync();
    });

    for (const ancestor of themeAncestors) {
      const options = {
        attributes: true,
        attributeFilter: ['class', 'style', 'data-theme', 'data-theme-name', 'data-theme-mode'],
      };
      if (ancestor === HOST_DOC.body || ancestor === parent || ancestor === customParent) options.childList = true;
      if (ancestor === hostSurface) options.childList = true;
      themeObserver.observe(ancestor, options);
    }
    if (HOST_DOC.head) {
      themeObserver.observe(HOST_DOC.head, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['href', 'rel', 'disabled', 'media'],
        characterData: true,
      });
    }
    state.chatFade.wallpaperThemeObserver = themeObserver;

    if (hasResizeObserver) {
      const resizeObserver = new HOST_WIN.ResizeObserver(scheduleChatFadeWallpaperSync);
      for (const layer of new Set([bg1, bgCustom].filter(Boolean))) resizeObserver.observe(layer);
      if (chat) resizeObserver.observe(chat);
      state.chatFade.resizeObserver = resizeObserver;
      state.chatFade.resizeChat = chat;
    }
  }

  function hasChatThemeGlass(chat, chatCss) {
    const hasBlur = css => {
      const value = String(css?.backdropFilter || css?.webkitBackdropFilter || '').trim();
      return value && value !== 'none' && !/^blur\(0(?:px)?\)$/.test(value);
    };
    if (hasBlur(chatCss)) return true;
    // Native ST themes can apply blur even before any message has been mounted.
    const blurStrength = Number.parseFloat(chatCss.getPropertyValue?.('--SmartThemeBlurStrength'));
    if (blurStrength > 0) return true;
    let inspected = 0;
    for (let el = chat.lastElementChild, i = 0; el && i < 12 && inspected < 2; el = el.previousElementSibling, i++) {
      if (!el.classList?.contains('mes')) continue;
      inspected++;
      for (const target of [el, el.querySelector('.mes_block'), el.querySelector('.mes_text'), el.querySelector('.mesAvatarWrapper')]) {
        if (target && hasBlur(HOST_WIN.getComputedStyle(target))) return true;
      }
    }
    return false;
  }

  function preserveGlassWithoutFade(chat) {
    clearChatFadeVisual();
    state.chatFade.chat = chat;
    state.chatFade.renderMode = 'glass-safe-preserve';
    setChatFadeStatus('渐隐侠：当前主题毛玻璃已保留；无法确认实际背景层，暂不绘制渐隐，不覆盖壁纸或主题颜色。');
    return false;
  }

  function isVisiblePaintLayer(style) {
    return style && style.display !== 'none' && style.visibility !== 'hidden'
      && style.visibility !== 'collapse' && Number(style.opacity || '1') > 0;
  }

  function hasPaintedPseudo(element) {
    if (!element) return false;
    return ['::before', '::after'].some(pseudo => {
      const css = HOST_WIN.getComputedStyle(element, pseudo);
      const content = String(css?.content || '').trim();
      return isVisiblePaintLayer(css) && content && content !== 'none' && content !== 'normal'
        && (chatFadeHasPaintedBackground(css) || /url\(/i.test(content));
    });
  }

  function resolveGlassBackground(chat, chatCss, bg1, pageBackground) {
    // Unlike the original transparent mask, the edge replica must reproduce
    // the *visible* surface, not a lower CSS canvas. Never cover a wallpaper
    // with html/body colors or gradients just because those rules exist.
    if (chatFadeHasPaintedBackground(chatCss)) return null;
    for (let parent = chat.parentElement; parent && parent !== HOST_DOC.body && parent !== HOST_DOC.documentElement; parent = parent.parentElement) {
      const css = HOST_WIN.getComputedStyle(parent);
      if (chatFadeHasPaintedBackground(css) || hasPaintedPseudo(parent)) return null;
    }
    const native = [];
    for (const element of new Set([bg1, HOST_DOC.getElementById('bg_custom')].filter(Boolean))) {
      const style = HOST_WIN.getComputedStyle(element);
      if (!isVisiblePaintLayer(style)) continue;
      const sourceImg = element.querySelector('img');
      const hasImage = Boolean(sourceImg?.currentSrc || sourceImg?.src);
      const cssImage = Boolean(style.backgroundImage && style.backgroundImage !== 'none');
      const pseudo = hasPaintedPseudo(element);
      if (!chatFadeHasPaintedBackground(style) && !hasImage && !pseudo) continue;
      const rect = element.getBoundingClientRect();
      if (!(rect.width > 0 && rect.height > 0)) continue;
      let ancestorVisible = true;
      let composite = false;
      for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
        const ancestorStyle = HOST_WIN.getComputedStyle(ancestor);
        if (!isVisiblePaintLayer(ancestorStyle)) { ancestorVisible = false; break; }
        if (Number(ancestorStyle.opacity || '1') !== 1 ||
            (ancestorStyle.filter || 'none') !== 'none' ||
            (ancestorStyle.mixBlendMode || 'normal') !== 'normal' ||
            (ancestorStyle.transform || 'none') !== 'none') composite = true;
      }
      if (ancestorVisible) native.push({element, style, rect, sourceImg: hasImage ? sourceImg : null, cssImage, pseudo, composite});
    }
    // If custom and default wallpapers are simultaneously painted, their
    // composite cannot be inferred from a single image. Fail closed.
    if (native.length) {
      if (native.length !== 1) return null;
      const layer = native[0];
      const bodyCss = HOST_WIN.getComputedStyle(HOST_DOC.body);
      if (chatFadeHasPaintedBackground(bodyCss) && Number(layer.style.zIndex) < 0) return null;
      if (layer.pseudo || layer.composite || (!layer.cssImage && !layer.sourceImg)
          || (layer.cssImage && layer.sourceImg)
          || Number(layer.style.opacity || '1') !== 1
          || (layer.style.transform || 'none') !== 'none') return null;
      if (layer.sourceImg) {
        const rect = layer.sourceImg.getBoundingClientRect();
        if (Math.abs(rect.left - layer.rect.left) > 1 || Math.abs(rect.top - layer.rect.top) > 1
          || Math.abs(rect.width - layer.rect.width) > 1 || Math.abs(rect.height - layer.rect.height) > 1
          || !isVisiblePaintLayer(HOST_WIN.getComputedStyle(layer.sourceImg))) return null;
      }
      return {...layer, mode: 'wallpaper'};
    }
    // Only a simple, unambiguous CSS canvas can be copied. Theme decorations,
    // two stacked painted roots, and an independent chat background must not
    // be replaced with a guessed color or a different image.
    if (!pageBackground || hasPaintedPseudo(HOST_DOC.body) || hasPaintedPseudo(HOST_DOC.documentElement)
      || chatFadeHasPaintedBackground(chatCss)) return null;
    const {element, style} = pageBackground;
    const other = element === HOST_DOC.body ? HOST_DOC.documentElement : HOST_DOC.body;
    if (other && chatFadeHasPaintedBackground(HOST_WIN.getComputedStyle(other))) return null;
    let rect = element.getBoundingClientRect();
    if (element === HOST_DOC.documentElement || String(style.backgroundAttachment).split(',').every(v => v.trim() === 'fixed')) {
      const width = HOST_DOC.documentElement.clientWidth || HOST_WIN.innerWidth;
      const height = HOST_DOC.documentElement.clientHeight || HOST_WIN.innerHeight;
      if (width > 0 && height > 0) rect = {left: 0, top: 0, right: width, bottom: height, width, height};
    }
    return {element, style, rect, sourceImg: null, mode: 'page'};
  }

  function applyGlassSafeFade(chat, bg1, source, sourceStyle, sourceRect, sourceImg, mode) {
    // A mask on #chat makes it a Backdrop Root. Nested message/avatar blur can
    // then no longer sample the original page. Mask only an independent paint
    // layer at the edges instead; do not insert children in the chat surface.
    const chatRect = chat.getBoundingClientRect();
    const parent = chat.parentElement;
    const fallback = () => preserveGlassWithoutFade(chat);
    if (!parent || !sourceRect || !(sourceRect.width > 0 && sourceRect.height > 0)
      || !(chatRect.width > 0 && chatRect.height > 0)
      || (sourceStyle.filter && sourceStyle.filter !== 'none')
      || (sourceStyle.opacity && Number(sourceStyle.opacity) !== 1)
      || (sourceStyle.mixBlendMode && sourceStyle.mixBlendMode !== 'normal')
      || (sourceStyle.transform && sourceStyle.transform !== 'none')
      || (sourceStyle.clipPath && sourceStyle.clipPath !== 'none')
      || (sourceStyle.maskImage && sourceStyle.maskImage !== 'none')
      || chatFadeHasFixedContainingBlock(parent)) return fallback();
    const left = chatRect.left - sourceRect.left;
    const top = chatRect.top - sourceRect.top;
    // If the selected background does not cover the viewport, don't create a
    // visibly mismatched or partially clipped replica.
    if (left < -1 || top < -1 || chatRect.right > sourceRect.right + 1 || chatRect.bottom > sourceRect.bottom + 1) return fallback();

    if (state.chatFade.chat !== chat || state.chatFade.renderMode !== 'glass-safe-overlay') clearChatFadeVisual();
    let overlay = state.chatFade.edgeOverlay;
    if (!overlay || overlay.parentElement !== parent) {
      overlay?.remove();
      overlay = HOST_DOC.createElement('div');
      overlay.className = 'tle-chat-fade-edge-overlay';
      overlay.setAttribute('aria-hidden', 'true');
      parent.appendChild(overlay);
      state.chatFade.edgeOverlay = overlay;
    }
    let image = sourceStyle.backgroundImage || 'none';
    let size = sourceStyle.backgroundSize || 'auto';
    let position = sourceStyle.backgroundPosition || '0 0';
    let repeat = sourceStyle.backgroundRepeat || 'repeat';
    let attachment = sourceStyle.backgroundAttachment || 'scroll';
    if (image === 'none' && sourceImg) {
      const url = String(sourceImg.currentSrc || sourceImg.src || '');
      if (!url) return fallback();
      image = 'url(' + JSON.stringify(url) + ')';
      const imgStyle = HOST_WIN.getComputedStyle(sourceImg);
      const fit = imgStyle.objectFit || 'cover';
      size = fit === 'fill' ? '100% 100%' : (fit === 'none' ? 'auto' : (fit === 'scale-down' ? 'contain' : fit));
      position = imgStyle.objectPosition || '50% 50%';
      repeat = 'no-repeat';
      attachment = 'scroll';
    }
    const edge = 'clamp(28px, 8vh, 76px)';
    const gradient = 'linear-gradient(to bottom, #000 0, transparent ' + edge + ', transparent calc(100% - ' + edge + '), #000 100%)';
    const values = {
      left: sourceRect.left + 'px', top: sourceRect.top + 'px', width: sourceRect.width + 'px', height: sourceRect.height + 'px',
      'background-image': image, 'background-size': size, 'background-position': position, 'background-repeat': repeat,
      'background-attachment': attachment,
      // Native photo replicas never substitute any underlying theme color.
      'background-color': mode === 'wallpaper' ? 'transparent' : (sourceStyle.backgroundColor || 'transparent'),
      'clip-path': 'inset(' + Math.max(0, top) + 'px ' + Math.max(0, sourceRect.right - chatRect.right) + 'px '
        + Math.max(0, sourceRect.bottom - chatRect.bottom) + 'px ' + Math.max(0, left) + 'px)',
      'background-origin': sourceStyle.backgroundOrigin || 'padding-box', 'background-clip': sourceStyle.backgroundClip || 'border-box',
      'background-blend-mode': sourceStyle.backgroundBlendMode || 'normal',
      'mask-image': gradient, '-webkit-mask-image': gradient,
      'mask-size': chatRect.width + 'px ' + chatRect.height + 'px', '-webkit-mask-size': chatRect.width + 'px ' + chatRect.height + 'px',
      'mask-position': left + 'px ' + top + 'px', '-webkit-mask-position': left + 'px ' + top + 'px',
    };
    for (const [property, value] of Object.entries(values)) {
      if (overlay.style.getPropertyValue(property) !== value) overlay.style.setProperty(property, value, 'important');
    }
    if (!chat.classList.contains(GLASS_SAFE_CLASS)) chat.classList.add(GLASS_SAFE_CLASS);
    if (!chat.classList.contains(CHAT_FADE_CLASS)) chat.classList.add(CHAT_FADE_CLASS);
    state.chatFade.chat = chat;
    state.chatFade.bg1 = bg1 || null;
    state.chatFade.active = true;
    state.chatFade.backgroundSource = mode;
    state.chatFade.renderMode = 'glass-safe-overlay';
    setChatFadeStatus('渐隐侠已启用：主题毛玻璃兼容模式，仅在上下边缘绘制独立渐隐层，保留消息与头像的原始毛玻璃。');
    return true;
  }

  function createChatFadeMirror() {
    if (!chatFadeEnabled || state.destroyed) return false;
    syncChatFadeBottomPadding();

    const chat = getChatFadeChat();
    const bg1 = getChatFadeBg1();

    if (!chat) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠已开启，等待聊天区域加载。');
      return false;
    }

    bindChatFadeWallpaperSync(bg1);

    const chatCss = HOST_WIN.getComputedStyle(chat);
    const pageBackground = getChatFadePageBackground();
    if (hasChatThemeGlass(chat, chatCss)) {
      const maskSupported = Boolean(
        HOST_WIN.CSS?.supports?.('mask-image', 'linear-gradient(to bottom, transparent, black)') ||
        HOST_WIN.CSS?.supports?.('-webkit-mask-image', 'linear-gradient(to bottom, transparent, black)')
      );
      const paint = maskSupported ? resolveGlassBackground(chat, chatCss, bg1, pageBackground) : null;
      if (!paint) return preserveGlassWithoutFade(chat);
      return applyGlassSafeFade(chat, bg1, paint.element, paint.style, paint.rect, paint.sourceImg, paint.mode);
    }
    if (state.chatFade.renderMode === 'glass-safe-overlay' || state.chatFade.renderMode === 'glass-safe-preserve') clearChatFadeVisual();

    // CSS image/gradient themes always win. Avoid reading an unused wallpaper
    // layer (especially its geometry) on every settings/navigation refresh.
    const pageHasImage = Boolean(pageBackground?.style?.backgroundImage
      && pageBackground.style.backgroundImage !== 'none');
    const bgCss = bg1 && !pageHasImage ? HOST_WIN.getComputedStyle(bg1) : null;
    const backgroundImage = String(bgCss?.backgroundImage || 'none');
    const hasBgImage = Boolean(backgroundImage && backgroundImage !== 'none');
    const sourceImg = bgCss ? bg1.querySelector('img') : null;
    const hasSourceImg = Boolean(sourceImg && (sourceImg.currentSrc || sourceImg.src));
    const hasBgColor = bgCss ? !chatFadeIsTransparentColor(bgCss.backgroundColor) : false;
    // No wallpaper can be mirrored from a hidden, transparent, or empty
    // layer. Do not flush layout just to measure an unusable background.
    const canMirrorBg = Boolean(
      bg1 &&
      bgCss &&
      bgCss.display !== 'none' &&
      bgCss.visibility !== 'hidden' &&
      Number(bgCss.opacity) > 0 &&
      (hasBgImage || hasSourceImg || hasBgColor)
    );
    const bgRect = canMirrorBg ? bg1.getBoundingClientRect() : null;
    const bgLayerVisible = Boolean(bgRect && bgRect.width > 0 && bgRect.height > 0);
    const hasWallpaperImage = bgLayerVisible && (hasBgImage || hasSourceImg);
    const hasWallpaperSurface = hasWallpaperImage || (bgLayerVisible && hasBgColor);
    const backgroundMode = chatFadeSelectBackgroundMode(hasWallpaperImage, pageBackground, hasWallpaperSurface);
    const maskSupported = Boolean(
      HOST_WIN.CSS?.supports?.('mask-image', 'linear-gradient(to bottom, transparent, black)') ||
      HOST_WIN.CSS?.supports?.('-webkit-mask-image', 'linear-gradient(to bottom, transparent, black)')
    );

    if (backgroundMode === 'none') {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠暂不可用：当前没有可镜像的 #bg1 壁纸，也未检测到 html/body 主题 CSS 背景。未改变聊天显示。');
      return false;
    }
    if (!maskSupported) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠暂不可用：当前浏览器不支持 CSS Mask。未改变聊天显示。');
      return false;
    }

    // An active CSS-only mask follows the live chat box automatically.
    // Theme notifications still re-evaluate the actual computed backgrounds,
    // but an unchanged page mask does not require a layout measurement.
    const activePageMask = backgroundMode === 'page' && state.chatFade.active
      && state.chatFade.backgroundSource === 'page' && state.chatFade.chat === chat
      && chat.classList.contains(CHAT_FADE_CLASS) && chatCss.display !== 'none' && chatCss.visibility !== 'hidden';
    const chatRect = activePageMask ? null : chat.getBoundingClientRect();
    if (!activePageMask && !(chatRect.width > 0 && chatRect.height > 0)) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠正在等待聊天区域完成布局。');
      return false;
    }

    if (backgroundMode === 'page') {
      const chatHasNativeBackground = !chatFadeIsTransparentColor(chatCss.backgroundColor)
        || (chatCss.backgroundImage && chatCss.backgroundImage !== 'none');

      // A native page-background mask has no wallpaper variables or pseudo
      // ownership to release. Keep the unchanged active mask mounted.
      if (state.chatFade.chat !== chat || state.chatFade.backgroundSource !== 'page' || !state.chatFade.active) {
        clearChatFadeVisual();
      }
      if (!chat.classList.contains(CHAT_FADE_CLASS)) chat.classList.add(CHAT_FADE_CLASS);
      state.chatFade.chat = chat;
      state.chatFade.bg1 = bg1 || null;
      state.chatFade.active = true;
      state.chatFade.pseudo = null;
      state.chatFade.backgroundSource = 'page';
      const pageElement = pageBackground.element === HOST_DOC.body ? 'body' : 'html';

      if (chatHasNativeBackground) {
        state.chatFade.renderMode = 'page-background-mask-only';
        setChatFadeStatus('渐隐侠已启用：检测到 ' + pageElement + ' 主题 CSS 背景，但 #chat 自身也有背景装饰；仅应用上下透明渐隐，不替换主题背景。');
      } else {
        state.chatFade.renderMode = 'page-background';
        setChatFadeStatus('渐隐侠已启用：当前使用 ' + pageElement + ' 主题 CSS 背景，仅启用透明渐隐；不复制渐变或绘制壁纸镜像。');
      }
      return true;
    }

    if (!bg1 || !bgCss || !bgRect) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠暂不可用：未找到可用的 #bg1 壁纸层。未改变聊天显示。');
      return false;
    }

    const transparentChat = chatFadeIsTransparentColor(chatCss.backgroundColor);
    if (!transparentChat) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠暂不可用：当前主题的 #chat 背景不透明。未改变聊天显示。');
      return false;
    }

    // Release our pseudo/background classes to test theme ownership, but retain
    // private wallpaper values on the same chat until the new mode is decided.
    // The variable writer below changes only values that actually changed.
    clearChatFadeVisual(state.chatFade.chat === chat && state.chatFade.backgroundSource === 'wallpaper' ? chat : null);

    const beforeFree = chatFadePseudoIsFree(chat, 'before');
    const afterFree = !beforeFree && chatFadePseudoIsFree(chat, 'after');
    const pseudo = beforeFree ? 'before' : (afterFree ? 'after' : null);
    const display = chatCss.display || '';
    const flexColumn = display.includes('flex') && chatCss.flexDirection === 'column';
    const gridLayout = display === 'grid' || display === 'inline-grid';
    const rtlLayout = chatCss.direction === 'rtl';
    const afterNeedsFixed = pseudo === 'after' && !flexColumn;
    const fixedMode = gridLayout || (display.includes('flex') && !flexColumn) || rtlLayout || afterNeedsFixed;
    const fixedContainingBlock = fixedMode && chatFadeHasFixedContainingBlock(chat);

    if (pseudo && !fixedContainingBlock) {
      setChatFadeWallpaperVariables(
        chat,
        bgCss,
        hasBgImage ? null : sourceImg,
        { bgRect, chatRect, chatCss },
        fixedMode ? 'fixed' : 'sticky'
      );
      chat.classList.add(
        CHAT_FADE_CLASS,
        pseudo === 'before' ? CHAT_FADE_PSEUDO_BEFORE_CLASS : CHAT_FADE_PSEUDO_AFTER_CLASS
      );
      if (fixedMode) chat.classList.add(CHAT_FADE_FIXED_CLASS);
      state.chatFade.chat = chat;
      state.chatFade.bg1 = bg1;
      state.chatFade.active = true;
      state.chatFade.pseudo = pseudo;
      state.chatFade.backgroundSource = 'wallpaper';
      state.chatFade.renderMode = fixedMode ? 'fixed-pseudo' : 'sticky-pseudo';
      setChatFadeStatus('渐隐侠已启用：CSS 伪元素壁纸镜像、上下透明渐隐及主题毛玻璃采样均已运行；未向 #chat 插入节点。');
      return true;
    }

    const fallbackSafe = chatCss.backgroundImage === 'none'
      && bgCss.filter === 'none'
      && bgCss.opacity === '1'
      && bgCss.mixBlendMode === 'normal';

    if (fallbackSafe) {
      setChatFadeWallpaperVariables(
        chat,
        bgCss,
        hasBgImage ? null : sourceImg,
        { bgRect, chatRect, chatCss },
        'fixed'
      );
      chat.classList.add(CHAT_FADE_CLASS, CHAT_FADE_BACKGROUND_FALLBACK_CLASS);
      state.chatFade.chat = chat;
      state.chatFade.bg1 = bg1;
      state.chatFade.active = true;
      state.chatFade.pseudo = null;
      state.chatFade.backgroundSource = 'wallpaper';
      state.chatFade.renderMode = 'background-fallback';
      setChatFadeStatus('渐隐侠已启用：当前主题无法安全使用伪元素，已改用透明聊天背景绘制壁纸；未覆盖主题装饰或插入节点。');
      return true;
    }

    clearChatFadeWallpaperVariables(chat);
    chat.classList.add(CHAT_FADE_CLASS);
    state.chatFade.chat = chat;
    state.chatFade.bg1 = bg1;
    state.chatFade.active = true;
    state.chatFade.pseudo = null;
    state.chatFade.backgroundSource = 'wallpaper';
    state.chatFade.renderMode = 'mask-only';
    setChatFadeStatus('渐隐遮罩已启用；当前主题无法安全使用 #chat 伪元素或背景回退。为保护主题装饰，暂不绘制壁纸镜像。');
    return true;
  }

  function scheduleChatFadeWallpaperSync() {
    if (!chatFadeEnabled || state.destroyed || state.chatFade.wallpaperRaf) return;

    state.chatFade.wallpaperRaf = HOST_WIN.requestAnimationFrame(() => {
      state.chatFade.wallpaperRaf = 0;
      if (!chatFadeEnabled || state.destroyed) return;

      const currentBg = getChatFadeBg1();
      const currentCustom = HOST_DOC.getElementById('bg_custom');
      if (currentBg !== state.chatFade.bg1 || currentCustom !== state.chatFade.bgCustom ||
          (currentBg && currentBg.parentElement !== state.chatFade.wallpaperParent) ||
          (currentCustom && currentCustom.parentElement !== state.chatFade.customWallpaperParent)) {
        bindChatFadeWallpaperSync(currentBg);
      }

      createChatFadeMirror();
    });
  }

  function scheduleChatFadeRefresh() {
    // Core refresh and wallpaper/theme/resize notifications share one frame.
    scheduleChatFadeWallpaperSync();
  }

  function refreshForChatLifecycle() {
    const chat = getChatFadeChat();
    // Page masks follow the live box without wallpaper geometry. Reloading
    // messages inside the same active chat does not change their ownership.
    // Theme/resize signals and an actual chat-root replacement still refresh.
    if (state.chatFade.active && state.chatFade.backgroundSource === 'page'
      && state.chatFade.chat === chat && chat?.classList.contains(CHAT_FADE_CLASS)) {
      const themeGlass = hasChatThemeGlass(chat, HOST_WIN.getComputedStyle(chat));
      if (themeGlass === chat.classList.contains(GLASS_SAFE_CLASS)) return;
    }
    scheduleChatFadeRefresh();
  }

  function setChatFadeEnabled(enabled) {
    chatFadeEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(CHAT_FADE_ENABLED_KEY, String(chatFadeEnabled)); } catch {}

    const input = state.panel?.querySelector('[data-tle-setting="chat-fade-enabled"]');
    if (input) input.checked = chatFadeEnabled;
    syncChatFadeBottomPadding();

    if (chatFadeEnabled) {
      ensureStyle();
      setChatFadeStatus('正在初始化渐隐侠…');
      createChatFadeMirror();
    } else {
      clearChatFadeVisual();
      stopChatFadeWallpaperObservers();
      removeStyle();
      setChatFadeStatus('渐隐侠已关闭。聊天区域、壁纸和毛玻璃均恢复主题原样。');
    }
  }

  function start() {
    if (state.destroyed) return false;
    if (chatFadeEnabled) {
      ensureStyle();
      syncChatFadeBottomPadding();
      createChatFadeMirror();
    } else {
      syncChatFadeBottomPadding();
      setChatFadeStatus('渐隐侠默认关闭。');
    }
    return true;
  }

  function destroy() {
    if (state.destroyed) return false;
    state.destroyed = true;
    clearChatFadeBottomPadding();
    clearChatFadeVisual();
    stopChatFadeWallpaperObservers();
    removeStyle();
    return true;
  }

  function getStatus() {
    return Object.freeze({
      enabled: chatFadeEnabled,
      active: state.chatFade.active,
      bottomPaddingEnabled: chatFadeBottomPaddingEnabled,
      pseudo: state.chatFade.pseudo,
      renderMode: state.chatFade.renderMode,
      backgroundSource: state.chatFade.backgroundSource,
      wallpaperObserverPresent: Boolean(state.chatFade.wallpaperObserver),
      parentObserverPresent: Boolean(state.chatFade.wallpaperParentObserver),
      themeObserverPresent: Boolean(state.chatFade.wallpaperThemeObserver),
      resizeObserverPresent: Boolean(state.chatFade.resizeObserver),
    });
  }

  return Object.freeze({
    version: '1.0.6',
    start,
    destroy,
    setEnabled: setChatFadeEnabled,
    setBottomPaddingEnabled: setChatFadeBottomPaddingEnabled,
    refresh: scheduleChatFadeRefresh,
    refreshForChatLifecycle,
    syncWallpaper: scheduleChatFadeWallpaperSync,
    containsWallpaperNode(node) {
      return Boolean(node && [state.chatFade.bg1, state.chatFade.bgCustom].some(layer => layer && (node === layer || layer.contains(node))));
    },
    getStatus,
  });
}

// Remote module lifecycle wrapper for the authoritative Chat Fade Engine factory.
export default function createChatFadeModule(context) {
  const signal = context?.signal;
  const HOST_WIN = context?.host?.window;
  const HOST_DOC = context?.host?.document;
  if (!signal || signal.aborted) throw new Error('Chat Fade requires an active module AbortSignal.');
  if (!HOST_WIN || !HOST_DOC) throw new Error('Chat Fade requires host window and document permissions.');

  const instances = new Map();
  let destroyed = false;

  function create(host = {}) {
    if (destroyed || signal.aborted) throw new Error('Chat Fade module is not active.');
    const win = host.window || HOST_WIN;
    const doc = host.document || HOST_DOC;
    if (!win || !doc) throw new Error('Chat Fade requires a valid host window and document.');
    if (host.signal?.aborted) throw new Error('Chat Fade host is already closing.');

    const engine = createTLEChatFadeEngine(win, doc, {
      getPanel: host.getPanel,
      enabled: host.enabled,
      bottomPaddingEnabled: host.bottomPaddingEnabled,
    });
    let stopped = false;
    const cleanup = () => {
      if (stopped) return false;
      stopped = true;
      host.signal?.removeEventListener('abort', cleanup);
      signal.removeEventListener('abort', cleanup);
      instances.delete(engine);
      return engine.destroy();
    };
    const instance = Object.freeze({
      version: engine.version,
      start: engine.start,
      destroy: cleanup,
      setEnabled: engine.setEnabled,
      setBottomPaddingEnabled: engine.setBottomPaddingEnabled,
      refresh: engine.refresh,
      syncWallpaper: engine.syncWallpaper,
      containsWallpaperNode: engine.containsWallpaperNode,
      getStatus: engine.getStatus,
    });
    instances.set(engine, cleanup);
    host.signal?.addEventListener('abort', cleanup, { once: true });
    signal.addEventListener('abort', cleanup, { once: true });
    return instance;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const cleanup of [...instances.values()]) cleanup();
    instances.clear();
  }

  signal.addEventListener('abort', destroy, { once: true });
  return {
    api: Object.freeze({
      version: '1.0.1',
      create,
      getStatus: () => Object.freeze({ version: '1.0.1', activeInstances: instances.size }),
    }),
    destroy,
  };
}
