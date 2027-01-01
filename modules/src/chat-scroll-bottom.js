// TLE Chat Scroll Bottom Engine — authoritative source for Core fallback and remote module.
// Preserves the existing return-to-latest control, generation indicator and native event semantics.
function createTLEChatScrollBottomEngine(HOST_WIN, HOST_DOC, options = {}) {
  if (!HOST_WIN || !HOST_DOC) throw new Error('Chat Scroll Bottom requires a host window and document.');
  const STYLE_ID = 'tle-chat-scroll-bottom-style';
  const STYLE_TEXT = `/* Return-to-latest control: anchored to the composer, never part of its layout. */
#tle-scroll-bottom {
  position: absolute !important; inset: auto auto calc(100% + 10px) 50% !important; z-index: 40 !important;
  display: grid !important; place-items: center !important; width: 30px !important; min-width: 30px !important;
  height: 30px !important; min-height: 30px !important; margin: 0 !important; padding: 0 !important;
  box-sizing: border-box !important; appearance: none !important; -webkit-appearance: none !important;
  border: 0 !important;
  border-radius: 50% !important; color: var(--SmartThemeBodyColor, inherit) !important;
  background-color: var(--SmartThemeBlurTintColor, #282027) !important;
  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1) !important;
  box-shadow: 0 0 2px rgba(0 0 0 / 22%) !important; font: inherit !important; font-size: 17px !important;
  line-height: 1 !important; opacity: 0; visibility: hidden; pointer-events: none;
  transform: translate(-50%, 5px); transition: opacity .18s ease, transform .18s ease, visibility .18s ease;
  cursor: pointer; touch-action: manipulation;
}
#tle-scroll-bottom[data-visible="true"] { opacity: 1; visibility: visible; pointer-events: auto; transform: translate(-50%, 0); }
#tle-scroll-bottom:disabled { cursor: default; opacity: 1; }
#tle-scroll-bottom > .tle-scroll-arrow { display: block; font-size: 16px; line-height: 1; }
#tle-scroll-bottom > .tle-scroll-dots { display: inline-flex; align-items: center; justify-content: center; gap: 3px; height: 12px; }
#tle-scroll-bottom > .tle-scroll-dots > i {
  display: block; width: 4px; height: 4px; border-radius: 50%; background: currentColor; opacity: .45;
  animation: tle-scroll-dot-pulse 1.05s ease-in-out infinite;
}
#tle-scroll-bottom > .tle-scroll-dots > i:nth-child(2) { animation-delay: .15s; }
#tle-scroll-bottom > .tle-scroll-dots > i:nth-child(3) { animation-delay: .3s; }
@keyframes tle-scroll-dot-pulse {
  0%, 65%, 100% { opacity: .35; transform: translateY(0); }
  32% { opacity: 1; transform: translateY(-2px); }
}
@media (prefers-reduced-motion: reduce) {
  #tle-scroll-bottom { transition: none; }
  #tle-scroll-bottom > .tle-scroll-dots > i { animation: none; opacity: .85; }
}`;
  const THRESHOLD = 100;
  const SCROLL_SAMPLE_MS = 80;
  const requestFrame = typeof HOST_WIN.requestAnimationFrame === 'function'
    ? HOST_WIN.requestAnimationFrame.bind(HOST_WIN) : callback => HOST_WIN.setTimeout(callback, 16);
  const cancelFrame = typeof HOST_WIN.cancelAnimationFrame === 'function'
    ? HOST_WIN.cancelAnimationFrame.bind(HOST_WIN) : id => HOST_WIN.clearTimeout(id);
  const state = {
    destroyed: false, started: false, enabled: Boolean(options.enabled),
    chat: null, form: null, button: null, frame: 0, generating: false, generationDirty: false,
    generationIntent: false, stopButton: null, stopObserver: null,
    onScroll: null, scrollTimer: 0, postFrameTimer: 0, scrollFrame: false,
    lastScrollSample: -Infinity, eventSource: null, eventListeners: [],
  };

  // TT 2.5.1 queues scrollTop = scrollHeight before its scroll listener
  // can see the first upward pan. Let that listener take over naturally.
  // Only shield this chat during the gesture and the last queued frame.
  let touchChat = null, origin = null, shield = null, releaseFrame = 0;
  function releasePan() {
    if (releaseFrame) cancelFrame(releaseFrame);
    releaseFrame = 0;
    origin = null;
    if (!shield) return;
    const { chat, set } = shield;
    shield = null;
    if (Object.getOwnPropertyDescriptor(chat, 'scrollTop')?.set === set) {
      Reflect.deleteProperty(chat, 'scrollTop');
    }
  }
  function startPan(event) {
    releasePan();
    if (event.touches.length !== 1 || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const { identifier, clientX, clientY } = event.touches[0];
    origin = { identifier, clientX, clientY };
  }
  function movePan(event) {
    if (!origin) return;
    const point = event.touches[0];
    if (event.touches.length !== 1 || point.identifier !== origin.identifier) { origin = null; return; }
    const dx = point.clientX - origin.clientX, dy = point.clientY - origin.clientY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    origin = null;
    if (dy <= Math.abs(dx) || event.defaultPrevented) return;
    const chat = touchChat;
    if (!chat || (!state.generating && chat !== mobileChat) || !chat.isConnected) return;
    // Preserve third-party accessors and nested reading panes.
    if (shield || Object.hasOwn(chat, 'scrollTop') || !Object.isExtensible(chat)) return;
    for (let node = event.target; node && node !== chat; node = node.parentElement) {
      if (node.scrollTop > 0 && /^(auto|scroll|overlay)$/.test(HOST_WIN.getComputedStyle(node).overflowY)) return;
    }
    const proto = HOST_DOC.defaultView?.Element?.prototype;
    const native = proto && Object.getOwnPropertyDescriptor(proto, 'scrollTop');
    if (!native?.get || !native.set || chat.scrollHeight <= chat.clientHeight) return;
    // TT uses the full height, beyond the legal range. Real offsets,
    // ChatSurface corrections and browser-driven panning stay untouched.
    function set(top) {
      if (shield?.set === set && this === chat && top === chat.scrollHeight) return;
      native.set.call(this, top);
    }
    if (deferDots && state.enabled) {
      manualReturn = true;
      queueUpdate();
    }
    if (Reflect.defineProperty(chat, 'scrollTop', { configurable: true, get: native.get, set })) {
      shield = { chat, set };
    }
  }
  function endPan() {
    origin = null;
    if (!shield || releaseFrame) return;
    // A quick flick may end before WebKit dispatches its first scroll.
    releaseFrame = requestFrame(() => { releaseFrame = requestFrame(releasePan); });
  }
  const panEvents = [['touchstart', startPan], ['touchmove', movePan], ['touchend', endPan], ['touchcancel', endPan]];
  function bindPan(chat) {
    if (touchChat === chat) return;
    releasePan();
    for (const [type, handler] of panEvents) {
      touchChat?.removeEventListener(type, handler, true);
      chat?.addEventListener(type, handler, { passive: true, capture: true });
    }
    touchChat = chat;
  }
  // TT's data-generating flag belongs to the host, independently of the
  // optional button. Only this single attribute is observed between replies.
  let mobileChat = null, generationObserver = null, rootObserver = null;
  let tailObserver = null, contentObserver = null, waiting = null;
  let held = null, measureFrame = 0;
  // A waiting TT reply needs the same quiet composer as when the feature
  // is off. Keep the control detached until content arrives. A real pan
  // can still request a static return arrow, independently of the dots.
  let deferDots = false, manualReturn = false;
  function deferIndicator(next) {
    if (next === deferDots) return;
    deferDots = next;
    manualReturn = false;
    if (next) {
      clearScrollTimer();
      clearPostFrameTimer();
      state.button?.remove();
    } else {
      queueUpdate();
    }
  }
  function restorePlaceholder() {
    if (measureFrame) cancelFrame(measureFrame);
    measureFrame = 0;
    contentObserver?.disconnect();
    contentObserver = null;
    waiting = null;
    if (!held) return;
    const { row, applied, value, priority } = held;
    held = null;
    if (row.style.getPropertyValue('min-block-size') !== applied ||
        row.style.getPropertyPriority('min-block-size') !== 'important') return;
    if (value) row.style.setProperty('min-block-size', value, priority);
    else row.style.removeProperty('min-block-size');
  }
  function stopWaiting() {
    tailObserver?.disconnect();
    tailObserver = null;
    restorePlaceholder();
    deferIndicator(false);
  }
  function hasReply(row, text) {
    if (!text || !text.isConnected || !row.contains(text)) return true;
    if (text.firstChild?.textContent?.length > 64) return true;
    if (row.querySelector('.mes_reasoning_details[data-has-content="true"], .edit_textarea, .reasoning_edit_textarea')) return true;
    if (row.querySelector('.mes_reasoning')?.textContent.trim()) return true;
    if (text.querySelector('img, video, iframe, pre, textarea, svg, audio')) return true;
    return !/^[.\u2026\s]*$/.test(text.textContent);
  }
  function trackPlaceholder() {
    // TT keeps the tail mounted, occasionally followed by a spacer.
    let row = mobileChat?.lastElementChild;
    while (row && !row.classList.contains('mes')) row = row.previousElementSibling;
    if (!row?.matches('.last_mes[is_user="false"]:not([is_system="true"])')) row = null;
    if (row === waiting) return;
    restorePlaceholder();
    if (!row) return;
    const text = row.querySelector('.mes_text');
    if (hasReply(row, text)) { deferIndicator(false); return; }
    deferIndicator(true);
    waiting = row;
    // Keep the tallest measured placeholder until the first real content.
    // A minimum never clips a taller reply. Do not write scrollTop here.
    const measure = () => {
      measureFrame = 0;
      if (!row.isConnected || hasReply(row, text)) { stopWaiting(); return; }
      const style = HOST_WIN.getComputedStyle(row);
      const px = key => Number.parseFloat(style[key]) || 0;
      const edges = style.boxSizing === 'border-box' ? 0 :
        px('paddingTop') + px('paddingBottom') + px('borderTopWidth') + px('borderBottomWidth');
      const height = row.offsetHeight - edges;
      if (!(height > 0) || height <= (held?.height || 0)) return;
      if (held && (row.style.getPropertyValue('min-block-size') !== held.applied ||
          row.style.getPropertyPriority('min-block-size') !== 'important')) return;
      held ||= { row, value: row.style.getPropertyValue('min-block-size'),
        priority: row.style.getPropertyPriority('min-block-size') };
      held.height = height;
      row.style.setProperty('min-block-size', height + 'px', 'important');
      held.applied = row.style.getPropertyValue('min-block-size');
    };
    function check() {
      if (hasReply(row, text)) { stopWaiting(); return; }
      if (!measureFrame) measureFrame = requestFrame(measure);
    }
    contentObserver = new HOST_WIN.MutationObserver(check);
    const changes = { childList: true, characterData: true, subtree: true };
    contentObserver.observe(text, changes);
    const reasoning = row.querySelector('.mes_reasoning_details');
    if (reasoning) contentObserver.observe(reasoning, { ...changes, attributes: true, attributeFilter: ['data-has-content'] });
    measureFrame = requestFrame(measure);
  }
  function setMobileChat(chat) {
    if (chat === mobileChat) return;
    stopWaiting();
    mobileChat = chat;
    bindPan(chat);
    if (!chat) return;
    deferIndicator(true);
    // The assistant row is inserted after the waiting period starts.
    // Never subscribe to token changes across the chat tree.
    tailObserver = new HOST_WIN.MutationObserver(trackPlaceholder);
    tailObserver.observe(chat, { childList: true });
    trackPlaceholder();
  }
  function syncMobileStream() {
    const active = !state.destroyed && HOST_DOC.body.dataset.generating === 'true';
    const chat = active ? HOST_DOC.getElementById('chat') : null;
    if (!active) {
      rootObserver?.disconnect();
      rootObserver = null;
    } else if (!rootObserver) {
      const shell = chat?.parentElement || HOST_DOC.getElementById('sheld');
      if (shell) {
        rootObserver = new HOST_WIN.MutationObserver(syncMobileStream);
        rootObserver.observe(shell, { childList: true });
      }
    }
    setMobileChat(chat);
  }
  function startMobileStream() {
    if (!options.mobileTT || !HOST_DOC.body || !HOST_WIN.MutationObserver) return;
    generationObserver = new HOST_WIN.MutationObserver(syncMobileStream);
    generationObserver.observe(HOST_DOC.body, { attributes: true, attributeFilter: ['data-generating'] });
    syncMobileStream();
  }
  function isNativeGenerationVisible() {
    if (typeof options.isGenerating === 'function') {
      try { return Boolean(options.isGenerating()); } catch { return false; }
    }
    const stop = HOST_DOC.querySelector('#mes_stop');
    if (!stop || stop.hidden) return false;
    let style;
    try { style = HOST_WIN.getComputedStyle(stop); } catch { return false; }
    return style.display !== 'none' && style.visibility !== 'hidden' && stop.getClientRects().length > 0;
  }
  function refreshGeneration() {
    state.generationDirty = true;
    queueUpdate();
  }
  function bindNativeStopButton() {
    const stop = HOST_DOC.getElementById('mes_stop');
    if (state.stopButton === stop) return;
    state.stopObserver?.disconnect();
    state.stopObserver = null;
    state.stopButton = stop;
    if (stop && typeof HOST_WIN.MutationObserver === 'function') {
      // GENERATION_STARTED is emitted before ST evaluates slash commands.
      // A native stop button becoming visible confirms an actual generation,
      // including delayed generation starts. Observe only that one element.
      state.stopObserver = new HOST_WIN.MutationObserver(() => {
        if (state.generationIntent || state.generating) refreshGeneration();
      });
      state.stopObserver.observe(stop, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    }
    if (state.generationIntent || state.generating) refreshGeneration();
  }
  function ensureStyle() {
    let style = HOST_DOC.getElementById(STYLE_ID);
    if (!style) {
      style = HOST_DOC.createElement('style'); style.id = STYLE_ID; style.textContent = STYLE_TEXT;
      (HOST_DOC.head || HOST_DOC.documentElement).appendChild(style);
    }
    return style;
  }
  function removeStyle() { HOST_DOC.getElementById(STYLE_ID)?.remove(); }
  function clearScrollTimer() {
    if (state.scrollTimer) HOST_WIN.clearTimeout(state.scrollTimer);
    state.scrollTimer = 0;
  }
  function clearPostFrameTimer() {
    if (state.postFrameTimer) HOST_WIN.clearTimeout(state.postFrameTimer);
    state.postFrameTimer = 0;
  }
  function queueUpdate(scrollOnly = false) {
    if (state.destroyed || !state.enabled) return;
    // Native lifecycle events supersede a scroll sample and retain their
    // existing next-frame semantics, even when a scroll frame is pending.
    if (!scrollOnly) {
      clearScrollTimer();
      clearPostFrameTimer();
      state.scrollFrame = false;
    }
    if (state.frame || state.postFrameTimer) return;
    state.scrollFrame = scrollOnly;
    state.frame = requestFrame(() => {
      state.frame = 0;
      const deferRead = state.scrollFrame;
      state.scrollFrame = false;
      if (state.destroyed || !state.enabled) return;
      if (!deferRead) { updateButton(); return; }
      // A read in rAF can force layout after virtualization writes in that
      // same frame. A subsequent task gives the browser a rendering
      // opportunity first. It is best effort, not a guaranteed paint fence.
      state.postFrameTimer = HOST_WIN.setTimeout(() => {
        state.postFrameTimer = 0;
        if (state.destroyed || !state.enabled) return;
        state.lastScrollSample = HOST_WIN.performance?.now?.() ?? Date.now();
        updateButton();
      }, 0);
    });
  }
  function queueScrollUpdate() {
    if (deferDots && !manualReturn) return;
    if (state.destroyed || !state.enabled || state.frame || state.scrollTimer || state.postFrameTimer) return;
    const now = HOST_WIN.performance?.now?.() ?? Date.now();
    const remaining = SCROLL_SAMPLE_MS - (now - state.lastScrollSample);
    if (remaining <= 0) {
      queueUpdate(true);
    } else {
      // One trailing sample even if scrolling stops; no idle timer or polling.
      state.scrollTimer = HOST_WIN.setTimeout(() => {
        state.scrollTimer = 0;
        queueUpdate(true);
      }, Math.ceil(remaining));
    }
  }
  function updateButton() {
    const chat = state.chat, button = state.button;
    if (!chat?.isConnected || !button || !state.form?.isConnected) return;
    // Coalesce lifecycle and native stop-button changes into one read,
    // before geometry and writes.
    if (state.generationDirty) {
      state.generationDirty = false;
      const confirmed = isNativeGenerationVisible();
      if (state.generating && !confirmed) state.generationIntent = false;
      state.generating = confirmed;
    }
    if (deferDots && !manualReturn) return;
    const hasMessages = Boolean(chat.querySelector('.mes'));
    const distance = hasMessages ? Math.max(0, chat.scrollHeight - chat.clientHeight - chat.scrollTop) : 0;
    if (deferDots && distance < 5) {
      if (button.isConnected) {
        button.remove();
        manualReturn = false;
      }
      return;
    }
    const generating = Boolean(!deferDots && state.generating && hasMessages);
    // Match the host's <5px follow zone while a reply is growing.
    const away = hasMessages && ((generating || deferDots) ? distance >= 5 : distance > THRESHOLD);
    bindPan(mobileChat || (generating ? chat : null));
    const visible = hasMessages && (away || generating);
    const mode = generating ? 'generating' : 'return';
    if (button.dataset.mode !== mode) {
      button.dataset.mode = mode;
      button.innerHTML = generating
        ? '<span class="tle-scroll-dots" aria-hidden="true"><i></i><i></i><i></i></span>'
        : '<i class="fa-solid fa-arrow-down tle-scroll-arrow" aria-hidden="true"></i>';
    }
    // The geometry is read once per frame above. Do not invalidate style or
    // awaken host observers when the visible/generation state has not changed.
    const visibleValue = String(visible);
    const ariaHidden = String(!visible);
    const ariaLabel = generating ? (away ? 'AI 正在回复，点击回到底部' : 'AI 正在回复') : '回到底部';
    const title = generating ? (away ? 'AI 正在回复 · 点击回到底部' : 'AI 正在回复') : '回到底部';
    if (button.dataset.visible !== visibleValue) button.dataset.visible = visibleValue;
    if (button.disabled !== !away) button.disabled = !away;
    if (button.getAttribute('aria-hidden') !== ariaHidden) button.setAttribute('aria-hidden', ariaHidden);
    if (button.getAttribute('aria-label') !== ariaLabel) button.setAttribute('aria-label', ariaLabel);
    if (button.title !== title) button.title = title;
    // Set mode and accessibility before attaching, avoiding a stale frame.
    if (button.parentElement !== state.form) state.form.appendChild(button);
  }
  function onButtonClick(event) {
    event.preventDefault(); event.stopPropagation();
    const chat = state.chat;
    if (!chat?.isConnected || !state.button || state.button.disabled) return;
    releasePan();
    if (deferDots) {
      manualReturn = false;
      state.button.remove();
    }
    const reduced = HOST_WIN.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const top = chat.scrollHeight;
    const behavior = (deferDots || state.generating) ? 'instant' : (reduced ? 'auto' : 'smooth');
    try { chat.scrollTo({ top, behavior }); }
    catch { chat.scrollTop = top; }
    queueUpdate();
  }
  function syncElements() {
    if (state.destroyed || !state.enabled) return;
    const chat = HOST_DOC.getElementById('chat'), form = HOST_DOC.getElementById('form_sheld');
    bindNativeStopButton();
    if (state.chat !== chat || !form) bindPan(mobileChat);
    if (state.chat !== chat) {
      if (state.chat && state.onScroll) state.chat.removeEventListener('scroll', state.onScroll);
      clearScrollTimer();
      clearPostFrameTimer();
      state.lastScrollSample = -Infinity;
      state.chat = chat || null;
      if (state.chat) { state.onScroll ||= queueScrollUpdate; state.chat.addEventListener('scroll', state.onScroll, { passive: true }); }
    }
    if (state.form !== form) {
      state.form = form || null;
      if (!form) { state.button?.remove(); state.button = null; }
    }
    if (!form) { state.button?.remove(); state.button = null; queueUpdate(); return; }
    if (!state.button) {
      const button = HOST_DOC.createElement('button');
      button.id = 'tle-scroll-bottom'; button.type = 'button'; button.className = 'tle-scroll-bottom';
      button.dataset.visible = 'false'; button.setAttribute('aria-label', '回到底部');
      button.setAttribute('aria-hidden', 'true'); button.title = '回到底部';
      button.addEventListener('click', onButtonClick);
      state.button = button;
    }
    if (!deferDots && state.button.parentElement !== form) {
      // Keep the same control and its click handler when Tavern replaces the native composer.
      form.appendChild(state.button);
    }
    queueUpdate();
  }
  function clearEventSubscriptions() {
    if (!state.eventSource) return;
    const remove = state.eventSource.removeListener || state.eventSource.off;
    if (typeof remove === 'function') for (const { type, handler } of state.eventListeners) {
      try { remove.call(state.eventSource, type, handler); } catch {}
    }
    state.eventSource = null; state.eventListeners = [];
  }
  function bindEvents() {
    if (!state.enabled || state.eventSource) return;
    const context = HOST_WIN.SillyTavern?.getContext?.();
    const source = context?.eventSource, types = context?.eventTypes || context?.event_types;
    if (!source || typeof source.on !== 'function' || !types) return;
    const listeners = [];
    const add = (key, handler) => {
      const type = types[key];
      if (typeof type !== 'string' || !type) return;
      source.on(type, handler); listeners.push({ type, handler });
    };
    add('GENERATION_STARTED', (type, _details, dryRun) => {
      const generationType = String(type || '').toLowerCase();
      if (dryRun) return;
      if (generationType === 'quiet' || generationType === 'impersonate') {
        if (!state.generating) {
          state.generationIntent = false;
          state.generationDirty = false;
        }
        return;
      }
      state.generationIntent = true;
      bindNativeStopButton();
      refreshGeneration();
    });
    const finish = () => {
      setMobileChat(null);
      bindPan(null);
      state.generationIntent = false; state.generationDirty = false;
      state.generating = false; queueUpdate();
    };
    add('GENERATION_ENDED', finish); add('GENERATION_STOPPED', finish);
    const resetChat = () => {
      releasePan();
      stopWaiting();
      bindPan(mobileChat);
      refreshGeneration();
    };
    add('CHAT_CHANGED', resetChat); add('CHAT_LOADED', resetChat);
    const refreshMessages = () => queueUpdate();
    for (const key of ['MESSAGE_SENT','MESSAGE_RECEIVED','MESSAGE_UPDATED','MESSAGE_SWIPED','MESSAGE_DELETED',
      'MORE_MESSAGES_LOADED','USER_MESSAGE_RENDERED','CHARACTER_MESSAGE_RENDERED']) add(key, refreshMessages);
    state.eventSource = source; state.eventListeners = listeners; state.generating = isNativeGenerationVisible();
  }
  function clearRuntime() {
    bindPan(mobileChat);
    if (state.chat && state.onScroll) state.chat.removeEventListener('scroll', state.onScroll);
    if (state.frame) cancelFrame(state.frame);
    clearScrollTimer();
    clearPostFrameTimer();
    state.scrollFrame = false;
    state.lastScrollSample = -Infinity;
    clearEventSubscriptions(); state.button?.remove();
    state.stopObserver?.disconnect(); state.stopObserver = null; state.stopButton = null;
    state.generationIntent = false;
    state.chat = null; state.form = null; state.button = null; state.frame = 0; state.generating = false; state.generationDirty = false;
  }
  function refresh() {
    if (state.destroyed || !state.started || !state.enabled) return false;
    syncElements(); queueUpdate(); return true;
  }
  function setEnabled(enabled) {
    if (state.destroyed) return false;
    state.enabled = Boolean(enabled);
    if (!state.started) return true;
    if (state.enabled) { ensureStyle(); syncElements(); bindEvents(); }
    else { clearRuntime(); removeStyle(); }
    return true;
  }
  function start() {
    if (state.destroyed) return false;
    if (state.started) return refresh();
    state.started = true;
    startMobileStream();
    if (state.enabled) { ensureStyle(); syncElements(); bindEvents(); }
    return true;
  }
  function destroy() {
    if (state.destroyed) return false;
    state.destroyed = true;
    generationObserver?.disconnect();
    generationObserver = null;
    rootObserver?.disconnect();
    rootObserver = null;
    setMobileChat(null);
    clearRuntime(); removeStyle(); return true;
  }
  function getStatus() {
    return Object.freeze({
      enabled: state.enabled, buttonPresent: Boolean(state.button?.isConnected),
      generating: state.generating, eventSourcePresent: Boolean(state.eventSource),
      listenerCount: state.eventListeners.length, chatPresent: Boolean(state.chat?.isConnected),
    });
  }
  return Object.freeze({ version: '1.0.1', start, destroy, setEnabled, refresh, getStatus });
}

// Remote module lifecycle wrapper for the authoritative Chat Scroll Bottom Engine factory.
export default function createChatScrollBottomModule(context) {
  const signal = context?.signal;
  const HOST_WIN = context?.host?.window;
  const HOST_DOC = context?.host?.document;
  if (!signal || signal.aborted) throw new Error('Chat Scroll Bottom requires an active module AbortSignal.');
  if (!HOST_WIN || !HOST_DOC) throw new Error('Chat Scroll Bottom requires host window and document permissions.');
  const instances = new Map();
  let destroyed = false;
  function create(host = {}) {
    if (destroyed || signal.aborted) throw new Error('Chat Scroll Bottom module is not active.');
    const win = host.window || HOST_WIN, doc = host.document || HOST_DOC;
    if (!win || !doc) throw new Error('Chat Scroll Bottom requires a valid host window and document.');
    if (host.signal?.aborted) throw new Error('Chat Scroll Bottom host is already closing.');
    const engine = createTLEChatScrollBottomEngine(win, doc, {
      enabled: host.enabled,
      isGenerating: host.isGenerating,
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
      version: engine.version, start: engine.start, destroy: cleanup,
      setEnabled: engine.setEnabled, refresh: engine.refresh, getStatus: engine.getStatus,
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
      version: '1.0.1', create,
      getStatus: () => Object.freeze({ version: '1.0.1', activeInstances: instances.size }),
    }),
    destroy,
  };
}
