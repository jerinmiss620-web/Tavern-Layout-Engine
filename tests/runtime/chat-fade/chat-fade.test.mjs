import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createQuickUIService } from '../../../runtime/core/quick-ui.js';
import { createCoreRuntime } from '../../../runtime/core/index.js';
import { createHostService } from '../../../runtime/core/host-service.js';
import { createChatContextService } from '../../../runtime/core/chat-context.js';
import { definition as chatFade } from '../../../runtime/features/chat-fade/entry.js';

function createHarness({ enabled, bottomPadding, hasResizeObserver = true } = {}) {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body style="background-image:linear-gradient(135deg, #e8f4fc, #c2d9e8)">' +
    '<div id="sheld"></div><div id="bg1" style="display:block;visibility:visible;opacity:1"></div>' +
    '<main id="chat"><div class="mes">existing message</div></main>' +
    '<section id="tle-control-panel">' +
    '<input type="checkbox" data-tle-setting="chat-fade-enabled">' +
    '<input type="checkbox" data-tle-setting="chat-fade-bottom-padding">' +
    '<small data-tle-fade-status aria-live="polite">渐隐侠默认关闭。</small>' +
    '</section></body></html>',
    { url: 'https://chat-fade.test/', pretendToBeVisual: true },
  );
  const win = dom.window;
  const doc = win.document;
  const rafs = new Map();
  let rafId = 0;
  win.requestAnimationFrame = callback => {
    const id = ++rafId;
    rafs.set(id, callback);
    return id;
  };
  win.cancelAnimationFrame = id => rafs.delete(id);
  const flushFrames = () => {
    let guard = 0;
    while (rafs.size && guard++ < 20) {
      const current = [...rafs.values()];
      rafs.clear();
      for (const callback of current) callback(0);
    }
  };

  let activeResizeObservers = 0;
  let notifyResize;
  class ResizeObserverStub {
    constructor(callback) { this.callback = callback; this.active = true; activeResizeObservers++; notifyResize = callback; }
    observe() {}
    disconnect() {
      if (this.active) { this.active = false; activeResizeObservers--; }
    }
  }
  Object.defineProperty(win, 'ResizeObserver', { configurable: true, value: hasResizeObserver ? ResizeObserverStub : undefined });
  Object.defineProperty(win, 'CSS', {
    configurable: true,
    value: { supports: (property, value) => property === 'mask-image' && value.includes('linear-gradient') },
  });

  let activeMutationObservers = 0;
  const NativeMutationObserver = win.MutationObserver;
  win.MutationObserver = class TrackedMutationObserver extends NativeMutationObserver {
    constructor(callback) { super(callback); this.active = true; activeMutationObservers++; }
    disconnect() {
      if (this.active) { this.active = false; activeMutationObservers--; }
      return super.disconnect();
    }
  };
  const nativeGetComputedStyle = win.getComputedStyle.bind(win);
  let pseudoReads = 0;
  let themeOwnsBefore = false;
  let computedStyleOverride = null;
  win.getComputedStyle = (element, pseudo) => {
    if (computedStyleOverride) {
      const overridden = computedStyleOverride(element, pseudo, nativeGetComputedStyle);
      if (overridden !== undefined) return overridden;
    }
    if (pseudo) {
      pseudoReads++;
      return { content: pseudo === '::before' && themeOwnsBefore ? '"theme decoration"' : 'none' };
    }
    return nativeGetComputedStyle(element);
  };

  const rect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 480, bottom: 640, width: 480, height: 640, toJSON() { return this; } });
  const chat = doc.getElementById('chat');
  const bg1 = doc.getElementById('bg1');
  chat.getBoundingClientRect = rect;
  bg1.getBoundingClientRect = rect;

  if (enabled !== undefined) win.localStorage.setItem('tle.chatFade.enabled', String(Boolean(enabled)));
  if (bottomPadding !== undefined) win.localStorage.setItem('tle.chatFade.bottomPadding', String(Boolean(bottomPadding)));

  const subscriptions = new Map();
  const rootObservers = new Set();
  const adapter = {
    hostWindow: win,
    hostDocument: doc,
    getInfo: () => ({ id: 'st', hostKind: 'web' }),
    getHostKind: () => 'web',
    getChatSnapshot: () => ({ chatKey: 'character:0:chat-a', chat: [], lastMessageId: -1 }),
    subscribe(event, handler) {
      if (!subscriptions.has(event)) subscriptions.set(event, new Set());
      const listeners = subscriptions.get(event);
      listeners.add(handler);
      return () => {
        listeners.delete(handler);
        if (!listeners.size) subscriptions.delete(event);
      };
    },
    observeChatRoot(handler) {
      rootObservers.add(handler);
      return () => rootObservers.delete(handler);
    },
  };
  const host = createHostService(adapter);
  const chatContext = createChatContextService({ hostAdapter: adapter });
  const core = createCoreRuntime({
    services: { host, 'chat-context': chatContext },
    storage: win.localStorage,
    AbortController: win.AbortController,
  });

  return {
    dom, win, doc, core, chatContext, subscriptions, rootObservers, rafs, flushFrames,
    get pseudoReads() { return pseudoReads; },
    set themeOwnsBefore(value) { themeOwnsBefore = Boolean(value); },
    set computedStyleOverride(value) { computedStyleOverride = value; },
    resize() { notifyResize(); },
    get activeResizeObservers() { return activeResizeObservers; },
    get activeMutationObservers() { return activeMutationObservers; },
    get enabledInput() { return doc.querySelector('[data-tle-setting="chat-fade-enabled"]'); },
    get paddingInput() { return doc.querySelector('[data-tle-setting="chat-fade-bottom-padding"]'); },
    get status() { return doc.querySelector('[data-tle-fade-status]')?.textContent || ''; },
  };
}

