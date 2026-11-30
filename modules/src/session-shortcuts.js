// TLE Session Shortcuts module — native jump targets for the existing Session Hero ellipsis.
export default function createSessionShortcutsModule(context) {
  if (context.apiVersion !== 2) throw new Error('Session Shortcuts requires Core API v2.');

  const HOST_WIN = context.host?.window;
  const HOST_DOC = context.host?.document;
  const signal = context.signal;
  const nativeNavigation = context.services.get('native-navigation');
  if (!HOST_WIN || !HOST_DOC || !signal || signal.aborted
    || !nativeNavigation?.openExtensionsPanel || !nativeNavigation?.openCharacterWorldBook) {
    throw new Error('Session Shortcuts is missing a required Core service.');
  }

  let destroyed = false;
  let activeNavigation = null;

  function assertActive() {
    if (destroyed || signal.aborted) throw new Error('快捷入口模块已停止。');
  }

  function isVisible(element) {
    if (!element?.isConnected) return false;
    for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
      if (node.hidden) return false;
      let style = null;
      try { style = HOST_WIN.getComputedStyle(node); } catch {}
      if (style && (style.display === 'none' || style.visibility === 'hidden'
        || style.contentVisibility === 'hidden')) return false;
    }
    return true;
  }

  function waitFor(predicate, timeoutMs, failureMessage) {
    return new Promise((resolve, reject) => {
      let settled = false;
      let observer = null;
      let timer = 0;

      const cleanup = () => {
        if (observer) observer.disconnect();
        if (timer) HOST_WIN.clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
      };
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error);
        else resolve(value);
      };
      const onAbort = () => finish(new Error('快捷入口跳转已取消。'));
      const check = () => {
        if (signal.aborted || destroyed) return onAbort();
        let value = null;
        try { value = predicate(); } catch {}
        if (value) finish(null, value);
      };

      try {
        observer = new HOST_WIN.MutationObserver(check);
        observer.observe(HOST_DOC.documentElement || HOST_DOC.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['class', 'style', 'hidden', 'aria-expanded'],
        });
      } catch {}
      timer = HOST_WIN.setTimeout(() => finish(new Error(failureMessage)), timeoutMs);
      signal.addEventListener('abort', onAbort, { once: true });
      check();
    });
  }

  function waitForScriptListToSettle(root) {
    return new Promise(resolve => {
      let quietTimer = 0;
      let maxTimer = 0;
      let observer = null;
      let settled = false;

      const cleanup = () => {
        if (observer) observer.disconnect();
        if (quietTimer) HOST_WIN.clearTimeout(quietTimer);
        if (maxTimer) HOST_WIN.clearTimeout(maxTimer);
        signal.removeEventListener('abort', finish);
      };
      const finish = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(!signal.aborted && !destroyed);
      };
      const scheduleQuiet = delay => {
        if (quietTimer) HOST_WIN.clearTimeout(quietTimer);
        quietTimer = HOST_WIN.setTimeout(finish, delay);
      };

      try {
        observer = new HOST_WIN.MutationObserver(() => scheduleQuiet(320));
        observer.observe(root, {
          childList: true,
          subtree: true,
          attributes: true,
          characterData: true,
          attributeFilter: ['class', 'style', 'hidden'],
        });
      } catch {}
      // Give the native Vue script stores time to hydrate before accepting a quiet DOM.
      scheduleQuiet(520);
      maxTimer = HOST_WIN.setTimeout(finish, 2600);
      signal.addEventListener('abort', finish, { once: true });
    });
  }

  function findScriptTab(helper) {
    const themed = helper?.querySelector('.TH-custom-tailwind');
    if (!themed) return null;

    for (const candidate of themed.querySelectorAll('div')) {
      const tabs = [...candidate.children];
      if (tabs.length < 2) continue;
      const labels = tabs.map(tab => tab.querySelector('span')?.textContent?.trim() || '');
      const hasRender = labels.some(label => label === '渲染' || /^render$/i.test(label));
      const scriptIndex = labels.findIndex(label => label === '脚本' || /^scripts?$/i.test(label));
      if (hasRender && scriptIndex >= 0) return tabs[scriptIndex];
    }
    return null;
  }

  async function openTavernHelper() {
    assertActive();
    if (!nativeNavigation.openExtensionsPanel()) {
      throw new Error('当前酒馆未找到原生「扩展」面板。');
    }

    const helper = await waitFor(() => {
      const root = HOST_DOC.querySelector('#tavern_helper');
      if (!root) return null;
      const drawerContent = root.closest('.drawer-content');
      if (drawerContent && !drawerContent.classList.contains('openDrawer')) return null;
      return root;
    }, 5000, '未检测到酒馆助手。请确认已安装并启用酒馆助手扩展。');

    assertActive();
    const outerDrawer = helper.querySelector(':scope > .inline-drawer') || helper.querySelector('.inline-drawer');
    const outerHeader = outerDrawer?.querySelector(':scope > .inline-drawer-toggle')
      || outerDrawer?.querySelector('.inline-drawer-toggle');
    const outerContent = outerDrawer?.querySelector(':scope > .inline-drawer-content')
      || outerDrawer?.querySelector('.inline-drawer-content');
    if (!outerHeader || !outerContent) {
      throw new Error('找到了酒馆助手，但没有识别到它的原生折叠区域。');
    }

    if (!isVisible(outerContent)) outerHeader.click();
    await waitFor(() => isVisible(outerContent) ? outerContent : null,
      3000, '酒馆助手折叠区域未能展开。');

    assertActive();
    const scriptTab = await waitFor(() => findScriptTab(helper),
      3000, '未找到酒馆助手原生「脚本」标签。');
    scriptTab.click();

    const containers = await waitFor(() => {
      const visible = [...helper.querySelectorAll('[data-container-type]')].filter(isVisible);
      const hasLoadedContent = visible.some(container =>
        container.querySelector('[data-type="script"]')
        || container.querySelector('[data-type="folder"]')
        || /暂无脚本|no scripts/i.test(container.textContent || ''));
      return visible.length >= 2 && hasLoadedContent ? visible : null;
    }, 5000, '酒馆助手脚本列表未能完成加载。');

    await waitForScriptListToSettle(helper);
    assertActive();

    const visibleScripts = [...helper.querySelectorAll('[data-type="script"]')].filter(isVisible);
    const visibleFolders = [...helper.querySelectorAll('[data-type="folder"]')].filter(isVisible);
    const target = visibleScripts.at(-1) || visibleFolders.at(-1) || containers.at(-1);
    if (target?.scrollIntoView) {
      target.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'auto' });
    }

    return Object.freeze({
      target: 'tavern-helper',
      visibleScripts: visibleScripts.length,
      scrolled: Boolean(target?.scrollIntoView),
    });
  }

  async function open(target) {
    assertActive();
    const destination = String(target || '');
    if (destination !== 'tavern-helper' && destination !== 'character-worldbook') {
      throw new Error('未知的快捷入口目标。');
    }
    if (activeNavigation) return activeNavigation;

    const request = (async () => {
      assertActive();
      if (destination === 'character-worldbook') {
        if (!nativeNavigation.openCharacterWorldBook()) {
          throw new Error('当前没有可用的单人角色聊天，无法跳转角色绑定世界书。');
        }
        return Object.freeze({ target: destination });
      }
      return await openTavernHelper();
    })();

    activeNavigation = request;
    try {
      return await request;
    } finally {
      if (activeNavigation === request) activeNavigation = null;
    }
  }

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    return true;
  }

  return Object.freeze({
    version: '1.0.0',
    open,
    destroy,
    getStatus() {
      return Object.freeze({
        destroyed,
        navigating: Boolean(activeNavigation),
      });
    },
  });
}
