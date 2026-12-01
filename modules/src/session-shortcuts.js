// TLE Session Shortcuts 2.0 — optional, device-specific native navigation.
export default function createSessionShortcutsModule(context) {
  if (context.apiVersion !== 2) throw new Error('Session Shortcuts requires Core API v2.');
  const WIN = context.host?.window, DOC = context.host?.document, signal = context.signal;
  const nav = context.services.get('native-navigation');
  if (!WIN || !DOC || !signal || signal.aborted || !nav?.openExtensionsPanel || !nav?.openCharacterWorldBook) {
    throw new Error('Session Shortcuts is missing a required Core service.');
  }
  const VERSION='2.3.0', CONFIG_KEY='tle.sessionShortcuts.config.v2';
  const LEGACY_KEY='tle.chatTools.doubleClickTarget.v1', CONFIG_EVENT='tle-session-shortcuts-config-change';
  // Font Awesome Unicode contract: chat f27a, Session Hero f141, World Book f827,
  // Regex f00b (table-list), Tavern Helper f552 (toolbox). Reserved for a future feature: f3e0 (image-portrait).
  const TARGETS=[
    {id:'tavern-helper',label:'酒馆助手 · 脚本管理',icon:'fa-toolbox'},
    {id:'regex',label:'原生正则',icon:'fa-table-list'},
    {id:'character-worldbook',label:'角色绑定世界书',icon:'fa-book-tanakh'},
  ];
  const TARGET_IDS=new Set(TARGETS.map(x=>x.id)), MODES=new Set(['off','direct','swipe','double']);
  const NATIVE_TARGET_PATTERN=/^native:(?:drawer|icon):[A-Za-z0-9][A-Za-z0-9_.:-]*$/;
  function isTargetId(value){const id=String(value||'');return TARGET_IDS.has(id)||NATIVE_TARGET_PATTERN.test(id);}
  function nativeTargetKey(drawer,icon){
    if(drawer?.id)return 'native:drawer:'+drawer.id;
    if(icon?.id)return 'native:icon:'+icon.id;
    return '';
  }
  function nativeTargetLabel(drawer,icon){
    const title=String(icon?.getAttribute?.('title')||icon?.getAttribute?.('aria-label')||drawer?.getAttribute?.('title')||'').trim();
    const translated=String(icon?.getAttribute?.('data-i18n')||'').replace(/^\[title\]/,'').trim();
    return title||translated||drawer?.id||icon?.id||'酒馆原生顶栏图标';
  }
  function nativeTargetIconClass(icon){
    const classes=[...(icon?.classList||[])].filter(name=>name.startsWith('fa-'));
    if(!classes.some(name=>/^fa-(?:solid|regular|brands|light|thin|duotone|sharp)$/.test(name)))classes.unshift('fa-solid');
    if(!classes.some(name=>/^fa-[a-z0-9-]+$/.test(name)&&!/^fa-(?:solid|regular|brands|light|thin|duotone|sharp|fw|spin|pulse|flip|rotate)/.test(name)))classes.push('fa-arrow-up-right-from-square');
    if(!classes.includes('fa-fw'))classes.push('fa-fw');
    return classes.join(' ');
  }
  function findNativeTarget(targetId){
    const match=String(targetId||'').match(/^native:(drawer|icon):(.+)$/);if(!match)return null;
    const holder=DOC.getElementById('top-settings-holder');if(!holder)return null;
    for(const drawer of [...holder.children]){
      if(!drawer?.classList?.contains('drawer')||drawer.classList.contains('tle-session-shortcut-drawer'))continue;
      const toggle=[...drawer.children].find(child=>child.classList?.contains('drawer-toggle'))||drawer.querySelector?.('.drawer-toggle');
      const icon=toggle?.querySelector?.('.drawer-icon');if(!toggle||!icon)continue;
      const key=match[1]==='drawer'?drawer.id:icon.id;if(key!==match[2])continue;
      return {id:String(targetId),drawer,toggle,icon,label:nativeTargetLabel(drawer,icon),iconClass:nativeTargetIconClass(icon),native:true};
    }
    return null;
  }
  function discoverNativeTargets(){
    const holder=DOC.getElementById('top-settings-holder');if(!holder)return [];
    const result=[],seen=new Set();
    for(const drawer of [...holder.children]){
      if(!drawer?.classList?.contains('drawer')||drawer.classList.contains('tle-session-shortcut-drawer'))continue;
      const toggle=[...drawer.children].find(child=>child.classList?.contains('drawer-toggle'))||drawer.querySelector?.('.drawer-toggle');
      const icon=toggle?.querySelector?.('.drawer-icon');if(!toggle||!icon)continue;
      const id=nativeTargetKey(drawer,icon);if(!id||seen.has(id))continue;
      seen.add(id);result.push({id,label:nativeTargetLabel(drawer,icon),iconClass:nativeTargetIconClass(icon),native:true});
    }
    return result;
  }
  function getTargetDescriptor(targetId){
    const fixed=TARGETS.find(item=>item.id===targetId);
    if(fixed)return {id:fixed.id,label:fixed.label,iconClass:'fa-solid fa-fw '+fixed.icon,native:false};
    return findNativeTarget(targetId);
  }
  function populateTargetSelect(select,selected=''){
    if(!select)return;
    const value=String(selected||'');select.replaceChildren();
    const add=(parent,id,label)=>{const option=DOC.createElement('option');option.value=id;option.textContent=label;parent.appendChild(option);};
    add(select,'','不使用');
    for(const item of TARGETS)add(select,item.id,item.label);
    const native=discoverNativeTargets();
    if(native.length){
      const group=DOC.createElement('optgroup');group.label='酒馆原生顶栏图标';
      for(const item of native)add(group,item.id,item.label);
      select.appendChild(group);
    }
    if(value&&!Array.from(select.options).some(option=>option.value===value)){
      const group=DOC.createElement('optgroup');group.label='已保存但当前不可用';
      add(group,value,'原生顶栏图标（当前不可用）');group.lastElementChild.disabled=true;select.appendChild(group);
    }
    select.value=value;
  }
  const DEFAULT={enabled:false,desktop:{mode:'direct',targets:['','','','']},mobile:{mode:'double',targets:['','','','']}};
  let destroyed=false, activeNavigation=null, activeNavigationController=null, activeNavigationTarget='', clickTimer=0, suppressTimer=0, suppressNextClick=false;
  let settingsRoot=null,directDrawers=[],rail=null,activeButton=null,activeKey='';
  let presentationController=null,buttonObserver=null,bodyObserver=null,nativeTargetObserver=null,lastMobile=isMobile();
  function isMobile(){try{if(WIN.matchMedia)return WIN.matchMedia('(max-width: 1000px)').matches;}catch{}return Number(WIN.innerWidth||0)<=1000;}
  function cleanProfile(value,fallback){
    const raw=value&&typeof value==='object'?value:{}, mode=MODES.has(raw.mode)?raw.mode:fallback.mode;
    const seen=new Set(),targets=['','','',''],items=Array.isArray(raw.targets)?raw.targets:[];
    for(let i=0;i<4;i++){const item=String(items[i]||'');if(isTargetId(item)&&!seen.has(item)){targets[i]=item;seen.add(item);}}
    return {mode,targets};
  }
  function normalize(value){
    const raw=value&&typeof value==='object'?value:{};
    return {enabled:raw.enabled===true,desktop:cleanProfile(raw.desktop,DEFAULT.desktop),mobile:cleanProfile(raw.mobile,DEFAULT.mobile)};
  }
  function loadConfig(){
    try{const saved=WIN.localStorage.getItem(CONFIG_KEY);if(saved)return normalize(JSON.parse(saved));}catch{}
    const next=normalize(DEFAULT);
    try{const old=WIN.localStorage.getItem(LEGACY_KEY);if(old==='tavern-helper'||old==='character-worldbook'){next.mobile.mode='double';next.mobile.targets[0]=old;}else if(old==='off')next.mobile.mode='off';}catch{}
    return next;
  }
  let config=loadConfig();
  function clearClick(){if(clickTimer)WIN.clearTimeout(clickTimer);clickTimer=0;}
  function clearSuppression(){if(suppressTimer)WIN.clearTimeout(suppressTimer);suppressTimer=0;suppressNextClick=false;}
  function currentProfile(){return config[isMobile()?'mobile':'desktop'];}
  function requiresEllipsisTrigger(){const p=currentProfile();return config.enabled&&(p.mode==='double'||p.mode==='swipe')&&Boolean(getTargetDescriptor(p.targets[0]));}
  function renderSettings(root=settingsRoot){
    if(!root)return;
    const enabled=root.querySelector('[data-shortcuts-enabled]');if(enabled)enabled.checked=config.enabled;
    for(const device of ['desktop','mobile']){
      const p=config[device],mode=root.querySelector('[data-shortcuts-mode="'+device+'"]');if(mode)mode.value=p.mode;
      const rows=[...root.querySelectorAll('[data-shortcuts-target-row][data-profile="'+device+'"]')];
      rows.forEach((row,i)=>{const select=row.querySelector('[data-shortcuts-target]');if(select)populateTargetSelect(select,p.targets[i]||'');row.hidden=p.mode==='off'||(p.mode==='double'&&i>0);});
    }
    const hint=root.querySelector('[data-shortcuts-hint]');
    const selected=[...config.desktop.targets,...config.mobile.targets].filter(Boolean);
    const missingNative=selected.some(id=>NATIVE_TARGET_PATTERN.test(id)&&!findNativeTarget(id));
    if(hint)hint.textContent=!config.enabled?'配置会保留；开启总开关后，才会在对应设备应用设置。':
      (missingNative?'某个已保存的酒馆原生顶栏图标当前不可用；请重新选择仍存在的图标。':
        (!selected.length?'尚未选择快捷目标。请选择至少一个目标后，快捷入口才会显示或响应。':'每台设备最多四个快捷入口；双击模式仅使用入口 1，直接呈现与滑动收纳栏可使用全部四个入口。'));
  }
  function saveConfig(){
    clearClick();clearSuppression();
    try{WIN.localStorage.setItem(CONFIG_KEY,JSON.stringify(config));}catch{}
    renderSettings();syncPresentation();
    try{DOC.dispatchEvent(new WIN.CustomEvent(CONFIG_EVENT));}catch{}
  }
  function onSettingsChange(event){
    const target=event.target;
    if(target?.matches?.('[data-shortcuts-enabled]')){config.enabled=target.checked;saveConfig();return;}
    const mode=target?.closest?.('[data-shortcuts-mode]');
    if(mode){config[mode.dataset.shortcutsMode].mode=MODES.has(mode.value)?mode.value:'off';saveConfig();return;}
    const select=target?.closest?.('[data-shortcuts-target]');
    if(select){
      const device=select.dataset.profile,index=Number(select.dataset.shortcutsTarget);
      if(!['desktop','mobile'].includes(device)||!Number.isInteger(index)||index<0||index>3)return;
      const next=[...config[device].targets];next[index]=select.value;const seen=new Set();
      config[device].targets=next.map(item=>{if(!isTargetId(item)||seen.has(item))return '';seen.add(item);return item;});
      saveConfig();
    }
  }
  function installStyles(){
    if(DOC.getElementById('tle-session-shortcuts-style'))return;
    const style=DOC.createElement('style');style.id='tle-session-shortcuts-style';
    style.textContent=[
      '.tle-session-shortcuts-rail{position:fixed;z-index:10041;display:flex;align-items:center;gap:4px;}',
      '.tle-session-shortcuts-rail[data-direction="left"]{top:calc(env(safe-area-inset-top,0px) + 4px);right:52px;flex-direction:row;}',
      '.tle-session-shortcuts-rail[data-direction="down"]{top:calc(env(safe-area-inset-top,0px) + 48px);right:8px;flex-direction:column;}',
      '.tle-session-shortcut-button{display:grid;place-items:center;flex:0 0 36px;width:36px;height:36px;min-width:36px;max-width:36px;padding:0;border:0;border-radius:50%;box-sizing:border-box;color:var(--SmartThemeBodyColor,inherit);background-color:var(--SmartThemeBlurTintColor,#282027);background-color:rgb(from var(--SmartThemeBlurTintColor,#282027) r g b / 1);box-shadow:0 0 2px rgba(0 0 0 / 22%);font-size:16px;line-height:1;cursor:pointer;transition:color .16s ease,background-color .16s ease,transform .16s ease;}',
      '.tle-session-shortcut-button:hover,.tle-session-shortcut-button:focus-visible{color:var(--SmartThemeQuoteColor,var(--SmartThemeBodyColor,inherit));outline:none;}',
      '.tle-session-shortcut-button:active{transform:translateY(1px);}',
      '.tle-session-shortcuts-rail[hidden]{display:none!important;}',
      '#top-settings-holder > .tle-session-shortcut-drawer{flex:0 0 auto!important;width:auto!important;min-width:0!important;}',
      '.tle-session-shortcut-drawer>.drawer-toggle{display:flex;align-items:center;justify-content:center;width:auto;height:100%;padding:0 2px;}',
      '.tle-session-shortcut-drawer .drawer-icon{appearance:none;border:0;background:transparent;color:var(--SmartThemeBodyColor,inherit);font-size:var(--topBarIconSize,1.2em);padding:1px 3px;line-height:1;opacity:.72;cursor:pointer;}',
      '.tle-session-shortcut-drawer .drawer-icon:hover,.tle-session-shortcut-drawer .drawer-icon:focus-visible{opacity:1;outline:none;}',
      '.tle-session-shortcut-drawer[hidden]{display:none!important;}',
      '.tle-session-shortcut-drawer .drawer-icon.tle-session-shortcut-unavailable{opacity:.35;}',
      '#tle-control-panel .tle-shortcuts-settings{margin-top:10px;}',
      '#tle-control-panel .tle-shortcuts-settings>.inline-drawer-toggle{margin-bottom:0;}',
      '#tle-control-panel .tle-shortcuts-content{padding-top:6px;}',
      '#tle-control-panel .tle-shortcuts-profile{margin-top:12px;padding:0;border:0;border-radius:0;}',
      '#tle-control-panel .tle-shortcuts-profile-title{font-weight:600;margin-bottom:6px;}',
      '#tle-control-panel .tle-shortcuts-mode-row{display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '#tle-control-panel .tle-shortcuts-mode-row>span{flex:0 0 auto;white-space:nowrap;}',
      '#tle-control-panel .tle-shortcuts-mode-row>select{flex:1 1 auto;min-width:0;}',
      '#tle-control-panel .tle-shortcuts-target-row{display:flex;align-items:center;gap:8px;margin-top:6px;}',
      '#tle-control-panel .tle-shortcuts-target-row>span{flex:0 0 48px;white-space:nowrap;font-size:12px;color:var(--SmartThemeEmColor,var(--SmartThemeBodyColor,inherit));}',
      '#tle-control-panel .tle-shortcuts-target-row[hidden]{display:none!important;}',
    ].join('\n');DOC.head?.appendChild(style);
  }
  function createSettings(){
    const root=DOC.createElement('div');root.className='inline-drawer wide100p flexFlowColumn tle-shortcuts-settings';root.dataset.tleSessionShortcutsSettings='true';
    const heading=DOC.createElement('div');heading.className='inline-drawer-toggle inline-drawer-header';
    heading.setAttribute('role','button');heading.tabIndex=0;heading.setAttribute('aria-expanded','false');
    const title=DOC.createElement('b');title.textContent='自定义快捷入口';
    const chevron=DOC.createElement('div');chevron.className='fa-solid fa-circle-chevron-down inline-drawer-icon down';chevron.setAttribute('aria-hidden','true');
    heading.append(title,chevron);root.appendChild(heading);
    const content=DOC.createElement('div');content.className='inline-drawer-content tle-shortcuts-content';content.style.display='none';root.appendChild(content);
    const toggleContent=()=>{
      const expanded=content.style.display!=='none';
      content.style.display=expanded?'none':'block';
      if(!expanded)renderSettings(root);
      heading.setAttribute('aria-expanded',String(!expanded));
      chevron.classList.toggle('up',!expanded);chevron.classList.toggle('down',expanded);
    };
    heading.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();toggleContent();},{signal});
    heading.addEventListener('keydown',event=>{
      if(event.key!=='Enter'&&event.key!==' ')return;
      event.preventDefault();event.stopPropagation();toggleContent();
    },{signal});
    const label=DOC.createElement('label');label.className='tle-row';label.style.cssText='justify-content:flex-start;gap:10px;margin-top:8px;';
    const enabled=DOC.createElement('input');enabled.type='checkbox';enabled.dataset.shortcutsEnabled='true';
    const text=DOC.createElement('span');text.textContent='启用自定义快捷入口';label.append(enabled,text);content.appendChild(label);
    const desc=DOC.createElement('p');desc.className='tle-muted';
    desc.textContent='默认关闭。PC 与手机分别配置；入口顺序就是图标顺序。直接呈现会将图标加入酒馆原生顶栏。滑动模式必须从聊天界面右上角「···」按钮本身起滑，向左或向下滑动展开收纳栏；不是从屏幕边缘或聊天空白处起滑。';
    content.appendChild(desc);
    for(const device of ['desktop','mobile']){
      const profile=DOC.createElement('div');profile.className='tle-shortcuts-profile';profile.dataset.shortcutsProfile=device;
      const profileTitle=DOC.createElement('div');profileTitle.className='tle-shortcuts-profile-title';profileTitle.textContent=device==='desktop'?'桌面端（PC）':'移动端（手机）';profile.appendChild(profileTitle);
      const modeLabel=DOC.createElement('label');modeLabel.className='tle-shortcuts-mode-row';
      const modeText=DOC.createElement('span');modeText.textContent='呈现方式';
      const mode=DOC.createElement('select');mode.className='tle-section-select';mode.dataset.shortcutsMode=device;
      for(const [value,labelText] of [['off','关闭'],['direct','直接呈现图标'],['swipe','滑动展开收纳栏'],['double','双击「···」']]){
        const option=DOC.createElement('option');option.value=value;option.textContent=labelText;mode.appendChild(option);
      }
      modeLabel.append(modeText,mode);profile.appendChild(modeLabel);
      for(let i=0;i<4;i++){
        const row=DOC.createElement('label');row.className='tle-shortcuts-target-row';row.dataset.shortcutsTargetRow=String(i);row.dataset.profile=device;
        const rowLabel=DOC.createElement('span');rowLabel.textContent='入口 '+(i+1);
        const select=DOC.createElement('select');select.className='tle-section-select';select.dataset.shortcutsTarget=String(i);select.dataset.profile=device;
        populateTargetSelect(select,'');
        row.append(rowLabel,select);profile.appendChild(row);
      }
      content.appendChild(profile);
    }
    const hint=DOC.createElement('p');hint.className='tle-muted';hint.dataset.shortcutsHint='true';hint.style.marginTop='8px';content.appendChild(hint);
    root.addEventListener('change',onSettingsChange,{signal});renderSettings(root);return root;
  }
  function attachSettings(){
    const panel=DOC.getElementById('tle-control-panel');if(!panel)return;
    if(settingsRoot?.isConnected&&settingsRoot.closest('#tle-control-panel')===panel)return;
    const input=panel.querySelector('[data-tle-setting="chat-tools-enabled"]'),label=input?.closest('label');if(!label)return;
    const anchor=label.nextElementSibling;installStyles();settingsRoot=createSettings();
    if(anchor?.parentElement)anchor.after(settingsRoot);else label.parentElement?.appendChild(settingsRoot);
  }
  function isVisibleWithin(element,boundary){
    if(!element?.isConnected)return false;
    for(let node=element;node&&node.nodeType===1;node=node.parentElement){
      if(node.hidden)return false;
      let style=null;try{style=WIN.getComputedStyle(node);}catch{}
      if(style&&(style.display==='none'||style.visibility==='hidden'||style.contentVisibility==='hidden'))return false;
      if(node===boundary)return true;
    }
    return false;
  }
  function isExpandedWithin(toggle,content){
    if(!content?.isConnected||content.hidden||content.getAttribute?.('aria-hidden')==='true')return false;
    const inlineDisplay=String(content.style?.display||'').trim().toLowerCase();
    if(inlineDisplay)return inlineDisplay!=='none';
    let display='';try{display=WIN.getComputedStyle(content).display;}catch{}
    if(display)return display!=='none';
    return toggle?.getAttribute?.('aria-expanded')==='true';
  }
  function createAbortError(){
    const error=new Error('快捷入口跳转已被新的操作取代。');error.name='AbortError';return error;
  }
  function assertActive(navigationSignal){
    if(destroyed||signal.aborted)throw createAbortError();
    if(navigationSignal?.aborted)throw createAbortError();
  }
  function waitFor(predicate,timeout,message,navigationSignal=signal){
    return new Promise((resolve,reject)=>{
      let settled=false,observer=null,timer=0;
      const cleanup=()=>{
        observer?.disconnect();if(timer)WIN.clearTimeout(timer);
        signal.removeEventListener('abort',abort);
        if(navigationSignal&&navigationSignal!==signal)navigationSignal.removeEventListener('abort',abort);
      };
      const finish=(error,value)=>{if(settled)return;settled=true;cleanup();if(error)reject(error);else resolve(value);};
      const abort=()=>finish(createAbortError());
      const check=()=>{
        if(signal.aborted||destroyed||navigationSignal?.aborted)return abort();
        let value=null;try{value=predicate();}catch{}
        if(value)finish(null,value);
      };
      try{observer=new WIN.MutationObserver(check);observer.observe(DOC.documentElement||DOC.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','hidden','aria-expanded']});}catch{}
      timer=WIN.setTimeout(()=>finish(new Error(message)),timeout);
      signal.addEventListener('abort',abort,{once:true});
      if(navigationSignal&&navigationSignal!==signal)navigationSignal.addEventListener('abort',abort,{once:true});
      check();
    });
  }
  function findScriptTab(helper){
    const themed=helper?.querySelector('.TH-custom-tailwind');if(!themed)return null;
    for(const candidate of themed.querySelectorAll('div')){
      const tabs=[...candidate.children];if(tabs.length<2)continue;
      const labels=tabs.map(tab=>tab.querySelector('span')?.textContent?.trim()||'');
      if(labels.some(x=>x==='渲染'||/^render$/i.test(x))){const index=labels.findIndex(x=>x==='脚本'||/^scripts?$/i.test(x));if(index>=0)return tabs[index];}
    }return null;
  }
  async function openTavernHelper(navigationSignal){
    assertActive(navigationSignal);if(!nav.openExtensionsPanel())throw new Error('当前酒馆未找到原生「扩展」面板。');
    const helper=await waitFor(()=>{
      const root=DOC.querySelector('#tavern_helper');if(!root)return null;
      const drawer=root.closest('.drawer-content');if(drawer&&!drawer.classList.contains('openDrawer'))return null;
      return root;
    },5000,'未检测到酒馆助手。请确认已安装并启用酒馆助手扩展。',navigationSignal);
    const drawer=helper.querySelector(':scope > .inline-drawer')||helper.querySelector('.inline-drawer');
    const toggle=drawer?.querySelector(':scope > .inline-drawer-toggle')||drawer?.querySelector('.inline-drawer-toggle');
    const content=drawer?.querySelector(':scope > .inline-drawer-content')||drawer?.querySelector('.inline-drawer-content');
    if(!toggle||!content)throw new Error('找到了酒馆助手，但没有识别到它的原生折叠区域。');
    if(!isExpandedWithin(toggle,content))toggle.click();
    await waitFor(()=>isExpandedWithin(toggle,content)?content:null,3000,'酒馆助手折叠区域未能展开。',navigationSignal);
    assertActive(navigationSignal);
    const tab=await waitFor(()=>findScriptTab(helper),3000,'未找到酒馆助手原生「脚本」标签。',navigationSignal);tab.click();
    const containers=await waitFor(()=>{
      const visible=[...helper.querySelectorAll('[data-container-type]')].filter(x=>isVisibleWithin(x,helper));
      const loaded=visible.some(x=>x.querySelector('[data-type="script"]')||x.querySelector('[data-type="folder"]')||/暂无脚本|no scripts/i.test(x.textContent||''));
      return visible.length>=2&&loaded?visible:null;
    },5000,'酒馆助手脚本列表未能完成加载。',navigationSignal);
    await new Promise(resolve=>{
      let quiet=0,max=0,observer=null,done=false;
      const cleanup=()=>{
        observer?.disconnect();if(quiet)WIN.clearTimeout(quiet);if(max)WIN.clearTimeout(max);
        signal.removeEventListener('abort',finish);
        if(navigationSignal&&navigationSignal!==signal)navigationSignal.removeEventListener('abort',finish);
      };
      const finish=()=>{if(done)return;done=true;cleanup();resolve();};
      const schedule=()=>{if(quiet)WIN.clearTimeout(quiet);quiet=WIN.setTimeout(finish,320);};
      try{observer=new WIN.MutationObserver(schedule);observer.observe(helper,{childList:true,subtree:true,attributes:true,characterData:true,attributeFilter:['class','style','hidden']});}catch{}
      quiet=WIN.setTimeout(finish,520);max=WIN.setTimeout(finish,2600);
      signal.addEventListener('abort',finish,{once:true});
      if(navigationSignal&&navigationSignal!==signal)navigationSignal.addEventListener('abort',finish,{once:true});
    });
    assertActive(navigationSignal);
    const scripts=[...helper.querySelectorAll('[data-type="script"]')].filter(x=>isVisibleWithin(x,helper));
    const folders=[...helper.querySelectorAll('[data-type="folder"]')].filter(x=>isVisibleWithin(x,helper));
    const target=scripts.at(-1)||folders.at(-1)||containers.at(-1);
    target?.scrollIntoView?.({block:'end',inline:'nearest',behavior:'auto'});
    return Object.freeze({target:'tavern-helper',visibleScripts:scripts.length,scrolled:Boolean(target?.scrollIntoView)});
  }
  async function openRegex(navigationSignal){
    assertActive(navigationSignal);if(!nav.openExtensionsPanel())throw new Error('当前酒馆未找到原生「扩展」面板。');
    const regex=await waitFor(()=>{
      const root=DOC.querySelector('#regex_container');if(!root)return null;
      const drawer=root.closest('.drawer-content');if(drawer&&!drawer.classList.contains('openDrawer'))return null;
      return root;
    },5000,'未找到原生正则扩展。请确认当前酒馆已安装并启用 Regex。',navigationSignal);
    const drawer=regex.querySelector('.regex_settings .inline-drawer')||regex.querySelector('.inline-drawer');
    const toggle=drawer?.querySelector(':scope > .inline-drawer-toggle')||drawer?.querySelector('.inline-drawer-toggle');
    const content=drawer?.querySelector(':scope > .inline-drawer-content')||drawer?.querySelector('.inline-drawer-content');
    if(!toggle||!content)throw new Error('找到了正则扩展，但无法识别原生折叠区域。');
    if(!isExpandedWithin(toggle,content))toggle.click();
    await waitFor(()=>isExpandedWithin(toggle,content)?content:null,3000,'原生正则面板未能展开。',navigationSignal);
    assertActive(navigationSignal);
    regex.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'auto'});return Object.freeze({target:'regex'});
  }
  async function openWorldbook(navigationSignal){
    assertActive(navigationSignal);const current=WIN.SillyTavern?.getContext?.();
    if(!current)throw new Error('无法读取当前酒馆聊天上下文。');
    if(current.groupId!=null)throw new Error('当前为群聊，无法确定单个角色绑定的世界书。');
    const character=current.characterId!=null?current.characters?.[current.characterId]:null;
    const world=String(character?.data?.extensions?.world||'').trim();
    if(!world)throw new Error('当前角色没有绑定世界书。');
    if(!nav.openCharacterWorldBook())throw new Error('当前没有可用的单人角色聊天，无法跳转角色绑定世界书。');
    return Object.freeze({target:'character-worldbook',worldName:world});
  }
  async function openNativeTarget(targetId,navigationSignal){
    assertActive(navigationSignal);
    const target=findNativeTarget(targetId);
    if(!target)throw new Error('当前酒馆已找不到所选的原生顶栏图标。请重新打开设置并选择仍存在的图标。');
    target.icon.click();
    assertActive(navigationSignal);
    return Object.freeze({target:targetId,native:true});
  }
  function cancelNavigation(){
    const controller=activeNavigationController;
    activeNavigationController=null;activeNavigationTarget='';activeNavigation=null;
    controller?.abort();
  }
  function open(target){
    assertActive();const id=String(target||'');if(!isTargetId(id))return Promise.reject(new Error('未知的快捷入口目标。'));
    if(activeNavigation&&activeNavigationTarget===id)return activeNavigation;
    cancelNavigation();
    const controller=new WIN.AbortController();activeNavigationController=controller;activeNavigationTarget=id;
    const task=(async()=>{
      assertActive(controller.signal);
      return id==='tavern-helper'?await openTavernHelper(controller.signal):id==='regex'?await openRegex(controller.signal):id==='character-worldbook'?await openWorldbook(controller.signal):await openNativeTarget(id,controller.signal);
    })();
    let tracked;
    tracked=task.finally(()=>{
      if(activeNavigation===tracked){activeNavigation=null;activeNavigationController=null;activeNavigationTarget='';}
    });
    activeNavigation=tracked;return tracked;
  }
  function notify(error,callback){
    if(error?.name==='AbortError')return;
    const message=error?.message||String(error||'快捷入口跳转失败。');
    if(typeof callback==='function'){try{callback('error',message);return;}catch{}}
    try{WIN.toastr?.error?.(message,'TLE 快捷入口');}catch{console.warn('[TLE Session Shortcuts]',message);}
  }
  function handleEllipsisClick(event,callbacks={}){
    if(destroyed||signal.aborted)return false;
    if(suppressNextClick){clearSuppression();return true;}
    const profile=currentProfile(),target=profile.targets[0];
    if(!config.enabled||profile.mode!=='double'||!target||!getTargetDescriptor(target)||(Number(event?.detail)||0)===0)return false;
    if(clickTimer||Number(event?.detail)>=2){clearClick();try{callbacks.close?.();}catch{}void open(target).catch(error=>notify(error,callbacks.notify));return true;}
    clickTimer=WIN.setTimeout(()=>{clickTimer=0;try{callbacks.toggle?.();}catch{}},280);return true;
  }
  function makeButton(targetId){
    const item=getTargetDescriptor(targetId);if(!item)return null;
    const button=DOC.createElement('button');button.type='button';button.className='tle-session-shortcut-button';
    button.dataset.tleSessionShortcut='true';button.dataset.target=item.id;button.title=item.label;button.setAttribute('aria-label',item.label);
    const icon=DOC.createElement('i');icon.className=item.iconClass;icon.setAttribute('aria-hidden','true');button.appendChild(icon);return button;
  }
  function makeNativeDrawer(targetId){
    const item=getTargetDescriptor(targetId);if(!item)return null;
    const drawer=DOC.createElement('div');drawer.className='drawer tle-session-shortcut-drawer';
    drawer.id='tle-session-shortcut-drawer-'+item.id.replace(/[^A-Za-z0-9_-]/g,'-');drawer.dataset.tleSessionShortcutDrawer=item.id;
    const toggle=DOC.createElement('div');toggle.className='drawer-toggle drawer-header';
    const icon=DOC.createElement('button');icon.type='button';icon.className='drawer-icon '+item.iconClass;
    icon.title=item.label;icon.setAttribute('aria-label',item.label);icon.dataset.tleSessionShortcut='true';icon.dataset.target=item.id;
    icon.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();runShortcut(item.id);
    },{signal:presentationController?.signal||signal});
    toggle.appendChild(icon);drawer.appendChild(toggle);return drawer;
  }
  function closeRail(){rail?.remove();rail=null;}
  function closeSessionHero(){const close=DOC.querySelector('#tle-chat-tools-panel [data-chat-tools-close]');if(close?.isConnected)close.click();}
  function runShortcut(target){closeRail();closeSessionHero();void open(target).catch(error=>notify(error));}
  function openRail(direction,targets,button){
    closeRail();const container=DOC.createElement('div');container.className='tle-session-shortcuts-rail';container.dataset.direction=direction;
    container.setAttribute('role','toolbar');container.setAttribute('aria-label','自定义快捷入口');
    for(const target of targets){const child=makeButton(target);if(child)container.appendChild(child);}
    if(!container.childElementCount)return;
    container.addEventListener('click',event=>{const child=event.target?.closest?.('[data-tle-session-shortcut]');if(!child||!container.contains(child))return;event.preventDefault();event.stopPropagation();runShortcut(child.dataset.target);},{signal:presentationController?.signal||signal});
    DOC.body.appendChild(container);rail=container;if(button?.dataset.tleChatContextAvailable==='false')closeRail();
  }
  function suppressSyntheticClick(){clearSuppression();suppressNextClick=true;suppressTimer=WIN.setTimeout(clearSuppression,650);}
  function attachSwipe(button,targets){
    const swipeSignal=presentationController?.signal||signal;button.style.touchAction='none';let start=null;
    button.addEventListener('pointerdown',event=>{
      if(event.isPrimary===false||(event.pointerType&&event.pointerType!=='touch'&&event.pointerType!=='pen'))return;
      start={x:event.clientX,y:event.clientY,pointerId:event.pointerId};
    },{signal:swipeSignal});
    DOC.addEventListener('pointerup',event=>{
      if(!start||(start.pointerId!=null&&event.pointerId!==start.pointerId))return;
      const dx=event.clientX-start.x,dy=event.clientY-start.y;start=null;
      const left=dx<=-28&&Math.abs(dx)>=Math.abs(dy)*1.15,down=dy>=28&&Math.abs(dy)>=Math.abs(dx)*1.15;
      if(!left&&!down)return;event.preventDefault?.();event.stopPropagation?.();suppressSyntheticClick();openRail(left?'left':'down',targets,button);
    },{signal:swipeSignal});
    DOC.addEventListener('pointercancel',()=>{start=null;},{signal:swipeSignal});
  }
  function chatAvailable(button){
    if(button.dataset.tleChatContextAvailable==='true')return true;
    if(button.dataset.tleChatContextAvailable==='false')return false;
    return !button.hidden;
  }
  function syncTriggerLabel(button,mode){
    const sessionEnabled=button.dataset.tleChatToolsEnabled!=='false';
    if(!sessionEnabled&&(mode==='double'||mode==='swipe')){
      const label=mode==='double'?'快捷入口（双击）':'快捷入口（滑动）';button.setAttribute('aria-label',label);button.title=label;
    }else if(sessionEnabled&&button.getAttribute('aria-label')?.startsWith('快捷入口（')){
      button.setAttribute('aria-label','打开会话侠');button.title='会话侠';
    }
  }
  function teardownPresentation(){
    presentationController?.abort();presentationController=null;buttonObserver?.disconnect();buttonObserver=null;
    for(const drawer of directDrawers.splice(0))drawer.remove();
    closeRail();clearSuppression();
    if(activeButton?.isConnected)activeButton.style.touchAction='manipulation';activeButton=null;activeKey='';
  }
  function syncPresentation(){
    if(destroyed||!config.enabled){teardownPresentation();return;}
    const device=isMobile()?'mobile':'desktop',profile=config[device];
    const targets=(profile.mode==='double'?[profile.targets[0]]:profile.targets).filter(id=>Boolean(getTargetDescriptor(id))).slice(0,4);
    if(profile.mode==='off'||!targets.length){teardownPresentation();return;}
    const button=DOC.getElementById('tle-chat-tools-toggle');if(!button){teardownPresentation();return;}
    const holder=profile.mode==='direct'?DOC.getElementById('top-settings-holder'):null;
    if(profile.mode==='direct'&&!holder){teardownPresentation();return;}
    const key=device+':'+profile.mode+':'+targets.join(',')+':'+button.id;
    const directReady=profile.mode!=='direct'||(directDrawers.length===targets.length&&directDrawers.every(drawer=>drawer.isConnected&&drawer.parentElement===holder));
    if(key===activeKey&&button===activeButton&&directReady){
      syncTriggerLabel(button,profile.mode);
      const unavailable=!chatAvailable(button);
      for(const drawer of directDrawers){
        drawer.hidden=unavailable;
        drawer.querySelector('.drawer-icon')?.classList.toggle('tle-session-shortcut-unavailable',unavailable);
      }
      if(unavailable)closeRail();return;
    }
    teardownPresentation();activeButton=button;activeKey=key;syncTriggerLabel(button,profile.mode);
    presentationController=new WIN.AbortController();
    buttonObserver=new WIN.MutationObserver(()=>{
      syncTriggerLabel(button,profile.mode);
      const unavailable=!chatAvailable(button);
      for(const drawer of directDrawers){
        drawer.hidden=unavailable;
        drawer.querySelector('.drawer-icon')?.classList.toggle('tle-session-shortcut-unavailable',unavailable);
      }
      if(unavailable)closeRail();
    });
    buttonObserver.observe(button,{attributes:true,attributeFilter:['hidden','data-tle-chat-context-available','data-tle-chat-tools-enabled']});
    if(profile.mode==='double')return;
    if(profile.mode==='direct'){
      installStyles();
      for(const target of targets){
        const drawer=makeNativeDrawer(target);if(!drawer)continue;
        const unavailable=!chatAvailable(button);drawer.hidden=unavailable;
        drawer.querySelector('.drawer-icon')?.classList.toggle('tle-session-shortcut-unavailable',unavailable);
        holder.appendChild(drawer);directDrawers.push(drawer);
      }
      return;
    }
    if(profile.mode==='swipe'){installStyles();attachSwipe(button,targets);}
  }
  function handleOutsidePointerDown(event){if(!rail)return;if(event.target?.closest?.('.tle-session-shortcuts-rail'))return;closeRail();}
  function onEscape(event){if(event.key==='Escape'&&rail)closeRail();}
  function onChatChanged(){closeRail();clearClick();clearSuppression();cancelNavigation();}
  function onResize(){const mobile=isMobile();if(mobile!==lastMobile){lastMobile=mobile;clearClick();closeRail();syncPresentation();try{DOC.dispatchEvent(new WIN.CustomEvent(CONFIG_EVENT));}catch{}}}
  function watchNativeTargets(){
    nativeTargetObserver?.disconnect();nativeTargetObserver=null;
    const holder=DOC.getElementById('top-settings-holder');if(!holder)return;
    nativeTargetObserver=new WIN.MutationObserver(records=>{
      const changed=records.some(record=>[...record.addedNodes,...record.removedNodes].some(node=>{
        if(node?.nodeType!==1)return false;
        const drawer=node.matches?.('.drawer')?node:node.closest?.('.drawer')||node.querySelector?.('.drawer');
        const contextDrawer=record.target?.closest?.('.drawer');
        return Boolean((drawer||contextDrawer)&&!(drawer||contextDrawer).classList.contains('tle-session-shortcut-drawer')
          &&(drawer?.parentElement===holder||record.target===holder||contextDrawer?.parentElement===holder));
      }));
      if(!changed)return;
      renderSettings();
      if(config.enabled)syncPresentation();
    });
    nativeTargetObserver.observe(holder,{childList:true,subtree:true});
  }
  function onBodyMutations(records){
    let relevant=false;for(const record of records)for(const node of record.addedNodes){
      if(node?.nodeType!==1)continue;
      if(node.id==='top-settings-holder'||node.querySelector?.('#top-settings-holder'))watchNativeTargets();
      if(node.id==='tle-control-panel'||node.id==='tle-chat-tools-toggle'||node.id==='top-settings-holder'||node.querySelector?.('#tle-control-panel, #tle-chat-tools-toggle, #top-settings-holder')){relevant=true;break;}
    }
    if(relevant){attachSettings();syncPresentation();}
  }
  function setConfig(next){
    assertActive();config=normalize({enabled:next?.enabled??config.enabled,desktop:{...config.desktop,...(next?.desktop||{})},mobile:{...config.mobile,...(next?.mobile||{})}});
    saveConfig();return getStatus();
  }
  function destroy(){
    if(destroyed)return false;destroyed=true;cancelNavigation();clearClick();clearSuppression();closeRail();teardownPresentation();bodyObserver?.disconnect();bodyObserver=null;
    WIN.removeEventListener('resize',onResize);WIN.removeEventListener('chat_changed',onChatChanged);DOC.removeEventListener('keydown',onEscape);
    WIN.removeEventListener('pointerdown',handleOutsidePointerDown,true);nativeTargetObserver?.disconnect();nativeTargetObserver=null;settingsRoot?.remove();settingsRoot=null;
    DOC.getElementById('tle-session-shortcuts-style')?.remove();try{DOC.dispatchEvent(new WIN.CustomEvent(CONFIG_EVENT));}catch{}
    signal.removeEventListener('abort',destroy);return true;
  }
  function getStatus(){
    return Object.freeze({version:VERSION,destroyed,enabled:config.enabled,
      desktop:Object.freeze({mode:config.desktop.mode,targets:Object.freeze([...config.desktop.targets])}),
      mobile:Object.freeze({mode:config.mobile.mode,targets:Object.freeze([...config.mobile.targets])}),navigating:Boolean(activeNavigation)});
  }
  bodyObserver=new WIN.MutationObserver(onBodyMutations);bodyObserver.observe(DOC.body,{childList:true,subtree:true});
  attachSettings();watchNativeTargets();syncPresentation();WIN.addEventListener('resize',onResize);WIN.addEventListener('chat_changed',onChatChanged);
  DOC.addEventListener('keydown',onEscape);WIN.addEventListener('pointerdown',handleOutsidePointerDown,true);
  signal.addEventListener('abort',destroy,{once:true});try{DOC.dispatchEvent(new WIN.CustomEvent(CONFIG_EVENT));}catch{}
  return Object.freeze({version:VERSION,open,handleEllipsisClick,requiresEllipsisTrigger,setConfig,destroy,getStatus});
}