function dispatchChange(win, input, checked) {
  input.checked = checked;
  input.dispatchEvent(new win.Event('change', { bubbles: true }));
}

async function settleObservers() {
  await new Promise(resolve => setTimeout(resolve, 0));
}

test('Chat Fade keeps its existing controls and preferences, mirrors wallpaper, refreshes on chat-root changes and fully tears down', async () => {
  const h = createHarness();
  const { core, win, doc } = h;
  core.register(chatFade);
  await core.start('chat.fade');

  assert.equal(core.getStatus('chat.fade').status, 'active');
  assert.equal(h.enabledInput.checked, false, 'the existing main switch remains off by default');
  assert.equal(h.paddingInput.checked, true, 'the existing bottom-padding preference defaults on');
  assert.equal(doc.getElementById('tle-chat-fade-engine-style'), null,
    'disabled Chat Fade must not inject its CSS');
  assert.equal(h.activeMutationObservers, 0, 'disabled Chat Fade must not create wallpaper/theme observers');
  assert.equal(h.activeResizeObservers, 0);
  assert.equal(h.subscriptions.size, 0, 'disabled Chat Fade must not subscribe to chat lifecycle events');

  const wallpaper = doc.getElementById('bg1');
  wallpaper.style.backgroundImage = 'url("https://chat-fade.test/unused.png")';
  let wallpaperGeometryReads = 0;
  const originalRect = wallpaper.getBoundingClientRect;
  wallpaper.getBoundingClientRect = () => { wallpaperGeometryReads++; return originalRect(); };
  dispatchChange(win, h.enabledInput, true);
  assert.equal(wallpaperGeometryReads, 0, 'a painted page theme takes precedence without measuring its unused wallpaper');
  assert.match(doc.getElementById('tle-chat-fade-engine-style').textContent, /padding-block-end: 35px !important/);
  assert.equal(win.localStorage.getItem('tle.chatFade.enabled'), 'true');
  assert.ok(doc.getElementById('tle-chat-fade-engine-style'));
  assert.ok(doc.getElementById('chat').classList.contains('tle-chat-fade-active'));
  assert.ok(doc.getElementById('chat').classList.contains('tle-chat-fade-bottom-padding'));
  assert.match(h.status, /body 主题 CSS 背景/);
  assert.equal(h.subscriptions.has('CHAT_CHANGED'), true);
  assert.equal(h.subscriptions.has('CHAT_LOADED'), true);
  assert.equal(h.rootObservers.size, 1);
  assert.ok(h.activeMutationObservers >= 2);
  assert.equal(h.activeResizeObservers, 1);

  await settleObservers();
  h.flushFrames();
  let pageChatGeometryReads = 0;
  const pageChat = doc.getElementById('chat');
  const originalChatRect = pageChat.getBoundingClientRect;
  pageChat.getBoundingClientRect = () => { pageChatGeometryReads++; return originalChatRect(); };
  for (const type of ['CHAT_CHANGED', 'CHAT_LOADED']) {
    for (const handler of h.subscriptions.get(type) || []) handler();
  }
  h.flushFrames();
  assert.equal(pageChatGeometryReads, 0, 'same-root chat lifecycle must not remeasure an active page mask');
  win.dispatchEvent(new win.Event('resize'));
  h.flushFrames();
  assert.equal(pageChatGeometryReads, 0, 'active CSS page masks do not require geometry on resize notifications');
  assert.ok(pageChat.classList.contains('tle-chat-fade-active'));
  pageChat.getBoundingClientRect = originalChatRect;

  dispatchChange(win, h.paddingInput, false);
  assert.equal(win.localStorage.getItem('tle.chatFade.bottomPadding'), 'false');
  assert.equal(doc.getElementById('chat').classList.contains('tle-chat-fade-bottom-padding'), false);
  dispatchChange(win, h.paddingInput, true);
  assert.equal(doc.getElementById('chat').classList.contains('tle-chat-fade-bottom-padding'), true);

  const body = doc.body;
  const bg1 = doc.getElementById('bg1');
  body.style.backgroundImage = 'none';
  body.style.backgroundColor = 'transparent';
  bg1.style.backgroundImage = 'url("https://chat-fade.test/wallpaper.png")';
  await settleObservers();
  h.flushFrames();
  assert.ok(doc.getElementById('chat').classList.contains('tle-chat-fade-pseudo-before')
    || doc.getElementById('chat').classList.contains('tle-chat-fade-pseudo-after'),
  'wallpaper mode should use an available #chat pseudo-element');
  assert.match(doc.getElementById('chat').style.getPropertyValue('--tle-chat-fade-wallpaper-image'), /wallpaper\.png/);
  assert.match(h.status, /伪元素壁纸镜像/);

  const oldChat = doc.getElementById('chat');
  const newChat = doc.createElement('main');
  newChat.id = 'chat';
  newChat.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 480, bottom: 640, width: 480, height: 640 });
  newChat.append(doc.createElement('div'));
  oldChat.replaceWith(newChat);
  for (const observer of [...h.rootObservers]) observer();
  h.flushFrames();
  assert.ok(newChat.classList.contains('tle-chat-fade-active'),
    'Core chat-root lifecycle must rebind the engine to the replacement #chat');
  assert.equal(oldChat.classList.contains('tle-chat-fade-active'), false);

  dispatchChange(win, h.enabledInput, false);
  assert.equal(win.localStorage.getItem('tle.chatFade.enabled'), 'false');
  assert.equal(doc.getElementById('tle-chat-fade-engine-style'), null);
  assert.equal(newChat.classList.contains('tle-chat-fade-active'), false);
  assert.equal(newChat.classList.contains('tle-chat-fade-bottom-padding'), false);
  assert.equal(h.activeMutationObservers, 0);
  assert.equal(h.activeResizeObservers, 0);
  assert.equal(h.subscriptions.size, 0);
  assert.equal(h.rootObservers.size, 0);
  assert.equal(h.rafs.size, 0);

  dispatchChange(win, h.enabledInput, true);
  assert.ok(doc.getElementById('tle-chat-fade-engine-style'));
  await core.stop('chat.fade');
  assert.equal(doc.getElementById('tle-chat-fade-engine-style'), null,
    'module stop must synchronously restore the chat surface');
  assert.equal(newChat.classList.contains('tle-chat-fade-active'), false);
  assert.equal(h.activeMutationObservers, 0);
  assert.equal(h.activeResizeObservers, 0);
  assert.equal(h.subscriptions.size, 0);
  assert.equal(h.rootObservers.size, 0);

  await core.destroy();
  h.chatContext.destroy();
  h.dom.window.close();
});

