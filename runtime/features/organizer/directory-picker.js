// Desktop keeps the existing sidebar. Mobile materializes only the open result page.
export function createDirectoryPicker({ element, sidebar, title, createRow, signal }) {
  const doc = element.ownerDocument;
  const win = doc.defaultView;
  const media = win.matchMedia?.('(max-width: 700px)');
  const compact = () => media?.matches ?? win.innerWidth <= 700;
  const workspace = sidebar.closest('.tle-organizer-workspace');
  const trigger = doc.createElement('button');
  trigger.type = 'button';
  trigger.className = 'menu_button menu_button_icon tle-directory-trigger';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'tle-directory-popup');
  trigger.innerHTML = '<span class="tle-quick-filter-label"></span><small class="tle-quick-filter-count"></small><i class="fa-solid fa-chevron-down" aria-hidden="true"></i>';
  title.after(trigger);
  const popup = doc.createElement('div');
  popup.id = 'tle-directory-popup';
  popup.className = 'tle-directory-popup';
  popup.hidden = true;
  popup.innerHTML = `
    <div class="flex-container alignItemsCenter flexnowrap">
      <input type="search" class="text_pole flex1" autocomplete="off" spellcheck="false" enterkeyhint="search">
      <button type="button" class="menu_button menu_button_icon" aria-label="收起目录"><i class="fa-solid fa-chevron-up" aria-hidden="true"></i></button>
    </div>
    <div class="tle-quick-filter-bar" data-role="directory-results" role="group"></div>`;
  const input = popup.querySelector('input');
  const list = popup.querySelector('[data-role="directory-results"]');
  const more = doc.createElement('button');
  more.type = 'button';
  more.className = 'menu_button';
  more.textContent = '显示更多';
  let rows = [], results = [], rendered = 0, listeners;
  const batch = 40;

  function appendPage() {
    more.remove();
    const fragment = doc.createDocumentFragment();
    const end = Math.min(results.length, rendered + batch);
    while (rendered < end) fragment.append(createRow(results[rendered++]));
    if (rendered < results.length) fragment.append(more);
    list.append(fragment);
  }
  function filter(keepPosition = false) {
    const query = input.value.trim().toLocaleLowerCase();
    const top = keepPosition ? list.scrollTop : 0;
    const count = keepPosition ? rendered : 0;
    results = query ? rows.filter(row => row.search.includes(query)) : rows;
    rendered = 0;
    list.replaceChildren();
    if (results.length) {
      do { appendPage(); } while (rendered < count && rendered < results.length);
    } else {
      const empty = doc.createElement('small');
      empty.setAttribute('role', 'status');
      empty.textContent = '没有匹配项';
      list.append(empty);
    }
    list.scrollTop = top;
  }
  function position() {
    const bounds = workspace.getBoundingClientRect();
    const viewport = win.visualViewport;
    const available = Math.min(bounds.bottom, viewport ? viewport.offsetTop + viewport.height : win.innerHeight) - bounds.top;
    const top = Math.max(0, Math.min(trigger.getBoundingClientRect().bottom - bounds.top + 3, available - 148));
    popup.style.top = top + 'px';
    popup.style.maxHeight = Math.max(0, Math.min(344, available - top - 4)) + 'px';
  }
  function close() {
    if (popup.hidden) return;
    listeners.abort();
    popup.remove();
    popup.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    input.value = '';
    results = [];
    list.replaceChildren();
  }
  function open() {
    if (!compact() || trigger.disabled || signal.aborted) return;
    workspace.append(popup);
    popup.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    filter();
    position();
    listeners = new win.AbortController();
    const opts = { signal: listeners.signal };
    doc.addEventListener('pointerdown', e => {
      if (!popup.contains(e.target) && !trigger.contains(e.target)) close();
    }, { ...opts, capture: true });
    win.visualViewport?.addEventListener('resize', position, opts);
    win.visualViewport?.addEventListener('scroll', position, opts);
    win.addEventListener('resize', position, opts);
    input.focus({ preventScroll: true });
  }
  function layout() {
    close();
    const mobile = compact();
    trigger.hidden = !mobile;
    sidebar.hidden = mobile;
    sidebar.replaceChildren();
    if (!mobile) sidebar.append(...rows.map(createRow));
  }
  trigger.addEventListener('click', () => popup.hidden ? open() : close(), { signal });
  popup.querySelector('button').addEventListener('click', close, { signal });
  popup.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      trigger.focus();
    } else if (e.target === input && ['Enter', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const first = list.querySelector('button[data-action]');
      if (e.key === 'Enter' && input.value.trim()) first?.click();
      else first?.focus();
    }
  }, { signal });
  input.addEventListener('input', () => filter(), { signal });
  more.addEventListener('click', appendPage, { signal });
  list.addEventListener('scroll', () => {
    if (!popup.hidden && rendered < results.length && list.scrollHeight - list.scrollTop - list.clientHeight < 80) appendPage();
  }, { signal, passive: true });
  let lastChats = false, loading = false;
  const changeLayout = () => { layout(); if (compact()) update(rows, lastChats, loading); };
  if (media?.addEventListener) media.addEventListener('change', changeLayout, { signal });
  else if (!media) win.addEventListener('resize', () => {
    if (compact() !== sidebar.hidden) changeLayout();
  }, { signal });
  signal.addEventListener('abort', close, { once: true });
  function update(next, chats, busy) {
    lastChats = chats;
    loading = busy;
    rows = next;
    trigger.disabled = busy || !rows.length;
    if (!compact()) { layout(); return; }
    if (busy || !sidebar.hidden) layout();
    const names = new Set(), duplicates = new Set();
    if (chats) for (const row of rows) {
      if (names.has(row.label)) duplicates.add(row.label);
      names.add(row.label);
    }
    for (const row of rows) {
      const avatar = chats && row.id !== 'all' ? row.id : '';
      row.search = (row.label + ' ' + avatar).toLocaleLowerCase();
      if (avatar && duplicates.has(row.label)) row.detail = avatar;
    }
    const active = rows.find(row => row.selectedState) || rows[0];
    trigger.querySelector('span').textContent = active?.label || '请选择';
    trigger.querySelector('small').textContent = active?.meta || '';
    trigger.setAttribute('aria-label', title.textContent + '，' + [active?.label, active?.detail, active?.meta].filter(Boolean).join('，'));
    input.placeholder = chats ? '搜索角色名或卡片文件名' : '搜索分组';
    input.setAttribute('aria-label', input.placeholder);
    list.setAttribute('aria-label', title.textContent);
    if (!popup.hidden) { filter(true); position(); }
  }
  return { close, update };
}
