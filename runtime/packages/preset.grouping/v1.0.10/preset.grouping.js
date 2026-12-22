var TLEPackages;
(TLEPackages ||= {}).presetGrouping = (() => {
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

  // runtime/features/preset-grouping/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/preset-grouping/index.js
  var promptFoldCore = (function() {
    "use strict";
    const RE_NORM_WORDS = /开始|结束|开启|顶部|底部/g;
    const RE_NON_ALNUM = /[^\p{L}\p{N}]/gu;
    const RE_TITLE_1 = /^<==|==>$/g;
    const RE_TITLE_2 = /^==[.✟]*|[.✟]*==$/g;
    const RE_TITLE_3 = /^✧─|─✧$/g;
    const RE_TITLE_4 = /^✶\s*·|·\s*✶$/g;
    const RE_TITLE_5 = /^[┏┗╔╚╓╙┌└\s—=]+|[┓┛╗╝╖╜┐┘\s—=]+$/g;
    const RE_TITLE_6 = /[▣▶◀◌\uFE0E\uFE0F]/g;
    const RE_TITLE_ARROWS = /[↓⬇▼↑⬆▲]+$/;
    const RE_TITLE_7 = /(?:顶部|底部|开始|结束)$/;
    const RE_BOX_OPEN = /^[┏╔]/;
    const RE_BOX_CLOSE = /^[┗╚]/;
    const RE_VF_TOP = /^┌.+┐$/;
    const RE_VF_MID = /^│.+│$/;
    const RE_VF_BOT = /^└.+┘$/;
    const RE_PARENS = /[（(][^）)]*[）)]/g;
    const RE_TRAIL_PARENS = /[（(][^）)]*[）)]$/;
    const RE_SEC_WORDS = /选择|设置|参考|列表|结束|开始|开启/g;
    const RE_NAMED_OPEN = /(?:开始|开启|选择)[^\p{L}\p{N}]*$/u;
    const RE_NAMED_CLOSE = /结束[^\p{L}\p{N}]*$/u;
    const RE_ARROW_OPEN = /[↓⬇▼]\s*$/;
    const RE_ARROW_CLOSE = /[↑⬆▲]\s*$/;
    const RE_H0 = /^==.+==$/;
    const RE_H1 = /^✧─.+─✧$/;
    const RE_H2 = /^✶\s*·.+·\s*✶$/;
    const RE_HR_END = /^×[┈─].*[┈─]×$/;
    const RE_FENCE = /^\s*(```|~~~)/;
    const RE_COMMENT = /^\s*<!--\s*(START|END)\s*:\s*([\w.-]+)\s*-->\s*$/i;
    const RE_TAG_LINE = /^\s*(?:#{1,6}\s*)?<(\/?)([^<>\r\n]{1,180})>\s*$/;
    const RE_TAG_ATTRS = /^(?:\s+[\p{L}\p{N}_.:-]+(?:\s*=\s*(?:"[^"\r\n]*"|'[^'\r\n]*')))*$/u;
    const RE_TITLE_ATTR = /\btitle\s*=\s*(?:"([^"\r\n]+)"|'([^'\r\n]+)')/i;
    const RE_IGNORED = /^(?:html|head|body|style|script|div|span|p|a|b|i|strong|em|small|br|hr|h[1-6]|ul|ol|li|table|tr|td|th|section|details|summary|pre|code|content|thinking|think|analysis|output|options|xjc|ztl)$/i;
    const RE_BAD_TAG = /[="'`/]/;
    const RE_COLON = /[:：]/;
    const RE_BOUNDARY_NAME_1 = /^(?:┏|┗|[—=]{2})/;
    const RE_BOUNDARY_NAME_2 = /(?:顶部|底部|头部|尾部)\s*$/;
    const RE_MACRO_USER = /\{\{user\}\}/g;
    const RE_MACRO_CHAR = /\{\{char\}\}/g;
    const RE_END_TAIL = /结束|尾部/;
    const RE_HISTORY = /history|chatlog/i;
    const RE_PLAIN_LEAD = /^[^\p{L}\p{N}]+/u;
    const RE_PLAIN_TRAIL = /[^\p{L}\p{N}]+$/u;
    const RE_PLAIN_OPT = /^选一\)\s*/;
    const RE_FIRST_HEADING = /^[[\[［〔]([^\]］〕]+)[\]］〕]$/u;
    const RE_TRIANGLE = /^🔻/;
    const RE_TRIANGLE_BODY = /以下|规则/;
    const RE_TRIANGLE_STOP = /^[★🔻╔┏]/u;
    const RE_NARRATIVE_BASE = /^(?:说书|叙事)(?:基准|设置|规则)$/;
    const RE_NARRATIVE_ITEM = /(?:复述|模式|抢话|字数|篇幅|对白|人称|视角)/;
    const RE_THEATER_BASE = /小剧场(?:规则|设置|要求)$/;
    const RE_THEATER_BODY = /small_theater|小剧场/i;
    const RE_THEATER_HEAD = /^(?:输出格式要求[:：]?\s*)?(?:[［\[])?小剧场/;
    const RE_THEATER_TAG = /^<\/?small_theater(?::[^<>\r\n]+)?>/i;
    const RE_THEATER_END = /结束|<\/small_theater>/i;
    const RE_STATUS_BAR = /^(.{0,16}状态栏)(?:\s*[（(][^）)]*[）)]|\s*\d+)?$/u;
    const RE_COMMON_TRAIL = /[\s:：\-（(]+$/g;
    const RE_DIV_1 = /^<==.+==>$/;
    const RE_DIV_2 = /^[—=]{2}.+[—=]{2}$/;
    const RE_DIV_ARROW = /(?:↓|⬇)$/;
    const RE_DIV_REPEAT = /^(.{1,4})\1.+\1\1$/u;
    const RE_BLOCKED_NAME = /^[┏┗╔╚┌└│]|^==|^✧─|^✶\s*·|^<==/;
    const RE_BRACKET_PREFIX = /^[【\[]([^】\]]{2,24})[】\]]\s*\S/;
    const RE_PREFIX_KEY = /^(.{1,24}?)(?=\s*[-—–:|｜·(+➕]|\d)/u;
    const RE_HAN_ONE = /^\p{Script=Han}$/u;
    const RE_HAN_START = /^\p{Script=Han}+/u;
    const RE_SHORT_SEP = /^\s*[-—–:|｜·]/u;
    const RE_TWO_LETTERS = /\p{L}{2}/u;
    const RE_STOP_PREFIX = /^(?:选一|可选|必选|多选|单选|必开|必关|开启|关闭|注意|提示|规则|模块|选项|option|prompt)$/i;
    const RE_OUTER_TAG = /^<([\p{L}_][\p{L}\p{N}_.:：\u4e00-\u9fff-]{1,79})(?:\s+([^<>\r\n]{1,120}))?>[\s\S]/u;
    const RE_OUTER_STOP = /^(?:system|user|assistant|prompt|instruction|instructions|rules|text|format)$/i;
    const RE_DASH_STOP = /^(?:pre|post|sub|main|meta|core|base|end|start|open|close|top|bottom|item|entry|part|section|block|tag|data|info|note|config|setting|settings)$/i;
    const RE_VS = /[\uFE0E\uFE0F]/g;
    const RE_SYM_PICTO = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;
    const RE_SYM_S = /^[\p{S}]+$/u;
    const RE_SYM_BULLET = /^[•·※]$/;
    const RE_SYM_EXCLUDE_1 = /^[<>+=|~^`$]$/;
    const RE_SYM_EXCLUDE_2 = /^[\u2500-\u257f]$/u;
    const RE_ALNUM = /[\p{L}\p{N}]/u;
    const RE_WS_CHAR = /\s/;
    const SEGMENTER = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function" ? new Intl.Segmenter(void 0, { granularity: "grapheme" }) : null;
    const normalized = (s) => String(s || "").normalize("NFKC").replace(RE_NORM_WORDS, "").replace(RE_NON_ALNUM, "").toLowerCase();
    function title(s) {
      return String(s || "").trim().replace(RE_TITLE_1, "").replace(RE_TITLE_2, "").replace(RE_TITLE_3, "").replace(RE_TITLE_4, "").replace(RE_TITLE_5, "").replace(RE_TITLE_6, "").replace(RE_TITLE_ARROWS, "").replace(RE_TITLE_7, "").trim() || "\u5206\u7EC4";
    }
    function isWs(s, idx) {
      const c = s.charCodeAt(idx);
      return c <= 32 ? c === 32 || c >= 9 && c <= 13 : c >= 160 && RE_WS_CHAR.test(s[idx]);
    }
    function trimmedLength(s) {
      let start = 0, end = s.length;
      while (start < end && isWs(s, start)) start++;
      while (end > start && isWs(s, end - 1)) end--;
      return end - start;
    }
    function parseLineTag(line) {
      const m = RE_TAG_LINE.exec(line);
      if (!m) return null;
      const close = !!m[1];
      const inner = m[2].trim();
      if (!inner || inner.charCodeAt(0) === 33 || inner.charCodeAt(inner.length - 1) === 47) return null;
      let sp = -1;
      for (let i = 0; i < inner.length; i++) {
        if (isWs(inner, i)) {
          sp = i;
          break;
        }
      }
      let key = inner, titleAttr = "";
      if (sp !== -1) {
        if (close) return null;
        key = inner.slice(0, sp);
        const attrs = inner.slice(sp);
        if (RE_BAD_TAG.test(key) || !RE_TAG_ATTRS.test(attrs)) return null;
        const tm = RE_TITLE_ATTR.exec(attrs);
        if (tm) titleAttr = (tm[1] || tm[2] || "").trim();
      } else {
        if (RE_BAD_TAG.test(key)) return null;
      }
      if (!key || RE_IGNORED.test(key)) return null;
      return { key, close, titleAttr };
    }
    function extractTagFamilyFromSlice(slice) {
      if (!slice || slice.charCodeAt(0) !== 60) return "";
      const m = RE_OUTER_TAG.exec(slice);
      if (!m) return "";
      const raw = m[1].trim(), attrs = m[2];
      if (attrs !== void 0) {
        const tAttrs = attrs.trimEnd();
        if (tAttrs.endsWith("/") || !RE_TAG_ATTRS.test(" " + attrs)) return "";
      }
      if (RE_IGNORED.test(raw) || RE_OUTER_STOP.test(raw)) return "";
      const colonIdx = raw.search(RE_COLON);
      if (colonIdx > 0) {
        const ns = raw.slice(0, colonIdx).trim();
        if (ns.length >= 2 && !RE_IGNORED.test(ns) && !RE_OUTER_STOP.test(ns)) return ns;
      }
      const dashIdx = raw.indexOf("-");
      if (dashIdx > 0) {
        const ns = raw.slice(0, dashIdx).trim();
        if (ns.length >= 2 && RE_TWO_LETTERS.test(ns) && !RE_IGNORED.test(ns) && !RE_OUTER_STOP.test(ns) && !RE_DASH_STOP.test(ns)) return ns;
      }
      return raw;
    }
    function computeOwners(n, list) {
      const owners = new Array(n).fill(null);
      if (!list.length) return owners;
      const sorted = new Array(list.length);
      for (let i = 0; i < list.length; i++) sorted[i] = { g: list[i], span: list[i].end - list[i].start, idx: i };
      sorted.sort((a, b) => a.span - b.span || a.idx - b.idx);
      for (let s = 0; s < sorted.length; s++) {
        const g = sorted[s].g;
        for (let k = g.start; k <= g.end; k++) {
          if (owners[k] === null) owners[k] = g;
        }
      }
      return owners;
    }
    function buildForest(rows, accepted) {
      accepted.sort((a, b) => a.start - b.start || b.end - a.end);
      const stack = [], groups = [];
      for (let ai = 0; ai < accepted.length; ai++) {
        const c = accepted[ai];
        while (stack.length && c.start > stack.at(-1).end) stack.pop();
        if (stack.length && c.end > stack.at(-1).end) continue;
        const parent = stack.at(-1);
        if (parent && c.start === parent.start && c.end === parent.end) continue;
        const g = {
          start: c.start,
          end: c.end,
          title: c.title,
          evidence: c.evidence,
          rank: c.rank,
          key: JSON.stringify([rows[c.start].id, rows[c.end].id]),
          parentKey: parent?.key || null,
          depth: stack.length,
          children: [],
          levels: 1
        };
        if (parent) parent.children.push(g.key);
        groups.push(g);
        stack.push(g);
      }
      const byKey = /* @__PURE__ */ new Map();
      for (let i = 0; i < groups.length; i++) byKey.set(groups[i].key, groups[i]);
      for (let i = groups.length - 1; i >= 0; i--) {
        const g = groups[i];
        let maxChild = 0;
        for (let j = 0; j < g.children.length; j++) {
          const lv = byKey.get(g.children[j]).levels;
          if (lv > maxChild) maxChild = lv;
        }
        g.levels = 1 + maxChild;
      }
      return groups;
    }
    function analyze(rows) {
      const n = rows.length;
      const candidates = [], warnings = [];
      if (!n) return { groups: [], warnings };
      const trimmedNames = new Array(n);
      const contents = new Array(n);
      const normCache = new Array(n);
      const plainCache = new Array(n);
      const firstHeadCache = new Array(n);
      const prefixCache = new Array(n);
      const outerFamCache = new Array(n);
      for (let i = 0; i < n; i++) {
        trimmedNames[i] = String(rows[i].name || "").trim();
        contents[i] = String(rows[i].content || "");
      }
      const normAt = (i) => normCache[i] !== void 0 ? normCache[i] : normCache[i] = normalized(trimmedNames[i]);
      const plainAt = (i) => {
        if (plainCache[i] !== void 0) return plainCache[i];
        return plainCache[i] = String(rows[i].name || "").normalize("NFKC").replace(RE_PLAIN_LEAD, "").replace(RE_PLAIN_OPT, "").trim();
      };
      const firstHeadingAt = (i) => {
        if (firstHeadCache[i] !== void 0) return firstHeadCache[i];
        const content = contents[i], len = content.length;
        let res = "", pos = 0, count = 0;
        while (count < 7 && pos <= len) {
          const nl = content.indexOf("\n", pos);
          const end = nl === -1 ? len : nl > pos && content.charCodeAt(nl - 1) === 13 ? nl - 1 : nl;
          const line = content.slice(pos, end).trim();
          if (line.length >= 3) {
            const m = RE_FIRST_HEADING.exec(line);
            if (m) {
              res = m[1].split(RE_COLON)[0].trim();
              break;
            }
          }
          if (nl === -1) break;
          pos = nl + 1;
          count++;
        }
        return firstHeadCache[i] = res;
      };
      const outerTagAt = (i) => {
        if (outerFamCache[i] !== void 0) return outerFamCache[i];
        const content = contents[i], len = content.length;
        let pos = 0;
        while (pos < len && isWs(content, pos)) pos++;
        if (pos >= len || content.charCodeAt(pos) !== 60) return outerFamCache[i] = "";
        return outerFamCache[i] = extractTagFamilyFromSlice(content.slice(pos, pos + 210));
      };
      const secondLineTagAt = (i) => {
        const content = contents[i], len = content.length;
        if (content.indexOf("<") === -1) return "";
        let pos = 0, seen = 0;
        while (pos < len && seen < 2) {
          const nl = content.indexOf("\n", pos);
          const end = nl === -1 ? len : nl > pos && content.charCodeAt(nl - 1) === 13 ? nl - 1 : nl;
          let s = pos;
          while (s < end && isWs(content, s)) s++;
          if (s < end) {
            seen++;
            if (content.charCodeAt(s) !== 60) return "";
            if (seen === 2) {
              if (s + 1 < end && content.charCodeAt(s + 1) === 47) return "";
              return extractTagFamilyFromSlice(content.slice(s, Math.min(len, s + 210)));
            }
          }
          if (nl === -1) break;
          pos = nl + 1;
        }
        return "";
      };
      const add = (start, end, label, evidence, rank, explicitEnd = true, tagFamily = "") => {
        if (end > start && start >= 0 && end < n) {
          candidates.push({ start, end, title: title(label), evidence, rank, explicitEnd, tagFamily });
        }
      };
      const boxes = [];
      for (let i = 0; i < n; i++) {
        const name = trimmedNames[i];
        if (RE_BOX_OPEN.test(name)) boxes.push({ i, name, key: normAt(i) });
        if (RE_BOX_CLOSE.test(name)) {
          const key = normAt(i), top = boxes.at(-1);
          if (top && top.key === key) {
            boxes.pop();
            add(top.i, i, top.name, "\u6210\u5BF9\u6846\u7EBF\u6807\u9898", 100, true);
          } else {
            warnings.push({ row: i, reason: "\u6846\u7EBF\u8D77\u6B62\u4E0D\u5339\u914D\uFF0C\u4FDD\u7559\u539F\u6761\u76EE" });
            boxes.length = 0;
          }
        }
      }
      for (let i = 0; i < boxes.length; i++) warnings.push({ row: boxes[i].i, reason: "\u6846\u7EBF\u672A\u95ED\u5408\uFF0C\u4FDD\u7559\u539F\u6761\u76EE" });
      for (let i = 0; i < n; i++) {
        if (RE_VF_TOP.test(trimmedNames[i])) {
          let j = i + 1;
          while (j < n && RE_VF_MID.test(trimmedNames[j])) j++;
          if (j < n && RE_VF_BOT.test(trimmedNames[j])) add(i, j, trimmedNames[i], "\u8FDE\u7EED\u7AD6\u7EBF\u6846\u7EC4", 105, true);
        }
      }
      const named = /* @__PURE__ */ new Map(), arrows = /* @__PURE__ */ new Map();
      const sectionKey = (s) => normalized(s.replace(RE_PARENS, "").replace(RE_SEC_WORDS, ""));
      for (let i = 0; i < n; i++) {
        const nm = trimmedNames[i];
        const stripped = nm.replace(RE_PARENS, "");
        if (RE_NAMED_OPEN.test(stripped)) {
          const key = sectionKey(nm);
          if (key) named.set(key, { i, name: nm });
        } else if (RE_NAMED_CLOSE.test(nm)) {
          const key = sectionKey(nm), open = named.get(key);
          if (open) {
            add(open.i, i, open.name, "\u540D\u79F0\u4E2D\u7684\u5F00\u59CB\uFF0F\u9009\u62E9\u4E0E\u7ED3\u675F", 96, true);
            named.delete(key);
          }
        }
        if (RE_ARROW_OPEN.test(nm)) {
          const key = normalized(nm.replace(RE_ARROW_OPEN, ""));
          if (key) arrows.set(key, { i, name: nm });
        } else if (RE_ARROW_CLOSE.test(nm)) {
          const key = normalized(nm.replace(RE_ARROW_CLOSE, ""));
          const open = arrows.get(key);
          if (open) {
            add(open.i, i, open.name, "\u540D\u79F0\u4E2D\u7684\u8D77\u6B62\u7BAD\u5934", 96, true);
            arrows.delete(key);
          }
        }
      }
      const levels = new Int8Array(n);
      let c0 = 0, c1 = 0;
      for (let i = 0; i < n; i++) {
        const nm = trimmedNames[i];
        if (RE_H0.test(nm)) {
          levels[i] = 0;
          c0++;
        } else if (RE_H1.test(nm)) {
          levels[i] = 1;
          c1++;
        } else if (RE_H2.test(nm)) {
          levels[i] = 2;
        } else levels[i] = -1;
      }
      if (c0 >= 2 && c1 >= 2) {
        const pending = [];
        const close = (end, min = 0, explicitEnd = false) => {
          while (pending.length && pending.at(-1).level >= min) {
            const h = pending.pop();
            add(h.start, end, rows[h.start].name, "\u88C5\u9970\u6807\u9898\u5C42\u7EA7", 110, explicitEnd);
          }
        };
        for (let i = 0; i < n; i++) {
          const nm = trimmedNames[i], level = levels[i];
          if (normAt(i) === "end") {
            close(i, 0, true);
            continue;
          }
          if (RE_HR_END.test(nm)) {
            close(i - 1, 0, false);
            continue;
          }
          if (level !== -1) {
            close(i - 1, level, false);
            pending.push({ start: i, level });
          }
        }
        close(n - 1, 0, false);
      }
      const comments = [];
      const tags = /* @__PURE__ */ new Map(), lastClose = /* @__PURE__ */ new Map();
      const isBoundaryRow = (idx) => contents[idx].length <= 900 || RE_BOUNDARY_NAME_1.test(trimmedNames[idx]) || RE_BOUNDARY_NAME_2.test(trimmedNames[idx]);
      const familyOf = (idx) => normalized(rows[idx].name.split(RE_COLON)[0]);
      for (let i = 0; i < n; i++) {
        const content = contents[i];
        if (content.indexOf("<") === -1) continue;
        const len = content.length;
        const hasFence = content.indexOf("```") !== -1 || content.indexOf("~~~") !== -1;
        let fenced = false;
        const local = [];
        let pos = 0;
        while (pos <= len) {
          const nl = content.indexOf("\n", pos);
          const end = nl === -1 ? len : nl > pos && content.charCodeAt(nl - 1) === 13 ? nl - 1 : nl;
          if (hasFence) {
            let s = pos;
            while (s < end && isWs(content, s)) s++;
            if (s < end) {
              const ch = content.charCodeAt(s);
              if ((ch === 96 || ch === 126) && RE_FENCE.test(content.slice(pos, end))) {
                fenced = !fenced;
                if (nl === -1) break;
                pos = nl + 1;
                continue;
              }
            }
          }
          if (!fenced) {
            const lt = content.indexOf("<", pos);
            if (lt !== -1 && lt < end) {
              const line = content.slice(pos, end);
              const m = RE_COMMENT.exec(line);
              if (m) {
                const key = m[2].toUpperCase();
                if (m[1].toUpperCase() === "START") comments.push({ i, key });
                else if (comments.at(-1)?.key === key) {
                  const open = comments.pop();
                  add(open.i, i, rows[open.i].name, "\u6B63\u6587 START/END \u6CE8\u91CA", 90, true);
                } else {
                  warnings.push({ row: i, reason: "\u6CE8\u91CA\u8FB9\u754C\u4E0D\u5339\u914D" });
                  comments.length = 0;
                }
              }
              const tok = parseLineTag(line);
              if (tok) {
                if (!tok.close) local.push(tok);
                else {
                  const last = local.at(-1);
                  if (last && !last.close && (last.key === tok.key || last.key.split(RE_COLON)[0] === tok.key)) local.pop();
                  else local.push(tok);
                }
              }
            }
          }
          if (nl === -1) break;
          pos = nl + 1;
        }
        for (let ti = 0; ti < local.length; ti++) {
          const token = local[ti];
          let stack = tags.get(token.key);
          if (!stack) {
            stack = [];
            tags.set(token.key, stack);
          }
          if (!token.close) {
            const previous = stack.at(-1);
            if (previous && (previous.lastOpen ?? previous.i) === i - 1 && familyOf(i) === familyOf(i - 1)) previous.lastOpen = i;
            else stack.push({ i, titleAttr: token.titleAttr });
            lastClose.delete(token.key);
          } else if (stack.length || lastClose.get(token.key)?.end === i - 1) {
            const open = stack.length ? stack.pop() : { i: lastClose.get(token.key).start, titleAttr: "" };
            if (isBoundaryRow(open.i) && isBoundaryRow(i)) {
              let hasTrailingOpen = false;
              for (let k = ti + 1; k < local.length; k++) {
                if (!local[k].close) {
                  hasTrailingOpen = true;
                  break;
                }
              }
              const endIdx = hasTrailingOpen && i - 1 > open.i ? i - 1 : i;
              const first = rows[open.i];
              const base = normAt(open.i);
              let label = !base || base === "\u524D\u7F6E" ? open.titleAttr || token.key.split("_").at(-1).replace(RE_MACRO_USER, "\u7528\u6237\u8BBE\u5B9A").replace(RE_MACRO_CHAR, "\u89D2\u8272\u8D44\u6599") : first.name;
              if (open.lastOpen !== void 0) label = first.name.split(RE_COLON)[0];
              if (RE_END_TAIL.test(first.name)) label = RE_HISTORY.test(token.key) ? "\u5386\u53F2\u8BB0\u5F55" : token.key;
              add(open.i, endIdx, label, "\u8DE8\u6761\u76EE\u6B63\u6587\u6807\u7B7E", 70, !hasTrailingOpen);
              lastClose.set(token.key, { start: open.i, end: endIdx });
            }
          }
        }
      }
      for (const [tagKey, stack] of tags.entries()) {
        const normKey = normalized(tagKey);
        if (!normKey || normKey.length < 3) continue;
        for (let si = 0; si < stack.length; si++) {
          const open = stack[si], oi = open.i;
          if (!isBoundaryRow(oi)) continue;
          let j = oi + 1;
          const limit = Math.min(n, oi + 4);
          while (j < limit && normalized(outerTagAt(j)) !== normKey) j++;
          if (j < limit && normalized(outerTagAt(j)) === normKey) {
            let endIdx = j;
            while (endIdx + 1 < n) {
              const nxt = endIdx + 1;
              if (normalized(outerTagAt(nxt)) === normKey) endIdx = nxt;
              else if (nxt + 1 < n && normalized(outerTagAt(nxt + 1)) === normKey && normalized(contents[nxt]).includes(normKey)) endIdx = nxt + 1;
              else break;
            }
            if (endIdx - j >= 1) {
              const first = rows[oi], base = normAt(oi);
              const label = !base || base === "\u524D\u7F6E" ? open.titleAttr || tagKey : first.name;
              add(oi, endIdx, label, "\u672A\u95ED\u5408\u5BB9\u5668\u6807\u7B7E\uFF0B\u540C\u7C7B\u6B63\u6587\u5B50\u6807\u7B7E", 65, false);
            }
          }
        }
      }
      candidates.sort((a, b) => b.rank - a.rank || a.start - b.start || b.end - a.end);
      const accepted = [];
      for (let ci = 0; ci < candidates.length; ci++) {
        const c = { ...candidates[ci] };
        let dup = false;
        for (let ai = 0; ai < accepted.length; ai++) {
          const a = accepted[ai];
          if (a.start === c.start && (a.end === c.end || a.end >= c.end && a.rank === c.rank && a.title === c.title)) {
            dup = true;
            break;
          }
          if (c.evidence === "\u8DE8\u6761\u76EE\u6B63\u6587\u6807\u7B7E" && a.rank === 110 && a.start === c.start && a.end > c.end) {
            dup = true;
            break;
          }
        }
        if (dup) continue;
        let reject = false;
        for (let ai = 0; ai < accepted.length; ai++) {
          const a = accepted[ai];
          if (c.start === a.end && c.end > a.end) {
            if (a.end - a.start > 1) {
              a.end--;
              a.explicitEnd = false;
            } else reject = true;
          } else if (c.end === a.start && c.start < a.start) {
            c.end--;
            c.explicitEnd = false;
          }
          if (a.start < c.start && c.start <= a.end && a.end < c.end || c.start < a.start && a.start <= c.end && c.end < a.end) reject = true;
        }
        if (!reject && c.end > c.start) accepted.push(c);
      }
      const isOccupied = new Uint8Array(n);
      for (let ai = 0; ai < accepted.length; ai++) {
        for (let k = accepted[ai].start; k <= accepted[ai].end; k++) isOccupied[k] = 1;
      }
      const looseGroups = [];
      const put = (start, end, label, evidence, explicitEnd = false, tagFamily = "") => {
        if (end <= start) return null;
        const g = { start, end, title: title(label), evidence, rank: 40, explicitEnd, tagFamily };
        accepted.push(g);
        looseGroups.push(g);
        for (let k = start; k <= end; k++) isOccupied[k] = 1;
        return g;
      };
      for (let i = 0; i < n; i++) {
        if (isOccupied[i]) continue;
        const name = plainAt(i), cleanName = name.replace(RE_PLAIN_TRAIL, ""), body = contents[i], tName = trimmedNames[i];
        if (RE_TRIANGLE.test(tName) && body.length < 220 && RE_TRIANGLE_BODY.test(body)) {
          let end = i;
          while (end + 1 < n && !isOccupied[end + 1] && !RE_TRIANGLE_STOP.test(trimmedNames[end + 1])) end++;
          if (end - i >= 2) put(i, end, rows[i].name, "\u4E0B\u4E09\u89D2\u89C4\u5219\u5F15\u5BFC\u6807\u9898", false);
          continue;
        }
        if (RE_NARRATIVE_BASE.test(cleanName) && normalized(firstHeadingAt(i)) === normalized(cleanName)) {
          let end = i;
          while (end + 1 < n && !isOccupied[end + 1]) {
            const p = rows[end + 1];
            if (p.marker || !RE_NARRATIVE_ITEM.test(p.name) || !firstHeadingAt(end + 1)) break;
            end++;
          }
          if (end - i >= 2) put(i, end, rows[i].name, "\u57FA\u51C6\u6807\u9898\uFF0B\u8FDE\u7EED\u53D9\u4E8B\u8BBE\u7F6E", false);
          continue;
        }
        if (RE_THEATER_BASE.test(cleanName) && RE_THEATER_BODY.test(body.slice(0, 180))) {
          let end = i;
          while (end + 1 < n && !isOccupied[end + 1]) {
            const p = rows[end + 1];
            if (p.marker) break;
            if (!p.name.includes("\u5C0F\u5267\u573A")) {
              const cStr = contents[end + 1];
              let s = 0;
              while (s < cStr.length && isWs(cStr, s)) s++;
              const head = cStr.slice(s, s + 160);
              if (!RE_THEATER_HEAD.test(head) && !RE_THEATER_TAG.test(head) && !head.toLowerCase().includes("small_theater")) break;
            }
            end++;
          }
          if (end - i >= 2) {
            const hasEnd = RE_THEATER_END.test(rows[end].name + contents[end]);
            const tf = outerTagAt(i);
            let sameTf = 0;
            if (tf) {
              for (let k = i; k <= end; k++) if (outerTagAt(k) === tf) sameTf++;
            }
            if (tf && sameTf >= Math.max(3, Math.floor((end - i + 1) / 2))) {
              put(i, end, tf, "\u5267\u573A\u89C4\u5219\uFF0B\u76F8\u540C\u6B63\u6587\u6807\u7B7E", hasEnd, tf);
            } else {
              put(i, end, rows[i].name, "\u5267\u573A\u89C4\u5219\uFF0B\u8FDE\u7EED\u5267\u573A\u6761\u76EE", hasEnd, "");
            }
          }
          continue;
        }
        const familyMatch = RE_STATUS_BAR.exec(name);
        if (familyMatch) {
          const family = familyMatch[1];
          let end = i;
          while (end + 1 < n && !isOccupied[end + 1]) {
            if (rows[end + 1].marker) break;
            const next = RE_STATUS_BAR.exec(plainAt(end + 1))?.[1];
            if (next !== family) break;
            end++;
          }
          put(i, end, family, "\u8FDE\u7EED\u540C\u540D\u524D\u7F00\u7684\u72B6\u6001\u680F\u9009\u9879", false);
        }
      }
      for (let li = 0; li < looseGroups.length; li++) {
        const parent = looseGroups[li];
        if (parent.evidence !== "\u57FA\u51C6\u6807\u9898\uFF0B\u8FDE\u7EED\u53D9\u4E8B\u8BBE\u7F6E") continue;
        for (let i = parent.start + 1; i <= parent.end; ) {
          const key = firstHeadingAt(i);
          let end = i;
          while (key && end + 1 <= parent.end && firstHeadingAt(end + 1) === key) end++;
          if (end > i) {
            let common = plainAt(i);
            for (let k = i + 1; k <= end && common; k++) {
              const pk = plainAt(k);
              while (common && !pk.startsWith(common)) common = common.slice(0, -1);
            }
            common = common.replace(RE_COMMON_TRAIL, "");
            accepted.push({ start: i, end, title: common || key, evidence: "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u6B63\u6587\u5206\u7C7B\u6807\u8BB0", rank: 35, explicitEnd: false, tagFamily: "" });
          }
          i = end + 1;
        }
      }
      const structuralLen = accepted.length;
      const childStamp = new Int32Array(n);
      let stamp = 0;
      for (let pi = 0; pi < structuralLen; pi++) {
        const parent = accepted[pi];
        stamp++;
        for (let gi = 0; gi < structuralLen; gi++) {
          if (gi === pi) continue;
          const g = accepted[gi];
          if (g.start >= parent.start && g.end <= parent.end) {
            for (let k = g.start; k <= g.end; k++) childStamp[k] = stamp;
          }
        }
        const points = [];
        for (let i = parent.start + 1; i < parent.end; i++) {
          if (childStamp[i] === stamp) continue;
          const name = trimmedNames[i];
          let isPoint = RE_DIV_1.test(name);
          if (!isPoint) {
            const bLen = trimmedLength(contents[i]);
            if (bLen < 180 && RE_DIV_2.test(name)) isPoint = true;
            else if (bLen < 100 && (RE_DIV_ARROW.test(name) || RE_DIV_REPEAT.test(name))) isPoint = true;
          }
          if (isPoint) points.push(i);
        }
        for (let j = 0; j < points.length; j++) {
          const start = points[j], end = (points[j + 1] ?? parent.end) - 1;
          if (end > start) accepted.push({ start, end, title: title(rows[start].name), evidence: "\u7236\u5206\u533A\u5185\u7684\u5C0F\u6807\u9898", rank: 50, explicitEnd: false, tagFamily: "" });
        }
      }
      const isBlocked = new Uint8Array(n);
      for (let ai = 0; ai < accepted.length; ai++) {
        isBlocked[accepted[ai].start] = 1;
        if (accepted[ai].explicitEnd) isBlocked[accepted[ai].end] = 1;
      }
      for (let i = 0; i < n; i++) {
        if (!isBlocked[i] && (rows[i].marker || RE_BLOCKED_NAME.test(trimmedNames[i]))) isBlocked[i] = 1;
      }
      const stride = n + 1;
      const spanSet = /* @__PURE__ */ new Set();
      for (let ai = 0; ai < accepted.length; ai++) spanSet.add(accepted[ai].start * stride + accepted[ai].end);
      const prefixAt = (i) => {
        if (prefixCache[i] !== void 0) return prefixCache[i];
        const original = String(rows[i].name || "").normalize("NFKC").trim();
        const bracket = RE_BRACKET_PREFIX.exec(original);
        const pn = plainAt(i);
        const key = (bracket?.[1] || RE_PREFIX_KEY.exec(pn)?.[1] || "").trim();
        const shortCategory = RE_HAN_ONE.test(key) && RE_SHORT_SEP.test(pn.slice(key.length));
        const res = !key || !RE_TWO_LETTERS.test(key) && !shortCategory || RE_STOP_PREFIX.test(key) ? "" : key;
        return prefixCache[i] = res;
      };
      let ownersCache = null, lastOwnerLen = -1;
      const getOwners = () => {
        if (accepted.length !== lastOwnerLen) {
          ownersCache = computeOwners(n, accepted);
          lastOwnerLen = accepted.length;
        }
        return ownersCache;
      };
      const coversAllInterior = (owner, start, end, owners) => {
        if (!owner) return false;
        for (let k = owner.start; k <= owner.end; k++) {
          if (owners[k] === owner && !isBlocked[k] && (k < start || k > end)) return false;
        }
        return true;
      };
      const isClosingTagOf = (idx, key) => {
        const s = contents[idx].trim();
        return s.length === key.length + 3 && s.startsWith("</") && s.endsWith(">") && s.slice(2, -1).toLowerCase() === key.toLowerCase();
      };
      const families = (keyAt, labelOf, evidence, rank, opts = {}) => {
        const owners = getOwners();
        const bridgeContent = !!opts.bridgeContent;
        const includeBasePrev = !!opts.includeBasePrev;
        const isTag = !!opts.isTag;
        for (let i = 0; i < n; ) {
          if (isBlocked[i]) {
            i++;
            continue;
          }
          const key = keyAt(i);
          const owner = owners[i];
          let end = i;
          const keyLower = bridgeContent && key ? key.toLowerCase() : "";
          while (key && end + 1 < n) {
            const nxt = end + 1;
            if (isBlocked[nxt] || owners[nxt] !== owner) break;
            if (keyAt(nxt) === key) {
              end = nxt;
            } else if (bridgeContent && contents[nxt].toLowerCase().includes(keyLower)) {
              let look = nxt + 1;
              let bridged = false;
              while (look < n && look <= nxt + 2 && !isBlocked[look] && owners[look] === owner) {
                if (keyAt(look) === key) {
                  end = look;
                  bridged = true;
                  break;
                }
                if (!contents[look].toLowerCase().includes(keyLower)) break;
                look++;
              }
              if (!bridged) break;
            } else {
              break;
            }
          }
          let start = i;
          if (includeBasePrev && key && end - start >= 1 && start - 1 >= 0) {
            const prev = start - 1;
            if (!isBlocked[prev] && owners[prev] === owner && plainAt(prev) === key) start = prev;
          }
          if (bridgeContent && key && end - start >= 1 && end + 1 < n && !isBlocked[end + 1] && owners[end + 1] === owner) {
            if (isClosingTagOf(end + 1, key)) end++;
          }
          if (key && end - start >= 2 && !spanSet.has(start * stride + end)) {
            const label = labelOf(key);
            let redundant = false;
            if (owner) {
              const ot = normalized(owner.title), lt = normalized(label);
              if (ot === lt || coversAllInterior(owner, start, end, owners)) redundant = true;
              else if (isTag && owner.tagFamily && owner.tagFamily.toLowerCase() === key.toLowerCase()) redundant = true;
              else if (lt.length === 1 && ot.includes(lt)) redundant = true;
            }
            if (!redundant) {
              accepted.push({ start, end, title: label, evidence, rank, explicitEnd: false, tagFamily: isTag ? key : "" });
              spanSet.add(start * stride + end);
            }
          }
          i = end + 1;
        }
      };
      families(outerTagAt, (key) => key, "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u6B63\u6587\u8D77\u59CB\u6807\u7B7E", 30, { bridgeContent: true, isTag: true });
      families(secondLineTagAt, (key) => key, "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u6B63\u6587\u5D4C\u5957\u6807\u7B7E", 28, { isTag: true });
      families(prefixAt, (key) => key, "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u540D\u79F0\u524D\u7F00", 25, { includeBasePrev: true });
      {
        const hanOwners = getOwners();
        const hanNames = new Array(n);
        for (let i = 0; i < n; i++) hanNames[i] = Array.from(RE_HAN_START.exec(trimmedNames[i])?.[0] || "");
        for (let i = 0; i < n; ) {
          const first = hanNames[i], owner = hanOwners[i];
          if (isBlocked[i] || first.length < 2) {
            i++;
            continue;
          }
          let end = i, common = first.slice();
          while (end + 1 < n && !isBlocked[end + 1] && hanOwners[end + 1] === owner) {
            const next = hanNames[end + 1];
            if (next[0] !== first[0] || next[1] !== first[1]) break;
            let k = 2;
            while (k < common.length && k < next.length && common[k] === next[k]) k++;
            common = common.slice(0, k);
            end++;
          }
          if (end > i && !spanSet.has(i * stride + end)) {
            accepted.push({ start: i, end, title: common.join(""), evidence: "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u8D77\u59CB\u6C49\u5B57\uFF08\u81F3\u5C11\u4E24\u4E2A\uFF09", rank: 24, explicitEnd: false, tagFamily: "" });
            spanSet.add(i * stride + end);
          }
          i = end + 1;
        }
      }
      if (SEGMENTER) {
        const symbolOwners = getOwners();
        const symKeys = new Array(n).fill("");
        const symDisps = new Array(n).fill("");
        const MIXED = Symbol("mixed");
        const ownerUniform = /* @__PURE__ */ new Map();
        for (let i = 0; i < n; i++) {
          if (isBlocked[i]) continue;
          const name = trimmedNames[i];
          const first = SEGMENTER.segment(name)[Symbol.iterator]().next().value?.segment || "";
          let key = "";
          if (first) {
            const k = first.replace(RE_VS, "");
            if ((RE_SYM_PICTO.test(first) || RE_SYM_S.test(k) || RE_SYM_BULLET.test(k)) && !RE_SYM_EXCLUDE_1.test(k) && !RE_SYM_EXCLUDE_2.test(k) && RE_ALNUM.test(name.slice(first.length))) {
              key = k;
              symDisps[i] = first;
            }
          }
          symKeys[i] = key;
          const owner = symbolOwners[i];
          if (!ownerUniform.has(owner)) ownerUniform.set(owner, key);
          else if (ownerUniform.get(owner) !== key) ownerUniform.set(owner, MIXED);
        }
        for (let i = 0; i < n; ) {
          if (isBlocked[i]) {
            i++;
            continue;
          }
          const key = symKeys[i], owner = symbolOwners[i];
          let end = i;
          while (key && end + 1 < n && !isBlocked[end + 1] && symbolOwners[end + 1] === owner && symKeys[end + 1] === key) end++;
          if (end - i >= 2 && !spanSet.has(i * stride + end)) {
            let blockedByTag = !!(owner && owner.tagFamily);
            if (!blockedByTag) {
              const tf = outerTagAt(i);
              if (tf) {
                let allSameTf = true;
                for (let k = i + 1; k <= end; k++) {
                  if (outerTagAt(k) !== tf) {
                    allSameTf = false;
                    break;
                  }
                }
                if (allSameTf) {
                  const prevSame = i - 1 >= 0 && symbolOwners[i - 1] === owner && outerTagAt(i - 1) === tf;
                  const nextSame = end + 1 < n && symbolOwners[end + 1] === owner && outerTagAt(end + 1) === tf;
                  if (prevSame || nextSame) blockedByTag = true;
                }
              }
            }
            if (!blockedByTag) {
              const firstStripped = trimmedNames[i].replace(RE_VS, "");
              let sameName = true;
              for (let k = i + 1; k <= end; k++) {
                if (trimmedNames[k].replace(RE_VS, "") !== firstStripped) {
                  sameName = false;
                  break;
                }
              }
              const uniform = ownerUniform.get(owner) === key;
              if ((!uniform || !owner && sameName) && !coversAllInterior(owner, i, end, symbolOwners)) {
                const prefix = prefixAt(i);
                let samePrefix = !!prefix;
                if (samePrefix) {
                  for (let k = i + 1; k <= end; k++) {
                    if (prefixAt(k) !== prefix) {
                      samePrefix = false;
                      break;
                    }
                  }
                }
                const displaySymbol = symDisps[i];
                let label;
                if (sameName) {
                  label = trimmedNames[i];
                } else if (samePrefix) {
                  label = `${displaySymbol} ${prefix}`;
                } else {
                  const samples = [];
                  for (let k = i; k <= end && samples.length < 2; k++) {
                    const pn = plainAt(k).replace(RE_TRAIL_PARENS, "").trim();
                    if (pn && !samples.includes(pn)) samples.push(pn);
                  }
                  const suffix = end - i + 1 > samples.length ? "\u2026" : "";
                  label = samples.length ? `${displaySymbol} ${samples.join(" \xB7 ")}${suffix}` : `${displaySymbol} \u5206\u7C7B`;
                }
                accepted.push({ start: i, end, title: label, evidence: "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u8D77\u59CB emoji\uFF0F\u7B26\u53F7", rank: 20, explicitEnd: false, tagFamily: "" });
                spanSet.add(i * stride + end);
              }
            }
          }
          i = end + 1;
        }
      }
      return { groups: buildForest(rows, accepted), warnings };
    }
    function analyzeWithPresetGroups(rows, presetMeta) {
      const n = rows.length;
      if (!n || !presetMeta || !presetMeta.promptToGroup || !presetMeta.groupNames) {
        return analyze(rows);
      }
      const p2g = presetMeta.promptToGroup;
      const gNames = presetMeta.groupNames;
      const sourceLabel = presetMeta.sourceName || "\u9884\u8BBE\u5185\u7F6E\u5206\u7EC4";
      const accepted = [];
      const covered = new Uint8Array(n);
      for (let i = 0; i < n; ) {
        const gid = p2g.get(rows[i].id);
        if (!gid || !gNames.has(gid)) {
          i++;
          continue;
        }
        let end = i;
        while (end + 1 < n && p2g.get(rows[end + 1].id) === gid) end++;
        accepted.push({
          start: i,
          end,
          title: gNames.get(gid) || "\u5206\u7EC4",
          evidence: sourceLabel,
          rank: 120
        });
        for (let k = i; k <= end; k++) covered[k] = 1;
        i = end + 1;
      }
      if (!accepted.length) return analyze(rows);
      const warnings = [];
      for (let i = 0; i < n; ) {
        if (covered[i]) {
          i++;
          continue;
        }
        let end = i;
        while (end + 1 < n && !covered[end + 1]) end++;
        if (end - i >= 1) {
          const sub = analyze(rows.slice(i, end + 1));
          for (let gi = 0; gi < sub.groups.length; gi++) {
            const sg = sub.groups[gi];
            accepted.push({
              start: sg.start + i,
              end: sg.end + i,
              title: sg.title,
              evidence: sg.evidence,
              rank: sg.rank
            });
          }
          for (let wi = 0; wi < sub.warnings.length; wi++) {
            warnings.push({ row: sub.warnings[wi].row + i, reason: sub.warnings[wi].reason });
          }
        }
        i = end + 1;
      }
      return { groups: buildForest(rows, accepted), warnings };
    }
    return { analyze, analyzeWithPresetGroups, buildForest, title, normalized };
  })();
  function startPresetGrouping(host, signal) {
    "use strict";
    const core = promptFoldCore;
    const doc = host.document;
    const KEY = "__promptFoldPrototype", PREFIX = "pfg-v1", OWN = "data-pfg-owned";
    const PANEL_ID = "pfg_appearance_settings";
    const APPEARANCE_STORAGE_KEY = "pfg-v1:appearance";
    const ST_SETTINGS_KEY = "prompt_fold_appearance";
    if (signal?.aborted) throw new Error("\u9884\u8BBE\u5206\u7EC4\u5DF2\u505C\u7528\u3002");
    if (host[KEY] || doc.querySelector(`[${OWN}]`)) throw new Error("\u8BF7\u5148\u5728\u9152\u9986\u52A9\u624B\u4E2D\u505C\u7528\u539F\u300C\u63D0\u793A\u8BCD\u81EA\u52A8\u5206\u7EC4\u6298\u53E0\u300D\u811A\u672C\uFF0C\u518D\u542F\u7528 TLE \u9884\u8BBE\u5206\u7EC4\u3002");
    const DEFAULT_APPEARANCE = Object.freeze({
      enabled: false,
      useBg: true,
      bg: "var(--SmartThemeBlurTintColor)",
      bgOpacity: 92,
      useBorder: true,
      borderWidth: 1,
      border: "var(--SmartThemeBorderColor)",
      borderOpacity: 100,
      useRadius: true,
      radius: 8,
      useShadow: false,
      shadowSize: 12,
      shadowColor: "var(--SmartThemeShadowColor, rgba(0, 0, 0, 0.25))",
      shadowOpacity: 25,
      useMarginEnd: false,
      marginBlockEnd: 0,
      useCustomIcon: true
    });
    function clampNumber(val, min, max, fallback) {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(min, Math.min(max, Math.round(n)));
    }
    function sanitizeCssValue(val, fallback) {
      const s = String(val ?? "").trim();
      if (!s || /[;{}<>]/.test(s)) return fallback;
      return s;
    }
    function normalizeAppearance(raw) {
      const src = raw && typeof raw === "object" ? raw : {};
      return {
        enabled: src.enabled !== void 0 ? Boolean(src.enabled) : DEFAULT_APPEARANCE.enabled,
        useBg: src.useBg !== void 0 ? Boolean(src.useBg) : DEFAULT_APPEARANCE.useBg,
        bg: sanitizeCssValue(src.bg, DEFAULT_APPEARANCE.bg),
        bgOpacity: clampNumber(src.bgOpacity, 0, 100, DEFAULT_APPEARANCE.bgOpacity),
        useBorder: src.useBorder !== void 0 ? Boolean(src.useBorder) : DEFAULT_APPEARANCE.useBorder,
        borderWidth: clampNumber(src.borderWidth, 0, 6, DEFAULT_APPEARANCE.borderWidth),
        border: sanitizeCssValue(src.border, DEFAULT_APPEARANCE.border),
        borderOpacity: clampNumber(src.borderOpacity, 0, 100, DEFAULT_APPEARANCE.borderOpacity),
        useRadius: src.useRadius !== void 0 ? Boolean(src.useRadius) : DEFAULT_APPEARANCE.useRadius,
        radius: clampNumber(src.radius, 0, 40, DEFAULT_APPEARANCE.radius),
        useShadow: src.useShadow !== void 0 ? Boolean(src.useShadow) : DEFAULT_APPEARANCE.useShadow,
        shadowSize: clampNumber(src.shadowSize, 0, 48, DEFAULT_APPEARANCE.shadowSize),
        shadowColor: sanitizeCssValue(src.shadowColor, DEFAULT_APPEARANCE.shadowColor),
        shadowOpacity: clampNumber(src.shadowOpacity, 0, 100, DEFAULT_APPEARANCE.shadowOpacity),
        useMarginEnd: src.useMarginEnd !== void 0 ? Boolean(src.useMarginEnd) : DEFAULT_APPEARANCE.useMarginEnd,
        marginBlockEnd: clampNumber(src.marginBlockEnd, -12, 32, DEFAULT_APPEARANCE.marginBlockEnd),
        useCustomIcon: src.useCustomIcon !== void 0 ? Boolean(src.useCustomIcon) : DEFAULT_APPEARANCE.useCustomIcon
      };
    }
    const supportsRelativeColor = (() => {
      try {
        return Boolean(host.CSS?.supports?.("color", "rgb(from red r g b / 50%)"));
      } catch {
        return false;
      }
    })();
    function composeColorWithOpacity(colorStr, opacityPct) {
      const pct = clampNumber(opacityPct, 0, 100, 100);
      const raw = String(colorStr || "").trim();
      if (!raw || raw.toLowerCase() === "transparent" || pct <= 0) return "transparent";
      if (supportsRelativeColor) return `rgb(from ${raw} r g b / ${pct}%)`;
      if (pct >= 100) return raw;
      return `color-mix(in srgb, ${raw} ${pct}%, transparent)`;
    }
    function extractExplicitOpacity(colorStr) {
      const raw = String(colorStr || "").trim();
      const hex8 = raw.match(/^#[0-9a-f]{8}$/i);
      if (hex8) return Math.round(parseInt(raw.slice(7, 9), 16) / 255 * 100);
      const fnAlpha = raw.match(/^(?:rgba?|hsla?)\([^)]*?(?:,|\/)\s*([\d.]+%?)\s*\)$/i);
      if (fnAlpha) {
        const token = fnAlpha[1], num = parseFloat(token);
        if (Number.isFinite(num)) return clampNumber(token.endsWith("%") ? num : num * 100, 0, 100, 100);
      }
      return null;
    }
    function cssColorToHex(cssColor, fallback = "#282c2a") {
      try {
        const probe = doc.createElement("span");
        probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;";
        probe.style.color = cssColor;
        (doc.body || doc.documentElement).append(probe);
        const computed = host.getComputedStyle(probe).color;
        probe.remove();
        const nums = computed?.match(/\d+/g)?.map(Number);
        if (nums && nums.length >= 3) {
          return "#" + nums.slice(0, 3).map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0")).join("");
        }
      } catch {
      }
      return fallback;
    }
    let listLife = null;
    let dead = false, timer = null, countTimer = null, saveTimer = null, visRaf = 0;
    let list = null, toolbar = null, statusEl = null, statusTextEl = null, totalCountEl = null;
    let sourceBtn = null, appearanceBtn = null, searchInput = null, modeBtn = null, bulkBtns = [];
    let observer = null, observedRoot = null, observingBody = false;
    let rows = [], nodes = [], groups = [], headings = /* @__PURE__ */ new Map(), sortState = null, currentKey = "", query = "", mode = true;
    let hasPresetMeta = false, usingPresetMeta = false, presetMetaSource = "", lastMetaSig = "", lastSourcePref = "";
    let preferences = { version: 1, presets: {}, appearance: { ...DEFAULT_APPEARANCE } };
    let lastError = "", context = null, eventsBound = false, activeRename = null;
    let lastStatusText = "", transientRetries = 0, forceRescan = false;
    const MAX_REFRESH_RETRIES = 8;
    const analysisCache = /* @__PURE__ */ new Map();
    let panelEl = null, panelRefs = null, previewOpen = false;
    let rowLower = [], groupLower = [], groupParentIdx = new Int32Array(0), rowOwner = new Int32Array(0), rowDepth = new Int32Array(0);
    let nodeHiddenState = new Int8Array(0), topGroupCount = 0, subGroupCount = 0;
    const unsub = [];
    function getContext() {
      return host.SillyTavern?.getContext?.();
    }
    function storage() {
      return getContext()?.accountStorage;
    }
    let appearance = { ...DEFAULT_APPEARANCE };
    function loadAppearance(prefAppearance) {
      let localData = null;
      try {
        localData = JSON.parse(host.localStorage?.getItem(APPEARANCE_STORAGE_KEY) || "null");
      } catch {
      }
      const stData = getContext()?.extensionSettings?.[ST_SETTINGS_KEY];
      return normalizeAppearance({
        ...localData && typeof localData === "object" ? localData : {},
        ...prefAppearance && typeof prefAppearance === "object" ? prefAppearance : {},
        ...stData && typeof stData === "object" ? stData : {}
      });
    }
    function loadPreferences() {
      try {
        const saved = storage()?.getItem(PREFIX);
        if (saved) {
          const p = JSON.parse(saved);
          if (p.version === 1 && p.presets && typeof p.presets === "object") preferences = p;
        }
      } catch {
      }
      appearance = loadAppearance(preferences.appearance);
      preferences.appearance = { ...appearance };
    }
    loadPreferences();
    function saveAppearance(commitST = true) {
      appearance = normalizeAppearance(appearance);
      preferences.appearance = { ...appearance };
      try {
        host.localStorage?.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
      } catch {
      }
      if (commitST) {
        const ctx = getContext();
        if (ctx?.extensionSettings) {
          ctx.extensionSettings[ST_SETTINGS_KEY] = { ...appearance };
          try {
            ctx.saveSettingsDebounced?.();
          } catch {
          }
        }
      }
      scheduleSave();
      applyAppearanceToDom();
      updatePanelPreview();
    }
    function prefs() {
      const p = preferences.presets[currentKey] ||= { open: {}, mode: true, names: {}, savedOn: {} };
      if (!p.open || typeof p.open !== "object") p.open = {};
      if (!p.names || typeof p.names !== "object") p.names = {};
      if (!p.savedOn || typeof p.savedOn !== "object") p.savedOn = {};
      return p;
    }
    function getCustomName(key) {
      const v = prefs().names[key];
      return typeof v === "string" && v.trim() ? v.trim() : "";
    }
    function getDisplayTitle(g) {
      return getCustomName(g.key) || g.title;
    }
    function headingTooltip(g, display) {
      const custom = getCustomName(g.key);
      const nameDesc = custom ? `${display}\uFF08\u81EA\u52A8\u8BC6\u522B\uFF1A${g.title}\uFF09` : display;
      return `${nameDesc}\uFF1B${g.evidence}\uFF1B\u70B9\u53F3\u4FA7\u94C5\u7B14\u53EF\u81EA\u5B9A\u4E49\u5206\u7EC4\u540D\uFF1B\u6298\u53E0\u4E0D\u6539\u53D8\u542F\u7528\u72B6\u6001`;
    }
    function flushSave() {
      if (saveTimer !== null) {
        host.clearTimeout(saveTimer);
        saveTimer = null;
      }
      try {
        storage()?.setItem(PREFIX, JSON.stringify(preferences));
      } catch {
      }
    }
    function scheduleSave() {
      if (dead) return;
      if (saveTimer !== null) host.clearTimeout(saveTimer);
      saveTimer = host.setTimeout(flushSave, 200);
    }
    function el(tag, text, cls) {
      const e = doc.createElement(tag);
      if (text !== void 0) e.textContent = text;
      if (cls) e.className = cls;
      return e;
    }
    function listen(node, event, fn, opts = {}) {
      node.addEventListener(event, fn, opts);
    }
    function own(node) {
      node.setAttribute(OWN, "");
      return node;
    }
    const style = own(el("style"));
    style.textContent = `
    .pfg-hidden{display:none!important}
    .pfg-toolbar{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;width:100%;margin:6px 0;font-size:13px}
    .pfg-toolbar input{box-sizing:border-box;min-width:0;width:100%;margin:0}
    .pfg-actions{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:5px;min-width:0}
    .pfg-toolbar button{box-sizing:border-box;min-width:0;width:100%;margin:0;padding:4px 2px;font:inherit;white-space:nowrap;text-align:center}
    .pfg-status{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;opacity:.85;overflow-wrap:anywhere;flex-wrap:wrap}
    .pfg-status-detail{min-width:0;overflow-wrap:anywhere;flex:1 1 auto}
    .pfg-total-count{white-space:nowrap;flex:0 0 auto}
    #completion_prompt_manager_list>.pfg-heading{display:block!important;padding:0!important;list-style:none;grid-column:1/-1}
    #completion_prompt_manager_list>.pfg-heading.pfg-hidden{display:none!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list .pfg-toggle{height:auto!important;min-height:32px;padding-block:0.5em!important;margin:2px auto!important;overflow:visible!important}
    /* Allow theme-owned header pseudo-elements to extend beyond the header. Keep the native scroll container untouched. */
    #completion_prompt_manager_list>.pfg-heading,
    #completion_prompt_manager_list>.pfg-heading>.pfg-drawer{overflow:visible!important}
    /* Hosts may apply content-visibility:auto + containment to every direct LI for large-preset rendering.
       TLE headings are synthetic LI rows: paint containment clips theme artwork extending beyond them.
       Opt out only these generated headings; native prompt rows retain the host's render optimization. */
    #completion_prompt_manager_list>li.pfg-heading,
    #completion_prompt_manager_list>li.pfg-heading *{
      content-visibility:visible!important;
      contain:none!important;
      contain-intrinsic-size:none!important;
    }
    #completion_prompt_manager_list.pfg-grouped>li.completion_prompt_manager_prompt.pfg-member{box-sizing:border-box;width:calc(100% - 5px - var(--pfg-nesting,0px))!important;margin-inline-start:auto!important;margin-inline-end:0!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list .pfg-label,
    #completion_prompt_manager_list .pfg-label{display:flex!important;align-items:center;flex-wrap:nowrap;gap:.4em;min-width:0;overflow:hidden}
    #completion_prompt_manager_list .pfg-title{display:block;min-width:0;white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto}
    .pfg-levels{white-space:nowrap;flex-shrink:0}
    #completion_prompt_manager_list .pfg-count{display:block;text-align:end!important;font-size:.85em;font-variant-numeric:tabular-nums;white-space:nowrap;padding:0;overflow:visible}
    #completion_prompt_manager #completion_prompt_manager_list .pfg-controls,
    #completion_prompt_manager_list .pfg-controls{align-items:center;justify-content:space-between;font-size:calc(var(--mainFontSize,14px)*1.2)}
    #completion_prompt_manager #completion_prompt_manager_list .pfg-controls>span,
    #completion_prompt_manager_list .pfg-controls>span{display:flex;align-items:center;justify-content:center;height:18px;width:18px;cursor:pointer;opacity:.65;transition:opacity .15s ease}
    #completion_prompt_manager #completion_prompt_manager_list .pfg-controls>span.pfg-group-toggle.pfg-on,
    #completion_prompt_manager_list .pfg-controls>span.pfg-group-toggle.pfg-on{opacity:.9}
    #completion_prompt_manager #completion_prompt_manager_list .pfg-controls>span.pfg-group-toggle.pfg-off,
    #completion_prompt_manager_list .pfg-controls>span.pfg-group-toggle.pfg-off{opacity:.42}
    #completion_prompt_manager #completion_prompt_manager_list .pfg-controls>span:hover,
    #completion_prompt_manager_list .pfg-controls>span:hover,
    #completion_prompt_manager #completion_prompt_manager_list .pfg-controls>span:focus-visible,
    #completion_prompt_manager_list .pfg-controls>span:focus-visible{opacity:1}
    #completion_prompt_manager_list .pfg-rename-input{box-sizing:border-box;min-width:0;width:100%;height:1.85em;padding:1px 6px;font:inherit;line-height:1.3}

    /* Default theme mode ONLY (flex item rules isolated from .pfg-custom grid) */
    #completion_prompt_manager_list:not(.pfg-custom) .pfg-label{flex:1 1 0%}
    #completion_prompt_manager_list:not(.pfg-custom) .pfg-rename-input{flex:1 1 0%;margin:0 .25em 0 0}
    #completion_prompt_manager #completion_prompt_manager_list:not(.pfg-custom) .pfg-controls,
    #completion_prompt_manager_list:not(.pfg-custom) .pfg-controls{display:flex;gap:6px;flex-shrink:0;margin-inline-start:4px}
    #completion_prompt_manager_list:not(.pfg-custom) .pfg-count{flex:0 0 40px!important;width:40px!important;min-width:30px!important;margin-inline:.35em .5em}
    #completion_prompt_manager_list:not(.pfg-custom) .pfg-toggle>.inline-drawer-icon{flex-shrink:0}
    .pfg-grouped .drag-handle{opacity:.25}

    /* Custom appearance mode ONLY */
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-toggle,
    #completion_prompt_manager_list.pfg-custom .pfg-toggle{display:grid!important;grid-template-columns:auto minmax(0,4fr) 80px 40px!important;align-items:center!important;gap:0!important;column-gap:0!important;padding-inline:5px 10px!important;box-sizing:border-box;width:100%}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-toggle.pfg-renaming,
    #completion_prompt_manager_list.pfg-custom .pfg-toggle.pfg-renaming{grid-template-columns:auto minmax(0,1fr) 80px!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-toggle>.inline-drawer-icon,
    #completion_prompt_manager_list.pfg-custom .pfg-toggle>.inline-drawer-icon,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-toggle>.pfg-custom-icon,
    #completion_prompt_manager_list.pfg-custom .pfg-toggle>.pfg-custom-icon{grid-column:1!important;grid-row:1!important;margin:0 .4em 0 0!important;position:static!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-toggle>.pfg-custom-icon,
    #completion_prompt_manager_list.pfg-custom .pfg-toggle>.pfg-custom-icon{display:inline-flex;align-items:center;justify-content:center;width:1.25em;height:1.25em;font-size:clamp(12px,0.95em,14px)!important;line-height:1;transform:none!important}
    #completion_prompt_manager_list.pfg-custom .pfg-toggle>.pfg-label,
    #completion_prompt_manager_list.pfg-custom .pfg-toggle>.pfg-rename-input{grid-column:2!important;grid-row:1!important}
    #completion_prompt_manager_list.pfg-custom .pfg-toggle>.pfg-label{margin:0!important;padding:0 6px 0 0!important;text-indent:0!important}
    #completion_prompt_manager_list.pfg-custom .pfg-toggle>.pfg-rename-input{margin:0 6px 0 0}
    #completion_prompt_manager #completion_prompt_manager_list.pfg-custom .pfg-controls,
    #completion_prompt_manager_list.pfg-custom .pfg-controls{grid-column:3!important;grid-row:1!important;display:grid;grid-template-columns:repeat(3,18px);justify-content:space-between;align-items:center;gap:0;width:100%;margin:0!important}
    #completion_prompt_manager #completion_prompt_manager_list.pfg-custom .pfg-controls>.pfg-rename,
    #completion_prompt_manager_list.pfg-custom .pfg-controls>.pfg-rename,
    #completion_prompt_manager #completion_prompt_manager_list.pfg-custom .pfg-controls>.pfg-rename-confirm,
    #completion_prompt_manager_list.pfg-custom .pfg-controls>.pfg-rename-confirm{grid-column:2}
    #completion_prompt_manager #completion_prompt_manager_list.pfg-custom .pfg-controls>.pfg-group-toggle,
    #completion_prompt_manager_list.pfg-custom .pfg-controls>.pfg-group-toggle,
    #completion_prompt_manager #completion_prompt_manager_list.pfg-custom .pfg-controls>.pfg-rename-cancel,
    #completion_prompt_manager_list.pfg-custom .pfg-controls>.pfg-rename-cancel{grid-column:3}
    #completion_prompt_manager_list.pfg-custom .pfg-toggle>.pfg-count{grid-column:4!important;grid-row:1!important;justify-self:end;min-width:30px!important;width:auto!important;margin-inline:auto 0!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-heading::before,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-heading::after,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-drawer::before,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-drawer::after,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-toggle::before,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-toggle::after,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-label::before,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-label::after,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-title::before,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-title::after,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-count::before,
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom .pfg-count::after,
    #completion_prompt_manager_list.pfg-custom .pfg-heading::before,
    #completion_prompt_manager_list.pfg-custom .pfg-heading::after,
    #completion_prompt_manager_list.pfg-custom .pfg-drawer::before,
    #completion_prompt_manager_list.pfg-custom .pfg-drawer::after,
    #completion_prompt_manager_list.pfg-custom .pfg-toggle::before,
    #completion_prompt_manager_list.pfg-custom .pfg-toggle::after,
    #completion_prompt_manager_list.pfg-custom .pfg-label::before,
    #completion_prompt_manager_list.pfg-custom .pfg-label::after,
    #completion_prompt_manager_list.pfg-custom .pfg-title::before,
    #completion_prompt_manager_list.pfg-custom .pfg-title::after,
    #completion_prompt_manager_list.pfg-custom .pfg-count::before,
    #completion_prompt_manager_list.pfg-custom .pfg-count::after{content:none!important;display:none!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom.pfg-use-bg .pfg-toggle,
    #completion_prompt_manager_list.pfg-custom.pfg-use-bg .pfg-toggle{background:var(--pfg-bg,var(--SmartThemeBlurTintColor))!important;background-image:none!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom.pfg-use-border .pfg-toggle,
    #completion_prompt_manager_list.pfg-custom.pfg-use-border .pfg-toggle{border:var(--pfg-border-w,1px) solid var(--pfg-border,var(--SmartThemeBorderColor))!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom.pfg-use-radius .pfg-toggle,
    #completion_prompt_manager_list.pfg-custom.pfg-use-radius .pfg-toggle{border-radius:var(--pfg-radius,8px)!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-custom.pfg-use-shadow .pfg-toggle,
    #completion_prompt_manager_list.pfg-custom.pfg-use-shadow .pfg-toggle{box-shadow:var(--pfg-shadow,none)!important}
    /* Independent bottom margin override (works in both default theme and custom appearance modes) */
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list.pfg-use-margin-end .pfg-toggle,
    #completion_prompt_manager_list.pfg-use-margin-end .pfg-toggle{margin-block-end:var(--pfg-margin-block-end,0px)!important}

    /* Appearance settings modal (scoped exclusively to #${PANEL_ID}) */
    #${PANEL_ID}:not([open]){display:none!important}
    #${PANEL_ID}[open]{position:fixed;inset:0;margin:auto;width:min(540px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:min(86dvh,780px);padding:0;display:flex;flex-direction:column;overflow:hidden;border-radius:12px;z-index:10050;box-sizing:border-box}
    #${PANEL_ID}::backdrop{background:rgba(0,0,0,.55)}
    #${PANEL_ID} .pfg-modal-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-bottom:1px solid color-mix(in srgb,var(--SmartThemeBorderColor,#777) 35%,transparent);flex:0 0 auto}
    #${PANEL_ID} .pfg-modal-head b{font-size:1em}
    #${PANEL_ID} .pfg-modal-close{width:auto;min-width:28px;height:28px;padding:0 8px;margin:0;flex:0 0 auto}
    #${PANEL_ID} .pfg-modal-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:10px 14px 14px}
    #${PANEL_ID} .pfg-settings{display:flex;flex-direction:column;gap:10px;font-size:.92em}
    #${PANEL_ID} .pfg-panel-status{padding:6px 10px;border-radius:8px;background:color-mix(in srgb,var(--SmartThemeBodyColor,#ccc) 8%,transparent);font-size:.86em;opacity:.9;line-height:1.45}
    #${PANEL_ID} .pfg-section{display:flex;flex-direction:column;gap:7px;padding-top:8px;border-top:1px solid color-mix(in srgb,var(--SmartThemeBorderColor,#777) 35%,transparent)}
    #${PANEL_ID} .pfg-section-title{font-weight:600;font-size:.94em;opacity:.95}
    #${PANEL_ID} .pfg-hint{font-size:.83em;opacity:.72;line-height:1.4;margin:0}
    #${PANEL_ID} .pfg-field-row{display:flex;align-items:center;gap:6px;padding-left:20px;flex-wrap:wrap}
    #${PANEL_ID} .pfg-sub-group{display:flex;flex-direction:column;gap:6px}
    #${PANEL_ID} .pfg-disabled{opacity:.45;pointer-events:none}
    #${PANEL_ID} .pfg-sub-label{font-size:.86em;flex:0 0 auto;opacity:.85}
    #${PANEL_ID} .pfg-text-input{flex:1 1 130px;min-width:0;margin:0!important;padding:4px 8px!important;font-size:.88em}
    #${PANEL_ID} .pfg-num-input{width:68px;flex:0 0 68px;margin:0!important;padding:4px 6px!important;text-align:center;font-size:.88em}
    #${PANEL_ID} .pfg-range{flex:1 1 90px;min-width:72px;margin:0}
    #${PANEL_ID} .pfg-color-pick{width:28px;height:28px;flex:0 0 28px;padding:1px;border-radius:6px;border:1px solid var(--SmartThemeBorderColor,#666);background:transparent;cursor:pointer}
    #${PANEL_ID} .pfg-mini-btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:32px;height:32px;padding:0 8px!important;margin:0!important;line-height:1!important;flex:0 0 auto}
    #${PANEL_ID} .pfg-mini-btn svg{display:block!important;width:16px!important;height:16px!important;min-width:16px!important;min-height:16px!important;flex:0 0 16px!important;fill:none;stroke:currentColor;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
    #${PANEL_ID} .pfg-preview-wrap{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:8px;background:repeating-linear-gradient(-45deg,color-mix(in srgb,var(--SmartThemeBodyColor,#888) 6%,transparent),color-mix(in srgb,var(--SmartThemeBodyColor,#888) 6%,transparent) 8px,transparent 8px,transparent 16px)}
    #${PANEL_ID} .pfg-preview-head{display:flex;align-items:center;justify-content:space-between;font-size:.83em;opacity:.78}
    #${PANEL_ID} .pfg-preview-stack{display:flex;flex-direction:column}
    #${PANEL_ID} .pfg-preview-toggle{display:flex;align-items:center;gap:.4em;box-sizing:border-box;width:100%;min-height:32px;padding:.5em .55em;margin:2px 0;cursor:pointer;user-select:none;transition:background .15s ease,border-color .15s ease,border-radius .15s ease,box-shadow .15s ease,margin .15s ease}
    #${PANEL_ID} .pfg-preview-title{min-width:0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #${PANEL_ID} .pfg-preview-badge{font-size:.82em;font-weight:400;opacity:.8;margin-inline-start:.35em}
    #${PANEL_ID} .pfg-preview-controls{align-items:center;font-size:calc(var(--mainFontSize,14px)*1.2)}
    #${PANEL_ID} .pfg-preview-controls>span{display:flex;align-items:center;justify-content:center;width:18px;height:18px}
    #${PANEL_ID} .pfg-preview-count{display:block;text-align:end;font-size:.85em;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
    #${PANEL_ID} .pfg-preview-toggle:not(.pfg-custom)>.pfg-preview-title{flex:1 1 0%}
    #${PANEL_ID} .pfg-preview-toggle:not(.pfg-custom)>.pfg-preview-controls{display:inline-flex;gap:6px;flex-shrink:0}
    #${PANEL_ID} .pfg-preview-toggle:not(.pfg-custom)>.pfg-preview-count{flex:0 0 40px;width:40px;min-width:30px;margin-inline:.35em .5em}
    #${PANEL_ID} .pfg-preview-toggle.pfg-custom{display:grid!important;grid-template-columns:auto minmax(0,4fr) 80px 40px!important;align-items:center!important;gap:0!important;column-gap:0!important;padding-inline:10px!important}
    #${PANEL_ID} .pfg-preview-toggle.pfg-custom::before,#${PANEL_ID} .pfg-preview-toggle.pfg-custom::after{content:none!important;display:none!important}
    #${PANEL_ID} .pfg-preview-toggle.pfg-custom>[data-pfg="previewIcon"]{grid-column:1!important;grid-row:1!important;margin:0 .4em 0 0!important;position:static!important}
    #${PANEL_ID} .pfg-preview-toggle.pfg-custom .pfg-custom-icon{display:inline-flex;align-items:center;justify-content:center;width:1.25em;height:1.25em;font-size:clamp(12px,0.95em,14px)!important;line-height:1;transform:none!important}
    #${PANEL_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-title{grid-column:2!important;grid-row:1!important;padding-inline-end:6px}
    #${PANEL_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-controls{grid-column:3!important;grid-row:1!important;display:grid;grid-template-columns:repeat(3,18px);justify-content:space-between;gap:0;width:100%}
    #${PANEL_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-controls>.pfg-prev-pen{grid-column:2}
    #${PANEL_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-controls>.pfg-prev-tog{grid-column:3}
    #${PANEL_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-count{grid-column:4!important;grid-row:1!important;justify-self:end;min-width:30px;width:auto;margin-inline:auto 0!important}
    #${PANEL_ID} .pfg-preview-next{display:grid;grid-template-columns:minmax(0,4fr) 80px 40px;align-items:center;box-sizing:border-box;width:100%;padding:.35em 10px;margin-top:2px;border-radius:6px;font-size:.82em;opacity:.55;border:1px dashed color-mix(in srgb,var(--SmartThemeBorderColor,#777) 55%,transparent)}
    #${PANEL_ID} .pfg-preview-next>.pfg-preview-controls{display:grid;grid-template-columns:repeat(3,18px);justify-content:space-between;gap:0;width:100%}
    #${PANEL_ID} .pfg-preview-next>.pfg-preview-count{justify-self:end;min-width:30px;width:auto;margin-inline:auto 0}
    #${PANEL_ID} .pfg-footer{display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:8px;border-top:1px solid color-mix(in srgb,var(--SmartThemeBorderColor,#777) 35%,transparent)}
  `;
    doc.head.append(style);
    function computeBgCss() {
      return composeColorWithOpacity(appearance.bg, appearance.bgOpacity);
    }
    function computeBorderCss() {
      return composeColorWithOpacity(appearance.border, appearance.borderOpacity);
    }
    function computeShadowCss() {
      const size = appearance.shadowSize;
      if (size <= 0 || appearance.shadowOpacity <= 0) return "none";
      const yOffset = Math.round(size * 0.25);
      const color = composeColorWithOpacity(appearance.shadowColor, appearance.shadowOpacity);
      return `0 ${yOffset}px ${size}px ${color}`;
    }
    function useCustomFoldIcon() {
      return Boolean(appearance.enabled && appearance.useCustomIcon);
    }
    function syncHeadingIcon(ref, open) {
      if (useCustomFoldIcon()) {
        ref.icon.className = `pfg-icon pfg-custom-icon fa-solid ${open ? "fa-chevron-down" : "fa-chevron-right"}`;
      } else {
        ref.icon.className = `inline-drawer-icon fa-solid ${open ? "fa-circle-chevron-up up" : "fa-circle-chevron-down down"}`;
      }
    }
    function applyAppearanceToDom() {
      const root = doc.documentElement;
      root.style.setProperty("--pfg-bg", computeBgCss());
      root.style.setProperty("--pfg-border-w", `${appearance.borderWidth}px`);
      root.style.setProperty("--pfg-border", computeBorderCss());
      root.style.setProperty("--pfg-radius", `${appearance.radius}px`);
      root.style.setProperty("--pfg-shadow", computeShadowCss());
      root.style.setProperty("--pfg-margin-block-end", `${appearance.marginBlockEnd}px`);
      if (list) {
        const customOn = mode && appearance.enabled;
        list.classList.toggle("pfg-custom", customOn);
        list.classList.toggle("pfg-use-bg", customOn && appearance.useBg);
        list.classList.toggle("pfg-use-border", customOn && appearance.useBorder);
        list.classList.toggle("pfg-use-radius", customOn && appearance.useRadius);
        list.classList.toggle("pfg-use-shadow", customOn && appearance.useShadow);
        list.classList.toggle("pfg-use-margin-end", mode && appearance.useMarginEnd);
      }
      for (const ref of headings.values()) {
        syncHeadingIcon(ref, !!ref.open);
      }
    }
    applyAppearanceToDom();
    function sortableInstance(node) {
      try {
        return host.jQuery?.(node).sortable("instance");
      } catch {
        return null;
      }
    }
    function lockSort() {
      if (!list || !mode) return;
      const instance = sortableInstance(list);
      if (instance && sortState?.instance !== instance) {
        sortState = { node: list, instance, disabled: instance.options.disabled };
        host.jQuery(list).sortable("disable");
      }
    }
    function unlockSort() {
      if (sortState) {
        try {
          if (sortableInstance(sortState.node) === sortState.instance) {
            host.jQuery(sortState.node).sortable("option", "disabled", sortState.disabled);
          }
        } catch {
        }
        sortState = null;
      }
    }
    function cancelActiveRename(commit = false) {
      if (activeRename) {
        const finish = activeRename.finish;
        activeRename = null;
        finish(commit);
      }
    }
    function clearDecoration(target = list) {
      cancelActiveRename(false);
      const lists = new Set([list, target].filter(Boolean));
      const nativeNodes = new Set(nodes);
      for (const root of lists) {
        for (const node of root.querySelectorAll("li[data-pm-identifier]")) nativeNodes.add(node);
      }
      for (const node of nativeNodes) {
        if (node.classList.contains("pfg-hidden") || node.classList.contains("pfg-member")) {
          node.classList.remove("pfg-hidden", "pfg-member");
        }
        if (node.style.getPropertyValue("--pfg-nesting")) node.style.removeProperty("--pfg-nesting");
      }
      nodeHiddenState = new Int8Array(nodes.length);
      for (const ref of headings.values()) ref.el.remove();
      for (const root of lists) {
        for (const node of root.querySelectorAll(`li.pfg-heading[${OWN}]`)) node.remove();
        root.classList.remove("pfg-grouped", "pfg-custom", "pfg-use-bg", "pfg-use-border", "pfg-use-radius", "pfg-use-shadow", "pfg-use-margin-end");
      }
      headings.clear();
      unlockSort();
    }
    function findWatchRoot(targetList) {
      const pm = doc.getElementById("completion_prompt_manager");
      if (pm && pm.isConnected && (!targetList || pm.contains(targetList))) return pm;
      const panel = doc.getElementById("left-nav-panel");
      if (panel && panel.isConnected && (!targetList || panel.contains(targetList))) return panel;
      return null;
    }
    function attachObserver() {
      if (dead || !observer) return;
      observer.disconnect();
      observingBody = false;
      observedRoot = null;
      const root = findWatchRoot(list && list.isConnected ? list : null);
      if (root) {
        observer.observe(root, { childList: true, subtree: true });
        observedRoot = root;
      } else if (doc.body) {
        observer.observe(doc.body, { childList: true, subtree: true });
        observingBody = true;
      }
    }
    function pauseObserve(fn) {
      observer?.disconnect();
      try {
        return fn();
      } finally {
        attachObserver();
      }
    }
    function bindPresetEvents() {
      if (eventsBound || dead) return;
      const c = getContext();
      if (!c?.eventSource?.on || !c?.eventTypes) return;
      let boundAny = false;
      const presetEvents = /* @__PURE__ */ new Set();
      for (const key of ["OAI_PRESET_CHANGED_AFTER", "PRESET_CHANGED"]) {
        const event = c.eventTypes[key];
        if (event && !presetEvents.has(event)) {
          presetEvents.add(event);
          const handler = () => schedule(80);
          c.eventSource.on(event, handler);
          unsub.push(() => c.eventSource.removeListener(event, handler));
          boundAny = true;
        }
      }
      const settingsUpdated = c.eventTypes.SETTINGS_UPDATED;
      if (settingsUpdated) {
        const handler = () => scheduleCountRefresh(60);
        c.eventSource.on(settingsUpdated, handler);
        unsub.push(() => c.eventSource.removeListener(settingsUpdated, handler));
        boundAny = true;
      }
      if (boundAny) eventsBound = true;
    }
    function setStatus(text) {
      if (statusTextEl && text !== lastStatusText) {
        lastStatusText = text;
        statusTextEl.textContent = text;
      }
      if (sourceBtn) {
        const show = mode && hasPresetMeta && !lastError;
        sourceBtn.classList.toggle("pfg-hidden", !show);
        if (show) {
          sourceBtn.textContent = usingPresetMeta ? "\u81EA\u52A8" : "\u9884\u8BBE";
          sourceBtn.title = usingPresetMeta ? `\u5F53\u524D\u4F7F\u7528${presetMetaSource || "\u9884\u8BBE\u5185\u7F6E\u5206\u7EC4"}\uFF0C\u70B9\u51FB\u5207\u6362\u4E3A\u7ED3\u6784\u81EA\u52A8\u8BC6\u522B` : `\u5F53\u524D\u4F7F\u7528\u7ED3\u6784\u81EA\u52A8\u8BC6\u522B\uFF0C\u70B9\u51FB\u5207\u56DE${presetMetaSource || "\u9884\u8BBE\u5185\u7F6E\u5206\u7EC4"}`;
        }
      }
    }
    function groupSearchString(g) {
      const custom = getCustomName(g.key);
      const autoLow = g.title.toLocaleLowerCase();
      return custom ? `${custom.toLocaleLowerCase()}
${autoLow}` : autoLow;
    }
    function rebuildGroupIndex() {
      const n = rows.length, gLen = groups.length;
      rowLower = new Array(n);
      for (let i = 0; i < n; i++) rowLower[i] = rows[i].name.toLocaleLowerCase();
      groupLower = new Array(gLen);
      groupParentIdx = new Int32Array(gLen);
      const keyToIdx = /* @__PURE__ */ new Map();
      topGroupCount = 0;
      subGroupCount = 0;
      for (let gi = 0; gi < gLen; gi++) {
        const g = groups[gi];
        groupLower[gi] = groupSearchString(g);
        keyToIdx.set(g.key, gi);
        const pIdx = g.parentKey ? keyToIdx.get(g.parentKey) ?? -1 : -1;
        groupParentIdx[gi] = pIdx;
        if (pIdx === -1) topGroupCount++;
        else subGroupCount++;
      }
      rowOwner = new Int32Array(n).fill(-1);
      rowDepth = new Int32Array(n).fill(-1);
      for (let gi = 0; gi < gLen; gi++) {
        const g = groups[gi], d = g.depth;
        for (let i = g.start; i <= g.end; i++) {
          rowOwner[i] = gi;
          rowDepth[i] = d;
        }
      }
    }
    function startRename(key) {
      const ref = headings.get(key);
      if (!ref || !ref.el.isConnected) return;
      if (activeRename?.key === key) return;
      cancelActiveRename(true);
      const g = groups[ref.gi];
      if (!g) return;
      const input = own(el("input", void 0, "text_pole pfg-rename-input"));
      input.type = "text";
      input.value = getDisplayTitle(g);
      input.placeholder = `\u7559\u7A7A\u6062\u590D\u9ED8\u8BA4\uFF1A${g.title}`;
      input.setAttribute("aria-label", `\u91CD\u547D\u540D\u5206\u7EC4 ${g.title}`);
      const confirmBtn = own(el("span", void 0, "pfg-rename-confirm fa-solid fa-check fa-xs"));
      confirmBtn.setAttribute("role", "button");
      confirmBtn.tabIndex = 0;
      confirmBtn.title = "\u786E\u5B9A\uFF08Enter\uFF0C\u7559\u7A7A\u6062\u590D\u9ED8\u8BA4\uFF09";
      confirmBtn.setAttribute("aria-label", "\u786E\u5B9A\u91CD\u547D\u540D");
      const cancelBtn = own(el("span", void 0, "pfg-rename-cancel fa-solid fa-xmark fa-xs"));
      cancelBtn.setAttribute("role", "button");
      cancelBtn.tabIndex = 0;
      cancelBtn.title = "\u53D6\u6D88\uFF08Esc\uFF09";
      cancelBtn.setAttribute("aria-label", "\u53D6\u6D88\u91CD\u547D\u540D");
      let done = false, suppressBlur = false, suppressTimer = null;
      const armSuppress = () => {
        suppressBlur = true;
        if (suppressTimer !== null) host.clearTimeout(suppressTimer);
        suppressTimer = host.setTimeout(() => {
          suppressBlur = false;
          suppressTimer = null;
        }, 400);
      };
      const finish = (commit) => {
        if (done) return;
        done = true;
        if (suppressTimer !== null) {
          host.clearTimeout(suppressTimer);
          suppressTimer = null;
        }
        if (activeRename?.key === key) activeRename = null;
        if (commit) {
          const val = input.value.trim();
          const nameMap = prefs().names;
          if (!val || val === g.title) delete nameMap[key];
          else nameMap[key] = val;
          scheduleSave();
          const display = getDisplayTitle(g);
          ref.titleText.textContent = display;
          ref.titleText.title = display;
          ref.button.title = headingTooltip(g, display);
          ref.button.setAttribute("aria-label", display);
          ref.renameBtn.setAttribute("aria-label", `\u91CD\u547D\u540D\u5206\u7EC4 ${display}`);
          groupLower[ref.gi] = groupSearchString(g);
          if (query.trim()) scheduleVisibility();
        }
        input.remove();
        confirmBtn.remove();
        cancelBtn.remove();
        ref.button.classList.remove("pfg-renaming");
        ref.label.classList.remove("pfg-hidden");
        ref.renameBtn.classList.remove("pfg-hidden");
        ref.groupToggleBtn?.classList.remove("pfg-hidden");
        ref.countEl.classList.remove("pfg-hidden");
      };
      for (const actionBtn of [confirmBtn, cancelBtn]) {
        listen(actionBtn, "mousedown", (e) => {
          armSuppress();
          e.preventDefault();
          e.stopPropagation();
        });
        listen(actionBtn, "pointerdown", () => armSuppress(), { passive: true });
        listen(actionBtn, "touchstart", () => armSuppress(), { passive: true });
      }
      listen(input, "keydown", (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          finish(true);
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          finish(false);
        }
      });
      listen(input, "blur", (e) => {
        if (suppressBlur) return;
        const next = e.relatedTarget;
        if (next === confirmBtn || next === cancelBtn) return;
        finish(true);
      });
      activeRename = { key, input, confirmBtn, cancelBtn, finish };
      ref.button.classList.add("pfg-renaming");
      ref.label.classList.add("pfg-hidden");
      ref.renameBtn.classList.add("pfg-hidden");
      ref.groupToggleBtn?.classList.add("pfg-hidden");
      ref.countEl.classList.add("pfg-hidden");
      ref.button.insertBefore(input, ref.label);
      ref.controls.append(confirmBtn, cancelBtn);
      input.focus();
      input.select();
    }
    function findActiveProfile(settings, idList) {
      const orders = settings?.prompt_order;
      if (!Array.isArray(orders) || !idList.length) return null;
      for (let oi = 0; oi < orders.length; oi++) {
        const p = orders[oi];
        if (p.order?.length !== idList.length) continue;
        let match = true;
        for (let i = 0; i < idList.length; i++) {
          if (p.order[i].identifier !== idList[i]) {
            match = false;
            break;
          }
        }
        if (match) return p;
      }
      return null;
    }
    function getNativeToggleBtn(node) {
      if (!node || !node.querySelector) return null;
      return node.querySelector(".prompt-manager-toggle-action") || node.querySelector(".prompt_manager_prompt_controls .fa-toggle-on, .prompt_manager_prompt_controls .fa-toggle-off");
    }
    function syncNativeRowDom(node, enabled) {
      if (!node) return;
      node.classList.toggle("completion_prompt_manager_prompt_disabled", !enabled);
      const btn = getNativeToggleBtn(node);
      if (btn) {
        btn.classList.toggle("fa-toggle-on", enabled);
        btn.classList.toggle("fa-toggle-off", !enabled);
      }
    }
    function syncGroupToggle(ref, g, enabled, total) {
      if (!ref?.groupToggleBtn) return;
      const on = enabled > 0;
      const btn = ref.groupToggleBtn;
      btn.classList.toggle("fa-toggle-on", on);
      btn.classList.toggle("fa-toggle-off", !on);
      btn.classList.toggle("pfg-on", on);
      btn.classList.toggle("pfg-off", !on);
      btn.setAttribute("aria-pressed", String(on));
      const saved = prefs().savedOn[g.key];
      const savedCount = Array.isArray(saved) ? saved.length : 0;
      if (on) {
        btn.title = `\u5173\u95ED\u6574\u7EC4\uFF08\u5F53\u524D\u5DF2\u542F\u7528 ${enabled}/${total} \u6761\uFF0C\u518D\u6B21\u5F00\u542F\u65F6\u81EA\u52A8\u6062\u590D\uFF09`;
      } else if (savedCount > 0) {
        btn.title = `\u6062\u590D\u4E0A\u6B21\u542F\u7528\u7684 ${savedCount} \u6761\uFF08\u6309\u4F4F Shift \u70B9\u51FB\u53EF\u5168\u90E8\u5F00\u542F\uFF09`;
      } else {
        btn.title = `\u5F00\u542F\u6574\u7EC4\u5168\u90E8 ${total} \u6761`;
      }
      btn.setAttribute("aria-label", `${on ? "\u5173\u95ED" : "\u5F00\u542F"}\u5206\u7EC4 ${getDisplayTitle(g)}`);
    }
    function toggleGroupEnabled(key, forceAll = false) {
      const ref = headings.get(key);
      if (!ref || !list) return;
      const g = groups[ref.gi];
      if (!g) return;
      const ctx = getContext();
      const settings = ctx?.chatCompletionSettings;
      const idList = rows.map((r) => r.id);
      const profile = findActiveProfile(settings, idList);
      if (!profile) return;
      const toggleable = [];
      for (let i = g.start; i <= g.end; i++) {
        if (getNativeToggleBtn(nodes[i])) toggleable.push(i);
      }
      if (!toggleable.length) {
        for (let i = g.start; i <= g.end; i++) toggleable.push(i);
      }
      if (!toggleable.length) return;
      const enabledIds = [];
      for (let k = 0; k < toggleable.length; k++) {
        const idx = toggleable[k];
        if (profile.order[idx]?.enabled) enabledIds.push(rows[idx].id);
      }
      const savedOnMap = prefs().savedOn;
      const targets = /* @__PURE__ */ new Map();
      if (enabledIds.length > 0) {
        savedOnMap[key] = enabledIds;
        for (let k = 0; k < toggleable.length; k++) targets.set(toggleable[k], false);
      } else {
        const saved = Array.isArray(savedOnMap[key]) ? new Set(savedOnMap[key]) : null;
        let validSaved = 0;
        if (!forceAll && saved && saved.size) {
          for (let k = 0; k < toggleable.length; k++) {
            if (saved.has(rows[toggleable[k]].id)) validSaved++;
          }
        }
        if (!forceAll && validSaved > 0) {
          for (let k = 0; k < toggleable.length; k++) {
            const idx = toggleable[k];
            targets.set(idx, saved.has(rows[idx].id));
          }
        } else {
          for (let k = 0; k < toggleable.length; k++) targets.set(toggleable[k], true);
        }
        delete savedOnMap[key];
      }
      scheduleSave();
      const toChange = [];
      for (const [idx, desired] of targets.entries()) {
        if (Boolean(profile.order[idx]?.enabled) !== desired) {
          toChange.push({ idx, desired });
        }
      }
      if (!toChange.length) {
        updateHeadingCounts();
        return;
      }
      let triggerIdx = -1;
      for (let i = toChange.length - 1; i >= 0; i--) {
        if (getNativeToggleBtn(nodes[toChange[i].idx])) {
          triggerIdx = i;
          break;
        }
      }
      for (let i = 0; i < toChange.length; i++) {
        if (i === triggerIdx) continue;
        const { idx, desired } = toChange[i];
        profile.order[idx].enabled = desired;
        rows[idx].enabled = desired;
        syncNativeRowDom(nodes[idx], desired);
      }
      if (triggerIdx !== -1) {
        const last = toChange[triggerIdx];
        const nativeBtn = getNativeToggleBtn(nodes[last.idx]);
        if (nativeBtn) {
          nativeBtn.click();
        } else {
          profile.order[last.idx].enabled = last.desired;
          rows[last.idx].enabled = last.desired;
          syncNativeRowDom(nodes[last.idx], last.desired);
          try {
            ctx?.saveSettingsDebounced?.();
          } catch {
          }
        }
      } else {
        try {
          ctx?.saveSettingsDebounced?.();
        } catch {
        }
      }
      for (let i = 0; i < rows.length; i++) rows[i].enabled = Boolean(profile.order[i]?.enabled);
      updateHeadingCounts();
      schedule(100);
    }
    function computeEnabledPrefix() {
      const n = rows.length;
      const prefix = new Int32Array(n + 1);
      for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + (rows[i].enabled ? 1 : 0);
      return prefix;
    }
    function clearCounts() {
      if (totalCountEl) {
        totalCountEl.textContent = "";
        totalCountEl.removeAttribute("title");
      }
      for (const ref of headings.values()) {
        ref.countSpan.textContent = "";
        ref.countEl.removeAttribute("title");
      }
    }
    function updateHeadingCounts() {
      const prefix = computeEnabledPrefix();
      const totalAll = rows.length, enabledAll = prefix[totalAll] || 0;
      if (totalCountEl) {
        const text = totalAll ? `\u542F\u7528 ${enabledAll}/${totalAll}` : "";
        const title = totalAll ? `\u5F53\u524D\u9884\u8BBE\uFF1A${enabledAll} \u6761\u5DF2\u542F\u7528 / \u5171 ${totalAll} \u6761` : "";
        if (totalCountEl.textContent !== text) totalCountEl.textContent = text;
        if (totalCountEl.title !== title) totalCountEl.title = title;
      }
      if (!mode || !headings.size) return;
      for (let gi = 0; gi < groups.length; gi++) {
        const g = groups[gi], ref = headings.get(g.key);
        if (!ref) continue;
        const total = g.end - g.start + 1;
        const enabled = prefix[g.end + 1] - prefix[g.start];
        if (ref.enabled !== enabled || ref.total !== total) {
          ref.enabled = enabled;
          ref.total = total;
          ref.countSpan.textContent = `${enabled}/${total}`;
          ref.countEl.title = `${enabled} \u6761\u5DF2\u542F\u7528 / \u5171 ${total} \u6761`;
        }
        syncGroupToggle(ref, g, enabled, total);
      }
    }
    function applyVisibility() {
      if (!list) return;
      const state = prefs(), q = query.trim().toLocaleLowerCase();
      const n = nodes.length, gLen = groups.length;
      if (nodeHiddenState.length !== n) nodeHiddenState = new Int8Array(n).fill(-1);
      if (!mode) {
        for (let i = 0; i < n; i++) {
          if (nodeHiddenState[i] !== 0) {
            nodeHiddenState[i] = 0;
            nodes[i].classList.remove("pfg-hidden");
          }
        }
        setStatus(lastError || "\u539F\u59CB\u5217\u8868 \xB7 \u5DF2\u6062\u590D\u62D6\u62FD");
        updateHeadingCounts();
        return;
      }
      if (q) {
        const groupTitleMatch = new Uint8Array(gLen);
        for (let gi = 0; gi < gLen; gi++) {
          const pIdx = groupParentIdx[gi];
          groupTitleMatch[gi] = pIdx !== -1 && groupTitleMatch[pIdx] || groupLower[gi].includes(q) ? 1 : 0;
        }
        const matchPrefix = new Int32Array(n + 1);
        for (let i = 0; i < n; i++) {
          const owner = rowOwner[i];
          const matched = rowLower[i].includes(q) || owner !== -1 && groupTitleMatch[owner] === 1;
          matchPrefix[i + 1] = matchPrefix[i] + (matched ? 1 : 0);
          const hide = matched ? 0 : 1;
          if (nodeHiddenState[i] !== hide) {
            nodeHiddenState[i] = hide;
            nodes[i].classList.toggle("pfg-hidden", hide === 1);
          }
        }
        for (let gi = 0; gi < gLen; gi++) {
          const g = groups[gi], ref = headings.get(g.key);
          if (!ref) continue;
          const hide = matchPrefix[g.end + 1] <= matchPrefix[g.start];
          if (ref.hidden !== hide) {
            ref.hidden = hide;
            ref.el.classList.toggle("pfg-hidden", hide);
          }
          if (ref.open !== true) {
            ref.open = true;
            ref.button.setAttribute("aria-expanded", "true");
            syncHeadingIcon(ref, true);
          }
        }
      } else {
        const groupAncClosed = new Uint8Array(gLen);
        const groupEffClosed = new Uint8Array(gLen);
        for (let gi = 0; gi < gLen; gi++) {
          const pIdx = groupParentIdx[gi];
          const ancClosed = pIdx !== -1 && groupEffClosed[pIdx] === 1;
          groupAncClosed[gi] = ancClosed ? 1 : 0;
          groupEffClosed[gi] = ancClosed || !state.open[groups[gi].key] ? 1 : 0;
        }
        for (let i = 0; i < n; i++) {
          const owner = rowOwner[i];
          const hide = owner !== -1 && groupEffClosed[owner] === 1 ? 1 : 0;
          if (nodeHiddenState[i] !== hide) {
            nodeHiddenState[i] = hide;
            nodes[i].classList.toggle("pfg-hidden", hide === 1);
          }
        }
        for (let gi = 0; gi < gLen; gi++) {
          const g = groups[gi], ref = headings.get(g.key);
          if (!ref) continue;
          const hide = groupAncClosed[gi] === 1;
          if (ref.hidden !== hide) {
            ref.hidden = hide;
            ref.el.classList.toggle("pfg-hidden", hide);
          }
          const open = !!state.open[g.key];
          if (ref.open !== open) {
            ref.open = open;
            ref.button.setAttribute("aria-expanded", String(open));
            syncHeadingIcon(ref, open);
          }
        }
      }
      const groupSummary = usingPresetMeta ? `\u9884\u8BBE\u5185\u7F6E\u5206\u7EC4 \xB7 ${topGroupCount} \u4E2A\u5206\u533A${subGroupCount ? `\u3001${subGroupCount} \u4E2A\u5B50\u7EC4` : ""}` : `\u8BC6\u522B ${topGroupCount} \u4E2A\u5206\u533A\u3001${subGroupCount} \u4E2A\u5B50\u7EC4`;
      setStatus(lastError || `${groupSummary} \xB7 ${n} \u6761${q ? " \xB7 \u641C\u7D22\u4E34\u65F6\u5C55\u5F00" : ""} \xB7 \u6392\u5E8F\u8BF7\u5207\u6362\u539F\u8868`);
      updateHeadingCounts();
    }
    function scheduleVisibility() {
      if (dead || visRaf) return;
      const raf = host.requestAnimationFrame;
      if (typeof raf === "function") {
        visRaf = raf(() => {
          visRaf = 0;
          if (!dead) applyVisibility();
        });
      } else {
        visRaf = host.setTimeout(() => {
          visRaf = 0;
          if (!dead) applyVisibility();
        }, 16);
      }
    }
    function mountHeadings(reuse = false) {
      if (!mode) return;
      lockSort();
      list.classList.add("pfg-grouped");
      applyAppearanceToDom();
      const n = nodes.length;
      nodeHiddenState = new Int8Array(n).fill(-1);
      for (let i = 0; i < n; i++) {
        const d = rowDepth[i];
        if (d >= 0) {
          const node = nodes[i];
          node.classList.add("pfg-member");
          node.style.setProperty("--pfg-nesting", `${Math.min(d, 5) * 12}px`);
        }
      }
      const enabledPrefix = computeEnabledPrefix();
      let batchStart = -1, frag = null;
      const flushBatch = () => {
        if (frag && batchStart >= 0 && nodes[batchStart]) list.insertBefore(frag, nodes[batchStart]);
        frag = null;
        batchStart = -1;
      };
      for (let gi = 0; gi < groups.length; gi++) {
        const g = groups[gi];
        const retained = reuse && headings.get(g.key);
        if (retained) {
          flushBatch();
          list.insertBefore(retained.el, nodes[g.start]);
          continue;
        }
        if (g.start !== batchStart) {
          flushBatch();
          batchStart = g.start;
          frag = doc.createDocumentFragment();
        }
        const display = getDisplayTitle(g);
        const heading = own(el("li", void 0, "pfg-heading"));
        const drawer = el("div", void 0, "inline-drawer pfg-drawer");
        if (g.depth) drawer.style.marginInlineStart = `${Math.min(g.depth, 5) * 12}px`;
        const button = el("div", void 0, "inline-drawer-toggle inline-drawer-header userSettingsInnerExpandable pfg-toggle");
        button.setAttribute("role", "button");
        button.tabIndex = 0;
        button.dataset.pfgKey = g.key;
        button.title = headingTooltip(g, display);
        button.setAttribute("aria-label", display);
        const label = el("b", void 0, "pfg-label");
        const titleText = el("span", display, "pfg-title");
        titleText.title = display;
        label.append(titleText);
        if (g.children.length) {
          const badge = el("small", `${g.levels}\u5C42 \xB7 ${g.children.length}\u5B50\u7EC4`, "pfg-levels");
          badge.title = `\u5305\u542B ${g.children.length} \u4E2A\u76F4\u63A5\u5B50\u7EC4\uFF0C\u6700\u6DF1 ${g.levels} \u5C42\uFF08\u542B\u5F53\u524D\u7EC4\uFF09`;
          label.append(badge);
        }
        button.append(label);
        const total = g.end - g.start + 1;
        const enabled = enabledPrefix[g.end + 1] - enabledPrefix[g.start];
        const controls = el("span", void 0, "pfg-controls");
        const renameBtn = el("span", void 0, "pfg-rename fa-solid fa-pencil fa-xs");
        renameBtn.setAttribute("role", "button");
        renameBtn.tabIndex = 0;
        renameBtn.dataset.pfgKey = g.key;
        renameBtn.title = "\u81EA\u5B9A\u4E49\u5206\u7EC4\u540D\u79F0\uFF08\u7559\u7A7A\u786E\u5B9A\u6062\u590D\u9ED8\u8BA4\uFF09";
        renameBtn.setAttribute("aria-label", `\u91CD\u547D\u540D\u5206\u7EC4 ${display}`);
        const groupToggleBtn = el("span", void 0, "pfg-group-toggle fa-solid");
        groupToggleBtn.setAttribute("role", "button");
        groupToggleBtn.tabIndex = 0;
        groupToggleBtn.dataset.pfgKey = g.key;
        controls.append(renameBtn, groupToggleBtn);
        button.append(controls);
        const countEl = el("b", void 0, "pfg-count");
        const countSpan = el("span", `${enabled}/${total}`);
        countEl.append(countSpan);
        countEl.title = `${enabled} \u6761\u5DF2\u542F\u7528 / \u5171 ${total} \u6761`;
        button.append(countEl);
        const iconCls = useCustomFoldIcon() ? "pfg-icon pfg-custom-icon fa-solid fa-chevron-right" : "inline-drawer-icon fa-solid fa-circle-chevron-down down";
        const icon = el("div", void 0, iconCls);
        icon.setAttribute("aria-hidden", "true");
        button.append(icon);
        drawer.append(button);
        heading.append(drawer);
        frag.append(heading);
        const refObj = { gi, el: heading, button, label, titleText, controls, renameBtn, groupToggleBtn, icon, countEl, countSpan, enabled, total, open: null, hidden: null };
        syncGroupToggle(refObj, g, enabled, total);
        headings.set(g.key, refObj);
      }
      flushBatch();
    }
    function removeToolbar() {
      toolbar?.remove();
      toolbar = null;
      statusEl = null;
      statusTextEl = null;
      totalCountEl = null;
      sourceBtn = null;
      appearanceBtn = null;
      searchInput = null;
      modeBtn = null;
      bulkBtns = [];
      lastStatusText = "";
    }
    function buildToolbar() {
      if (toolbar?.isConnected && toolbar.nextElementSibling === list) return;
      if (toolbar) removeToolbar();
      toolbar = own(el("div", void 0, "pfg-toolbar"));
      searchInput = el("input", void 0, "text_pole");
      searchInput.placeholder = "\u641C\u7D22\u6761\u76EE\u6216\u5206\u7EC4\u540D\u79F0";
      searchInput.setAttribute("aria-label", "\u641C\u7D22\u6761\u76EE\u6216\u5206\u7EC4\u540D\u79F0");
      searchInput.value = query;
      listen(searchInput, "input", () => {
        query = searchInput.value;
        scheduleVisibility();
      });
      modeBtn = el("button", void 0, "menu_button pfg-mode");
      modeBtn.type = "button";
      listen(modeBtn, "click", () => {
        mode = !mode;
        prefs().mode = mode;
        query = "";
        searchInput.value = "";
        scheduleSave();
        pauseObserve(() => {
          clearDecoration();
          mountHeadings();
          updateToolbar();
          applyVisibility();
        });
      });
      function bulk(open) {
        if (!mode) return;
        const openMap = prefs().open;
        for (let i = 0; i < groups.length; i++) openMap[groups[i].key] = open;
        scheduleSave();
        applyVisibility();
      }
      const expand = el("button", "\u5168\u5C55", "menu_button pfg-bulk");
      expand.title = "\u5168\u90E8\u5C55\u5F00";
      const collapse = el("button", "\u5168\u6298", "menu_button pfg-bulk");
      collapse.title = "\u5168\u90E8\u6298\u53E0";
      expand.type = collapse.type = "button";
      listen(expand, "click", () => bulk(true));
      listen(collapse, "click", () => bulk(false));
      bulkBtns = [expand, collapse];
      const scan = el("button", "\u91CD\u8BC6", "menu_button pfg-scan");
      scan.type = "button";
      scan.title = "\u91CD\u65B0\u8BC6\u522B\u5206\u7EC4";
      listen(scan, "click", () => schedule(0, true));
      sourceBtn = el("button", "\u81EA\u52A8", "menu_button pfg-source-btn pfg-hidden");
      sourceBtn.type = "button";
      listen(sourceBtn, "click", () => {
        if (!mode || !hasPresetMeta) return;
        prefs().source = usingPresetMeta ? "auto" : "preset";
        scheduleSave();
        schedule(0, true);
      });
      appearanceBtn = el("button", "\u5916\u89C2", "menu_button pfg-appearance-btn");
      appearanceBtn.type = "button";
      appearanceBtn.title = "\u6253\u5F00\u6298\u53E0\u5206\u7EC4\u5916\u89C2\u81EA\u5B9A\u4E49\u8BBE\u7F6E";
      listen(appearanceBtn, "click", () => openAppearanceSettings());
      const actions = el("div", void 0, "pfg-actions");
      actions.append(expand, collapse, modeBtn, scan, sourceBtn, appearanceBtn);
      statusEl = el("div", void 0, "pfg-status");
      statusTextEl = el("span", "", "pfg-status-detail");
      totalCountEl = el("b", "", "pfg-total-count");
      statusEl.append(statusTextEl, totalCountEl);
      lastStatusText = "";
      toolbar.append(searchInput, actions, statusEl);
      list.before(toolbar);
    }
    function updateToolbar() {
      if (!toolbar) return;
      modeBtn.textContent = mode ? "\u539F\u8868" : "\u5206\u7EC4";
      modeBtn.title = mode ? "\u5207\u6362\u4E3A\u539F\u59CB\u5217\u8868\uFF08\u53EF\u62D6\u62FD\u6392\u5E8F\uFF09" : "\u5207\u6362\u4E3A\u5206\u7EC4\u6298\u53E0";
      searchInput.disabled = !mode;
      for (let i = 0; i < bulkBtns.length; i++) bulkBtns[i].disabled = !mode;
    }
    const RESET_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
    function updatePanelPreview() {
      if (!panelRefs) return;
      const {
        statusEl: pStatus,
        enableCb,
        customBody,
        bgCb,
        bgBody,
        bgPick,
        bgText,
        bgAlphaRange,
        bgAlphaNum,
        borderCb,
        borderBody,
        borderWidthNum,
        borderPick,
        borderText,
        borderAlphaRange,
        borderAlphaNum,
        radiusCb,
        radiusRow,
        radiusRange,
        radiusNum,
        shadowCb,
        shadowBody,
        shadowRange,
        shadowNum,
        shadowPick,
        shadowText,
        shadowAlphaRange,
        shadowAlphaNum,
        marginEndCb,
        marginEndRow,
        marginEndRange,
        marginEndNum,
        iconCb,
        previewToggle,
        previewIcon,
        previewStateHint
      } = panelRefs;
      pStatus.textContent = appearance.enabled ? "\u5F53\u524D\u6A21\u5F0F\uFF1A\u5DF2\u542F\u7528\u81EA\u5B9A\u4E49\u6298\u53E0\u5206\u7EC4\u5916\u89C2\uFF08\u672A\u52FE\u9009\u7684\u5B50\u9879\u4ECD\u7EE7\u627F\u4E3B\u9898 .inline-drawer-header\uFF09" : "\u5F53\u524D\u6A21\u5F0F\uFF1A\u9ED8\u8BA4\u4E3B\u9898\u6837\u5F0F\uFF08\u5B8C\u5168\u4F7F\u7528\u5F53\u524D\u4E3B\u9898\u81EA\u5E26\u7684 .inline-drawer-header \u5916\u89C2\u4E0E\u6298\u53E0\u56FE\u6807\uFF09";
      enableCb.checked = appearance.enabled;
      customBody.classList.toggle("pfg-disabled", !appearance.enabled);
      bgCb.checked = appearance.useBg;
      bgBody.classList.toggle("pfg-disabled", !appearance.useBg);
      if (doc.activeElement !== bgText) bgText.value = appearance.bg;
      bgPick.value = cssColorToHex(appearance.bg, "#222624");
      bgAlphaRange.value = String(appearance.bgOpacity);
      if (doc.activeElement !== bgAlphaNum) bgAlphaNum.value = String(appearance.bgOpacity);
      borderCb.checked = appearance.useBorder;
      borderBody.classList.toggle("pfg-disabled", !appearance.useBorder);
      if (doc.activeElement !== borderWidthNum) borderWidthNum.value = String(appearance.borderWidth);
      if (doc.activeElement !== borderText) borderText.value = appearance.border;
      borderPick.value = cssColorToHex(appearance.border, "#666666");
      borderAlphaRange.value = String(appearance.borderOpacity);
      if (doc.activeElement !== borderAlphaNum) borderAlphaNum.value = String(appearance.borderOpacity);
      radiusCb.checked = appearance.useRadius;
      radiusRow.classList.toggle("pfg-disabled", !appearance.useRadius);
      radiusRange.value = String(appearance.radius);
      if (doc.activeElement !== radiusNum) radiusNum.value = String(appearance.radius);
      shadowCb.checked = appearance.useShadow;
      shadowBody.classList.toggle("pfg-disabled", !appearance.useShadow);
      shadowRange.value = String(appearance.shadowSize);
      if (doc.activeElement !== shadowNum) shadowNum.value = String(appearance.shadowSize);
      if (doc.activeElement !== shadowText) shadowText.value = appearance.shadowColor;
      shadowPick.value = cssColorToHex(appearance.shadowColor, "#000000");
      shadowAlphaRange.value = String(appearance.shadowOpacity);
      if (doc.activeElement !== shadowAlphaNum) shadowAlphaNum.value = String(appearance.shadowOpacity);
      marginEndCb.checked = appearance.useMarginEnd;
      marginEndRow.classList.toggle("pfg-disabled", !appearance.useMarginEnd);
      marginEndRange.value = String(appearance.marginBlockEnd);
      if (doc.activeElement !== marginEndNum) marginEndNum.value = String(appearance.marginBlockEnd);
      iconCb.checked = appearance.useCustomIcon;
      const useCustomBg = appearance.enabled && appearance.useBg;
      const useCustomBorder = appearance.enabled && appearance.useBorder;
      const useCustomRadius = appearance.enabled && appearance.useRadius;
      const useCustomShadow = appearance.enabled && appearance.useShadow;
      const useCustomMarginEnd = appearance.useMarginEnd;
      previewToggle.classList.toggle("pfg-custom", appearance.enabled);
      previewToggle.style.background = useCustomBg ? computeBgCss() : "";
      previewToggle.style.backgroundImage = useCustomBg ? "none" : "";
      previewToggle.style.border = useCustomBorder ? `${appearance.borderWidth}px solid ${computeBorderCss()}` : "";
      previewToggle.style.borderRadius = useCustomRadius ? `${appearance.radius}px` : "";
      previewToggle.style.boxShadow = useCustomShadow ? computeShadowCss() : "";
      previewToggle.style.marginBlockEnd = useCustomMarginEnd ? `${appearance.marginBlockEnd}px` : "";
      if (useCustomFoldIcon()) {
        previewIcon.className = `pfg-custom-icon fa-solid ${previewOpen ? "fa-chevron-down" : "fa-chevron-right"}`;
      } else {
        previewIcon.className = `inline-drawer-icon fa-solid ${previewOpen ? "fa-circle-chevron-up up" : "fa-circle-chevron-down down"}`;
      }
      if (previewStateHint) {
        previewStateHint.textContent = previewOpen ? "\u70B9\u51FB\u5207\u6362\u9884\u89C8\uFF08\u5F53\u524D\uFF1A\u5C55\u5F00\uFF09" : "\u70B9\u51FB\u5207\u6362\u9884\u89C8\uFF08\u5F53\u524D\uFF1A\u6298\u53E0\uFF09";
      }
    }
    function closeAppearanceModal() {
      if (!panelEl) return;
      if (typeof panelEl.close === "function" && panelEl.open) {
        try {
          panelEl.close();
        } catch {
        }
      }
      panelEl.removeAttribute("open");
    }
    function buildAppearanceModal() {
      const dialog = own(el("dialog", void 0, "popup pfg-appearance-dialog"));
      dialog.id = PANEL_ID;
      dialog.setAttribute("aria-label", "\u9884\u8BBE\u5206\u7EC4\u5916\u89C2\u8BBE\u7F6E");
      dialog.innerHTML = `
      <div class="pfg-modal-head">
        <b>\u9884\u8BBE\u5206\u7EC4 \xB7 \u5916\u89C2\u8BBE\u7F6E</b>
        <button type="button" class="menu_button pfg-modal-close" data-pfg="closeModal" aria-label="\u5173\u95ED\u5916\u89C2\u8BBE\u7F6E" title="\u5173\u95ED">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </div>
      <div class="pfg-modal-body">
        <div class="pfg-settings">
          <div class="pfg-panel-status" data-pfg="status"></div>

          <div class="pfg-section">
            <div class="pfg-section-title">\u901A\u7528\u95F4\u8DDD\uFF08\u9ED8\u8BA4\u4E3B\u9898 / \u81EA\u5B9A\u4E49\u5916\u89C2\u5747\u751F\u6548\uFF09</div>
            <p class="pfg-hint">\u53EF\u5355\u72EC\u8C03\u6574\u6298\u53E0\u5206\u7EC4\u7684 margin-block-end\uFF0C\u9002\u914D\u4E0D\u540C UI \u4E3B\u9898\u4E0B\u7684 .inline-drawer-header \u4E0B\u95F4\u8DDD\u3002</p>
            <label class="checkbox_label">
              <input type="checkbox" data-pfg="useMarginEnd">
              <span>\u81EA\u5B9A\u4E49\u4E0B\u95F4\u8DDD\uFF08margin-block-end\uFF09</span>
            </label>
            <div class="pfg-field-row" data-pfg="marginEndRow">
              <input type="range" class="pfg-range" min="-12" max="32" step="1" data-pfg="marginEndRange">
              <input type="number" class="text_pole pfg-num-input" min="-12" max="32" step="1" data-pfg="marginEndNum">
              <span>px</span>
              <button type="button" class="menu_button pfg-mini-btn" data-pfg="marginEndReset" title="\u6062\u590D\u9ED8\u8BA4\u4E0B\u95F4\u8DDD\uFF080px\uFF09" aria-label="\u6062\u590D\u9ED8\u8BA4\u4E0B\u95F4\u8DDD\uFF080px\uFF09">${RESET_SVG}</button>
            </div>
          </div>

          <div class="pfg-section">
            <label class="checkbox_label">
              <input type="checkbox" data-pfg="enabled">
              <span>\u542F\u7528\u81EA\u5B9A\u4E49\u6298\u53E0\u5206\u7EC4\u5916\u89C2\uFF08\u5173\u95ED\u5219\u4F7F\u7528\u4E3B\u9898\u81EA\u5E26 .inline-drawer-header\uFF09</span>
            </label>
          </div>

          <div class="pfg-sub-group" data-pfg="customBody">
            <div class="pfg-section">
              <div class="pfg-section-title">\u5E95\u8272 / \u8FB9\u6846 / \u5706\u89D2 / \u9634\u5F71</div>
              <p class="pfg-hint">\u4EC5\u5728\u5F00\u542F\u81EA\u5B9A\u4E49\u5916\u89C2\u65F6\u542F\u7528\u300C\u5DE6\u6298\u53E0\u56FE\u6807 + \u539F\u751F\u4E09\u5217\u7F51\u683C\u5BF9\u9F50\uFF084fr / 80px / 40px\uFF09\u300D\u5E76\u7981\u7528\u524D\u540E\u4F2A\u5143\u7D20\uFF1B\u5173\u95ED\u65F6\u5B8C\u5168\u4FDD\u6301\u539F\u4E3B\u9898 .inline-drawer-header \u5E03\u5C40\u4E0E\u53F3\u4FA7\u56FE\u6807\u4E0D\u53D8\u3002</p>

              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useBg">
                <span>\u81EA\u5B9A\u4E49\u5E95\u8272</span>
              </label>
              <div class="pfg-sub-group" data-pfg="bgBody">
                <div class="pfg-field-row">
                  <input type="color" class="pfg-color-pick" data-pfg="bgPick" title="\u9009\u62E9\u5E95\u8272">
                  <input type="text" class="text_pole pfg-text-input" data-pfg="bgText" spellcheck="false" placeholder="var(--SmartThemeBlurTintColor)">
                  <button type="button" class="menu_button pfg-mini-btn" data-pfg="bgReset" title="\u6062\u590D\u9ED8\u8BA4\u5E95\u8272\u4E0E\u900F\u660E\u5EA6" aria-label="\u6062\u590D\u9ED8\u8BA4\u5E95\u8272\u4E0E\u900F\u660E\u5EA6">${RESET_SVG}</button>
                </div>
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">\u900F\u660E\u5EA6</span>
                  <input type="range" class="pfg-range" min="0" max="100" step="1" data-pfg="bgAlphaRange">
                  <input type="number" class="text_pole pfg-num-input" min="0" max="100" step="1" data-pfg="bgAlphaNum">
                  <span>%</span>
                </div>
              </div>

              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useBorder">
                <span>\u81EA\u5B9A\u4E49\u8FB9\u6846</span>
              </label>
              <div class="pfg-sub-group" data-pfg="borderBody">
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">\u7C97\u7EC6</span>
                  <input type="number" class="text_pole pfg-num-input" min="0" max="6" step="1" data-pfg="borderWidthNum">
                  <span>px\uFF080 \u53EF\u9690\u85CF\u8FB9\u6846\uFF09</span>
                </div>
                <div class="pfg-field-row">
                  <input type="color" class="pfg-color-pick" data-pfg="borderPick" title="\u9009\u62E9\u8FB9\u6846\u989C\u8272">
                  <input type="text" class="text_pole pfg-text-input" data-pfg="borderText" spellcheck="false" placeholder="var(--SmartThemeBorderColor)">
                  <button type="button" class="menu_button pfg-mini-btn" data-pfg="borderReset" title="\u6062\u590D\u9ED8\u8BA4\u8FB9\u6846\u8BBE\u7F6E" aria-label="\u6062\u590D\u9ED8\u8BA4\u8FB9\u6846\u8BBE\u7F6E">${RESET_SVG}</button>
                </div>
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">\u900F\u660E\u5EA6</span>
                  <input type="range" class="pfg-range" min="0" max="100" step="1" data-pfg="borderAlphaRange">
                  <input type="number" class="text_pole pfg-num-input" min="0" max="100" step="1" data-pfg="borderAlphaNum">
                  <span>%</span>
                </div>
              </div>

              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useRadius">
                <span>\u81EA\u5B9A\u4E49\u5706\u89D2</span>
              </label>
              <div class="pfg-field-row" data-pfg="radiusRow">
                <input type="range" class="pfg-range" min="0" max="40" step="1" data-pfg="radiusRange">
                <input type="number" class="text_pole pfg-num-input" min="0" max="40" step="1" data-pfg="radiusNum">
                <span>px</span>
              </div>

              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useShadow">
                <span>\u81EA\u5B9A\u4E49\u9634\u5F71\uFF08\u5173\u95ED\u5219\u4FDD\u7559\u4E3B\u9898\u539F\u6837\uFF09</span>
              </label>
              <div class="pfg-sub-group" data-pfg="shadowBody">
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">\u6269\u6563</span>
                  <input type="range" class="pfg-range" min="0" max="48" step="1" data-pfg="shadowRange">
                  <input type="number" class="text_pole pfg-num-input" min="0" max="48" step="1" data-pfg="shadowNum">
                  <span>px</span>
                </div>
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">\u989C\u8272</span>
                  <input type="color" class="pfg-color-pick" data-pfg="shadowPick" title="\u9009\u62E9\u9634\u5F71\u989C\u8272">
                  <input type="text" class="text_pole pfg-text-input" data-pfg="shadowText" spellcheck="false" placeholder="var(--SmartThemeShadowColor, rgba(0, 0, 0, 0.25))">
                  <button type="button" class="menu_button pfg-mini-btn" data-pfg="shadowReset" title="\u6062\u590D\u9ED8\u8BA4\u9634\u5F71\u8BBE\u7F6E" aria-label="\u6062\u590D\u9ED8\u8BA4\u9634\u5F71\u8BBE\u7F6E">${RESET_SVG}</button>
                </div>
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">\u900F\u660E\u5EA6</span>
                  <input type="range" class="pfg-range" min="0" max="100" step="1" data-pfg="shadowAlphaRange">
                  <input type="number" class="text_pole pfg-num-input" min="0" max="100" step="1" data-pfg="shadowAlphaNum">
                  <span>%</span>
                </div>
              </div>
            </div>

            <div class="pfg-section">
              <div class="pfg-section-title">\u6298\u53E0\u56FE\u6807</div>
              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useCustomIcon">
                <span>\u4F7F\u7528 Font Awesome \u53F3 / \u4E0B\u56FE\u6807\uFF08<i class="fa-solid fa-chevron-right" style="font-size:12px;"></i> \u6298\u53E0 / <i class="fa-solid fa-chevron-down" style="font-size:12px;"></i> \u5C55\u5F00\uFF0C\u4F4D\u4E8E\u6700\u5DE6\u4FA7\uFF0C\u5B57\u53F7 clamp(12px, 0.95em, 14px)\uFF09</span>
              </label>
            </div>
          </div>

          <div class="pfg-preview-wrap">
            <div class="pfg-preview-head">
              <span>\u5B9E\u65F6\u5916\u89C2\u9884\u89C8</span>
              <span data-pfg="previewStateHint"></span>
            </div>
            <div class="pfg-preview-stack">
              <div class="inline-drawer-header userSettingsInnerExpandable pfg-preview-toggle" data-pfg="previewToggle" role="button" tabindex="0">
                <span class="pfg-preview-title">\u793A\u4F8B\u5206\u7EC4 \xB7 \u6587\u98CE<small class="pfg-preview-badge">2\u5C42 \xB7 1\u5B50\u7EC4</small></span>
                <span class="pfg-preview-controls">
                  <span class="pfg-prev-pen fa-solid fa-pencil fa-xs" style="opacity:.65;"></span>
                  <span class="pfg-prev-tog fa-solid fa-toggle-on" style="opacity:.9;"></span>
                </span>
                <span class="pfg-preview-count">11/19</span>
                <span data-pfg="previewIcon"></span>
              </div>
              <div class="pfg-preview-next">
                <span>\u793A\u4F8B\u539F\u59CB\u6761\u76EE\uFF08\u7528\u4E8E\u5BF9\u7167\u5BF9\u9F50\u4E0E\u4E0B\u95F4\u8DDD\uFF09</span>
                <span class="pfg-preview-controls">
                  <span class="fa-solid fa-link-slash fa-xs" style="opacity:.65;"></span>
                  <span class="fa-solid fa-pencil fa-xs" style="opacity:.65;"></span>
                  <span class="fa-solid fa-toggle-on" style="opacity:.85;"></span>
                </span>
                <span class="pfg-preview-count">146</span>
              </div>
            </div>
          </div>

          <div class="pfg-footer">
            <button type="button" class="menu_button" data-pfg="resetAll" style="width:auto;padding:4px 12px;">\u6062\u590D\u9ED8\u8BA4\u5916\u89C2</button>
            <button type="button" class="menu_button" data-pfg="doneModal" style="width:auto;padding:4px 12px;">\u5B8C\u6210</button>
          </div>
        </div>
      </div>
    `;
      const q = (name) => dialog.querySelector(`[data-pfg="${name}"]`);
      panelRefs = {
        statusEl: q("status"),
        enableCb: q("enabled"),
        customBody: q("customBody"),
        bgCb: q("useBg"),
        bgBody: q("bgBody"),
        bgPick: q("bgPick"),
        bgText: q("bgText"),
        bgReset: q("bgReset"),
        bgAlphaRange: q("bgAlphaRange"),
        bgAlphaNum: q("bgAlphaNum"),
        borderCb: q("useBorder"),
        borderBody: q("borderBody"),
        borderWidthNum: q("borderWidthNum"),
        borderPick: q("borderPick"),
        borderText: q("borderText"),
        borderReset: q("borderReset"),
        borderAlphaRange: q("borderAlphaRange"),
        borderAlphaNum: q("borderAlphaNum"),
        radiusCb: q("useRadius"),
        radiusRow: q("radiusRow"),
        radiusRange: q("radiusRange"),
        radiusNum: q("radiusNum"),
        shadowCb: q("useShadow"),
        shadowBody: q("shadowBody"),
        shadowRange: q("shadowRange"),
        shadowNum: q("shadowNum"),
        shadowPick: q("shadowPick"),
        shadowText: q("shadowText"),
        shadowReset: q("shadowReset"),
        shadowAlphaRange: q("shadowAlphaRange"),
        shadowAlphaNum: q("shadowAlphaNum"),
        marginEndCb: q("useMarginEnd"),
        marginEndRow: q("marginEndRow"),
        marginEndRange: q("marginEndRange"),
        marginEndNum: q("marginEndNum"),
        marginEndReset: q("marginEndReset"),
        iconCb: q("useCustomIcon"),
        previewToggle: q("previewToggle"),
        previewIcon: q("previewIcon"),
        previewStateHint: q("previewStateHint"),
        resetAll: q("resetAll"),
        closeModal: q("closeModal"),
        doneModal: q("doneModal")
      };
      listen(panelRefs.closeModal, "click", closeAppearanceModal);
      listen(panelRefs.doneModal, "click", closeAppearanceModal);
      listen(dialog, "click", (e) => {
        if (e.target === dialog) closeAppearanceModal();
      });
      listen(dialog, "keydown", (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          closeAppearanceModal();
        }
      });
      const bindOpacity = (rangeEl, numEl, key) => {
        listen(rangeEl, "input", () => {
          appearance[key] = clampNumber(rangeEl.value, 0, 100, DEFAULT_APPEARANCE[key]);
          numEl.value = String(appearance[key]);
          saveAppearance(false);
        });
        listen(rangeEl, "change", () => saveAppearance(true));
        listen(numEl, "input", () => {
          const n = Number(numEl.value);
          if (Number.isFinite(n)) {
            appearance[key] = clampNumber(n, 0, 100, DEFAULT_APPEARANCE[key]);
            rangeEl.value = String(appearance[key]);
            applyAppearanceToDom();
            updatePanelPreview();
          }
        });
        listen(numEl, "change", () => {
          appearance[key] = clampNumber(numEl.value, 0, 100, DEFAULT_APPEARANCE[key]);
          saveAppearance(true);
        });
      };
      const bindColorField = (pickEl, textEl, resetEl, colorKey, alphaKey) => {
        listen(textEl, "input", () => {
          const candidate = sanitizeCssValue(textEl.value, "");
          if (candidate) {
            appearance[colorKey] = candidate;
            const parsed = extractExplicitOpacity(candidate);
            if (parsed !== null) appearance[alphaKey] = parsed;
            applyAppearanceToDom();
            updatePanelPreview();
          }
        });
        listen(textEl, "change", () => {
          appearance[colorKey] = sanitizeCssValue(textEl.value, DEFAULT_APPEARANCE[colorKey]);
          const parsed = extractExplicitOpacity(appearance[colorKey]);
          if (parsed !== null) appearance[alphaKey] = parsed;
          saveAppearance(true);
        });
        listen(pickEl, "input", () => {
          appearance[colorKey] = pickEl.value;
          textEl.value = appearance[colorKey];
          saveAppearance(false);
        });
        listen(pickEl, "change", () => saveAppearance(true));
        listen(resetEl, "click", () => {
          appearance[colorKey] = DEFAULT_APPEARANCE[colorKey];
          appearance[alphaKey] = DEFAULT_APPEARANCE[alphaKey];
          if (colorKey === "border") appearance.borderWidth = DEFAULT_APPEARANCE.borderWidth;
          if (colorKey === "shadowColor") appearance.shadowSize = DEFAULT_APPEARANCE.shadowSize;
          textEl.value = appearance[colorKey];
          saveAppearance(true);
        });
      };
      listen(panelRefs.enableCb, "change", () => {
        appearance.enabled = panelRefs.enableCb.checked;
        saveAppearance(true);
      });
      listen(panelRefs.bgCb, "change", () => {
        appearance.useBg = panelRefs.bgCb.checked;
        saveAppearance(true);
      });
      bindColorField(panelRefs.bgPick, panelRefs.bgText, panelRefs.bgReset, "bg", "bgOpacity");
      bindOpacity(panelRefs.bgAlphaRange, panelRefs.bgAlphaNum, "bgOpacity");
      listen(panelRefs.borderCb, "change", () => {
        appearance.useBorder = panelRefs.borderCb.checked;
        saveAppearance(true);
      });
      listen(panelRefs.borderWidthNum, "input", () => {
        const n = Number(panelRefs.borderWidthNum.value);
        if (Number.isFinite(n)) {
          appearance.borderWidth = clampNumber(n, 0, 6, DEFAULT_APPEARANCE.borderWidth);
          applyAppearanceToDom();
          updatePanelPreview();
        }
      });
      listen(panelRefs.borderWidthNum, "change", () => {
        appearance.borderWidth = clampNumber(panelRefs.borderWidthNum.value, 0, 6, DEFAULT_APPEARANCE.borderWidth);
        saveAppearance(true);
      });
      bindColorField(panelRefs.borderPick, panelRefs.borderText, panelRefs.borderReset, "border", "borderOpacity");
      bindOpacity(panelRefs.borderAlphaRange, panelRefs.borderAlphaNum, "borderOpacity");
      listen(panelRefs.radiusCb, "change", () => {
        appearance.useRadius = panelRefs.radiusCb.checked;
        saveAppearance(true);
      });
      listen(panelRefs.radiusRange, "input", () => {
        appearance.radius = clampNumber(panelRefs.radiusRange.value, 0, 40, DEFAULT_APPEARANCE.radius);
        panelRefs.radiusNum.value = String(appearance.radius);
        saveAppearance(false);
      });
      listen(panelRefs.radiusRange, "change", () => saveAppearance(true));
      listen(panelRefs.radiusNum, "input", () => {
        const n = Number(panelRefs.radiusNum.value);
        if (Number.isFinite(n)) {
          appearance.radius = clampNumber(n, 0, 40, DEFAULT_APPEARANCE.radius);
          panelRefs.radiusRange.value = String(appearance.radius);
          applyAppearanceToDom();
          updatePanelPreview();
        }
      });
      listen(panelRefs.radiusNum, "change", () => {
        appearance.radius = clampNumber(panelRefs.radiusNum.value, 0, 40, DEFAULT_APPEARANCE.radius);
        saveAppearance(true);
      });
      listen(panelRefs.shadowCb, "change", () => {
        appearance.useShadow = panelRefs.shadowCb.checked;
        saveAppearance(true);
      });
      listen(panelRefs.shadowRange, "input", () => {
        appearance.shadowSize = clampNumber(panelRefs.shadowRange.value, 0, 48, DEFAULT_APPEARANCE.shadowSize);
        panelRefs.shadowNum.value = String(appearance.shadowSize);
        saveAppearance(false);
      });
      listen(panelRefs.shadowRange, "change", () => saveAppearance(true));
      listen(panelRefs.shadowNum, "input", () => {
        const n = Number(panelRefs.shadowNum.value);
        if (Number.isFinite(n)) {
          appearance.shadowSize = clampNumber(n, 0, 48, DEFAULT_APPEARANCE.shadowSize);
          panelRefs.shadowRange.value = String(appearance.shadowSize);
          applyAppearanceToDom();
          updatePanelPreview();
        }
      });
      listen(panelRefs.shadowNum, "change", () => {
        appearance.shadowSize = clampNumber(panelRefs.shadowNum.value, 0, 48, DEFAULT_APPEARANCE.shadowSize);
        saveAppearance(true);
      });
      bindColorField(panelRefs.shadowPick, panelRefs.shadowText, panelRefs.shadowReset, "shadowColor", "shadowOpacity");
      bindOpacity(panelRefs.shadowAlphaRange, panelRefs.shadowAlphaNum, "shadowOpacity");
      listen(panelRefs.marginEndCb, "change", () => {
        appearance.useMarginEnd = panelRefs.marginEndCb.checked;
        saveAppearance(true);
      });
      listen(panelRefs.marginEndRange, "input", () => {
        appearance.marginBlockEnd = clampNumber(panelRefs.marginEndRange.value, -12, 32, DEFAULT_APPEARANCE.marginBlockEnd);
        panelRefs.marginEndNum.value = String(appearance.marginBlockEnd);
        saveAppearance(false);
      });
      listen(panelRefs.marginEndRange, "change", () => saveAppearance(true));
      listen(panelRefs.marginEndNum, "input", () => {
        const n = Number(panelRefs.marginEndNum.value);
        if (Number.isFinite(n)) {
          appearance.marginBlockEnd = clampNumber(n, -12, 32, DEFAULT_APPEARANCE.marginBlockEnd);
          panelRefs.marginEndRange.value = String(appearance.marginBlockEnd);
          applyAppearanceToDom();
          updatePanelPreview();
        }
      });
      listen(panelRefs.marginEndNum, "change", () => {
        appearance.marginBlockEnd = clampNumber(panelRefs.marginEndNum.value, -12, 32, DEFAULT_APPEARANCE.marginBlockEnd);
        saveAppearance(true);
      });
      listen(panelRefs.marginEndReset, "click", () => {
        appearance.marginBlockEnd = DEFAULT_APPEARANCE.marginBlockEnd;
        saveAppearance(true);
      });
      listen(panelRefs.iconCb, "change", () => {
        appearance.useCustomIcon = panelRefs.iconCb.checked;
        saveAppearance(true);
      });
      listen(panelRefs.previewToggle, "click", () => {
        previewOpen = !previewOpen;
        updatePanelPreview();
      });
      listen(panelRefs.previewToggle, "keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          previewOpen = !previewOpen;
          updatePanelPreview();
        }
      });
      listen(panelRefs.resetAll, "click", () => {
        appearance = { ...DEFAULT_APPEARANCE };
        saveAppearance(true);
      });
      updatePanelPreview();
      return dialog;
    }
    function syncAppearanceFromST() {
      if (dead) return;
      const stData = getContext()?.extensionSettings?.[ST_SETTINGS_KEY];
      if (stData && typeof stData === "object") {
        appearance = normalizeAppearance({ ...appearance, ...stData });
        preferences.appearance = { ...appearance };
        try {
          host.localStorage?.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
        } catch {
        }
        applyAppearanceToDom();
        updatePanelPreview();
      }
    }
    function openAppearanceSettings() {
      if (dead) return;
      const stale = doc.getElementById(PANEL_ID);
      if (stale && stale !== panelEl) stale.remove();
      if (!panelEl) panelEl = buildAppearanceModal();
      if (!panelEl.isConnected && doc.body) doc.body.append(panelEl);
      updatePanelPreview();
      if (typeof panelEl.showModal === "function") {
        if (!panelEl.open) {
          try {
            panelEl.showModal();
          } catch {
            panelEl.setAttribute("open", "");
          }
        }
      } else {
        panelEl.setAttribute("open", "");
      }
    }
    const STD_PROMPT_IDS = /* @__PURE__ */ new Set([
      "main",
      "nsfw",
      "jailbreak",
      "enhanceDefinitions",
      "personaDescription",
      "charDescription",
      "charPersonality",
      "scenario",
      "worldInfoBefore",
      "worldInfoAfter",
      "dialogueExamples",
      "chatHistory"
    ]);
    function parseGroupContainer(container, sourceLabel) {
      if (!container || typeof container !== "object") return null;
      const rawGroups = container.groups;
      if (!Array.isArray(rawGroups) || !rawGroups.length) return null;
      const groupNames = /* @__PURE__ */ new Map();
      for (let i = 0; i < rawGroups.length; i++) {
        const g = rawGroups[i];
        if (!g || typeof g !== "object") continue;
        const gid = g.id ?? g.groupId ?? g.key;
        const gname = typeof g.name === "string" ? g.name.trim() : typeof g.title === "string" ? g.title.trim() : "";
        if (gid !== void 0 && gid !== null && String(gid) !== "__ungrouped" && gname) {
          groupNames.set(String(gid), gname);
        }
      }
      if (!groupNames.size) return null;
      const promptToGroup = /* @__PURE__ */ new Map();
      const rawPrompts = container.prompts;
      if (rawPrompts && typeof rawPrompts === "object" && !Array.isArray(rawPrompts)) {
        const entries = Object.entries(rawPrompts);
        for (let i = 0; i < entries.length; i++) {
          const pid = entries[i][0], val = entries[i][1];
          const gid = typeof val === "string" ? val : val && typeof val === "object" ? val.groupId ?? val.group ?? val.id : null;
          if (gid !== void 0 && gid !== null && groupNames.has(String(gid))) {
            promptToGroup.set(String(pid), String(gid));
          }
        }
      } else {
        for (let i = 0; i < rawGroups.length; i++) {
          const g = rawGroups[i];
          const gid = g?.id ?? g?.groupId ?? g?.key;
          const members = g?.prompts || g?.identifiers || g?.items || g?.members;
          if (gid !== void 0 && gid !== null && groupNames.has(String(gid)) && Array.isArray(members)) {
            for (let j = 0; j < members.length; j++) {
              const m = members[j];
              const pid = typeof m === "string" ? m : m?.identifier;
              if (pid) promptToGroup.set(String(pid), String(gid));
            }
          }
        }
      }
      if (!promptToGroup.size) return null;
      return { sourceName: sourceLabel, groupNames, promptToGroup };
    }
    function extractFromExtensions(ext) {
      if (!ext || typeof ext !== "object") return null;
      if (ext.baibaiToolkit?.presetPromptGroups) {
        const parsed = parseGroupContainer(ext.baibaiToolkit.presetPromptGroups, "\u9884\u8BBE\u5185\u7F6E\u5206\u7EC4\uFF08\u767D\u767D\u5DE5\u5177\u7BB1\uFF09");
        if (parsed) return parsed;
      }
      if (ext.presetPromptGroups) {
        const parsed = parseGroupContainer(ext.presetPromptGroups, "\u9884\u8BBE\u5185\u7F6E\u5206\u7EC4");
        if (parsed) return parsed;
      }
      for (const [extKey, extVal] of Object.entries(ext)) {
        if (!extVal || typeof extVal !== "object" || extKey === "baibaiToolkit") continue;
        for (const subKey of ["presetPromptGroups", "promptGroups", "promptManagerGroups"]) {
          if (extVal[subKey]) {
            const parsed = parseGroupContainer(extVal[subKey], `\u9884\u8BBE\u5185\u7F6E\u5206\u7EC4\uFF08${extKey}\uFF09`);
            if (parsed) return parsed;
          }
        }
      }
      return null;
    }
    function validatePresetMeta(meta, data, strict) {
      if (!meta) return false;
      let totalMatched = 0, customMatched = 0;
      const matchedGroups = /* @__PURE__ */ new Set();
      for (let i = 0; i < data.length; i++) {
        const id = data[i].id;
        const gid = meta.promptToGroup.get(id);
        if (gid && meta.groupNames.has(gid)) {
          totalMatched++;
          matchedGroups.add(gid);
          if (!STD_PROMPT_IDS.has(id)) customMatched++;
        }
      }
      if (!matchedGroups.size || totalMatched < 2) return false;
      if (strict) return customMatched >= 2 || totalMatched >= Math.max(3, Math.ceil(data.length * 0.35));
      return true;
    }
    function readPresetGroupMeta(pm, settings, presetName, data) {
      const rawCandidates = [];
      if (pm && presetName) {
        try {
          const p1 = pm.getCompletionPresetByName?.(presetName);
          if (p1 && typeof p1 === "object") rawCandidates.push(p1);
        } catch {
        }
        try {
          const p2 = pm.getPresetSettings?.(presetName);
          if (p2 && typeof p2 === "object" && !rawCandidates.includes(p2)) rawCandidates.push(p2);
        } catch {
        }
        try {
          const listInfo = pm.getPresetList?.();
          if (listInfo && listInfo.presets) {
            const names = listInfo.preset_names;
            let idx;
            if (Array.isArray(names)) idx = names.indexOf(presetName);
            else if (names && typeof names === "object") idx = names[presetName];
            if (idx !== void 0 && idx !== -1 && idx !== null) {
              const p3 = listInfo.presets[idx];
              if (p3 && typeof p3 === "object" && !rawCandidates.includes(p3)) rawCandidates.push(p3);
            }
          }
        } catch {
        }
      }
      for (let i = 0; i < rawCandidates.length; i++) {
        const meta = extractFromExtensions(rawCandidates[i].extensions);
        if (validatePresetMeta(meta, data, false)) return meta;
      }
      if (settings?.extensions) {
        const meta = extractFromExtensions(settings.extensions);
        if (validatePresetMeta(meta, data, rawCandidates.length > 0)) return meta;
      }
      return null;
    }
    function buildMetaSignature(data, meta) {
      if (!meta) return "";
      const parts = [meta.sourceName];
      for (let i = 0; i < data.length; i++) {
        const gid = meta.promptToGroup.get(data[i].id) || "";
        parts.push(gid ? `${gid}:${meta.groupNames.get(gid) || ""}` : "");
      }
      return parts.join("|");
    }
    function readRows(target) {
      context = getContext();
      const settings = context?.chatCompletionSettings;
      if (!settings || !Array.isArray(settings.prompts)) throw Error("\u7B49\u5F85\u5F53\u524D\u9884\u8BBE\u6570\u636E");
      const children = target.children;
      const native = [], ids = [], idSet = /* @__PURE__ */ new Set();
      for (let i = 0; i < children.length; i++) {
        const n = children[i];
        if (n.tagName === "LI" && n.hasAttribute("data-pm-identifier")) {
          const id = n.dataset.pmIdentifier;
          if (idSet.has(id)) throw Error("\u68C0\u6D4B\u5230\u91CD\u590D\u6761\u76EE\u6807\u8BC6\uFF0C\u5DF2\u4FDD\u7559\u539F\u59CB\u5217\u8868");
          idSet.add(id);
          ids.push(id);
          native.push(n);
        }
      }
      if (!native.length) throw Error("\u7B49\u5F85\u63D0\u793A\u8BCD\u5217\u8868\u7ED8\u5236\u5B8C\u6210");
      const profile = findActiveProfile(settings, ids);
      if (!profile) throw Error("\u5217\u8868\u4E0E\u9884\u8BBE\u6392\u5217\u4E0D\u4E00\u81F4\uFF0C\u5DF2\u4FDD\u7559\u539F\u59CB\u5217\u8868");
      const defs = /* @__PURE__ */ new Map();
      for (let i = 0; i < settings.prompts.length; i++) {
        const p = settings.prompts[i];
        defs.set(p.identifier, p);
      }
      const data = new Array(profile.order.length);
      for (let i = 0; i < profile.order.length; i++) {
        const o = profile.order[i], p = defs.get(o.identifier);
        if (!p) throw Error("\u6761\u76EE\u5B9A\u4E49\u7F3A\u5931");
        data[i] = {
          id: o.identifier,
          name: String(p.name || "\u672A\u547D\u540D"),
          content: String(p.content || ""),
          enabled: !!o.enabled,
          marker: !!p.marker
        };
      }
      const pm = context.getPresetManager?.("openai");
      const name = pm?.getSelectedPresetName?.() || "\u5F53\u524D\u9884\u8BBE";
      const presetMeta = readPresetGroupMeta(pm, settings, name, data);
      const metaSig = buildMetaSignature(data, presetMeta);
      return { native, data, key: JSON.stringify([name, String(profile.character_id)]), presetMeta, metaSig };
    }
    function sameStructure(a, b) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        const x = a[i], y = b[i];
        if (x.id !== y.id || x.marker !== y.marker || x.name !== y.name || x.content !== y.content) return false;
      }
      return true;
    }
    function sameNodeList(a, b) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
      return true;
    }
    function currentListIsIntact(target, native) {
      if (target !== list || !nodes.length || headings.size !== (mode ? groups.length : 0)) return false;
      const current = native || Array.from(target.children).filter((node) => node.matches("li[data-pm-identifier]"));
      if (!sameNodeList(nodes, current)) return false;
      for (const ref of headings.values()) {
        if (!ref.el.isConnected || ref.el.parentElement !== target) return false;
      }
      return true;
    }
    function bindListListeners(target) {
      listLife?.abort();
      listLife = new host.AbortController();
      const sig = listLife.signal;
      let lastLockStamp = -1;
      const blockDrag = (e) => {
        if (!mode) return;
        if (e.target?.closest?.(".pfg-rename-input, .pfg-rename-confirm, .pfg-rename-cancel")) return;
        const ts = e.timeStamp;
        if (ts !== lastLockStamp && Math.abs(ts - lastLockStamp) > 50) {
          lastLockStamp = ts;
          lockSort();
        }
        e.stopPropagation();
      };
      for (const event of ["mousedown", "touchstart", "pointerdown"]) {
        listen(target, event, blockDrag, { capture: true, passive: true, signal: sig });
      }
      listen(target, "change", (event) => {
        const t = event.target;
        if (t?.matches?.('input[type="checkbox"]') && t.closest?.("li[data-pm-identifier]")) {
          scheduleCountRefresh(30);
        }
      }, { signal: sig });
      listen(target, "click", (event) => {
        if (!mode) return;
        if (event.target?.closest?.(".pfg-rename-input")) {
          event.stopPropagation();
          return;
        }
        const confirmEl = event.target?.closest?.(".pfg-rename-confirm");
        if (confirmEl && target.contains(confirmEl)) {
          event.preventDefault();
          event.stopPropagation();
          cancelActiveRename(true);
          return;
        }
        const cancelEl = event.target?.closest?.(".pfg-rename-cancel");
        if (cancelEl && target.contains(cancelEl)) {
          event.preventDefault();
          event.stopPropagation();
          cancelActiveRename(false);
          return;
        }
        const toggleEl = event.target?.closest?.(".pfg-group-toggle");
        if (toggleEl && target.contains(toggleEl)) {
          const key2 = toggleEl.dataset.pfgKey;
          if (key2) {
            event.preventDefault();
            event.stopPropagation();
            toggleGroupEnabled(key2, !!event.shiftKey);
          }
          return;
        }
        const renameEl = event.target?.closest?.(".pfg-rename");
        if (renameEl && target.contains(renameEl)) {
          const key2 = renameEl.dataset.pfgKey;
          if (key2) {
            event.preventDefault();
            event.stopPropagation();
            startRename(key2);
          }
          return;
        }
        const btn = event.target?.closest?.(".pfg-toggle");
        if (!btn || !target.contains(btn)) return;
        const key = btn.dataset.pfgKey;
        if (!key) return;
        if (activeRename?.key === key) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        prefs().open[key] = !prefs().open[key];
        scheduleSave();
        applyVisibility();
      }, { capture: true, signal: sig });
      listen(target, "keydown", (event) => {
        if (!mode) return;
        if (event.target?.closest?.(".pfg-rename-input")) return;
        if (event.key !== "Enter" && event.key !== " ") return;
        const confirmEl = event.target?.closest?.(".pfg-rename-confirm");
        if (confirmEl && target.contains(confirmEl)) {
          event.preventDefault();
          event.stopPropagation();
          cancelActiveRename(true);
          return;
        }
        const cancelEl = event.target?.closest?.(".pfg-rename-cancel");
        if (cancelEl && target.contains(cancelEl)) {
          event.preventDefault();
          event.stopPropagation();
          cancelActiveRename(false);
          return;
        }
        const toggleEl = event.target?.closest?.(".pfg-group-toggle");
        if (toggleEl && target.contains(toggleEl)) {
          const key = toggleEl.dataset.pfgKey;
          if (key) {
            event.preventDefault();
            event.stopPropagation();
            toggleGroupEnabled(key, !!event.shiftKey);
          }
          return;
        }
        const renameEl = event.target?.closest?.(".pfg-rename");
        if (renameEl && target.contains(renameEl)) {
          const key = renameEl.dataset.pfgKey;
          if (key) {
            event.preventDefault();
            event.stopPropagation();
            startRename(key);
          }
          return;
        }
        const btn = event.target?.closest?.(".pfg-toggle");
        if (!btn || !target.contains(btn)) return;
        event.preventDefault();
        event.stopPropagation();
        btn.click();
      }, { signal: sig });
    }
    function refresh() {
      timer = null;
      if (dead) return;
      const rescan = forceRescan;
      forceRescan = false;
      bindPresetEvents();
      let needTransientRetry = false;
      pauseObserve(() => {
        const target = doc.getElementById("completion_prompt_manager_list");
        if (!target) {
          host.clearTimeout(countTimer);
          countTimer = null;
          clearDecoration();
          listLife?.abort();
          removeToolbar();
          list = null;
          rows = [];
          nodes = [];
          groups = [];
          transientRetries = 0;
          return;
        }
        const changed = target !== list;
        let snapshot;
        try {
          snapshot = readRows(target);
        } catch (error) {
          lastError = error.message;
          if (!currentListIsIntact(target)) {
            clearDecoration(target);
            if (changed) {
              removeToolbar();
              list = target;
              bindListListeners(list);
            }
            nodes = Array.from(target.children).filter((node) => node.matches("li[data-pm-identifier]"));
            rows = [];
            groups = [];
          }
          buildToolbar();
          updateToolbar();
          clearCounts();
          setStatus("\u9884\u8BBE\u5217\u8868\u6B63\u5728\u66F4\u65B0\uFF0C\u81EA\u52A8\u91CD\u65B0\u8BC6\u522B\u4E2D\u2026\u2026");
          if (transientRetries < MAX_REFRESH_RETRIES) {
            transientRetries++;
            needTransientRetry = true;
          } else {
            setStatus("\u6682\u65F6\u65E0\u6CD5\u786E\u8BA4\u5B8C\u6574\u9884\u8BBE\u5217\u8868\uFF1B\u539F\u751F\u6761\u76EE\u5DF2\u4FDD\u6301\u53EF\u89C1\u3002\u53EF\u70B9\u51FB\u300C\u91CD\u8BC6\u300D\u91CD\u8BD5\u3002");
          }
          return;
        }
        transientRetries = 0;
        const presetPrefs = preferences.presets[snapshot.key];
        const nextMode = presetPrefs?.mode !== false;
        const nextHasMeta = !!snapshot.presetMeta;
        const nextSourcePref = presetPrefs?.source === "auto" ? "auto" : "preset";
        const nextUseMeta = nextHasMeta && nextSourcePref === "preset";
        const structureUnchanged = !rescan && !lastError && snapshot.key === currentKey && sameStructure(rows, snapshot.data) && snapshot.metaSig === lastMetaSig && nextSourcePref === lastSourcePref;
        if (structureUnchanged && !changed && nextMode === mode && currentListIsIntact(target, snapshot.native) && toolbar?.isConnected) {
          rows = snapshot.data;
          updateHeadingCounts();
          if (mode) lockSort();
          return;
        }
        const repair = mode && nextMode && structureUnchanged && !changed && toolbar?.isConnected && headings.size === groups.length;
        if (repair) {
          const live = new Set(snapshot.native);
          const owned = /* @__PURE__ */ new Set();
          for (const ref of headings.values()) owned.add(ref.el);
          for (const node of nodes) {
            if (!live.has(node)) {
              node.classList.remove("pfg-hidden", "pfg-member");
              node.style.removeProperty("--pfg-nesting");
            }
          }
          for (const node of target.querySelectorAll(`li.pfg-heading[${OWN}]`)) {
            if (!owned.has(node)) node.remove();
          }
        } else {
          clearDecoration(target);
          if (changed) {
            removeToolbar();
            list = target;
            bindListListeners(list);
          }
        }
        if (snapshot.key !== currentKey) {
          currentKey = snapshot.key;
          query = "";
        }
        nodes = snapshot.native;
        rows = snapshot.data;
        mode = prefs().mode !== false;
        hasPresetMeta = nextHasMeta;
        usingPresetMeta = nextUseMeta;
        presetMetaSource = snapshot.presetMeta?.sourceName || "";
        lastMetaSig = snapshot.metaSig;
        lastSourcePref = nextSourcePref;
        if (!structureUnchanged) {
          const cached = analysisCache.get(snapshot.key);
          const cacheHit = !rescan && cached && sameStructure(rows, cached.data) && cached.metaSig === snapshot.metaSig && cached.sourcePref === nextSourcePref;
          if (cacheHit) {
            groups = cached.groups;
          } else {
            groups = (usingPresetMeta ? core.analyzeWithPresetGroups(rows, snapshot.presetMeta) : core.analyze(rows)).groups;
          }
          analysisCache.delete(snapshot.key);
          analysisCache.set(snapshot.key, { data: rows, metaSig: snapshot.metaSig, sourcePref: nextSourcePref, groups });
          if (analysisCache.size > 2) analysisCache.delete(analysisCache.keys().next().value);
          rebuildGroupIndex();
        }
        lastError = "";
        try {
          buildToolbar();
          searchInput.value = query;
          mountHeadings(repair);
          updateToolbar();
          applyVisibility();
        } catch (error) {
          clearDecoration(target);
          nodes = Array.from(target.children).filter((node) => node.matches("li[data-pm-identifier]"));
          rows = [];
          groups = [];
          lastError = error?.message || String(error);
          buildToolbar();
          updateToolbar();
          clearCounts();
          setStatus("\u5206\u7EC4\u754C\u9762\u91CD\u5EFA\u5931\u8D25\uFF0C\u5DF2\u6062\u590D\u539F\u751F\u6761\u76EE\u663E\u793A\uFF1B\u6B63\u5728\u91CD\u8BD5\u3002");
          if (transientRetries < MAX_REFRESH_RETRIES) {
            transientRetries++;
            needTransientRetry = true;
          }
        }
      });
      if (needTransientRetry) schedule(Math.min(80 + transientRetries * 40, 400), false, false);
    }
    function schedule(delay = 80, force = false, resetRetries = true) {
      if (dead) return;
      if (resetRetries) transientRetries = 0;
      if (force) forceRescan = true;
      host.clearTimeout(countTimer);
      countTimer = null;
      host.clearTimeout(timer);
      timer = host.setTimeout(refresh, delay);
    }
    function refreshCounts() {
      countTimer = null;
      if (dead || !list || timer !== null) return;
      let snapshot;
      try {
        snapshot = readRows(list);
      } catch {
        clearCounts();
        return;
      }
      if (snapshot.key !== currentKey || !sameStructure(snapshot.data, rows) || !currentListIsIntact(list, snapshot.native)) {
        clearCounts();
        schedule(80);
        return;
      }
      rows = snapshot.data;
      updateHeadingCounts();
    }
    function scheduleCountRefresh(delay = 50) {
      if (dead || timer !== null) return;
      host.clearTimeout(countTimer);
      countTimer = host.setTimeout(refreshCounts, delay);
    }
    function hasNonOwned(listNodes) {
      for (let i = 0; i < listNodes.length; i++) {
        const n = listNodes[i];
        if (n.nodeType !== 1 || !n.hasAttribute(OWN)) return true;
      }
      return false;
    }
    observer = new host.MutationObserver((records) => {
      if (observingBody) {
        if (doc.getElementById("completion_prompt_manager_list")) schedule();
        return;
      }
      if (!observedRoot?.isConnected) {
        attachObserver();
        schedule();
        return;
      }
      for (let i = 0; i < records.length; i++) {
        const r = records[i], t = r.target;
        if (t.nodeType === 1 && t.closest?.(`[${OWN}]`)) continue;
        if (t === list || list?.contains(t)) {
          for (let ri = 0; ri < r.removedNodes.length; ri++) {
            const rn = r.removedNodes[ri];
            if (rn.nodeType === 1 && rn.matches?.(`li.pfg-heading[${OWN}]`)) {
              schedule();
              return;
            }
          }
        }
        if (hasNonOwned(r.addedNodes) || hasNonOwned(r.removedNodes)) {
          schedule();
          return;
        }
      }
    });
    attachObserver();
    bindPresetEvents();
    function destroy() {
      if (dead) return;
      cancelActiveRename(true);
      if (saveTimer !== null) flushSave();
      dead = true;
      host.clearTimeout(timer);
      host.clearTimeout(countTimer);
      if (visRaf) {
        if (typeof host.cancelAnimationFrame === "function") host.cancelAnimationFrame(visRaf);
        else host.clearTimeout(visRaf);
        visRaf = 0;
      }
      observer?.disconnect();
      closeAppearanceModal();
      panelEl?.remove();
      panelEl = null;
      panelRefs = null;
      clearDecoration();
      removeToolbar();
      style.remove();
      for (const prop of ["--pfg-bg", "--pfg-border-w", "--pfg-border", "--pfg-radius", "--pfg-shadow", "--pfg-margin-block-end"]) {
        doc.documentElement.style.removeProperty(prop);
      }
      listLife?.abort();
      for (const stop of unsub) {
        try {
          stop();
        } catch {
        }
      }
      signal?.removeEventListener("abort", destroy);
      if (host[KEY]?.destroy === destroy) delete host[KEY];
      rows = [];
      nodes = [];
      groups = [];
      headings.clear();
      analysisCache.clear();
    }
    host[KEY] = {
      destroy,
      refresh: () => schedule(0, true),
      openAppearanceSettings,
      inspect: () => ({
        version: "0.5.15",
        mode,
        presetKey: currentKey,
        hasPresetMeta,
        usingPresetMeta,
        presetMetaSource,
        appearance: { ...appearance },
        rowCount: rows.length,
        groups: groups.map((g) => ({ ...g, displayTitle: getDisplayTitle(g) })),
        customNames: { ...prefs().names || {} },
        error: lastError,
        watchRoot: observedRoot?.id || (observingBody ? "body" : "none")
      })
    };
    signal?.addEventListener("abort", destroy, { once: true });
    syncAppearanceFromST();
    schedule(0);
    return destroy;
  }

  // runtime/features/preset-grouping/entry.js
  var definition = Object.freeze({
    id: "preset.grouping",
    name: "\u9884\u8BBE\u5206\u7EC4",
    version: "1.0.10",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: false,
    permissions: ["service:quick-ui"],
    init(context) {
      const quickUI = context.services.get("quick-ui");
      const host = quickUI.node("div").ownerDocument.defaultView;
      if (!host?.document?.body || context.signal.aborted) throw new Error("\u9884\u8BBE\u5206\u7EC4\u5BBF\u4E3B\u5C1A\u672A\u5C31\u7EEA\u3002");
      return startPresetGrouping(host, context.signal);
    }
  });
  return __toCommonJS(entry_exports);
})();
