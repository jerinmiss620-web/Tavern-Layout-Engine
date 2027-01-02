// Theme -> Tavern Helper global-script bindings. No script bodies or folder
// states are written. This controller is independent of DOM and host events.
const ids = values => [...new Set((Array.isArray(values) ? values : [])
  .filter(value => typeof value === 'string' && value.trim()))];
const text = value => typeof value === 'string' ? value : '';
const copy = value => JSON.parse(JSON.stringify(value));

export function inspectThemeScripts(trees, excludedIds = []) {
  if (!Array.isArray(trees)) throw new Error('全局脚本目录无效。');
  const excluded = new Set(excludedIds);
  const found = new Map();
  function walk(nodes, path = [], blocked = false) {
    for (const node of nodes) {
      if (node?.type === 'folder' && Array.isArray(node.scripts)) {
        walk(node.scripts, [...path, text(node.name)], blocked || node.enabled !== true);
      } else if (node?.type === 'script' && text(node.id)) {
        const entry = { id: node.id, name: text(node.name) || node.id,
          folder: path.join(' / '), blocked, enabled: node.enabled === true,
          valid: typeof node.enabled === 'boolean', excluded: excluded.has(node.id) || node.excluded === true, duplicate: false, node };
        if (found.has(node.id)) found.get(node.id).duplicate = true;
        else found.set(node.id, entry);
      }
    }
  }
  walk(trees);
  return found;
}

export function normalizeThemeScriptState(raw) {
  if (raw != null && raw.schema !== 1) throw new Error('主题脚本绑定数据版本不受支持。');
  const bindings = new Map();
  for (const entry of Array.isArray(raw?.bindings) ? raw.bindings : []) {
    const theme = text(entry?.theme);
    if (theme && !bindings.has(theme)) bindings.set(theme, ids(entry.scripts));
  }
  const owned = ids(raw?.owned);
  const observed = ids(raw?.observed);
  const suppressed = ids(raw?.suppressed);
  const pending = ids(raw?.pending);
  return { schema: 1, enabled: raw?.enabled === true,
    bindings: [...bindings].filter(([, scripts]) => scripts.length).map(([theme, scripts]) => ({ theme, scripts })),
    owned, observed, suppressed, pending };
}

function eligible(entry) {
  return entry && !entry.duplicate && !entry.excluded && entry.valid;
}

export function planThemeScriptChanges(raw, trees, theme, excludedIds = []) {
  const state = normalizeThemeScriptState(raw);
  const entries = inspectThemeScripts(trees, excludedIds);
  const wanted = new Set(state.enabled && theme ? state.bindings.find(row => row.theme === theme)?.scripts || [] : []);
  const owned = new Set(state.owned);
  const observed = new Set(state.observed);
  const suppressed = new Set(state.suppressed.filter(id => wanted.has(id)));
  // An interrupted write has an ambiguous owner. Never claim the resulting
  // enabled flag or blindly undo it on a later startup.
  for (const id of state.pending) {
    owned.delete(id);
    if (wanted.has(id)) suppressed.add(id);
  }
  const changes = [];
  for (const id of [...owned]) {
    const entry = entries.get(id);
    if (!eligible(entry) || !entry.enabled) {
      owned.delete(id);
      if (wanted.has(id)) suppressed.add(id);
    } else if (!wanted.has(id)) {
      changes.push({ id, from: true, to: false });
      owned.delete(id);
    }
  }
  for (const id of wanted) {
    const entry = entries.get(id);
    if (!eligible(entry)) continue;
    if (observed.has(id) && !entry.enabled) suppressed.add(id);
    if (!entry.enabled && !entry.blocked && !suppressed.has(id)) {
      changes.push({ id, from: false, to: true });
      owned.add(id);
    }
  }
  const nextObserved = [...wanted].filter(id => {
    const entry = entries.get(id);
    return eligible(entry) && (entry.enabled || changes.some(change => change.id === id && change.to));
  });
  return { changes, state: { ...state, owned: [...owned], observed: nextObserved,
    suppressed: [...suppressed], pending: [] } };
}

