// Internal preferences do not start/stop a package. Keep the original storage owner
// and delivery path for each control, including document-level change listeners.
const features = new Map([
  ['record-preview-enabled', { owner: 'gallery.home', setter: 'setEnabled', name: '记录预览',
    storage: 'tle.home.recordPreview.enabled', fallback: true }],
  ['pc-hamburger', { owner: 'navigation', setter: 'setPcHamburgerEnabled', field: 'pcHamburgerEnabled',
    storage: 'tle.pcHamburgerEnabled', fallback: false }],
  ['global-search', { owner: 'navigation', setter: 'setGlobalSearchEnabled', field: 'globalSearchEnabled',
    storage: 'tle.globalSearch.enabled', fallback: true }],
  ['nav-edge-swipe', { owner: 'navigation', setter: 'setEdgeSwipeEnabled', field: 'edgeSwipeEnabled',
    storage: 'tle.navigation.edgeSwipe', fallback: false }],
  ['chat-tools-enabled', { owner: 'chatTools', setter: 'setEnabled', storage: 'tle.chatTools.enabled', fallback: true }],
  ['chat-quick-actions-enabled', { owner: 'chatTools', setter: 'setQuickActionsEnabled',
    storage: 'tle.chatQuickActions.enabled', fallback: true }],
  ['mask-hero-enabled', { owner: 'session.mask', setter: 'setEnabled', name: '伪装侠', field: 'enabled',
    storage: 'tle.maskHero.enabled', fallback: false }],
  ['scroll-bottom-enabled', { owner: 'chat.scroll-bottom', field: 'enabled',
    storage: 'tle.scrollBottom.enabled', fallback: true }],
  ['chat-fade-enabled', { owner: 'chat.fade', field: 'enabled', storage: 'tle.chatFade.enabled', fallback: false }],
  ['chat-fade-bottom-padding', { owner: 'chat.fade', field: 'bottomPaddingEnabled',
    storage: 'tle.chatFade.bottomPadding', fallback: true }],
]);

export function createFeatureSettings(options, controls) {
  const inputs = new Map(controls.map(input => [input.dataset.tleSetting, input]));
  const apiFor = owner => owner === 'chatTools' ? options.chatTools : options.getModuleAPI?.(owner);
  function read(spec) {
    try {
      const value = options.hostWindow.localStorage.getItem(spec.storage);
      return value == null ? spec.fallback : value === 'true';
    } catch { return spec.fallback; }
  }
  function write(spec, value) {
    try { options.hostWindow.localStorage.setItem(spec.storage, String(value)); } catch {}
  }
  function refresh() {
    const states = new Map();
    for (const [key, input] of inputs) {
      const spec = features.get(key);
      if (spec.field && !states.has(spec.owner)) states.set(spec.owner, apiFor(spec.owner)?.getStatus?.());
      const value = states.get(spec.owner)?.[spec.field];
      input.checked = typeof value === 'boolean' ? value : read(spec);
      if (key === 'record-preview-enabled') input.disabled = typeof apiFor(spec.owner)?.setEnabled !== 'function';
    }
    return states.get('navigation');
  }
  function change(input) {
    const key = input.dataset.tleSetting;
    const spec = features.get(key);
    if (!spec || inputs.get(key) !== input) return null;
    const enabled = Boolean(input.checked);
    if (key === 'mask-hero-enabled' && enabled && !read(features.get('chat-tools-enabled'))) {
      input.checked = false;
      return '请先启用会话侠，再启用伪装侠。';
    }
    const api = spec.setter && apiFor(spec.owner);
    if (spec.setter && spec.owner !== 'chatTools' && typeof api?.[spec.setter] !== 'function') {
      input.checked = read(spec);
      return (spec.name || '导航') + '功能包尚未就绪，设置未更改。';
    }
    if (spec.owner !== 'navigation') write(spec, enabled);
    if (spec.setter) api?.[spec.setter]?.(enabled);
    if (key === 'chat-tools-enabled' && !enabled) {
      const mask = features.get('mask-hero-enabled');
      write(mask, false);
      inputs.get('mask-hero-enabled').checked = false;
      apiFor(mask.owner)?.setEnabled?.(false);
    }
    if (key === 'record-preview-enabled') {
      return enabled ? '记录预览已启用。' : '记录预览已关闭；原有记录与聊天文件均保留。';
    }
    return '聊天功能设置已保存。';
  }
  return { refresh, change };
}
