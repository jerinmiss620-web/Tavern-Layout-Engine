// Frozen layout for station versions predating the v1 presentation contract.
const legacyControls = [
  ['preset', '预设', true],
  ['preset-scheme', '预设方案', false],
  ['reasoning', '推理格式', true],
  ['api', '模型', true],
  ['world-info', '全局世界书', true],
  ['theme', 'UI 主题', true],
  ['character', '角色', true],
  ['character-world-book', '角色世界书', false],
].map(([id, label, quick]) => ({ id, label, quick, jump: true }));

function validItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 64) return false;
  const seen = new Set();
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !/^[a-z][a-z0-9.-]{0,95}$/.test(item.id) ||
        seen.has(item.id) || typeof item.label !== 'string' || !item.label.trim() ||
        item.label.length > 80 || typeof item.quick !== 'boolean' || typeof item.jump !== 'boolean') return false;
    seen.add(item.id);
  }
  return true;
}

export function createInformationSettings(doc, parent) {
  const rows = new Map();
  let current;
  function render(items) {
    const fragment = doc.createDocumentFragment();
    for (const { id, label, quick, jump } of items) {
      const node = doc.createElement('div');
      node.className = 'tle-info-setting';
      node.dataset.tleInfoSetting = id;
      const title = doc.createElement('span');
      title.textContent = label;
      node.appendChild(title);
      const controls = {};
      for (const [key, caption] of [['visible', '显示'], ['quick', '快切'], ['jump', '跳转']]) {
        const wrapper = doc.createElement('label');
        const input = doc.createElement('input');
        input.type = 'checkbox';
        input.dataset.tleInfoId = id;
        input.dataset.tleInfoOption = key;
        if (key === 'quick' && !quick) {
          input.title = id === 'preset-scheme' ? '预设方案直通方案管理，无需额外快切'
            : id === 'character-world-book' ? '角色世界书仅支持跳转' : '此项不支持快切';
        }
        const text = doc.createElement('small');
        text.textContent = caption;
        wrapper.append(input, text);
        node.appendChild(wrapper);
        controls[key] = input;
      }
      rows.set(id, { node, controls, quick, jump });
      fragment.appendChild(node);
    }
    parent.appendChild(fragment);
  }
  function refresh(api, state) {
    // Keep the mounted rows and their focus during ordinary refreshes and pauses.
    const schema = api?.providerControls;
    const items = schema?.version === 1 ? schema.items : null;
    let next = legacyControls;
    if (!api && current) next = current;
    else if (items && (items === current || validItems(items))) next = items;
    if (current !== next) {
      const sameRows = current?.length === next.length && current.every((old, index) => {
        const item = next[index];
        return old.id === item.id && old.label === item.label && old.quick === item.quick && old.jump === item.jump;
      });
      if (!sameRows) {
        for (const row of rows.values()) row.node.remove();
        rows.clear();
        render(next);
      }
      current = next;
    }
    for (const [id, { controls, quick, jump }] of rows) {
      const setting = state?.[id];
      const available = !!setting && typeof api?.setProviderSetting === 'function';
      controls.visible.checked = setting?.visible !== false;
      controls.quick.checked = quick && setting?.quick === true;
      controls.jump.checked = jump && setting?.jump === true;
      controls.visible.disabled = !available;
      controls.quick.disabled = !available || !quick;
      controls.jump.disabled = !available || !jump;
    }
  }
  function accepts(input) {
    return !input.disabled && rows.get(input.dataset.tleInfoId)?.controls[input.dataset.tleInfoOption] === input;
  }
  return { refresh, accepts };
}
