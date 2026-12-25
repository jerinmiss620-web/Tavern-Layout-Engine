const STORAGE_KEY = 'tle.optionalFolds.v2';
const STYLE_ID = 'tle-v3-native-folds-style';
const OPTION_KEYS = Object.freeze([
  'user-theme-toggles',
  'user-character',
  'user-misc',
  'user-chat',
  'preset-model-settings',
]);
const FOLD_LABELS = Object.freeze({
  'user-theme-toggles': '界面行为设置',
  'user-character': '角色处理',
  'user-misc': '杂项',
  'user-chat': '聊天/消息处理',
  'preset-model-settings': '模型与请求选项',
});
const TARGET_SELECTORS = Object.freeze({
  'user-theme-toggles': '#UI-Theme-Block [name="themeToggles"]',
  'user-character': '[name="CharacterHandlingToggles"]',
  'user-misc': '[name="MiscellaneousToggles"]',
  'user-chat': '[name="ChatMessageHandlingToggles"]',
});
const PRESET_OPTION_IDS = Object.freeze([
  'continue_prefill',
  'squash_system_messages',
  'use_sysprompt',
  'claude_fast_mode',
  'openai_enable_web_search',
  'openai_function_calling',
  'tool_reasoning_mode',
  'openai_media_inlining',
  'openai_request_images',
  'openai_show_thoughts',
  'openai_reasoning_effort',
  'openai_verbosity',
]);
const PRESET_OPTION_SELECTOR = PRESET_OPTION_IDS.map(id => '#' + id).join(',');
const STYLE = [
  '[data-tle-fold-wrapper] { width: 100%; }',
  '[data-tle-fold-wrapper] > .inline-drawer-content { min-width: 0; }',
  '[data-tle-preset-folded] { display: none !important; }',
].join('\n');

function defaultConfig() {
  return {
    enabled: false,
    options: Object.fromEntries(OPTION_KEYS.map(key => [key, false])),
  };
}

function normalizeConfig(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    enabled: source.enabled === true,
    options: Object.fromEntries(OPTION_KEYS.map(key => [key, source.options?.[key] === true])),
  };
}