test('Chat Fade restores previously saved settings without creating a replacement settings UI', async () => {
  const h = createHarness({ enabled: true, bottomPadding: false });
  const { core, win, doc } = h;
  core.register(chatFade);
  await core.start('chat.fade');

  assert.equal(h.enabledInput.checked, true);
  assert.equal(h.paddingInput.checked, false);
  assert.ok(doc.getElementById('tle-chat-fade-engine-style'));
  assert.equal(doc.querySelectorAll('#tle-control-panel [data-tle-setting="chat-fade-enabled"]').length, 1);
  assert.equal(doc.querySelectorAll('#tle-control-panel [data-tle-setting="chat-fade-bottom-padding"]').length, 1);
  assert.equal(doc.querySelectorAll('#tle-control-panel').length, 1);
  assert.equal(doc.querySelectorAll('#chat > *').length, 1,
    'the wallpaper mirror must remain a CSS pseudo-element and must not add a DOM child');
  assert.equal(win.localStorage.getItem('tle.chatFade.enabled'), 'true');
  assert.equal(win.localStorage.getItem('tle.chatFade.bottomPadding'), 'false');

  await core.destroy();
  h.chatContext.destroy();
  assert.equal(doc.getElementById('tle-chat-fade-engine-style'), null);
  h.dom.window.close();
});

