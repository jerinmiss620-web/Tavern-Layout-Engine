// A package can declare its own on/off switch before init, including when disabled.
// The key and the action target always come from the registered package identity.
const slots = new Set(['layout', 'grouping', 'chat', 'preset-scheme']);
export function normalizeEngineToggle(value) {
  if (value == null) return null;
  if (typeof value !== 'object' || Array.isArray(value) || value.version !== 1 || !slots.has(value.section) ||
      typeof value.label !== 'string' || !value.label.trim() || value.label.length > 80 ||
      typeof value.help !== 'string' || !value.help.trim() || value.help.length > 512 ||
      Object.keys(value).some(key => !['version', 'section', 'label', 'help'].includes(key))) {
    throw new Error('无效的功能包启停设置。');
  }
  return Object.freeze({ version: 1, section: value.section, label: value.label, help: value.help });
}

// Older packages need their original locations, DOM keys and offline defaults.
const legacy = [
  { id: 'regex.grouping', key: 'regex-grouping-enabled', section: 'grouping', label: '正则分组',
    help: '原生正则列表分组、搜索和批量管理；默认关闭。启用前请先停用原正则管理脚本。' },
  { id: 'preset.grouping', key: 'preset-grouping-enabled', section: 'grouping', label: '预设分组',
    help: '自动识别提示词分组并折叠，不修改提示词数据；默认关闭。启用前请先停用其他会操作原生预设列表的分组、折叠或隐藏脚本，包括预设绑定脚本内置的同类功能；同时运行可能导致分组条目无法展开或隐藏。' },
  { id: 'world-info.layout', key: 'world-info-layout-enabled', section: 'layout', label: '世界书布局',
    help: '移动端 Select2 搜索恢复、全局世界书分离标签、PC 单行 / 移动端两行左展操作条与双折叠抽屉；默认关闭。如已启用柏宝箱等扩展的世界书布局优化，请保持关闭以免冲突。' },
  { id: 'preset.companion', key: 'preset-reasoning-enabled', section: 'preset-scheme', label: '预设推理配套',
    help: '默认开启。为对话补全预设绑定推理格式，切换预设时自动应用，支持直接新建原生推理格式。关闭后停止自动应用并移除入口，保留已有格式及绑定。', fallback: true, disabledText: '已停用；原有格式和绑定保留。' },
];

export function createPackageSettings({ options, sections, makeSetting, makeHint, report, renderModules }) {
  const rows = new Map();
  let pending = false;
  let disposed = false;
  function mount(spec) {
    const { label, input } = makeSetting(spec.key, spec.label, '10px 0 0');
    const hint = makeHint(spec.help);
    sections[spec.section].append(label, hint);
    input.disabled = true;
    const row = { ...spec, node: label, input, hint };
    rows.set(spec.id, row);
    return row;
  }
  for (const spec of legacy) mount(spec);

  function reconcile(modules) {
    const next = new Map(legacy.map(spec => [spec.id, spec]));
    for (const { id } of modules) {
      const toggle = options.getEngineToggle?.(id);
      if (!toggle) continue;
      const original = next.get(id);
      next.set(id, { ...original, ...toggle, id, key: original?.key || 'package:' + id });
    }
    for (const [id, row] of rows) {
      if (row.section === next.get(id)?.section) continue;
      row.node.remove();
      row.hint.remove();
      rows.delete(id);
    }
    for (const [id, spec] of next) {
      const row = rows.get(id) || mount(spec);
      if (row.label !== spec.label) {
        row.label = spec.label;
        row.node.lastElementChild.textContent = spec.label;
      }
      if (row.help !== spec.help) {
        row.help = spec.help;
        row.hint.textContent = spec.help;
      }
    }
  }
  function blocked() {
    const core = options.getCoreState?.();
    return pending || disposed || core?.paused || core?.destroyed ||
      ['pausing', 'paused', 'resuming'].includes(core?.state) ||
      typeof options.setPackageEnabled !== 'function';
  }
  function refresh(modules) {
    if (disposed) return;
    reconcile(modules);
    const statuses = new Map(modules.map(item => [item.id, item]));
    const unavailable = blocked();
    for (const row of rows.values()) {
      const item = statuses.get(row.id);
      row.checked = item?.enabled ?? item?.enabledByDefault ?? row.fallback ?? false;
      row.input.checked = row.checked;
      row.input.disabled = unavailable || !item || ['starting', 'stopping'].includes(item.status);
    }
  }
  async function setEnabled(row, enabled) {
    // The updater serializes all package changes, including preset.companion.
    pending = true;
    for (const item of rows.values()) item.input.disabled = true;
    try {
      const result = await options.setPackageEnabled(row.id, enabled);
      if (result?.enabled !== enabled || (result.id != null && result.id !== row.id)) {
        throw new Error('功能包状态未能保存');
      }
      if (!disposed) report(row.label + (enabled ? '已启用。' : row.disabledText || '已停用；原有数据保留。'));
    } catch (error) {
      if (!disposed) report(row.label + '启停失败：' + (error?.message || error));
    } finally {
      pending = false;
      if (!disposed) renderModules();
    }
  }
  function handle(input) {
    if (disposed) return false;
    for (const row of rows.values()) {
      if (input !== row.input) continue;
      if (input.disabled || blocked()) input.checked = row.checked;
      else void setEnabled(row, Boolean(input.checked));
      return true;
    }
    return false;
  }
  return {
    refresh, handle,
    isChecked(id) { return rows.get(id)?.input.checked === true; },
    destroy() { disposed = true; rows.clear(); },
  };
}
