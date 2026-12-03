const HIDDEN_FLOOR_GUARD_DB = 'TLEHiddenFloorGuard';
const HIDDEN_FLOOR_GUARD_STORE = 'chats';
const PAGE_ID = 'session.floor';
const STYLE_ID = 'tle-session-floor-style';
const QUICK_HIDE_AUTO_STORAGE_KEY = 'tle.sessionFloor.autoQuickHide.v1';
const QUICK_HIDE_COUNT_STORAGE_KEY = 'tle.sessionFloor.quickHideCount.v1';
const PAGE_HTML = "<div class=\"tle-chat-tools-chat-meta\" data-tle-chat-tools-chat-meta aria-live=\"polite\">正在读取当前聊天…</div>\n<div class=\"tle-chat-tools-actions\" data-tle-chat-tools-actions></div>\n<section class=\"tle-chat-tools-quick-hide\" data-tle-quick-hide>\n  <div class=\"tle-chat-tools-protection-heading tle-chat-tools-quick-hide-heading\">\n    <strong>快速隐藏</strong>\n    <label class=\"tle-chat-tools-quick-hide-auto\" for=\"tle-chat-tools-quick-hide-auto\">\n      <input id=\"tle-chat-tools-quick-hide-auto\" type=\"checkbox\" data-quick-hide-auto>\n      <span>自动隐藏</span>\n      <small>AI 响应完成后执行</small>\n    </label>\n  </div>\n  <div class=\"tle-chat-tools-action tle-chat-tools-quick-hide-action\">\n    <label for=\"tle-chat-tools-quick-hide-count\">保留最新</label>\n    <div class=\"tle-chat-tools-control\">\n      <div class=\"tle-chat-tools-quick-hide-input\">\n        <div class=\"tle-chat-tools-input-wrap\">\n          <input id=\"tle-chat-tools-quick-hide-count\" class=\"text_pole\" type=\"number\" min=\"1\" step=\"1\" inputmode=\"numeric\" autocomplete=\"off\" placeholder=\"数量\" data-quick-hide-count aria-label=\"保留最新楼层数量\">\n        </div>\n        <span class=\"tle-chat-tools-quick-hide-unit\">层</span>\n      </div>\n      <div class=\"tle-chat-tools-submit-group\">\n        <button type=\"button\" class=\"menu_button\" data-quick-hide-submit disabled>隐藏其余楼层</button>\n      </div>\n    </div>\n  </div>\n</section>\n<section class=\"tle-chat-tools-range\">\n  <div class=\"tle-chat-tools-range-heading\">\n    <div>\n      <strong>已隐藏楼层范围</strong>\n      <div class=\"tle-chat-tools-range-meta\" data-tle-hidden-meta>读取中…</div>\n    </div>\n    <button type=\"button\" class=\"menu_button\" data-chat-tools-copy disabled>\n      <i class=\"fa-regular fa-copy\" aria-hidden=\"true\"></i>\n      <span>复制范围</span>\n    </button>\n  </div>\n  <div class=\"tle-chat-tools-range-value\" data-tle-hidden-range aria-live=\"polite\">读取中…</div>\n</section>\n<section class=\"tle-chat-tools-protection\" data-tle-hidden-protection>\n  <div class=\"tle-chat-tools-protection-heading\">\n    <strong>隐藏楼层保护</strong>\n    <small data-tle-hidden-protection-status>正在连接本机保护存储…</small>\n  </div>\n  <p class=\"tle-chat-tools-protection-alert\" data-tle-hidden-protection-alert role=\"status\" hidden></p>\n  <div class=\"tle-chat-tools-protection-actions\" data-tle-hidden-protection-actions hidden>\n    <button type=\"button\" class=\"menu_button\" data-hidden-guard-action=\"restore\">恢复隐藏</button>\n    <button type=\"button\" class=\"menu_button\" data-hidden-guard-action=\"accept\">接受当前状态</button>\n  </div>\n</section>";
const STYLE_TEXT = "[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-chat-meta { display:block; min-width:0; margin:8px 0 2px; font-size:.8em; line-height:1.4; opacity:.78; overflow-wrap:anywhere; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-protection { display:flex; flex-direction:column; gap:5px; min-width:0; padding-top:8px; border-top:1px solid var(--SmartThemeBorderColor,currentColor); }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-protection-heading { display:flex; align-items:baseline; justify-content:space-between; flex-wrap:wrap; gap:3px 8px; min-width:0; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-protection-heading small { font-size:.8em; opacity:.78; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-protection-alert { margin:0; font-size:.82em; line-height:1.45; color:var(--SmartThemeQuoteColor,inherit); }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-protection-actions { display:flex; flex-wrap:wrap; gap:6px; min-width:0; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-protection [hidden] { display:none !important; }\n\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide { display:grid; gap:6px; min-width:0; padding-bottom:8px; border-bottom:1px solid var(--SmartThemeBorderColor,currentColor); }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-heading { align-items:center; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-auto { display:inline-flex; align-items:center; justify-content:flex-end; gap:4px; margin:0; font-size:.78em; line-height:1.2; white-space:nowrap; cursor:pointer; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-auto input { flex:0 0 auto; width:14px; height:14px; margin:0; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-auto small { font-size:inherit; opacity:.72; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-input { display:flex; align-items:center; gap:6px; min-width:0; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-input .tle-chat-tools-input-wrap { flex:1 1 auto; width:auto; }\n[data-chat-tools-page=\"session.floor\"] [data-quick-hide-count] { display:block; width:100%; min-width:0; max-width:none; box-sizing:border-box; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-unit { flex:0 0 auto; white-space:nowrap; }\n[data-chat-tools-page=\"session.floor\"] [data-quick-hide-submit] { min-width:3.2em; box-sizing:border-box; text-align:center; white-space:nowrap; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide [hidden] { display:none !important; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-actions {\n  display: grid;\n  gap: 10px;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-action {\n  display: grid;\n  grid-template-columns: max-content minmax(0, 1fr);\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-action > label {\n  width: max-content;\n  max-width: 100%;\n  min-width: 0;\n  margin: 0;\n  white-space: nowrap;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-control {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto;\n  align-items: center;\n  gap: 6px;\n  width: 100%;\n  min-width: 0;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-input-wrap {\n  position: relative;\n  width: 100%;\n  min-width: 0;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-range-inputs {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) 12px minmax(0, 1fr);\n  align-items: center;\n  gap: 4px;\n  min-width: 0;\n  width: 100%;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-range-separator {\n  text-align: center;\n  white-space: nowrap;\n  user-select: none;\n  pointer-events: none;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-range-help {\n  grid-column: 1 / -1;\n  min-width: 0;\n  font-size: .78em;\n  line-height: 1.35;\n  opacity: .75;\n}\n[data-chat-tools-page=\"session.floor\"] [data-chat-action-input] {\n  display: block;\n  width: 100%;\n  min-width: 0;\n  max-width: none;\n  padding-inline-end: 2.5em;\n  box-sizing: border-box;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-clear {\n  position: absolute;\n  inset-inline-end: 3px;\n  top: 50%;\n  display: grid;\n  place-items: center;\n  width: 26px;\n  min-width: 26px;\n  height: 26px;\n  min-height: 26px;\n  margin: 0;\n  padding: 0;\n  border: 0;\n  background: transparent;\n  box-shadow: none;\n  transform: translateY(-50%);\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-clear[hidden] { display: none !important; }\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-submit-group {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  gap: 4px;\n  min-width: 0;\n}\n[data-chat-tools-page=\"session.floor\"] [data-chat-action-submit] {\n  min-width: 3.2em;\n  box-sizing: border-box;\n  text-align: center;\n  white-space: nowrap;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-range {\n  display: grid;\n  gap: 7px;\n  min-width: 0;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-range-heading {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  min-width: 0;\n}\n[data-chat-tools-page=\"session.floor\"] .tle-chat-tools-range-value {\n  max-height: 150px;\n  min-width: 0;\n  overflow: auto;\n  overflow-wrap: anywhere;\n  white-space: normal;\n  user-select: text;\n}\n\n@media screen and (max-width: 600px) {\n  [data-chat-tools-page=\"session.floor\"] .tle-chat-tools-range-value { max-height: 22dvh; }\n  [data-chat-tools-page=\"session.floor\"] .tle-chat-tools-control { gap: 4px; }\n  [data-chat-tools-page=\"session.floor\"] .tle-chat-tools-submit-group { gap: 3px; }\n  [data-chat-tools-page=\"session.floor\"] [data-chat-action-submit] { min-width: 2.9em; padding-inline: 5px; }\n  [data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-action .tle-chat-tools-control { gap: 4px; }\n  [data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-action .tle-chat-tools-submit-group { gap: 3px; }\n  [data-chat-tools-page=\"session.floor\"] .tle-chat-tools-quick-hide-action [data-quick-hide-submit] { min-width: 2.9em; padding-inline: 5px; }\n}";


export const CHAT_ACTIONS = Object.freeze([
  {
    id: 'jump',
    title: '楼层跳转',
    placeholder: '输入楼层数字（mesid）',
    inputMode: 'numeric',
    maxLength: 10,
    buttons: [{ id: 'jump', label: '跳转' }],
  },
  {
    id: 'range',
    title: '楼层范围',
    placeholder: '起点',
    inputMode: 'numeric',
    maxLength: 10,
    buttons: [{ id: 'hide', label: '隐藏' }, { id: 'unhide', label: '恢复' }],
  },
]);

export function getQuickHideRange(snapshot, keepCount) {
  const chat = Array.isArray(snapshot?.chat) ? snapshot.chat : [];
  const lastMessageId = Number(snapshot?.lastMessageId);
  if (!chat.length || !Number.isSafeInteger(lastMessageId) || lastMessageId !== chat.length - 1
    || !Number.isSafeInteger(keepCount) || keepCount < 1 || keepCount >= chat.length) return null;
  const end = lastMessageId - keepCount;
  if (end < 0) return null;
  return { start: 0, end, hiddenCount: end + 1, keepCount };
}

export function getHiddenMessageRangeSummary(snapshot) {
  const indices = [];
  for (let index = 0; index < snapshot.chat.length; index++) {
    const message = snapshot.chat[index];
    if (message?.is_system === true || message?.is_system === 'true' || message?.is_system === 1) indices.push(index);
  }

  if (!indices.length) return { count: 0, text: '' };

  const ranges = [];
  let start = indices[0];
  let previous = start;
  for (let i = 1; i < indices.length; i++) {
    const current = indices[i];
    if (current === previous + 1) {
      previous = current;
      continue;
    }
    ranges.push(start === previous ? String(start) : `${start}–${previous}`);
    start = previous = current;
  }
  ranges.push(start === previous ? String(start) : `${start}–${previous}`);
  return { count: indices.length, text: ranges.join('，') };
}

