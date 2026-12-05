function fail(message) {
  return new Error('[TLE Host Service] ' + message);
}

export function createHostService(hostAdapter) {
  if (!hostAdapter || !hostAdapter.hostWindow || !hostAdapter.hostDocument) {
    throw fail('需要已验证的 ST/TT Host Adapter。');
  }
  const rawWindow = hostAdapter.hostWindow;
  const hostWindow = Object.freeze({
    MutationObserver: typeof rawWindow.MutationObserver === 'function' ? rawWindow.MutationObserver : null,
    requestAnimationFrame: typeof rawWindow.requestAnimationFrame === 'function'
      ? rawWindow.requestAnimationFrame.bind(rawWindow) : null,
    cancelAnimationFrame: typeof rawWindow.cancelAnimationFrame === 'function'
      ? rawWindow.cancelAnimationFrame.bind(rawWindow) : null,
  });

  const methods = Object.freeze({
    getInfo: (...args) => hostAdapter.getInfo(...args),
    getHostKind: (...args) => hostAdapter.getHostKind(...args),
    fetch: (...args) => hostAdapter.fetch(...args),
    getRequestHeaders: (...args) => hostAdapter.getRequestHeaders(...args),
    withThemeControl: (...args) => hostAdapter.withThemeControl(...args),
    getThemeSelect: (...args) => hostAdapter.getThemeSelect(...args),
    listThemes: (...args) => hostAdapter.listThemes(...args),
    getActiveTheme: (...args) => hostAdapter.getActiveTheme(...args),
    saveSettingsDebounced: (...args) => hostAdapter.saveSettingsDebounced(...args),
    resetActiveTheme: (...args) => hostAdapter.resetActiveTheme(...args),
    confirm(message) {
      if (typeof rawWindow.confirm !== 'function') return false;
      return Boolean(rawWindow.confirm(String(message || '')));
    },
    notify(kind, message, title = 'Tavern Layout Engine') {
      const type = String(kind || 'info');
      const text = String(message || '');
      const toastr = rawWindow.toastr;
      const toast = toastr?.[type] || (type === 'warning' ? toastr?.warning : null);
      if (typeof toast === 'function') {
        toast.call(toastr, text, String(title || 'Tavern Layout Engine'));
        return true;
      }
      const method = type === 'error' ? 'error' : type === 'warning' ? 'warn' : 'info';
      rawWindow.console?.[method]?.('[TLE] ' + text);
      return false;
    },
    async copyText(value) {
      const text = String(value ?? '');
      const writeText = rawWindow.navigator?.clipboard?.writeText;
      if (typeof writeText !== 'function') {
        const error = fail('当前宿主不支持剪贴板写入。');
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'clipboard:write';
        throw error;
      }
      return writeText.call(rawWindow.navigator.clipboard, text);
    },
  });

  return Object.freeze({
    createModuleView({ id, signal } = {}) {
      const ownerId = String(id || '').trim();
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail('无效模块 ID。');
      if (!signal || typeof signal.aborted !== 'boolean' ||
          typeof signal.addEventListener !== 'function' || signal.aborted) {
        throw fail('必须绑定有效的模块 AbortSignal。');
      }
      let destroyed = false;
      const onAbort = () => { destroyed = true; };
      const assertActive = () => {
        if (destroyed || signal.aborted) throw fail('模块服务引用已失效：' + ownerId);
      };
      const view = {
        hostDocument: hostAdapter.hostDocument,
        hostWindow,
        destroy() {
          if (destroyed) return false;
          destroyed = true;
          signal.removeEventListener('abort', onAbort);
          return true;
        },
      };
      for (const [name, invoke] of Object.entries(methods)) {
        Object.defineProperty(view, name, {
          enumerable: true,
          configurable: false,
          writable: false,
          value: (...args) => {
            assertActive();
            return invoke(...args);
          },
        });
      }
      signal.addEventListener('abort', onAbort, { once: true });
      return Object.freeze(view);
    },
  });
}