test('Chat Fade skips wallpaper geometry for an empty or hidden layer and restores measurement when visible', async () => {
  const h = createHarness();
  const { core, win, doc } = h;
  const bg = doc.getElementById('bg1');
  bg.style.backgroundColor = 'transparent';
  bg.style.backgroundImage = 'none';
  let reads = 0;
  const originalRect = bg.getBoundingClientRect;
  bg.getBoundingClientRect = () => { reads++; return originalRect(); };
  core.register(chatFade);
  try {
    await core.start('chat.fade');
    dispatchChange(win, h.enabledInput, true);
    assert.equal(reads, 0, 'empty background layer must not trigger geometry reads');
    assert.match(h.status, /body 主题 CSS 背景/);
    bg.style.display = 'none';
    bg.style.backgroundImage = 'url("https://chat-fade.test/wallpaper.png")';
    await settleObservers();
    h.flushFrames();
    assert.equal(reads, 0, 'hidden wallpaper must not trigger geometry reads');
    // A deliberate page CSS image has precedence over the native wallpaper.
    // Remove it to exercise the wallpaper recovery path, as in the parity test.
    doc.body.style.backgroundImage = 'none';
    doc.body.style.backgroundColor = 'transparent';
    bg.style.display = 'block';
    await settleObservers();
    h.flushFrames();
    assert.ok(reads > 0, 'visible wallpaper must be measured again');
    assert.match(doc.getElementById('chat').style.getPropertyValue('--tle-chat-fade-wallpaper-image'), /wallpaper\.png/);
  } finally {
    await core.stop('chat.fade');
    h.dom.window.close();
  }
});


