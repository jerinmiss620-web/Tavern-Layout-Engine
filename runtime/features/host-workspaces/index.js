import { STYLE } from './styles.js';

const STYLE_ID = 'tle-v3-host-workspaces-style';

function makeRecord(document, node, label) {
  const parent = node?.parentNode;
  if (!parent) return null;
  const marker = document.createComment('TLE:' + label + ':original-position');
  parent.insertBefore(marker, node);
  return { node, marker, parent };
}

function restoreRecord(record) {
  if (!record?.node || !record.marker?.parentNode) return;
  record.marker.parentNode.insertBefore(record.node, record.marker);
  record.marker.remove();
}

function createCharacterState() {
  return {
    applied: false, applying: false, panel: null, root: null, form: null,
    editBlock: null, grid: null, identity: null, content: null, hotSwap: null,
    hotSwapRecord: null, records: [], owners: [], detailObserver: null, detailFrame: 0,
    selected: null, nullOwnerId: null,
  };
}

export function createHostWorkspacesModule(context = {}) {
  const host = context.services?.get?.('host');
  const document = host?.hostDocument;
  const window = host?.hostWindow;
  const signal = context.signal;
  if (!document?.body || !window || !signal || signal.aborted) {
    throw new Error('[TLE Host Workspaces] 缺少有效宿主或模块生命周期。');
  }
  if (document.getElementById(STYLE_ID)) {
    throw new Error('[TLE Host Workspaces] 检测到重复样式节点。');
  }

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE;
  (document.head || document.documentElement).appendChild(style);

  const media = typeof window.matchMedia === 'function'
    ? window.matchMedia('(min-width: 1001px)') : null;
  let destroyed = false;
  let frame = 0;
  let observer = null;
  const preset = {
    applied: false, applying: false, panel: null, root: null, grid: null,
    left: null, right: null, records: [], promptRecord: null,
  };
  let character = createCharacterState();

  function isDesktop() {
    if (typeof media?.matches === 'boolean') return media.matches;
    return Number(window.innerWidth || 0) > 1000;
  }

  function report(error, action) {
    try { context.reportError?.(error, { module: 'host.workspaces', action }); } catch {}
  }

  function restorePresetWorkspace() {
    const state = preset;
    state.panel?.classList.remove('tle-preset-wide');
    if (state.promptRecord) restoreRecord(state.promptRecord);
    for (const record of [...state.records].reverse()) restoreRecord(record);
    for (const column of [state.left, state.right]) {
      if (column && state.root?.isConnected) {
        while (column.firstChild) state.root.insertBefore(column.firstChild, state.grid);
      }
    }
    state.grid?.remove();
    Object.assign(preset, {
      applied: false, applying: false, panel: null, root: null, grid: null,
      left: null, right: null, records: [], promptRecord: null,
    });
  }

  function applyPresetWorkspace() {
    if (!isDesktop() || destroyed || preset.applied || preset.applying) return false;
    const panel = document.querySelector('#left-nav-panel');
    const scrollable = panel?.querySelector(':scope > .scrollableInner');
    const config = scrollable?.querySelector('#ai_response_configuration');
    const promptManager = config?.querySelector('#completion_prompt_manager');
    if (!panel || !scrollable || !config || !promptManager) return false;

    preset.applying = true;
    try {
      const promptWrapper = promptManager.parentElement;
      if (!promptWrapper) return false;
      const grid = document.createElement('div');
      grid.id = 'tle-preset-workspace';
      const left = document.createElement('div');
      left.id = 'tle-preset-settings';
      const right = document.createElement('div');
      right.id = 'tle-preset-prompts';
      const topLevelBlocks = [...config.children];
      const records = topLevelBlocks.map((node, index) =>
        makeRecord(document, node, 'preset-block-' + index)).filter(Boolean);
      const promptRecord = makeRecord(document, promptWrapper, 'prompt-manager-wrapper');
      Object.assign(preset, { panel, root: config, grid, left, right, records, promptRecord });
      config.appendChild(grid);
      grid.append(left, right);
      for (const record of records) left.appendChild(record.node);
      right.appendChild(promptWrapper);
      panel.classList.add('tle-preset-wide');
      preset.applied = true;
      return true;
    } catch (error) {
      report(error, 'preset.apply');
      restorePresetWorkspace();
      return false;
    } finally {
      preset.applying = false;
    }
  }

  function returnCharacterHotSwap(state) {
    const record = state.hotSwapRecord;
    if (record?.marker.parentNode) record.marker.parentNode.insertBefore(record.node, record.marker.nextSibling);
    for (const item of state.owners) {
      if (item.attribute === null) item.node.removeAttribute('form');
      else item.node.setAttribute('form', item.attribute);
    }
    state.owners = [];
  }

  function updateCharacterMode() {
    const state = character;
    if (!state.applied || state.applying) return;
    const selected = !state.editBlock.hidden && !state.form.hidden
      && window.getComputedStyle?.(state.editBlock)?.display !== 'none'
      && window.getComputedStyle?.(state.form)?.display !== 'none';
    if (selected === state.selected) return;
    state.selected = selected;
    state.panel.dataset.tleCharacterSelected = String(selected);
    if (selected) {
      state.owners = [...state.hotSwap.querySelectorAll('button,fieldset,input,object,output,select,textarea')]
        .map(node => ({ node, attribute: node.getAttribute('form'), owner: node.form }));
      for (const item of state.owners) {
        if (!item.owner && item.attribute === null) item.node.setAttribute('form', state.nullOwnerId);
      }
      state.identity.prepend(state.hotSwap);
    } else {
      returnCharacterHotSwap(state);
    }
  }

  function restoreCharacterWorkspace() {
    const state = character;
    state.detailObserver?.disconnect();
    if (state.detailFrame) window.cancelAnimationFrame(state.detailFrame);
    state.detailFrame = 0;
    state.panel?.classList.remove('tle-character-wide');
    if (state.panel) delete state.panel.dataset.tleCharacterSelected;
    returnCharacterHotSwap(state);
    for (const record of [...state.records].reverse()) restoreRecord(record);
    if (state.hotSwapRecord) restoreRecord(state.hotSwapRecord);
    for (const column of [state.identity, state.content]) {
      if (column && state.form) {
        while (column.firstChild) state.form.insertBefore(column.firstChild, state.grid);
      }
    }
    if (state.grid && state.form) {
      for (const node of [...state.grid.childNodes]) {
        if (node !== state.identity && node !== state.content) state.form.insertBefore(node, state.grid);
      }
    }
    state.grid?.remove();
    character = createCharacterState();
  }

  function applyCharacterWorkspace() {
    if (!isDesktop() || destroyed || character.applied || character.applying) return false;
    const panel = document.querySelector('#right-nav-panel');
    const root = panel?.querySelector(':scope > .scrollableInner');
    const editBlock = root?.querySelector('#rm_ch_create_block');
    const form = editBlock?.querySelector('#form_create');
    const hotSwap = panel?.querySelector('#CharListButtonAndHotSwaps');
    const avatar = form?.querySelector('#avatar-and-name-block');
    const notes = form?.querySelector('#spoiler_free_desc');
    const description = form?.querySelector('#descriptionWrapper');
    const firstMessage = form?.querySelector('#firstMessageWrapper');
    if (!panel || !root || !editBlock || !form || !hotSwap || !avatar || !notes || !description || !firstMessage) return false;
    if ([avatar, notes, description, firstMessage].some(node => node.parentNode !== form)) return false;
    if ([...hotSwap.querySelectorAll('button,fieldset,input,object,output,select,textarea')]
      .some(node => node.form && !node.hasAttribute('form'))) return false;

    for (const id of ['tle-character-identity', 'tle-character-content']) {
      const leftover = document.getElementById(id);
      if (leftover && (leftover.parentNode !== form || leftover.childNodes.length)) return false;
    }
    document.getElementById('tle-character-identity')?.remove();
    document.getElementById('tle-character-content')?.remove();

    const state = createCharacterState();
    Object.assign(state, { applying: true, panel, root, editBlock, form, hotSwap });
    character = state;
    try {
      state.grid = document.createElement('div');
      state.grid.id = 'tle-character-workspace';
      state.identity = document.createElement('section');
      state.identity.id = 'tle-character-identity';
      state.identity.setAttribute('aria-label', '角色身份与作者注释');
      state.content = document.createElement('section');
      state.content.id = 'tle-character-content';
      state.content.setAttribute('aria-label', '角色描述与开场白');
      state.nullOwnerId = state.identity.id;
      state.hotSwapRecord = makeRecord(document, hotSwap, 'character-hotswap');
      const originalChildren = [...form.children];
      state.grid.append(state.identity, state.content);
      form.appendChild(state.grid);
      for (const node of originalChildren) {
        const record = makeRecord(document, node, 'character-child-' + state.records.length);
        if (record) state.records.push(record);
        const isContent = node === description || node === firstMessage || node.id === 'creators_note_desc_hidden';
        (isContent ? state.content : state.identity).appendChild(node);
      }
      panel.classList.add('tle-character-wide');
      state.applied = true;
      state.applying = false;
      // Only these two nodes determine selection. Nested editor / message
      // mutations are unrelated and must not synchronously flush host layout.
      state.detailObserver = new window.MutationObserver(() => {
        if (state.detailFrame || !state.applied) return;
        state.detailFrame = window.requestAnimationFrame(() => {
          state.detailFrame = 0;
          updateCharacterMode();
        });
      });
      for (const node of [editBlock, form]) state.detailObserver.observe(node, {
        attributes: true, attributeFilter: ['style', 'class', 'hidden'],
      });
      updateCharacterMode();
      return true;
    } catch (error) {
      report(error, 'character.apply');
      restoreCharacterWorkspace();
      return false;
    } finally {
      state.applying = false;
    }
  }

  const SKIP_MUTATION_SELECTOR = '#chat, #chat-container, #chat-messages, .mes, #bg1, #form_sheld';
  let observedTargets = [];

  function hasElementAddition(nodes) {
    if (!nodes) return false;
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i]?.nodeType === 1) return true;
    }
    return false;
  }

  function isWorkspaceMutationRelevant(record) {
    if (record.type !== 'childList' || !hasElementAddition(record.addedNodes)) return false;
    const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
    return !target?.closest?.(SKIP_MUTATION_SELECTOR);
  }

  function syncObserver() {
    if (!observer) return;
    if (destroyed || !isDesktop() || (preset.applied && character.applied)) {
      observer.disconnect();
      observedTargets = [];
      return;
    }
    const needPreset = !preset.applied;
    const needCharacter = !character.applied;
    const leftPanel = needPreset ? document.getElementById('left-nav-panel') : null;
    const rightPanel = needCharacter ? document.getElementById('right-nav-panel') : null;
    const nextTargets = (needPreset && !leftPanel) || (needCharacter && !rightPanel)
      ? [document.body]
      : [leftPanel, rightPanel].filter(Boolean);
    if (nextTargets.length === observedTargets.length
      && nextTargets.every((target, index) => target === observedTargets[index] && target?.isConnected)) {
      return;
    }
    observer.disconnect();
    observedTargets = nextTargets;
    for (const target of nextTargets) {
      if (target) observer.observe(target, { childList: true, subtree: true });
    }
  }

  function applyNow() {
    if (destroyed || !isDesktop()) return false;
    const presetResult = applyPresetWorkspace();
    const characterResult = applyCharacterWorkspace();
    syncObserver();
    return presetResult || characterResult;
  }

  function cancelScheduled() {
    if (!frame) return;
    if (typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(frame);
    frame = 0;
  }

  function scheduleApply() {
    if (destroyed || frame || !isDesktop()) return;
    const run = () => {
      frame = 0;
      if (destroyed || !isDesktop()) return;
      applyPresetWorkspace();
      applyCharacterWorkspace();
      syncObserver();
    };
    if (typeof window.requestAnimationFrame === 'function') frame = window.requestAnimationFrame(run);
    else Promise.resolve().then(run);
  }

  function onViewportChange() {
    if (isDesktop()) {
      syncObserver();
      syncObserver();
  scheduleApply();
    } else {
      cancelScheduled();
      restorePresetWorkspace();
      restoreCharacterWorkspace();
      syncObserver();
    }
  }

  if (typeof window.MutationObserver === 'function') {
    observer = new window.MutationObserver(records => {
      if (!isDesktop()) return;
      if (observedTargets.some(target => !target?.isConnected)) syncObserver();
      if (records.some(isWorkspaceMutationRelevant)) scheduleApply();
    });
  }
  if (media?.addEventListener) media.addEventListener('change', onViewportChange);
  else if (media?.addListener) media.addListener(onViewportChange);
  signal.addEventListener('abort', dispose, { once: true });

  function dispose() {
    if (destroyed) return false;
    destroyed = true;
    cancelScheduled();
    observer?.disconnect();
    if (media?.removeEventListener) media.removeEventListener('change', onViewportChange);
    else if (media?.removeListener) media.removeListener(onViewportChange);
    restorePresetWorkspace();
    restoreCharacterWorkspace();
    style.remove();
    return true;
  }

  syncObserver();
  scheduleApply();
  return Object.freeze({
    api: Object.freeze({ applyNow, getStatus: () => Object.freeze({
      presetApplied: preset.applied, characterApplied: character.applied, desktop: isDesktop(),
    }) }),
    dispose,
  });
}
