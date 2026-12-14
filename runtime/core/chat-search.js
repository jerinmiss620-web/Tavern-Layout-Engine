// Issue #222. Search-only adaptation of Codex long-chat/history-text.js and
// history-view.js. No chat DOM scanning, renderer ownership or global index.
export function createSearchProcessor() {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', copy: '©' };
  const cache = new Map();
  let bytes = 0;
  function plain(raw, stripDetails = false) {
    let source = String(raw ?? '').replace(/(^|\n)[ \t]*(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)(?:\n[ \t]*\2[ \t]*(?=\n|$)|$)/g,
      (_, before, fence, language, body) => /^(?:js|javascript|ts|typescript|css|scss|sass|less)\b/i.test(language.trim()) ? before : before + body);
    const parts = [], excluded = new Set(['script','style','head','iframe','object','svg','canvas']);
    const blocks = new Set(['br','hr','p','div','section','article','header','footer','main','aside','nav','li','ul','ol','h1','h2','h3','h4','h5','h6','tr','table','pre','blockquote','details','summary']);
    const tags = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\/?([a-z][\w:-]*)\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
    let at = 0, match;
    while ((match = tags.exec(source))) {
      parts.push(source.slice(at, match.index));
      const tag = match[1]?.toLowerCase();
      if (stripDetails && tag === 'details' && !match[0].startsWith('</') && !/\/\s*>$/.test(match[0])) {
        const detailTags = /<\/?details\b[^>]*>/gi;
        detailTags.lastIndex = tags.lastIndex;
        let depth = 1, nested;
        while ((nested = detailTags.exec(source))) {
          if (nested[0].startsWith('</')) depth--;
          else if (!/\/\s*>$/.test(nested[0])) depth++;
          if (depth === 0) break;
        }
        if (depth === 0) {
          parts.push('\n');
          tags.lastIndex = detailTags.lastIndex;
          at = tags.lastIndex;
          continue;
        }
      }
      if (tag && excluded.has(tag) && !match[0].startsWith('</') && !match[0].endsWith('/>')) {
        const close = new RegExp('</' + tag + '\\s*>', 'gi'); close.lastIndex = tags.lastIndex;
        tags.lastIndex = close.exec(source) ? close.lastIndex : source.length;
      }
      if (blocks.has(tag)) parts.push('\n');
      else if (tag === 'td' || tag === 'th') parts.push('\t');
      at = tags.lastIndex;
    }
    parts.push(source.slice(at));
    return parts.join('').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, value) => {
      if (value[0] !== '#') return entities[value.toLowerCase()] ?? whole;
      const n = value[1].toLowerCase() === 'x' ? parseInt(value.slice(2), 16) : Number(value.slice(1));
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '�';
    }).replace(/!\[([^\]]*)\]\([^\n)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^\n)]*\)/g, '$1')
      .replace(/^[ \t]*#{1,6}[ \t]+/gm, '').replace(/\*\*([^*\n]+)\*\*|__([^_\n]+)__/g, '$1$2')
      .replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function pattern(query) { return new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'); }
  return ({ kind, entries = [], query = '' }) => {
    if (kind === 'clear-page-cache') {
      for (const [key, record] of cache) {
        if (!String(key).startsWith('page:')) continue;
        bytes -= record.bytes;
        cache.delete(key);
      }
      return [];
    }
    return entries.flatMap(({ id, raw, name }) => {
      const pageMode = kind === 'page' || kind === 'page-full';
      const cacheKey = (pageMode ? 'page:' : 'search:') + String(id);
      let record = cache.get(cacheKey);
      if (record && record.raw === raw) {
        cache.delete(cacheKey);
        cache.set(cacheKey, record);
      } else {
        if (record) { bytes -= record.bytes; cache.delete(cacheKey); }
        const text = plain(raw, pageMode);
        record = { raw, text, bytes: (raw.length + text.length) * 2 };
        if (record.bytes <= 8_000_000) {
          while (bytes + record.bytes > 8_000_000 && cache.size) {
            const first = cache.keys().next().value;
            bytes -= cache.get(first).bytes;
            cache.delete(first);
          }
          cache.set(cacheKey, record);
          bytes += record.bytes;
        }
      }
      if (kind === 'full' || kind === 'page-full') return [{ id, text: record.text }];
      if (kind === 'page') {
        let end = Math.min(record.text.length, 240);
        if (end < record.text.length && /[\uD800-\uDBFF]/.test(record.text[end - 1])) end++;
        return [{ id, name, excerpt: record.text.slice(0, end) + (end < record.text.length ? '…' : ''), truncated: end < record.text.length }];
      }
      const match = query && pattern(query).exec(record.text);
      if (!match) return [];
      let start = Math.max(0, match.index - 60);
      if (start && /[\uDC00-\uDFFF]/.test(record.text[start])) start--;
      const budget = Math.max(200, match.index - start + query.length);
      let end = Math.min(record.text.length, start + budget);
      if (end < record.text.length && /[\uDC00-\uDFFF]/.test(record.text[end])) end++;
      return [{ id, name, excerpt: (start ? '…' : '') + record.text.slice(start, end) + (end < record.text.length ? '…' : ''), truncated: start > 0 || end < record.text.length }];
    });
  };
}
function pattern(query) { return new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'); }
export function appendHighlighted(doc, target, value, query) {
  const text = String(value ?? '');
  const fragment = doc.createDocumentFragment();
  let at = 0;
  if (query) for (const match of text.matchAll(pattern(query))) {
    fragment.append(doc.createTextNode(text.slice(at, match.index)));
    const mark = doc.createElement('mark'); mark.textContent = match[0]; fragment.append(mark);
    at = match.index + match[0].length;
  }
  fragment.append(doc.createTextNode(text.slice(at)));
  target.append(fragment);
}

// A Blob worker is optional: a blocked worker or failed request falls back
// to the same pure processor, yielding between small serial batches.
// Keep one Worker and its bounded cache for the open search session; dispose it only when that session closes.
function createClient(win, signal) {
  let worker = null, processor = null, pending = null, serial = 0, objectUrl = null;
  const stopWorker = () => {
    try { worker?.terminate(); } catch {}
    worker = null;
    if (objectUrl) {
      try { win.URL.revokeObjectURL(objectUrl); } catch {}
      objectUrl = null;
    }
  };
  try {
    const js = 'const process = (' + createSearchProcessor.toString() + ')(); self.onmessage = e => { try { self.postMessage({ id:e.data.id, rows:process(e.data.payload) }); } catch (error) { self.postMessage({ id:e.data.id, error:String(error.message || error) }); } };';
    objectUrl = win.URL.createObjectURL(new win.Blob([js], { type: 'text/javascript' }));
    worker = new win.Worker(objectUrl);
  } catch { stopWorker(); }
  const runFallback = payload => new Promise((resolve, reject) => {
    win.setTimeout(() => {
      if (signal.aborted) { reject(new Error('搜索已关闭')); return; }
      try { processor ??= createSearchProcessor(); resolve(processor(payload)); } catch (error) { reject(error); }
    }, 0);
  });
  function failWorker() {
    const job = pending; pending = null; stopWorker();
    if (!job) return;
    win.clearTimeout(job.timer);
    runFallback(job.payload).then(job.resolve, job.reject);
  }
  if (worker) {
    worker.onmessage = ({ data }) => {
      if (!pending || data.id !== pending.id) return;
      if (data.error) { failWorker(); return; }
      const job = pending; pending = null; win.clearTimeout(job.timer); job.resolve(data.rows);
    };
    worker.onerror = event => { event.preventDefault?.(); failWorker(); };
  }
  signal.addEventListener('abort', () => {
    const job = pending; pending = null; stopWorker(); processor = null;
    if (job) { win.clearTimeout(job.timer); job.reject(new Error('搜索已关闭')); }
  }, { once: true });
  // Serialize concurrent preview and search requests so there is at most one
  // structured-clone batch in flight.
  let tail = Promise.resolve();
  return payload => {
    const task = tail.then(() => {
      if (signal.aborted) throw new Error('搜索已关闭');
      if (!worker) return runFallback(payload);
      return new Promise((resolve, reject) => {
        const id = ++serial;
        pending = { id, payload, resolve, reject, timer: win.setTimeout(failWorker, 5000) };
        try { worker.postMessage({ id, payload }); } catch { failWorker(); }
      });
    });
    tail = task.catch(() => {});
    return task;
  };
}

const PAGE_SIZE = 30;
const messageText = m => String(m?.mes ?? m?.message ?? '');
export function sameSearchMessage(a, b) {
  return !!a && !!b && messageText(a) === messageText(b)
    && String(a.name ?? '') === String(b.name ?? '')
    && String(a.name2 ?? '') === String(b.name2 ?? '')
    && String(a.gen_id ?? '') === String(b.gen_id ?? '')
    && String(a.send_date ?? '') === String(b.send_date ?? '')
    && String(a.sendDate ?? '') === String(b.sendDate ?? '')
    && a.is_user === b.is_user
    && a.is_system === b.is_system;
}
export function sameSearchMessageAt(currentChat, expectedChat, id) {
  if (!Array.isArray(currentChat) || !Array.isArray(expectedChat)
    || currentChat.length !== expectedChat.length
    || !Number.isSafeInteger(id) || id < 0 || id >= expectedChat.length) return false;
  for (let index = Math.max(0, id - 1); index <= Math.min(expectedChat.length - 1, id + 1); index++) {
    if (!sameSearchMessage(currentChat[index], expectedChat[index])) return false;
  }
  return true;
}

export function openCurrentChatSearch({ hostWindow: win, hostDocument: doc, hostAdapter, chatContextService, quickUIService, expectedChatKey, onClose }) {
  const initial = hostAdapter.getChatIdentity?.() || hostAdapter.getChatSnapshot();
  if (!initial || initial.chatKey !== expectedChatKey) throw new Error('当前聊天已切换或没有完整消息数据。');
  const lifetime = new win.AbortController();
  const quick = quickUIService.createModuleView({ id: 'core.chat-search', signal: lifetime.signal });
  const context = chatContextService.createModuleView({ id: 'core.chat-search', signal: lifetime.signal });
  let popup;
  try { popup = quick.makePanel('聊天搜索', null, 'chat-search'); }
  catch (error) { lifetime.abort(); throw error; }
  const signal = popup.abort.signal, opts = { signal };
  let snapshot = null, revision = 0, timer = 0, hits = [], page = 0, needle = '', composing = false, jumping = false;
  let activeTab = 'search', previewSnapshot = null, previewRevision = 0, previewPage = 0;
  let searchRunning = false, searchInterrupted = false;
  let run = null, jobController = null;
  function getRunner() {
    if (!run) {
      jobController = new win.AbortController();
      run = createClient(win, jobController.signal);
    }
    return run;
  }
  function cancelJob() { jobController?.abort(); jobController = null; run = null; }
  function clearPageCache() {
    if (!run || signal.aborted) return;
    try { void run({ kind:'clear-page-cache', entries:[] }).catch(() => {}); } catch {}
  }
  signal.addEventListener('abort', () => {
    revision++; previewRevision++; win.clearTimeout(timer); cancelJob(); hits = []; snapshot = null; previewSnapshot = null; lifetime.abort(); onClose?.();
  }, { once: true });
  const close = () => { if (!signal.aborted) quick.closePanel(false); };
  const el = (tag, cls = '', value = '') => { const n = doc.createElement(tag); n.className = cls; n.textContent = value; return n; };
  const btn = (label, click, parent) => { const n = el('button', 'menu_button', label); n.type = 'button'; n.addEventListener('click', click, opts); parent.append(n); return n; };
  // Existing Quick UI owns the modal, its scrim, close button and escape
  // lifecycle. Only content layout is added, using inherited theme tokens.
  const style = el('style');
  style.textContent = '#tle-quick-picker[data-tle-quick-panel="chat-search"] > .tle-quick-picker-surface{width:min(680px,calc(100vw - 32px));height:min(700px,80dvh);min-height:0;overflow:hidden}#tle-quick-picker[data-tle-quick-panel="chat-search"] form,#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-actions{display:flex;gap:5px;align-items:center;min-width:0;flex:0 0 auto}#tle-quick-picker[data-tle-quick-panel="chat-search"] input{flex:1 1 auto;min-width:0;width:100%}#tle-quick-picker[data-tle-quick-panel="chat-search"] article{padding:8px 0;border-bottom:1px solid var(--SmartThemeBorderColor);min-width:0}#tle-quick-picker[data-tle-quick-panel="chat-search"] article header{display:flex;align-items:center;justify-content:space-between;gap:5px}#tle-quick-picker[data-tle-quick-panel="chat-search"] article strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#tle-quick-picker[data-tle-quick-panel="chat-search"] article p{white-space:pre-wrap;overflow-wrap:anywhere;margin:5px 0;user-select:text}#tle-quick-picker[data-tle-quick-panel="chat-search"] mark{color:var(--SmartThemeBodyColor);background:color-mix(in srgb,var(--SmartThemeQuoteColor) 30%,transparent);font-weight:700}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-page{justify-content:center} @media(max-width:700px){#tle-quick-picker[data-tle-quick-panel="chat-search"] > .tle-quick-picker-surface{width:calc(100vw - 16px);max-width:100%;height:calc(100dvh - 16px);max-height:calc(100dvh - 16px);translate:none}}';
  style.textContent += '#tle-quick-picker[data-tle-quick-panel="chat-search"] input{margin-inline:2px}';
  style.textContent += '#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-tabs{display:flex;flex:0 0 auto;gap:6px;min-width:0}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-tab[aria-selected="true"]{color:var(--SmartThemeQuoteColor,var(--SmartThemeBodyColor,inherit))}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-panel{display:flex;flex:1 1 auto;flex-direction:column;gap:5px;min-height:0;overflow:hidden}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-panel[hidden]{display:none!important}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-results,#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-preview-results{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-preview-toolbar{display:flex;flex:0 0 auto;align-items:center;gap:5px;min-width:0}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-preview-toolbar select{flex:1 1 auto;min-width:0}';
  style.textContent += '#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-quick-heading{justify-content:flex-start;gap:8px}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-quick-title{white-space:nowrap;flex:0 0 auto}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-quick-close{margin-inline-start:auto}';
  popup.body.append(style);
  const form = el('form'), input = el('input', 'text_pole tle-search-field');
  input.type = 'search'; input.inputMode = 'search'; input.enterKeyHint = 'search'; input.maxLength = 500;
  input.placeholder = '搜索当前聊天内容'; input.setAttribute('aria-label', input.placeholder); input.autocomplete = 'off';
  form.append(input);

  const status = el('small', '', '输入关键词搜索当前聊天'); status.setAttribute('role', 'status');
  const results = el('div', 'scrollableInner tle-chat-search-results'); results.dataset.tleChatSearchResults = '';
  const pager = el('div', 'tle-chat-search-actions tle-chat-search-page');
  const tabs = el('div', 'tle-chat-search-tabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', '聊天工具');
  const searchTab = btn('搜索', () => switchTab('search'), tabs); searchTab.classList.add('tle-chat-search-tab'); searchTab.setAttribute('role', 'tab'); searchTab.setAttribute('aria-selected', 'true'); searchTab.setAttribute('aria-controls', 'tle-chat-search-panel-search');
  const previewTab = btn('楼层预览', () => switchTab('preview'), tabs); previewTab.classList.add('tle-chat-search-tab'); previewTab.setAttribute('role', 'tab'); previewTab.setAttribute('aria-selected', 'false'); previewTab.setAttribute('aria-controls', 'tle-chat-search-panel-preview');
  const searchPanel = el('section', 'tle-chat-search-panel'); searchPanel.id = 'tle-chat-search-panel-search'; searchPanel.append(form, status, results, pager);
  const previewPanel = el('section', 'tle-chat-search-panel'); previewPanel.id = 'tle-chat-search-panel-preview'; previewPanel.hidden = true;
  const previewTitle = el('strong', '', '全楼层消息预览（脱水版）');
  const previewDescription = el('small', '', '按楼层分段读取纯文字；完整 details 小剧场、脚本及媒体不加载。');
  const previewToolbar = el('div', 'tle-chat-preview-toolbar');
  const previewRange = el('select', 'text_pole'); previewRange.setAttribute('aria-label', '选择楼层区间'); previewRange.disabled = true;
  const previewPrevious = btn('上一批', () => { if (previewPage > 0) { previewPage--; void loadPreviewPage(); } }, previewToolbar); previewPrevious.disabled = true;
  const previewNext = btn('下一批', () => { previewPage++; void loadPreviewPage(); }, previewToolbar); previewNext.disabled = true;
  const previewReload = btn('重新读取', () => { previewSnapshot = null; void loadPreviewPage({ refresh:true }); }, previewToolbar);
  previewRange.addEventListener('change', () => { const value = Number(previewRange.value); if (Number.isInteger(value) && value >= 0) { previewPage = value; void loadPreviewPage(); } }, opts);
  previewToolbar.insertBefore(previewRange, previewPrevious);
  const previewStatus = el('small', '', '点击「楼层预览」后才会读取聊天内容。'); previewStatus.setAttribute('role', 'status');
  const previewResults = el('div', 'scrollableInner tle-chat-preview-results'); previewResults.dataset.tleChatPreviewResults = '';
  previewPanel.append(previewTitle, previewDescription, previewToolbar, previewStatus, previewResults);
  popup.headingActions.append(tabs);
  popup.headingActions.hidden = false;
  popup.body.append(searchPanel, previewPanel);
  const entryFrom = (source, id) => ({ id, raw: messageText(source.chat[id]), name: String(source.chat[id]?.name || (source.chat[id]?.is_user ? '用户' : '角色')) });
  const entry = id => entryFrom(snapshot, id);
  const valid = token => !signal.aborted && activeTab === 'search' && token === revision;
  const validPreview = token => !signal.aborted && activeTab === 'preview' && token === previewRevision;
  const pause = () => new Promise(resolve => win.setTimeout(resolve, 0));
  function clearResults(message) {
    revision++; win.clearTimeout(timer); timer = 0; hits = []; searchRunning = false; snapshot = null; results.replaceChildren(); pager.replaceChildren(); status.textContent = message;
  }
  function checkCurrent(id, source = snapshot) {
    const now = hostAdapter.getChatSnapshot();
    if (!source || !now || now.chatKey !== expectedChatKey || !sameSearchMessageAt(now.chat, source.chat, id)) throw new Error('聊天内容已变化，请重新搜索。');
    return now;
  }
  function updateTabs() {
    const searching = activeTab === 'search';
    searchTab.setAttribute('aria-selected', String(searching)); previewTab.setAttribute('aria-selected', String(!searching));
    searchTab.tabIndex = searching ? 0 : -1; previewTab.tabIndex = searching ? -1 : 0;
    searchPanel.hidden = !searching; previewPanel.hidden = searching;
  }
  function previewRanges(total) {
    if (total <= 0) return [];
    const ranges = [{ start:0, end:Math.min(30, total - 1) }];
    for (let start = 31; start < total; start += 30) ranges.push({ start, end:Math.min(start + 29, total - 1) });
    return ranges;
  }
  function updatePreviewRanges(ranges) {
    previewRange.replaceChildren();
    ranges.forEach((range, index) => { const option = el('option', '', range.start + '–' + range.end + ' 楼'); option.value = String(index); previewRange.append(option); });
    previewRange.disabled = ranges.length <= 1;
    if (ranges.length) previewRange.value = String(previewPage);
  }
  function render() {
    if (signal.aborted || activeTab !== 'search') return;
    const token = revision;
    results.replaceChildren(); pager.replaceChildren(); results.scrollTop = 0;
    const count = Math.ceil(hits.length / PAGE_SIZE);
    page = Math.max(0, Math.min(page, count - 1));
    status.textContent = hits.length ? '匹配 ' + hits.length + ' 楼 · 共 ' + snapshot.chat.length + ' 楼' : '未找到匹配内容';
    for (const hit of hits.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)) {
      const row = el('article'); row.dataset.messageId = String(hit.id);
      const head = el('header'), title = el('strong', '', '#' + hit.id + ' · ' + hit.name), actions = el('div', 'tle-chat-search-actions');
      const content = el('p');
      const preview = () => { content.replaceChildren(); appendHighlighted(doc, content, hit.excerpt, needle); };
      preview();
      let expanded = false, expandRevision = 0;
      const expand = btn('展开', async () => {
        expanded = !expanded; const serial = ++expandRevision;
        expand.textContent = expanded ? '收起' : '展开'; expand.setAttribute('aria-expanded', String(expanded));
        if (!expanded) { preview(); return; }
        content.textContent = '正在展开…';
        try {
          checkCurrent(hit.id);
          const [full] = await getRunner()({ kind:'full', entries:[entry(hit.id)] });
          if (!valid(token) || !row.isConnected || serial !== expandRevision) return;
          content.replaceChildren();
          for (let at = 0; at < full.text.length && valid(token) && row.isConnected && serial === expandRevision;) {
            let end = Math.min(full.text.length, at + 8192);
            if (end < full.text.length && /[\uDC00-\uDFFF]/.test(full.text[end])) end++;
            if (needle && end < full.text.length) {
              const from = Math.max(at, end - needle.length * 2);
              for (const m of full.text.slice(from, end + needle.length * 2).matchAll(pattern(needle))) {
                const start = from + m.index;
                if (start < end && start + m[0].length > end) { end = start + m[0].length; break; }
              }
            }
            appendHighlighted(doc, content, full.text.slice(at, end), needle); at = end;
            if (at < full.text.length) await pause();
          }
        } catch (error) { if (valid(token) && row.isConnected && serial === expandRevision) content.textContent = error.message; }
      }, actions);
      expand.hidden = !hit.truncated; expand.setAttribute('aria-expanded', 'false');
      const go = btn('跳转', async () => {
        if (jumping || !valid(token)) return;
        jumping = true; go.disabled = true; input.disabled = true;
        const jumpController = new win.AbortController();
        const abortJump = () => jumpController.abort();
        signal.addEventListener('abort', abortJump, { once: true });
        try {
          checkCurrent(hit.id);
          status.textContent = '正在定位第 ' + hit.id + ' 楼…';
          // Same native /chat-jump path as session.floor; do not implement a
          // second scroll or virtualized message mounting routine.
          const reply = await hostAdapter.executeSlashCommand('/chat-jump ' + hit.id, expectedChatKey, { signal: jumpController.signal });
          if (signal.aborted || !valid(token)) return;
          if (reply?.isError || reply?.isAborted || reply?.isQuietlyAborted) throw new Error(reply.errorMessage || reply.abortReason || '楼层跳转失败。');
          checkCurrent(hit.id); close();
        } catch (error) { if (!signal.aborted) status.textContent = error.message || '楼层跳转失败。'; }
        finally { signal.removeEventListener('abort', abortJump); jumping = false; go.disabled = false; input.disabled = false; }
      }, actions);
      head.append(title, actions); row.append(head, content); results.append(row);
    }
    if (count > 1) {
      const prev = btn('上一页', () => { page--; render(); }, pager); prev.disabled = page === 0;
      pager.append(el('small', '', (page + 1) + ' / ' + count));
      const next = btn('下一页', () => { page++; render(); }, pager); next.disabled = page === count - 1;
    }
  }
  async function search() {
    if (signal.aborted || activeTab !== 'search' || composing || jumping) return;
    clearResults('输入关键词搜索当前聊天');
    needle = input.value.trim();
    if (!needle) return;
    const token = revision;
    const query = needle;
    searchRunning = true;
    try {
      const current = hostAdapter.getChatSnapshot();
      if (!current || current.chatKey !== expectedChatKey || !Array.isArray(current.chat)) { close(); return; }
      snapshot = current;
      const processBatch = getRunner();
      status.textContent = '搜索中… 0 / ' + snapshot.chat.length;
      const found = [];
      for (let id = 0; id < snapshot.chat.length && valid(token);) {
        const batch = []; let bytes = 0;
        while (id < snapshot.chat.length && batch.length < 20 && bytes < 500_000) {
          const messageId = id++;
          const message = snapshot.chat[messageId];
          if (message?.is_system === true || message?.is_system === 'true' || message?.is_system === 1) continue;
          const item = entry(messageId); batch.push(item); bytes += item.raw.length;
        }
        if (batch.length) {
          const matches = await processBatch({ kind:'search', entries:batch, query });
          if (!valid(token)) return;
          found.push(...matches);
        }
        status.textContent = '搜索中… ' + id + ' / ' + snapshot.chat.length;
        await pause();
      }
      if (!valid(token)) return;
      hits = found; page = 0; render();
    } catch (error) { if (valid(token)) status.textContent = error.message || '搜索失败。'; }
    finally { if (token === revision) searchRunning = false; }
  }
  function queueSearch() {
    if (activeTab !== 'search' || jumping || signal.aborted) return;
    clearResults('输入关键词搜索当前聊天');
    if (!composing && input.value.trim()) timer = win.setTimeout(() => void search(), 200);
  }
  function renderPreview(rows, token, current, range) {
    if (!validPreview(token)) return;
    previewResults.replaceChildren();
    previewResults.scrollTop = 0;
    for (const hit of rows) {
      const row = el('article'); row.dataset.messageId = String(hit.id);
      const head = el('header');
      const title = el('strong', '', '#' + hit.id + ' · ' + (hit.name || '未命名'));
      const actions = el('div', 'tle-chat-search-actions');
      const content = el('p');
      const excerpt = hit.excerpt || '（此楼没有可显示的正文；折叠小剧场及不可显示内容已省略）';
      const showExcerpt = () => { content.replaceChildren(); content.textContent = excerpt; };
      showExcerpt();
      let expanded = false, expandRevision = 0;
      const expand = btn('展开', async () => {
        expanded = !expanded;
        const serial = ++expandRevision;
        expand.textContent = expanded ? '收起' : '展开';
        expand.setAttribute('aria-expanded', String(expanded));
        if (!expanded) { showExcerpt(); return; }
        content.textContent = '正在展开…';
        try {
          checkCurrent(hit.id, current);
          const [full] = await getRunner()({ kind:'page-full', entries:[entryFrom(current, hit.id)] });
          if (!validPreview(token) || !row.isConnected || serial !== expandRevision) return;
          content.replaceChildren();
          for (let at = 0; at < full.text.length && validPreview(token) && row.isConnected && serial === expandRevision;) {
            let end = Math.min(full.text.length, at + 8192);
            if (end < full.text.length && /[\uDC00-\uDFFF]/.test(full.text[end])) end++;
            appendHighlighted(doc, content, full.text.slice(at, end), '');
            at = end;
            if (at < full.text.length) await pause();
          }
        } catch (error) {
          if (validPreview(token) && row.isConnected && serial === expandRevision) content.textContent = error.message;
        }
      }, actions);
      expand.hidden = !hit.truncated;
      expand.setAttribute('aria-expanded', 'false');
      const go = btn('跳转', async () => {
        if (jumping || !validPreview(token)) return;
        jumping = true; go.disabled = true; previewReload.disabled = true;
        try {
          checkCurrent(hit.id, current);
          previewStatus.textContent = '正在定位第 ' + hit.id + ' 楼…';
          const reply = await hostAdapter.executeSlashCommand('/chat-jump ' + hit.id, expectedChatKey, { signal });
          if (!validPreview(token)) return;
          if (reply?.isError || reply?.isAborted || reply?.isQuietlyAborted) throw new Error(reply.errorMessage || reply.abortReason || '楼层跳转失败。');
          checkCurrent(hit.id, current);
          close();
        } catch (error) {
          if (!signal.aborted) previewStatus.textContent = error.message || '楼层跳转失败。';
        } finally { jumping = false; go.disabled = false; previewReload.disabled = false; }
      }, actions);
      head.append(title, actions); row.append(head, content); previewResults.append(row);
    }
    previewStatus.textContent = '共 ' + current.chat.length + ' 楼 · 当前 ' + range.start + '–' + range.end + ' 楼';
  }
  async function loadPreviewPage({ refresh = false } = {}) {
    if (activeTab !== 'preview' || signal.aborted) return;
    const token = ++previewRevision;
    previewResults.replaceChildren();
    previewStatus.textContent = '正在读取当前聊天……';
    try {
      let current = refresh ? null : previewSnapshot;
      if (!current) {
        current = hostAdapter.getChatSnapshot();
        if (!current || current.chatKey !== expectedChatKey || !Array.isArray(current.chat)) throw new Error('当前聊天已变化，无法读取楼层。');
        previewSnapshot = current;
      }
      const ranges = previewRanges(current.chat.length);
      if (!ranges.length) {
        updatePreviewRanges([]);
        previewPrevious.disabled = true; previewNext.disabled = true; previewReload.disabled = true;
        previewStatus.textContent = '当前聊天还没有消息。';
        return;
      }
      previewPage = Math.max(0, Math.min(previewPage, ranges.length - 1));
      updatePreviewRanges(ranges);
      const range = ranges[previewPage];
      previewRange.value = String(previewPage);
      previewPrevious.disabled = previewPage === 0;
      previewNext.disabled = previewPage >= ranges.length - 1;
      previewReload.disabled = false;
      const entries = [];
      for (let id = range.start; id <= range.end; id++) {
        const message = current.chat[id];
        if (message?.is_system === true || message?.is_system === 'true' || message?.is_system === 1) continue;
        entries.push(entryFrom(current, id));
      }
      if (!entries.length) {
        previewStatus.textContent = '共 ' + current.chat.length + ' 楼 · 当前区间没有可预览的消息。';
        return;
      }
      const processBatch = getRunner();
      const rows = [];
      previewStatus.textContent = '正在脱水 ' + range.start + '–' + range.end + ' 楼…';
      for (let offset = 0; offset < entries.length && validPreview(token);) {
        const batch = []; let bytes = 0;
        while (offset < entries.length && batch.length < 10 && bytes < 250_000) {
          const item = entries[offset++]; batch.push(item); bytes += item.raw.length;
        }
        rows.push(...await processBatch({ kind:'page', entries:batch }));
        if (!validPreview(token)) return;
        previewStatus.textContent = '正在脱水 ' + range.start + '–' + range.end + ' 楼 · ' + rows.length + ' / ' + entries.length;
        await pause();
      }
      if (!validPreview(token)) return;
      renderPreview(rows, token, current, range);
    } catch (error) {
      if (validPreview(token)) previewStatus.textContent = error.message || '楼层预览失败。';
    }
  }
  function switchTab(next) {
    if (signal.aborted || next === activeTab || jumping) return;
    if (next === 'preview') {
      searchInterrupted = searchRunning || timer !== 0;
      revision++; win.clearTimeout(timer); timer = 0; searchRunning = false;
      activeTab = 'preview'; updateTabs();
      void loadPreviewPage();
      return;
    }
    previewRevision++;
    previewResults.replaceChildren();
    previewSnapshot = null;
    previewRange.replaceChildren();
    previewRange.disabled = true;
    previewPrevious.disabled = true; previewNext.disabled = true; previewReload.disabled = true;
    previewStatus.textContent = '切回搜索后，楼层预览 DOM 与缓存会释放。';
    clearPageCache();
    activeTab = 'search'; updateTabs();
    if (searchInterrupted && input.value.trim()) { searchInterrupted = false; void search(); }
    else if (snapshot) render();
  }

  form.addEventListener('submit', event => { event.preventDefault(); if (!composing) void search(); }, opts);
  input.addEventListener('compositionstart', () => { composing = true; clearResults('正在输入…'); }, opts);
  input.addEventListener('compositionend', () => { composing = false; queueSearch(); }, opts);
  input.addEventListener('input', queueSearch, opts);
  tabs.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    switchTab(event.key === 'Home' || event.key === 'ArrowLeft' ? 'search' : 'preview');
    (activeTab === 'search' ? searchTab : previewTab).focus();
  }, opts);
  // Subscribe only while the modal is open, via the existing multiplexed
  // service. Same-chat DOM root changes alone do not invalidate results.
  try {
    context.subscribeLifecycle(event => {
      if (event.chatKey !== expectedChatKey || event.type === 'chat-changed'
        || event.type === 'chat-root-changed' || (event.type === 'chat-loaded' && !jumping)) close();
    });
    const invalidate = () => {
      clearResults('聊天内容已变化，请重新搜索。');
      previewRevision++; previewSnapshot = null; previewResults.replaceChildren(); previewRange.replaceChildren(); previewRange.disabled = true;
      previewPrevious.disabled = true; previewNext.disabled = true; previewReload.disabled = false;
      previewStatus.textContent = '聊天内容已变化，请点击「重新读取」刷新楼层预览。';
      clearPageCache();
    };
    for (const key of ['MESSAGE_SENT','MESSAGE_RECEIVED','MESSAGE_UPDATED','MESSAGE_SWIPED','MESSAGE_DELETED','MORE_MESSAGES_LOADED','GENERATION_ENDED','GENERATION_STOPPED']) {
      if (hostAdapter.supportsEvent?.(key)) context.subscribeEvents([key], invalidate);
    }
    if (hostAdapter.supportsEvent?.('CHAT_DELETED')) context.subscribeEvents(['CHAT_DELETED'], close);
  } catch (error) { close(); throw error; }
  updateTabs();
  return { close };
}