test('Quick UI open, replacement and close leave the wallpaper mirror intact without masking real theme changes', async () => {
  const h = createHarness({ enabled: true });
  const { core, doc, win } = h;
  const ui = createQuickUIService({ hostWindow: win, hostDocument: doc });
  const view = ui.createModuleView({ id: 'information-station', signal: new win.AbortController().signal });
  const chat = doc.getElementById('chat');
  const bg = doc.getElementById('bg1');
  doc.body.style.backgroundImage = 'none';
  doc.body.className = 'theme-a compact';
  bg.style.backgroundImage = 'url("https://chat-fade.test/paper.png")';
  const flush = async () => { await settleObservers(); h.flushFrames(); await settleObservers(); };
  let writes = 0;
  const observer = new win.MutationObserver(rows => { writes += rows.length; });
  core.register(chatFade);
  try {
    await core.start('chat.fade');
    await flush();
    assert.ok(chat.classList.contains('tle-chat-fade-pseudo-before'));
    const before = h.pseudoReads;
    observer.observe(chat, { attributes: true, attributeFilter: ['class', 'style'] });
    for (let i = 0; i < 3; i++) {
      view.makePanel('A', null, 'picker');
      await flush();
      view.makePanel('B', null, 'picker');
      await flush();
      doc.querySelector('.tle-quick-close').click();
      await flush();
    }
    assert.equal(h.pseudoReads, before, 'no pseudo-element probes even on first open');
    assert.equal(writes, 0, 'never remove or reapply the mask for the scroll lock');

    view.makePanel('resized', null, 'picker');
    h.resize();
    await flush();
    assert.ok(h.pseudoReads > before, 'real resize still resynchronizes the mirror while locked');
    view.closePanel();
    await flush();

    view.makePanel('C', null, 'picker');
    doc.body.classList.replace('theme-a', 'theme-b');
    h.themeOwnsBefore = true;
    await flush();
    assert.ok(chat.classList.contains('tle-chat-fade-pseudo-after'), 'theme class in the same batch still wins');
    view.closePanel();
    bg.style.backgroundImage = 'url("https://chat-fade.test/second.png")';
    await flush();
    assert.match(chat.style.getPropertyValue('--tle-chat-fade-wallpaper-image'), /second[.]png/);
    h.themeOwnsBefore = false;
    doc.getElementById('tle-v3-quick-ui-style').textContent += ' #chat::before { content: none; }';
    await flush();
    assert.ok(chat.classList.contains('tle-chat-fade-pseudo-before'), 'later edits to the sheet are still observed');
    doc.body.classList.add('tle-quick-modal-open-custom');
    h.themeOwnsBefore = true;
    await flush();
    assert.ok(chat.classList.contains('tle-chat-fade-pseudo-after'), 'similarly named classes are not exempt');
  } finally {
    observer.disconnect(); ui.destroy(); await core.destroy(); h.chatContext.destroy(); h.dom.window.close();
  }
});

test('Quick UI retains full wallpaper refresh on hosts without ResizeObserver', async () => {
  const h = createHarness({ enabled: true, hasResizeObserver: false });
  const { doc, core } = h;
  doc.body.style.backgroundImage = 'none';
  doc.getElementById('bg1').style.backgroundImage = 'url("https://chat-fade.test/paper.png")';
  core.register(chatFade);
  try {
    await core.start('chat.fade');
    await settleObservers(); h.flushFrames();
    const before = h.pseudoReads;
    doc.body.classList.add('tle-quick-modal-open');
    await settleObservers(); h.flushFrames();
    assert.ok(h.pseudoReads > before);
  } finally {
    await core.destroy(); h.chatContext.destroy(); h.dom.window.close();
  }
});

