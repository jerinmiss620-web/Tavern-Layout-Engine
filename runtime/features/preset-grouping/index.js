/* 提示词自动分组折叠 v0.5.2 */
/* Read-only structural recognizer with bounded name/content family rules. No IDs or positions are hardcoded. */
export const promptFoldCore = (function () {
  'use strict';
  const normalized = s => String(s || '').normalize('NFKC').replace(/开始|结束|开启|顶部|底部/g, '').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  function title(s) {
    return String(s || '').trim().replace(/^<==|==>$/g, '').replace(/^==[.✟]*|[.✟]*==$/g,'').replace(/^✧─|─✧$/g,'').replace(/^✶\s*·|·\s*✶$/g,'').replace(/^[┏┗╔╚╓╙┌└\s—=]+|[┓┛╗╝╖╜┐┘\s—=]+$/g, '')
      .replace(/[▣▶◀◌\uFE0E\uFE0F]/g, '').replace(/(?:顶部|底部|开始|结束)$/, '').trim() || '分组';
  }
  function analyze(rows) {
    const candidates = [], warnings = [];
    const add = (start, end, label, evidence, rank) => {
      if (end > start && start >= 0 && end < rows.length) candidates.push({ start, end, title: title(label), evidence, rank });
    };
    // Box names express hierarchy even if headings are disabled or contain macros.
    const boxes = [];
    rows.forEach((p, i) => {
      const name = p.name.trim();
      if (/^[┏╔]/.test(name)) boxes.push({ i, name, key: normalized(name) });
      if (/^[┗╚]/.test(name)) {
        const key = normalized(name), top = boxes.at(-1);
        if (top && top.key === key) { boxes.pop(); add(top.i, i, top.name, '成对框线标题', 100); }
        else { warnings.push({ row: i, reason: '框线起止不匹配，保留原条目' }); boxes.length = 0; }
      }
    });
    for (const b of boxes) warnings.push({ row: b.i, reason: '框线未闭合，保留原条目' });
    // A vertical frame can contain functional prompts with different names.
    // Accept it only if every interior row explicitly continues the frame.
    for(let i=0;i<rows.length;i++)if(/^┌.+┐$/.test(rows[i].name.trim())) {
      let j=i+1;while(j<rows.length&&/^│.+│$/.test(rows[j].name.trim()))j++;
      if(j<rows.length&&/^└.+┘$/.test(rows[j].name.trim()))add(i,j,rows[i].name,'连续竖线框组',105);
    }
    // Named starts/ends also work without any XML in the bodies.
    const named=new Map();
    const sectionKey=s=>normalized(s.replace(/[（(][^）)]*[）)]/g,'').replace(/选择|设置|参考|列表|结束|开始|开启/g,''));
    rows.forEach((p,i)=>{
      const n=p.name.trim();
      if(/(?:开始|开启|选择)[^\p{L}\p{N}]*$/u.test(n.replace(/[（(][^）)]*[）)]/g,''))) {
        const key=sectionKey(n);if(key)named.set(key,{i,name:n});
      }else if(/结束[^\p{L}\p{N}]*$/u.test(n)) {
        const key=sectionKey(n),open=named.get(key);
        if(open){add(open.i,i,open.name,'名称中的开始／选择与结束',96);named.delete(key);}
      }
    });
    // A repeated three-tier ornament grammar supplies hierarchy even for empty
    // delimiter prompts. END and horizontal dividers terminate the active region.
    const headingLevel=n=>/^==.+==$/.test(n)?0:/^✧─.+─✧$/.test(n)?1:/^✶\s*·.+·\s*✶$/.test(n)?2:null;
    const levels=rows.map(p=>headingLevel(p.name.trim()));
    if(levels.filter(x=>x===0).length>=2&&levels.filter(x=>x===1).length>=2) {
      const pending=[];
      const close=(end,min=0)=>{while(pending.length&&pending.at(-1).level>=min){const h=pending.pop();add(h.start,end,rows[h.start].name,'装饰标题层级',110);}};
      rows.forEach((p,i)=>{
        const n=p.name.trim(),level=levels[i];
        if(normalized(n)==='end'){close(i);return;}
        if(/^×[┈─].*[┈─]×$/.test(n)){close(i-1);return;}
        if(level!==null){close(i-1,level);pending.push({start:i,level});}
      });close(rows.length-1);
    }
    // Comments must occupy a line, so quoted examples in prose do not become headings.
    const comments = [];
    const tags = new Map(), lastClose = new Map();
    const ignored = /^(?:html|head|body|style|script|div|span|p|a|b|i|strong|em|small|br|hr|h[1-6]|ul|ol|li|table|tr|td|th|section|details|summary|pre|code|content|thinking|think|analysis|output|options|xjc|ztl)$/i;
    rows.forEach((p, i) => {
      const content = String(p.content || '');
      let fenced = false;
      const local = [];
      for (const line of content.split(/\r?\n/)) {
        if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; continue; }
        if (fenced) continue;
        const m = line.match(/^\s*<!--\s*(START|END)\s*:\s*([\w.-]+)\s*-->\s*$/i);
        if (m) {
          const key = m[2].toUpperCase();
          if (m[1].toUpperCase() === 'START') comments.push({ i, key });
          else if (comments.at(-1)?.key === key) { const open = comments.pop(); add(open.i, i, rows[open.i].name, '正文 START/END 注释', 90); }
          else { warnings.push({ row: i, reason: '注释边界不匹配' }); comments.length = 0; }
        }
        const t = line.match(/^\s*(?:#{1,6}\s*)?<(\/?)([^<>\r\n]{1,100})>\s*$/);
        if (!t) continue;
        const key = t[2].trim();
        if (ignored.test(key) || /[="'`]|\/$/.test(key) || /^!/.test(key)) continue;
        // Preserve literal macros and spaces in names; never execute macro substitution.
        if (!t[1]) local.push({ key, close: false });
        else {
          const last = local.at(-1);
          if (last && !last.close && last.key === key) local.pop();
          else local.push({ key, close: true });
        }
      }
      for (const token of local) {
        const stack = tags.get(token.key) || [];
        if (!token.close) {
          const previous=stack.at(-1),family=r=>normalized(r.name.split(/[:：]/)[0]);
          // Adjacent alternative openers (e.g. Style: A / Style: B) share an end.
          if(previous&&(previous.lastOpen??previous.i)===i-1&&family(rows[i])===family(rows[i-1]))previous.lastOpen=i;
          else stack.push({ i });
          lastClose.delete(token.key);
        }
        else if (stack.length || lastClose.get(token.key)?.end === i-1) {
          const open = stack.length ? stack.pop() : {i:lastClose.get(token.key).start};
          // Restrict XML-like inference to short boundary entries or visible delimiters.
          const first = rows[open.i], last = rows[i];
          const boundary = r => (r.content || '').length <= 900 || /^(?:┏|┗|[—=]{2})/.test(r.name.trim()) || /(?:顶部|底部|头部|尾部)\s*$/.test(r.name.trim());
          if (boundary(first) && boundary(last)) {
            const base=normalized(first.name);
            let label=(!base || base==='前置') ? token.key.split('_').at(-1).replace(/\{\{user\}\}/g,'用户设定').replace(/\{\{char\}\}/g,'角色资料') : first.name;
            if(open.lastOpen!==undefined)label=first.name.split(/[:：]/)[0];
            if(/结束|尾部/.test(first.name))label=/history|chatlog/i.test(token.key)?'历史记录':token.key;
            add(open.i, i, label, '跨条目正文标签', 70);
            lastClose.set(token.key,{start:open.i,end:i});
          }
        }
        tags.set(token.key, stack);
      }
    });
    // Prefer explicit boxes/comments over weaker tags covering the same region.
    candidates.sort((a,b)=>b.rank-a.rank || a.start-b.start || b.end-a.end);
    const accepted = [];
    for (const original of candidates) {
      const c = { ...original };
      if (accepted.some(a => a.start === c.start && (a.end === c.end || (a.end >= c.end && a.rank===c.rank && a.title===c.title)))) continue;
      // An explicit decorated hierarchy already subdivides this parent. A shorter
      // XML block beginning on its header would add a duplicate, misleading level.
      if(c.evidence==='跨条目正文标签'&&accepted.some(a=>a.rank===110&&a.start===c.start&&a.end>c.end))continue;
      let reject = false;
      for (const a of accepted) {
        if (c.start === a.end && c.end > a.end) {
          // One entry closes one block and opens another: assign it to the latter.
          if (a.end - a.start > 1) a.end--; else reject = true;
        } else if (c.end === a.start && c.start < a.start) c.end--;
        if ((a.start < c.start && c.start <= a.end && a.end < c.end) ||
            (c.start < a.start && a.start <= c.end && c.end < a.end)) reject = true;
      }
      if (!reject && c.end > c.start) accepted.push(c);
    }
    // Some authors use a section introduction without a closing marker. Add only
    // consecutive, corroborated families in gaps left by the stronger boundaries.
    const occupied = i => accepted.some(g => g.start <= i && g.end >= i);
    const plainName = s => String(s || '').normalize('NFKC').replace(/^[^\p{L}\p{N}]+/u,'').replace(/^选一\)\s*/,'').trim();
    const firstHeading = p => {
      for(const line of String(p.content||'').split(/\r?\n/).slice(0,7)) {
        const m=line.trim().match(/^[\[［〔]([^\]］〕]+)[\]］〕]$/u);
        if(m)return m[1].split(/[:：]/)[0].trim();
      }
      return '';
    };
    const looseGroups=[];
    const put=(start,end,label,evidence)=>{
      if(end<=start)return null;
      const g={start,end,title:title(label),evidence,rank:40};accepted.push(g);looseGroups.push(g);return g;
    };
    for(let i=0;i<rows.length;i++) {
      if(occupied(i))continue;
      const name=plainName(rows[i].name), body=String(rows[i].content||'');
      if(/^🔻/.test(rows[i].name.trim())&&body.length<220&&/以下|规则/.test(body)) {
        let end=i;
        while(end+1<rows.length&&!occupied(end+1)&&!(/^[★🔻╔┏]/u.test(rows[end+1].name.trim())))end++;
        if(end-i>=2)put(i,end,rows[i].name,'下三角规则引导标题');
        continue;
      }
      if(/^(?:说书|叙事)(?:基准|设置|规则)$/.test(name) && normalized(firstHeading(rows[i]))===normalized(name)) {
        let end=i;
        while(end+1<rows.length && !occupied(end+1)) {
          const p=rows[end+1];
          if(p.marker || !/(?:复述|模式|抢话|字数|篇幅|对白|人称|视角)/.test(p.name) || !firstHeading(p))break;
          end++;
        }
        if(end-i>=2)put(i,end,rows[i].name,'基准标题＋连续叙事设置');
        continue;
      }
      if(/小剧场(?:规则|设置|要求)$/.test(name) && /small_theater|小剧场/.test(body.slice(0,180))) {
        let end=i;
        while(end+1<rows.length && !occupied(end+1)) {
          const p=rows[end+1],head=String(p.content||'').trim().slice(0,140);
          if(p.marker || !(/小剧场/.test(p.name) || /^(?:输出格式要求[:：]?\s*)?(?:[［\[])?小剧场/.test(head)))break;
          end++;
        }
        if(end-i>=2)put(i,end,rows[i].name,'剧场规则＋连续剧场条目');
        continue;
      }
      const family=name.match(/^(.{0,16}状态栏)(?:\s*[（(][^）)]*[）)])?$/u)?.[1];
      if(family) {
        let end=i;
        while(end+1<rows.length&&!occupied(end+1)) {
          const next=plainName(rows[end+1].name).match(/^(.{0,16}状态栏)(?:\s*[（(][^）)]*[）)])?$/u)?.[1];
          if(next!==family || rows[end+1].marker)break;
          end++;
        }
        put(i,end,family,'连续同名前缀的状态栏选项');
      }
    }
    // Repeated leading metadata creates subgroups inside a loose introduction.
    // It never enforces mutual exclusion or changes the original switches.
    for(const parent of looseGroups.filter(g=>g.evidence==='基准标题＋连续叙事设置')) {
      for(let i=parent.start+1;i<=parent.end;) {
        const key=firstHeading(rows[i]);let end=i;
        while(key&&end+1<=parent.end&&firstHeading(rows[end+1])===key)end++;
        if(end>i) {
          const names=rows.slice(i,end+1).map(r=>plainName(r.name));let common=names[0];
          while(common&&!names.every(n=>n.startsWith(common)))common=common.slice(0,-1);
          common=common.replace(/[\s:：\-（(]+$/g,'');
          accepted.push({start:i,end,title:common||key,evidence:'连续条目的相同正文分类标记',rank:35});
        }
        i=end+1;
      }
    }
    // Named separators are headings only inside already-confirmed parent sections.
    // Empty-body dividers are allowed; a complete functional prompt isn't a divider.
    const structural = [...accepted];
    for (const parent of structural) {
      const points = [];
      for (let i=parent.start+1;i<parent.end;i++) {
        if (structural.some(g => g !== parent && g.start <= i && g.end >= i && g.start >= parent.start && g.end <= parent.end)) continue;
        const p = rows[i], name = p.name.trim(), body = String(p.content || '').trim();
        const obvious = /^<==.+==>$/.test(name) || (/^[—=]{2}.+[—=]{2}$/.test(name) && body.length < 180);
        const cue = body.length < 100 && (/(?:↓|⬇)$/.test(name) || /^(.{1,4})\1.+\1\1$/u.test(name));
        if (obvious || cue) points.push(i);
      }
      points.forEach((start,j) => {
        const end = (points[j+1] ?? parent.end)-1;
        if (end > start) accepted.push({ start,end,title:title(rows[start].name),evidence:'父分区内的小标题',rank:50 });
      });
    }
    // Infer contiguous option families only within one existing section. Explicit
    // section boundaries and marker rows are never swallowed by these weaker rules.
    const boundaries=new Set(accepted.flatMap(g=>[g.start,g.end]));
    const familyBlocked=(p,i)=>p.marker||boundaries.has(i)||/^[┏┗╔╚┌└│]|^==|^✧─|^✶\s*·|^<==/.test(p.name.trim());
    const prefixOf=p=>{
      const original=p.name.normalize('NFKC').trim();
      const bracket=original.match(/^[【\[]([^】\]]{2,24})[】\]]\s*\S/);
      const n=plainName(original);
      // Take the first variant boundary, including a number before parentheses.
      // Emoji inside the common name are literal text, not separators themselves.
      const key=(bracket?.[1]||n.match(/^(.{1,24}?)(?=\s*[-—–:|｜·(+➕]|\d)/u)?.[1]||'').trim();
      const shortCategory=/^\p{Script=Han}$/u.test(key)&&/^\s*[-—–:|｜·]/u.test(n.slice(key.length));
      if(!key||(!/\p{L}{2}/u.test(key)&&!shortCategory)||/^(?:选一|可选|必选|多选|单选|必开|必关|开启|关闭|注意|提示|规则|模块|选项|option|prompt)$/i.test(key))return '';
      return key;
    };
    const outerTag=p=>{
      const m=String(p.content||'').trimStart().match(/^<([\p{L}_][\p{L}\p{N}_.:-]{1,79})>\s*([\s\S])/u);
      if(!m||ignored.test(m[1])||/^(?:system|user|assistant|prompt|instruction|instructions|rules|text|format)$/i.test(m[1]))return '';
      return m[1];
    };
    const families=(keyOf,labelOf,evidence,rank)=>{
      // Snapshot owners before adding families, so siblings don't affect the scan.
      const owners=rows.map((p,i)=>accepted.filter(g=>g.start<=i&&i<=g.end).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0]||null);
      for(let i=0;i<rows.length;){
        if(familyBlocked(rows[i],i)){i++;continue;}
        const key=keyOf(rows[i]);let end=i;
        while(key&&end+1<rows.length&&!familyBlocked(rows[end+1],end+1)&&owners[end+1]===owners[i]&&keyOf(rows[end+1])===key)end++;
        const label=key?labelOf(key):'';
        if(end-i>=2&&(!owners[i]||normalized(owners[i].title)!==normalized(label))&&!accepted.some(g=>g.start===i&&g.end===end))accepted.push({start:i,end,title:label,evidence,rank});
        i=end+1;
      }
    };
    families(outerTag,key=>/^(?:literary_style|writing_style)$/i.test(key)?'文风':`<${key}>`,'连续条目的相同正文起始标签',30);
    families(prefixOf,key=>key,'连续条目的相同名称前缀',25);
    // Consecutive names starting with at least two identical Han characters.
    // Keep earlier structural groups and do not jump across an unrelated row.
    const hanStart=p=>Array.from(p.name.trim().match(/^\p{Script=Han}+/u)?.[0]||'');
    const hanNames=rows.map(hanStart);
    const hanOwners=rows.map((p,i)=>accepted.filter(g=>g.start<=i&&i<=g.end).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0]||null);
    for(let i=0;i<rows.length;){
      const first=hanNames[i], owner=hanOwners[i];
      if(familyBlocked(rows[i],i)||first.length<2){i++;continue;}
      let end=i, common=first.slice();
      while(end+1<rows.length && !familyBlocked(rows[end+1],end+1) && hanOwners[end+1]===owner){
        const next=hanNames[end+1];
        if(next[0]!==first[0]||next[1]!==first[1])break;
        let n=2;
        while(n<common.length&&n<next.length&&common[n]===next[n])n++;
        common=common.slice(0,n);
        end++;
      }
      if(end>i && !accepted.some(g=>g.start===i&&g.end===end)){
        accepted.push({start:i,end,title:common.join(''),evidence:'连续条目的相同起始汉字（至少两个）',rank:24});
      }
      i=end+1;
    }
    // A leading grapheme is the author's visible category marker. Keep joined
    // emoji, skin tones and flags intact; presentation selectors don't split groups.
    const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
    const symbolOf=p=>{
      const name=p.name.trim(),first=segmenter?segmenter.segment(name)[Symbol.iterator]().next().value?.segment:'';
      if(!first)return '';
      const key=first.replace(/[\uFE0E\uFE0F]/g,'');
      if(!(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(first)||/^[\p{S}]+$/u.test(key)||/^[•·※]$/.test(key)))return '';
      if(/^[<>+=|~^`$]$/.test(key)||/^[\u2500-\u257f]$/u.test(key)||!/[\p{L}\p{N}]/u.test(name.slice(first.length)))return '';
      return key;
    };
    const symbolOwners=rows.map((p,i)=>accepted.filter(g=>g.start<=i&&i<=g.end).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0]||null);
    for(let i=0;i<rows.length;){
      if(familyBlocked(rows[i],i)){i++;continue;}
      const key=symbolOf(rows[i]),owner=symbolOwners[i];let end=i;
      while(key&&end+1<rows.length&&!familyBlocked(rows[end+1],end+1)&&symbolOwners[end+1]===owner&&symbolOf(rows[end+1])===key)end++;
      if(end-i>=2&&!accepted.some(g=>g.start===i&&g.end===end)){
        const names=rows.slice(i,end+1).map(p=>p.name.trim().replace(/[\uFE0E\uFE0F]/g,''));
        const sameName=names.every(n=>n===names[0]);
        // Uniform decoration across a whole section adds no useful extra level.
        const scope=rows.map((p,n)=>n).filter(n=>symbolOwners[n]===owner&&!familyBlocked(rows[n],n));
        const uniform=scope.every(n=>symbolOf(rows[n])===key);
        if(!uniform||(!owner&&sameName)){
          const prefix=prefixOf(rows[i]);
          const displaySymbol=segmenter.segment(rows[i].name.trim())[Symbol.iterator]().next().value.segment;
          const label=sameName?rows[i].name.trim():prefix&&rows.slice(i,end+1).every(p=>prefixOf(p)===prefix)?`${displaySymbol} ${prefix}`:`${displaySymbol} 分类`;
          accepted.push({start:i,end,title:label,evidence:'连续条目的相同起始 emoji／符号',rank:20});
        }
      }
      i=end+1;
    }
    accepted.sort((a,b)=>a.start-b.start || b.end-a.end);
    const stack = [], groups = [];
    for (const c of accepted) {
      while (stack.length && c.start > stack.at(-1).end) stack.pop();
      if (stack.length && c.end > stack.at(-1).end) continue;
      const parent = stack.at(-1);
      // Tiny nested duplicate bounds offer no useful extra fold.
      if (parent && c.start === parent.start && c.end === parent.end) continue;
      const g = { ...c, key: JSON.stringify([rows[c.start].id, rows[c.end].id]),
        parentKey: parent?.key || null, depth: stack.length, children: [] };
      if (parent) parent.children.push(g.key);
      groups.push(g); stack.push(g);
    }
    const byKey=new Map(groups.map(g=>[g.key,g]));
    for(const g of [...groups].reverse())g.levels=1+Math.max(0,...g.children.map(key=>byKey.get(key).levels));
    return { groups, warnings };
  }
  return { analyze, title, normalized };
})();

export function startPresetGrouping(host, signal) {
  'use strict';
  const core = promptFoldCore;
  const doc = host.document;
  const KEY = '__promptFoldPrototype', PREFIX = 'pfg-v1', OWN = 'data-pfg-owned';
  if (signal?.aborted) throw new Error('预设分组已停用。');
  if (host[KEY] || doc.querySelector(`[${OWN}]`)) throw new Error('请先在酒馆助手中停用原「提示词自动分组折叠」脚本，再启用 TLE 预设分组。');
  let listLife = null;
  let dead=false, timer=null, countTimer=null, list=null, toolbar=null, observer=null, retryCount=0;
  let forceRescan=false;
  // At most two validated structural snapshots (current and previous preset).
  // No live DOM references, listeners or persistence; discard on teardown.
  const analysisCache=new Map();
  const MAX_REFRESH_RETRIES=8;
  let rows=[], nodes=[], groups=[], headings=new Map(), sortState=null, currentKey='', query='', mode=true;
  let preferences={ version:1, presets:{} }, lastError='', context=null;
  const unsub=[];
  function getContext() { return host.SillyTavern?.getContext?.(); }
  function storage() { return getContext()?.accountStorage; }
  try { const saved=storage()?.getItem(PREFIX); if(saved) { const p=JSON.parse(saved); if(p.version===1 && p.presets && typeof p.presets==='object') preferences=p; } } catch {}
  function prefs() { return preferences.presets[currentKey] ||= { open:{}, mode:true }; }
  function save() { try { storage()?.setItem(PREFIX, JSON.stringify(preferences)); } catch {} }
  function el(tag,text,cls) { const e=doc.createElement(tag); if(text!==undefined)e.textContent=text; if(cls)e.className=cls; return e; }
  function listen(node,event,fn,opts={}) { node.addEventListener(event,fn,opts); }
  function own(node) { node.setAttribute(OWN,''); return node; }
  const style=own(el('style'));
  style.textContent=`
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
  function sortableInstance(node) { try { return host.jQuery?.(node).sortable('instance'); } catch { return null; } }
  function lockSort() {
    if(!list || !mode)return;
    const instance=sortableInstance(list);
    if(instance && sortState?.instance!==instance) {
      sortState={node:list,instance,disabled:instance.options.disabled};
      host.jQuery(list).sortable('disable');
    }
  }
  function unlockSort() {
    if(sortState) {
      try { if(sortableInstance(sortState.node)===sortState.instance)host.jQuery(sortState.node).sortable('option','disabled',sortState.disabled); } catch {}
      sortState=null;
    }
  }
  function clearDecoration(target=list) {
    // The host may replace native prompt nodes with clones that copied TLE classes.
    // Clean both retained references and the live list before rebuilding any headings.
    const lists=new Set([list,target].filter(Boolean));
    const nativeNodes=new Set(nodes);
    for(const root of lists)for(const node of root.querySelectorAll('li[data-pm-identifier]'))nativeNodes.add(node);
    for(const node of nativeNodes){if(node.classList.contains('pfg-hidden')||node.classList.contains('pfg-member'))node.classList.remove('pfg-hidden','pfg-member');if(node.style.getPropertyValue('--pfg-nesting'))node.style.removeProperty('--pfg-nesting');}
    const ownedHeadings=new Set(headings.values());
    for(const root of lists)for(const node of root.querySelectorAll('li.pfg-heading['+OWN+']'))ownedHeadings.add(node);
    for(const node of ownedHeadings)node.remove();
    headings.clear();
    for(const root of lists)root.classList.remove('pfg-grouped');
    unlockSort();
  }
  function pauseObserve(fn) {
    observer?.disconnect();
    try { return fn(); } finally { if(!dead)observer?.observe(doc.body,{childList:true,subtree:true}); }
  }
  function setStatus(text) { const out=toolbar?.querySelector('.pfg-status-detail');if(out&&out.textContent!==text)out.textContent=text; }
  function clearCounts() {
    const total=toolbar?.querySelector('.pfg-total-count');
    if(total){total.textContent='';total.removeAttribute('title');}
    for(const heading of headings.values()) {
      const count=heading.querySelector('.pfg-count');
      if(!count)continue;
      const label=count.firstElementChild||count;
      label.textContent='';count.removeAttribute('title');
    }
  }
  function updateCounts() {
    const prefix=new Array(rows.length+1);prefix[0]=0;
    for(let i=0;i<rows.length;i++)prefix[i+1]=prefix[i]+(rows[i].enabled?1:0);
    const total=rows.length, enabled=prefix[total]||0;
    const overall=toolbar?.querySelector('.pfg-total-count');
    if(overall) {
      const text=total?`启用 ${enabled}/${total}`:'', title=total?`当前预设：${enabled} 条已启用 / 共 ${total} 条`:'';
      if(overall.textContent!==text)overall.textContent=text;
      if(overall.title!==title)overall.title=title;
    }
    for(const g of groups) {
      const count=headings.get(g.key)?.querySelector('.pfg-count');
      if(!count)continue;
      const groupEnabled=prefix[g.end+1]-prefix[g.start];
      const label=count.firstElementChild||count;
      const text=`${groupEnabled}/${g.end-g.start+1}`, title=`${groupEnabled} 条已启用 / 共 ${g.end-g.start+1} 条`;
      if(label.textContent!==text)label.textContent=text;
      if(count.title!==title)count.title=title;
    }
  }
  function applyVisibility() {
    if(!list)return;
    const state=prefs(), q=query.trim().toLocaleLowerCase(), byKey=new Map(groups.map(g=>[g.key,g]));
    const ancestorsClosed=g=> {let p=byKey.get(g.parentKey);while(p){if(!state.open[p.key])return true;p=byKey.get(p.parentKey);}return false;};
    // Mark covered ranges once rather than searching every group for every row.
    const coverage=new Int32Array(rows.length+1);
    for(const g of groups)if(q ? g.title.toLocaleLowerCase().includes(q) : !state.open[g.key]) {
      coverage[g.start]++;coverage[g.end+1]--;
    }
    const matchingPrefix=new Uint32Array(rows.length+1);
    let covered=0;
    nodes.forEach((node,i)=>{
      covered+=coverage[i];
      const matching=!q || covered>0 || rows[i].name.toLocaleLowerCase().includes(q);
      matchingPrefix[i+1]=matchingPrefix[i]+Number(matching);
      const hidden=mode&&(!matching||(!q&&covered>0));
      if(node.classList.contains('pfg-hidden')!==hidden)node.classList.toggle('pfg-hidden',hidden);
    });
    for(const g of groups) {
      const heading=headings.get(g.key);if(!heading)continue;
      heading.classList.toggle('pfg-hidden',!!q ? matchingPrefix[g.end+1]===matchingPrefix[g.start] : ancestorsClosed(g));
      const open=!!q || !!state.open[g.key], button=heading.querySelector('.pfg-toggle');
      button.setAttribute('aria-expanded',String(open));
      const icon=button.querySelector('.inline-drawer-icon');
      icon.classList.toggle('fa-circle-chevron-up',open);icon.classList.toggle('up',open);
      icon.classList.toggle('fa-circle-chevron-down',!open);icon.classList.toggle('down',!open);
    }
    setStatus(lastError || (mode?`识别 ${groups.filter(g=>!g.parentKey).length} 个分区、${groups.filter(g=>g.parentKey).length} 个子组 · ${rows.length} 条${q?' · 搜索临时展开':''} · 排序请切换原始列表`:'原始列表 · 已恢复拖拽'));
    updateCounts();
  }
  function mountHeadings(reuse=false) {
    if(!mode)return;
    lockSort();list.classList.add('pfg-grouped');
    // The recognizer produces bounded nested groups; record nesting once.
    const depthByRow=new Int8Array(nodes.length);
    depthByRow.fill(-1);
    for(const g of groups)for(let i=g.start;i<=g.end;i++)
      depthByRow[i]=Math.max(depthByRow[i],Math.min(g.depth,5));
    nodes.forEach((node,i)=>{
      const member=depthByRow[i]>=0, nesting=member?`${depthByRow[i]*12}px`:'';
      if(node.classList.contains('pfg-member')!==member)node.classList.toggle('pfg-member',member);
      if(node.style.getPropertyValue('--pfg-nesting')!==nesting) {
        if(member)node.style.setProperty('--pfg-nesting',nesting);else node.style.removeProperty('--pfg-nesting');
      }
    });
    for(const g of groups) {
      // A validated native redraw of the same preset can reattach the existing
      // header and its handlers instead of allocating another identical tree.
      const retained=reuse&&headings.get(g.key);
      if(retained){list.insertBefore(retained,nodes[g.start]);continue;}
      const heading=own(el('li',undefined,'pfg-heading'));
      const drawer=el('div',undefined,'inline-drawer pfg-drawer');
      if(g.depth)drawer.style.marginInlineStart=`${Math.min(g.depth,5)*12}px`;
      // Match native drawer markup, including theme selectors targeting b > span.
      // Keep native theme styling; only adjust minimum height, spacing and local overflow.
      const button=el('div',undefined,'inline-drawer-toggle inline-drawer-header userSettingsInnerExpandable pfg-toggle');
      button.setAttribute('role','button');button.tabIndex=0;
      button.title=`${g.title}；${g.evidence}；保留原始条目；折叠不改变启用状态`;
      button.setAttribute('aria-label',g.title);
      const label=el('b',undefined,'pfg-label'),titleText=el('span',g.title,'pfg-title');titleText.title=g.title;label.append(titleText);
      if(g.children.length) {
        const badge=el('small',`${g.levels}层 · ${g.children.length}子组`,'pfg-levels');
        badge.title=`包含 ${g.children.length} 个直接子组，最深 ${g.levels} 层（含当前组）`;
        label.append(badge);
      }
      button.append(label);
      const enabled=rows.slice(g.start,g.end+1).filter(r=>r.enabled).length;
      const count=el('b',undefined,'pfg-count');count.append(el('span',`${enabled}/${g.end-g.start+1}`));
      count.title=`${enabled} 条已启用 / 共 ${g.end-g.start+1} 条`;button.append(count);
      const icon=el('div',undefined,'inline-drawer-icon fa-solid fa-circle-chevron-down down');
      icon.setAttribute('aria-hidden','true');button.append(icon);
      // Capture prevents ST's delegated inline-drawer handler from acting on this flat list.
      listen(button,'click',event=>{event.preventDefault();event.stopPropagation();prefs().open[g.key]=!prefs().open[g.key];save();pauseObserve(applyVisibility);},{capture:true});
      listen(button,'keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();button.click();}});
      drawer.append(button);heading.append(drawer);list.insertBefore(heading,nodes[g.start]);headings.set(g.key,heading);
    }
  }
  function buildToolbar() {
    if(toolbar?.isConnected)return;
    toolbar=own(el('div',undefined,'pfg-toolbar'));
    const search=el('input',undefined,'text_pole');search.placeholder='搜索条目或分组名称';search.setAttribute('aria-label','搜索条目或分组名称');search.value=query;
    listen(search,'input',()=>{query=search.value;pauseObserve(applyVisibility);});
    const toggle=el('button',undefined,'menu_button pfg-mode');toggle.type='button';
    listen(toggle,'click',()=>{
      mode=!mode;prefs().mode=mode;query='';search.value='';save();
      pauseObserve(()=>{clearDecoration();mountHeadings();updateToolbar();applyVisibility();});
    });
    function bulk(open) { if(!mode)return;for(const g of groups)prefs().open[g.key]=open;save();pauseObserve(applyVisibility); }
    const expand=el('button','全部展开','menu_button pfg-bulk'),collapse=el('button','全部折叠','menu_button pfg-bulk');expand.type=collapse.type='button';
    listen(expand,'click',()=>bulk(true));listen(collapse,'click',()=>bulk(false));
    const scan=el('button','重新识别','menu_button');scan.type='button';listen(scan,'click',()=>{forceRescan=true;schedule(0);});
    const actions=el('div',undefined,'pfg-actions');actions.append(expand,collapse,toggle,scan);
    const status=el('div',undefined,'pfg-status');
    status.append(el('span','','pfg-status-detail'),el('b','','pfg-total-count'));
    toolbar.append(search,actions,status);
    list.before(toolbar);
  }
  function updateToolbar() {
    if(!toolbar)return;
    toolbar.querySelector('.pfg-mode').textContent=mode?'原始列表':'分组折叠';
    toolbar.querySelector('input').disabled=!mode;
    toolbar.querySelectorAll('.pfg-bulk').forEach(b=>b.disabled=!mode);
  }
  function readRows(target) {
    context=getContext();const settings=context?.chatCompletionSettings;
    if(!settings || !Array.isArray(settings.prompts))throw Error('等待当前预设数据');
    const native=Array.from(target.children).filter(n=>n.matches('li[data-pm-identifier]'));
    if(!native.length)throw Error('等待提示词列表绘制完成');
    const ids=native.map(n=>n.dataset.pmIdentifier), idSet=new Set(ids);
    if(idSet.size!==ids.length)throw Error('检测到重复条目标识，已保留原始列表');
    const profile=settings.prompt_order?.find(p=>p.order?.length===ids.length && p.order.every((p,i)=>p.identifier===ids[i]));
    if(!profile)throw Error('列表与预设排列不一致，已保留原始列表');
    const defs=new Map(settings.prompts.map(p=>[p.identifier,p]));
    const data=profile.order.map(o=>{const p=defs.get(o.identifier);if(!p)throw Error('条目定义缺失');return {id:o.identifier,name:String(p.name||'未命名'),content:String(p.content||''),enabled:!!o.enabled,marker:!!p.marker};});
    const name=context.getPresetManager?.('openai')?.getSelectedPresetName?.() || '当前预设';
    return {native,data,key:JSON.stringify([name,String(profile.character_id)])};
  }
  function bindList(target) {
    if(target===list)return;
    host.clearTimeout(countTimer);countTimer=null;
    toolbar?.remove();toolbar=null;listLife?.abort();listLife=new host.AbortController();list=target;
    // Even during asynchronous sortable re-initialization, block drag initiation.
    for(const event of ['mousedown','touchstart','pointerdown'])listen(list,event,e=>{if(mode){lockSort();e.stopPropagation();}},{capture:true,passive:true,signal:listLife.signal});
    listen(list,'change',event=>{
      const target=event.target;
      if(target?.matches?.('input[type="checkbox"]')&&target.closest?.('li[data-pm-identifier]'))scheduleCountRefresh(30);
    },{signal:listLife.signal});
  }
  function currentListIsIntact(target,native) {
    if(target!==list || !nodes.length || headings.size!==(mode?groups.length:0))return false;
    const current=native||Array.from(target.children).filter(node=>node.matches('li[data-pm-identifier]'));
    if(current.length!==nodes.length || current.some((node,index)=>node!==nodes[index]))return false;
    return [...headings.values()].every(node=>node.isConnected && node.parentElement===target);
  }
  function sameStructure(data, previous=rows) {
    return data.length===previous.length && data.every((row,i)=>{
      const old=previous[i];
      return row.id===old.id && row.name===old.name && row.content===old.content && row.marker===old.marker;
    });
  }
  function refresh() {
    timer=null;if(dead)return;
    const target=doc.getElementById('completion_prompt_manager_list');
    if(!target) {
      host.clearTimeout(countTimer);countTimer=null;
      pauseObserve(()=>{
        clearDecoration();listLife?.abort();toolbar?.remove();toolbar=null;list=null;
        nodes=[];rows=[];groups=[];
      });
      retryCount=0;
      return;
    }

    // Validate a complete host snapshot before touching the last working grouping.
    let snapshot;
    try {
      snapshot=readRows(target);
    } catch(error) {
      lastError=error.message;
      pauseObserve(()=>{
        if(!currentListIsIntact(target)) {
          // A redraw may have cloned hidden rows while removing their headings.
          // Fail open: make every live native row visible until a complete snapshot exists.
          clearDecoration(target);
          bindList(target);
          nodes=Array.from(target.children).filter(node=>node.matches('li[data-pm-identifier]'));
          rows=[];groups=[];
        }
        buildToolbar();updateToolbar();clearCounts();
        setStatus('预设列表正在更新，自动重新识别中……');
      });
      if(retryCount<MAX_REFRESH_RETRIES) {
        retryCount++;
        schedule(Math.min(80+retryCount*40,400),false);
      } else {
        setStatus('暂时无法确认完整预设列表；原生条目已保持可见。可点击「重新识别」重试。');
      }
      return;
    }

    retryCount=0;
    const rescan=forceRescan;
    const structureUnchanged=!rescan && snapshot.key===currentKey && sameStructure(snapshot.data);
    forceRescan=false;
    // Native state-only changes must not re-run the content recognizer or
    // destroy working headings, even when SETTINGS/PRESET events are repeated.
    if(structureUnchanged && currentListIsIntact(target,snapshot.native) && toolbar?.isConnected && !lastError) {
      rows=snapshot.data;
      updateCounts();
      return;
    }
    pauseObserve(()=>{
      const repair=mode && structureUnchanged && target===list && toolbar?.isConnected && !lastError
        && headings.size===(mode?groups.length:0);
      if(repair) {
        // Remove only decorations on obsolete native rows and cloned headings.
        // Keep active headings and their listeners; never cache detached DOM
        // from an inactive preset.
        const live=new Set(snapshot.native), owned=new Set(headings.values());
        for(const node of nodes)if(!live.has(node)){
          node.classList.remove('pfg-hidden','pfg-member');
          node.style.removeProperty('--pfg-nesting');
        }
        for(const node of target.querySelectorAll('li.pfg-heading['+OWN+']'))if(!owned.has(node))node.remove();
      } else {
        clearDecoration(target);
        bindList(target);
      }
      if(snapshot.key!==currentKey){currentKey=snapshot.key;query='';}
      nodes=snapshot.native;rows=snapshot.data;mode=prefs().mode!==false;
      if(!structureUnchanged) {
        const cached=analysisCache.get(snapshot.key);
        groups=!rescan && cached && sameStructure(rows,cached.data)
          ? cached.groups : core.analyze(rows).groups;
        analysisCache.delete(snapshot.key);
        analysisCache.set(snapshot.key,{data:rows,groups});
        if(analysisCache.size>2)analysisCache.delete(analysisCache.keys().next().value);
      }
      lastError='';
      try {
        buildToolbar();toolbar.querySelector('input').value=query;
        mountHeadings(repair);updateToolbar();applyVisibility();
      } catch(error) {
        // Rendering is also transactional: never leave hidden prompts without headings.
        clearDecoration(target);
        nodes=Array.from(target.children).filter(node=>node.matches('li[data-pm-identifier]'));
        rows=[];groups=[];lastError=error?.message||String(error);
        buildToolbar();updateToolbar();clearCounts();
        setStatus('分组界面重建失败，已恢复原生条目显示；正在重试。');
        if(retryCount<MAX_REFRESH_RETRIES) {
          retryCount++;
          schedule(Math.min(80+retryCount*40,400),false);
        }
      }
    });
  }
  function schedule(delay=100,resetRetries=true){
    if(dead)return;
    if(resetRetries)retryCount=0;
    host.clearTimeout(countTimer);countTimer=null;
    host.clearTimeout(timer);timer=host.setTimeout(refresh,delay);
  }
  function refreshCounts() {
    countTimer=null;
    if(dead||!list||timer!==null)return;
    let snapshot;
    try { snapshot=readRows(list); }
    catch { clearCounts();return; }
    if(snapshot.key!==currentKey || !sameStructure(snapshot.data) || !currentListIsIntact(list,snapshot.native)) {
      clearCounts();
      schedule(80);
      return;
    }
    rows=snapshot.data;
    updateCounts();
  }
  function scheduleCountRefresh(delay=50) {
    if(dead||timer!==null)return;
    host.clearTimeout(countTimer);
    countTimer=host.setTimeout(refreshCounts,delay);
  }
  observer=new host.MutationObserver(records=>{
    const relevant=records.some(r=>{
      if(r.target.nodeType===1 && r.target.closest?.(`[${OWN}], #chat, #chat-container, #chat-messages, .mes`))return false;
      if(r.target===list || list?.contains(r.target)) {
        const added=[...r.addedNodes], removed=[...r.removedNodes];
        const removedHeading=removed.some(node=>
          node.nodeType===1 && node.matches?.('li.pfg-heading['+OWN+']'));
        // TLE mutations run inside pauseObserve() while this observer is disconnected.
        // A host removing only an owned heading is therefore an external redraw, not
        // an internal TLE mutation: native members may still carry pfg-hidden.
        return removedHeading || [...added,...removed].some(node=>
          node.nodeType!==1 || !node.hasAttribute(OWN));
      }
      return [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.hasAttribute(OWN)&&(n.id==='completion_prompt_manager_list'||n.querySelector?.('#completion_prompt_manager_list')));
    });
    if(relevant)schedule();
  });
  observer.observe(doc.body,{childList:true,subtree:true});
  const c=getContext();
  const presetEvents=new Set();
  for(const key of ['OAI_PRESET_CHANGED_AFTER','PRESET_CHANGED']) {
    const event=c?.eventTypes?.[key];if(event&&c.eventSource?.on&&!presetEvents.has(event)){presetEvents.add(event);const handler=()=>schedule();c.eventSource.on(event,handler);unsub.push(()=>c.eventSource.removeListener(event,handler));}
  }
  const settingsUpdated=c?.eventTypes?.SETTINGS_UPDATED;
  if(settingsUpdated&&c.eventSource?.on) {
    const handler=()=>scheduleCountRefresh(60);
    c.eventSource.on(settingsUpdated,handler);
    unsub.push(()=>c.eventSource.removeListener(settingsUpdated,handler));
  }
  function destroy() {
    if(dead)return;dead=true;host.clearTimeout(timer);host.clearTimeout(countTimer);observer?.disconnect();
    clearDecoration();toolbar?.remove();style.remove();listLife?.abort();for(const stop of unsub){try{stop();}catch{}}
    signal?.removeEventListener('abort',destroy);
    if(host[KEY]?.destroy===destroy)delete host[KEY];
    rows=[];nodes=[];groups=[];headings.clear();analysisCache.clear();
  }
  host[KEY]={destroy,refresh:()=>{forceRescan=true;schedule(0);},inspect:()=>({version:'0.5.2',mode,presetKey:currentKey,rowCount:rows.length,groups:groups.map(g=>({...g})),error:lastError})};
  signal?.addEventListener('abort',destroy,{once:true});
  schedule(0);
  return destroy;
}