export function hiddenFloorGuardIsHidden(message) {
  return message?.is_system === true || message?.is_system === 'true' || message?.is_system === 1;
}

export function hiddenFloorGuardHash(value) {
  const text = String(value ?? '');
  let first = 2166136261;
  let second = 0x9e3779b9;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second ^ code, 2246822519);
  }
  return (first >>> 0).toString(16).padStart(8, '0')
    + (second >>> 0).toString(16).padStart(8, '0') + ':' + text.length;
}

export function hiddenFloorGuardCreateFingerprints(chat) {
  const messages = Array.isArray(chat) ? chat : [];
  const base = messages.map((message, index) => {
    const extra = message?.extra && typeof message.extra === 'object' ? message.extra : {};
    const content = String(message?.mes ?? message?.message ?? '');
    return {
      index,
      genId: String(extra.gen_id ?? message?.gen_id ?? ''),
      sendDate: String(message?.send_date ?? message?.sendDate ?? extra.send_date ?? ''),
      name: String(message?.name ?? message?.name2 ?? ''),
      isUser: message?.is_user === true || message?.is_user === 'true' || message?.is_user === 1,
      contentHash: hiddenFloorGuardHash(content),
    };
  });
  return base.map((item, index) => ({
    ...item,
    prevHash: base[index - 1]?.contentHash || '',
    nextHash: base[index + 1]?.contentHash || '',
  }));
}

export function hiddenFloorGuardMatchFingerprint(record, candidates, usedIndices = new Set(), reservedGenIds = new Set()) {
  const recordGenId = String(record?.genId ?? '');
  const recordSendDate = String(record?.sendDate ?? '');
  const recordName = String(record?.name ?? '');
  const recordIsUser = typeof record?.isUser === 'boolean' ? record.isUser : null;
  const exact = [];
  const fallback = [];

  for (const candidate of candidates || []) {
    if (usedIndices.has(candidate.index)) continue;
    const candidateGenId = String(candidate?.genId ?? '');
    if (!recordGenId && candidateGenId && reservedGenIds.has(candidateGenId)) continue;
    if (recordGenId && candidateGenId) {
      if (recordGenId !== candidateGenId) continue;
      exact.push(candidate);
      continue;
    }

    const candidateSendDate = String(candidate?.sendDate ?? '');
    const candidateName = String(candidate?.name ?? '');
    const candidateIsUser = typeof candidate?.isUser === 'boolean' ? candidate.isUser : null;
    if (recordSendDate && candidateSendDate && recordSendDate !== candidateSendDate) continue;
    if (recordName && candidateName && recordName !== candidateName) continue;
    if (recordIsUser !== null && candidateIsUser !== null && recordIsUser !== candidateIsUser) continue;

    const dateMatch = Boolean(recordSendDate && candidateSendDate && recordSendDate === candidateSendDate);
    const nameMatch = Boolean(recordName && candidateName && recordName === candidateName);
    const senderMatch = recordIsUser !== null && candidateIsUser !== null && recordIsUser === candidateIsUser;
    const contentMatch = Boolean(record?.contentHash && candidate?.contentHash && record.contentHash === candidate.contentHash);
    const prevMatch = Boolean(record?.prevHash && candidate?.prevHash && record.prevHash === candidate.prevHash);
    const nextMatch = Boolean(record?.nextHash && candidate?.nextHash && record.nextHash === candidate.nextHash);
    const contextMatch = prevMatch || nextMatch;
    const score = (contentMatch ? 4 : 0) + (dateMatch ? 3 : 0)
      + (nameMatch ? 2 : 0) + (senderMatch ? 2 : 0)
      + (prevMatch ? 1 : 0) + (nextMatch ? 1 : 0);
    fallback.push({
      candidate, score, dateMatch, nameMatch, senderMatch,
      contentMatch, prevMatch, nextMatch, contextMatch,
    });
  }

  if (exact.length) {
    if (exact.length !== 1) return null;
    return { index: exact[0].index, score: 100, confidence: 'high' };
  }

  // A matching timestamp + sender + name is strong only when the content
  // or at least one adjacent message also agrees. If several messages share
  // that metadata, require a unique content-and-context match.
  const dateMatches = fallback.filter(item => item.dateMatch && item.nameMatch && item.senderMatch);
  if (dateMatches.length === 1) {
    const best = dateMatches[0];
    if (!best.contentMatch && !best.contextMatch) return null;
    return { index: best.candidate.index, score: best.score, confidence: 'high' };
  }
  if (dateMatches.length > 1) {
    const disambiguated = dateMatches.filter(item => item.contentMatch && item.contextMatch);
    const competingContext = dateMatches.some(item =>
      item.prevMatch && item.nextMatch && !disambiguated.includes(item));
    if (disambiguated.length !== 1 || competingContext) return null;
    const best = disambiguated[0];
    return { index: best.candidate.index, score: best.score, confidence: 'high' };
  }

  // Without a comparable timestamp, never rely on text alone: the sender,
  // name, exact content hash and at least one adjacent hash must agree.
  const fallbackMatches = fallback.filter(item =>
    item.nameMatch && item.senderMatch && item.contentMatch && item.contextMatch);
  if (fallbackMatches.length !== 1) return null;
  const best = fallbackMatches[0];
  return { index: best.candidate.index, score: best.score, confidence: 'high' };
}

export function hiddenFloorGuardAnalyze(records, chat) {
  const messages = Array.isArray(chat) ? chat : [];
  const candidates = hiddenFloorGuardCreateFingerprints(messages);
  const sourceRecords = Array.isArray(records) ? records : [];
  const reservedGenIds = new Set(sourceRecords
    .map(record => String(record?.genId ?? ''))
    .filter(Boolean));
  // Match records with stable generation IDs first so a weaker fallback
  // record cannot claim the candidate belonging to an exact-ID record.
  const orderedRecords = sourceRecords.slice().sort((a, b) =>
    Number(Boolean(b?.genId)) - Number(Boolean(a?.genId)));
  const usedIndices = new Set();
  const stillHidden = [];
  const lost = [];
  const missing = [];
  for (const record of orderedRecords) {
    const match = hiddenFloorGuardMatchFingerprint(record, candidates, usedIndices, reservedGenIds);
    if (!match || match.confidence !== 'high') {
      missing.push(record);
      continue;
    }
    usedIndices.add(match.index);
    const entry = {
      record,
      recordId: String(record?.recordId || ''),
      index: match.index,
      score: match.score,
      confidence: match.confidence,
    };
    if (hiddenFloorGuardIsHidden(messages[match.index])) stillHidden.push(entry);
    else lost.push(entry);
  }
  const newHidden = candidates.filter(candidate =>
    hiddenFloorGuardIsHidden(messages[candidate.index]) && !usedIndices.has(candidate.index));
  return { candidates, stillHidden, lost, missing, newHidden };
}

export function hiddenFloorGuardGroupRanges(indices) {
  const sorted = [...new Set((indices || []).map(Number).filter(Number.isSafeInteger))]
    .sort((a, b) => a - b);
  if (!sorted.length) return [];
  const ranges = [];
  let start = sorted[0];
  let end = start;
  for (let index = 1; index < sorted.length; index++) {
    const current = sorted[index];
    if (current === end + 1) {
      end = current;
      continue;
    }
    ranges.push({ start, end });
    start = end = current;
  }
  ranges.push({ start, end });
  return ranges;
}

export function hiddenFloorGuardSelectRecoveryBatch(records, chat, targetRecordIds) {
  const ids = [...new Set((targetRecordIds || []).map(value => String(value || '')).filter(Boolean))];
  const analysis = hiddenFloorGuardAnalyze(records, chat);
  const stillHiddenById = new Map();
  const lostById = new Map();
  const duplicateIds = new Set();

  for (const item of analysis.stillHidden) {
    if (!item.recordId) continue;
    if (stillHiddenById.has(item.recordId)) duplicateIds.add(item.recordId);
    else stillHiddenById.set(item.recordId, item);
  }
  for (const item of analysis.lost) {
    if (!item.recordId) continue;
    if (lostById.has(item.recordId)) duplicateIds.add(item.recordId);
    else lostById.set(item.recordId, item);
  }

  const missingIds = ids.filter(id =>
    duplicateIds.has(id) || (stillHiddenById.has(id) && lostById.has(id))
    || (!stillHiddenById.has(id) && !lostById.has(id)));
  if (missingIds.length) {
    return { ok: false, complete: false, missingIds, completedIds: [], range: null, entries: [] };
  }

  const completedIds = ids.filter(id => stillHiddenById.has(id));
  const pendingEntries = ids
    .map(id => lostById.get(id))
    .filter(Boolean)
    .sort((a, b) => a.index - b.index);

  if (!pendingEntries.length) {
    return { ok: true, complete: true, missingIds: [], completedIds: ids, range: null, entries: [] };
  }

  // Only return the first contiguous run. The caller must re-read the live
  // chat and recompute after every native command; old floor numbers expire.
  const range = hiddenFloorGuardGroupRanges(pendingEntries.map(item => item.index))[0];
  const entries = pendingEntries.filter(item => item.index >= range.start && item.index <= range.end);
  if (entries.length !== range.end - range.start + 1) {
    return { ok: false, complete: false, missingIds: ids, completedIds: [], range: null, entries: [] };
  }
  return { ok: true, complete: false, missingIds: [], completedIds, range, entries };
}

export function hiddenFloorGuardCreateRecord(fingerprint) {
  const savedAt = Date.now();
  const entropy = String(savedAt) + ':' + String(Math.random());
  const identity = [
    fingerprint.genId, fingerprint.sendDate, fingerprint.name,
    fingerprint.isUser, fingerprint.contentHash, fingerprint.prevHash,
    fingerprint.nextHash, fingerprint.index, entropy,
  ].join('|');
  return { ...fingerprint, recordId: 'hidden-' + hiddenFloorGuardHash(identity), savedAt };
}

export function parseChatActionRangePaste(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;

  let match = text.match(/^(\d+)$/);
  if (match) {
    const floor = Number(match[1]);
    if (!Number.isSafeInteger(floor)) return { error: '楼层编号超出有效范围。' };
    return { start: String(floor), end: String(floor) };
  }

  match = text.match(/^(\d+)\s*[-‐‑‒–—―－−]\s*(\d+)$/u);
  if (match) {
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) {
      return { error: '楼层编号超出有效范围。' };
    }
    if (start > end) return { error: '起始楼层不能大于结束楼层。' };
    return { start: String(start), end: String(end) };
  }

  const compact = text.replace(/\s+/g, '');
  if (/^\d+(?:[-‐‑‒–—―－−]\d+)?(?:[,，;；]\d+(?:[-‐‑‒–—―－−]\d+)?)+$/u.test(compact)) {
    return { error: '复制内容包含多个不连续范围；当前输入框一次只能处理一段，请逐段输入。' };
  }
  return null;
}

