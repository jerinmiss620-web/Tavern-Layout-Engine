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
    const normalized = (s) => String(s || "").normalize("NFKC").replace(/开始|结束|开启|顶部|底部/g, "").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
    function title(s) {
      return String(s || "").trim().replace(/^<==|==>$/g, "").replace(/^==[.✟]*|[.✟]*==$/g, "").replace(/^✧─|─✧$/g, "").replace(/^✶\s*·|·\s*✶$/g, "").replace(/^[┏┗╔╚╓╙┌└\s—=]+|[┓┛╗╝╖╜┐┘\s—=]+$/g, "").replace(/[▣▶◀◌\uFE0E\uFE0F]/g, "").replace(/(?:顶部|底部|开始|结束)$/, "").trim() || "\u5206\u7EC4";
    }
    function analyze(rows) {
      const candidates = [], warnings = [];
      const add = (start, end, label, evidence, rank) => {
        if (end > start && start >= 0 && end < rows.length) candidates.push({ start, end, title: title(label), evidence, rank });
      };
      const boxes = [];
      rows.forEach((p, i) => {
        const name = p.name.trim();
        if (/^[┏╔]/.test(name)) boxes.push({ i, name, key: normalized(name) });
        if (/^[┗╚]/.test(name)) {
          const key = normalized(name), top = boxes.at(-1);
          if (top && top.key === key) {
            boxes.pop();
            add(top.i, i, top.name, "\u6210\u5BF9\u6846\u7EBF\u6807\u9898", 100);
          } else {
            warnings.push({ row: i, reason: "\u6846\u7EBF\u8D77\u6B62\u4E0D\u5339\u914D\uFF0C\u4FDD\u7559\u539F\u6761\u76EE" });
            boxes.length = 0;
          }
        }
      });
      for (const b of boxes) warnings.push({ row: b.i, reason: "\u6846\u7EBF\u672A\u95ED\u5408\uFF0C\u4FDD\u7559\u539F\u6761\u76EE" });
      for (let i = 0; i < rows.length; i++) if (/^┌.+┐$/.test(rows[i].name.trim())) {
        let j = i + 1;
        while (j < rows.length && /^│.+│$/.test(rows[j].name.trim())) j++;
        if (j < rows.length && /^└.+┘$/.test(rows[j].name.trim())) add(i, j, rows[i].name, "\u8FDE\u7EED\u7AD6\u7EBF\u6846\u7EC4", 105);
      }
      const named = /* @__PURE__ */ new Map();
      const sectionKey = (s) => normalized(s.replace(/[（(][^）)]*[）)]/g, "").replace(/选择|设置|参考|列表|结束|开始|开启/g, ""));
      rows.forEach((p, i) => {
        const n = p.name.trim();
        if (/(?:开始|开启|选择)[^\p{L}\p{N}]*$/u.test(n.replace(/[（(][^）)]*[）)]/g, ""))) {
          const key = sectionKey(n);
          if (key) named.set(key, { i, name: n });
        } else if (/结束[^\p{L}\p{N}]*$/u.test(n)) {
          const key = sectionKey(n), open = named.get(key);
          if (open) {
            add(open.i, i, open.name, "\u540D\u79F0\u4E2D\u7684\u5F00\u59CB\uFF0F\u9009\u62E9\u4E0E\u7ED3\u675F", 96);
            named.delete(key);
          }
        }
      });
      const headingLevel = (n) => /^==.+==$/.test(n) ? 0 : /^✧─.+─✧$/.test(n) ? 1 : /^✶\s*·.+·\s*✶$/.test(n) ? 2 : null;
      const levels = rows.map((p) => headingLevel(p.name.trim()));
      if (levels.filter((x) => x === 0).length >= 2 && levels.filter((x) => x === 1).length >= 2) {
        const pending = [];
        const close = (end, min = 0) => {
          while (pending.length && pending.at(-1).level >= min) {
            const h = pending.pop();
            add(h.start, end, rows[h.start].name, "\u88C5\u9970\u6807\u9898\u5C42\u7EA7", 110);
          }
        };
        rows.forEach((p, i) => {
          const n = p.name.trim(), level = levels[i];
          if (normalized(n) === "end") {
            close(i);
            return;
          }
          if (/^×[┈─].*[┈─]×$/.test(n)) {
            close(i - 1);
            return;
          }
          if (level !== null) {
            close(i - 1, level);
            pending.push({ start: i, level });
          }
        });
        close(rows.length - 1);
      }
      const comments = [];
      const tags = /* @__PURE__ */ new Map(), lastClose = /* @__PURE__ */ new Map();
      const ignored = /^(?:html|head|body|style|script|div|span|p|a|b|i|strong|em|small|br|hr|h[1-6]|ul|ol|li|table|tr|td|th|section|details|summary|pre|code|content|thinking|think|analysis|output|options|xjc|ztl)$/i;
      rows.forEach((p, i) => {
        const content = String(p.content || "");
        let fenced = false;
        const local = [];
        for (const line of content.split(/\r?\n/)) {
          if (/^\s*(```|~~~)/.test(line)) {
            fenced = !fenced;
            continue;
          }
          if (fenced) continue;
          const m = line.match(/^\s*<!--\s*(START|END)\s*:\s*([\w.-]+)\s*-->\s*$/i);
          if (m) {
            const key2 = m[2].toUpperCase();
            if (m[1].toUpperCase() === "START") comments.push({ i, key: key2 });
            else if (comments.at(-1)?.key === key2) {
              const open = comments.pop();
              add(open.i, i, rows[open.i].name, "\u6B63\u6587 START/END \u6CE8\u91CA", 90);
            } else {
              warnings.push({ row: i, reason: "\u6CE8\u91CA\u8FB9\u754C\u4E0D\u5339\u914D" });
              comments.length = 0;
            }
          }
          const t = line.match(/^\s*(?:#{1,6}\s*)?<(\/?)([^<>\r\n]{1,100})>\s*$/);
          if (!t) continue;
          const key = t[2].trim();
          if (ignored.test(key) || /[="'`]|\/$/.test(key) || /^!/.test(key)) continue;
          if (!t[1]) local.push({ key, close: false });
          else {
            const last = local.at(-1);
            if (last && !last.close && last.key === key) local.pop();
            else local.push({ key, close: true });
          }
        }
        for (const token of local) {
          const stack2 = tags.get(token.key) || [];
          if (!token.close) {
            const previous = stack2.at(-1), family = (r) => normalized(r.name.split(/[:：]/)[0]);
            if (previous && (previous.lastOpen ?? previous.i) === i - 1 && family(rows[i]) === family(rows[i - 1])) previous.lastOpen = i;
            else stack2.push({ i });
            lastClose.delete(token.key);
          } else if (stack2.length || lastClose.get(token.key)?.end === i - 1) {
            const open = stack2.length ? stack2.pop() : { i: lastClose.get(token.key).start };
            const first = rows[open.i], last = rows[i];
            const boundary = (r) => (r.content || "").length <= 900 || /^(?:┏|┗|[—=]{2})/.test(r.name.trim()) || /(?:顶部|底部|头部|尾部)\s*$/.test(r.name.trim());
            if (boundary(first) && boundary(last)) {
              const base = normalized(first.name);
              let label = !base || base === "\u524D\u7F6E" ? token.key.split("_").at(-1).replace(/\{\{user\}\}/g, "\u7528\u6237\u8BBE\u5B9A").replace(/\{\{char\}\}/g, "\u89D2\u8272\u8D44\u6599") : first.name;
              if (open.lastOpen !== void 0) label = first.name.split(/[:：]/)[0];
              if (/结束|尾部/.test(first.name)) label = /history|chatlog/i.test(token.key) ? "\u5386\u53F2\u8BB0\u5F55" : token.key;
              add(open.i, i, label, "\u8DE8\u6761\u76EE\u6B63\u6587\u6807\u7B7E", 70);
              lastClose.set(token.key, { start: open.i, end: i });
            }
          }
          tags.set(token.key, stack2);
        }
      });
      candidates.sort((a, b) => b.rank - a.rank || a.start - b.start || b.end - a.end);
      const accepted = [];
      for (const original of candidates) {
        const c = { ...original };
        if (accepted.some((a) => a.start === c.start && (a.end === c.end || a.end >= c.end && a.rank === c.rank && a.title === c.title))) continue;
        if (c.evidence === "\u8DE8\u6761\u76EE\u6B63\u6587\u6807\u7B7E" && accepted.some((a) => a.rank === 110 && a.start === c.start && a.end > c.end)) continue;
        let reject = false;
        for (const a of accepted) {
          if (c.start === a.end && c.end > a.end) {
            if (a.end - a.start > 1) a.end--;
            else reject = true;
          } else if (c.end === a.start && c.start < a.start) c.end--;
          if (a.start < c.start && c.start <= a.end && a.end < c.end || c.start < a.start && a.start <= c.end && c.end < a.end) reject = true;
        }
        if (!reject && c.end > c.start) accepted.push(c);
      }
      const occupied = (i) => accepted.some((g) => g.start <= i && g.end >= i);
      const plainName = (s) => String(s || "").normalize("NFKC").replace(/^[^\p{L}\p{N}]+/u, "").replace(/^选一\)\s*/, "").trim();
      const firstHeading = (p) => {
        for (const line of String(p.content || "").split(/\r?\n/).slice(0, 7)) {
          const m = line.trim().match(/^[\[［〔]([^\]］〕]+)[\]］〕]$/u);
          if (m) return m[1].split(/[:：]/)[0].trim();
        }
        return "";
      };
      const looseGroups = [];
      const put = (start, end, label, evidence) => {
        if (end <= start) return null;
        const g = { start, end, title: title(label), evidence, rank: 40 };
        accepted.push(g);
        looseGroups.push(g);
        return g;
      };
      for (let i = 0; i < rows.length; i++) {
        if (occupied(i)) continue;
        const name = plainName(rows[i].name), body = String(rows[i].content || "");
        if (/^🔻/.test(rows[i].name.trim()) && body.length < 220 && /以下|规则/.test(body)) {
          let end = i;
          while (end + 1 < rows.length && !occupied(end + 1) && !/^[★🔻╔┏]/u.test(rows[end + 1].name.trim())) end++;
          if (end - i >= 2) put(i, end, rows[i].name, "\u4E0B\u4E09\u89D2\u89C4\u5219\u5F15\u5BFC\u6807\u9898");
          continue;
        }
        if (/^(?:说书|叙事)(?:基准|设置|规则)$/.test(name) && normalized(firstHeading(rows[i])) === normalized(name)) {
          let end = i;
          while (end + 1 < rows.length && !occupied(end + 1)) {
            const p = rows[end + 1];
            if (p.marker || !/(?:复述|模式|抢话|字数|篇幅|对白|人称|视角)/.test(p.name) || !firstHeading(p)) break;
            end++;
          }
          if (end - i >= 2) put(i, end, rows[i].name, "\u57FA\u51C6\u6807\u9898\uFF0B\u8FDE\u7EED\u53D9\u4E8B\u8BBE\u7F6E");
          continue;
        }
        if (/小剧场(?:规则|设置|要求)$/.test(name) && /small_theater|小剧场/.test(body.slice(0, 180))) {
          let end = i;
          while (end + 1 < rows.length && !occupied(end + 1)) {
            const p = rows[end + 1], head = String(p.content || "").trim().slice(0, 140);
            if (p.marker || !(/小剧场/.test(p.name) || /^(?:输出格式要求[:：]?\s*)?(?:[［\[])?小剧场/.test(head))) break;
            end++;
          }
          if (end - i >= 2) put(i, end, rows[i].name, "\u5267\u573A\u89C4\u5219\uFF0B\u8FDE\u7EED\u5267\u573A\u6761\u76EE");
          continue;
        }
        const family = name.match(/^(.{0,16}状态栏)(?:\s*[（(][^）)]*[）)])?$/u)?.[1];
        if (family) {
          let end = i;
          while (end + 1 < rows.length && !occupied(end + 1)) {
            const next = plainName(rows[end + 1].name).match(/^(.{0,16}状态栏)(?:\s*[（(][^）)]*[）)])?$/u)?.[1];
            if (next !== family || rows[end + 1].marker) break;
            end++;
          }
          put(i, end, family, "\u8FDE\u7EED\u540C\u540D\u524D\u7F00\u7684\u72B6\u6001\u680F\u9009\u9879");
        }
      }
      for (const parent of looseGroups.filter((g) => g.evidence === "\u57FA\u51C6\u6807\u9898\uFF0B\u8FDE\u7EED\u53D9\u4E8B\u8BBE\u7F6E")) {
        for (let i = parent.start + 1; i <= parent.end; ) {
          const key = firstHeading(rows[i]);
          let end = i;
          while (key && end + 1 <= parent.end && firstHeading(rows[end + 1]) === key) end++;
          if (end > i) {
            const names = rows.slice(i, end + 1).map((r) => plainName(r.name));
            let common = names[0];
            while (common && !names.every((n) => n.startsWith(common))) common = common.slice(0, -1);
            common = common.replace(/[\s:：\-（(]+$/g, "");
            accepted.push({ start: i, end, title: common || key, evidence: "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u6B63\u6587\u5206\u7C7B\u6807\u8BB0", rank: 35 });
          }
          i = end + 1;
        }
      }
      const structural = [...accepted];
      for (const parent of structural) {
        const points = [];
        for (let i = parent.start + 1; i < parent.end; i++) {
          if (structural.some((g) => g !== parent && g.start <= i && g.end >= i && g.start >= parent.start && g.end <= parent.end)) continue;
          const p = rows[i], name = p.name.trim(), body = String(p.content || "").trim();
          const obvious = /^<==.+==>$/.test(name) || /^[—=]{2}.+[—=]{2}$/.test(name) && body.length < 180;
          const cue = body.length < 100 && (/(?:↓|⬇)$/.test(name) || /^(.{1,4})\1.+\1\1$/u.test(name));
          if (obvious || cue) points.push(i);
        }
        points.forEach((start, j) => {
          const end = (points[j + 1] ?? parent.end) - 1;
          if (end > start) accepted.push({ start, end, title: title(rows[start].name), evidence: "\u7236\u5206\u533A\u5185\u7684\u5C0F\u6807\u9898", rank: 50 });
        });
      }
      const boundaries = new Set(accepted.flatMap((g) => [g.start, g.end]));
      const familyBlocked = (p, i) => p.marker || boundaries.has(i) || /^[┏┗╔╚┌└│]|^==|^✧─|^✶\s*·|^<==/.test(p.name.trim());
      const prefixOf = (p) => {
        const original = p.name.normalize("NFKC").trim();
        const bracket = original.match(/^[【\[]([^】\]]{2,24})[】\]]\s*\S/);
        const n = plainName(original);
        const key = (bracket?.[1] || n.match(/^(.{1,24}?)(?=\s*[-—–:|｜·(+➕]|\d)/u)?.[1] || "").trim();
        const shortCategory = /^\p{Script=Han}$/u.test(key) && /^\s*[-—–:|｜·]/u.test(n.slice(key.length));
        if (!key || !/\p{L}{2}/u.test(key) && !shortCategory || /^(?:选一|可选|必选|多选|单选|必开|必关|开启|关闭|注意|提示|规则|模块|选项|option|prompt)$/i.test(key)) return "";
        return key;
      };
      const outerTag = (p) => {
        const m = String(p.content || "").trimStart().match(/^<([\p{L}_][\p{L}\p{N}_.:-]{1,79})>\s*([\s\S])/u);
        if (!m || ignored.test(m[1]) || /^(?:system|user|assistant|prompt|instruction|instructions|rules|text|format)$/i.test(m[1])) return "";
        return m[1];
      };
      const families = (keyOf, labelOf, evidence, rank) => {
        const owners = rows.map((p, i) => accepted.filter((g) => g.start <= i && i <= g.end).sort((a, b) => a.end - a.start - (b.end - b.start))[0] || null);
        for (let i = 0; i < rows.length; ) {
          if (familyBlocked(rows[i], i)) {
            i++;
            continue;
          }
          const key = keyOf(rows[i]);
          let end = i;
          while (key && end + 1 < rows.length && !familyBlocked(rows[end + 1], end + 1) && owners[end + 1] === owners[i] && keyOf(rows[end + 1]) === key) end++;
          const label = key ? labelOf(key) : "";
          if (end - i >= 2 && (!owners[i] || normalized(owners[i].title) !== normalized(label)) && !accepted.some((g) => g.start === i && g.end === end)) accepted.push({ start: i, end, title: label, evidence, rank });
          i = end + 1;
        }
      };
      families(outerTag, (key) => /^(?:literary_style|writing_style)$/i.test(key) ? "\u6587\u98CE" : `<${key}>`, "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u6B63\u6587\u8D77\u59CB\u6807\u7B7E", 30);
      families(prefixOf, (key) => key, "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u540D\u79F0\u524D\u7F00", 25);
      const hanStart = (p) => Array.from(p.name.trim().match(/^\p{Script=Han}+/u)?.[0] || "");
      const hanNames = rows.map(hanStart);
      const hanOwners = rows.map((p, i) => accepted.filter((g) => g.start <= i && i <= g.end).sort((a, b) => a.end - a.start - (b.end - b.start))[0] || null);
      for (let i = 0; i < rows.length; ) {
        const first = hanNames[i], owner = hanOwners[i];
        if (familyBlocked(rows[i], i) || first.length < 2) {
          i++;
          continue;
        }
        let end = i, common = first.slice();
        while (end + 1 < rows.length && !familyBlocked(rows[end + 1], end + 1) && hanOwners[end + 1] === owner) {
          const next = hanNames[end + 1];
          if (next[0] !== first[0] || next[1] !== first[1]) break;
          let n = 2;
          while (n < common.length && n < next.length && common[n] === next[n]) n++;
          common = common.slice(0, n);
          end++;
        }
        if (end > i && !accepted.some((g) => g.start === i && g.end === end)) {
          accepted.push({ start: i, end, title: common.join(""), evidence: "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u8D77\u59CB\u6C49\u5B57\uFF08\u81F3\u5C11\u4E24\u4E2A\uFF09", rank: 24 });
        }
        i = end + 1;
      }
      const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(void 0, { granularity: "grapheme" }) : null;
      const symbolOf = (p) => {
        const name = p.name.trim(), first = segmenter ? segmenter.segment(name)[Symbol.iterator]().next().value?.segment : "";
        if (!first) return "";
        const key = first.replace(/[\uFE0E\uFE0F]/g, "");
        if (!(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(first) || /^[\p{S}]+$/u.test(key) || /^[•·※]$/.test(key))) return "";
        if (/^[<>+=|~^`$]$/.test(key) || /^[\u2500-\u257f]$/u.test(key) || !/[\p{L}\p{N}]/u.test(name.slice(first.length))) return "";
        return key;
      };
      const symbolOwners = rows.map((p, i) => accepted.filter((g) => g.start <= i && i <= g.end).sort((a, b) => a.end - a.start - (b.end - b.start))[0] || null);
      for (let i = 0; i < rows.length; ) {
        if (familyBlocked(rows[i], i)) {
          i++;
          continue;
        }
        const key = symbolOf(rows[i]), owner = symbolOwners[i];
        let end = i;
        while (key && end + 1 < rows.length && !familyBlocked(rows[end + 1], end + 1) && symbolOwners[end + 1] === owner && symbolOf(rows[end + 1]) === key) end++;
        if (end - i >= 2 && !accepted.some((g) => g.start === i && g.end === end)) {
          const names = rows.slice(i, end + 1).map((p) => p.name.trim().replace(/[\uFE0E\uFE0F]/g, ""));
          const sameName = names.every((n) => n === names[0]);
          const scope = rows.map((p, n) => n).filter((n) => symbolOwners[n] === owner && !familyBlocked(rows[n], n));
          const uniform = scope.every((n) => symbolOf(rows[n]) === key);
          if (!uniform || !owner && sameName) {
            const prefix = prefixOf(rows[i]);
            const displaySymbol = segmenter.segment(rows[i].name.trim())[Symbol.iterator]().next().value.segment;
            const label = sameName ? rows[i].name.trim() : prefix && rows.slice(i, end + 1).every((p) => prefixOf(p) === prefix) ? `${displaySymbol} ${prefix}` : `${displaySymbol} \u5206\u7C7B`;
            accepted.push({ start: i, end, title: label, evidence: "\u8FDE\u7EED\u6761\u76EE\u7684\u76F8\u540C\u8D77\u59CB emoji\uFF0F\u7B26\u53F7", rank: 20 });
          }
        }
        i = end + 1;
      }
      accepted.sort((a, b) => a.start - b.start || b.end - a.end);
      const stack = [], groups = [];
      for (const c of accepted) {
        while (stack.length && c.start > stack.at(-1).end) stack.pop();
        if (stack.length && c.end > stack.at(-1).end) continue;
        const parent = stack.at(-1);
        if (parent && c.start === parent.start && c.end === parent.end) continue;
        const g = {
          ...c,
          key: JSON.stringify([rows[c.start].id, rows[c.end].id]),
          parentKey: parent?.key || null,
          depth: stack.length,
          children: []
        };
        if (parent) parent.children.push(g.key);
        groups.push(g);
        stack.push(g);
      }
      const byKey = new Map(groups.map((g) => [g.key, g]));
      for (const g of [...groups].reverse()) g.levels = 1 + Math.max(0, ...g.children.map((key) => byKey.get(key).levels));
      return { groups, warnings };
    }
    return { analyze, title, normalized };
  })();
  function startPresetGrouping(host, signal) {
    "use strict";
    const core = promptFoldCore;
    const doc = host.document;
    const KEY = "__promptFoldPrototype", PREFIX = "pfg-v1", OWN = "data-pfg-owned";
    if (signal?.aborted) throw new Error("\u9884\u8BBE\u5206\u7EC4\u5DF2\u505C\u7528\u3002");
    if (host[KEY] || doc.querySelector(`[${OWN}]`)) throw new Error("\u8BF7\u5148\u5728\u9152\u9986\u52A9\u624B\u4E2D\u505C\u7528\u539F\u300C\u63D0\u793A\u8BCD\u81EA\u52A8\u5206\u7EC4\u6298\u53E0\u300D\u811A\u672C\uFF0C\u518D\u542F\u7528 TLE \u9884\u8BBE\u5206\u7EC4\u3002");
    let listLife = null;
    let dead = false, timer = null, countTimer = null, list = null, toolbar = null, observer = null, retryCount = 0;
    let forceRescan = false;
    const analysisCache = /* @__PURE__ */ new Map();
    const MAX_REFRESH_RETRIES = 8;
    let rows = [], nodes = [], groups = [], headings = /* @__PURE__ */ new Map(), sortState = null, currentKey = "", query = "", mode = true;
    let preferences = { version: 1, presets: {} }, lastError = "", context = null;
    const unsub = [];
    function getContext() {
      return host.SillyTavern?.getContext?.();
    }
    function storage() {
      return getContext()?.accountStorage;
    }
    try {
      const saved = storage()?.getItem(PREFIX);
      if (saved) {
        const p = JSON.parse(saved);
        if (p.version === 1 && p.presets && typeof p.presets === "object") preferences = p;
      }
    } catch {
    }
    function prefs() {
      return preferences.presets[currentKey] ||= { open: {}, mode: true };
    }
    function save() {
      try {
        storage()?.setItem(PREFIX, JSON.stringify(preferences));
      } catch {
      }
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
    .pfg-toolbar{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;width:100%;margin:6px 2px;font-size:13px}
    .pfg-toolbar input{box-sizing:border-box;min-width:0;width:100%;margin:0}
    .pfg-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;min-width:0}
    .pfg-toolbar button{box-sizing:border-box;min-width:0;width:100%;margin:0;padding:4px;font:inherit;white-space:nowrap;text-align:center}
    .pfg-status{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;opacity:.8;overflow-wrap:anywhere;flex-wrap:wrap}
    .pfg-status-detail{min-width:0;overflow-wrap:anywhere;flex:1 1 auto}
    .pfg-total-count{white-space:nowrap;flex:0 0 auto}
    #completion_prompt_manager_list>.pfg-heading{display:block!important;padding:0!important;list-style:none;grid-column:1/-1}
    #completion_prompt_manager_list>.pfg-heading.pfg-hidden{display:none!important}
    #top-settings-holder #left-nav-panel #completion_prompt_manager_list .pfg-toggle{height:auto!important;padding-block:0.1em!important;margin:5px auto!important;min-height:32px;overflow:visible!important}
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
    #completion_prompt_manager_list .pfg-label{display:flex;align-items:center;flex-wrap:nowrap;gap:.4em;flex:1 1 0%;min-width:0;overflow:hidden}
    #completion_prompt_manager_list .pfg-title{display:block;min-width:0;white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto}
    .pfg-levels{white-space:nowrap;flex-shrink:0}
    .pfg-count{font-size:.85em;white-space:nowrap;flex-shrink:0;margin-inline:.5em}
    #completion_prompt_manager_list .pfg-toggle>.inline-drawer-icon{flex-shrink:0}
    .pfg-grouped .drag-handle{opacity:.25}
  `;
    doc.head.append(style);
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
          if (sortableInstance(sortState.node) === sortState.instance) host.jQuery(sortState.node).sortable("option", "disabled", sortState.disabled);
        } catch {
        }
        sortState = null;
      }
    }
    function clearDecoration(target = list) {
      const lists = new Set([list, target].filter(Boolean));
      const nativeNodes = new Set(nodes);
      for (const root of lists) for (const node of root.querySelectorAll("li[data-pm-identifier]")) nativeNodes.add(node);
      for (const node of nativeNodes) {
        if (node.classList.contains("pfg-hidden") || node.classList.contains("pfg-member")) node.classList.remove("pfg-hidden", "pfg-member");
        if (node.style.getPropertyValue("--pfg-nesting")) node.style.removeProperty("--pfg-nesting");
      }
      const ownedHeadings = new Set(headings.values());
      for (const root of lists) for (const node of root.querySelectorAll("li.pfg-heading[" + OWN + "]")) ownedHeadings.add(node);
      for (const node of ownedHeadings) node.remove();
      headings.clear();
      for (const root of lists) root.classList.remove("pfg-grouped");
      unlockSort();
    }
    function pauseObserve(fn) {
      observer?.disconnect();
      try {
        return fn();
      } finally {
        if (!dead) observer?.observe(doc.body, { childList: true, subtree: true });
      }
    }
    function setStatus(text) {
      const out = toolbar?.querySelector(".pfg-status-detail");
      if (out && out.textContent !== text) out.textContent = text;
    }
    function clearCounts() {
      const total = toolbar?.querySelector(".pfg-total-count");
      if (total) {
        total.textContent = "";
        total.removeAttribute("title");
      }
      for (const heading of headings.values()) {
        const count = heading.querySelector(".pfg-count");
        if (!count) continue;
        const label = count.firstElementChild || count;
        label.textContent = "";
        count.removeAttribute("title");
      }
    }
    function updateCounts() {
      const prefix = new Array(rows.length + 1);
      prefix[0] = 0;
      for (let i = 0; i < rows.length; i++) prefix[i + 1] = prefix[i] + (rows[i].enabled ? 1 : 0);
      const total = rows.length, enabled = prefix[total] || 0;
      const overall = toolbar?.querySelector(".pfg-total-count");
      if (overall) {
        const text = total ? `\u542F\u7528 ${enabled}/${total}` : "", title = total ? `\u5F53\u524D\u9884\u8BBE\uFF1A${enabled} \u6761\u5DF2\u542F\u7528 / \u5171 ${total} \u6761` : "";
        if (overall.textContent !== text) overall.textContent = text;
        if (overall.title !== title) overall.title = title;
      }
      for (const g of groups) {
        const count = headings.get(g.key)?.querySelector(".pfg-count");
        if (!count) continue;
        const groupEnabled = prefix[g.end + 1] - prefix[g.start];
        const label = count.firstElementChild || count;
        const text = `${groupEnabled}/${g.end - g.start + 1}`, title = `${groupEnabled} \u6761\u5DF2\u542F\u7528 / \u5171 ${g.end - g.start + 1} \u6761`;
        if (label.textContent !== text) label.textContent = text;
        if (count.title !== title) count.title = title;
      }
    }
    function applyVisibility() {
      if (!list) return;
      const state = prefs(), q = query.trim().toLocaleLowerCase(), byKey = new Map(groups.map((g) => [g.key, g]));
      const ancestorsClosed = (g) => {
        let p = byKey.get(g.parentKey);
        while (p) {
          if (!state.open[p.key]) return true;
          p = byKey.get(p.parentKey);
        }
        return false;
      };
      const coverage = new Int32Array(rows.length + 1);
      for (const g of groups) if (q ? g.title.toLocaleLowerCase().includes(q) : !state.open[g.key]) {
        coverage[g.start]++;
        coverage[g.end + 1]--;
      }
      const matchingPrefix = new Uint32Array(rows.length + 1);
      let covered = 0;
      nodes.forEach((node, i) => {
        covered += coverage[i];
        const matching = !q || covered > 0 || rows[i].name.toLocaleLowerCase().includes(q);
        matchingPrefix[i + 1] = matchingPrefix[i] + Number(matching);
        const hidden = mode && (!matching || !q && covered > 0);
        if (node.classList.contains("pfg-hidden") !== hidden) node.classList.toggle("pfg-hidden", hidden);
      });
      for (const g of groups) {
        const heading = headings.get(g.key);
        if (!heading) continue;
        heading.classList.toggle("pfg-hidden", !!q ? matchingPrefix[g.end + 1] === matchingPrefix[g.start] : ancestorsClosed(g));
        const open = !!q || !!state.open[g.key], button = heading.querySelector(".pfg-toggle");
        button.setAttribute("aria-expanded", String(open));
        const icon = button.querySelector(".inline-drawer-icon");
        icon.classList.toggle("fa-circle-chevron-up", open);
        icon.classList.toggle("up", open);
        icon.classList.toggle("fa-circle-chevron-down", !open);
        icon.classList.toggle("down", !open);
      }
      setStatus(lastError || (mode ? `\u8BC6\u522B ${groups.filter((g) => !g.parentKey).length} \u4E2A\u5206\u533A\u3001${groups.filter((g) => g.parentKey).length} \u4E2A\u5B50\u7EC4 \xB7 ${rows.length} \u6761${q ? " \xB7 \u641C\u7D22\u4E34\u65F6\u5C55\u5F00" : ""} \xB7 \u6392\u5E8F\u8BF7\u5207\u6362\u539F\u59CB\u5217\u8868` : "\u539F\u59CB\u5217\u8868 \xB7 \u5DF2\u6062\u590D\u62D6\u62FD"));
      updateCounts();
    }
    function mountHeadings(reuse = false) {
      if (!mode) return;
      lockSort();
      list.classList.add("pfg-grouped");
      const depthByRow = new Int8Array(nodes.length);
      depthByRow.fill(-1);
      for (const g of groups) for (let i = g.start; i <= g.end; i++)
        depthByRow[i] = Math.max(depthByRow[i], Math.min(g.depth, 5));
      nodes.forEach((node, i) => {
        const member = depthByRow[i] >= 0, nesting = member ? `${depthByRow[i] * 12}px` : "";
        if (node.classList.contains("pfg-member") !== member) node.classList.toggle("pfg-member", member);
        if (node.style.getPropertyValue("--pfg-nesting") !== nesting) {
          if (member) node.style.setProperty("--pfg-nesting", nesting);
          else node.style.removeProperty("--pfg-nesting");
        }
      });
      for (const g of groups) {
        const retained = reuse && headings.get(g.key);
        if (retained) {
          list.insertBefore(retained, nodes[g.start]);
          continue;
        }
        const heading = own(el("li", void 0, "pfg-heading"));
        const drawer = el("div", void 0, "inline-drawer pfg-drawer");
        if (g.depth) drawer.style.marginInlineStart = `${Math.min(g.depth, 5) * 12}px`;
        const button = el("div", void 0, "inline-drawer-toggle inline-drawer-header userSettingsInnerExpandable pfg-toggle");
        button.setAttribute("role", "button");
        button.tabIndex = 0;
        button.title = `${g.title}\uFF1B${g.evidence}\uFF1B\u4FDD\u7559\u539F\u59CB\u6761\u76EE\uFF1B\u6298\u53E0\u4E0D\u6539\u53D8\u542F\u7528\u72B6\u6001`;
        button.setAttribute("aria-label", g.title);
        const label = el("b", void 0, "pfg-label"), titleText = el("span", g.title, "pfg-title");
        titleText.title = g.title;
        label.append(titleText);
        if (g.children.length) {
          const badge = el("small", `${g.levels}\u5C42 \xB7 ${g.children.length}\u5B50\u7EC4`, "pfg-levels");
          badge.title = `\u5305\u542B ${g.children.length} \u4E2A\u76F4\u63A5\u5B50\u7EC4\uFF0C\u6700\u6DF1 ${g.levels} \u5C42\uFF08\u542B\u5F53\u524D\u7EC4\uFF09`;
          label.append(badge);
        }
        button.append(label);
        const enabled = rows.slice(g.start, g.end + 1).filter((r) => r.enabled).length;
        const count = el("b", void 0, "pfg-count");
        count.append(el("span", `${enabled}/${g.end - g.start + 1}`));
        count.title = `${enabled} \u6761\u5DF2\u542F\u7528 / \u5171 ${g.end - g.start + 1} \u6761`;
        button.append(count);
        const icon = el("div", void 0, "inline-drawer-icon fa-solid fa-circle-chevron-down down");
        icon.setAttribute("aria-hidden", "true");
        button.append(icon);
        listen(button, "click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          prefs().open[g.key] = !prefs().open[g.key];
          save();
          pauseObserve(applyVisibility);
        }, { capture: true });
        listen(button, "keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            button.click();
          }
        });
        drawer.append(button);
        heading.append(drawer);
        list.insertBefore(heading, nodes[g.start]);
        headings.set(g.key, heading);
      }
    }
    function buildToolbar() {
      if (toolbar?.isConnected) return;
      toolbar = own(el("div", void 0, "pfg-toolbar"));
      const search = el("input", void 0, "text_pole");
      search.placeholder = "\u641C\u7D22\u6761\u76EE\u6216\u5206\u7EC4\u540D\u79F0";
      search.setAttribute("aria-label", "\u641C\u7D22\u6761\u76EE\u6216\u5206\u7EC4\u540D\u79F0");
      search.value = query;
      listen(search, "input", () => {
        query = search.value;
        pauseObserve(applyVisibility);
      });
      const toggle = el("button", void 0, "menu_button pfg-mode");
      toggle.type = "button";
      listen(toggle, "click", () => {
        mode = !mode;
        prefs().mode = mode;
        query = "";
        search.value = "";
        save();
        pauseObserve(() => {
          clearDecoration();
          mountHeadings();
          updateToolbar();
          applyVisibility();
        });
      });
      function bulk(open) {
        if (!mode) return;
        for (const g of groups) prefs().open[g.key] = open;
        save();
        pauseObserve(applyVisibility);
      }
      const expand = el("button", "\u5168\u90E8\u5C55\u5F00", "menu_button pfg-bulk"), collapse = el("button", "\u5168\u90E8\u6298\u53E0", "menu_button pfg-bulk");
      expand.type = collapse.type = "button";
      listen(expand, "click", () => bulk(true));
      listen(collapse, "click", () => bulk(false));
      const scan = el("button", "\u91CD\u65B0\u8BC6\u522B", "menu_button");
      scan.type = "button";
      listen(scan, "click", () => {
        forceRescan = true;
        schedule(0);
      });
      const actions = el("div", void 0, "pfg-actions");
      actions.append(expand, collapse, toggle, scan);
      const status = el("div", void 0, "pfg-status");
      status.append(el("span", "", "pfg-status-detail"), el("b", "", "pfg-total-count"));
      toolbar.append(search, actions, status);
      list.before(toolbar);
    }
    function updateToolbar() {
      if (!toolbar) return;
      toolbar.querySelector(".pfg-mode").textContent = mode ? "\u539F\u59CB\u5217\u8868" : "\u5206\u7EC4\u6298\u53E0";
      toolbar.querySelector("input").disabled = !mode;
      toolbar.querySelectorAll(".pfg-bulk").forEach((b) => b.disabled = !mode);
    }
    function readRows(target) {
      context = getContext();
      const settings = context?.chatCompletionSettings;
      if (!settings || !Array.isArray(settings.prompts)) throw Error("\u7B49\u5F85\u5F53\u524D\u9884\u8BBE\u6570\u636E");
      const native = Array.from(target.children).filter((n) => n.matches("li[data-pm-identifier]"));
      if (!native.length) throw Error("\u7B49\u5F85\u63D0\u793A\u8BCD\u5217\u8868\u7ED8\u5236\u5B8C\u6210");
      const ids = native.map((n) => n.dataset.pmIdentifier), idSet = new Set(ids);
      if (idSet.size !== ids.length) throw Error("\u68C0\u6D4B\u5230\u91CD\u590D\u6761\u76EE\u6807\u8BC6\uFF0C\u5DF2\u4FDD\u7559\u539F\u59CB\u5217\u8868");
      const profile = settings.prompt_order?.find((p) => p.order?.length === ids.length && p.order.every((p2, i) => p2.identifier === ids[i]));
      if (!profile) throw Error("\u5217\u8868\u4E0E\u9884\u8BBE\u6392\u5217\u4E0D\u4E00\u81F4\uFF0C\u5DF2\u4FDD\u7559\u539F\u59CB\u5217\u8868");
      const defs = new Map(settings.prompts.map((p) => [p.identifier, p]));
      const data = profile.order.map((o) => {
        const p = defs.get(o.identifier);
        if (!p) throw Error("\u6761\u76EE\u5B9A\u4E49\u7F3A\u5931");
        return { id: o.identifier, name: String(p.name || "\u672A\u547D\u540D"), content: String(p.content || ""), enabled: !!o.enabled, marker: !!p.marker };
      });
      const name = context.getPresetManager?.("openai")?.getSelectedPresetName?.() || "\u5F53\u524D\u9884\u8BBE";
      return { native, data, key: JSON.stringify([name, String(profile.character_id)]) };
    }
    function bindList(target) {
      if (target === list) return;
      host.clearTimeout(countTimer);
      countTimer = null;
      toolbar?.remove();
      toolbar = null;
      listLife?.abort();
      listLife = new host.AbortController();
      list = target;
      for (const event of ["mousedown", "touchstart", "pointerdown"]) listen(list, event, (e) => {
        if (mode) {
          lockSort();
          e.stopPropagation();
        }
      }, { capture: true, passive: true, signal: listLife.signal });
      listen(list, "change", (event) => {
        const target2 = event.target;
        if (target2?.matches?.('input[type="checkbox"]') && target2.closest?.("li[data-pm-identifier]")) scheduleCountRefresh(30);
      }, { signal: listLife.signal });
    }
    function currentListIsIntact(target, native) {
      if (target !== list || !nodes.length || headings.size !== (mode ? groups.length : 0)) return false;
      const current = native || Array.from(target.children).filter((node) => node.matches("li[data-pm-identifier]"));
      if (current.length !== nodes.length || current.some((node, index) => node !== nodes[index])) return false;
      return [...headings.values()].every((node) => node.isConnected && node.parentElement === target);
    }
    function sameStructure(data, previous = rows) {
      return data.length === previous.length && data.every((row, i) => {
        const old = previous[i];
        return row.id === old.id && row.name === old.name && row.content === old.content && row.marker === old.marker;
      });
    }
    function refresh() {
      timer = null;
      if (dead) return;
      const target = doc.getElementById("completion_prompt_manager_list");
      if (!target) {
        host.clearTimeout(countTimer);
        countTimer = null;
        pauseObserve(() => {
          clearDecoration();
          listLife?.abort();
          toolbar?.remove();
          toolbar = null;
          list = null;
          nodes = [];
          rows = [];
          groups = [];
        });
        retryCount = 0;
        return;
      }
      let snapshot;
      try {
        snapshot = readRows(target);
      } catch (error) {
        lastError = error.message;
        pauseObserve(() => {
          if (!currentListIsIntact(target)) {
            clearDecoration(target);
            bindList(target);
            nodes = Array.from(target.children).filter((node) => node.matches("li[data-pm-identifier]"));
            rows = [];
            groups = [];
          }
          buildToolbar();
          updateToolbar();
          clearCounts();
          setStatus("\u9884\u8BBE\u5217\u8868\u6B63\u5728\u66F4\u65B0\uFF0C\u81EA\u52A8\u91CD\u65B0\u8BC6\u522B\u4E2D\u2026\u2026");
        });
        if (retryCount < MAX_REFRESH_RETRIES) {
          retryCount++;
          schedule(Math.min(80 + retryCount * 40, 400), false);
        } else {
          setStatus("\u6682\u65F6\u65E0\u6CD5\u786E\u8BA4\u5B8C\u6574\u9884\u8BBE\u5217\u8868\uFF1B\u539F\u751F\u6761\u76EE\u5DF2\u4FDD\u6301\u53EF\u89C1\u3002\u53EF\u70B9\u51FB\u300C\u91CD\u65B0\u8BC6\u522B\u300D\u91CD\u8BD5\u3002");
        }
        return;
      }
      retryCount = 0;
      const rescan = forceRescan;
      const structureUnchanged = !rescan && snapshot.key === currentKey && sameStructure(snapshot.data);
      forceRescan = false;
      if (structureUnchanged && currentListIsIntact(target, snapshot.native) && toolbar?.isConnected && !lastError) {
        rows = snapshot.data;
        updateCounts();
        return;
      }
      pauseObserve(() => {
        const repair = mode && structureUnchanged && target === list && toolbar?.isConnected && !lastError && headings.size === (mode ? groups.length : 0);
        if (repair) {
          const live = new Set(snapshot.native), owned = new Set(headings.values());
          for (const node of nodes) if (!live.has(node)) {
            node.classList.remove("pfg-hidden", "pfg-member");
            node.style.removeProperty("--pfg-nesting");
          }
          for (const node of target.querySelectorAll("li.pfg-heading[" + OWN + "]")) if (!owned.has(node)) node.remove();
        } else {
          clearDecoration(target);
          bindList(target);
        }
        if (snapshot.key !== currentKey) {
          currentKey = snapshot.key;
          query = "";
        }
        nodes = snapshot.native;
        rows = snapshot.data;
        mode = prefs().mode !== false;
        if (!structureUnchanged) {
          const cached = analysisCache.get(snapshot.key);
          groups = !rescan && cached && sameStructure(rows, cached.data) ? cached.groups : core.analyze(rows).groups;
          analysisCache.delete(snapshot.key);
          analysisCache.set(snapshot.key, { data: rows, groups });
          if (analysisCache.size > 2) analysisCache.delete(analysisCache.keys().next().value);
        }
        lastError = "";
        try {
          buildToolbar();
          toolbar.querySelector("input").value = query;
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
          if (retryCount < MAX_REFRESH_RETRIES) {
            retryCount++;
            schedule(Math.min(80 + retryCount * 40, 400), false);
          }
        }
      });
    }
    function schedule(delay = 100, resetRetries = true) {
      if (dead) return;
      if (resetRetries) retryCount = 0;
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
      if (snapshot.key !== currentKey || !sameStructure(snapshot.data) || !currentListIsIntact(list, snapshot.native)) {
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
    observer = new host.MutationObserver((records) => {
      const relevant = records.some((r) => {
        if (r.target.nodeType === 1 && r.target.closest?.(`[${OWN}], #chat, #chat-container, #chat-messages, .mes`)) return false;
        if (r.target === list || list?.contains(r.target)) {
          const added = [...r.addedNodes], removed = [...r.removedNodes];
          const removedHeading = removed.some((node) => node.nodeType === 1 && node.matches?.("li.pfg-heading[" + OWN + "]"));
          return removedHeading || [...added, ...removed].some((node) => node.nodeType !== 1 || !node.hasAttribute(OWN));
        }
        return [...r.addedNodes, ...r.removedNodes].some((n) => n.nodeType === 1 && !n.hasAttribute(OWN) && (n.id === "completion_prompt_manager_list" || n.querySelector?.("#completion_prompt_manager_list")));
      });
      if (relevant) schedule();
    });
    observer.observe(doc.body, { childList: true, subtree: true });
    const c = getContext();
    const presetEvents = /* @__PURE__ */ new Set();
    for (const key of ["OAI_PRESET_CHANGED_AFTER", "PRESET_CHANGED"]) {
      const event = c?.eventTypes?.[key];
      if (event && c.eventSource?.on && !presetEvents.has(event)) {
        presetEvents.add(event);
        const handler = () => schedule();
        c.eventSource.on(event, handler);
        unsub.push(() => c.eventSource.removeListener(event, handler));
      }
    }
    const settingsUpdated = c?.eventTypes?.SETTINGS_UPDATED;
    if (settingsUpdated && c.eventSource?.on) {
      const handler = () => scheduleCountRefresh(60);
      c.eventSource.on(settingsUpdated, handler);
      unsub.push(() => c.eventSource.removeListener(settingsUpdated, handler));
    }
    function destroy() {
      if (dead) return;
      dead = true;
      host.clearTimeout(timer);
      host.clearTimeout(countTimer);
      observer?.disconnect();
      clearDecoration();
      toolbar?.remove();
      style.remove();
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
    host[KEY] = { destroy, refresh: () => {
      forceRescan = true;
      schedule(0);
    }, inspect: () => ({ version: "0.5.2", mode, presetKey: currentKey, rowCount: rows.length, groups: groups.map((g) => ({ ...g })), error: lastError }) };
    signal?.addEventListener("abort", destroy, { once: true });
    schedule(0);
    return destroy;
  }

  // runtime/features/preset-grouping/entry.js
  var definition = Object.freeze({
    id: "preset.grouping",
    name: "\u9884\u8BBE\u5206\u7EC4",
    version: "1.0.9",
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
