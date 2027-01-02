var TLEPackages;
(TLEPackages ||= {}).organizer = (() => {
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

  // runtime/features/organizer/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/organizer/directory-picker.js
  function createDirectoryPicker({ element, sidebar, title, createRow, signal }) {
    const doc = element.ownerDocument;
    const win = doc.defaultView;
    const media = win.matchMedia?.("(max-width: 700px)");
    const compact = () => media?.matches ?? win.innerWidth <= 700;
    const workspace = sidebar.closest(".tle-organizer-workspace");
    const trigger = doc.createElement("div");
    trigger.className = "tle-directory-trigger";
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    const select = doc.createElement("select");
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");
    select.setAttribute("inert", "");
    const current = doc.createElement("option");
    select.append(current);
    trigger.append(select);
    title.after(trigger);
    const popup = doc.createElement("div");
    popup.id = "tle-directory-popup";
    popup.className = "tle-directory-popup";
    popup.hidden = true;
    popup.innerHTML = `
    <div class="flex-container alignItemsCenter flexnowrap">
      <input type="search" class="text_pole flex1" autocomplete="off" spellcheck="false" enterkeyhint="search">
      <button type="button" aria-label="\u6536\u8D77\u76EE\u5F55"><i class="fa-solid fa-chevron-up" aria-hidden="true"></i></button>
    </div>
    <div class="tle-quick-filter-bar" id="tle-directory-list" data-role="directory-results" role="listbox"></div>`;
    const input = popup.querySelector("input");
    const list = popup.querySelector('[data-role="directory-results"]');
    const more = doc.createElement("button");
    more.type = "button";
    more.textContent = "\u663E\u793A\u66F4\u591A";
    let rows = [], results = [], rendered = 0, listeners;
    const batch = 40;
    function appendPage() {
      more.remove();
      const fragment = doc.createDocumentFragment();
      const end = Math.min(results.length, rendered + batch);
      while (rendered < end) fragment.append(createRow(results[rendered++], true));
      list.append(fragment);
      if (rendered < results.length) list.append(more);
    }
    function filter(keepPosition = false) {
      const query = input.value.trim().toLocaleLowerCase();
      const top = keepPosition ? list.scrollTop : 0;
      const count = keepPosition ? rendered : 0;
      results = query ? rows.filter((row) => row.search.includes(query)) : rows;
      rendered = 0;
      more.remove();
      list.replaceChildren();
      if (results.length) {
        do {
          appendPage();
        } while (rendered < count && rendered < results.length);
      } else {
        const empty = doc.createElement("small");
        empty.setAttribute("role", "status");
        empty.textContent = "\u6CA1\u6709\u5339\u914D\u9879";
        list.append(empty);
      }
      list.scrollTop = top;
    }
    function position() {
      const bounds = workspace.getBoundingClientRect();
      const viewport = win.visualViewport;
      const available = Math.min(bounds.bottom, viewport ? viewport.offsetTop + viewport.height : win.innerHeight) - bounds.top;
      const top = Math.max(0, Math.min(trigger.getBoundingClientRect().bottom - bounds.top + 3, available - 148));
      popup.style.top = top + "px";
      popup.style.maxHeight = Math.max(0, Math.min(344, available - top - 4)) + "px";
    }
    function close() {
      if (popup.hidden) return;
      listeners.abort();
      popup.remove();
      popup.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-controls");
      input.value = "";
      results = [];
      list.replaceChildren();
      more.remove();
    }
    function open() {
      if (!compact() || loading || !rows.length || signal.aborted) return;
      workspace.append(popup);
      popup.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      trigger.setAttribute("aria-controls", list.id);
      filter();
      position();
      listeners = new win.AbortController();
      const opts = { signal: listeners.signal };
      doc.addEventListener("pointerdown", (e) => {
        if (!popup.contains(e.target) && !trigger.contains(e.target)) close();
      }, { ...opts, capture: true });
      win.visualViewport?.addEventListener("resize", position, opts);
      win.visualViewport?.addEventListener("scroll", position, opts);
      win.addEventListener("resize", position, opts);
    }
    function layout() {
      close();
      const mobile = compact();
      trigger.hidden = !mobile;
      sidebar.hidden = mobile;
      sidebar.replaceChildren();
      if (!mobile) sidebar.append(...rows.map((row) => createRow(row)));
    }
    trigger.addEventListener("click", () => popup.hidden ? open() : close(), { signal });
    popup.querySelector("button").addEventListener("click", close, { signal });
    function onKey(event) {
      if (event.isComposing || event.keyCode === 229) return;
      const { key, target } = event;
      const option = target.closest('[role="option"]');
      if (key === "Escape" && !popup.hidden) {
        event.preventDefault();
        event.stopPropagation();
        close();
        trigger.focus({ preventScroll: true });
        return;
      }
      if (target !== trigger && target !== input && !option) return;
      if (key === "Enter" || key === " " && target !== input) {
        event.preventDefault();
        if (event.repeat) return;
        if (target === trigger) trigger.click();
        else if (option) option.click();
        else if (input.value.trim()) list.querySelector('[role="option"]')?.click();
      } else if (key === "ArrowDown" || key === "ArrowUp") {
        event.preventDefault();
        if (popup.hidden) open();
        if (popup.hidden) return;
        const down = key === "ArrowDown";
        const row = option?.parentElement;
        if (down && row?.nextElementSibling === more) appendPage();
        const next = row ? down ? row.nextElementSibling : row.previousElementSibling : list.firstElementChild;
        next?.querySelector('[role="option"]')?.focus();
      } else if (key === "Tab" && target === trigger && !popup.hidden && !event.shiftKey) {
        event.preventDefault();
        input.focus();
      }
    }
    trigger.addEventListener("keydown", onKey, { signal });
    popup.addEventListener("keydown", onKey, { signal });
    input.addEventListener("input", () => filter(), { signal });
    more.addEventListener("click", appendPage, { signal });
    list.addEventListener("scroll", () => {
      if (!popup.hidden && rendered < results.length && list.scrollHeight - list.scrollTop - list.clientHeight < 80) appendPage();
    }, { signal, passive: true });
    let lastChats = false, loading = false;
    const changeLayout = () => {
      layout();
      if (compact()) update(rows, lastChats, loading);
    };
    if (media?.addEventListener) media.addEventListener("change", changeLayout, { signal });
    else if (!media) win.addEventListener("resize", () => {
      if (compact() !== sidebar.hidden) changeLayout();
    }, { signal });
    signal.addEventListener("abort", close, { once: true });
    function update(next, chats, busy) {
      lastChats = chats;
      loading = busy;
      rows = next;
      trigger.setAttribute("aria-disabled", String(busy || !rows.length));
      trigger.tabIndex = busy || !rows.length ? -1 : 0;
      if (!compact()) {
        layout();
        return;
      }
      if (busy || !sidebar.hidden) layout();
      const names = /* @__PURE__ */ new Set(), duplicates = /* @__PURE__ */ new Set();
      if (chats) for (const row of rows) {
        if (names.has(row.label)) duplicates.add(row.label);
        names.add(row.label);
      }
      for (const row of rows) {
        const avatar = chats && row.id !== "all" ? row.id : "";
        row.search = (row.label + " " + avatar).toLocaleLowerCase();
        if (avatar && duplicates.has(row.label)) row.detail = avatar;
      }
      const active = rows.find((row) => row.selectedState) || rows[0];
      current.value = active?.id ?? "";
      current.textContent = [active?.label || "\u8BF7\u9009\u62E9", active?.meta].filter((v) => v != null && v !== "").join("  \xB7  ");
      select.disabled = busy || !rows.length;
      trigger.setAttribute("aria-label", title.textContent + "\uFF0C" + [active?.label, active?.detail, active?.meta].filter(Boolean).join("\uFF0C"));
      input.placeholder = chats ? "\u641C\u7D22\u89D2\u8272\u540D\u6216\u5361\u7247\u6587\u4EF6\u540D" : "\u641C\u7D22\u5206\u7EC4";
      input.setAttribute("aria-label", input.placeholder);
      list.setAttribute("aria-label", title.textContent);
      if (!popup.hidden) {
        filter(true);
        position();
      }
    }
    return { close, update };
  }

  // runtime/features/organizer/theme-rename.js
  var normalized = (name) => name.normalize("NFC").toLowerCase();
  var valid = (name) => name && name === name.trim() && !/[<>:"/\\|?*\x00-\x1f\x7f-\x9f]|[. ]$/.test(name) && !/^(con|prn|nul|aux|com[0-9]|lpt[0-9])(?:\.|$)/i.test(name) && new TextEncoder().encode(name + ".json").length <= 255;
  function planNames(rows, existing, current) {
    const occupied = new Set(existing.map(normalized));
    const reserved = /* @__PURE__ */ new Set();
    return rows.map(([from, to]) => {
      let reason = "";
      if (from === current) reason = "\u6B63\u5728\u4F7F\u7528";
      else if (from === to) reason = "\u540D\u79F0\u672A\u53D8\u5316";
      else if (!valid(from) || !valid(to)) reason = "\u6587\u4EF6\u540D\u65E0\u6548\u6216\u8FC7\u957F";
      else if (occupied.has(normalized(to)) || reserved.has(normalized(to))) reason = "\u540D\u79F0\u51B2\u7A81";
      if (!reason) reserved.add(normalized(to));
      return { from, to, reason };
    });
  }
  function identical(left, right) {
    if (left === right) return true;
    if (!left || !right || typeof left !== "object" || typeof right !== "object" || Array.isArray(left) !== Array.isArray(right)) return false;
    const keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every((key) => Object.hasOwn(right, key) && identical(left[key], right[key]));
  }
  async function renameThemes(host, catalog, scripts, pairs, signal, progress) {
    async function post(path, body) {
      signal.throwIfAborted();
      const response = await host.fetch(path, {
        method: "POST",
        headers: host.getRequestHeaders(),
        body: JSON.stringify(body),
        cache: "no-store",
        signal
      });
      if (!response.ok) throw Error("\u9152\u9986\u64CD\u4F5C\u5931\u8D25\uFF08" + response.status + "\uFF09");
      return response;
    }
    async function read() {
      const { themes } = await (await post("/api/settings/get", {})).json();
      if (!Array.isArray(themes) || themes.some((theme) => typeof theme?.name !== "string")) {
        throw Error("\u65E0\u6CD5\u6838\u5B9E\u9152\u9986\u4FDD\u5B58\u7684\u4E3B\u9898\u3002");
      }
      const map = new Map(themes.map((theme) => [theme.name, theme]));
      if (new Set([...map.keys()].map(normalized)).size !== themes.length) throw Error("\u4E3B\u9898\u6587\u4EF6\u5B58\u5728\u91CD\u540D\uFF0C\u8BF7\u5148\u68C0\u67E5\u3002");
      return map;
    }
    const before = await read();
    const entries = await host.listThemes();
    const selected = new Set(entries.filter((row) => !row.disabled && !row.selected).map((row) => row.value));
    const plan = planNames(pairs, [...before.keys(), ...entries.map((row) => row.value)], host.getActiveTheme());
    if (!pairs.length || new Set(pairs.map(([from]) => from)).size !== pairs.length || plan.some((row) => row.reason || !before.has(row.from) || !selected.has(row.from))) {
      throw Error("\u4E3B\u9898\u76EE\u5F55\u6216\u5F53\u524D\u4E3B\u9898\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
    }
    await catalog.moveThemeReferences(pairs, true);
    await scripts.renameThemes(pairs, true);
    const copies = /* @__PURE__ */ new Map();
    for (const [from, to] of pairs) {
      progress("\u6B63\u5728\u4FDD\u5B58 " + (copies.size + 1) + " / " + pairs.length + " \xB7 " + to);
      const copy2 = { ...before.get(from), name: to };
      await post("/api/themes/save", copy2);
      copies.set(to, copy2);
    }
    const saved = await read();
    const check = ([from, to]) => identical(before.get(from), saved.get(from)) && identical(copies.get(to), saved.get(to)) && host.getActiveTheme() !== from;
    if (!pairs.every(check)) throw Error("\u4E3B\u9898\u5185\u5BB9\u6216\u4F7F\u7528\u72B6\u6001\u5DF2\u53D8\u5316\uFF0C\u5DF2\u4FDD\u7559\u65E7\u4E3B\u9898\u3002");
    signal.throwIfAborted();
    await catalog.moveThemeReferences(pairs);
    await scripts.renameThemes(pairs);
    for (const [from] of pairs) {
      try {
        if (host.getActiveTheme() === from) throw Error("\u6B63\u5728\u4F7F\u7528");
        await post("/api/themes/delete", { name: from });
      } catch (error) {
        if (signal.aborted) throw error;
      }
    }
    const final = await read();
    const removed = pairs.filter(([from, to]) => !final.has(from) && identical(copies.get(to), final.get(to)));
    host.withThemeControl((select) => {
      const gone = new Set(removed.map(([from]) => from));
      for (const option of [...select.options]) if (gone.has(option.value) && !option.selected) option.remove();
    });
    const kept = pairs.filter(([from]) => final.has(from)).map(([from]) => from);
    if (removed.length + kept.length !== pairs.length) throw Error("\u672A\u80FD\u6838\u5B9E\u5168\u90E8\u65B0\u6587\u4EF6\uFF0C\u8BF7\u5237\u65B0\u68C0\u67E5\u3002");
    return { count: removed.length, kept };
  }

  // runtime/features/organizer/content/vendor/fflate.js
  var u8 = Uint8Array;
  var u16 = Uint16Array;
  var i32 = Int32Array;
  var fleb = new u8([
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    1,
    2,
    2,
    2,
    2,
    3,
    3,
    3,
    3,
    4,
    4,
    4,
    4,
    5,
    5,
    5,
    5,
    0,
    /* unused */
    0,
    0,
    /* impossible */
    0
  ]);
  var fdeb = new u8([
    0,
    0,
    0,
    0,
    1,
    1,
    2,
    2,
    3,
    3,
    4,
    4,
    5,
    5,
    6,
    6,
    7,
    7,
    8,
    8,
    9,
    9,
    10,
    10,
    11,
    11,
    12,
    12,
    13,
    13,
    /* unused */
    0,
    0
  ]);
  var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
  var freb = function(eb, start) {
    var b = new u16(31);
    for (var i = 0; i < 31; ++i) {
      b[i] = start += 1 << eb[i - 1];
    }
    var r = new i32(b[30]);
    for (var i = 1; i < 30; ++i) {
      for (var j = b[i]; j < b[i + 1]; ++j) {
        r[j] = j - b[i] << 5 | i;
      }
    }
    return { b, r };
  };
  var _a = freb(fleb, 2);
  var fl = _a.b;
  var revfl = _a.r;
  fl[28] = 258, revfl[258] = 28;
  var _b = freb(fdeb, 0);
  var fd = _b.b;
  var revfd = _b.r;
  var rev = new u16(32768);
  for (i = 0; i < 32768; ++i) {
    x = (i & 43690) >> 1 | (i & 21845) << 1;
    x = (x & 52428) >> 2 | (x & 13107) << 2;
    x = (x & 61680) >> 4 | (x & 3855) << 4;
    rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
  }
  var x;
  var i;
  var hMap = (function(cd, mb, r) {
    var s = cd.length;
    var i = 0;
    var l = new u16(mb);
    for (; i < s; ++i) {
      if (cd[i])
        ++l[cd[i] - 1];
    }
    var le = new u16(mb);
    for (i = 1; i < mb; ++i) {
      le[i] = le[i - 1] + l[i - 1] << 1;
    }
    var co;
    if (r) {
      co = new u16(1 << mb);
      var rvb = 15 - mb;
      for (i = 0; i < s; ++i) {
        if (cd[i]) {
          var sv = i << 4 | cd[i];
          var r_1 = mb - cd[i];
          var v = le[cd[i] - 1]++ << r_1;
          for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
            co[rev[v] >> rvb] = sv;
          }
        }
      }
    } else {
      co = new u16(s);
      for (i = 0; i < s; ++i) {
        if (cd[i]) {
          co[i] = rev[le[cd[i] - 1]++] >> 15 - cd[i];
        }
      }
    }
    return co;
  });
  var flt = new u8(288);
  for (i = 0; i < 144; ++i)
    flt[i] = 8;
  var i;
  for (i = 144; i < 256; ++i)
    flt[i] = 9;
  var i;
  for (i = 256; i < 280; ++i)
    flt[i] = 7;
  var i;
  for (i = 280; i < 288; ++i)
    flt[i] = 8;
  var i;
  var fdt = new u8(32);
  for (i = 0; i < 32; ++i)
    fdt[i] = 5;
  var i;
  var flm = /* @__PURE__ */ hMap(flt, 9, 0);
  var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
  var fdm = /* @__PURE__ */ hMap(fdt, 5, 0);
  var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
  var max = function(a) {
    var m = a[0];
    for (var i = 1; i < a.length; ++i) {
      if (a[i] > m)
        m = a[i];
    }
    return m;
  };
  var bits = function(d, p, m) {
    var o = p / 8 | 0;
    return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
  };
  var bits16 = function(d, p) {
    var o = p / 8 | 0;
    return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
  };
  var shft = function(p) {
    return (p + 7) / 8 | 0;
  };
  var slc = function(v, s, e) {
    if (s == null || s < 0)
      s = 0;
    if (e == null || e > v.length)
      e = v.length;
    return new u8(v.subarray(s, e));
  };
  var ec = [
    "unexpected EOF",
    "invalid block type",
    "invalid length/literal",
    "invalid distance",
    "stream finished",
    "no stream handler",
    ,
    "no callback",
    "invalid UTF-8 data",
    "extra field too long",
    "date not in range 1980-2099",
    "filename too long",
    "stream finishing",
    "invalid zip data"
    // determined by unknown compression method
  ];
  var err = function(ind, msg, nt) {
    var e = new Error(msg || ec[ind]);
    e.code = ind;
    if (Error.captureStackTrace)
      Error.captureStackTrace(e, err);
    if (!nt)
      throw e;
    return e;
  };
  var inflt = function(dat, st, buf, dict) {
    var sl = dat.length, dl = dict ? dict.length : 0;
    if (!sl || st.f && !st.l)
      return buf || new u8(0);
    var noBuf = !buf;
    var resize = noBuf || st.i != 2;
    var noSt = st.i;
    if (noBuf)
      buf = new u8(sl * 3);
    var cbuf = function(l2) {
      var bl = buf.length;
      if (l2 > bl) {
        var nbuf = new u8(Math.max(bl * 2, l2));
        nbuf.set(buf);
        buf = nbuf;
      }
    };
    var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
    var tbts = sl * 8;
    do {
      if (!lm) {
        final = bits(dat, pos, 1);
        var type = bits(dat, pos + 1, 3);
        pos += 3;
        if (!type) {
          var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
          if (t > sl) {
            if (noSt)
              err(0);
            break;
          }
          if (resize)
            cbuf(bt + l);
          buf.set(dat.subarray(s, t), bt);
          st.b = bt += l, st.p = pos = t * 8, st.f = final;
          continue;
        } else if (type == 1)
          lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
        else if (type == 2) {
          var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
          var tl = hLit + bits(dat, pos + 5, 31) + 1;
          pos += 14;
          var ldt = new u8(tl);
          var clt = new u8(19);
          for (var i = 0; i < hcLen; ++i) {
            clt[clim[i]] = bits(dat, pos + i * 3, 7);
          }
          pos += hcLen * 3;
          var clb = max(clt), clbmsk = (1 << clb) - 1;
          var clm = hMap(clt, clb, 1);
          for (var i = 0; i < tl; ) {
            var r = clm[bits(dat, pos, clbmsk)];
            pos += r & 15;
            var s = r >> 4;
            if (s < 16) {
              ldt[i++] = s;
            } else {
              var c = 0, n = 0;
              if (s == 16)
                n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i - 1];
              else if (s == 17)
                n = 3 + bits(dat, pos, 7), pos += 3;
              else if (s == 18)
                n = 11 + bits(dat, pos, 127), pos += 7;
              while (n--)
                ldt[i++] = c;
            }
          }
          var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
          lbt = max(lt);
          dbt = max(dt);
          lm = hMap(lt, lbt, 1);
          dm = hMap(dt, dbt, 1);
        } else
          err(1);
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
      }
      if (resize)
        cbuf(bt + 131072);
      var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
      var lpos = pos;
      for (; ; lpos = pos) {
        var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
        pos += c & 15;
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
        if (!c)
          err(2);
        if (sym < 256)
          buf[bt++] = sym;
        else if (sym == 256) {
          lpos = pos, lm = null;
          break;
        } else {
          var add = sym - 254;
          if (sym > 264) {
            var i = sym - 257, b = fleb[i];
            add = bits(dat, pos, (1 << b) - 1) + fl[i];
            pos += b;
          }
          var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
          if (!d)
            err(3);
          pos += d & 15;
          var dt = fd[dsym];
          if (dsym > 3) {
            var b = fdeb[dsym];
            dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
          }
          if (pos > tbts) {
            if (noSt)
              err(0);
            break;
          }
          if (resize)
            cbuf(bt + 131072);
          var end = bt + add;
          if (bt < dt) {
            var shift = dl - dt, dend = Math.min(dt, end);
            if (shift + bt < 0)
              err(3);
            for (; bt < dend; ++bt)
              buf[bt] = dict[shift + bt];
          }
          for (; bt < end; ++bt)
            buf[bt] = buf[bt - dt];
        }
      }
      st.l = lm, st.p = lpos, st.b = bt, st.f = final;
      if (lm)
        final = 1, st.m = lbt, st.d = dm, st.n = dbt;
    } while (!final);
    return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
  };
  var wbits = function(d, p, v) {
    v <<= p & 7;
    var o = p / 8 | 0;
    d[o] |= v;
    d[o + 1] |= v >> 8;
  };
  var wbits16 = function(d, p, v) {
    v <<= p & 7;
    var o = p / 8 | 0;
    d[o] |= v;
    d[o + 1] |= v >> 8;
    d[o + 2] |= v >> 16;
  };
  var hTree = function(d, mb) {
    var t = [];
    for (var i = 0; i < d.length; ++i) {
      if (d[i])
        t.push({ s: i, f: d[i] });
    }
    var s = t.length;
    var t2 = t.slice();
    if (!s)
      return { t: et, l: 0 };
    if (s == 1) {
      var v = new u8(t[0].s + 1);
      v[t[0].s] = 1;
      return { t: v, l: 1 };
    }
    t.sort(function(a, b) {
      return a.f - b.f;
    });
    t.push({ s: -1, f: 25001 });
    var l = t[0], r = t[1], i0 = 0, i1 = 1, i2 = 2;
    t[0] = { s: -1, f: l.f + r.f, l, r };
    while (i1 != s - 1) {
      l = t[t[i0].f < t[i2].f ? i0++ : i2++];
      r = t[i0 != i1 && t[i0].f < t[i2].f ? i0++ : i2++];
      t[i1++] = { s: -1, f: l.f + r.f, l, r };
    }
    var maxSym = t2[0].s;
    for (var i = 1; i < s; ++i) {
      if (t2[i].s > maxSym)
        maxSym = t2[i].s;
    }
    var tr = new u16(maxSym + 1);
    var mbt = ln(t[i1 - 1], tr, 0);
    if (mbt > mb) {
      var i = 0, dt = 0;
      var lft = mbt - mb, cst = 1 << lft;
      t2.sort(function(a, b) {
        return tr[b.s] - tr[a.s] || a.f - b.f;
      });
      for (; i < s; ++i) {
        var i2_1 = t2[i].s;
        if (tr[i2_1] > mb) {
          dt += cst - (1 << mbt - tr[i2_1]);
          tr[i2_1] = mb;
        } else
          break;
      }
      dt >>= lft;
      while (dt > 0) {
        var i2_2 = t2[i].s;
        if (tr[i2_2] < mb)
          dt -= 1 << mb - tr[i2_2]++ - 1;
        else
          ++i;
      }
      for (; i >= 0 && dt; --i) {
        var i2_3 = t2[i].s;
        if (tr[i2_3] == mb) {
          --tr[i2_3];
          ++dt;
        }
      }
      mbt = mb;
    }
    return { t: new u8(tr), l: mbt };
  };
  var ln = function(n, l, d) {
    return n.s == -1 ? Math.max(ln(n.l, l, d + 1), ln(n.r, l, d + 1)) : l[n.s] = d;
  };
  var lc = function(c) {
    var s = c.length;
    while (s && !c[--s])
      ;
    var cl = new u16(++s);
    var cli = 0, cln = c[0], cls = 1;
    var w = function(v) {
      cl[cli++] = v;
    };
    for (var i = 1; i <= s; ++i) {
      if (c[i] == cln && i != s)
        ++cls;
      else {
        if (!cln && cls > 2) {
          for (; cls > 138; cls -= 138)
            w(32754);
          if (cls > 2) {
            w(cls > 10 ? cls - 11 << 5 | 28690 : cls - 3 << 5 | 12305);
            cls = 0;
          }
        } else if (cls > 3) {
          w(cln), --cls;
          for (; cls > 6; cls -= 6)
            w(8304);
          if (cls > 2)
            w(cls - 3 << 5 | 8208), cls = 0;
        }
        while (cls--)
          w(cln);
        cls = 1;
        cln = c[i];
      }
    }
    return { c: cl.subarray(0, cli), n: s };
  };
  var clen = function(cf, cl) {
    var l = 0;
    for (var i = 0; i < cl.length; ++i)
      l += cf[i] * cl[i];
    return l;
  };
  var wfblk = function(out, pos, dat) {
    var s = dat.length;
    var o = shft(pos + 2);
    out[o] = s & 255;
    out[o + 1] = s >> 8;
    out[o + 2] = out[o] ^ 255;
    out[o + 3] = out[o + 1] ^ 255;
    for (var i = 0; i < s; ++i)
      out[o + i + 4] = dat[i];
    return (o + 4 + s) * 8;
  };
  var wblk = function(dat, out, final, syms, lf, df, eb, li, bs, bl, p) {
    wbits(out, p++, final);
    ++lf[256];
    var _a2 = hTree(lf, 15), dlt = _a2.t, mlb = _a2.l;
    var _b2 = hTree(df, 15), ddt = _b2.t, mdb = _b2.l;
    var _c = lc(dlt), lclt = _c.c, nlc = _c.n;
    var _d = lc(ddt), lcdt = _d.c, ndc = _d.n;
    var lcfreq = new u16(19);
    for (var i = 0; i < lclt.length; ++i)
      ++lcfreq[lclt[i] & 31];
    for (var i = 0; i < lcdt.length; ++i)
      ++lcfreq[lcdt[i] & 31];
    var _e = hTree(lcfreq, 7), lct = _e.t, mlcb = _e.l;
    var nlcc = 19;
    for (; nlcc > 4 && !lct[clim[nlcc - 1]]; --nlcc)
      ;
    var flen = bl + 5 << 3;
    var ftlen = clen(lf, flt) + clen(df, fdt) + eb;
    var dtlen = clen(lf, dlt) + clen(df, ddt) + eb + 14 + 3 * nlcc + clen(lcfreq, lct) + 2 * lcfreq[16] + 3 * lcfreq[17] + 7 * lcfreq[18];
    if (bs >= 0 && flen <= ftlen && flen <= dtlen)
      return wfblk(out, p, dat.subarray(bs, bs + bl));
    var lm, ll, dm, dl;
    wbits(out, p, 1 + (dtlen < ftlen)), p += 2;
    if (dtlen < ftlen) {
      lm = hMap(dlt, mlb, 0), ll = dlt, dm = hMap(ddt, mdb, 0), dl = ddt;
      var llm = hMap(lct, mlcb, 0);
      wbits(out, p, nlc - 257);
      wbits(out, p + 5, ndc - 1);
      wbits(out, p + 10, nlcc - 4);
      p += 14;
      for (var i = 0; i < nlcc; ++i)
        wbits(out, p + 3 * i, lct[clim[i]]);
      p += 3 * nlcc;
      var lcts = [lclt, lcdt];
      for (var it = 0; it < 2; ++it) {
        var clct = lcts[it];
        for (var i = 0; i < clct.length; ++i) {
          var len = clct[i] & 31;
          wbits(out, p, llm[len]), p += lct[len];
          if (len > 15)
            wbits(out, p, clct[i] >> 5 & 127), p += clct[i] >> 12;
        }
      }
    } else {
      lm = flm, ll = flt, dm = fdm, dl = fdt;
    }
    for (var i = 0; i < li; ++i) {
      var sym = syms[i];
      if (sym > 255) {
        var len = sym >> 18 & 31;
        wbits16(out, p, lm[len + 257]), p += ll[len + 257];
        if (len > 7)
          wbits(out, p, sym >> 23 & 31), p += fleb[len];
        var dst = sym & 31;
        wbits16(out, p, dm[dst]), p += dl[dst];
        if (dst > 3)
          wbits16(out, p, sym >> 5 & 8191), p += fdeb[dst];
      } else {
        wbits16(out, p, lm[sym]), p += ll[sym];
      }
    }
    wbits16(out, p, lm[256]);
    return p + ll[256];
  };
  var deo = /* @__PURE__ */ new i32([65540, 131080, 131088, 131104, 262176, 1048704, 1048832, 2114560, 2117632]);
  var et = /* @__PURE__ */ new u8(0);
  var dflt = function(dat, lvl, plvl, pre, post, st) {
    var s = st.z || dat.length;
    var o = new u8(pre + s + 5 * (1 + Math.ceil(s / 7e3)) + post);
    var w = o.subarray(pre, o.length - post);
    var lst = st.l;
    var pos = (st.r || 0) & 7;
    if (lvl) {
      if (pos)
        w[0] = st.r >> 3;
      var opt = deo[lvl - 1];
      var n = opt >> 13, c = opt & 8191;
      var msk_1 = (1 << plvl) - 1;
      var prev = st.p || new u16(32768), head = st.h || new u16(msk_1 + 1);
      var bs1_1 = Math.ceil(plvl / 3), bs2_1 = 2 * bs1_1;
      var hsh = function(i2) {
        return (dat[i2] ^ dat[i2 + 1] << bs1_1 ^ dat[i2 + 2] << bs2_1) & msk_1;
      };
      var syms = new i32(25e3);
      var lf = new u16(288), df = new u16(32);
      var lc_1 = 0, eb = 0, i = st.i || 0, li = 0, wi = st.w || 0, bs = 0;
      for (; i + 2 < s; ++i) {
        var hv = hsh(i);
        var imod = i & 32767, pimod = head[hv];
        prev[imod] = pimod;
        head[hv] = imod;
        if (wi <= i) {
          var rem = s - i;
          if ((lc_1 > 7e3 || li > 24576) && (rem > 423 || !lst)) {
            pos = wblk(dat, w, 0, syms, lf, df, eb, li, bs, i - bs, pos);
            li = lc_1 = eb = 0, bs = i;
            for (var j = 0; j < 286; ++j)
              lf[j] = 0;
            for (var j = 0; j < 30; ++j)
              df[j] = 0;
          }
          var l = 2, d = 0, ch_1 = c, dif = imod - pimod & 32767;
          if (rem > 2 && hv == hsh(i - dif)) {
            var maxn = Math.min(n, rem) - 1;
            var maxd = Math.min(32767, i);
            var ml = Math.min(258, rem);
            while (dif <= maxd && --ch_1 && imod != pimod) {
              if (dat[i + l] == dat[i + l - dif]) {
                var nl = 0;
                for (; nl < ml && dat[i + nl] == dat[i + nl - dif]; ++nl)
                  ;
                if (nl > l) {
                  l = nl, d = dif;
                  if (nl > maxn)
                    break;
                  var mmd = Math.min(dif, nl - 2);
                  var md = 0;
                  for (var j = 0; j < mmd; ++j) {
                    var ti = i - dif + j & 32767;
                    var pti = prev[ti];
                    var cd = ti - pti & 32767;
                    if (cd > md)
                      md = cd, pimod = ti;
                  }
                }
              }
              imod = pimod, pimod = prev[imod];
              dif += imod - pimod & 32767;
            }
          }
          if (d) {
            syms[li++] = 268435456 | revfl[l] << 18 | revfd[d];
            var lin = revfl[l] & 31, din = revfd[d] & 31;
            eb += fleb[lin] + fdeb[din];
            ++lf[257 + lin];
            ++df[din];
            wi = i + l;
            ++lc_1;
          } else {
            syms[li++] = dat[i];
            ++lf[dat[i]];
          }
        }
      }
      for (i = Math.max(i, wi); i < s; ++i) {
        syms[li++] = dat[i];
        ++lf[dat[i]];
      }
      pos = wblk(dat, w, lst, syms, lf, df, eb, li, bs, i - bs, pos);
      if (!lst) {
        st.r = pos & 7 | w[pos / 8 | 0] << 3;
        pos -= 7;
        st.h = head, st.p = prev, st.i = i, st.w = wi;
      }
    } else {
      for (var i = st.w || 0; i < s + lst; i += 65535) {
        var e = i + 65535;
        if (e >= s) {
          w[pos / 8 | 0] = lst;
          e = s;
        }
        pos = wfblk(w, pos + 1, dat.subarray(i, e));
      }
      st.i = s;
    }
    return slc(o, 0, pre + shft(pos) + post);
  };
  var crct = /* @__PURE__ */ (function() {
    var t = new Int32Array(256);
    for (var i = 0; i < 256; ++i) {
      var c = i, k = 9;
      while (--k)
        c = (c & 1 && -306674912) ^ c >>> 1;
      t[i] = c;
    }
    return t;
  })();
  var crc = function() {
    var c = -1;
    return {
      p: function(d) {
        var cr = c;
        for (var i = 0; i < d.length; ++i)
          cr = crct[cr & 255 ^ d[i]] ^ cr >>> 8;
        c = cr;
      },
      d: function() {
        return ~c;
      }
    };
  };
  var dopt = function(dat, opt, pre, post, st) {
    if (!st) {
      st = { l: 1 };
      if (opt.dictionary) {
        var dict = opt.dictionary.subarray(-32768);
        var newDat = new u8(dict.length + dat.length);
        newDat.set(dict);
        newDat.set(dat, dict.length);
        dat = newDat;
        st.w = dict.length;
      }
    }
    return dflt(dat, opt.level == null ? 6 : opt.level, opt.mem == null ? st.l ? Math.ceil(Math.max(8, Math.min(13, Math.log(dat.length))) * 1.5) : 20 : 12 + opt.mem, pre, post, st);
  };
  var mrg = function(a, b) {
    var o = {};
    for (var k in a)
      o[k] = a[k];
    for (var k in b)
      o[k] = b[k];
    return o;
  };
  var b2 = function(d, b) {
    return d[b] | d[b + 1] << 8;
  };
  var b4 = function(d, b) {
    return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
  };
  var b8 = function(d, b) {
    return b4(d, b) + b4(d, b + 4) * 4294967296;
  };
  var wbytes = function(d, b, v) {
    for (; v; ++b)
      d[b] = v, v >>>= 8;
  };
  function deflateSync(data, opts) {
    return dopt(data, opts || {}, 0, 0);
  }
  function inflateSync(data, opts) {
    return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
  }
  var fltn = function(d, p, t, o) {
    for (var k in d) {
      var val = d[k], n = p + k, op = o;
      if (Array.isArray(val))
        op = mrg(o, val[1]), val = val[0];
      if (val instanceof u8)
        t[n] = [val, op];
      else {
        t[n += "/"] = [new u8(0), op];
        fltn(val, n, t, o);
      }
    }
  };
  var te = typeof TextEncoder != "undefined" && /* @__PURE__ */ new TextEncoder();
  var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
  var tds = 0;
  try {
    td.decode(et, { stream: true });
    tds = 1;
  } catch (e) {
  }
  var dutf8 = function(d) {
    for (var r = "", i = 0; ; ) {
      var c = d[i++];
      var eb = (c > 127) + (c > 223) + (c > 239);
      if (i + eb > d.length)
        return { s: r, r: slc(d, i - 1) };
      if (!eb)
        r += String.fromCharCode(c);
      else if (eb == 3) {
        c = ((c & 15) << 18 | (d[i++] & 63) << 12 | (d[i++] & 63) << 6 | d[i++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
      } else if (eb & 1)
        r += String.fromCharCode((c & 31) << 6 | d[i++] & 63);
      else
        r += String.fromCharCode((c & 15) << 12 | (d[i++] & 63) << 6 | d[i++] & 63);
    }
  };
  function strToU8(str, latin1) {
    if (latin1) {
      var ar_1 = new u8(str.length);
      for (var i = 0; i < str.length; ++i)
        ar_1[i] = str.charCodeAt(i);
      return ar_1;
    }
    if (te)
      return te.encode(str);
    var l = str.length;
    var ar = new u8(str.length + (str.length >> 1));
    var ai = 0;
    var w = function(v) {
      ar[ai++] = v;
    };
    for (var i = 0; i < l; ++i) {
      if (ai + 5 > ar.length) {
        var n = new u8(ai + 8 + (l - i << 1));
        n.set(ar);
        ar = n;
      }
      var c = str.charCodeAt(i);
      if (c < 128 || latin1)
        w(c);
      else if (c < 2048)
        w(192 | c >> 6), w(128 | c & 63);
      else if (c > 55295 && c < 57344)
        c = 65536 + (c & 1023 << 10) | str.charCodeAt(++i) & 1023, w(240 | c >> 18), w(128 | c >> 12 & 63), w(128 | c >> 6 & 63), w(128 | c & 63);
      else
        w(224 | c >> 12), w(128 | c >> 6 & 63), w(128 | c & 63);
    }
    return slc(ar, 0, ai);
  }
  function strFromU8(dat, latin1) {
    if (latin1) {
      var r = "";
      for (var i = 0; i < dat.length; i += 16384)
        r += String.fromCharCode.apply(null, dat.subarray(i, i + 16384));
      return r;
    } else if (td) {
      return td.decode(dat);
    } else {
      var _a2 = dutf8(dat), s = _a2.s, r = _a2.r;
      if (r.length)
        err(8);
      return s;
    }
  }
  var slzh = function(d, b) {
    return b + 30 + b2(d, b + 26) + b2(d, b + 28);
  };
  var zh = function(d, b, z) {
    var fnl = b2(d, b + 28), fn = strFromU8(d.subarray(b + 46, b + 46 + fnl), !(b2(d, b + 8) & 2048)), es = b + 46 + fnl, bs = b4(d, b + 20);
    var _a2 = z && bs == 4294967295 ? z64e(d, es) : [bs, b4(d, b + 24), b4(d, b + 42)], sc = _a2[0], su = _a2[1], off = _a2[2];
    return [b2(d, b + 10), sc, su, fn, es + b2(d, b + 30) + b2(d, b + 32), off];
  };
  var z64e = function(d, b) {
    for (; b2(d, b) != 1; b += 4 + b2(d, b + 2))
      ;
    return [b8(d, b + 12), b8(d, b + 4), b8(d, b + 20)];
  };
  var exfl = function(ex) {
    var le = 0;
    if (ex) {
      for (var k in ex) {
        var l = ex[k].length;
        if (l > 65535)
          err(9);
        le += l + 4;
      }
    }
    return le;
  };
  var wzh = function(d, b, f, fn, u, c, ce, co) {
    var fl2 = fn.length, ex = f.extra, col = co && co.length;
    var exl = exfl(ex);
    wbytes(d, b, ce != null ? 33639248 : 67324752), b += 4;
    if (ce != null)
      d[b++] = 20, d[b++] = f.os;
    d[b] = 20, b += 2;
    d[b++] = f.flag << 1 | (c < 0 && 8), d[b++] = u && 8;
    d[b++] = f.compression & 255, d[b++] = f.compression >> 8;
    var dt = new Date(f.mtime == null ? Date.now() : f.mtime), y = dt.getFullYear() - 1980;
    if (y < 0 || y > 119)
      err(10);
    wbytes(d, b, y << 25 | dt.getMonth() + 1 << 21 | dt.getDate() << 16 | dt.getHours() << 11 | dt.getMinutes() << 5 | dt.getSeconds() >> 1), b += 4;
    if (c != -1) {
      wbytes(d, b, f.crc);
      wbytes(d, b + 4, c < 0 ? -c - 2 : c);
      wbytes(d, b + 8, f.size);
    }
    wbytes(d, b + 12, fl2);
    wbytes(d, b + 14, exl), b += 16;
    if (ce != null) {
      wbytes(d, b, col);
      wbytes(d, b + 6, f.attrs);
      wbytes(d, b + 10, ce), b += 14;
    }
    d.set(fn, b);
    b += fl2;
    if (exl) {
      for (var k in ex) {
        var exf = ex[k], l = exf.length;
        wbytes(d, b, +k);
        wbytes(d, b + 2, l);
        d.set(exf, b + 4), b += 4 + l;
      }
    }
    if (col)
      d.set(co, b), b += col;
    return b;
  };
  var wzf = function(o, b, c, d, e) {
    wbytes(o, b, 101010256);
    wbytes(o, b + 8, c);
    wbytes(o, b + 10, c);
    wbytes(o, b + 12, d);
    wbytes(o, b + 16, e);
  };
  var ZipPassThrough = /* @__PURE__ */ (function() {
    function ZipPassThrough2(filename) {
      this.filename = filename;
      this.c = crc();
      this.size = 0;
      this.compression = 0;
    }
    ZipPassThrough2.prototype.process = function(chunk, final) {
      this.ondata(null, chunk, final);
    };
    ZipPassThrough2.prototype.push = function(chunk, final) {
      if (!this.ondata)
        err(5);
      this.c.p(chunk);
      this.size += chunk.length;
      if (final)
        this.crc = this.c.d();
      this.process(chunk, final || false);
    };
    return ZipPassThrough2;
  })();
  var Zip = /* @__PURE__ */ (function() {
    function Zip2(cb) {
      this.ondata = cb;
      this.u = [];
      this.d = 1;
    }
    Zip2.prototype.add = function(file) {
      var _this = this;
      if (!this.ondata)
        err(5);
      if (this.d & 2)
        this.ondata(err(4 + (this.d & 1) * 8, 0, 1), null, false);
      else {
        var f = strToU8(file.filename), fl_1 = f.length;
        var com = file.comment, o = com && strToU8(com);
        var u = fl_1 != file.filename.length || o && com.length != o.length;
        var hl_1 = fl_1 + exfl(file.extra) + 30;
        if (fl_1 > 65535)
          this.ondata(err(11, 0, 1), null, false);
        var header = new u8(hl_1);
        wzh(header, 0, file, f, u, -1);
        var chks_1 = [header];
        var pAll_1 = function() {
          for (var _i = 0, chks_2 = chks_1; _i < chks_2.length; _i++) {
            var chk = chks_2[_i];
            _this.ondata(null, chk, false);
          }
          chks_1 = [];
        };
        var tr_1 = this.d;
        this.d = 0;
        var ind_1 = this.u.length;
        var uf_1 = mrg(file, {
          f,
          u,
          o,
          t: function() {
            if (file.terminate)
              file.terminate();
          },
          r: function() {
            pAll_1();
            if (tr_1) {
              var nxt = _this.u[ind_1 + 1];
              if (nxt)
                nxt.r();
              else
                _this.d = 1;
            }
            tr_1 = 1;
          }
        });
        var cl_1 = 0;
        file.ondata = function(err2, dat, final) {
          if (err2) {
            _this.ondata(err2, dat, final);
            _this.terminate();
          } else {
            cl_1 += dat.length;
            chks_1.push(dat);
            if (final) {
              var dd = new u8(16);
              wbytes(dd, 0, 134695760);
              wbytes(dd, 4, file.crc);
              wbytes(dd, 8, cl_1);
              wbytes(dd, 12, file.size);
              chks_1.push(dd);
              uf_1.c = cl_1, uf_1.b = hl_1 + cl_1 + 16, uf_1.crc = file.crc, uf_1.size = file.size;
              if (tr_1)
                uf_1.r();
              tr_1 = 1;
            } else if (tr_1)
              pAll_1();
          }
        };
        this.u.push(uf_1);
      }
    };
    Zip2.prototype.end = function() {
      var _this = this;
      if (this.d & 2) {
        this.ondata(err(4 + (this.d & 1) * 8, 0, 1), null, true);
        return;
      }
      if (this.d)
        this.e();
      else
        this.u.push({
          r: function() {
            if (!(_this.d & 1))
              return;
            _this.u.splice(-1, 1);
            _this.e();
          },
          t: function() {
          }
        });
      this.d = 3;
    };
    Zip2.prototype.e = function() {
      var bt = 0, l = 0, tl = 0;
      for (var _i = 0, _a2 = this.u; _i < _a2.length; _i++) {
        var f = _a2[_i];
        tl += 46 + f.f.length + exfl(f.extra) + (f.o ? f.o.length : 0);
      }
      var out = new u8(tl + 22);
      for (var _b2 = 0, _c = this.u; _b2 < _c.length; _b2++) {
        var f = _c[_b2];
        wzh(out, bt, f, f.f, f.u, -f.c - 2, l, f.o);
        bt += 46 + f.f.length + exfl(f.extra) + (f.o ? f.o.length : 0), l += f.b;
      }
      wzf(out, bt, this.u.length, tl, l);
      this.ondata(null, out, true);
      this.d = 2;
    };
    Zip2.prototype.terminate = function() {
      for (var _i = 0, _a2 = this.u; _i < _a2.length; _i++) {
        var f = _a2[_i];
        f.t();
      }
      this.d = 2;
    };
    return Zip2;
  })();
  function zipSync(data, opts) {
    if (!opts)
      opts = {};
    var r = {};
    var files = [];
    fltn(data, "", r, opts);
    var o = 0;
    var tot = 0;
    for (var fn in r) {
      var _a2 = r[fn], file = _a2[0], p = _a2[1];
      var compression = p.level == 0 ? 0 : 8;
      var f = strToU8(fn), s = f.length;
      var com = p.comment, m = com && strToU8(com), ms = m && m.length;
      var exl = exfl(p.extra);
      if (s > 65535)
        err(11);
      var d = compression ? deflateSync(file, p) : file, l = d.length;
      var c = crc();
      c.p(file);
      files.push(mrg(p, {
        size: file.length,
        crc: c.d(),
        c: d,
        f,
        m,
        u: s != fn.length || m && com.length != ms,
        o,
        compression
      }));
      o += 30 + s + exl + l;
      tot += 76 + 2 * (s + exl) + (ms || 0) + l;
    }
    var out = new u8(tot + 22), oe = o, cdl = tot - o;
    for (var i = 0; i < files.length; ++i) {
      var f = files[i];
      wzh(out, f.o, f, f.f, f.u, f.c.length);
      var badd = 30 + f.f.length + exfl(f.extra);
      out.set(f.c, f.o + badd);
      wzh(out, o, f, f.f, f.u, f.c.length, f.o, f.m), o += 16 + badd + (f.m ? f.m.length : 0);
    }
    wzf(out, o, files.length, cdl, oe);
    return out;
  }
  function unzipSync(data, opts) {
    var files = {};
    var e = data.length - 22;
    for (; b4(data, e) != 101010256; --e) {
      if (!e || data.length - e > 65558)
        err(13);
    }
    ;
    var c = b2(data, e + 8);
    if (!c)
      return {};
    var o = b4(data, e + 16);
    var z = o == 4294967295 || c == 65535;
    if (z) {
      var ze = b4(data, e - 12);
      z = b4(data, ze) == 101075792;
      if (z) {
        c = b4(data, ze + 32);
        o = b4(data, ze + 48);
      }
    }
    var fltr = opts && opts.filter;
    for (var i = 0; i < c; ++i) {
      var _a2 = zh(data, o, z), c_2 = _a2[0], sc = _a2[1], su = _a2[2], fn = _a2[3], no = _a2[4], off = _a2[5], b = slzh(data, off);
      o = no;
      if (!fltr || fltr({
        name: fn,
        size: sc,
        originalSize: su,
        compression: c_2
      })) {
        if (!c_2)
          files[fn] = slc(data, b, b + sc);
        else if (c_2 == 8)
          files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
        else
          err(14, "unknown compression type " + c_2);
      }
    }
    return files;
  }

  // runtime/features/organizer/background-export.js
  async function exportOriginals(host, service, entries, signal, progress) {
    if (!entries.length) return;
    const batch = entries.length > 1;
    const parts = [];
    const archive = batch && new Zip((error, chunk) => {
      if (error) throw error;
      parts.push(new Blob([chunk]));
    });
    const names = /* @__PURE__ */ new Set();
    let output, total = 0;
    for (const item of entries) {
      signal.throwIfAborted();
      const name = item.value;
      const normalized2 = name.normalize("NFC").toLowerCase();
      if (names.has(normalized2)) throw Error("\u6587\u4EF6\u540D\u51B2\u7A81\uFF0C\u8BF7\u5206\u5F00\u5BFC\u51FA\uFF1A" + name);
      names.add(normalized2);
      progress("\u6B63\u5728\u8BFB\u53D6\u539F\u56FE " + names.size + " / " + entries.length);
      const blob = await service.readBackgroundOriginal(item, { signal });
      if (!batch) {
        output = blob;
        break;
      }
      total += blob.size;
      if (total >= 4278190080 || names.size >= 65535) throw Error("\u8D85\u51FA ZIP \u5BB9\u91CF\uFF0C\u8BF7\u5206\u6279\u5BFC\u51FA\u3002");
      const file = new ZipPassThrough(name);
      archive.add(file);
      for (let offset = 0; offset < blob.size; offset += 1024 * 1024) {
        signal.throwIfAborted();
        const end = Math.min(offset + 1024 * 1024, blob.size);
        file.push(new Uint8Array(await blob.slice(offset, end).arrayBuffer()), end === blob.size);
      }
    }
    signal.throwIfAborted();
    if (batch) {
      archive.end();
      output = new Blob(parts, { type: "application/zip" });
    }
    const filename = batch ? "TLE-backgrounds.zip" : entries[0].value;
    if (host.getInfo().id === "tt") {
      const native = await host.importHostModule("/scripts/utils.js");
      signal.throwIfAborted();
      const result = await native.download(output, filename, output.type, { throwOnFailure: true });
      if (result?.delivered === false) throw Error("\u672A\u4FDD\u5B58\u80CC\u666F\u6587\u4EF6\u3002");
    } else {
      const win = host.hostWindow;
      const url = win.URL.createObjectURL(output);
      const link = host.hostDocument.createElement("a");
      try {
        link.href = url;
        link.download = filename;
        host.hostDocument.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        win.setTimeout(() => win.URL.revokeObjectURL(url), 1e3);
      }
    }
    progress("\u5DF2\u53D1\u8D77\u4E0B\u8F7D\uFF1A" + filename);
  }

  // runtime/features/organizer/content/batch-engine.js
  function validateRules(input, { searchOnly = false } = {}) {
    if (!Array.isArray(input) || !input.length || input.length > 200) throw Error("\u8BF7\u586B\u5199 1\uFF5E200 \u6761\u66FF\u6362\u89C4\u5219\u3002");
    const seen = /* @__PURE__ */ new Map(), warnings = [], rules = input.map((rule, index) => {
      if (typeof rule.find !== "string" || !rule.find || rule.find.length > 5e3 || typeof rule.replace !== "string" || rule.replace.length > 5e4) throw Error(`\u7B2C ${index + 1} \u6761\u89C4\u5219\u4E3A\u7A7A\u6216\u8FC7\u957F\u3002`);
      if (seen.has(rule.find)) throw Error(`\u7B2C ${index + 1} \u6761\u4E0E\u7B2C ${seen.get(rule.find) + 1} \u6761\u67E5\u627E\u5185\u5BB9\u91CD\u590D${input[seen.get(rule.find)].replace !== rule.replace ? "\u4E14\u66FF\u6362\u76EE\u6807\u51B2\u7A81" : ""}\u3002`);
      seen.set(rule.find, index);
      if (!searchOnly && rule.find === rule.replace) warnings.push(`\u7B2C ${index + 1} \u6761\u524D\u540E\u76F8\u540C\uFF0C\u5C06\u8DF3\u8FC7\u3002`);
      return { find: rule.find, replace: rule.replace };
    });
    if (searchOnly) return { rules, warnings };
    const edges = rules.map((a) => rules.flatMap((b, i) => a.replace.includes(b.find) ? [i] : []));
    const state = new Uint8Array(rules.length);
    const visit = (i) => {
      if (state[i] === 1) return true;
      if (state[i] === 2) return false;
      state[i] = 1;
      const cycle = edges[i].some(visit);
      state[i] = 2;
      return cycle;
    };
    if (rules.some((_, i) => visit(i))) warnings.push("\u89C4\u5219\u5B58\u5728\u5FAA\u73AF\u5173\u7CFB\uFF1B\u672C\u6B21\u4F7F\u7528\u539F\u6587\u975E\u7EA7\u8054\u66FF\u6362\uFF0C\u91CD\u590D\u6267\u884C\u4ECD\u53EF\u80FD\u53CD\u5411\u6539\u56DE\u3002");
    else if (edges.some((a) => a.length)) warnings.push("\u66FF\u6362\u5185\u5BB9\u5305\u542B\u5176\u4ED6\u67E5\u627E\u8BCD\uFF1B\u672C\u6B21\u4E0D\u4F1A\u7EE7\u7EED\u66FF\u6362\u65B0\u751F\u6210\u7684\u5185\u5BB9\u3002");
    if (rules.some((a, i) => rules.some((b, j) => i !== j && a.find.includes(b.find)))) warnings.push("\u67E5\u627E\u8BCD\u5B58\u5728\u91CD\u53E0\uFF0C\u4F18\u5148\u4FDD\u7559\u8F83\u957F\u5339\u914D\uFF0C\u540C\u957F\u5EA6\u6309\u89C4\u5219\u987A\u5E8F\u3002");
    return { rules, warnings };
  }
  function compileRules(input, { searchOnly = false } = {}) {
    const { rules, warnings } = validateRules(input, { searchOnly }), trie = /* @__PURE__ */ new Map();
    rules.forEach((rule, i) => {
      if (!searchOnly && rule.find === rule.replace) return;
      let node = trie;
      for (let n = 0; n < rule.find.length; n++) {
        if (!node.has(rule.find[n])) node.set(rule.find[n], /* @__PURE__ */ new Map());
        node = node.get(rule.find[n]);
      }
      node.rule = i;
    });
    return { rules, warnings, trie };
  }
  function* matchSteps(text2, compiled, limit) {
    const candidates = [];
    let work = 0;
    for (let start = 0; start < text2.length; start++) {
      if (++work % 5e4 === 0) yield;
      let node = compiled.trie;
      for (let end = start; end < text2.length; end++) {
        if (++work % 5e4 === 0) yield;
        node = node.get(text2[end]);
        if (!node) break;
        if (node.rule !== void 0) {
          candidates.push({ start, end: end + 1, rule: node.rule });
          if (candidates.length > limit) throw Error("\u5339\u914D\u6570\u91CF\u8D85\u8FC7\u5B89\u5168\u4E0A\u9650\uFF0C\u8BF7\u7F29\u5C0F\u8303\u56F4\u540E\u91CD\u65B0\u626B\u63CF\u3002");
        }
      }
    }
    candidates.sort((a, b) => b.end - b.start - (a.end - a.start) || a.rule - b.rule || a.start - b.start);
    const occupied = new Uint8Array(text2.length), matches = [];
    for (const item of candidates) {
      let overlap = false;
      for (let i = item.start; i < item.end; i++) {
        if (++work % 5e4 === 0) yield;
        if (occupied[i]) {
          overlap = true;
          break;
        }
      }
      if (overlap) continue;
      occupied.fill(1, item.start, item.end);
      matches.push(item);
    }
    return matches.sort((a, b) => a.start - b.start);
  }
  async function findMatchesAsync(text2, compiled, { yieldControl, cancelled = () => false, limit = 1e5 }) {
    const iterator = matchSteps(text2, compiled, limit);
    for (; ; ) {
      if (cancelled()) throw Error("\u626B\u63CF\u5DF2\u53D6\u6D88\u3002");
      const step = iterator.next();
      if (step.done) return step.value;
      await yieldControl();
    }
  }
  function replaceMatches(text2, matches, rules) {
    let end = 0;
    const parts = [];
    for (const item of matches) {
      if (item.start < end || text2.slice(item.start, item.end) !== rules[item.rule].find) throw Error("\u5339\u914D\u4F4D\u7F6E\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u626B\u63CF\u3002");
      parts.push(text2.slice(end, item.start), rules[item.rule].replace);
      end = item.end;
    }
    parts.push(text2.slice(end));
    return parts.join("");
  }
  function snippet(text2, match, rule, radius = 70) {
    return {
      prefix: (match.start > radius ? "\u2026" : "") + text2.slice(Math.max(0, match.start - radius), match.start),
      before: text2.slice(match.start, match.end),
      after: rule.replace,
      suffix: text2.slice(match.end, match.end + radius) + (match.end + radius < text2.length ? "\u2026" : "")
    };
  }
  function previewSegments(context, currentId, rules, excluded = /* @__PURE__ */ new Set()) {
    const current = context.matches.find((m) => m.id === currentId);
    if (!current) throw Error("\u9884\u89C8\u4F4D\u7F6E\u5931\u6548\u3002");
    const selected = context.matches.filter((m) => !excluded.has(m.id));
    const prefix = context.text.slice(0, current.start), suffix = context.text.slice(current.end);
    return {
      prefix: (context.leading ? "\u2026" : "") + prefix,
      before: context.text.slice(current.start, current.end),
      suffix: suffix + (context.trailing ? "\u2026" : ""),
      afterPrefix: (context.leading ? "\u2026" : "") + replaceMatches(prefix, selected.filter((m) => m.end <= current.start), rules),
      after: excluded.has(currentId) ? context.text.slice(current.start, current.end) : rules[current.rule].replace,
      afterSuffix: replaceMatches(suffix, selected.filter((m) => m.start >= current.end).map((m) => ({ ...m, start: m.start - current.end, end: m.end - current.end })), rules) + (context.trailing ? "\u2026" : "")
    };
  }

  // runtime/features/organizer/content/batch-adapters.js
  var BATCH_SCOPES = { persona: "User Persona", chats: "\u804A\u5929\u8BB0\u5F55", character: "\u89D2\u8272\u5361\u8BBE\u5B9A", greetings: "\u89D2\u8272\u5F00\u573A\u767D", world: "\u4E16\u754C\u4E66\uFF08\u542B\u89D2\u8272\u5361\u5185\u5D4C\u4E16\u754C\u4E66\uFF09", prompts: "\u63D0\u793A\u8BCD\u6761\u76EE", presets: "\u9884\u8BBE\u4E0E\u7CFB\u7EDF\u63D0\u793A", regex: "\u6B63\u5219\u89C4\u5219", other: "\u6307\u5B9A\u6587\u672C\u6587\u4EF6" };
  var getAt = (value, path) => path.reduce((v, key) => v?.[key], value);
  function setAt(value, path, text2) {
    if (!path.length || path.some((k) => ["__proto__", "constructor", "prototype"].includes(String(k)))) throw Error("\u4E0D\u652F\u6301\u7684\u5B57\u6BB5\u8DEF\u5F84\u3002");
    const parent = getAt(value, path.slice(0, -1));
    if (!parent || !Object.hasOwn(parent, path.at(-1)) || typeof parent[path.at(-1)] !== "string") throw Error("\u5B57\u6BB5\u7ED3\u6784\u5DF2\u6539\u53D8\u3002");
    parent[path.at(-1)] = text2;
  }
  function editableFields(value, resource) {
    const fields = [], keys = /* @__PURE__ */ new Set();
    const add = (scope, path, owner = resource.id, label = resource.label, aliases = []) => {
      const text2 = getAt(value, path), key = JSON.stringify(path);
      if (typeof text2 !== "string" || keys.has(key)) return;
      keys.add(key);
      fields.push({ scope, path, aliases, owner, label, text: text2 });
    };
    const strings = (scope, base, names, owner, label) => names.forEach((key) => add(scope, [...base, key], owner, label));
    const array = (scope, base, owner, label) => {
      if (Array.isArray(getAt(value, base))) getAt(value, base).forEach((_, i) => add(scope, [...base, i], owner, label));
    };
    const regex = (base, owner, label) => {
      const scripts = getAt(value, base);
      if (scripts == null) return;
      if (!Array.isArray(scripts) || scripts.some((s) => !s || typeof s.findRegex !== "string" || typeof s.replaceString !== "string")) throw Error("\u6B63\u5219\u89C4\u5219\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
      scripts.forEach((script, i) => strings("regex", [...base, i], ["scriptName", "findRegex", "replaceString"], owner, `${label} \xB7 \u6B63\u5219 ${script.scriptName || i + 1}`));
    };
    const world = (base, embedded = false) => {
      const entries = getAt(value, [...base, "entries"]);
      if (!entries || typeof entries !== "object") throw Error("\u4E16\u754C\u4E66\u7F3A\u5C11\u6709\u6548 entries\u3002");
      for (const [key, entry] of Object.entries(entries)) {
        if (!entry || typeof entry !== "object") throw Error("\u4E16\u754C\u4E66\u6761\u76EE\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
        const p = [...base, "entries", Array.isArray(entries) ? Number(key) : key];
        strings("world", p, ["comment", "content", "name"], resource.id, `${resource.label} \xB7 \u6761\u76EE ${entry.uid ?? entry.id ?? key}`);
        for (const name of embedded ? ["keys", "secondary_keys"] : ["key", "keysecondary"]) array("world", [...p, name]);
      }
    };
    const preset = (base) => {
      const p = getAt(value, base);
      if (!p || typeof p !== "object") throw Error("\u9884\u8BBE\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
      if (p.prompts !== void 0 && !Array.isArray(p.prompts)) throw Error("\u63D0\u793A\u8BCD\u6761\u76EE\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
      (p.prompts || []).forEach((entry, i) => {
        if (!entry || typeof entry !== "object") throw Error("\u63D0\u793A\u8BCD\u6761\u76EE\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
        if (entry.marker) return;
        strings("prompts", [...base, "prompts", i], ["name", "content"], `${resource.id}:prompt:${entry.identifier ?? i}`, `${resource.label} \xB7 ${entry.name || entry.identifier || i + 1}`);
      });
      strings("presets", base, ["main_prompt", "nsfw_prompt", "jailbreak_prompt", "system_prompt", "system_prompt_prefix", "system_prompt_suffix", "preamble", "content", "post_history", "send_if_empty", "impersonation_prompt", "new_chat_prompt", "new_group_chat_prompt", "new_example_chat_prompt", "continue_nudge_prompt", "group_nudge_prompt", "wi_format", "scenario_format", "personality_format", "assistant_prefill", "assistant_impersonation", "input_sequence", "output_sequence", "last_output_sequence", "system_sequence", "stop_sequence", "first_output_sequence", "output_suffix", "input_suffix", "system_suffix", "user_alignment_message", "last_system_sequence", "first_input_sequence", "last_input_sequence", "story_string_prefix", "story_string_suffix", "story_string", "example_separator", "chat_start", "input_prefix", "output_prefix"]);
      regex([...base, "extensions", "regex_scripts"], resource.id, resource.label);
    };
    if (resource.adapter === "settings") {
      const pu = value.power_user;
      if (!pu || typeof pu.personas !== "object" || Array.isArray(pu.personas)) throw Error("Persona \u8BBE\u7F6E\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
      for (const [id, name] of Object.entries(pu.personas)) {
        const label = `${name} \xB7 ${id}`;
        add("persona", ["power_user", "personas", id], id, label);
        strings("persona", ["power_user", "persona_descriptions", id], ["description", "title"], id, label);
      }
      const avatar = value.user_avatar;
      if (typeof avatar === "string" && Object.hasOwn(pu.personas, avatar)) {
        strings("persona", [], ["username"], avatar, `\u5F53\u524D Persona \xB7 ${avatar}`);
        add("persona", ["power_user", "persona_description"], avatar, `\u5F53\u524D Persona \u7F13\u5B58 \xB7 ${avatar}`);
      }
      preset(["oai_settings"]);
      for (const key of ["sysprompt", "instruct", "context", "reasoning"]) if (pu[key] && typeof pu[key] === "object") preset(["power_user", key]);
      regex(["extension_settings", "regex"], resource.id, "\u5168\u5C40\u6B63\u5219");
    } else if (resource.adapter === "character") {
      const base = value.data && typeof value.data === "object" ? ["data"] : [];
      const names = ["description", "personality", "scenario", "mes_example", "creator_notes", "system_prompt", "post_history_instructions"];
      for (const key of [...names, "first_mes"]) {
        const path = [...base, key], text2 = getAt(value, path), aliases = [];
        if (base.length && ["description", "personality", "scenario", "mes_example", "first_mes"].includes(key) && typeof value[key] === "string") {
          if (typeof text2 === "string" && value[key] !== text2) throw Error(`\u89D2\u8272\u5361\u517C\u5BB9\u5B57\u6BB5 ${key} \u4E0D\u4E00\u81F4\uFF0C\u5DF2\u8DF3\u8FC7\u3002`);
          if (typeof text2 === "string") aliases.push([key]);
        }
        add(key === "first_mes" ? "greetings" : "character", path, resource.id, resource.label, aliases);
      }
      array("greetings", [...base, "alternate_greetings"]);
      strings("character", [...base, "extensions", "depth_prompt"], ["prompt"]);
      if (getAt(value, [...base, "character_book"])) world([...base, "character_book"], true);
      regex([...base, "extensions", "regex_scripts"], resource.id, resource.label);
    } else if (resource.adapter === "world") world([]);
    else if (resource.adapter === "preset") preset([]);
    else if (resource.adapter === "chat") {
      if (!Array.isArray(value) || !value.length || value.some((row) => !row || typeof row !== "object" || Array.isArray(row))) throw Error("\u804A\u5929\u8BB0\u5F55\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
      value.forEach((row, i) => {
        if (typeof row.mes === "string") {
          const active = Number.isInteger(row.swipe_id) && row.swipes?.[row.swipe_id] === row.mes ? [i, "swipes", row.swipe_id] : null;
          add("chats", [i, "mes"], resource.id, `${resource.label} \xB7 \u6D88\u606F ${i}`, active ? [active] : []);
          if (row.is_user === true) add("chats", [i, "name"]);
          if (Array.isArray(row.swipes)) row.swipes.forEach((_, n) => {
            if (!active || n !== row.swipe_id) add("chats", [i, "swipes", n]);
          });
          strings("chats", [i, "extra"], ["reasoning"]);
          if (Array.isArray(row.swipe_info)) row.swipe_info.forEach((_, n) => strings("chats", [i, "swipe_info", n, "extra"], ["reasoning"]));
        } else if (i !== 0) throw Error(`\u804A\u5929\u7B2C ${i + 1} \u884C\u7F3A\u5C11\u6D88\u606F\u6B63\u6587\uFF0C\u5DF2\u8DF3\u8FC7\u3002`);
        if (i === 0) add("chats", [i, "user_name"]);
        strings("chats", [i, "chat_metadata"], ["note_prompt"]);
      });
    } else if (resource.adapter === "text") add("other", ["text"]);
    else if (resource.adapter === "custom-json") {
      if (!Array.isArray(resource.paths) || !resource.paths.length) throw Error("\u6307\u5B9A JSON \u6587\u4EF6\u5FC5\u987B\u5148\u586B\u5199\u5141\u8BB8\u4FEE\u6539\u7684\u5B57\u6BB5\u8DEF\u5F84\u3002");
      for (const path of resource.paths) {
        if (!Array.isArray(path) || !path.length || path.some((k) => typeof k !== "string" && !Number.isInteger(k))) throw Error("\u81EA\u5B9A\u4E49\u5B57\u6BB5\u8DEF\u5F84\u65E0\u6548\u3002");
        if (typeof getAt(value, path) !== "string") throw Error("\u6307\u5B9A JSON \u8DEF\u5F84\u4E0D\u662F\u6587\u672C\u5B57\u6BB5\u3002");
        add("other", path);
      }
    } else throw Error("\u4E0D\u652F\u6301\u7684\u8D44\u6E90\u683C\u5F0F\u3002");
    return fields;
  }

  // runtime/features/organizer/content/batch-tt.js
  var NS = "global-batch-replace";
  var TT_SCOPES = ["persona", "chats", "character", "greetings", "world"];
  var MAX_FILE = 32 * 1024 * 1024;
  var MAX_BATCH = 128 * 1024 * 1024;
  var encoder = new TextEncoder();
  var decoder = new TextDecoder("utf-8", { fatal: true });
  var pause = () => new Promise((resolve) => setTimeout(resolve, 0));
  var clone = (value) => structuredClone(value);
  var uuid = () => crypto.randomUUID();
  var safeName = (value) => {
    if (typeof value !== "string" || !value.trim() || /[\x00-\x1f/\\]/.test(value) || [".", ".."].includes(value)) throw Error("\u8D44\u6E90\u6807\u8BC6\u65E0\u6548\u3002");
    return value;
  };
  function stable(value) {
    if (value === null || typeof value !== "object") {
      if (typeof value === "number" && (!Number.isFinite(value) || Number.isInteger(value) && !Number.isSafeInteger(value))) throw Error("\u8D44\u6E90\u5305\u542B\u4E0D\u80FD\u5B89\u5168\u5F80\u8FD4\u7684\u6570\u5B57\uFF0C\u5DF2\u505C\u6B62\u5904\u7406\u3002");
      return JSON.stringify(value);
    }
    if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;
  }
  async function ttHash(value) {
    return bytesHash(encoder.encode(stable(value)));
  }
  async function bytesHash(bytes) {
    return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  function validateValue(value) {
    const text2 = stable(value);
    if (encoder.encode(text2).length > MAX_FILE) throw Error("\u5355\u4EFD TT \u8D44\u6E90\u8D85\u8FC7 32 MB\uFF0C\u8BF7\u7F29\u5C0F\u8303\u56F4\u6216\u4F7F\u7528\u6587\u4EF6\u5BFC\u51FA\u3002");
    return text2;
  }
  var rid = (kind, ...parts) => `tt:${kind}:${parts.map((x) => encodeURIComponent(x)).join(":")}`;
  var v1Fields = ["description", "personality", "scenario", "first_mes", "mes_example"];
  function normalizeRecentChatSummary(summary, index) {
    if (!summary || typeof summary !== "object" || Array.isArray(summary) || typeof summary.character_name !== "string" || typeof summary.file_name !== "string") {
      throw Error(`TT \u7B2C ${index + 1} \u6761\u89D2\u8272\u804A\u5929\u6458\u8981\u7F3A\u5C11\u6709\u6548\u7684 character_name/file_name\u3002`);
    }
    const characterId = safeName(summary.character_name);
    const fileName = safeName(summary.file_name.replace(/\.jsonl$/i, ""));
    return { characterId, fileName };
  }
  function personaValue(settings, id) {
    const pu = settings.power_user;
    if (!Object.hasOwn(pu?.personas || {}, id)) throw Error("\u76EE\u6807\u8EAB\u4EFD\u5DF2\u4E0D\u5B58\u5728\u3002");
    const value = { power_user: { personas: { [id]: pu.personas[id] }, persona_descriptions: {} }, oai_settings: { prompts: [] }, extension_settings: { regex: [] } };
    if (Object.hasOwn(pu.persona_descriptions || {}, id)) value.power_user.persona_descriptions[id] = clone(pu.persona_descriptions[id]);
    if (settings.user_avatar === id) {
      value.user_avatar = id;
      if (typeof settings.username === "string") value.username = settings.username;
      if (typeof pu.persona_description === "string") value.power_user.persona_description = pu.persona_description;
    }
    return value;
  }
  var TtBatchService = class {
    constructor({ context, host = globalThis, fetcher = (...args) => fetch(...args), assetFetcher = fetcher, withLock = null, signal = null }) {
      this.context = context;
      this.env = host;
      this.fetcher = fetcher;
      this.assetFetcher = assetFetcher;
      this.withLock = typeof withLock === "function" ? withLock : null;
      this.signal = signal;
      this.host = "tt";
      this.jobs = /* @__PURE__ */ new Map();
      this.busy = false;
      this.destroyed = false;
    }
    assertAlive() {
      if (this.destroyed || this.signal?.aborted) throw Error("TT \u6279\u91CF\u670D\u52A1\u5DF2\u9500\u6BC1\u6216\u6A21\u5757\u5DF2\u5378\u8F7D\u3002");
    }
    destroy() {
      if (this.destroyed) return false;
      this.destroyed = true;
      for (const job of this.jobs.values()) if (job.status === "scanning") job.cancelled = true;
      this.jobs.clear();
      this.resources = null;
      return true;
    }
    async init() {
      this.assertAlive();
      if (!this.env.__TAURITAVERN__ || !this.env.SillyTavern && this.env === globalThis) throw Error("TT \u5BBF\u4E3B\u63A5\u53E3\u672A\u5C31\u7EEA\uFF1B\u4E0D\u4F1A\u6539\u7528 PC \u9152\u9986\u3002");
      this.tt = this.env.__TAURITAVERN__;
      await this.tt.ready;
      this.assertAlive();
      if (this.tt.abiVersion !== 2) throw Error("\u6B64 TT ABI \u5C1A\u672A\u9A8C\u8BC1\uFF0C\u5DF2\u505C\u6B62\u76F4\u63A5\u5199\u5165\u3002");
      this.store = this.tt.api?.extension?.store;
      for (const method of ["tryGetJson", "getJson", "setJson", "listKeys", "getBlob", "setBlob"]) if (typeof this.store?.[method] !== "function") throw Error(`TT \u7F3A\u5C11\u6269\u5C55\u5907\u4EFD\u80FD\u529B ${method}\uFF0C\u5DF2\u505C\u6B62\u3002`);
      const kind = this.env.__TAURITAVERN_HOST__?.kind;
      if (!["desktop", "mobile"].includes(kind)) throw Error("\u65E0\u6CD5\u786E\u8BA4 TT \u5BBF\u4E3B\u7C7B\u578B\uFF0C\u505C\u6B62\u76F4\u63A5\u5199\u5165\u3002");
      this.desktop = kind === "desktop";
      this.root = await this.currentRoot();
      const saved = await this.store.tryGetJson({ namespace: NS, key: "dataset" });
      if (saved.found) {
        this.dataset = saved.value?.id;
        if (!this.dataset || saved.value.root !== this.root) this.bindingConflict = { previous: clone(saved.value ?? null) };
      } else {
        this.dataset = uuid();
        await this.store.setJson({ namespace: NS, key: "dataset", value: { id: this.dataset, root: this.root } });
      }
      return this;
    }
    async currentRoot() {
      if (!this.desktop) return "tt-current-mobile-sandbox";
      const runtime = await this.tt.invoke.safeInvoke("get_runtime_paths");
      if (!runtime?.data_root || runtime.migration_pending || runtime.migration_error) throw Error("TT \u6570\u636E\u76EE\u5F55\u672A\u7A33\u5B9A\uFF0C\u505C\u6B62\u5199\u5165\u3002");
      return runtime.data_root.replaceAll("\\", "/");
    }
    async assertTarget() {
      this.assertAlive();
      if (this.bindingConflict) throw Error("TT \u5907\u4EFD\u8D44\u6599\u96C6\u5F52\u5C5E\u4E0D\u4E00\u81F4\uFF1B\u8BF7\u5148\u5728\u6279\u91CF\u66FF\u6362\u4E2D\u786E\u8BA4\u767B\u8BB0\u5F53\u524D\u5BFC\u5165\u8D44\u6599\u3002");
      if (await this.currentRoot() !== this.root) throw Error("TT \u6570\u636E\u76EE\u5F55\u5DF2\u6539\u53D8\uFF0C\u5DF2\u505C\u6B62\u3002");
      const data = await this.store.getJson({ namespace: NS, key: "dataset" });
      if (data.id !== this.dataset || data.root !== this.root) throw Error("TT \u8D44\u6599\u96C6\u5DF2\u6539\u53D8\uFF0C\u5DF2\u505C\u6B62\u3002");
    }
    async registerDataset({ confirm, previousId, root } = {}) {
      return this.locked(async () => {
        if (!this.bindingConflict || confirm !== true || root !== this.root || previousId !== (this.bindingConflict.previous?.id ?? null)) throw Error("\u8D44\u6599\u96C6\u767B\u8BB0\u786E\u8BA4\u5DF2\u5931\u6548\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
        if (await this.currentRoot() !== this.root) throw Error("TT \u6570\u636E\u76EE\u5F55\u5DF2\u6539\u53D8\uFF0C\u672A\u767B\u8BB0\u3002");
        const saved = await this.store.getJson({ namespace: NS, key: "dataset" });
        if (await ttHash(saved) !== await ttHash(this.bindingConflict.previous)) throw Error("\u8D44\u6599\u96C6\u6807\u8BB0\u5DF2\u6539\u53D8\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
        const next = { id: uuid(), root: this.root, registeredAt: (/* @__PURE__ */ new Date()).toISOString(), previousId: saved?.id ?? null };
        const archive = { previous: clone(saved), next: clone(next), reason: "confirmed-import-or-move" };
        await this.store.setJson({ namespace: NS, table: "datasets", key: next.id, value: archive });
        if (await ttHash(await this.store.getJson({ namespace: NS, table: "datasets", key: next.id })) !== await ttHash(archive)) throw Error("\u65E7\u8D44\u6599\u96C6\u6807\u8BB0\u5F52\u6863\u6821\u9A8C\u5931\u8D25\uFF0C\u672A\u767B\u8BB0\u3002");
        if (await this.currentRoot() !== this.root) throw Error("TT \u6570\u636E\u76EE\u5F55\u5DF2\u6539\u53D8\uFF0C\u672A\u767B\u8BB0\u3002");
        await this.store.setJson({ namespace: NS, key: "dataset", value: next });
        if (await ttHash(await this.store.getJson({ namespace: NS, key: "dataset" })) !== await ttHash(next)) throw Error("\u65B0\u8D44\u6599\u96C6\u6807\u8BB0\u590D\u8BFB\u5931\u8D25\uFF0C\u8BF7\u5237\u65B0\u68C0\u67E5\u3002");
        this.dataset = next.id;
        this.bindingConflict = null;
        this.jobs.clear();
        this.resources = null;
        return { id: next.id, root: next.root, previousArchived: true };
      });
    }
    async request(path, body = {}) {
      this.assertAlive();
      if (!path.startsWith("/api/") || path.startsWith("/api/plugins/")) throw Error("TT \u8BF7\u6C42\u76EE\u6807\u88AB\u62D2\u7EDD\u3002");
      const response = await this.fetcher(path, { method: "POST", headers: this.context().getRequestHeaders(), body: JSON.stringify(body), signal: this.signal });
      const text2 = await response.text();
      let data;
      try {
        data = JSON.parse(text2);
      } catch {
        throw Error(`TT \u63A5\u53E3\u672A\u8FD4\u56DE JSON\uFF1A${path} (${response.status})`);
      }
      if (!response.ok || data?.error) throw Error(`TT ${path}\uFF1A${data?.error || response.status}${data?.details ? ` ${data.details}` : ""}`);
      return data;
    }
    async settings() {
      const result = await this.request("/api/settings/get");
      if (typeof result.settings !== "string") throw Error("TT \u8BBE\u7F6E\u54CD\u5E94\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
      return { ...result, value: JSON.parse(result.settings) };
    }
    async inventory() {
      this.assertAlive();
      if (this.bindingConflict) {
        if (await this.currentRoot() !== this.root) throw Error("TT \u6570\u636E\u76EE\u5F55\u5DF2\u6539\u53D8\uFF0C\u8BF7\u5237\u65B0\u3002");
        return { resources: [], owners: [], skipped: [], host: "tt", scopes: BATCH_SCOPES, supportedScopes: TT_SCOPES, backupLocation: "TT \u5F53\u524D\u6570\u636E\u76EE\u5F55 \u2192 _tauritavern/extension-store/global-batch-replace", warning: "\u5F53\u524D\u5BFC\u5165\u8D44\u6599\u5C1A\u672A\u767B\u8BB0\uFF0C\u626B\u63CF\u548C\u5199\u5165\u4FDD\u6301\u505C\u6B62\u3002", datasetBinding: { currentRoot: this.root, previousRoot: this.bindingConflict.previous?.root || "\u672A\u77E5\u65E7\u76EE\u5F55", previousId: this.bindingConflict.previous?.id ?? null } };
      }
      await this.assertTarget();
      const [settings, characters, groups, chats] = await Promise.all([
        this.settings(),
        this.request("/api/characters/all"),
        this.request("/api/groups/all"),
        this.tt.invoke.safeInvoke("list_recent_chat_summaries", { include_metadata: false, max_entries: 10001, pinned: [] })
      ]);
      if (![characters, groups, chats].every(Array.isArray) || !Array.isArray(settings.world_names)) throw Error("TT \u8D44\u6E90\u5217\u8868\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
      if (chats.length > 1e4) throw Error("TT \u804A\u5929\u6570\u8D85\u8FC7\u5355\u6B21\u8D44\u6E90\u9884\u7B97\uFF0C\u8BF7\u5148\u5206\u6279\u5BFC\u51FA\u3002");
      const resources = [], owners = [], skipped = [];
      const add = (resource) => {
        resource.label = resource.relative;
        resources.push(resource);
        owners.push({ id: resource.avatarId || resource.id, type: resource.ownerType || resource.adapter, label: resource.relative });
      };
      for (const [avatar, name] of Object.entries(settings.value.power_user?.personas || {})) {
        safeName(avatar);
        add({ id: rid("persona", avatar), adapter: "settings", ownerType: "persona", avatarId: avatar, relative: `User Persona \xB7 ${name} \xB7 ${avatar}` });
      }
      const cards = /* @__PURE__ */ new Map();
      for (const character of characters) {
        const avatar = safeName(character.avatar), stem = avatar.replace(/\.png$/i, "");
        const resource = { id: rid("character", avatar), adapter: "character", avatar, relative: `\u89D2\u8272\u5361 \xB7 ${avatar}` };
        cards.set(stem, resource.id);
        add(resource);
      }
      for (const name of settings.world_names) {
        safeName(name);
        add({ id: rid("world", name), adapter: "world", name, relative: `\u4E16\u754C\u4E66 \xB7 ${name}` });
      }
      for (const [index, chat] of chats.entries()) {
        const { characterId, fileName } = normalizeRecentChatSummary(chat, index);
        add({ id: rid("chat", characterId, fileName), adapter: "chat", characterId, fileName, ...cards.has(characterId) ? { characterOwner: cards.get(characterId) } : {}, relative: `\u804A\u5929 \xB7 ${characterId}/${fileName}.jsonl` });
      }
      const groupIds = /* @__PURE__ */ new Set();
      for (const group of groups) for (const name of group.chats || []) {
        const fileName = safeName(String(name).replace(/\.jsonl$/i, ""));
        if (groupIds.has(fileName)) continue;
        groupIds.add(fileName);
        add({ id: rid("group-chat", fileName), adapter: "chat", group: true, fileName, relative: `\u7FA4\u804A \xB7 ${fileName}.jsonl` });
      }
      this.resources = new Map(resources.map((resource) => [resource.id, resource]));
      return { resources, owners, skipped, host: "tt", scopes: BATCH_SCOPES, supportedScopes: TT_SCOPES, backupLocation: "TT \u5F53\u524D\u6570\u636E\u76EE\u5F55 \u2192 _tauritavern/extension-store/global-batch-replace", warning: "TT \u4F7F\u7528\u539F\u751F\u63A5\u53E3\u9010\u9879\u4FDD\u5B58\uFF0CJSON \u6392\u7248\u53EF\u80FD\u89C4\u8303\u5316\uFF1B\u6267\u884C\u671F\u95F4\u6682\u505C\u5176\u4ED6\u7F16\u8F91\u4E0E\u540C\u6B65\u3002" };
    }
    chatBody(resource) {
      return resource.group ? { id: resource.fileName } : { ch_name: resource.characterId, file_name: resource.fileName };
    }
    async read(resource) {
      let value;
      if (resource.avatarId) {
        const { value: settings } = await this.settings();
        value = personaValue(settings, resource.avatarId);
      } else if (resource.adapter === "character") {
        const result = await this.request("/api/characters/get", { avatar_url: resource.avatar });
        if (typeof result.json_data !== "string") throw Error("TT \u672A\u63D0\u4F9B\u89D2\u8272\u5361\u539F\u59CB JSON\uFF0C\u505C\u6B62\u5904\u7406\u8BE5\u5361\u3002");
        const card = JSON.parse(result.json_data);
        value = { data: card.data || card };
      } else if (resource.adapter === "world") {
        const settings = await this.settings();
        if (!settings.world_names.includes(resource.name)) throw Error("\u76EE\u6807\u4E16\u754C\u4E66\u5DF2\u4E0D\u5B58\u5728\u3002");
        value = await this.request("/api/worldinfo/get", { name: resource.name });
      } else value = await this.request(resource.group ? "/api/chats/group/get" : "/api/chats/get", { ...this.chatBody(resource), allow_not_found: false });
      validateValue(value);
      return value;
    }
    async originalBlob(resource) {
      let response;
      if (resource.avatarId) response = await this.assetFetcher(`/User%20Avatars/${encodeURIComponent(resource.avatarId)}`, { cache: "no-store" });
      else if (resource.adapter === "character") response = await this.assetFetcher(`/characters/${encodeURIComponent(resource.avatar)}`, { cache: "no-store" });
      else return null;
      if (!response.ok) throw Error("\u539F\u59CB\u56FE\u7247\u5907\u4EFD\u8BFB\u53D6\u5931\u8D25\u3002");
      const blob = await response.blob();
      if (!blob.size || blob.size > MAX_FILE) throw Error("\u539F\u59CB\u56FE\u7247\u5907\u4EFD\u5927\u5C0F\u65E0\u6548\u3002");
      return blob;
    }
    async write(resource, value, expectedHash) {
      await this.assertTarget();
      if (this.context().isGenerating || this.context().streamingProcessor) throw Error("\u8BF7\u5148\u505C\u6B62\u751F\u6210\uFF0C\u518D\u6267\u884C\u66FF\u6362\u3002");
      if (await ttHash(await this.read(resource)) !== expectedHash) throw Error(`${resource.relative} \u5199\u5165\u524D\u5DF2\u53D1\u751F\u53D8\u5316\u3002`);
      if (resource.avatarId) {
        const current = await this.settings(), id = resource.avatarId;
        if (await ttHash(personaValue(current.value, id)) !== expectedHash) throw Error("\u8EAB\u4EFD\u5728\u51C6\u5907\u4FDD\u5B58\u671F\u95F4\u53D1\u751F\u53D8\u5316\u3002");
        const full = current.value;
        full.power_user.personas = clone(value.power_user.personas);
        full.power_user.persona_descriptions = clone(value.power_user.persona_descriptions);
        if (value.user_avatar === id) {
          if (Object.hasOwn(value, "username")) full.username = value.username;
          if (Object.hasOwn(value.power_user, "persona_description")) full.power_user.persona_description = value.power_user.persona_description;
        }
        if (!current.tauritavern_settings_revision) throw Error("TT \u7F3A\u5C11\u8BBE\u7F6E\u7248\u672C\u4EE4\u724C\u3002");
        const headers = { ...this.context().getRequestHeaders(), "X-TauriTavern-Settings-Revision": JSON.stringify(current.tauritavern_settings_revision) };
        const response = await this.fetcher("/api/settings/save", { method: "POST", headers, body: JSON.stringify(full) });
        const result = await response.json();
        if (!response.ok || result.result !== "ok" || Object.keys(result.persona_errors || {}).length) throw Error(`\u8EAB\u4EFD\u4FDD\u5B58\u672A\u5B8C\u6574\u6210\u529F\uFF1A${JSON.stringify(result.persona_errors || result.error || result.result)}\uFF08${id}\uFF09`);
      } else if (resource.adapter === "character") {
        const data = value.data;
        await this.request("/api/characters/merge-attributes", { avatar: resource.avatar, data, ...Object.fromEntries(v1Fields.filter((key) => typeof data[key] === "string").map((key) => [key, data[key]])) });
      } else if (resource.adapter === "world") await this.request("/api/worldinfo/edit", { name: resource.name, data: value });
      else await this.request(resource.group ? "/api/chats/group/save" : "/api/chats/save", { ...this.chatBody(resource), chat: value, force: false });
      if (await ttHash(await this.read(resource)) !== await ttHash(value)) throw Error(`${resource.relative} \u4FDD\u5B58\u540E\u590D\u8BFB\u4E0D\u4E00\u81F4\u3002`);
    }
    async scan(options) {
      this.assertAlive();
      if (this.busy) throw Error("\u6B63\u5728\u5199\u5165\u6216\u6062\u590D\u3002");
      await this.assertTarget();
      if (!["global", "local"].includes(options.mode) || !options.scopes?.length || options.scopes.some((scope) => !TT_SCOPES.includes(scope))) throw Error("\u8BF7\u9009\u62E9 TT \u5DF2\u652F\u6301\u7684\u4F5C\u7528\u8303\u56F4\u3002");
      if (options.searchOnly !== void 0 && typeof options.searchOnly !== "boolean") throw Error("\u4EC5\u67E5\u627E\u9009\u9879\u65E0\u6548\u3002");
      const compiled = compileRules(options.rules, { searchOnly: options.searchOnly === true }), inventory = await this.inventory();
      if (options.mode === "local" && !options.fileIds?.length && !options.ownerIds?.length) throw Error("\u5C40\u90E8\u6A21\u5F0F\u5FC5\u987B\u9009\u62E9\u8D44\u6E90\u3002");
      for (const [id, old] of this.jobs) if (Date.now() - old.created > 30 * 60 * 1e3) this.jobs.delete(id);
      if (this.jobs.size >= 4) {
        const idle = [...this.jobs].find(([, job2]) => job2.status !== "scanning");
        if (idle) this.jobs.delete(idle[0]);
        else throw Error("\u626B\u63CF\u4EFB\u52A1\u8FC7\u591A\u3002");
      }
      const scopes = options.scopes, applicable = (resource) => resource.avatarId ? scopes.includes("persona") : resource.adapter === "character" ? scopes.some((s) => ["character", "greetings", "world"].includes(s)) : scopes.includes(resource.adapter === "world" ? "world" : "chats");
      const chosen = (resource) => options.mode === "global" || options.fileIds?.includes(resource.id) || options.ownerIds?.includes(resource.avatarId || resource.id) || resource.characterOwner && options.ownerIds?.includes(resource.characterOwner);
      const resources = inventory.resources.filter((resource) => applicable(resource) && chosen(resource));
      const job = { id: uuid(), created: Date.now(), status: "scanning", compiled, options: clone(options), files: [], counts: compiled.rules.map(() => 0), scopeCounts: {}, warnings: ["TT \u9010\u8D44\u6E90\u5907\u4EFD\u548C\u63D0\u4EA4\uFF0C\u4E0D\u662F\u8DE8\u8D44\u6E90\u539F\u5B50\u4E8B\u52A1\uFF1B\u6267\u884C\u671F\u95F4\u6682\u505C\u5176\u4ED6\u7F16\u8F91\u4E0E\u540C\u6B65\u3002"], skipped: [], total: resources.length, scanned: 0, matches: 0, bytes: 0 };
      this.jobs.set(job.id, job);
      job.done = (async () => {
        try {
          for (const resource of resources) {
            if (job.cancelled) break;
            try {
              const value = await this.read(resource), text2 = validateValue(value);
              job.bytes += encoder.encode(text2).length;
              if (job.bytes > MAX_BATCH) throw Error("\u672C\u6B21 TT \u626B\u63CF\u8D85\u8FC7 128 MB \u9884\u7B97\uFF0C\u8BF7\u5206\u6279\u3002");
              const fields = editableFields(value, resource).filter((field) => scopes.includes(field.scope)), hits = [];
              for (const [i, field] of fields.entries()) {
                const matches = await findMatchesAsync(field.text, compiled, { yieldControl: pause, cancelled: () => job.cancelled });
                for (const match of matches) match.id = `${resource.id}:${i}:${match.start}:${match.rule}`;
                if (matches.length) hits.push({ ...field, matches });
              }
              const count = hits.reduce((n, field) => n + field.matches.length, 0);
              job.matches += count;
              if (job.matches > 1e5) throw Error("\u5339\u914D\u8D85\u8FC7\u5341\u4E07\u5904\uFF0C\u8BF7\u7F29\u5C0F\u8303\u56F4\u3002");
              for (const field of hits) for (const match of field.matches) {
                job.counts[match.rule]++;
                job.scopeCounts[field.scope] = (job.scopeCounts[field.scope] || 0) + 1;
              }
              if (hits.length) job.files.push({ ...resource, beforeHash: await ttHash(value), fields: hits, count });
            } catch (error) {
              if (job.cancelled) break;
              if (job.bytes > MAX_BATCH || job.matches > 1e5) throw error;
              job.skipped.push({ path: resource.relative, error: error.message });
            }
            job.scanned++;
            await pause();
          }
          job.status = job.cancelled ? "cancelled" : "ready";
        } catch (error) {
          job.status = "failed";
          job.error = error.message;
        }
      })();
      return { id: job.id };
    }
    job(id) {
      this.assertAlive();
      const job = this.jobs.get(id);
      if (!job || Date.now() - job.created > 30 * 60 * 1e3) throw Error("\u626B\u63CF\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u626B\u63CF\u3002");
      return job;
    }
    matchesFilter(file, field, match, rules, filter = {}) {
      if (filter.rule !== void 0 && filter.rule !== "" && Number(filter.rule) !== match.rule || filter.scope && filter.scope !== field.scope) return false;
      if (!filter.query) return true;
      const view = snippet(field.text, match, rules[match.rule]);
      return `${file.relative} ${field.label} ${field.path.join(".")} ${view.prefix}${view.before}${view.after}${view.suffix}`.toLocaleLowerCase().includes(String(filter.query).toLocaleLowerCase());
    }
    status(id, filter) {
      const job = this.job(id);
      return {
        id,
        status: job.status,
        scanned: job.scanned,
        total: job.total,
        matches: job.matches,
        counts: job.counts,
        scopeCounts: job.scopeCounts,
        warnings: job.warnings,
        skipped: job.skipped,
        error: job.error,
        files: job.files.map((file) => ({ id: file.id, path: file.relative, beforeHash: file.beforeHash, count: file.count, visible: file.fields.reduce((n, field) => n + field.matches.filter((m) => this.matchesFilter(file, field, m, job.compiled.rules, filter)).length, 0), scopes: [...new Set(file.fields.map((f) => f.scope))], labels: [...new Set(file.fields.map((f) => f.label))] }))
      };
    }
    preview(id, fileId, offset = 0, filter) {
      const job = this.job(id), file = job.files.find((f) => f.id === fileId);
      if (!file || !Number.isInteger(offset) || offset < 0) throw Error("\u9884\u89C8\u8D44\u6E90\u65E0\u6548\u3002");
      const hits = file.fields.flatMap((field) => field.matches.filter((m) => this.matchesFilter(file, field, m, job.compiled.rules, filter)).map((match) => ({ field, match })));
      const rows = hits.slice(offset, offset + 100).map(({ field, match }) => {
        let start = Math.max(0, match.start - 70), end = Math.min(field.text.length, match.end + 70);
        const nearby = field.matches.filter((m) => m.end > start && m.start < end);
        start = Math.min(start, ...nearby.map((m) => m.start));
        end = Math.max(end, ...nearby.map((m) => m.end));
        return { ...match, scope: field.scope, owner: field.owner, label: field.label, field: field.path.join("."), aliases: field.aliases.map((p) => p.join(".")), context: { text: field.text.slice(start, end), leading: start > 0, trailing: end < field.text.length, matches: nearby.map((m) => ({ ...m, start: m.start - start, end: m.end - start })) } };
      });
      return { total: hits.length, offset, rows };
    }
    async saveManifest(manifest) {
      await this.store.setJson({ namespace: NS, table: "transactions", key: manifest.id, value: manifest });
      if (await ttHash(await this.store.getJson({ namespace: NS, table: "transactions", key: manifest.id })) !== await ttHash(manifest)) throw Error("\u5907\u4EFD\u6E05\u5355\u590D\u8BFB\u5931\u8D25\u3002");
    }
    async manifest(id, { allowForeign = false } = {}) {
      if (!/^[a-f0-9-]{36}$/.test(id)) throw Error("\u5907\u4EFD\u7F16\u53F7\u65E0\u6548\u3002");
      const manifest = await this.store.getJson({ namespace: NS, table: "transactions", key: id });
      if (manifest.id !== id || manifest.host !== "tt" || !manifest.dataset || typeof manifest.root !== "string" || !Array.isArray(manifest.files)) throw Error("\u5907\u4EFD\u6E05\u5355\u65E0\u6548\u3002");
      if (!allowForeign && (manifest.dataset !== this.dataset || manifest.root !== this.root)) throw Error("\u5907\u4EFD\u5C5E\u4E8E\u8FC1\u79FB\u524D\u6216\u5176\u4ED6 TT \u8D44\u6599\u96C6\uFF0C\u7981\u6B62\u76F4\u63A5\u6062\u590D\u5230\u5F53\u524D\u8D44\u6599\uFF1B\u53EF\u4EE5\u4E0B\u8F7D\u4FDD\u7559\u3002");
      return manifest;
    }
    async putValue(key, value) {
      await this.store.setBlob({ namespace: NS, key, data: new Blob([validateValue(value)], { type: "application/json" }) });
      if (await ttHash(await this.getValue(key)) !== await ttHash(value)) throw Error("\u539F\u6587\u5907\u4EFD\u590D\u8BFB\u6821\u9A8C\u5931\u8D25\u3002");
    }
    async getValue(key) {
      if (!/^[a-f0-9-]+\.(before|after)\.json$/.test(key)) throw Error("\u5907\u4EFD\u6587\u4EF6\u540D\u65E0\u6548\u3002");
      const blob = await this.store.getBlob({ namespace: NS, key });
      if (blob.size > MAX_FILE) throw Error("\u5907\u4EFD\u5927\u5C0F\u65E0\u6548\u3002");
      const value = JSON.parse(await blob.text());
      validateValue(value);
      return value;
    }
    async backups() {
      await this.assertTarget();
      const keys = await this.store.listKeys({ namespace: NS, table: "transactions" }), results = [];
      for (const id of keys) {
        try {
          const m = await this.manifest(id, { allowForeign: true }), foreign = m.dataset !== this.dataset || m.root !== this.root;
          results.push({ id, created: m.created, status: foreign ? "foreign" : m.status, error: foreign ? `\u5C5E\u4E8E\u8FC1\u79FB\u524D\u6216\u5176\u4ED6\u8D44\u6599\u96C6\uFF08${m.root}\uFF09\uFF1B\u4FDD\u7559\u4E0B\u8F7D\uFF0C\u7981\u6B62\u76F4\u63A5\u6062\u590D\u3002` : m.error, files: m.files.map((file) => ({ path: file.resource.relative, state: file.state, error: file.error })) });
        } catch {
          results.push({ id, status: "unreadable", error: "\u5907\u4EFD\u6E05\u5355\u65E0\u6CD5\u9A8C\u8BC1\uFF0C\u8BF7\u4FDD\u7559\u6269\u5C55\u5B58\u50A8\u3002" });
        }
      }
      return results.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    }
    async locked(task) {
      this.assertAlive();
      if (this.busy) throw Error("\u6B63\u5728\u6267\u884C\u5176\u4ED6 TT \u5199\u5165\u3002");
      this.busy = true;
      try {
        if (this.withLock) return await this.withLock(`gbr-tt-${this.dataset}`, task);
        return await task();
      } finally {
        this.busy = false;
      }
    }
    async apply({ id, excludedFiles = [], excludedMatches = [] }) {
      return this.locked(async () => {
        await this.assertTarget();
        const unfinished = (await this.backups()).filter((m) => ["preparing", "prepared", "committing", "restoring", "needs-attention", "unreadable"].includes(m.status));
        if (unfinished.length) throw Error("\u53D1\u73B0\u672A\u5B8C\u6210\u4E8B\u52A1\uFF0C\u8BF7\u5148\u5728\u5907\u4EFD\u4E2D\u68C0\u67E5\u6062\u590D\u3002");
        const job = this.job(id);
        if (job.options.searchOnly) throw Error("\u4EC5\u67E5\u627E\u4EFB\u52A1\u7981\u6B62\u6267\u884C\u66FF\u6362\u3002");
        if (job.status !== "ready" || job.cancelled) throw Error("\u4EFB\u52A1\u5C1A\u672A\u5C31\u7EEA\u6216\u5DF2\u6267\u884C\u3002");
        if (!Array.isArray(excludedFiles) || !Array.isArray(excludedMatches)) throw Error("\u9009\u62E9\u683C\u5F0F\u65E0\u6548\u3002");
        const known = new Set(job.files.flatMap((file) => file.fields.flatMap((field) => field.matches.map((m) => m.id))));
        if (excludedFiles.some((fid) => !job.files.some((file) => file.id === fid)) || excludedMatches.some((mid) => !known.has(mid))) throw Error("\u5B58\u5728\u5931\u6548\u7684\u9009\u62E9\u3002");
        const plan = [];
        let totalBytes = 0;
        for (const file of job.files) {
          if (excludedFiles.includes(file.id)) continue;
          const fields = file.fields.map((f) => ({ ...f, selected: f.matches.filter((m) => !excludedMatches.includes(m.id)) })).filter((f) => f.selected.length);
          if (!fields.length) continue;
          const before = await this.read(file);
          if (await ttHash(before) !== file.beforeHash) throw Error(`${file.relative} \u626B\u63CF\u540E\u6709\u65B0\u53D8\u5316\uFF0C\u672A\u5199\u5165\u4EFB\u4F55\u8D44\u6E90\u3002`);
          const after = clone(before);
          for (const field of fields) {
            if (getAt(after, field.path) !== field.text) throw Error("\u5339\u914D\u5B57\u6BB5\u5DF2\u6539\u53D8\u3002");
            const text2 = replaceMatches(field.text, field.selected, job.compiled.rules);
            setAt(after, field.path, text2);
            for (const alias of field.aliases) setAt(after, alias, text2);
          }
          totalBytes += encoder.encode(validateValue(before)).length + encoder.encode(validateValue(after)).length;
          if (totalBytes > MAX_BATCH) throw Error("\u672C\u6B21 TT \u63D0\u4EA4\u8D85\u8FC7\u5185\u5B58\u9884\u7B97\u3002");
          plan.push({ file, before, after, afterHash: await ttHash(after), count: fields.reduce((n, f) => n + f.selected.length, 0) });
        }
        if (!plan.length) throw Error("\u6CA1\u6709\u9009\u4E2D\u7684\u4FEE\u6539\u3002");
        if (plan.length > 1e3) throw Error("TT \u5355\u6279\u6700\u591A\u4FEE\u6539 1000 \u4EFD\u8D44\u6E90\uFF0C\u8BF7\u5206\u6279\u3002");
        const tx = uuid(), manifest = { version: 1, host: "tt", id: tx, dataset: this.dataset, root: this.root, created: (/* @__PURE__ */ new Date()).toISOString(), status: "preparing", rules: job.compiled.rules, scopes: job.options.scopes, files: [] };
        let started = false;
        try {
          await this.saveManifest(manifest);
          for (const [i, item] of plan.entries()) {
            const key = `${tx}-${i}`, record = { resource: Object.fromEntries(Object.entries(item.file).filter(([name]) => !["fields", "beforeHash", "count"].includes(name))), backup: `${key}.before.json`, after: `${key}.after.json`, beforeHash: item.file.beforeHash, afterHash: item.afterHash, count: item.count, state: "pending" };
            await this.putValue(record.backup, item.before);
            await this.putValue(record.after, item.after);
            const image = await this.originalBlob(item.file);
            if (image) {
              totalBytes += image.size;
              if (totalBytes > MAX_BATCH) throw Error("\u542B\u56FE\u7247\u7684\u5907\u4EFD\u8D85\u8FC7 128 MB \u9884\u7B97\uFF0C\u8BF7\u5206\u6279\u3002");
              record.image = `${key}.png`;
              record.imageHash = await bytesHash(await image.arrayBuffer());
              await this.store.setBlob({ namespace: NS, key: record.image, data: image });
              if (await bytesHash(await (await this.store.getBlob({ namespace: NS, key: record.image })).arrayBuffer()) !== record.imageHash) throw Error("\u539F\u59CB\u56FE\u7247\u5907\u4EFD\u9A8C\u8BC1\u5931\u8D25\u3002");
            }
            manifest.files.push(record);
            await this.saveManifest(manifest);
          }
          manifest.status = "prepared";
          await this.saveManifest(manifest);
          for (const item of plan) if (await ttHash(await this.read(item.file)) !== item.file.beforeHash) throw Error("\u5907\u4EFD\u671F\u95F4\u6E90\u8D44\u6599\u6539\u53D8\uFF0C\u505C\u6B62\u63D0\u4EA4\u3002");
          for (const [i, item] of plan.entries()) {
            const record = manifest.files[i];
            manifest.status = "committing";
            record.state = "committing";
            await this.saveManifest(manifest);
            started = true;
            await this.write(item.file, item.after, record.beforeHash);
            record.state = "committed";
            await this.saveManifest(manifest);
          }
          manifest.status = "complete";
          await this.saveManifest(manifest);
          job.status = "applied";
          return { id: tx, files: plan.length, matches: plan.reduce((n, item) => n + item.count, 0) };
        } catch (error) {
          manifest.error = error.message;
          const failed = [];
          if (started) for (const record of [...manifest.files].reverse()) {
            try {
              const currentHash = await ttHash(await this.read(record.resource));
              if (currentHash === record.beforeHash) {
                record.state = "unchanged";
                continue;
              }
              if (currentHash !== record.afterHash) throw Error("\u5185\u5BB9\u65E2\u975E\u539F\u6587\u4E5F\u975E\u9884\u671F\u7ED3\u679C\uFF0C\u9700\u8981\u4EBA\u5DE5\u68C0\u67E5\u3002");
              const before = await this.getValue(record.backup);
              if (await ttHash(before) !== record.beforeHash) throw Error("\u6062\u590D\u5907\u4EFD\u635F\u574F\u3002");
              await this.write(record.resource, before, record.afterHash);
              record.state = "restored";
            } catch (restoreError) {
              record.state = "conflict";
              record.error = restoreError.message;
              failed.push(record.resource.relative);
            }
          }
          manifest.status = failed.length ? "needs-attention" : "aborted";
          job.status = "failed";
          try {
            await this.saveManifest(manifest);
          } catch (saveError) {
            throw Error(`\u63D0\u4EA4\u5931\u8D25\u4E14\u6062\u590D\u65E5\u5FD7\u672A\u80FD\u786E\u8BA4\uFF1A${saveError.message}\u3002\u5907\u4EFD ${tx}\uFF0C\u8BF7\u505C\u6B62\u7F16\u8F91\u5E76\u68C0\u67E5\u3002`);
          }
          throw Error(`TT \u6267\u884C\u505C\u6B62\uFF1A${error.message}\u3002${failed.length ? `${failed.length} \u9879\u9700\u8981\u68C0\u67E5\u6062\u590D` : started ? "\u5DF2\u63D0\u4EA4\u9879\u5DF2\u6062\u590D" : "\u672A\u5199\u5165\u4E1A\u52A1\u8D44\u6599"}\u3002\u5907\u4EFD ${tx}`);
        }
      });
    }
    async restore({ id, preserveConflicts = false, paths }) {
      return this.locked(async () => {
        await this.assertTarget();
        const manifest = await this.manifest(id), plan = [], conflicts = [];
        const inventory = await this.inventory(), known = new Map(inventory.resources.map((r) => [r.id, r]));
        if (paths !== void 0 && (!Array.isArray(paths) || !paths.length || paths.some((p) => !manifest.files.some((record) => record.resource.relative === p)))) throw Error("\u6062\u590D\u8D44\u6E90\u9009\u62E9\u65E0\u6548\u3002");
        for (const record of manifest.files) {
          if (paths && !paths.includes(record.resource.relative)) continue;
          const resource = known.get(record.resource.id);
          if (!resource) {
            conflicts.push(record.resource.relative);
            continue;
          }
          const hash = await ttHash(await this.read(resource));
          if (hash === record.beforeHash) {
            record.state = "restored";
            continue;
          }
          if (hash !== record.afterHash) {
            conflicts.push(resource.relative);
            continue;
          }
          const before = await this.getValue(record.backup), after = await this.getValue(record.after);
          if (await ttHash(before) !== record.beforeHash || await ttHash(after) !== record.afterHash) throw Error("\u5907\u4EFD\u9A8C\u8BC1\u5931\u8D25\uFF0C\u672A\u6062\u590D\u4EFB\u4F55\u8D44\u6E90\u3002");
          plan.push({ record, resource, before });
        }
        if (conflicts.length && !preserveConflicts) return { restored: 0, conflicts, needsConfirmation: true };
        manifest.status = "restoring";
        await this.saveManifest(manifest);
        try {
          for (const { record, resource, before } of plan) {
            record.state = "restoring";
            await this.saveManifest(manifest);
            await this.write(resource, before, record.afterHash);
            record.state = "restored";
            await this.saveManifest(manifest);
          }
          manifest.status = conflicts.length || manifest.files.some((record) => record.state !== "restored") ? "partially-restored" : "restored";
          manifest.conflicts = conflicts;
          await this.saveManifest(manifest);
          return { restored: plan.length, conflicts };
        } catch (error) {
          manifest.status = "needs-attention";
          manifest.error = error.message;
          await this.saveManifest(manifest);
          throw Error(`\u6062\u590D\u672A\u5168\u90E8\u5B8C\u6210\uFF1A${error.message}\u3002\u8BF7\u67E5\u770B\u5907\u4EFD ${id}\u3002`);
        }
      });
    }
    async download(id) {
      await this.assertTarget();
      const manifest = await this.manifest(id, { allowForeign: true }), files = { "manifest.json": encoder.encode(JSON.stringify(manifest, null, 2)) };
      let total = 0;
      for (const record of manifest.files) for (const [key, hash, json] of [[record.backup, record.beforeHash, true], [record.after, record.afterHash, true], ...record.image ? [[record.image, record.imageHash, false]] : []]) {
        const blob = await this.store.getBlob({ namespace: NS, key }), bytes = new Uint8Array(await blob.arrayBuffer());
        total += bytes.length;
        if (total > MAX_BATCH) throw Error("\u5907\u4EFD\u5305\u8D85\u8FC7\u5BFC\u51FA\u9884\u7B97\u3002");
        if ((json ? await ttHash(JSON.parse(decoder.decode(bytes))) : await bytesHash(bytes)) !== hash) throw Error("\u5907\u4EFD\u6821\u9A8C\u5931\u8D25\uFF0C\u505C\u6B62\u5BFC\u51FA\u3002");
        files[key] = bytes;
      }
      return new Blob([zipSync(files, { level: 0 })], { type: "application/zip" });
    }
    async importBackup(blob) {
      return this.locked(() => this.importBackupUnlocked(blob));
    }
    async importBackupUnlocked(blob) {
      await this.assertTarget();
      if (blob.size > MAX_BATCH) throw Error("\u5907\u4EFD\u5305\u8FC7\u5927\u3002");
      let bytes = 0, count = 0;
      const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()), { filter: (file) => {
        bytes += file.originalSize;
        count++;
        if (file.name !== "manifest.json" && !/^[a-f0-9-]+\.(before\.json|after\.json|png)$/.test(file.name) || file.originalSize > MAX_FILE || bytes > MAX_BATCH || count > 1e4) throw Error("\u5907\u4EFD ZIP \u8DEF\u5F84\u6216\u5C55\u5F00\u9884\u7B97\u65E0\u6548\u3002");
        return true;
      } });
      if (!entries["manifest.json"]) throw Error("\u7F3A\u5C11\u5907\u4EFD\u6E05\u5355\u3002");
      const manifest = JSON.parse(decoder.decode(entries["manifest.json"]));
      if (manifest.version !== 1 || manifest.host !== "tt" || manifest.dataset !== this.dataset || manifest.root !== this.root || !/^[a-f0-9-]{36}$/.test(manifest.id) || !Array.isArray(manifest.files) || !manifest.files.length || manifest.files.length > 1e3) throw Error("\u5907\u4EFD\u5305\u4E0D\u5C5E\u4E8E\u5F53\u524D TT \u8D44\u6599\u96C6\u6216\u683C\u5F0F\u4E0D\u517C\u5BB9\u3002");
      if (!["complete", "restored", "partially-restored", "aborted", "preparing", "prepared", "committing", "restoring", "needs-attention"].includes(manifest.status)) throw Error("\u5907\u4EFD\u4E8B\u52A1\u72B6\u6001\u65E0\u6548\u3002");
      const inventory = await this.inventory(), known = new Map(inventory.resources.map((r) => [r.id, r])), ids2 = /* @__PURE__ */ new Set();
      for (const record of manifest.files) {
        if (!known.has(record.resource?.id) || ids2.has(record.resource.id)) throw Error("\u5907\u4EFD\u5305\u542B\u672A\u77E5\u6216\u91CD\u590D\u8D44\u6E90\u3002");
        ids2.add(record.resource.id);
        record.resource = known.get(record.resource.id);
        for (const [key, hash, json] of [[record.backup, record.beforeHash, true], [record.after, record.afterHash, true], ...record.image ? [[record.image, record.imageHash, false]] : []]) {
          const value = entries[key];
          if (!value) throw Error("\u5907\u4EFD\u5185\u5BB9\u4E0D\u5B8C\u6574\u3002");
          if (json) {
            const parsed = JSON.parse(decoder.decode(value));
            validateValue(parsed);
            if (await ttHash(parsed) !== hash) throw Error("\u5907\u4EFD JSON \u6821\u9A8C\u5931\u8D25\u3002");
          } else if (await bytesHash(value) !== hash) throw Error("\u5907\u4EFD\u56FE\u7247\u6821\u9A8C\u5931\u8D25\u3002");
        }
      }
      if ((await this.store.tryGetJson({ namespace: NS, table: "transactions", key: manifest.id })).found) throw Error("\u8BE5\u5907\u4EFD\u5DF2\u5B58\u5728\uFF0C\u65E0\u9700\u518D\u6B21\u5BFC\u5165\u3002");
      const importKey = uuid();
      for (const [i, record] of manifest.files.entries()) {
        for (const [property, suffix] of [["backup", "before.json"], ["after", "after.json"], ["image", "png"]]) {
          if (!record[property]) continue;
          const data = entries[record[property]], key = `${importKey}-${i}.${suffix}`;
          await this.store.setBlob({ namespace: NS, key, data });
          if (await bytesHash(await (await this.store.getBlob({ namespace: NS, key })).arrayBuffer()) !== await bytesHash(data)) throw Error("\u5BFC\u5165\u5907\u4EFD\u590D\u8BFB\u5931\u8D25\uFF0C\u672A\u53D1\u5E03\u6E05\u5355\u3002");
          record[property] = key;
        }
      }
      manifest.importedAt = (/* @__PURE__ */ new Date()).toISOString();
      await this.saveManifest(manifest);
      return { id: manifest.id, files: manifest.files.length };
    }
    async call(name, body = {}) {
      if (name === "inventory") return this.inventory();
      if (name === "register-dataset") return this.registerDataset(body);
      if (name === "scan") return this.scan(body);
      if (name === "status") return this.status(body.id, body.filter);
      if (name === "preview") return this.preview(body.id, body.fileId, body.offset, body.filter);
      if (name === "cancel") {
        const job = this.job(body.id);
        if (job.status === "scanning") job.cancelled = true;
        else if (job.status === "ready") {
          job.cancelled = true;
          job.status = "cancelled";
        }
        return { cancelled: true };
      }
      if (name === "apply") return this.apply(body);
      if (name === "backups") return this.backups();
      if (name === "restore") return this.restore(body);
      throw Error("TT \u6279\u91CF\u64CD\u4F5C\u4E0D\u53D7\u652F\u6301\u3002");
    }
  };

  // runtime/features/organizer/content/batch-runtime.js
  function batchHost(host) {
    const kind = String(host?.kind || "");
    if (kind === "st" || kind === "tt") return kind;
    throw Error("\u65E0\u6CD5\u786E\u8BA4\u5F53\u524D ST/TT \u5BBF\u4E3B\uFF0C\u5DF2\u505C\u6B62\u9009\u62E9\u6279\u91CF\u8BFB\u5199\u63A5\u53E3\u3002");
  }
  async function createBatchClient(bridge, host, signal = null) {
    const kind = batchHost(host);
    if (typeof host?.fetch !== "function") throw Error("Organizer \u5185\u5BB9\u5DE5\u5177\u7F3A\u5C11\u53D7\u9650\u5BBF\u4E3B\u8BF7\u6C42\u80FD\u529B\u3002");
    if (kind === "tt") {
      const runtime = host.tt;
      if (!runtime || runtime.abiVersion !== 2 || !["desktop", "mobile"].includes(runtime.hostKind) || !runtime.store || typeof runtime.invoke?.safeInvoke !== "function" || typeof host.fetchAsset !== "function") {
        throw Error("TT ABI v2\u3001\u5BBF\u4E3B\u7C7B\u578B\u6216\u6269\u5C55\u5B58\u50A8\u80FD\u529B\u5C1A\u672A\u9A8C\u8BC1\uFF1B\u5DF2\u505C\u6B62\u76F4\u63A5\u5199\u5165\u3002");
      }
      const env = {
        __TAURITAVERN__: {
          ready: runtime.ready,
          abiVersion: runtime.abiVersion,
          api: { extension: { store: runtime.store } },
          invoke: { safeInvoke: (...args) => runtime.invoke.safeInvoke(...args) }
        },
        __TAURITAVERN_HOST__: { kind: runtime.hostKind }
      };
      const service = new TtBatchService({
        context: () => bridge.context(),
        host: env,
        fetcher: (path, init = {}) => host.fetch(path, { ...init, signal }),
        assetFetcher: (path, init = {}) => host.fetchAsset(path, { ...init, signal }),
        withLock: runtime.withLock,
        signal
      });
      await service.init();
      return service;
    }
    const request = async (name, body) => {
      const response = await host.fetch("/api/plugins/global-batch-replace/" + name, {
        method: "POST",
        headers: bridge.context().getRequestHeaders(),
        body: JSON.stringify(body),
        signal
      });
      if (response.status === 404) {
        throw Error("\u672C\u5730\u6279\u91CF\u66FF\u6362\u6A21\u5757\u5C1A\u672A\u52A0\u8F7D\u3002\u8BF7\u5B89\u88C5 plugins/global-batch-replace\uFF0C\u5728 config.yaml \u542F\u7528 enableServerPlugins \u5E76\u91CD\u542F SillyTavern\u3002");
      }
      return response;
    };
    return {
      host: "st",
      async call(name, body = {}) {
        const response = await request(name, body), data = await response.json();
        if (!response.ok || data.error) throw Error(data.error || "\u8BF7\u6C42\u5931\u8D25\uFF08" + response.status + "\uFF09\u3002");
        return data;
      },
      async download(id) {
        const response = await request("download", { id });
        if (!response.ok) throw Error("\u5907\u4EFD\u4E0B\u8F7D\u5931\u8D25\u3002");
        return response.blob();
      },
      async importBackup(blob) {
        if (blob.size > 256 * 1024 * 1024) throw Error("\u5907\u4EFD ZIP \u8D85\u8FC7 256 MB\u3002");
        const response = await host.fetch("/api/plugins/global-batch-replace/import", {
          method: "POST",
          headers: { ...bridge.context().getRequestHeaders(), "Content-Type": "application/zip" },
          body: blob,
          signal
        });
        if (response.status === 404) throw Error("\u8BF7\u5B89\u88C5 TLE \u914D\u5957\u670D\u52A1\u7AEF\u63D2\u4EF6\u4EE5\u652F\u6301 ZIP \u5BFC\u5165\u3002");
        const data = await response.json();
        if (!response.ok || data.error) throw Error(data.error || "\u5907\u4EFD\u5BFC\u5165\u5931\u8D25\u3002");
        return data;
      }
    };
  }

  // runtime/features/organizer/content/catalog.js
  function describeResource(resource, owner, scope, catalogs = {}) {
    const path = resource.relative || resource.label || resource.id;
    const basename = path.split("/").at(-1);
    let module, key, value, label;
    if (scope === "persona") {
      module = "persona";
      key = value = owner;
      label = owner;
    } else if (resource.adapter === "character") {
      module = "character";
      key = value = resource.avatar || basename;
      label = value;
    } else if (resource.adapter === "world") {
      module = "worldInfo";
      value = resource.name || basename.replace(/\.json$/i, "");
      key = JSON.stringify(["world_info", value]);
      label = value;
    } else if (resource.adapter === "preset") {
      module = path.startsWith("reasoning/") ? "reasoning" : "preset";
      value = basename.replace(/\.json$/i, "");
      label = value;
      key = JSON.stringify([module === "reasoning" ? "reasoning_select" : "settings_preset_openai", value]);
    } else {
      module = resource.adapter === "chat" ? "chat" : "content";
      key = value = owner || resource.id;
      label = path;
    }
    if (module === "preset" && !path.startsWith("OpenAI Settings/")) {
      module = "content";
      key = resource.id;
    }
    const entry = (catalogs[module] || []).find((entry2) => entry2.key === key);
    return { module, key, value, label, ...entry, contentKey: JSON.stringify([module, key]), resource };
  }
  function resolveScope(inventory, scope, currentModule, entries, selected, paths = {}) {
    const supported = inventory.supportedScopes || Object.keys(inventory.scopes);
    const base = { scopes: supported, mode: scope === "all" ? "global" : "local", fileIds: [], ownerIds: [], customPaths: {} };
    if (scope === "all") {
      for (const r of inventory.resources) {
        if (r.adapter === "text") base.fileIds.push(r.id);
        if (r.adapter === "custom-json" && Object.hasOwn(paths, r.relative)) {
          base.fileIds.push(r.id);
          base.customPaths[r.id] = paths[r.relative];
        }
      }
      return base;
    }
    const chosen = scope === "selected" ? entries.filter((e) => selected.has(e.key)) : entries;
    if (!chosen.length) throw Error(scope === "selected" ? "\u8BF7\u5148\u5728\u540D\u79F0\u6A21\u5F0F\u9009\u62E9\u8D44\u6E90\u3002" : "\u5F53\u524D\u7B5B\u9009\u8303\u56F4\u6CA1\u6709\u8D44\u6E90\u3002");
    const keys = new Set(chosen.map((e) => e.key));
    const moduleScopes = { character: ["character", "greetings", "world", "regex"], chat: ["chats"], worldInfo: ["world"], persona: ["persona"], preset: ["presets", "prompts", "regex"], reasoning: ["presets"] };
    base.scopes = (moduleScopes[currentModule] || []).filter((s) => supported.includes(s));
    if (!base.scopes.length) throw Error("\u5F53\u524D\u5E73\u53F0\u9002\u914D\u5668\u4E0D\u652F\u6301\u6B64\u5206\u7C7B\u7684\u5185\u5BB9\u5904\u7406\uFF1B\u539F\u8D44\u6E90\u7BA1\u7406\u4ECD\u53EF\u4F7F\u7528\u3002");
    if (currentModule === "persona") base.ownerIds = inventory.owners.filter((o) => o.type === "persona" && keys.has(o.id)).map((o) => o.id);
    else for (const r of inventory.resources) {
      const descriptor = describeResource(r, r.id, "", {});
      if (descriptor.module === currentModule && keys.has(descriptor.key)) base.fileIds.push(r.id);
    }
    if (!base.fileIds.length && !base.ownerIds.length) throw Error("\u6240\u9009\u8D44\u6E90\u672A\u5339\u914D\u5F53\u524D\u5E73\u53F0\u7684\u53EF\u5904\u7406\u6570\u636E\uFF0C\u8BF7\u5237\u65B0\u540D\u79F0\u5217\u8868\u3002");
    return base;
  }

  // runtime/features/organizer/content/controller.js
  var OrganizerContent = class {
    constructor(host) {
      this.h = host;
      this.mode = "content";
      this.scope = "all";
      this.rules = [{ find: "", replace: "" }];
      this.excluded = /* @__PURE__ */ new Set();
      this.rows = [];
      this.groups = [];
      this.revision = 0;
      this.busy = false;
      this.loaded = false;
      this.combinations = {};
      if (!host?.store || typeof host.store.get !== "function" || typeof host.store.set !== "function") {
        throw Error("Organizer \u5185\u5BB9\u5DE5\u5177\u7F3A\u5C11 Core \u7BA1\u7406\u7684\u89C4\u5219\u5B58\u50A8\u3002");
      }
      if (!host?.window?.AbortController || !host?.signal || host.signal.aborted) {
        throw Error("Organizer \u5185\u5BB9\u5DE5\u5177\u7F3A\u5C11\u6709\u6548\u7684\u6A21\u5757\u751F\u547D\u5468\u671F\u3002");
      }
      this.store = host.store;
      this.controller = new host.window.AbortController();
      this.signal = this.controller.signal;
      this.disposed = false;
      this.node = (tag, cls = "", text2 = "") => host.node(tag, cls, text2);
      this.button = (text2, action, icon = "") => {
        const button = host.button(text2, () => void this.run(action));
        if (icon) {
          const glyph = this.node("i", "fa-solid " + icon);
          glyph.setAttribute("aria-hidden", "true");
          button.prepend(glyph);
        }
        return button;
      };
      this.searchWrapHadFlex1 = host.searchWrap.classList.contains("flex1");
      this.previousSearch = {
        value: host.search.value,
        placeholder: host.search.getAttribute("placeholder"),
        ariaLabel: host.search.getAttribute("aria-label")
      };
      this.previousStatus = host.status.textContent;
      this.hostAbortListener = () => this.dispose();
      host.signal.addEventListener("abort", this.hostAbortListener, { once: true });
      this.mount();
    }
    get active() {
      return this.mode === "content";
    }
    context() {
      return this.h.context();
    }
    async api(name, body = {}) {
      if (this.disposed) throw Error("Organizer \u5185\u5BB9\u5DE5\u5177\u5DF2\u5173\u95ED\u3002");
      this.clientPromise ||= this.h.createClient(this.signal).catch((error) => {
        this.clientPromise = null;
        throw error;
      });
      this.client = await this.clientPromise;
      if (this.disposed) throw Error("Organizer \u5185\u5BB9\u5DE5\u5177\u5DF2\u5173\u95ED\u3002");
      return this.client.call(name, body);
    }
    delay(milliseconds) {
      return new Promise((resolve) => {
        let settled = false;
        let timer = 0;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (timer) this.h.window.clearTimeout(timer);
          this.signal.removeEventListener("abort", finish);
          resolve();
        };
        timer = this.h.window.setTimeout(finish, milliseconds);
        this.signal.addEventListener("abort", finish, { once: true });
      });
    }
    message(text2) {
      this.messageText = text2;
      if (this.active && !this.disposed) this.h.status.textContent = text2;
    }
    async run(action) {
      if (this.busy || this.disposed) return;
      try {
        await action();
      } catch (error) {
        this.message(error.message);
      }
    }
    disclosureSummary(text2 = "", meta = "") {
      const summary = this.node("summary", "flex-container alignItemsCenter");
      const icon = this.node("i", "fa-solid fa-chevron-right tle-content-chevron");
      icon.setAttribute("aria-hidden", "true");
      summary.append(icon);
      if (text2) summary.append(this.node("span", "tle-content-disclosure-label", text2));
      if (meta) summary.append(this.node("small", "", meta));
      return summary;
    }
    mount() {
      const n = this.node;
      this.searchRow = n("div", "tle-content-search-row");
      this.replace = n("input", "text_pole flex1");
      this.replace.type = "text";
      this.replace.size = 1;
      this.replace.placeholder = "\u7559\u7A7A\u5220\u9664\u5339\u914D\u6587\u672C";
      this.replace.setAttribute("aria-label", "\u66FF\u6362\u4E3A");
      this.replace.addEventListener("input", () => {
        this.rules[0].replace = this.replace.value;
        this.invalidate();
        void this.persist().catch(() => {
        });
      }, { signal: this.signal });
      this.findRow = n("div", "tle-content-find-row");
      this.h.searchWrap.classList.add("flex1");
      this.replaceRow = n("div", "tle-content-replace-row");
      this.controls = n("div", "tle-content-controls");
      const actions = n("div", "tle-content-action-row");
      this.scopeSelect = n("select", "text_pole tle-content-scope-select");
      this.scopeSelect.hidden = true;
      this.scopeSelect.setAttribute("aria-label", "\u5185\u5BB9\u641C\u7D22\u8303\u56F4");
      this.scopeControl = n("div", "tle-content-scope-control");
      this.scopeControl.setAttribute("role", "group");
      this.scopeControl.setAttribute("aria-label", "\u626B\u63CF\u8303\u56F4");
      this.scopeButtons = /* @__PURE__ */ new Map();
      for (const [value, label] of [["all", "\u5168\u90E8\u8D44\u6E90"], ["filtered", "\u5F53\u524D\u7B5B\u9009"], ["selected", "\u5DF2\u9009 (0)"]]) {
        const o = n("option", "", label);
        o.value = value;
        this.scopeSelect.append(o);
        const button = this.button(label, () => {
          this.scopeSelect.value = value;
          this.scopeSelect.dispatchEvent(new this.h.window.Event("change"));
        });
        button.dataset.scope = value;
        this.scopeButtons.set(value, button);
        this.scopeControl.append(button);
      }
      this.scopeControl.append(this.scopeSelect);
      this.scopeSelect.addEventListener("change", () => {
        this.scope = this.scopeSelect.value;
        this.syncScope();
        this.invalidate();
      }, { signal: this.signal });
      this.findButton = this.button("\u7ACB\u5373\u67E5\u627E", () => this.scan(), "fa-magnifying-glass");
      this.previewButton = this.button("\u9884\u89C8\u66FF\u6362", () => this.preview(), "fa-eye");
      this.previewButton.disabled = true;
      this.findRow.append(this.h.searchWrap);
      const replaceLabel = n("label", "tle-content-field flex1");
      replaceLabel.append(this.replace);
      const swap = this.button("", async () => {
        const rule = this.rules[0];
        [rule.find, rule.replace] = [rule.replace, rule.find];
        this.syncInputs();
        this.invalidate();
        await this.persist();
      }, "fa-arrow-right-arrow-left");
      swap.classList.add("tle-content-swap");
      swap.title = "\u4EA4\u6362\u67E5\u627E\u4E0E\u66FF\u6362\u5185\u5BB9";
      swap.setAttribute("aria-label", swap.title);
      this.replaceRow.append(replaceLabel, swap);
      const heading = n("div", "tle-content-section-heading");
      const title = n("strong", "", "\u67E5\u627E\u4E0E\u66FF\u6362");
      const titleIcon = n("i", "fa-solid fa-magnifying-glass");
      titleIcon.setAttribute("aria-hidden", "true");
      title.prepend(titleIcon);
      heading.append(title, n("small", "", "Aa \u533A\u5206\u5927\u5C0F\u5199"));
      const primary = n("div", "tle-content-primary-actions");
      primary.append(this.findButton, this.previewButton);
      this.searchRow.append(heading, this.findRow, this.replaceRow);
      this.h.search.placeholder = "\u67E5\u627E\u5185\u5BB9\uFF08\u666E\u901A\u6587\u672C\uFF09\u2026";
      this.h.search.setAttribute("aria-label", "\u67E5\u627E\u5185\u5BB9");
      this.h.search.addEventListener("input", () => this.onInput(), { signal: this.signal });
      this.cancelButton = this.h.button("\u53D6\u6D88\u626B\u63CF", () => {
        this.cancelled = true;
        if (this.jobId) void this.api("cancel", { id: this.jobId }).catch((e) => this.message(e.message));
      });
      this.cancelButton.hidden = true;
      this.backupButton = this.button("\u5907\u4EFD\u4E0E\u6062\u590D", () => this.backups(), "fa-clock-rotate-left");
      this.backupButton.classList.add("tle-content-backup-button");
      this.backupFooter = n("footer", "tle-content-backup-footer");
      const backupCopy = n("div", "tle-content-backup-copy");
      backupCopy.append(
        n("strong", "tle-content-backup-title", "\u66FF\u6362\u524D\u81EA\u52A8\u5907\u4EFD"),
        n("small", "tle-content-backup-subtext", "\u6267\u884C\u66FF\u6362\u524D\u4F1A\u521B\u5EFA\u53EF\u6062\u590D\u5FEB\u7167\u3002")
      );
      this.backupFooter.append(backupCopy, this.backupButton);
      actions.append(this.cancelButton);
      this.ruleDetails = n("details", "tle-content-rule-details");
      const ruleSummary = this.disclosureSummary("\u591A\u89C4\u5219\u7EC4\u5408", "\u6279\u91CF\u66FF\u6362");
      this.ruleCount = n("small", "tle-content-rule-count", "0 \u6761");
      ruleSummary.insertBefore(this.ruleCount, ruleSummary.lastElementChild);
      this.ruleDetails.append(ruleSummary);
      this.addRuleButton = this.button("\u6DFB\u52A0\u89C4\u5219", () => {
        if (this.rules.length >= 200) throw Error("\u6700\u591A 200 \u6761\u89C4\u5219\u3002");
        this.rules.push({ find: "", replace: "" });
        this.invalidate();
        this.renderRules();
        this.ruleRows.lastElementChild?.querySelector("input")?.focus();
      }, "fa-plus");
      this.ruleRows = n("div", "tle-content-rule-list");
      this.comboCreateRow = n("div", "tle-content-rule-toolbar tle-content-rule-create");
      this.comboName = n("input", "text_pole flex1");
      this.comboName.placeholder = "\u89C4\u5219\u7EC4\u5408\u540D\u79F0";
      this.comboName.setAttribute("aria-label", "\u89C4\u5219\u7EC4\u5408\u540D\u79F0");
      this.saveComboButton = this.button("\u4FDD\u5B58\u7EC4\u5408", async () => {
        validateRules(this.rules, { searchOnly: true });
        const name = this.comboName.value.trim();
        if (!name || ["__proto__", "prototype", "constructor"].includes(name)) throw Error("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u89C4\u5219\u7EC4\u5408\u540D\u79F0\u3002");
        this.combinations[name] = structuredClone(this.rules);
        await this.persist();
        this.renderCombinations();
        this.message("\u89C4\u5219\u7EC4\u5408\u5DF2\u4FDD\u5B58\u3002");
      });
      this.comboCreateRow.append(this.comboName, this.saveComboButton);
      this.comboManageRow = n("div", "tle-content-rule-toolbar tle-content-rule-manage");
      this.comboSelect = n("select", "text_pole flex1");
      this.comboSelect.setAttribute("aria-label", "\u89C4\u5219\u7EC4\u5408");
      this.loadComboButton = this.button("\u8F7D\u5165\u7EC4\u5408", async () => {
        const rules = this.combinations[this.comboSelect.value];
        if (!rules) throw Error("\u8BF7\u9009\u62E9\u7EC4\u5408\u3002");
        validateRules(rules, { searchOnly: true });
        this.rules = structuredClone(rules);
        this.syncInputs();
        this.invalidate();
        await this.persist();
      });
      this.deleteComboButton = this.button("\u5220\u9664\u7EC4\u5408", async () => {
        delete this.combinations[this.comboSelect.value];
        await this.persist();
        this.renderCombinations();
      });
      this.comboManageRow.append(this.comboSelect, this.loadComboButton, this.deleteComboButton);
      this.comboSelect.addEventListener("change", () => this.syncComboButtons(), { signal: this.signal });
      this.paths = n("textarea", "text_pole tle-content-rule-paths");
      this.paths.rows = 2;
      this.paths.placeholder = '{"user/files/\u6587\u4EF6.json":[["content"]]}';
      this.paths.setAttribute("aria-label", "\u6307\u5B9A JSON/YAML \u6587\u4EF6\u5141\u8BB8\u4FEE\u6539\u7684\u5B57\u6BB5\u8DEF\u5F84");
      this.paths.addEventListener("input", () => {
        this.invalidate();
        void this.persist().catch(() => {
        });
      }, { signal: this.signal });
      this.ruleHelp = n("small", "tle-content-rule-help", "JSON/YAML \u4EC5\u626B\u63CF\u660E\u786E\u6307\u5B9A\u8DEF\u5F84\uFF1B\u672A\u77E5\u5B57\u6BB5\u4E0D\u4F1A\u9012\u5F52\u4FEE\u6539\u3002\u666E\u901A\u6587\u672C\u89C4\u5219\u533A\u5206\u5927\u5C0F\u5199\uFF0C\u91CD\u53E0\u4F18\u5148\u957F\u5339\u914D\uFF0C\u540C\u957F\u5EA6\u6309\u89C4\u5219\u987A\u5E8F\u3002");
      this.pathsLabel = n("label", "tle-content-path-field");
      this.pathsLabel.append(n("span", "tle-content-field-label", "JSON/YAML \u5B57\u6BB5\u8DEF\u5F84\u9650\u5236\uFF08\u53EF\u9009\uFF09"), this.paths);
      const ruleBody = n("div", "tle-content-rule-body");
      const ruleHeading = n("div", "tle-content-section-heading");
      ruleHeading.append(n("strong", "", "\u9644\u52A0\u89C4\u5219"), this.addRuleButton);
      ruleBody.append(this.comboCreateRow, this.comboManageRow, ruleHeading, this.ruleRows);
      this.ruleDetails.append(ruleBody);
      this.pathDetails = n("details", "tle-content-path-details");
      const pathBody = n("div", "tle-content-rule-body");
      pathBody.append(this.pathsLabel, this.ruleHelp);
      this.pathDetails.append(this.disclosureSummary("JSON / YAML \u8DEF\u5F84\u767D\u540D\u5355", "\u9AD8\u7EA7"), pathBody);
      this.selectionTools = n("div", "tle-content-selection-tools flex-container flexWrap");
      this.selectionTools.append(this.button("\u5168\u9009\u5F53\u524D\u7ED3\u679C", () => this.selectAll(true)), this.button("\u53D6\u6D88\u5168\u9009", () => this.selectAll(false)));
      this.confirm = n("div", "tle-quick-transfer-confirm tle-content-confirm");
      this.confirm.hidden = true;
      this.confirmText = n("p");
      this.applyButton = this.button("\u786E\u8BA4\u66FF\u6362", () => this.apply());
      const confirmActions = n("div", "flex-container");
      confirmActions.append(this.button("\u8FD4\u56DE\u9009\u62E9", () => {
        this.previewed = false;
        this.confirm.hidden = true;
        this.renderList();
      }), this.applyButton);
      this.confirm.append(this.confirmText, confirmActions);
      this.capabilities = n("div", "tle-content-capabilities");
      this.binding = n("div", "tle-content-binding");
      this.binding.hidden = true;
      pathBody.append(this.capabilities);
      const scopeCard = n("div", "tle-content-scope-card");
      const scopeHeading = n("div", "tle-content-section-heading");
      scopeHeading.append(n("small", "", "\u626B\u63CF\u8303\u56F4"), n("small", "", "\u4EC5\u652F\u6301\u7684\u8D44\u6E90"));
      scopeCard.append(scopeHeading, this.scopeControl);
      const safety = n("small", "tle-content-rule-help", "\u67E5\u627E\u53EA\u8BFB\u53D6\u8D44\u6E90\uFF1B\u786E\u8BA4\u66FF\u6362\u524D\u91CD\u65B0\u6821\u9A8C\u5E76\u521B\u5EFA\u5907\u4EFD\u3002");
      this.searchRow.append(scopeCard, primary, actions, safety);
      this.controls.append(this.ruleDetails, this.pathDetails, this.binding);
      this.renderCombinations();
      this.syncScope();
    }
    async activate() {
      if (this.loaded || this.disposed) return;
      this.lock(true);
      try {
        await this.loadConfig();
        if (this.active) {
          this.syncInputs();
          this.h.render();
        }
      } finally {
        this.lock(false);
      }
    }
    onInput() {
      this.rules[0].find = this.h.search.value;
      this.invalidate();
      void this.persist().catch(() => {
      });
    }
    async loadConfig() {
      const account = this.context().accountStorage;
      if (!account) throw Error("\u9152\u9986\u8D26\u53F7\u63A5\u53E3\u672A\u5C31\u7EEA\uFF0C\u65E0\u6CD5\u8BFB\u53D6\u89C4\u5219\u7EC4\u5408\u3002");
      let namespace = account.getItem("global-batch-replace-browser-key");
      if (!namespace) {
        namespace = this.h.window.crypto.randomUUID();
        account.setItem("global-batch-replace-browser-key", namespace);
      }
      this.key = `gbr:${namespace}:batch-config`;
      const saved = await this.store.get(this.key) || {};
      if (saved.rules?.length) {
        if (saved.rules.some((r) => r.find)) validateRules(saved.rules.filter((r) => r.find), { searchOnly: true });
        this.rules = saved.rules;
      }
      this.combinations = saved.combinations || {};
      this.savedConfig = saved;
      this.paths.value = saved.organizerPaths || "";
      this.loaded = true;
      this.renderCombinations();
    }
    async persist() {
      if (!this.loaded) return;
      try {
        const saved = await this.store.get(this.key) || this.savedConfig || {};
        await this.store.set(this.key, { ...saved, rules: this.rules, combinations: this.combinations, organizerPaths: this.paths.value });
      } catch (error) {
        this.message("\u89C4\u5219\u4FDD\u5B58\u5931\u8D25\uFF1A" + error.message);
        throw error;
      }
    }
    syncComboButtons() {
      const missing = !Object.hasOwn(this.combinations, this.comboSelect.value);
      this.loadComboButton.disabled = this.deleteComboButton.disabled = this.busy || missing;
    }
    renderCombinations() {
      this.comboSelect.replaceChildren();
      for (const name of ["", ...Object.keys(this.combinations)]) {
        const o = this.node("option", "", name || "\u9009\u62E9\u89C4\u5219\u7EC4\u5408");
        o.value = name;
        this.comboSelect.append(o);
      }
      this.syncComboButtons();
    }
    syncInputs() {
      this.h.search.value = this.rules[0].find;
      this.replace.value = this.rules[0].replace;
      this.renderRules();
    }
    renderRules() {
      this.ruleRows.replaceChildren();
      this.ruleCount.textContent = Math.max(0, this.rules.length - 1) + " \u6761";
      this.rules.slice(1).forEach((rule, i) => {
        const row = this.node("div", "tle-content-rule flex-container flexWrap alignItemsCenter");
        const find = this.node("input", "text_pole flex1"), replace = this.node("input", "text_pole flex1");
        find.type = replace.type = "text";
        find.placeholder = "\u67E5\u627E\u5185\u5BB9";
        replace.placeholder = "\u66FF\u6362\u4E3A";
        find.value = rule.find;
        replace.value = rule.replace;
        find.setAttribute("aria-label", `\u89C4\u5219 ${i + 2} \u67E5\u627E\u5185\u5BB9`);
        replace.setAttribute("aria-label", `\u89C4\u5219 ${i + 2} \u66FF\u6362\u5185\u5BB9`);
        find.addEventListener("input", () => {
          rule.find = find.value;
          this.invalidate();
          void this.persist().catch(() => {
          });
        }, { signal: this.signal });
        replace.addEventListener("input", () => {
          rule.replace = replace.value;
          this.invalidate();
          void this.persist().catch(() => {
          });
        }, { signal: this.signal });
        row.append(find, replace, this.button("\u5220\u9664\u89C4\u5219", async () => {
          this.rules.splice(i + 1, 1);
          this.invalidate();
          this.renderRules();
          await this.persist();
        }));
        this.ruleRows.append(row);
      });
    }
    syncScope({ preserveUnavailable = false } = {}) {
      const state = this.h.scopeState();
      const selected = state.selected || /* @__PURE__ */ new Set();
      const filtered = state.filtered || [];
      const filteredOption = this.scopeSelect.querySelector('[value="filtered"]');
      const selectedOption = this.scopeSelect.querySelector('[value="selected"]');
      filteredOption.disabled = !filtered.length;
      selectedOption.disabled = !selected.size;
      if (!preserveUnavailable && (this.scope === "filtered" && !filtered.length || this.scope === "selected" && !selected.size)) {
        this.scope = "all";
        this.scopeSelect.value = "all";
        this.invalidate();
      }
      for (const [value, button] of this.scopeButtons) {
        const active = value === this.scope;
        button.setAttribute("aria-pressed", String(active));
        button.classList.toggle("active", active);
        button.disabled = this.busy || value === "filtered" && !filtered.length || value === "selected" && !selected.size;
        if (value === "selected") button.textContent = "\u5DF2\u9009 (" + selected.size + ")";
      }
    }
    contextChanged() {
      this.syncScope();
      if (this.scope !== "all") this.invalidate();
    }
    invalidate() {
      this.revision++;
      this.previewed = false;
      this.confirm.hidden = true;
      this.previewButton.disabled = true;
      this.snapshot = null;
      this.rows = [];
      this.groups = [];
      this.excluded.clear();
      this.backupView = null;
      if (this.active) {
        this.message("\u8F93\u5165\u6216\u8303\u56F4\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u67E5\u627E\u3002");
        this.h.render();
      }
    }
    lock(value) {
      this.busy = value;
      this.h.lock(value);
      this.h.list.inert = value;
      this.confirm.inert = value;
      for (const el of [...this.searchRow.querySelectorAll("input,select,button"), ...this.controls.querySelectorAll("input,select,textarea,button"), ...this.backupFooter.querySelectorAll("input,select,button"), ...this.selectionTools.querySelectorAll("input,select,button")]) {
        if (value) {
          if (el.dataset.contentDisabled === void 0) el.dataset.contentDisabled = String(el.disabled);
          el.disabled = true;
        } else if (el.dataset.contentDisabled !== void 0) {
          el.disabled = el.dataset.contentDisabled === "true";
          delete el.dataset.contentDisabled;
        }
      }
      this.cancelButton.hidden = !value || this.writing || !this.loaded;
      this.cancelButton.disabled = false;
      if (!value) {
        this.syncComboButtons();
        this.previewButton.disabled = !this.snapshot || !this.rows.some((r) => !this.excluded.has(r.id));
        this.syncScope();
      }
    }
    async inventory() {
      const inventory = await this.api("inventory");
      this.inventoryData = inventory;
      this.h.setInventory?.(inventory);
      this.syncScope({ preserveUnavailable: true });
      this.capabilities.textContent = this.client.host === "tt" ? "TT \u539F\u751F\u9002\u914D\uFF1A\u8EAB\u4EFD\u3001\u804A\u5929\u3001\u89D2\u8272\u8BBE\u5B9A\u3001\u5F00\u573A\u767D\u3001\u4E16\u754C\u4E66\u3002\u9884\u8BBE\u3001\u63D0\u793A\u8BCD\u3001\u6B63\u5219\u548C\u6307\u5B9A\u6587\u4EF6\u6682\u4E0D\u652F\u6301\u3002" : "PC \u670D\u52A1\u7AEF\u9002\u914D \xB7 \u4FEE\u6539\u524D\u5907\u4EFD\uFF0C\u63D0\u4EA4\u524D\u540E\u6821\u9A8C\u3002\u8BF7\u5148\u4FDD\u5B58\u539F\u7F16\u8F91\u5668\uFF0C\u6267\u884C\u671F\u95F4\u6682\u505C\u5176\u4ED6\u7A97\u53E3\u7F16\u8F91\u3002";
      this.binding.replaceChildren();
      this.binding.hidden = !inventory.datasetBinding;
      if (inventory.datasetBinding) {
        const b = inventory.datasetBinding;
        this.binding.append(
          this.node("p", "", `\u8D44\u6599\u96C6\u5F85\u767B\u8BB0\uFF1A\u5F53\u524D ${b.currentRoot}\uFF1B\u539F\u76EE\u5F55 ${b.previousRoot}\u3002\u65E7\u5907\u4EFD\u5C06\u4FDD\u7559\u5E76\u9694\u79BB\u6062\u590D\u3002`),
          this.button("\u786E\u8BA4\u767B\u8BB0\u5F53\u524D\u8D44\u6599\u96C6", async () => {
            await this.api("register-dataset", { confirm: true, previousId: b.previousId, root: b.currentRoot });
            this.invalidate();
            await this.inventory();
            this.message("\u8D44\u6599\u96C6\u5DF2\u767B\u8BB0\uFF0C\u8BF7\u91CD\u65B0\u67E5\u627E\u3002");
          })
        );
        throw Error("\u8BF7\u5148\u6838\u5BF9\u76EE\u5F55\u5E76\u786E\u8BA4\u767B\u8BB0\u5F53\u524D\u8D44\u6599\u96C6\u3002");
      }
      return inventory;
    }
    async collect(searchOnly, options, rules) {
      const { id } = await this.api("scan", { ...options, rules, searchOnly });
      this.jobId = id;
      if (this.cancelled) await this.api("cancel", { id });
      let snapshot;
      do {
        snapshot = await this.api("status", { id });
        this.message(`\u5DF2\u626B\u63CF ${snapshot.scanned}/${snapshot.total} \u4EFD\u6570\u636E\uFF0C${snapshot.matches} \u5904\u5339\u914D\u3002`);
        if (snapshot.status === "scanning") await this.delay(100);
      } while (snapshot.status === "scanning" && !this.disposed);
      if (this.disposed || snapshot.status !== "ready") throw Error(snapshot.error || "\u626B\u63CF\u5DF2\u53D6\u6D88\uFF0C\u672A\u4FEE\u6539\u8D44\u6599\u3002");
      const rows = [];
      for (const file of snapshot.files) {
        for (let offset = 0; offset < file.count; ) {
          if (this.cancelled || this.disposed) throw Error("\u5DF2\u53D6\u6D88\uFF0C\u672A\u4FEE\u6539\u8D44\u6599\u3002");
          const page = await this.api("preview", { id, fileId: file.id, offset });
          if (!page.rows.length) throw Error("\u5339\u914D\u5206\u9875\u4E0D\u5B8C\u6574\uFF0C\u8BF7\u91CD\u65B0\u67E5\u627E\u3002");
          rows.push(...page.rows.map((row) => ({ ...row, fileId: file.id })));
          offset += page.rows.length;
        }
      }
      return { snapshot, rows, id };
    }
    async scan() {
      if (!this.active) return;
      const { rules } = validateRules(this.rules, { searchOnly: true });
      this.invalidate();
      this.cancelled = false;
      this.lock(true);
      try {
        const inventory = await this.inventory();
        const current = this.h.scopeState();
        const paths = JSON.parse(this.paths.value || "{}");
        this.options = resolveScope(inventory, this.scope, current.module, this.scope === "selected" ? current.entries : current.filtered, current.selected, paths);
        const result = await this.collect(true, this.options, rules);
        this.snapshot = result.snapshot;
        this.rows = result.rows;
        this.jobId = result.id;
        this.scanRules = structuredClone(rules);
        this.groupResults();
        await this.persist();
        this.message(this.summary());
        this.h.render();
      } finally {
        this.lock(false);
      }
    }
    groupResults() {
      const resources = new Map(this.inventoryData.resources.map((r) => [r.id, r]));
      const groups = /* @__PURE__ */ new Map();
      const current = this.h.scopeState(), catalogs = { [current.module]: current.entries };
      for (const row of this.rows) {
        const resource = resources.get(row.fileId);
        if (!resource) throw Error("\u626B\u63CF\u8D44\u6E90\u63CF\u8FF0\u7F3A\u5931\uFF0C\u8BF7\u5237\u65B0\u3002");
        const d = describeResource(resource, row.owner, row.scope, catalogs);
        if (d.module === "persona" && !(catalogs.persona || []).some((e) => e.key === d.key)) d.label = this.inventoryData.owners.find((o) => o.type === "persona" && o.id === row.owner)?.label || row.label;
        if (!groups.has(d.contentKey)) groups.set(d.contentKey, { ...d, rows: [] });
        groups.get(d.contentKey).rows.push(row);
      }
      this.groups = [...groups.values()];
    }
    summary() {
      const selected = this.rows.filter((r) => !this.excluded.has(r.id));
      const count = this.groups.filter((g) => g.rows.some((r) => !this.excluded.has(r.id))).length;
      return `${this.groups.length} \u4E2A\u8D44\u6E90 \xB7 ${this.rows.length} \u5904\u5339\u914D \xB7 \u5DF2\u9009 ${count} \u4E2A\u8D44\u6E90\u3001${selected.length} \u5904 \xB7 \u6392\u9664 ${this.rows.length - selected.length} \u5904`;
    }
    selectAll(selected) {
      this.excluded = new Set(selected ? [] : this.rows.map((r) => r.id));
      this.selectionChanged();
    }
    selectRows(rows, selected) {
      rows.forEach((r) => selected ? this.excluded.delete(r.id) : this.excluded.add(r.id));
      this.selectionChanged();
    }
    resultSections() {
      const titles = { character: "\u89D2\u8272\u5361", chats: "\u804A\u5929\u8BB0\u5F55", world: "\u4E16\u754C\u4E66", persona: "\u7528\u6237\u8EAB\u4EFD", presets: "\u9884\u8BBE", prompts: "\u63D0\u793A\u8BCD", regex: "\u6B63\u5219", other: "\u5176\u4ED6\u6587\u4EF6" };
      const sections = new Map(Object.entries(titles).map(([key, title]) => [key, { key, title, groups: [], rows: [] }]));
      for (const group of this.groups) {
        const parts = /* @__PURE__ */ new Map();
        for (const row of group.rows) {
          const type = row.scope === "greetings" ? "character" : Object.hasOwn(titles, row.scope) ? row.scope : "other";
          if (!parts.has(type)) parts.set(type, []);
          parts.get(type).push(row);
        }
        for (const [type, rows] of parts) {
          const section = sections.get(type);
          section.groups.push({ ...group, rows });
          section.rows.push(...rows);
        }
      }
      return [...sections.values()].filter((section) => section.rows.length);
    }
    selectionChanged() {
      this.previewed = false;
      this.confirm.hidden = true;
      this.message(this.summary());
      this.previewButton.disabled = !this.rows.some((r) => !this.excluded.has(r.id));
      this.renderList();
    }
    async preview() {
      if (!this.snapshot || !this.rows.some((r) => !this.excluded.has(r.id))) throw Error("\u8BF7\u5148\u67E5\u627E\u5E76\u9009\u62E9\u5339\u914D\u9879\u3002");
      const original = this.snapshot;
      this.cancelled = false;
      this.lock(true);
      try {
        const next = await this.collect(false, this.options, this.scanRules);
        const previous = new Map(original.files.map((f) => [f.id, f.beforeHash]));
        if (next.snapshot.files.some((f) => !previous.has(f.id) || previous.get(f.id) && f.beforeHash && previous.get(f.id) !== f.beforeHash)) {
          this.invalidate();
          throw Error("\u8D44\u6599\u5728\u67E5\u627E\u540E\u53D1\u751F\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u67E5\u627E\u548C\u9009\u62E9\uFF1B\u672A\u5199\u5165\u8D44\u6599\u3002");
        }
        const nextIds = new Set(next.rows.map((r) => r.id));
        const foundIds = new Set(this.rows.map((r) => r.id));
        if (next.rows.some((r) => !foundIds.has(r.id))) {
          this.invalidate();
          throw Error("\u9884\u89C8\u51FA\u73B0\u65B0\u7684\u5339\u914D\uFF0C\u8BF7\u79FB\u9664\u524D\u540E\u76F8\u540C\u7684\u91CD\u53E0\u89C4\u5219\u540E\u91CD\u65B0\u67E5\u627E\u548C\u9009\u62E9\u3002");
        }
        const expected = this.rows.filter((r) => this.scanRules[r.rule].find !== this.scanRules[r.rule].replace);
        if (expected.some((r) => !nextIds.has(r.id))) {
          this.invalidate();
          throw Error("\u5339\u914D\u5728\u67E5\u627E\u540E\u53D1\u751F\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u67E5\u627E\u3002");
        }
        const oldRows = new Map(this.rows.map((r) => [r.id, r]));
        if (next.rows.some((r) => {
          const old = oldRows.get(r.id);
          return old.fileId !== r.fileId || old.field !== r.field || old.start !== r.start || old.context.text !== r.context.text || old.context.leading !== r.context.leading || old.context.trailing !== r.context.trailing;
        })) {
          this.invalidate();
          throw Error("\u5339\u914D\u5185\u5BB9\u5728\u67E5\u627E\u540E\u53D1\u751F\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u67E5\u627E\uFF1B\u672A\u5199\u5165\u8D44\u6599\u3002");
        }
        this.snapshot = next.snapshot;
        this.rows = next.rows;
        this.jobId = next.id;
        this.excluded = new Set([...this.excluded].filter((id) => nextIds.has(id)));
        this.groupResults();
        const chosen = this.rows.filter((r) => !this.excluded.has(r.id));
        if (!chosen.length) throw Error("\u6240\u9009\u5339\u914D\u6CA1\u6709\u5B9E\u9645\u53D8\u5316\u3002");
        this.previewed = true;
        this.previewRevision = this.revision;
        const deletion = chosen.every((r) => this.scanRules[r.rule].replace === "");
        const resourceCount = this.groups.filter((g) => g.rows.some((r) => !this.excluded.has(r.id))).length;
        this.confirmText.textContent = deletion ? `\u5373\u5C06\u5220\u9664 ${chosen.length} \u5904\u5339\u914D\u6587\u672C\uFF0C\u6D89\u53CA ${resourceCount} \u4E2A\u8D44\u6E90\u3002` : `\u5373\u5C06\u66FF\u6362 ${chosen.length} \u5904\u5339\u914D\u6587\u672C\uFF0C\u6D89\u53CA ${resourceCount} \u4E2A\u8D44\u6E90\u3002`;
        this.confirmText.textContent += ` \u5DF2\u6392\u9664 ${this.rows.length - chosen.length} \u5904\u3002\u786E\u8BA4\u540E\u5148\u5907\u4EFD\u5E76\u6821\u9A8C\uFF0C\u7ED3\u675F\u540E\u91CD\u65B0\u8F7D\u5165\u9152\u9986\u4EE5\u5237\u65B0\u539F\u751F\u7F13\u5B58\u3002`;
        this.applyButton.textContent = deletion ? "\u786E\u8BA4\u5220\u9664\u5339\u914D\u6587\u672C" : "\u786E\u8BA4\u66FF\u6362";
        this.confirm.hidden = false;
        this.message(this.summary());
        this.renderList();
      } finally {
        this.lock(false);
      }
    }
    async apply() {
      if (!this.previewed || this.previewRevision !== this.revision || this.confirm.hidden) throw Error("\u5FC5\u987B\u5148\u9884\u89C8\u5F53\u524D\u9009\u62E9\uFF0C\u518D\u786E\u8BA4\u6267\u884C\u3002");
      if (this.context().isGenerating || this.context().streamingProcessor) throw Error("\u8BF7\u5148\u7B49\u5F85\u56DE\u590D\u751F\u6210\u7ED3\u675F\u3002");
      this.writing = true;
      this.lock(true);
      try {
        const result = await this.api("apply", { id: this.jobId, excludedMatches: [...this.excluded], excludedFiles: [] });
        await this.afterWrite(`\u6210\u529F ${result.matches} \u5904\uFF0C${result.files} \u4EFD\u6570\u636E\uFF1B\u5931\u8D25 0\u3002\u5907\u4EFD\u7F16\u53F7\uFF1A${result.id}\u3002`);
      } catch (error) {
        const count = this.groups.filter((g) => g.rows.some((r) => !this.excluded.has(r.id))).length;
        await this.afterWrite(`\u5DF2\u786E\u8BA4\u6210\u529F 0 \u4E2A\u8D44\u6E90\uFF0C\u5931\u8D25\u6216\u4E2D\u6B62 ${count} \u4E2A\u8D44\u6E90\uFF1A${error.message}\u3002\u6062\u590D\u72B6\u6001\u53CA\u9700\u4EBA\u5DE5\u68C0\u67E5\u9879\u89C1\u5907\u4EFD\u9010\u9879\u8BB0\u5F55\u3002`);
      } finally {
        this.writing = false;
      }
    }
    async afterWrite(message) {
      this.previewed = false;
      this.confirm.hidden = true;
      this.snapshot = null;
      this.h.saveResume(message);
      this.message(message + " \u6B63\u5728\u5237\u65B0\u9152\u9986\u4E0E\u6574\u7406\u4FA0\u8D44\u6E90\u3002");
      try {
        await this.persist();
      } finally {
        this.h.reload();
      }
    }
    renderList() {
      if (!this.active || this.disposed) return;
      this.selectionTools.hidden = !this.snapshot || !!this.backupView;
      if (this.backupView) {
        this.h.list.replaceChildren(this.backupView);
        this.h.status.textContent = this.backupNotice || "\u5907\u4EFD\u4E0E\u6062\u590D";
        return;
      }
      const list = this.h.list, scroll = list.scrollTop;
      const open = new Set([...list.querySelectorAll("[data-content-key][open]")].map((d) => d.dataset.contentKey));
      const closedSections = new Set([...list.querySelectorAll("[data-content-section]:not([open])")].map((d) => d.dataset.contentSection));
      list.replaceChildren();
      for (const section of this.resultSections()) {
        const sectionNode = this.node("details");
        sectionNode.dataset.contentSection = section.key;
        sectionNode.open = !closedSections.has(section.key);
        const sectionSummary = this.disclosureSummary();
        const sectionCheck = this.node("input");
        sectionCheck.type = "checkbox";
        const sectionSelected = section.rows.filter((r) => !this.excluded.has(r.id)).length;
        sectionCheck.checked = sectionSelected === section.rows.length;
        sectionCheck.indeterminate = sectionSelected > 0 && sectionSelected < section.rows.length;
        sectionCheck.setAttribute("aria-label", `\u9009\u62E9${section.title}\u5168\u90E8\u5339\u914D`);
        sectionCheck.addEventListener("click", (e) => e.stopPropagation(), { signal: this.signal });
        sectionCheck.addEventListener("change", () => this.selectRows(section.rows, sectionCheck.checked), { signal: this.signal });
        const sectionLabel = this.node("span", "inline-flex alignItemsCenter");
        sectionLabel.append(sectionCheck, this.node("strong", "", ` ${section.title} \xB7 ${section.groups.length} \u4E2A\u8D44\u6E90 \xB7 \u5DF2\u9009 ${sectionSelected}/${section.rows.length} \u5904`));
        sectionSummary.append(sectionLabel);
        const sectionTools = this.node("div", "tle-content-inline-actions");
        sectionTools.append(this.button("\u5168\u9009\u672C\u7EC4", () => this.selectRows(section.rows, true)), this.button("\u53D6\u6D88\u672C\u7EC4", () => this.selectRows(section.rows, false)));
        sectionNode.append(sectionSummary, sectionTools);
        list.append(sectionNode);
        for (const group of section.groups) {
          const contentKey = JSON.stringify([section.key, group.contentKey]);
          const details = this.node("details");
          details.dataset.contentKey = contentKey;
          details.open = this.previewed || open.has(contentKey);
          const chosen = group.rows.filter((r) => !this.excluded.has(r.id));
          const summary = this.h.resourceRow(group, {
            checked: chosen.length === group.rows.length,
            indeterminate: chosen.length > 0 && chosen.length < group.rows.length,
            detail: `${group.rows.length} \u5904\u5339\u914D \xB7 ${[...new Set(group.rows.map((r) => r.field))].join("\u3001")}`,
            onSelect: (checked) => {
              group.rows.forEach((r) => checked ? this.excluded.delete(r.id) : this.excluded.add(r.id));
              this.selectionChanged();
            }
          });
          details.append(summary);
          const matches = this.node("div", "tle-content-matches");
          details.append(matches);
          let shown = 0;
          const append = () => {
            matches.querySelector("[data-more]")?.remove();
            for (const row of group.rows.slice(shown, shown + 100)) {
              const item = this.node("div", "tle-content-match");
              const label = this.node("label", "checkbox_label");
              const check = this.node("input", "tle-quick-item-check");
              check.type = "checkbox";
              check.checked = !this.excluded.has(row.id);
              check.addEventListener("change", () => {
                check.checked ? this.excluded.delete(row.id) : this.excluded.add(row.id);
                this.selectionChanged();
              }, { signal: this.signal });
              label.append(check, this.node("span", "", `${row.label} \xB7 ${row.field} \xB7 \u4F4D\u7F6E ${row.start + 1} \xB7 \u89C4\u5219 ${row.rule + 1}`));
              item.append(label);
              const p = previewSegments(row.context, row.id, this.scanRules, this.excluded);
              item.append(this.node("div", "tle-content-text", "\u539F\u6587\uFF1A" + p.prefix + p.before + p.suffix));
              if (this.previewed) item.append(this.node("div", "tle-content-text", "\u6539\u540E\uFF1A" + p.afterPrefix + p.after + p.afterSuffix));
              matches.append(item);
            }
            shown += 100;
            if (shown < group.rows.length) {
              const more = this.button("\u52A0\u8F7D\u540E\u7EED\u5339\u914D", append);
              more.dataset.more = "";
              matches.append(more);
            }
          };
          details.addEventListener("toggle", () => {
            if (details.open && !shown) append();
          }, { signal: this.signal });
          if (details.open) append();
          sectionNode.append(details);
        }
      }
      if (!this.groups.length) list.append(this.node("p", "tle-quick-empty", this.snapshot ? "\u6CA1\u6709\u547D\u4E2D\u3002" : "\u8F93\u5165\u67E5\u627E\u5185\u5BB9\u540E\u70B9\u51FB\u300C\u7ACB\u5373\u67E5\u627E\u300D\u3002"));
      if (this.snapshot?.skipped?.length) {
        const skipped = this.node("details");
        skipped.append(this.disclosureSummary(`\u8DF3\u8FC7 ${this.snapshot.skipped.length} \u9879\uFF08\u67E5\u770B\u539F\u56E0\uFF09`));
        for (const s of this.snapshot.skipped) skipped.append(this.node("p", "", `${s.path}\uFF1A${s.error}`));
        list.append(skipped);
      }
      for (const warning of this.snapshot?.warnings || []) list.append(this.node("small", "", warning));
      list.scrollTop = scroll;
      this.message(this.messageText || "\u8BF7\u67E5\u627E\u5185\u5BB9\u3002");
    }
    dispose() {
      if (this.disposed) return false;
      const client = this.client;
      const clientPromise = this.clientPromise;
      const jobId = this.jobId;
      this.disposed = true;
      this.cancelled = true;
      this.revision++;
      if (jobId && client?.call) void client.call("cancel", { id: jobId }).catch(() => {
      });
      if (client?.destroy) {
        try {
          client.destroy();
        } catch {
        }
      }
      if (clientPromise) void clientPromise.then((value) => value?.destroy?.()).catch(() => {
      });
      try {
        this.controller.abort();
      } catch {
      }
      try {
        this.h.signal.removeEventListener("abort", this.hostAbortListener);
      } catch {
      }
      try {
        this.store.close?.();
      } catch {
      }
      try {
        this.h.lock(false);
      } catch {
      }
      try {
        this.searchRow.remove();
        this.controls.remove();
        this.backupFooter.remove();
        this.confirm.remove();
        this.selectionTools.remove();
      } catch {
      }
      try {
        this.h.list.replaceChildren();
      } catch {
      }
      try {
        this.h.search.value = this.previousSearch.value;
        if (this.previousSearch.placeholder == null) this.h.search.removeAttribute("placeholder");
        else this.h.search.setAttribute("placeholder", this.previousSearch.placeholder);
        if (this.previousSearch.ariaLabel == null) this.h.search.removeAttribute("aria-label");
        else this.h.search.setAttribute("aria-label", this.previousSearch.ariaLabel);
        if (!this.searchWrapHadFlex1) this.h.searchWrap.classList.remove("flex1");
        this.h.status.textContent = this.previousStatus;
      } catch {
      }
      return true;
    }
    async backups(notice = "") {
      await this.inventory();
      this.previewed = false;
      this.confirm.hidden = true;
      const backups = await this.api("backups"), area = this.node("div", "tle-content-backups");
      this.backupView = area;
      this.backupNotice = notice;
      const toolbar = this.node("div", "tle-content-inline-actions");
      area.append(toolbar);
      toolbar.append(this.button("\u8FD4\u56DE\u5185\u5BB9\u7ED3\u679C", () => {
        this.backupView = null;
        this.renderList();
      }));
      const input = this.node("input");
      input.type = "file";
      input.accept = ".zip,application/zip";
      input.hidden = true;
      input.addEventListener("change", () => void this.run(async () => {
        const file = input.files?.[0];
        if (!file) return;
        this.lock(true);
        try {
          const result = await this.client.importBackup(file);
          await this.backups(`\u5907\u4EFD ${result.id} \u5DF2\u6821\u9A8C\u5E76\u5BFC\u5165\uFF0C\u672A\u6062\u590D\u8D44\u6599\u3002`);
        } finally {
          input.value = "";
          this.lock(false);
        }
      }), { signal: this.signal });
      const extended = this.client.host === "tt" || this.inventoryData.capabilities?.selectedRestore === true;
      if (this.client.host === "tt" || this.inventoryData.capabilities?.zipImport === true) toolbar.append(input, this.button("\u5BFC\u5165\u5907\u4EFD ZIP", () => input.click()));
      else area.append(this.node("small", "", "\u539F\u7248\u670D\u52A1\u7AEF\u652F\u6301\u67E5\u627E\u3001\u66FF\u6362\u3001\u5907\u4EFD\u5BFC\u51FA\u4E0E\u6574\u4EFD\u6062\u590D\uFF1BZIP \u5BFC\u5165\u53CA\u6309\u6587\u4EF6\u6062\u590D\u9700\u914D\u5957\u63D2\u4EF6\u3002"));
      const states = { complete: "\u5DF2\u5B8C\u6210", restored: "\u5DF2\u6062\u590D", aborted: "\u6267\u884C\u4E2D\u6B62", "partially-restored": "\u90E8\u5206\u6062\u590D", conflict: "\u51B2\u7A81", committed: "\u5DF2\u4FEE\u6539", unchanged: "\u672A\u6539\u53D8", pending: "\u5F85\u63D0\u4EA4", "needs-attention": "\u9700\u68C0\u67E5", foreign: "\u5176\u4ED6\u8D44\u6599\u96C6\uFF0C\u4EC5\u4E0B\u8F7D", unreadable: "\u6E05\u5355\u65E0\u6CD5\u8BFB\u53D6" };
      for (const backup of backups) {
        const details = this.node("details");
        details.append(this.disclosureSummary(`${backup.created || backup.id} \xB7 ${states[backup.status] || backup.status}`));
        const chosen = new Set((backup.files || []).map((f) => f.path));
        const confirmation = this.node("div");
        confirmation.hidden = true;
        for (const f of backup.files || []) {
          const label = this.node("label", "checkbox_label"), check = this.node("input");
          check.type = "checkbox";
          check.checked = true;
          check.disabled = !extended;
          check.addEventListener("change", () => {
            check.checked ? chosen.add(f.path) : chosen.delete(f.path);
            confirmation.hidden = true;
          }, { signal: this.signal });
          label.append(check, this.node("span", "", `${f.path} \xB7 ${states[f.state] || f.state}${f.error ? " \xB7 " + f.error : ""}`));
          details.append(label);
        }
        if (backup.error) details.append(this.node("p", "", backup.error));
        const actions = this.node("div", "tle-content-inline-actions");
        details.append(actions);
        if (backup.status !== "unreadable") actions.append(this.button("\u5BFC\u51FA\u5B8C\u6574 ZIP", async () => {
          const blob = await this.client.download(backup.id);
          await this.h.download(blob, `global-batch-replace-backup-${backup.id}.zip`, this.client.host);
          this.message("\u5907\u4EFD ZIP \u5DF2\u5BFC\u51FA\u3002");
        }));
        if (!["unreadable", "foreign"].includes(backup.status)) {
          const restore = async (preserveConflicts) => {
            if (!chosen.size) throw Error("\u8BF7\u9009\u62E9\u8981\u6062\u590D\u7684\u8D44\u6E90\u3002");
            if (this.context().isGenerating || this.context().streamingProcessor) throw Error("\u8BF7\u7B49\u5F85\u56DE\u590D\u751F\u6210\u7ED3\u675F\u3002");
            this.writing = true;
            this.lock(true);
            try {
              const result = await this.api("restore", { id: backup.id, ...extended ? { paths: [...chosen] } : {}, preserveConflicts });
              if (result.needsConfirmation) {
                confirmation.replaceChildren(this.node("p", "", `\u4EE5\u4E0B\u9879\u76EE\u5B58\u5728\u51B2\u7A81\uFF1A${result.conflicts.join("\u3001")}\u3002\u5C1A\u672A\u6062\u590D\u3002`), this.button("\u4FDD\u7559\u51B2\u7A81\uFF0C\u4EC5\u6062\u590D\u5176\u4F59\u6240\u9009\u8D44\u6E90", () => restore(true)));
                confirmation.lastElementChild.classList.add("tle-content-long-action");
              } else await this.afterWrite(`\u5DF2\u6062\u590D ${result.restored} \u4EFD\u6570\u636E\uFF0C\u4FDD\u7559 ${result.conflicts.length} \u4E2A\u51B2\u7A81\u3002`);
            } catch (e) {
              await this.afterWrite("\u6062\u590D\u672A\u5B8C\u6210\uFF1A" + e.message);
            } finally {
              this.writing = false;
              if (this.snapshot || !this.h.reloading()) this.lock(false);
            }
          };
          actions.append(this.button(extended ? "\u6062\u590D\u6240\u9009\u8D44\u6E90\u2026" : "\u6062\u590D\u6574\u4EFD\u5907\u4EFD\u2026", () => {
            if (!chosen.size) throw Error("\u8BF7\u9009\u62E9\u8981\u6062\u590D\u7684\u8D44\u6E90\u3002");
            confirmation.replaceChildren(this.node("p", "", `\u786E\u8BA4\u68C0\u67E5\u5E76\u6062\u590D\u6240\u9009 ${chosen.size} \u4EFD\u6570\u636E\uFF1F`), this.button("\u786E\u8BA4\u68C0\u67E5\u5E76\u6062\u590D", () => restore(false)));
            confirmation.hidden = false;
          }));
          details.append(confirmation);
        }
        area.append(details);
      }
      if (!backups.length) area.append(this.node("p", "", "\u5C1A\u65E0\u5185\u5BB9\u5904\u7406\u5907\u4EFD\u3002"));
      this.renderList();
    }
  };

  // runtime/features/organizer/content/page.js
  var STYLE_ID = "tle-v3-organizer-content-style";
  var STYLE = `
#tle-v3-organizer-content-page {
  display: grid;
  grid-template-columns: minmax(320px, 376px) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  align-items: stretch;
  gap: 10px;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
#tle-v3-organizer-content-page[hidden] { display: none !important; }
#tle-v3-organizer-content-page :is(input, select, textarea) {
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
/* Only arrange native controls. The Tavern theme owns each control's appearance. */
#tle-v3-organizer-content-page .menu_button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex: 0 0 auto;
  width: auto;
  max-width: 100%;
  white-space: nowrap;
  margin: 0;
}
#tle-v3-organizer-content-page .text_pole {
  margin: 0;
  min-width: 0;
}
#tle-v3-organizer-content-page :is(.tle-content-field, .tle-content-path-field, .tle-content-field-label, .tle-content-rule-help) {
  text-align: start;
  align-items: stretch;
  justify-content: flex-start;
}
#tle-v3-organizer-content-page textarea {
  width: 100%;
  resize: vertical;
}
#tle-v3-organizer-content-page .tle-content-sidebar {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding-right: 10px;
  border-right: 1px solid var(--SmartThemeBorderColor);
}
#tle-v3-organizer-content-page .tle-content-sidebar-scroll {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 0 5px 4px 0;
  overscroll-behavior: contain;
}
#tle-v3-organizer-content-page .tle-content-section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
/* These cards have no native Tavern equivalent; only their shell is defined here. */
#tle-v3-organizer-content-page :is(.tle-content-search-row, .tle-content-rule-details, .tle-content-path-details) {
  border: 1px solid var(--SmartThemeBorderColor);
  border-radius: 12px;
  padding: 10px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-search-row {
  padding: 12px;
}
#tle-v3-organizer-content-page .tle-content-section-heading > strong {
  display: flex;
  align-items: center;
  gap: 5px;
}
#tle-v3-organizer-content-page .tle-content-section-heading > small {
  white-space: nowrap;
}
#tle-v3-organizer-content-page .tle-content-scope-card > small {
  display: block;
  margin-top: 7px;
  opacity: .72;
  white-space: normal;
}
#tle-v3-organizer-content-page .tle-content-results-header {
  padding-bottom: 10px;
  border-bottom: 1px solid var(--SmartThemeBorderColor);
}
#tle-v3-organizer-content-page .tle-content-search-row {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-find-row {
  display: flex;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-replace-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-primary-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
#tle-v3-organizer-content-page .tle-content-primary-actions > .menu_button {
  width: 100%;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-swap {
  align-self: stretch;
  min-width: 28px;
}
#tle-v3-organizer-content-page .tle-content-field {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-field-label {
  font-size: .82em;
  line-height: 1.3;
  opacity: .72;
}
#tle-v3-organizer-content-page .tle-content-field > input {
  width: 100%;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-controls {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-action-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-scope-control {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: stretch;
  gap: 4px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-scope-control > .menu_button {
  width: 100%;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-scope-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page summary {
  display: flex;
  align-items: center;
  gap: 7px;
  list-style: none;
  cursor: pointer;
  min-width: 0;
}
#tle-v3-organizer-content-page summary::marker { content: ""; }
#tle-v3-organizer-content-page summary::-webkit-details-marker { display: none; }
#tle-v3-organizer-content-page summary > .tle-content-chevron {
  display: flex;
  flex: 0 0 auto;
  font-size: clamp(12px, 0.8em, 14px);
}
#tle-v3-organizer-content-page details[open] > summary > .tle-content-chevron { transform: rotate(90deg); }
#tle-v3-organizer-content-page .tle-content-disclosure-label { flex: 1 1 auto; min-width: 0; }
#tle-v3-organizer-content-page summary > small { flex: 0 0 auto; opacity: .72; }
#tle-v3-organizer-content-page .tle-content-path-details > .tle-content-rule-body { margin-top: 8px; }
#tle-v3-organizer-content-page .tle-content-rule-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 9px;
  margin-top: 10px;
}
#tle-v3-organizer-content-page .tle-content-rule-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: stretch;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-rule-create {
  grid-template-columns: minmax(0, 1fr) auto;
}
#tle-v3-organizer-content-page .tle-content-rule-toolbar > .text_pole {
  width: 100%;
}
#tle-v3-organizer-content-page .tle-content-rule-list:empty { display: none; }
#tle-v3-organizer-content-page .tle-content-rule-body .tle-content-section-heading {
  padding-top: 8px;
  align-items: center;
  border-top: 1px solid var(--SmartThemeBorderColor);
}
#tle-v3-organizer-content-page .tle-content-rule-help {
  display: block;
  white-space: normal;
  overflow-wrap: anywhere;
}
#tle-v3-organizer-content-page .tle-content-rule-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-rule {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-rule > input { width: 100%; }
#tle-v3-organizer-content-page .tle-content-rule-help,
#tle-v3-organizer-content-page .tle-content-path-field,
#tle-v3-organizer-content-page .tle-content-capabilities {
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-rule-help,
#tle-v3-organizer-content-page .tle-content-capabilities {
  font-size: .78em;
  line-height: 1.45;
  opacity: .72;
}
#tle-v3-organizer-content-page .tle-content-path-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
#tle-v3-organizer-content-page .tle-content-path-field textarea { min-height: 52px; }
#tle-v3-organizer-content-page .tle-content-selection-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-backup-footer {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  padding-top: 9px;
  border-top: 1px solid var(--SmartThemeBorderColor);
}
#tle-v3-organizer-content-page .tle-content-backup-copy {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-backup-title {
  font-size: .84em;
  font-weight: 650;
}
#tle-v3-organizer-content-page .tle-content-backup-subtext {
  font-size: .76em;
  line-height: 1.35;
  opacity: .68;
}
#tle-v3-organizer-content-page .tle-content-backup-button {
  flex: 0 0 auto;
  max-width: 100%;
  white-space: nowrap;
}
#tle-v3-organizer-content-page .tle-content-results-panel {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding-left: 10px;
}
#tle-v3-organizer-content-page .tle-content-results-header {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-results-title {
  flex: 0 0 auto;
  font-weight: 650;
}
#tle-v3-organizer-content-page .tle-organizer-content-status {
  flex: 1 1 180px;
  min-width: 0;
  font-size: .82em;
  opacity: .78;
  overflow-wrap: anywhere;
}
#tle-v3-organizer-content-page .tle-content-confirm {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-confirm > p {
  flex: 1 1 220px;
  min-width: 0;
  margin: 0;
}
#tle-v3-organizer-content-page .tle-content-confirm > .flex-container {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
#tle-v3-organizer-content-page .tle-content-results {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding: 0;
  overscroll-behavior: contain;
}
#tle-v3-organizer-content-page .tle-content-results > details {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 6px 0;
  border-bottom: 1px solid var(--SmartThemeBorderColor);
}
#tle-v3-organizer-content-page .tle-content-results :is(summary, .checkbox_label, small, p) {
  white-space: normal;
  overflow-wrap: anywhere;
}
#tle-v3-organizer-content-page .tle-content-results .checkbox_label {
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  text-align: start;
  gap: 6px;
}
#tle-v3-organizer-content-page .tle-content-results .tle-v3-resource-copy {
  margin-inline-start: 6px;
}
#tle-v3-organizer-content-page .tle-v3-resource-detail {
  margin-inline-start: 8px;
  font-size: .86em;
  opacity: .75;
}
#tle-v3-organizer-content-page .tle-content-inline-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-block: 7px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-backups details {
  border-top: 1px solid var(--SmartThemeBorderColor);
  padding-block: 8px;
}
#tle-v3-organizer-content-page .tle-content-results .tle-content-long-action {
  white-space: normal;
  overflow-wrap: anywhere;
}
#tle-v3-organizer-content-page .tle-content-results > details { flex: 0 0 auto; }
#tle-v3-organizer-content-page .tle-content-results .tle-v3-resource-row {
  margin: 5px 0;
}
#tle-v3-organizer-content-page .tle-content-matches {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-match {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 7px;
  border-inline-start: 2px solid var(--SmartThemeBorderColor);
}
#tle-v3-organizer-content-page .tle-content-match label {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: .82em;
}
#tle-v3-organizer-content-page .tle-content-text {
  overflow-wrap: anywhere;
  font-size: .92em;
  line-height: 1.5;
  white-space: pre-wrap;
}
#tle-v3-organizer-content-page [hidden] { display: none !important; }
@media (max-width: 1023px) {
  #tle-v3-organizer-content-page {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, min(48dvh, 55%)) minmax(0, 1fr);
    gap: 8px;
  }
  #tle-v3-organizer-content-page .tle-content-sidebar {
    padding-right: 0;
    padding-bottom: 8px;
    border-right: 0;
    border-bottom: 1px solid var(--SmartThemeBorderColor);
  }
  #tle-v3-organizer-content-page .tle-content-sidebar-scroll { padding-right: 4px; }
  #tle-v3-organizer-content-page .tle-content-results-panel {
    padding-left: 0;
    overflow-y: auto;
  }
  #tle-v3-organizer-content-page .tle-content-results {
    flex: 0 0 auto;
    overflow: visible;
  }
  #tle-v3-organizer-content-page .tle-content-results-header {
    gap: 5px;
  }
}
`;
  function createNode(doc, tag, className = "", text2 = "") {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text2 !== "") node.textContent = String(text2);
    return node;
  }
  function createOrganizerContentPage(options = {}) {
    const { host, signal, scopeState, onBusy = () => {
    } } = options;
    const doc = host?.hostDocument;
    if (!doc?.createElement || !host || signal?.aborted || typeof host.getOrganizerContentContext !== "function" || typeof host.getOrganizerContentRuntime !== "function" || typeof host.getOrganizerContentConfigStore !== "function") {
      throw new Error("Organizer \u5185\u5BB9\u9875\u7F3A\u5C11\u5DF2\u9A8C\u8BC1\u7684 Core Host Service\u3002");
    }
    if (doc.getElementById(STYLE_ID)) throw new Error("\u68C0\u6D4B\u5230\u91CD\u590D\u7684 Organizer \u5185\u5BB9\u9875\u6837\u5F0F\u3002");
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    (doc.head || doc.documentElement).appendChild(style);
    const element = createNode(doc, "section");
    element.id = "tle-v3-organizer-content-page";
    element.classList.add("tle-organizer-findreplace-page");
    element.hidden = true;
    const sidebar = createNode(doc, "aside", "tle-content-sidebar");
    sidebar.setAttribute("aria-label", "\u67E5\u627E\u66FF\u6362\u63A7\u5236\u533A");
    const sidebarScroll = createNode(doc, "div", "tle-content-sidebar-scroll");
    const searchWrap = createNode(doc, "label", "tle-content-field flex1");
    const search = createNode(doc, "input", "text_pole flex1");
    search.type = "search";
    search.size = 1;
    search.placeholder = "\u67E5\u627E\u5185\u5BB9\uFF08\u666E\u901A\u6587\u672C\uFF09\u2026";
    search.setAttribute("aria-label", "\u67E5\u627E\u5185\u5BB9");
    searchWrap.append(search);
    const resultsPanel = createNode(doc, "main", "tle-content-results-panel");
    resultsPanel.setAttribute("aria-label", "\u67E5\u627E\u66FF\u6362\u7ED3\u679C\u5DE5\u4F5C\u53F0");
    const resultsHeader = createNode(doc, "div", "tle-content-results-header");
    const resultsTitle = createNode(doc, "strong", "tle-content-results-title", "\u68C0\u7D22\u7ED3\u679C\u5DE5\u4F5C\u53F0");
    const status = createNode(doc, "div", "tle-organizer-content-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    resultsHeader.append(resultsTitle, status);
    const list = createNode(doc, "div", "tle-content-results");
    resultsPanel.append(resultsHeader, list);
    element.append(sidebar, resultsPanel);
    let controller = null;
    let inventory = null;
    let reloading = false;
    let activated = false;
    const pageHost = {
      window: host.hostWindow,
      signal,
      search,
      searchWrap,
      list,
      status,
      store: host.getOrganizerContentConfigStore(),
      context: () => host.getOrganizerContentContext(),
      createClient: (moduleSignal) => createBatchClient(
        { context: () => host.getOrganizerContentContext() },
        host.getOrganizerContentRuntime(),
        moduleSignal
      ),
      scopeState: () => scopeState(inventory),
      setInventory(value) {
        inventory = value;
      },
      render: () => controller?.renderList(),
      lock(value) {
        element.dataset.busy = String(Boolean(value));
        onBusy(Boolean(value));
      },
      node: (tag, className = "", text2 = "") => createNode(doc, tag, className, text2),
      button(text2, action) {
        const button = createNode(doc, "button", "menu_button menu_button_icon", text2);
        button.type = "button";
        button.addEventListener("click", action, { signal });
        return button;
      },
      resourceRow(entry, selection) {
        const row = createNode(doc, "summary", "tle-v3-resource-row flex-container alignItemsCenter");
        const checkbox = createNode(doc, "input", "tle-v3-resource-check");
        checkbox.type = "checkbox";
        checkbox.checked = selection.checked;
        checkbox.indeterminate = selection.indeterminate;
        checkbox.setAttribute("aria-label", "\u9009\u62E9 " + entry.label + " \u7684\u5168\u90E8\u5339\u914D");
        checkbox.addEventListener("click", (event) => event.stopPropagation(), { signal });
        checkbox.addEventListener("change", () => selection.onSelect(checkbox.checked), { signal });
        const copy2 = createNode(doc, "span", "tle-v3-resource-copy");
        copy2.append(
          createNode(doc, "span", "tle-v3-resource-name", entry.label || "\u672A\u547D\u540D\u8D44\u6E90"),
          createNode(doc, "span", "tle-v3-resource-detail", selection.detail || "")
        );
        const chevron = createNode(doc, "i", "fa-solid fa-chevron-right tle-content-chevron");
        chevron.setAttribute("aria-hidden", "true");
        row.append(chevron, checkbox, copy2);
        return row;
      },
      saveResume(message) {
        try {
          const value = JSON.stringify({ at: host.hostWindow.Date.now(), message: String(message || "") });
          host.setLegacySessionStorageItem("tle.organizer.content.resume.v1", value);
        } catch {
        }
      },
      reloading: () => reloading,
      reload() {
        reloading = true;
        host.reloadAfterContentWrite(1800);
      },
      async download(blob, name, kind) {
        if (kind === "tt") {
          const native = await host.importOrganizerContentHostModule("/scripts/utils.js");
          const result = await native.download(blob, name, "application/zip", { throwOnFailure: true });
          if (!result?.delivered) throw Error("\u5907\u4EFD\u4FDD\u5B58\u672A\u5B8C\u6210\u3002");
          return true;
        }
        const url = host.hostWindow.URL?.createObjectURL?.(blob);
        if (!url) throw Error("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u5907\u4EFD\u4E0B\u8F7D\u3002");
        const anchor = createNode(doc, "a");
        anchor.href = url;
        anchor.download = name;
        doc.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        host.hostWindow.setTimeout(() => host.hostWindow.URL?.revokeObjectURL?.(url), 1e3);
        return true;
      }
    };
    controller = new OrganizerContent(pageHost);
    sidebarScroll.append(controller.searchRow, controller.controls);
    sidebar.append(sidebarScroll, controller.backupFooter);
    resultsHeader.append(controller.selectionTools);
    resultsPanel.insertBefore(controller.confirm, list);
    async function activate() {
      if (activated || signal.aborted) return false;
      try {
        await controller.activate();
        if (!controller.loaded) return false;
        activated = true;
        const raw = host.getLegacySessionStorageItem("tle.organizer.content.resume.v1");
        if (raw) {
          try {
            const resume = JSON.parse(raw);
            if (Number.isFinite(resume.at) && host.hostWindow.Date.now() - resume.at < 10 * 60 * 1e3 && resume.message) {
              controller.message(resume.message);
            }
          } catch {
          }
          host.removeLegacySessionStorageItem("tle.organizer.content.resume.v1");
        }
        return true;
      } catch (error) {
        controller.message(error?.message || String(error));
        return false;
      }
    }
    return Object.freeze({
      element,
      activate,
      contextChanged: () => controller.contextChanged(),
      render: () => controller.renderList(),
      dispose() {
        controller.dispose();
        style.remove();
        element.remove();
        return true;
      }
    });
  }

  // runtime/features/organizer/content/workspace-scope.js
  function fileStem(value) {
    return String(value || "").replace(/\.jsonl$/i, "");
  }
  function ownerMatches(resource, entry) {
    const owner = String(resource.characterId ?? resource.owner ?? "");
    const avatar = String(entry.avatar || "");
    const avatarStem = avatar.replace(/\.[^.]+$/, "");
    const characterName = String(entry.characterName || "");
    return Boolean(owner && [characterName, avatar, avatarStem].filter(Boolean).includes(owner));
  }
  function resolveOrganizerContentScopeState({
    category,
    resources = [],
    visibleResources = resources,
    selected = /* @__PURE__ */ new Set(),
    inventory = null
  } = {}) {
    const module = category === "chats" ? "chat" : category === "themes" ? "theme" : category === "backgrounds" ? "backgrounds" : "";
    if (category !== "chats") return { module, entries: [], filtered: [], selected: /* @__PURE__ */ new Set() };
    const catalog = (inventory?.resources || []).filter((resource) => resource.adapter === "chat" && !resource.group);
    const resolveEntry = (item) => {
      const fileName = fileStem(item.fileName || (item.chatName ? item.chatName + ".jsonl" : ""));
      if (!fileName) return null;
      if (!inventory) return { ...item, key: item.key, uiKey: item.key };
      const matches = catalog.filter((resource2) => {
        const candidateFile = fileStem(resource2.fileName || resource2.relative?.split("/").at(-1) || "");
        return candidateFile === fileName && ownerMatches(resource2, item);
      });
      if (matches.length !== 1) return null;
      const resource = matches[0];
      return {
        ...item,
        key: resource.id,
        uiKey: item.key,
        resourceId: resource.id,
        label: String(item.characterName || item.avatar || "\u89D2\u8272") + " \xB7 " + fileName
      };
    };
    const entries = resources.map(resolveEntry).filter(Boolean);
    const filtered = visibleResources.map(resolveEntry).filter(Boolean);
    const selectedIds = new Set(entries.filter((item) => selected.has(item.uiKey)).map((item) => item.key));
    return { module, entries, filtered, selected: selectedIds };
  }

  // runtime/features/organizer/group-tools.js
  var BRACKET_PREFIXES = [
    /^\[([^\]]{1,32})\]\s*/u,
    /^【([^】]{1,32})】\s*/u,
    /^（([^）]{1,32})）\s*/u,
    /^\(([^)]{1,32})\)\s*/u,
    /^《([^》]{1,32})》\s*/u,
    /^「([^」]{1,32})」\s*/u,
    /^『([^』]{1,32})』\s*/u
  ];
  function inferResourceGroupPrefix(label) {
    const text2 = String(label || "").trim();
    if (!text2) return "";
    for (const pattern of BRACKET_PREFIXES) {
      const prefix2 = text2.match(pattern)?.[1]?.trim();
      if (prefix2) return prefix2;
    }
    const match = text2.match(/^(.{2,28}?)(?=[\s\-‐‑‒–—_＿|｜:：/／·•])/u);
    const prefix = match?.[1]?.trim() || "";
    if (Array.from(prefix).length < 2 || /^\d+$/u.test(prefix)) return "";
    return prefix;
  }
  function createStableResourceGroupId(name, groups = []) {
    const normalized2 = String(name || "").trim().toLocaleLowerCase();
    let hash = 2166136261;
    for (const character of normalized2) {
      hash ^= character.codePointAt(0);
      hash = Math.imul(hash, 16777619);
    }
    const base = "auto-" + (hash >>> 0).toString(36);
    const existing = new Set((Array.isArray(groups) ? groups : []).map((group) => String(group?.id || "")));
    let candidate = base;
    let suffix = 2;
    while (existing.has(candidate)) candidate = base + "-" + suffix++;
    return candidate;
  }
  function autoGroupResources(options = {}) {
    const groups = Array.isArray(options.groups) ? options.groups.map((group) => ({ ...group })) : [];
    const assignments = Object.assign(
      /* @__PURE__ */ Object.create(null),
      options.assignments && typeof options.assignments === "object" ? options.assignments : {}
    );
    const entries = Array.isArray(options.entries) ? options.entries : [];
    const createId = typeof options.createId === "function" ? options.createId : () => "";
    let keywordMoved = 0;
    let created = 0;
    let moved = 0;
    let preserved = 0;
    let skipped = 0;
    for (const group of groups) {
      const keyword = String(group.keyword || "").trim().toLocaleLowerCase();
      if (!keyword) continue;
      for (const entry of entries) {
        const key = String(entry?.key || "");
        if (!key || assignments[key]) continue;
        if (String(entry?.label || "").toLocaleLowerCase().includes(keyword)) {
          assignments[key] = group.id;
          keywordMoved++;
        }
      }
    }
    const buckets = /* @__PURE__ */ new Map();
    for (const entry of entries) {
      const key = String(entry?.key || "");
      const prefix = inferResourceGroupPrefix(entry?.label);
      if (!key || !prefix) continue;
      const normalized2 = prefix.toLocaleLowerCase();
      if (!buckets.has(normalized2)) buckets.set(normalized2, { name: prefix, entries: [] });
      buckets.get(normalized2).entries.push(entry);
    }
    const candidates = [...buckets.values()].filter((bucket) => bucket.entries.length >= 2).sort((a, b) => b.entries.length - a.entries.length || (a.name.toLocaleLowerCase() < b.name.toLocaleLowerCase() ? -1 : a.name.toLocaleLowerCase() > b.name.toLocaleLowerCase() ? 1 : 0));
    for (const bucket of candidates) {
      let group = groups.find(
        (item) => String(item.name || "").toLocaleLowerCase() === bucket.name.toLocaleLowerCase()
      );
      const ungrouped = bucket.entries.filter((entry) => !assignments[String(entry.key)]);
      if (!group && ungrouped.length < 2) {
        skipped += bucket.entries.length;
        continue;
      }
      if (!group) {
        const id = String(createId(bucket.name, groups) || "");
        if (!id) throw new Error("\u81EA\u52A8\u5206\u7EC4\u65E0\u6CD5\u751F\u6210\u7A33\u5B9A\u7684\u5206\u7EC4 ID\u3002");
        group = { id, name: bucket.name, keyword: "", icon: "", collapsed: false };
        groups.push(group);
        created++;
      }
      for (const entry of bucket.entries) {
        const key = String(entry.key);
        const assigned = assignments[key];
        if (assigned) {
          preserved++;
          continue;
        }
        assignments[key] = group.id;
        moved++;
      }
    }
    return Object.freeze({
      groups: Object.freeze(groups.map((group) => Object.freeze({ ...group }))),
      assignments: Object.freeze({ ...assignments }),
      stats: Object.freeze({ keywordMoved, candidates: candidates.length, created, moved, preserved, skipped })
    });
  }
  function convertThemeManagerGroups(raw) {
    if (!raw || raw.version !== 2 || !Array.isArray(raw.groups) || !raw.map || typeof raw.map !== "object" || Array.isArray(raw.map) || typeof raw.enabled !== "boolean") {
      throw new Error("\u4E0D\u662F\u6709\u6548\u7684 Theme Manager Lite v2 \u5206\u7EC4\u6570\u636E\u3002");
    }
    const ids2 = /* @__PURE__ */ new Set();
    const names = /* @__PURE__ */ new Set();
    const groups = raw.groups.map((group) => {
      const groupName = typeof group?.name === "string" ? group.name.trim() : "";
      if (!group || typeof group.id !== "string" || !group.id || ids2.has(group.id) || !groupName || names.has(groupName)) {
        throw new Error("\u4E3B\u9898\u7BA1\u7406\u5206\u7EC4\u540D\u79F0\u6216 ID \u65E0\u6548\u3001\u91CD\u590D\u3002");
      }
      if (group.icon !== void 0 && typeof group.icon !== "string") throw new Error("\u4E3B\u9898\u7BA1\u7406\u5206\u7EC4\u56FE\u6807\u683C\u5F0F\u9519\u8BEF\u3002");
      if (group.keyword !== void 0 && typeof group.keyword !== "string") throw new Error("\u4E3B\u9898\u7BA1\u7406\u5206\u7EC4\u5173\u952E\u8BCD\u683C\u5F0F\u9519\u8BEF\u3002");
      ids2.add(group.id);
      names.add(groupName);
      return {
        id: group.id,
        name: groupName,
        keyword: typeof group.keyword === "string" ? group.keyword : "",
        icon: typeof group.icon === "string" ? group.icon.trim() : "",
        collapsed: group.collapsed === true
      };
    });
    const assignments = /* @__PURE__ */ Object.create(null);
    for (const [themeName, groupId] of Object.entries(raw.map)) {
      if (!themeName || typeof groupId !== "string" || !ids2.has(groupId)) {
        throw new Error("\u4E3B\u9898\u7BA1\u7406\u4E2D\u5B58\u5728\u65E0\u6548\u7684\u4E3B\u9898\u5206\u7EC4\u5F52\u5C5E\u3002");
      }
      assignments[JSON.stringify(["themes", themeName])] = groupId;
    }
    return Object.freeze({
      groups: Object.freeze(groups.map((group) => Object.freeze(group))),
      assignments: Object.freeze({ ...assignments })
    });
  }

  // runtime/features/organizer/resource-styles.js
  var ORGANIZER_RESOURCE_STYLE = `#tle-organizer-panel.drawer-content,
#tle-organizer-panel.drawer-content.openDrawer {
  transition: none !important;
  transform: none !important;
  animation: none !important;
}

#tle-organizer-panel.drawer-content.openDrawer {
display: flex !important;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  padding: 16px;
  box-sizing: border-box;
}

#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-heading-copy {
display: flex;
  flex: 0 1 auto;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: baseline;
  min-width: 0;
  gap: 8px;
}

#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-subtitle {
flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: .78em;
  opacity: .62;
}

#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-heading-tools {
display: flex;
  flex-wrap: wrap;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  min-width: 0;
  margin-inline-start: auto;
}

#tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tabs {
display: flex;
  flex-wrap: wrap;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

#tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tab {
flex: 0 0 auto;
  margin: 0;
  white-space: nowrap;
}

#tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tab[aria-pressed="true"] {
border-color: var(--SmartThemeQuoteColor, currentColor);
  color: var(--SmartThemeQuoteColor, inherit);
}

#tle-organizer-panel.drawer-content > .tle-organizer-resources {
gap: 5px;
}

#tle-organizer-panel .tle-organizer-resource-page,
#tle-organizer-panel > [data-role="content-slot"]:not([hidden]) {
display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

#tle-organizer-panel .tle-organizer-resource-search-row {
display: flex;
  flex: 1 1 220px;
  min-width: 160px;
}

#tle-organizer-panel .tle-quick-manager .tle-quick-list {
flex: 1 1 auto; min-height: 0;
}

.tle-worldbook-filter-bar {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 3px;
}

.tle-worldbook-filter-bar[hidden] {
display: none !important;
}

.tle-worldbook-filter {
flex: 0 0 auto;
  width: auto;
  margin: 0;
  border-radius: 999px;
  white-space: nowrap;
}

.tle-worldbook-filter[aria-pressed="true"] {
border-color: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 30%, var(--SmartThemeBorderColor, currentColor));
  font-weight: 650;
}

.tle-quick-item-status.is-global {
color: var(--SmartThemeQuoteColor, inherit);
  border-color: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 35%, transparent);
}

@media (max-width: 700px) {
#tle-organizer-panel.drawer-content.openDrawer {
padding: 12px;
}
#tle-organizer-panel.drawer-content > .tle-search-heading {
flex-wrap: wrap;
    align-items: center;
    gap: 7px;
    row-gap: 0;
}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-heading-copy {
order: 0;
    flex: 0 0 auto;
    min-width: 0;
}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-subtitle {
display: none;
}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tabs {
order: 1;
    flex: 1 1 auto;
    justify-content: flex-start;
    gap: 2px;
}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tab {

}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-heading-tools {
order: 2;
    flex: 0 0 auto;
    margin-inline-start: auto;
}
}

.tle-quick-manager .tle-quick-heading {
display: flex;
        flex: 0 0 auto;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        min-width: 0;
        padding-bottom: 8px;
        border-bottom: 1px solid var(--SmartThemeBorderColor);
}

.tle-quick-manager .tle-quick-title {
flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 1.12em;
        font-weight: 700;
}

.tle-quick-manager .tle-quick-heading-actions {
display: flex;
        flex: 0 0 auto;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 4px;
        min-width: 0;
        margin-left: auto;
}

.tle-quick-manager .tle-quick-heading-actions[hidden] {
display: none !important;
}

.tle-quick-manager .tle-quick-heading-actions > button {
flex: 0 0 auto;
        white-space: nowrap;
}

.tle-quick-manager .tle-quick-close {
display: grid; flex: 0 0 auto; place-items: center;
}

.tle-quick-manager .tle-quick-hint,
      .tle-quick-manager .tle-quick-status {
flex: 0 0 auto;
        opacity: .68;
        font-size: .82em;
}

.tle-quick-manager .tle-quick-tabs {
  min-width: 0;
}

.tle-quick-manager .tle-quick-tabs {
  flex-wrap: wrap;
  overflow-x: hidden;
  padding-bottom: 3px;
}

.tle-quick-manager .tle-quick-tabs > button {
flex: 0 0 auto;
}

.tle-quick-manager .tle-quick-group-bar {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 3px 0 8px;
  border-bottom: 1px solid var(--SmartThemeBorderColor);
}

.tle-quick-manager .tle-quick-group-bar > button {
flex: 0 0 auto;
}

.tle-quick-manager .tle-quick-edit {
display: grid;
        grid-template-columns: minmax(0, 1fr) repeat(3, auto);
        align-items: center;
        gap: 8px;
        flex: 0 0 auto;
        min-width: 0;
}

.tle-quick-manager .tle-quick-edit > input {
width: 100%; min-width: 0;
}

.tle-quick-manager .tle-quick-list .checkbox_label {
display: flex;
        align-items: flex-start;
        gap: 10px;
        width: 100%;
        min-width: 0;
        margin: 0;
        padding: 8px 4px;
        border-bottom: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor) 24%, transparent);
        box-sizing: border-box;
}

.tle-quick-manager .tle-quick-list .checkbox_label:last-child {
border-bottom: 0;
}

.tle-quick-manager .tle-quick-list .checkbox_label > span {
min-width: 0;
        overflow-wrap: anywhere;
}


.tle-quick-manager .tle-organizer-category-bar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  min-width: 0;
  padding: 0 10px 8px;
  border-bottom: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor) 70%, transparent);
}

.tle-quick-manager .tle-quick-category-row {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
}

.tle-quick-manager .tle-quick-category-row .tle-quick-tabs {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 4px;
}

.tle-quick-manager .tle-quick-tab {
  display: flex;
  flex: 1 1 90px;
  align-items: center;
  justify-content: flex-start;
  gap: 7px;
  width: auto;
  max-width: none;
  min-width: 0;
  margin: 0;
  text-align: left;
}

.tle-quick-manager .tle-quick-tab[aria-pressed="true"],
.tle-quick-manager .tle-character-directory-tabs > button[aria-pressed="true"] {
  color: var(--SmartThemeQuoteColor, inherit);
}

.tle-quick-manager .tle-quick-tab-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tle-quick-manager .tle-organizer-workspace {
  display: grid;
  grid-template-columns: minmax(280px, 300px) minmax(0, 1fr);
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

.tle-quick-manager .tle-organizer-pane {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding: 10px;
}

.tle-quick-manager .tle-organizer-pane-title {
  flex: 0 1 auto;
  width: auto;
  min-width: 0;
}

.tle-quick-manager .tle-organizer-group-pane {
  border-right: 1px solid var(--SmartThemeBorderColor);
}

.tle-quick-manager .tle-quick-group-heading > [data-role="character-directory-controls"] {
  flex: 1 1 auto;
  min-width: 0;
}

.tle-quick-manager .tle-character-directory-tabs {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.tle-quick-manager .tle-character-directory-tabs > button {
  flex: 0 0 auto;
}

.tle-quick-manager .tle-organizer-resource-pane {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding: 10px;
}

.tle-quick-manager .tle-quick-group-heading {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}

.tle-quick-manager .tle-quick-group-actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  min-width: 0;
  margin-inline-start: auto;
}

.tle-quick-manager .tle-quick-group-actions > button {
  flex: 0 0 auto;
}

.tle-quick-manager .tle-quick-filter-bar {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 0 5px;
}

.tle-quick-manager .tle-quick-filter-bar > .tle-quick-filter-item {
  flex: 0 0 auto;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}

.tle-quick-manager .tle-quick-filter-item > .tle-quick-filter {
  flex: 1 1 auto;
  width: auto;
  max-width: 100%;
  justify-content: space-between;
  text-align: left;
}

.tle-quick-manager .tle-quick-toolbar {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr) max-content;
  grid-template-areas: "actions search selection";
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

#tle-organizer-panel .tle-quick-toolbar > .tle-organizer-resource-search-row {
  grid-area: search;
  min-width: 0;
  width: 100%;
}

.tle-quick-manager .tle-organizer-resource-search-row .tle-search-input-wrap,
.tle-quick-manager .tle-organizer-resource-search-row input {
  min-width: 0;
  width: 100%;
}

.tle-quick-manager .tle-quick-resource-view-switch {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 3px;
  margin-inline-start: auto;
}
.tle-quick-manager .tle-quick-resource-view-switch > button {
  flex: 0 0 auto;
  margin: 0;
  width: auto;
}

.tle-quick-manager .tle-quick-operations {
  grid-area: actions;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.tle-quick-manager [data-role="selection-actions"] {
  grid-area: selection;
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

#tle-organizer-panel .tle-quick-operations > button:not([hidden]) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

#tle-organizer-panel .tle-quick-operations > button > :is(i, span) {
  align-self: center;
  margin-block: 0;
  padding-block: 0;
  line-height: 1;
}

/* Align Font Awesome ink with CJK text only when the label is visible. */
@media (min-width: 701px) {
  #tle-organizer-panel .tle-quick-operations { --tle-toolbar-icon-offset: .045em; }
}

#tle-organizer-panel .tle-quick-operations > :is([data-action="select-visible"], [data-action="refresh"]) > i {
  display: inline-grid;
  place-items: center;
  height: 1em;
}

#tle-organizer-panel .tle-quick-operations > :is([data-action="select-visible"], [data-action="refresh"]) > i::before {
  display: grid !important;
  place-items: center;
  position: static !important;
  transform: translateY(var(--tle-toolbar-icon-offset, 0)) !important;
  margin-block: 0 !important;
  padding-block: 0 !important;
  line-height: 1 !important;
  height: 1em;
}

.tle-quick-manager .tle-quick-operations > button,
.tle-quick-manager [data-role="selection-actions"] > button {
  flex: 0 0 auto;
  width: auto;
  margin: 0;
  white-space: nowrap;
}

.tle-quick-manager [data-role="move-targets"],
.tle-quick-manager [data-role="delete-confirm"] {
  display: grid;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.tle-quick-manager [data-role="move-targets"] {
  grid-template-columns: minmax(0, 42%) minmax(0, 1fr);
}

.tle-quick-manager [data-role="delete-confirm"] {
  grid-template-columns: max-content max-content minmax(0, 1fr);
}

.tle-quick-manager [data-role="move-destination"] {
  width: 100%;
  min-width: 0;
  margin: 0;
}

.tle-quick-manager [data-role="delete-confirm"] > button {
  margin: 0;
}

.tle-quick-manager [data-role="move-message"],
.tle-quick-manager [data-role="delete-message"] {
  min-width: 0;
  overflow-wrap: anywhere;
}

.tle-quick-manager [data-role="selection-actions"][hidden],
.tle-quick-manager [data-role="move-targets"][hidden],
.tle-quick-manager [data-role="delete-confirm"][hidden],
.tle-quick-manager .tle-quick-toolbar button[hidden] {
  display: none !important;
}

.tle-quick-manager .tle-quick-group-actions[hidden],
.tle-quick-manager .tle-worldbook-filter-bar[hidden] {
  display: none !important;
}

@media (max-width: 1000px) {
  .tle-quick-manager .tle-organizer-workspace {
    grid-template-columns: minmax(170px, .75fr) minmax(0, 2fr);
  }

  .tle-quick-manager .tle-quick-category-row .tle-quick-tabs {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: max-content;
    grid-template-columns: none;
    grid-template-rows: minmax(32px, auto);
    align-items: center;
    overflow-x: auto;
    overflow-y: hidden;
    gap: 4px;
  }

  .tle-quick-manager .tle-quick-tab {
    width: max-content;
    max-width: none;
    gap: 5px;
    padding-inline: 6px;
  }

  .tle-quick-manager .tle-quick-tab-label {
    flex: 0 0 auto;
  }
}

@media (max-width: 700px) {
  #tle-organizer-panel.drawer-content.openDrawer {
    padding: 12px;
  }

  .tle-quick-manager .tle-organizer-workspace {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .tle-quick-manager .tle-organizer-group-pane {
    flex: 0 0 auto;
    max-height: 156px;
    padding: 6px 8px;
    border-right: 0;
    border-bottom: 1px solid var(--SmartThemeBorderColor);
  }

  .tle-quick-manager .tle-quick-group-heading > [data-role="character-directory-controls"] {
    order: 2;
    flex: 1 1 auto;
  }

  .tle-quick-manager .tle-quick-group-heading > .tle-quick-group-actions {
    order: 3;
  }

  .tle-quick-manager .tle-quick-group-heading > .tle-organizer-pane-title {
    order: 1;
    flex: 0 0 auto;
    white-space: nowrap;
  }

  .tle-quick-manager .tle-character-directory-tabs {
    padding-inline: 4px;
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: max-content;
    grid-template-columns: none;
    grid-template-rows: minmax(32px, auto);
    align-items: center;
    max-width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
  }

  .tle-quick-manager .tle-organizer-resource-pane {
    flex: 1 1 auto;
    min-height: 0;
    padding: 8px;
  }

  .tle-quick-manager .tle-quick-group-heading {
    gap: 6px;
  }

  .tle-quick-manager .tle-quick-group-actions {
    flex: 0 1 auto;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 3px;
    margin-inline-start: auto;
  }

  .tle-quick-manager .tle-organizer-workspace { position: relative; }
  .tle-quick-manager .tle-organizer-group-pane { max-height: 45%; overflow-y: auto; }
  .tle-quick-manager .tle-directory-trigger {
    order: 1;
    flex: 1 1 8em;
    min-width: 0;
    max-width: 100%;
    cursor: pointer;
  }

  .tle-quick-manager .tle-directory-trigger > select {
    width: 100%;
    min-width: 0;
    pointer-events: none;
  }

  .tle-quick-manager .tle-directory-popup {
    border-radius: 10px;
    position: absolute;
    z-index: 10;
    inset-inline: 4px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 6px;
    box-sizing: border-box;
    overflow: hidden;
    background-color: Canvas;
    background-image: linear-gradient(var(--SmartThemeBlurTintColor), var(--SmartThemeBlurTintColor));
    border: 1px solid var(--SmartThemeBorderColor);
  }
  .tle-quick-manager .tle-directory-popup input[type="search"] {
    min-width: 0;
    margin: 0;
    font: inherit !important;
  }
  .tle-quick-manager .tle-directory-popup input[type="search"]::placeholder {
    font: inherit !important;
  }
  .tle-quick-manager .tle-directory-popup .tle-quick-filter-bar {
    gap: 0;
    display: flex;
    flex-direction: column;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 0;
  }
  .tle-quick-manager .tle-quick-filter-bar > .tle-quick-filter-item { max-width: 100%; }
  .tle-quick-manager .tle-directory-option,
  .tle-quick-manager .tle-directory-popup button {
    appearance: none;
    display: flex;
    align-items: center;
    background: none;
    border: 0;
    box-shadow: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
    padding: 4px 6px;
    box-sizing: border-box;
  }
  .tle-quick-manager .tle-directory-popup button {
    margin: 0;
    min-height: 32px;
    justify-content: center;
  }
  .tle-quick-manager .tle-directory-option {
    gap: 6px;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 36px;
    text-align: start;
  }
  .tle-quick-manager .tle-directory-option[aria-selected="true"] {
    color: var(--SmartThemeQuoteColor, inherit);
    font-weight: 600;
  }
  .tle-quick-manager .tle-directory-option[aria-selected="true"]::before { content: "\u2713"; }
  .tle-quick-manager .tle-directory-option:focus-visible,
  .tle-quick-manager .tle-directory-trigger:focus-visible {
    outline: 1px solid var(--SmartThemeQuoteColor, currentColor);
    outline-offset: -1px;
  }
  .tle-quick-manager .tle-directory-popup .tle-quick-filter-label {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .tle-quick-manager .tle-directory-popup .tle-quick-filter-label small { display: block; }


  .tle-quick-manager .tle-quick-toolbar {
    gap: 3px;
  }

  .tle-quick-manager .tle-quick-operations > button,
  .tle-quick-manager [data-role="selection-actions"] > button {
    width: 28px;
    min-width: 28px;
    height: 28px;
    min-height: 28px;
    box-sizing: border-box;
    padding: 0;
  }

  .tle-quick-manager .tle-quick-operations > button > span,
  .tle-quick-manager [data-role="selection-actions"] > button > span {
    display: none;
  }

}

@media (max-width: 390px) {
  .tle-quick-manager .tle-quick-tab {
    gap: 3px;
    padding-inline: 3px;
    font-size: .82em;
  }

}

.tle-quick-manager .tle-quick-filter-item {
display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 5px;
        width: 100%;
        min-width: 0;
        max-width: 100%;
}

.tle-quick-manager .tle-quick-filter-item > .tle-quick-filter {
display: flex;
        flex: 1 1 auto;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: auto;
        min-width: 0;
        max-width: 100%;
        text-align: left;
        cursor: pointer;
}

.tle-quick-manager .tle-quick-filter-select {
display: flex;
        flex: 0 0 28px;
        align-items: center;
        justify-content: center;
        min-width: 28px;
        min-height: 28px;
        cursor: pointer;
}

.tle-quick-manager .tle-quick-filter-select[hidden] {
display: none !important;
}

.tle-quick-manager .tle-quick-filter-select > input {
margin: 0;
}

.tle-quick-manager .tle-quick-filter-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tle-quick-manager .tle-quick-filter-count {
  flex: 0 0 auto;
  white-space: nowrap;
  opacity: .72;
}

.tle-quick-manager .tle-quick-group-tag {
  appearance: none;
  -webkit-appearance: none;
  flex: 0 0 auto;
  max-width: 100%;
  border: 1px solid var(--SmartThemeBorderColor);
  color: var(--SmartThemeBodyColor);
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor) 7%, transparent);
  font: inherit;
  cursor: pointer;
}

.tle-quick-manager .tle-quick-group-tag {
flex: 0 0 auto; max-width: 100%;
}

.tle-quick-manager .tle-quick-list {
flex: 1 1 auto;
        min-height: 100px !important;
        padding: 5px 8px;
        border: 1px solid var(--SmartThemeBorderColor);
        border-radius: 10px;
        box-sizing: border-box;
        overflow: auto;
        overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
        background: color-mix(in srgb, var(--SmartThemeBlurTintColor) 5%, transparent);
}

.tle-quick-manager .tle-quick-item {
display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        min-width: 0;
        margin: 0;
        padding: 7px 3px;
        border-bottom: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor) 22%, transparent);
        box-sizing: border-box;
}

.tle-quick-manager .tle-quick-item:last-child {
border-bottom: 0;
}

.tle-quick-manager .tle-quick-item-check {
flex: 0 0 auto; margin: 0;
}

.tle-quick-manager .tle-quick-item-copy {
display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
}

.tle-quick-manager .tle-quick-item-title {
overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
}

.tle-quick-manager 
.tle-quick-item-title-row {
display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.tle-quick-item-title-row .tle-quick-item-title {
min-width: 0;
}

.tle-quick-item-status {
display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  border: 1px solid var(--SmartThemeBorderColor);
  white-space: nowrap;
  opacity: .82;
}

#tle-organizer-panel .tle-resource-bindings {
  flex-wrap: wrap;
  gap: 4px;
}
#tle-organizer-panel .tle-resource-bindings .tle-quick-item-title {
  flex: 1 1 7em;
  max-width: 100%;
}
#tle-organizer-panel .tle-resource-bindings .tle-quick-group-tag {
  margin-inline-start: 0;
}
#tle-organizer-panel .tle-binding-status {
  gap: .3em;
}

.tle-quick-item-status.is-orphan {
color: var(--SmartThemeEmColor);
  border-color: color-mix(in srgb, var(--SmartThemeEmColor) 38%, transparent);
}

.tle-quick-item-status.is-warning {
color: var(--SmartThemeQuoteColor, currentColor);
}

.tle-quick-item-status.is-pending {
opacity: .64;
}

.tle-quick-manager .tle-quick-item-worldbook .tle-quick-item-detail {
white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.35;
}

.tle-quick-item-detail {
overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: .8em;
        opacity: .62;
}

.tle-quick-manager .tle-quick-group-tag {
flex: 0 0 auto;
        max-width: min(34%, 180px);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        margin-left: auto;

}

.tle-quick-manager .tle-quick-group-tag:hover {
border-color: var(--SmartThemeQuoteColor, currentColor);
        color: var(--SmartThemeQuoteColor, inherit);
}

.tle-quick-manager .tle-quick-empty {
margin: 12px 4px;
        opacity: .62;
        text-align: center;
        font-size: .88em;
}

.tle-quick-avatar {
display: inline-flex;
        flex: 0 0 32px;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        overflow: hidden;
        border-radius: 7px;
        background: color-mix(in srgb, var(--SmartThemeBlurTintColor) 13%, transparent);
}


.tle-quick-manager .tle-organizer-resource-pane {
  container: tle-resource-pane / inline-size;
}
/* \u4EC5\u5728\u5BF9\u5E94\u5217\u6570\u771F\u6B63\u53EF\u7528\u65F6\u663E\u793A\u5E03\u5C40\u9009\u9879\uFF0C\u907F\u514D\u7A84\u5C4F\u51FA\u73B0\u65E0\u6548\u6A21\u5F0F\u3002 */
@container tle-resource-pane (max-width: 539px) {
  .tle-quick-manager .tle-quick-resource-view-switch > [data-view="auto"],
  .tle-quick-manager .tle-quick-resource-view-switch > [data-view="two"] {
    display: none !important;
  }
}
@container tle-resource-pane (min-width: 540px) and (max-width: 579px) {
  .tle-quick-manager .tle-quick-resource-view-switch > [data-view="auto"] {
    display: none !important;
  }
}
.tle-quick-manager .tle-quick-list[data-view="auto"],
.tle-quick-manager .tle-quick-list[data-view="two"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-rows: max-content;
  align-content: start;
  align-items: stretch;
  gap: 5px;
}
@container tle-resource-pane (min-width: 540px) {
  .tle-quick-manager .tle-quick-list[data-view="two"] {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@container tle-resource-pane (min-width: 580px) {
  .tle-quick-manager .tle-quick-list[data-view="auto"] {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@container tle-resource-pane (min-width: 1020px) {
  .tle-quick-manager .tle-quick-list[data-view="auto"] {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.tle-quick-manager .tle-quick-list:is([data-view="auto"], [data-view="two"]) .tle-quick-item {
  gap: 5px;
  padding-inline: 4px;
  border-bottom: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor) 22%, transparent);
}
.tle-quick-manager .tle-quick-list:is([data-view="auto"], [data-view="two"]) .tle-quick-empty {
  grid-column: 1 / -1;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr));
  grid-auto-rows: max-content;
  align-content: start;
  align-items: stretch;
  gap: 10px;
  padding: 10px;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 7px;
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--SmartThemeBorderColor);
  border-radius: 9px;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor) 4%, transparent);
}
.tle-quick-manager .tle-quick-list[data-view="grid"][data-category="backgrounds"] .tle-quick-item-check {
  position: absolute;
  z-index: 1;
  top: 13px;
  left: 13px;
  width: 18px;
  height: 18px;
  margin: 0;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-background-preview {
  display: block;
  flex: 0 0 auto;
  width: 100%;
  height: auto;
  min-height: 82px;
  aspect-ratio: 16 / 9;
  border-radius: 7px;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-background-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.tle-quick-manager .tle-quick-background-preview.is-fallback::before {
  content: '\u9884\u89C8\u4E0D\u53EF\u7528';
  font-size: .82em;
  line-height: 1.4;
}
.tle-quick-manager .tle-quick-background-rename-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) max-content max-content;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.tle-quick-manager .tle-quick-background-rename-row > input {
  width: 100%;
  min-width: 0;
  margin: 0;
}
.tle-quick-manager .tle-quick-background-rename-row > button {
  margin: 0;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-background-rename-row {
  grid-template-columns: max-content max-content minmax(0, 1fr);
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-background-rename-row > input {
  grid-column: 1 / -1;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-item-copy {
  width: 100%;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-item-title {
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: anywhere;
  white-space: normal;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-group-tag {
  align-self: flex-start;
  max-width: 100%;
  margin-left: 0;
  white-space: nowrap;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-empty {
  grid-column: 1 / -1;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-background-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-width: 0;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-background-actions .tle-quick-group-tag {
  align-self: center;
  flex: 0 1 auto;
  max-width: calc(100% - 36px);
  margin-left: 0;
}
.tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-background-actions .tle-quick-icon-action {
  flex: 0 0 auto;
  margin: 0;
}
@media (max-width: 1000px) {
  .tle-quick-manager .tle-quick-list[data-view="grid"] {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 160px), 1fr));
    gap: 8px;
    padding: 8px;
  }
}
@media (max-width: 700px) {
  .tle-quick-manager .tle-quick-list[data-view="grid"] {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 130px), 1fr));
    gap: 7px;
    padding: 7px;
  }
  .tle-quick-manager .tle-quick-list[data-view="grid"] .tle-quick-item {
    gap: 5px;
    padding: 6px;
  }
  .tle-quick-manager .tle-quick-list[data-view="grid"][data-category="backgrounds"] .tle-quick-item-check {
    top: 10px;
    left: 10px;
  }
}
.tle-quick-avatar img {
display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center;
}

.tle-quick-avatar.is-fallback::before {
content: '\u2659';
        font-size: 17px;
        opacity: .5;
}

@media (max-width: 700px) {
.tle-quick-manager .tle-quick-edit {
grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 6px;
}
.tle-quick-manager .tle-quick-edit > input {
grid-column: 1 / -1;
}
.tle-quick-manager .tle-quick-create-row {
grid-template-columns: minmax(0, 1fr) auto;
}
.tle-quick-manager .tle-quick-target-row {
grid-template-columns: minmax(0, 1fr) repeat(2, auto);
          gap: 5px;
}
.tle-quick-manager .tle-quick-target-row > button,
        .tle-quick-manager .tle-quick-create-row > button {
padding-inline: 8px;
}
.tle-quick-manager .tle-quick-group-tag {
max-width: 38%;
          
}
.tle-quick-manager .tle-quick-item {
gap: 7px;
          padding-block: 8px;
}
.tle-quick-avatar {
flex-basis: 29px;
          width: 29px;
          height: 29px;
          border-radius: 6px;
}
.tle-quick-manager .tle-quick-edit > button {
min-width: 0;
          
}
}

#tle-organizer-panel .tle-search-heading-tools .tle-quick-backup-row {
display: flex;
        flex: 0 0 auto;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 3px;
        min-width: 0;
}

#tle-organizer-panel .tle-search-heading-tools .tle-quick-icon-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  min-width: 28px;
  height: 28px;
  min-height: 28px;
  box-sizing: border-box;
  margin: 0;
}

#tle-organizer-panel .tle-search-heading-tools .tle-quick-theme-import {
display: flex;
        flex: 0 0 auto;
        align-items: center;
        min-width: 0;
}

#tle-organizer-panel .tle-search-heading-tools .tle-quick-theme-import > button {
display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        white-space: nowrap;
}

@media (max-width: 480px) {
  #tle-organizer-panel .tle-search-heading-tools .tle-quick-theme-import span { display: none; }
  #tle-organizer-panel .tle-search-heading-tools .tle-quick-icon-action { width: 28px; padding-inline: 6px; }
}

#tle-organizer-panel .tle-quick-chat-preview:not([hidden]) {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  gap: 8px;
}
#tle-organizer-panel [data-role="chat-preview"][hidden],
#tle-organizer-panel [data-role="chat-preview"] [hidden] {
  display: none !important;
}
#tle-organizer-panel .tle-quick-chat-messages {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}
#tle-organizer-panel .tle-quick-chat-message {
  padding: 8px 4px;
  border-bottom: 1px solid var(--SmartThemeBorderColor);
}
#tle-organizer-panel .tle-quick-chat-message-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.tle-quick-manager .tle-quick-chat-excerpt {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  font-size: .85em;
  opacity: .8;
}
.tle-quick-manager .tle-quick-chat-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 4px;
}
.tle-quick-manager .tle-quick-chat-actions > button {
  margin: 0;
}

.tle-quick-manager :is([data-role="character-directory-controls"], [data-role="native-tag-tools"], [data-role="native-tag-editor"], [data-role="native-tag-name"], [data-role="native-tag-confirm-text"], [data-role="character-tag-status"])[hidden] { display: none !important; }
.tle-quick-manager [data-role="native-tag-editor"] > input { min-width: 0; }

#tle-organizer-panel .tle-theme-script-row { min-width: 0; padding: 5px 0; border-bottom: 1px solid var(--SmartThemeBorderColor); }
#tle-organizer-panel .tle-theme-script-copy { min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; }
#tle-organizer-panel .tle-theme-script-row > input { flex: 0 0 auto; }


/* Resource-list capsules share one medium-size geometry across group, binding and state labels. */
#tle-organizer-panel .tle-quick-group-tag,
#tle-organizer-panel .tle-quick-item-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 22px;
  min-height: 22px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: .75em;
  line-height: 1.2;
  white-space: nowrap;
}

#tle-organizer-panel .tle-binding-status {
  gap: .35em;
}

#tle-organizer-panel .tle-binding-status > i {
  flex: 0 0 auto;
  font-size: 1em;
  line-height: 1;
}

/* Wrap the title and the whole capsule group, never individual capsules.
   Intrinsic flex sizing decides per row; no measurement JS or observer. */
#tle-organizer-panel .tle-resource-badge-group {
  display: contents;
}
@media (max-width: 700px) {
  #tle-organizer-panel .tle-resource-bindings:has(> .tle-resource-badge-group) {
    flex-wrap: wrap;
    column-gap: 6px;
    row-gap: 4px;
  }
  #tle-organizer-panel .tle-resource-bindings:has(> .tle-resource-badge-group) > .tle-quick-item-title {
    flex: 1 1 max-content;
    min-width: 0;
    max-width: 100%;
  }
  #tle-organizer-panel .tle-resource-badge-group {
    display: flex;
    flex: 0 1 auto;
    margin-inline-start: auto;
    align-items: center;
    flex-wrap: nowrap;
    gap: 4px;
    min-width: 0;
    max-width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
  }
  #tle-organizer-panel .tle-resource-badge-group > .tle-quick-group-tag {
    flex: 0 0 auto;
    max-width: 180px;
    margin-inline-start: 0;
  }
  #tle-organizer-panel .tle-resource-badge-group > .tle-quick-item-status {
    flex: 0 0 auto;
  }
}

.tle-quick-manager .tle-directory-popup[hidden],
.tle-quick-manager .tle-directory-trigger[hidden],
.tle-quick-manager .tle-quick-filter-bar[hidden] { display: none !important; }
`;

  // runtime/features/organizer/resource-workspace.js
  var STYLE_ID2 = "tle-v3-organizer-style";
  var CATEGORIES = Object.freeze([
    { id: "preset", label: "\u9884\u8BBE", icon: "fa-solid fa-sliders" },
    { id: "reasoning", label: "\u63A8\u7406\u683C\u5F0F", icon: "fa-solid fa-brain" },
    { id: "worldInfo", label: "\u4E16\u754C\u4E66", icon: "fa-solid fa-book-open" },
    { id: "themes", label: "UI \u4E3B\u9898", icon: "fa-solid fa-palette" },
    { id: "character", label: "\u89D2\u8272\u5361", icon: "fa-solid fa-user" },
    { id: "persona", label: "User \u8EAB\u4EFD", icon: "fa-solid fa-id-card" },
    { id: "backgrounds", label: "\u80CC\u666F\u56FE\u7247", icon: "fa-regular fa-image" },
    { id: "chats", label: "\u89D2\u8272\u804A\u5929", icon: "fa-regular fa-comments" }
  ]);
  function cloneGroups(data) {
    return {
      schema: 2,
      groupsByModule: Object.fromEntries(Object.entries(data?.groupsByModule || {}).map(([id, groups]) => [id, Array.isArray(groups) ? groups.map((group) => ({ ...group })) : []])),
      assignments: Object.fromEntries(Object.entries(data?.assignments || {}).map(([id, map]) => [id, map && typeof map === "object" ? { ...map } : {}]))
    };
  }
  function splitBackgroundFilename(filename) {
    const value = String(filename || "");
    const dot = value.lastIndexOf(".");
    return dot > 0 ? { stem: value.slice(0, dot), extension: value.slice(dot) } : { stem: value, extension: "" };
  }
  function makeGroupId(win) {
    try {
      if (typeof win?.crypto?.randomUUID === "function") return "g-" + win.crypto.randomUUID();
    } catch {
    }
    return "g-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
  }
  function createOrganizerResourceView(options = {}) {
    const host = options.host;
    const resourceManagement = options.resourceManagement;
    const resourceCatalog = options.resourceCatalog;
    const deleteThemes2 = options.deleteThemes;
    const themeScripts = options.themeScripts;
    const signal = options.signal;
    const doc = host?.hostDocument;
    const win = doc?.defaultView;
    if (!doc?.createElement || !host || typeof host.listThemes !== "function" || typeof host.confirm !== "function" || !resourceManagement || typeof resourceManagement.listBackgrounds !== "function" || typeof resourceCatalog?.listForManagement !== "function" || typeof resourceCatalog?.readGroups !== "function" || typeof resourceCatalog?.deleteGroups !== "function" || typeof resourceCatalog?.readThemeManagerSource !== "function" || typeof deleteThemes2 !== "function" || !signal || signal.aborted) {
      throw new Error("Organizer Resources \u7F3A\u5C11\u5DF2\u9A8C\u8BC1\u7684\u5BBF\u4E3B\u3001\u8D44\u6E90\u76EE\u5F55\u6216\u5206\u7EC4\u670D\u52A1\u3002");
    }
    if (doc.getElementById(STYLE_ID2)) throw new Error("\u68C0\u6D4B\u5230\u91CD\u590D\u7684\u6574\u7406\u4FA0\u8D44\u6E90\u5DE5\u4F5C\u533A\u6837\u5F0F\u3002");
    const style = doc.createElement("style");
    style.id = STYLE_ID2;
    style.textContent = ORGANIZER_RESOURCE_STYLE + `
    #tle-organizer-panel [data-role="theme-rename"] { min-height: 0; overflow: auto; }
    #tle-organizer-panel [data-role="theme-names"] { max-height: 30vh; overflow: auto; overflow-wrap: anywhere; }
    #tle-organizer-panel [data-role="theme-names"] input { min-width: 10em; }
    #tle-organizer-panel [data-role="theme-names"] small:first-child { flex: 1 1 9em; }
    #tle-organizer-panel .tle-quick-background-actions { flex-wrap: wrap; }
    #tle-organizer-panel .tle-quick-background-actions .tle-quick-group-tag { max-width: calc(100% - 76px); }
  `;
    (doc.head || doc.documentElement).appendChild(style);
    const element = doc.createElement("section");
    element.id = "tle-organizer-panel";
    element.className = "drawer-content closedDrawer";
    element.hidden = true;
    element.setAttribute("role", "dialog");
    element.setAttribute("aria-label", "\u6574\u7406\u4FA0");
    element.setAttribute("aria-hidden", "true");
    element.innerHTML = `

<header class="tle-search-heading">
  <div class="tle-search-heading-copy">
    <strong class="tle-search-title">\u6574\u7406\u4FA0</strong>
    <span class="tle-search-subtitle">\u8D44\u6E90\u5206\u7EC4 \xB7 \u6279\u91CF\u7BA1\u7406</span>
  </div>
  <div class="tle-organizer-tabs" aria-label="\u6574\u7406\u4FA0\u529F\u80FD" role="group">
    <button type="button" class="menu_button menu_button_icon tle-organizer-tab" data-page="resources" aria-current="page" aria-pressed="true">\u8D44\u6E90\u6574\u7406</button>
    <button type="button" class="menu_button menu_button_icon tle-organizer-tab" data-page="content" aria-current="false" aria-pressed="false">\u67E5\u627E\u66FF\u6362</button>
  </div>
  <div class="tle-search-heading-tools" role="group" aria-label="\u6574\u7406\u4FA0\u5DE5\u5177">
    <div class="tle-quick-theme-import">
      <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="import-theme-manager" title="\u540C\u6B65 UI \u4E3B\u9898\u5206\u7EC4\uFF1A\u4ECE\u4E3B\u9898\u7BA1\u7406\u8BFB\u53D6\u73B0\u6709\u5206\u7EC4\u4E0E\u5F52\u5C5E" aria-label="\u540C\u6B65 UI \u4E3B\u9898\u5206\u7EC4\uFF0C\u4EC5\u66FF\u6362 TLE \u5F53\u524D UI \u4E3B\u9898\u5206\u7C7B">
        <i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i><span>\u540C\u6B65\u4E3B\u9898</span>
      </button>
    </div>
    <div class="tle-quick-backup-row">
      <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="import" title="\u5BFC\u5165\u5206\u7EC4\u65B9\u6848" aria-label="\u5BFC\u5165\u5168\u90E8\u5206\u7EC4\u65B9\u6848\u6587\u4EF6"><i class="fa-solid fa-file-import" aria-hidden="true"></i></button>
      <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="export" title="\u5BFC\u51FA\u5168\u90E8\u5206\u7EC4" aria-label="\u5BFC\u51FA\u5168\u90E8\u5FEB\u5207\u5206\u7C7B\u7684\u5206\u7EC4\u65B9\u6848"><i class="fa-solid fa-file-export" aria-hidden="true"></i></button>
      <input class="" data-role="import-file" type="file" accept="application/json,.json" hidden>
    </div>
  </div>
</header>
<div class="tle-organizer-resources tle-quick-manager" data-role="resource-page">
  <section class="tle-organizer-resource-page" aria-label="\u8D44\u6E90\u6574\u7406">
    <nav class="tle-organizer-category-bar" aria-label="\u8D44\u6E90\u7C7B\u578B">
      <div class="tle-quick-category-row">
        <div class="flex-container tle-quick-tabs" data-role="categories"></div>
      </div>
    </nav>
    <div class="tle-organizer-workspace">
      <section class="tle-organizer-pane tle-organizer-group-pane" aria-label="\u5206\u7EC4\u76EE\u5F55">
        <div class="tle-quick-group-heading">
          <strong class="tle-organizer-pane-title standoutHeader" data-role="group-title">\u5206\u7EC4\u76EE\u5F55</strong>
        <div data-role="character-directory-controls" class="flex-container flexFlowColumn" hidden>
          <div class="flex-container flexWrap tle-character-directory-tabs" role="group" aria-label="\u89D2\u8272\u76EE\u5F55\u89C6\u56FE">
            <button type="button" class="menu_button" data-action="character-directory" data-source="tags">\u6807\u7B7E</button>
            <button type="button" class="menu_button" data-action="character-directory" data-source="custom">\u5206\u7EC4</button>
            <button type="button" class="menu_button" data-action="character-directory" data-source="world">\u4E16\u754C\u4E66</button>
          </div>
          <small data-role="character-tag-status" hidden></small>
          <div data-role="native-tag-tools" class="flex-container flexWrap alignItemsCenter" hidden>
            <button type="button" class="menu_button" data-action="native-tag-create">\u65B0\u5EFA\u6807\u7B7E</button>
            <button type="button" class="menu_button" data-action="native-tag-rename">\u91CD\u547D\u540D</button>
            <button type="button" class="menu_button" data-action="native-tag-delete">\u5220\u9664\u6807\u7B7E</button>
          </div>
          <div data-role="native-tag-editor" class="flex-container flexWrap alignItemsCenter" hidden>
            <input class="text_pole flex1" data-role="native-tag-name" maxlength="80" placeholder="\u6807\u7B7E\u540D\u79F0" aria-label="\u6807\u7B7E\u540D\u79F0">
            <small data-role="native-tag-confirm-text" class="flex1"></small>
            <button type="button" class="menu_button" data-action="native-tag-confirm">\u786E\u5B9A</button>
            <button type="button" class="menu_button" data-action="native-tag-cancel">\u53D6\u6D88</button>
          </div>
        </div>
          <div class="tle-quick-group-actions" data-role="group-tools" hidden>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="add-group" aria-label="\u65B0\u5EFA\u5206\u7EC4" title="\u65B0\u5EFA\u5206\u7EC4"><i class="fa-solid fa-folder-plus" aria-hidden="true"></i></button>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="auto-group" aria-label="\u81EA\u52A8\u5206\u7EC4" title="\u81EA\u52A8\u5206\u7EC4" disabled><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i></button>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="manage-groups" aria-label="\u7BA1\u7406\u5206\u7EC4" title="\u7BA1\u7406\u5206\u7EC4" aria-pressed="false"><i class="fa-solid fa-folder-open" aria-hidden="true"></i></button>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="rename-selected-group" aria-label="\u91CD\u547D\u540D\u5DF2\u52FE\u9009\u7684\u5206\u7EC4" title="\u91CD\u547D\u540D\u5DF2\u52FE\u9009\u7684\u5206\u7EC4" aria-description="\u4EC5\u5F53\u6070\u597D\u52FE\u9009\u4E00\u4E2A\u81EA\u5B9A\u4E49\u5206\u7EC4\u65F6\u53EF\u7528\u3002" hidden disabled><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i></button>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="delete-selected-groups" aria-label="\u6279\u91CF\u5220\u9664\u5DF2\u52FE\u9009\u7684\u5206\u7EC4" title="\u6279\u91CF\u5220\u9664\u5DF2\u52FE\u9009\u7684\u5206\u7EC4" aria-description="\u53EF\u540C\u65F6\u5220\u9664\u591A\u4E2A\u81EA\u5B9A\u4E49\u5206\u7EC4\uFF1B\u4E0D\u4F1A\u5220\u9664\u5176\u4E2D\u7684\u8D44\u6E90\u3002" hidden disabled><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
        </div>
        </div>
        <div class="tle-quick-group-editor flex-container flexFlowColumn" data-role="group-editor" hidden>
          <div class="tle-quick-group-create-row flex-container flexWrap alignItemsCenter" hidden>
            <input class="text_pole" data-role="group-name" maxlength="80" placeholder="\u8F93\u5165\u5206\u7EC4\u540D\u79F0" aria-label="\u8F93\u5165\u5206\u7EC4\u540D\u79F0">
            <input type="hidden" data-role="group-keyword">
            <input type="hidden" data-role="group-icon">
            <button type="button" class="menu_button menu_button_icon" data-action="save-group">\u521B\u5EFA</button>
            <button type="button" class="menu_button menu_button_icon" data-action="cancel-group">\u53D6\u6D88</button>
          </div>
          <div class="flex-container flexFlowColumn tle-quick-group-selection" data-role="group-selection" hidden>
            <small class="tle-quick-group-management-hint">\u52FE\u9009 1 \u4E2A\u81EA\u5B9A\u4E49\u5206\u7EC4\u540E\u70B9\u94C5\u7B14\u91CD\u547D\u540D\uFF1B\u52FE\u9009\u591A\u4E2A\u540E\u70B9\u5783\u573E\u6876\u6279\u91CF\u5220\u9664\u3002\u300C\u5168\u90E8\u9879\u76EE\u300D\u548C\u300C\u672A\u5206\u7EC4\u300D\u4E0D\u53EF\u64CD\u4F5C\u3002</small>
            <div class="flex-container flexWrap alignItemsCenter tle-quick-group-selection-summary">
              <small>\u5F53\u524D\u89C6\u56FE\uFF1A</small>
              <strong class="tle-quick-group-selection-name" data-role="selected-group-name">\u5168\u90E8\u9879\u76EE</strong>
              <small class="tle-quick-group-selection-count" data-role="selected-group-count">\u5DF2\u9009 0 \u4E2A\u5206\u7EC4</small>
            </div>
            <div class="tle-quick-group-rename-row flex-container alignItemsCenter" data-role="rename-editor" hidden>
              <input class="text_pole" data-role="rename-group-name" maxlength="80" placeholder="\u8F93\u5165\u65B0\u7684\u5206\u7EC4\u540D\u79F0" aria-label="\u4FEE\u6539\u540E\u7684\u5206\u7EC4\u540D\u79F0">
              <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="confirm-rename" title="\u786E\u8BA4\u6539\u540D" aria-label="\u786E\u8BA4\u6539\u540D"><i class="fa-solid fa-check" aria-hidden="true"></i></button>
              <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="cancel-rename" title="\u53D6\u6D88\u91CD\u547D\u540D" aria-label="\u53D6\u6D88\u91CD\u547D\u540D"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
            </div>
            <div class="flex-container flexFlowColumn tle-quick-group-delete-confirm" data-role="group-delete-confirm" hidden>
              <small class="tle-quick-group-delete-message" data-role="group-delete-message"></small>
              <div class="flex-container alignItemsCenter tle-quick-group-delete-actions">
                <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="confirm-delete-groups" title="\u786E\u8BA4\u5220\u9664\u6240\u9009\u5206\u7EC4" aria-label="\u786E\u8BA4\u5220\u9664\u6240\u9009\u5206\u7EC4" aria-description="\u786E\u8BA4\u540E\u5220\u9664\u5DF2\u9009\u81EA\u5B9A\u4E49\u5206\u7EC4\uFF1B\u5176\u4E2D\u7684\u8D44\u6E90\u4E0D\u4F1A\u5220\u9664\uFF0C\u4F1A\u79FB\u56DE\u300C\u672A\u5206\u7EC4\u300D\u3002"><i class="fa-solid fa-check" aria-hidden="true"></i></button>
                <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="cancel-delete-groups" title="\u53D6\u6D88\u5220\u9664" aria-label="\u53D6\u6D88\u5220\u9664"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
              </div>
            </div>
          </div>
        </div>
        <div class="tle-quick-filter-bar" data-role="groups"></div>
      </section>
      <section class="tle-organizer-pane tle-organizer-resource-pane" aria-label="\u8D44\u6E90\u5217\u8868">
        <div class="tle-content-heading standoutHeader flex-container alignItemsCenter">
          <strong>\u8D44\u6E90\u5217\u8868</strong>
          <div class="tle-quick-resource-view-switch" data-role="resource-view-switch" role="group" aria-label="\u8D44\u6E90\u5217\u8868\u67E5\u770B\u65B9\u5F0F">
            <button type="button" class="menu_button menu_button_icon" data-action="resource-view" data-view="auto" aria-pressed="false" title="\u81EA\u9002\u5E94\u591A\u5217" aria-label="\u81EA\u9002\u5E94\u591A\u5217"><i class="fa-solid fa-table-cells-large" aria-hidden="true"></i></button>
            <button type="button" class="menu_button menu_button_icon" data-action="resource-view" data-view="two" aria-pressed="false" title="\u9501\u5B9A\u53CC\u5217" aria-label="\u9501\u5B9A\u53CC\u5217"><i class="fa-solid fa-table-columns" aria-hidden="true"></i></button>
            <button type="button" class="menu_button menu_button_icon" data-action="resource-view" data-view="list" aria-pressed="true" title="\u5355\u5217\u89C6\u56FE" aria-label="\u5355\u5217\u89C6\u56FE"><i class="fa-solid fa-bars" aria-hidden="true"></i></button>
            <button type="button" class="menu_button menu_button_icon" data-action="resource-view" data-view="grid" aria-pressed="false" title="\u5361\u7247\u7F51\u683C" aria-label="\u5361\u7247\u7F51\u683C"><i class="fa-solid fa-th" aria-hidden="true"></i></button>
          </div>
        </div>
        <div class="tle-worldbook-filter-bar" data-role="world-info-toolbar" hidden></div>
        <div class="tle-quick-toolbar" role="group" aria-label="\u8D44\u6E90\u5217\u8868\u5DE5\u5177">
          <div class="flex-container flexWrap tle-quick-operations">
            <button type="button" class="menu_button menu_button_icon" data-action="select-visible" title="\u5168\u9009\u5F53\u524D\u7ED3\u679C" aria-label="\u5168\u9009\u5F53\u524D\u7ED3\u679C"><i class="fa-solid fa-list-check" aria-hidden="true"></i><span>\u5168\u9009</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="refresh" title="\u5237\u65B0\u5217\u8868" aria-label="\u5237\u65B0\u5217\u8868"><i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i><span>\u5237\u65B0</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="scan-world-info" title="\u626B\u63CF\u7ED1\u5B9A" aria-label="\u626B\u63CF\u7ED1\u5B9A" hidden><i class="fa-solid fa-link" aria-hidden="true"></i><span>\u626B\u63CF\u7ED1\u5B9A</span></button>
          </div>
          <div class="tle-organizer-resource-search-row">
            <div class="tle-search-input-wrap flex-container flexnowrap flex1">
              <input class="tle-search-field text_pole flex1" data-role="search" type="search" size="1" enterkeyhint="search"
                autocomplete="off" spellcheck="false" placeholder="\u641C\u7D22\u3001\u7B5B\u9009\u2026"
                aria-label="\u7B5B\u9009\u5F53\u524D\u5206\u7C7B\u8D44\u6E90\u540D\u79F0\u3001\u5907\u6CE8\u6216\u6807\u7B7E">
            </div>
          </div>
          <div class="flex-container alignItemsCenter" data-role="selection-actions" role="group" aria-label="\u6240\u9009\u8D44\u6E90\u64CD\u4F5C" hidden>
            <button type="button" class="menu_button menu_button_icon" data-action="rename-themes" title="\u6279\u91CF\u6DFB\u52A0\u524D\u7F00\u6216\u91CD\u547D\u540D" aria-label="\u6279\u91CF\u6DFB\u52A0\u524D\u7F00\u6216\u91CD\u547D\u540D" hidden><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i><span>\u91CD\u547D\u540D</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="export-backgrounds" title="\u5BFC\u51FA\u6240\u9009\u80CC\u666F\u539F\u56FE" aria-label="\u5BFC\u51FA\u6240\u9009\u80CC\u666F\u539F\u56FE" hidden><i class="fa-solid fa-download" aria-hidden="true"></i><span>\u5BFC\u51FA</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="toggle-move-targets" title="\u79FB\u52A8\u5230\u5206\u7EC4" aria-label="\u79FB\u52A8\u5230\u5206\u7EC4" aria-controls="tle-organizer-move-targets" aria-expanded="false" disabled><i class="fa-solid fa-folder-open" aria-hidden="true"></i><span>\u79FB\u52A8</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="delete" title="\u5220\u9664\u9009\u4E2D\u8D44\u6E90" aria-label="\u5220\u9664\u9009\u4E2D\u8D44\u6E90" aria-expanded="false" disabled><i class="fa-regular fa-trash-can" aria-hidden="true"></i><span>\u5220\u9664</span></button>
          </div>
        </div>
        <div data-role="theme-rename" hidden>
          <div class="flex-container alignItemsCenter flexWrap">
            <input type="text" class="text_pole flex1" data-role="theme-prefix" placeholder="\u7EDF\u4E00\u524D\u7F00\uFF08\u53EF\u7559\u7A7A\uFF09" aria-label="\u7EDF\u4E00\u4E3B\u9898\u524D\u7F00">
            <button type="button" class="menu_button" data-action="apply-theme-names">\u786E\u8BA4\u6539\u540D</button>
            <button type="button" class="menu_button" data-action="cancel-theme-names">\u53D6\u6D88</button>
          </div>
          <small>\u53EF\u9010\u9879\u4FEE\u6539\u65B0\u540D\u79F0\u3002\u786E\u8BA4\u540E\u4F1A\u66FF\u6362\u65E7\u6587\u4EF6\uFF0C\u8BF7\u5237\u65B0\u9152\u9986\u540E\u518D\u4F7F\u7528\u65B0\u4E3B\u9898\u3002</small>
          <div data-role="theme-names"></div>
        </div>
        <div id="tle-organizer-move-targets" data-role="move-targets" role="group" aria-label="\u79FB\u52A8\u8D44\u6E90" hidden>
          <select class="text_pole" data-role="move-destination" aria-label="\u9009\u62E9\u76EE\u6807\u5206\u7EC4"></select>
          <small data-role="move-message" role="status" aria-live="polite"></small>
        </div>
        <div class="tle-quick-delete-confirm" data-role="delete-confirm" hidden>
          <button type="button" class="menu_button menu_button_icon" data-action="confirm-delete">\u786E\u5B9A</button>
          <button type="button" class="menu_button menu_button_icon" data-action="cancel-delete">\u53D6\u6D88</button>
          <small data-role="delete-message" role="status" aria-live="polite"></small>
        </div>
        <div class="tle-quick-transfer-confirm tle-quick-import-confirm" data-role="transfer-confirm" hidden>
          <p class="tle-quick-transfer-message" data-role="transfer-message"></p>
          <div class="tle-quick-transfer-actions flex-container">
            <button type="button" class="menu_button menu_button_icon" data-action="cancel-transfer">\u53D6\u6D88</button>
            <button type="button" class="menu_button menu_button_icon" data-action="confirm-transfer">\u786E\u8BA4\u5BFC\u5165</button>
          </div>
        </div>
        <div class="tle-quick-list" data-role="list"></div>
        <small class="tle-quick-status" data-role="status" role="status" aria-live="polite"></small>
      </section>
    </div>
  </section>
</div>
<section data-role="theme-scripts" class="tle-quick-chat-preview" aria-label="\u4E3B\u9898\u914D\u5957" hidden>
  <div class="flex-container alignItemsCenter">
    <button type="button" class="menu_button menu_button_icon" data-action="close-theme-scripts"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> \u8FD4\u56DE</button>
    <strong class="flex1" data-role="theme-script-title"></strong>
  </div>
  <small data-role="theme-script-wallpapers"></small>
  <div class="flex-container alignItemsCenter flexWrap">
    <strong>\u9152\u9986\u52A9\u624B\u5168\u5C40\u811A\u672C</strong>
    <button type="button" class="menu_button" data-action="toggle-theme-scripts" aria-pressed="false">\u5168\u5C40\u81EA\u52A8\u914D\u5957\uFF1A\u5173\u95ED</button>
    <button type="button" class="menu_button" data-action="refresh-theme-scripts">\u5237\u65B0</button>
  </div>
  <small data-role="theme-script-status" aria-live="polite"></small>
  <div class="tle-quick-chat-messages" data-role="theme-script-list"></div>
  <div class="flex-container alignItemsCenter">
    <button type="button" class="menu_button" data-action="save-theme-scripts">\u4FDD\u5B58\u7ED1\u5B9A</button>
    <button type="button" class="menu_button" data-action="close-theme-scripts">\u53D6\u6D88</button>
  </div>
</section>
<section data-role="chat-preview" class="tle-quick-chat-preview" aria-label="\u53EA\u8BFB\u804A\u5929\u6587\u4EF6\u9884\u89C8" hidden>
  <div class="flex-container alignItemsCenter">
    <button type="button" class="menu_button menu_button_icon" data-action="close-chat-preview" title="\u8FD4\u56DE\u8D44\u6E90\u5217\u8868"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> \u8FD4\u56DE</button>
    <strong data-role="chat-preview-title" class="flex1"></strong>
    <button type="button" class="menu_button menu_button_icon" data-action="open-chat" title="\u6253\u5F00\u804A\u5929" hidden><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> \u6253\u5F00</button>
    <button type="button" class="menu_button menu_button_icon" data-action="rename-preview-chat" title="\u91CD\u547D\u540D"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i></button>
    <button type="button" class="menu_button menu_button_icon" data-action="delete-preview-chat" title="\u5220\u9664"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
  </div>
  <small data-role="chat-preview-meta"></small>
  <div class="flex-container alignItemsCenter flexWrap" role="group" aria-label="\u9884\u89C8\u8303\u56F4">
    <button type="button" class="menu_button" data-action="chat-preview-range" data-range="first">\u5F00\u5934</button>
    <button type="button" class="menu_button" data-action="chat-preview-range" data-range="last">\u7ED3\u5C3E</button>
    <button type="button" class="menu_button" data-action="chat-preview-range" data-range="all">\u5168\u90E8</button>
  </div>
  <div data-role="chat-preview-messages" class="tle-quick-chat-messages" aria-live="polite"></div>
  <div data-role="chat-preview-pagination" class="flex-container alignItemsCenter" hidden>
    <button type="button" class="menu_button" data-action="chat-preview-prev">\u4E0A\u4E00\u9875</button>
    <small class="flex1" data-role="chat-preview-page"></small>
    <button type="button" class="menu_button" data-action="chat-preview-next">\u4E0B\u4E00\u9875</button>
  </div>
</section>
<div data-role="content-slot" hidden></div>
  `;
    const categoriesRoot = element.querySelector('[data-role="categories"]');
    const groupsRoot = element.querySelector('[data-role="groups"]');
    const groupTitle = element.querySelector('[data-role="group-title"]');
    const groupEditor = element.querySelector('[data-role="group-editor"]');
    const groupCreateRow = element.querySelector(".tle-quick-group-create-row");
    const groupName = element.querySelector('[data-role="group-name"]');
    const groupKeyword = element.querySelector('[data-role="group-keyword"]');
    const groupIcon = element.querySelector('[data-role="group-icon"]');
    const renameEditor = element.querySelector('[data-role="rename-editor"]');
    const renameInput = element.querySelector('[data-role="rename-group-name"]');
    const renameConfirmButton = element.querySelector('[data-action="confirm-rename"]');
    const groupDeleteConfirm = element.querySelector('[data-role="group-delete-confirm"]');
    const groupDeleteMessage = element.querySelector('[data-role="group-delete-message"]');
    const groupDeleteConfirmButton = element.querySelector('[data-action="confirm-delete-groups"]');
    const groupTools = element.querySelector('[data-role="group-tools"]');
    const addGroupButton = element.querySelector('[data-action="add-group"]');
    const groupSelection = element.querySelector('[data-role="group-selection"]');
    const selectedGroupName = element.querySelector('[data-role="selected-group-name"]');
    const manageGroupsButton = element.querySelector('[data-action="manage-groups"]');
    const selectedGroupCount = element.querySelector('[data-role="selected-group-count"]');
    const renameSelectedGroupButton = element.querySelector('[data-action="rename-selected-group"]');
    const deleteSelectedGroupsButton = element.querySelector('[data-action="delete-selected-groups"]');
    const autoGroupButton = element.querySelector('[data-action="auto-group"]');
    const searchInput = element.querySelector('[data-role="search"]');
    const selectionActions = element.querySelector('[data-role="selection-actions"]');
    const moveButton = element.querySelector('[data-action="toggle-move-targets"]');
    const moveTargets = element.querySelector('[data-role="move-targets"]');
    const moveDestination = element.querySelector('[data-role="move-destination"]');
    const moveMessage = element.querySelector('[data-role="move-message"]');
    let moveTargetsOpen = false;
    let moveResult = "";
    let deleteSnapshot = null;
    const selectVisibleButton = element.querySelector('[data-action="select-visible"]');
    const renameThemesButton = element.querySelector('[data-action="rename-themes"]');
    const nameEditor = element.querySelector('[data-role="theme-rename"]');
    const prefixInput = nameEditor.querySelector('[data-role="theme-prefix"]');
    const nameRows = nameEditor.querySelector('[data-role="theme-names"]');
    const applyNames = nameEditor.querySelector('[data-action="apply-theme-names"]');
    const exportButton = element.querySelector('[data-action="export-backgrounds"]');
    const deleteButton = element.querySelector('[data-action="delete"]');
    const refreshButton = element.querySelector('[data-action="refresh"]');
    const status = element.querySelector('[data-role="status"]');
    const list = element.querySelector('[data-role="list"]');
    const resourceViewSwitch = element.querySelector('[data-role="resource-view-switch"]');
    const importFile = element.querySelector('[data-role="import-file"]');
    const worldInfoToolbar = element.querySelector('[data-role="world-info-toolbar"]');
    const worldInfoFilters = worldInfoToolbar;
    const worldInfoScanButton = element.querySelector('[data-action="scan-world-info"]');
    const transferConfirm = element.querySelector('[data-role="transfer-confirm"]');
    const transferMessage = element.querySelector('[data-role="transfer-message"]');
    const transferConfirmButton = element.querySelector('[data-action="confirm-transfer"]');
    const deleteConfirm = element.querySelector('[data-role="delete-confirm"]');
    const deleteMessage = element.querySelector('[data-role="delete-message"]');
    const deleteConfirmButton = element.querySelector('[data-action="confirm-delete"]');
    const resourcePage = element.querySelector('[data-role="resource-page"]');
    const contentSlot = element.querySelector('[data-role="content-slot"]');
    const pageTabs = [...element.querySelectorAll("button[data-page]")];
    let contentPage = null;
    let contentBusy = false;
    let disposed = false;
    let currentPage = "resources";
    let category = "themes";
    let boundScriptThemes = /* @__PURE__ */ new Map(), boundWallpaperThemes = /* @__PURE__ */ new Map();
    let themeScriptsEnabled = false;
    let themeEditor = null, themeEditorGeneration = 0;
    const themePanel = element.querySelector('[data-role="theme-scripts"]');
    let themeWallpaperData = { available: false, themes: [], staleCount: 0, ambiguousCount: 0 };
    let backgroundView = "list";
    let resourceView = "list";
    let groupFilter = "all";
    let characterDirectory = "custom";
    let characterTagFilter = "all";
    let characterWorldFilter = "all";
    let characterDirectoryMeta = { tagsAvailable: false, tags: [], canEditMembership: false };
    const characterDirectoryControls = element.querySelector('[data-role="character-directory-controls"]');
    const nativeTagMode = () => category === "character" && characterDirectory === "tags" && characterDirectoryMeta.tagsAvailable;
    const worldBindingMode = () => category === "character" && characterDirectory === "world";
    let nativeTagEdit = null;
    const tagTools = element.querySelector('[data-role="native-tag-tools"]');
    const tagEditor = element.querySelector('[data-role="native-tag-editor"]');
    const tagName = tagEditor.querySelector('[data-role="native-tag-name"]');
    const tagConfirmText = tagEditor.querySelector('[data-role="native-tag-confirm-text"]');
    let characterFilter = "all";
    let worldInfoFilter = "all";
    let worldInfoMeta = resourceCatalog.getWorldInfoMeta?.() || { unloadedCount: 0 };
    let worldInfoScanBusy = false;
    let worldInfoScanProgress = "";
    let groups = resourceCatalog.readGroups();
    let resources = [];
    let loadedResourcesCategory = null;
    let chatFailures = [];
    let selected = /* @__PURE__ */ new Set();
    let busy = false;
    let listSummary = "";
    let statusMessage = "";
    let refreshQueued = false;
    let editingGroupId = null;
    let editingBackground = null;
    let editingChat = null;
    let previewState = null;
    let previewAbort = null;
    const chatPreview = element.querySelector('[data-role="chat-preview"]');
    const previewMessages = chatPreview.querySelector('[data-role="chat-preview-messages"]');
    const previewPagination = chatPreview.querySelector('[data-role="chat-preview-pagination"]');
    const previewTitle = chatPreview.querySelector('[data-role="chat-preview-title"]');
    const previewMeta = chatPreview.querySelector('[data-role="chat-preview-meta"]');
    const previewPage = chatPreview.querySelector('[data-role="chat-preview-page"]');
    let managingGroups = false;
    let selectedGroupIds = /* @__PURE__ */ new Set();
    let deletingGroupIds = [];
    let resolveTransferConfirm = null;
    let closeHandler = () => {
    };
    function moduleId() {
      if (category === "chats") return "";
      return category === "themes" ? "theme" : category;
    }
    function themeBindingGroupId(name) {
      return "theme-binding:" + encodeURIComponent(String(name || ""));
    }
    function parseThemeBindingGroupId(id) {
      const value = String(id || "");
      if (!value.startsWith("theme-binding:")) return "";
      try {
        return decodeURIComponent(value.slice("theme-binding:".length));
      } catch {
        return "";
      }
    }
    function isThemeBindingGroupFilter(id = groupFilter) {
      return category === "backgrounds" && (id === "theme-bound" || String(id || "").startsWith("theme-binding:"));
    }
    function contentScopeState(inventory) {
      return resolveOrganizerContentScopeState({
        category,
        resources,
        visibleResources: visibleResources(),
        selected,
        inventory
      });
    }
    function switchPage(page) {
      if (!["resources", "content"].includes(page) || busy || contentBusy || signal.aborted) return false;
      directory.close();
      closeChatPreview();
      closeThemeScripts();
      editingChat = null;
      currentPage = page;
      if (page !== "resources") {
        resetResourceOperation();
      }
      resourcePage.hidden = page !== "resources";
      contentSlot.hidden = page !== "content";
      if (contentPage) contentPage.element.hidden = page !== "content";
      for (const tab of pageTabs) {
        tab.setAttribute("aria-current", tab.dataset.page === page ? "page" : "false");
        tab.setAttribute("aria-selected", String(tab.dataset.page === page));
        tab.setAttribute("aria-pressed", String(tab.dataset.page === page));
        tab.classList.toggle("active", tab.dataset.page === page);
      }
      if (page === "content") {
        if (!contentPage) {
          contentPage = createOrganizerContentPage({
            host,
            signal,
            scopeState: (inventory) => contentScopeState(inventory),
            onBusy(value) {
              contentBusy = value;
              for (const tab of pageTabs) tab.disabled = value;
            }
          });
          contentSlot.append(contentPage.element);
        }
        contentPage.element.hidden = false;
        contentPage.contextChanged();
        void contentPage.activate();
      }
      return true;
    }
    function resetCategoryState(nextCategory) {
      resetResourceOperation();
      directory.close();
      closeChatPreview();
      closeThemeScripts();
      editingChat = null;
      category = nextCategory;
      editingBackground = null;
      managingGroups = false;
      selectedGroupIds.clear();
      editingGroupId = null;
      deletingGroupIds = [];
      groupCreateRow.hidden = true;
      groupSelection.hidden = true;
      renameEditor.hidden = true;
      groupDeleteConfirm.hidden = true;
      deleteConfirm.hidden = true;
      settleTransferConfirm(false);
      groupFilter = "all";
      characterFilter = "all";
      characterTagFilter = "all";
      nativeTagEdit = null;
      characterWorldFilter = "all";
      worldInfoFilter = "all";
      searchInput.value = "";
      selected.clear();
      resources = [];
      loadedResourcesCategory = null;
      chatFailures = [];
    }
    function matchesWorldInfoFilter(item, filter = worldInfoFilter) {
      const binding = item?.binding || {};
      const hasOrphan = item?.statusLabel === "\u7591\u4F3C\u5B64\u513F" || item?.statusLabel === "\u542B\u9057\u7559\u5173\u8054";
      if (filter === "bound") return Boolean(binding.bound);
      if (filter === "unbound") return !binding.bound && !binding.orphan?.length && !worldInfoMeta.unloadedCount;
      if (filter === "orphan") return hasOrphan;
      if (filter === "global") return Boolean(binding.global);
      return true;
    }
    function renderWorldInfoFilters() {
      worldInfoToolbar.hidden = category !== "worldInfo";
      worldInfoFilters.querySelectorAll('[data-action="world-filter"]').forEach((button) => button.remove());
      if (category !== "worldInfo") {
        worldInfoScanButton.hidden = true;
        return;
      }
      worldInfoMeta = resourceCatalog.getWorldInfoMeta?.() || worldInfoMeta || { unloadedCount: 0 };
      const unloadedCount = Number(worldInfoMeta.unloadedCount || 0);
      const filters = [
        ["all", "\u5168\u90E8"],
        ["bound", "\u5DF2\u7ED1\u5B9A"],
        ["unbound", "\u672A\u7ED1\u5B9A"],
        ["orphan", "\u7591\u4F3C\u5B64\u513F"],
        ["global", "\u5168\u5C40\u542F\u7528"]
      ];
      for (const [id, label] of filters) {
        const button = doc.createElement("button");
        button.type = "button";
        button.className = "menu_button interactable tle-worldbook-filter";
        button.dataset.action = "world-filter";
        button.dataset.filter = id;
        button.setAttribute("aria-pressed", String(worldInfoFilter === id));
        button.textContent = label + " \xB7 " + resources.filter((item) => matchesWorldInfoFilter(item, id)).length;
        if (id === "unbound" && unloadedCount) {
          button.title = "\u4ECD\u6709 " + unloadedCount + " \u5F20\u89D2\u8272\u5361\u672A\u52A0\u8F7D\uFF1B\u626B\u63CF\u5B8C\u6210\u524D\u4E0D\u5C06\u672A\u77E5\u7ED1\u5B9A\u8BEF\u5224\u4E3A\u672A\u7ED1\u5B9A\u3002";
        }
        worldInfoFilters.appendChild(button);
      }
      worldInfoScanButton.hidden = unloadedCount === 0;
      worldInfoScanButton.disabled = busy || worldInfoScanBusy;
      const scanLabel = worldInfoScanBusy ? "\u626B\u63CF " + worldInfoScanProgress : "\u626B\u63CF\u7ED1\u5B9A \xB7 " + unloadedCount;
      worldInfoScanButton.querySelector("span").textContent = scanLabel;
      worldInfoScanButton.title = scanLabel;
      worldInfoScanButton.setAttribute("aria-label", scanLabel);
    }
    function visibleResources() {
      const query = String(searchInput.value || "").trim().toLocaleLowerCase();
      const groupModule = moduleId();
      const themeVirtual = isThemeBindingGroupFilter();
      const selectedTheme = themeVirtual ? parseThemeBindingGroupId(groupFilter) : "";
      return resources.filter((item) => {
        if (category === "worldInfo" && !matchesWorldInfoFilter(item)) return false;
        if (category === "chats" && characterFilter !== "all" && item.avatar !== characterFilter) return false;
        if (worldBindingMode() && characterWorldFilter !== "all" && (item.worldBinding || "unknown") !== characterWorldFilter) return false;
        if (nativeTagMode() && characterTagFilter !== "all") {
          if (characterTagFilter === "untagged" ? !item.nativeTagsKnown || item.nativeTagIds?.length : !item.nativeTagIds?.includes(characterTagFilter)) return false;
        }
        if (themeVirtual && !item.themeBindings?.length) return false;
        if (selectedTheme && !item.themeBindings?.includes(selectedTheme)) return false;
        const themeCompanionFilter = category === "themes" && ["theme-script-bound", "theme-wallpaper-bound"].includes(groupFilter);
        if (themeCompanionFilter && !(groupFilter === "theme-script-bound" ? boundScriptThemes : boundWallpaperThemes).get(item.value)?.length) return false;
        if (!themeVirtual && !themeCompanionFilter && !nativeTagMode() && !worldBindingMode() && groupModule && groupFilter !== "all") {
          const assignment = resourceCatalog.assignmentFor(groups, groupModule, item.key);
          if (groupFilter === "ungrouped" ? Boolean(assignment) : assignment !== groupFilter) return false;
        }
        if (!query) return true;
        const haystack = [
          item.label,
          item.value,
          item.detail,
          item.search,
          item.chatName,
          item.characterName,
          item.fileName,
          item.preview,
          ...item.themeBindings || []
        ].filter(Boolean).join(" ").toLocaleLowerCase();
        return haystack.includes(query);
      });
    }
    function renderCategories() {
      categoriesRoot.replaceChildren();
      for (const item of CATEGORIES) {
        const button = doc.createElement("button");
        button.type = "button";
        button.className = "menu_button menu_button_icon tle-quick-tab";
        button.dataset.category = item.id;
        button.setAttribute("aria-current", category === item.id ? "page" : "false");
        button.setAttribute("aria-pressed", String(category === item.id));
        button.classList.toggle("active", category === item.id);
        const icon = doc.createElement("i");
        icon.className = item.icon;
        icon.setAttribute("aria-hidden", "true");
        const label = doc.createElement("span");
        label.className = "tle-quick-tab-label";
        label.textContent = item.label;
        button.setAttribute("aria-label", item.label);
        button.append(icon, label);
        categoriesRoot.appendChild(button);
      }
    }
    const directory = createDirectoryPicker({ element, sidebar: groupsRoot, title: groupTitle, createRow, signal });
    function renderGroupList() {
      const rows = [];
      collectGroupRows((id, label, meta, selectedState, group = null) => {
        rows.push({ id, label, meta, selectedState, group });
      });
      directory.update(rows, category === "chats", busy);
    }
    function collectGroupRows(makeRow) {
      const module = moduleId();
      groupTitle.textContent = category === "chats" ? "\u89D2\u8272" : "\u5206\u7EC4\u76EE\u5F55";
      characterDirectoryControls.hidden = category !== "character";
      for (const button of characterDirectoryControls.querySelectorAll('[data-action="character-directory"]')) {
        const active = button.dataset.source === characterDirectory;
        button.disabled = button.dataset.source === "tags" && !characterDirectoryMeta.tagsAvailable;
        button.setAttribute("aria-pressed", String(active));
        button.classList.toggle("active", active);
      }
      const tagStatus = characterDirectoryControls.querySelector('[data-role="character-tag-status"]');
      tagStatus.hidden = characterDirectoryMeta.tagsAvailable;
      tagStatus.textContent = "\u5BBF\u4E3B\u672A\u63D0\u4F9B\u539F\u751F\u6807\u7B7E\u6620\u5C04\uFF0C\u4FDD\u7559\u81EA\u5B9A\u4E49\u5206\u7EC4\u3002";
      const tagSelected = characterDirectoryMeta.tags.find((tag) => tag.id === characterTagFilter);
      tagTools.hidden = !nativeTagMode() || !characterDirectoryMeta.canEditDefinitions;
      tagTools.querySelector('[data-action="native-tag-create"]').disabled = busy;
      for (const action of ["rename", "delete"]) tagTools.querySelector('[data-action="native-tag-' + action + '"]').disabled = busy || !tagSelected;
      tagEditor.hidden = tagTools.hidden || !nativeTagEdit;
      tagName.hidden = nativeTagEdit?.action === "delete";
      tagConfirmText.hidden = nativeTagEdit?.action !== "delete";
      if (category === "chats") {
        groupTools.hidden = true;
        groupEditor.hidden = true;
        managingGroups = false;
        selectedGroupIds.clear();
        const characterMap = /* @__PURE__ */ new Map();
        for (const item of resources) {
          const id = item.avatar;
          const current = characterMap.get(id) || { label: item.characterName || id, count: 0 };
          current.count++;
          characterMap.set(id, current);
        }
        for (const failure of chatFailures) {
          const id = failure.avatar;
          if (!characterMap.has(id)) characterMap.set(id, { label: failure.characterName || id, count: 0, failed: true });
        }
        makeRow("all", "\u5168\u90E8\u89D2\u8272", resources.length + "\u4E2A", characterFilter === "all");
        for (const [id, item] of characterMap) {
          makeRow(id, item.label, item.failed ? "\u8BFB\u53D6\u5931\u8D25" : item.count + "\u4E2A", characterFilter === id);
        }
        return;
      }
      if (nativeTagMode()) {
        groupTools.hidden = true;
        groupEditor.hidden = true;
        makeRow("all", "\u5168\u90E8\u89D2\u8272", String(resources.length), characterTagFilter === "all");
        makeRow("untagged", "\u65E0\u6807\u7B7E", String(resources.filter((item) => item.nativeTagsKnown && !item.nativeTagIds?.length).length), characterTagFilter === "untagged");
        for (const tag of characterDirectoryMeta.tags) {
          makeRow(tag.id, tag.name, String(resources.filter((item) => item.nativeTagIds?.includes(tag.id)).length), characterTagFilter === tag.id);
        }
        return;
      }
      if (worldBindingMode()) {
        groupTools.hidden = true;
        groupEditor.hidden = true;
        managingGroups = false;
        selectedGroupIds.clear();
        const count = (filter) => resources.filter((item) => filter === "all" || (item.worldBinding || "unknown") === filter).length;
        makeRow("all", "\u5168\u90E8\u89D2\u8272", String(count("all")), characterWorldFilter === "all");
        makeRow("bound", "\u5DF2\u7ED1\u5B9A", String(count("bound")), characterWorldFilter === "bound");
        makeRow("unbound", "\u672A\u7ED1\u5B9A", String(count("unbound")), characterWorldFilter === "unbound");
        makeRow("unknown", "\u5F85\u6838\u5BF9", String(count("unknown")), characterWorldFilter === "unknown");
        return;
      }
      if (!module) {
        groupTools.hidden = true;
        groupEditor.hidden = true;
        managingGroups = false;
        selectedGroupIds.clear();
        return;
      }
      groupTools.hidden = false;
      addGroupButton.hidden = false;
      const groupsForModule = resourceCatalog.groupsFor(groups, module);
      selectedGroupIds = new Set([...selectedGroupIds].filter((id) => groupsForModule.some((group) => group.id === id)));
      const activeGroup = groupsForModule.find((group) => group.id === groupFilter);
      const selectedTheme = category === "backgrounds" ? parseThemeBindingGroupId(groupFilter) : "";
      const isThemeVirtual = isThemeBindingGroupFilter();
      selectedGroupName.textContent = activeGroup?.name || (groupFilter === "all" ? "\u5168\u90E8\u9879\u76EE" : groupFilter === "ungrouped" ? "\u672A\u5206\u7EC4" : groupFilter === "theme-script-bound" ? "\u5DF2\u7ED1\u5B9A\u811A\u672C" : groupFilter === "theme-wallpaper-bound" ? "\u5DF2\u7ED1\u5B9A\u80CC\u666F" : groupFilter === "theme-bound" ? "\u5DF2\u7ED1\u5B9A\u4E3B\u9898" : selectedTheme || "\u865A\u62DF\u5206\u7EC4");
      const counts = /* @__PURE__ */ new Map();
      for (const item of resources) {
        const id = resourceCatalog.assignmentFor(groups, module, item.key) || "";
        counts.set(id, (counts.get(id) || 0) + 1);
      }
      const activeGroupResourceCount = counts.get(activeGroup?.id) || 0;
      selectedGroupCount.textContent = activeGroup ? activeGroupResourceCount + " \u9879\u8D44\u6E90 \xB7 \u5DF2\u52FE\u9009 " + selectedGroupIds.size + " \u4E2A\u5206\u7EC4" : (isThemeVirtual ? "\u53EA\u8BFB\u865A\u62DF\u5206\u7EC4 \xB7 \u5DF2\u52FE\u9009 " : "\u7CFB\u7EDF\u76EE\u5F55\u89C6\u56FE \xB7 \u5DF2\u52FE\u9009 ") + selectedGroupIds.size + " \u4E2A\u81EA\u5B9A\u4E49\u5206\u7EC4";
      renameSelectedGroupButton.hidden = !managingGroups;
      deleteSelectedGroupsButton.hidden = !managingGroups;
      renameSelectedGroupButton.disabled = busy || selectedGroupIds.size !== 1;
      deleteSelectedGroupsButton.disabled = busy || selectedGroupIds.size === 0;
      autoGroupButton.disabled = busy || resources.length === 0;
      renameConfirmButton.disabled = busy || !editingGroupId;
      groupDeleteConfirmButton.disabled = busy || !deletingGroupIds.length;
      groupName.disabled = busy;
      renameInput.disabled = busy;
      groupSelection.hidden = !managingGroups;
      renameEditor.hidden = !managingGroups || !editingGroupId;
      groupDeleteConfirm.hidden = !managingGroups || !deletingGroupIds.length;
      groupEditor.hidden = !managingGroups && groupCreateRow.hidden;
      addGroupButton.setAttribute("aria-expanded", String(!groupCreateRow.hidden));
      syncManageGroupsButton();
      const assignedCount = (groupId) => counts.get(groupId) || 0;
      const ungroupedCount = assignedCount("");
      makeRow("all", "\u5168\u90E8\u9879\u76EE", String(resources.length), groupFilter === "all");
      makeRow("ungrouped", "\u672A\u5206\u7EC4", String(ungroupedCount), groupFilter === "ungrouped");
      if (category === "themes") {
        makeRow("theme-wallpaper-bound", "\u5DF2\u7ED1\u5B9A\u80CC\u666F", String(resources.filter((item) => boundWallpaperThemes.get(item.value)?.length).length), groupFilter === "theme-wallpaper-bound");
        if (themeScripts) makeRow("theme-script-bound", "\u5DF2\u7ED1\u5B9A\u811A\u672C", String(resources.filter((item) => boundScriptThemes.get(item.value)?.length).length), groupFilter === "theme-script-bound");
      }
      if (category === "backgrounds" && themeWallpaperData.available && themeWallpaperData.themes.length) {
        const themeBoundCount = resources.filter((item) => item.themeBindings?.length).length;
        makeRow("theme-bound", "\u5DF2\u7ED1\u5B9A\u4E3B\u9898", String(themeBoundCount), groupFilter === "theme-bound");
        for (const theme of themeWallpaperData.themes) {
          makeRow(
            themeBindingGroupId(theme.name),
            theme.name,
            String(theme.matchedCount),
            groupFilter === themeBindingGroupId(theme.name)
          );
        }
      }
      for (const group of groupsForModule) {
        makeRow(
          group.id,
          (group.icon ? group.icon + " " : "") + group.name,
          String(assignedCount(group.id)),
          groupFilter === group.id,
          group
        );
      }
    }
    function createRow({ id, label, meta, selectedState, group, detail }, mobile = false) {
      const row = doc.createElement("div");
      row.className = "tle-quick-filter-item";
      row.dataset.groupId = id;
      const choose = doc.createElement(mobile ? "div" : "button");
      if (mobile) {
        choose.className = "tle-directory-option";
        choose.setAttribute("role", "option");
        choose.setAttribute("aria-selected", String(selectedState));
        choose.tabIndex = -1;
      } else {
        choose.type = "button";
        choose.className = "menu_button menu_button_icon tle-quick-filter";
        choose.setAttribute("aria-pressed", String(selectedState));
        choose.classList.toggle("active", selectedState);
      }
      choose.dataset.action = category === "chats" ? "select-character" : nativeTagMode() ? "select-native-tag" : worldBindingMode() ? "select-character-world-filter" : "select-group";
      if (category === "chats") choose.dataset.characterId = id;
      else if (worldBindingMode()) choose.dataset.filter = id;
      else choose.dataset.groupId = id;
      const accessibleMeta = category === "chats" ? /^\d+个$/.test(meta) ? meta + "\u804A\u5929\u6587\u4EF6" : meta : meta ? meta + " \u9879" : "";
      choose.setAttribute("aria-label", label + (accessibleMeta ? "\uFF0C" + accessibleMeta : ""));
      choose.title = worldBindingMode() ? { all: "\u67E5\u770B\u5168\u90E8\u89D2\u8272", bound: "\u67E5\u770B\u5DF2\u7ED1\u5B9A\u4E16\u754C\u4E66\u7684\u89D2\u8272", unbound: "\u67E5\u770B\u672A\u7ED1\u5B9A\u4E16\u754C\u4E66\u7684\u89D2\u8272", unknown: "\u67E5\u770B\u7ED1\u5B9A\u72B6\u6001\u5F85\u6838\u5BF9\u7684\u89D2\u8272" }[id] || label : group ? managingGroups ? "\u67E5\u770B\u300C" + group.name + "\u300D\uFF1B\u52FE\u9009\u53F3\u4FA7\u590D\u9009\u6846\u53EF\u52A0\u5165\u6279\u91CF\u5220\u9664\u3002" : "\u67E5\u770B\u300C" + group.name + "\u300D\uFF1B\u70B9\u51FB\u300C\u7BA1\u7406\u5206\u7EC4\u300D\u53EF\u91CD\u547D\u540D\u6216\u6279\u91CF\u5220\u9664\u3002" : id === "ungrouped" ? "\u67E5\u770B\u5C1A\u672A\u5F52\u7EC4\u7684\u9879\u76EE\uFF1B\u7CFB\u7EDF\u76EE\u5F55\u4E0D\u53EF\u91CD\u547D\u540D\u6216\u5220\u9664\u3002" : "\u67E5\u770B\u5168\u90E8\u9879\u76EE\uFF1B\u7CFB\u7EDF\u76EE\u5F55\u4E0D\u53EF\u91CD\u547D\u540D\u6216\u5220\u9664\u3002";
      if (isThemeBindingGroupFilter(id)) choose.title = "\u67E5\u770B\u5DF2\u7ED1\u5B9A\u7684\u80CC\u666F\uFF0C\u7ED1\u5B9A\u5173\u7CFB\u53EA\u8BFB\u3002";
      const labelNode = doc.createElement("span");
      labelNode.className = "tle-quick-filter-label";
      labelNode.textContent = label;
      labelNode.title = label;
      if (detail && mobile) {
        const file = doc.createElement("small");
        file.textContent = detail;
        labelNode.appendChild(file);
        choose.setAttribute("aria-label", label + "\uFF0C" + detail + "\uFF0C" + accessibleMeta);
      }
      choose.appendChild(labelNode);
      if (meta) {
        const countNode = doc.createElement("small");
        countNode.className = "tle-quick-filter-count";
        countNode.textContent = meta;
        choose.appendChild(countNode);
      }
      row.appendChild(choose);
      if (group) {
        const selectLabel = doc.createElement("label");
        selectLabel.className = "tle-quick-filter-select";
        selectLabel.hidden = !managingGroups;
        const checkbox = doc.createElement("input");
        checkbox.type = "checkbox";
        checkbox.dataset.groupSelectId = group.id;
        checkbox.checked = selectedGroupIds.has(group.id);
        checkbox.disabled = busy;
        checkbox.setAttribute("aria-label", "\u9009\u62E9\u5206\u7EC4\u300C" + group.name + "\u300D\u7528\u4E8E\u6279\u91CF\u5220\u9664");
        selectLabel.appendChild(checkbox);
        row.appendChild(selectLabel);
      }
      return row;
    }
    function renderMoveTargets() {
      const module = moduleId();
      if (!module || !selected.size || busy) {
        moveTargetsOpen = false;
        moveResult = "";
      }
      const tagsMode = nativeTagMode();
      const canMove = Boolean(module && (!tagsMode || characterDirectoryMeta.canEditMembership));
      moveButton.hidden = !canMove || !selected.size;
      moveButton.disabled = !canMove || !selected.size || busy;
      moveButton.querySelector("span").textContent = tagsMode ? "\u6807\u7B7E" : "\u79FB\u52A8";
      moveButton.title = tagsMode ? "\u6DFB\u52A0\u6216\u79FB\u9664\u6807\u7B7E" : "\u79FB\u52A8\u5230\u5206\u7EC4";
      moveButton.setAttribute("aria-label", moveButton.title);
      moveButton.setAttribute("aria-expanded", String(moveTargetsOpen));
      moveButton.classList.toggle("active", moveTargetsOpen);
      moveTargets.hidden = !moveTargetsOpen;
      if (!moveTargetsOpen) return;
      if (tagsMode) {
        moveDestination.replaceChildren();
        const placeholder2 = doc.createElement("option");
        placeholder2.value = "";
        placeholder2.textContent = "\u9009\u62E9\u6807\u7B7E\u64CD\u4F5C";
        placeholder2.disabled = true;
        placeholder2.selected = true;
        moveDestination.appendChild(placeholder2);
        const entries = resources.filter((item) => selected.has(item.key));
        for (const tag of characterDirectoryMeta.tags) {
          for (const action of ["add", "remove"]) {
            const option = doc.createElement("option");
            option.value = action + ":" + tag.id;
            option.textContent = (action === "add" ? "\u6DFB\u52A0\uFF1A" : "\u79FB\u9664\uFF1A") + tag.name;
            option.disabled = action === "add" ? entries.every((item) => item.nativeTagIds?.includes(tag.id)) : entries.every((item) => !item.nativeTagIds?.includes(tag.id));
            moveDestination.appendChild(option);
          }
        }
        moveMessage.textContent = moveResult || "\u4E3A\u6240\u9009 " + selected.size + " \u4E2A\u89D2\u8272\u6DFB\u52A0\u6216\u79FB\u9664\u6807\u7B7E\uFF0C\u4E0D\u5F71\u54CD\u5176\u4ED6\u6807\u7B7E\u3002";
        return;
      }
      const available = resourceCatalog.groupsFor(groups, module);
      const groupNames = new Map(available.map((group) => [group.id, group.name]));
      const selectedKeys = [...selected];
      const sourceIds = new Set(selectedKeys.map((key) => resourceCatalog.assignmentFor(groups, module, key) || ""));
      const source = sourceIds.size === 1 ? groupNames.get([...sourceIds][0]) || "\u672A\u5206\u7EC4" : "\u591A\u4E2A\u5206\u7EC4";
      moveDestination.replaceChildren();
      const placeholder = doc.createElement("option");
      placeholder.textContent = "\u9009\u62E9\u5206\u7EC4";
      placeholder.disabled = true;
      placeholder.value = "";
      placeholder.selected = true;
      moveDestination.appendChild(placeholder);
      const destinations = [{ id: "", name: "\u672A\u5206\u7EC4" }, ...available];
      for (const group of destinations) {
        const option = doc.createElement("option");
        option.value = "group:" + group.id;
        option.textContent = (group.icon ? group.icon + " " : "") + group.name;
        option.disabled = selectedKeys.every((key) => (resourceCatalog.assignmentFor(groups, module, key) || "") === group.id);
        moveDestination.appendChild(option);
      }
      moveDestination.value = "";
      moveMessage.textContent = moveResult || "\u5C06 " + selectedKeys.length + " \u9879\u4ECE\u300C" + source + "\u300D\u79FB\u5165\u6240\u9009\u5206\u7EC4";
    }
    function resetResourceOperation() {
      closeNameEditor();
      moveTargetsOpen = false;
      moveResult = "";
      renderMoveTargets();
      cancelDeleteSelected();
    }
    function allVisibleSelected() {
      const visible = visibleResources().filter((item) => !item.disabled && !item.isCurrent);
      return selected.size > 0 && (!visible.length || visible.every((item) => selected.has(item.key)));
    }
    function renderResources() {
      const filtered = visibleResources();
      selectionActions.hidden = selected.size === 0;
      renderMoveTargets();
      const isBackgrounds = category === "backgrounds";
      const isBackgroundGrid = isBackgrounds && backgroundView === "grid";
      const view = isBackgrounds ? backgroundView : resourceView;
      list.dataset.view = view;
      list.dataset.category = category;
      for (const button of resourceViewSwitch.querySelectorAll("button[data-view]")) {
        const active = button.dataset.view === view;
        button.setAttribute("aria-pressed", String(active));
        button.classList.toggle("active", active);
        button.disabled = busy;
      }
      selectVisibleButton.disabled = busy || !filtered.some((item) => !item.disabled && !item.isCurrent);
      const fragment = doc.createDocumentFragment();
      for (const item of filtered) {
        const row = doc.createElement("div");
        row.className = "tle-quick-item";
        row.classList.toggle("tle-quick-item-worldbook", category === "worldInfo");
        row.classList.toggle("tle-quick-item-background", category === "backgrounds");
        const disabled = busy || item.disabled === true || item.isCurrent === true;
        row.setAttribute("aria-disabled", String(disabled));
        const checkbox = doc.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "tle-quick-item-check";
        checkbox.dataset.resourceKey = item.key;
        checkbox.checked = selected.has(item.key);
        checkbox.disabled = disabled;
        const copy2 = doc.createElement("div");
        copy2.className = "tle-quick-item-copy";
        copy2.title = category === "backgrounds" ? item.label || item.value || "" : item.detail || item.label || item.chatName || "";
        const name = doc.createElement("span");
        name.className = "tle-quick-item-title";
        name.textContent = (item.section ? String(item.section) + " \xB7 " : "") + (item.label || item.chatName || item.value || "\u672A\u547D\u540D\u8D44\u6E90");
        const detail = doc.createElement("small");
        detail.className = "tle-quick-item-detail";
        if (category === "chats") {
          detail.textContent = [
            item.characterName,
            item.messageCount ? item.messageCount + " \u6761\u6D88\u606F" : "",
            item.fileSize,
            item.timestamp ? new Date(item.timestamp).toLocaleString() : ""
          ].filter(Boolean).join(" \xB7 ");
        } else if (category === "backgrounds") {
          const note = item.themeBindingAmbiguous ? "\u4E3B\u9898\u7ED1\u5B9A\u6587\u4EF6\u540D\u4E0D\u552F\u4E00\uFF0C\u672A\u81EA\u52A8\u5173\u8054" : item.themeBindings?.length ? "\u7ED1\u5B9A\u4E3B\u9898\uFF1A" + item.themeBindings.join("\u3001") : "";
          if (note) {
            copy2.title += " \xB7 " + note;
            if (!isBackgroundGrid && item.themeBindingAmbiguous) detail.textContent = note;
          }
        } else {
          detail.textContent = item.detail || item.search || "";
        }
        const themeScriptCount = category === "themes" ? boundScriptThemes.get(item.value)?.length || 0 : 0;
        const themeBackgrounds = category === "themes" ? boundWallpaperThemes.get(item.value) : null;
        const linkedThemes = isBackgrounds && !item.themeBindingAmbiguous ? item.themeBindings : null;
        const hasBindings = Boolean(themeScriptCount || themeBackgrounds?.length || linkedThemes?.length);
        const statusLabel = item.statusLabel || (item.isCurrent ? "\u5F53\u524D\u804A\u5929" : item.active ? "\u6B63\u5728\u4F7F\u7528" : "");
        let titleRow;
        if (statusLabel || hasBindings && !isBackgroundGrid || category === "themes") {
          titleRow = doc.createElement("div");
          titleRow.className = "tle-quick-item-title-row";
          if (category === "themes") titleRow.classList.add("tle-resource-bindings");
          titleRow.appendChild(name);
          if (statusLabel) {
            const badge = doc.createElement("span");
            badge.className = "tle-quick-item-status is-" + (item.statusTone || "neutral");
            badge.textContent = statusLabel;
            titleRow.appendChild(badge);
          }
          if (item.binding?.global) {
            const globalBadge = doc.createElement("span");
            globalBadge.className = "tle-quick-item-status is-global";
            globalBadge.textContent = "\u5168\u5C40\u542F\u7528";
            globalBadge.title = "\u5DF2\u52A0\u5165\u5168\u5C40\u542F\u7528\u5217\u8868\uFF1B\u6B64\u72B6\u6001\u4E0E\u89D2\u8272\u5361\u7ED1\u5B9A\u76F8\u4E92\u72EC\u7ACB\u3002";
            titleRow.appendChild(globalBadge);
          }
          copy2.appendChild(titleRow);
        } else {
          copy2.appendChild(name);
        }
        if (detail.textContent) copy2.appendChild(detail);
        if (category === "chats" && item.preview) {
          const excerpt = doc.createElement("small");
          excerpt.className = "tle-quick-chat-excerpt";
          excerpt.textContent = item.preview;
          copy2.appendChild(excerpt);
        }
        if (category === "chats" && editingChat?.key === item.key) {
          const editor = doc.createElement("div");
          editor.className = "tle-quick-background-rename-row";
          const input = doc.createElement("input");
          input.type = "text";
          input.className = "text_pole";
          input.dataset.role = "chat-rename-name";
          input.value = editingChat.name;
          input.maxLength = 200;
          input.setAttribute("aria-label", "\u65B0\u804A\u5929\u6587\u4EF6\u540D");
          input.disabled = busy;
          editor.append(input, chatAction("confirm-chat-rename", "\u786E\u8BA4\u91CD\u547D\u540D", "fa-check"), chatAction("cancel-chat-rename", "\u53D6\u6D88\u91CD\u547D\u540D", "fa-xmark"));
          copy2.appendChild(editor);
        }
        if (category === "backgrounds" && editingBackground?.key === item.key) {
          const editor = doc.createElement("div");
          editor.className = "tle-quick-background-rename-row";
          editor.dataset.role = "background-rename-editor";
          const input = doc.createElement("input");
          input.type = "text";
          input.className = "text_pole";
          input.dataset.role = "background-rename-name";
          input.maxLength = Math.max(1, 240 - editingBackground.extension.length);
          input.value = editingBackground.stem;
          input.autocomplete = "off";
          input.spellcheck = false;
          input.setAttribute("aria-label", "\u65B0\u80CC\u666F\u6587\u4EF6\u540D\uFF08\u4E0D\u542B\u6269\u5C55\u540D\uFF09");
          const confirm = doc.createElement("button");
          confirm.type = "button";
          confirm.className = "menu_button menu_button_icon tle-quick-icon-action";
          confirm.dataset.action = "confirm-background-rename";
          confirm.title = "\u786E\u8BA4\u91CD\u547D\u540D";
          confirm.setAttribute("aria-label", "\u786E\u8BA4\u91CD\u547D\u540D\u80CC\u666F\u6587\u4EF6");
          const confirmIcon = doc.createElement("i");
          confirmIcon.className = "fa-solid fa-check";
          confirmIcon.setAttribute("aria-hidden", "true");
          confirm.appendChild(confirmIcon);
          const cancel = doc.createElement("button");
          cancel.type = "button";
          cancel.className = "menu_button menu_button_icon tle-quick-icon-action";
          cancel.dataset.action = "cancel-background-rename";
          cancel.title = "\u53D6\u6D88\u91CD\u547D\u540D";
          cancel.setAttribute("aria-label", "\u53D6\u6D88\u91CD\u547D\u540D\u80CC\u666F\u6587\u4EF6");
          const cancelIcon = doc.createElement("i");
          cancelIcon.className = "fa-solid fa-xmark";
          cancelIcon.setAttribute("aria-hidden", "true");
          cancel.appendChild(cancelIcon);
          editor.append(input, confirm, cancel);
          copy2.appendChild(editor);
          const extensionHint = doc.createElement("small");
          extensionHint.className = "tle-quick-item-detail";
          extensionHint.textContent = editingBackground.extension ? "\u6269\u5C55\u540D\u4FDD\u6301\u4E3A " + editingBackground.extension : "\u6B64\u6587\u4EF6\u6CA1\u6709\u6269\u5C55\u540D";
          copy2.appendChild(extensionHint);
          const referenceWarning = doc.createElement("small");
          referenceWarning.className = "tle-quick-item-detail";
          referenceWarning.textContent = "\u5176\u4ED6\u804A\u5929\u7684\u9501\u5B9A\u80CC\u666F\u548C\u7B2C\u4E09\u65B9\u300C\u4E3B\u9898\u7ED1\u5B9A\u58C1\u7EB8\u300D\u5F15\u7528\u4E0D\u4F1A\u81EA\u52A8\u66F4\u65B0\u65E7\u6587\u4EF6\u540D\uFF1B\u5982\u6709\u4F7F\u7528\uFF0C\u8BF7\u624B\u52A8\u540C\u6B65\u3002";
          copy2.appendChild(referenceWarning);
        }
        if (category === "backgrounds") {
          const previewWrap = doc.createElement("div");
          previewWrap.className = "tle-quick-avatar tle-quick-background-preview";
          previewWrap.dataset.kind = "background";
          if (item.previewUrl) {
            const preview = doc.createElement("img");
            preview.alt = "";
            preview.loading = "lazy";
            preview.decoding = "async";
            preview.setAttribute("fetchpriority", "low");
            preview.referrerPolicy = "no-referrer";
            preview.src = String(item.previewUrl);
            preview.addEventListener("error", () => {
              previewWrap.classList.add("is-fallback");
              preview.remove();
            }, { once: true });
            previewWrap.appendChild(preview);
          } else {
            previewWrap.classList.add("is-fallback");
          }
          row.append(checkbox, previewWrap);
        } else {
          row.appendChild(checkbox);
        }
        if (item.avatarKind) {
          const avatarWrap = doc.createElement("span");
          avatarWrap.className = "tle-quick-avatar";
          avatarWrap.dataset.kind = item.avatarKind;
          if (item.avatarUrl) {
            const avatar = doc.createElement("img");
            avatar.alt = "";
            avatar.loading = "lazy";
            avatar.decoding = "async";
            avatar.src = String(item.avatarUrl);
            avatar.addEventListener("error", () => {
              avatarWrap.classList.add("is-fallback");
              avatar.remove();
            }, { once: true });
            avatarWrap.appendChild(avatar);
          } else {
            avatarWrap.classList.add("is-fallback");
          }
          row.appendChild(avatarWrap);
        }
        row.appendChild(copy2);
        const backgroundActions = isBackgroundGrid ? doc.createElement("div") : null;
        if (backgroundActions) backgroundActions.className = "tle-quick-background-actions";
        const module = moduleId();
        if (nativeTagMode()) {
          const tags = characterDirectoryMeta.tags.filter((tag) => item.nativeTagIds?.includes(tag.id));
          for (const tag of tags.slice(0, 3)) {
            const chip = doc.createElement("button");
            chip.type = "button";
            chip.className = "tle-quick-group-tag";
            chip.dataset.action = "select-native-tag";
            chip.dataset.groupId = tag.id;
            chip.textContent = tag.name;
            row.appendChild(chip);
          }
        } else if (module && !worldBindingMode()) {
          const assignment = resourceCatalog.assignmentFor(groups, module, item.key);
          const assignedGroup = resourceCatalog.groupsFor(groups, module).find((group) => group.id === assignment);
          const groupLabel = assignedGroup ? (assignedGroup.icon ? assignedGroup.icon + " " : "") + assignedGroup.name : "\u672A\u5206\u7EC4";
          const groupTag = doc.createElement("button");
          groupTag.type = "button";
          groupTag.className = "tle-quick-group-tag";
          groupTag.dataset.action = "filter-resource-group";
          groupTag.dataset.groupId = assignedGroup?.id || "ungrouped";
          groupTag.textContent = groupLabel;
          groupTag.title = "\u70B9\u51FB\u67E5\u770B\u8BE5\u5206\u7EC4\u4E2D\u7684\u5168\u90E8\u9879\u76EE";
          groupTag.setAttribute("aria-label", "\u7B5B\u9009\u5206\u7EC4\uFF1A" + (assignedGroup?.name || "\u672A\u5206\u7EC4"));
          const groupParent = backgroundActions || (hasBindings || category === "themes" ? titleRow : row);
          groupParent.appendChild(groupTag);
        }
        if (category === "themes") {
          const count = themeScriptCount;
          const description = count ? "\u5DF2\u7ED1\u5B9A " + count + " \u4E2A\u811A\u672C \xB7 " + (themeScriptsEnabled ? "\u81EA\u52A8\u914D\u5957\u5F00\u542F" : "\u81EA\u52A8\u914D\u5957\u5173\u95ED") + "\uFF1B\u70B9\u51FB\u7BA1\u7406\u4E3B\u9898\u811A\u672C\u914D\u5957" : "\u5C1A\u672A\u7ED1\u5B9A\u4E3B\u9898\u811A\u672C\uFF1B\u70B9\u51FB\u6DFB\u52A0\u4E3B\u9898\u811A\u672C\u914D\u5957";
          const button = chatAction("edit-theme-scripts", description, "fa-link", item.key);
          button.classList.add("tle-quick-item-status", "tle-binding-status");
          const label = doc.createElement("span");
          label.textContent = "\u811A\u672C";
          button.appendChild(label);
          button.disabled = busy;
          titleRow.appendChild(button);
        }
        if (hasBindings) {
          const parent = backgroundActions || titleRow;
          parent.classList.add("tle-resource-bindings");
          const addBadge = (label, description) => {
            const badge = doc.createElement("span");
            badge.className = "tle-quick-item-status tle-binding-status";
            badge.title = description;
            badge.setAttribute("aria-label", description);
            const icon = doc.createElement("i");
            icon.className = "fa-solid fa-link";
            icon.setAttribute("aria-hidden", "true");
            badge.append(icon, doc.createTextNode(label));
            parent.appendChild(badge);
          };
          if (themeBackgrounds?.length) addBadge("\u80CC\u666F", "\u7ED1\u5B9A\u80CC\u666F\uFF1A" + themeBackgrounds.join("\u3001"));
          if (linkedThemes?.length) addBadge("\u4E3B\u9898", "\u7ED1\u5B9A\u4E3B\u9898\uFF1A" + linkedThemes.join("\u3001"));
        }
        if (isBackgrounds && !editingBackground && resourceManagement.readBackgroundOriginal) {
          (backgroundActions || row).append(chatAction("export-background", "\u5BFC\u51FA\u80CC\u666F\u539F\u56FE", "fa-download", item.key));
        }
        if (category === "backgrounds" && !editingBackground && !item.active && !item.disabled && typeof resourceManagement.renameBackground === "function") {
          const renameButton = doc.createElement("button");
          renameButton.type = "button";
          renameButton.className = "menu_button menu_button_icon tle-quick-icon-action";
          renameButton.dataset.action = "rename-background";
          renameButton.dataset.resourceKey = item.key;
          renameButton.title = "\u91CD\u547D\u540D\u80CC\u666F\u6587\u4EF6";
          renameButton.setAttribute("aria-label", "\u91CD\u547D\u540D\u80CC\u666F\u6587\u4EF6\uFF1A" + item.value);
          const renameIcon = doc.createElement("i");
          renameIcon.className = "fa-solid fa-pen-to-square";
          renameIcon.setAttribute("aria-hidden", "true");
          renameButton.appendChild(renameIcon);
          (backgroundActions || row).appendChild(renameButton);
        }
        if (category === "chats") {
          const actions = doc.createElement("div");
          actions.className = "tle-quick-chat-actions";
          if (resourceManagement.openCharacterChat && !editingChat) {
            actions.append(chatAction("open-chat", "\u6253\u5F00\u804A\u5929", "fa-arrow-up-right-from-square", item.key));
          }
          if (typeof resourceManagement.readCharacterChat === "function") actions.append(chatAction("preview-chat", "\u67E5\u770B\u804A\u5929\u6B63\u6587", "fa-eye", item.key));
          if (!disabled && !editingChat && typeof resourceManagement.renameCharacterChat === "function") actions.append(chatAction("rename-chat", "\u91CD\u547D\u540D\u804A\u5929\u6587\u4EF6", "fa-pen-to-square", item.key));
          row.appendChild(actions);
        }
        if (titleRow?.classList.contains("tle-resource-bindings") && !isBackgroundGrid) {
          const badges = [...titleRow.children].filter((node) => node.matches(".tle-quick-group-tag, .tle-quick-item-status"));
          if (badges.length) {
            const badgeGroup = doc.createElement("div");
            badgeGroup.className = "tle-resource-badge-group";
            badgeGroup.append(...badges);
            titleRow.appendChild(badgeGroup);
          }
        }
        if (backgroundActions?.childElementCount) row.appendChild(backgroundActions);
        fragment.appendChild(row);
      }
      list.replaceChildren(fragment);
      if (!filtered.length) {
        const empty = doc.createElement("div");
        empty.className = "tle-quick-empty";
        empty.textContent = resources.length ? "\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6CA1\u6709\u8D44\u6E90\u3002" : "\u5F53\u524D\u5206\u7C7B\u6CA1\u6709\u53EF\u7BA1\u7406\u7684\u8D44\u6E90\u3002";
        list.appendChild(empty);
      }
      const selectable = filtered.filter((item) => !item.disabled && !item.isCurrent);
      const allSelected = allVisibleSelected();
      selectVisibleButton.disabled = busy || !selectable.length && !selected.size;
      selectVisibleButton.setAttribute("aria-pressed", String(allSelected));
      selectVisibleButton.title = allSelected ? "\u6E05\u7A7A\u9009\u62E9" : "\u5168\u9009\u5F53\u524D\u7ED3\u679C";
      selectVisibleButton.setAttribute("aria-label", selectVisibleButton.title);
      selectVisibleButton.querySelector("span").textContent = allSelected ? "\u53D6\u6D88\u5168\u9009" : "\u5168\u9009";
      selectVisibleButton.querySelector("i").className = allSelected ? "fa-solid fa-square-xmark" : "fa-solid fa-list-check";
      listSummary = filtered.length + " / " + resources.length + " \u9879 \xB7 \u5DF2\u9009 " + selected.size + " \u9879" + (groupFilter === "all" ? "" : " \xB7 \u5DF2\u6309\u5206\u7EC4\u7B5B\u9009");
      if (category === "worldInfo" && worldInfoMeta.unloadedCount) {
        listSummary += " \xB7 " + worldInfoMeta.unloadedCount + " \u5F20\u89D2\u8272\u5361\u5C1A\u672A\u52A0\u8F7D\uFF0C\u4E3B\u8981\u7ED1\u5B9A\u5F85\u6838\u5BF9";
      }
      status.textContent = [listSummary, statusMessage].filter(Boolean).join(" \xB7 ");
      const deleteSupported = ["themes", "backgrounds", "chats", "character", "preset", "reasoning", "persona", "worldInfo"].includes(category);
      const selectedResources = resources.filter((item) => selected.has(item.key));
      const reservedOnly = ["preset", "reasoning"].includes(category) && selectedResources.length > 0 && selectedResources.every(
        (item) => String(item.value || "").toLocaleLowerCase() === "gui" || String(item.label || "").toLocaleLowerCase() === "gui"
      );
      renameThemesButton.hidden = category !== "themes" || !selected.size || !themeScripts?.renameThemes || !resourceCatalog.moveThemeReferences;
      renameThemesButton.disabled = busy;
      if (!selected.size || category !== "themes") closeNameEditor();
      exportButton.hidden = !isBackgrounds || !selected.size || !resourceManagement.readBackgroundOriginal;
      exportButton.disabled = busy;
      deleteButton.hidden = !deleteSupported || !selected.size;
      deleteButton.disabled = busy || !selected.size || !deleteSupported || reservedOnly;
      deleteButton.title = reservedOnly ? "GUI \u9884\u8BBE\u662F\u9152\u9986\u539F\u751F\u4FDD\u7559\u9879\uFF0C\u4E0D\u80FD\u5220\u9664\u3002" : "\u5220\u9664\u9009\u4E2D\u8D44\u6E90";
      if (deleteSnapshot && (busy || deleteSnapshot.category !== category || deleteSnapshot.keys.length !== selected.size || deleteSnapshot.keys.some((key) => !selected.has(key)))) {
        cancelDeleteSelected();
      }
    }
    function render() {
      if (disposed || signal.aborted) return;
      renderCategories();
      renderGroupList();
      renderWorldInfoFilters();
      renderResources();
      refreshButton.disabled = busy;
    }
    function setStatus(message) {
      statusMessage = String(message || "");
      status.textContent = [listSummary, statusMessage].filter(Boolean).join(" \xB7 ");
    }
    function isMobileBackgroundRename() {
      try {
        if (typeof win.matchMedia === "function") {
          return win.matchMedia("(max-width: 700px)").matches;
        }
      } catch {
      }
      return Number(win.innerWidth) <= 700;
    }
    function bindBackgroundRenamePopupViewport(popup) {
      const viewport = win.visualViewport;
      const dialog = popup?.dlg;
      if (!viewport || !dialog?.style || typeof viewport.addEventListener !== "function") {
        return () => {
        };
      }
      const update = () => {
        const height = Math.max(1, Number(viewport.height) || Number(win.innerHeight) || 1);
        const width = Math.max(1, Number(viewport.width) || Number(win.innerWidth) || 1);
        const offsetTop = Number(viewport.offsetTop) || 0;
        const maxHeight = Math.max(1, Math.floor(height - 16));
        const measuredHeight = Number(dialog.getBoundingClientRect?.().height) || Number(dialog.offsetHeight) || 0;
        const effectiveHeight = Math.min(Math.max(measuredHeight, Math.min(180, maxHeight)), maxHeight);
        dialog.style.position = "fixed";
        dialog.style.left = "50%";
        dialog.style.right = "auto";
        dialog.style.top = Math.round(offsetTop + Math.max(8, (height - effectiveHeight) / 2)) + "px";
        dialog.style.bottom = "auto";
        dialog.style.margin = "0";
        dialog.style.transform = "translateX(-50%)";
        dialog.style.maxHeight = maxHeight + "px";
        dialog.style.maxWidth = Math.max(1, Math.floor(width - 24)) + "px";
        const body = dialog.querySelector(".popup-body");
        if (body) body.style.maxHeight = Math.max(1, maxHeight - 8) + "px";
      };
      viewport.addEventListener("resize", update);
      viewport.addEventListener("scroll", update);
      win.addEventListener("resize", update);
      update();
      return () => {
        viewport.removeEventListener?.("resize", update);
        viewport.removeEventListener?.("scroll", update);
        win.removeEventListener("resize", update);
      };
    }
    async function requestBackgroundRenamePopup(editing) {
      const showNativeInputPopup = host?.showNativeInputPopup;
      if (typeof showNativeInputPopup !== "function") {
        setStatus("\u5F53\u524D Core \u672A\u63D0\u4F9B\u6574\u7406\u4FA0\u539F\u751F\u8F93\u5165\u5F39\u7A97\u80FD\u529B\uFF1B\u79FB\u52A8\u7AEF\u65E0\u6CD5\u5B89\u5168\u91CD\u547D\u540D\u80CC\u666F\u6587\u4EF6\u3002");
        return false;
      }
      const content = doc.createElement("div");
      const extensionHint = doc.createElement("p");
      extensionHint.textContent = editing.extension ? "\u6587\u4EF6\u6269\u5C55\u540D\u5C06\u4FDD\u6301\u4E3A " + editing.extension + "\u3002" : "\u6B64\u6587\u4EF6\u6CA1\u6709\u6269\u5C55\u540D\u3002";
      const referenceWarning = doc.createElement("small");
      referenceWarning.textContent = "\u5176\u4ED6\u804A\u5929\u7684\u9501\u5B9A\u80CC\u666F\u548C\u7B2C\u4E09\u65B9\u300C\u4E3B\u9898\u7ED1\u5B9A\u58C1\u7EB8\u300D\u5F15\u7528\u4E0D\u4F1A\u81EA\u52A8\u66F4\u65B0\u65E7\u6587\u4EF6\u540D\uFF1B\u5982\u6709\u4F7F\u7528\uFF0C\u8BF7\u624B\u52A8\u540C\u6B65\u3002";
      content.append(extensionHint, referenceWarning);
      let cleanupViewport = () => {
      };
      let result;
      try {
        result = await showNativeInputPopup.call(host, content, editing.stem, {
          okButton: "\u786E\u8BA4",
          cancelButton: "\u53D6\u6D88",
          placeholder: "\u65B0\u80CC\u666F\u6587\u4EF6\u540D\uFF08\u4E0D\u542B\u6269\u5C55\u540D\uFF09",
          animation: "fast",
          onOpen(popup) {
            const input = popup?.mainInput;
            if (input) {
              input.maxLength = Math.max(1, 240 - editing.extension.length);
              input.autocomplete = "off";
              input.spellcheck = false;
              input.setAttribute("aria-label", "\u65B0\u80CC\u666F\u6587\u4EF6\u540D\uFF08\u4E0D\u542B\u6269\u5C55\u540D\uFF09");
            }
            cleanupViewport = bindBackgroundRenamePopupViewport(popup);
          },
          onClose() {
            cleanupViewport();
            cleanupViewport = () => {
            };
          }
        });
      } catch (error) {
        cleanupViewport();
        setStatus("\u6253\u5F00\u80CC\u666F\u91CD\u547D\u540D\u7A97\u53E3\u5931\u8D25\uFF1A" + (error?.message || error));
        return false;
      }
      if (result == null || result === false) {
        setStatus("\u5DF2\u53D6\u6D88\u91CD\u547D\u540D\uFF0C\u6587\u4EF6\u672A\u4FEE\u6539\u3002");
        return false;
      }
      const stem = String(result).trim();
      if (!stem) {
        setStatus("\u6587\u4EF6\u540D\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        return false;
      }
      return commitBackgroundRename(editing, stem);
    }
    async function beginRenameBackground(key) {
      if (category !== "backgrounds" || busy || signal.aborted) return false;
      if (typeof resourceManagement.renameBackground !== "function") {
        setStatus("\u5F53\u524D Core \u5C1A\u672A\u63D0\u4F9B\u80CC\u666F\u91CD\u547D\u540D\u63A5\u53E3\uFF1B\u8BF7\u5148\u66F4\u65B0 Test Core\u3002");
        return false;
      }
      const item = resources.find((candidate) => candidate.key === String(key || ""));
      if (!item) {
        setStatus("\u80CC\u666F\u6587\u4EF6\u5DF2\u4E0D\u5728\u5F53\u524D\u5217\u8868\u4E2D\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
        return false;
      }
      if (item.active || item.disabled) {
        setStatus("\u5F53\u524D\u6B63\u5728\u4F7F\u7528\u7684\u80CC\u666F\u4E0D\u53EF\u91CD\u547D\u540D\uFF1B\u8BF7\u5148\u5207\u6362\u5230\u5176\u4ED6\u80CC\u666F\u3002");
        return false;
      }
      const { stem, extension } = splitBackgroundFilename(item.value);
      const editing = { key: item.key, value: item.value, stem, extension };
      if (isMobileBackgroundRename()) return requestBackgroundRenamePopup(editing);
      editingBackground = editing;
      renderResources();
      const input = list.querySelector('[data-role="background-rename-name"]');
      input?.focus();
      input?.select();
      return true;
    }
    function cancelBackgroundRename() {
      if (!editingBackground) return false;
      editingBackground = null;
      renderResources();
      setStatus("\u5DF2\u53D6\u6D88\u91CD\u547D\u540D\uFF0C\u6587\u4EF6\u672A\u4FEE\u6539\u3002");
      return true;
    }
    async function commitBackgroundRename(editing, rawStem) {
      if (!editing || busy || signal.aborted) return false;
      const stem = String(rawStem ?? "").trim();
      if (!stem) {
        setStatus("\u6587\u4EF6\u540D\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        return false;
      }
      const nextName = stem + editing.extension;
      if (nextName === editing.value) {
        if (editingBackground?.key === editing.key) {
          editingBackground = null;
          renderResources();
        }
        setStatus("\u6587\u4EF6\u540D\u6CA1\u6709\u53D8\u5316\uFF0C\u672A\u6267\u884C\u91CD\u547D\u540D\u3002");
        return false;
      }
      const item = resources.find((candidate) => candidate.key === editing.key);
      if (!item || item.active || item.disabled) {
        if (editingBackground?.key === editing.key) {
          editingBackground = null;
          renderResources();
        }
        setStatus("\u80CC\u666F\u72B6\u6001\u5DF2\u53D8\u5316\u6216\u6587\u4EF6\u5DF2\u4E0D\u5B58\u5728\uFF1B\u672A\u6267\u884C\u91CD\u547D\u540D\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002");
        return false;
      }
      editingBackground = null;
      busy = true;
      render();
      setStatus("\u6B63\u5728\u91CD\u547D\u540D\u80CC\u666F\u6587\u4EF6\u2026");
      let summary = "";
      try {
        const result = await resourceManagement.renameBackground(item, nextName, { signal });
        const module = moduleId();
        if (module) {
          const assignment = resourceCatalog.assignmentFor(groups, module, item.key);
          const next = cloneGroups(groups);
          const assignments = next.assignments[module] || {};
          delete assignments[item.key];
          if (assignment) assignments[result.newKey] = assignment;
          next.assignments[module] = assignments;
          try {
            saveGroups(next);
          } catch (error) {
            summary += "\u80CC\u666F\u5DF2\u91CD\u547D\u540D\uFF0C\u4F46\u5206\u7EC4\u5F52\u5C5E\u8FC1\u79FB\u5931\u8D25\uFF1A" + (error?.message || error) + "\u3002";
          }
        }
        selected.delete(item.key);
        summary += "\u80CC\u666F\u5DF2\u91CD\u547D\u540D\uFF1A" + editing.value + " \u2192 " + result.newName + "\u3002";
        if (result.selectorRefreshFailed) summary += "\u9152\u9986\u539F\u751F\u80CC\u666F\u9009\u62E9\u5668\u5237\u65B0\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u5237\u65B0\u80CC\u666F\u5217\u8868\u3002";
      } catch (error) {
        if (error?.name !== "AbortError") summary = "\u80CC\u666F\u91CD\u547D\u540D\u5931\u8D25\uFF1A" + (error?.message || error);
      } finally {
        busy = false;
        await refresh();
        if (summary) setStatus(summary);
      }
      return true;
    }
    async function confirmBackgroundRename() {
      const editing = editingBackground;
      if (!editing || busy || signal.aborted) return false;
      const input = list.querySelector('[data-role="background-rename-name"]');
      const stem = String(input?.value ?? "").trim();
      if (!stem) {
        setStatus("\u6587\u4EF6\u540D\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        input?.focus();
        return false;
      }
      return commitBackgroundRename(editing, stem);
    }
    function chatAction(action, title, icon, key) {
      const button = doc.createElement("button");
      button.type = "button";
      button.className = "menu_button menu_button_icon tle-quick-icon-action";
      button.dataset.action = action;
      if (key) button.dataset.resourceKey = key;
      button.title = title;
      button.setAttribute("aria-label", title);
      const image = doc.createElement("i");
      image.className = "fa-solid " + icon;
      image.setAttribute("aria-hidden", "true");
      button.appendChild(image);
      return button;
    }
    function closeThemeScripts() {
      themeEditorGeneration++;
      themeEditor = null;
      if (!themePanel.hidden) {
        themePanel.hidden = true;
        resourcePage.hidden = currentPage !== "resources";
        themePanel.querySelector('[data-role="theme-script-list"]').replaceChildren();
      }
    }
    async function openThemeScripts(key) {
      const item = resources.find((resource) => resource.key === key);
      if (!item || category !== "themes") return;
      const generation = ++themeEditorGeneration;
      themeEditor = { item, state: null, selected: /* @__PURE__ */ new Set(), loading: true };
      resourcePage.hidden = true;
      themePanel.hidden = false;
      themePanel.querySelector('[data-role="theme-script-title"]').textContent = item.label || item.value;
      themePanel.querySelector('[data-role="theme-script-wallpapers"]').textContent = "\u7ED1\u5B9A\u80CC\u666F\uFF08\u53EA\u8BFB\uFF09\uFF1A" + ((boundWallpaperThemes.get(item.value) || []).join("\u3001") || "\u65E0\u6216\u4E0D\u53EF\u8BFB\u53D6");
      const listNode = themePanel.querySelector('[data-role="theme-script-list"]');
      const statusNode = themePanel.querySelector('[data-role="theme-script-status"]');
      const toggle = themePanel.querySelector('[data-action="toggle-theme-scripts"]');
      const save = themePanel.querySelector('[data-action="save-theme-scripts"]');
      toggle.disabled = save.disabled = true;
      listNode.replaceChildren();
      statusNode.textContent = "\u6B63\u5728\u8BFB\u53D6\u5168\u5C40\u811A\u672C\u2026";
      if (!themeScripts) {
        statusNode.textContent = "\u5F53\u524D Core \u4E0D\u652F\u6301\u4E3B\u9898\u811A\u672C\u914D\u5957\uFF1B\u80CC\u666F\u4ECD\u53EF\u67E5\u770B\u3002";
        return;
      }
      try {
        const state = await themeScripts.readState();
        themeScriptsEnabled = state.enabled === true;
        let scripts = [], readError = "";
        try {
          scripts = (await themeScripts.snapshot()).scripts;
        } catch (error) {
          readError = String(error?.message || error);
        }
        if (generation !== themeEditorGeneration || signal.aborted) return;
        themeEditor = { item, state, selected: new Set(state.bindings.find((row) => row.theme === item.value)?.scripts || []), loading: false };
        toggle.textContent = "\u5168\u5C40\u81EA\u52A8\u914D\u5957\uFF1A" + (state.enabled ? "\u5F00\u542F" : "\u5173\u95ED");
        toggle.setAttribute("aria-pressed", String(state.enabled));
        toggle.disabled = Boolean(readError) && !state.enabled;
        save.disabled = false;
        const existing = new Set(scripts.map((script) => script.id));
        const rows = [...scripts, ...[...themeEditor.selected].filter((id) => !existing.has(id)).map((id) => ({ id, name: id, missing: true }))];
        for (const script of rows) {
          const row = doc.createElement("label");
          row.className = "flex-container alignItemsCenter tle-theme-script-row";
          const check = doc.createElement("input");
          check.type = "checkbox";
          check.dataset.themeScriptId = script.id;
          check.checked = themeEditor.selected.has(script.id);
          check.disabled = !check.checked && (script.excluded || script.duplicate || !script.valid || script.missing);
          const copy2 = doc.createElement("div");
          copy2.className = "flex1 tle-theme-script-copy";
          const name = doc.createElement("strong");
          name.textContent = script.name;
          const detail = doc.createElement("small");
          const stateLabel = script.missing ? "\u672A\u627E\u5230 / \u65E0\u6CD5\u8BFB\u53D6" : script.excluded ? "\u53D7\u4FDD\u62A4\u811A\u672C" : script.duplicate ? "ID \u91CD\u590D" : !script.valid ? "\u72B6\u6001\u4E0D\u53EF\u8BFB\u53D6" : script.blocked ? "\u7236\u6587\u4EF6\u5939\u672A\u542F\u7528" : script.enabled ? "\u5DF2\u542F\u7528" : "\u672A\u542F\u7528";
          detail.textContent = [script.folder || "\u5168\u5C40", stateLabel].join(" \xB7 ");
          copy2.append(name, detail);
          row.append(check, copy2);
          listNode.appendChild(row);
        }
        statusNode.textContent = readError ? "\u811A\u672C\u76EE\u5F55\u4E0D\u53EF\u7528\uFF1A" + readError + "\uFF1B\u53EF\u89E3\u9664\u5DF2\u6709\u7ED1\u5B9A\u3002" : "\u542F\u7528\u81EA\u52A8\u914D\u5957\u65F6\u4F1A\u6267\u884C\u5DF2\u6388\u6743\u811A\u672C\u7684 JavaScript\uFF1BTLE \u4E0D\u5BA1\u67E5\u7B2C\u4E09\u65B9\u811A\u672C\u3002";
      } catch (error) {
        if (generation === themeEditorGeneration) statusNode.textContent = String(error?.message || error);
      }
    }
    async function commitThemeScripts(toggleMode = false) {
      const editor = themeEditor;
      if (!editor?.state || editor.loading || !themeScripts) return;
      const statusNode = themePanel.querySelector('[data-role="theme-script-status"]');
      const previous = editor.state.bindings.find((row) => row.theme === editor.item.value)?.scripts || [];
      const selectedScripts = [...themePanel.querySelectorAll("input[data-theme-script-id]:checked")].map((input) => input.dataset.themeScriptId);
      const enabling = toggleMode && !editor.state.enabled;
      const additions = !toggleMode && selectedScripts.some((id) => !previous.includes(id));
      if ((enabling || additions) && !host.confirm("\u5F00\u542F\u4E3B\u9898\u81EA\u52A8\u914D\u5957\u4F1A\u5728\u5207\u6362\u4E3B\u9898\u65F6\u542F\u7528\u5BF9\u5E94\u7684\u9152\u9986\u52A9\u624B\u811A\u672C\uFF0C\u5E76\u6267\u884C\u5176 JavaScript\u3002\u53EA\u7ED1\u5B9A\u4F60\u4FE1\u4EFB\u7684\u811A\u672C\u3002\u662F\u5426\u6388\u6743\uFF1F")) return;
      editor.loading = true;
      try {
        if (toggleMode) {
          await themeScripts.setEnabled(!editor.state.enabled, { authorized: enabling });
        } else {
          await themeScripts.setBinding(editor.item.value, selectedScripts, { authorized: additions });
          if (additions && !(await themeScripts.readState()).enabled) {
            await themeScripts.setEnabled(true, { authorized: true });
          }
        }
        const state = await themeScripts.readState();
        themeScriptsEnabled = state.enabled === true;
        boundScriptThemes = new Map(state.bindings.map((row) => [row.theme, row.scripts]));
        if (themeEditor !== editor || signal.aborted) return;
        if (toggleMode) await openThemeScripts(editor.item.key);
        else {
          closeThemeScripts();
          render();
          setStatus("\u4E3B\u9898\u811A\u672C\u7ED1\u5B9A\u5DF2\u4FDD\u5B58\u3002");
        }
      } catch (error) {
        if (themeEditor === editor) {
          editor.loading = false;
          statusNode.textContent = "\u64CD\u4F5C\u672A\u5B8C\u5168\u5B8C\u6210\uFF1A" + String(error?.message || error) + "\uFF1B\u8BF7\u5237\u65B0\u6838\u5BF9\u5DF2\u4FDD\u5B58\u7684\u7ED1\u5B9A\u548C\u811A\u672C\u5B9E\u9645\u72B6\u6001\u3002";
        }
      }
    }
    function closeChatPreview() {
      previewAbort?.abort();
      previewAbort = null;
      previewState = null;
      if (!chatPreview.hidden) {
        chatPreview.hidden = true;
        resourcePage.hidden = currentPage !== "resources";
        previewMessages.replaceChildren();
        previewTitle.textContent = "";
        previewMeta.textContent = "";
        previewPagination.hidden = true;
      }
    }
    function renderChatPreview() {
      const state = previewState;
      if (!state) return;
      const rows = state.messages;
      const pageSize = 10;
      const pages = Math.max(1, Math.ceil(rows.length / pageSize));
      state.page = Math.min(pages - 1, Math.max(0, state.page));
      const start = state.range === "first" ? 0 : state.range === "last" ? Math.max(0, rows.length - pageSize) : state.page * pageSize;
      for (const button of chatPreview.querySelectorAll('[data-action="chat-preview-range"]')) {
        const active = button.dataset.range === state.range;
        button.setAttribute("aria-pressed", String(active));
        button.classList.toggle("active", active);
        button.disabled = state.loading || Boolean(state.error);
      }
      previewPagination.hidden = state.range !== "all" || state.loading || Boolean(state.error);
      previewPage.textContent = state.page + 1 + " / " + pages;
      chatPreview.querySelector('[data-action="chat-preview-prev"]').disabled = state.page === 0;
      chatPreview.querySelector('[data-action="chat-preview-next"]').disabled = state.page >= pages - 1;
      previewMessages.replaceChildren();
      if (state.loading || state.error || !rows.length) {
        previewMessages.textContent = state.loading ? "\u6B63\u5728\u8BFB\u53D6\u6240\u9009\u804A\u5929\u6587\u4EF6\u2026" : state.error || "\u6B64\u804A\u5929\u6CA1\u6709\u53EF\u9884\u89C8\u7684\u6D88\u606F\u3002";
        return;
      }
      const fragment = doc.createDocumentFragment();
      for (const message of rows.slice(start, start + pageSize)) {
        const row = doc.createElement("article");
        row.className = "tle-quick-chat-message";
        const heading = doc.createElement("strong");
        heading.textContent = "#" + message.index + " \xB7 " + message.name;
        const body = doc.createElement("div");
        body.className = "tle-quick-chat-message-text";
        body.textContent = message.text;
        row.append(heading, body);
        fragment.appendChild(row);
      }
      previewMessages.appendChild(fragment);
      previewMessages.scrollTop = 0;
    }
    function closeNameEditor() {
      nameEditor.hidden = true;
      if (nameRows.childElementCount) nameRows.replaceChildren();
    }
    function beginNameEditor() {
      if (category !== "themes" || !selected.size) return;
      resetResourceOperation();
      prefixInput.value = "";
      for (const item of resources.filter((row) => selected.has(row.key))) {
        const row = doc.createElement("label");
        row.className = "flex-container alignItemsCenter flexWrap";
        const original = doc.createElement("small");
        original.textContent = item.value;
        const input = doc.createElement("input");
        input.className = "text_pole flex1";
        input.value = input.defaultValue = item.value;
        input.setAttribute("aria-label", item.value + " \u7684\u65B0\u540D\u79F0");
        row.append(original, input, doc.createElement("small"));
        nameRows.append(row);
      }
      nameEditor.hidden = false;
      previewNames();
      prefixInput.focus();
    }
    function previewNames() {
      const inputs = [...nameRows.querySelectorAll("input")];
      const plan = planNames(
        inputs.map((input) => [input.defaultValue, input.value.trim()]),
        resources.map((item) => item.value),
        host.getActiveTheme()
      );
      const pairs = [];
      plan.forEach(({ from, to, reason }, i) => {
        inputs[i].nextElementSibling.textContent = reason ? "\u8DF3\u8FC7 \xB7 " + reason : "";
        if (!reason) pairs.push([from, to]);
      });
      applyNames.disabled = !pairs.length || busy;
      applyNames.textContent = "\u786E\u8BA4\u6539\u540D\uFF08" + pairs.length + "\uFF09";
      return pairs;
    }
    nameEditor.addEventListener("input", (event) => {
      if (event.target === prefixInput) {
        const prefix = prefixInput.value;
        for (const input of nameRows.querySelectorAll("input")) {
          const base = input.dataset.base ?? input.defaultValue;
          input.value = base.startsWith(prefix) ? base : prefix + base;
        }
      } else {
        const value = event.target.value;
        const prefix = prefixInput.value;
        event.target.dataset.base = value.startsWith(prefix) ? value.slice(prefix.length) : value;
      }
      previewNames();
    }, { signal });
    async function commitNames() {
      if (category !== "themes" || nameEditor.hidden || busy) return;
      const pairs = previewNames();
      if (!pairs.length) return;
      closeNameEditor();
      busy = true;
      render();
      let message;
      try {
        const result = await renameThemes(host, resourceCatalog, themeScripts, pairs, signal, setStatus);
        message = "\u5DF2\u6539\u540D " + result.count + " \u9879\u3002" + (result.kept.length ? "\u4EE5\u4E0B\u65E7\u6587\u4EF6\u4ECD\u4FDD\u7559\uFF1A" + result.kept.join("\u3001") + "\u3002" : "") + "\u8BF7\u5237\u65B0\u9152\u9986\u4EE5\u52A0\u8F7D\u65B0\u4E3B\u9898\u3002";
      } catch (error) {
        message = "\u6539\u540D\u4E2D\u6B62\uFF1A" + error.message + " \u8BF7\u5237\u65B0\u9152\u9986\u6838\u5BF9\u65B0\u65E7\u6587\u4EF6\u548C\u7ED1\u5B9A\u3002";
      } finally {
        busy = false;
      }
      if (signal.aborted) return;
      await refresh();
      setStatus(message);
    }
    async function runResourceAction(action, key) {
      if (busy || signal.aborted) return;
      const entries = resources.filter((item) => key ? item.key === key : selected.has(item.key));
      if (!entries.length) return;
      const opening = action === "open-chat";
      if (category !== (opening ? "chats" : "backgrounds")) return;
      if (opening && (!key || entries.length !== 1)) return;
      resetResourceOperation();
      busy = true;
      resourcePage.inert = true;
      chatPreview.inert = true;
      try {
        if (opening) {
          const target = entries[0];
          setStatus("\u6B63\u5728\u6253\u5F00 " + target.chatName);
          await resourceManagement.openCharacterChat(target, { signal });
          if (signal.aborted) return;
          selected.clear();
          resources = resources.map((item) => ({ ...item, isCurrent: item.key === key }));
          setStatus("");
          closeHandler();
        } else {
          await exportOriginals(host, resourceManagement, entries, signal, setStatus);
        }
      } catch (error) {
        if (signal.aborted) return;
        const message = (opening ? "\u6253\u5F00\u5931\u8D25\uFF1A" : "\u5BFC\u51FA\u5931\u8D25\uFF1A") + (error?.message || error);
        setStatus(message);
        if (opening && previewState) previewMeta.textContent = message;
      } finally {
        busy = false;
        resourcePage.inert = false;
        chatPreview.inert = false;
        if (opening && !signal.aborted) renderResources();
      }
    }
    async function openChatPreview(key) {
      if (category !== "chats" || busy || signal.aborted) return;
      const item = resources.find((candidate) => candidate.key === key);
      if (!item || typeof resourceManagement.readCharacterChat !== "function") return;
      closeChatPreview();
      const controller = new win.AbortController();
      previewAbort = controller;
      const state = { item, messages: [], range: "last", page: 0, loading: true, error: "" };
      previewState = state;
      previewTitle.textContent = item.chatName;
      previewMeta.textContent = [item.characterName, item.messageCount + " \u6761\u6D88\u606F", item.fileSize].filter(Boolean).join(" \xB7 ");
      const openButton = chatPreview.querySelector('[data-action="open-chat"]');
      openButton.hidden = !resourceManagement.openCharacterChat;
      openButton.dataset.resourceKey = key;
      chatPreview.querySelector('[data-action="rename-preview-chat"]').hidden = item.isCurrent || item.disabled || typeof resourceManagement.renameCharacterChat !== "function";
      chatPreview.querySelector('[data-action="delete-preview-chat"]').hidden = item.isCurrent || item.disabled;
      resourcePage.hidden = true;
      chatPreview.hidden = false;
      renderChatPreview();
      try {
        const messages = await resourceManagement.readCharacterChat(item, { signal: controller.signal });
        if (previewState !== state || controller.signal.aborted || signal.aborted) return;
        state.messages = messages;
      } catch (error) {
        if (previewState !== state || controller.signal.aborted || signal.aborted) return;
        state.error = "\u9884\u89C8\u8BFB\u53D6\u5931\u8D25\uFF1A" + (error?.message || error);
      } finally {
        if (previewState === state && !controller.signal.aborted && !signal.aborted) {
          state.loading = false;
          renderChatPreview();
        }
      }
    }
    function beginChatRename(key) {
      if (category !== "chats" || busy || typeof resourceManagement.renameCharacterChat !== "function") return;
      const item = resources.find((candidate) => candidate.key === key);
      if (!item || item.isCurrent || item.disabled) return;
      resetResourceOperation();
      editingChat = { key, name: item.chatName };
      renderResources();
      const input = list.querySelector('[data-role="chat-rename-name"]');
      input?.focus();
      input?.select();
    }
    function cancelChatRename() {
      editingChat = null;
      renderResources();
    }
    async function confirmChatRename() {
      if (!editingChat || busy || signal.aborted) return;
      const item = resources.find((candidate) => candidate.key === editingChat.key);
      const newName = String(list.querySelector('[data-role="chat-rename-name"]')?.value || "").trim();
      if (!item || !newName) {
        setStatus("\u804A\u5929\u6587\u4EF6\u540D\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        return;
      }
      if (newName === item.chatName) {
        cancelChatRename();
        return;
      }
      const oldScroll = list.scrollTop;
      editingChat = null;
      busy = true;
      render();
      try {
        const result = await resourceManagement.renameCharacterChat(item, newName, { signal });
        if (signal.aborted) return;
        resources = resources.map((candidate) => candidate.key === item.key ? {
          ...candidate,
          key: result.newKey,
          chatName: result.newName,
          fileName: result.newName + ".jsonl"
        } : candidate);
        if (selected.delete(item.key)) selected.add(result.newKey);
        setStatus("\u804A\u5929\u5DF2\u91CD\u547D\u540D\uFF1A" + result.oldName + " \u2192 " + result.newName + "\u3002" + result.warnings.join(" "));
      } catch (error) {
        if (!signal.aborted) setStatus("\u804A\u5929\u91CD\u547D\u540D\u5931\u8D25\uFF1A" + (error?.message || error) + "\uFF1B\u5982\u6587\u4EF6\u72B6\u6001\u5DF2\u53D8\u5316\u8BF7\u5237\u65B0\u3002");
      } finally {
        busy = false;
        if (!signal.aborted) {
          render();
          list.scrollTop = oldScroll;
        }
      }
    }
    async function refresh() {
      if (signal.aborted) return false;
      if (busy) {
        refreshQueued = true;
        return false;
      }
      closeChatPreview();
      editingChat = null;
      busy = true;
      const requestedCategory = category;
      selected.clear();
      setStatus("\u6B63\u5728\u8BFB\u53D6\u8D44\u6E90\u76EE\u5F55\u2026");
      render();
      try {
        groups = resourceCatalog.readGroups();
        if (requestedCategory === "themes") {
          const [result, scriptState, wallpapers] = await Promise.all([
            host.listThemes(),
            themeScripts ? themeScripts.readState().catch(() => null) : null,
            Promise.resolve().then(() => resourceCatalog.readThemeWallpaperBindings?.()).catch(() => null)
          ]);
          if (signal.aborted) return false;
          boundScriptThemes = new Map((scriptState?.bindings || []).map((row) => [row.theme, row.scripts]));
          themeScriptsEnabled = scriptState?.enabled === true;
          boundWallpaperThemes = new Map((wallpapers?.themes || []).map((row) => [row.name, row.filenames || []]));
          if (category !== requestedCategory) {
            refreshQueued = true;
            return false;
          }
          const active = host.getActiveTheme();
          resources = result.map((item) => ({
            ...item,
            active: item.value === active,
            isCurrent: item.value === active,
            statusLabel: item.value === active ? "\u6B63\u5728\u4F7F\u7528 \xB7 \u8BF7\u5148\u5207\u6362\u540E\u5220\u9664" : ""
          }));
          chatFailures = [];
        } else if (requestedCategory === "preset" || requestedCategory === "reasoning" || requestedCategory === "worldInfo" || requestedCategory === "character" || requestedCategory === "persona") {
          const result = await resourceCatalog.listForManagement(requestedCategory);
          if (signal.aborted) return false;
          if (category !== requestedCategory) {
            refreshQueued = true;
            return false;
          }
          resources = [...result];
          if (requestedCategory === "worldInfo") worldInfoMeta = resourceCatalog.getWorldInfoMeta?.() || worldInfoMeta;
          if (requestedCategory === "character") {
            const previousAvailable = characterDirectoryMeta.tagsAvailable;
            characterDirectoryMeta = resourceCatalog.getCharacterDirectoryMeta?.() || { tagsAvailable: false, tags: [], canEditMembership: false };
            if (!characterDirectoryMeta.tagsAvailable) characterDirectory = "custom";
            else if (!previousAvailable) characterDirectory = "tags";
            if (!["all", "untagged"].includes(characterTagFilter) && !characterDirectoryMeta.tags.some((tag) => tag.id === characterTagFilter)) characterTagFilter = "all";
          }
          chatFailures = [];
        } else if (requestedCategory === "backgrounds") {
          const [result, bindingSnapshot] = await Promise.all([
            resourceManagement.listBackgrounds({ signal }),
            Promise.resolve().then(() => resourceCatalog.readThemeWallpaperBindings?.()).catch(() => null)
          ]);
          if (signal.aborted) return false;
          if (category !== requestedCategory) {
            refreshQueued = true;
            return false;
          }
          const byFilename = /* @__PURE__ */ new Map();
          for (const item of result) {
            const list2 = byFilename.get(item.value) || [];
            list2.push(item);
            byFilename.set(item.value, list2);
          }
          const themesByFilename = /* @__PURE__ */ new Map();
          const ambiguousFilenames = /* @__PURE__ */ new Set();
          const staleFilenames = /* @__PURE__ */ new Set();
          const themeEntries = [];
          for (const theme of bindingSnapshot?.themes || []) {
            let matchedCount = 0;
            for (const filename of theme.filenames || []) {
              const matches = byFilename.get(filename) || [];
              if (matches.length === 1) {
                const names = themesByFilename.get(filename) || [];
                if (!names.includes(theme.name)) names.push(theme.name);
                themesByFilename.set(filename, names);
                matchedCount++;
              } else if (matches.length > 1) {
                ambiguousFilenames.add(filename);
              } else {
                staleFilenames.add(filename);
              }
            }
            themeEntries.push({ name: theme.name, matchedCount });
          }
          themeWallpaperData = {
            available: bindingSnapshot?.available === true,
            themes: bindingSnapshot?.available === true ? themeEntries : [],
            staleCount: staleFilenames.size,
            ambiguousCount: ambiguousFilenames.size
          };
          resources = result.map((item) => ({
            ...item,
            themeBindings: themesByFilename.get(item.value) || [],
            themeBindingAmbiguous: ambiguousFilenames.has(item.value)
          }));
          if (isThemeBindingGroupFilter(groupFilter) && (!themeWallpaperData.available || !themeWallpaperData.themes.length || groupFilter !== "theme-bound" && !themeEntries.some((t) => themeBindingGroupId(t.name) === groupFilter))) groupFilter = "all";
          chatFailures = [];
        } else {
          const result = await resourceManagement.listCharacterChatFiles({ signal });
          if (signal.aborted) return false;
          if (category !== requestedCategory) {
            refreshQueued = true;
            return false;
          }
          resources = [...result.entries];
          chatFailures = [...result.failures];
        }
        setStatus(chatFailures.length ? "\u5DF2\u8BFB\u53D6 " + resources.length + " \u4E2A\u804A\u5929\u6587\u4EF6\uFF1B" + chatFailures.length + " \u4E2A\u89D2\u8272\u8BFB\u53D6\u5931\u8D25\u3002" : "");
        loadedResourcesCategory = requestedCategory;
        render();
        return true;
      } catch (error) {
        if (category !== requestedCategory) {
          refreshQueued = true;
          return false;
        }
        if (error?.name !== "AbortError") setStatus("\u8BFB\u53D6\u5931\u8D25\uFF1A" + (error?.message || error));
        resources = [];
        chatFailures = [];
        loadedResourcesCategory = null;
        render();
        return false;
      } finally {
        busy = false;
        if (refreshQueued && !signal.aborted) {
          refreshQueued = false;
          void refresh();
        } else {
          render();
        }
      }
    }
    function saveGroups(next) {
      groups = resourceCatalog.saveGroups(next);
      render();
    }
    function syncManageGroupsButton() {
      const icon = manageGroupsButton.querySelector("i");
      if (icon) icon.className = managingGroups ? "fa-solid fa-check" : "fa-solid fa-folder-open";
      manageGroupsButton.setAttribute("aria-pressed", String(managingGroups));
      manageGroupsButton.classList.toggle("active", managingGroups);
      manageGroupsButton.title = managingGroups ? "\u5B8C\u6210\u7BA1\u7406" : "\u7BA1\u7406\u5206\u7EC4";
      manageGroupsButton.setAttribute("aria-label", manageGroupsButton.title);
    }
    function setGroupManagementMode(enabled) {
      managingGroups = Boolean(enabled);
      selectedGroupIds.clear();
      editingGroupId = null;
      deletingGroupIds = [];
      groupCreateRow.hidden = true;
      groupSelection.hidden = !managingGroups;
      renameEditor.hidden = true;
      groupDeleteConfirm.hidden = true;
      renameConfirmButton.disabled = true;
      groupDeleteConfirmButton.disabled = true;
      groupEditor.hidden = !managingGroups;
      addGroupButton.setAttribute("aria-expanded", "false");
      syncManageGroupsButton();
      renderGroupList();
    }
    function openGroupEditor() {
      setGroupManagementMode(false);
      groupName.value = "";
      groupKeyword.value = "";
      groupIcon.value = "";
      groupCreateRow.hidden = false;
      groupEditor.hidden = false;
      groupSelection.hidden = true;
      addGroupButton.setAttribute("aria-expanded", "true");
      groupName.focus();
    }
    function closeGroupEditor() {
      groupCreateRow.hidden = true;
      addGroupButton.setAttribute("aria-expanded", "false");
      groupEditor.hidden = !managingGroups;
    }
    function saveGroupEditor() {
      const name = groupName.value.trim();
      const keyword = groupKeyword.value.trim();
      const icon = groupIcon.value.trim();
      if (!name) {
        setStatus("\u5206\u7EC4\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        groupName.focus();
        return false;
      }
      const module = moduleId();
      if (!module) return false;
      const next = cloneGroups(groups);
      const list2 = next.groupsByModule[module] || (next.groupsByModule[module] = []);
      if (list2.some((item) => item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
        setStatus("\u5DF2\u7ECF\u5B58\u5728\u540C\u540D\u5206\u7EC4\uFF0C\u8BF7\u66F4\u6362\u540D\u79F0\u3002");
        groupName.focus();
        return false;
      }
      list2.push({ id: makeGroupId(win), name, keyword, icon, collapsed: false });
      closeGroupEditor();
      saveGroups(next);
      setStatus("\u5DF2\u521B\u5EFA\u5206\u7EC4\u300C" + name + "\u300D\u3002");
      return true;
    }
    function renameSelectedGroup() {
      const module = moduleId();
      const chosen = module ? resourceCatalog.groupsFor(groups, module).filter((group) => selectedGroupIds.has(group.id)) : [];
      if (chosen.length !== 1) {
        setStatus("\u91CD\u547D\u540D\u9700\u8981\u4E14\u53EA\u80FD\u9009\u62E9\u4E00\u4E2A\u81EA\u5B9A\u4E49\u5206\u7EC4\u3002");
        return false;
      }
      editingGroupId = chosen[0].id;
      renameInput.value = chosen[0].name;
      renameEditor.hidden = false;
      renameConfirmButton.disabled = busy;
      groupDeleteConfirm.hidden = true;
      renameInput.focus();
      renameInput.select();
      return true;
    }
    function saveRenameGroup() {
      const module = moduleId();
      const name = renameInput.value.trim();
      if (!module || !editingGroupId) return false;
      if (!name) {
        setStatus("\u5206\u7EC4\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        renameInput.focus();
        return false;
      }
      const next = cloneGroups(groups);
      const list2 = next.groupsByModule[module] || [];
      if (list2.some((group) => group.id !== editingGroupId && group.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
        setStatus("\u5DF2\u7ECF\u5B58\u5728\u540C\u540D\u5206\u7EC4\uFF0C\u8BF7\u66F4\u6362\u540D\u79F0\u3002");
        renameInput.focus();
        return false;
      }
      const target = list2.find((group) => group.id === editingGroupId);
      if (!target) return false;
      next.groupsByModule[module] = list2.map((group) => group.id === editingGroupId ? { ...group, name } : group);
      editingGroupId = null;
      selectedGroupIds.clear();
      renameEditor.hidden = true;
      renameConfirmButton.disabled = true;
      saveGroups(next);
      setStatus("\u5206\u7EC4\u5DF2\u91CD\u547D\u540D\u4E3A\u300C" + name + "\u300D\u3002");
      return true;
    }
    function cancelRenameGroup() {
      editingGroupId = null;
      renameEditor.hidden = true;
      renameConfirmButton.disabled = true;
      groupEditor.hidden = !managingGroups && groupCreateRow.hidden;
    }
    function beginDeleteGroups() {
      const module = moduleId();
      if (!module || !selectedGroupIds.size) {
        setStatus("\u8BF7\u5148\u52FE\u9009\u9700\u8981\u5220\u9664\u7684\u81EA\u5B9A\u4E49\u5206\u7EC4\u3002");
        return false;
      }
      const selectedGroups = resourceCatalog.groupsFor(groups, module).filter((group) => selectedGroupIds.has(group.id));
      deletingGroupIds = selectedGroups.map((group) => group.id);
      if (!deletingGroupIds.length) return false;
      const assignments = groups.assignments?.[module] || /* @__PURE__ */ Object.create(null);
      const assignedCount = Object.values(assignments).filter((id) => deletingGroupIds.includes(id)).length;
      const names = selectedGroups.slice(0, 5).map((group) => group.name).join("\u3001");
      const extra = selectedGroups.length > 5 ? " \u7B49\u53E6\u5916 " + (selectedGroups.length - 5) + " \u4E2A\u5206\u7EC4" : "";
      groupDeleteMessage.textContent = "\u786E\u8BA4\u5220\u9664 " + selectedGroups.length + " \u4E2A\u81EA\u5B9A\u4E49\u5206\u7EC4\uFF08" + names + extra + "\uFF09\uFF1F\u4E0D\u4F1A\u5220\u9664\u5176\u4E2D\u7684\u8D44\u6E90\uFF1B" + assignedCount + " \u9879\u8D44\u6E90\u5C06\u79FB\u56DE\u300C\u672A\u5206\u7EC4\u300D\u3002";
      groupDeleteConfirm.hidden = false;
      groupDeleteConfirmButton.disabled = busy;
      renameEditor.hidden = true;
      return true;
    }
    function cancelDeleteGroups() {
      deletingGroupIds = [];
      groupDeleteConfirm.hidden = true;
      groupDeleteConfirmButton.disabled = true;
    }
    function confirmDeleteGroups() {
      const module = moduleId();
      if (!module || !deletingGroupIds.length) return false;
      const result = resourceCatalog.deleteGroups(groups, module, deletingGroupIds);
      if (!result.deletedGroups.length) {
        cancelDeleteGroups();
        setStatus("\u6CA1\u6709\u53EF\u5220\u9664\u7684\u81EA\u5B9A\u4E49\u5206\u7EC4\u3002");
        return false;
      }
      if (result.deletedGroups.some((group) => group.id === groupFilter)) groupFilter = "all";
      const deletedCount = result.deletedGroups.length;
      const ungroupedCount = result.ungroupedCount;
      selectedGroupIds.clear();
      deletingGroupIds = [];
      groupDeleteConfirm.hidden = true;
      editingGroupId = null;
      renameEditor.hidden = true;
      saveGroups(result.data);
      setStatus("\u5DF2\u5220\u9664 " + deletedCount + " \u4E2A\u5206\u7EC4\uFF1B" + ungroupedCount + " \u9879\u8D44\u6E90\u5DF2\u79FB\u56DE\u672A\u5206\u7EC4\uFF0C\u8D44\u6E90\u6587\u4EF6\u672A\u5220\u9664\u3002");
      return true;
    }
    function selectVisibleResources() {
      if (allVisibleSelected()) return clearSelectedResources();
      resetResourceOperation();
      const visible = visibleResources().filter((item) => !item.disabled && !item.isCurrent);
      for (const item of visible) selected.add(item.key);
      render();
      setStatus("\u5DF2\u9009\u62E9\u5F53\u524D\u7B5B\u9009\u7ED3\u679C\u4E2D\u7684 " + visible.length + " \u9879\u8D44\u6E90\u3002");
      return visible.length > 0;
    }
    function clearSelectedResources() {
      resetResourceOperation();
      const count = selected.size;
      selected.clear();
      render();
      setStatus("\u5DF2\u6E05\u7A7A\u9009\u62E9" + (count ? "\uFF08" + count + " \u9879\uFF09" : "") + "\u3002");
      return count > 0;
    }
    function autoGroupResources2() {
      const module = moduleId();
      if (!module || busy || !resources.length) return false;
      const result = autoGroupResources({
        groups: resourceCatalog.groupsFor(groups, module),
        assignments: groups.assignments?.[module] || {},
        entries: resources.map((item) => ({
          key: item.key,
          label: item.label || item.value || item.fileName || item.chatName || ""
        })),
        createId: (name, currentGroups) => createStableResourceGroupId(name, currentGroups)
      });
      const stats = result.stats;
      if (!stats.keywordMoved && !stats.created && !stats.moved) {
        setStatus("\u6CA1\u6709\u53EF\u81EA\u52A8\u5F52\u7EC4\u7684\u65B0\u8D44\u6E90\uFF1B\u5DF2\u6709\u624B\u52A8\u5F52\u5C5E\u4FDD\u6301\u4E0D\u53D8\u3002");
        return false;
      }
      const next = cloneGroups(groups);
      next.groupsByModule[module] = result.groups.map((group) => ({ ...group }));
      next.assignments[module] = { ...result.assignments };
      groups = resourceCatalog.saveGroups(next);
      selected.clear();
      groupFilter = "all";
      setStatus("\u81EA\u52A8\u5206\u7EC4\u5B8C\u6210\uFF1A\u5173\u952E\u8BCD\u5F52\u5165 " + stats.keywordMoved + " \u9879\uFF1B\u8BC6\u522B " + stats.candidates + " \u7EC4\u5171\u540C\u524D\u7F00\uFF0C\u521B\u5EFA " + stats.created + " \u4E2A\u5206\u7EC4\uFF0C\u6309\u524D\u7F00\u5F52\u5165 " + stats.moved + " \u9879\uFF1B\u4FDD\u7559\u5DF2\u6709\u5F52\u5C5E " + stats.preserved + " \u9879\u3002");
      render();
      return true;
    }
    function settleTransferConfirm(confirmed) {
      const resolve = resolveTransferConfirm;
      resolveTransferConfirm = null;
      transferConfirm.hidden = true;
      if (resolve) resolve(Boolean(confirmed));
      return Boolean(resolve);
    }
    function confirmGroupTransfer(message, okLabel) {
      if (resolveTransferConfirm) settleTransferConfirm(false);
      resetResourceOperation();
      transferMessage.textContent = message;
      transferConfirmButton.textContent = okLabel || "\u786E\u8BA4\u5BFC\u5165";
      transferConfirm.hidden = false;
      return new Promise((resolve) => {
        resolveTransferConfirm = resolve;
      });
    }
    function beginDeleteSelected() {
      if (busy || signal.aborted) return false;
      const chosen = resources.filter((item) => selected.has(item.key) && !item.disabled && !item.isCurrent);
      if (!chosen.length) {
        setStatus("\u8BF7\u5148\u9009\u62E9\u53EF\u5220\u9664\u7684\u8D44\u6E90\u3002");
        return false;
      }
      const categoryLabels = {
        themes: "UI \u4E3B\u9898",
        backgrounds: "\u80CC\u666F\u56FE\u7247",
        chats: "\u89D2\u8272\u804A\u5929\u6587\u4EF6",
        character: "\u89D2\u8272\u5361",
        preset: "\u9884\u8BBE",
        reasoning: "\u63A8\u7406\u683C\u5F0F",
        persona: "User \u8EAB\u4EFD",
        worldInfo: "\u4E16\u754C\u4E66"
      };
      const title = categoryLabels[category] || "\u8D44\u6E90";
      const warning = category === "worldInfo" ? "\u5C06\u901A\u8FC7\u9152\u9986\u539F\u751F\u63A5\u53E3\u5220\u9664\uFF0C\u5E76\u5148\u6E05\u7406\u3001\u4FDD\u5B58\u89D2\u8272\u5361\u7684\u989D\u5916\u4E16\u754C\u4E66\u7ED1\u5B9A\uFF1B\u4E3B\u8981\u7ED1\u5B9A\u7531\u9152\u9986\u539F\u751F\u903B\u8F91\u5904\u7406\u3002" : "\u6B64\u64CD\u4F5C\u4E0D\u53EF\u64A4\u9500\u3002";
      moveTargetsOpen = false;
      moveResult = "";
      renderMoveTargets();
      deleteSnapshot = { category, keys: [...selected] };
      deleteMessage.textContent = "\u5C06\u5220\u9664 " + chosen.length + " \u9879" + title + "\u3002" + warning;
      deleteConfirmButton.textContent = "\u786E\u5B9A";
      settleTransferConfirm(false);
      deleteConfirm.hidden = false;
      deleteButton.setAttribute("aria-expanded", "true");
      deleteButton.classList.add("active");
      return true;
    }
    function cancelDeleteSelected() {
      deleteSnapshot = null;
      deleteConfirm.hidden = true;
      deleteButton.setAttribute("aria-expanded", "false");
      deleteButton.classList.remove("active");
    }
    async function importThemeManagerGroups() {
      if (moduleId() !== "theme" || busy) return false;
      let phase = "\u8BFB\u53D6\u7F8E\u5316\u7BA1\u7406\u811A\u672C\u7684\u672C\u673A\u5206\u7EC4\u6570\u636E";
      try {
        const source = resourceCatalog.readThemeManagerSource();
        phase = "\u6821\u9A8C\u5206\u7EC4\u540D\u79F0\u4E0E\u4E3B\u9898\u5F52\u5C5E";
        const converted = convertThemeManagerGroups(source);
        if (!converted.groups.length) throw new Error("Theme Manager Lite v2 \u4E2D\u6CA1\u6709\u53EF\u5BFC\u5165\u7684\u4E3B\u9898\u5206\u7EC4\u3002");
        const currentCount = resourceCatalog.groupsFor(groups, "theme").length;
        const next = cloneGroups(groups);
        next.groupsByModule.theme = converted.groups.map((group) => ({ ...group }));
        next.assignments.theme = { ...converted.assignments };
        const present = new Set(resources.map((item) => item.key));
        const missing = Object.keys(next.assignments.theme).filter((key) => !present.has(key)).length;
        const message = [
          "\u68C0\u6D4B\u5230 " + converted.groups.length + " \u4E2A Theme Manager Lite \u5206\u7EC4\u3001" + Object.keys(converted.assignments).length + " \u6761\u4E3B\u9898\u5F52\u5C5E\u3002",
          "\u786E\u8BA4\u540E\u53EA\u66FF\u6362 TLE\u300CUI \u4E3B\u9898\u300D\u5206\u7C7B\u7684 " + currentCount + " \u4E2A\u5206\u7EC4\u53CA\u5F52\u5C5E\uFF0C\u5176\u4ED6\u5206\u7C7B\u5B8C\u5168\u4E0D\u53D8\u3002",
          missing ? missing + " \u4E2A\u4E3B\u9898\u5F53\u524D\u672A\u5B89\u88C5\u6216\u4E0D\u53EF\u89C1\uFF0C\u5F52\u5C5E\u4F1A\u4FDD\u7559\uFF0C\u4E4B\u540E\u53EF\u5339\u914D\u540C\u540D\u4E3B\u9898\u3002" : "\u6240\u6709\u4E3B\u9898\u5F52\u5C5E\u5747\u80FD\u5728\u5F53\u524D\u4E3B\u9898\u5217\u8868\u4E2D\u627E\u5230\u3002",
          "\u6B64\u64CD\u4F5C\u53EA\u8BFB\u53D6 Theme Manager Lite \u6570\u636E\uFF0C\u4E0D\u4F1A\u4FEE\u6539\u6765\u6E90\u811A\u672C\u6216\u5176\u672C\u5730\u8BBE\u7F6E\u3002"
        ].join("\n");
        if (!await confirmGroupTransfer(message, "\u5BFC\u5165 UI \u4E3B\u9898\u5206\u7EC4")) return false;
        if (signal.aborted) return false;
        phase = "\u4FDD\u5B58 TLE \u7684 UI \u4E3B\u9898\u5206\u7EC4";
        groups = resourceCatalog.saveGroups(next);
        groupFilter = "all";
        selectedGroupIds.clear();
        selected.clear();
        setStatus("\u5DF2\u5BFC\u5165 " + converted.groups.length + " \u4E2A\u4E3B\u9898\u5206\u7EC4\u3001" + Object.keys(converted.assignments).length + " \u6761\u4E3B\u9898\u5F52\u5C5E\uFF1B\u5176\u4ED6\u5206\u7C7B\u672A\u6539\u53D8\u3002");
        render();
        return true;
      } catch (error) {
        setStatus("\u540C\u6B65 UI \u4E3B\u9898\u5206\u7EC4\u5931\u8D25\uFF08" + phase + "\uFF09\uFF1A" + (error?.message || error));
        return false;
      }
    }
    async function syncThemeManagerGroupsFromHeader() {
      if (busy || signal.aborted || !switchPage("resources")) return false;
      if (category !== "themes") {
        resetCategoryState("themes");
        render();
        const loaded = await refresh();
        if (!loaded || signal.aborted || category !== "themes") return false;
      } else if (loadedResourcesCategory !== "themes") {
        const loaded = await refresh();
        if (!loaded || signal.aborted || category !== "themes") return false;
      }
      return importThemeManagerGroups();
    }
    async function commitNativeTagEdit() {
      if (busy || !nativeTagMode() || !nativeTagEdit) return;
      const edit = nativeTagEdit;
      const name = tagName.value;
      busy = true;
      render();
      try {
        const next = await resourceCatalog.editCharacterTagDefinition(edit.action, edit.id, name);
        if (signal.aborted || category !== "character") return;
        resources = [...next];
        characterDirectoryMeta = resourceCatalog.getCharacterDirectoryMeta();
        if (edit.action === "delete") characterTagFilter = "all";
        nativeTagEdit = null;
        setStatus("\u539F\u751F\u6807\u7B7E\u5DF2\u66F4\u65B0\u3002");
      } catch (error) {
        if (!signal.aborted) setStatus("\u6807\u7B7E\u7BA1\u7406\u5931\u8D25\uFF1A" + (error?.message || error));
      } finally {
        busy = false;
        if (!signal.aborted) render();
      }
    }
    async function updateNativeTagMembership(action, id) {
      if (busy || !nativeTagMode() || !characterDirectoryMeta.canEditMembership || !selected.size) return;
      const keys = [...selected];
      busy = true;
      render();
      try {
        const next = await resourceCatalog.changeCharacterTagMembership(action, id, keys);
        if (signal.aborted || category !== "character") return;
        resources = [...next];
        characterDirectoryMeta = resourceCatalog.getCharacterDirectoryMeta();
        setStatus("\u5DF2\u66F4\u65B0 " + keys.length + " \u4E2A\u89D2\u8272\u7684\u539F\u751F\u6807\u7B7E\u3002");
      } catch (error) {
        if (!signal.aborted) setStatus("\u6807\u7B7E\u64CD\u4F5C\u5931\u8D25\uFF1A" + (error?.message || error));
      } finally {
        busy = false;
        if (!signal.aborted) render();
      }
    }
    function moveSelectedToGroup(groupId) {
      const module = moduleId();
      if (busy || !module || !selected.size || !moveTargetsOpen) return false;
      const target = groupId === "" ? { name: "\u672A\u5206\u7EC4" } : resourceCatalog.groupsFor(groups, module).find((group) => group.id === groupId);
      if (!target) return false;
      const keys = [...selected];
      const previous = new Set(keys.map((key) => resourceCatalog.assignmentFor(groups, module, key) || ""));
      const sourceId = [...previous][0];
      const source = previous.size === 1 ? resourceCatalog.groupsFor(groups, module).find((group) => group.id === sourceId)?.name || "\u672A\u5206\u7EC4" : "\u591A\u4E2A\u5206\u7EC4";
      let next = groups;
      for (const key of keys) next = resourceCatalog.setAssignment(next, module, key, groupId);
      moveResult = "\u5DF2\u5C06 " + keys.length + " \u9879\u4ECE\u300C" + source + "\u300D\u79FB\u5165\u300C" + target.name + "\u300D\u3002";
      saveGroups(next);
      setStatus(moveResult);
      return true;
    }
    async function scanWorldInfoBindings() {
      if (busy || signal.aborted || category !== "worldInfo") return false;
      if (typeof resourceCatalog.scanWorldInfo !== "function") {
        setStatus("\u5F53\u524D Core \u672A\u63D0\u4F9B\u5B89\u5168\u7684\u89D2\u8272\u5361\u7ED1\u5B9A\u626B\u63CF\u63A5\u53E3\u3002");
        return false;
      }
      busy = true;
      worldInfoScanBusy = true;
      worldInfoScanProgress = "";
      render();
      setStatus("\u6B63\u5728\u51C6\u5907\u4E16\u754C\u4E66\u7ED1\u5B9A\u626B\u63CF\u2026");
      try {
        const result = await resourceCatalog.scanWorldInfo({
          onProgress(progress) {
            worldInfoScanProgress = progress.current + "/" + progress.total;
            const scanLabel = "\u626B\u63CF " + worldInfoScanProgress;
            worldInfoScanButton.querySelector("span").textContent = scanLabel;
            worldInfoScanButton.title = scanLabel;
            worldInfoScanButton.setAttribute("aria-label", scanLabel);
            setStatus("\u6B63\u5728\u8BFB\u53D6\u89D2\u8272\u5361\u5143\u6570\u636E " + worldInfoScanProgress + "\u2026");
          }
        });
        if (signal.aborted || category !== "worldInfo") return false;
        resources = [...result.entries];
        worldInfoMeta = result.meta;
        selected = new Set([...selected].filter((key) => resources.some((item) => item.key === key)));
        setStatus(result.remaining ? "\u626B\u63CF\u7ED3\u675F\uFF1A\u5DF2\u8BFB\u53D6 " + result.loaded + " \u5F20\uFF0C\u4ECD\u6709 " + result.remaining + " \u5F20\u672A\u52A0\u8F7D\u3002" : "\u5DF2\u8BFB\u53D6 " + result.loaded + " \u5F20\u89D2\u8272\u5361\uFF0C\u4E3B\u8981\u4E16\u754C\u4E66\u7ED1\u5B9A\u5DF2\u91CD\u65B0\u6838\u5BF9\u3002");
        if (result.failed) setStatus((statusMessage ? statusMessage + " " : "") + "\u8BFB\u53D6\u5931\u8D25 " + result.failed + " \u5F20\u3002");
        return true;
      } catch (error) {
        if (error?.name !== "AbortError") setStatus("\u626B\u63CF\u5931\u8D25\uFF1A" + (error?.message || error));
        return false;
      } finally {
        busy = false;
        worldInfoScanBusy = false;
        worldInfoScanProgress = "";
        if (!signal.aborted) render();
      }
    }
    async function deleteSelected() {
      if (busy || signal.aborted || deleteConfirm.hidden || !deleteSnapshot || deleteSnapshot.category !== category || deleteSnapshot.keys.length !== selected.size || deleteSnapshot.keys.some((key) => !selected.has(key))) return false;
      const chosen = resources.filter((item) => selected.has(item.key) && !item.disabled && !item.isCurrent);
      if (!chosen.length) {
        cancelDeleteSelected();
        return false;
      }
      cancelDeleteSelected();
      busy = true;
      render();
      setStatus("\u6B63\u5728\u5220\u9664\u8D44\u6E90\u2026");
      let summary = "";
      let deletionResult = null;
      try {
        if (category === "themes") {
          const result = await deleteThemes2(host, chosen, { signal });
          deletionResult = result;
          summary = "\u5220\u9664\u5B8C\u6210\uFF1A\u6210\u529F " + result.successfulKeys.length + " \u4E2A\uFF0C\u5931\u8D25 " + result.failed + " \u4E2A\uFF0C\u8DF3\u8FC7 " + result.skipped + " \u4E2A\u3002";
          if (result.activeSkipped) summary += " \u6B63\u5728\u4F7F\u7528\u7684\u4E3B\u9898\u5DF2\u8DF3\u8FC7\uFF1B\u8BF7\u5148\u5207\u6362\u5230\u5176\u4ED6\u4E3B\u9898\u540E\u518D\u5220\u9664\u3002";
        } else if (category === "backgrounds") {
          const result = await resourceManagement.deleteBackgrounds(chosen, { signal });
          deletionResult = result;
          summary = "\u5220\u9664\u5B8C\u6210\uFF1A\u6210\u529F " + result.successfulKeys.length + " \u4E2A\uFF0C\u5931\u8D25 " + result.failed + " \u4E2A\uFF0C\u8DF3\u8FC7 " + result.skipped + " \u4E2A\u3002";
        } else if (category === "chats") {
          const result = await resourceManagement.deleteCharacterChats(chosen, { signal });
          deletionResult = result;
          summary = "\u5220\u9664\u5B8C\u6210\uFF1A\u6210\u529F " + result.successfulKeys.length + " \u4E2A\uFF0C\u5931\u8D25 " + result.failed.length + " \u4E2A\uFF0C\u8DF3\u8FC7 " + result.skipped + " \u4E2A\u3002";
          if (result.pointerWarnings.length) summary += " \u9ED8\u8BA4\u804A\u5929\u6307\u9488\u8B66\u544A " + result.pointerWarnings.length + " \u9879\u3002";
          if (result.failed.length) summary += " " + result.failed[0].label + "\uFF1A" + result.failed[0].message;
        } else if (["character", "preset", "reasoning", "persona", "worldInfo"].includes(category)) {
          const result = await resourceManagement.deleteQuickResources(category, chosen, { signal });
          deletionResult = result;
          summary = "\u5220\u9664\u5B8C\u6210\uFF1A\u6210\u529F " + result.successfulKeys.length + " \u4E2A\uFF0C\u5931\u8D25 " + result.failed + " \u4E2A\uFF0C\u8DF3\u8FC7 " + result.skipped + " \u4E2A\u3002";
          if (result.failures?.length) summary += " " + result.failures[0].label + "\uFF1A" + result.failures[0].message;
        } else {
          summary = "\u6B64\u5206\u7C7B\u7684\u539F\u751F\u5220\u9664\u63A5\u53E3\u5C1A\u672A\u5B8C\u6210\uFF1B\u6CA1\u6709\u6267\u884C\u4EFB\u4F55\u5220\u9664\u3002";
        }
        const groupModule = moduleId();
        const successfulKeys = Array.isArray(deletionResult?.successfulKeys) ? deletionResult.successfulKeys : [];
        if (category === "themes" && successfulKeys.length && themeScripts) {
          try {
            await themeScripts.removeThemes(chosen.filter((item) => successfulKeys.includes(item.key)).map((item) => item.value));
          } catch (error) {
            summary += " \u4E3B\u9898\u811A\u672C\u7ED1\u5B9A\u6E05\u7406\u672A\u5B8C\u5168\u5B8C\u6210\uFF1A" + String(error?.message || error);
          }
        }
        if (groupModule && successfulKeys.length) {
          const next = cloneGroups(groups);
          const assignments = next.assignments[groupModule] || {};
          for (const key of successfulKeys) delete assignments[key];
          next.assignments[groupModule] = assignments;
          try {
            saveGroups(next);
          } catch (error) {
            summary += " \u8D44\u6E90\u5DF2\u5220\u9664\uFF0C\u4F46\u5206\u7EC4\u5F52\u5C5E\u6E05\u7406\u5931\u8D25\uFF1A" + (error?.message || error);
          }
        }
      } catch (error) {
        if (error?.name !== "AbortError") summary = "\u5220\u9664\u5931\u8D25\uFF1A" + (error?.message || error);
      } finally {
        busy = false;
        deleteConfirm.hidden = true;
        await refresh();
        setStatus(summary);
      }
      return true;
    }
    function exportGroups() {
      try {
        const backup = resourceCatalog.createGroupBackup(groups, { exportedAt: (/* @__PURE__ */ new Date()).toISOString() });
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const anchor = doc.createElement("a");
        anchor.href = url;
        anchor.download = "tle-organizer-groups-v2.json";
        doc.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        setStatus("\u5206\u7EC4\u5907\u4EFD\u5DF2\u5BFC\u51FA\u3002");
      } catch (error) {
        setStatus("\u5BFC\u51FA\u5931\u8D25\uFF1A" + (error?.message || error));
      }
    }
    async function importGroups() {
      const file = importFile.files?.[0];
      importFile.value = "";
      if (!file || signal.aborted) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (signal.aborted) return;
        const normalized2 = resourceCatalog.normalizeGroupBackup(parsed);
        if (!await confirmGroupTransfer("\u5BFC\u5165\u5206\u7EC4\u5907\u4EFD\u5C06\u66FF\u6362\u5F53\u524D\u5168\u90E8\u5206\u7C7B\u7684\u5206\u7EC4\u548C\u5F52\u5C5E\uFF0C\u662F\u5426\u7EE7\u7EED\uFF1F", "\u66FF\u6362\u5168\u90E8\u5206\u7EC4")) return;
        if (signal.aborted) return;
        groups = resourceCatalog.saveGroups(normalized2);
        groupFilter = "all";
        selected.clear();
        render();
        setStatus("\u5206\u7EC4\u5907\u4EFD\u5DF2\u5BFC\u5165\u3002");
      } catch (error) {
        if (error?.name !== "AbortError") setStatus("\u5BFC\u5165\u5931\u8D25\uFF1A" + (error?.message || error));
      }
    }
    signal.addEventListener("abort", () => {
      settleTransferConfirm(false);
      cancelDeleteSelected();
    }, { once: true });
    element.addEventListener("click", (event) => {
      const button = event.target.closest?.("button[data-action],button[data-category],button[data-page],.tle-directory-option[data-action]");
      if (!button || !element.contains(button)) return;
      if (button.dataset.page) {
        switchPage(button.dataset.page);
        return;
      }
      if (button.dataset.category) {
        if (busy || category === button.dataset.category) return;
        resetCategoryState(button.dataset.category);
        render();
        void refresh();
        return;
      }
      if (busy) return;
      const action = button.dataset.action;
      directory.close();
      if (action === "edit-theme-scripts") void openThemeScripts(button.dataset.resourceKey);
      else if (action === "close-theme-scripts") {
        closeThemeScripts();
        render();
      } else if (action === "refresh-theme-scripts" && themeEditor && !themeEditor.loading) void openThemeScripts(themeEditor.item.key);
      else if (action === "toggle-theme-scripts") void commitThemeScripts(true);
      else if (action === "save-theme-scripts") void commitThemeScripts(false);
      else if (action === "close-chat-preview") closeChatPreview();
      else if (["open-chat", "export-background", "export-backgrounds"].includes(action)) void runResourceAction(action, button.dataset.resourceKey);
      else if (action === "preview-chat") void openChatPreview(button.dataset.resourceKey);
      else if (action === "chat-preview-range" && previewState) {
        previewState.range = button.dataset.range;
        previewState.page = 0;
        renderChatPreview();
      } else if (action === "chat-preview-prev" && previewState) {
        previewState.page--;
        renderChatPreview();
      } else if (action === "chat-preview-next" && previewState) {
        previewState.page++;
        renderChatPreview();
      } else if (action === "rename-preview-chat" && previewState) {
        const key = previewState.item.key;
        closeChatPreview();
        beginChatRename(key);
      } else if (action === "delete-preview-chat" && previewState) {
        const item = previewState.item;
        closeChatPreview();
        if (!item.isCurrent && !item.disabled) {
          selected.clear();
          selected.add(item.key);
          renderResources();
          beginDeleteSelected();
        }
      } else if (action === "rename-chat") beginChatRename(button.dataset.resourceKey);
      else if (action === "confirm-chat-rename") void confirmChatRename();
      else if (action === "cancel-chat-rename") cancelChatRename();
      else if (action === "close") closeHandler();
      else if (action === "refresh") void refresh();
      else if (action === "resource-view") {
        const view = button.dataset.view;
        if (["auto", "two", "list", "grid"].includes(view)) {
          if (category === "backgrounds") backgroundView = view;
          else resourceView = view;
          renderResources();
        }
      } else if (action === "rename-themes") beginNameEditor();
      else if (action === "apply-theme-names") void commitNames();
      else if (action === "cancel-theme-names") closeNameEditor();
      else if (action === "rename-background") void beginRenameBackground(button.dataset.resourceKey);
      else if (action === "confirm-background-rename") void confirmBackgroundRename();
      else if (action === "cancel-background-rename") cancelBackgroundRename();
      else if (action === "delete") {
        closeNameEditor();
        if (deleteConfirm.hidden) beginDeleteSelected();
        else cancelDeleteSelected();
      } else if (action === "confirm-delete") void deleteSelected();
      else if (action === "cancel-delete") cancelDeleteSelected();
      else if (action === "confirm-transfer") settleTransferConfirm(true);
      else if (action === "cancel-transfer") settleTransferConfirm(false);
      else if (action === "scan-world-info") void scanWorldInfoBindings();
      else if (action === "world-filter") {
        worldInfoFilter = button.dataset.filter || "all";
        selected.clear();
        render();
      } else if (action === "toggle-move-targets") {
        closeNameEditor();
        if (moduleId() && selected.size) {
          cancelDeleteSelected();
          settleTransferConfirm(false);
          moveTargetsOpen = !moveTargetsOpen;
          moveResult = "";
          renderMoveTargets();
        }
      } else if (action === "select-visible") selectVisibleResources();
      else if (action === "manage-groups") setGroupManagementMode(!managingGroups);
      else if (action === "rename-selected-group") renameSelectedGroup();
      else if (action === "delete-selected-groups") beginDeleteGroups();
      else if (action === "add-group") {
        if (groupCreateRow.hidden) openGroupEditor();
        else closeGroupEditor();
      } else if (action === "auto-group") {
        setGroupManagementMode(false);
        autoGroupResources2();
      } else if (action === "confirm-rename") saveRenameGroup();
      else if (action === "cancel-rename") cancelRenameGroup();
      else if (action === "confirm-delete-groups") confirmDeleteGroups();
      else if (action === "cancel-delete-groups") cancelDeleteGroups();
      else if (action === "import-theme-manager") void syncThemeManagerGroupsFromHeader();
      else if (action === "save-group") saveGroupEditor();
      else if (action === "cancel-group") closeGroupEditor();
      else if (action === "export") exportGroups();
      else if (action === "import") importFile.click();
      else if (action === "filter-resource-group") {
        groupFilter = button.dataset.groupId || "ungrouped";
        selected.clear();
        render();
      } else if (["native-tag-create", "native-tag-rename", "native-tag-delete"].includes(action) && nativeTagMode() && characterDirectoryMeta.canEditDefinitions) {
        const operation = action.slice("native-tag-".length);
        const tag = characterDirectoryMeta.tags.find((item) => item.id === characterTagFilter);
        if (operation !== "create" && !tag) return;
        nativeTagEdit = { action: operation, id: tag?.id || "" };
        tagName.value = operation === "rename" ? tag.name : "";
        tagConfirmText.textContent = operation === "delete" ? "\u5220\u9664\u539F\u751F\u6807\u7B7E\u300C" + tag.name + "\u300D\u53CA\u5176\u5168\u90E8\u5F52\u5C5E\uFF0C\u4E0D\u5220\u9664\u89D2\u8272\u3002" : "";
        renderGroupList();
        if (operation !== "delete") tagName.focus();
      } else if (action === "native-tag-cancel") {
        nativeTagEdit = null;
        renderGroupList();
      } else if (action === "native-tag-confirm" && nativeTagEdit && nativeTagMode()) {
        void commitNativeTagEdit();
      } else if (action === "character-directory" && category === "character") {
        if (button.dataset.source === "tags" && !characterDirectoryMeta.tagsAvailable) return;
        resetResourceOperation();
        nativeTagEdit = null;
        characterDirectory = button.dataset.source;
        selected.clear();
        managingGroups = false;
        selectedGroupIds.clear();
        render();
      } else if (action === "select-character-world-filter" && worldBindingMode()) {
        resetResourceOperation();
        characterWorldFilter = button.dataset.filter || "all";
        selected.clear();
        render();
      } else if (action === "select-native-tag" && nativeTagMode()) {
        resetResourceOperation();
        nativeTagEdit = null;
        characterTagFilter = button.dataset.groupId;
        selected.clear();
        render();
      } else if (action === "select-group") {
        groupFilter = button.dataset.groupId;
        selected.clear();
        render();
      } else if (action === "select-character") {
        characterFilter = button.dataset.characterId;
        selected.clear();
        render();
      }
    }, { signal });
    element.addEventListener("change", (event) => {
      const target = event.target;
      if (target === importFile) {
        void importGroups();
        return;
      }
      if (target === moveDestination) {
        if (nativeTagMode() && /^(add|remove):/.test(target.value)) {
          const [action, ...id] = target.value.split(":");
          void updateNativeTagMembership(action, id.join(":"));
        } else if (target.value.startsWith("group:")) moveSelectedToGroup(target.value.slice(6));
        return;
      }
      const selectedGroupId = target?.dataset?.groupSelectId;
      if (selectedGroupId) {
        if (target.checked) selectedGroupIds.add(selectedGroupId);
        else selectedGroupIds.delete(selectedGroupId);
        renderGroupList();
        return;
      }
      const key = target?.dataset?.resourceKey;
      if (key) {
        resetResourceOperation();
        if (target.checked) selected.add(key);
        else selected.delete(key);
        renderResources();
      }
    }, { signal });
    element.addEventListener("input", (event) => {
      if (event.target === searchInput) renderResources();
    }, { signal });
    element.addEventListener("keydown", (event) => {
      if (event.target?.dataset?.role === "chat-rename-name") {
        if (event.key === "Enter" && !event.repeat) {
          event.preventDefault();
          void confirmChatRename();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancelChatRename();
        }
        return;
      }
      if (event.target?.dataset?.role !== "background-rename-name") return;
      if (event.key === "Enter" && !event.repeat) {
        event.preventDefault();
        void confirmBackgroundRename();
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancelBackgroundRename();
      }
    }, { signal });
    groupName.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.repeat) {
        event.preventDefault();
        saveGroupEditor();
      }
    }, { signal });
    renameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.repeat) {
        event.preventDefault();
        saveRenameGroup();
      }
    }, { signal });
    render();
    void refresh();
    return Object.freeze({
      element,
      refresh,
      closeDirectory: directory.close,
      closeChatPreview,
      closeThemeScripts,
      setCloseHandler(handler) {
        closeHandler = typeof handler === "function" ? handler : () => {
        };
      },
      dispose() {
        if (disposed) return false;
        disposed = true;
        try {
          directory.close();
          closeChatPreview();
          closeThemeScripts();
          contentPage?.dispose();
        } finally {
          style.remove();
          element.remove();
          resources = [];
          loadedResourcesCategory = null;
          selected.clear();
          selectedGroupIds.clear();
          chatFailures = [];
        }
        return true;
      }
    });
  }

  // runtime/features/organizer/theme-script-coordinator.js
  var ids = (values) => [...new Set((Array.isArray(values) ? values : []).filter((value) => typeof value === "string" && value.trim()))];
  var text = (value) => typeof value === "string" ? value : "";
  var copy = (value) => JSON.parse(JSON.stringify(value));
  function inspectThemeScripts(trees, excludedIds = []) {
    if (!Array.isArray(trees)) throw new Error("\u5168\u5C40\u811A\u672C\u76EE\u5F55\u65E0\u6548\u3002");
    const excluded = new Set(excludedIds);
    const found = /* @__PURE__ */ new Map();
    function walk(nodes, path = [], blocked = false) {
      for (const node of nodes) {
        if (node?.type === "folder" && Array.isArray(node.scripts)) {
          walk(node.scripts, [...path, text(node.name)], blocked || node.enabled !== true);
        } else if (node?.type === "script" && text(node.id)) {
          const entry = {
            id: node.id,
            name: text(node.name) || node.id,
            folder: path.join(" / "),
            blocked,
            enabled: node.enabled === true,
            valid: typeof node.enabled === "boolean",
            excluded: excluded.has(node.id) || node.excluded === true,
            duplicate: false,
            node
          };
          if (found.has(node.id)) found.get(node.id).duplicate = true;
          else found.set(node.id, entry);
        }
      }
    }
    walk(trees);
    return found;
  }
  function normalizeThemeScriptState(raw) {
    if (raw != null && raw.schema !== 1) throw new Error("\u4E3B\u9898\u811A\u672C\u7ED1\u5B9A\u6570\u636E\u7248\u672C\u4E0D\u53D7\u652F\u6301\u3002");
    const bindings = /* @__PURE__ */ new Map();
    for (const entry of Array.isArray(raw?.bindings) ? raw.bindings : []) {
      const theme = text(entry?.theme);
      if (theme && !bindings.has(theme)) bindings.set(theme, ids(entry.scripts));
    }
    const owned = ids(raw?.owned);
    const observed = ids(raw?.observed);
    const suppressed = ids(raw?.suppressed);
    const pending = ids(raw?.pending);
    return {
      schema: 1,
      enabled: raw?.enabled === true,
      bindings: [...bindings].filter(([, scripts]) => scripts.length).map(([theme, scripts]) => ({ theme, scripts })),
      owned,
      observed,
      suppressed,
      pending
    };
  }
  function eligible(entry) {
    return entry && !entry.duplicate && !entry.excluded && entry.valid;
  }
  function planThemeScriptChanges(raw, trees, theme, excludedIds = []) {
    const state = normalizeThemeScriptState(raw);
    const entries = inspectThemeScripts(trees, excludedIds);
    const wanted = new Set(state.enabled && theme ? state.bindings.find((row) => row.theme === theme)?.scripts || [] : []);
    const owned = new Set(state.owned);
    const observed = new Set(state.observed);
    const suppressed = new Set(state.suppressed.filter((id) => wanted.has(id)));
    for (const id of state.pending) {
      owned.delete(id);
      if (wanted.has(id)) suppressed.add(id);
    }
    const changes = [];
    for (const id of [...owned]) {
      const entry = entries.get(id);
      if (!eligible(entry) || !entry.enabled) {
        owned.delete(id);
        if (wanted.has(id)) suppressed.add(id);
      } else if (!wanted.has(id)) {
        changes.push({ id, from: true, to: false });
        owned.delete(id);
      }
    }
    for (const id of wanted) {
      const entry = entries.get(id);
      if (!eligible(entry)) continue;
      if (observed.has(id) && !entry.enabled) suppressed.add(id);
      if (!entry.enabled && !entry.blocked && !suppressed.has(id)) {
        changes.push({ id, from: false, to: true });
        owned.add(id);
      }
    }
    const nextObserved = [...wanted].filter((id) => {
      const entry = entries.get(id);
      return eligible(entry) && (entry.enabled || changes.some((change) => change.id === id && change.to));
    });
    return { changes, state: {
      ...state,
      owned: [...owned],
      observed: nextObserved,
      suppressed: [...suppressed],
      pending: []
    } };
  }
  function createThemeScriptCoordinator({ readTrees, updateTrees, load, save, getTheme, excludedIds = [] }) {
    if (![readTrees, updateTrees, load, save, getTheme].every((fn) => typeof fn === "function")) {
      throw new Error("\u4E3B\u9898\u811A\u672C\u7ED1\u5B9A\u7F3A\u5C11\u5FC5\u8981\u63A5\u53E3\u3002");
    }
    let queue = Promise.resolve();
    function enqueue(task) {
      const run = queue.then(task);
      queue = run.catch(() => {
      });
      return run;
    }
    const readState = async () => normalizeThemeScriptState(await load());
    const persist = async (state) => {
      await save(copy(state));
    };
    async function reconcileInternal() {
      const state = await readState();
      if (!state.enabled && !state.owned.length && !state.pending.length) return { changes: [] };
      const theme = text(await getTheme());
      if (!theme && state.enabled) return { changes: [], deferred: true };
      const trees = await readTrees({ type: "global" });
      const plan = planThemeScriptChanges(state, trees, theme, excludedIds);
      if (!plan.changes.length) {
        if (JSON.stringify(state) !== JSON.stringify(plan.state)) await persist(plan.state);
        return { changes: [] };
      }
      await persist({ ...state, pending: plan.changes.map((change) => change.id) });
      const applied = /* @__PURE__ */ new Set();
      try {
        await updateTrees((latest) => {
          const entries = inspectThemeScripts(latest, excludedIds);
          for (const change of plan.changes) {
            const entry = entries.get(change.id);
            if (!eligible(entry) || entry.enabled !== change.from || change.to && entry.blocked) {
              throw new Error("\u811A\u672C\u72B6\u6001\u5DF2\u53D8\u5316\uFF0C\u672A\u6267\u884C\u672C\u6B21\u4E3B\u9898\u914D\u5957\u3002");
            }
          }
          for (const change of plan.changes) {
            entries.get(change.id).node.enabled = change.to;
            applied.add(change.id);
          }
          return latest;
        }, { type: "global" });
        const verified = inspectThemeScripts(await readTrees({ type: "global" }), excludedIds);
        if (applied.size !== plan.changes.length || plan.changes.some((change) => !eligible(verified.get(change.id)) || verified.get(change.id).enabled !== change.to)) {
          throw new Error("\u4E3B\u9898\u811A\u672C\u542F\u505C\u7ED3\u679C\u672A\u901A\u8FC7\u56DE\u8BFB\u9A8C\u8BC1\u3002");
        }
        await persist(plan.state);
        return { changes: plan.changes };
      } catch (error) {
        throw error;
      }
    }
    return Object.freeze({
      reconcile: () => enqueue(reconcileInternal),
      readState: () => enqueue(readState),
      snapshot: () => enqueue(async () => {
        const state = await readState();
        const entries = inspectThemeScripts(await readTrees({ type: "global" }), excludedIds);
        return { state, scripts: [...entries.values()].map(({ node, ...entry }) => entry) };
      }),
      setBinding(theme, scripts, { authorized = false } = {}) {
        return enqueue(async () => {
          const name = text(theme);
          if (!name) throw new Error("\u4E3B\u9898\u8EAB\u4EFD\u4E3A\u7A7A\u3002");
          const state = await readState();
          const selected = ids(scripts);
          const previous = state.bindings.find((row) => row.theme === name)?.scripts || [];
          const additions = selected.filter((id) => !previous.includes(id));
          if (additions.length) {
            if (!authorized) throw new Error("\u65B0\u589E\u811A\u672C\u7ED1\u5B9A\u524D\u5FC5\u987B\u786E\u8BA4\u81EA\u52A8\u6267\u884C\u6388\u6743\u3002");
            const entries = inspectThemeScripts(await readTrees({ type: "global" }), excludedIds);
            if (additions.some((id) => !eligible(entries.get(id)))) throw new Error("\u811A\u672C\u4E0D\u5B58\u5728\u3001\u8EAB\u4EFD\u91CD\u590D\u6216\u4E0D\u53EF\u7ED1\u5B9A\u3002");
          }
          state.bindings = state.bindings.filter((row) => row.theme !== name);
          if (selected.length) state.bindings.push({ theme: name, scripts: selected });
          await persist(state);
          return reconcileInternal();
        });
      },
      setEnabled(enabled, { authorized = false } = {}) {
        return enqueue(async () => {
          const state = await readState();
          if (enabled && !state.enabled && !authorized) throw new Error("\u5F00\u542F\u81EA\u52A8\u914D\u5957\u524D\u5FC5\u987B\u786E\u8BA4\u6388\u6743\u3002");
          state.enabled = enabled === true;
          await persist(state);
          return reconcileInternal();
        });
      },
      renameThemes(pairs, preview = false) {
        return enqueue(async () => {
          const state = await readState();
          const moves = new Map(pairs);
          const destinations = new Set(moves.values());
          if (state.bindings.some((row) => destinations.has(row.theme))) throw new Error("\u65B0\u540D\u79F0\u5DF2\u6709\u811A\u672C\u7ED1\u5B9A\u3002");
          let changed = false;
          for (const row of state.bindings) {
            if (!moves.has(row.theme)) continue;
            row.theme = moves.get(row.theme);
            changed = true;
          }
          if (!preview && changed) await persist(state);
        });
      },
      removeThemes(themes) {
        return enqueue(async () => {
          const state = await readState();
          const removed = new Set(ids(themes));
          state.bindings = state.bindings.filter((row) => !removed.has(row.theme));
          await persist(state);
          return reconcileInternal();
        });
      }
    });
  }

  // runtime/features/organizer/index.js
  function assertNotAborted(signal) {
    if (signal?.aborted) {
      const error = new Error("\u4E3B\u9898\u5220\u9664\u5DF2\u53D6\u6D88\u3002");
      error.name = "AbortError";
      throw error;
    }
  }
  function requireHost(host, name) {
    if (!host || typeof host[name] !== "function") throw new Error("Organizer Host Adapter \u7F3A\u5C11\u65B9\u6CD5\uFF1A" + name);
    return host[name].bind(host);
  }
  async function deleteThemes(host, selectedEntries, options = {}) {
    const listThemes = requireHost(host, "listThemes");
    const getRequestHeaders = requireHost(host, "getRequestHeaders");
    const withThemeControl = requireHost(host, "withThemeControl");
    const getActiveTheme = requireHost(host, "getActiveTheme");
    const request = requireHost(host, "fetch");
    const signal = options.signal;
    if (!Array.isArray(selectedEntries)) throw new Error("\u6240\u9009\u4E3B\u9898\u5217\u8868\u65E0\u6548\u3002");
    assertNotAborted(signal);
    const freshEntries = await listThemes();
    assertNotAborted(signal);
    if (!Array.isArray(freshEntries)) throw new Error("\u9152\u9986\u8FD4\u56DE\u7684\u4E3B\u9898\u76EE\u5F55\u65E0\u6548\u3002");
    const freshByKey = new Map(freshEntries.map((entry) => [String(entry.key), entry]));
    const chosen = [];
    let skipped = 0;
    const seen = /* @__PURE__ */ new Set();
    for (const entry of selectedEntries) {
      const key = String(entry?.key || "");
      if (!key || seen.has(key)) {
        skipped += 1;
        continue;
      }
      seen.add(key);
      const fresh = freshByKey.get(key);
      if (!fresh) {
        skipped += 1;
        continue;
      }
      chosen.push(fresh);
    }
    if (!chosen.length) {
      return Object.freeze({
        successfulKeys: Object.freeze([]),
        failed: 0,
        skipped,
        activeSkipped: 0,
        refreshed: Object.freeze(freshEntries),
        requiresReload: false
      });
    }
    const headers = getRequestHeaders();
    if (!headers || typeof headers !== "object") throw new Error("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u539F\u751F\u8BF7\u6C42\u51ED\u8BC1\uFF0C\u672A\u6267\u884C\u4E3B\u9898\u5220\u9664\u3002");
    const successful = /* @__PURE__ */ new Set();
    let failed = 0;
    let activeSkipped = 0;
    for (const entry of chosen) {
      assertNotAborted(signal);
      const name = String(entry.value || "");
      if (!name) {
        skipped += 1;
        continue;
      }
      try {
        if (String(getActiveTheme() || "") === name) {
          skipped += 1;
          activeSkipped += 1;
          continue;
        }
        const response = await request("/api/themes/delete", {
          method: "POST",
          headers,
          body: JSON.stringify({ name }),
          cache: "no-cache",
          signal
        });
        if (!response?.ok) {
          failed += 1;
          continue;
        }
        withThemeControl((select) => {
          if (!select || !select.options) {
            throw new Error("\u4E3B\u9898\u5220\u9664\u540E\u65E0\u6CD5\u8BBF\u95EE\u539F\u751F\u4E3B\u9898\u63A7\u4EF6\u3002");
          }
          const option = [...select.options].find((item) => item.value === name);
          if (option) option.remove();
        });
        successful.add(String(entry.key));
      } catch (error) {
        if (error?.name === "AbortError") throw error;
        failed += 1;
      }
    }
    assertNotAborted(signal);
    const refreshed = await listThemes();
    assertNotAborted(signal);
    if (!Array.isArray(refreshed)) throw new Error("\u4E3B\u9898\u5220\u9664\u540E\u5237\u65B0\u76EE\u5F55\u5931\u8D25\u3002");
    const remainingKeys = new Set(refreshed.map((entry) => String(entry.key)));
    const successfulKeys = [...successful].filter((key) => !remainingKeys.has(key));
    failed += successful.size - successfulKeys.length;
    return Object.freeze({
      successfulKeys: Object.freeze(successfulKeys),
      failed,
      skipped,
      activeSkipped,
      refreshed: Object.freeze(refreshed),
      requiresReload: false
    });
  }
  var ORGANIZER_PACKAGE = Object.freeze({
    id: "organizer",
    apiVersion: 3,
    dependencies: Object.freeze([]),
    description: "Organizer uses Core services and explicit host capabilities; it does not call another feature package."
  });
  function createOrganizerWorkspace(options = {}) {
    const hostDocument = options.hostDocument;
    const surfaceCoordinator = options.surfaceCoordinator;
    const router = options.router;
    const navigationRegistry = options.navigationRegistry;
    const element = options.element;
    if (!hostDocument?.querySelector || !surfaceCoordinator || typeof surfaceCoordinator.register !== "function" || typeof surfaceCoordinator.acquireExclusive !== "function" || !router || typeof router.register !== "function" || !navigationRegistry || typeof navigationRegistry.register !== "function" || !element || element.nodeType !== 1) {
      throw new Error("Organizer Workspace \u7F3A\u5C11\u5BBF\u4E3B\u6587\u6863\u3001Core UI service \u6216\u5DE5\u4F5C\u533A DOM\u3002");
    }
    const holder = hostDocument.getElementById("top-settings-holder");
    if (!holder) throw new Error("Organizer Workspace \u672A\u627E\u5230\u539F\u751F #top-settings-holder\u3002");
    let unregisterSurface;
    let unregisterRoute;
    let unregisterNavigation;
    let drawer = null;
    let toggle = null;
    let lease = null;
    let disposed = false;
    element.classList.add("drawer-content", "closedDrawer");
    element.setAttribute("aria-hidden", "true");
    element.hidden = true;
    function setToggleExpanded(value) {
      toggle?.setAttribute("aria-expanded", String(Boolean(value)));
      const icon = toggle?.querySelector(":scope > .drawer-icon");
      icon?.classList.toggle("openIcon", Boolean(value));
      icon?.classList.toggle("closedIcon", !value);
    }
    function isDrawerOpen() {
      return element.isConnected && element.parentElement === drawer && !element.hidden && element.classList.contains("openDrawer") && !element.classList.contains("closedDrawer") && element.style.display !== "none";
    }
    function ensureDrawerMount() {
      const next = holder.querySelector(':scope > .drawer[data-nav-id="organizer"]');
      const nextToggle = next?.querySelector(":scope > .drawer-toggle") || null;
      if (drawer === next && toggle === nextToggle && next && element.parentElement === next) return true;
      if (drawer || lease) close();
      drawer = next;
      toggle = nextToggle;
      if (!drawer || !toggle) return false;
      toggle.setAttribute("aria-controls", element.id || "tle-organizer-panel");
      setToggleExpanded(false);
      drawer.appendChild(element);
      return true;
    }
    const Observer = hostDocument.defaultView?.MutationObserver;
    const drawerObserver = typeof Observer === "function" ? new Observer((records) => {
      if (disposed) return;
      if (records.some((record) => record.target === holder && record.type === "childList")) {
        ensureDrawerMount();
      }
      if (lease && !lease.released && !isDrawerOpen()) close();
    }) : null;
    function open() {
      if (disposed) throw new Error("Organizer Workspace \u5DF2\u9500\u6BC1\u3002");
      if (!ensureDrawerMount()) return false;
      if (lease?.released) lease = null;
      try {
        if (!lease || lease.released) {
          lease = surfaceCoordinator.acquireExclusive("organizer", {
            preserve: ["top-bar", "navigation", "information-station", "quick-switch"]
          });
        }
        element.hidden = false;
        if (element.style.display === "none") element.style.removeProperty("display");
        element.classList.add("openDrawer");
        element.classList.remove("closedDrawer");
        element.setAttribute("aria-hidden", "false");
        setToggleExpanded(true);
        return true;
      } catch (error) {
        element.hidden = true;
        element.classList.remove("openDrawer");
        element.classList.add("closedDrawer");
        element.setAttribute("aria-hidden", "true");
        setToggleExpanded(false);
        try {
          if (lease && !lease.released) lease.release();
        } catch {
        }
        lease = null;
        throw error;
      }
    }
    function close() {
      options.onClose?.();
      const wasOpen = !element.hidden || Boolean(lease && !lease.released);
      element.hidden = true;
      element.classList.remove("openDrawer");
      element.classList.add("closedDrawer");
      element.setAttribute("aria-hidden", "true");
      setToggleExpanded(false);
      try {
        if (lease && !lease.released) lease.release();
      } catch {
      }
      lease = null;
      return wasOpen;
    }
    function dispose() {
      if (disposed) return false;
      close();
      drawerObserver?.disconnect();
      element.remove();
      unregisterNavigation?.();
      unregisterRoute?.();
      unregisterSurface?.();
      disposed = true;
      return true;
    }
    try {
      unregisterSurface = surfaceCoordinator.register("organizer", element);
      unregisterRoute = router.register("organizer", () => {
        if (!ensureDrawerMount()) return false;
        return isDrawerOpen() ? close() : open();
      });
      unregisterNavigation = navigationRegistry.register({
        id: "organizer",
        label: "\u6574\u7406\u4FA0",
        icon: "fa-solid fa-layer-group",
        routeId: "organizer",
        order: 100,
        placement: "before-info"
      });
      if (!ensureDrawerMount()) {
        throw new Error("Organizer Workspace \u672A\u627E\u5230\u5BFC\u822A\u6A21\u5757\u521B\u5EFA\u7684\u539F\u751F\u6574\u7406\u4FA0 Drawer\u3002");
      }
      drawerObserver?.observe(element, { attributes: true, attributeFilter: ["class", "hidden", "style"] });
      drawerObserver?.observe(holder, { childList: true });
    } catch (error) {
      drawerObserver?.disconnect();
      element.remove();
      unregisterNavigation?.();
      unregisterRoute?.();
      unregisterSurface?.();
      throw error;
    }
    return Object.freeze({
      open,
      close,
      dispose,
      get isOpen() {
        return isDrawerOpen();
      },
      element,
      get drawer() {
        return drawer;
      }
    });
  }
  function createOrganizerModule(context) {
    const host = context.services.get("host");
    const resourceManagement = context.services.get("resource-management");
    const resourceCatalog = context.services.get("resource-catalog");
    const surfaceCoordinator = context.services.get("ui-surface");
    const router = context.services.get("ui-router");
    const navigationRegistry = context.services.get("ui-navigation");
    let themeScripts = null, themeBridge = null;
    try {
      themeBridge = host.getThemeScriptBridge?.();
      if (themeBridge) themeScripts = createThemeScriptCoordinator(themeBridge);
    } catch {
    }
    const view = createOrganizerResourceView({
      host,
      resourceManagement,
      resourceCatalog,
      deleteThemes,
      signal: context.signal,
      themeScripts
    });
    let workspace;
    try {
      workspace = createOrganizerWorkspace({
        hostDocument: host?.hostDocument,
        surfaceCoordinator,
        router,
        navigationRegistry,
        element: view.element,
        onClose: () => {
          view.closeDirectory();
          view.closeChatPreview();
          view.closeThemeScripts();
        }
      });
    } catch (error) {
      view.dispose();
      throw error;
    }
    view.setCloseHandler(workspace.close);
    let disposed = false;
    let running = false, queued = false, lastError = "";
    const reconcile = async () => {
      if (disposed || context.signal.aborted || !themeScripts) return;
      if (running) {
        queued = true;
        return;
      }
      running = true;
      try {
        do {
          queued = false;
          try {
            await themeScripts.reconcile();
            lastError = "";
          } catch (error) {
            const message = String(error?.message || error);
            if (message !== lastError && !context.signal.aborted) host.notify?.("warning", "\u4E3B\u9898\u811A\u672C\u914D\u5957\uFF1A" + message);
            lastError = message;
          }
        } while (queued && !disposed && !context.signal.aborted);
      } finally {
        running = false;
      }
    };
    let stopThemeEvents = null;
    if (themeBridge) {
      try {
        stopThemeEvents = themeBridge.subscribe(() => {
          void reconcile();
        });
      } catch {
      }
      void reconcile();
    }
    const dispose = () => {
      if (disposed) return false;
      disposed = true;
      stopThemeEvents?.();
      try {
        view.dispose();
      } finally {
        workspace.dispose();
      }
      return true;
    };
    context.signal.addEventListener("abort", dispose, { once: true });
    const api = Object.freeze({
      open: workspace.open,
      close: workspace.close,
      get isOpen() {
        return workspace.isOpen;
      }
    });
    return Object.freeze({ api, dispose });
  }

  // runtime/features/organizer/entry.js
  var definition = Object.freeze({
    id: "organizer",
    name: "\u6574\u7406\u4FA0",
    version: "1.0.76",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: [
      "service:host",
      "service:ui-router",
      "service:ui-surface",
      "service:ui-navigation",
      "service:resource-management",
      "service:resource-catalog"
    ],
    init: createOrganizerModule
  });
  return __toCommonJS(entry_exports);
})();
