const normalized = name => name.normalize('NFC').toLowerCase();
const valid = name => name && name === name.trim() && !/[<>:"/\\|?*\x00-\x1f\x7f-\x9f]|[. ]$/.test(name) &&
  !/^(con|prn|nul|aux|com[0-9]|lpt[0-9])(?:\.|$)/i.test(name) &&
  new TextEncoder().encode(name + '.json').length <= 255;

export function planNames(rows, existing, current) {
  const occupied = new Set(existing.map(normalized));
  const reserved = new Set();
  return rows.map(([from, to]) => {
    let reason = '';
    if (from === current) reason = '正在使用';
    else if (from === to) reason = '名称未变化';
    else if (!valid(from) || !valid(to)) reason = '文件名无效或过长';
    else if (occupied.has(normalized(to)) || reserved.has(normalized(to))) reason = '名称冲突';
    if (!reason) reserved.add(normalized(to));
    return { from, to, reason };
  });
}

// Compare JSON fields independently of key order. TT may re-serialize objects.
function identical(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' ||
      Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length &&
    keys.every(key => Object.hasOwn(right, key) && identical(left[key], right[key]));
}

export async function renameThemes(host, catalog, scripts, pairs, signal, progress) {
  async function post(path, body) {
    signal.throwIfAborted();
    const response = await host.fetch(path, { method: 'POST', headers: host.getRequestHeaders(),
      body: JSON.stringify(body), cache: 'no-store', signal });
    if (!response.ok) throw Error('酒馆操作失败（' + response.status + '）');
    return response;
  }
  async function read() {
    const { themes } = await (await post('/api/settings/get', {})).json();
    if (!Array.isArray(themes) || themes.some(theme => typeof theme?.name !== 'string')) {
      throw Error('无法核实酒馆保存的主题。');
    }
    const map = new Map(themes.map(theme => [theme.name, theme]));
    if (new Set([...map.keys()].map(normalized)).size !== themes.length) throw Error('主题文件存在重名，请先检查。');
    return map;
  }
  const before = await read();
  const entries = await host.listThemes();
  const selected = new Set(entries.filter(row => !row.disabled && !row.selected).map(row => row.value));
  const plan = planNames(pairs, [...before.keys(), ...entries.map(row => row.value)], host.getActiveTheme());
  if (!pairs.length || new Set(pairs.map(([from]) => from)).size !== pairs.length ||
      plan.some(row => row.reason || !before.has(row.from) || !selected.has(row.from))) {
    throw Error('主题目录或当前主题已变化，请刷新后重试。');
  }
  await catalog.moveThemeReferences(pairs, true);
  await scripts.renameThemes(pairs, true);
  const copies = new Map();
  for (const [from, to] of pairs) {
    progress('正在保存 ' + (copies.size + 1) + ' / ' + pairs.length + ' · ' + to);
    const copy = { ...before.get(from), name: to };
    await post('/api/themes/save', copy);
    copies.set(to, copy);
  }
  const saved = await read();
  const check = ([from, to]) => identical(before.get(from), saved.get(from)) &&
    identical(copies.get(to), saved.get(to)) && host.getActiveTheme() !== from;
  if (!pairs.every(check)) throw Error('主题内容或使用状态已变化，已保留旧主题。');
  signal.throwIfAborted();
  await catalog.moveThemeReferences(pairs);
  await scripts.renameThemes(pairs);
  for (const [from] of pairs) {
    try {
      if (host.getActiveTheme() === from) throw Error('正在使用');
      await post('/api/themes/delete', { name: from });
    } catch (error) {
      if (signal.aborted) throw error;
    }
  }
  const final = await read();
  const removed = pairs.filter(([from, to]) => !final.has(from) && identical(copies.get(to), final.get(to)));
  // Native themes are cached in a private array. Do not insert unusable options or
  // dispatch change, which could reload the UI and discard an unsaved draft.
  host.withThemeControl(select => {
    const gone = new Set(removed.map(([from]) => from));
    for (const option of [...select.options]) if (gone.has(option.value) && !option.selected) option.remove();
  });
  const kept = pairs.filter(([from]) => final.has(from)).map(([from]) => from);
  if (removed.length + kept.length !== pairs.length) throw Error('未能核实全部新文件，请刷新检查。');
  return { count: removed.length, kept };
}