export function createThemeScriptCoordinator({ readTrees, updateTrees, load, save, getTheme, excludedIds = [] }) {
  if (![readTrees, updateTrees, load, save, getTheme].every(fn => typeof fn === 'function')) {
    throw new Error('主题脚本绑定缺少必要接口。');
  }
  let queue = Promise.resolve();
  function enqueue(task) {
    const run = queue.then(task);
    queue = run.catch(() => {});
    return run;
  }
  const readState = async () => normalizeThemeScriptState(await load());
  const persist = async state => { await save(copy(state)); };
  async function reconcileInternal() {
    const state = await readState();
    // Without an authoritative current theme do not treat an empty host
    // selection as a real theme switch. Explicit disabling can still restore.
    if (!state.enabled && !state.owned.length && !state.pending.length) return { changes: [] };
    const theme = text(await getTheme());
    if (!theme && state.enabled) return { changes: [], deferred: true };
    const trees = await readTrees({ type: 'global' });
    const plan = planThemeScriptChanges(state, trees, theme, excludedIds);
    if (!plan.changes.length) {
      if (JSON.stringify(state) !== JSON.stringify(plan.state)) await persist(plan.state);
      return { changes: [] };
    }
    // Persist intent before invoking scripts: a failed write or process exit
    // leaves an explicit uncertain journal, not a false ownership claim.
    await persist({ ...state, pending: plan.changes.map(change => change.id) });
    const applied = new Set();
    try {
      await updateTrees(latest => {
        const entries = inspectThemeScripts(latest, excludedIds);
        // Validate the complete plan first, so a concurrent edit cannot make
        // a partially applied updater mutate a different or duplicate script.
        for (const change of plan.changes) {
          const entry = entries.get(change.id);
          if (!eligible(entry) || entry.enabled !== change.from || (change.to && entry.blocked)) {
            throw new Error('脚本状态已变化，未执行本次主题配套。');
          }
        }
        for (const change of plan.changes) {
          entries.get(change.id).node.enabled = change.to;
          applied.add(change.id);
        }
        return latest;
      }, { type: 'global' });
      const verified = inspectThemeScripts(await readTrees({ type: 'global' }), excludedIds);
      if (applied.size !== plan.changes.length || plan.changes.some(change =>
        !eligible(verified.get(change.id)) || verified.get(change.id).enabled !== change.to)) {
        throw new Error('主题脚本启停结果未通过回读验证。');
      }
      await persist(plan.state);
      return { changes: plan.changes };
    } catch (error) {
      // Do not guess which changes an asynchronous host committed. Keep the
      // journal; the next reconciliation relinquishes ambiguous ownership.
      throw error;
    }
  }
  return Object.freeze({
    reconcile: () => enqueue(reconcileInternal),
    readState: () => enqueue(readState),
    snapshot: () => enqueue(async () => {
      const state = await readState();
      const entries = inspectThemeScripts(await readTrees({ type: 'global' }), excludedIds);
      return { state, scripts: [...entries.values()].map(({ node, ...entry }) => entry) };
    }),
    setBinding(theme, scripts, { authorized = false } = {}) {
      return enqueue(async () => {
        const name = text(theme);
        if (!name) throw new Error('主题身份为空。');
        const state = await readState();
        const selected = ids(scripts);
        const previous = state.bindings.find(row => row.theme === name)?.scripts || [];
        const additions = selected.filter(id => !previous.includes(id));
        if (additions.length) {
          if (!authorized) throw new Error('新增脚本绑定前必须确认自动执行授权。');
          const entries = inspectThemeScripts(await readTrees({ type: 'global' }), excludedIds);
          if (additions.some(id => !eligible(entries.get(id)))) throw new Error('脚本不存在、身份重复或不可绑定。');
        }
        state.bindings = state.bindings.filter(row => row.theme !== name);
        if (selected.length) state.bindings.push({ theme: name, scripts: selected });
        await persist(state);
        return reconcileInternal();
      });
    },
    setEnabled(enabled, { authorized = false } = {}) {
      return enqueue(async () => {
        const state = await readState();
        if (enabled && !state.enabled && !authorized) throw new Error('开启自动配套前必须确认授权。');
        state.enabled = enabled === true;
        await persist(state);
        return reconcileInternal();
      });
    },
    renameThemes(pairs, preview = false) {
      return enqueue(async () => {
        const state = await readState();
        const moves = new Map(pairs);
        const destinations = new Set(moves.values());
        if (state.bindings.some(row => destinations.has(row.theme))) throw new Error('新名称已有脚本绑定。');
        let changed = false;
        for (const row of state.bindings) {
          if (!moves.has(row.theme)) continue;
          row.theme = moves.get(row.theme);
          changed = true;
        }
        if (!preview && changed) await persist(state);
      });
    },
    removeThemes(themes) {
      return enqueue(async () => {
        const state = await readState();
        const removed = new Set(ids(themes));
        state.bindings = state.bindings.filter(row => !removed.has(row.theme));
        await persist(state);
        return reconcileInternal();
      });
    },
  });
}
