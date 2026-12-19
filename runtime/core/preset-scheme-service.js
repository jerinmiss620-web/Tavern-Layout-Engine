// A catalog-scoped capability, independent of native toolbar lifetimes.
// One provider, a read/action view for the station, invalidation only for sessions.
export function createPresetSchemeService(onError) {
  let provider = null;
  let closed = false;
  const listeners = new Set();

  function notify() {
    if (closed || !listeners.size) return false;
    for (const fn of [...listeners]) {
      try { fn(); } catch (error) { try { onError?.(error, { type: 'preset-scheme-display' }); } catch {} }
    }
    return true;
  }
  function open() {
    if (!provider || closed) return false;
    provider.open();
    return true;
  }
  function bind(owner, assertActive) {
    const cleanups = new Set();
    function track(cleanup) {
      function release() {
        if (!cleanups.delete(release)) return false;
        cleanup();
        return true;
      }
      cleanups.add(release);
      return release;
    }
    const api = {};
    if (owner === 'preset.companion') {
      api.hasPresetSchemeSubscriber = () => { assertActive(); return listeners.size > 0; };
      api.registerPresetSchemeManager = value => {
        assertActive();
        if (closed || provider || !['open', 'label', 'read', 'choose'].every(k => typeof value?.[k] === 'function')) {
          throw new Error('预设方案管理接口重复或不完整。');
        }
        provider = Object.freeze({ open: value.open, label: value.label, read: value.read, choose: value.choose });
        const release = track(() => { provider = null; notify(); });
        notify();
        return release;
      };
    } else if (owner === 'information-station') {
      let last = null, view = null;
      api.getPresetSchemeManager = () => {
        assertActive();
        if (closed || !provider) return null;
        if (last === provider) return view;
        const current = provider;
        const wrap = key => (...args) => {
          assertActive();
          if (closed || provider !== current) throw new Error('预设方案管理入口已失效。');
          return current[key](...args);
        };
        last = current;
        view = Object.freeze({ version: 1, open: wrap('open'), label: wrap('label'),
          read: wrap('read'), choose: wrap('choose') });
        return view;
      };
      api.subscribePresetSchemes = fn => {
        assertActive();
        if (typeof fn !== 'function') throw new Error('无效的方案显示订阅。');
        const listener = () => { last = null; view = null; fn(); };
        listeners.add(listener);
        return track(() => { listeners.delete(listener); last = null; view = null; });
      };
    } else if (owner === 'session.companion') {
      api.notifyPresetSchemeChange = () => { assertActive(); return notify(); };
    }
    if (Object.keys(api).length) api.presetSchemeServiceVersion = 1;
    return { api, dispose() { for (const release of [...cleanups]) release(); } };
  }
  return { bind, notify, open, destroy() { closed = true; provider = null; listeners.clear(); } };
}
