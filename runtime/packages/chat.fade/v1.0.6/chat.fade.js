var TLEPackages;
(TLEPackages ||= {}).chatFade = (() => {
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

  // runtime/features/chat-fade/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/chat-fade/engine.js
  function createTLEChatFadeEngine(HOST_WIN, HOST_DOC, options = {}) {
    if (!HOST_WIN || !HOST_DOC) throw new Error("Chat Fade requires a host window and document.");
    const CHAT_FADE_ENABLED_KEY = "tle.chatFade.enabled";
    const CHAT_FADE_BOTTOM_PADDING_KEY = "tle.chatFade.bottomPadding";
    const STYLE_ID = "tle-chat-fade-engine-style";
    const STYLE_TEXT = `/* Optional Fade Engine: active only when the user enables \u6E10\u9690\u4FA0. */
#chat.tle-chat-fade-active:not(.tle-chat-fade-glass-safe) {
  --tle-chat-fade-edge: clamp(28px, 8vh, 76px);
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0,
    #000 var(--tle-chat-fade-edge),
    #000 calc(100% - var(--tle-chat-fade-edge)),
    transparent 100%
  ) !important;
  mask-image: linear-gradient(
    to bottom,
    transparent 0,
    #000 var(--tle-chat-fade-edge),
    #000 calc(100% - var(--tle-chat-fade-edge)),
    transparent 100%
  ) !important;
  -webkit-mask-repeat: no-repeat !important;
  mask-repeat: no-repeat !important;
  -webkit-mask-size: 100% 100% !important;
  mask-size: 100% 100% !important;
  mask-mode: alpha;
}

/* Optional latest-message clearance. Applied only while \u6E10\u9690\u4FA0 is enabled and its sub-option is checked. */
#chat.tle-chat-fade-bottom-padding {
  padding-block-end: 35px !important;
}

/*
 * Wallpaper mirror is painted by a free #chat pseudo-element.
 * It never creates a DOM child, so TT's bounded ChatSurface projection stays owned by TT.
 */
#chat.tle-chat-fade-active.tle-chat-fade-pseudo-before::before,
#chat.tle-chat-fade-active.tle-chat-fade-pseudo-after::after {
  content: "" !important;
  position: sticky !important;
  inset-block-start: 0 !important;
  order: -2147483648 !important;
  display: block !important;
  flex: 0 0 auto !important;
  align-self: flex-start !important;
  box-sizing: border-box !important;
  width: var(--tle-chat-fade-wallpaper-width, 0px) !important;
  height: var(--tle-chat-fade-wallpaper-height, 0px) !important;
  min-height: 0 !important;
  max-height: none !important;
  margin-block: 0 calc(-1 * var(--tle-chat-fade-wallpaper-height, 0px)) !important;
  margin-inline: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  overflow: hidden !important;
  transform: translate(
    var(--tle-chat-fade-wallpaper-left, 0px),
    var(--tle-chat-fade-wallpaper-top, 0px)
  ) !important;
  z-index: -1 !important;
  pointer-events: none !important;
  contain: none !important;
  background-color: var(--tle-chat-fade-wallpaper-color, transparent) !important;
  background-image: var(--tle-chat-fade-wallpaper-image, none) !important;
  background-size: var(--tle-chat-fade-wallpaper-size, auto) !important;
  background-position: var(--tle-chat-fade-wallpaper-position, 0 0) !important;
  background-repeat: var(--tle-chat-fade-wallpaper-repeat, repeat) !important;
  background-attachment: var(--tle-chat-fade-wallpaper-attachment, scroll) !important;
  background-origin: var(--tle-chat-fade-wallpaper-origin, padding-box) !important;
  background-clip: var(--tle-chat-fade-wallpaper-clip, border-box) !important;
  background-blend-mode: var(--tle-chat-fade-wallpaper-blend, normal) !important;
  filter: var(--tle-chat-fade-wallpaper-filter, none) !important;
  opacity: var(--tle-chat-fade-wallpaper-opacity, 1) !important;
  mix-blend-mode: var(--tle-chat-fade-wallpaper-mix, normal) !important;
}

/* Grid/row layouts use a fixed pseudo-layer and are clipped to the chat viewport. */
#chat.tle-chat-fade-active.tle-chat-fade-fixed.tle-chat-fade-pseudo-before::before,
#chat.tle-chat-fade-active.tle-chat-fade-fixed.tle-chat-fade-pseudo-after::after {
  position: fixed !important;
  inset: auto !important;
  left: var(--tle-chat-fade-wallpaper-left, 0px) !important;
  top: var(--tle-chat-fade-wallpaper-top, 0px) !important;
  width: var(--tle-chat-fade-wallpaper-width, 0px) !important;
  height: var(--tle-chat-fade-wallpaper-height, 0px) !important;
  margin: 0 !important;
  transform: none !important;
  clip-path: inset(
    var(--tle-chat-fade-clip-top, 0px)
    var(--tle-chat-fade-clip-right, 0px)
    var(--tle-chat-fade-clip-bottom, 0px)
    var(--tle-chat-fade-clip-left, 0px)
  ) !important;
}

/* Only used when both theme pseudo-elements are occupied and #chat has no image of its own. */
#chat.tle-chat-fade-active.tle-chat-fade-background-fallback {
  background-image: var(--tle-chat-fade-wallpaper-image, none) !important;
  background-size: var(--tle-chat-fade-wallpaper-size, auto) !important;
  background-position: var(--tle-chat-fade-wallpaper-position, 0 0) !important;
  background-repeat: var(--tle-chat-fade-wallpaper-repeat, no-repeat) !important;
  background-attachment: fixed !important;
  background-origin: var(--tle-chat-fade-wallpaper-origin, padding-box) !important;
  background-clip: var(--tle-chat-fade-wallpaper-clip, border-box) !important;
  background-blend-mode: var(--tle-chat-fade-wallpaper-blend, normal) !important;
}
/* Glass-safe fade: mask the background replica, never the chat or its descendants. */
.tle-chat-fade-edge-overlay {
  position: fixed !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  pointer-events: none !important;
  user-select: none !important;
  z-index: 1 !important;
  -webkit-mask-repeat: no-repeat !important;
  mask-repeat: no-repeat !important;
  -webkit-mask-mode: alpha;
  mask-mode: alpha;
}
`;
    let chatFadeEnabled = Boolean(options.enabled);
    let chatFadeBottomPaddingEnabled = options.bottomPaddingEnabled !== false;
    const state = {
      destroyed: false,
      get panel() {
        try {
          return typeof options.getPanel === "function" ? options.getPanel() : null;
        } catch {
          return null;
        }
      },
      chatFade: {
        active: false,
        chat: null,
        paddingChat: null,
        bg1: null,
        bgCustom: null,
        pseudo: null,
        renderMode: null,
        backgroundSource: null,
        edgeOverlay: null,
        wallpaperObserver: null,
        wallpaperParentObserver: null,
        wallpaperThemeObserver: null,
        wallpaperParent: null,
        customWallpaperParent: null,
        themeSurface: null,
        resizeObserver: null,
        resizeChat: null,
        wallpaperRaf: 0
      }
    };
    function ensureStyle() {
      let style = HOST_DOC.getElementById(STYLE_ID);
      if (!style) {
        style = HOST_DOC.createElement("style");
        style.id = STYLE_ID;
        style.textContent = STYLE_TEXT;
        (HOST_DOC.head || HOST_DOC.documentElement).appendChild(style);
      }
      return style;
    }
    function removeStyle() {
      HOST_DOC.getElementById(STYLE_ID)?.remove();
    }
    const CHAT_FADE_CLASS = "tle-chat-fade-active";
    const GLASS_SAFE_CLASS = "tle-chat-fade-glass-safe";
    const CHAT_FADE_BOTTOM_PADDING_CLASS = "tle-chat-fade-bottom-padding";
    function setChatFadeStatus(message) {
      const status = state.panel?.querySelector("[data-tle-fade-status]");
      if (status && status.textContent !== message) status.textContent = message;
    }
    function getChatFadeChat() {
      return HOST_DOC.getElementById("chat");
    }
    function getChatFadeBg1() {
      return HOST_DOC.getElementById("bg1");
    }
    function chatFadeAlphaOf(color) {
      const value = String(color || "").trim();
      if (!value || value === "transparent") return 0;
      const match = value.match(/\/\s*([0-9.]+)(%?)\s*\)$/) || (/^rgba?\(/i.test(value) && value.split(",").length === 4 ? value.match(/,\s*([0-9.]+)(%?)\s*\)$/) : null);
      return match ? Number(match[1]) / (match[2] ? 100 : 1) : 1;
    }
    function chatFadeIsTransparentColor(color) {
      const value = String(color || "").trim();
      return !value || value === "transparent" || chatFadeAlphaOf(value) < 0.01;
    }
    function chatFadeHasPaintedBackground(style) {
      if (!style) return false;
      const image = String(style.backgroundImage || "").trim();
      const hasImage = Boolean(image && image !== "none");
      const hasColor = !chatFadeIsTransparentColor(style.backgroundColor);
      return hasImage || hasColor;
    }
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
        pageBackground?.style?.backgroundImage && pageBackground.style.backgroundImage !== "none"
      );
      if (pageHasImage) return "page";
      if (hasWallpaperImage) return "wallpaper";
      if (pageBackground) return "page";
      if (hasWallpaperSurface) return "wallpaper";
      return "none";
    }
    const CHAT_FADE_PSEUDO_BEFORE_CLASS = "tle-chat-fade-pseudo-before";
    const CHAT_FADE_PSEUDO_AFTER_CLASS = "tle-chat-fade-pseudo-after";
    const CHAT_FADE_FIXED_CLASS = "tle-chat-fade-fixed";
    const CHAT_FADE_BACKGROUND_FALLBACK_CLASS = "tle-chat-fade-background-fallback";
    const CHAT_FADE_WALLPAPER_VARIABLES = Object.freeze([
      "--tle-chat-fade-wallpaper-image",
      "--tle-chat-fade-wallpaper-size",
      "--tle-chat-fade-wallpaper-position",
      "--tle-chat-fade-wallpaper-repeat",
      "--tle-chat-fade-wallpaper-attachment",
      "--tle-chat-fade-wallpaper-origin",
      "--tle-chat-fade-wallpaper-clip",
      "--tle-chat-fade-wallpaper-color",
      "--tle-chat-fade-wallpaper-blend",
      "--tle-chat-fade-wallpaper-filter",
      "--tle-chat-fade-wallpaper-opacity",
      "--tle-chat-fade-wallpaper-mix",
      "--tle-chat-fade-wallpaper-left",
      "--tle-chat-fade-wallpaper-top",
      "--tle-chat-fade-wallpaper-width",
      "--tle-chat-fade-wallpaper-height",
      "--tle-chat-fade-clip-top",
      "--tle-chat-fade-clip-right",
      "--tle-chat-fade-clip-bottom",
      "--tle-chat-fade-clip-left"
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
      } catch {
      }
      const input = state.panel?.querySelector('[data-tle-setting="chat-fade-bottom-padding"]');
      if (input) input.checked = chatFadeBottomPaddingEnabled;
      syncChatFadeBottomPadding();
    }
    function clearChatFadeVisual(preserveWallpaperVariablesFor = null) {
      state.chatFade.edgeOverlay?.remove();
      state.chatFade.edgeOverlay = null;
      const chats = /* @__PURE__ */ new Set([state.chatFade.chat, getChatFadeChat()]);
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
        const style = HOST_WIN.getComputedStyle(chat, "::" + pseudo);
        const content = String(style?.content || "").trim();
        return !content || content === "none" || content === "normal";
      } catch {
        return false;
      }
    }
    function chatFadeHasFixedContainingBlock(chat) {
      let current = chat;
      while (current && current !== HOST_DOC.documentElement) {
        const style = HOST_WIN.getComputedStyle(current);
        const backdrop = style.backdropFilter || style.webkitBackdropFilter || "none";
        if ((style.transform || "none") !== "none" || (style.perspective || "none") !== "none" || (style.filter || "none") !== "none" || backdrop !== "none" || /paint|layout|strict|content/.test(style.contain || "") || /\b(transform|perspective|filter)\b/.test(style.willChange || "")) return true;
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
      if ((!image || image === "none") && sourceImg) {
        const rawUrl = String(sourceImg.currentSrc || sourceImg.src || "");
        const safeUrl = rawUrl.replace(/["\\\n\r]/g, "\\$&");
        image = 'url("' + safeUrl + '")';
        const imageStyle = HOST_WIN.getComputedStyle(sourceImg);
        const objectFit = imageStyle.objectFit || "cover";
        size = objectFit === "fill" ? "100% 100%" : objectFit === "none" ? "auto" : objectFit === "scale-down" ? "contain" : objectFit;
        position = imageStyle.objectPosition || "50% 50%";
        repeat = "no-repeat";
        attachment = "scroll";
        origin = "border-box";
        clip = "border-box";
      }
      const chatRect = geometry.chatRect;
      const bgRect = geometry.bgRect;
      let left;
      let top;
      let clipTop = 0;
      let clipRight = 0;
      let clipBottom = 0;
      let clipLeft = 0;
      if (mode === "sticky") {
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
        ["--tle-chat-fade-wallpaper-image", image || "none"],
        ["--tle-chat-fade-wallpaper-size", size || "auto"],
        ["--tle-chat-fade-wallpaper-position", position || "0 0"],
        ["--tle-chat-fade-wallpaper-repeat", repeat || "repeat"],
        ["--tle-chat-fade-wallpaper-attachment", attachment || "scroll"],
        ["--tle-chat-fade-wallpaper-origin", origin || "padding-box"],
        ["--tle-chat-fade-wallpaper-clip", clip || "border-box"],
        ["--tle-chat-fade-wallpaper-color", color || "transparent"],
        ["--tle-chat-fade-wallpaper-blend", blend || "normal"],
        ["--tle-chat-fade-wallpaper-filter", bgCss.filter || "none"],
        ["--tle-chat-fade-wallpaper-opacity", bgCss.opacity || "1"],
        ["--tle-chat-fade-wallpaper-mix", bgCss.mixBlendMode || "normal"],
        ["--tle-chat-fade-wallpaper-left", left + "px"],
        ["--tle-chat-fade-wallpaper-top", top + "px"],
        ["--tle-chat-fade-wallpaper-width", bgRect.width + "px"],
        ["--tle-chat-fade-wallpaper-height", bgRect.height + "px"],
        ["--tle-chat-fade-clip-top", clipTop + "px"],
        ["--tle-chat-fade-clip-right", clipRight + "px"],
        ["--tle-chat-fade-clip-bottom", clipBottom + "px"],
        ["--tle-chat-fade-clip-left", clipLeft + "px"]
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
      const hasResizeObserver = typeof HOST_WIN.ResizeObserver === "function";
      const parent = bg1?.parentElement || null;
      const bgCustom = HOST_DOC.getElementById("bg_custom");
      const customParent = bgCustom?.parentElement || null;
      const hostSurface = HOST_DOC.getElementById("sheld");
      const resizeBindingReady = !hasResizeObserver || Boolean(state.chatFade.resizeObserver && state.chatFade.resizeChat === chat);
      const wallpaperBindingReady = bg1 || bgCustom ? Boolean(state.chatFade.wallpaperObserver) : !state.chatFade.wallpaperObserver;
      const parentBindingReady = parent || customParent ? Boolean(state.chatFade.wallpaperParentObserver) : !state.chatFade.wallpaperParentObserver;
      const themeBindingReady = Boolean(state.chatFade.wallpaperThemeObserver);
      if (state.chatFade.bg1 === bg1 && state.chatFade.bgCustom === bgCustom && state.chatFade.wallpaperParent === parent && state.chatFade.customWallpaperParent === customParent && state.chatFade.themeSurface === hostSurface && wallpaperBindingReady && parentBindingReady && resizeBindingReady && themeBindingReady) return;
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
        const options2 = {
          attributes: true,
          attributeFilter: ["style", "class", "src", "srcset"],
          childList: true,
          subtree: true
        };
        for (const layer of new Set([bg1, bgCustom].filter(Boolean))) observer.observe(layer, options2);
        state.chatFade.wallpaperObserver = observer;
      }
      if (parent || customParent) {
        const parentObserver = new HOST_WIN.MutationObserver(() => {
          const currentBg = getChatFadeBg1();
          const currentCustom = HOST_DOC.getElementById("bg_custom");
          if (currentBg !== state.chatFade.bg1 || currentCustom !== state.chatFade.bgCustom || (currentBg?.parentElement || null) !== state.chatFade.wallpaperParent || (currentCustom?.parentElement || null) !== state.chatFade.customWallpaperParent) {
            bindChatFadeWallpaperSync(currentBg);
            scheduleChatFadeWallpaperSync();
          }
        });
        for (const node of new Set([parent, customParent].filter(Boolean))) parentObserver.observe(node, { childList: true });
        state.chatFade.wallpaperParentObserver = parentObserver;
      }
      const themeAncestors = new Set([HOST_DOC.documentElement, HOST_DOC.body].filter(Boolean));
      if (hostSurface) themeAncestors.add(hostSurface);
      for (const start2 of [parent, customParent]) {
        for (let ancestor = start2; ancestor; ancestor = ancestor.parentElement) {
          themeAncestors.add(ancestor);
          if (ancestor === HOST_DOC.documentElement) break;
        }
      }
      const isStylesheetNode = (node) => node?.nodeType === 1 && (node.tagName === "STYLE" || node.tagName === "LINK" && node.relList?.contains("stylesheet"));
      const isMessageOnlyVisualSheet = (node) => {
        if (node?.tagName !== "STYLE") return false;
        const text = node.textContent || "";
        if (!text.length || text.length > 4096) return false;
        const rules = text.trim().split("}");
        if (rules.length < 2 || rules.pop().trim()) return false;
        const messageSelector = /^#chat\s*>\s*\.mes(?::not\(\.[\w-]+\))?(?:\s+\.[\w-]+)*$/;
        const visualDeclaration = /^(?:(?:transition|(?:-webkit-)?backdrop-filter)\s*:\s*none|animation-play-state\s*:\s*paused)\s*(?:!important)?$/i;
        return rules.every((rule) => {
          const parts = rule.split("{");
          if (parts.length !== 2) return false;
          const selectors = parts[0].split(",").map((value) => value.trim());
          const declarations = parts[1].split(";").map((value) => value.trim()).filter(Boolean);
          return selectors.every((selector) => messageSelector.test(selector)) && declarations.length > 0 && declarations.every((declaration) => visualDeclaration.test(declaration));
        });
      };
      const containsStylesheetNode = (node) => isStylesheetNode(node) ? !isMessageOnlyVisualSheet(node) : Boolean(node?.querySelector?.('style, link[rel~="stylesheet"]'));
      const containsWallpaperNode = (node) => node?.nodeType === 1 && (node.id === "bg1" || node.id === "bg_custom" || Boolean(node.querySelector?.("#bg1, #bg_custom")));
      const containsHostSurfaceNode = (node) => node?.nodeType === 1 && (node.id === "sheld" || Boolean(node.querySelector?.("#sheld")));
      const themeObserver = new HOST_WIN.MutationObserver((records) => {
        const relevant = records.some((record) => {
          if (record.type === "attributes" && themeAncestors.has(record.target)) return true;
          const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
          if (isStylesheetNode(target)) return true;
          const changedNodes = [...record.addedNodes, ...record.removedNodes];
          if ((record.target === HOST_DOC.body || record.target === hostSurface) && record.type === "childList") {
            if (changedNodes.some((node) => containsWallpaperNode(node) || containsHostSurfaceNode(node) || containsStylesheetNode(node))) return true;
          }
          return changedNodes.some(containsStylesheetNode);
        });
        if (relevant) scheduleChatFadeWallpaperSync();
      });
      for (const ancestor of themeAncestors) {
        const options2 = {
          attributes: true,
          attributeFilter: ["class", "style", "data-theme", "data-theme-name", "data-theme-mode"]
        };
        if (ancestor === HOST_DOC.body || ancestor === parent || ancestor === customParent) options2.childList = true;
        if (ancestor === hostSurface) options2.childList = true;
        themeObserver.observe(ancestor, options2);
      }
      if (HOST_DOC.head) {
        themeObserver.observe(HOST_DOC.head, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["href", "rel", "disabled", "media"],
          characterData: true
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
      const hasBlur = (css) => {
        const value = String(css?.backdropFilter || css?.webkitBackdropFilter || "").trim();
        return value && value !== "none" && !/^blur\(0(?:px)?\)$/.test(value);
      };
      if (hasBlur(chatCss)) return true;
      const blurStrength = Number.parseFloat(chatCss.getPropertyValue?.("--SmartThemeBlurStrength"));
      if (blurStrength > 0) return true;
      let inspected = 0;
      for (let el = chat.lastElementChild, i = 0; el && i < 12 && inspected < 2; el = el.previousElementSibling, i++) {
        if (!el.classList?.contains("mes")) continue;
        inspected++;
        for (const target of [el, el.querySelector(".mes_block"), el.querySelector(".mes_text"), el.querySelector(".mesAvatarWrapper")]) {
          if (target && hasBlur(HOST_WIN.getComputedStyle(target))) return true;
        }
      }
      return false;
    }
    function preserveGlassWithoutFade(chat) {
      clearChatFadeVisual();
      state.chatFade.chat = chat;
      state.chatFade.renderMode = "glass-safe-preserve";
      setChatFadeStatus("\u6E10\u9690\u4FA0\uFF1A\u5F53\u524D\u4E3B\u9898\u6BDB\u73BB\u7483\u5DF2\u4FDD\u7559\uFF1B\u65E0\u6CD5\u786E\u8BA4\u5B9E\u9645\u80CC\u666F\u5C42\uFF0C\u6682\u4E0D\u7ED8\u5236\u6E10\u9690\uFF0C\u4E0D\u8986\u76D6\u58C1\u7EB8\u6216\u4E3B\u9898\u989C\u8272\u3002");
      return false;
    }
    function isVisiblePaintLayer(style) {
      return style && style.display !== "none" && style.visibility !== "hidden" && style.visibility !== "collapse" && Number(style.opacity || "1") > 0;
    }
    function hasPaintedPseudo(element) {
      if (!element) return false;
      return ["::before", "::after"].some((pseudo) => {
        const css = HOST_WIN.getComputedStyle(element, pseudo);
        const content = String(css?.content || "").trim();
        return isVisiblePaintLayer(css) && content && content !== "none" && content !== "normal" && (chatFadeHasPaintedBackground(css) || /url\(/i.test(content));
      });
    }
    function resolveGlassBackground(chat, chatCss, bg1, pageBackground) {
      if (chatFadeHasPaintedBackground(chatCss)) return null;
      for (let parent = chat.parentElement; parent && parent !== HOST_DOC.body && parent !== HOST_DOC.documentElement; parent = parent.parentElement) {
        const css = HOST_WIN.getComputedStyle(parent);
        if (chatFadeHasPaintedBackground(css) || hasPaintedPseudo(parent)) return null;
      }
      const native = [];
      for (const element2 of new Set([bg1, HOST_DOC.getElementById("bg_custom")].filter(Boolean))) {
        const style2 = HOST_WIN.getComputedStyle(element2);
        if (!isVisiblePaintLayer(style2)) continue;
        const sourceImg = element2.querySelector("img");
        const hasImage = Boolean(sourceImg?.currentSrc || sourceImg?.src);
        const cssImage = Boolean(style2.backgroundImage && style2.backgroundImage !== "none");
        const pseudo = hasPaintedPseudo(element2);
        if (!chatFadeHasPaintedBackground(style2) && !hasImage && !pseudo) continue;
        const rect2 = element2.getBoundingClientRect();
        if (!(rect2.width > 0 && rect2.height > 0)) continue;
        let ancestorVisible = true;
        let composite = false;
        for (let ancestor = element2.parentElement; ancestor; ancestor = ancestor.parentElement) {
          const ancestorStyle = HOST_WIN.getComputedStyle(ancestor);
          if (!isVisiblePaintLayer(ancestorStyle)) {
            ancestorVisible = false;
            break;
          }
          if (Number(ancestorStyle.opacity || "1") !== 1 || (ancestorStyle.filter || "none") !== "none" || (ancestorStyle.mixBlendMode || "normal") !== "normal" || (ancestorStyle.transform || "none") !== "none") composite = true;
        }
        if (ancestorVisible) native.push({ element: element2, style: style2, rect: rect2, sourceImg: hasImage ? sourceImg : null, cssImage, pseudo, composite });
      }
      if (native.length) {
        if (native.length !== 1) return null;
        const layer = native[0];
        const bodyCss = HOST_WIN.getComputedStyle(HOST_DOC.body);
        if (chatFadeHasPaintedBackground(bodyCss) && Number(layer.style.zIndex) < 0) return null;
        if (layer.pseudo || layer.composite || !layer.cssImage && !layer.sourceImg || layer.cssImage && layer.sourceImg || Number(layer.style.opacity || "1") !== 1 || (layer.style.transform || "none") !== "none") return null;
        if (layer.sourceImg) {
          const rect2 = layer.sourceImg.getBoundingClientRect();
          if (Math.abs(rect2.left - layer.rect.left) > 1 || Math.abs(rect2.top - layer.rect.top) > 1 || Math.abs(rect2.width - layer.rect.width) > 1 || Math.abs(rect2.height - layer.rect.height) > 1 || !isVisiblePaintLayer(HOST_WIN.getComputedStyle(layer.sourceImg))) return null;
        }
        return { ...layer, mode: "wallpaper" };
      }
      if (!pageBackground || hasPaintedPseudo(HOST_DOC.body) || hasPaintedPseudo(HOST_DOC.documentElement) || chatFadeHasPaintedBackground(chatCss)) return null;
      const { element, style } = pageBackground;
      const other = element === HOST_DOC.body ? HOST_DOC.documentElement : HOST_DOC.body;
      if (other && chatFadeHasPaintedBackground(HOST_WIN.getComputedStyle(other))) return null;
      let rect = element.getBoundingClientRect();
      if (element === HOST_DOC.documentElement || String(style.backgroundAttachment).split(",").every((v) => v.trim() === "fixed")) {
        const width = HOST_DOC.documentElement.clientWidth || HOST_WIN.innerWidth;
        const height = HOST_DOC.documentElement.clientHeight || HOST_WIN.innerHeight;
        if (width > 0 && height > 0) rect = { left: 0, top: 0, right: width, bottom: height, width, height };
      }
      return { element, style, rect, sourceImg: null, mode: "page" };
    }
    function applyGlassSafeFade(chat, bg1, source, sourceStyle, sourceRect, sourceImg, mode) {
      const chatRect = chat.getBoundingClientRect();
      const parent = chat.parentElement;
      const fallback = () => preserveGlassWithoutFade(chat);
      if (!parent || !sourceRect || !(sourceRect.width > 0 && sourceRect.height > 0) || !(chatRect.width > 0 && chatRect.height > 0) || sourceStyle.filter && sourceStyle.filter !== "none" || sourceStyle.opacity && Number(sourceStyle.opacity) !== 1 || sourceStyle.mixBlendMode && sourceStyle.mixBlendMode !== "normal" || sourceStyle.transform && sourceStyle.transform !== "none" || sourceStyle.clipPath && sourceStyle.clipPath !== "none" || sourceStyle.maskImage && sourceStyle.maskImage !== "none" || chatFadeHasFixedContainingBlock(parent)) return fallback();
      const left = chatRect.left - sourceRect.left;
      const top = chatRect.top - sourceRect.top;
      if (left < -1 || top < -1 || chatRect.right > sourceRect.right + 1 || chatRect.bottom > sourceRect.bottom + 1) return fallback();
      if (state.chatFade.chat !== chat || state.chatFade.renderMode !== "glass-safe-overlay") clearChatFadeVisual();
      let overlay = state.chatFade.edgeOverlay;
      if (!overlay || overlay.parentElement !== parent) {
        overlay?.remove();
        overlay = HOST_DOC.createElement("div");
        overlay.className = "tle-chat-fade-edge-overlay";
        overlay.setAttribute("aria-hidden", "true");
        parent.appendChild(overlay);
        state.chatFade.edgeOverlay = overlay;
      }
      let image = sourceStyle.backgroundImage || "none";
      let size = sourceStyle.backgroundSize || "auto";
      let position = sourceStyle.backgroundPosition || "0 0";
      let repeat = sourceStyle.backgroundRepeat || "repeat";
      let attachment = sourceStyle.backgroundAttachment || "scroll";
      if (image === "none" && sourceImg) {
        const url = String(sourceImg.currentSrc || sourceImg.src || "");
        if (!url) return fallback();
        image = "url(" + JSON.stringify(url) + ")";
        const imgStyle = HOST_WIN.getComputedStyle(sourceImg);
        const fit = imgStyle.objectFit || "cover";
        size = fit === "fill" ? "100% 100%" : fit === "none" ? "auto" : fit === "scale-down" ? "contain" : fit;
        position = imgStyle.objectPosition || "50% 50%";
        repeat = "no-repeat";
        attachment = "scroll";
      }
      const edge = "clamp(28px, 8vh, 76px)";
      const gradient = "linear-gradient(to bottom, #000 0, transparent " + edge + ", transparent calc(100% - " + edge + "), #000 100%)";
      const values = {
        left: sourceRect.left + "px",
        top: sourceRect.top + "px",
        width: sourceRect.width + "px",
        height: sourceRect.height + "px",
        "background-image": image,
        "background-size": size,
        "background-position": position,
        "background-repeat": repeat,
        "background-attachment": attachment,
        // Native photo replicas never substitute any underlying theme color.
        "background-color": mode === "wallpaper" ? "transparent" : sourceStyle.backgroundColor || "transparent",
        "clip-path": "inset(" + Math.max(0, top) + "px " + Math.max(0, sourceRect.right - chatRect.right) + "px " + Math.max(0, sourceRect.bottom - chatRect.bottom) + "px " + Math.max(0, left) + "px)",
        "background-origin": sourceStyle.backgroundOrigin || "padding-box",
        "background-clip": sourceStyle.backgroundClip || "border-box",
        "background-blend-mode": sourceStyle.backgroundBlendMode || "normal",
        "mask-image": gradient,
        "-webkit-mask-image": gradient,
        "mask-size": chatRect.width + "px " + chatRect.height + "px",
        "-webkit-mask-size": chatRect.width + "px " + chatRect.height + "px",
        "mask-position": left + "px " + top + "px",
        "-webkit-mask-position": left + "px " + top + "px"
      };
      for (const [property, value] of Object.entries(values)) {
        if (overlay.style.getPropertyValue(property) !== value) overlay.style.setProperty(property, value, "important");
      }
      if (!chat.classList.contains(GLASS_SAFE_CLASS)) chat.classList.add(GLASS_SAFE_CLASS);
      if (!chat.classList.contains(CHAT_FADE_CLASS)) chat.classList.add(CHAT_FADE_CLASS);
      state.chatFade.chat = chat;
      state.chatFade.bg1 = bg1 || null;
      state.chatFade.active = true;
      state.chatFade.backgroundSource = mode;
      state.chatFade.renderMode = "glass-safe-overlay";
      setChatFadeStatus("\u6E10\u9690\u4FA0\u5DF2\u542F\u7528\uFF1A\u4E3B\u9898\u6BDB\u73BB\u7483\u517C\u5BB9\u6A21\u5F0F\uFF0C\u4EC5\u5728\u4E0A\u4E0B\u8FB9\u7F18\u7ED8\u5236\u72EC\u7ACB\u6E10\u9690\u5C42\uFF0C\u4FDD\u7559\u6D88\u606F\u4E0E\u5934\u50CF\u7684\u539F\u59CB\u6BDB\u73BB\u7483\u3002");
      return true;
    }
    function createChatFadeMirror() {
      if (!chatFadeEnabled || state.destroyed) return false;
      syncChatFadeBottomPadding();
      const chat = getChatFadeChat();
      const bg1 = getChatFadeBg1();
      if (!chat) {
        clearChatFadeVisual();
        setChatFadeStatus("\u6E10\u9690\u4FA0\u5DF2\u5F00\u542F\uFF0C\u7B49\u5F85\u804A\u5929\u533A\u57DF\u52A0\u8F7D\u3002");
        return false;
      }
      bindChatFadeWallpaperSync(bg1);
      const chatCss = HOST_WIN.getComputedStyle(chat);
      const pageBackground = getChatFadePageBackground();
      if (hasChatThemeGlass(chat, chatCss)) {
        const maskSupported2 = Boolean(
          HOST_WIN.CSS?.supports?.("mask-image", "linear-gradient(to bottom, transparent, black)") || HOST_WIN.CSS?.supports?.("-webkit-mask-image", "linear-gradient(to bottom, transparent, black)")
        );
        const paint = maskSupported2 ? resolveGlassBackground(chat, chatCss, bg1, pageBackground) : null;
        if (!paint) return preserveGlassWithoutFade(chat);
        return applyGlassSafeFade(chat, bg1, paint.element, paint.style, paint.rect, paint.sourceImg, paint.mode);
      }
      if (state.chatFade.renderMode === "glass-safe-overlay" || state.chatFade.renderMode === "glass-safe-preserve") clearChatFadeVisual();
      const pageHasImage = Boolean(pageBackground?.style?.backgroundImage && pageBackground.style.backgroundImage !== "none");
      const bgCss = bg1 && !pageHasImage ? HOST_WIN.getComputedStyle(bg1) : null;
      const backgroundImage = String(bgCss?.backgroundImage || "none");
      const hasBgImage = Boolean(backgroundImage && backgroundImage !== "none");
      const sourceImg = bgCss ? bg1.querySelector("img") : null;
      const hasSourceImg = Boolean(sourceImg && (sourceImg.currentSrc || sourceImg.src));
      const hasBgColor = bgCss ? !chatFadeIsTransparentColor(bgCss.backgroundColor) : false;
      const canMirrorBg = Boolean(
        bg1 && bgCss && bgCss.display !== "none" && bgCss.visibility !== "hidden" && Number(bgCss.opacity) > 0 && (hasBgImage || hasSourceImg || hasBgColor)
      );
      const bgRect = canMirrorBg ? bg1.getBoundingClientRect() : null;
      const bgLayerVisible = Boolean(bgRect && bgRect.width > 0 && bgRect.height > 0);
      const hasWallpaperImage = bgLayerVisible && (hasBgImage || hasSourceImg);
      const hasWallpaperSurface = hasWallpaperImage || bgLayerVisible && hasBgColor;
      const backgroundMode = chatFadeSelectBackgroundMode(hasWallpaperImage, pageBackground, hasWallpaperSurface);
      const maskSupported = Boolean(
        HOST_WIN.CSS?.supports?.("mask-image", "linear-gradient(to bottom, transparent, black)") || HOST_WIN.CSS?.supports?.("-webkit-mask-image", "linear-gradient(to bottom, transparent, black)")
      );
      if (backgroundMode === "none") {
        clearChatFadeVisual();
        setChatFadeStatus("\u6E10\u9690\u4FA0\u6682\u4E0D\u53EF\u7528\uFF1A\u5F53\u524D\u6CA1\u6709\u53EF\u955C\u50CF\u7684 #bg1 \u58C1\u7EB8\uFF0C\u4E5F\u672A\u68C0\u6D4B\u5230 html/body \u4E3B\u9898 CSS \u80CC\u666F\u3002\u672A\u6539\u53D8\u804A\u5929\u663E\u793A\u3002");
        return false;
      }
      if (!maskSupported) {
        clearChatFadeVisual();
        setChatFadeStatus("\u6E10\u9690\u4FA0\u6682\u4E0D\u53EF\u7528\uFF1A\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301 CSS Mask\u3002\u672A\u6539\u53D8\u804A\u5929\u663E\u793A\u3002");
        return false;
      }
      const activePageMask = backgroundMode === "page" && state.chatFade.active && state.chatFade.backgroundSource === "page" && state.chatFade.chat === chat && chat.classList.contains(CHAT_FADE_CLASS) && chatCss.display !== "none" && chatCss.visibility !== "hidden";
      const chatRect = activePageMask ? null : chat.getBoundingClientRect();
      if (!activePageMask && !(chatRect.width > 0 && chatRect.height > 0)) {
        clearChatFadeVisual();
        setChatFadeStatus("\u6E10\u9690\u4FA0\u6B63\u5728\u7B49\u5F85\u804A\u5929\u533A\u57DF\u5B8C\u6210\u5E03\u5C40\u3002");
        return false;
      }
      if (backgroundMode === "page") {
        const chatHasNativeBackground = !chatFadeIsTransparentColor(chatCss.backgroundColor) || chatCss.backgroundImage && chatCss.backgroundImage !== "none";
        if (state.chatFade.chat !== chat || state.chatFade.backgroundSource !== "page" || !state.chatFade.active) {
          clearChatFadeVisual();
        }
        if (!chat.classList.contains(CHAT_FADE_CLASS)) chat.classList.add(CHAT_FADE_CLASS);
        state.chatFade.chat = chat;
        state.chatFade.bg1 = bg1 || null;
        state.chatFade.active = true;
        state.chatFade.pseudo = null;
        state.chatFade.backgroundSource = "page";
        const pageElement = pageBackground.element === HOST_DOC.body ? "body" : "html";
        if (chatHasNativeBackground) {
          state.chatFade.renderMode = "page-background-mask-only";
          setChatFadeStatus("\u6E10\u9690\u4FA0\u5DF2\u542F\u7528\uFF1A\u68C0\u6D4B\u5230 " + pageElement + " \u4E3B\u9898 CSS \u80CC\u666F\uFF0C\u4F46 #chat \u81EA\u8EAB\u4E5F\u6709\u80CC\u666F\u88C5\u9970\uFF1B\u4EC5\u5E94\u7528\u4E0A\u4E0B\u900F\u660E\u6E10\u9690\uFF0C\u4E0D\u66FF\u6362\u4E3B\u9898\u80CC\u666F\u3002");
        } else {
          state.chatFade.renderMode = "page-background";
          setChatFadeStatus("\u6E10\u9690\u4FA0\u5DF2\u542F\u7528\uFF1A\u5F53\u524D\u4F7F\u7528 " + pageElement + " \u4E3B\u9898 CSS \u80CC\u666F\uFF0C\u4EC5\u542F\u7528\u900F\u660E\u6E10\u9690\uFF1B\u4E0D\u590D\u5236\u6E10\u53D8\u6216\u7ED8\u5236\u58C1\u7EB8\u955C\u50CF\u3002");
        }
        return true;
      }
      if (!bg1 || !bgCss || !bgRect) {
        clearChatFadeVisual();
        setChatFadeStatus("\u6E10\u9690\u4FA0\u6682\u4E0D\u53EF\u7528\uFF1A\u672A\u627E\u5230\u53EF\u7528\u7684 #bg1 \u58C1\u7EB8\u5C42\u3002\u672A\u6539\u53D8\u804A\u5929\u663E\u793A\u3002");
        return false;
      }
      const transparentChat = chatFadeIsTransparentColor(chatCss.backgroundColor);
      if (!transparentChat) {
        clearChatFadeVisual();
        setChatFadeStatus("\u6E10\u9690\u4FA0\u6682\u4E0D\u53EF\u7528\uFF1A\u5F53\u524D\u4E3B\u9898\u7684 #chat \u80CC\u666F\u4E0D\u900F\u660E\u3002\u672A\u6539\u53D8\u804A\u5929\u663E\u793A\u3002");
        return false;
      }
      clearChatFadeVisual(state.chatFade.chat === chat && state.chatFade.backgroundSource === "wallpaper" ? chat : null);
      const beforeFree = chatFadePseudoIsFree(chat, "before");
      const afterFree = !beforeFree && chatFadePseudoIsFree(chat, "after");
      const pseudo = beforeFree ? "before" : afterFree ? "after" : null;
      const display = chatCss.display || "";
      const flexColumn = display.includes("flex") && chatCss.flexDirection === "column";
      const gridLayout = display === "grid" || display === "inline-grid";
      const rtlLayout = chatCss.direction === "rtl";
      const afterNeedsFixed = pseudo === "after" && !flexColumn;
      const fixedMode = gridLayout || display.includes("flex") && !flexColumn || rtlLayout || afterNeedsFixed;
      const fixedContainingBlock = fixedMode && chatFadeHasFixedContainingBlock(chat);
      if (pseudo && !fixedContainingBlock) {
        setChatFadeWallpaperVariables(
          chat,
          bgCss,
          hasBgImage ? null : sourceImg,
          { bgRect, chatRect, chatCss },
          fixedMode ? "fixed" : "sticky"
        );
        chat.classList.add(
          CHAT_FADE_CLASS,
          pseudo === "before" ? CHAT_FADE_PSEUDO_BEFORE_CLASS : CHAT_FADE_PSEUDO_AFTER_CLASS
        );
        if (fixedMode) chat.classList.add(CHAT_FADE_FIXED_CLASS);
        state.chatFade.chat = chat;
        state.chatFade.bg1 = bg1;
        state.chatFade.active = true;
        state.chatFade.pseudo = pseudo;
        state.chatFade.backgroundSource = "wallpaper";
        state.chatFade.renderMode = fixedMode ? "fixed-pseudo" : "sticky-pseudo";
        setChatFadeStatus("\u6E10\u9690\u4FA0\u5DF2\u542F\u7528\uFF1ACSS \u4F2A\u5143\u7D20\u58C1\u7EB8\u955C\u50CF\u3001\u4E0A\u4E0B\u900F\u660E\u6E10\u9690\u53CA\u4E3B\u9898\u6BDB\u73BB\u7483\u91C7\u6837\u5747\u5DF2\u8FD0\u884C\uFF1B\u672A\u5411 #chat \u63D2\u5165\u8282\u70B9\u3002");
        return true;
      }
      const fallbackSafe = chatCss.backgroundImage === "none" && bgCss.filter === "none" && bgCss.opacity === "1" && bgCss.mixBlendMode === "normal";
      if (fallbackSafe) {
        setChatFadeWallpaperVariables(
          chat,
          bgCss,
          hasBgImage ? null : sourceImg,
          { bgRect, chatRect, chatCss },
          "fixed"
        );
        chat.classList.add(CHAT_FADE_CLASS, CHAT_FADE_BACKGROUND_FALLBACK_CLASS);
        state.chatFade.chat = chat;
        state.chatFade.bg1 = bg1;
        state.chatFade.active = true;
        state.chatFade.pseudo = null;
        state.chatFade.backgroundSource = "wallpaper";
        state.chatFade.renderMode = "background-fallback";
        setChatFadeStatus("\u6E10\u9690\u4FA0\u5DF2\u542F\u7528\uFF1A\u5F53\u524D\u4E3B\u9898\u65E0\u6CD5\u5B89\u5168\u4F7F\u7528\u4F2A\u5143\u7D20\uFF0C\u5DF2\u6539\u7528\u900F\u660E\u804A\u5929\u80CC\u666F\u7ED8\u5236\u58C1\u7EB8\uFF1B\u672A\u8986\u76D6\u4E3B\u9898\u88C5\u9970\u6216\u63D2\u5165\u8282\u70B9\u3002");
        return true;
      }
      clearChatFadeWallpaperVariables(chat);
      chat.classList.add(CHAT_FADE_CLASS);
      state.chatFade.chat = chat;
      state.chatFade.bg1 = bg1;
      state.chatFade.active = true;
      state.chatFade.pseudo = null;
      state.chatFade.backgroundSource = "wallpaper";
      state.chatFade.renderMode = "mask-only";
      setChatFadeStatus("\u6E10\u9690\u906E\u7F69\u5DF2\u542F\u7528\uFF1B\u5F53\u524D\u4E3B\u9898\u65E0\u6CD5\u5B89\u5168\u4F7F\u7528 #chat \u4F2A\u5143\u7D20\u6216\u80CC\u666F\u56DE\u9000\u3002\u4E3A\u4FDD\u62A4\u4E3B\u9898\u88C5\u9970\uFF0C\u6682\u4E0D\u7ED8\u5236\u58C1\u7EB8\u955C\u50CF\u3002");
      return true;
    }
    function scheduleChatFadeWallpaperSync() {
      if (!chatFadeEnabled || state.destroyed || state.chatFade.wallpaperRaf) return;
      state.chatFade.wallpaperRaf = HOST_WIN.requestAnimationFrame(() => {
        state.chatFade.wallpaperRaf = 0;
        if (!chatFadeEnabled || state.destroyed) return;
        const currentBg = getChatFadeBg1();
        const currentCustom = HOST_DOC.getElementById("bg_custom");
        if (currentBg !== state.chatFade.bg1 || currentCustom !== state.chatFade.bgCustom || currentBg && currentBg.parentElement !== state.chatFade.wallpaperParent || currentCustom && currentCustom.parentElement !== state.chatFade.customWallpaperParent) {
          bindChatFadeWallpaperSync(currentBg);
        }
        createChatFadeMirror();
      });
    }
    function scheduleChatFadeRefresh() {
      scheduleChatFadeWallpaperSync();
    }
    function refreshForChatLifecycle() {
      const chat = getChatFadeChat();
      if (state.chatFade.active && state.chatFade.backgroundSource === "page" && state.chatFade.chat === chat && chat?.classList.contains(CHAT_FADE_CLASS)) {
        const themeGlass = hasChatThemeGlass(chat, HOST_WIN.getComputedStyle(chat));
        if (themeGlass === chat.classList.contains(GLASS_SAFE_CLASS)) return;
      }
      scheduleChatFadeRefresh();
    }
    function setChatFadeEnabled(enabled) {
      chatFadeEnabled = Boolean(enabled);
      try {
        HOST_WIN.localStorage.setItem(CHAT_FADE_ENABLED_KEY, String(chatFadeEnabled));
      } catch {
      }
      const input = state.panel?.querySelector('[data-tle-setting="chat-fade-enabled"]');
      if (input) input.checked = chatFadeEnabled;
      syncChatFadeBottomPadding();
      if (chatFadeEnabled) {
        ensureStyle();
        setChatFadeStatus("\u6B63\u5728\u521D\u59CB\u5316\u6E10\u9690\u4FA0\u2026");
        createChatFadeMirror();
      } else {
        clearChatFadeVisual();
        stopChatFadeWallpaperObservers();
        removeStyle();
        setChatFadeStatus("\u6E10\u9690\u4FA0\u5DF2\u5173\u95ED\u3002\u804A\u5929\u533A\u57DF\u3001\u58C1\u7EB8\u548C\u6BDB\u73BB\u7483\u5747\u6062\u590D\u4E3B\u9898\u539F\u6837\u3002");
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
        setChatFadeStatus("\u6E10\u9690\u4FA0\u9ED8\u8BA4\u5173\u95ED\u3002");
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
        resizeObserverPresent: Boolean(state.chatFade.resizeObserver)
      });
    }
    return Object.freeze({
      version: "1.0.6",
      start,
      destroy,
      setEnabled: setChatFadeEnabled,
      setBottomPaddingEnabled: setChatFadeBottomPaddingEnabled,
      refresh: scheduleChatFadeRefresh,
      refreshForChatLifecycle,
      syncWallpaper: scheduleChatFadeWallpaperSync,
      containsWallpaperNode(node) {
        return Boolean(node && [state.chatFade.bg1, state.chatFade.bgCustom].some((layer) => layer && (node === layer || layer.contains(node))));
      },
      getStatus
    });
  }

  // runtime/features/chat-fade/index.js
  var ENABLED_KEY = "tle.chatFade.enabled";
  var BOTTOM_PADDING_KEY = "tle.chatFade.bottomPadding";
  var SETTING_ENABLED = '[data-tle-setting="chat-fade-enabled"]';
  var SETTING_BOTTOM_PADDING = '[data-tle-setting="chat-fade-bottom-padding"]';
  function readBoolean(host, key, fallback) {
    try {
      const value = host.getLegacyStorageItem(key);
      if (value === "true") return true;
      if (value === "false") return false;
    } catch {
    }
    return fallback;
  }
  function createChatFadeModule(context) {
    if (context?.apiVersion !== 3) throw new Error("\u6E10\u9690\u4FA0\u9700\u8981 Core API v3\u3002");
    if (!context.signal || context.signal.aborted) throw new Error("\u6E10\u9690\u4FA0\u9700\u8981\u6709\u6548\u7684\u6A21\u5757\u751F\u547D\u5468\u671F\u3002");
    const host = context.services.get("host");
    const chatContext = context.services.get("chat-context");
    if (!host?.hostWindow || !host?.hostDocument || typeof host.getLegacyStorageItem !== "function" || typeof host.setLegacyStorageItem !== "function" || typeof chatContext?.subscribeLifecycle !== "function") {
      throw new Error("\u6E10\u9690\u4FA0\u7F3A\u5C11 Core \u5BBF\u4E3B\u6216\u804A\u5929\u751F\u547D\u5468\u671F\u80FD\u529B\u3002");
    }
    const HOST_DOC = host.hostDocument;
    const moduleWindow = Object.create(host.hostWindow);
    const legacyStorage = Object.freeze({
      getItem(key) {
        if (![ENABLED_KEY, BOTTOM_PADDING_KEY].includes(String(key))) {
          throw new Error("\u6E10\u9690\u4FA0\u65E0\u6743\u8BBF\u95EE\u8BE5\u65E7\u7248\u5B58\u50A8\u952E\u3002");
        }
        return host.getLegacyStorageItem(String(key));
      },
      setItem(key, value) {
        if (![ENABLED_KEY, BOTTOM_PADDING_KEY].includes(String(key))) {
          throw new Error("\u6E10\u9690\u4FA0\u65E0\u6743\u8BBF\u95EE\u8BE5\u65E7\u7248\u5B58\u50A8\u952E\u3002");
        }
        return host.setLegacyStorageItem(String(key), String(value));
      }
    });
    Object.defineProperty(moduleWindow, "localStorage", {
      configurable: false,
      enumerable: true,
      writable: false,
      value: legacyStorage
    });
    Object.freeze(moduleWindow);
    let disposed = false;
    let lifecycleCleanup = null;
    let resizeBound = false;
    let panelObserver = null;
    const engine = createTLEChatFadeEngine(moduleWindow, HOST_DOC, {
      enabled: readBoolean(host, ENABLED_KEY, false),
      bottomPaddingEnabled: readBoolean(host, BOTTOM_PADDING_KEY, true),
      getPanel: () => HOST_DOC.getElementById("tle-control-panel")
    });
    function onResize() {
      if (!disposed && engine.getStatus().enabled) engine.refresh();
    }
    function syncLifecycle() {
      if (disposed) return;
      if (engine.getStatus().enabled) {
        if (!lifecycleCleanup) {
          lifecycleCleanup = chatContext.subscribeLifecycle((event) => {
            if (event?.type === "chat-root-changed") engine.refresh();
            else if (["chat-changed", "chat-loaded"].includes(event?.type)) engine.refreshForChatLifecycle();
          });
        }
        if (!resizeBound) {
          moduleWindow.addEventListener?.("resize", onResize, { passive: true });
          resizeBound = true;
        }
        return;
      }
      lifecycleCleanup?.();
      lifecycleCleanup = null;
      if (resizeBound) {
        moduleWindow.removeEventListener?.("resize", onResize);
        resizeBound = false;
      }
    }
    function setEnabled(enabled) {
      if (disposed) return false;
      const result = engine.setEnabled(Boolean(enabled));
      syncLifecycle();
      return result;
    }
    function setBottomPaddingEnabled(enabled) {
      if (disposed) return false;
      return engine.setBottomPaddingEnabled(Boolean(enabled));
    }
    function syncExistingControls() {
      const enabledInput = HOST_DOC.querySelector(SETTING_ENABLED);
      const paddingInput = HOST_DOC.querySelector(SETTING_BOTTOM_PADDING);
      const status = HOST_DOC.querySelector("#tle-control-panel [data-tle-fade-status]");
      const current = engine.getStatus();
      if (enabledInput) enabledInput.checked = current.enabled;
      if (paddingInput) paddingInput.checked = current.bottomPaddingEnabled;
      if (status && !current.enabled && !status.textContent.trim()) {
        status.textContent = "\u6E10\u9690\u4FA0\u9ED8\u8BA4\u5173\u95ED\u3002";
      }
      if (current.enabled) engine.refresh();
      return Boolean(enabledInput || paddingInput || status);
    }
    function onSettingsChange(event) {
      const target = event.target;
      if (target?.matches?.(SETTING_ENABLED)) setEnabled(target.checked);
      else if (target?.matches?.(SETTING_BOTTOM_PADDING)) setBottomPaddingEnabled(target.checked);
    }
    HOST_DOC.addEventListener("change", onSettingsChange);
    engine.start();
    syncLifecycle();
    if (!syncExistingControls() && HOST_DOC.body && typeof moduleWindow.MutationObserver === "function") {
      panelObserver = new moduleWindow.MutationObserver(() => {
        if (!syncExistingControls()) return;
        panelObserver?.disconnect();
        panelObserver = null;
      });
      panelObserver.observe(HOST_DOC.body, { childList: true, subtree: true });
    }
    function destroy() {
      if (disposed) return false;
      disposed = true;
      HOST_DOC.removeEventListener("change", onSettingsChange);
      panelObserver?.disconnect();
      panelObserver = null;
      lifecycleCleanup?.();
      lifecycleCleanup = null;
      if (resizeBound) {
        moduleWindow.removeEventListener?.("resize", onResize);
        resizeBound = false;
      }
      engine.destroy();
      return true;
    }
    return {
      api: Object.freeze({
        version: "1.0.6",
        setEnabled,
        setBottomPaddingEnabled,
        refresh: engine.refresh,
        syncWallpaper: engine.syncWallpaper,
        containsWallpaperNode: engine.containsWallpaperNode,
        getStatus: engine.getStatus
      }),
      dispose: destroy
    };
  }

  // runtime/features/chat-fade/entry.js
  var definition = Object.freeze({
    id: "chat.fade",
    name: "\u6E10\u9690\u4FA0",
    version: "1.0.6",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: [
      "service:host",
      "service:chat-context"
    ],
    init: createChatFadeModule
  });
  return __toCommonJS(entry_exports);
})();