export function createNativeFoldService(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  let config = defaultConfig();
  let started = false;
  let destroyed = false;
  let style = null;
  let observer = null;
  let observedRoot = null;
  let frame = 0;
  let timer = 0;
  const foldRecords = new Map();

  function getStorage() {
    try { return hostWindow?.localStorage || null; } catch { return null; }
  }

  function readConfig() {
    try {
      const raw = getStorage()?.getItem(STORAGE_KEY);
      return raw === null || raw === undefined ? defaultConfig() : normalizeConfig(JSON.parse(raw));
    } catch {
      return defaultConfig();
    }
  }

  function persist(next) {
    const storage = getStorage();
    if (!storage || typeof storage.setItem !== 'function') return false;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }

  config = readConfig();

  function getStatus() {
    return Object.freeze({
      enabled: config.enabled,
      options: Object.freeze({ ...config.options }),
      activeFoldCount: foldRecords.size,
      started,
      observerActive: Boolean(observer),
      storageAvailable: Boolean(getStorage()),
    });
  }

  function cancelScheduledApply() {
    if (frame) {
      try { hostWindow?.cancelAnimationFrame?.(frame); } catch {}
      frame = 0;
    }
    if (timer) {
      try { hostWindow?.clearTimeout?.(timer); } catch {}
      timer = 0;
    }
  }

  function scheduleApply() {
    if (!started || destroyed || frame || timer) return;
    if (typeof hostWindow?.requestAnimationFrame === 'function') {
      frame = hostWindow.requestAnimationFrame(() => {
        frame = 0;
        applyAll();
      });
      return;
    }
    if (typeof hostWindow?.setTimeout === 'function') {
      timer = hostWindow.setTimeout(() => {
        timer = 0;
        applyAll();
      }, 0);
    }
  }

  function hasPresetNode(nodes) {
    if (!nodes) return false;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node?.nodeType === 1 && (node.matches?.('#openai_settings') || node.querySelector?.('#openai_settings'))) {
        return true;
      }
    }
    return false;
  }

  function isPresetMutationRelevant(record) {
    const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
    if (target?.closest?.('#chat, #chat-container, #chat-messages, .mes, #bg1, #form_sheld')) return false;
    if (target?.closest?.('#openai_settings')) return true;
    return hasPresetNode(record.addedNodes) || hasPresetNode(record.removedNodes);
  }

  function syncObserver() {
    const shouldObserve = started && !destroyed && config.enabled &&
      config.options['preset-model-settings'] &&
      typeof hostWindow?.MutationObserver === 'function' && Boolean(hostDocument?.body);
    if (!shouldObserve) {
      observer?.disconnect();
      observer = null;
      observedRoot = null;
      return;
    }
    const nextRoot = hostDocument.getElementById('left-nav-panel')
      || hostDocument.getElementById('top-settings-holder')
      || hostDocument.body;
    if (observer && observedRoot === nextRoot && observedRoot?.isConnected) return;
    if (!observer) {
      observer = new hostWindow.MutationObserver(records => {
        if (!started || destroyed || !config.enabled || !config.options['preset-model-settings']) return;
        if (observedRoot && !observedRoot.isConnected) syncObserver();
        if (records.some(isPresetMutationRelevant)) scheduleApply();
      });
    } else {
      observer.disconnect();
    }
    observedRoot = nextRoot;
    observer.observe(nextRoot, { childList: true, subtree: true });
  }

  function isPureHeadingElement(element) {
    if (!element || element.nodeType !== 1) return false;
    if (element.matches?.('h4')) return true;
    return Boolean(
      element.matches?.('.standoutHeader, header')
      && element.querySelector?.('h4')
      && !element.querySelector?.('input, select, textarea, button, label')
    );
  }

  function findLeadingInnerHeading(target) {
    if (!target?.children) return null;
    for (const child of target.children) {
      if (isPureHeadingElement(child)) return child;
      if (child.matches?.('input, select, textarea, button, label')
        || child.querySelector?.('input, select, textarea, button, label')) {
        return null;
      }
    }
    return null;
  }

  function makeNativeFold(key, target) {
    if (!target?.parentElement || target.closest?.('[data-tle-fold-wrapper]')) return false;
    if (target.classList?.contains('inline-drawer')) return false;

    const previousHeading = isPureHeadingElement(target.previousElementSibling)
      ? target.previousElementSibling : null;
    const innerHeading = findLeadingInnerHeading(target);
    const innerHeadingAnchor = innerHeading ? innerHeading.nextSibling : null;
    const headingText = previousHeading?.textContent?.trim()
      || innerHeading?.textContent?.trim()
      || FOLD_LABELS[key];
    const wrapper = hostDocument.createElement('div');
    wrapper.className = 'inline-drawer wide100p flexFlowColumn';
    wrapper.dataset.tleFoldWrapper = key;

    const header = hostDocument.createElement('div');
    header.className = 'inline-drawer-toggle inline-drawer-header interactable';
    header.tabIndex = 0;
    header.setAttribute('role', 'button');
    header.setAttribute('aria-expanded', 'false');

    const title = hostDocument.createElement('b');
    title.textContent = headingText;
    const icon = hostDocument.createElement('div');
    icon.className = 'fa-solid fa-circle-chevron-down inline-drawer-icon down interactable';
    icon.setAttribute('aria-hidden', 'true');
    header.append(title, icon);

    const content = hostDocument.createElement('div');
    content.className = 'inline-drawer-content';

    const parent = target.parentElement;
    parent.insertBefore(wrapper, previousHeading || target);
    wrapper.append(header, content);
    if (previousHeading) previousHeading.remove();
    if (innerHeading) innerHeading.remove();
    content.appendChild(target);
    foldRecords.set(key, { wrapper, target, previousHeading, innerHeading, innerHeadingAnchor });
    return true;
  }

  function presetOptionBlocks() {
    const root = hostDocument?.querySelector?.('#left-nav-panel #openai_settings');
    if (!root) return [];
    const blocks = new Set();
    for (const control of root.querySelectorAll(PRESET_OPTION_SELECTOR)) {
      const block = control.closest('.tt-gp-block') || control.closest('.range-block') ||
        control.closest('.flexFlowColumn');
      if (!block || block === root || !root.contains(block)) continue;
      if (block.querySelector('#continue_postfix, #names_behavior, #completion_prompt_manager')) continue;
      blocks.add(block);
    }
    return [...blocks];
  }

  function syncPresetOptionsFold() {
    const key = 'preset-model-settings';
    const blocks = presetOptionBlocks();
    let record = foldRecords.get(key);
    if (!blocks.length) {
      removeNativeFold(key);
      return;
    }

    if (!record) {
      const header = hostDocument.createElement('div');
      header.className = 'inline-drawer-toggle inline-drawer-header interactable';
      header.setAttribute('role', 'button');
      header.tabIndex = 0;
      header.dataset.tlePresetFoldHeader = key;

      const title = hostDocument.createElement('b');
      title.textContent = FOLD_LABELS[key];
      const icon = hostDocument.createElement('div');
      icon.setAttribute('aria-hidden', 'true');
      header.append(title, icon);

      record = {
        presetOptions: true,
        header,
        icon,
        blocks: new Set(),
        expanded: false,
        onClick: null,
        onKeydown: null,
      };
      record.onClick = event => {
        event.stopImmediatePropagation();
        record.expanded = !record.expanded;
        syncPresetOptionsFold();
      };
      record.onKeydown = event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) header.click();
      };
      header.addEventListener('click', record.onClick, true);
      header.addEventListener('keydown', record.onKeydown);
      foldRecords.set(key, record);
    }

    const nextBlocks = new Set(blocks);
    for (const block of record.blocks) {
      if (!nextBlocks.has(block)) block.removeAttribute('data-tle-preset-folded');
    }
    record.blocks = nextBlocks;

    const first = blocks[0];
    if (record.header.nextElementSibling !== first) first.before(record.header);
    record.header.setAttribute('aria-expanded', String(record.expanded));
    record.header.title = record.expanded
      ? '收起模型与请求选项，防止误触'
      : '展开模型与请求选项';
    record.icon.className = 'fa-solid inline-drawer-icon interactable ' +
      (record.expanded ? 'fa-circle-chevron-up up' : 'fa-circle-chevron-down down');
    for (const block of blocks) block.toggleAttribute('data-tle-preset-folded', !record.expanded);
  }

  function removeNativeFold(key) {
    const record = foldRecords.get(key);
    if (!record) return;

    if (record.presetOptions) {
      for (const block of record.blocks) block.removeAttribute('data-tle-preset-folded');
      record.header.removeEventListener('click', record.onClick, true);
      record.header.removeEventListener('keydown', record.onKeydown);
      record.header.remove();
      foldRecords.delete(key);
      return;
    }

    const { wrapper, target, previousHeading, innerHeading, innerHeadingAnchor } = record;
    if (wrapper.parentNode) {
      const content = wrapper.querySelector(':scope > .inline-drawer-content');
      const children = content ? [...content.childNodes] : [];
      for (const child of children) wrapper.before(child);
      if (previousHeading && target?.parentNode) target.before(previousHeading);
      if (innerHeading && target?.parentNode) {
        target.insertBefore(innerHeading, innerHeadingAnchor?.parentNode === target ? innerHeadingAnchor : target.firstChild);
      }
      wrapper.remove();
    }
    foldRecords.delete(key);
  }

  function applyAll() {
    if (!started || destroyed || !hostDocument) return;
    for (const key of OPTION_KEYS) {
      const shouldFold = config.enabled && config.options[key];
      if (!shouldFold) {
        removeNativeFold(key);
        continue;
      }
      if (key === 'preset-model-settings') {
        syncPresetOptionsFold();
        continue;
      }
      const existing = foldRecords.get(key);
      if (existing && existing.target?.isConnected && existing.wrapper?.isConnected) continue;
      if (existing) removeNativeFold(key);
      const target = hostDocument.querySelector(TARGET_SELECTORS[key]);
      if (target) makeNativeFold(key, target);
    }
  }

  function onNativeOpen(event) {
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    if (!target?.closest?.('#top-settings-holder .drawer-toggle, #openai_settings, #user-settings-block')) return;
    scheduleApply();
  }

  function start() {
    if (destroyed || !hostWindow || !hostDocument?.createElement) return false;
    if (started) return true;
    started = true;

    style = hostDocument.getElementById(STYLE_ID);
    if (!style) {
      style = hostDocument.createElement('style');
      style.id = STYLE_ID;
      (hostDocument.head || hostDocument.documentElement).appendChild(style);
    }
    style.textContent = STYLE;

    hostDocument.addEventListener('click', onNativeOpen, true);
    syncObserver();
    applyAll();
    return true;
  }

  function refresh() {
    if (!started || destroyed) return false;
    syncObserver();
    applyAll();
    return true;
  }

  function setEnabled(enabled) {
    if (destroyed) return false;
    const next = { enabled: Boolean(enabled), options: { ...config.options } };
    if (!persist(next)) return false;
    config = next;
    if (started) {
      syncObserver();
      applyAll();
    }
    return true;
  }

  function setOption(key, enabled) {
    if (destroyed || !OPTION_KEYS.includes(String(key))) return false;
    const next = {
      enabled: config.enabled,
      options: { ...config.options, [key]: Boolean(enabled) },
    };
    if (!persist(next)) return false;
    config = next;
    if (started) {
      syncObserver();
      applyAll();
    }
    return true;
  }

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    if (started) hostDocument?.removeEventListener('click', onNativeOpen, true);
    observer?.disconnect();
    observer = null;
    observedRoot = null;
    cancelScheduledApply();
    for (const key of [...foldRecords.keys()]) removeNativeFold(key);
    style?.remove();
    style = null;
    started = false;
    return true;
  }

  return Object.freeze({ start, refresh, setEnabled, setOption, getStatus, destroy });
}
