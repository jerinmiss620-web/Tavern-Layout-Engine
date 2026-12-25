/* 提示词自动分组折叠 v0.5.22 (TLE integrated) */
/* Read-only structural recognizer with bounded name/content family rules. No IDs or positions are hardcoded. */
export const promptFoldCore = (function () {
  'use strict';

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
  const RE_FIRST_HEADING = /^[\[［〔]([^\]］〕]+)[\]］〕]$/u;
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

  const SEGMENTER = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

  const normalized = s => String(s || '').normalize('NFKC').replace(RE_NORM_WORDS, '').replace(RE_NON_ALNUM, '').toLowerCase();

  function title(s) {
    return String(s || '').trim()
      .replace(RE_TITLE_1, '')
      .replace(RE_TITLE_2, '')
      .replace(RE_TITLE_3, '')
      .replace(RE_TITLE_4, '')
      .replace(RE_TITLE_5, '')
      .replace(RE_TITLE_6, '')
      .replace(RE_TITLE_ARROWS, '')
      .replace(RE_TITLE_7, '')
      .trim() || '分组';
  }

  function isWs(s, idx) {
    const c = s.charCodeAt(idx);
    return c <= 32 ? (c === 32 || (c >= 9 && c <= 13)) : (c >= 160 && RE_WS_CHAR.test(s[idx]));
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
      if (isWs(inner, i)) { sp = i; break; }
    }
    let key = inner, titleAttr = '';
    if (sp !== -1) {
      if (close) return null;
      key = inner.slice(0, sp);
      const attrs = inner.slice(sp);
      if (RE_BAD_TAG.test(key) || !RE_TAG_ATTRS.test(attrs)) return null;
      const tm = RE_TITLE_ATTR.exec(attrs);
      if (tm) titleAttr = (tm[1] || tm[2] || '').trim();
    } else {
      if (RE_BAD_TAG.test(key)) return null;
    }
    if (!key || RE_IGNORED.test(key)) return null;
    return { key, close, titleAttr };
  }

  function extractTagFamilyFromSlice(slice) {
    if (!slice || slice.charCodeAt(0) !== 60) return '';
    const m = RE_OUTER_TAG.exec(slice);
    if (!m) return '';
    const raw = m[1].trim(), attrs = m[2];
    if (attrs !== undefined) {
      const tAttrs = attrs.trimEnd();
      if (tAttrs.endsWith('/') || !RE_TAG_ATTRS.test(' ' + attrs)) return '';
    }
    if (RE_IGNORED.test(raw) || RE_OUTER_STOP.test(raw)) return '';
    const colonIdx = raw.search(RE_COLON);
    if (colonIdx > 0) {
      const ns = raw.slice(0, colonIdx).trim();
      if (ns.length >= 2 && !RE_IGNORED.test(ns) && !RE_OUTER_STOP.test(ns)) return ns;
    }
    const dashIdx = raw.indexOf('-');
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
      trimmedNames[i] = String(rows[i].name || '').trim();
      contents[i] = String(rows[i].content || '');
    }

    const normAt = i => (normCache[i] !== undefined ? normCache[i] : (normCache[i] = normalized(trimmedNames[i])));
    const plainAt = i => {
      if (plainCache[i] !== undefined) return plainCache[i];
      return (plainCache[i] = String(rows[i].name || '').normalize('NFKC').replace(RE_PLAIN_LEAD, '').replace(RE_PLAIN_OPT, '').trim());
    };
    const firstHeadingAt = i => {
      if (firstHeadCache[i] !== undefined) return firstHeadCache[i];
      const content = contents[i], len = content.length;
      let res = '', pos = 0, count = 0;
      while (count < 7 && pos <= len) {
        const nl = content.indexOf('\n', pos);
        const end = nl === -1 ? len : (nl > pos && content.charCodeAt(nl - 1) === 13 ? nl - 1 : nl);
        const line = content.slice(pos, end).trim();
        if (line.length >= 3) {
          const m = RE_FIRST_HEADING.exec(line);
          if (m) { res = m[1].split(RE_COLON)[0].trim(); break; }
        }
        if (nl === -1) break;
        pos = nl + 1;
        count++;
      }
      return (firstHeadCache[i] = res);
    };
    const outerTagAt = i => {
      if (outerFamCache[i] !== undefined) return outerFamCache[i];
      const content = contents[i], len = content.length;
      let pos = 0;
      while (pos < len && isWs(content, pos)) pos++;
      if (pos >= len || content.charCodeAt(pos) !== 60) return (outerFamCache[i] = '');
      return (outerFamCache[i] = extractTagFamilyFromSlice(content.slice(pos, pos + 210)));
    };
    const secondLineTagAt = i => {
      const content = contents[i], len = content.length;
      if (content.indexOf('<') === -1) return '';
      let pos = 0, seen = 0;
      while (pos < len && seen < 2) {
        const nl = content.indexOf('\n', pos);
        const end = nl === -1 ? len : (nl > pos && content.charCodeAt(nl - 1) === 13 ? nl - 1 : nl);
        let s = pos;
        while (s < end && isWs(content, s)) s++;
        if (s < end) {
          seen++;
          if (content.charCodeAt(s) !== 60) return '';
          if (seen === 2) {
            if (s + 1 < end && content.charCodeAt(s + 1) === 47) return '';
            return extractTagFamilyFromSlice(content.slice(s, Math.min(len, s + 210)));
          }
        }
        if (nl === -1) break;
        pos = nl + 1;
      }
      return '';
    };

    const add = (start, end, label, evidence, rank, explicitEnd = true, tagFamily = '') => {
      if (end > start && start >= 0 && end < n) {
        candidates.push({ start, end, title: title(label), evidence, rank, explicitEnd, tagFamily });
      }
    };

    // 1. Box names
    const boxes = [];
    for (let i = 0; i < n; i++) {
      const name = trimmedNames[i];
      if (RE_BOX_OPEN.test(name)) boxes.push({ i, name, key: normAt(i) });
      if (RE_BOX_CLOSE.test(name)) {
        const key = normAt(i), top = boxes.at(-1);
        if (top && top.key === key) { boxes.pop(); add(top.i, i, top.name, '成对框线标题', 100, true); }
        else { warnings.push({ row: i, reason: '框线起止不匹配，保留原条目' }); boxes.length = 0; }
      }
    }
    for (let i = 0; i < boxes.length; i++) warnings.push({ row: boxes[i].i, reason: '框线未闭合，保留原条目' });

    // 2. Vertical frames
    for (let i = 0; i < n; i++) {
      if (RE_VF_TOP.test(trimmedNames[i])) {
        let j = i + 1;
        while (j < n && RE_VF_MID.test(trimmedNames[j])) j++;
        if (j < n && RE_VF_BOT.test(trimmedNames[j])) add(i, j, trimmedNames[i], '连续竖线框组', 105, true);
      }
    }

    // 3. Named starts/ends and paired arrow markers (↓/↑)
    const named = new Map(), arrows = new Map();
    const sectionKey = s => normalized(s.replace(RE_PARENS, '').replace(RE_SEC_WORDS, ''));
    for (let i = 0; i < n; i++) {
      const nm = trimmedNames[i];
      const stripped = nm.replace(RE_PARENS, '');
      if (RE_NAMED_OPEN.test(stripped)) {
        const key = sectionKey(nm);
        if (key) named.set(key, { i, name: nm });
      } else if (RE_NAMED_CLOSE.test(nm)) {
        const key = sectionKey(nm), open = named.get(key);
        if (open) { add(open.i, i, open.name, '名称中的开始／选择与结束', 96, true); named.delete(key); }
      }
      if (RE_ARROW_OPEN.test(nm)) {
        const key = normalized(nm.replace(RE_ARROW_OPEN, ''));
        if (key) arrows.set(key, { i, name: nm });
      } else if (RE_ARROW_CLOSE.test(nm)) {
        const key = normalized(nm.replace(RE_ARROW_CLOSE, ''));
        const open = arrows.get(key);
        if (open) { add(open.i, i, open.name, '名称中的起止箭头', 96, true); arrows.delete(key); }
      }
    }

    // 4. Three-tier ornament grammar
    const levels = new Int8Array(n);
    let c0 = 0, c1 = 0;
    for (let i = 0; i < n; i++) {
      const nm = trimmedNames[i];
      if (RE_H0.test(nm)) { levels[i] = 0; c0++; }
      else if (RE_H1.test(nm)) { levels[i] = 1; c1++; }
      else if (RE_H2.test(nm)) { levels[i] = 2; }
      else levels[i] = -1;
    }
    if (c0 >= 2 && c1 >= 2) {
      const pending = [];
      const close = (end, min = 0, explicitEnd = false) => {
        while (pending.length && pending.at(-1).level >= min) {
          const h = pending.pop();
          add(h.start, end, rows[h.start].name, '装饰标题层级', 110, explicitEnd);
        }
      };
      for (let i = 0; i < n; i++) {
        const nm = trimmedNames[i], level = levels[i];
        if (normAt(i) === 'end') { close(i, 0, true); continue; }
        if (RE_HR_END.test(nm)) { close(i - 1, 0, false); continue; }
        if (level !== -1) { close(i - 1, level, false); pending.push({ start: i, level }); }
      }
      close(n - 1, 0, false);
    }

    // 5. Line-anchored START/END comments and cross-entry XML-like tags (supports attributes)
    const comments = [];
    const tags = new Map(), lastClose = new Map();
    const isBoundaryRow = idx => contents[idx].length <= 900 || RE_BOUNDARY_NAME_1.test(trimmedNames[idx]) || RE_BOUNDARY_NAME_2.test(trimmedNames[idx]);
    const familyOf = idx => normalized(rows[idx].name.split(RE_COLON)[0]);

    for (let i = 0; i < n; i++) {
      const content = contents[i];
      if (content.indexOf('<') === -1) continue;
      const len = content.length;
      const hasFence = content.indexOf('```') !== -1 || content.indexOf('~~~') !== -1;
      let fenced = false;
      const local = [];
      let pos = 0;
      while (pos <= len) {
        const nl = content.indexOf('\n', pos);
        const end = nl === -1 ? len : (nl > pos && content.charCodeAt(nl - 1) === 13 ? nl - 1 : nl);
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
          const lt = content.indexOf('<', pos);
          if (lt !== -1 && lt < end) {
            const line = content.slice(pos, end);
            const m = RE_COMMENT.exec(line);
            if (m) {
              const key = m[2].toUpperCase();
              if (m[1].toUpperCase() === 'START') comments.push({ i, key });
              else if (comments.at(-1)?.key === key) { const open = comments.pop(); add(open.i, i, rows[open.i].name, '正文 START/END 注释', 90, true); }
              else { warnings.push({ row: i, reason: '注释边界不匹配' }); comments.length = 0; }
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
        if (!stack) { stack = []; tags.set(token.key, stack); }
        if (!token.close) {
          const previous = stack.at(-1);
          if (previous && (previous.lastOpen ?? previous.i) === i - 1 && familyOf(i) === familyOf(i - 1)) previous.lastOpen = i;
          else stack.push({ i, titleAttr: token.titleAttr });
          lastClose.delete(token.key);
        } else if (stack.length || lastClose.get(token.key)?.end === i - 1) {
          const open = stack.length ? stack.pop() : { i: lastClose.get(token.key).start, titleAttr: '' };
          if (isBoundaryRow(open.i) && isBoundaryRow(i)) {
            let hasTrailingOpen = false;
            for (let k = ti + 1; k < local.length; k++) {
              if (!local[k].close) { hasTrailingOpen = true; break; }
            }
            const endIdx = (hasTrailingOpen && i - 1 > open.i) ? (i - 1) : i;
            const first = rows[open.i];
            const base = normAt(open.i);
            let label = (!base || base === '前置')
              ? (open.titleAttr || token.key.split('_').at(-1).replace(RE_MACRO_USER, '用户设定').replace(RE_MACRO_CHAR, '角色资料'))
              : first.name;
            if (open.lastOpen !== undefined) label = first.name.split(RE_COLON)[0];
            if (RE_END_TAIL.test(first.name)) label = RE_HISTORY.test(token.key) ? '历史记录' : token.key;
            add(open.i, endIdx, label, '跨条目正文标签', 70, !hasTrailingOpen);
            lastClose.set(token.key, { start: open.i, end: endIdx });
          }
        }
      }
    }

    // 5b. Unclosed container tag fallback (e.g., <WritingStyle title="文风之印"> followed by <writing_style:...>)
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
            const label = (!base || base === '前置') ? (open.titleAttr || tagKey) : first.name;
            add(oi, endIdx, label, '未闭合容器标签＋同类正文子标签', 65, false);
          }
        }
      }
    }

    // 6. Conflict resolution
    candidates.sort((a, b) => b.rank - a.rank || a.start - b.start || b.end - a.end);
    const accepted = [];
    for (let ci = 0; ci < candidates.length; ci++) {
      const c = { ...candidates[ci] };
      let dup = false;
      for (let ai = 0; ai < accepted.length; ai++) {
        const a = accepted[ai];
        if (a.start === c.start && (a.end === c.end || (a.end >= c.end && a.rank === c.rank && a.title === c.title))) { dup = true; break; }
        if (c.evidence === '跨条目正文标签' && a.rank === 110 && a.start === c.start && a.end > c.end) { dup = true; break; }
      }
      if (dup) continue;
      let reject = false;
      for (let ai = 0; ai < accepted.length; ai++) {
        const a = accepted[ai];
        if (c.start === a.end && c.end > a.end) {
          if (a.end - a.start > 1) { a.end--; a.explicitEnd = false; } else reject = true;
        } else if (c.end === a.start && c.start < a.start) {
          c.end--;
          c.explicitEnd = false;
        }
        if ((a.start < c.start && c.start <= a.end && a.end < c.end) ||
            (c.start < a.start && a.start <= c.end && c.end < a.end)) reject = true;
      }
      if (!reject && c.end > c.start) accepted.push(c);
    }

    // 7. Loose corroborated section introductions
    const isOccupied = new Uint8Array(n);
    for (let ai = 0; ai < accepted.length; ai++) {
      for (let k = accepted[ai].start; k <= accepted[ai].end; k++) isOccupied[k] = 1;
    }
    const looseGroups = [];
    const put = (start, end, label, evidence, explicitEnd = false, tagFamily = '') => {
      if (end <= start) return null;
      const g = { start, end, title: title(label), evidence, rank: 40, explicitEnd, tagFamily };
      accepted.push(g);
      looseGroups.push(g);
      for (let k = start; k <= end; k++) isOccupied[k] = 1;
      return g;
    };

    for (let i = 0; i < n; i++) {
      if (isOccupied[i]) continue;
      const name = plainAt(i), cleanName = name.replace(RE_PLAIN_TRAIL, ''), body = contents[i], tName = trimmedNames[i];
      if (RE_TRIANGLE.test(tName) && body.length < 220 && RE_TRIANGLE_BODY.test(body)) {
        let end = i;
        while (end + 1 < n && !isOccupied[end + 1] && !RE_TRIANGLE_STOP.test(trimmedNames[end + 1])) end++;
        if (end - i >= 2) put(i, end, rows[i].name, '下三角规则引导标题', false);
        continue;
      }
      if (RE_NARRATIVE_BASE.test(cleanName) && normalized(firstHeadingAt(i)) === normalized(cleanName)) {
        let end = i;
        while (end + 1 < n && !isOccupied[end + 1]) {
          const p = rows[end + 1];
          if (p.marker || !RE_NARRATIVE_ITEM.test(p.name) || !firstHeadingAt(end + 1)) break;
          end++;
        }
        if (end - i >= 2) put(i, end, rows[i].name, '基准标题＋连续叙事设置', false);
        continue;
      }
      if (RE_THEATER_BASE.test(cleanName) && RE_THEATER_BODY.test(body.slice(0, 180))) {
        let end = i;
        while (end + 1 < n && !isOccupied[end + 1]) {
          const p = rows[end + 1];
          if (p.marker) break;
          if (!p.name.includes('小剧场')) {
            const cStr = contents[end + 1];
            let s = 0;
            while (s < cStr.length && isWs(cStr, s)) s++;
            const head = cStr.slice(s, s + 160);
            if (!RE_THEATER_HEAD.test(head) && !RE_THEATER_TAG.test(head) && !head.toLowerCase().includes('small_theater')) break;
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
            put(i, end, tf, '剧场规则＋相同正文标签', hasEnd, tf);
          } else {
            put(i, end, rows[i].name, '剧场规则＋连续剧场条目', hasEnd, '');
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
        put(i, end, family, '连续同名前缀的状态栏选项', false);
      }
    }

    // 8. Subgroups inside loose narrative introductions
    for (let li = 0; li < looseGroups.length; li++) {
      const parent = looseGroups[li];
      if (parent.evidence !== '基准标题＋连续叙事设置') continue;
      for (let i = parent.start + 1; i <= parent.end;) {
        const key = firstHeadingAt(i);
        let end = i;
        while (key && end + 1 <= parent.end && firstHeadingAt(end + 1) === key) end++;
        if (end > i) {
          let common = plainAt(i);
          for (let k = i + 1; k <= end && common; k++) {
            const pk = plainAt(k);
            while (common && !pk.startsWith(common)) common = common.slice(0, -1);
          }
          common = common.replace(RE_COMMON_TRAIL, '');
          accepted.push({ start: i, end, title: common || key, evidence: '连续条目的相同正文分类标记', rank: 35, explicitEnd: false, tagFamily: '' });
        }
        i = end + 1;
      }
    }

    // 9. Named separators inside already-confirmed parent sections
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
        if (end > start) accepted.push({ start, end, title: title(rows[start].name), evidence: '父分区内的小标题', rank: 50, explicitEnd: false, tagFamily: '' });
      }
    }

    // 10. Contiguous option families: Content Tag (rank 30/28) > Name Prefix (rank 25) > Leading Emoji/Symbol (rank 20)
    const isBlocked = new Uint8Array(n);
    for (let ai = 0; ai < accepted.length; ai++) {
      isBlocked[accepted[ai].start] = 1;
      if (accepted[ai].explicitEnd) isBlocked[accepted[ai].end] = 1;
    }
    for (let i = 0; i < n; i++) {
      if (!isBlocked[i] && (rows[i].marker || RE_BLOCKED_NAME.test(trimmedNames[i]))) isBlocked[i] = 1;
    }

    const stride = n + 1;
    const spanSet = new Set();
    for (let ai = 0; ai < accepted.length; ai++) spanSet.add(accepted[ai].start * stride + accepted[ai].end);

    const prefixAt = i => {
      if (prefixCache[i] !== undefined) return prefixCache[i];
      const original = String(rows[i].name || '').normalize('NFKC').trim();
      const bracket = RE_BRACKET_PREFIX.exec(original);
      const pn = plainAt(i);
      const key = (bracket?.[1] || RE_PREFIX_KEY.exec(pn)?.[1] || '').trim();
      const shortCategory = RE_HAN_ONE.test(key) && RE_SHORT_SEP.test(pn.slice(key.length));
      const res = (!key || (!RE_TWO_LETTERS.test(key) && !shortCategory) || RE_STOP_PREFIX.test(key)) ? '' : key;
      return (prefixCache[i] = res);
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
      return s.length === key.length + 3 && s.startsWith('</') && s.endsWith('>') && s.slice(2, -1).toLowerCase() === key.toLowerCase();
    };

    const families = (keyAt, labelOf, evidence, rank, opts = {}) => {
      const owners = getOwners();
      const bridgeContent = !!opts.bridgeContent;
      const includeBasePrev = !!opts.includeBasePrev;
      const isTag = !!opts.isTag;
      for (let i = 0; i < n;) {
        if (isBlocked[i]) { i++; continue; }
        const key = keyAt(i);
        const owner = owners[i];
        let end = i;
        const keyLower = bridgeContent && key ? key.toLowerCase() : '';
        while (key && end + 1 < n) {
          const nxt = end + 1;
          if (isBlocked[nxt] || owners[nxt] !== owner) break;
          if (keyAt(nxt) === key) {
            end = nxt;
          } else if (bridgeContent && contents[nxt].toLowerCase().includes(keyLower)) {
            let look = nxt + 1;
            let bridged = false;
            while (look < n && look <= nxt + 2 && !isBlocked[look] && owners[look] === owner) {
              if (keyAt(look) === key) { end = look; bridged = true; break; }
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
            accepted.push({ start, end, title: label, evidence, rank, explicitEnd: false, tagFamily: isTag ? key : '' });
            spanSet.add(start * stride + end);
          }
        }
        i = end + 1;
      }
    };

    // Use the unified content tag name directly (e.g., small_theater, writing_style, 陪伴守则, 推进速度)
    families(outerTagAt, key => key, '连续条目的相同正文起始标签', 30, { bridgeContent: true, isTag: true });
    families(secondLineTagAt, key => key, '连续条目的相同正文嵌套标签', 28, { isTag: true });
    families(prefixAt, key => key, '连续条目的相同名称前缀', 25, { includeBasePrev: true });

    // Consecutive names starting with at least two identical Han characters (TLE retained rule).
    {
      const hanOwners = getOwners();
      const hanNames = new Array(n);
      for (let i = 0; i < n; i++) hanNames[i] = Array.from(RE_HAN_START.exec(trimmedNames[i])?.[0] || '');
      for (let i = 0; i < n;) {
        const first = hanNames[i], owner = hanOwners[i];
        if (isBlocked[i] || first.length < 2) { i++; continue; }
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
          accepted.push({ start: i, end, title: common.join(''), evidence: '连续条目的相同起始汉字（至少两个）', rank: 24, explicitEnd: false, tagFamily: '' });
          spanSet.add(i * stride + end);
        }
        i = end + 1;
      }
    }

    // Leading emoji/symbol fallback: strictly lower priority than content-tag grouping.
    // Never splits a group already unified by a content tag (such as small_theater or writing_style).
    if (SEGMENTER) {
      const symbolOwners = getOwners();
      const symKeys = new Array(n).fill('');
      const symDisps = new Array(n).fill('');
      const MIXED = Symbol('mixed');
      const ownerUniform = new Map();

      for (let i = 0; i < n; i++) {
        if (isBlocked[i]) continue;
        const name = trimmedNames[i];
        const first = SEGMENTER.segment(name)[Symbol.iterator]().next().value?.segment || '';
        let key = '';
        if (first) {
          const k = first.replace(RE_VS, '');
          if ((RE_SYM_PICTO.test(first) || RE_SYM_S.test(k) || RE_SYM_BULLET.test(k)) &&
              !RE_SYM_EXCLUDE_1.test(k) && !RE_SYM_EXCLUDE_2.test(k) &&
              RE_ALNUM.test(name.slice(first.length))) {
            key = k;
            symDisps[i] = first;
          }
        }
        symKeys[i] = key;
        const owner = symbolOwners[i];
        if (!ownerUniform.has(owner)) ownerUniform.set(owner, key);
        else if (ownerUniform.get(owner) !== key) ownerUniform.set(owner, MIXED);
      }

      for (let i = 0; i < n;) {
        if (isBlocked[i]) { i++; continue; }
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
                if (outerTagAt(k) !== tf) { allSameTf = false; break; }
              }
              if (allSameTf) {
                const prevSame = i - 1 >= 0 && symbolOwners[i - 1] === owner && outerTagAt(i - 1) === tf;
                const nextSame = end + 1 < n && symbolOwners[end + 1] === owner && outerTagAt(end + 1) === tf;
                if (prevSame || nextSame) blockedByTag = true;
              }
            }
          }
          if (!blockedByTag) {
            const firstStripped = trimmedNames[i].replace(RE_VS, '');
            let sameName = true;
            for (let k = i + 1; k <= end; k++) {
              if (trimmedNames[k].replace(RE_VS, '') !== firstStripped) { sameName = false; break; }
            }
            const uniform = ownerUniform.get(owner) === key;
            if ((!uniform || (!owner && sameName)) && !coversAllInterior(owner, i, end, symbolOwners)) {
              const prefix = prefixAt(i);
              let samePrefix = !!prefix;
              if (samePrefix) {
                for (let k = i + 1; k <= end; k++) {
                  if (prefixAt(k) !== prefix) { samePrefix = false; break; }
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
                  const pn = plainAt(k).replace(RE_TRAIL_PARENS, '').trim();
                  if (pn && !samples.includes(pn)) samples.push(pn);
                }
                const suffix = (end - i + 1) > samples.length ? '…' : '';
                label = samples.length ? `${displaySymbol} ${samples.join(' · ')}${suffix}` : `${displaySymbol} 分类`;
              }
              accepted.push({ start: i, end, title: label, evidence: '连续条目的相同起始 emoji／符号', rank: 20, explicitEnd: false, tagFamily: '' });
              spanSet.add(i * stride + end);
            }
          }
        }
        i = end + 1;
      }
    }

    // 11. Build nested group forest
    return { groups: buildForest(rows, accepted), warnings };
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
        levels: 1,
      };
      if (parent) parent.children.push(g.key);
      groups.push(g);
      stack.push(g);
    }
    const byKey = new Map();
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

  function analyzeWithPresetGroups(rows, presetMeta) {
    const n = rows.length;
    if (!n || !presetMeta || !presetMeta.promptToGroup || !presetMeta.groupNames) {
      return analyze(rows);
    }
    const p2g = presetMeta.promptToGroup;
    const gNames = presetMeta.groupNames;
    const sourceLabel = presetMeta.sourceName || '预设内置分组';
    const accepted = [];
    const covered = new Uint8Array(n);

    for (let i = 0; i < n;) {
      const gid = p2g.get(rows[i].id);
      if (!gid || !gNames.has(gid)) { i++; continue; }
      let end = i;
      while (end + 1 < n && p2g.get(rows[end + 1].id) === gid) end++;
      accepted.push({
        start: i,
        end,
        title: gNames.get(gid) || '分组',
        evidence: sourceLabel,
        rank: 120,
      });
      for (let k = i; k <= end; k++) covered[k] = 1;
      i = end + 1;
    }

    if (!accepted.length) return analyze(rows);

    // For any rows not covered by preset metadata (e.g., newly added prompts), run auto-analysis on each uncovered gap.
    const warnings = [];
    for (let i = 0; i < n;) {
      if (covered[i]) { i++; continue; }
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
            rank: sg.rank,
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

export function startPresetGrouping(host, signal) {
  'use strict';
  const core = promptFoldCore;
  const doc = host.document;

  const KEY = '__promptFoldPrototype';
  const PREFIX = 'pfg-v1';
  const OWN = 'data-pfg-owned';
  const LEGACY_PANEL_ID = 'pfg_appearance_settings';
  const POPUP_ID = 'pfg_appearance_popup';
  const APPEARANCE_STORAGE_KEY = 'pfg-v1:appearance';
  const ST_SETTINGS_KEY = 'prompt_fold_appearance';

  if (host[KEY] || doc.querySelector(`[${OWN}]`)?.isConnected) throw new Error('请先在酒馆助手中停用原「提示词自动分组折叠」脚本，再启用 TLE 预设分组。');

  const DEFAULT_APPEARANCE = Object.freeze({
    enabled: false,
    useBg: true,
    bg: 'var(--SmartThemeBlurTintColor)',
    bgOpacity: 92,
    useBorder: true,
    borderWidth: 1,
    border: 'var(--SmartThemeBorderColor)',
    borderOpacity: 100,
    useRadius: true,
    radius: 8,
    useShadow: false,
    shadowSize: 12,
    shadowColor: 'var(--SmartThemeShadowColor, rgba(0, 0, 0, 0.25))',
    shadowOpacity: 25,
    useMarginEnd: false,
    marginBlockEnd: 0,
    useCustomIcon: true,
  });

  const STD_PROMPT_IDS = new Set([
    'main', 'nsfw', 'jailbreak', 'enhanceDefinitions', 'personaDescription',
    'charDescription', 'charPersonality', 'scenario', 'worldInfoBefore',
    'worldInfoAfter', 'dialogueExamples', 'chatHistory',
  ]);

  const CSS_VARS = [
    '--pfg-bg', '--pfg-border-w', '--pfg-border',
    '--pfg-radius', '--pfg-shadow', '--pfg-margin-block-end',
  ];

  const RESET_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';

  const supportsRelativeColor = (() => {
    try { return Boolean(host.CSS?.supports?.('color', 'rgb(from red r g b / 50%)')); }
    catch { return false; }
  })();

  // ── Pure helpers ──
  function clampNumber(val, min, max, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  }

  function sanitizeCssValue(val, fallback) {
    const s = String(val ?? '').trim();
    return (!s || /[;{}<>]/.test(s)) ? fallback : s;
  }

  function normalizeAppearance(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const bool = (v, def) => (v !== undefined ? Boolean(v) : def);
    return {
      enabled: bool(src.enabled, DEFAULT_APPEARANCE.enabled),
      useBg: bool(src.useBg, DEFAULT_APPEARANCE.useBg),
      bg: sanitizeCssValue(src.bg, DEFAULT_APPEARANCE.bg),
      bgOpacity: clampNumber(src.bgOpacity, 0, 100, DEFAULT_APPEARANCE.bgOpacity),
      useBorder: bool(src.useBorder, DEFAULT_APPEARANCE.useBorder),
      borderWidth: clampNumber(src.borderWidth, 0, 6, DEFAULT_APPEARANCE.borderWidth),
      border: sanitizeCssValue(src.border, DEFAULT_APPEARANCE.border),
      borderOpacity: clampNumber(src.borderOpacity, 0, 100, DEFAULT_APPEARANCE.borderOpacity),
      useRadius: bool(src.useRadius, DEFAULT_APPEARANCE.useRadius),
      radius: clampNumber(src.radius, 0, 40, DEFAULT_APPEARANCE.radius),
      useShadow: bool(src.useShadow, DEFAULT_APPEARANCE.useShadow),
      shadowSize: clampNumber(src.shadowSize, 0, 48, DEFAULT_APPEARANCE.shadowSize),
      shadowColor: sanitizeCssValue(src.shadowColor, DEFAULT_APPEARANCE.shadowColor),
      shadowOpacity: clampNumber(src.shadowOpacity, 0, 100, DEFAULT_APPEARANCE.shadowOpacity),
      useMarginEnd: bool(src.useMarginEnd, DEFAULT_APPEARANCE.useMarginEnd),
      marginBlockEnd: clampNumber(src.marginBlockEnd, -12, 32, DEFAULT_APPEARANCE.marginBlockEnd),
      useCustomIcon: bool(src.useCustomIcon, DEFAULT_APPEARANCE.useCustomIcon),
    };
  }

  function composeColorWithOpacity(colorStr, opacityPct) {
    const pct = clampNumber(opacityPct, 0, 100, 100);
    const raw = String(colorStr || '').trim();
    if (!raw || raw.toLowerCase() === 'transparent' || pct <= 0) return 'transparent';
    if (supportsRelativeColor) return `rgb(from ${raw} r g b / ${pct}%)`;
    return pct >= 100 ? raw : `color-mix(in srgb, ${raw} ${pct}%, transparent)`;
  }

  function extractExplicitOpacity(colorStr) {
    const raw = String(colorStr || '').trim();
    if (/^#[0-9a-f]{8}$/i.test(raw)) return Math.round((parseInt(raw.slice(7, 9), 16) / 255) * 100);
    const fnAlpha = raw.match(/^(?:rgba?|hsla?)\([^)]*?(?:,|\/)\s*([\d.]+%?)\s*\)$/i);
    if (fnAlpha) {
      const token = fnAlpha[1], num = parseFloat(token);
      if (Number.isFinite(num)) return clampNumber(token.endsWith('%') ? num : num * 100, 0, 100, 100);
    }
    return null;
  }

  const colorHexCache = new Map();
  function cssColorToHex(cssColor, fallback = '#282c2a') {
    const key = String(cssColor || '').trim();
    if (!key) return fallback;
    if (/^#[0-9a-f]{6}$/i.test(key)) return key;
    if (colorHexCache.has(key)) return colorHexCache.get(key);
    let result = fallback;
    try {
      const probe = doc.createElement('span');
      probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;';
      probe.style.color = key;
      (doc.body || doc.documentElement).append(probe);
      const computed = host.getComputedStyle(probe).color;
      probe.remove();
      const nums = computed?.match(/\d+/g)?.map(Number);
      if (nums && nums.length >= 3) {
        result = '#' + nums.slice(0, 3).map(n => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('');
      }
    } catch {}
    if (colorHexCache.size > 32) colorHexCache.clear();
    colorHexCache.set(key, result);
    return result;
  }

  function el(tag, text, cls) {
    const e = doc.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }
  function listen(node, event, fn, opts) { node.addEventListener(event, fn, opts); }
  function own(node) { node.setAttribute(OWN, ''); return node; }
  function getContext() { return host.SillyTavern?.getContext?.(); }
  function storage() { return getContext()?.accountStorage; }

  // ── Runtime state ──
  let dead = false;
  let timer = null, countTimer = null, retry = null, saveTimer = null, syncTimer = null, visRaf = 0;
  const analysisCache = new Map();
  let listLife = null;
  let list = null, toolbar = null, observer = null, ownerObserver = null;
  let popupEl = null, popupRefs = null, previewOpen = false;
  let observingBody = false, observedRoot = null;
  let statusTextEl = null, totalCountEl = null, sourceBtn = null, searchInput = null, modeBtn = null, bulkBtns = [];
  let lastStatusText = '';

  let rows = [], nodes = [], groups = [], headings = new Map(), sortState = null;
  let currentKey = '', query = '', mode = true, hasAnalyzed = false;
  let hasPresetMeta = false, usingPresetMeta = false, presetMetaSource = '';
  let lastMetaSig = '', lastSourcePref = '', lastError = '';
  let rowLower = [], groupLower = [], groupParentIdx = new Int32Array(0);
  let rowOwner = new Int32Array(0), rowDepth = new Int32Array(0), nodeHiddenState = new Int8Array(0);
  let topGroupCount = 0, subGroupCount = 0;
  let eventsBound = false, transientRetries = 0, pendingForce = false;
  let activeRename = null;

  let preferences = { version: 1, presets: {} };
  let appearance = { ...DEFAULT_APPEARANCE };
  const unsub = [];

  // ── Preferences & appearance persistence ──
  function loadAppearance(prefAppearance) {
    let localData = null;
    try { localData = JSON.parse(host.localStorage?.getItem(APPEARANCE_STORAGE_KEY) || 'null'); } catch {}
    const stData = getContext()?.extensionSettings?.[ST_SETTINGS_KEY];
    return normalizeAppearance({
      ...(localData && typeof localData === 'object' ? localData : {}),
      ...(prefAppearance && typeof prefAppearance === 'object' ? prefAppearance : {}),
      ...(stData && typeof stData === 'object' ? stData : {}),
    });
  }

  function loadPreferences() {
    try {
      const saved = storage()?.getItem(PREFIX);
      if (saved) {
        const p = JSON.parse(saved);
        if (p.version === 1 && p.presets && typeof p.presets === 'object') preferences = p;
      }
    } catch {}
    appearance = loadAppearance(preferences.appearance);
    preferences.appearance = { ...appearance };
  }
  loadPreferences();

  function prefs() {
    const p = (preferences.presets[currentKey] ||= { open: {}, mode: true, names: {}, savedOn: {} });
    if (!p.open || typeof p.open !== 'object') p.open = {};
    if (!p.names || typeof p.names !== 'object') p.names = {};
    if (!p.savedOn || typeof p.savedOn !== 'object') p.savedOn = {};
    return p;
  }

  function getCustomName(key) {
    const v = prefs().names[key];
    return typeof v === 'string' && v.trim() ? v.trim() : '';
  }
  function getDisplayTitle(g) { return getCustomName(g.key) || g.title; }
  function headingTooltip(g, display) {
    const custom = getCustomName(g.key);
    const nameDesc = custom ? `${display}（自动识别：${g.title}）` : display;
    return `${nameDesc}；${g.evidence}；点右侧铅笔可自定义分组名；折叠不改变启用状态`;
  }

  function flushSave() {
    if (saveTimer !== null) { host.clearTimeout(saveTimer); saveTimer = null; }
    try { storage()?.setItem(PREFIX, JSON.stringify(preferences)); } catch {}
  }
  function scheduleSave() {
    if (dead) return;
    if (saveTimer !== null) host.clearTimeout(saveTimer);
    saveTimer = host.setTimeout(flushSave, 200);
  }

  function saveAppearance(commitST = true) {
    appearance = normalizeAppearance(appearance);
    preferences.appearance = { ...appearance };
    try { host.localStorage?.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance)); } catch {}
    if (commitST) {
      const ctx = getContext();
      if (ctx?.extensionSettings) {
        ctx.extensionSettings[ST_SETTINGS_KEY] = { ...appearance };
        try { ctx.saveSettingsDebounced?.(); } catch {}
      }
    }
    scheduleSave();
    applyAppearanceToDom();
    updatePopupPreview();
  }

  // ── Canonical stylesheet (cleanly sectioned, no stacked patches) ──
  const PM = ':is(#top-settings-holder #left-nav-panel #completion_prompt_manager, #completion_prompt_manager)';
  const LIST = ':is(#top-settings-holder #left-nav-panel #completion_prompt_manager #completion_prompt_manager_list, #completion_prompt_manager_list)';
  const LIST_DEFAULT = ':is(#top-settings-holder #left-nav-panel #completion_prompt_manager #completion_prompt_manager_list:not(.pfg-custom), #completion_prompt_manager_list:not(.pfg-custom))';
  const LIST_CUSTOM = ':is(#top-settings-holder #left-nav-panel #completion_prompt_manager #completion_prompt_manager_list.pfg-custom, #completion_prompt_manager_list.pfg-custom)';

  const style = own(el('style'));
  style.textContent = `
    /* 1. Toolbar */
    .pfg-toolbar{box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr);gap:5px;width:100%;max-width:100%;min-width:0;margin:6px 0;padding-inline:3px;font-size:13px}
    .pfg-toolbar input{box-sizing:border-box;min-width:0;width:100%;margin:0}
    .pfg-actions{display:flex;align-items:stretch;flex-wrap:nowrap;gap:4px;min-width:0;width:100%}
    .pfg-toolbar .pfg-actions>.menu_button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:1 1 0!important;min-width:0;width:auto!important;margin:0!important;padding:4px!important;font-size:clamp(11px,0.96em,13px);line-height:1.25;white-space:nowrap;text-align:center}
    .pfg-toolbar .pfg-actions>.menu_button.pfg-icon-btn{flex:0 0 auto!important;min-width:28px;padding-inline:6px!important}
    .pfg-toolbar .pfg-actions>.menu_button.pfg-icon-btn>i{font-size:0.95em;line-height:1;pointer-events:none}
    .pfg-status{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-width:0;opacity:.85;overflow-wrap:anywhere}
    .pfg-status-text{min-width:0}
    .pfg-total-count{white-space:nowrap;flex:0 0 auto}

    /* 2. List containment & shared group header structure */
    ${PM},${LIST}.pfg-grouped{box-sizing:border-box!important;width:100%!important;max-width:100%!important;min-width:0!important}
    ${LIST}>.pfg-heading{display:block!important;box-sizing:border-box!important;width:100%!important;max-width:100%!important;min-width:0!important;overflow:visible!important;content-visibility:visible;contain:none;container-type:inline-size;padding-block:0!important;padding-inline:var(--pfg-indent,0px) 0!important;list-style:none;grid-column:1/-1}
    ${LIST} .pfg-drawer{box-sizing:border-box!important;width:100%!important;max-width:100%!important;min-width:0!important;overflow:visible!important;margin-inline:0!important}
    ${LIST} .pfg-toggle{box-sizing:border-box!important;width:100%!important;max-width:100%!important;min-width:0!important;min-height:32px;overflow:visible!important;content-visibility:visible;contain:none;padding-block:0.5em!important;margin:2px auto!important}
    ${LIST}.pfg-grouped>li.completion_prompt_manager_prompt.pfg-member{box-sizing:border-box;width:calc(100% - 5px - var(--pfg-nesting,0px))!important;margin-inline:auto 0!important}
    ${LIST}.pfg-grouped .drag-handle{opacity:.25}

    ${LIST} .pfg-label{display:flex!important;align-items:center;flex-wrap:nowrap;gap:.4em;min-width:0!important;max-width:100%!important;overflow:hidden!important}
    ${LIST} .pfg-title{display:block!important;min-width:0!important;max-width:100%!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;flex:0 1 auto!important}
    ${LIST} .pfg-levels{white-space:nowrap;flex-shrink:0}
    ${LIST} .pfg-count{display:block;text-align:end!important;font-size:.85em;font-weight:normal;letter-spacing:0.05em;font-variant-numeric:tabular-nums;white-space:nowrap;padding:0;overflow:visible}

    ${LIST} .pfg-controls{align-items:center;justify-content:space-between;font-size:calc(var(--mainFontSize,14px)*1.2)}
    ${LIST} .pfg-controls>span{display:flex;align-items:center;justify-content:center;height:18px;width:18px;cursor:pointer;opacity:.65;transition:opacity .15s ease}
    ${LIST} .pfg-controls>span.pfg-group-toggle.pfg-on{opacity:.9}
    ${LIST} .pfg-controls>span.pfg-group-toggle.pfg-off{opacity:.42}
    ${LIST} .pfg-controls>span:is(:hover,:focus-visible){opacity:1}

    /* Inline rename state */
    ${LIST} .pfg-toggle input.pfg-rename-input{box-sizing:border-box!important;display:block!important;min-width:0!important;width:100%!important;height:1.65em!important;min-height:0!important;max-height:28px!important;margin:0 6px 0 0!important;padding:0 8px!important;border:1px solid color-mix(in srgb,currentColor 26%,transparent)!important;border-radius:6px!important;background:color-mix(in srgb,currentColor 7%,transparent)!important;background-image:none!important;box-shadow:none!important;outline:none!important;color:inherit!important;font:inherit!important;font-weight:600!important;line-height:1.5!important;vertical-align:middle!important;transition:border-color .15s ease,background-color .15s ease,box-shadow .15s ease}
    ${LIST} .pfg-toggle input.pfg-rename-input:focus{border-color:color-mix(in srgb,var(--SmartThemeQuoteColor,currentColor) 65%,currentColor)!important;background:color-mix(in srgb,currentColor 4%,transparent)!important;box-shadow:0 0 0 2px color-mix(in srgb,var(--SmartThemeQuoteColor,currentColor) 16%,transparent)!important}
    ${LIST} .pfg-toggle.pfg-renaming>:is(.pfg-label,.pfg-count){display:none!important}
    ${LIST} .pfg-toggle.pfg-renaming .pfg-controls{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:4px!important;width:auto!important;margin:0!important}
    ${LIST} .pfg-controls>span:is(.pfg-rename-confirm,.pfg-rename-cancel){width:22px!important;height:22px!important;border-radius:5px;opacity:.75;transition:opacity .15s ease,background-color .15s ease}
    ${LIST} .pfg-controls>span:is(.pfg-rename-confirm,.pfg-rename-cancel):hover{opacity:1;background:color-mix(in srgb,currentColor 12%,transparent)}

    /* 3. Default theme mode ONLY (preserves native .inline-drawer-header layout, right icon & pseudo-elements) */
    ${LIST_DEFAULT} :is(.pfg-label,.pfg-rename-input){flex:1 1 0px!important}
    ${LIST_DEFAULT} .pfg-controls{display:flex;gap:6px;flex-shrink:0;margin-inline-start:4px}
    ${LIST_DEFAULT} .pfg-count{flex:0 0 40px!important;width:40px!important;min-width:35px!important;margin-inline:.35em .5em}
    ${LIST_DEFAULT} .pfg-toggle>.inline-drawer-icon{flex-shrink:0}

    /* 4. Custom appearance mode ONLY (3-column grid aligned with native ST rows, left icon, isolated text/effects) */
    ${LIST_CUSTOM} .pfg-toggle{display:grid!important;grid-template-columns:auto minmax(0,4fr) 80px 45px!important;align-items:center!important;gap:0!important;column-gap:0!important;padding-inline:5px 10px!important;height:auto!important}
    ${LIST_CUSTOM} .pfg-toggle.pfg-renaming{grid-template-columns:auto minmax(0,1fr) auto!important}
    ${LIST_CUSTOM} .pfg-toggle,
    ${LIST_CUSTOM} .pfg-toggle *{color:var(--SmartThemeBodyColor)!important;-webkit-text-fill-color:currentColor!important;background-clip:border-box!important;-webkit-background-clip:border-box!important;filter:none!important;text-shadow:0px 0px calc(var(--shadowWidth,0) * 1px) var(--SmartThemeShadowColor)!important;translate:none!important}
    ${LIST_CUSTOM} .pfg-toggle>:not(input.pfg-rename-input),
    ${LIST_CUSTOM} :is(.pfg-label,.pfg-count) *{background:transparent!important;background-image:none!important;border:none!important;box-shadow:none!important}
    ${LIST_CUSTOM} :is(.pfg-label,.pfg-title,.pfg-count){transform:none!important}
    ${LIST_CUSTOM} .pfg-toggle>:is(.inline-drawer-icon,.pfg-custom-icon){grid-column:1!important;grid-row:1!important;margin:0 .4em 0 0!important;position:static!important}
    ${LIST_CUSTOM} .pfg-toggle>.pfg-custom-icon{display:inline-flex;align-items:center;justify-content:center;width:1.25em;height:1.25em;font-size:clamp(12px,0.95em,14px)!important;line-height:1;transform:none!important}
    ${LIST_CUSTOM} .pfg-toggle>:is(.pfg-label,.pfg-rename-input){grid-column:2!important;grid-row:1!important}
    ${LIST_CUSTOM} .pfg-toggle>.pfg-label{margin:0!important;padding:0 6px 0 0!important;text-indent:0!important}
    ${LIST_CUSTOM} .pfg-controls{grid-column:3!important;grid-row:1!important;display:grid;grid-template-columns:repeat(3,18px);justify-content:space-between;align-items:center;gap:0;width:100%;margin:0!important}
    ${LIST_CUSTOM} .pfg-controls>:is(.pfg-rename,.pfg-rename-confirm){grid-column:2}
    ${LIST_CUSTOM} .pfg-controls>:is(.pfg-group-toggle,.pfg-rename-cancel){grid-column:3}
    ${LIST_CUSTOM} .pfg-toggle>.pfg-count{grid-column:4!important;grid-row:1!important;justify-self:end;min-width:0!important;width:auto!important;margin-inline:auto 0!important}
    ${LIST_CUSTOM} :is(.pfg-heading,.pfg-drawer,.pfg-toggle,.pfg-label,.pfg-title,.pfg-count)::before,
    ${LIST_CUSTOM} :is(.pfg-heading,.pfg-drawer,.pfg-toggle,.pfg-label,.pfg-title,.pfg-count)::after{content:none!important;display:none!important}
    ${LIST_CUSTOM}.pfg-use-bg .pfg-toggle{background:var(--pfg-bg,var(--SmartThemeBlurTintColor))!important;background-image:none!important}
    ${LIST_CUSTOM}.pfg-use-border .pfg-toggle{border:var(--pfg-border-w,1px) solid var(--pfg-border,var(--SmartThemeBorderColor))!important}
    ${LIST_CUSTOM}.pfg-use-radius .pfg-toggle{border-radius:var(--pfg-radius,8px)!important}
    ${LIST_CUSTOM}.pfg-use-shadow .pfg-toggle{box-shadow:var(--pfg-shadow,none)!important}

    /* 5. Independent bottom margin & unified visibility override (always last among list rules) */
    ${LIST}.pfg-use-margin-end .pfg-toggle{margin-block-end:var(--pfg-margin-block-end,0px)!important}
    ${LIST} :is(.pfg-heading,.pfg-toggle>*,li,.pfg-controls>span).pfg-hidden,
    .pfg-toolbar .pfg-hidden,
    .pfg-hidden{display:none!important}

    /* 6. Native theme .popup appearance modal */
    dialog.popup#${POPUP_ID}{width:min(520px,94vw);max-width:94vw;max-height:88dvh;overflow:hidden;box-sizing:border-box}
    #${POPUP_ID} .pfg-popup-body{display:flex;flex-direction:column;gap:8px;min-height:0;max-height:calc(88dvh - 24px);text-align:start;overflow:hidden}
    #${POPUP_ID} .pfg-popup-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:0 0 auto;padding-bottom:6px;border-bottom:1px solid color-mix(in srgb,var(--SmartThemeBorderColor,#777) 35%,transparent)}
    #${POPUP_ID} .pfg-popup-title{font-size:1.05em;font-weight:700;margin:0}
    #${POPUP_ID} .pfg-popup-x{display:inline-flex!important;align-items:center!important;justify-content:center!important;width:30px!important;min-width:30px!important;height:30px!important;padding:0!important;margin:0!important;flex:0 0 auto}
    #${POPUP_ID} .pfg-popup-content{display:flex;flex-direction:column;gap:10px;flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:2px 4px 2px 0;margin:0;text-align:start;font-size:.92em}
    #${POPUP_ID} .pfg-panel-status{padding:6px 10px;border-radius:8px;background:color-mix(in srgb,var(--SmartThemeBodyColor,#ccc) 8%,transparent);font-size:.86em;opacity:.9;line-height:1.45}
    #${POPUP_ID} .pfg-section{display:flex;flex-direction:column;gap:7px;padding-top:8px;border-top:1px solid color-mix(in srgb,var(--SmartThemeBorderColor,#777) 35%,transparent)}
    #${POPUP_ID} .pfg-section-title{font-weight:600;font-size:.94em;opacity:.95}
    #${POPUP_ID} .pfg-hint{font-size:.83em;opacity:.74;line-height:1.4;margin:0}
    #${POPUP_ID} .pfg-field-row{display:flex;align-items:center;gap:6px;padding-left:20px;flex-wrap:wrap}
    #${POPUP_ID} .pfg-sub-group{display:flex;flex-direction:column;gap:6px}
    #${POPUP_ID} .pfg-disabled{opacity:.45;pointer-events:none}
    #${POPUP_ID} .pfg-sub-label{font-size:.86em;flex:0 0 auto;opacity:.85}
    #${POPUP_ID} .pfg-text-input{flex:1 1 130px;min-width:0;margin:0!important;padding:4px 8px!important;font-size:.88em}
    #${POPUP_ID} .pfg-num-input{width:68px;flex:0 0 68px;margin:0!important;padding:4px 6px!important;text-align:center;font-size:.88em}
    #${POPUP_ID} .pfg-range{flex:1 1 90px;min-width:72px;margin:0}
    #${POPUP_ID} .pfg-color-pick{width:28px;height:28px;flex:0 0 28px;padding:1px;border-radius:6px;border:1px solid var(--SmartThemeBorderColor,#666);background:transparent;cursor:pointer}
    #${POPUP_ID} .pfg-mini-btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:32px;height:32px;padding:0 8px!important;margin:0!important;line-height:1!important;flex:0 0 auto}
    #${POPUP_ID} .pfg-mini-btn svg{display:block!important;width:16px!important;height:16px!important;min-width:16px!important;min-height:16px!important;flex:0 0 16px!important;fill:none;stroke:currentColor;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
    #${POPUP_ID} .pfg-preview-wrap{flex:0 0 auto;display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:8px;background:repeating-linear-gradient(-45deg,color-mix(in srgb,var(--SmartThemeBodyColor,#888) 6%,transparent),color-mix(in srgb,var(--SmartThemeBodyColor,#888) 6%,transparent) 8px,transparent 8px,transparent 16px)}
    #${POPUP_ID} .pfg-preview-head{display:flex;align-items:center;justify-content:space-between;font-size:.83em;opacity:.78}
    #${POPUP_ID} .pfg-preview-stack{display:flex;flex-direction:column}
    #${POPUP_ID} .pfg-preview-toggle{display:flex;align-items:center;gap:.4em;box-sizing:border-box;width:100%;min-height:32px;padding:.5em .55em;margin:2px 0;cursor:pointer;user-select:none;transition:background .15s ease,border-color .15s ease,border-radius .15s ease,box-shadow .15s ease,margin .15s ease}
    #${POPUP_ID} .pfg-preview-title{min-width:0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #${POPUP_ID} .pfg-preview-badge{font-size:.82em;font-weight:400;opacity:.8;margin-inline-start:.35em}
    #${POPUP_ID} .pfg-preview-controls{align-items:center;font-size:calc(var(--mainFontSize,14px)*1.2)}
    #${POPUP_ID} .pfg-preview-controls>span{display:flex;align-items:center;justify-content:center;width:18px;height:18px}
    #${POPUP_ID} .pfg-preview-count{font-weight:normal;letter-spacing:0.05em;display:block;text-align:end;font-size:.85em;font-variant-numeric:tabular-nums;white-space:nowrap}
    #${POPUP_ID} .pfg-preview-toggle:not(.pfg-custom)>.pfg-preview-title{flex:1 1 0px}
    #${POPUP_ID} .pfg-preview-toggle:not(.pfg-custom)>.pfg-preview-controls{display:inline-flex;gap:6px;flex-shrink:0}
    #${POPUP_ID} .pfg-preview-toggle:not(.pfg-custom)>.pfg-preview-count{flex:0 0 40px;width:40px;min-width:35px;margin-inline:.35em .5em}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom{display:grid!important;grid-template-columns:auto minmax(0,4fr) 80px 45px!important;height:auto!important;align-items:center!important;gap:0!important;column-gap:0!important;padding-inline:5px 10px!important}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom,
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom *{color:var(--SmartThemeBodyColor)!important;-webkit-text-fill-color:currentColor!important;background-clip:border-box!important;-webkit-background-clip:border-box!important;filter:none!important;text-shadow:0px 0px calc(var(--shadowWidth,0) * 1px) var(--SmartThemeShadowColor)!important;translate:none!important}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom>*,
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom>* *{background:transparent!important;background-image:none!important;border:none!important;box-shadow:none!important}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom::before,
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom::after{content:none!important;display:none!important}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom>[data-pfg="previewIcon"]{grid-column:1!important;grid-row:1!important;margin:0 .4em 0 0!important;position:static!important}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom .pfg-custom-icon{display:inline-flex;align-items:center;justify-content:center;width:1.25em;height:1.25em;font-size:clamp(12px,0.95em,14px)!important;line-height:1;transform:none!important}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-title{grid-column:2!important;grid-row:1!important;padding-inline-end:6px;transform:none!important}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-controls{grid-column:3!important;grid-row:1!important;display:grid;grid-template-columns:repeat(3,18px);justify-content:space-between;gap:0;width:100%}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-controls>.pfg-prev-pen{grid-column:2}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-controls>.pfg-prev-tog{grid-column:3}
    #${POPUP_ID} .pfg-preview-toggle.pfg-custom>.pfg-preview-count{grid-column:4!important;grid-row:1!important;justify-self:end;min-width:0;width:auto;margin-inline:auto 0!important;transform:none!important}
    #${POPUP_ID} .pfg-preview-next{display:grid;grid-template-columns:minmax(0,4fr) 80px 45px;align-items:center;box-sizing:border-box;width:100%;padding:.35em 10px;margin-top:2px;border-radius:6px;font-size:.82em;opacity:.55;border:1px dashed color-mix(in srgb,var(--SmartThemeBorderColor,#777) 55%,transparent)}
    #${POPUP_ID} .pfg-preview-next>.pfg-preview-controls{display:grid;grid-template-columns:repeat(3,18px);justify-content:space-between;gap:0;width:100%}
    #${POPUP_ID} .pfg-preview-next>.pfg-preview-count{justify-self:end;min-width:0;width:auto;margin-inline:auto 0}
    #${POPUP_ID} .pfg-popup-controls{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:2px;padding-top:8px;border-top:1px solid color-mix(in srgb,var(--SmartThemeBorderColor,#777) 35%,transparent)}
    #${POPUP_ID} .pfg-popup-controls>.menu_button{width:auto!important;margin:0!important;padding:5px 14px!important}
  `;
  doc.head.append(style);

  // ── Appearance rendering ──
  function computeBgCss() { return composeColorWithOpacity(appearance.bg, appearance.bgOpacity); }
  function computeBorderCss() { return composeColorWithOpacity(appearance.border, appearance.borderOpacity); }
  function computeShadowCss() {
    const size = appearance.shadowSize;
    if (size <= 0 || appearance.shadowOpacity <= 0) return 'none';
    return `0 ${Math.round(size * 0.25)}px ${size}px ${composeColorWithOpacity(appearance.shadowColor, appearance.shadowOpacity)}`;
  }
  function useCustomFoldIcon() { return Boolean(appearance.enabled && appearance.useCustomIcon); }

  function syncHeadingIcon(ref, open) {
    ref.icon.className = useCustomFoldIcon()
      ? `pfg-icon pfg-custom-icon fa-solid ${open ? 'fa-chevron-down' : 'fa-chevron-right'}`
      : `inline-drawer-icon fa-solid ${open ? 'fa-circle-chevron-up up' : 'fa-circle-chevron-down down'}`;
  }

  function applyAppearanceToDom() {
    const root = doc.documentElement;
    root.style.setProperty('--pfg-bg', computeBgCss());
    root.style.setProperty('--pfg-border-w', `${appearance.borderWidth}px`);
    root.style.setProperty('--pfg-border', computeBorderCss());
    root.style.setProperty('--pfg-radius', `${appearance.radius}px`);
    root.style.setProperty('--pfg-shadow', computeShadowCss());
    root.style.setProperty('--pfg-margin-block-end', `${appearance.marginBlockEnd}px`);
    if (list) {
      const customOn = mode && appearance.enabled;
      list.classList.toggle('pfg-custom', customOn);
      list.classList.toggle('pfg-use-bg', customOn && appearance.useBg);
      list.classList.toggle('pfg-use-border', customOn && appearance.useBorder);
      list.classList.toggle('pfg-use-radius', customOn && appearance.useRadius);
      list.classList.toggle('pfg-use-shadow', customOn && appearance.useShadow);
      list.classList.toggle('pfg-use-margin-end', mode && appearance.useMarginEnd);
    }
    for (const ref of headings.values()) syncHeadingIcon(ref, !!ref.open);
  }
  applyAppearanceToDom();

  // ── Sort lock & observer management ──
  function sortableInstance(node) { try { return host.jQuery?.(node).sortable('instance'); } catch { return null; } }
  function lockSort() {
    if (!list || !mode) return;
    const instance = sortableInstance(list);
    if (instance && sortState?.instance !== instance) {
      sortState = { node: list, instance, disabled: instance.options.disabled };
      host.jQuery(list).sortable('disable');
    }
  }
  function unlockSort() {
    if (!sortState) return;
    try {
      if (sortableInstance(sortState.node) === sortState.instance) {
        host.jQuery(sortState.node).sortable('option', 'disabled', sortState.disabled);
      }
    } catch {}
    sortState = null;
  }

  function findWatchRoot(targetList) {
    const pm = doc.getElementById('completion_prompt_manager');
    if (pm?.isConnected && (!targetList || pm.contains(targetList))) return pm;
    const panel = doc.getElementById('left-nav-panel');
    if (panel?.isConnected && (!targetList || panel.contains(targetList))) return panel;
    return null;
  }

  function attachObserver() {
    if (dead || !observer) return;
    observer.disconnect();
    observingBody = false;
    observedRoot = null;
    const root = findWatchRoot(list?.isConnected ? list : null);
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
    try { return fn(); } finally { attachObserver(); }
  }

  function bindPresetEvents() {
    if (eventsBound || dead) return;
    const c = getContext();
    if (!c?.eventSource?.on || !c?.eventTypes) return;
    const seen = new Set();
    for (const key of ['OAI_PRESET_CHANGED_AFTER', 'PRESET_CHANGED']) {
      const event = c.eventTypes[key];
      if (event && !seen.has(event)) {
        seen.add(event);
        const handler = () => schedule(80);
        c.eventSource.on(event, handler);
        unsub.push(() => c.eventSource.removeListener(event, handler));
      }
    }
    const settingsUpdated = c.eventTypes.SETTINGS_UPDATED;
    if (settingsUpdated) {
      const handler = () => scheduleCountRefresh(60);
      c.eventSource.on(settingsUpdated, handler);
      unsub.push(() => c.eventSource.removeListener(settingsUpdated, handler));
    }
    if (seen.size || settingsUpdated) eventsBound = true;
  }

  // ── Indexing, renaming & group toggle ──
  function cancelActiveRename(commit = false) {
    if (!activeRename) return;
    const finish = activeRename.finish;
    activeRename = null;
    finish(commit);
  }

  function clearDecoration(target = list) {
    cancelActiveRename(false);
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].classList.remove('pfg-hidden', 'pfg-member');
      nodes[i].style.removeProperty('--pfg-nesting');
    }
    if (target) {
      for (const child of Array.from(target.children)) {
        if (child.matches?.('li.pfg-heading[' + OWN + ']')) child.remove();
        else if (child.matches?.('li[data-pm-identifier]')) {
          child.classList.remove('pfg-hidden', 'pfg-member');
          child.style.removeProperty('--pfg-nesting');
        }
      }
      target.classList.remove('pfg-grouped', 'pfg-custom', 'pfg-use-bg', 'pfg-use-border', 'pfg-use-radius', 'pfg-use-shadow', 'pfg-use-margin-end');
    }
    nodeHiddenState = new Int8Array(nodes.length);
    for (const ref of headings.values()) ref.el.remove();
    headings.clear();
    unlockSort();
  }

  function setStatus(text) {
    if (statusTextEl && text !== lastStatusText) {
      lastStatusText = text;
      statusTextEl.textContent = text;
    }
    if (sourceBtn) {
      const show = mode && hasPresetMeta && !lastError;
      sourceBtn.classList.toggle('pfg-hidden', !show);
      if (show) {
        sourceBtn.textContent = usingPresetMeta ? '内置分组' : '常规分组';
        sourceBtn.setAttribute('aria-pressed', String(usingPresetMeta));
        sourceBtn.title = usingPresetMeta
          ? `当前：内置分组（${presetMetaSource || '预设内置分组'}），点击切换为常规分组`
          : `当前：常规分组（结构自动识别），点击切换为内置分组（${presetMetaSource || '预设内置分组'}）`;
      }
    }
  }

  function groupSearchString(g) {
    const custom = getCustomName(g.key);
    const autoLow = g.title.toLocaleLowerCase();
    return custom ? `${custom.toLocaleLowerCase()}\n${autoLow}` : autoLow;
  }

  function rebuildGroupIndex() {
    const n = rows.length, gLen = groups.length;
    rowLower = new Array(n);
    for (let i = 0; i < n; i++) rowLower[i] = rows[i].name.toLocaleLowerCase();

    groupLower = new Array(gLen);
    groupParentIdx = new Int32Array(gLen);
    const keyToIdx = new Map();
    topGroupCount = 0;
    subGroupCount = 0;
    for (let gi = 0; gi < gLen; gi++) {
      const g = groups[gi];
      groupLower[gi] = groupSearchString(g);
      keyToIdx.set(g.key, gi);
      const pIdx = g.parentKey ? (keyToIdx.get(g.parentKey) ?? -1) : -1;
      groupParentIdx[gi] = pIdx;
      if (pIdx === -1) topGroupCount++; else subGroupCount++;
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
    if (!ref?.el.isConnected || activeRename?.key === key) return;
    cancelActiveRename(true);

    const g = groups[ref.gi];
    if (!g) return;

    const input = own(el('input', undefined, 'pfg-rename-input'));
    input.type = 'text';
    input.value = getDisplayTitle(g);
    input.placeholder = `留空恢复默认：${g.title}`;
    input.setAttribute('aria-label', `重命名分组 ${g.title}`);

    const confirmBtn = own(el('span', undefined, 'pfg-rename-confirm fa-solid fa-check fa-xs'));
    confirmBtn.setAttribute('role', 'button');
    confirmBtn.tabIndex = 0;
    confirmBtn.title = '确定（Enter，留空恢复默认）';
    confirmBtn.setAttribute('aria-label', '确定重命名');

    const cancelBtn = own(el('span', undefined, 'pfg-rename-cancel fa-solid fa-xmark fa-xs'));
    cancelBtn.setAttribute('role', 'button');
    cancelBtn.tabIndex = 0;
    cancelBtn.title = '取消（Esc）';
    cancelBtn.setAttribute('aria-label', '取消重命名');

    let done = false, suppressBlur = false, suppressTimer = null;
    const armSuppress = () => {
      suppressBlur = true;
      if (suppressTimer !== null) host.clearTimeout(suppressTimer);
      suppressTimer = host.setTimeout(() => { suppressBlur = false; suppressTimer = null; }, 400);
    };

    const finish = commit => {
      if (done) return;
      done = true;
      if (suppressTimer !== null) { host.clearTimeout(suppressTimer); suppressTimer = null; }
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
        ref.button.setAttribute('aria-label', display);
        ref.renameBtn.setAttribute('aria-label', `重命名分组 ${display}`);
        groupLower[ref.gi] = groupSearchString(g);
        if (query.trim()) scheduleVisibility();
      }
      input.remove();
      confirmBtn.remove();
      cancelBtn.remove();
      ref.button.classList.remove('pfg-renaming');
      ref.label.classList.remove('pfg-hidden');
      ref.renameBtn.classList.remove('pfg-hidden');
      ref.groupToggleBtn?.classList.remove('pfg-hidden');
      ref.countEl.classList.remove('pfg-hidden');
    };

    for (const actionBtn of [confirmBtn, cancelBtn]) {
      listen(actionBtn, 'mousedown', e => { armSuppress(); e.preventDefault(); e.stopPropagation(); });
      listen(actionBtn, 'pointerdown', armSuppress, { passive: true });
      listen(actionBtn, 'touchstart', armSuppress, { passive: true });
    }
    listen(input, 'keydown', e => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
    });
    listen(input, 'blur', e => {
      if (suppressBlur || e.relatedTarget === confirmBtn || e.relatedTarget === cancelBtn) return;
      finish(true);
    });

    activeRename = { key, finish };
    ref.button.classList.add('pfg-renaming');
    ref.label.classList.add('pfg-hidden');
    ref.renameBtn.classList.add('pfg-hidden');
    ref.groupToggleBtn?.classList.add('pfg-hidden');
    ref.countEl.classList.add('pfg-hidden');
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
        if (p.order[i].identifier !== idList[i]) { match = false; break; }
      }
      if (match) return p;
    }
    return null;
  }

  function getNativeToggleBtn(node) {
    if (!node?.querySelector) return null;
    return node.querySelector('.prompt-manager-toggle-action') ||
      node.querySelector('.prompt_manager_prompt_controls .fa-toggle-on, .prompt_manager_prompt_controls .fa-toggle-off');
  }

  function syncNativeRowDom(node, enabled) {
    if (!node) return;
    node.classList.toggle('completion_prompt_manager_prompt_disabled', !enabled);
    const btn = getNativeToggleBtn(node);
    if (btn) {
      btn.classList.toggle('fa-toggle-on', enabled);
      btn.classList.toggle('fa-toggle-off', !enabled);
    }
  }

  function syncGroupToggle(ref, g, enabled, total) {
    const btn = ref?.groupToggleBtn;
    if (!btn) return;
    const on = enabled > 0;
    btn.classList.toggle('fa-toggle-on', on);
    btn.classList.toggle('fa-toggle-off', !on);
    btn.classList.toggle('pfg-on', on);
    btn.classList.toggle('pfg-off', !on);
    btn.setAttribute('aria-pressed', String(on));
    const saved = prefs().savedOn[g.key];
    const savedCount = Array.isArray(saved) ? saved.length : 0;
    btn.title = on
      ? `关闭整组（当前已启用 ${enabled}/${total} 条，再次开启时自动恢复）`
      : (savedCount > 0 ? `恢复上次启用的 ${savedCount} 条（按住 Shift 点击可全部开启）` : `开启整组全部 ${total} 条`);
    btn.setAttribute('aria-label', `${on ? '关闭' : '开启'}分组 ${getDisplayTitle(g)}`);
  }

  function toggleGroupEnabled(key, forceAll = false) {
    const ref = headings.get(key);
    if (!ref || !list) return;
    const g = groups[ref.gi];
    if (!g) return;

    const ctx = getContext();
    const profile = findActiveProfile(ctx?.chatCompletionSettings, rows.map(r => r.id));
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
    const targets = new Map();
    if (enabledIds.length > 0) {
      savedOnMap[key] = enabledIds;
      for (let k = 0; k < toggleable.length; k++) targets.set(toggleable[k], false);
    } else {
      const saved = Array.isArray(savedOnMap[key]) ? new Set(savedOnMap[key]) : null;
      let validSaved = 0;
      if (!forceAll && saved?.size) {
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
      if (Boolean(profile.order[idx]?.enabled) !== desired) toChange.push({ idx, desired });
    }
    if (!toChange.length) { updateHeadingCounts(); return; }

    // Batch-mutate first K-1 entries, then click native toggle on last entry so ST recounts & saves ONCE.
    let triggerIdx = -1;
    for (let i = toChange.length - 1; i >= 0; i--) {
      if (getNativeToggleBtn(nodes[toChange[i].idx])) { triggerIdx = i; break; }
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
      if (nativeBtn) nativeBtn.click();
      else {
        profile.order[last.idx].enabled = last.desired;
        rows[last.idx].enabled = last.desired;
        syncNativeRowDom(nodes[last.idx], last.desired);
        try { ctx?.saveSettingsDebounced?.(); } catch {}
      }
    } else {
      try { ctx?.saveSettingsDebounced?.(); } catch {}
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
    if (totalCountEl) totalCountEl.textContent = '';
  }

  function updateCounts() {
    if (totalCountEl) {
      let enabledTotal = 0;
      for (let i = 0; i < rows.length; i++) if (rows[i].enabled) enabledTotal++;
      totalCountEl.textContent = rows.length ? `启用 ${enabledTotal}/${rows.length}` : '';
    }
    updateHeadingCounts();
  }

  function updateHeadingCounts() {
    if (!mode || !headings.size) return;
    const prefix = computeEnabledPrefix();
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi], ref = headings.get(g.key);
      if (!ref) continue;
      const total = g.end - g.start + 1;
      const enabled = prefix[g.end + 1] - prefix[g.start];
      if (ref.enabled !== enabled || ref.total !== total) {
        ref.enabled = enabled;
        ref.total = total;
        ref.countSpan.textContent = `${enabled}/${total}`;
        ref.countEl.title = `${enabled} 条已启用 / 共 ${total} 条`;
      }
      syncGroupToggle(ref, g, enabled, total);
    }
  }

  // ── Visibility & heading mounting ──
  function applyVisibility() {
    if (!list) return;
    const state = prefs(), q = query.trim().toLocaleLowerCase();
    const n = nodes.length, gLen = groups.length;
    if (nodeHiddenState.length !== n) nodeHiddenState = new Int8Array(n).fill(-1);

    if (!mode) {
      for (let i = 0; i < n; i++) {
        if (nodeHiddenState[i] !== 0) {
          nodeHiddenState[i] = 0;
          nodes[i].classList.remove('pfg-hidden');
        }
      }
      setStatus(lastError || '原始列表 · 已恢复拖拽');
      return;
    }

    if (q) {
      const groupTitleMatch = new Uint8Array(gLen);
      for (let gi = 0; gi < gLen; gi++) {
        const pIdx = groupParentIdx[gi];
        groupTitleMatch[gi] = ((pIdx !== -1 && groupTitleMatch[pIdx]) || groupLower[gi].includes(q)) ? 1 : 0;
      }
      const matchPrefix = new Int32Array(n + 1);
      for (let i = 0; i < n; i++) {
        const owner = rowOwner[i];
        const matched = rowLower[i].includes(q) || (owner !== -1 && groupTitleMatch[owner] === 1);
        matchPrefix[i + 1] = matchPrefix[i] + (matched ? 1 : 0);
        const hide = matched ? 0 : 1;
        if (nodeHiddenState[i] !== hide) {
          nodeHiddenState[i] = hide;
          nodes[i].classList.toggle('pfg-hidden', hide === 1);
        }
      }
      for (let gi = 0; gi < gLen; gi++) {
        const g = groups[gi], ref = headings.get(g.key);
        if (!ref) continue;
        const hide = matchPrefix[g.end + 1] <= matchPrefix[g.start];
        if (ref.hidden !== hide) {
          ref.hidden = hide;
          ref.el.classList.toggle('pfg-hidden', hide);
        }
        if (ref.open !== true) {
          ref.open = true;
          ref.button.setAttribute('aria-expanded', 'true');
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
        groupEffClosed[gi] = (ancClosed || !state.open[groups[gi].key]) ? 1 : 0;
      }
      for (let i = 0; i < n; i++) {
        const owner = rowOwner[i];
        const hide = (owner !== -1 && groupEffClosed[owner] === 1) ? 1 : 0;
        if (nodeHiddenState[i] !== hide) {
          nodeHiddenState[i] = hide;
          nodes[i].classList.toggle('pfg-hidden', hide === 1);
        }
      }
      for (let gi = 0; gi < gLen; gi++) {
        const g = groups[gi], ref = headings.get(g.key);
        if (!ref) continue;
        const hide = groupAncClosed[gi] === 1;
        if (ref.hidden !== hide) {
          ref.hidden = hide;
          ref.el.classList.toggle('pfg-hidden', hide);
        }
        const open = !!state.open[g.key];
        if (ref.open !== open) {
          ref.open = open;
          ref.button.setAttribute('aria-expanded', String(open));
          syncHeadingIcon(ref, open);
        }
      }
    }

    const groupSummary = usingPresetMeta
      ? `预设内置分组 · ${topGroupCount} 个分区${subGroupCount ? `、${subGroupCount} 个子组` : ''}`
      : `识别 ${topGroupCount} 个分区、${subGroupCount} 个子组`;
    setStatus(lastError || `${groupSummary} · ${n} 条${q ? ' · 搜索临时展开' : ''} · 排序请切换原始列表`);
  }

  function scheduleVisibility() {
    if (dead || visRaf) return;
    const raf = host.requestAnimationFrame;
    visRaf = typeof raf === 'function'
      ? raf(() => { visRaf = 0; if (!dead) applyVisibility(); })
      : host.setTimeout(() => { visRaf = 0; if (!dead) applyVisibility(); }, 16);
  }

  function mountHeadings(repair = false) {
    if (!mode) return;
    lockSort();
    list.classList.add('pfg-grouped');
    applyAppearanceToDom();

    const n = nodes.length;
    nodeHiddenState = new Int8Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      const d = rowDepth[i];
      if (d >= 0) {
        nodes[i].classList.add('pfg-member');
        nodes[i].style.setProperty('--pfg-nesting', `${Math.min(d, 5) * 12}px`);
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
      if (repair) {
        const existing = headings.get(g.key);
        if (existing) {
          if (batchStart < 0) { batchStart = g.start; frag = doc.createDocumentFragment(); }
          frag.append(existing.el);
          if (groups[gi + 1]?.start !== g.start) flushBatch();
          continue;
        }
      }
      if (g.start !== batchStart) {
        flushBatch();
        batchStart = g.start;
        frag = doc.createDocumentFragment();
      }
      const display = getDisplayTitle(g);
      const heading = own(el('li', undefined, 'pfg-heading'));
      if (g.depth) heading.style.setProperty('--pfg-indent', `${Math.min(g.depth, 5) * 12}px`);

      const drawer = el('div', undefined, 'inline-drawer pfg-drawer');
      const button = el('div', undefined, 'inline-drawer-toggle inline-drawer-header userSettingsInnerExpandable pfg-toggle');
      button.setAttribute('role', 'button');
      button.tabIndex = 0;
      button.dataset.pfgKey = g.key;
      button.title = headingTooltip(g, display);
      button.setAttribute('aria-label', display);

      const label = el('b', undefined, 'pfg-label');
      const titleText = el('span', display, 'pfg-title');
      titleText.title = display;
      label.append(titleText);
      if (g.children.length) {
        const badge = el('small', `${g.levels}层 · ${g.children.length}子组`, 'pfg-levels');
        badge.title = `包含 ${g.children.length} 个直接子组，最深 ${g.levels} 层（含当前组）`;
        label.append(badge);
      }
      button.append(label);

      const total = g.end - g.start + 1;
      const enabled = enabledPrefix[g.end + 1] - enabledPrefix[g.start];

      const controls = el('span', undefined, 'pfg-controls');
      const renameBtn = el('span', undefined, 'pfg-rename fa-solid fa-pencil fa-xs');
      renameBtn.setAttribute('role', 'button');
      renameBtn.tabIndex = 0;
      renameBtn.dataset.pfgKey = g.key;
      renameBtn.title = '自定义分组名称（留空确定恢复默认）';
      renameBtn.setAttribute('aria-label', `重命名分组 ${display}`);

      const groupToggleBtn = el('span', undefined, 'pfg-group-toggle fa-solid');
      groupToggleBtn.setAttribute('role', 'button');
      groupToggleBtn.tabIndex = 0;
      groupToggleBtn.dataset.pfgKey = g.key;
      controls.append(renameBtn, groupToggleBtn);
      button.append(controls);

      const countEl = el('b', undefined, 'pfg-count');
      const countSpan = el('span', `${enabled}/${total}`);
      countEl.append(countSpan);
      countEl.title = `${enabled} 条已启用 / 共 ${total} 条`;
      button.append(countEl);

      const icon = el('div', undefined, useCustomFoldIcon()
        ? 'pfg-icon pfg-custom-icon fa-solid fa-chevron-right'
        : 'inline-drawer-icon fa-solid fa-circle-chevron-down down');
      icon.setAttribute('aria-hidden', 'true');
      button.append(icon);

      drawer.append(button);
      heading.append(drawer);
      frag.append(heading);

      const refObj = {
        gi, el: heading, button, label, titleText, controls, renameBtn,
        groupToggleBtn, icon, countEl, countSpan, enabled, total, open: null, hidden: null,
      };
      syncGroupToggle(refObj, g, enabled, total);
      headings.set(g.key, refObj);
    }
    flushBatch();
    updateCounts();
  }

  // ── Toolbar ──
  function removeToolbar() {
    toolbar?.remove();
    toolbar = statusTextEl = totalCountEl = sourceBtn = searchInput = modeBtn = null;
    bulkBtns = [];
    lastStatusText = '';
  }

  function buildToolbar() {
    if (toolbar?.isConnected && toolbar.nextElementSibling === list) return;
    if (toolbar) removeToolbar();

    toolbar = own(el('div', undefined, 'pfg-toolbar'));
    searchInput = el('input', undefined, 'text_pole');
    searchInput.placeholder = '搜索条目或分组名称';
    searchInput.setAttribute('aria-label', '搜索条目或分组名称');
    searchInput.value = query;
    listen(searchInput, 'input', () => { query = searchInput.value; scheduleVisibility(); });

    const bulk = open => {
      if (!mode) return;
      const openMap = prefs().open;
      for (let i = 0; i < groups.length; i++) openMap[groups[i].key] = open;
      scheduleSave();
      applyVisibility();
    };

    const makeIconBtn = (iconCls, label, onClick) => {
      const btn = el('button', undefined, 'menu_button pfg-bulk pfg-icon-btn');
      btn.type = 'button';
      btn.title = label;
      btn.setAttribute('aria-label', label);
      btn.append(el('i', undefined, iconCls));
      listen(btn, 'click', onClick);
      return btn;
    };

    const expand = makeIconBtn('fa-solid fa-angles-down', '全部展开', () => bulk(true));
    const collapse = makeIconBtn('fa-solid fa-angles-up', '全部折叠', () => bulk(false));
    bulkBtns = [expand, collapse];

    modeBtn = el('button', undefined, 'menu_button pfg-mode');
    modeBtn.type = 'button';
    listen(modeBtn, 'click', () => {
      mode = !mode;
      prefs().mode = mode;
      query = '';
      searchInput.value = '';
      scheduleSave();
      pauseObserve(() => { clearDecoration(); mountHeadings(); updateToolbar(); applyVisibility(); });
    });

    const scan = el('button', '重新识别', 'menu_button');
    scan.type = 'button';
    listen(scan, 'click', () => schedule(0, true));

    sourceBtn = el('button', '内置分组', 'menu_button pfg-source-btn pfg-hidden');
    sourceBtn.type = 'button';
    listen(sourceBtn, 'click', () => {
      if (!mode || !hasPresetMeta) return;
      prefs().source = usingPresetMeta ? 'auto' : 'preset';
      scheduleSave();
      schedule(0, true);
    });

    const appearanceBtn = el('button', '外观', 'menu_button pfg-appearance-btn');
    appearanceBtn.type = 'button';
    appearanceBtn.title = '打开折叠分组外观自定义弹窗';
    listen(appearanceBtn, 'click', openAppearancePopup);

    const actions = el('div', undefined, 'pfg-actions');
    actions.append(expand, collapse, modeBtn, scan, sourceBtn, appearanceBtn);

    const statusEl = el('div', undefined, 'pfg-status');
    statusTextEl = el('span', '', 'pfg-status-text');
    totalCountEl = el('b', '', 'pfg-total-count');
    statusEl.append(statusTextEl, totalCountEl);
    lastStatusText = '';

    toolbar.append(searchInput, actions, statusEl);
    list.before(toolbar);
  }

  function updateToolbar() {
    if (!toolbar) return;
    modeBtn.textContent = mode ? '原始列表' : '分组折叠';
    searchInput.disabled = !mode;
    for (let i = 0; i < bulkBtns.length; i++) bulkBtns[i].disabled = !mode;
  }

  // ── Native .popup appearance modal (lazy-built on first click) ──
  function updatePopupPreview() {
    if (!popupRefs || !popupEl?.isConnected) return;
    const r = popupRefs;
    const syncVal = (input, val) => { if (doc.activeElement !== input) input.value = String(val); };

    r.statusEl.textContent = appearance.enabled
      ? '当前模式：已启用自定义折叠分组外观（未勾选的子项仍继承主题 .inline-drawer-header）'
      : '当前模式：默认主题样式（完全使用当前主题自带的 .inline-drawer-header 外观与折叠图标）';

    r.enableCb.checked = appearance.enabled;
    r.customBody.classList.toggle('pfg-disabled', !appearance.enabled);

    r.bgCb.checked = appearance.useBg;
    r.bgBody.classList.toggle('pfg-disabled', !appearance.useBg);
    syncVal(r.bgText, appearance.bg);
    r.bgPick.value = cssColorToHex(appearance.bg, '#222624');
    r.bgAlphaRange.value = String(appearance.bgOpacity);
    syncVal(r.bgAlphaNum, appearance.bgOpacity);

    r.borderCb.checked = appearance.useBorder;
    r.borderBody.classList.toggle('pfg-disabled', !appearance.useBorder);
    syncVal(r.borderWidthNum, appearance.borderWidth);
    syncVal(r.borderText, appearance.border);
    r.borderPick.value = cssColorToHex(appearance.border, '#666666');
    r.borderAlphaRange.value = String(appearance.borderOpacity);
    syncVal(r.borderAlphaNum, appearance.borderOpacity);

    r.radiusCb.checked = appearance.useRadius;
    r.radiusRow.classList.toggle('pfg-disabled', !appearance.useRadius);
    r.radiusRange.value = String(appearance.radius);
    syncVal(r.radiusNum, appearance.radius);

    r.shadowCb.checked = appearance.useShadow;
    r.shadowBody.classList.toggle('pfg-disabled', !appearance.useShadow);
    r.shadowRange.value = String(appearance.shadowSize);
    syncVal(r.shadowNum, appearance.shadowSize);
    syncVal(r.shadowText, appearance.shadowColor);
    r.shadowPick.value = cssColorToHex(appearance.shadowColor, '#000000');
    r.shadowAlphaRange.value = String(appearance.shadowOpacity);
    syncVal(r.shadowAlphaNum, appearance.shadowOpacity);

    r.marginEndCb.checked = appearance.useMarginEnd;
    r.marginEndRow.classList.toggle('pfg-disabled', !appearance.useMarginEnd);
    r.marginEndRange.value = String(appearance.marginBlockEnd);
    syncVal(r.marginEndNum, appearance.marginBlockEnd);

    r.iconCb.checked = appearance.useCustomIcon;

    const customBg = appearance.enabled && appearance.useBg;
    const customBorder = appearance.enabled && appearance.useBorder;
    const customRadius = appearance.enabled && appearance.useRadius;
    const customShadow = appearance.enabled && appearance.useShadow;

    r.previewToggle.classList.toggle('pfg-custom', appearance.enabled);
    r.previewToggle.style.background = customBg ? computeBgCss() : '';
    r.previewToggle.style.backgroundImage = customBg ? 'none' : '';
    r.previewToggle.style.border = customBorder ? `${appearance.borderWidth}px solid ${computeBorderCss()}` : '';
    r.previewToggle.style.borderRadius = customRadius ? `${appearance.radius}px` : '';
    r.previewToggle.style.boxShadow = customShadow ? computeShadowCss() : '';
    r.previewToggle.style.marginBlockEnd = appearance.useMarginEnd ? `${appearance.marginBlockEnd}px` : '';

    r.previewIcon.className = useCustomFoldIcon()
      ? `pfg-custom-icon fa-solid ${previewOpen ? 'fa-chevron-down' : 'fa-chevron-right'}`
      : `inline-drawer-icon fa-solid ${previewOpen ? 'fa-circle-chevron-up up' : 'fa-circle-chevron-down down'}`;
    if (r.previewStateHint) {
      r.previewStateHint.textContent = previewOpen ? '点击切换预览（当前：展开）' : '点击切换预览（当前：折叠）';
    }
  }

  function closeAppearancePopup() {
    if (!popupEl) return;
    if (popupEl.open) {
      try { popupEl.close(); } catch { popupEl.removeAttribute('open'); }
    }
    if (popupEl.isConnected) popupEl.remove();
  }

  function buildAppearancePopup() {
    const dialog = own(el('dialog', undefined, 'popup popup--animation-fast pfg-popup'));
    dialog.id = POPUP_ID;
    dialog.setAttribute('aria-label', '预设分组·外观设置');

    dialog.innerHTML = `
      <div class="popup-body pfg-popup-body">
        <div class="pfg-popup-head">
          <h3 class="pfg-popup-title">预设分组·外观设置</h3>
          <button type="button" class="menu_button pfg-popup-x" data-pfg="closeX" title="关闭" aria-label="关闭"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>

        <div class="pfg-preview-wrap">
          <div class="pfg-preview-head">
            <span>实时外观预览</span>
            <span data-pfg="previewStateHint"></span>
          </div>
          <div class="pfg-preview-stack">
            <div class="inline-drawer-header userSettingsInnerExpandable pfg-preview-toggle" data-pfg="previewToggle" role="button" tabindex="0">
              <span class="pfg-preview-title">示例分组 · 文风<small class="pfg-preview-badge">2层 · 1子组</small></span>
              <span class="pfg-preview-controls">
                <span class="pfg-prev-pen fa-solid fa-pencil fa-xs" style="opacity:.65;"></span>
                <span class="pfg-prev-tog fa-solid fa-toggle-on" style="opacity:.9;"></span>
              </span>
              <span class="pfg-preview-count">11/19</span>
              <span data-pfg="previewIcon"></span>
            </div>
            <div class="pfg-preview-next">
              <span>示例原始条目（用于对照对齐与下间距）</span>
              <span class="pfg-preview-controls">
                <span class="fa-solid fa-link-slash fa-xs" style="opacity:.65;"></span>
                <span class="fa-solid fa-pencil fa-xs" style="opacity:.65;"></span>
                <span class="fa-solid fa-toggle-on" style="opacity:.85;"></span>
              </span>
              <span class="pfg-preview-count">146</span>
            </div>
          </div>
        </div>

        <div class="popup-content pfg-popup-content">
          <div class="pfg-panel-status" data-pfg="status"></div>

          <div class="pfg-section">
            <div class="pfg-section-title">通用间距（默认主题 / 自定义外观均生效）</div>
            <p class="pfg-hint">可单独调整折叠分组的 margin-block-end，适配不同 UI 主题下的 .inline-drawer-header 下间距。</p>
            <label class="checkbox_label">
              <input type="checkbox" data-pfg="useMarginEnd">
              <span>自定义下间距（margin-block-end）</span>
            </label>
            <div class="pfg-field-row" data-pfg="marginEndRow">
              <input type="range" class="pfg-range" min="-12" max="32" step="1" data-pfg="marginEndRange">
              <input type="number" class="text_pole pfg-num-input" min="-12" max="32" step="1" data-pfg="marginEndNum">
              <span>px</span>
              <button type="button" class="menu_button pfg-mini-btn" data-pfg="marginEndReset" title="恢复默认下间距（0px）" aria-label="恢复默认下间距（0px）">${RESET_SVG}</button>
            </div>
          </div>

          <div class="pfg-section">
            <label class="checkbox_label">
              <input type="checkbox" data-pfg="enabled">
              <span>启用自定义折叠分组外观（关闭则使用主题自带 .inline-drawer-header）</span>
            </label>
          </div>

          <div class="pfg-sub-group" data-pfg="customBody">
            <div class="pfg-section">
              <div class="pfg-section-title">底色 / 边框 / 圆角 / 阴影</div>
              <p class="pfg-hint">开启自定义外观时启用「左折叠图标 + 原生三列网格对齐（4fr / 80px / 45px）」，禁用前后伪元素与主题文字滤镜；关闭时完全保持原主题样式。</p>

              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useBg">
                <span>自定义底色</span>
              </label>
              <div class="pfg-sub-group" data-pfg="bgBody">
                <div class="pfg-field-row">
                  <input type="color" class="pfg-color-pick" data-pfg="bgPick" title="选择底色">
                  <input type="text" class="text_pole pfg-text-input" data-pfg="bgText" spellcheck="false" placeholder="var(--SmartThemeBlurTintColor)">
                  <button type="button" class="menu_button pfg-mini-btn" data-pfg="bgReset" title="恢复默认底色与透明度" aria-label="恢复默认底色与透明度">${RESET_SVG}</button>
                </div>
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">透明度</span>
                  <input type="range" class="pfg-range" min="0" max="100" step="1" data-pfg="bgAlphaRange">
                  <input type="number" class="text_pole pfg-num-input" min="0" max="100" step="1" data-pfg="bgAlphaNum">
                  <span>%</span>
                </div>
              </div>

              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useBorder">
                <span>自定义边框</span>
              </label>
              <div class="pfg-sub-group" data-pfg="borderBody">
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">粗细</span>
                  <input type="number" class="text_pole pfg-num-input" min="0" max="6" step="1" data-pfg="borderWidthNum">
                  <span>px（0 可隐藏边框）</span>
                </div>
                <div class="pfg-field-row">
                  <input type="color" class="pfg-color-pick" data-pfg="borderPick" title="选择边框颜色">
                  <input type="text" class="text_pole pfg-text-input" data-pfg="borderText" spellcheck="false" placeholder="var(--SmartThemeBorderColor)">
                  <button type="button" class="menu_button pfg-mini-btn" data-pfg="borderReset" title="恢复默认边框设置" aria-label="恢复默认边框设置">${RESET_SVG}</button>
                </div>
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">透明度</span>
                  <input type="range" class="pfg-range" min="0" max="100" step="1" data-pfg="borderAlphaRange">
                  <input type="number" class="text_pole pfg-num-input" min="0" max="100" step="1" data-pfg="borderAlphaNum">
                  <span>%</span>
                </div>
              </div>

              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useRadius">
                <span>自定义圆角</span>
              </label>
              <div class="pfg-field-row" data-pfg="radiusRow">
                <input type="range" class="pfg-range" min="0" max="40" step="1" data-pfg="radiusRange">
                <input type="number" class="text_pole pfg-num-input" min="0" max="40" step="1" data-pfg="radiusNum">
                <span>px</span>
              </div>

              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useShadow">
                <span>自定义阴影（关闭则保留主题原样）</span>
              </label>
              <div class="pfg-sub-group" data-pfg="shadowBody">
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">扩散</span>
                  <input type="range" class="pfg-range" min="0" max="48" step="1" data-pfg="shadowRange">
                  <input type="number" class="text_pole pfg-num-input" min="0" max="48" step="1" data-pfg="shadowNum">
                  <span>px</span>
                </div>
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">颜色</span>
                  <input type="color" class="pfg-color-pick" data-pfg="shadowPick" title="选择阴影颜色">
                  <input type="text" class="text_pole pfg-text-input" data-pfg="shadowText" spellcheck="false" placeholder="var(--SmartThemeShadowColor, rgba(0, 0, 0, 0.25))">
                  <button type="button" class="menu_button pfg-mini-btn" data-pfg="shadowReset" title="恢复默认阴影设置" aria-label="恢复默认阴影设置">${RESET_SVG}</button>
                </div>
                <div class="pfg-field-row">
                  <span class="pfg-sub-label">透明度</span>
                  <input type="range" class="pfg-range" min="0" max="100" step="1" data-pfg="shadowAlphaRange">
                  <input type="number" class="text_pole pfg-num-input" min="0" max="100" step="1" data-pfg="shadowAlphaNum">
                  <span>%</span>
                </div>
              </div>
            </div>

            <div class="pfg-section">
              <div class="pfg-section-title">折叠图标</div>
              <label class="checkbox_label">
                <input type="checkbox" data-pfg="useCustomIcon">
                <span>使用 Font Awesome 右 / 下图标（<i class="fa-solid fa-chevron-right" style="font-size:12px;"></i> 折叠 / <i class="fa-solid fa-chevron-down" style="font-size:12px;"></i> 展开，位于最左侧，字号 clamp(12px, 0.95em, 14px)）</span>
              </label>
            </div>
          </div>
        </div>

        <div class="popup-controls pfg-popup-controls">
          <button type="button" class="menu_button interactable" data-pfg="resetAll">恢复默认外观</button>
          <button type="button" class="popup-button-ok menu_button menu_button_default interactable" data-pfg="closeOk">完成</button>
        </div>
      </div>
    `;

    const q = name => dialog.querySelector(`[data-pfg="${name}"]`);
    popupRefs = {
      statusEl: q('status'), enableCb: q('enabled'), customBody: q('customBody'),
      bgCb: q('useBg'), bgBody: q('bgBody'), bgPick: q('bgPick'), bgText: q('bgText'), bgReset: q('bgReset'), bgAlphaRange: q('bgAlphaRange'), bgAlphaNum: q('bgAlphaNum'),
      borderCb: q('useBorder'), borderBody: q('borderBody'), borderWidthNum: q('borderWidthNum'), borderPick: q('borderPick'), borderText: q('borderText'), borderReset: q('borderReset'), borderAlphaRange: q('borderAlphaRange'), borderAlphaNum: q('borderAlphaNum'),
      radiusCb: q('useRadius'), radiusRow: q('radiusRow'), radiusRange: q('radiusRange'), radiusNum: q('radiusNum'),
      shadowCb: q('useShadow'), shadowBody: q('shadowBody'), shadowRange: q('shadowRange'), shadowNum: q('shadowNum'), shadowPick: q('shadowPick'), shadowText: q('shadowText'), shadowReset: q('shadowReset'), shadowAlphaRange: q('shadowAlphaRange'), shadowAlphaNum: q('shadowAlphaNum'),
      marginEndCb: q('useMarginEnd'), marginEndRow: q('marginEndRow'), marginEndRange: q('marginEndRange'), marginEndNum: q('marginEndNum'), marginEndReset: q('marginEndReset'),
      iconCb: q('useCustomIcon'),
      previewToggle: q('previewToggle'), previewIcon: q('previewIcon'), previewStateHint: q('previewStateHint'),
      resetAll: q('resetAll'), closeX: q('closeX'), closeOk: q('closeOk'),
    };

    const bindCheckbox = (cbEl, key) => {
      listen(cbEl, 'change', () => { appearance[key] = cbEl.checked; saveAppearance(true); });
    };

    const bindNumberControl = (key, min, max, numEl, rangeEl = null) => {
      if (rangeEl) {
        listen(rangeEl, 'input', () => {
          appearance[key] = clampNumber(rangeEl.value, min, max, DEFAULT_APPEARANCE[key]);
          numEl.value = String(appearance[key]);
          saveAppearance(false);
        });
        listen(rangeEl, 'change', () => saveAppearance(true));
      }
      listen(numEl, 'input', () => {
        const n = Number(numEl.value);
        if (!Number.isFinite(n)) return;
        appearance[key] = clampNumber(n, min, max, DEFAULT_APPEARANCE[key]);
        if (rangeEl) rangeEl.value = String(appearance[key]);
        applyAppearanceToDom();
        updatePopupPreview();
      });
      listen(numEl, 'change', () => {
        appearance[key] = clampNumber(numEl.value, min, max, DEFAULT_APPEARANCE[key]);
        saveAppearance(true);
      });
    };

    const bindColorField = (pickEl, textEl, resetEl, colorKey, alphaKey) => {
      listen(textEl, 'input', () => {
        const candidate = sanitizeCssValue(textEl.value, '');
        if (!candidate) return;
        appearance[colorKey] = candidate;
        const parsed = extractExplicitOpacity(candidate);
        if (parsed !== null) appearance[alphaKey] = parsed;
        applyAppearanceToDom();
        updatePopupPreview();
      });
      listen(textEl, 'change', () => {
        appearance[colorKey] = sanitizeCssValue(textEl.value, DEFAULT_APPEARANCE[colorKey]);
        const parsed = extractExplicitOpacity(appearance[colorKey]);
        if (parsed !== null) appearance[alphaKey] = parsed;
        saveAppearance(true);
      });
      listen(pickEl, 'input', () => {
        appearance[colorKey] = pickEl.value;
        textEl.value = appearance[colorKey];
        saveAppearance(false);
      });
      listen(pickEl, 'change', () => saveAppearance(true));
      listen(resetEl, 'click', () => {
        appearance[colorKey] = DEFAULT_APPEARANCE[colorKey];
        appearance[alphaKey] = DEFAULT_APPEARANCE[alphaKey];
        if (colorKey === 'border') appearance.borderWidth = DEFAULT_APPEARANCE.borderWidth;
        if (colorKey === 'shadowColor') appearance.shadowSize = DEFAULT_APPEARANCE.shadowSize;
        textEl.value = appearance[colorKey];
        saveAppearance(true);
      });
    };

    bindCheckbox(popupRefs.enableCb, 'enabled');
    bindCheckbox(popupRefs.bgCb, 'useBg');
    bindCheckbox(popupRefs.borderCb, 'useBorder');
    bindCheckbox(popupRefs.radiusCb, 'useRadius');
    bindCheckbox(popupRefs.shadowCb, 'useShadow');
    bindCheckbox(popupRefs.marginEndCb, 'useMarginEnd');
    bindCheckbox(popupRefs.iconCb, 'useCustomIcon');

    bindColorField(popupRefs.bgPick, popupRefs.bgText, popupRefs.bgReset, 'bg', 'bgOpacity');
    bindNumberControl('bgOpacity', 0, 100, popupRefs.bgAlphaNum, popupRefs.bgAlphaRange);

    bindNumberControl('borderWidth', 0, 6, popupRefs.borderWidthNum);
    bindColorField(popupRefs.borderPick, popupRefs.borderText, popupRefs.borderReset, 'border', 'borderOpacity');
    bindNumberControl('borderOpacity', 0, 100, popupRefs.borderAlphaNum, popupRefs.borderAlphaRange);

    bindNumberControl('radius', 0, 40, popupRefs.radiusNum, popupRefs.radiusRange);

    bindNumberControl('shadowSize', 0, 48, popupRefs.shadowNum, popupRefs.shadowRange);
    bindColorField(popupRefs.shadowPick, popupRefs.shadowText, popupRefs.shadowReset, 'shadowColor', 'shadowOpacity');
    bindNumberControl('shadowOpacity', 0, 100, popupRefs.shadowAlphaNum, popupRefs.shadowAlphaRange);

    bindNumberControl('marginBlockEnd', -12, 32, popupRefs.marginEndNum, popupRefs.marginEndRange);
    listen(popupRefs.marginEndReset, 'click', () => {
      appearance.marginBlockEnd = DEFAULT_APPEARANCE.marginBlockEnd;
      saveAppearance(true);
    });

    listen(popupRefs.previewToggle, 'click', () => { previewOpen = !previewOpen; updatePopupPreview(); });
    listen(popupRefs.previewToggle, 'keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); previewOpen = !previewOpen; updatePopupPreview(); }
    });
    listen(popupRefs.resetAll, 'click', () => { appearance = { ...DEFAULT_APPEARANCE }; saveAppearance(true); });
    listen(popupRefs.closeX, 'click', closeAppearancePopup);
    listen(popupRefs.closeOk, 'click', closeAppearancePopup);
    listen(dialog, 'click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeAppearancePopup();
    });
    listen(dialog, 'close', () => { if (dialog.isConnected) dialog.remove(); });

    return dialog;
  }

  function syncAppearanceFromST() {
    if (dead) return;
    const stData = getContext()?.extensionSettings?.[ST_SETTINGS_KEY];
    if (stData && typeof stData === 'object') {
      appearance = normalizeAppearance({ ...appearance, ...stData });
      preferences.appearance = { ...appearance };
      try { host.localStorage?.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance)); } catch {}
      applyAppearanceToDom();
      updatePopupPreview();
    }
  }

  function openAppearancePopup() {
    if (dead) return;
    colorHexCache.clear();
    const stale = doc.getElementById(POPUP_ID);
    if (stale && stale !== popupEl) stale.remove();
    if (!popupEl) popupEl = buildAppearancePopup();
    if (!popupEl.isConnected) (doc.body || doc.documentElement).append(popupEl);
    updatePopupPreview();
    if (!popupEl.open) {
      try { popupEl.showModal(); } catch { popupEl.setAttribute('open', ''); }
    }
  }

  // ── Preset reading & built-in group metadata ──
  function parseGroupContainer(container, sourceLabel) {
    if (!container || typeof container !== 'object') return null;
    const rawGroups = container.groups;
    if (!Array.isArray(rawGroups) || !rawGroups.length) return null;

    const groupNames = new Map();
    for (let i = 0; i < rawGroups.length; i++) {
      const g = rawGroups[i];
      if (!g || typeof g !== 'object') continue;
      const gid = g.id ?? g.groupId ?? g.key;
      const gname = typeof g.name === 'string' ? g.name.trim() : (typeof g.title === 'string' ? g.title.trim() : '');
      if (gid !== undefined && gid !== null && String(gid) !== '__ungrouped' && gname) {
        groupNames.set(String(gid), gname);
      }
    }
    if (!groupNames.size) return null;

    const promptToGroup = new Map();
    const rawPrompts = container.prompts;
    if (rawPrompts && typeof rawPrompts === 'object' && !Array.isArray(rawPrompts)) {
      const entries = Object.entries(rawPrompts);
      for (let i = 0; i < entries.length; i++) {
        const pid = entries[i][0], val = entries[i][1];
        const gid = typeof val === 'string' ? val : (val && typeof val === 'object' ? (val.groupId ?? val.group ?? val.id) : null);
        if (gid !== undefined && gid !== null && groupNames.has(String(gid))) {
          promptToGroup.set(String(pid), String(gid));
        }
      }
    } else {
      for (let i = 0; i < rawGroups.length; i++) {
        const g = rawGroups[i];
        const gid = g?.id ?? g?.groupId ?? g?.key;
        const members = g?.prompts || g?.identifiers || g?.items || g?.members;
        if (gid !== undefined && gid !== null && groupNames.has(String(gid)) && Array.isArray(members)) {
          for (let j = 0; j < members.length; j++) {
            const m = members[j];
            const pid = typeof m === 'string' ? m : m?.identifier;
            if (pid) promptToGroup.set(String(pid), String(gid));
          }
        }
      }
    }
    return promptToGroup.size ? { sourceName: sourceLabel, groupNames, promptToGroup } : null;
  }

  function extractFromExtensions(ext) {
    if (!ext || typeof ext !== 'object') return null;
    if (ext.baibaiToolkit?.presetPromptGroups) {
      const parsed = parseGroupContainer(ext.baibaiToolkit.presetPromptGroups, '预设内置分组（白白工具箱）');
      if (parsed) return parsed;
    }
    if (ext.presetPromptGroups) {
      const parsed = parseGroupContainer(ext.presetPromptGroups, '预设内置分组');
      if (parsed) return parsed;
    }
    for (const [extKey, extVal] of Object.entries(ext)) {
      if (!extVal || typeof extVal !== 'object' || extKey === 'baibaiToolkit') continue;
      for (const subKey of ['presetPromptGroups', 'promptGroups', 'promptManagerGroups']) {
        if (extVal[subKey]) {
          const parsed = parseGroupContainer(extVal[subKey], `预设内置分组（${extKey}）`);
          if (parsed) return parsed;
        }
      }
    }
    return null;
  }

  function validatePresetMeta(meta, data, strict) {
    if (!meta) return false;
    let totalMatched = 0, customMatched = 0;
    const matchedGroups = new Set();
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
    return strict ? (customMatched >= 2 || totalMatched >= Math.max(3, Math.ceil(data.length * 0.35))) : true;
  }

  function readPresetGroupMeta(pm, settings, presetName, data) {
    const rawCandidates = [];
    const pushUnique = p => { if (p && typeof p === 'object' && !rawCandidates.includes(p)) rawCandidates.push(p); };
    if (pm && presetName) {
      try { pushUnique(pm.getCompletionPresetByName?.(presetName)); } catch {}
      try { pushUnique(pm.getPresetSettings?.(presetName)); } catch {}
      try {
        const listInfo = pm.getPresetList?.();
        if (listInfo?.presets) {
          const names = listInfo.preset_names;
          const idx = Array.isArray(names) ? names.indexOf(presetName) : (names && typeof names === 'object' ? names[presetName] : -1);
          if (idx !== undefined && idx !== -1 && idx !== null) pushUnique(listInfo.presets[idx]);
        }
      } catch {}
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
    if (!meta) return '';
    const parts = [meta.sourceName];
    for (let i = 0; i < data.length; i++) {
      const gid = meta.promptToGroup.get(data[i].id) || '';
      parts.push(gid ? `${gid}:${meta.groupNames.get(gid) || ''}` : '');
    }
    return parts.join('|');
  }

  function readRows(target) {
    const ctx = getContext();
    const settings = ctx?.chatCompletionSettings;
    if (!settings || !Array.isArray(settings.prompts)) throw Error('等待当前预设数据');

    const children = target.children;
    const native = [], ids = [], idSet = new Set();
    for (let i = 0; i < children.length; i++) {
      const n = children[i];
      if (n.tagName === 'LI' && n.hasAttribute('data-pm-identifier')) {
        const id = n.dataset.pmIdentifier;
        if (idSet.has(id)) throw Error('检测到重复条目标识，已保留原始列表');
        idSet.add(id);
        ids.push(id);
        native.push(n);
      }
    }
    if (!native.length) throw Error('等待提示词列表绘制完成');

    const profile = findActiveProfile(settings, ids);
    if (!profile) throw Error('列表与预设排列不一致，已保留原始列表');

    const defs = new Map();
    for (let i = 0; i < settings.prompts.length; i++) defs.set(settings.prompts[i].identifier, settings.prompts[i]);

    const data = new Array(profile.order.length);
    for (let i = 0; i < profile.order.length; i++) {
      const o = profile.order[i], p = defs.get(o.identifier);
      if (!p) throw Error('条目定义缺失');
      data[i] = {
        id: o.identifier,
        name: String(p.name || '未命名'),
        content: String(p.content || ''),
        enabled: !!o.enabled,
        marker: !!p.marker,
      };
    }

    const pm = ctx.getPresetManager?.('openai');
    const name = pm?.getSelectedPresetName?.() || '当前预设';
    const presetMeta = readPresetGroupMeta(pm, settings, name, data);
    const metaSig = buildMetaSignature(data, presetMeta);
    return { native, data, key: JSON.stringify([name, String(profile.character_id)]), presetMeta, metaSig };
  }

  // ── Cache comparison & delegated list listeners ──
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

  function currentListIsIntact(target = list, expectedNative = nodes) {
    if (!target || !target.isConnected) return false;
    const liveNative = Array.from(target.children).filter(node => node.matches?.('li[data-pm-identifier]'));
    if (!sameNodeList(liveNative, expectedNative)) return false;
    if (!mode) return headings.size === 0 && !target.classList.contains('pfg-grouped');
    if (headings.size !== groups.length || !target.classList.contains('pfg-grouped')) return false;
    for (const ref of headings.values()) if (ref.el.parentNode !== target) return false;
    return true;
  }

  function dispatchListAction(event, target) {
    const t = event.target;
    const confirmEl = t?.closest?.('.pfg-rename-confirm');
    if (confirmEl && target.contains(confirmEl)) {
      event.preventDefault(); event.stopPropagation();
      cancelActiveRename(true);
      return;
    }
    const cancelEl = t?.closest?.('.pfg-rename-cancel');
    if (cancelEl && target.contains(cancelEl)) {
      event.preventDefault(); event.stopPropagation();
      cancelActiveRename(false);
      return;
    }
    const toggleEl = t?.closest?.('.pfg-group-toggle');
    if (toggleEl && target.contains(toggleEl)) {
      const key = toggleEl.dataset.pfgKey;
      if (key) {
        event.preventDefault(); event.stopPropagation();
        toggleGroupEnabled(key, !!event.shiftKey);
      }
      return;
    }
    const renameEl = t?.closest?.('.pfg-rename');
    if (renameEl && target.contains(renameEl)) {
      const key = renameEl.dataset.pfgKey;
      if (key) {
        event.preventDefault(); event.stopPropagation();
        startRename(key);
      }
      return;
    }
    const btn = t?.closest?.('.pfg-toggle');
    if (!btn || !target.contains(btn)) return;
    const key = btn.dataset.pfgKey;
    if (!key) return;
    event.preventDefault(); event.stopPropagation();
    if (activeRename?.key === key) return;
    prefs().open[key] = !prefs().open[key];
    scheduleSave();
    applyVisibility();
  }

  function bindListListeners(target) {
    listLife?.abort();
    listLife = new host.AbortController();
    const signal = listLife.signal;

    let lastLockStamp = -1;
    const blockDrag = e => {
      if (!mode || e.target?.closest?.('.pfg-rename-input, .pfg-rename-confirm, .pfg-rename-cancel')) return;
      if (e.timeStamp !== lastLockStamp && Math.abs(e.timeStamp - lastLockStamp) > 50) {
        lastLockStamp = e.timeStamp;
        lockSort();
      }
      e.stopPropagation();
    };
    for (const ev of ['mousedown', 'touchstart', 'pointerdown']) {
      listen(target, ev, blockDrag, { capture: true, passive: true, signal });
    }

    listen(target, 'click', event => {
      if (!mode) return;
      if (event.target?.closest?.('.pfg-rename-input')) { event.stopPropagation(); return; }
      dispatchListAction(event, target);
    }, { capture: true, signal });

    listen(target, 'change', () => scheduleCountRefresh(40), { signal });

    listen(target, 'keydown', event => {
      if (!mode || event.target?.closest?.('.pfg-rename-input')) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      dispatchListAction(event, target);
    }, { signal });
  }

  // ── Main refresh cycle & observer ──
  function refresh() {
    timer = null;
    const force = pendingForce;
    pendingForce = false;
    if (dead) return;

    bindPresetEvents();
    let needTransientRetry = false;

    pauseObserve(() => {
      const target = doc.getElementById('completion_prompt_manager_list');
      if (!target) {
        clearDecoration();
        listLife?.abort();
        removeToolbar();
        list = null;
        hasAnalyzed = false;
        return;
      }

      const changed = target !== list;
      if (changed) {
        clearDecoration();
        removeToolbar();
        list = target;
        bindListListeners(list);
      }

      try {
        const snapshot = readRows(target);
        transientRetries = 0;
        const presetPrefs = preferences.presets[snapshot.key];
        const nextMode = presetPrefs?.mode !== false;
        const nextHasMeta = !!snapshot.presetMeta;
        const nextSourcePref = presetPrefs?.source === 'auto' ? 'auto' : 'preset';
        const nextUseMeta = nextHasMeta && nextSourcePref === 'preset';

        const structureUnchanged = !force && hasAnalyzed && !lastError &&
          snapshot.key === currentKey &&
          sameStructure(rows, snapshot.data) &&
          snapshot.metaSig === lastMetaSig &&
          nextSourcePref === lastSourcePref;
        const canReuseDom = structureUnchanged && !changed &&
          nextMode === mode && currentListIsIntact(target, snapshot.native);

        if (canReuseDom) {
          const needToolbarSync = !toolbar?.isConnected || toolbar.nextElementSibling !== list;
          rows = snapshot.data;
          buildToolbar();
          if (needToolbarSync) {
            searchInput.value = query;
            updateToolbar();
            applyVisibility();
          }
          updateCounts();
          if (mode) lockSort();
          return;
        }

        const repair = nextMode && structureUnchanged && !changed &&
          nextMode === mode && headings.size === groups.length;
        if (repair) {
          const live = new Set(snapshot.native);
          const owned = new Set(Array.from(headings.values(), ref => ref.el));
          for (let i = 0; i < nodes.length; i++) {
            if (!live.has(nodes[i])) {
              nodes[i].classList.remove('pfg-hidden', 'pfg-member');
              nodes[i].style.removeProperty('--pfg-nesting');
            }
          }
          for (const node of target.querySelectorAll('li.pfg-heading[' + OWN + ']')) {
            if (!owned.has(node)) node.remove();
          }
        } else if (!changed) {
          clearDecoration(target);
        }

        if (snapshot.key !== currentKey) { currentKey = snapshot.key; query = ''; }
        nodes = snapshot.native;
        rows = snapshot.data;
        mode = prefs().mode !== false;
        hasPresetMeta = nextHasMeta;
        usingPresetMeta = nextUseMeta;
        presetMetaSource = snapshot.presetMeta?.sourceName || '';
        lastMetaSig = snapshot.metaSig;
        lastSourcePref = nextSourcePref;

        if (!structureUnchanged) {
          const cached = analysisCache.get(snapshot.key);
          const hit = !force && cached && sameStructure(rows, cached.data) &&
            cached.metaSig === snapshot.metaSig && cached.sourcePref === nextSourcePref;
          groups = hit
            ? cached.groups
            : (usingPresetMeta
              ? core.analyzeWithPresetGroups(rows, snapshot.presetMeta)
              : core.analyze(rows)).groups;
          analysisCache.delete(snapshot.key);
          analysisCache.set(snapshot.key, {
            data: rows, metaSig: snapshot.metaSig, sourcePref: nextSourcePref, groups,
          });
          if (analysisCache.size > 2) analysisCache.delete(analysisCache.keys().next().value);
          hasAnalyzed = true;
          rebuildGroupIndex();
        }

        lastError = '';
        buildToolbar();
        searchInput.value = query;
        mountHeadings(repair);
        updateToolbar();
        applyVisibility();
        updateCounts();
      } catch (error) {
        if (!currentListIsIntact(target)) clearDecoration(target);
        nodes = [];
        rows = [];
        groups = [];
        hasAnalyzed = false;
        hasPresetMeta = false;
        usingPresetMeta = false;
        presetMetaSource = '';
        lastMetaSig = '';
        lastSourcePref = '';
        lastError = error.message;
        mode = false;
        buildToolbar();
        updateToolbar();
        clearCounts();
        setStatus(lastError);
        if (transientRetries < 3 && (lastError.includes('等待') || lastError.includes('不一致'))) {
          transientRetries++;
          needTransientRetry = true;
        }
      }
    });

    if (needTransientRetry) schedule(200);
  }

  function schedule(delay = 80, force = false) {
    if (dead) return;
    if (force) pendingForce = true;
    host.clearTimeout(countTimer);
    countTimer = null;
    host.clearTimeout(timer);
    timer = host.setTimeout(refresh, delay);
  }

  function refreshCounts() {
    countTimer = null;
    if (dead || !list || timer !== null) return;
    let snapshot;
    try { snapshot = readRows(list); }
    catch { clearCounts(); return; }
    if (snapshot.key !== currentKey || !sameStructure(rows, snapshot.data) || !currentListIsIntact(list, snapshot.native)) {
      clearCounts();
      schedule(80);
      return;
    }
    rows = snapshot.data;
    updateCounts();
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

  observer = new host.MutationObserver(records => {
    if (observingBody) {
      const mayAffectList = records.some(r => {
        if (!r.addedNodes?.length && !r.removedNodes?.length) return false;
        const target = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
        return !target?.closest?.('#chat, #chat-container, #chat-messages, .mes, #bg1, #form_sheld');
      });
      if (mayAffectList && doc.getElementById('completion_prompt_manager_list')) schedule();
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
      const removedHeading = Array.from(r.removedNodes || []).some(n =>
        n.nodeType === 1 && n.matches?.('li.pfg-heading[' + OWN + ']'));
      if (removedHeading || hasNonOwned(r.addedNodes) || hasNonOwned(r.removedNodes)) {
        schedule();
        return;
      }
    }
  });
  attachObserver();
  bindPresetEvents();

  // ── Lifecycle & cleanup ──
  function destroy() {
    if (dead) return;
    cancelActiveRename(true);
    if (saveTimer !== null) flushSave();
    dead = true;
    host.clearTimeout(timer);
    host.clearTimeout(countTimer);
    host.clearTimeout(syncTimer);
    host.clearInterval(retry);
    if (visRaf) {
      if (typeof host.cancelAnimationFrame === 'function') host.cancelAnimationFrame(visRaf);
      else host.clearTimeout(visRaf);
      visRaf = 0;
    }
    observer?.disconnect();
    ownerObserver?.disconnect();
    closeAppearancePopup();
    popupEl?.remove();
    popupEl = popupRefs = null;
    doc.getElementById(LEGACY_PANEL_ID)?.remove();
    colorHexCache.clear();
    clearDecoration();
    removeToolbar();
    style.remove();
    for (const prop of CSS_VARS) doc.documentElement.style.removeProperty(prop);
    listLife?.abort();
    for (const stop of unsub) { try { stop(); } catch {} }
    signal?.removeEventListener('abort', destroy);
    if (host[KEY]?.destroy === destroy) delete host[KEY];
    rows = []; nodes = []; groups = []; headings.clear(); analysisCache.clear();
  }

  host[KEY] = {
    destroy,
    refresh: () => schedule(0, true),
    inspect: () => ({
      version: '0.5.22',
      mode,
      presetKey: currentKey,
      hasPresetMeta,
      usingPresetMeta,
      presetMetaSource,
      appearance: { ...appearance },
      rowCount: rows.length,
      groups: groups.map(g => ({ ...g, displayTitle: getDisplayTitle(g) })),
      customNames: { ...(prefs().names || {}) },
      error: lastError,
      watchRoot: observedRoot?.id || (observingBody ? 'body' : 'none'),
    }),
  };

  signal?.addEventListener('abort', destroy, { once: true });
  doc.getElementById(LEGACY_PANEL_ID)?.remove();
  syncAppearanceFromST();
  syncTimer = host.setTimeout(() => { syncTimer = null; if (!dead) syncAppearanceFromST(); }, 1500);
  schedule(0);
  return destroy;
}
