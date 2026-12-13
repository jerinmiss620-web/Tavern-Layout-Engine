// Restricted global-script capability: never expose code, script data or other scopes.
const KEY = 'tle.organizer.themeScripts.v1';
const BOOTSTRAP = 'c7bfb244-aa82-4460-ab3b-8edda92b4c3d';
export function createThemeScriptHostBridge({ win, adapter, signal, assertActive }) {
  function api() {
    assertActive();
    // Match the existing Optional Script Manager bridge: TavernHelper may
    // expose these functions as script-scope lexical bindings, not window props.
    // Prefer the complete lexical API pair. Never combine a reader and writer
    // from different owners: both Tavern Helper functions may depend on `this`.
    try {
      if (typeof getScriptTrees === 'function' && typeof updateScriptTreesWith === 'function') {
        return { read: getScriptTrees.bind(win), write: updateScriptTreesWith.bind(win) };
      }
    } catch {}
    let runtimeWindow = win;
    try { if (win.parent && win.parent !== win) runtimeWindow = win.parent; } catch {}
    const candidates = [win];
    try {
      if (win.TavernHelper) candidates.push(win.TavernHelper);
      if (runtimeWindow !== win) candidates.push(runtimeWindow);
      if (runtimeWindow?.TavernHelper) candidates.push(runtimeWindow.TavernHelper);
    } catch {}
    for (const candidate of candidates) {
      const read = candidate?.getScriptTrees;
      const write = candidate?.updateScriptTreesWith;
      if (typeof read === 'function' && typeof write === 'function') {
        return { read: read.bind(candidate), write: write.bind(candidate) };
      }
    }
    throw new Error('当前宿主未提供酒馆助手全局脚本树读写接口。');
  }
  const excluded = new Set([BOOTSTRAP]);
  try { if (typeof getScriptId === 'function') excluded.add(getScriptId()); } catch {}
  try { if (typeof win.getScriptId === 'function') excluded.add(win.getScriptId()); } catch {}
  function protectedScript(node) {
    return excluded.has(node.id) || /^(?:TLE(?:\s|[-·])|Tavern Layout Engine(?:\s|[-·]|$))/i.test(String(node.name || ''));
  }
  function project(trees) {
    if (!Array.isArray(trees)) throw new Error('全局脚本目录无效。');
    return trees.map(node => {
      const common = { type: node.type, id: node.id, name: node.name, enabled: node.enabled };
      if (node.type === 'folder') return { ...common, scripts: project(Array.isArray(node.scripts) ? node.scripts : []) };
      if (node.type === 'script') return { ...common, excluded: protectedScript(node) };
      return { type: 'unsupported' };
    });
  }
  function collect(trees, map = new Map(), blocked = false) {
    for (const node of trees) {
      if (node?.type === 'folder' && Array.isArray(node.scripts)) collect(node.scripts, map, blocked || node.enabled !== true);
      else if (node?.type === 'script') {
        if (map.has(node.id)) map.set(node.id, null);
        else map.set(node.id, { node, blocked });
      }
    }
    return map;
  }
  return Object.freeze({
    load() {
      assertActive();
      if (!win.localStorage) throw new Error('主题脚本绑定存储不可用。');
      return JSON.parse(win.localStorage.getItem(KEY) || 'null');
    },
    save(value) {
      assertActive();
      if (!win.localStorage) throw new Error('主题脚本绑定存储不可用。');
      win.localStorage.setItem(KEY, JSON.stringify(value));
    },
    getTheme() { assertActive(); return adapter.getActiveTheme(); },
    async readTrees(options) {
      if (options?.type !== 'global') throw new Error('仅允许全局脚本。');
      const result = await api().read({ type: 'global' });
      assertActive();
      return project(result);
    },
    async updateTrees(updater, options) {
      if (options?.type !== 'global' || typeof updater !== 'function') throw new Error('仅允许全局脚本状态更新。');
      await api().write(trees => {
        assertActive();
        const before = project(trees);
        const after = updater(structuredClone(before));
        const original = collect(trees);
        const previous = collect(before);
        const requested = collect(after);
        if (requested.size !== previous.size) throw new Error('不允许增删脚本。');
        const changes = [];
        for (const [id, entry] of previous) {
          const next = requested.get(id);
          if (!entry || !next) {
            if (entry !== next) throw new Error('脚本身份冲突。');
            continue;
          }
          if (entry.node.enabled === next.node.enabled) continue;
          const target = original.get(id);
          if (!target || protectedScript(target.node) || typeof next.node.enabled !== 'boolean' ||
              typeof target.node.enabled !== 'boolean' || (next.node.enabled && target.blocked)) {
            throw new Error('脚本不允许自动启停。');
          }
          changes.push([target.node, next.node.enabled]);
        }
        for (const [node, enabled] of changes) node.enabled = enabled;
        return trees;
      }, { type: 'global' });
      assertActive();
    },
    subscribe(listener) {
      assertActive();
      let active = true, timer = null;
      const dispatch = () => {
        if (!active || signal.aborted || timer !== null) return;
        timer = win.setTimeout(() => {
          timer = null;
          if (active && !signal.aborted) listener();
        }, 0);
      };
      const onChange = event => {
        if (event.target?.id !== 'themes') return;
        adapter.getActiveTheme(event.target);
        dispatch();
      };
      win.document.addEventListener('change', onChange, true);
      win.addEventListener('focus', dispatch);
      let unsubscribe = null;
      try { if (adapter.supportsEvent('SETTINGS_UPDATED')) unsubscribe = adapter.subscribe('SETTINGS_UPDATED', dispatch); } catch {}
      const dispose = () => {
        if (!active) return;
        active = false;
        if (timer !== null) win.clearTimeout(timer);
        win.document.removeEventListener('change', onChange, true);
        win.removeEventListener('focus', dispatch);
        unsubscribe?.();
      };
      signal.addEventListener('abort', dispose, { once: true });
      return dispose;
    },
  });
}
