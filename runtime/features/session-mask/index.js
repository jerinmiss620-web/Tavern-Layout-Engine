// TLE Session Disguise module — extracted from the v0.3.312 Core implementation.
// Keeps existing plan storage, IndexedDB assets, unified scope and reversible DOM transforms.
const PAGE_ID = 'session.mask';
const PLAN_STORAGE_KEY = 'tle.maskHero.plans.v1';
const ENABLED_STORAGE_KEY = 'tle.maskHero.enabled';
const STYLE_ID = 'tle-session-mask-style';
const STYLE_TEXT = `
#tle-welcome-mask[open] {
  display:flex; flex-direction:column; gap:8px; box-sizing:border-box; text-align:start;
  width:min(460px,calc(100vw - 16px)); height:min(80dvh,700px); min-height:0; min-width:0; overflow:hidden;
  color:var(--SmartThemeBodyColor,inherit); background:rgb(from var(--SmartThemeBlurTintColor,#282027) r g b / 1);
  box-shadow:none; backdrop-filter:none; -webkit-backdrop-filter:none;
}
#tle-welcome-mask::backdrop { background:rgb(0 0 0 / 40%); backdrop-filter:none; -webkit-backdrop-filter:none; }
#tle-welcome-mask > section { position:relative; min-height:0; min-width:0; }
#tle-welcome-mask [hidden] { display:none !important; }
[data-chat-tools-page="session.mask"] { flex: 1 1 auto; overflow-y: auto; }
[data-chat-tools-page="session.mask"] > .tle-mask-hero-description { display:block; margin-top:8px; font-size:.82em; line-height:1.45; opacity:.78; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-root { display:flex; flex-direction:column; gap:4px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-toolbar,
[data-chat-tools-page="session.mask"] .tle-mask-hero-actions,
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-row { display:flex; align-items:center; flex-wrap:wrap; gap:6px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-toolbar > select,
[data-chat-tools-page="session.mask"] .tle-mask-hero-toolbar > input { flex:1 1 120px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-section { display:flex; flex-direction:column; gap:7px; min-width:0; padding-top:8px; border-top:1px solid var(--SmartThemeBorderColor,currentColor); }
[data-chat-tools-page="session.mask"] .tle-mask-hero-section[hidden] { display:none !important; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-field { display:flex; flex-direction:column; gap:4px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-toolbar > .tle-mask-hero-field,
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-row > .tle-mask-hero-field { flex:1 1 140px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-toggle { display:inline-flex; align-items:center; gap:6px; width:fit-content; max-width:100%; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-field > input,
[data-chat-tools-page="session.mask"] .tle-mask-hero-field > textarea,
[data-chat-tools-page="session.mask"] .tle-mask-hero-floor-row > input,
[data-chat-tools-page="session.mask"] .tle-mask-hero-floor-row > textarea,
[data-chat-tools-page="session.mask"] .tle-mask-hero-text-row > input { width:100%; min-width:0; box-sizing:border-box; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-floor-row { display:grid; grid-template-columns:minmax(76px,.28fr) minmax(0,1fr) auto; align-items:start; gap:6px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-text-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto; grid-template-areas:'find replace remove' 'options options options'; align-items:center; gap:6px; min-width:0; padding:8px; border:1px solid var(--SmartThemeBorderColor,currentColor); border-radius:8px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-find { grid-area:find; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-replace { grid-area:replace; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-remove { grid-area:remove; align-self:start; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-options { grid-area:options; display:flex; align-items:center; flex-wrap:wrap; gap:8px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-rule-options label { display:inline-flex; align-items:center; gap:4px; white-space:nowrap; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-scope-row { display:grid; grid-template-columns:minmax(0,1fr); gap:6px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-scope-row [hidden] { display:none !important; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-history { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; min-width:0; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card { display:flex; flex-direction:column; gap:5px; min-width:0; padding:6px; border:1px solid var(--SmartThemeBorderColor,currentColor); border-radius:8px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card > img { display:block; width:100%; aspect-ratio:1; object-fit:cover; border-radius:6px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card-name { overflow-wrap:anywhere; font-size:.78em; line-height:1.3; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card-actions { display:flex; gap:4px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-card-actions > button { flex:1 1 0; min-width:0; padding-inline:5px; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-file-input { position:absolute !important; width:1px !important; height:1px !important; opacity:0 !important; pointer-events:none !important; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-status { min-height:1.3em; color:var(--SmartThemeQuoteColor,inherit); font-size:.85em; }
[data-chat-tools-page="session.mask"] .tle-mask-hero-note { font-size:.82em; line-height:1.45; opacity:.78; }
@media (max-width:480px) {
  [data-chat-tools-page="session.mask"] .tle-mask-hero-text-row { grid-template-columns:minmax(0,1fr) auto; grid-template-areas:'find remove' 'replace replace' 'options options'; align-items:start; }
  [data-chat-tools-page="session.mask"] .tle-mask-hero-floor-row { grid-template-columns:minmax(64px,.32fr) minmax(0,1fr) auto; }
  [data-chat-tools-page="session.mask"] .tle-mask-hero-avatar-history { grid-template-columns:repeat(3,minmax(0,1fr)); }
}`;

