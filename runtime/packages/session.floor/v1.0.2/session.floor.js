var TLEPackages;
(TLEPackages ||= {}).sessionFloor = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // runtime/features/session-floor/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/session-floor/index.js
  var PAGE_ID = "session.floor";
  var STYLE_ID = "tle-session-floor-style";
  var PAGE_HTML = '<div class="tle-chat-tools-chat-meta" data-tle-chat-tools-chat-meta aria-live="polite">\u6B63\u5728\u8BFB\u53D6\u5F53\u524D\u804A\u5929\u2026</div>\n<div class="tle-chat-tools-actions" data-tle-chat-tools-actions></div>\n<section class="tle-chat-tools-quick-hide" data-tle-quick-hide>\n  <div class="tle-chat-tools-protection-heading tle-chat-tools-quick-hide-heading">\n    <strong>\u5FEB\u901F\u9690\u85CF</strong>\n    <label class="tle-chat-tools-quick-hide-auto" for="tle-chat-tools-quick-hide-auto">\n      <input id="tle-chat-tools-quick-hide-auto" type="checkbox" data-quick-hide-auto>\n      <span>\u81EA\u52A8\u9690\u85CF</span>\n      <small>AI \u54CD\u5E94\u5B8C\u6210\u540E\u6267\u884C</small>\n    </label>\n  </div>\n  <div class="tle-chat-tools-action tle-chat-tools-quick-hide-action">\n    <label for="tle-chat-tools-quick-hide-count">\u4FDD\u7559\u6700\u65B0</label>\n    <div class="tle-chat-tools-control">\n      <div class="tle-chat-tools-quick-hide-input">\n        <div class="tle-chat-tools-input-wrap">\n          <input id="tle-chat-tools-quick-hide-count" class="text_pole" type="number" min="1" step="1" inputmode="numeric" autocomplete="off" placeholder="\u6570\u91CF" data-quick-hide-count aria-label="\u4FDD\u7559\u6700\u65B0\u697C\u5C42\u6570\u91CF">\n        </div>\n        <span class="tle-chat-tools-quick-hide-unit">\u5C42</span>\n      </div>\n      <div class="tle-chat-tools-submit-group">\n        <button type="button" class="menu_button" data-quick-hide-submit disabled>\u9690\u85CF\u5176\u4F59\u697C\u5C42</button>\n      </div>\n    </div>\n  </div>\n</section>\n<section class="tle-chat-tools-range">\n  <div class="tle-chat-tools-range-heading">\n    <div>\n      <strong>\u5DF2\u9690\u85CF\u697C\u5C42\u8303\u56F4</strong>\n      <div class="tle-chat-tools-range-meta" data-tle-hidden-meta>\u8BFB\u53D6\u4E2D\u2026</div>\n    </div>\n    <button type="button" class="menu_button" data-chat-tools-copy disabled>\n      <i class="fa-regular fa-copy" aria-hidden="true"></i>\n      <span>\u590D\u5236\u8303\u56F4</span>\n    </button>\n  </div>\n  <div class="tle-chat-tools-range-value" data-tle-hidden-range aria-live="polite">\u8BFB\u53D6\u4E2D\u2026</div>\n</section>\n<section class="tle-chat-tools-protection" data-tle-hidden-protection>\n  <div class="tle-chat-tools-protection-heading">\n    <strong>\u9690\u85CF\u697C\u5C42\u4FDD\u62A4</strong>\n    <small data-tle-hidden-protection-status>\u6B63\u5728\u8FDE\u63A5\u672C\u673A\u4FDD\u62A4\u5B58\u50A8\u2026</small>\n  </div>\n  <p class="tle-chat-tools-protection-alert" data-tle-hidden-protection-alert role="status" hidden></p>\n  <div class="tle-chat-tools-protection-actions" data-tle-hidden-protection-actions hidden>\n    <button type="button" class="menu_button" data-hidden-guard-action="restore">\u6062\u590D\u9690\u85CF</button>\n    <button type="button" class="menu_button" data-hidden-guard-action="accept">\u63A5\u53D7\u5F53\u524D\u72B6\u6001</button>\n  </div>\n</section>';
  var STYLE_TEXT = '[data-chat-tools-page="session.floor"] .tle-chat-tools-chat-meta { display:block; min-width:0; margin:8px 0 2px; font-size:.8em; line-height:1.4; opacity:.78; overflow-wrap:anywhere; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-protection { display:flex; flex-direction:column; gap:5px; min-width:0; padding-top:8px; border-top:1px solid var(--SmartThemeBorderColor,currentColor); }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-protection-heading { display:flex; align-items:baseline; justify-content:space-between; flex-wrap:wrap; gap:3px 8px; min-width:0; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-protection-heading small { font-size:.8em; opacity:.78; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-protection-alert { margin:0; font-size:.82em; line-height:1.45; color:var(--SmartThemeQuoteColor,inherit); }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-protection-actions { display:flex; flex-wrap:wrap; gap:6px; min-width:0; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-protection [hidden] { display:none !important; }\n\n[data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide { display:grid; gap:6px; min-width:0; padding-bottom:8px; border-bottom:1px solid var(--SmartThemeBorderColor,currentColor); }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-heading { align-items:center; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-auto { display:inline-flex; align-items:center; justify-content:flex-end; gap:4px; margin:0; font-size:.78em; line-height:1.2; white-space:nowrap; cursor:pointer; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-auto input { flex:0 0 auto; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-auto small { font-size:inherit; opacity:.72; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-input { display:flex; align-items:center; gap:6px; min-width:0; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-input .tle-chat-tools-input-wrap { flex:1 1 auto; width:auto; }\n[data-chat-tools-page="session.floor"] [data-quick-hide-count] { display:block; width:100%; min-width:0; max-width:none; box-sizing:border-box; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-unit { flex:0 0 auto; white-space:nowrap; }\n[data-chat-tools-page="session.floor"] [data-quick-hide-submit] { min-width:3.2em; box-sizing:border-box; text-align:center;  }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide [hidden] { display:none !important; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-actions {\n  display: grid;\n  gap: 10px;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-action {\n  display: grid;\n  grid-template-columns: max-content minmax(0, 1fr);\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-action > label {\n  width: max-content;\n  max-width: 100%;\n  min-width: 0;\n  margin: 0;\n  white-space: nowrap;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-control {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto;\n  align-items: center;\n  gap: 6px;\n  width: 100%;\n  min-width: 0;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-input-wrap {\n  position: relative;\n  width: 100%;\n  min-width: 0;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-range-inputs {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) 12px minmax(0, 1fr);\n  align-items: center;\n  gap: 4px;\n  min-width: 0;\n  width: 100%;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-range-separator {\n  text-align: center;\n  white-space: nowrap;\n  user-select: none;\n  pointer-events: none;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-range-help {\n  grid-column: 1 / -1;\n  min-width: 0;\n  font-size: .78em;\n  line-height: 1.35;\n  opacity: .75;\n}\n[data-chat-tools-page="session.floor"] [data-chat-action-input] {\n  display: block;\n  width: 100%;\n  min-width: 0;\n  max-width: none;\n  padding-inline-end: 2.5em;\n  box-sizing: border-box;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-clear {\n  position: absolute;\n  inset-inline-end: 3px;\n  top: 50%;\n  display: grid;\n  place-items: center;\n  width: 26px;\n  min-width: 26px;\n  height: 26px;\n  min-height: 26px;\n  margin: 0;\n  transform: translateY(-50%);\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-clear[hidden] { display: none !important; }\n[data-chat-tools-page="session.floor"] .tle-chat-tools-submit-group {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  gap: 4px;\n  min-width: 0;\n}\n[data-chat-tools-page="session.floor"] [data-chat-action-submit] {\n  min-width: 3.2em;\n  box-sizing: border-box;\n  text-align: center;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-range {\n  display: grid;\n  gap: 7px;\n  min-width: 0;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-range-heading {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  min-width: 0;\n}\n[data-chat-tools-page="session.floor"] .tle-chat-tools-range-value {\n  max-height: 150px;\n  min-width: 0;\n  overflow: auto;\n  overflow-wrap: anywhere;\n  white-space: normal;\n  user-select: text;\n}\n\n@media screen and (max-width: 600px) {\n  [data-chat-tools-page="session.floor"] .tle-chat-tools-range-value { max-height: 22dvh; }\n  [data-chat-tools-page="session.floor"] .tle-chat-tools-control { gap: 4px; }\n  [data-chat-tools-page="session.floor"] .tle-chat-tools-submit-group { gap: 3px; }\n  [data-chat-tools-page="session.floor"] [data-chat-action-submit] { min-width: 2.9em; }\n  [data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-action .tle-chat-tools-control { gap: 4px; }\n  [data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-action .tle-chat-tools-submit-group { gap: 3px; }\n  [data-chat-tools-page="session.floor"] .tle-chat-tools-quick-hide-action [data-quick-hide-submit] { min-width: 2.9em; }\n}';
  var CHAT_ACTIONS = Object.freeze([
    {
      id: "jump",
      title: "\u697C\u5C42\u8DF3\u8F6C",
      placeholder: "\u8F93\u5165\u697C\u5C42\u6570\u5B57\uFF08mesid\uFF09",
      inputMode: "numeric",
      maxLength: 10,
      buttons: [{ id: "jump", label: "\u8DF3\u8F6C" }]
    },
    {
      id: "range",
      title: "\u697C\u5C42\u8303\u56F4",
      placeholder: "\u8D77\u70B9",
      inputMode: "numeric",
      maxLength: 10,
      buttons: [{ id: "hide", label: "\u9690\u85CF" }, { id: "unhide", label: "\u6062\u590D" }]
    }
  ]);
  function getQuickHideRange(snapshot, keepCount) {
    const chat = Array.isArray(snapshot?.chat) ? snapshot.chat : [];
    const messageCount = Number(snapshot?.messageCount ?? chat.length);
    const lastMessageId = Number(snapshot?.lastMessageId);
    if (!Number.isSafeInteger(messageCount) || messageCount <= 0 || !Number.isSafeInteger(lastMessageId) || lastMessageId !== messageCount - 1 || !Number.isSafeInteger(keepCount) || keepCount < 1 || keepCount >= messageCount) return null;
    const end = lastMessageId - keepCount;
    if (end < 0) return null;
    return { start: 0, end, hiddenCount: end + 1, keepCount };
  }
  function getHiddenMessageRangeSummary(snapshot) {
    const indices = [];
    if (Array.isArray(snapshot?.hiddenMessageIds)) {
      for (const raw of snapshot.hiddenMessageIds) {
        const index = Number(raw);
        if (Number.isSafeInteger(index) && index >= 0) indices.push(index);
      }
    } else {
      const chat = Array.isArray(snapshot?.chat) ? snapshot.chat : [];
      for (let index = 0; index < chat.length; index++) {
        const message = chat[index];
        if (message?.is_system === true || message?.is_system === "true" || message?.is_system === 1) indices.push(index);
      }
    }
    if (!indices.length) return { count: 0, text: "" };
    const ranges = [];
    let start = indices[0];
    let previous = start;
    for (let i = 1; i < indices.length; i++) {
      const current = indices[i];
      if (current === previous + 1) {
        previous = current;
        continue;
      }
      ranges.push(start === previous ? String(start) : `${start}\u2013${previous}`);
      start = previous = current;
    }
    ranges.push(start === previous ? String(start) : `${start}\u2013${previous}`);
    return { count: indices.length, text: ranges.join("\uFF0C") };
  }
  function hiddenFloorGuardIsHidden(message) {
    return message?.is_system === true || message?.is_system === "true" || message?.is_system === 1;
  }
  function hiddenFloorGuardHash(value) {
    const text = String(value ?? "");
    let first = 2166136261;
    let second = 2654435769;
    for (let index = 0; index < text.length; index++) {
      const code = text.charCodeAt(index);
      first = Math.imul(first ^ code, 16777619);
      second = Math.imul(second ^ code, 2246822519);
    }
    return (first >>> 0).toString(16).padStart(8, "0") + (second >>> 0).toString(16).padStart(8, "0") + ":" + text.length;
  }
  function hiddenFloorGuardCreateFingerprintsForIndices(chat, indices, hashContent = hiddenFloorGuardHash) {
    const messages = Array.isArray(chat) ? chat : [];
    const selected = Array.isArray(indices) ? [...new Set(indices.map(Number).filter((index) => Number.isSafeInteger(index) && index >= 0 && index < messages.length))] : [];
    const hashCache = /* @__PURE__ */ new Map();
    const hashAt = (index) => {
      if (index < 0 || index >= messages.length) return "";
      if (!hashCache.has(index)) {
        const message = messages[index];
        hashCache.set(index, hashContent(String(message?.mes ?? message?.message ?? "")));
      }
      return hashCache.get(index);
    };
    return selected.map((index) => {
      const message = messages[index];
      const extra = message?.extra && typeof message.extra === "object" ? message.extra : {};
      return {
        index,
        genId: String(extra.gen_id ?? message?.gen_id ?? ""),
        sendDate: String(message?.send_date ?? message?.sendDate ?? extra.send_date ?? ""),
        name: String(message?.name ?? message?.name2 ?? ""),
        isUser: message?.is_user === true || message?.is_user === "true" || message?.is_user === 1,
        contentHash: hashAt(index),
        prevHash: hashAt(index - 1),
        nextHash: hashAt(index + 1)
      };
    });
  }
  function hiddenFloorGuardCreateFingerprints(chat, hashContent = hiddenFloorGuardHash) {
    const messages = Array.isArray(chat) ? chat : [];
    return hiddenFloorGuardCreateFingerprintsForIndices(
      messages,
      Array.from({ length: messages.length }, (_, index) => index),
      hashContent
    );
  }
  function hiddenFloorGuardMatchFingerprint(record, candidates, usedIndices = /* @__PURE__ */ new Set(), reservedGenIds = /* @__PURE__ */ new Set()) {
    const recordGenId = String(record?.genId ?? "");
    const recordSendDate = String(record?.sendDate ?? "");
    const recordName = String(record?.name ?? "");
    const recordIsUser = typeof record?.isUser === "boolean" ? record.isUser : null;
    const exact = [];
    const fallback = [];
    for (const candidate of candidates || []) {
      if (usedIndices.has(candidate.index)) continue;
      const candidateGenId = String(candidate?.genId ?? "");
      if (!recordGenId && candidateGenId && reservedGenIds.has(candidateGenId)) continue;
      if (recordGenId && candidateGenId) {
        if (recordGenId !== candidateGenId) continue;
        exact.push(candidate);
        continue;
      }
      const candidateSendDate = String(candidate?.sendDate ?? "");
      const candidateName = String(candidate?.name ?? "");
      const candidateIsUser = typeof candidate?.isUser === "boolean" ? candidate.isUser : null;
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
      const score = (contentMatch ? 4 : 0) + (dateMatch ? 3 : 0) + (nameMatch ? 2 : 0) + (senderMatch ? 2 : 0) + (prevMatch ? 1 : 0) + (nextMatch ? 1 : 0);
      fallback.push({
        candidate,
        score,
        dateMatch,
        nameMatch,
        senderMatch,
        contentMatch,
        prevMatch,
        nextMatch,
        contextMatch
      });
    }
    if (exact.length) {
      if (exact.length !== 1) return null;
      return { index: exact[0].index, score: 100, confidence: "high" };
    }
    const dateMatches = fallback.filter((item) => item.dateMatch && item.nameMatch && item.senderMatch);
    if (dateMatches.length === 1) {
      const best2 = dateMatches[0];
      if (!best2.contentMatch && !best2.contextMatch) return null;
      return { index: best2.candidate.index, score: best2.score, confidence: "high" };
    }
    if (dateMatches.length > 1) {
      const disambiguated = dateMatches.filter((item) => item.contentMatch && item.contextMatch);
      const competingContext = dateMatches.some((item) => item.prevMatch && item.nextMatch && !disambiguated.includes(item));
      if (disambiguated.length !== 1 || competingContext) return null;
      const best2 = disambiguated[0];
      return { index: best2.candidate.index, score: best2.score, confidence: "high" };
    }
    const fallbackMatches = fallback.filter((item) => item.nameMatch && item.senderMatch && item.contentMatch && item.contextMatch);
    if (fallbackMatches.length !== 1) return null;
    const best = fallbackMatches[0];
    return { index: best.candidate.index, score: best.score, confidence: "high" };
  }
  function hiddenFloorGuardAnalyze(records, chat, hashContent = hiddenFloorGuardHash) {
    const messages = Array.isArray(chat) ? chat : [];
    const sourceRecords = Array.isArray(records) ? records : [];
    const candidates = messages.map((message, index) => {
      const extra = message?.extra && typeof message.extra === "object" ? message.extra : {};
      return {
        index,
        genId: String(extra.gen_id ?? message?.gen_id ?? ""),
        sendDate: String(message?.send_date ?? message?.sendDate ?? extra.send_date ?? ""),
        name: String(message?.name ?? message?.name2 ?? ""),
        isUser: message?.is_user === true || message?.is_user === "true" || message?.is_user === 1,
        isHidden: hiddenFloorGuardIsHidden(message)
      };
    });
    const byGenId = /* @__PURE__ */ new Map();
    for (const candidate of candidates) {
      if (!candidate.genId) continue;
      const list = byGenId.get(candidate.genId) || [];
      list.push(candidate);
      byGenId.set(candidate.genId, list);
    }
    const reservedGenIds = new Set(sourceRecords.map((record) => String(record?.genId ?? "")).filter(Boolean));
    const orderedRecords = sourceRecords.slice().sort((a, b) => Number(Boolean(b?.genId)) - Number(Boolean(a?.genId)));
    const usedIndices = /* @__PURE__ */ new Set();
    const stillHidden = [];
    const lost = [];
    const missing = [];
    let fullCandidates = null;
    const getFullCandidates = () => {
      if (!fullCandidates) fullCandidates = hiddenFloorGuardCreateFingerprints(messages, hashContent);
      return fullCandidates;
    };
    for (const record of orderedRecords) {
      const recordGenId = String(record?.genId ?? "");
      let match = null;
      if (recordGenId) {
        const exact = (byGenId.get(recordGenId) || []).filter((item) => !usedIndices.has(item.index));
        if (exact.length === 1) {
          match = { index: exact[0].index, score: 100, confidence: "high" };
        } else if (exact.length === 0) {
          match = hiddenFloorGuardMatchFingerprint(record, getFullCandidates(), usedIndices, reservedGenIds);
        }
      } else {
        match = hiddenFloorGuardMatchFingerprint(record, getFullCandidates(), usedIndices, reservedGenIds);
      }
      if (!match || match.confidence !== "high") {
        missing.push(record);
        continue;
      }
      usedIndices.add(match.index);
      const entry = {
        record,
        recordId: String(record?.recordId || ""),
        index: match.index,
        score: match.score,
        confidence: match.confidence
      };
      if (hiddenFloorGuardIsHidden(messages[match.index])) stillHidden.push(entry);
      else lost.push(entry);
    }
    const newHiddenIndices = candidates.filter((candidate) => candidate.isHidden && !usedIndices.has(candidate.index)).map((candidate) => candidate.index);
    const newHidden = hiddenFloorGuardCreateFingerprintsForIndices(messages, newHiddenIndices, hashContent);
    return { candidates: fullCandidates || candidates, stillHidden, lost, missing, newHidden };
  }
  function hiddenFloorGuardGroupRanges(indices) {
    const sorted = [...new Set((indices || []).map(Number).filter(Number.isSafeInteger))].sort((a, b) => a - b);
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
  function hiddenFloorGuardSelectRecoveryBatch(records, chat, targetRecordIds) {
    const ids = [...new Set((targetRecordIds || []).map((value) => String(value || "")).filter(Boolean))];
    const analysis = hiddenFloorGuardAnalyze(records, chat);
    const stillHiddenById = /* @__PURE__ */ new Map();
    const lostById = /* @__PURE__ */ new Map();
    const duplicateIds = /* @__PURE__ */ new Set();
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
    const missingIds = ids.filter((id) => duplicateIds.has(id) || stillHiddenById.has(id) && lostById.has(id) || !stillHiddenById.has(id) && !lostById.has(id));
    if (missingIds.length) {
      return { ok: false, complete: false, missingIds, completedIds: [], range: null, entries: [] };
    }
    const completedIds = ids.filter((id) => stillHiddenById.has(id));
    const pendingEntries = ids.map((id) => lostById.get(id)).filter(Boolean).sort((a, b) => a.index - b.index);
    if (!pendingEntries.length) {
      return { ok: true, complete: true, missingIds: [], completedIds: ids, range: null, entries: [] };
    }
    const range = hiddenFloorGuardGroupRanges(pendingEntries.map((item) => item.index))[0];
    const entries = pendingEntries.filter((item) => item.index >= range.start && item.index <= range.end);
    if (entries.length !== range.end - range.start + 1) {
      return { ok: false, complete: false, missingIds: ids, completedIds: [], range: null, entries: [] };
    }
    return { ok: true, complete: false, missingIds: [], completedIds, range, entries };
  }
  function hiddenFloorGuardCreateRecord(fingerprint) {
    const savedAt = Date.now();
    const entropy = String(savedAt) + ":" + String(Math.random());
    const identity = [
      fingerprint.genId,
      fingerprint.sendDate,
      fingerprint.name,
      fingerprint.isUser,
      fingerprint.contentHash,
      fingerprint.prevHash,
      fingerprint.nextHash,
      fingerprint.index,
      entropy
    ].join("|");
    return { ...fingerprint, recordId: "hidden-" + hiddenFloorGuardHash(identity), savedAt };
  }
  function parseChatActionRangePaste(value) {
    const text = String(value ?? "").trim();
    if (!text) return null;
    let match = text.match(/^(\d+)$/);
    if (match) {
      const floor = Number(match[1]);
      if (!Number.isSafeInteger(floor)) return { error: "\u697C\u5C42\u7F16\u53F7\u8D85\u51FA\u6709\u6548\u8303\u56F4\u3002" };
      return { start: String(floor), end: String(floor) };
    }
    match = text.match(/^(\d+)\s*[-‐‑‒–—―－−]\s*(\d+)$/u);
    if (match) {
      const start = Number(match[1]);
      const end = Number(match[2]);
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) {
        return { error: "\u697C\u5C42\u7F16\u53F7\u8D85\u51FA\u6709\u6548\u8303\u56F4\u3002" };
      }
      if (start > end) return { error: "\u8D77\u59CB\u697C\u5C42\u4E0D\u80FD\u5927\u4E8E\u7ED3\u675F\u697C\u5C42\u3002" };
      return { start: String(start), end: String(end) };
    }
    const compact = text.replace(/\s+/g, "");
    if (/^\d+(?:[-‐‑‒–—―－−]\d+)?(?:[,，;；]\d+(?:[-‐‑‒–—―－−]\d+)?)+$/u.test(compact)) {
      return { error: "\u590D\u5236\u5185\u5BB9\u5305\u542B\u591A\u4E2A\u4E0D\u8FDE\u7EED\u8303\u56F4\uFF1B\u5F53\u524D\u8F93\u5165\u6846\u4E00\u6B21\u53EA\u80FD\u5904\u7406\u4E00\u6BB5\uFF0C\u8BF7\u9010\u6BB5\u8F93\u5165\u3002" };
    }
    return null;
  }
  function bindChatActionRangePaste(targetInput, startInput, endInput, notify = () => {
  }, EventCtor = targetInput?.ownerDocument?.defaultView?.Event) {
    if (!targetInput?.addEventListener) return () => {
    };
    const handler = (event) => {
      const parsed = parseChatActionRangePaste(event.clipboardData?.getData("text/plain") || "");
      if (!parsed) return;
      if (parsed.error) {
        event.preventDefault();
        notify("info", parsed.error);
        return;
      }
      event.preventDefault();
      startInput.value = String(parsed.start);
      endInput.value = String(parsed.end);
      if (EventCtor) {
        startInput.dispatchEvent(new EventCtor("input", { bubbles: true }));
        endInput.dispatchEvent(new EventCtor("input", { bubbles: true }));
      }
    };
    targetInput.addEventListener("paste", handler);
    return () => targetInput.removeEventListener("paste", handler);
  }
  function createSessionFloorModule(context) {
    const signal = context?.signal;
    const host = context.services.get("host");
    const hostWindow = host.hostWindow;
    const hostDocument = host.hostDocument;
    const registry = context.services.get("session-pages");
    const chatContext = context.services.get("chat-context");
    const visibilityStore = context.services.get("chat-visibility-store");
    const settings = context.settings;
    if (!signal || signal.aborted) throw new Error("\u697C\u5C42\u4FA0\u9700\u8981\u6709\u6548\u7684\u6A21\u5757 AbortSignal\u3002");
    if (!hostWindow || !hostDocument) throw new Error("\u697C\u5C42\u4FA0\u9700\u8981\u5DF2\u9A8C\u8BC1\u7684\u5BBF\u4E3B window/document\u3002");
    if (!registry?.register || !chatContext?.getActive || !chatContext?.executeSlashCommand || !chatContext?.subscribeLifecycle || !chatContext?.subscribeEvents || !visibilityStore?.read || !visibilityStore?.write) {
      throw new Error("\u697C\u5C42\u4FA0\u7F3A\u5C11 Core API v3 \u6240\u9700\u670D\u52A1\u3002");
    }
    const guardState = {
      observer: null,
      removalObserver: null,
      observedChat: null,
      frame: 0,
      unsubscribeLifecycle: null,
      unsubscribeMessageDeleted: null,
      generation: 0,
      verificationPromise: null,
      busy: false,
      quickHideBusy: false,
      autoHideEventSource: null,
      suppress: false,
      status: "idle",
      error: "",
      pending: null,
      records: [],
      currentChatKey: "",
      lastNoticeKey: "",
      started: false,
      stopped: false
    };
    let pageRoot = null;
    let currentChatKey = "";
    let pageStyle = null;
    let disposed = false;
    let unregisterPage = null;
    let quickHideAutoEnabled = false;
    let quickHideKeepCount = null;
    let lastAutoHideMessageId = -1;
    let pendingAutoQuickHideChatKey = null;
    try {
      quickHideAutoEnabled = settings.get("autoQuickHide", false) === true;
    } catch {
    }
    try {
      const storedCount = settings.get("quickHideCount", null);
      const parsedCount = Number(String(storedCount ?? "").trim());
      quickHideKeepCount = /^\d+$/.test(String(storedCount ?? "").trim()) && Number.isSafeInteger(parsedCount) && parsedCount > 0 ? parsedCount : null;
    } catch {
    }
    function persistQuickHideAutoEnabled() {
      try {
        settings.set("autoQuickHide", quickHideAutoEnabled);
      } catch (error) {
        context.reportError(error, { action: "settings.write", key: "autoQuickHide" });
      }
    }
    function persistQuickHideKeepCount() {
      try {
        if (Number.isSafeInteger(quickHideKeepCount) && quickHideKeepCount > 0) {
          settings.set("quickHideCount", quickHideKeepCount);
        } else {
          settings.remove("quickHideCount");
        }
      } catch (error) {
        context.reportError(error, { action: "settings.write", key: "quickHideCount" });
      }
    }
    function notify(kind, message) {
      try {
        host.notify(kind, String(message || ""), "\u697C\u5C42\u4FA0");
      } catch (error) {
        context.reportError(error, { action: "notify" });
      }
    }
    function assertActive() {
      if (signal.aborted || guardState.stopped) throw new Error("\u697C\u5C42\u4FA0\u5DF2\u505C\u7528\uFF0C\u5F53\u524D\u64CD\u4F5C\u5DF2\u53D6\u6D88\u3002");
    }
    function getAutoHideLastMessageId(snapshot) {
      const raw = snapshot?.lastMessageId;
      const lastMessageId = Number(raw);
      if (raw !== null && raw !== void 0 && Number.isSafeInteger(lastMessageId)) return lastMessageId;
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
        expectedChatKey: snapshot.chatKey
      }).finally(() => {
        if (!pendingAutoQuickHideChatKey || !quickHideAutoEnabled || signal.aborted || guardState.stopped) return;
        const pendingChatKey = pendingAutoQuickHideChatKey;
        pendingAutoQuickHideChatKey = null;
        let latest = null;
        try {
          latest = chatContext.getActive();
        } catch {
        }
        const nextKeepCount = quickHideKeepCount;
        if (latest && latest.chatKey === pendingChatKey && Number.isSafeInteger(nextKeepCount) && nextKeepCount > 0) {
          queueAutoQuickHide(latest, nextKeepCount);
        }
      });
    }
    function bindAutoQuickHideEvents() {
      if (!quickHideAutoEnabled || guardState.autoHideEventSource || signal.aborted || guardState.stopped) {
        return Boolean(guardState.autoHideEventSource);
      }
      let snapshot = null;
      try {
        snapshot = chatContext.getActive();
      } catch {
      }
      lastAutoHideMessageId = getAutoHideLastMessageId(snapshot);
      const onMessageReceived = (messageId) => {
        if (signal.aborted || guardState.stopped || !quickHideAutoEnabled) return;
        let activeSnapshot = null;
        try {
          activeSnapshot = chatContext.getActive();
        } catch {
        }
        if (!activeSnapshot) return;
        const eventMessageId = Number(messageId);
        const receivedMessageId = Number.isSafeInteger(eventMessageId) ? eventMessageId : getAutoHideLastMessageId(activeSnapshot);
        if (!Number.isSafeInteger(receivedMessageId) || receivedMessageId <= lastAutoHideMessageId) return;
        lastAutoHideMessageId = receivedMessageId;
        const chat = Array.isArray(activeSnapshot.chat) ? activeSnapshot.chat : [];
        const message = chat[receivedMessageId];
        if (!message || message.is_user || message.is_system) return;
        const keepCount = quickHideKeepCount;
        if (!Number.isSafeInteger(keepCount) || keepCount < 1) return;
        queueAutoQuickHide(activeSnapshot, keepCount);
      };
      try {
        const unsubscribe = chatContext.subscribeEvents(["MESSAGE_RECEIVED"], onMessageReceived);
        guardState.autoHideEventSource = unsubscribe;
        return true;
      } catch (error) {
        guardState.autoHideEventSource = null;
        if (error?.code !== "TLE_HOST_CAPABILITY_UNSUPPORTED") {
          context.reportError(error, { action: "auto-hide.subscribe" });
        }
        return false;
      }
    }
    function unbindAutoQuickHideEvents() {
      try {
        guardState.autoHideEventSource?.();
      } catch {
      }
      guardState.autoHideEventSource = null;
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
        notify("info", "\u8BF7\u5148\u8BBE\u7F6E\u9700\u8981\u4FDD\u7559\u7684\u6700\u65B0\u697C\u5C42\u6570\u91CF\uFF0C\u518D\u5F00\u542F\u81EA\u52A8\u9690\u85CF\u3002");
        return;
      }
      quickHideAutoEnabled = true;
      persistQuickHideAutoEnabled();
      if (!bindAutoQuickHideEvents()) {
        quickHideAutoEnabled = false;
        persistQuickHideAutoEnabled();
        if (checkbox) checkbox.checked = false;
        notify("warning", "\u5F53\u524D\u9152\u9986\u73AF\u5883\u672A\u63D0\u4F9B\u5B8C\u6574\u7684\u6D88\u606F\u63A5\u6536/\u5220\u9664\u4E8B\u4EF6\uFF0C\u81EA\u52A8\u9690\u85CF\u672A\u542F\u7528\u3002");
        return;
      }
      let snapshot = null;
      try {
        snapshot = chatContext.getActive();
      } catch {
      }
      if (snapshot) queueAutoQuickHide(snapshot, keepCount);
    }
    function hiddenFloorGuardBindEvents() {
      if (guardState.unsubscribeLifecycle || signal.aborted) return;
      guardState.unsubscribeLifecycle = chatContext.subscribeLifecycle((event) => {
        if (signal.aborted || guardState.stopped) return;
        const type = event?.type || "chat-changed";
        if (type === "chat-changed" || type === "chat-loaded" || type === "chat-root-changed") {
          const identity = event?.chatKey ? event : null;
          lastAutoHideMessageId = getAutoHideLastMessageId(identity);
          pendingAutoQuickHideChatKey = null;
          hiddenFloorGuardAttachObserver();
          if (identity) {
            hiddenFloorGuardScheduleVerify();
          } else {
            if (guardState.frame) hostWindow.cancelAnimationFrame?.(guardState.frame);
            guardState.frame = 0;
            guardState.generation++;
            guardState.currentChatKey = "";
            guardState.records = [];
            guardState.pending = null;
            guardState.status = "idle";
            guardState.error = "";
            guardState.lastNoticeKey = "";
            hiddenFloorGuardUpdateUI();
          }
          if (pageRoot) {
            let summary = null;
            try {
              summary = identity ? chatContext.getSummary() : null;
            } catch {
            }
            updatePageUI(summary || {
              chatKey: null,
              lastMessageId: -1,
              messageCount: 0,
              hiddenMessageIds: []
            });
          }
          const keepCount = quickHideKeepCount;
          if (quickHideAutoEnabled && identity && Number.isSafeInteger(keepCount) && keepCount > 0) {
            queueAutoQuickHide(identity, keepCount);
          }
        }
      });
      try {
        guardState.unsubscribeMessageDeleted = chatContext.subscribeEvents(["MESSAGE_DELETED"], () => {
          if (signal.aborted || guardState.stopped) return;
          const snapshot = chatContext.getActive();
          lastAutoHideMessageId = getAutoHideLastMessageId(snapshot);
          pendingAutoQuickHideChatKey = null;
          updatePageUI(snapshot);
          hiddenFloorGuardScheduleVerify();
          const keepCount = quickHideKeepCount;
          if (quickHideAutoEnabled && snapshot && Number.isSafeInteger(keepCount) && keepCount > 0) {
            queueAutoQuickHide(snapshot, keepCount);
          }
        });
      } catch (error) {
        if (error?.code !== "TLE_HOST_CAPABILITY_UNSUPPORTED") throw error;
        context.reportError(error, { action: "message-delete-event-fallback" });
      }
    }
    function hiddenFloorGuardStart() {
      if (guardState.started || signal.aborted || guardState.stopped) return;
      guardState.started = true;
      guardState.status = "loading";
      guardState.error = "";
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
      guardState.removalObserver?.disconnect();
      guardState.removalObserver = null;
      guardState.observedChat = null;
      if (guardState.frame) hostWindow.cancelAnimationFrame?.(guardState.frame);
      guardState.frame = 0;
      guardState.unsubscribeLifecycle?.();
      guardState.unsubscribeLifecycle = null;
      guardState.unsubscribeMessageDeleted?.();
      guardState.unsubscribeMessageDeleted = null;
      guardState.pending = null;
      guardState.busy = false;
      guardState.suppress = false;
      guardState.status = "stopped";
      hiddenFloorGuardUpdateUI();
    }
    function syncChatActionClearButton(input, button) {
      if (button) button.hidden = !String(input?.value || "").length;
    }
    function makeChatActionInput(action, part = "") {
      const inputId = part ? `${action.id}-${part}` : action.id;
      const wrap = hostDocument.createElement("div");
      wrap.className = "tle-chat-tools-input-wrap";
      const input = hostDocument.createElement("input");
      input.id = `tle-chat-tools-${inputId}`;
      input.className = "text_pole";
      input.type = "text";
      input.inputMode = action.inputMode;
      input.maxLength = action.maxLength;
      input.autocomplete = "off";
      input.spellcheck = false;
      input.placeholder = part === "end" ? "\u7EC8\u70B9\u6570\u5B57" : part === "start" ? "\u8D77\u70B9\u6570\u5B57" : action.placeholder;
      input.setAttribute("aria-label", part === "start" ? "\u8303\u56F4\u8D77\u70B9 mesid" : part === "end" ? "\u8303\u56F4\u7EC8\u70B9 mesid" : action.title);
      input.dataset.chatActionInput = inputId;
      const clearButton = hostDocument.createElement("button");
      clearButton.type = "button";
      clearButton.className = "menu_button menu_button_icon tle-chat-tools-clear";
      clearButton.dataset.chatActionClear = inputId;
      clearButton.hidden = true;
      clearButton.title = "\u6E05\u9664\u8F93\u5165";
      clearButton.setAttribute("aria-label", "\u6E05\u9664" + (part === "start" ? "\u8303\u56F4\u8D77\u70B9" : part === "end" ? "\u8303\u56F4\u7EC8\u70B9" : action.title));
      clearButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
      input.addEventListener("input", () => syncChatActionClearButton(input, clearButton));
      wrap.append(input, clearButton);
      return { wrap, input, clearButton };
    }
    function createChatActionRow(action) {
      const row = hostDocument.createElement("section");
      row.className = "tle-chat-tools-action";
      row.dataset.chatActionRow = action.id;
      const label = hostDocument.createElement("label");
      label.htmlFor = action.id === "range" ? "tle-chat-tools-range-start" : `tle-chat-tools-${action.id}`;
      label.textContent = action.title;
      const control = hostDocument.createElement("div");
      control.className = "tle-chat-tools-control";
      let primaryInput;
      let inputContent;
      if (action.id === "range") {
        const start = makeChatActionInput(action, "start");
        const end = makeChatActionInput(action, "end");
        bindChatActionRangePaste(start.input, start.input, end.input, notify);
        bindChatActionRangePaste(end.input, start.input, end.input, notify);
        const inputs = hostDocument.createElement("div");
        inputs.className = "tle-chat-tools-range-inputs";
        const separator = hostDocument.createElement("span");
        separator.className = "tle-chat-tools-range-separator";
        separator.textContent = "-";
        separator.setAttribute("aria-hidden", "true");
        inputs.append(start.wrap, separator, end.wrap);
        primaryInput = start.input;
        inputContent = inputs;
      } else {
        const single = makeChatActionInput(action);
        primaryInput = single.input;
        inputContent = single.wrap;
      }
      const submitGroup = hostDocument.createElement("div");
      submitGroup.className = "tle-chat-tools-submit-group";
      const submitButtons = [];
      for (const item of action.buttons) {
        const submit = hostDocument.createElement("button");
        submit.type = "button";
        submit.className = "menu_button";
        submit.dataset.chatActionSubmit = item.id;
        submit.textContent = item.label;
        submit.setAttribute("aria-label", item.label + action.title);
        submitGroup.appendChild(submit);
        submitButtons.push(submit);
      }
      if (action.id === "jump") {
        primaryInput.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" || event.isComposing) return;
          event.preventDefault();
          void runChatAction("jump", primaryInput, submitButtons[0]);
        });
      }
      control.append(inputContent, submitGroup);
      row.append(label, control);
      if (action.id === "range") {
        const hint = hostDocument.createElement("small");
        hint.id = "tle-chat-tools-range-hint";
        hint.className = "tle-chat-tools-range-help";
        hint.textContent = "\u590D\u5236\u7684\u5355\u6BB5\u8303\u56F4\u53EF\u7C98\u8D34\u5230\u4EFB\u4E00\u6846\u81EA\u52A8\u62C6\u5206\uFF1B\u5355\u5C42\u8303\u56F4\u81EA\u52A8\u586B\u5165\u4E24\u6846\u3002";
        row.appendChild(hint);
        row.querySelectorAll("[data-chat-action-input]").forEach((item) => {
          item.setAttribute("aria-describedby", hint.id);
        });
      }
      return row;
    }
    async function runChatAction(actionId, input, button) {
      assertActive();
      const inputId = actionId === "jump" ? "jump" : "range";
      const action = CHAT_ACTIONS.find((item) => item.id === inputId);
      const expectedInput = inputId === "range" ? "range-start" : "jump";
      if (!action || !["jump", "hide", "unhide"].includes(actionId) || input?.dataset.chatActionInput !== expectedInput || !button || button.disabled) return;
      const snapshot = chatContext.getActive();
      if (!snapshot) {
        notify("error", "\u8BF7\u5148\u8FDB\u5165\u4E00\u4E2A\u89D2\u8272\u6216\u7FA4\u804A\u3002");
        return;
      }
      if (snapshot.lastMessageId < 0) {
        notify("error", "\u5F53\u524D\u804A\u5929\u8FD8\u6CA1\u6709\u6D88\u606F\u3002");
        return;
      }
      let command = "", successMessage = "", actionRange = null;
      const row = input.closest("[data-chat-action-row]");
      if (actionId === "jump") {
        const raw = input.value.trim();
        if (!/^\d+$/.test(raw)) {
          notify("error", "\u8BF7\u8F93\u5165\u6709\u6548\u7684 mesid\uFF08\u975E\u8D1F\u6574\u6570\uFF09\u3002");
          input.focus();
          return;
        }
        const messageId = Number(raw);
        if (!Number.isSafeInteger(messageId) || messageId > snapshot.lastMessageId) {
          notify("error", `\u697C\u5C42\u8303\u56F4\u4E3A 0\u2013${snapshot.lastMessageId}\u3002`);
          input.focus();
          return;
        }
        command = `/chat-jump ${messageId}`;
        successMessage = `\u5DF2\u8DF3\u8F6C\u5230\u7B2C ${messageId} \u697C\u3002`;
      } else {
        const endInput = row?.querySelector('[data-chat-action-input="range-end"]');
        const startRaw = input.value.trim(), endRaw = endInput?.value.trim() || "";
        if (!/^\d+$/.test(startRaw)) {
          notify("error", "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u8D77\u59CB\u697C\u5C42\uFF08\u975E\u8D1F\u6574\u6570\uFF09\u3002");
          input.focus();
          return;
        }
        if (!/^\d+$/.test(endRaw)) {
          notify("error", "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u7ED3\u675F\u697C\u5C42\uFF08\u975E\u8D1F\u6574\u6570\uFF09\u3002");
          endInput?.focus();
          return;
        }
        const start = Number(startRaw), end = Number(endRaw);
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) {
          notify("error", "\u697C\u5C42\u7F16\u53F7\u8D85\u51FA\u6709\u6548\u8303\u56F4\u3002");
          input.focus();
          return;
        }
        if (start > end) {
          notify("error", "\u8D77\u59CB\u697C\u5C42\u4E0D\u80FD\u5927\u4E8E\u7ED3\u675F\u697C\u5C42\u3002");
          input.focus();
          return;
        }
        if (end > snapshot.lastMessageId) {
          notify("error", `\u5F53\u524D\u804A\u5929\u6700\u540E\u4E00\u697C\u4E3A ${snapshot.lastMessageId}\u3002`);
          endInput?.focus();
          return;
        }
        actionRange = { start, end };
        command = `/${actionId} ${start}-${end}`;
        successMessage = actionId === "hide" ? `\u5DF2\u9690\u85CF ${start}\u2013${end} \u697C\u3002` : `\u5DF2\u6062\u590D ${start}\u2013${end} \u697C\u3002`;
      }
      const inputs = [...row?.querySelectorAll("[data-chat-action-input]") || []];
      const clearButtons = [...row?.querySelectorAll("[data-chat-action-clear]") || []];
      const submitButtons = [...row?.querySelectorAll("[data-chat-action-submit]") || []];
      inputs.forEach((item) => {
        item.disabled = true;
      });
      clearButtons.forEach((item) => {
        item.disabled = true;
      });
      submitButtons.forEach((item) => {
        item.disabled = true;
      });
      button.dataset.busy = "true";
      const protectHiddenChange = actionId === "hide" || actionId === "unhide";
      const hiddenGuardTargets = protectHiddenChange && actionRange ? hiddenFloorGuardCreateFingerprints(snapshot.chat).filter((item) => item.index >= actionRange.start && item.index <= actionRange.end).filter((item) => actionId !== "unhide" || hiddenFloorGuardIsHidden(snapshot.chat[item.index])) : [];
      if (protectHiddenChange) guardState.suppress = true;
      try {
        assertActive();
        const result = await chatContext.executeSlashCommand(command, snapshot.chatKey);
        assertActive();
        if (result?.isError) throw new Error(result.errorMessage || "\u9152\u9986\u6267\u884C\u547D\u4EE4\u5931\u8D25\u3002");
        if (result?.isAborted || result?.isQuietlyAborted) throw new Error(result.abortReason || "\u547D\u4EE4\u5DF2\u4E2D\u6B62\u3002");
        if (protectHiddenChange) {
          try {
            await hiddenFloorGuardCommitNativeAction(actionId, hiddenGuardTargets, snapshot.chatKey);
          } catch (backupError) {
            assertActive();
            guardState.status = "error";
            guardState.error = "\u539F\u751F\u697C\u5C42\u64CD\u4F5C\u5DF2\u5B8C\u6210\uFF0C\u4F46\u4FDD\u62A4\u5907\u4EFD\u672A\u80FD\u540C\u6B65\uFF1A" + (backupError?.message || backupError);
            hiddenFloorGuardUpdateUI();
            hiddenFloorGuardNotify("error", guardState.error);
          }
        }
        assertActive();
        notify("success", successMessage);
      } catch (error) {
        if (!signal.aborted && !guardState.stopped) notify("error", error?.message || "\u547D\u4EE4\u6267\u884C\u5931\u8D25\u3002");
      } finally {
        guardState.suppress = false;
        if (!signal.aborted && !guardState.stopped) {
          inputs.forEach((item) => {
            item.disabled = false;
          });
          clearButtons.forEach((item) => {
            item.disabled = false;
          });
          submitButtons.forEach((item) => {
            item.disabled = false;
          });
          delete button.dataset.busy;
          hiddenFloorGuardScheduleVerify();
          updatePageUI();
        }
      }
    }
    async function restoreLatestQuickHideWindow(keepCount, expectedChatKey) {
      const snapshot = chatContext.getActive();
      if (!snapshot || snapshot.chatKey !== expectedChatKey) {
        throw new Error("\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u5DF2\u53D6\u6D88\u6062\u590D\u6700\u65B0\u697C\u5C42\u3002");
      }
      const chat = Array.isArray(snapshot.chat) ? snapshot.chat : [];
      const lastMessageId = Number(snapshot.lastMessageId);
      if (!chat.length || !Number.isSafeInteger(lastMessageId) || lastMessageId !== chat.length - 1) {
        throw new Error("\u65E0\u6CD5\u786E\u8BA4\u6700\u65B0\u697C\u5C42\u8303\u56F4\uFF0C\u5DF2\u53D6\u6D88\u6062\u590D\u64CD\u4F5C\u3002");
      }
      const windowStart = Math.max(0, lastMessageId - keepCount + 1);
      const hiddenTargets = hiddenFloorGuardCreateFingerprints(chat).filter((item) => item.index >= windowStart && item.index <= lastMessageId && hiddenFloorGuardIsHidden(chat[item.index]));
      if (!hiddenTargets.length) return 0;
      const unhideStart = hiddenTargets[0].index;
      const unhideEnd = hiddenTargets[hiddenTargets.length - 1].index;
      const result = await chatContext.executeSlashCommand("/unhide " + unhideStart + "-" + unhideEnd, expectedChatKey);
      assertActive();
      if (result?.isError) throw new Error(result.errorMessage || "\u9152\u9986\u6267\u884C\u6062\u590D\u9690\u85CF\u547D\u4EE4\u5931\u8D25\u3002");
      if (result?.isAborted || result?.isQuietlyAborted) {
        throw new Error(result.abortReason || "\u6062\u590D\u6700\u65B0\u697C\u5C42\u5DF2\u4E2D\u6B62\u3002");
      }
      try {
        await hiddenFloorGuardCommitNativeAction("unhide", hiddenTargets, expectedChatKey);
      } catch (backupError) {
        assertActive();
        guardState.status = "error";
        guardState.error = "\u6700\u65B0\u697C\u5C42\u5DF2\u6062\u590D\u663E\u793A\uFF0C\u4F46\u4FDD\u62A4\u5907\u4EFD\u672A\u80FD\u540C\u6B65\uFF1A" + (backupError?.message || backupError);
        hiddenFloorGuardUpdateUI();
        hiddenFloorGuardNotify("error", guardState.error);
      }
      assertActive();
      const latest = chatContext.getActive();
      if (!latest || latest.chatKey !== expectedChatKey) {
        throw new Error("\u6062\u590D\u547D\u4EE4\u6267\u884C\u540E\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u8BF7\u6838\u9A8C\u6700\u65B0\u697C\u5C42\u3002");
      }
      const latestChat = Array.isArray(latest.chat) ? latest.chat : [];
      if (latestChat.slice(unhideStart, unhideEnd + 1).some(hiddenFloorGuardIsHidden)) {
        throw new Error("\u6700\u8FD1 " + keepCount + " \u5C42\u4E2D\u4ECD\u6709\u9690\u85CF\u697C\u5C42\uFF0C\u6062\u590D\u6838\u9A8C\u672A\u901A\u8FC7\u3002");
      }
      return hiddenTargets.length;
    }
    async function runQuickHide(input, button, options = {}) {
      const automatic = options.automatic === true;
      assertActive();
      if (!automatic && (!input || !button || button.disabled) || guardState.quickHideBusy) return false;
      const raw = String(automatic ? options.keepCount ?? quickHideKeepCount ?? "" : input?.value || "").trim();
      if (!/^\d+$/.test(raw)) {
        if (!automatic) {
          notify("error", "\u8BF7\u8F93\u5165\u9700\u8981\u4FDD\u7559\u7684\u6700\u65B0\u697C\u5C42\u6570\u91CF\uFF08\u6B63\u6574\u6570\uFF09\u3002");
          input?.focus();
        }
        return false;
      }
      const keepCount = Number(raw);
      if (!Number.isSafeInteger(keepCount) || keepCount < 1) {
        if (!automatic) {
          notify("error", "\u4FDD\u7559\u6570\u91CF\u5FC5\u987B\u662F\u6B63\u6574\u6570\u3002");
          input?.focus();
        }
        return false;
      }
      const snapshot = chatContext.getActive();
      if (!snapshot || options.expectedChatKey && snapshot.chatKey !== options.expectedChatKey) {
        if (!automatic) notify("error", "\u8BF7\u5148\u8FDB\u5165\u4E00\u4E2A\u89D2\u8272\u6216\u7FA4\u804A\u3002");
        return false;
      }
      const range = getQuickHideRange(snapshot, keepCount);
      const chat = Array.isArray(snapshot.chat) ? snapshot.chat : [];
      const lastMessageId = Number(snapshot.lastMessageId);
      const hasValidWindow = chat.length > 0 && Number.isSafeInteger(lastMessageId) && lastMessageId === chat.length - 1;
      const visibleWindowStart = hasValidWindow ? Math.max(0, lastMessageId - keepCount + 1) : 0;
      const hasHiddenLatest = hasValidWindow && chat.slice(visibleWindowStart, lastMessageId + 1).some(hiddenFloorGuardIsHidden);
      const needsHideRange = Boolean(range && chat.slice(range.start, range.end + 1).some((message) => !hiddenFloorGuardIsHidden(message)));
      if (!range && !automatic) {
        const total = chat.length;
        notify("info", total ? "\u5F53\u524D\u5171 " + total + " \u5C42\uFF1B\u4FDD\u7559\u6570\u91CF\u5FC5\u987B\u5C0F\u4E8E\u603B\u697C\u5C42\u6570\u3002" : "\u5F53\u524D\u804A\u5929\u8FD8\u6CA1\u6709\u6D88\u606F\u3002");
        input?.focus();
        return false;
      }
      if (!needsHideRange && !hasHiddenLatest) return false;
      guardState.quickHideBusy = true;
      guardState.suppress = true;
      if (button) button.dataset.busy = "true";
      updateQuickHideUI(snapshot);
      try {
        assertActive();
        const before = chatContext.getActive();
        if (!before || before.chatKey !== snapshot.chatKey) throw new Error("\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u5DF2\u53D6\u6D88\u5FEB\u901F\u9690\u85CF\u3002");
        if (needsHideRange) {
          const command = "/hide " + range.start + "-" + range.end;
          const result = await chatContext.executeSlashCommand(command, snapshot.chatKey);
          assertActive();
          if (result?.isError) throw new Error(result.errorMessage || "\u9152\u9986\u6267\u884C\u9690\u85CF\u547D\u4EE4\u5931\u8D25\u3002");
          if (result?.isAborted || result?.isQuietlyAborted) {
            throw new Error(result.abortReason || "\u9690\u85CF\u547D\u4EE4\u5DF2\u4E2D\u6B62\u3002");
          }
          const latest = chatContext.getActive();
          if (!latest || latest.chatKey !== snapshot.chatKey) {
            notify("warning", "\u9690\u85CF\u547D\u4EE4\u5DF2\u63D0\u4EA4\uFF0C\u4F46\u804A\u5929\u5DF2\u5207\u6362\uFF1B\u4FDD\u62A4\u8BB0\u5F55\u5C1A\u672A\u540C\u6B65\uFF0C\u8BF7\u8FD4\u56DE\u539F\u804A\u5929\u6838\u9A8C\u3002");
            return false;
          }
          try {
            await hiddenFloorGuardCommitNativeAction("hide", [], snapshot.chatKey);
          } catch (backupError) {
            assertActive();
            guardState.status = "error";
            guardState.error = "\u5FEB\u901F\u9690\u85CF\u5DF2\u5B8C\u6210\uFF0C\u4F46\u4FDD\u62A4\u5907\u4EFD\u672A\u80FD\u540C\u6B65\uFF1A" + (backupError?.message || backupError);
            hiddenFloorGuardUpdateUI();
            hiddenFloorGuardNotify("error", guardState.error);
          }
        }
        assertActive();
        await restoreLatestQuickHideWindow(keepCount, snapshot.chatKey);
        assertActive();
        if (!automatic) notify("success", "\u5DF2\u5B8C\u6210\u697C\u5C42\u6574\u7406\uFF0C\u5E76\u786E\u8BA4\u6700\u8FD1 " + keepCount + " \u5C42\u5747\u4E3A\u53EF\u89C1\u72B6\u6001\u3002");
        return true;
      } catch (error) {
        if (!signal.aborted && !guardState.stopped) {
          notify("error", (automatic ? "\u81EA\u52A8\u9690\u85CF\u5931\u8D25\uFF1A" : "") + (error?.message || "\u5FEB\u901F\u9690\u85CF\u5931\u8D25\u3002"));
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
      const snapshot = chatContext.getActive();
      if (!snapshot) {
        notify("error", "\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684\u804A\u5929\u3002");
        return;
      }
      const summary = getHiddenMessageRangeSummary(snapshot);
      if (!summary.count) {
        notify("info", "\u5F53\u524D\u804A\u5929\u6CA1\u6709\u9690\u85CF\u697C\u5C42\u3002");
        return;
      }
      try {
        let copied = false;
        try {
          await host.copyText(summary.text);
          assertActive();
          copied = true;
        } catch (error) {
          if (signal.aborted || guardState.stopped) throw error;
        }
        if (!copied) {
          assertActive();
          const textarea = hostDocument.createElement("textarea");
          textarea.value = summary.text;
          textarea.setAttribute("readonly", "");
          textarea.style.cssText = "position:fixed;inset:0 auto auto -9999px;opacity:0;";
          hostDocument.body.appendChild(textarea);
          try {
            textarea.select();
            copied = hostDocument.execCommand("copy");
          } finally {
            textarea.remove();
          }
        }
        assertActive();
        if (!copied) throw new Error("\u5F53\u524D\u73AF\u5883\u4E0D\u5141\u8BB8\u8BBF\u95EE\u526A\u8D34\u677F\u3002");
        notify("success", "\u5DF2\u590D\u5236\u9690\u85CF\u697C\u5C42\u8303\u56F4\u3002");
      } catch (error) {
        if (!signal.aborted && !guardState.stopped) notify("error", error?.message || "\u590D\u5236\u5931\u8D25\u3002");
      }
    }
    function updateQuickHideUI(snapshot = chatContext.getActive()) {
      const panel = pageRoot;
      const input = panel?.querySelector("[data-quick-hide-count]");
      const button = panel?.querySelector("[data-quick-hide-submit]");
      const status = panel?.querySelector("[data-tle-chat-tools-chat-meta]");
      if (!input || !button || !status) return;
      const chat = Array.isArray(snapshot?.chat) ? snapshot.chat : [];
      const total = Number(snapshot?.messageCount ?? chat.length);
      const lastMessageId = Number(snapshot?.lastMessageId);
      const hasMessages = Number.isSafeInteger(total) && total > 0 && Number.isSafeInteger(lastMessageId) && lastMessageId === total - 1;
      input.disabled = !hasMessages || guardState.quickHideBusy;
      input.max = String(Math.max(1, total));
      button.disabled = true;
      if (!hasMessages) {
        status.textContent = "\u5F53\u524D\u804A\u5929\u8FD8\u6CA1\u6709\u6D88\u606F\u3002";
        return;
      }
      const raw = String(input.value || "").trim();
      if (!raw) {
        status.textContent = "\u5F53\u524D\u804A\u5929\u5171 " + total + " \u6761\u6D88\u606F\uFF08mesid 0\u2013" + lastMessageId + "\uFF09\u3002";
        return;
      }
      if (!/^\d+$/.test(raw)) {
        status.textContent = "\u8BF7\u8F93\u5165 1\u2013" + total + " \u4E4B\u95F4\u7684\u6B63\u6574\u6570\u3002";
        return;
      }
      const keepCount = Number(raw);
      if (!Number.isSafeInteger(keepCount) || keepCount < 1 || keepCount > total) {
        status.textContent = "\u8BF7\u8F93\u5165 1\u2013" + total + " \u4E4B\u95F4\u7684\u6B63\u6574\u6570\u3002";
        return;
      }
      if (keepCount >= total) {
        status.textContent = "\u5F53\u524D\u5171 " + total + " \u6761\u6D88\u606F\uFF0C\u5168\u90E8\u4FDD\u7559\uFF0C\u65E0\u9700\u9690\u85CF\u3002";
        return;
      }
      const range = getQuickHideRange(snapshot, keepCount);
      if (!range) {
        status.textContent = "\u5F53\u524D\u804A\u5929\u697C\u5C42\u4FE1\u606F\u5C1A\u672A\u5C31\u7EEA\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002";
        return;
      }
      button.disabled = guardState.quickHideBusy;
      status.textContent = "\u5C06\u9690\u85CF mesid " + range.start + "\u2013" + range.end + "\uFF08" + range.hiddenCount + " \u6761\uFF09\uFF0C\u4FDD\u7559\u6700\u65B0 " + keepCount + " \u6761\uFF1B\u539F\u672C\u5DF2\u9690\u85CF\u7684\u6D88\u606F\u4E0D\u4F1A\u81EA\u52A8\u6062\u590D\u3002";
    }
    function updatePageUI(snapshot = chatContext.getActive()) {
      const panel = pageRoot;
      if (!panel) return;
      if (!snapshot) {
        updateQuickHideUI(null);
        return;
      }
      if (currentChatKey !== snapshot.chatKey) {
        currentChatKey = snapshot.chatKey;
        panel.querySelectorAll("[data-chat-action-input]").forEach((input) => {
          input.value = "";
          const clearButton = input.closest(".tle-chat-tools-input-wrap")?.querySelector("[data-chat-action-clear]");
          syncChatActionClearButton(input, clearButton);
        });
      }
      const hasMessages = snapshot.lastMessageId >= 0;
      panel.querySelectorAll("[data-chat-action-input]").forEach((input) => {
        input.disabled = !hasMessages;
      });
      panel.querySelectorAll("[data-chat-action-submit], [data-chat-action-clear]").forEach((button) => {
        button.disabled = !hasMessages;
      });
      const summary = getHiddenMessageRangeSummary(snapshot);
      const value = panel.querySelector("[data-tle-hidden-range]");
      const meta = panel.querySelector("[data-tle-hidden-meta]");
      const copy = panel.querySelector("[data-chat-tools-copy]");
      if (value) value.textContent = summary.text || "\u6682\u65E0\u9690\u85CF\u697C\u5C42";
      if (meta) meta.textContent = summary.count ? `\u5DF2\u9690\u85CF ${summary.count} \u6761\u6D88\u606F` : "\u5F53\u524D\u6CA1\u6709\u9690\u85CF\u6D88\u606F";
      if (copy) copy.disabled = summary.count === 0;
      panel.dataset.hiddenCount = String(summary.count);
      updateQuickHideUI(snapshot);
      hiddenFloorGuardUpdateUI();
    }
    async function hiddenFloorGuardReadRecord(chatKey, measureVerify = false) {
      assertActive();
      return visibilityStore.read(chatKey);
    }
    async function hiddenFloorGuardWriteRecord(record) {
      assertActive();
      return visibilityStore.write(record);
    }
    function hiddenFloorGuardNotify(type, message) {
      try {
        host.notify(type, message, "TLE \u9690\u85CF\u697C\u5C42\u4FDD\u62A4");
      } catch (error) {
        context.reportError(error, { action: "hidden-floor-guard.notify" });
      }
    }
    function hiddenFloorGuardUpdateUI() {
      const root = pageRoot?.querySelector("[data-tle-hidden-protection]");
      if (!root) return;
      const guard = guardState;
      const status = root.querySelector("[data-tle-hidden-protection-status]");
      const alert = root.querySelector("[data-tle-hidden-protection-alert]");
      const actions = root.querySelector("[data-tle-hidden-protection-actions]");
      const restore = root.querySelector('[data-hidden-guard-action="restore"]');
      const accept = root.querySelector('[data-hidden-guard-action="accept"]');
      if (guard.status === "error") {
        if (status) status.textContent = "\u4FDD\u62A4\u5B58\u50A8\u4E0D\u53EF\u7528\uFF1A" + (guard.error || "IndexedDB \u521D\u59CB\u5316\u5931\u8D25\u3002");
        if (alert) alert.hidden = true;
        if (actions) actions.hidden = true;
        return;
      }
      const pending = guard.pending;
      if (pending) {
        const lost = pending.lost || [];
        const missing = pending.missing || [];
        const recoverable = lost.filter((item) => item.confidence === "high").length;
        if (status) status.textContent = "\u81EA\u52A8\u5907\u4EFD\u4E0E\u6838\u9A8C\u5DF2\u5F00\u542F \xB7 \u5F53\u524D\u8BB0\u5F55 " + guard.records.length + " \u6761";
        const parts = [];
        if (lost.length) parts.push(lost.length + " \u6761\u539F\u672C\u9690\u85CF\u7684\u6D88\u606F\u73B0\u5728\u5904\u4E8E\u663E\u793A\u72B6\u6001");
        if (missing.length) parts.push(missing.length + " \u6761\u65E7\u8BB0\u5F55\u65E0\u6CD5\u53EF\u9760\u5B9A\u4F4D\uFF08\u53EF\u80FD\u5DF2\u5220\u9664\u6216\u5185\u5BB9\u5DF2\u53D8\u5316\uFF09");
        if (alert) {
          alert.textContent = parts.join("\uFF1B") + "\u3002TLE \u4E0D\u4F1A\u81EA\u52A8\u91CD\u65B0\u9690\u85CF\u3002\u53EF\u53EF\u9760\u6062\u590D " + recoverable + " \u6761\u3002";
          alert.hidden = false;
        }
        if (actions) actions.hidden = false;
        if (restore) restore.disabled = guard.busy || recoverable === 0;
        if (accept) accept.disabled = guard.busy;
        return;
      }
      if (status) {
        status.textContent = guard.status === "ready" ? "\u81EA\u52A8\u5907\u4EFD\u4E0E\u6838\u9A8C\u5DF2\u5F00\u542F \xB7 \u5F53\u524D\u4FDD\u62A4 " + guard.records.length + " \u6761\u9690\u85CF\u6D88\u606F" : guard.status === "loading" ? "\u6B63\u5728\u6838\u9A8C\u5F53\u524D\u804A\u5929\u2026" : "\u8FDB\u5165\u804A\u5929\u540E\u81EA\u52A8\u542F\u7528";
      }
      if (alert) alert.hidden = true;
      if (actions) actions.hidden = true;
    }
    function hiddenFloorGuardAfterPaint() {
      return new Promise((resolve) => {
        let firstFrame = 0, secondFrame = 0, settled = false;
        const finish = (value) => {
          if (settled) return;
          settled = true;
          signal.removeEventListener("abort", onAbort);
          resolve(value);
        };
        const onAbort = () => {
          if (firstFrame) hostWindow.cancelAnimationFrame?.(firstFrame);
          if (secondFrame) hostWindow.cancelAnimationFrame?.(secondFrame);
          finish(false);
        };
        if (signal.aborted || guardState.stopped) return finish(false);
        if (typeof hostWindow.requestAnimationFrame !== "function") return finish(true);
        signal.addEventListener("abort", onAbort, { once: true });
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
      return callback();
    }
    function hiddenFloorGuardVerify(snapshot) {
      const activeSnapshot = snapshot === void 0 ? chatContext.getActive() : snapshot;
      const previous = guardState.verificationPromise;
      const task = (async () => {
        if (previous) {
          try {
            await previous;
          } catch {
          }
        }
        return hiddenFloorGuardVerifyImpl(activeSnapshot);
      })();
      guardState.verificationPromise = task;
      return task.finally(() => {
        if (guardState.verificationPromise === task) guardState.verificationPromise = null;
      });
    }
    async function hiddenFloorGuardVerifyImpl(snapshot) {
      const guard = guardState;
      if (signal.aborted || guard.stopped || guard.suppress || !snapshot) return;
      if (guard.currentChatKey !== snapshot.chatKey) {
        guard.currentChatKey = snapshot.chatKey;
        guard.records = [];
        guard.pending = null;
        guard.status = "loading";
        guard.error = "";
        guard.lastNoticeKey = "";
        hiddenFloorGuardUpdateUI();
      }
      const generation = ++guard.generation;
      try {
        assertActive();
        const saved = await hiddenFloorGuardMeasureVerifyPhase("indexeddb-read", () => hiddenFloorGuardReadRecord(snapshot.chatKey, true));
        if (signal.aborted || guard.stopped || guard.generation !== generation) return;
        const latest = chatContext.getIdentity();
        if (!latest || latest.chatKey !== snapshot.chatKey) return;
        const chat = Array.isArray(snapshot.chat) ? snapshot.chat : [];
        const existing = Array.isArray(saved?.records) ? saved.records : [];
        if (saved && existing.length && chat.length === 0) {
          guard.records = existing;
          guard.status = "loading";
          hiddenFloorGuardUpdateUI();
          return;
        }
        if (!saved) {
          const records = hiddenFloorGuardMeasureVerifyPhase("fingerprints", () => {
            const hiddenIndices = [];
            for (let index = 0; index < chat.length; index++) {
              if (hiddenFloorGuardIsHidden(chat[index])) hiddenIndices.push(index);
            }
            return hiddenFloorGuardCreateFingerprintsForIndices(chat, hiddenIndices).map(hiddenFloorGuardCreateRecord);
          });
          assertActive();
          await hiddenFloorGuardMeasureVerifyPhase("indexeddb-write", () => hiddenFloorGuardWriteRecord({ schemaVersion: 1, chatKey: snapshot.chatKey, records, updatedAt: Date.now() }));
          if (signal.aborted || guard.stopped || guard.generation !== generation) return;
          guard.records = records;
          guard.pending = null;
          guard.status = "ready";
          guard.error = "";
          hiddenFloorGuardMeasureVerifyPhase("ui", () => hiddenFloorGuardUpdateUI());
          return;
        }
        const analysis = hiddenFloorGuardMeasureVerifyPhase("analysis", () => hiddenFloorGuardAnalyze(existing, chat));
        const additions = analysis.newHidden.map(hiddenFloorGuardCreateRecord);
        const merged = existing.concat(additions);
        if (additions.length) {
          assertActive();
          await hiddenFloorGuardMeasureVerifyPhase("indexeddb-write", () => hiddenFloorGuardWriteRecord({ schemaVersion: 1, chatKey: snapshot.chatKey, records: merged, updatedAt: Date.now() }));
        }
        if (signal.aborted || guard.stopped || guard.generation !== generation) return;
        guard.records = merged;
        guard.pending = analysis.lost.length || analysis.missing.length ? { lost: analysis.lost, missing: analysis.missing, checkedAt: Date.now() } : null;
        guard.status = "ready";
        guard.error = "";
        hiddenFloorGuardMeasureVerifyPhase("ui", () => hiddenFloorGuardUpdateUI());
        if (analysis.lost.length) {
          const signature = snapshot.chatKey + "|" + analysis.lost.map((item) => item.recordId || String(item.index)).sort().join(",");
          if (signature !== guard.lastNoticeKey) hiddenFloorGuardNotify(
            "warning",
            "\u68C0\u6D4B\u5230 " + analysis.lost.length + " \u6761\u6B64\u524D\u9690\u85CF\u7684\u6D88\u606F\u73B0\u5728\u5904\u4E8E\u663E\u793A\u72B6\u6001\u3002TLE \u672A\u81EA\u52A8\u91CD\u9690\u85CF\uFF0C\u8BF7\u5728\u4F1A\u8BDD\u4FA0\u4E2D\u6838\u5BF9\u3002"
          );
          guard.lastNoticeKey = signature;
        } else if (!analysis.missing.length) guard.lastNoticeKey = "";
      } catch (error) {
        if (signal.aborted || guard.stopped || guard.generation !== generation) return;
        guard.status = "error";
        guard.error = error?.message || String(error);
        hiddenFloorGuardMeasureVerifyPhase("ui", () => hiddenFloorGuardUpdateUI());
        hiddenFloorGuardNotify("error", "\u9690\u85CF\u697C\u5C42\u4FDD\u62A4\u521D\u59CB\u5316\u6216\u6838\u9A8C\u5931\u8D25\uFF1A" + guard.error);
      }
    }
    function hiddenFloorGuardScheduleVerify() {
      const guard = guardState;
      if (signal.aborted || guard.stopped || guard.suppress || guard.frame) return;
      if (typeof hostWindow.requestAnimationFrame !== "function") {
        void hiddenFloorGuardVerify();
        return;
      }
      guard.frame = hostWindow.requestAnimationFrame(() => {
        guard.frame = 0;
        if (signal.aborted || guard.stopped || guard.suppress) return;
        guard.frame = hostWindow.requestAnimationFrame(() => {
          guard.frame = 0;
          if (signal.aborted || guard.stopped || guard.suppress) return;
          void hiddenFloorGuardVerify();
        });
      });
    }
    function hiddenFloorGuardAttachObserver() {
      const guard = guardState;
      if (signal.aborted || guard.stopped) return;
      const chat = hostDocument.getElementById("chat");
      if (guard.observedChat === chat && guard.observer) return;
      guard.observer?.disconnect();
      guard.removalObserver?.disconnect();
      guard.observer = null;
      guard.removalObserver = null;
      guard.observedChat = chat;
      if (!chat) return;
      guard.observer = new hostWindow.MutationObserver((records) => {
        if (signal.aborted || guard.suppress || guard.stopped) return;
        const hiddenStateChanged = records.some((record) => record.type === "attributes" && record.attributeName === "is_system" && record.target?.matches?.(".mes"));
        if (hiddenStateChanged) {
          updatePageUI();
          hiddenFloorGuardScheduleVerify();
        }
      });
      guard.observer.observe(chat, { subtree: true, attributes: true, attributeFilter: ["is_system"] });
      if (!guardState.unsubscribeMessageDeleted) {
        guard.removalObserver = new hostWindow.MutationObserver((records) => {
          if (signal.aborted || guard.suppress || guard.stopped) return;
          const removedMessage = records.some((record) => record.type === "childList" && [...record.addedNodes || [], ...record.removedNodes || []].some((node) => node?.nodeType === 1 && (node.matches?.(".mes") || node.querySelector?.(".mes"))));
          if (removedMessage) {
            updatePageUI();
            hiddenFloorGuardScheduleVerify();
          }
        });
        guard.removalObserver.observe(chat, { childList: true });
      }
    }
    async function hiddenFloorGuardCommitNativeAction(actionId, targetFingerprints, expectedChatKey) {
      assertActive();
      const painted = await hiddenFloorGuardAfterPaint();
      if (!painted) {
        assertActive();
        return;
      }
      const pendingVerification = guardState.verificationPromise;
      if (pendingVerification) {
        try {
          await pendingVerification;
        } catch {
        }
      }
      assertActive();
      const snapshot = chatContext.getActive();
      if (!snapshot || snapshot.chatKey !== expectedChatKey) return;
      const saved = await hiddenFloorGuardReadRecord(snapshot.chatKey);
      assertActive();
      const latest = chatContext.getActive();
      if (!latest || latest.chatKey !== expectedChatKey) return;
      let records = Array.isArray(saved?.records) ? saved.records : [];
      if (actionId === "unhide") {
        const candidates = hiddenFloorGuardCreateFingerprints(snapshot.chat);
        const targets = Array.isArray(targetFingerprints) ? targetFingerprints : [];
        const targetGenIds = new Set(targets.map((item) => String(item?.genId ?? "")).filter(Boolean));
        const targetIndices = /* @__PURE__ */ new Set(), usedTargetIndices = /* @__PURE__ */ new Set();
        const orderedTargets = targets.slice().sort((a, b) => Number(Boolean(b?.genId)) - Number(Boolean(a?.genId)));
        for (const target of orderedTargets) {
          const match = hiddenFloorGuardMatchFingerprint(target, candidates, usedTargetIndices, targetGenIds);
          if (!match || match.confidence !== "high") continue;
          usedTargetIndices.add(match.index);
          if (!hiddenFloorGuardIsHidden(snapshot.chat[match.index])) targetIndices.add(match.index);
        }
        const recordGenIds = new Set(records.map((record) => String(record?.genId ?? "")).filter(Boolean));
        const orderedRecords = records.slice().sort((a, b) => Number(Boolean(b?.genId)) - Number(Boolean(a?.genId)));
        const usedRecordIndices = /* @__PURE__ */ new Set(), removeIds = /* @__PURE__ */ new Set();
        for (const record of orderedRecords) {
          const match = hiddenFloorGuardMatchFingerprint(record, candidates, usedRecordIndices, recordGenIds);
          if (!match || match.confidence !== "high") continue;
          usedRecordIndices.add(match.index);
          if (targetIndices.has(match.index) && !hiddenFloorGuardIsHidden(snapshot.chat[match.index]) && record.recordId)
            removeIds.add(record.recordId);
        }
        records = records.filter((record) => !removeIds.has(record.recordId));
      } else if (actionId === "hide") {
        const analysis = hiddenFloorGuardAnalyze(records, snapshot.chat);
        records = records.concat(analysis.newHidden.map(hiddenFloorGuardCreateRecord));
      } else return;
      assertActive();
      await hiddenFloorGuardWriteRecord({ schemaVersion: 1, chatKey: snapshot.chatKey, records, updatedAt: Date.now() });
      assertActive();
      if (guardState.currentChatKey === snapshot.chatKey) {
        guardState.records = records;
        guardState.pending = null;
        guardState.status = "ready";
        guardState.error = "";
        hiddenFloorGuardUpdateUI();
      }
    }
    async function hiddenFloorGuardRestorePending() {
      const guard = guardState;
      assertActive();
      if (guard.busy) return;
      const snapshot = chatContext.getActive();
      if (!snapshot) {
        hiddenFloorGuardNotify("error", "\u8BF7\u5148\u8FDB\u5165\u9700\u8981\u6062\u590D\u9690\u85CF\u697C\u5C42\u7684\u804A\u5929\u3002");
        return;
      }
      guard.busy = true;
      hiddenFloorGuardUpdateUI();
      let restored = 0, alreadyHidden = 0;
      try {
        assertActive();
        const saved = await hiddenFloorGuardReadRecord(snapshot.chatKey);
        assertActive();
        const records = Array.isArray(saved?.records) ? saved.records : [];
        const analysis = hiddenFloorGuardAnalyze(records, snapshot.chat);
        const recoverable = analysis.lost.filter((item) => item.confidence === "high" && item.recordId);
        const targetRecordIds = [...new Set(recoverable.map((item) => item.recordId))];
        if (!targetRecordIds.length) throw new Error("\u6CA1\u6709\u80FD\u591F\u53EF\u9760\u5B9A\u4F4D\u7684\u5F85\u6062\u590D\u697C\u5C42\uFF1B\u8BF7\u6838\u5BF9\u540E\u63A5\u53D7\u5F53\u524D\u72B6\u6001\u3002");
        guard.suppress = true;
        const remainingIds = new Set(targetRecordIds);
        while (remainingIds.size) {
          assertActive();
          const beforeRead = chatContext.getActive();
          if (!beforeRead || beforeRead.chatKey !== snapshot.chatKey) throw new Error("\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u5DF2\u53D6\u6D88\u6062\u590D\u64CD\u4F5C\u3002");
          const currentSaved = await hiddenFloorGuardReadRecord(beforeRead.chatKey);
          assertActive();
          const currentRecords = Array.isArray(currentSaved?.records) ? currentSaved.records : [];
          const latest = chatContext.getActive();
          if (!latest || latest.chatKey !== snapshot.chatKey) throw new Error("\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u5DF2\u53D6\u6D88\u6062\u590D\u64CD\u4F5C\u3002");
          const batch = hiddenFloorGuardSelectRecoveryBatch(currentRecords, latest.chat, [...remainingIds]);
          if (!batch.ok) throw new Error("\u90E8\u5206\u6D88\u606F\u8EAB\u4EFD\u5DF2\u53D8\u5316\u6216\u65E0\u6CD5\u552F\u4E00\u5339\u914D\uFF1B\u4E3A\u907F\u514D\u6062\u590D\u9519\u8BEF\u697C\u5C42\uFF0C\u672C\u6B21\u64CD\u4F5C\u5DF2\u505C\u6B62\u3002");
          for (const recordId of batch.completedIds) if (remainingIds.delete(recordId)) alreadyHidden++;
          if (batch.complete) break;
          const range = batch.range, batchRecordIds = batch.entries.map((item) => item.recordId);
          if (!range || !batchRecordIds.length || batch.entries.length !== range.end - range.start + 1)
            throw new Error("\u6062\u590D\u8303\u56F4\u65E0\u6CD5\u4E0E\u76EE\u6807\u6D88\u606F\u8EAB\u4EFD\u4E00\u4E00\u5BF9\u5E94\uFF0C\u5DF2\u505C\u6B62\u64CD\u4F5C\u3002");
          const preflight = chatContext.getActive();
          if (!preflight || preflight.chatKey !== snapshot.chatKey) throw new Error("\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u5DF2\u53D6\u6D88\u6062\u590D\u64CD\u4F5C\u3002");
          const preflightBatch = hiddenFloorGuardSelectRecoveryBatch(currentRecords, preflight.chat, batchRecordIds);
          if (!preflightBatch.ok || preflightBatch.complete || preflightBatch.range?.start !== range.start || preflightBatch.range?.end !== range.end || preflightBatch.entries.length !== batchRecordIds.length || preflightBatch.entries.some((item, index) => item.recordId !== batchRecordIds[index]))
            throw new Error("\u6267\u884C\u524D\u6D88\u606F\u4F4D\u7F6E\u53D1\u751F\u53D8\u5316\uFF1B\u4E3A\u907F\u514D\u6062\u590D\u9519\u8BEF\u697C\u5C42\uFF0C\u5DF2\u53D6\u6D88\u672C\u6B21\u64CD\u4F5C\u3002");
          assertActive();
          const result = await chatContext.executeSlashCommand("/hide " + range.start + "-" + range.end, preflight.chatKey);
          assertActive();
          if (result?.isError) throw new Error(result.errorMessage || "\u9152\u9986\u6267\u884C\u9690\u85CF\u547D\u4EE4\u5931\u8D25\u3002");
          if (result?.isAborted || result?.isQuietlyAborted) throw new Error(result.abortReason || "\u6062\u590D\u64CD\u4F5C\u5DF2\u4E2D\u6B62\u3002");
          const painted2 = await hiddenFloorGuardAfterPaint();
          if (!painted2) {
            assertActive();
            break;
          }
          assertActive();
          const after = chatContext.getActive();
          if (!after || after.chatKey !== snapshot.chatKey) throw new Error("\u6062\u590D\u547D\u4EE4\u6267\u884C\u540E\u804A\u5929\u53D1\u751F\u5207\u6362\uFF1B\u8BF7\u91CD\u65B0\u6838\u9A8C\u4FDD\u62A4\u72B6\u6001\u3002");
          const afterSaved = await hiddenFloorGuardReadRecord(after.chatKey);
          assertActive();
          const afterRecords = Array.isArray(afterSaved?.records) ? afterSaved.records : [];
          const afterBatch = hiddenFloorGuardSelectRecoveryBatch(afterRecords, after.chat, batchRecordIds);
          if (!afterBatch.ok || !afterBatch.complete) throw new Error("\u6062\u590D\u547D\u4EE4\u5DF2\u53D1\u9001\uFF0C\u4F46\u6267\u884C\u540E\u8EAB\u4EFD\u6838\u9A8C\u672A\u901A\u8FC7\uFF1B\u8BF7\u68C0\u67E5\u804A\u5929\u540E\u518D\u7EE7\u7EED\u3002");
          for (const recordId of batchRecordIds) remainingIds.delete(recordId);
          restored += batchRecordIds.length;
        }
        guard.suppress = false;
        const painted = await hiddenFloorGuardAfterPaint();
        if (!painted) {
          assertActive();
          return;
        }
        assertActive();
        await hiddenFloorGuardVerify(chatContext.getActive());
        assertActive();
        hiddenFloorGuardNotify("success", "\u6062\u590D\u6838\u9A8C\u5B8C\u6210\uFF1A\u672C\u6B21\u6062\u590D " + restored + " \u6761\uFF0C\u64CD\u4F5C\u524D\u5DF2\u5904\u4E8E\u9690\u85CF\u72B6\u6001 " + alreadyHidden + " \u6761\u3002");
      } catch (error) {
        guard.suppress = false;
        if (!signal.aborted && !guard.stopped) {
          hiddenFloorGuardNotify("error", error?.message || "\u6062\u590D\u9690\u85CF\u697C\u5C42\u5931\u8D25\u3002");
          await hiddenFloorGuardVerify(chatContext.getActive());
        }
      } finally {
        guard.suppress = false;
        guard.busy = false;
        if (!signal.aborted && !guard.stopped) hiddenFloorGuardUpdateUI();
      }
    }
    async function hiddenFloorGuardAcceptPending() {
      const guard = guardState;
      assertActive();
      if (guard.busy) return;
      const snapshot = chatContext.getActive();
      if (!snapshot) return;
      guard.busy = true;
      hiddenFloorGuardUpdateUI();
      try {
        assertActive();
        const saved = await hiddenFloorGuardReadRecord(snapshot.chatKey);
        assertActive();
        const records = Array.isArray(saved?.records) ? saved.records : [];
        const analysis = hiddenFloorGuardAnalyze(records, snapshot.chat);
        const discardIds = new Set([...analysis.lost, ...analysis.missing].map((item) => item.recordId).filter(Boolean));
        const kept = records.filter((record) => !discardIds.has(record.recordId));
        const next = kept.concat(analysis.newHidden.map(hiddenFloorGuardCreateRecord));
        assertActive();
        await hiddenFloorGuardWriteRecord({ schemaVersion: 1, chatKey: snapshot.chatKey, records: next, updatedAt: Date.now() });
        assertActive();
        guard.records = next;
        guard.pending = null;
        guard.status = "ready";
        guard.error = "";
        guard.lastNoticeKey = "";
        hiddenFloorGuardUpdateUI();
        await hiddenFloorGuardVerify(snapshot);
        assertActive();
        hiddenFloorGuardNotify("success", "\u5DF2\u63A5\u53D7\u5F53\u524D\u804A\u5929\u7684\u9690\u85CF\u72B6\u6001\uFF1B\u672A\u66F4\u6539\u4EFB\u4F55\u697C\u5C42\u3002");
      } catch (error) {
        if (!signal.aborted && !guard.stopped) {
          guard.status = "error";
          guard.error = error?.message || String(error);
          hiddenFloorGuardUpdateUI();
          hiddenFloorGuardNotify("error", "\u66F4\u65B0\u9690\u85CF\u697C\u5C42\u4FDD\u62A4\u8BB0\u5F55\u5931\u8D25\uFF1A" + guard.error);
        }
      } finally {
        guard.busy = false;
        if (!signal.aborted && !guard.stopped) hiddenFloorGuardUpdateUI();
      }
    }
    function mountPage(container) {
      pageRoot = container;
      container.innerHTML = PAGE_HTML;
      const actionHost = container.querySelector("[data-tle-chat-tools-actions]");
      for (const action of CHAT_ACTIONS) {
        actionHost?.appendChild(createChatActionRow(action));
      }
      pageStyle = hostDocument.getElementById(STYLE_ID);
      if (pageStyle) pageStyle.remove();
      pageStyle = hostDocument.createElement("style");
      pageStyle.id = STYLE_ID;
      pageStyle.textContent = STYLE_TEXT;
      (hostDocument.head || hostDocument.documentElement).appendChild(pageStyle);
      const onClick = (event) => {
        const target = event.target;
        const clear = target?.closest?.("[data-chat-action-clear]");
        if (clear && container.contains(clear)) {
          event.preventDefault();
          event.stopPropagation();
          const wrap = clear.closest(".tle-chat-tools-input-wrap");
          const input = wrap?.querySelector("[data-chat-action-input]");
          if (input) {
            input.value = "";
            syncChatActionClearButton(input, clear);
            input.focus({ preventScroll: true });
          }
          return;
        }
        const quickHide = target?.closest?.("[data-quick-hide-submit]");
        if (quickHide && container.contains(quickHide)) {
          event.preventDefault();
          event.stopPropagation();
          const input = container.querySelector("[data-quick-hide-count]");
          void runQuickHide(input, quickHide);
          return;
        }
        const submit = target?.closest?.("[data-chat-action-submit]");
        if (submit && container.contains(submit)) {
          event.preventDefault();
          event.stopPropagation();
          const row = submit.closest("[data-chat-action-row]");
          const actionId = submit.dataset.chatActionSubmit;
          const inputId = actionId === "jump" ? "jump" : "range-start";
          const input = row?.querySelector('[data-chat-action-input="' + inputId + '"]');
          void runChatAction(actionId, input, submit);
          return;
        }
        const copy = target?.closest?.("[data-chat-tools-copy]");
        if (copy && container.contains(copy)) {
          event.preventDefault();
          event.stopPropagation();
          void copyHiddenMessageRanges();
          return;
        }
        const guardAction = target?.closest?.("[data-hidden-guard-action]");
        if (guardAction && container.contains(guardAction)) {
          event.preventDefault();
          event.stopPropagation();
          if (guardAction.dataset.hiddenGuardAction === "restore") void hiddenFloorGuardRestorePending();
          else if (guardAction.dataset.hiddenGuardAction === "accept") void hiddenFloorGuardAcceptPending();
        }
      };
      container.addEventListener("click", onClick);
      const quickHideInput = container.querySelector("[data-quick-hide-count]");
      const quickHideAuto = container.querySelector("[data-quick-hide-auto]");
      if (quickHideInput && quickHideKeepCount !== null) quickHideInput.value = String(quickHideKeepCount);
      if (quickHideAuto) quickHideAuto.checked = quickHideAutoEnabled;
      const onQuickHideInput = () => {
        const raw = String(quickHideInput?.value || "").trim();
        const parsed = Number(raw);
        quickHideKeepCount = /^\d+$/.test(raw) && Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
        persistQuickHideKeepCount();
        updateQuickHideUI(chatContext.getActive());
      };
      const onQuickHideFocus = () => updateQuickHideUI(chatContext.getActive());
      const onQuickHideAutoChange = () => setQuickHideAutoEnabled(quickHideAuto?.checked, quickHideAuto);
      quickHideInput?.addEventListener("input", onQuickHideInput);
      quickHideInput?.addEventListener("focus", onQuickHideFocus);
      quickHideAuto?.addEventListener("change", onQuickHideAutoChange);
      updatePageUI();
      hiddenFloorGuardUpdateUI();
      return () => {
        container.removeEventListener("click", onClick);
        quickHideInput?.removeEventListener("input", onQuickHideInput);
        quickHideInput?.removeEventListener("focus", onQuickHideFocus);
        quickHideAuto?.removeEventListener("change", onQuickHideAutoChange);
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
    signal.addEventListener("abort", hiddenFloorGuardStop, { once: true });
    unregisterPage = registry.register({
      id: PAGE_ID,
      label: "\u697C\u5C42\u4FA0",
      order: 10,
      mount: mountPage,
      onActivate() {
        updatePageUI();
      }
    });
    hiddenFloorGuardStart();
    return destroy;
  }

  // runtime/features/session-floor/entry.js
  var definition = Object.freeze({
    id: "session.floor",
    name: "\u697C\u5C42\u4FA0",
    version: "1.0.2",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: [
      "service:host",
      "service:session-pages",
      "service:chat-context",
      "service:chat-visibility-store",
      "settings:read",
      "settings:write"
    ],
    init: createSessionFloorModule
  });
  return __toCommonJS(entry_exports);
})();