test('Chat Fade ignores transient message-only visual guard sheets at scroll boundaries, but refreshes theme sheets', async () => {
  const h = createHarness({ enabled: true });
  const { core, win, doc } = h;
  doc.body.style.backgroundImage = 'none';
  doc.body.style.backgroundColor = 'transparent';
  doc.getElementById('bg1').style.backgroundImage = 'url("https://chat-fade.test/wallpaper.png")';
  const chat = doc.getElementById('chat');
  core.register(chatFade);
  try {
    await core.start('chat.fade');
    await settleObservers(); h.flushFrames();
    assert.ok(chat.classList.contains('tle-chat-fade-pseudo-before'));
    const before = h.pseudoReads;
    let chatMutations = 0;
    const observer = new win.MutationObserver(records => { chatMutations += records.length; });
    observer.observe(chat, { attributes: true, attributeFilter: ['class', 'style'] });
    try {
      // Exact selector/declaration surface from the scroll guard implicated by
      // the 2026-12-27 real Performance trace.
      const sheet = doc.createElement('style');
      sheet.textContent = `
        #chat > .mes, #chat > .mes .mes_block, #chat > .mes .mes_text {
          transition: none !important; backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        #chat > .mes:not(.last_mes), #chat > .mes .mes_text, #chat > .mes .avatar {
          animation-play-state: paused !important;
        }`;
      for (let i = 0; i < 5; i++) {
        doc.head.appendChild(sheet);
        await settleObservers(); h.flushFrames();
        sheet.remove();
        await settleObservers(); h.flushFrames();
      }
      assert.equal(h.pseudoReads, before, 'ten scroll-boundary stylesheet changes must not probe pseudo ownership');
      assert.equal(chatMutations, 0, 'the existing mask/mirror remains untouched');
      assert.ok(chat.classList.contains('tle-chat-fade-pseudo-before'));

      const theme = doc.createElement('style');
      theme.textContent = '#chat::before { content: "theme decoration"; }';
      h.themeOwnsBefore = true;
      doc.head.appendChild(theme);
      await settleObservers(); h.flushFrames();
      assert.ok(h.pseudoReads > before, 'real theme CSS insertion still probes ownership');
      assert.ok(chat.classList.contains('tle-chat-fade-pseudo-after'));
      const afterThemeReads = h.pseudoReads;
      h.themeOwnsBefore = false;
      theme.textContent = '#chat > .mes { animation-play-state: paused !important; }';
      await settleObservers(); h.flushFrames();
      assert.ok(h.pseudoReads > afterThemeReads, 'editing a previously relevant sheet must re-evaluate its old theme effects');
      assert.ok(chat.classList.contains('tle-chat-fade-pseudo-before'));

      for (const css of [
        '#chat { backdrop-filter: none !important; }',
        '#chat > .mes { background: red; }',
        '@media (min-width: 1px) { #chat::before { content: "theme"; } }',
        'body { transition: none; }',
      ]) {
        const probe = doc.createElement('style');
        probe.textContent = css;
        const prior = h.pseudoReads;
        doc.head.appendChild(probe);
        await settleObservers(); h.flushFrames();
        assert.ok(h.pseudoReads > prior, 'unknown or theme-relevant CSS must still refresh: ' + css);
        probe.remove();
        await settleObservers(); h.flushFrames();
      }
    } finally { observer.disconnect(); }
  } finally {
    await core.destroy();
    h.chatContext.destroy();
    h.dom.window.close();
  }
});