export function createSessionMaskModule(context) {
  if (context?.apiVersion !== 3) throw new Error('Session Mask requires Core API v3.');
  const host = context.services.get('host');
  const HOST_WIN = host?.hostWindow;
  const HOST_DOC = host?.hostDocument;
  const performanceSampler = HOST_WIN?.__TLE_PERFORMANCE_SAMPLER_V1__ || null;
  const signal = context.signal;
  const registry = context.services.get('session-pages');
  const chatContext = context.services.get('chat-context');
  const assetStore = host?.getLegacyAssetStore?.();
  if (!signal || signal.aborted) throw new Error('Session Mask requires an active module AbortSignal.');
  if (!host?.getLegacyStorageItem || !host?.setLegacyStorageItem || !assetStore
    || !HOST_WIN || !HOST_DOC || !registry?.register || !registry?.setVisible
    || !chatContext?.getActive || !chatContext?.subscribeLifecycle) {
    throw new Error('Session Mask is missing a required Core API v3 service.');
  }

  const maskHeroRuntime = {
    plans: maskHeroLoadPlans(), draft: maskHeroCreateEmptyDraft(), selectedPlanId: '',
    status: '选择或编辑方案后，点击「应用」即可预览。', scopeExpanded: false,
    assetHistory: [], assetHistoryUrls: new Map(), assetHistoryRequest: 0,
  };
  const runtime = {
    observer: null, frame: 0, pendingMessages: new Set(), pendingScopeChangeCount: 0, pendingFullScan: false,
    orderedChat: null, orderedMessages: [], messageIndexes: new Map(), latestScopeMessages: new Set(),
    textNodes: new Map(), nameElements: new Map(), floorElements: new Map(), imageElements: new Map(), objectUrls: new Map(),
    assetHistory: [], assetHistoryUrls: new Map(), assetHistoryRequest: 0,
    listeners: [], applyGeneration: 0, appliedConfig: null, appliedChatKey: '',
  };
  const state = { destroyed: false, chatTools: { maskHero: runtime } };
  let maskHeroEnabled = (() => { try { return host.getLegacyStorageItem(ENABLED_STORAGE_KEY) === 'true'; } catch { return false; } })();
  let pageRoot = null;
  let unregisterPage = null;
  let destroyed = false;
  // Welcome is a display target only. Never expose it as a chat to other features.
  const identity = () => typeof chatContext.getIdentity === 'function'
    ? chatContext.getIdentity() : chatContext.getActive();
  let welcome = null;
  let welcomeObserver = null;
  let unsubscribeWelcome = null;
  let editor = null;
  let dialog = null;

  function getActiveChatActionContext() {
    const chat = identity();
    if (chat) return chat;
    return welcome?.isConnected && HOST_DOC.getElementById('chat')?.contains(welcome)
      ? { chatKey: 'welcome', welcome } : null;
  }

  function closeWelcomeEditor() {
    if (!dialog) return;
    const current = dialog;
    dialog = null;
    if (editor && pageRoot) pageRoot.append(editor);
    if (current.open) current.close();
    current.remove();
    welcomeButton.setAttribute('aria-expanded', 'false');
  }

  function openWelcomeEditor() {
    if (!maskHeroEnabled || destroyed || !editor || dialog || !welcome ||
        getActiveChatActionContext()?.welcome !== welcome) return;
    const modal = maskHeroCreateNode('dialog', 'popup');
    modal.id = 'tle-welcome-mask';
    modal.setAttribute('aria-label', '欢迎页伪装侠');
    const heading = maskHeroCreateNode('header', 'flex-container alignItemsCenter justifySpaceBetween');
    const close = maskHeroCreateNode('button', 'menu_button menu_button_icon');
    close.type = 'button';
    close.setAttribute('aria-label', '关闭伪装侠');
    close.append(maskHeroCreateNode('i', 'fa-solid fa-xmark'));
    close.addEventListener('click', closeWelcomeEditor);
    heading.append(maskHeroCreateNode('strong', '', '伪装侠'), close);
    const page = maskHeroCreateNode('section');
    page.dataset.chatToolsPage = PAGE_ID;
    page.append(maskHeroCreateNode('small', 'tle-mask-hero-description',
      '仅处理欢迎助手第 0 楼。用 Char 设置名称和头像，正文规则作用于问候语。记录预览不变，进入聊天后自动卸除。'));
    modal.append(heading, page);
    modal.addEventListener('close', () => { if (dialog === modal) closeWelcomeEditor(); });
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) closeWelcomeEditor();
    });
    HOST_DOC.body.append(modal);
    dialog = modal;
    // Move only the shared editor. The session registry retains its own section.
    page.append(editor);
    welcomeButton.setAttribute('aria-expanded', 'true');
    try { modal.showModal(); }
    catch (error) { closeWelcomeEditor(); throw error; }
  }

  const welcomeButton = maskHeroCreateNode('button', 'mes_button');
  welcomeButton.type = 'button';
  welcomeButton.dataset.tleWelcomeMask = '';
  welcomeButton.title = '打开伪装侠';
  welcomeButton.setAttribute('aria-label', welcomeButton.title);
  welcomeButton.setAttribute('aria-haspopup', 'dialog');
  welcomeButton.setAttribute('aria-expanded', 'false');
  welcomeButton.append(maskHeroCreateNode('i', 'fa-solid fa-mask fa-fw fa-lg'));
  welcomeButton.addEventListener('click', openWelcomeEditor, { signal });

  function setWelcome(panel) {
    if (welcome !== panel) {
      closeWelcomeEditor();
      welcomeButton.remove();
      if (runtime.appliedChatKey === 'welcome') {
        maskHeroClearEffects();
        maskHeroSetStatus('已离开原欢迎页，伪装效果已卸除。');
      }
      welcome = panel;
    }
    const header = panel?.querySelector('.welcomeHeaderTitle') || panel?.querySelector('.welcomeHeader');
    if (header && welcomeButton.parentNode !== header) header.append(welcomeButton);
  }

  function syncWelcome() {
    welcomeObserver?.disconnect();
    welcomeObserver = null;
    const chat = maskHeroEnabled && !destroyed && !identity() && HOST_DOC.getElementById('chat');
    if (!chat) { setWelcome(null); return; }
    // ST and TT may append the welcome panel after CHAT_CHANGED. Watch only
    // the empty/home screen, never the active chat or the whole document.
    let panel = null;
    for (const child of chat.children) {
      if (child.matches('.mes')) continue;
      panel = child.matches('.welcomePanel') ? child :
        [...child.querySelectorAll('.welcomePanel')].find(node => !node.closest('.mes'));
      if (panel) break;
    }
    setWelcome(panel || null);
    welcomeObserver = new HOST_WIN.MutationObserver(records => {
      if (welcome && chat.contains(welcome) && welcome.contains(welcomeButton)) {
        if (runtime.appliedChatKey === 'welcome' && !chat.contains(runtime.orderedMessages[0])) {
          maskHeroClearEffects();
          maskHeroSetStatus('欢迎助手已更换，请重新应用方案。');
        }
        return;
      }
      if (!welcome && !records.some(record => [...record.addedNodes].some(node =>
        node.nodeType === 1 && !node.matches('.mes') &&
        (node.matches('.welcomePanel') || node.querySelector('.welcomePanel'))))) return;
      syncWelcome();
    });
    if (!panel) {
      welcomeObserver.observe(chat, { childList: true, subtree: true });
    } else {
      // TT may wrap the panel. Watch its ancestors, not the gallery cards.
      for (let node = panel; node && node !== chat.parentNode; node = node.parentNode) {
        welcomeObserver.observe(node, { childList: true });
      }
    }
  }

  function watchWelcome() {
    if (!maskHeroEnabled || destroyed) {
      unsubscribeWelcome?.();
      unsubscribeWelcome = null;
    } else if (!unsubscribeWelcome) {
      unsubscribeWelcome = chatContext.subscribeLifecycle(syncWelcome);
    }
    syncWelcome();
  }

  const notify = (kind, message) => {
    try { host.notify(kind, String(message || ''), '伪装侠'); }
    catch (error) { try { HOST_WIN.console?.error?.('[TLE 伪装侠]', error); } catch {} }
  };

  function maskHeroIsUnsafeRegex(pattern) {
    const value = String(pattern || '');
    if (value.length > 256) return true;
    if (/\\[1-9]/.test(value)) return true;
    if (/\([^)]*[+*{][^)]*\)[+*{]/.test(value)) return true;
    if (/\([^)]*\|[^)]*\)[+*{]/.test(value)) return true;
    return false;
  }

  function maskHeroApplyTextRules(text, rules) {
    const original = String(text ?? '');
    if (!original || original.length > 20000 || !Array.isArray(rules) || !rules.length) return original;
    const matches = [];
    for (let ruleIndex = 0; ruleIndex < rules.length; ruleIndex++) {
      const rule = rules[ruleIndex] || {};
      const find = String(rule.find ?? '');
      if (!find) continue;
      const replacement = String(rule.replace ?? '');
      let expression;
      if (rule.regex) {
        if (maskHeroIsUnsafeRegex(find)) continue;
        try { expression = new RegExp(find, rule.caseInsensitive ? 'gi' : 'g'); }
        catch { continue; }
        if (expression.test('')) continue;
        expression.lastIndex = 0;
      } else {
        const escaped = find.replace(/[.*+?^\x24{}()|[\]\\]/g, character => '\\' + character);
        try { expression = new RegExp(escaped, rule.caseInsensitive ? 'gi' : 'g'); }
        catch { continue; }
      }
      let match;
      while ((match = expression.exec(original))) {
        if (!match[0].length) {
          expression.lastIndex += 1;
          continue;
        }
        matches.push({ start: match.index, end: match.index + match[0].length, replacement, ruleIndex });
      }
    }
    if (!matches.length) return original;
    matches.sort((a, b) => a.start - b.start || a.ruleIndex - b.ruleIndex || b.end - a.end);
    const output = [];
    let cursor = 0;
    for (const match of matches) {
      if (match.start < cursor) continue;
      output.push(original.slice(cursor, match.start), match.replacement);
      cursor = match.end;
    }
    if (cursor === 0) return original;
    output.push(original.slice(cursor));
    return output.join('');
  }

  function maskHeroIsWithinScope(scopeConfig, message, index, total) {
    const mode = String(scopeConfig?.mode || 'all');
    if (mode === 'all') return true;
    if (mode === 'latest') {
      const count = Math.max(1, Number(scopeConfig?.count) || 5);
      return index >= Math.max(0, total - count);
    }
    if (mode === 'range') {
      const floor = Number(message?.getAttribute?.('mesid') ?? message?.dataset?.mesid);
      const start = Number(scopeConfig?.start), end = Number(scopeConfig?.end);
      return Number.isInteger(floor) && Number.isInteger(start) && Number.isInteger(end) && floor >= start && floor <= end;
    }
    return false;
  }

  function maskHeroValidateDraft(draft) {
    if (!draft || typeof draft !== 'object') throw new Error('打码方案格式无效。');
    if (String(draft.userName || '').length > 100 || String(draft.charName || '').length > 100) {
      throw new Error('名称替换内容最多 100 个字符。');
    }
    const floors = Array.isArray(draft.floorRules) ? draft.floorRules : [];
    const rules = Array.isArray(draft.textRules) ? draft.textRules : [];
    if (floors.length > 30) throw new Error('指定楼层规则最多 30 条。');
    if (rules.length > 50) throw new Error('正文替换规则最多 50 条。');
    const seenFloors = new Set();
    for (const rule of floors) {
      if (rule?.floor === '' || rule?.floor === null || rule?.floor === undefined) {
        throw new Error('请为每条楼层替换规则填写楼层号。');
      }
      const floor = Number(rule.floor);
      if (!Number.isInteger(floor) || floor < 0 || floor > 100000) throw new Error('楼层号必须是 0–100000 的整数。');
      if (seenFloors.has(floor)) throw new Error('同一个楼层不能重复设置整体替换规则。');
      seenFloors.add(floor);
      if (String(rule?.replace ?? '').length > 5000) throw new Error('单条楼层替换内容最多 5000 个字符。');
    }
    const globalScope = draft.globalScope && typeof draft.globalScope === 'object' ? draft.globalScope : {};
    const globalScopeMode = String(globalScope.mode || 'all');
    if (!['all', 'latest', 'range'].includes(globalScopeMode)) throw new Error('统一作用范围无效。');
    if (globalScopeMode === 'latest') {
      const count = Number(globalScope.count);
      if (!Number.isInteger(count) || count < 1 || count > 100000) throw new Error('最新层数必须是 1–100000 的整数。');
    }
    if (globalScopeMode === 'range') {
      if (globalScope.start === '' || globalScope.end === '' || globalScope.start === null || globalScope.end === null ||
          globalScope.start === undefined || globalScope.end === undefined) throw new Error('请填写统一作用范围的起始和结束楼层。');
      const start = Number(globalScope.start), end = Number(globalScope.end);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > 100000) {
        throw new Error('统一作用范围必须是有效的楼层区间，且起始楼层不能大于结束楼层。');
      }
    }
    const bodyRule = draft.bodyRule && typeof draft.bodyRule === 'object' ? draft.bodyRule : {};
    if (bodyRule.enabled !== undefined && typeof bodyRule.enabled !== 'boolean') throw new Error('正文整体替换开关无效。');
    if (String(bodyRule.replace ?? '').length > 5000) throw new Error('正文整体替换内容最多 5000 个字符。');
    for (const rule of rules) {
      const find = String(rule?.find ?? '');
      if (!find) continue;
      if (find.length > (rule.regex ? 256 : 500)) throw new Error('查找内容过长，请缩短规则。');
      if (String(rule?.replace ?? '').length > 2000) throw new Error('单条正文替换内容最多 2000 个字符。');
      if (rule.regex) {
        if (maskHeroIsUnsafeRegex(find)) throw new Error('该正则包含高风险结构或超过长度限制，请简化表达式。');
        let expression;
        try { expression = new RegExp(find, 'g'); }
        catch (error) { throw new Error('正则表达式无效：' + (error?.message || error)); }
        if (expression.test('')) throw new Error('正则不能匹配空字符串，以免产生大量无意义匹配。');
      }
    }
    return true;
  }

  function maskHeroCreateEmptyDraft() {
    return {
      name: '',
      userName: '',
      charName: '',
      globalScope: { mode: 'latest', count: 5, start: '', end: '' },
      bodyRule: { enabled: false, replace: '[正文已隐藏]' },
      floorRules: [],
      textRules: [],
      avatarAssets: { user: '', char: '' },
      avatarNames: { user: '', char: '' },
    };
  }

  function maskHeroNormalizePlan(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const empty = maskHeroCreateEmptyDraft();
    const legacyBodyScope = String(raw.bodyRule?.scope || 'none');
    const legacyScope = ['all', 'latest', 'range'].includes(legacyBodyScope) ? legacyBodyScope : 'all';
    const globalScopeSource = raw.globalScope && typeof raw.globalScope === 'object'
      ? raw.globalScope
      : {
          mode: legacyScope,
          count: raw.bodyRule?.count ?? empty.globalScope.count,
          start: raw.bodyRule?.start ?? '',
          end: raw.bodyRule?.end ?? '',
        };
    const globalScopeMode = ['all', 'latest', 'range'].includes(globalScopeSource.mode)
      ? globalScopeSource.mode
      : 'all';
    const draft = {
      id: String(raw.id || ''),
      name: String(raw.name || '').slice(0, 40),
      userName: String(raw.userName || '').slice(0, 100),
      charName: String(raw.charName || '').slice(0, 100),
      globalScope: {
        mode: globalScopeMode,
        count: String(globalScopeSource.count ?? empty.globalScope.count),
        start: String(globalScopeSource.start ?? ''),
        end: String(globalScopeSource.end ?? ''),
      },
      bodyRule: {
        enabled: typeof raw.bodyRule?.enabled === 'boolean'
          ? raw.bodyRule.enabled
          : ['all', 'latest', 'range'].includes(legacyBodyScope),
        replace: String(raw.bodyRule?.replace ?? '[正文已隐藏]').slice(0, 5000),
      },
      floorRules: Array.isArray(raw.floorRules) ? raw.floorRules.slice(0, 30).map(rule => ({
        floor: String(rule?.floor ?? ''),
        replace: String(rule?.replace ?? '').slice(0, 5000),
      })) : empty.floorRules,
      textRules: Array.isArray(raw.textRules) ? raw.textRules.slice(0, 50).map(rule => ({
        find: String(rule?.find ?? '').slice(0, 500),
        replace: String(rule?.replace ?? '').slice(0, 2000),
        regex: Boolean(rule?.regex),
        caseInsensitive: Boolean(rule?.caseInsensitive),
      })) : empty.textRules,
      avatarAssets: {
        user: String(raw.avatarAssets?.user || ''),
        char: String(raw.avatarAssets?.char || ''),
      },
      avatarNames: {
        user: String(raw.avatarNames?.user || ''),
        char: String(raw.avatarNames?.char || ''),
      },
    };
    return draft.id && draft.name ? draft : null;
  }

  function maskHeroLoadPlans() {
    try {
      const raw = JSON.parse(host.getLegacyStorageItem(PLAN_STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw.map(maskHeroNormalizePlan).filter(Boolean).slice(0, 30) : [];
    } catch {
      return [];
    }
  }

  function maskHeroPersistPlans() {
    try {
      host.setLegacyStorageItem(PLAN_STORAGE_KEY, JSON.stringify(maskHeroRuntime.plans));
    } catch {
      throw new Error('打码方案保存失败：本地存储空间不足或不可用。');
    }
  }

  function maskHeroCreateNode(tag, className = '', text = '') {
    const node = HOST_DOC.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function maskHeroCreateButton(label, action, extra = {}) {
    const button = maskHeroCreateNode('button', 'menu_button', label);
    button.type = 'button';
    button.dataset.maskHeroAction = action;
    if (extra.title) button.title = extra.title;
    if (extra.index !== undefined) button.dataset.index = String(extra.index);
    return button;
  }

  function maskHeroCreateField(labelText, field, value, type = 'text') {
    const label = maskHeroCreateNode('label', 'tle-mask-hero-field');
    label.append(maskHeroCreateNode('span', '', labelText));
    const input = HOST_DOC.createElement(type === 'textarea' ? 'textarea' : 'input');
    input.className = 'text_pole';
    if (type === 'textarea') input.rows = 2;
    else input.type = type;
    input.dataset.maskField = field;
    input.value = String(value ?? '');
    label.append(input);
    return label;
  }

  function maskHeroSetStatus(message) {
    maskHeroRuntime.status = String(message || '');
    const status = editor?.querySelector('[data-mask-hero-status]');
    if (status) status.textContent = maskHeroRuntime.status;
  }

  function maskHeroReadDraftFromUI() {
    const root = editor;
    if (!root) return maskHeroRuntime.draft;
    const current = maskHeroRuntime.draft || maskHeroCreateEmptyDraft();
    const draft = {
      ...current,
      name: root.querySelector('[data-mask-field="planName"]')?.value || '',
      userName: root.querySelector('[data-mask-field="userName"]')?.value || '',
      charName: root.querySelector('[data-mask-field="charName"]')?.value || '',
      globalScope: {
        mode: root.querySelector('[data-mask-global-scope-field="mode"]')?.value || current.globalScope?.mode || 'all',
        count: root.querySelector('[data-mask-global-scope-field="count"]')?.value ?? current.globalScope?.count ?? 5,
        start: root.querySelector('[data-mask-global-scope-field="start"]')?.value ?? current.globalScope?.start ?? '',
        end: root.querySelector('[data-mask-global-scope-field="end"]')?.value ?? current.globalScope?.end ?? '',
      },
      bodyRule: {
        enabled: Boolean(root.querySelector('[data-mask-body-field="enabled"]')?.checked ?? current.bodyRule?.enabled),
        replace: root.querySelector('[data-mask-body-field="replace"]')?.value ?? current.bodyRule?.replace ?? '[正文已隐藏]',
      },
      floorRules: [...root.querySelectorAll('[data-mask-floor-row]')].map(row => ({
        floor: row.querySelector('[data-mask-floor-field="floor"]')?.value ?? '',
        replace: row.querySelector('[data-mask-floor-field="replace"]')?.value ?? '',
      })).filter(rule => rule.floor !== '' || rule.replace !== ''),
      textRules: [...root.querySelectorAll('[data-mask-text-row]')].map(row => ({
        find: row.querySelector('[data-mask-text-field="find"]')?.value || '',
        replace: row.querySelector('[data-mask-text-field="replace"]')?.value || '',
        regex: Boolean(row.querySelector('[data-mask-text-field="regex"]')?.checked),
        caseInsensitive: Boolean(row.querySelector('[data-mask-text-field="caseInsensitive"]')?.checked),
      })).filter(rule => rule.find),
    };
    maskHeroRuntime.draft = draft;
    return draft;
  }

  function maskHeroRenderPage() {
    const root = editor;
    if (!root) return;
    if (!maskHeroEnabled) {
      root.replaceChildren(maskHeroCreateNode('p', 'tle-mask-hero-note', '请先在 TLE 引擎面板中启用伪装侠。'));
      return;
    }
    const draft = maskHeroRuntime.draft || maskHeroCreateEmptyDraft();
    const toolbar = maskHeroCreateNode('div', 'tle-mask-hero-toolbar');
    const select = HOST_DOC.createElement('select');
    select.className = 'text_pole';
    select.dataset.maskPlanSelect = '';
    const emptyOption = HOST_DOC.createElement('option');
    emptyOption.value = '';
    emptyOption.textContent = '当前编辑内容（未选择方案）';
    select.append(emptyOption);
    for (const plan of maskHeroRuntime.plans) {
      const option = HOST_DOC.createElement('option');
      option.value = plan.id;
      option.textContent = plan.name;
      select.append(option);
    }
    select.value = maskHeroRuntime.selectedPlanId || '';
    const nameInput = HOST_DOC.createElement('input');
    nameInput.className = 'text_pole';
    nameInput.type = 'text';
    nameInput.maxLength = 40;
    nameInput.placeholder = '方案名称';
    nameInput.dataset.maskField = 'planName';
    nameInput.value = draft.name || '';
    toolbar.append(select, nameInput);

    const actions = maskHeroCreateNode('div', 'tle-mask-hero-actions');
    const scopeToggle = maskHeroCreateButton('应用范围', 'toggle-scope', { title: '展开或收起统一作用范围设置' });
    scopeToggle.setAttribute('aria-expanded', String(Boolean(maskHeroRuntime.scopeExpanded)));
    scopeToggle.setAttribute('aria-controls', 'tle-mask-hero-scope-panel');
    actions.append(
      maskHeroCreateButton('应用', 'apply'),
      maskHeroCreateButton('卸除', 'restore'),
      maskHeroCreateButton('保存方案', 'save'),
      maskHeroCreateButton('删除方案', 'delete'),
      scopeToggle
    );
    const status = maskHeroCreateNode('div', 'tle-mask-hero-status', maskHeroRuntime.status);
    status.dataset.maskHeroStatus = '';

    const globalScope = draft.globalScope || maskHeroCreateEmptyDraft().globalScope;
    const bodyRule = draft.bodyRule || maskHeroCreateEmptyDraft().bodyRule;
    const createMaskInput = (labelText, field, value, type, dataKey) => {
      const label = maskHeroCreateNode('label', 'tle-mask-hero-field');
      label.append(maskHeroCreateNode('span', '', labelText));
      const input = HOST_DOC.createElement(type === 'textarea' ? 'textarea' : 'input');
      input.className = 'text_pole';
      if (type === 'textarea') input.rows = 2;
      else input.type = type;
      input.dataset[dataKey] = field;
      input.value = String(value ?? '');
      label.append(input);
      return label;
    };

    const scopeSection = maskHeroCreateNode('section', 'tle-mask-hero-section');
    scopeSection.id = 'tle-mask-hero-scope-panel';
    scopeSection.dataset.maskScopePanel = '';
    scopeSection.hidden = !maskHeroRuntime.scopeExpanded;
    scopeSection.append(maskHeroCreateNode('strong', '', '统一作用范围'));
    const scopeRow = maskHeroCreateNode('div', 'tle-mask-hero-scope-row');
    const scopeLabel = maskHeroCreateNode('label', 'tle-mask-hero-field');
    scopeLabel.append(maskHeroCreateNode('span', '', '作用范围'));
    const scopeSelect = HOST_DOC.createElement('select');
    scopeSelect.className = 'text_pole';
    scopeSelect.dataset.maskGlobalScopeField = 'mode';
    for (const [value, label] of [
      ['all', '全部楼层'],
      ['latest', '最新 N 层'],
      ['range', '指定楼层范围'],
    ]) {
      const option = HOST_DOC.createElement('option');
      option.value = value;
      option.textContent = label;
      scopeSelect.append(option);
    }
    scopeSelect.value = globalScope.mode || 'all';
    scopeLabel.append(scopeSelect);
    scopeRow.append(scopeLabel);

    const countField = createMaskInput('最新 N 层', 'count', globalScope.count ?? 5, 'number', 'maskGlobalScopeField');
    countField.dataset.maskGlobalScopeCountWrap = '';
    countField.hidden = globalScope.mode !== 'latest';
    const countInput = countField.querySelector('input');
    if (countInput) { countInput.min = '1'; countInput.max = '100000'; countInput.step = '1'; }
    const rangeFields = maskHeroCreateNode('div', 'tle-mask-hero-scope-row');
    rangeFields.dataset.maskGlobalScopeRangeWrap = '';
    rangeFields.hidden = globalScope.mode !== 'range';
    rangeFields.append(
      createMaskInput('起始楼层（含）', 'start', globalScope.start, 'number', 'maskGlobalScopeField'),
      createMaskInput('结束楼层（含）', 'end', globalScope.end, 'number', 'maskGlobalScopeField')
    );
    for (const input of rangeFields.querySelectorAll('input')) {
      input.min = '0';
      input.max = '100000';
      input.step = '1';
    }
    scopeSection.append(
      scopeRow,
      countField,
      rangeFields,
      maskHeroCreateNode('small', 'tle-mask-hero-note',
        '此范围统一约束名称、头像、正文整体替换、正文局部替换及单独楼层规则；默认全部楼层。最新 N 层按当前聊天中的 User / Char 消息动态计算，系统消息不计入；指定楼层范围按 mesid 含首尾。选择范围不会自动开启任何打码功能。')
    );

    const nameSection = maskHeroCreateNode('section', 'tle-mask-hero-section');
    nameSection.append(maskHeroCreateNode('strong', '', '名称替换'));
    const nameFields = maskHeroCreateNode('div', 'tle-mask-hero-toolbar');
    nameFields.append(
      maskHeroCreateField('User 名称 →', 'userName', draft.userName),
      maskHeroCreateField('Char 名称 →', 'charName', draft.charName)
    );
    nameSection.append(nameFields);

    const bodySection = maskHeroCreateNode('section', 'tle-mask-hero-section');
    bodySection.append(maskHeroCreateNode('strong', '', '正文整体替换'));
    const bodyEnabledLabel = maskHeroCreateNode('label', 'tle-mask-hero-toggle');
    const bodyEnabled = HOST_DOC.createElement('input');
    bodyEnabled.type = 'checkbox';
    bodyEnabled.checked = Boolean(bodyRule.enabled);
    bodyEnabled.dataset.maskBodyField = 'enabled';
    bodyEnabledLabel.append(bodyEnabled, HOST_DOC.createTextNode('启用正文整体替换'));
    const replacementField = createMaskInput('替换后显示', 'replace', bodyRule.replace, 'textarea', 'maskBodyField');
    bodySection.append(
      bodyEnabledLabel,
      replacementField,
      maskHeroCreateNode('small', 'tle-mask-hero-note', '只有勾选启用后才会替换正文；未启用时，名称、头像或正文局部规则仍可独立工作。')
    );

    const floorSection = maskHeroCreateNode('section', 'tle-mask-hero-section');
    floorSection.append(maskHeroCreateNode('strong', '', '单独楼层替换（可选）'));
    const floorRows = maskHeroCreateNode('div');
    (draft.floorRules || []).forEach((rule, index) => {
      const row = maskHeroCreateNode('div', 'tle-mask-hero-floor-row');
      row.dataset.maskFloorRow = '';
      const floor = HOST_DOC.createElement('input');
      floor.className = 'text_pole';
      floor.type = 'number';
      floor.min = '0';
      floor.max = '100000';
      floor.placeholder = '楼层号';
      floor.dataset.maskFloorField = 'floor';
      floor.value = String(rule.floor ?? '');
      const replacement = HOST_DOC.createElement('textarea');
      replacement.className = 'text_pole';
      replacement.rows = 2;
      replacement.placeholder = '该楼层显示为…';
      replacement.dataset.maskFloorField = 'replace';
      replacement.value = String(rule.replace ?? '');
      row.append(floor, replacement, maskHeroCreateButton('×', 'remove-floor', { title: '删除此楼层规则', index }));
      floorRows.append(row);
    });
    floorSection.append(
      maskHeroCreateNode('small', 'tle-mask-hero-note', '单独楼层规则只在上方统一作用范围内生效；同一楼层命中时，使用这里的替换内容。'),
      floorRows,
      maskHeroCreateButton('添加单独楼层规则', 'add-floor')
    );

    const textSection = maskHeroCreateNode('section', 'tle-mask-hero-section');
    textSection.append(maskHeroCreateNode('strong', '', '正文局部替换'));
    const textRows = maskHeroCreateNode('div');
    (draft.textRules || []).forEach((rule, index) => {
      const row = maskHeroCreateNode('div', 'tle-mask-hero-text-row');
      row.dataset.maskTextRow = '';
      const find = HOST_DOC.createElement('input');
      find.className = 'text_pole tle-mask-hero-rule-find';
      find.type = 'text';
      find.placeholder = '查找内容';
      find.dataset.maskTextField = 'find';
      find.value = String(rule.find ?? '');
      const replacement = HOST_DOC.createElement('input');
      replacement.className = 'text_pole tle-mask-hero-rule-replace';
      replacement.type = 'text';
      replacement.placeholder = '替换为';
      replacement.dataset.maskTextField = 'replace';
      replacement.value = String(rule.replace ?? '');
      const options = maskHeroCreateNode('div', 'tle-mask-hero-rule-options');
      const regexLabel = maskHeroCreateNode('label');
      const regex = HOST_DOC.createElement('input');
      regex.type = 'checkbox';
      regex.checked = Boolean(rule.regex);
      regex.dataset.maskTextField = 'regex';
      regexLabel.append(regex, HOST_DOC.createTextNode('正则'));
      const caseLabel = maskHeroCreateNode('label');
      const caseInsensitive = HOST_DOC.createElement('input');
      caseInsensitive.type = 'checkbox';
      caseInsensitive.checked = Boolean(rule.caseInsensitive);
      caseInsensitive.dataset.maskTextField = 'caseInsensitive';
      caseLabel.append(caseInsensitive, HOST_DOC.createTextNode('忽略大小写'));
      options.append(regexLabel, caseLabel);
      const remove = maskHeroCreateButton('×', 'remove-text', { title: '删除此规则', index });
      remove.classList.add('tle-mask-hero-rule-remove');
      row.append(find, replacement, remove, options);
      textRows.append(row);
    });
    textSection.append(textRows, maskHeroCreateButton('添加替换规则', 'add-text'));

    const avatarSection = maskHeroCreateNode('section', 'tle-mask-hero-section');
    avatarSection.append(maskHeroCreateNode('strong', '', '头像覆盖'));
    for (const type of ['user', 'char']) {
      const row = maskHeroCreateNode('div', 'tle-mask-hero-avatar-row');
      const label = maskHeroCreateNode('label', 'tle-mask-hero-field');
      label.append(maskHeroCreateNode('span', '', type === 'user' ? 'User 头像' : 'Char 头像'));
      const file = HOST_DOC.createElement('input');
      file.type = 'file';
      file.className = 'tle-mask-hero-file-input';
      file.accept = 'image/png,image/jpeg,image/webp,image/gif,image/avif';
      file.dataset.maskAvatarType = type;
      file.setAttribute('aria-label', (type === 'user' ? 'User' : 'Char') + ' 头像图片文件');
      label.append(file);
      row.append(label);
      const note = maskHeroCreateNode('small', 'tle-mask-hero-note',
        draft.avatarAssets?.[type] ? ('已选图片：' + (draft.avatarNames?.[type] || '本地图片')) : '尚未选择图片');
      row.append(note);
      const upload = maskHeroCreateButton('上传图片', 'upload-avatar', { title: '选择本地图片' });
      upload.dataset.avatarType = type;
      row.append(upload);
      const clear = maskHeroCreateButton('清除', 'clear-avatar', { title: '清除头像覆盖' });
      clear.dataset.avatarType = type;
      row.append(clear);
      avatarSection.append(row);
    }
    const historyHeading = maskHeroCreateNode('strong', '', '最近上传的图片（最多 6 张）');
    const historyNote = maskHeroCreateNode('small', 'tle-mask-hero-note', '点击图片下方的 User / Char 按钮即可复用，不必重复上传。');
    const history = maskHeroCreateNode('div', 'tle-mask-hero-avatar-history');
    history.dataset.maskAvatarHistory = '';
    history.textContent = '正在读取本机图片记录…';
    avatarSection.append(historyHeading, historyNote, history);

    const note = maskHeroCreateNode('p', 'tle-mask-hero-note',
      '仅更改当前页面的消息显示。原始聊天文件、角色卡和消息数据不会被写入；局部替换逐个文本节点执行，不跨富文本标签拼接；替换结果不会再次参与后续规则。头像文件保存在本机 IndexedDB。');
    root.replaceChildren(toolbar, actions, scopeSection, status, nameSection, bodySection, floorSection, textSection, avatarSection, note);
    void maskHeroRenderAssetHistory();
  }

  function maskHeroSyncTabVisibility() {
    registry.setVisible(PAGE_ID, maskHeroEnabled);
  }

  function maskHeroLoadSelectedPlan(planId) {
    maskHeroRuntime.applyGeneration += 1;
    maskHeroRuntime.scopeExpanded = false;
    maskHeroRuntime.selectedPlanId = String(planId || '');
    const plan = maskHeroRuntime.plans.find(item => item.id === maskHeroRuntime.selectedPlanId);
    if (plan) {
      maskHeroRuntime.draft = {
        ...maskHeroCreateEmptyDraft(),
        ...plan,
        globalScope: { ...(plan.globalScope || maskHeroCreateEmptyDraft().globalScope) },
        bodyRule: { ...(plan.bodyRule || maskHeroCreateEmptyDraft().bodyRule) },
        floorRules: plan.floorRules.map(rule => ({ ...rule })),
        textRules: plan.textRules.map(rule => ({ ...rule })),
        avatarAssets: { ...plan.avatarAssets },
        avatarNames: { ...plan.avatarNames },
      };
      maskHeroSetStatus('已载入方案：' + plan.name);
    } else {
      maskHeroRuntime.draft = maskHeroCreateEmptyDraft();
      maskHeroSetStatus('当前编辑内容尚未保存为方案。');
    }
    maskHeroRenderPage();
  }

  async function maskHeroStoreAsset(record) {
    return await assetStore.put(record);
  }

  async function maskHeroGetAsset(id) {
    if (!id) return null;
    return await assetStore.get(id) || null;
  }

  async function maskHeroRenderAssetHistory() {
    const container = editor?.querySelector('[data-mask-avatar-history]');
    if (!container) return;
    const requestId = ++maskHeroRuntime.assetHistoryRequest;
    try {
      const records = await assetStore.list();
      records.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0) || String(b.id).localeCompare(String(a.id)));
      const recent = records.filter(record => record?.id && record.blob).slice(0, 6);
      if (requestId !== maskHeroRuntime.assetHistoryRequest || !container.isConnected) return;
      maskHeroRuntime.assetHistory = recent;
      const activeIds = new Set(recent.map(record => record.id));
      for (const [id, url] of maskHeroRuntime.assetHistoryUrls) {
        if (activeIds.has(id)) continue;
        try { HOST_WIN.URL.revokeObjectURL(url); } catch {}
        maskHeroRuntime.assetHistoryUrls.delete(id);
      }
      if (!recent.length) {
        container.replaceChildren(maskHeroCreateNode('small', 'tle-mask-hero-note', '暂无上传记录。上传的图片会自动保留最近 6 张。'));
        return;
      }
      const fragment = HOST_DOC.createDocumentFragment();
      for (const record of recent) {
        let url = maskHeroRuntime.assetHistoryUrls.get(record.id);
        if (!url) {
          url = HOST_WIN.URL.createObjectURL(record.blob);
          maskHeroRuntime.assetHistoryUrls.set(record.id, url);
        }
        const card = maskHeroCreateNode('div', 'tle-mask-hero-avatar-card');
        const image = HOST_DOC.createElement('img');
        image.src = url;
        image.alt = record.name || '本地头像';
        image.loading = 'lazy';
        const name = maskHeroCreateNode('small', 'tle-mask-hero-avatar-card-name', record.name || '本地图片');
        name.title = record.name || '本地图片';
        const actions = maskHeroCreateNode('div', 'tle-mask-hero-avatar-card-actions');
        for (const type of ['user', 'char']) {
          const button = maskHeroCreateButton(type === 'user' ? 'User' : 'Char', 'use-avatar', {
            title: '将此图片用于 ' + (type === 'user' ? 'User' : 'Char') + ' 头像',
          });
          button.dataset.assetId = record.id;
          button.dataset.avatarType = type;
          actions.append(button);
        }
        card.append(image, name, actions);
        fragment.append(card);
      }
      container.replaceChildren(fragment);
    } catch (error) {
      if (requestId === maskHeroRuntime.assetHistoryRequest && container.isConnected) {
        container.replaceChildren(maskHeroCreateNode('small', 'tle-mask-hero-note',
          '暂时无法读取图片历史：' + (error?.message || '本地存储不可用。')));
      }
    }
  }

  async function maskHeroUseRecentAsset(id, type) {
    if (!id || !['user', 'char'].includes(type)) return;
    maskHeroReadDraftFromUI();
    const record = maskHeroRuntime.assetHistory.find(item => item.id === id) || await maskHeroGetAsset(id);
    if (!record?.blob) throw new Error('这张历史图片已不可用，请重新上传。');
    maskHeroRuntime.applyGeneration += 1;
    maskHeroRuntime.draft.avatarAssets[type] = id;
    maskHeroRuntime.draft.avatarNames[type] = record.name || '本地图片';
    maskHeroRenderPage();
    maskHeroSetStatus('已将历史图片设为 ' + (type === 'user' ? 'User' : 'Char') + ' 头像；保存方案后可长期复用。');
  }

  function maskHeroClearAssetHistoryPreviews() {
    maskHeroRuntime.assetHistoryRequest += 1;
    for (const url of maskHeroRuntime.assetHistoryUrls.values()) {
      try { HOST_WIN.URL.revokeObjectURL(url); } catch {}
    }
    maskHeroRuntime.assetHistoryUrls.clear();
    maskHeroRuntime.assetHistory = [];
  }

  async function maskHeroDeleteAsset(id) {
    if (!id) return;
    await assetStore.delete(id);
  }

  async function maskHeroCleanupUnusedAssets() {
    try {
      const used = new Set();
      for (const plan of maskHeroRuntime.plans) {
        for (const id of Object.values(plan.avatarAssets || {})) if (id) used.add(id);
      }
      const records = await assetStore.list();
      const recentIds = new Set(records.slice().sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
        .slice(0, 6).map(record => record.id));
      for (const record of records) if (!used.has(record.id) && !recentIds.has(record.id)) await maskHeroDeleteAsset(record.id);
    } catch (error) {
      console.warn('[TLE Mask Hero] 头像资源清理失败', error);
    }
  }

  async function maskHeroHandleAvatarInput(input) {
    const type = input?.dataset?.maskAvatarType;
    const file = input?.files?.[0];
    if (!['user', 'char'].includes(type) || !file) return;
    const selectedPlanId = maskHeroRuntime.selectedPlanId;
    const draftGeneration = state.chatTools.maskHero.applyGeneration;
    maskHeroReadDraftFromUI();
    if (!/^image\/(png|jpeg|webp|gif|avif)$/i.test(file.type || '')) {
      maskHeroSetStatus('头像仅支持 PNG、JPEG、WebP、GIF 或 AVIF 图片。');
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      maskHeroSetStatus('单张头像图片不能超过 5 MB。');
      input.value = '';
      return;
    }
    try {
      const id = 'mask-' + (HOST_WIN.crypto?.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2)));
      await maskHeroStoreAsset({ id, blob: file.slice(0, file.size, file.type), type: file.type, name: file.name || 'avatar', createdAt: Date.now() });
      if (!maskHeroEnabled || selectedPlanId !== maskHeroRuntime.selectedPlanId ||
          draftGeneration !== state.chatTools.maskHero.applyGeneration) {
        await maskHeroDeleteAsset(id);
        return;
      }
      maskHeroReadDraftFromUI();
      maskHeroRuntime.draft.avatarAssets[type] = id;
      maskHeroRuntime.draft.avatarNames[type] = file.name || '本地图片';
      maskHeroSetStatus((type === 'user' ? 'User' : 'Char') + ' 头像已保存到本机；保存方案后会长期保留。');
      maskHeroRenderPage();
    } catch (error) {
      maskHeroSetStatus(error?.message || '头像保存失败。');
    } finally {
      input.value = '';
    }
  }

  function isWelcomeAssistant(message) {
    return message.matches('.mes[mesid="0"]') &&
      !message.matches('.is_user, [is_user="true"], [data-is-user="true"], .is_system, [is_system="true"]') &&
      !message.closest('.welcomePanel') && !message.parentElement?.closest('.mes');
  }

  function maskHeroMessageKind(message) {
    if (!message) return '';
    if (runtime.appliedChatKey === 'welcome') return isWelcomeAssistant(message) ? 'char' : '';
    if (message.classList.contains('is_system') || message.getAttribute('is_system') === 'true') return '';
    if (message.classList.contains('is_user') || message.getAttribute('is_user') === 'true' || message.dataset.isUser === 'true') return 'user';
    return 'char';
  }

  function maskHeroApplyNameReplacement(element, replacement) {
    if (!element) return;
    const records = state.chatTools.maskHero.nameElements;
    const previous = records.get(element);
    const replacementText = String(replacement ?? '');
    if (previous && element.contains(previous.appliedNode) && previous.appliedNode.nodeValue === replacementText) {
      if (element.childNodes.length === 1) return;
      const original = HOST_DOC.createDocumentFragment();
      for (const child of [...element.childNodes]) {
        if (child === previous.appliedNode) original.appendChild(previous.original);
        else original.appendChild(child);
      }
      const appliedNode = HOST_DOC.createTextNode(replacementText);
      element.replaceChildren(appliedNode);
      records.set(element, { original, appliedNode });
      return;
    }
    if (previous) records.delete(element);
    const original = HOST_DOC.createDocumentFragment();
    while (element.firstChild) original.appendChild(element.firstChild);
    const appliedNode = HOST_DOC.createTextNode(replacementText);
    element.appendChild(appliedNode);
    records.set(element, { original, appliedNode });
  }

  function maskHeroRestoreNameReplacement(element) {
    const records = state.chatTools.maskHero.nameElements;
    const record = records.get(element);
    if (!record) return;
    if (element && record.appliedNode && [...element.childNodes].includes(record.appliedNode)) {
      const before = [];
      const after = [];
      let passed = false;
      for (const child of [...element.childNodes]) {
        if (child === record.appliedNode) { passed = true; continue; }
        (passed ? after : before).push(child);
      }
      element.replaceChildren(...before, record.original, ...after);
    }
    records.delete(element);
  }

  function maskHeroApplyTextNode(node, rules) {
    if (!node || !node.isConnected || !node.nodeValue) return;
    const parent = node.parentElement;
    if (!parent || parent.closest('script,style,textarea,input,button,pre,code,[contenteditable="true"],[data-tle-mask-hero-ui]')) return;
    const records = state.chatTools.maskHero.textNodes;
    const previous = records.get(node);
    const original = previous && node.nodeValue === previous.applied ? previous.original : node.nodeValue;
    const output = maskHeroApplyTextRules(original, rules);
    if (output !== original) {
      records.set(node, { original, applied: output });
      if (node.nodeValue !== output) node.nodeValue = output;
    } else if (previous) {
      if (node.nodeValue === previous.applied) node.nodeValue = original;
      records.delete(node);
    }
  }

  function maskHeroRestoreTextNodes(body) {
    if (!body) return;
    const records = state.chatTools.maskHero.textNodes;
    if (!records.size) return;
    const walker = HOST_DOC.createTreeWalker(body, HOST_WIN.NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const record = records.get(node);
      if (!record) continue;
      if (node.nodeValue === record.applied) node.nodeValue = record.original;
      records.delete(node);
    }
  }

  function maskHeroApplyImage(img, objectUrl) {
    const records = state.chatTools.maskHero.imageElements;
    const previous = records.get(img);
    const current = {
      src: img.getAttribute('src'),
      srcset: img.getAttribute('srcset'),
      sizes: img.getAttribute('sizes'),
      alt: img.getAttribute('alt'),
    };
    if (previous && current.src === previous.appliedSrc) return;
    records.set(img, { original: current, appliedSrc: objectUrl });
    img.setAttribute('src', objectUrl);
    img.removeAttribute('srcset');
  }

  function maskHeroRestoreImage(img) {
    const records = state.chatTools.maskHero.imageElements;
    const record = records.get(img);
    if (!record) return;
    if (img && img.getAttribute('src') === record.appliedSrc) {
      for (const key of ['src', 'srcset', 'sizes', 'alt']) {
        const value = record.original[key];
        if (value === null || value === undefined) img.removeAttribute(key);
        else img.setAttribute(key, value);
      }
    }
    records.delete(img);
  }

  function maskHeroApplyFloorReplacement(body, replacement) {
    const records = state.chatTools.maskHero.floorElements;
    const previous = records.get(body);
    const replacementText = String(replacement ?? '');
    if (previous && body.contains(previous.appliedNode) && previous.appliedNode.nodeValue === replacementText) {
      if (body.childNodes.length === 1) return;
      const original = HOST_DOC.createDocumentFragment();
      for (const child of [...body.childNodes]) {
        if (child === previous.appliedNode) original.appendChild(previous.original);
        else original.appendChild(child);
      }
      const appliedNode = HOST_DOC.createTextNode(replacementText);
      body.replaceChildren(appliedNode);
      body.setAttribute('data-tle-mask-floor', 'true');
      records.set(body, { original, appliedNode });
      return;
    }
    if (previous) records.delete(body);
    const original = HOST_DOC.createDocumentFragment();
    while (body.firstChild) original.appendChild(body.firstChild);
    const appliedNode = HOST_DOC.createTextNode(replacementText);
    body.appendChild(appliedNode);
    body.setAttribute('data-tle-mask-floor', 'true');
    records.set(body, { original, appliedNode });
  }

  function maskHeroRestoreFloorReplacement(body) {
    const records = state.chatTools.maskHero.floorElements;
    const record = records.get(body);
    if (!record) {
      body?.removeAttribute?.('data-tle-mask-floor');
      return;
    }
    if (body && record.appliedNode && [...body.childNodes].includes(record.appliedNode)) {
      const before = [];
      const after = [];
      let passed = false;
      for (const child of [...body.childNodes]) {
        if (child === record.appliedNode) { passed = true; continue; }
        (passed ? after : before).push(child);
      }
      body.replaceChildren(...before, record.original, ...after);
    }
    body?.removeAttribute?.('data-tle-mask-floor');
    records.delete(body);
  }

  function maskHeroRestoreMessage(message) {
    if (!message) return;
    const name = message.querySelector('.mes_block > .ch_name .name_text');
    if (name) maskHeroRestoreNameReplacement(name);
    const body = message.querySelector('.mes_text');
    if (body) {
      if (body.hasAttribute('data-tle-mask-floor')) maskHeroRestoreFloorReplacement(body);
      maskHeroRestoreTextNodes(body);
    }
    for (const img of message.querySelectorAll('.mesAvatarWrapper img, .avatar img')) maskHeroRestoreImage(img);
  }

  function maskHeroProcessChat(targetMessages = null, scopeChangeCount = 0) {
    const incremental = targetMessages instanceof Set && targetMessages.size <= 64 && scopeChangeCount <= 32;
    const run = () => maskHeroProcessChatImpl(targetMessages, scopeChangeCount);
    const label = incremental ? 'session.mask.incremental' : 'session.mask.full-chat-scan';
    return performanceSampler?.measure ? performanceSampler.measure(label, run) : run();
  }

  function maskHeroProcessChatImpl(targetMessages = null, scopeChangeCount = 0) {
    const runtime = state.chatTools.maskHero;
    const config = runtime.appliedConfig;
    if (!maskHeroEnabled || !config) return;
    const context = getActiveChatActionContext();
    if (!context || (runtime.appliedChatKey && context.chatKey !== runtime.appliedChatKey)) {
      maskHeroClearEffects();
      maskHeroSetStatus('已切换或离开聊天，打码效果已自动卸除。');
      return;
    }
    const chat = HOST_DOC.getElementById('chat');
    if (!chat) return;

    const globalScope = config.globalScope || { mode: 'all' };
    const bodyRule = config.bodyRule || { enabled: false, replace: '[正文已隐藏]' };
    const floorRules = Array.isArray(config.floorRules) ? config.floorRules : [];
    const textRules = Array.isArray(config.textRules) ? config.textRules : [];
    let pending = targetMessages instanceof Set ? new Set(targetMessages) : null;
    if (pending && (pending.size > 64 || scopeChangeCount > 32)) pending = null;

    const latestMode = globalScope.mode === 'latest';
    let allMessages = null;
    let messages;
    let indexByMessage = null;

    if (pending === null) {
      allMessages = maskHeroRebuildMessageOrder(chat);
      messages = allMessages;
      if (latestMode) {
        const count = Math.max(1, Number(globalScope.count) || 5);
        runtime.latestScopeMessages = new Set(allMessages.slice(Math.max(0, allMessages.length - count)));
      } else {
        runtime.latestScopeMessages.clear();
      }
    } else if (latestMode) {
      const hadCachedOrder = runtime.orderedChat === chat &&
        Array.isArray(runtime.orderedMessages) && runtime.messageIndexes;
      allMessages = maskHeroGetMessageOrder(chat);
      if (!hadCachedOrder) {
        messages = allMessages;
        const count = Math.max(1, Number(globalScope.count) || 5);
        runtime.latestScopeMessages = new Set(allMessages.slice(Math.max(0, allMessages.length - count)));
      } else {
        indexByMessage = runtime.messageIndexes;
        const selected = new Set([...pending].filter(message => indexByMessage.has(message)));
        if (scopeChangeCount > 0) {
          const count = Math.max(1, Number(globalScope.count) || 5);
          const scopeStart = Math.max(0, allMessages.length - count);
          const nextScopeMessages = new Set(allMessages.slice(scopeStart));
          for (const message of runtime.latestScopeMessages) {
            if (!nextScopeMessages.has(message)) selected.add(message);
          }
          for (const message of nextScopeMessages) {
            if (!runtime.latestScopeMessages.has(message)) selected.add(message);
          }
          runtime.latestScopeMessages = nextScopeMessages;
        }
        messages = [...selected];
      }
    } else {
      runtime.latestScopeMessages.clear();
      messages = [...pending].filter(message => chat.contains(message) && maskHeroMessageKind(message));
    }

    const totalMessages = latestMode ? (allMessages?.length || 0) : 0;
    for (let messageIndex = 0; messageIndex < messages.length; messageIndex++) {
      const message = messages[messageIndex];
      const kind = maskHeroMessageKind(message);
      if (!kind) continue;
      const currentIndex = latestMode
        ? (indexByMessage ? indexByMessage.get(message) : messageIndex)
        : 0;
      if (latestMode && currentIndex === undefined) continue;
      const inScope = maskHeroIsWithinScope(globalScope, message, currentIndex, totalMessages);
      const nameReplacement = kind === 'user' ? config.userName : config.charName;
      const name = message.querySelector('.mes_block > .ch_name .name_text');
      if (name) {
        if (inScope && nameReplacement) maskHeroApplyNameReplacement(name, nameReplacement);
        else maskHeroRestoreNameReplacement(name);
      }

      const floor = Number(message.getAttribute('mesid') ?? message.dataset.mesid);
      const floorRule = floorRules.find(rule => Number(rule.floor) === floor);
      const body = message.querySelector('.mes_text');
      if (body) {
        if (!inScope) {
          if (body.hasAttribute('data-tle-mask-floor')) maskHeroRestoreFloorReplacement(body);
          maskHeroRestoreTextNodes(body);
        } else if (floorRule) {
          maskHeroApplyFloorReplacement(body, floorRule.replace);
        } else if (bodyRule.enabled) {
          maskHeroApplyFloorReplacement(body, bodyRule.replace);
        } else {
          if (body.hasAttribute('data-tle-mask-floor')) maskHeroRestoreFloorReplacement(body);
          if (textRules.length) {
            const walker = HOST_DOC.createTreeWalker(body, HOST_WIN.NodeFilter.SHOW_TEXT);
            let node;
            while ((node = walker.nextNode())) maskHeroApplyTextNode(node, textRules);
          } else {
            maskHeroRestoreTextNodes(body);
          }
        }
      }

      const avatarUrl = inScope ? runtime.objectUrls.get(kind) : '';
      const avatars = [...message.querySelectorAll('.mesAvatarWrapper img, .avatar img')];
      if (avatarUrl) {
        for (const img of avatars) maskHeroApplyImage(img, avatarUrl);
      } else {
        for (const img of avatars) maskHeroRestoreImage(img);
      }
    }
  }

  function maskHeroRebuildMessageOrder(chat) {
    const runtime = state.chatTools.maskHero;
    const selector = runtime.appliedChatKey === 'welcome' ? '.mes[mesid="0"]' : '.mes';
    const messages = [...chat.querySelectorAll(selector)].filter(message => maskHeroMessageKind(message));
    runtime.orderedChat = chat;
    runtime.orderedMessages = messages;
    runtime.messageIndexes = new Map(messages.map((message, index) => [message, index]));
    return messages;
  }

  function maskHeroGetMessageOrder(chat) {
    const runtime = state.chatTools.maskHero;
    if (runtime.orderedChat !== chat || !Array.isArray(runtime.orderedMessages) || !runtime.messageIndexes) {
      return maskHeroRebuildMessageOrder(chat);
    }
    return runtime.orderedMessages;
  }

  function maskHeroRemoveOrderedMessage(message) {
    const runtime = state.chatTools.maskHero;
    const index = runtime.messageIndexes.get(message);
    if (index === undefined) return;
    runtime.orderedMessages.splice(index, 1);
    runtime.messageIndexes.delete(message);
    for (let current = index; current < runtime.orderedMessages.length; current++) {
      runtime.messageIndexes.set(runtime.orderedMessages[current], current);
    }
  }

  function maskHeroInsertOrderedMessage(message, chat) {
    const runtime = state.chatTools.maskHero;
    if (!message || !chat.contains(message) || !maskHeroMessageKind(message)) return;
    if (runtime.messageIndexes.has(message)) maskHeroRemoveOrderedMessage(message);
    const ordered = runtime.orderedMessages;
    let low = 0;
    let high = ordered.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      const relation = ordered[middle].compareDocumentPosition(message);
      if (relation & HOST_WIN.Node.DOCUMENT_POSITION_FOLLOWING) low = middle + 1;
      else high = middle;
    }
    ordered.splice(low, 0, message);
    for (let current = low; current < ordered.length; current++) {
      runtime.messageIndexes.set(ordered[current], current);
    }
  }

  function maskHeroUpdateMessageOrder(chat, addedMessages, removedMessages) {
    const runtime = state.chatTools.maskHero;
    if (runtime.orderedChat !== chat || !Array.isArray(runtime.orderedMessages) || !runtime.messageIndexes) return;
    for (const message of removedMessages) maskHeroRemoveOrderedMessage(message);
    const candidates = new Set();
    for (const message of addedMessages) if (chat.contains(message)) candidates.add(message);
    for (const message of removedMessages) if (chat.contains(message)) candidates.add(message);
    const sorted = [...candidates].sort((left, right) => {
      if (left === right) return 0;
      return left.compareDocumentPosition(right) & HOST_WIN.Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    for (const message of sorted) maskHeroInsertOrderedMessage(message, chat);
  }

  function maskHeroScheduleProcess(messages = null, scopeChangeCount = 0) {
    const runtime = state.chatTools.maskHero;
    if (!runtime.appliedConfig || state.destroyed) return;
    if (messages === null) runtime.pendingFullScan = true;
    else for (const message of messages) runtime.pendingMessages.add(message);
    runtime.pendingScopeChangeCount += Math.max(0, Number(scopeChangeCount) || 0);
    if (runtime.frame) return;
    runtime.frame = HOST_WIN.requestAnimationFrame(() => {
      runtime.frame = 0;
      const fullScan = runtime.pendingFullScan ||
        runtime.pendingMessages.size > 64 || runtime.pendingScopeChangeCount > 32;
      const pending = fullScan ? null : new Set(runtime.pendingMessages);
      const pendingScopeChangeCount = runtime.pendingScopeChangeCount;
      runtime.pendingMessages.clear();
      runtime.pendingScopeChangeCount = 0;
      runtime.pendingFullScan = false;
      maskHeroProcessChat(pending, pendingScopeChangeCount);
    });
  }

  function maskHeroBindChatEvents() {
    const runtime = state.chatTools.maskHero;
    if (runtime.listeners.length || signal.aborted) return;
    const unsubscribe = chatContext.subscribeLifecycle(event => {
      if (!runtime.appliedConfig) return;
      const type = event?.type || '';
      if (!['chat-changed', 'chat-loaded', 'chat-root-changed'].includes(type)) return;
      if (runtime.appliedChatKey === 'welcome' && getActiveChatActionContext()?.welcome) return;
      const chatKey = event?.chatKey || '';
      if (!chatKey || chatKey !== runtime.appliedChatKey) {
        maskHeroClearEffects();
        maskHeroSetStatus('聊天已切换，原聊天的打码效果已自动卸除。');
      }
    });
    if (typeof unsubscribe === 'function') runtime.listeners.push({ unsubscribe });
  }

  function maskHeroObserveChat() {
    const runtime = state.chatTools.maskHero;
    runtime.observer?.disconnect();
    runtime.observer = null;
    maskHeroBindChatEvents();
    const chat = HOST_DOC.getElementById('chat');
    if (!chat) return;

    const collectMessages = (node, target) => {
      if (!node || node.nodeType !== 1) return 0;
      let count = 0;
      const addMessage = message => {
        if (!maskHeroMessageKind(message)) return;
        if (!target.has(message)) {
          target.add(message);
          count++;
        }
      };
      if (node.matches?.('.mes')) addMessage(node);
      node.querySelectorAll?.('.mes').forEach(addMessage);
      return count;
    };

    const onMaskChatMutations = records => {
      if (!runtime.appliedConfig || state.destroyed) return;
      const changedMessages = new Set();
      const addedMessages = new Set();
      const removedMessages = new Set();
      let scopeChangeCount = 0;
      for (const record of records) {
        const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        const message = target?.closest?.('.mes');
        if (message && maskHeroMessageKind(message)) changedMessages.add(message);
        if (record.type !== 'childList') continue;
        for (const node of record.addedNodes) scopeChangeCount += collectMessages(node, addedMessages);
        for (const node of record.removedNodes) scopeChangeCount += collectMessages(node, removedMessages);
      }

      for (const message of addedMessages) changedMessages.add(message);
      maskHeroUpdateMessageOrder(chat, addedMessages, removedMessages);

      for (const message of removedMessages) {
        if (!chat.contains(message)) {
          maskHeroRestoreMessage(message);
          changedMessages.delete(message);
        } else {
          changedMessages.add(message);
        }
      }

      if (changedMessages.size || scopeChangeCount) {
        maskHeroScheduleProcess(changedMessages, scopeChangeCount);
      }
    };

    runtime.observer = new HOST_WIN.MutationObserver(
      performanceSampler?.wrapObserver('session.mask.chat', onMaskChatMutations) || onMaskChatMutations
    );
    const observed = runtime.appliedChatKey === 'welcome' ? runtime.orderedMessages[0] : chat;
    if (observed) runtime.observer.observe(observed, {
      subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['src', 'srcset'],
    });
  }

  function maskHeroClearEffects() {
    const runtime = state.chatTools.maskHero;
    runtime.applyGeneration += 1;
    runtime.observer?.disconnect();
    runtime.observer = null;
    if (runtime.frame) HOST_WIN.cancelAnimationFrame(runtime.frame);
    runtime.frame = 0;
    runtime.pendingMessages?.clear();
    runtime.pendingScopeChangeCount = 0;
    runtime.pendingFullScan = false;
    runtime.orderedChat = null;
    runtime.orderedMessages.length = 0;
    runtime.messageIndexes.clear();
    runtime.latestScopeMessages.clear();
    for (const listener of runtime.listeners.splice(0)) {
      try {
        if (typeof listener.unsubscribe === 'function') listener.unsubscribe();
        else if (typeof listener.source?.removeListener === 'function') listener.source.removeListener(listener.type, listener.handler);
        else listener.source?.off?.(listener.type, listener.handler);
      } catch {}
    }
    for (const [node, record] of runtime.textNodes) {
      if (node && node.nodeValue === record.applied) node.nodeValue = record.original;
    }
    runtime.textNodes.clear();
    for (const element of [...runtime.nameElements.keys()]) maskHeroRestoreNameReplacement(element);
    runtime.nameElements.clear();
    for (const element of [...runtime.floorElements.keys()]) maskHeroRestoreFloorReplacement(element);
    runtime.floorElements.clear();
    for (const img of [...runtime.imageElements.keys()]) maskHeroRestoreImage(img);
    runtime.imageElements.clear();
    for (const url of runtime.objectUrls.values()) {
      try { HOST_WIN.URL.revokeObjectURL(url); } catch {}
    }
    runtime.objectUrls.clear();
    runtime.appliedConfig = null;
    runtime.appliedChatKey = '';
  }

  async function maskHeroApplyDraft() {
    if (!maskHeroEnabled) throw new Error('请先在 TLE 引擎面板启用伪装侠。');
    const draft = maskHeroReadDraftFromUI();
    maskHeroValidateDraft(draft);
    const context = getActiveChatActionContext();
    const chat = HOST_DOC.getElementById('chat');
    if (!context || !chat || Boolean(dialog) !== Boolean(context.welcome)) {
      throw new Error('页面已切换，请重新打开伪装侠。');
    }
    if (context.welcome) {
      const assistant = [...chat.querySelectorAll('.mes[mesid="0"]')].find(isWelcomeAssistant);
      if (!assistant) throw new Error('欢迎助手尚未显示，请稍后再试。');
      if (!maskHeroIsWithinScope(draft.globalScope, assistant, 0, 1)) {
        throw new Error('欢迎助手是第 0 楼，请将应用范围设为包含第 0 楼。');
      }
    }
    maskHeroClearEffects();
    const applyGeneration = state.chatTools.maskHero.applyGeneration;
    try {
      for (const type of context.welcome ? ['char'] : ['user', 'char']) {
        const assetId = draft.avatarAssets?.[type];
        if (!assetId) continue;
        const asset = await maskHeroGetAsset(assetId);
        if (!maskHeroEnabled || state.chatTools.maskHero.applyGeneration !== applyGeneration) {
          throw new Error('伪装侠状态已改变，已取消旧的应用操作。');
        }
        if (!asset?.blob) throw new Error((type === 'user' ? 'User' : 'Char') + ' 头像文件不存在，请重新选择图片。');
        const url = HOST_WIN.URL.createObjectURL(asset.blob);
        state.chatTools.maskHero.objectUrls.set(type, url);
      }
      const latestContext = getActiveChatActionContext();
      if (!maskHeroEnabled || state.chatTools.maskHero.applyGeneration !== applyGeneration ||
          !latestContext || latestContext.chatKey !== context.chatKey || latestContext.welcome !== context.welcome) {
        throw new Error('伪装侠状态或当前聊天已改变，已取消旧的应用操作。');
      }
      state.chatTools.maskHero.appliedConfig = {
        ...draft,
        globalScope: { ...(draft.globalScope || maskHeroCreateEmptyDraft().globalScope) },
        bodyRule: { ...(draft.bodyRule || maskHeroCreateEmptyDraft().bodyRule) },
        floorRules: draft.floorRules.map(rule => ({ ...rule })),
        textRules: draft.textRules.map(rule => ({ ...rule })),
      };
      state.chatTools.maskHero.appliedChatKey = context.chatKey || '';
      maskHeroProcessChat();
      maskHeroObserveChat();
      maskHeroSetStatus(context.welcome ? '已应用到欢迎助手，进入聊天后自动卸除。'
        : '已应用到当前聊天。原始聊天数据未修改；切换聊天会自动卸除。');
    } catch (error) {
      if (runtime.applyGeneration === applyGeneration) maskHeroClearEffects();
      throw error;
    }
  }

  async function maskHeroSavePlan() {
    const draft = maskHeroReadDraftFromUI();
    maskHeroValidateDraft(draft);
    const name = String(draft.name || '').trim();
    if (!name) throw new Error('请先填写方案名称。');
    if (name.length > 40) throw new Error('方案名称最多 40 个字符。');
    let plan = maskHeroRuntime.plans.find(item => item.id === maskHeroRuntime.selectedPlanId);
    if (!plan && maskHeroRuntime.plans.length >= 30) throw new Error('最多保存 30 套打码方案。');
    const id = plan?.id || ('mask-plan-' + (HOST_WIN.crypto?.randomUUID?.() || Date.now().toString(36)));
    plan = { ...draft, id, name };
    const next = maskHeroNormalizePlan(plan);
    if (!next) throw new Error('方案内容无效。');
    if (maskHeroRuntime.selectedPlanId) {
      const index = maskHeroRuntime.plans.findIndex(item => item.id === maskHeroRuntime.selectedPlanId);
      if (index >= 0) maskHeroRuntime.plans[index] = next;
      else maskHeroRuntime.plans.push(next);
    } else maskHeroRuntime.plans.push(next);
    maskHeroRuntime.selectedPlanId = id;
    maskHeroRuntime.draft = {
      ...next,
      globalScope: { ...(next.globalScope || maskHeroCreateEmptyDraft().globalScope) },
      bodyRule: { ...(next.bodyRule || maskHeroCreateEmptyDraft().bodyRule) },
      floorRules: next.floorRules.map(rule => ({ ...rule })),
      textRules: next.textRules.map(rule => ({ ...rule })),
      avatarAssets: { ...next.avatarAssets },
      avatarNames: { ...next.avatarNames },
    };
    maskHeroPersistPlans();
    maskHeroRenderPage();
    maskHeroSetStatus('方案「' + name + '」已保存。');
    void maskHeroCleanupUnusedAssets();
  }

  async function maskHeroDeleteSelectedPlan() {
    maskHeroRuntime.applyGeneration += 1;
    const id = maskHeroRuntime.selectedPlanId;
    if (!id) throw new Error('请先选择要删除的方案。');
    const plan = maskHeroRuntime.plans.find(item => item.id === id);
    maskHeroRuntime.plans = maskHeroRuntime.plans.filter(item => item.id !== id);
    maskHeroPersistPlans();
    if (state.chatTools.maskHero.appliedConfig && state.chatTools.maskHero.appliedConfig.id === id) maskHeroClearEffects();
    maskHeroRuntime.selectedPlanId = '';
    maskHeroRuntime.scopeExpanded = false;
    maskHeroRuntime.draft = maskHeroCreateEmptyDraft();
    maskHeroRenderPage();
    maskHeroSetStatus('方案「' + (plan?.name || '') + '」已删除；其他方案不受影响。');
    void maskHeroCleanupUnusedAssets();
  }

  function maskHeroAddRule(type) {
    maskHeroRuntime.applyGeneration += 1;
    maskHeroReadDraftFromUI();
    if (type === 'floor') maskHeroRuntime.draft.floorRules.push({ floor: '', replace: '' });
    if (type === 'text') maskHeroRuntime.draft.textRules.push({ find: '', replace: '', regex: false, caseInsensitive: false });
    maskHeroRenderPage();
  }

  function maskHeroRemoveRule(type, index) {
    maskHeroRuntime.applyGeneration += 1;
    maskHeroReadDraftFromUI();
    if (type === 'floor') maskHeroRuntime.draft.floorRules.splice(index, 1);
    if (type === 'text') maskHeroRuntime.draft.textRules.splice(index, 1);
    maskHeroRenderPage();
  }

  function mountPage(container) {
    // The registry owns this page section and its data-chat-tools-page identity.
    // Render directly into it: a nested "mask" page would be hidden by setActive("session.mask").
    const page = container;
    page.classList.add('tle-chat-tools-page');
    page.dataset.chatToolsPage = PAGE_ID;
    const description = maskHeroCreateNode('small', 'tle-mask-hero-description', '自定义聊天显示层：替换名称与正文、覆盖头像；支持多方案保存，卸除后恢复原显示。');
    const root = HOST_DOC.createElement('div');
    root.className = 'tle-mask-hero-root';
    root.dataset.maskHeroRoot = '';
    editor = root;
    page.replaceChildren(description, root);
    let style = HOST_DOC.getElementById(STYLE_ID);
    if (style) style.remove();
    style = HOST_DOC.createElement('style');
    style.id = STYLE_ID;
    style.textContent = STYLE_TEXT;
    (HOST_DOC.head || HOST_DOC.documentElement).appendChild(style);
    pageRoot = page;
    const onClick = event => {
      const actionButton = event.target?.closest?.('[data-mask-hero-action]');
      if (!actionButton || !root.contains(actionButton)) return;
      event.preventDefault(); event.stopPropagation();
      const action = actionButton.dataset.maskHeroAction;
      const index = Number(actionButton.dataset.index);
      if (action === 'toggle-scope') {
        const scope = root.querySelector('[data-mask-scope-panel]');
        const expanded = Boolean(scope?.hidden);
        maskHeroRuntime.scopeExpanded = expanded;
        if (scope) scope.hidden = !expanded;
        actionButton.setAttribute('aria-expanded', String(expanded));
        return;
      }
      if (action === 'apply') void maskHeroApplyDraft().catch(error => maskHeroSetStatus(error?.message || '应用打码方案失败。'));
      else if (action === 'restore') { maskHeroClearEffects(); maskHeroSetStatus('已卸除伪装，原始显示已恢复。'); }
      else if (action === 'save') void maskHeroSavePlan().catch(error => maskHeroSetStatus(error?.message || '保存方案失败。'));
      else if (action === 'delete') void maskHeroDeleteSelectedPlan().catch(error => maskHeroSetStatus(error?.message || '删除方案失败。'));
      else if (action === 'add-floor') maskHeroAddRule('floor');
      else if (action === 'add-text') maskHeroAddRule('text');
      else if (action === 'remove-floor') maskHeroRemoveRule('floor', index);
      else if (action === 'remove-text') maskHeroRemoveRule('text', index);
      else if (action === 'upload-avatar') {
        const type = actionButton.dataset.avatarType;
        if (['user', 'char'].includes(type)) root.querySelector('[data-mask-avatar-type="' + type + '"]')?.click();
      } else if (action === 'use-avatar') {
        void maskHeroUseRecentAsset(actionButton.dataset.assetId, actionButton.dataset.avatarType)
          .catch(error => maskHeroSetStatus(error?.message || '复用历史头像失败。'));
      } else if (action === 'clear-avatar') {
        maskHeroReadDraftFromUI();
        const type = actionButton.dataset.avatarType;
        if (['user', 'char'].includes(type)) {
          maskHeroRuntime.draft.avatarAssets[type] = '';
          maskHeroRuntime.draft.avatarNames[type] = '';
          maskHeroRenderPage();
          maskHeroSetStatus((type === 'user' ? 'User' : 'Char') + ' 头像覆盖已清除；保存方案后生效。');
        }
      }
    };
    const onChange = event => {
      const target = event.target;
      const avatarInput = target?.closest?.('[data-mask-avatar-type]');
      if (avatarInput) { void maskHeroHandleAvatarInput(avatarInput); return; }
      const planSelect = target?.closest?.('[data-mask-plan-select]');
      if (planSelect) { maskHeroLoadSelectedPlan(planSelect.value); return; }
      const scopeMode = target?.closest?.('[data-mask-global-scope-field="mode"]');
      if (scopeMode) {
        maskHeroReadDraftFromUI();
        const countWrap = root.querySelector('[data-mask-global-scope-count-wrap]');
        const rangeWrap = root.querySelector('[data-mask-global-scope-range-wrap]');
        if (countWrap) countWrap.hidden = scopeMode.value !== 'latest';
        if (rangeWrap) rangeWrap.hidden = scopeMode.value !== 'range';
      }
    };
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    maskHeroSyncTabVisibility();
    maskHeroRenderPage();
    return () => {
      root.removeEventListener('click', onClick);
      root.removeEventListener('change', onChange);
      closeWelcomeEditor();
      editor = null;
      style?.remove();
      if (pageRoot === page) pageRoot = null;
    };
  }

  function setEnabled(enabled) {
    if (destroyed) return false;
    maskHeroEnabled = Boolean(enabled);
    try { host.setLegacyStorageItem(ENABLED_STORAGE_KEY, String(maskHeroEnabled)); } catch {}
    maskHeroSyncTabVisibility();
    watchWelcome();
    if (!maskHeroEnabled) {
      maskHeroClearEffects();
      maskHeroRuntime.status = '伪装侠已关闭；已保存方案保留。';
    } else {
      maskHeroRuntime.status = '选择或编辑方案后，点击「应用」即可预览。';
      maskHeroRenderPage();
    }
    return maskHeroEnabled;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    state.destroyed = true;
    watchWelcome();
    maskHeroClearEffects();
    maskHeroClearAssetHistoryPreviews();
    unregisterPage?.();
    unregisterPage = null;
    pageRoot?.remove();
    pageRoot = null;
  }

  unregisterPage = registry.register({
    id: PAGE_ID, label: '伪装侠', order: 40, visible: maskHeroEnabled,
    mount: mountPage,
    onActivate() { maskHeroRenderPage(); },
  });
  watchWelcome();
  const unmaskBeforeNativeEdit = event => {
    if (!runtime.appliedConfig) return;
    if (event.target?.closest?.('#chat .mes_edit, #chat .mes_edit_button, #chat [data-mes-edit]')) {
      maskHeroClearEffects();
      maskHeroSetStatus('已进入酒馆原生编辑，打码效果已临时卸除。');
    }
  };
  HOST_DOC.addEventListener('pointerdown', unmaskBeforeNativeEdit, { capture: true, signal });
  HOST_DOC.addEventListener('click', unmaskBeforeNativeEdit, { capture: true, signal });
  signal.addEventListener('abort', destroy, { once: true });

  return {
    dispose: destroy,
    api: Object.freeze({
      version: '1.0.0',
      setEnabled,
      getStatus: () => Object.freeze({
        enabled: maskHeroEnabled,
        planCount: maskHeroRuntime.plans.length,
        applied: Boolean(runtime.appliedConfig),
        activeChatKey: runtime.appliedChatKey || null,
      }),
    }),
    destroy,
  };
}
