// TLE independent module wrapper for 桃mini HD Avatar Engine 4.5.14.
// The module version is managed separately by the TLE Module Manifest.
export default function createHDAvatarModule(context) {
  const SCRIPT_WIN = context.host.scriptWindow;
  const WIN = context.host.window;
  const DOC = context.host.document;
  const engine = createTLEHDAvatarEngine(SCRIPT_WIN, WIN, DOC);
  return {
    api: engine,
    destroy() { engine?.stop?.(); },
  };
}

// TLE integrated engine, based on 桃mini「哇！头像变清晰啦！」v4.5.14.
// Original avatar-loading technique by 桃mini, integrated with the author's permission.
// TLE host adaptation and compatibility handling: 小松鼠 & ChatGPT（小松7）.
function createTLEHDAvatarEngine(SCRIPT_WIN, WIN, DOC) {
  'use strict';
  const VERSION = '4.5.14';
  const noop = () => false;
  if (WIN?.__TAURITAVERN__ || WIN?.__TAURI_RUNNING__ === true) {
    return { version: VERSION, owner: 'TT-native', host: 'tt', active: false, stop: noop,
      getStatus: () => ({ version: VERSION, owner: 'TT-native', host: 'tt', active: false }) };
  }
  if (!DOC?.body || typeof WIN?.MutationObserver !== 'function' ||
      typeof WIN?.AbortController !== 'function' || typeof WIN?.requestAnimationFrame !== 'function') {
    return { version: VERSION, owner: 'TLE', host: 'st', active: false, reason: 'unsupported-host-api', stop: noop,
      getStatus: () => ({ version: VERSION, owner: 'TLE', host: 'st', active: false, reason: 'unsupported-host-api' }) };
  }
  const CHAT_SELECTOR = '.mesAvatarWrapper img';
  const SELECTOR = '.mesAvatarWrapper img, #right-nav-panel #avatar-and-name-block .expander #avatar_div img, #right-nav-panel #rm_print_characters_block .character_select > .avatar img, #user_avatar_block > .avatar-container > .avatar img, .freesia-gallery-avatar img, .freesia-gallery-avatar-frame img, .freesia-gallery-detail-avatar img';
  const INSTANCE = '__hdAvatar459Cleanup';
  // Share the original instance key so standalone 桃mini 4.5.14 and TLE never
  // run two URL-rewriting engines against the same images.
  const previous = WIN[INSTANCE];
  if (typeof previous === 'function') {
    try { previous(); }
    catch (error) { console.warn('[TLE HD Avatar] Previous engine cleanup failed.', error); }
  }
  const state = {
    cleaned: false, queued: false, frame: null, observer: null,
    pendingImages: new Set(), pendingFullScan: false,
    records: new WeakMap(), versions: new Map(), off: [],
    generation: { avatar: 0, persona: 0 },
    session: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    abort: new WIN.AbortController(),
  };
  const temporary = img => img.dataset.tempIdentityAvatarBound === '1';
  function isLegacyChatOverlay(img) {
    if (!img?.matches?.(CHAT_SELECTOR)) return false;
    const wrapper = img.closest('.mesAvatarWrapper');
    // The 260402 Div/Canvas script owns chat avatars when these markers exist.
    // Keep it isolated to chat avatars; TLE still enhances every other target.
    return Boolean(img.dataset.hdFixed === 'true' ||
      wrapper?.querySelector('.hd-avatar-layer-div, .hd-avatar-layer-canvas'));
  }
  const isAvatar = img => img?.matches?.(SELECTOR) && !isLegacyChatOverlay(img);
  const setAttr = (img, name, value) => {
    if (value === null) img.removeAttribute(name);
    else if (img.getAttribute(name) !== value) img.setAttribute(name, value);
  };

  // Accept direct /characters/ and /User%20Avatars/ URLs as well as thumbnails.
  // This is idempotent with AvatarDeblur's thumbnail-to-original URL rewrite.
  // TLE does not wrap fetch or rewrite CSS backgrounds.
  function parseSource(source) {
    if (!source) return null;
    try {
      const url = new WIN.URL(source, DOC.baseURI);
      if (url.origin !== new WIN.URL(DOC.baseURI).origin) return null;
      let file, type, hd;
      if (/\/thumbnail\/?$/i.test(url.pathname)) {
        type = url.searchParams.get('type');
        file = url.searchParams.get('file'); // URLSearchParams already decodes once.
        if (!file || !['avatar', 'persona'].includes(type)) return null;
        // Preserve literal %, # and ? in filenames; encode each path segment once.
        const encoded = file.split('/').map(encodeURIComponent).join('/');
        hd = new WIN.URL((type === 'persona' ? '/User%20Avatars/' : '/characters/') + encoded, DOC.baseURI);
      } else if (/^\/(characters|User%20Avatars)\//i.test(url.pathname)) {
        type = /^\/characters\//i.test(url.pathname) ? 'avatar' : 'persona';
        file = decodeURIComponent(url.pathname.replace(/^\/[^/]+\//, ''));
        hd = new WIN.URL(url.href);
        // Strip only metadata added by this script when re-adopting an HD URL.
        if (hd.searchParams.has('hd_avatar')) hd.searchParams.delete('file');
        hd.searchParams.delete('hd_avatar');
      } else return null;
      return { file, type, hd: hd.href, key: `${type}:${file}` };
    } catch { return null; }
  }

  function token(info) {
    return `${state.session}-${state.generation[info.type]}-${state.versions.get(info.key) || 0}`;
  }
  function invalidate(key) {
    state.versions.set(key, (state.versions.get(key) || 0) + 1);
  }
  function clearMarkers(img) {
    for (const key of Object.keys(img.dataset)) {
      if (key.startsWith('hd55')) delete img.dataset[key];
    }
  }
  function mirror(img, rec) {
    // Keep the existing temporary-identity script's snapshot/restore protocol.
    img.dataset.hd55ThumbSrc = rec.source;
    img.dataset.hd55File = rec.info.file;
    img.dataset.hd55HdUrl = rec.info.hd;
    img.dataset.hd55Bound = '1';
    for (const [attr, key] of [['srcset', 'Srcset'], ['sizes', 'Sizes']]) {
      img.dataset[`hd55Original${key}`] = rec[attr] ?? '';
      if (rec[attr] !== null) img.dataset[`hd55Original${key}Stored`] = '1';
      else delete img.dataset[`hd55Original${key}Stored`];
    }
  }
  function suppress(img, rec) {
    for (const attr of ['srcset', 'sizes']) {
      if (img.hasAttribute(attr)) {
        rec[attr] = img.getAttribute(attr);
        img.removeAttribute(attr);
      }
    }
    mirror(img, rec);
  }
  function restoreResponsive(img, rec) {
    // Respect an external update that arrived immediately before cleanup.
    for (const attr of ['srcset', 'sizes']) {
      if (!img.hasAttribute(attr)) setAttr(img, attr, rec[attr]);
    }
  }

  function apply(img) {
    if (state.cleaned || temporary(img) || !isAvatar(img)) return;
    let rec = state.records.get(img);
    const current = img.getAttribute('src');
    if (!rec || (current !== rec.applied && current !== rec.source)) {
      const info = parseSource(current);
      if (!info) {
        if (rec) {
          // An external/data/blob/default avatar replaces this image; leave it alone.
          clearMarkers(img);
          state.records.delete(img);
        }
        return;
      }
      // A DOM node reused for a different avatar starts with fresh source metadata.
      rec = { source: current, info, applied: null, failed: null,
        srcset: img.getAttribute('srcset'), sizes: img.getAttribute('sizes') };
      state.records.set(img, rec);
    }
    const version = token(rec.info);
    if (rec.failed === version) return;
    suppress(img, rec);
    const url = new WIN.URL(rec.info.hd);
    url.searchParams.set('hd_avatar', version);
    // Tavern's native avatar zoom reads the filename after the final '='.
    // Keep the encoded filename last; the static image route ignores the query.
    // encodeURIComponent preserves spaces as %20 (URLSearchParams uses '+').
    url.searchParams.delete('file');
    rec.applied = `${url.href}&file=${encodeURIComponent(rec.info.file)}`;
    setAttr(img, 'src', rec.applied);
  }
  function scan(images = null) {
    if (state.cleaned) return;
    if (images === null) DOC.querySelectorAll(SELECTOR).forEach(apply);
    else images.forEach(apply);
  }
  function collectAvatarImages(node, target) {
    if (!node || node.nodeType !== 1) return;
    if (isAvatar(node)) target.add(node);
    node.querySelectorAll?.(SELECTOR).forEach(img => {
      if (isAvatar(img)) target.add(img);
    });
  }
  function queueScan(images = null) {
    if (state.cleaned) return;
    if (images === null) state.pendingFullScan = true;
    else images.forEach(img => state.pendingImages.add(img));
    if (state.queued) return;
    state.queued = true;
    state.frame = WIN.requestAnimationFrame(() => {
      state.queued = false;
      state.frame = null;
      const fullScan = state.pendingFullScan;
      const pending = state.pendingImages;
      state.pendingFullScan = false;
      state.pendingImages = new Set();
      scan(fullScan ? null : pending);
    });
  }

  function onMutations(mutations) {
    if (state.cleaned) return;
    const relevantImages = new Set();
    const changed = new Set();
    for (const mutation of mutations) {
      const img = mutation.target;
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach(node => collectAvatarImages(node, relevantImages));
        continue;
      }
      if (!isAvatar(img) || temporary(img)) continue;
      const rec = state.records.get(img);
      if (mutation.attributeName === 'src' && rec) {
        const current = img.getAttribute('src');
        // Ignore our own src assignment and error fallback. Detect native reloads,
        // including assigning an unchanged src after a same-name avatar upload.
        if (current === rec.applied && mutation.oldValue !== current) continue;
        if (current === rec.source && rec.failed === token(rec.info) && mutation.oldValue === rec.applied) continue;
        const info = current === rec.applied ? rec.info : parseSource(current);
        if (info) changed.add(info.key);
      }
      relevantImages.add(img);
    }
    changed.forEach(invalidate);
    if (relevantImages.size) queueScan(relevantImages);
  }

  function onError(event) {
    const img = event.target;
    if (!isAvatar(img) || temporary(img) || state.cleaned) return;
    const rec = state.records.get(img);
    // Ignore an obsolete request's error after another source has already loaded.
    if (!rec || img.getAttribute('src') !== rec.applied || !img.complete || img.naturalWidth > 0) return;
    rec.failed = token(rec.info);
    setAttr(img, 'src', rec.source);
    restoreResponsive(img, rec);
    clearMarkers(img);
  }

  function bindTavernEvents() {
    let context;
    try { context = WIN.SillyTavern?.getContext?.(); } catch {}
    const helper = WIN.TavernHelper;
    const eventTypes = SCRIPT_WIN.tavern_events || WIN.tavern_events || context?.eventTypes || {};
    const names = {
      CHARACTER_EDITED: 'character_edited', CHARACTER_PAGE_LOADED: 'character_page_loaded',
      PERSONA_CHANGED: 'persona_changed', PERSONA_UPDATED: 'persona_updated',
      CHAT_CHANGED: 'chat_id_changed', MORE_MESSAGES_LOADED: 'more_messages_loaded',
      USER_MESSAGE_RENDERED: 'user_message_rendered', CHARACTER_MESSAGE_RENDERED: 'character_message_rendered',
      MESSAGE_UPDATED: 'message_updated',
    };
    for (const [name, fallback] of Object.entries(names)) {
      const callback = () => {
        if (state.cleaned) return;
        if (name === 'CHARACTER_EDITED') state.generation.avatar++;
        if (name === 'PERSONA_UPDATED' || name === 'PERSONA_CHANGED') state.generation.persona++;
        // Never put an old thumbnail back when switching chats/personas.
        queueScan();
      };
      const event = eventTypes[name] || fallback;
      try {
        if (context?.eventSource?.on && context.eventSource.removeListener) {
          context.eventSource.on(event, callback);
          state.off.push(() => context.eventSource.removeListener(event, callback));
        } else {
          const owner = typeof SCRIPT_WIN.eventOn === 'function' ? SCRIPT_WIN : helper;
          if (typeof owner?.eventOn !== 'function') continue;
          const handle = owner.eventOn(event, callback);
          state.off.push(() => {
            if (typeof handle?.stop === 'function') handle.stop();
            else owner.eventRemoveListener?.(event, callback);
          });
        }
      } catch (error) { console.warn('[高清头像 4.5.14] 事件绑定失败', name, error); }
    }
  }

  let api = null;

  function cleanup() {
    if (state.cleaned) return;
    state.cleaned = true;
    state.observer?.disconnect();
    state.abort.abort();
    if (state.frame !== null) WIN.cancelAnimationFrame(state.frame);
    state.off.forEach(off => { try { off(); } catch {} });
    DOC.querySelectorAll(SELECTOR).forEach(img => {
      if (temporary(img)) return;
      const rec = state.records.get(img);
      if (!rec) return;
      if (img.getAttribute('src') === rec.applied) {
        setAttr(img, 'src', rec.source);
        restoreResponsive(img, rec);
      }
      clearMarkers(img);
    });
    state.versions.clear();
    if (WIN.__TLE_HD_AVATAR_ENGINE__ === api) delete WIN.__TLE_HD_AVATAR_ENGINE__;
    if (WIN[INSTANCE] === cleanup) delete WIN[INSTANCE];
  }

  cleanup.__tleHdAvatarEngine = true;
  cleanup.version = VERSION;
  WIN[INSTANCE] = cleanup;
  state.observer = new WIN.MutationObserver(onMutations);
  state.observer.observe(DOC.body, {
    subtree: true, childList: true, attributes: true, attributeOldValue: true,
    attributeFilter: ['src', 'srcset', 'sizes', 'class', 'is_user', 'data-temp-identity-avatar-bound'],
  });
  DOC.addEventListener('error', onError, { capture: true, signal: state.abort.signal });
  SCRIPT_WIN.addEventListener('pagehide', cleanup, { once: true, signal: state.abort.signal });
  SCRIPT_WIN.addEventListener('beforeunload', cleanup, { once: true, signal: state.abort.signal });
  bindTavernEvents();
  scan();
  api = {
    version: VERSION,
    owner: 'TLE',
    host: 'st',
    active: true,
    stop: cleanup,
    getStatus: function () {
      return {
        version: VERSION,
        owner: 'TLE',
        host: 'st',
        active: !state.cleaned,
        observerActive: Boolean(state.observer && !state.cleaned),
        legacyChatOverlayDetected: Boolean(DOC.querySelector('.mesAvatarWrapper img[data-hd-fixed="true"], .mesAvatarWrapper .hd-avatar-layer-div, .mesAvatarWrapper .hd-avatar-layer-canvas')),
      };
    },
  };
  WIN.__TLE_HD_AVATAR_ENGINE__ = api;
  console.log('[TLE HD Avatar] 桃mini 4.5.14 引擎已接管 ST 头像区域。');
  return api;
}