test('glass mode fades only real edge surfaces, retains layered paints and cleans up', async () => {
  const h = createHarness();
  const {core, doc, win} = h;
  const chat = doc.getElementById('chat');
  const bg = doc.getElementById('bg1');
  chat.style.setProperty('--SmartThemeBlurStrength', '5px');
  doc.body.style.backgroundImage = 'linear-gradient(#97a8d9, #afabca)';
  bg.style.backgroundImage = 'url("https://chat-fade.test/cream-wallpaper.png")';
  bg.style.opacity = '.5';
  const rectangle = (top, bottom) => ({top, bottom, width: 400, height: bottom - top});
  const makeMessage = (top, bottom) => {
    const node = doc.createElement('div');
    node.className = 'mes';
    node.innerHTML = '<div class="mesAvatarWrapper"></div><div class="mes_block"><div class="mes_text"></div></div>';
    let bounds = rectangle(top, bottom);
    for (const target of [node, ...node.querySelectorAll('div')]) target.getBoundingClientRect = () => bounds;
    return {node, move(a,b) { bounds = rectangle(a,b); }};
  };
  const a = makeMessage(0, 100), b = makeMessage(250, 350), c = makeMessage(580, 680);
  chat.replaceChildren(a.node, b.node, c.node);
  h.computedStyleOverride = (node, pseudo) => {
    if (!pseudo && node.matches?.('.mes_text, .mesAvatarWrapper')) return { backdropFilter: 'blur(5px)', maskImage: 'none' };
  };
  core.register(chatFade);
  await core.start('chat.fade');
  dispatchChange(win, h.enabledInput, true);
  h.flushFrames();
  assert.ok(chat.classList.contains('tle-chat-fade-glass-safe'));
  assert.equal(chat.querySelectorAll('[data-tle-fade-edge]').length, 4);
  assert.equal(a.node.hasAttribute('data-tle-fade-edge'), false, 'do not create ancestor backdrop root');
  assert.equal(a.node.querySelector('.mes_block').hasAttribute('data-tle-fade-edge'), false);
  assert.match(a.node.querySelector('.mes_text').style.getPropertyValue('--tle-fade-edge-mask'), /linear-gradient/);
  assert.equal(b.node.querySelector('[data-tle-fade-edge]'), null, 'interior stays untouched');
  assert.equal(doc.querySelector('.tle-chat-fade-edge-overlay'), null);
  bg.style.opacity = '.3';
  await settleObservers(); h.flushFrames();
  assert.equal(chat.querySelectorAll('[data-tle-fade-edge]').length, 4, 'composite backgrounds still fade');
  assert.match(bg.style.backgroundImage, /cream-wallpaper/);
  a.move(200,300); b.move(0,100);
  chat.dispatchEvent(new win.Event('scroll'));
  h.flushFrames();
  assert.equal(a.node.querySelector('[data-tle-fade-edge]'), null);
  assert.ok(b.node.querySelector('.mes_text').hasAttribute('data-tle-fade-edge'));
  b.node.remove();
  await settleObservers(); h.flushFrames();
  assert.equal(b.node.querySelector('[data-tle-fade-edge]'), null, 'virtualized detached surface cleaned');
  dispatchChange(win, h.enabledInput, false);
  assert.equal(chat.querySelector('[data-tle-fade-edge]'), null);
  assert.equal(chat.classList.contains('tle-chat-fade-active'), false);
  assert.equal(h.activeMutationObservers, 0);
  await core.destroy(); h.chatContext.destroy(); h.dom.window.close();
});

