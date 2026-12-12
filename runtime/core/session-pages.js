export function createSessionPageRegistry(options = {}) {
  const pages = new Map();
  const listeners = new Set();
  const idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
  const ownerPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
  const onError = typeof options.onError === 'function' ? options.onError : () => {};
  let destroyed = false;

  function fail(message) {
    return new Error('[TLE Session Page Registry] ' + message);
  }

  function assertAlive() {
    if (destroyed) throw fail('Registry 已销毁。');
  }

  function assertSignal(signal) {
    if (!signal || typeof signal.aborted !== 'boolean' ||
        typeof signal.addEventListener !== 'function' ||
        typeof signal.removeEventListener !== 'function') {
      throw fail('模块页面必须绑定有效的生命周期 AbortSignal。');
    }
    if (signal.aborted) throw fail('模块生命周期已结束，不能注册页面。');
  }

  function comparePages(a, b) {
    return a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  }

  function snapshot(page) {
    return Object.freeze({
      id: page.id,
      label: page.label,
      order: page.order,
      visible: page.visible,
      ownerId: page.ownerId,
    });
  }

  function list() {
    return Object.freeze([...pages.values()].sort(comparePages).map(snapshot));
  }

  function report(error, details = {}) {
    try {
      onError(error instanceof Error ? error : new Error(String(error)), details);
    } catch {}
  }

  function emit(type, page) {
    const event = Object.freeze({
      type,
      page: snapshot(page),
      pages: list(),
    });
    for (const listener of [...listeners]) {
      if (!listener.active) continue;
      try {
        listener.handler(event);
      } catch (error) {
        report(error, { type: 'listener', ownerId: listener.ownerId, pageId: page.id });
      }
    }
  }

  function normalize(input, ownerId, legacy) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw fail('页面定义必须是对象。');
    }
    const id = String(input.id || '').trim();
    const label = String(input.label || '').trim();
    const order = input.order === undefined ? 100 : Number(input.order);
    const mount = input.mount === undefined ? null : input.mount;
    const onActivate = input.onActivate === undefined ? null : input.onActivate;
    const onDeactivate = input.onDeactivate === undefined ? null : input.onDeactivate;

    if (!idPattern.test(id)) throw fail('无效页面 ID：' + id);
    if (!label || label.length > 32) throw fail('页面标签必须为 1–32 个字符：' + id);
    if (!Number.isFinite(order)) throw fail('页面顺序必须是有限数字：' + id);
    if (!legacy && typeof mount !== 'function') throw fail('模块页面必须提供 mount(container)：' + id);
    if (mount !== null && typeof mount !== 'function') throw fail('页面 mount 必须是函数：' + id);
    if (onActivate !== null && typeof onActivate !== 'function') throw fail('页面 onActivate 必须是函数：' + id);
    if (onDeactivate !== null && typeof onDeactivate !== 'function') throw fail('页面 onDeactivate 必须是函数：' + id);

    return {
      id,
      label,
      order,
      visible: input.visible !== false,
      ownerId,
      legacy,
      mount,
      onActivate,
      onDeactivate,
    };
  }

  function registerInternal(input, ownerId, signal = null, legacy = false) {
    assertAlive();
    if (signal) assertSignal(signal);
    const page = normalize(input, ownerId, legacy);
    if (pages.has(page.id)) throw fail('页面 ID 已注册：' + page.id);
    pages.set(page.id, page);

    let active = true;
    const unregister = () => {
      if (!active) return false;
      active = false;
      signal?.removeEventListener('abort', unregister);
      if (pages.get(page.id) !== page) return false;
      pages.delete(page.id);
      emit('unregistered', page);
      return true;
    };
    page.unregister = unregister;
    signal?.addEventListener('abort', unregister, { once: true });
    emit('registered', page);
    return unregister;
  }

  function unregisterInternal(ownerId, id) {
    assertAlive();
    const normalizedId = String(id || '');
    const page = pages.get(normalizedId);
    if (!page) return false;
    if (page.ownerId !== ownerId) {
      throw fail('模块 ' + ownerId + ' 不能注销其他模块的页面：' + normalizedId);
    }
    const remove = page.unregister;
    if (typeof remove === 'function') return remove();
    pages.delete(normalizedId);
    emit('unregistered', page);
    return true;
  }

  function setVisibleInternal(ownerId, id, visible) {
    assertAlive();
    const normalizedId = String(id || '');
    const page = pages.get(normalizedId);
    if (!page) return false;
    if (page.ownerId !== ownerId) {
      throw fail('模块 ' + ownerId + ' 不能修改其他模块的页面：' + normalizedId);
    }
    const next = Boolean(visible);
    if (page.visible === next) return true;
    page.visible = next;
    emit('visibility', page);
    return true;
  }

  function subscribeInternal(handler, signal = null, ownerId = 'core') {
    assertAlive();
    if (typeof handler !== 'function') throw fail('页面订阅处理器必须是函数。');
    if (signal) assertSignal(signal);
    const listener = { handler, ownerId, active: true };
    listeners.add(listener);
    const unsubscribe = () => {
      if (!listener.active) return false;
      listener.active = false;
      listeners.delete(listener);
      signal?.removeEventListener('abort', unsubscribe);
      return true;
    };
    signal?.addEventListener('abort', unsubscribe, { once: true });
    return unsubscribe;
  }

  function createModuleView({ id, signal } = {}) {
    assertAlive();
    const ownerId = String(id || '').trim();
    if (!ownerPattern.test(ownerId)) throw fail('无效模块 ID：' + ownerId);
    assertSignal(signal);
    return Object.freeze({
      register(definition) {
        return registerInternal(definition, ownerId, signal, false);
      },
      unregister(pageId) {
        return unregisterInternal(ownerId, pageId);
      },
      setVisible(pageId, visible) {
        return setVisibleInternal(ownerId, pageId, visible);
      },
      get(pageId) {
        const page = pages.get(String(pageId || ''));
        return page ? snapshot(page) : null;
      },
      list,
      subscribe(handler) {
        return subscribeInternal(handler, signal, ownerId);
      },
    });
  }

  function mountUI(panel, uiOptions = {}) {
    assertAlive();
    if (!panel || typeof panel.querySelector !== 'function') throw fail('会话侠面板无效。');
    const nav = panel.querySelector('.tle-chat-tools-tabs');
    const doc = panel.ownerDocument;
    if (!nav || !doc?.createElement) throw fail('会话侠页面导航容器不存在。');
    const dynamicSections = new Map();
    let uiDestroyed = false;
    let activePage = null;

    function removeDynamic(id, record) {
      try { record.cleanup?.(); } catch (error) { report(error, { type: 'page-cleanup', pageId: id }); }
      record.section.remove();
      dynamicSections.delete(id);
    }

    function setActive(pageId) {
      const id = String(pageId || '');
      const page = id ? pages.get(id) : null;
      if (id && (!page || !page.visible)) return false;
      if (activePage?.id !== (page?.id || null)) {
        const previous = activePage;
        activePage = page;
        try { previous?.onDeactivate?.(); }
        catch (error) { report(error, { type: 'page-deactivate', pageId: previous?.id || '' }); }
        try { activePage?.onActivate?.(); }
        catch (error) { report(error, { type: 'page-activate', pageId: activePage?.id || '' }); }
      }
      nav.querySelectorAll('[data-chat-tools-tab]').forEach(button => {
        const active = button.dataset.chatToolsTab === id;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      panel.querySelectorAll('[data-chat-tools-page]').forEach(section => {
        section.hidden = section.dataset.chatToolsPage !== id;
      });
      if (id) panel.dataset.page = id;
      else delete panel.dataset.page;
      return true;
    }

    function render() {
      if (uiDestroyed) return;
      const ordered = [...pages.values()].sort(comparePages);
      const ids = new Set(ordered.map(page => page.id));

      for (const [id, record] of [...dynamicSections]) {
        if (!ids.has(id)) removeDynamic(id, record);
      }

      const oldButtons = new Map(
        [...nav.querySelectorAll('[data-chat-tools-tab]')].map(button => [button.dataset.chatToolsTab, button])
      );
      const buttons = [];
      for (const page of ordered) {
        let button = oldButtons.get(page.id);
        if (!button) button = doc.createElement('button');
        button.type = 'button';
        button.className = 'menu_button tle-chat-tools-tab';
        button.dataset.chatToolsTab = page.id;
        button.textContent = page.label;
        button.hidden = !page.visible;
        buttons.push(button);

        let section = [...panel.querySelectorAll('[data-chat-tools-page]')]
          .find(item => item.dataset.chatToolsPage === page.id);
        if (!section) {
          section = doc.createElement('section');
          section.className = 'tle-chat-tools-page';
          section.dataset.chatToolsPage = page.id;
          section.hidden = true;
          panel.appendChild(section);
          if (!page.legacy) {
            const record = { section, cleanup: null, page };
            dynamicSections.set(page.id, record);
            try {
              const cleanup = page.mount(section);
              if (cleanup !== undefined && typeof cleanup !== 'function') {
                throw fail('页面 mount 必须返回清理函数或 undefined：' + page.id);
              }
              record.cleanup = cleanup || null;
            } catch (error) {
              section.dataset.tlePageMountError = '';
              section.textContent = '此页面暂时无法加载。';
              report(error, { type: 'page-mount', pageId: page.id, ownerId: page.ownerId });
            }
          } else {
            report(fail('Core 内置页面缺少对应容器：' + page.id), { type: 'legacy-page-missing', pageId: page.id });
          }
        }
      }
      nav.replaceChildren(...buttons);

      const requestedId = String(uiOptions.getActivePage?.() || '');
      const requestedPage = pages.get(requestedId);
      if (!requestedPage || !requestedPage.visible) {
        const fallback = ordered.find(page => page.visible)?.id || '';
        if (fallback) uiOptions.onFallback?.(fallback);
      }
      let currentId = String(uiOptions.getActivePage?.() || '');
      const currentPage = pages.get(currentId);
      if (!currentPage || !currentPage.visible) {
        currentId = ordered.find(page => page.visible)?.id || '';
        if (currentId) uiOptions.onFallback?.(currentId);
      }
      setActive(currentId);

      for (const [id, record] of [...dynamicSections]) {
        if (!ids.has(id)) removeDynamic(id, record);
      }
    }

    const onTabClick = event => {
      const button = event.target?.closest?.('[data-chat-tools-tab]');
      if (!button || !nav.contains(button)) return;
      const id = String(button.dataset.chatToolsTab || '');
      if (!setActive(id)) return;
      event.preventDefault();
      event.stopPropagation();
      try { uiOptions.onSelect?.(id); }
      catch (error) { report(error, { type: 'page-select', pageId: id }); }
    };
    nav.addEventListener('click', onTabClick);
    const unsubscribe = subscribeInternal(render);
    render();
    return Object.freeze({
      render,
      setActive,
      destroy() {
        if (uiDestroyed) return false;
        setActive('');
        uiDestroyed = true;
        nav.removeEventListener('click', onTabClick);
        unsubscribe();
        for (const [id, record] of [...dynamicSections]) removeDynamic(id, record);
        nav.replaceChildren();
        return true;
      },
    });
  }

  const service = Object.freeze({ createModuleView });

  const core = Object.freeze({
    register(definition) {
      return registerInternal(definition, 'core', null, true);
    },
    unregister(id) {
      return unregisterInternal('core', id);
    },
    setVisible(id, visible) {
      return setVisibleInternal('core', id, visible);
    },
    get(id) {
      return pages.get(String(id || '')) || null;
    },
    list,
    subscribe(handler) {
      return subscribeInternal(handler, null, 'core');
    },
    mountUI,
    destroy() {
      if (destroyed) return false;
      for (const page of [...pages.values()]) page.unregister?.();
      destroyed = true;
      for (const listener of listeners) listener.active = false;
      listeners.clear();
      pages.clear();
      return true;
    },
    get destroyed() { return destroyed; },
  });

  return Object.freeze({ service, core });
}
