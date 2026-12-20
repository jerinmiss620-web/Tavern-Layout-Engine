function promptOrder(manager) {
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

function promptCanToggle(manager, prompt) {
  if (!prompt || !prompt.identifier) return false;
  try {
    if (typeof manager.isPromptToggleAllowed === 'function') return Boolean(manager.isPromptToggleAllowed(prompt));
  } catch { return false; }
  if (prompt.marker) return false;
  const disabled = manager.configuration?.toggleDisabled;
  return !(Array.isArray(disabled) ? disabled : []).includes(prompt.identifier);
}

// Capture the writable switches and locked identifiers from the same native order.
// An order entry without a definition counts as missing during inheritance.
function snapshot(manager, order, prompts) {
  const definitions = new Map();
  for (const item of prompts) {
    if (item?.identifier != null) definitions.set(String(item.identifier), item);
  }
  const states = Object.create(null);
  const lockedIds = new Set();
  for (const entry of order) {
    if (entry?.identifier == null) continue;
    const id = String(entry.identifier);
    const prompt = definitions.get(id);
    if (!prompt) continue;
    if (promptCanToggle(manager, prompt)) states[id] = Boolean(entry.enabled);
    else lockedIds.add(id);
  }
  if (!Object.keys(states).length) throw new Error('当前预设没有可记录的可切换条目。');
  return { states, lockedIds };
}

export function inheritancePreview({ states: current, lockedIds }, source) {
  const states = { ...current };
  let matched = 0, missing = 0, locked = 0, added = 0;
  for (const [id, enabled] of Object.entries(source.states)) {
    if (Object.hasOwn(current, id)) { states[id] = enabled; matched++; }
    else if (lockedIds.has(id)) locked++;
    else missing++;
  }
  for (const id of Object.keys(current)) if (!Object.hasOwn(source.states, id)) added++;
  return { states, matched, missing, locked, added };
}

// Cache only the module import. The host can replace its manager while a
// confirmation dialog is open, even when the selected name stays the same.
export function createPromptEntryReader({ loadModule, selectedName, assertActive }) {
  let pending = null;
  async function resolve(expectedName, mismatch, capture) {
    assertActive();
    if (!pending) {
      pending = loadModule().catch(error => {
        pending = null;
        throw error;
      });
    }
    const module = await pending;
    await module?.getPresetApplicationPromise?.();
    assertActive();
    if (!expectedName || String(selectedName() || '').trim() !== expectedName) throw new Error(mismatch);
    const manager = module?.promptManager;
    const prompts = manager?.serviceSettings?.prompts;
    const order = promptOrder(manager);
    if (!Array.isArray(prompts) || !Array.isArray(order)) {
      throw new Error('原生对话补全条目管理器尚未就绪。请先加载目标预设后重试。');
    }
    if (capture) return snapshot(manager, order, prompts);
  }
  return {
    check: name => resolve(name, '当前原生条目管理器加载的预设与选中的预设不一致，请刷新后重试。', false),
    read: (name, mismatch = '保存期间当前预设发生变化，请重新读取后再保存。') => resolve(name, mismatch, true),
  };
}