export function bindChatActionRangePaste(targetInput, startInput, endInput, notify = () => {}, EventCtor = targetInput?.ownerDocument?.defaultView?.Event) {
  if (!targetInput?.addEventListener) return () => {};
  const handler = event => {
    const parsed = parseChatActionRangePaste(event.clipboardData?.getData('text/plain') || '');
    if (!parsed) return;
    if (parsed.error) {
      event.preventDefault();
      notify('info', parsed.error);
      return;
    }
    event.preventDefault();
    startInput.value = String(parsed.start);
    endInput.value = String(parsed.end);
    if (EventCtor) {
      startInput.dispatchEvent(new EventCtor('input', { bubbles: true }));
      endInput.dispatchEvent(new EventCtor('input', { bubbles: true }));
    }
  };
  targetInput.addEventListener('paste', handler);
  return () => targetInput.removeEventListener('paste', handler);
}


export default function createSessionFloorModule(context) {
  const signal = context?.signal;
  const hostWindow = context?.host?.window;
  const hostDocument = context?.host?.document;
  const performanceSampler = hostWindow?.__TLE_PERFORMANCE_SAMPLER_V1__ || null;
  const registry = context?.services?.get?.('session-pages');
  const chatContext = context?.services?.get?.('chat-context');
  const sessionParent = context?.modules?.getAPI?.('session');

  if (!signal || signal.aborted) throw new Error('Session Floor requires an active module AbortSignal.');
  if (!hostWindow || !hostDocument) throw new Error('Session Floor requires host window and document permissions.');
  if (!registry?.register || !chatContext?.getActive || !chatContext?.executeSlashCommand || !chatContext?.subscribeLifecycle) {
    throw new Error('Session Floor requires session-pages and chat-context API v2 services.');
  }
  if (!sessionParent) throw new Error('Session Floor must run as a child of the Session parent module.');

  const guardState = {
    db: null,
    dbPromise: null,
    observer: null,
    observedChat: null,
    frame: 0,
    unsubscribeLifecycle: null,
    generation: 0,
    busy: false,
    quickHideBusy: false,
    autoHideEventSource: null,
    autoHideEventListeners: [],
    suppress: false,
    status: 'idle',
    error: '',
    pending: null,
    records: [],
    lastVerifiedAt: 0,
    currentChatKey: '',
    lastNoticeKey: '',
    started: false,
    stopped: false,
  };

  let pageRoot = null;
  let currentChatKey = '';
  let pageStyle = null;
  let disposed = false;
  let unregisterPage = null;
  let quickHideAutoEnabled = false;
  let quickHideKeepCount = null;
  let lastAutoHideMessageId = -1;
  let pendingAutoQuickHideChatKey = null;

  try {
    quickHideAutoEnabled = hostWindow.localStorage.getItem(QUICK_HIDE_AUTO_STORAGE_KEY) === 'true';
  } catch {}
  try {
    const storedCount = String(hostWindow.localStorage.getItem(QUICK_HIDE_COUNT_STORAGE_KEY) || '').trim();
    const parsedCount = Number(storedCount);
    quickHideKeepCount = /^\d+$/.test(storedCount) && Number.isSafeInteger(parsedCount) && parsedCount > 0
      ? parsedCount : null;
  } catch {}

  function persistQuickHideAutoEnabled() {
    try { hostWindow.localStorage.setItem(QUICK_HIDE_AUTO_STORAGE_KEY, quickHideAutoEnabled ? 'true' : 'false'); } catch {}
  }

  function persistQuickHideKeepCount() {
    try {
      if (Number.isSafeInteger(quickHideKeepCount) && quickHideKeepCount > 0) {
        hostWindow.localStorage.setItem(QUICK_HIDE_COUNT_STORAGE_KEY, String(quickHideKeepCount));
      } else {
        hostWindow.localStorage.removeItem(QUICK_HIDE_COUNT_STORAGE_KEY);
      }
    } catch {}
  }

  function notify(kind, message) {
    const text = String(message || '');
    const toast = hostWindow.toastr?.[kind];
    if (typeof toast === 'function') {
      try { toast.call(hostWindow.toastr, text, '楼层侠'); return; } catch {}
    }
    const method = kind === 'error' ? 'error' : kind === 'warning' ? 'warn' : 'info';
    try { hostWindow.console?.[method]?.('[TLE 楼层侠] ' + text); } catch {}
  }

  function assertActive() {
    if (signal.aborted || guardState.stopped) throw new Error('楼层侠已停用，当前操作已取消。');
  }

  function getAutoHideLastMessageId(snapshot) {
    const raw = snapshot?.lastMessageId;
    const lastMessageId = Number(raw);
    if (raw !== null && raw !== undefined && Number.isSafeInteger(lastMessageId)) return lastMessageId;
    const chat = Array.isArray(snapshot?.chat) ? snapshot.chat : [];
    return chat.length - 1;
  }

  function queueAutoQuickHide(snapshot, keepCount) {
    if (guardState.quickHideBusy) {
      pendingAutoQuickHideChatKey = snapshot.chatKey;
      return;
    }

    void runQuickHide(null, null, {
      automatic: true,
      keepCount,
      expectedChatKey: snapshot.chatKey,
    }).finally(() => {
      if (!pendingAutoQuickHideChatKey || !quickHideAutoEnabled || signal.aborted || guardState.stopped) return;
      const pendingChatKey = pendingAutoQuickHideChatKey;
      pendingAutoQuickHideChatKey = null;
      let latest = null;
      try { latest = chatContext.getActive(); } catch {}
      const nextKeepCount = quickHideKeepCount;
      if (latest && latest.chatKey === pendingChatKey
        && Number.isSafeInteger(nextKeepCount) && nextKeepCount > 0) {
        queueAutoQuickHide(latest, nextKeepCount);
      }
    });
  }

  function bindAutoQuickHideEvents() {
    if (!quickHideAutoEnabled || guardState.autoHideEventSource || signal.aborted || guardState.stopped) {
      return Boolean(guardState.autoHideEventSource);
    }

    let hostContext = null;
    try { hostContext = hostWindow.SillyTavern?.getContext?.() || null; } catch {}
    const source = hostContext?.eventSource;
    const types = hostContext?.eventTypes || hostContext?.event_types;
    const messageReceivedType = types?.MESSAGE_RECEIVED;
    const messageDeletedType = types?.MESSAGE_DELETED;
    if (!source || typeof source.on !== 'function'
      || typeof messageReceivedType !== 'string' || !messageReceivedType
      || typeof messageDeletedType !== 'string' || !messageDeletedType) {
      return false;
    }

    let snapshot = null;
    try { snapshot = chatContext.getActive(); } catch {}
    lastAutoHideMessageId = getAutoHideLastMessageId(snapshot);

    const onMessageReceived = messageId => {
      if (signal.aborted || guardState.stopped || !quickHideAutoEnabled) return;
      let activeSnapshot = null;
      try { activeSnapshot = chatContext.getActive(); } catch {}
      if (!activeSnapshot) return;

      const eventMessageId = Number(messageId);
      const receivedMessageId = Number.isSafeInteger(eventMessageId)
        ? eventMessageId : getAutoHideLastMessageId(activeSnapshot);
      if (!Number.isSafeInteger(receivedMessageId) || receivedMessageId <= lastAutoHideMessageId) return;
      lastAutoHideMessageId = receivedMessageId;

      const chat = Array.isArray(activeSnapshot.chat) ? activeSnapshot.chat : [];
      const message = chat[receivedMessageId];
      if (!message || message.is_user || message.is_system) return;

      const keepCount = quickHideKeepCount;
      if (!Number.isSafeInteger(keepCount) || keepCount < 1) return;
      queueAutoQuickHide(activeSnapshot, keepCount);
    };

    const onMessageDeleted = () => {
      if (signal.aborted || guardState.stopped || !quickHideAutoEnabled) return;
      let activeSnapshot = null;
      try { activeSnapshot = chatContext.getActive(); } catch {}
      if (!activeSnapshot) return;

      // Native deletion events fire after the chat array and message DOM have
      // been updated. Rebase the receive-event cursor before the next reply.
      lastAutoHideMessageId = getAutoHideLastMessageId(activeSnapshot);
      const keepCount = quickHideKeepCount;
      if (!Number.isSafeInteger(keepCount) || keepCount < 1) return;
      queueAutoQuickHide(activeSnapshot, keepCount);
    };

    const listeners = [
      { type: messageReceivedType, handler: onMessageReceived },
      { type: messageDeletedType, handler: onMessageDeleted },
    ];
    const registered = [];
    try {
      for (const item of listeners) {
        source.on(item.type, item.handler);
        registered.push(item);
      }
    } catch {
      const remove = source.removeListener || source.off;
      if (typeof remove === 'function') {
        for (const item of registered) {
          try { remove.call(source, item.type, item.handler); } catch {}
        }
      }
      return false;
    }

    guardState.autoHideEventSource = source;
    guardState.autoHideEventListeners = registered;
    return true;
  }

  function unbindAutoQuickHideEvents() {
    const source = guardState.autoHideEventSource;
    const remove = source?.removeListener || source?.off;
    if (typeof remove === 'function') {
      for (const item of guardState.autoHideEventListeners) {
        try { remove.call(source, item.type, item.handler); } catch {}
      }
    }
    guardState.autoHideEventSource = null;
    guardState.autoHideEventListeners = [];
    lastAutoHideMessageId = -1;
    pendingAutoQuickHideChatKey = null;
  }

  function setQuickHideAutoEnabled(enabled, checkbox) {
    if (!enabled) {
      quickHideAutoEnabled = false;
      persistQuickHideAutoEnabled();
      unbindAutoQuickHideEvents();
      return;
    }

    const keepCount = quickHideKeepCount;
    if (!Number.isSafeInteger(keepCount) || keepCount < 1) {
      quickHideAutoEnabled = false;
      persistQuickHideAutoEnabled();
      if (checkbox) checkbox.checked = false;
      notify('info', '请先设置需要保留的最新楼层数量，再开启自动隐藏。');
      return;
    }

    quickHideAutoEnabled = true;
    persistQuickHideAutoEnabled();
    if (!bindAutoQuickHideEvents()) {
      quickHideAutoEnabled = false;
      persistQuickHideAutoEnabled();
      if (checkbox) checkbox.checked = false;
      notify('warning', '当前酒馆环境未提供完整的消息接收/删除事件，自动隐藏未启用。');
      return;
    }

    // Enabling the option is an immediate action, not merely a future-event
    // subscription. Bring the currently open chat into the configured state.
    let snapshot = null;
    try { snapshot = chatContext.getActive(); } catch {}
    if (snapshot) queueAutoQuickHide(snapshot, keepCount);
  }

  function hiddenFloorGuardBindEvents() {
    if (guardState.unsubscribeLifecycle || signal.aborted) return;
    guardState.unsubscribeLifecycle = chatContext.subscribeLifecycle(event => {
      if (signal.aborted || guardState.stopped) return;
      const type = event?.type || 'chat-changed';
      if (type === 'chat-changed' || type === 'chat-loaded' || type === 'chat-root-changed') {
        const snapshot = chatContext.getActive();
        lastAutoHideMessageId = getAutoHideLastMessageId(snapshot);
        pendingAutoQuickHideChatKey = null;
        hiddenFloorGuardAttachObserver();
        hiddenFloorGuardScheduleVerify();
        updatePageUI();
        const keepCount = quickHideKeepCount;
        if (quickHideAutoEnabled && snapshot
          && Number.isSafeInteger(keepCount) && keepCount > 0) {
          queueAutoQuickHide(snapshot, keepCount);
        }
      }
    });
  }

  function hiddenFloorGuardStart() {
    if (guardState.started || signal.aborted || guardState.stopped) return;
    guardState.started = true;
    guardState.status = 'loading';
    guardState.error = '';
    hiddenFloorGuardBindEvents();
    if (quickHideAutoEnabled) {
      const keepCount = quickHideKeepCount;
      if (!Number.isSafeInteger(keepCount) || keepCount < 1 || !bindAutoQuickHideEvents()) {
        quickHideAutoEnabled = false;
        persistQuickHideAutoEnabled();
      } else {
        const snapshot = chatContext.getActive();
        if (snapshot) queueAutoQuickHide(snapshot, keepCount);
      }
    }
    hiddenFloorGuardAttachObserver();
    hiddenFloorGuardScheduleVerify();
    hiddenFloorGuardUpdateUI();
  }

  function hiddenFloorGuardStop() {
    if (guardState.stopped) return;
    guardState.stopped = true;
    unbindAutoQuickHideEvents();
    guardState.generation += 1;
    guardState.observer?.disconnect();
    guardState.observer = null;
    guardState.observedChat = null;
    if (guardState.frame) hostWindow.cancelAnimationFrame?.(guardState.frame);
    guardState.frame = 0;
    guardState.unsubscribeLifecycle?.();
    guardState.unsubscribeLifecycle = null;
    try { guardState.db?.close?.(); } catch {}
    guardState.db = null;
    guardState.dbPromise = null;
    guardState.pending = null;
    guardState.busy = false;
    guardState.suppress = false;
    guardState.status = 'stopped';
    hiddenFloorGuardUpdateUI();
  }



  function syncChatActionClearButton(input, button) {
    if (button) button.hidden = !String(input?.value || '').length;
  }

  function makeChatActionInput(action, part = '') {
    const inputId = part ? `${action.id}-${part}` : action.id;
    const wrap = hostDocument.createElement('div');
    wrap.className = 'tle-chat-tools-input-wrap';

    const input = hostDocument.createElement('input');
    input.id = `tle-chat-tools-${inputId}`;
    input.className = 'text_pole';
    input.type = 'text';
    input.inputMode = action.inputMode;
    input.maxLength = action.maxLength;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = part === 'end' ? '终点数字' : part === 'start' ? '起点数字' : action.placeholder;
    input.setAttribute('aria-label', part === 'start' ? '范围起点 mesid' :
      part === 'end' ? '范围终点 mesid' : action.title);
    input.dataset.chatActionInput = inputId;

    const clearButton = hostDocument.createElement('button');
    clearButton.type = 'button';
    clearButton.className = 'menu_button menu_button_icon tle-chat-tools-clear';
    clearButton.dataset.chatActionClear = inputId;
    clearButton.hidden = true;
    clearButton.title = '清除输入';
    clearButton.setAttribute('aria-label', '清除' + (part === 'start' ? '范围起点' :
      part === 'end' ? '范围终点' : action.title));
    clearButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

    input.addEventListener('input', () => syncChatActionClearButton(input, clearButton));
    wrap.append(input, clearButton);
    return { wrap, input, clearButton };
  }

  function createChatActionRow(action) {
    const row = hostDocument.createElement('section');
    row.className = 'tle-chat-tools-action';
    row.dataset.chatActionRow = action.id;

    const label = hostDocument.createElement('label');
    label.htmlFor = action.id === 'range' ? 'tle-chat-tools-range-start' : `tle-chat-tools-${action.id}`;
    label.textContent = action.title;

    const control = hostDocument.createElement('div');
    control.className = 'tle-chat-tools-control';

    let primaryInput;
    let inputContent;
    if (action.id === 'range') {
      const start = makeChatActionInput(action, 'start');
      const end = makeChatActionInput(action, 'end');
      bindChatActionRangePaste(start.input, start.input, end.input, notify, hostWindow.Event);
      bindChatActionRangePaste(end.input, start.input, end.input, notify, hostWindow.Event);
      const inputs = hostDocument.createElement('div');
      inputs.className = 'tle-chat-tools-range-inputs';
      const separator = hostDocument.createElement('span');
      separator.className = 'tle-chat-tools-range-separator';
      separator.textContent = '-';
      separator.setAttribute('aria-hidden', 'true');
      inputs.append(start.wrap, separator, end.wrap);
      primaryInput = start.input;
      inputContent = inputs;
    } else {
      const single = makeChatActionInput(action);
      primaryInput = single.input;
      inputContent = single.wrap;
    }

    const submitGroup = hostDocument.createElement('div');
    submitGroup.className = 'tle-chat-tools-submit-group';
    const submitButtons = [];
    for (const item of action.buttons) {
      const submit = hostDocument.createElement('button');
      submit.type = 'button';
      submit.className = 'menu_button';
      submit.dataset.chatActionSubmit = item.id;
      submit.textContent = item.label;
      submit.setAttribute('aria-label', item.label + action.title);
      submitGroup.appendChild(submit);
      submitButtons.push(submit);
    }
    if (action.id === 'jump') {
      primaryInput.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        void runChatAction('jump', primaryInput, submitButtons[0]);
      });
    }
    control.append(inputContent, submitGroup);
    row.append(label, control);
    if (action.id === 'range') {
      const hint = hostDocument.createElement('small');
      hint.id = 'tle-chat-tools-range-hint';
      hint.className = 'tle-chat-tools-range-help';
      hint.textContent = '复制的单段范围可粘贴到任一框自动拆分；单层范围自动填入两框。';
      row.appendChild(hint);
      row.querySelectorAll('[data-chat-action-input]').forEach(item => {
        item.setAttribute('aria-describedby', hint.id);
      });
    }
    return row;
  }

  async function runChatAction(actionId,input,button) {
    assertActive();
    const inputId=actionId==='jump'?'jump':'range';
    const action=CHAT_ACTIONS.find(item=>item.id===inputId);
    const expectedInput=inputId==='range'?'range-start':'jump';
    if(!action||!['jump','hide','unhide'].includes(actionId)||input?.dataset.chatActionInput!==expectedInput||!button||button.disabled)return;
    const snapshot=chatContext.getActive();
    if(!snapshot){notify('error','请先进入一个角色或群聊。');return;}
    if(snapshot.lastMessageId<0){notify('error','当前聊天还没有消息。');return;}
    let command='',successMessage='',actionRange=null;
    const row=input.closest('[data-chat-action-row]');
    if(actionId==='jump'){
      const raw=input.value.trim();
      if(!/^\d+$/.test(raw)){notify('error','请输入有效的 mesid（非负整数）。');input.focus();return;}
      const messageId=Number(raw);
      if(!Number.isSafeInteger(messageId)||messageId>snapshot.lastMessageId){notify('error',`楼层范围为 0–${snapshot.lastMessageId}。`);input.focus();return;}
      command=`/chat-jump ${messageId}`;
      successMessage=`已跳转到第 ${messageId} 楼。`;
    }else{
      const endInput=row?.querySelector('[data-chat-action-input="range-end"]');
      const startRaw=input.value.trim(),endRaw=endInput?.value.trim()||'';
      if(!/^\d+$/.test(startRaw)){notify('error','请输入有效的起始楼层（非负整数）。');input.focus();return;}
      if(!/^\d+$/.test(endRaw)){notify('error','请输入有效的结束楼层（非负整数）。');endInput?.focus();return;}
      const start=Number(startRaw),end=Number(endRaw);
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)){notify('error','楼层编号超出有效范围。');input.focus();return;}
      if(start>end){notify('error','起始楼层不能大于结束楼层。');input.focus();return;}
      if(end>snapshot.lastMessageId){notify('error',`当前聊天最后一楼为 ${snapshot.lastMessageId}。`);endInput?.focus();return;}
      actionRange={start,end};
      command=`/${actionId} ${start}-${end}`;
      successMessage=actionId==='hide'?`已隐藏 ${start}–${end} 楼。`:`已恢复 ${start}–${end} 楼。`;
    }
    const inputs=[...(row?.querySelectorAll('[data-chat-action-input]')||[])];
    const clearButtons=[...(row?.querySelectorAll('[data-chat-action-clear]')||[])];
    const submitButtons=[...(row?.querySelectorAll('[data-chat-action-submit]')||[])];
    inputs.forEach(item=>{item.disabled=true;});
    clearButtons.forEach(item=>{item.disabled=true;});
    submitButtons.forEach(item=>{item.disabled=true;});
    button.dataset.busy='true';
    const protectHiddenChange=actionId==='hide'||actionId==='unhide';
    const hiddenGuardTargets=protectHiddenChange&&actionRange
      ?hiddenFloorGuardCreateFingerprints(snapshot.chat)
        .filter(item=>item.index>=actionRange.start&&item.index<=actionRange.end)
        .filter(item=>actionId!=='unhide'||hiddenFloorGuardIsHidden(snapshot.chat[item.index]))
      :[];
    if(protectHiddenChange)guardState.suppress=true;
    try{
      assertActive();
      const result=await chatContext.executeSlashCommand(command,snapshot.chatKey);
      assertActive();
      if(result?.isError)throw new Error(result.errorMessage||'酒馆执行命令失败。');
      if(result?.isAborted||result?.isQuietlyAborted)throw new Error(result.abortReason||'命令已中止。');
      if(protectHiddenChange){
        try{await hiddenFloorGuardCommitNativeAction(actionId,hiddenGuardTargets,snapshot.chatKey);}
        catch(backupError){
          assertActive();
          guardState.status='error';
          guardState.error='原生楼层操作已完成，但保护备份未能同步：'+(backupError?.message||backupError);
          hiddenFloorGuardUpdateUI();
          hiddenFloorGuardNotify('error',guardState.error);
        }
      }
      assertActive();
      notify('success',successMessage);
    }catch(error){
      if(!signal.aborted&&!guardState.stopped)notify('error',error?.message||'命令执行失败。');
    }finally{
      guardState.suppress=false;
      if(!signal.aborted&&!guardState.stopped){
        inputs.forEach(item=>{item.disabled=false;});
        clearButtons.forEach(item=>{item.disabled=false;});
        submitButtons.forEach(item=>{item.disabled=false;});
        delete button.dataset.busy;
        hiddenFloorGuardScheduleVerify();
        updatePageUI();
      }
    }
  }

  async function restoreLatestQuickHideWindow(keepCount, expectedChatKey) {
    const snapshot = chatContext.getActive();
    if (!snapshot || snapshot.chatKey !== expectedChatKey) {
      throw new Error('聊天已切换，已取消恢复最新楼层。');
    }

    const chat = Array.isArray(snapshot.chat) ? snapshot.chat : [];
    const lastMessageId = Number(snapshot.lastMessageId);
    if (!chat.length || !Number.isSafeInteger(lastMessageId) || lastMessageId !== chat.length - 1) {
      throw new Error('无法确认最新楼层范围，已取消恢复操作。');
    }

    const windowStart = Math.max(0, lastMessageId - keepCount + 1);
    const hiddenTargets = hiddenFloorGuardCreateFingerprints(chat).filter(item =>
      item.index >= windowStart
      && item.index <= lastMessageId
      && hiddenFloorGuardIsHidden(chat[item.index]));
    if (!hiddenTargets.length) return 0;

    const unhideStart = hiddenTargets[0].index;
    const unhideEnd = hiddenTargets[hiddenTargets.length - 1].index;
    const result = await chatContext.executeSlashCommand('/unhide ' + unhideStart + '-' + unhideEnd, expectedChatKey);
    assertActive();
    if (result?.isError) throw new Error(result.errorMessage || '酒馆执行恢复隐藏命令失败。');
    if (result?.isAborted || result?.isQuietlyAborted) {
      throw new Error(result.abortReason || '恢复最新楼层已中止。');
    }

    try {
      await hiddenFloorGuardCommitNativeAction('unhide', hiddenTargets, expectedChatKey);
    } catch (backupError) {
      assertActive();
      guardState.status = 'error';
      guardState.error = '最新楼层已恢复显示，但保护备份未能同步：' + (backupError?.message || backupError);
      hiddenFloorGuardUpdateUI();
      hiddenFloorGuardNotify('error', guardState.error);
    }

    assertActive();
    const latest = chatContext.getActive();
    if (!latest || latest.chatKey !== expectedChatKey) {
      throw new Error('恢复命令执行后聊天已切换，请核验最新楼层。');
    }
    const latestChat = Array.isArray(latest.chat) ? latest.chat : [];
    if (latestChat.slice(unhideStart, unhideEnd + 1).some(hiddenFloorGuardIsHidden)) {
      throw new Error('最近 ' + keepCount + ' 层中仍有隐藏楼层，恢复核验未通过。');
    }
    return hiddenTargets.length;
  }

  async function runQuickHide(input, button, options = {}) {
    const automatic = options.automatic === true;
    assertActive();
    if ((!automatic && (!input || !button || button.disabled)) || guardState.quickHideBusy) return false;

    const raw = String(automatic ? (options.keepCount ?? quickHideKeepCount ?? '') : (input?.value || '')).trim();
    if (!/^\d+$/.test(raw)) {
      if (!automatic) {
        notify('error', '请输入需要保留的最新楼层数量（正整数）。');
        input?.focus();
      }
      return false;
    }

    const keepCount = Number(raw);
    if (!Number.isSafeInteger(keepCount) || keepCount < 1) {
      if (!automatic) {
        notify('error', '保留数量必须是正整数。');
        input?.focus();
      }
      return false;
    }

    const snapshot = chatContext.getActive();
    if (!snapshot || (options.expectedChatKey && snapshot.chatKey !== options.expectedChatKey)) {
      if (!automatic) notify('error', '请先进入一个角色或群聊。');
      return false;
    }

    const range = getQuickHideRange(snapshot, keepCount);
    const chat = Array.isArray(snapshot.chat) ? snapshot.chat : [];
    const lastMessageId = Number(snapshot.lastMessageId);
    const hasValidWindow = chat.length > 0
      && Number.isSafeInteger(lastMessageId)
      && lastMessageId === chat.length - 1;
    const visibleWindowStart = hasValidWindow ? Math.max(0, lastMessageId - keepCount + 1) : 0;
    const hasHiddenLatest = hasValidWindow
      && chat.slice(visibleWindowStart, lastMessageId + 1).some(hiddenFloorGuardIsHidden);
    const needsHideRange = Boolean(range
      && chat.slice(range.start, range.end + 1).some(message => !hiddenFloorGuardIsHidden(message)));

    if (!range && !automatic) {
      const total = chat.length;
      notify('info', total ? ('当前共 ' + total + ' 层；保留数量必须小于总楼层数。') : '当前聊天还没有消息。');
      input?.focus();
      return false;
    }
    if (!needsHideRange && !hasHiddenLatest) return false;

    guardState.quickHideBusy = true;
    guardState.suppress = true;
    if (button) button.dataset.busy = 'true';
    updateQuickHideUI(snapshot);

    try {
      assertActive();
      const before = chatContext.getActive();
      if (!before || before.chatKey !== snapshot.chatKey) throw new Error('聊天已切换，已取消快速隐藏。');

      if (needsHideRange) {
        const command = '/hide ' + range.start + '-' + range.end;
        const result = await chatContext.executeSlashCommand(command, snapshot.chatKey);
        assertActive();
        if (result?.isError) throw new Error(result.errorMessage || '酒馆执行隐藏命令失败。');
        if (result?.isAborted || result?.isQuietlyAborted) {
          throw new Error(result.abortReason || '隐藏命令已中止。');
        }

        const latest = chatContext.getActive();
        if (!latest || latest.chatKey !== snapshot.chatKey) {
          notify('warning', '隐藏命令已提交，但聊天已切换；保护记录尚未同步，请返回原聊天核验。');
          return false;
        }

        try {
          await hiddenFloorGuardCommitNativeAction('hide', [], snapshot.chatKey);
        } catch (backupError) {
          assertActive();
          guardState.status = 'error';
          guardState.error = '快速隐藏已完成，但保护备份未能同步：' + (backupError?.message || backupError);
          hiddenFloorGuardUpdateUI();
          hiddenFloorGuardNotify('error', guardState.error);
        }
      }

      assertActive();
      await restoreLatestQuickHideWindow(keepCount, snapshot.chatKey);

      assertActive();
      if (!automatic) notify('success', '已完成楼层整理，并确认最近 ' + keepCount + ' 层均为可见状态。');
      return true;
    } catch (error) {
      if (!signal.aborted && !guardState.stopped) {
        notify('error', (automatic ? '自动隐藏失败：' : '') + (error?.message || '快速隐藏失败。'));
      }
      return false;
    } finally {
      guardState.suppress = false;
      guardState.quickHideBusy = false;
      if (!signal.aborted && !guardState.stopped) {
        if (button) delete button.dataset.busy;
        hiddenFloorGuardScheduleVerify();
        updatePageUI();
      }
    }
  }


  async function copyHiddenMessageRanges() {
    assertActive();
    const snapshot=chatContext.getActive();
    if(!snapshot){notify('error','当前没有可用的聊天。');return;}
    const summary=getHiddenMessageRangeSummary(snapshot);
    if(!summary.count){notify('info','当前聊天没有隐藏楼层。');return;}
    try{
      let copied=false;
      if(hostWindow.navigator.clipboard?.writeText){
        try{await hostWindow.navigator.clipboard.writeText(summary.text);assertActive();copied=true;}
        catch(error){if(signal.aborted||guardState.stopped)throw error;}
      }
      if(!copied){
        assertActive();
        const textarea=hostDocument.createElement('textarea');
        textarea.value=summary.text;
        textarea.setAttribute('readonly','');
        textarea.style.cssText='position:fixed;inset:0 auto auto -9999px;opacity:0;';
        hostDocument.body.appendChild(textarea);
        try{textarea.select();copied=hostDocument.execCommand('copy');}
        finally{textarea.remove();}
      }
      assertActive();
      if(!copied)throw new Error('当前环境不允许访问剪贴板。');
      notify('success','已复制隐藏楼层范围。');
    }catch(error){
      if(!signal.aborted&&!guardState.stopped)notify('error',error?.message||'复制失败。');
    }
  }

  function updateQuickHideUI(snapshot = chatContext.getActive()) {
    const panel = pageRoot;
    const input = panel?.querySelector('[data-quick-hide-count]');
    const button = panel?.querySelector('[data-quick-hide-submit]');
    const status = panel?.querySelector('[data-tle-chat-tools-chat-meta]');
    if (!input || !button || !status) return;

    const chat = Array.isArray(snapshot?.chat) ? snapshot.chat : [];
    const total = chat.length;
    const lastMessageId = Number(snapshot?.lastMessageId);
    const hasMessages = total > 0 && Number.isSafeInteger(lastMessageId) && lastMessageId >= 0;
    input.disabled = !hasMessages || guardState.quickHideBusy;
    input.max = String(Math.max(1, total));
    button.disabled = true;

    if (!hasMessages) {
      status.textContent = '当前聊天还没有消息。';
      return;
    }

    const raw = String(input.value || '').trim();
    if (!raw) {
      status.textContent = '当前聊天共 ' + total + ' 条消息（mesid 0–' + lastMessageId + '）。';
      return;
    }
    if (!/^\d+$/.test(raw)) {
      status.textContent = '请输入 1–' + total + ' 之间的正整数。';
      return;
    }

    const keepCount = Number(raw);
    if (!Number.isSafeInteger(keepCount) || keepCount < 1 || keepCount > total) {
      status.textContent = '请输入 1–' + total + ' 之间的正整数。';
      return;
    }
    if (keepCount >= total) {
      status.textContent = '当前共 ' + total + ' 条消息，全部保留，无需隐藏。';
      return;
    }

    const range = getQuickHideRange(snapshot, keepCount);
    if (!range) {
      status.textContent = '当前聊天楼层信息尚未就绪，请稍后重试。';
      return;
    }

    button.disabled = guardState.quickHideBusy;
    status.textContent = '将隐藏 mesid ' + range.start + '–' + range.end + '（' + range.hiddenCount + ' 条），保留最新 ' + keepCount + ' 条；原本已隐藏的消息不会自动恢复。';
  }
  function updatePageUI(snapshot = chatContext.getActive()) {
    const panel = pageRoot;
    if (!panel) return;
    if (!snapshot) { updateQuickHideUI(null); return; }

    if (currentChatKey !== snapshot.chatKey) {
      currentChatKey = snapshot.chatKey;
      panel.querySelectorAll('[data-chat-action-input]').forEach(input => {
        input.value = '';
        const clearButton = input.closest('.tle-chat-tools-input-wrap')?.querySelector('[data-chat-action-clear]');
        syncChatActionClearButton(input, clearButton);
      });
    }

    const hasMessages = snapshot.lastMessageId >= 0;
    panel.querySelectorAll('[data-chat-action-input]').forEach(input => { input.disabled = !hasMessages; });
    panel.querySelectorAll('[data-chat-action-submit], [data-chat-action-clear]').forEach(button => { button.disabled = !hasMessages; });

    const summary = getHiddenMessageRangeSummary(snapshot);
    const value = panel.querySelector('[data-tle-hidden-range]');
    const meta = panel.querySelector('[data-tle-hidden-meta]');
    const copy = panel.querySelector('[data-chat-tools-copy]');
    if (value) value.textContent = summary.text || '暂无隐藏楼层';
    if (meta) meta.textContent = summary.count ? `已隐藏 ${summary.count} 条消息` : '当前没有隐藏消息';
    if (copy) copy.disabled = summary.count === 0;
    panel.dataset.hiddenCount = String(summary.count);
    updateQuickHideUI(snapshot);
    hiddenFloorGuardUpdateUI();
  }

  function hiddenFloorGuardOpenDb() {
    const guard = guardState;
    assertActive();
    if (guard.db) return Promise.resolve(guard.db);
    if (guard.dbPromise) return guard.dbPromise;
    if (!hostWindow.indexedDB) throw new Error('当前浏览器不支持 IndexedDB，隐藏楼层保护无法启用。');
    let resolveOpen, rejectOpen;
    const pending = new Promise((resolve,reject)=>{resolveOpen=resolve;rejectOpen=reject;});
    let settled=false;
    const settle=(error,db=null)=>{
      if(settled){if(db){try{db.close();}catch{}}return;}
      settled=true;
      signal.removeEventListener('abort',onAbort);
      if(error){
        if(guard.dbPromise===pending)guard.dbPromise=null;
        rejectOpen(error);
      }else{
        guard.db=db;
        resolveOpen(db);
      }
    };
    const onAbort=()=>settle(new Error('楼层侠已停用，数据库连接已取消。'));
    guard.dbPromise=pending;
    let request;
    try{request=hostWindow.indexedDB.open(HIDDEN_FLOOR_GUARD_DB,1);}
    catch(error){settle(error);return pending;}
    signal.addEventListener('abort',onAbort,{once:true});
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains(HIDDEN_FLOOR_GUARD_STORE))
        db.createObjectStore(HIDDEN_FLOOR_GUARD_STORE,{keyPath:'chatKey'});
    };
    request.onsuccess=()=>{
      const db=request.result;
      if(signal.aborted||guard.stopped||settled){
        settle(new Error('楼层侠已停用，数据库连接已取消。'),db);
        return;
      }
      db.onversionchange=()=>{
        try{db.close();}catch{}
        if(guard.db===db){guard.db=null;guard.dbPromise=null;}
      };
      settle(null,db);
    };
    request.onerror=()=>settle(request.error||new Error('隐藏楼层保护数据库打开失败。'));
    request.onblocked=()=>settle(new Error('隐藏楼层保护数据库被其他页面占用，请关闭重复的酒馆页面后重试。'));
    return pending;
  }

  async function hiddenFloorGuardReadRecord(chatKey, measureVerify = false) {
    assertActive();
    const measurePhase=(phase,callback)=>measureVerify
      ?hiddenFloorGuardMeasureVerifyPhase(phase,callback):callback();
    const db=await measurePhase('indexeddb-open',()=>hiddenFloorGuardOpenDb());
    assertActive();
    let requestResolve,requestReject,transactionResolve,transactionReject;
    const requestPromise=new Promise((resolve,reject)=>{requestResolve=resolve;requestReject=reject;});
    const transactionPromise=new Promise((resolve,reject)=>{transactionResolve=resolve;transactionReject=reject;});
    // Attach a rejection handler immediately; the request can fail before the
    // transaction-complete phase is awaited.
    transactionPromise.catch(()=>{});
    let transaction,settled=false;
    const cleanup=()=>signal.removeEventListener('abort',onAbort);
    const fail=error=>{
      if(settled)return;
      settled=true;cleanup();requestReject(error);transactionReject(error);
    };
    const onAbort=()=>{
      try{transaction?.abort();}catch{}
      fail(new Error('楼层侠已停用，当前数据库读取已取消。'));
    };
    try{
      transaction=db.transaction(HIDDEN_FLOOR_GUARD_STORE,'readonly');
      signal.addEventListener('abort',onAbort,{once:true});
      const request=transaction.objectStore(HIDDEN_FLOOR_GUARD_STORE).get(chatKey);
      request.onsuccess=()=>requestResolve(request.result||null);
      request.onerror=()=>fail(request.error||new Error('读取隐藏楼层备份失败。'));
      transaction.oncomplete=()=>{
        if(settled)return;
        settled=true;cleanup();transactionResolve();
      };
      transaction.onerror=()=>fail(transaction.error||new Error('读取隐藏楼层备份失败。'));
      transaction.onabort=()=>fail(new Error(signal.aborted
        ?'楼层侠已停用，当前数据库读取已取消。'
        :(transaction.error?.message||'读取隐藏楼层备份事务已中止。')));
      if(signal.aborted)onAbort();
    }catch(error){fail(error);}
    const result=await measurePhase('indexeddb-get',()=>requestPromise);
    await measurePhase('indexeddb-transaction-tail',()=>transactionPromise);
    return result;
  }

  async function hiddenFloorGuardWriteRecord(record) {
    assertActive();
    const db=await hiddenFloorGuardOpenDb();
    assertActive();
    return new Promise((resolve,reject)=>{
      let transaction,settled=false;
      const finish=(error,value=false)=>{
        if(settled)return;
        settled=true;
        signal.removeEventListener('abort',onAbort);
        if(error)reject(error);else resolve(value);
      };
      const onAbort=()=>{
        try{transaction?.abort();}catch{}
        finish(new Error('楼层侠已停用，当前数据库写入已取消。'));
      };
      try{
        transaction=db.transaction(HIDDEN_FLOOR_GUARD_STORE,'readwrite');
        signal.addEventListener('abort',onAbort,{once:true});
        transaction.oncomplete=()=>finish(null,true);
        transaction.onerror=()=>finish(transaction.error||new Error('写入隐藏楼层备份失败。'));
        transaction.onabort=()=>finish(new Error(signal.aborted?'楼层侠已停用，当前数据库写入已取消。':(transaction.error?.message||'隐藏楼层备份事务已中止。')));
        transaction.objectStore(HIDDEN_FLOOR_GUARD_STORE).put(record);
        if(signal.aborted)onAbort();
      }catch(error){finish(error);}
    });
  }

  function hiddenFloorGuardNotify(type, message) {
    try {
      const toast = hostWindow.toastr?.[type] || hostWindow.toastr?.info;
      if (typeof toast === 'function') toast.call(hostWindow.toastr, message, 'TLE 隐藏楼层保护');
      else console.warn('[TLE Hidden Floor Guard] ' + message);
    } catch (error) {
      console.warn('[TLE Hidden Floor Guard] ' + message, error);
    }
  }

  function hiddenFloorGuardUpdateUI() {
    const root = pageRoot?.querySelector('[data-tle-hidden-protection]');
    if (!root) return;
    const guard = guardState;
    const status = root.querySelector('[data-tle-hidden-protection-status]');
    const alert = root.querySelector('[data-tle-hidden-protection-alert]');
    const actions = root.querySelector('[data-tle-hidden-protection-actions]');
    const restore = root.querySelector('[data-hidden-guard-action="restore"]');
    const accept = root.querySelector('[data-hidden-guard-action="accept"]');
    if (guard.status === 'error') {
      if (status) status.textContent = '保护存储不可用：' + (guard.error || 'IndexedDB 初始化失败。');
      if (alert) alert.hidden = true;
      if (actions) actions.hidden = true;
      return;
    }
    const pending = guard.pending;
    if (pending) {
      const lost = pending.lost || [];
      const missing = pending.missing || [];
      const recoverable = lost.filter(item => item.confidence === 'high').length;
      if (status) status.textContent = '自动备份与核验已开启 · 当前记录 ' + guard.records.length + ' 条';
      const parts = [];
      if (lost.length) parts.push(lost.length + ' 条原本隐藏的消息现在处于显示状态');
      if (missing.length) parts.push(missing.length + ' 条旧记录无法可靠定位（可能已删除或内容已变化）');
      if (alert) {
        alert.textContent = parts.join('；') + '。TLE 不会自动重新隐藏。可可靠恢复 ' + recoverable + ' 条。';
        alert.hidden = false;
      }
      if (actions) actions.hidden = false;
      if (restore) restore.disabled = guard.busy || recoverable === 0;
      if (accept) accept.disabled = guard.busy;
      return;
    }
    if (status) {
      status.textContent = guard.status === 'ready'
        ? '自动备份与核验已开启 · 当前保护 ' + guard.records.length + ' 条隐藏消息'
        : guard.status === 'loading' ? '正在核验当前聊天…' : '进入聊天后自动启用';
    }
    if (alert) alert.hidden = true;
    if (actions) actions.hidden = true;
  }

  function hiddenFloorGuardAfterPaint() {
    return new Promise(resolve => {
      let firstFrame = 0, secondFrame = 0, settled = false;
      const finish = value => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      };
      const onAbort = () => {
        if (firstFrame) hostWindow.cancelAnimationFrame?.(firstFrame);
        if (secondFrame) hostWindow.cancelAnimationFrame?.(secondFrame);
        finish(false);
      };
      if (signal.aborted || guardState.stopped) return finish(false);
      if (typeof hostWindow.requestAnimationFrame !== 'function') return finish(true);
      signal.addEventListener('abort', onAbort, { once: true });
      firstFrame = hostWindow.requestAnimationFrame(() => {
        firstFrame = 0;
        if (signal.aborted || guardState.stopped) return finish(false);
        secondFrame = hostWindow.requestAnimationFrame(() => {
          secondFrame = 0;
          finish(!signal.aborted && !guardState.stopped);
        });
      });
    });
  }

  function hiddenFloorGuardMeasureVerifyPhase(phase, callback) {
    const measure = performanceSampler?.measure;
    return typeof measure === 'function'
      ? measure.call(performanceSampler, 'session.floor.verify.' + phase, callback)
      : callback();
  }

  async function hiddenFloorGuardVerify(snapshot) {
    const activeSnapshot = snapshot === undefined ? chatContext.getActive() : snapshot;
    const run = () => hiddenFloorGuardVerifyImpl(activeSnapshot);
    return performanceSampler?.measure ? performanceSampler.measure('session.floor.verify', run) : run();
  }

  async function hiddenFloorGuardVerifyImpl(snapshot) {
    const guard=guardState;
    if(signal.aborted||guard.stopped||guard.suppress||!snapshot)return;
    if(guard.currentChatKey!==snapshot.chatKey){
      guard.currentChatKey=snapshot.chatKey;
      guard.records=[];guard.pending=null;guard.status='loading';guard.error='';guard.lastNoticeKey='';
      hiddenFloorGuardUpdateUI();
    }
    const generation=++guard.generation;
    try{
      assertActive();
      const saved=await hiddenFloorGuardMeasureVerifyPhase('indexeddb-read',()=>hiddenFloorGuardReadRecord(snapshot.chatKey, true));
      if(signal.aborted||guard.stopped||guard.generation!==generation)return;
      const latest=chatContext.getActive();
      if(!latest||latest.chatKey!==snapshot.chatKey)return;
      const chat=Array.isArray(snapshot.chat)?snapshot.chat:[];
      const existing=Array.isArray(saved?.records)?saved.records:[];
      if(saved&&existing.length&&chat.length===0){
        guard.records=existing;guard.status='loading';hiddenFloorGuardUpdateUI();return;
      }
      if(!saved){
        const records=hiddenFloorGuardMeasureVerifyPhase('fingerprints',()=>hiddenFloorGuardCreateFingerprints(chat)
          .filter(item=>hiddenFloorGuardIsHidden(chat[item.index]))
          .map(hiddenFloorGuardCreateRecord));
        assertActive();
        await hiddenFloorGuardMeasureVerifyPhase('indexeddb-write',()=>hiddenFloorGuardWriteRecord({schemaVersion:1,chatKey:snapshot.chatKey,records,updatedAt:Date.now()}));
        if(signal.aborted||guard.stopped||guard.generation!==generation)return;
        guard.records=records;guard.pending=null;guard.status='ready';guard.error='';
        hiddenFloorGuardMeasureVerifyPhase('ui',()=>hiddenFloorGuardUpdateUI());return;
      }
      const analysis=hiddenFloorGuardMeasureVerifyPhase('analysis',()=>hiddenFloorGuardAnalyze(existing,chat));
      const additions=analysis.newHidden.map(hiddenFloorGuardCreateRecord);
      const merged=existing.concat(additions);
      if(additions.length){
        assertActive();
        await hiddenFloorGuardMeasureVerifyPhase('indexeddb-write',()=>hiddenFloorGuardWriteRecord({schemaVersion:1,chatKey:snapshot.chatKey,records:merged,updatedAt:Date.now()}));
      }
      if(signal.aborted||guard.stopped||guard.generation!==generation)return;
      guard.records=merged;
      guard.pending=analysis.lost.length||analysis.missing.length?{lost:analysis.lost,missing:analysis.missing,checkedAt:Date.now()}:null;
      guard.status='ready';guard.error='';hiddenFloorGuardMeasureVerifyPhase('ui',()=>hiddenFloorGuardUpdateUI());
      if(analysis.lost.length){
        const signature=snapshot.chatKey+'|'+analysis.lost.map(item=>item.recordId||String(item.index)).sort().join(',');
        if(signature!==guard.lastNoticeKey)hiddenFloorGuardNotify('warning',
          '检测到 '+analysis.lost.length+' 条此前隐藏的消息现在处于显示状态。TLE 未自动重隐藏，请在会话侠中核对。');
        guard.lastNoticeKey=signature;
      }else if(!analysis.missing.length)guard.lastNoticeKey='';
    }catch(error){
      if(signal.aborted||guard.stopped||guard.generation!==generation)return;
      guard.status='error';guard.error=error?.message||String(error);
      hiddenFloorGuardMeasureVerifyPhase('ui',()=>hiddenFloorGuardUpdateUI());
      hiddenFloorGuardNotify('error','隐藏楼层保护初始化或核验失败：'+guard.error);
    }
  }

  function hiddenFloorGuardScheduleVerify() {
    const guard=guardState;
    if(signal.aborted||guard.stopped||guard.suppress||guard.frame)return;
    if(typeof hostWindow.requestAnimationFrame!=='function'){void hiddenFloorGuardVerify();return;}
    guard.frame=hostWindow.requestAnimationFrame(()=>{
      guard.frame=0;
      if(signal.aborted||guard.stopped||guard.suppress)return;
      guard.frame=hostWindow.requestAnimationFrame(()=>{
        guard.frame=0;
        if(signal.aborted||guard.stopped||guard.suppress)return;
        void hiddenFloorGuardVerify();
      });
    });
  }

  function hiddenFloorGuardAttachObserver() {
    const guard=guardState;
    if(signal.aborted||guard.stopped)return;
    const chat=hostDocument.getElementById('chat');
    if(guard.observedChat===chat&&guard.observer)return;
    guard.observer?.disconnect();guard.observer=null;guard.observedChat=chat;
    if(!chat)return;
    // Track only actual native hidden-state transitions. Chat structure changes
    // are handled by chat lifecycle events; ordinary message DOM churn must not
    // trigger a full fingerprint scan.
    guard.observer=new hostWindow.MutationObserver(records=>{
      if(signal.aborted||guard.suppress||guard.stopped)return;
      const hiddenStateChanged=records.some(record=>
        record.type==='attributes'
        &&record.attributeName==='is_system'
        &&record.target?.matches?.('.mes'));
      if(hiddenStateChanged){updatePageUI();hiddenFloorGuardScheduleVerify();}
    });
    guard.observer.observe(chat,{subtree:true,attributes:true,attributeFilter:['is_system']});
  }

  async function hiddenFloorGuardCommitNativeAction(actionId,targetFingerprints,expectedChatKey) {
    assertActive();
    const painted=await hiddenFloorGuardAfterPaint();
    if(!painted){assertActive();return;}
    assertActive();
    const snapshot=chatContext.getActive();
    if(!snapshot||snapshot.chatKey!==expectedChatKey)return;
    const saved=await hiddenFloorGuardReadRecord(snapshot.chatKey);
    assertActive();
    const latest=chatContext.getActive();
    if(!latest||latest.chatKey!==expectedChatKey)return;
    let records=Array.isArray(saved?.records)?saved.records:[];
    if(actionId==='unhide'){
      const candidates=hiddenFloorGuardCreateFingerprints(snapshot.chat);
      const targets=Array.isArray(targetFingerprints)?targetFingerprints:[];
      const targetGenIds=new Set(targets.map(item=>String(item?.genId??'')).filter(Boolean));
      const targetIndices=new Set(),usedTargetIndices=new Set();
      const orderedTargets=targets.slice().sort((a,b)=>Number(Boolean(b?.genId))-Number(Boolean(a?.genId)));
      for(const target of orderedTargets){
        const match=hiddenFloorGuardMatchFingerprint(target,candidates,usedTargetIndices,targetGenIds);
        if(!match||match.confidence!=='high')continue;
        usedTargetIndices.add(match.index);
        if(!hiddenFloorGuardIsHidden(snapshot.chat[match.index]))targetIndices.add(match.index);
      }
      const recordGenIds=new Set(records.map(record=>String(record?.genId??'')).filter(Boolean));
      const orderedRecords=records.slice().sort((a,b)=>Number(Boolean(b?.genId))-Number(Boolean(a?.genId)));
      const usedRecordIndices=new Set(),removeIds=new Set();
      for(const record of orderedRecords){
        const match=hiddenFloorGuardMatchFingerprint(record,candidates,usedRecordIndices,recordGenIds);
        if(!match||match.confidence!=='high')continue;
        usedRecordIndices.add(match.index);
        if(targetIndices.has(match.index)&&!hiddenFloorGuardIsHidden(snapshot.chat[match.index])&&record.recordId)
          removeIds.add(record.recordId);
      }
      records=records.filter(record=>!removeIds.has(record.recordId));
    }else if(actionId==='hide'){
      const analysis=hiddenFloorGuardAnalyze(records,snapshot.chat);
      records=records.concat(analysis.newHidden.map(hiddenFloorGuardCreateRecord));
    }else return;
    assertActive();
    await hiddenFloorGuardWriteRecord({schemaVersion:1,chatKey:snapshot.chatKey,records,updatedAt:Date.now()});
    assertActive();
    if(guardState.currentChatKey===snapshot.chatKey){
      guardState.records=records;guardState.pending=null;guardState.status='ready';guardState.error='';
      hiddenFloorGuardUpdateUI();
    }
  }

  async function hiddenFloorGuardRestorePending() {
    const guard=guardState;
    assertActive();
    if(guard.busy)return;
    const snapshot=chatContext.getActive();
    if(!snapshot){hiddenFloorGuardNotify('error','请先进入需要恢复隐藏楼层的聊天。');return;}
    guard.busy=true;hiddenFloorGuardUpdateUI();
    let restored=0,alreadyHidden=0;
    try{
      assertActive();
      const saved=await hiddenFloorGuardReadRecord(snapshot.chatKey);
      assertActive();
      const records=Array.isArray(saved?.records)?saved.records:[];
      const analysis=hiddenFloorGuardAnalyze(records,snapshot.chat);
      const recoverable=analysis.lost.filter(item=>item.confidence==='high'&&item.recordId);
      const targetRecordIds=[...new Set(recoverable.map(item=>item.recordId))];
      if(!targetRecordIds.length)throw new Error('没有能够可靠定位的待恢复楼层；请核对后接受当前状态。');
      guard.suppress=true;
      const remainingIds=new Set(targetRecordIds);
      while(remainingIds.size){
        assertActive();
        const beforeRead=chatContext.getActive();
        if(!beforeRead||beforeRead.chatKey!==snapshot.chatKey)throw new Error('聊天已切换，已取消恢复操作。');
        const currentSaved=await hiddenFloorGuardReadRecord(beforeRead.chatKey);
        assertActive();
        const currentRecords=Array.isArray(currentSaved?.records)?currentSaved.records:[];
        const latest=chatContext.getActive();
        if(!latest||latest.chatKey!==snapshot.chatKey)throw new Error('聊天已切换，已取消恢复操作。');
        const batch=hiddenFloorGuardSelectRecoveryBatch(currentRecords,latest.chat,[...remainingIds]);
        if(!batch.ok)throw new Error('部分消息身份已变化或无法唯一匹配；为避免恢复错误楼层，本次操作已停止。');
        for(const recordId of batch.completedIds)if(remainingIds.delete(recordId))alreadyHidden++;
        if(batch.complete)break;
        const range=batch.range,batchRecordIds=batch.entries.map(item=>item.recordId);
        if(!range||!batchRecordIds.length||batch.entries.length!==range.end-range.start+1)
          throw new Error('恢复范围无法与目标消息身份一一对应，已停止操作。');
        const preflight=chatContext.getActive();
        if(!preflight||preflight.chatKey!==snapshot.chatKey)throw new Error('聊天已切换，已取消恢复操作。');
        const preflightBatch=hiddenFloorGuardSelectRecoveryBatch(currentRecords,preflight.chat,batchRecordIds);
        if(!preflightBatch.ok||preflightBatch.complete||preflightBatch.range?.start!==range.start
          ||preflightBatch.range?.end!==range.end||preflightBatch.entries.length!==batchRecordIds.length
          ||preflightBatch.entries.some((item,index)=>item.recordId!==batchRecordIds[index]))
          throw new Error('执行前消息位置发生变化；为避免恢复错误楼层，已取消本次操作。');
        assertActive();
        const result=await chatContext.executeSlashCommand('/hide '+range.start+'-'+range.end,preflight.chatKey);
        assertActive();
        if(result?.isError)throw new Error(result.errorMessage||'酒馆执行隐藏命令失败。');
        if(result?.isAborted||result?.isQuietlyAborted)throw new Error(result.abortReason||'恢复操作已中止。');
        const painted=await hiddenFloorGuardAfterPaint();
        if(!painted){assertActive();break;}
        assertActive();
        const after=chatContext.getActive();
        if(!after||after.chatKey!==snapshot.chatKey)throw new Error('恢复命令执行后聊天发生切换；请重新核验保护状态。');
        const afterSaved=await hiddenFloorGuardReadRecord(after.chatKey);
        assertActive();
        const afterRecords=Array.isArray(afterSaved?.records)?afterSaved.records:[];
        const afterBatch=hiddenFloorGuardSelectRecoveryBatch(afterRecords,after.chat,batchRecordIds);
        if(!afterBatch.ok||!afterBatch.complete)throw new Error('恢复命令已发送，但执行后身份核验未通过；请检查聊天后再继续。');
        for(const recordId of batchRecordIds)remainingIds.delete(recordId);
        restored+=batchRecordIds.length;
      }
      guard.suppress=false;
      const painted=await hiddenFloorGuardAfterPaint();
      if(!painted){assertActive();return;}
      assertActive();
      await hiddenFloorGuardVerify(chatContext.getActive());
      assertActive();
      hiddenFloorGuardNotify('success','恢复核验完成：本次恢复 '+restored+' 条，操作前已处于隐藏状态 '+alreadyHidden+' 条。');
    }catch(error){
      guard.suppress=false;
      if(!signal.aborted&&!guard.stopped){
        hiddenFloorGuardNotify('error',error?.message||'恢复隐藏楼层失败。');
        await hiddenFloorGuardVerify(chatContext.getActive());
      }
    }finally{
      guard.suppress=false;guard.busy=false;
      if(!signal.aborted&&!guard.stopped)hiddenFloorGuardUpdateUI();
    }
  }

  async function hiddenFloorGuardAcceptPending() {
    const guard=guardState;
    assertActive();
    if(guard.busy)return;
    const snapshot=chatContext.getActive();
    if(!snapshot)return;
    guard.busy=true;hiddenFloorGuardUpdateUI();
    try{
      assertActive();
      const saved=await hiddenFloorGuardReadRecord(snapshot.chatKey);
      assertActive();
      const records=Array.isArray(saved?.records)?saved.records:[];
      const analysis=hiddenFloorGuardAnalyze(records,snapshot.chat);
      const discardIds=new Set([...analysis.lost,...analysis.missing].map(item=>item.recordId).filter(Boolean));
      const kept=records.filter(record=>!discardIds.has(record.recordId));
      const next=kept.concat(analysis.newHidden.map(hiddenFloorGuardCreateRecord));
      assertActive();
      await hiddenFloorGuardWriteRecord({schemaVersion:1,chatKey:snapshot.chatKey,records:next,updatedAt:Date.now()});
      assertActive();
      guard.records=next;guard.pending=null;guard.status='ready';guard.error='';guard.lastNoticeKey='';
      hiddenFloorGuardUpdateUI();
      await hiddenFloorGuardVerify(snapshot);
      assertActive();
      hiddenFloorGuardNotify('success','已接受当前聊天的隐藏状态；未更改任何楼层。');
    }catch(error){
      if(!signal.aborted&&!guard.stopped){
        guard.status='error';guard.error=error?.message||String(error);
        hiddenFloorGuardUpdateUI();
        hiddenFloorGuardNotify('error','更新隐藏楼层保护记录失败：'+guard.error);
      }
    }finally{
      guard.busy=false;
      if(!signal.aborted&&!guard.stopped)hiddenFloorGuardUpdateUI();
    }
  }

  function mountPage(container) {
    pageRoot = container;
    container.innerHTML = PAGE_HTML;
    const actionHost = container.querySelector('[data-tle-chat-tools-actions]');
    for (const action of CHAT_ACTIONS) {
      actionHost?.appendChild(createChatActionRow(action));
    }

    pageStyle = hostDocument.getElementById(STYLE_ID);
    if (pageStyle) pageStyle.remove();
    pageStyle = hostDocument.createElement('style');
    pageStyle.id = STYLE_ID;
    pageStyle.textContent = STYLE_TEXT;
    (hostDocument.head || hostDocument.documentElement).appendChild(pageStyle);

    const onClick = event => {
      const target = event.target;
      const clear = target?.closest?.('[data-chat-action-clear]');
      if (clear && container.contains(clear)) {
        event.preventDefault();
        event.stopPropagation();
        const wrap = clear.closest('.tle-chat-tools-input-wrap');
        const input = wrap?.querySelector('[data-chat-action-input]');
        if (input) {
          input.value = '';
          syncChatActionClearButton(input, clear);
          input.focus({ preventScroll: true });
        }
        return;
      }
      const quickHide = target?.closest?.('[data-quick-hide-submit]');
      if (quickHide && container.contains(quickHide)) {
        event.preventDefault();
        event.stopPropagation();
        const input=container.querySelector('[data-quick-hide-count]');
        void runQuickHide(input,quickHide);
        return;
      }
      const submit = target?.closest?.('[data-chat-action-submit]');
      if (submit && container.contains(submit)) {
        event.preventDefault();
        event.stopPropagation();
        const row = submit.closest('[data-chat-action-row]');
        const actionId = submit.dataset.chatActionSubmit;
        const inputId = actionId === 'jump' ? 'jump' : 'range-start';
        const input = row?.querySelector('[data-chat-action-input="' + inputId + '"]');
        void runChatAction(actionId, input, submit);
        return;
      }
      const copy = target?.closest?.('[data-chat-tools-copy]');
      if (copy && container.contains(copy)) {
        event.preventDefault();
        event.stopPropagation();
        void copyHiddenMessageRanges();
        return;
      }
      const guardAction = target?.closest?.('[data-hidden-guard-action]');
      if (guardAction && container.contains(guardAction)) {
        event.preventDefault();
        event.stopPropagation();
        if (guardAction.dataset.hiddenGuardAction === 'restore') void hiddenFloorGuardRestorePending();
        else if (guardAction.dataset.hiddenGuardAction === 'accept') void hiddenFloorGuardAcceptPending();
      }
    };
    container.addEventListener('click', onClick);
    const quickHideInput = container.querySelector('[data-quick-hide-count]');
    const quickHideAuto = container.querySelector('[data-quick-hide-auto]');
    if (quickHideInput && quickHideKeepCount !== null) quickHideInput.value = String(quickHideKeepCount);
    if (quickHideAuto) quickHideAuto.checked = quickHideAutoEnabled;
    const onQuickHideInput = () => {
      const raw = String(quickHideInput?.value || '').trim();
      const parsed = Number(raw);
      quickHideKeepCount = /^\d+$/.test(raw) && Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
      persistQuickHideKeepCount();
      updateQuickHideUI(chatContext.getActive());
    };
    const onQuickHideFocus = () => updateQuickHideUI(chatContext.getActive());
    const onQuickHideAutoChange = () => setQuickHideAutoEnabled(quickHideAuto?.checked, quickHideAuto);
    quickHideInput?.addEventListener('input', onQuickHideInput);
    quickHideInput?.addEventListener('focus', onQuickHideFocus);
    quickHideAuto?.addEventListener('change', onQuickHideAutoChange);

    updatePageUI();
    hiddenFloorGuardUpdateUI();

    return () => {
      container.removeEventListener('click', onClick);
      quickHideInput?.removeEventListener('input', onQuickHideInput);
      quickHideInput?.removeEventListener('focus', onQuickHideFocus);
      quickHideAuto?.removeEventListener('change', onQuickHideAutoChange);
      if (pageStyle?.parentNode) pageStyle.remove();
      pageStyle = null;
      if (pageRoot === container) pageRoot = null;
    };
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    hiddenFloorGuardStop();
    unregisterPage?.();
    unregisterPage = null;
    if (pageStyle?.parentNode) pageStyle.remove();
    pageStyle = null;
    pageRoot = null;
  }

  signal.addEventListener('abort', hiddenFloorGuardStop, { once: true });

  unregisterPage = registry.register({
    id: PAGE_ID,
    label: '楼层侠',
    order: 10,
    mount: mountPage,
    onActivate() {
      updatePageUI();
    },
  });

  hiddenFloorGuardStart();

  return {
    api: Object.freeze({
      version: '1.0.11',
      commandsUsedByTLE: Object.freeze(['/chat-jump', '/hide', '/unhide']),
      actions: Object.freeze(['jump', 'range', 'quick-hide']),
      getStatus: () => Object.freeze({
        status: guardState.status,
        pendingCount: guardState.pending?.lost?.length || 0,
        observing: Boolean(guardState.observer && guardState.observedChat),
        chatKey: guardState.currentChatKey || null,
      }),
      refresh: () => updatePageUI(),
      isObserving: () => Boolean(guardState.observer && guardState.observedChat),
    }),
    destroy,
  };
}