test('wallpaper-backed glass theme keeps its original full-message fade and native container queries', async () => {
  const h = createHarness({ enabled: true });
  const { core, doc, win } = h;
  const chat = doc.getElementById('chat');
  const bg = doc.getElementById('bg1');
  doc.body.style.backgroundImage = 'none';
  doc.body.style.backgroundColor = 'rgba(103,103,103,.5)';
  bg.style.backgroundImage = 'url("https://chat-fade.test/opal-wallpaper.png")';
  chat.style.backgroundColor = 'transparent';
  chat.style.setProperty('container-type', 'inline-size');
  chat.style.setProperty('container-name', 'mes-container');
  chat.style.setProperty('--SmartThemeBlurStrength', '3px');
  chat.firstElementChild.innerHTML = '<div class="mesAvatarWrapper">avatar</div><div class="mes_block"><div class="mes_text">message</div></div>';
  const theme = doc.createElement('style');
  theme.textContent = '#chat .mes { margin: 6cqw auto; } #chat .mes::before { content: "track name"; } #chat .mes_block, .mesAvatarWrapper { backdrop-filter: blur(3px); }';
  doc.head.appendChild(theme);
  core.register(chatFade);
  try {
    await core.start('chat.fade'); await settleObservers(); h.flushFrames();
    assert.ok(chat.classList.contains('tle-chat-fade-pseudo-before'), 'restore legacy CSS-only wallpaper path');
    assert.ok(!chat.classList.contains('tle-chat-fade-glass-safe'), 'no per-message geometry on wallpaper-backed theme');
    assert.match(chat.style.getPropertyValue('--tle-chat-fade-wallpaper-image'), /opal-wallpaper/);
    assert.equal(chat.style.getPropertyValue('container-type'), 'inline-size');
    assert.equal(chat.style.getPropertyValue('container-name'), 'mes-container');
    assert.equal(chat.querySelector('[data-tle-fade-edge]'), null);
    // A CSS composite theme must keep real backdrop sampling, not clone the wallpaper.
    doc.body.style.backgroundImage = 'linear-gradient(white, pink)';
    await settleObservers(); h.flushFrames();
    assert.ok(chat.classList.contains('tle-chat-fade-glass-safe'));
    assert.equal(chat.style.getPropertyValue('--tle-chat-fade-wallpaper-image'), '');
    assert.equal(chat.style.getPropertyValue('container-type'), 'inline-size');
    assert.equal(chat.style.getPropertyValue('container-name'), 'mes-container');
    doc.body.style.backgroundImage = 'none';
    await settleObservers(); h.flushFrames();
    assert.ok(chat.classList.contains('tle-chat-fade-pseudo-before'));
    assert.equal(chat.querySelector('[data-tle-fade-edge]'), null);
    dispatchChange(win, h.enabledInput, false);
    assert.equal(chat.style.getPropertyValue('container-type'), 'inline-size');
    assert.equal(chat.style.getPropertyValue('container-name'), 'mes-container');
    assert.equal(doc.getElementById('tle-chat-fade-engine-style'), null);
    assert.equal(h.activeMutationObservers, 0);
  } finally { await core.destroy(); h.chatContext.destroy(); h.dom.window.close(); }
});

test('non-glass themes with SmartThemeBlurStrength > 0 stay on page mask and sticky pseudo suppresses horizontal overflow', async () => {
  const h = createHarness({ enabled: true });
  const { core, doc, win } = h;
  const chat = doc.getElementById('chat');
  doc.body.style.backgroundImage = 'linear-gradient(#eee, #ccc)';
  chat.style.setProperty('--SmartThemeBlurStrength', '10px');
  chat.innerHTML = '<div class="mes"><div class="mesAvatarWrapper"></div><div class="mes_block"><div class="mes_text">plain</div></div></div>';
  h.computedStyleOverride = (node, pseudo) => {
    if (!pseudo && node.matches?.('#chat, .mes, .mes_block, .mes_text, .mesAvatarWrapper')) {
      return {
        backdropFilter: 'none',
        webkitBackdropFilter: 'none',
        display: 'block',
        visibility: 'visible',
        backgroundColor: 'transparent',
        backgroundImage: 'none',
        getPropertyValue: key => key === '--SmartThemeBlurStrength' ? '10px' : '',
      };
    }
  };
  core.register(chatFade);
  try {
    await core.start('chat.fade'); await settleObservers(); h.flushFrames();
    assert.equal(chat.classList.contains('tle-chat-fade-glass-safe'), false,
      'mounted messages with backdrop-filter: none must not enter glass-edge-surfaces');
    assert.ok(chat.classList.contains('tle-chat-fade-active'));
    const styleText = doc.getElementById('tle-chat-fade-engine-style')?.textContent || '';
    assert.match(styleText, /#chat\.tle-chat-fade-active\.tle-chat-fade-pseudo-before,\s*#chat\.tle-chat-fade-active\.tle-chat-fade-pseudo-after\s*\{\s*overflow-x: hidden !important;/);

    // Before any messages mount, preserve fallback detection from --SmartThemeBlurStrength.
    chat.innerHTML = '';
    dispatchChange(win, h.enabledInput, false);
    dispatchChange(win, h.enabledInput, true);
    h.flushFrames();
    assert.ok(chat.classList.contains('tle-chat-fade-glass-safe'),
      'empty chat still falls back to --SmartThemeBlurStrength > 0');
  } finally { await core.destroy(); h.chatContext.destroy(); h.dom.window.close(); }
});
