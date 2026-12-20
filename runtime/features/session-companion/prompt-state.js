// These operations only see native prompt data. Storage, save interception,
// rendering and the active role belong to the package controller.
export function copyPromptStates(states) {
  const copy = Object.create(null);
  for (const [id, enabled] of Object.entries(states || {})) if (id) copy[id] = Boolean(enabled);
  return copy;
}

export function extendPromptBaseline(existing, current) {
  const extended = copyPromptStates(existing);
  for (const [id, enabled] of Object.entries(current || {})) {
    if (id && !Object.prototype.hasOwnProperty.call(extended, id)) extended[id] = Boolean(enabled);
  }
  return extended;
}

function buildIndex(order, prompts) {
  const entries = Array.isArray(order) ? order : [];
  const promptList = Array.isArray(prompts) ? prompts : [];
  const byId = new Map();
  const promptMap = new Map();
  for (const entry of entries) {
    if (entry?.identifier == null) continue;
    const id = String(entry.identifier);
    if (!byId.has(id)) byId.set(id, entry);
  }
  for (const prompt of promptList) {
    if (prompt?.identifier == null) continue;
    promptMap.set(String(prompt.identifier), prompt);
  }
  return { byId, promptMap };
}

function applyStates(entries, states, { byId, promptMap }, canToggle, undo = null) {
  const result = { applied: [], changed: [], missing: [], locked: [], newEntries: [] };
  for (const [id, enabled] of Object.entries(states || {})) {
    const entry = byId.get(id);
    const prompt = promptMap.get(id);
    if (!entry || !prompt) { result.missing.push(id); continue; }
    if (!canToggle(prompt)) { result.locked.push(id); continue; }
    result.applied.push(id);
    const next = Boolean(enabled);
    const previous = entry.enabled;
    if (Boolean(previous) !== next) {
      if (undo) undo.push([entry, previous]);
      entry.enabled = next;
      result.changed.push(id);
    }
  }
  for (const entry of entries) {
    if (entry?.identifier == null) continue;
    const id = String(entry.identifier);
    if (!Object.prototype.hasOwnProperty.call(states || {}, id) && promptMap.has(id) && canToggle(promptMap.get(id))) {
      result.newEntries.push(id);
    }
  }
  return result;
}

function baselineConflicts({ byId, promptMap }, states, canToggle) {
  const missing = [];
  const locked = [];
  for (const [id, enabled] of Object.entries(states || {})) {
    const entry = byId.get(id);
    const prompt = promptMap.get(id);
    if (!entry || !prompt) {
      missing.push(id);
      continue;
    }
    if (!canToggle(prompt) && Boolean(entry.enabled) !== Boolean(enabled)) locked.push(id);
  }
  return { missing, locked };
}

export function promptOrder(manager) {
  if (!manager) return null;
  const strategy = manager.configuration?.promptOrder?.strategy || 'global';
  if (strategy === 'global') {
    const dummyId = manager.configuration?.promptOrder?.dummyId;
    const promptOrders = manager.serviceSettings?.prompt_order;
    const list = Array.isArray(promptOrders) ? promptOrders.find(item =>
      dummyId != null && String(item?.character_id) === String(dummyId)) : null;
    if (Array.isArray(list?.order)) return list.order;
  }
  try {
    const order = manager.getPromptOrderForCharacter?.(manager.activeCharacter);
    if (Array.isArray(order)) return order;
  } catch {}
  return null;
}

function canTogglePrompt(manager, prompt) {
  if (!prompt || !prompt.identifier) return false;
  try {
    if (typeof manager.isPromptToggleAllowed === 'function') return Boolean(manager.isPromptToggleAllowed(prompt));
  } catch { return false; }
  if (prompt.marker) return false;
  const disabled = manager.configuration?.toggleDisabled;
  return !(Array.isArray(disabled) ? disabled : []).includes(prompt.identifier);
}

export function snapshotPrompts(manager, presetName) {
  const order = promptOrder(manager);
  const prompts = manager?.serviceSettings?.prompts;
  if (!Array.isArray(order) || !Array.isArray(prompts) || !prompts.length) {
    throw new Error('原生预设条目列表尚未就绪。请先在酒馆加载一个对话补全预设。');
  }
  const promptMap = new Map(prompts.filter(prompt => prompt?.identifier != null)
    .map(prompt => [String(prompt.identifier), prompt]));
  const states = Object.create(null);
  for (const entry of order) {
    if (entry?.identifier == null) continue;
    const id = String(entry.identifier);
    const prompt = promptMap.get(id);
    if (!prompt || !canTogglePrompt(manager, prompt)) continue;
    states[id] = Boolean(entry.enabled);
  }
  if (!Object.keys(states).length) throw new Error('当前预设没有可记录的可切换条目。');
  return { presetName, states };
}

export function applyPrompts(manager, states) {
  const order = promptOrder(manager);
  const prompts = manager?.serviceSettings?.prompts;
  if (!Array.isArray(order) || !Array.isArray(prompts)) throw new Error('原生预设条目列表尚未就绪。');
  const maps = buildIndex(order, prompts);
  return applyStates(order, states, maps, prompt => canTogglePrompt(manager, prompt));
}

