const NATIVE_INFO_CHANGE_ROOTS = [
  '#rm_api_block',
  '#AdvancedFormatting',
  '#advanced_formatting',
  '#WorldInfo',
  '#user-settings-block',
  '#PersonaManagement',
  '#settings_preset_openai',
  '#settings_preset_textgenerationwebui',
  '#settings_preset',
  '[data-preset-name]',
  '#reasoning_select',
  '#reasoning_format_select',
  '#reasoning_format',
  '#world_info',
  '#world_editor_select',
  '#themes',
  '#your_name',
].join(', ');

const CHAT_ROOTS = '#chat, #chat-container, #chat-messages, .mes';

export function createInformationStationSnapshotCache(readSnapshot) {
  if (typeof readSnapshot !== 'function') {
    throw new TypeError('Information Station snapshot reader must be a function.');
  }

  let hasSnapshot = false;
  let cachedIds = null;
  let cachedSnapshot;

  function get(ids) {
    if (!Array.isArray(ids)) {
      throw new TypeError('Information Station snapshot IDs must be an array.');
    }
    const nextIds = ids.map(id => String(id ?? ''));
    const sameIds = hasSnapshot
      && nextIds.length === cachedIds.length
      && nextIds.every((id, index) => id === cachedIds[index]);
    if (sameIds) return cachedSnapshot;

    const snapshot = readSnapshot(nextIds);
    cachedIds = nextIds;
    cachedSnapshot = snapshot;
    hasSnapshot = true;
    return snapshot;
  }

  function invalidate() {
    hasSnapshot = false;
    cachedIds = null;
    cachedSnapshot = undefined;
  }

  return Object.freeze({ get, invalidate });
}

export function createInformationStationRenderScheduler({
  requestFrame,
  cancelFrame,
  isVisible,
  isAborted = () => false,
  render,
} = {}) {
  if (typeof isVisible !== 'function' || typeof render !== 'function') {
    throw new TypeError('Information Station render scheduler requires visibility and render callbacks.');
  }

  let pendingToken = null;
  let frameId = null;
  let disposed = false;

  function canRender() {
    if (disposed) return false;
    try {
      if (isAborted()) return false;
      return Boolean(isVisible());
    } catch {
      return false;
    }
  }

  function flush(token) {
    if (pendingToken !== token) return;
    pendingToken = null;
    frameId = null;
    if (canRender()) render();
  }

  function schedule() {
    if (pendingToken || !canRender()) return false;
    if (typeof requestFrame !== 'function') {
      render();
      return true;
    }

    const token = {};
    pendingToken = token;
    try {
      const nextFrameId = requestFrame(() => flush(token));
      if (pendingToken === token) frameId = nextFrameId;
    } catch {
      pendingToken = null;
      frameId = null;
      if (canRender()) render();
    }
    return true;
  }

  function cancel() {
    if (!pendingToken) return false;
    pendingToken = null;
    const id = frameId;
    frameId = null;
    if (typeof cancelFrame === 'function' && id !== null) {
      try { cancelFrame(id); } catch {}
    }
    return true;
  }

  function dispose() {
    if (disposed) return false;
    disposed = true;
    cancel();
    return true;
  }

  return Object.freeze({
    schedule,
    cancel,
    dispose,
    get pending() { return pendingToken !== null; },
  });
}

export function isRelevantInformationStationEvent(event, target, station) {
  if (!target) return true;
  if (station?.contains?.(target) || target.closest?.('.tle-sidebar-info')
    || target.closest?.(CHAT_ROOTS)) return false;

  if (event?.type === 'input') {
    return Boolean(target.closest?.('#your_name'));
  }
  return Boolean(target.closest?.(NATIVE_INFO_CHANGE_ROOTS));
}

export function isRelevantInformationStationMutation(record, station) {
  const target = record?.target?.nodeType === 1
    ? record.target
    : record?.target?.parentElement;
  if (!target || station?.contains?.(target) || target.closest?.('.tle-sidebar-info')
    || target.closest?.(CHAT_ROOTS)) return false;
  if (target.closest?.(NATIVE_INFO_CHANGE_ROOTS)) return true;

  return [...(record?.addedNodes || [])].some(node => {
    if (node?.nodeType !== 1) return false;
    return Boolean(node.matches?.(NATIVE_INFO_CHANGE_ROOTS)
      || node.querySelector?.(NATIVE_INFO_CHANGE_ROOTS));
  });
}