export function promptContextSignature(manager, order = promptOrder(manager)) {
  const prompts = manager?.serviceSettings?.prompts;
  if (!Array.isArray(order) || !Array.isArray(prompts)) return '';
  const configuration = manager.configuration || {};
  const config = configuration.promptOrder || {};
  const toggleDisabled = Array.isArray(configuration.toggleDisabled)
    ? configuration.toggleDisabled.map(id => String(id)).sort()
    : [];
  return JSON.stringify({
    strategy: config.strategy || 'global',
    dummyId: config.dummyId == null ? null : String(config.dummyId),
    activeCharacter: manager.activeCharacter == null ? null : String(manager.activeCharacter),
    toggleDisabled,
    order: order.map(entry => [
      entry?.identifier == null ? null : String(entry.identifier),
      Boolean(entry?.enabled),
    ]),
    prompts: prompts.map(prompt => [
      prompt?.identifier == null ? null : String(prompt.identifier),
      Boolean(prompt?.marker),
      canTogglePrompt(manager, prompt),
    ]),
  });
}

export function resolveRolePromptState(saved, scheme) {
  const mode = saved?.mode || 'custom';
  if (mode === 'shared' || mode === 'followPreset') {
    if (!scheme) {
      if (mode === 'followPreset') return null;
      throw new Error('角色配套引用的公共条目方案已不存在，请重新选择方案。');
    }
    return {
      presetName: scheme.presetName,
      states: copyPromptStates(scheme.states),
      source: mode === 'shared' ? 'shared' : 'preset-default',
      schemeId: scheme.id,
      schemeName: scheme.name,
    };
  }
  return {
    presetName: String(saved?.presetName || '').trim(),
    states: copyPromptStates(saved?.states),
    source: 'custom',
  };
}

export function restorePromptBaseline(manager, presetName, baseline, fallbackBaseline = null) {
  const fail = message => {
    const error = new Error(message);
    error.code = 'TLE_PROMPT_BASELINE_RESTORE_FAILED';
    return error;
  };
  if (!baseline || typeof baseline !== 'object' || !Object.keys(baseline).length) baseline = fallbackBaseline;
  if (!baseline || typeof baseline !== 'object' || !Object.keys(baseline).length) {
    throw fail('找不到预设「' + (presetName || '未知') + '」的原始条目状态。');
  }
  const order = promptOrder(manager);
  const prompts = manager?.serviceSettings?.prompts;
  if (!Array.isArray(order) || !Array.isArray(prompts)) {
    throw fail('预设「' + (presetName || '未知') + '」的原始条目列表尚未就绪，无法安全恢复。');
  }
  const canToggle = prompt => canTogglePrompt(manager, prompt);
  const index = buildIndex(order, prompts);
  const issue = baselineConflicts(index, baseline, canToggle);
  if (issue.missing.length || issue.locked.length) {
    const details = [];
    if (issue.missing.length) details.push('找不到条目标识：' + issue.missing.slice(0, 8).join('、') + (issue.missing.length > 8 ? ' 等' : ''));
    if (issue.locked.length) details.push('条目被锁定且当前状态与原始状态不同：' + issue.locked.slice(0, 8).join('、') + (issue.locked.length > 8 ? ' 等' : ''));
    throw fail('预设「' + (presetName || '未知') + '」的原始条目状态无法完整恢复（' + details.join('；') + '）。为避免角色专属状态串用，已停止后续操作。');
  }
  const undo = [];
  try {
    const result = applyStates(order, baseline, index, canToggle, undo);
    // A writable switch can silently reject the assignment. Re-read the live
    // order before allowing the host to persist the shared preset.
    const mismatches = mismatchedEntries(manager, baseline, Object.keys(baseline));
    if (mismatches.length) {
      throw fail('预设「' + (presetName || '未知') + '」恢复后核验失败（' + mismatches.slice(0, 8).join('、') + '）。为避免角色专属状态串用，已停止后续操作。');
    }
    return { baseline, result };
  } catch (error) {
    // Undo only our writes, never change newly added or locked entries.
    for (const [entry, previous] of undo.reverse()) {
      try { entry.enabled = previous; } catch {}
    }
    if (error?.code === 'TLE_PROMPT_BASELINE_RESTORE_FAILED') throw error;
    throw fail('预设「' + (presetName || '未知') + '」恢复原始条目状态失败。' + (error?.message || ''));
  }
}

function mismatchedEntries(manager, states, ids) {
  const byId = buildIndex(promptOrder(manager), []).byId;
  return ids.filter(id => !byId.has(id) || Boolean(byId.get(id).enabled) !== Boolean(states[id]));
}

// Named schemes intentionally allow missing and locked entries.
export function verifyAppliedPrompts(manager, states, result) {
  if (mismatchedEntries(manager, states, result.applied).length) {
    throw new Error('原生条目应用后核验失败，请重新读取当前预设。');
  }
}
