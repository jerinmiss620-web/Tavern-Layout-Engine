// Session Shortcuts · independent Core API v3 package.
import { createHelperScriptMenu } from './helper-script-menu.js';

export function createSessionShortcutsModule(context) {
  if (context?.apiVersion !== 3) throw new Error('Session Shortcuts requires Core API v3.');
  const host = context.services.get('host');
  const WIN = host?.hostWindow, DOC = host?.hostDocument, signal = context.signal;
  const nav = context.services.get('native-navigation');
  const quickView = context.services.get('quick-ui');
  if (!host?.getLegacyStorageItem || !host?.setLegacyStorageItem
    || !WIN || !DOC || !signal || signal.aborted
    || !nav?.openPanel || !nav?.openCharacterWorldBook || !nav?.getCharacterWorldBookInfo
    || !quickView?.makePanel || !quickView?.isCurrentPanel || !quickView?.closePanel || !quickView?.destroy) {
    throw new Error('Session Shortcuts is missing a required Core API v3 service.');
  }
  const performanceSampler = WIN?.__TLE_PERFORMANCE_SAMPLER_V1__ || null;
  const VERSION='1.0.10', CONFIG_KEY='tle.sessionShortcuts.config.v2';
  const LEGACY_KEY='tle.chatTools.doubleClickTarget.v1', CONFIG_EVENT='tle-session-shortcuts-config-change';
  // Font Awesome Unicode contract: chat f27a, Session Hero f141, World Book f827,
  // Regex f00b (table-list), Tavern Helper f552 (toolbox). Reserved for a future feature: f3e0 (image-portrait).
  const TARGETS=[
    {id:'tavern-helper',label:'酒馆助手 · 脚本管理',icon:'fa-toolbox'},
    {id:'tavern-helper-menu',label:'酒馆助手快捷操作菜单',icon:'fa-list-check'},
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
  const DRAWER_LABELS={
    'left-nav-panel':'AI响应配置','sys-settings-panel':'API连接配置',rm_api_block:'API连接配置',API:'API连接配置',
    AdvancedFormatting:'高级格式化设置',WorldInfo:'世界书','user-settings-block':'用户设置',
    Backgrounds:'背景','bg-menu':'背景',rm_extensions_block:'扩展程序',extensions_settings:'扩展程序',
    PersonaManagement:'用户设定管理','right-nav-panel':'角色管理'
  };
  const DRAWER_BUTTON_LABELS={
    'ai-config-button':'AI响应配置',leftNavDrawer:'AI响应配置',
    'sys-settings-button':'API连接配置','api-config-button':'API连接配置',
    'advanced-formatting-button':'高级格式化设置','WI-SP-button':'世界书','world-info-button':'世界书',
    'user-settings-button':'用户设置','backgrounds-button':'背景',
    'extensions-settings-button':'扩展程序','persona-management-button':'用户设定管理',
    'persona-drawer':'用户设定管理',rightNavHolder:'角色管理',
    'character-management-button':'角色管理','tle-organizer-entry':'整理侠'
  };
  const DRAWER_LABEL_ALIASES=new Map([
    ['ai response configuration','AI响应配置'],['ai 响应配置','AI响应配置'],['预设管理','AI响应配置'],
    ['api connections','API连接配置'],['api connection configuration','API连接配置'],
    ['api configuration','API连接配置'],['api 配置','API连接配置'],['api 连接配置','API连接配置'],
    ['advanced formatting','高级格式化设置'],['高级格式化','高级格式化设置'],
    ['world info','世界书'],['world lore','世界书'],['world book','世界书'],
    ['世界/知识书','世界书'],['世界书管理','世界书'],
    ['user settings','用户设置'],['background','背景'],['backgrounds','背景'],
    ['change background image','背景'],['背景设置','背景'],
    ['extension','扩展程序'],['extensions','扩展程序'],['扩展','扩展程序'],
    ['persona management','用户设定管理'],['user persona','用户设定管理'],
    ['user identity management','用户设定管理'],['user 身份管理','用户设定管理'],
    ['character management','角色管理']
  ]);
  function normalizeNativeTargetLabel(value){
    const label=String(value||'').replace(/\s+/g,' ').trim();
    if(!label)return '';
    return DRAWER_LABEL_ALIASES.get(label.toLowerCase())||label;
  }
  function nativeTargetLabel(drawer,icon,toggle){
    const navLabel=String(drawer?.querySelector?.(':scope > .tle-v3-drawer-label, :scope > .tle-drawer-label')?.textContent||'').trim();
    if(navLabel)return normalizeNativeTargetLabel(navLabel);
    const panels=[...(drawer?.querySelectorAll?.('.drawer-content[id]')||[])];
    const known=panels.map(panel=>DRAWER_LABELS[panel.id]).find(Boolean)||DRAWER_BUTTON_LABELS[drawer?.id];
    const title=[toggle,icon,drawer,...panels]
      .flatMap(element=>[
        element?.getAttribute?.('aria-label'),
        element?.getAttribute?.('title'),
        element?.getAttribute?.('data-i18n')?.replace(/^\[title\]/,'')
      ])
      .find(value=>String(value||'').trim());
    const normalized=normalizeNativeTargetLabel(title);
    return known||normalized||'酒馆原生顶栏图标';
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
      return {id:String(targetId),drawer,toggle,icon,label:nativeTargetLabel(drawer,icon,toggle),iconClass:nativeTargetIconClass(icon),native:true};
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
      seen.add(id);result.push({id,label:nativeTargetLabel(drawer,icon,toggle),iconClass:nativeTargetIconClass(icon),native:true});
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
  let destroyed=false, activeNavigation=null, activeNavigationController=null, activeNavigationTarget='', clickTimer=0, suppressTimer=0, suppressNextClick=null;
  let settingsRoot=null,rail=null,activeButton=null,activeKey='';
  let helperMenuPanel=null,helperMenuInstance=null;
  let presentationController=null,buttonObserver=null,bodyObserver=null,nativeTargetObserver=null,lastMobile=isMobile();
  let foldManagerActive=false,foldObserver=null,foldRoot=null,foldContainer=null,foldHolder=null,foldPanelOpen=false,foldTimer=0,foldPending=null,programmaticFoldDepth=0;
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
    try{const saved=host.getLegacyStorageItem(CONFIG_KEY);if(saved)return normalize(JSON.parse(saved));}catch{}
    const next=normalize(DEFAULT);
    try{const old=host.getLegacyStorageItem(LEGACY_KEY);if(old==='tavern-helper'||old==='character-worldbook'){next.mobile.mode='double';next.mobile.targets[0]=old;}else if(old==='off')next.mobile.mode='off';}catch{}
    return next;
  }
  let config=loadConfig();
  function removeLegacyNavigationShortcuts(){
    const holder=DOC.getElementById('top-settings-holder');
    holder?.querySelectorAll?.(':scope > .tle-session-shortcut-drawer').forEach(drawer=>drawer.remove());
  }
  removeLegacyNavigationShortcuts();
  function clearClick(){if(clickTimer)WIN.clearTimeout(clickTimer);clickTimer=0;}
  function clearSuppression(){if(suppressTimer)WIN.clearTimeout(suppressTimer);suppressTimer=0;suppressNextClick=null;}
  function currentProfile(){return config[isMobile()?'mobile':'desktop'];}
  function requiresEllipsisTrigger(){const p=currentProfile();return config.enabled&&(p.mode==='double'||p.mode==='swipe')&&Boolean(getTargetDescriptor(p.targets[0]));}
  function renderSettings(root=settingsRoot){
    if(!root)return;
    const enabled=root.querySelector('[data-shortcuts-enabled]');if(enabled)enabled.checked=config.enabled;
    for(const device of ['desktop','mobile']){
      const p=config[device],mode=root.querySelector('[data-shortcuts-mode="'+device+'"]');if(mode)mode.value=p.mode;
      const rows=[...root.querySelectorAll('[data-shortcuts-target-row][data-profile="'+device+'"]')];
      rows.forEach((row,i)=>{const select=row.querySelector('[data-shortcuts-target]');if(select)populateTargetSelect(select,p.targets[i]||'');row.hidden=p.mode==='off'||(p.mode==='double'&&i>0);});
      const swipeHelp=root.querySelector('[data-shortcuts-swipe-help="'+device+'"]');if(swipeHelp)swipeHelp.hidden=p.mode!=='swipe';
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
    try{host.setLegacyStorageItem(CONFIG_KEY,JSON.stringify(config));}catch(error){notify(error);}
    renderSettings();syncPresentation();
    try{DOC.dispatchEvent(new WIN.Event(CONFIG_EVENT));}catch{}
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
      'body[data-tle-chat-tools-blocked="true"] .tle-session-shortcuts-rail{display:none!important;pointer-events:none!important;}',
      '.tle-session-shortcuts-rail[data-persistent="true"]{pointer-events:auto;}',
      '#tle-control-panel .tle-shortcuts-settings{margin-top:10px;}',
      '#tle-control-panel .tle-shortcuts-settings>.inline-drawer-toggle{margin-bottom:0;}',
      '#tle-control-panel .tle-shortcuts-content{padding-top:6px;}',
      '#tle-control-panel .tle-shortcuts-profile{margin-top:12px;padding:0;border:0;border-radius:0;}',
      '#tle-control-panel .tle-shortcuts-profile-title{font-weight:600;margin-bottom:6px;}',
      '#tle-control-panel .tle-shortcuts-mode-row,#tle-control-panel .tle-shortcuts-target-row{display:grid;grid-template-columns:4.6em minmax(0,1fr);align-items:center;gap:8px;}',
      '#tle-control-panel .tle-shortcuts-mode-row>span,#tle-control-panel .tle-shortcuts-target-row>span{min-width:0;white-space:nowrap;font-size:12px;color:var(--SmartThemeEmColor,var(--SmartThemeBodyColor,inherit));}',
      '#tle-control-panel .tle-shortcuts-mode-row>select,#tle-control-panel .tle-shortcuts-target-row>select{width:100%;min-width:0;box-sizing:border-box;}',
      '#tle-control-panel .tle-shortcuts-target-row{margin-top:6px;}',
      '#tle-control-panel .tle-shortcuts-target-row[hidden],#tle-control-panel .tle-shortcuts-swipe-help[hidden]{display:none!important;}',
      '#tle-control-panel .tle-shortcuts-swipe-help{font-size:12px;line-height:1.5;margin:5px 0 8px;}',
    ].join('\n');DOC.head?.appendChild(style);
  }
  function createSettings(){
    const root=DOC.createElement('div');root.className='inline-drawer wide100p flexFlowColumn tle-shortcuts-settings';root.dataset.tleSessionShortcutsSettings='true';
    const heading=DOC.createElement('div');heading.className='inline-drawer-toggle inline-drawer-header interactable';
    heading.setAttribute('role','button');heading.tabIndex=0;heading.setAttribute('aria-expanded','false');
    const title=DOC.createElement('b');title.textContent='自定义快捷入口';
    const chevron=DOC.createElement('div');chevron.className='fa-solid fa-circle-chevron-down inline-drawer-icon down interactable';chevron.setAttribute('aria-hidden','true');
    heading.append(title,chevron);root.appendChild(heading);
    const content=DOC.createElement('div');content.className='inline-drawer-content tle-shortcuts-content';content.style.display='none';root.appendChild(content);
    const toggleContent=()=>{
      const expanded=content.style.display!=='none';
      content.style.display=expanded?'none':'block';
      if(!expanded)renderSettings(root);
      heading.setAttribute('aria-expanded',String(!expanded));
      chevron.className='fa-solid inline-drawer-icon interactable '+(!expanded?'fa-circle-chevron-up up':'fa-circle-chevron-down down');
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
    desc.textContent='默认关闭。PC 与手机分别配置；入口顺序就是图标顺序。直接呈现会在聊天界面右上角「···」左侧显示图标，不会加入酒馆导航栏。滑动方式的起点和方向见对应设备的操作说明。';
    content.appendChild(desc);
    for(const device of ['desktop','mobile']){
      const profile=DOC.createElement('div');profile.className='tle-shortcuts-profile';profile.dataset.shortcutsProfile=device;
      const profileTitle=DOC.createElement('div');profileTitle.className='tle-shortcuts-profile-title';profileTitle.textContent=device==='desktop'?'桌面端（PC）':'移动端（手机）';profile.appendChild(profileTitle);
      const modeLabel=DOC.createElement('label');modeLabel.className='tle-shortcuts-mode-row';
      const modeText=DOC.createElement('span');modeText.textContent='呈现方式';
      const mode=DOC.createElement('select');mode.className='tle-section-select';mode.dataset.shortcutsMode=device;
      for(const [value,labelText] of [['off','关闭'],['direct','直接呈现图标'],['swipe','从「···」起滑展开'],['double','双击「···」']]){
        const option=DOC.createElement('option');option.value=value;option.textContent=labelText;mode.appendChild(option);
      }
      modeLabel.append(modeText,mode);profile.appendChild(modeLabel);
      const swipeHelp=DOC.createElement('p');swipeHelp.className='tle-muted tle-shortcuts-swipe-help';swipeHelp.dataset.shortcutsSwipeHelp=device;
      swipeHelp.textContent='操作：手指或触控笔按住聊天界面右上角「···」按钮，从按钮上向左或向下滑动，松手后展开快捷栏。不是从屏幕边缘或聊天空白处滑动。'+(device==='desktop'?' 普通鼠标拖动不触发。':'');
      profile.appendChild(swipeHelp);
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
  function getExtensionsRoot(){return DOC.querySelector('#rm_extensions_block')||DOC.querySelector('#extensions_settings');}
  function getExtensionsContainer(root=getExtensionsRoot()){return root?.closest('.drawer-content')||root||null;}
  function isExtensionsPanelOpen(){
    const container=getExtensionsContainer();if(!container)return false;
    if(container.classList?.contains('openDrawer'))return true;
    if(container.classList?.contains('closedDrawer'))return false;
    return isVisibleWithin(container,container.parentElement);
  }
  function isExtensionsDrawer(drawer){
    if(!drawer)return false;
    const root=getExtensionsRoot(),icon=drawer.querySelector?.('.drawer-icon');
    return Boolean((root&&(drawer===root.closest('.drawer')||drawer.contains(root)))
      ||/extension|扩展/i.test(String(drawer.id||'')+' '+String(icon?.getAttribute?.('title')||'')));
  }
  function isExtensionsNativeTarget(target){return Boolean(target?.drawer&&isExtensionsDrawer(target.drawer));}
  function requiresFoldManagement(){
    if(!config.enabled)return false;
    const profile=currentProfile();if(profile.mode==='off')return false;
    const targets=profile.mode==='double'?[profile.targets[0]]:profile.targets;
    return targets.some(id=>id==='tavern-helper'||id==='tavern-helper-menu'||id==='regex'||isExtensionsNativeTarget(findNativeTarget(id)));
  }
  function getExtensionFoldEntries(root=getExtensionsRoot()){
    if(!root?.isConnected)return [];
    return [...root.querySelectorAll('.inline-drawer')].filter(drawer=>{
      for(let node=drawer.parentElement;node&&node!==root;node=node.parentElement)if(node.classList?.contains('inline-drawer-content'))return false;
      let node=drawer.parentElement;while(node&&node!==root)node=node.parentElement;
      if(node!==root)return false;
      const toggle=drawer.querySelector(':scope > .inline-drawer-toggle')||drawer.querySelector('.inline-drawer-toggle');
      const content=drawer.querySelector(':scope > .inline-drawer-content')||drawer.querySelector('.inline-drawer-content');
      return Boolean(toggle&&content);
    }).map(drawer=>({
      drawer,
      toggle:drawer.querySelector(':scope > .inline-drawer-toggle')||drawer.querySelector('.inline-drawer-toggle'),
      content:drawer.querySelector(':scope > .inline-drawer-content')||drawer.querySelector('.inline-drawer-content'),
    }));
  }
  function findExtensionFoldEntry(scope,selector){
    const candidate=scope?.matches?.(selector)?scope:scope?.querySelector?.(selector);
    if(!candidate)return null;
    const drawer=candidate.classList?.contains('inline-drawer')?candidate:candidate.closest?.('.inline-drawer');
    return getExtensionFoldEntries().find(entry=>entry.drawer===drawer)||null;
  }
  function isExpandedFold(entry){return Boolean(entry&&isExpandedWithin(entry.toggle,entry.content));}
  function clickExtensionFold(entry){
    if(!entry?.toggle?.isConnected)return false;
    programmaticFoldDepth++;
    try{entry.toggle.click();return true;}finally{programmaticFoldDepth--;}
  }
  async function setExtensionFoldState(except=null,navigationSignal=signal){
    const root=getExtensionsRoot();if(!root)return Object.freeze({foldCount:0,expanded:null});
    const entries=getExtensionFoldEntries(root);
    const target=except?entries.find(entry=>entry.drawer===(except.drawer||except)):null;
    if(except&&!target)throw new Error('目标扩展折叠区域已被替换，无法完成导航。');
    let changed=false;
    for(const entry of entries){
      const shouldExpand=Boolean(target&&entry.drawer===target.drawer);
      if(isExpandedFold(entry)!==shouldExpand)changed=clickExtensionFold(entry)||changed;
    }
    const matches=()=>{
      const current=getExtensionFoldEntries(root);
      const currentTarget=target?current.find(entry=>entry.drawer===target.drawer):null;
      if(target&&!currentTarget)return false;
      return current.every(entry=>isExpandedFold(entry)===Boolean(currentTarget&&currentTarget.drawer===entry.drawer));
    };
    // The initial pass already confirmed every current fold when nothing
    // changed. Only native clicks require a second, settled-state validation.
    if(changed){
      await waitFor(()=>matches()?true:null,3000,target?'目标扩展折叠区域未能完成展开。':'其他扩展折叠区域未能全部闭合。',navigationSignal);
      if(!matches())throw new Error('扩展折叠状态未能同步。');
    }
    return Object.freeze({foldCount:entries.length,expanded:target?.drawer?.id||null});
  }
  function scheduleExtensionFoldState(entry=null){
    if(!foldManagerActive)return;
    if(foldTimer)WIN.clearTimeout(foldTimer);
    foldPending=entry?.drawer||null;
    foldTimer=WIN.setTimeout(()=>{
      foldTimer=0;const requested=foldPending;foldPending=null;
      const target=requested?getExtensionFoldEntries().find(item=>item.drawer===requested):null;
      void setExtensionFoldState(target&&isExpandedFold(target)?target:null).catch(error=>{
        if(error?.name!=='AbortError')WIN.console?.warn?.('[TLE Session Shortcuts] 扩展折叠状态同步失败：',error);
      });
    },0);
  }
  function onExtensionFoldClick(event){
    if(!foldManagerActive||programmaticFoldDepth)return;
    const toggle=event.target?.closest?.('.inline-drawer-toggle');if(!toggle)return;
    const entry=getExtensionFoldEntries().find(item=>item.toggle===toggle);
    if(entry)scheduleExtensionFoldState(entry);
  }
  function onNativeDrawerClick(event){
    if(!foldManagerActive||programmaticFoldDepth)return;
    const toggle=event.target?.closest?.('.drawer-toggle');if(!toggle)return;
    const drawer=toggle.closest?.('.drawer');if(!drawer||activeNavigationTarget)return;
    if(isExtensionsDrawer(drawer)||isExtensionsPanelOpen())scheduleExtensionFoldState(null);
  }
  function onTleNavigationClick(event){
    if(!foldManagerActive||activeNavigationTarget)return;
    if(event.target?.closest?.('.tle-session-shortcuts-rail'))return;
    const inPanel=event.target?.closest?.('#tle-control-panel, #tle-chat-tools-panel');
    const trigger=event.target?.closest?.('#tle-chat-tools-toggle');
    if(!inPanel&&!(trigger&&(Number(event.detail)||0)<2))return;
    // Opening the native Extensions drawer already closes its top-level folds.
    // Unrelated TLE controls must not repeatedly scan a closed drawer.
    if(foldPanelOpen||isExtensionsPanelOpen())scheduleExtensionFoldState(null);
  }
  function onExtensionsPanelMutation(){
    if(!foldManagerActive)return;
    const open=isExtensionsPanelOpen(),changed=open!==foldPanelOpen;foldPanelOpen=open;
    if(changed&&!activeNavigationTarget)scheduleExtensionFoldState(null);
  }
  function detachFoldManager(){
    DOC.removeEventListener('click',onTleNavigationClick,true);
    if(foldTimer)WIN.clearTimeout(foldTimer);foldTimer=0;foldPending=null;
    foldRoot?.removeEventListener('click',onExtensionFoldClick,true);
    foldHolder?.removeEventListener('click',onNativeDrawerClick,true);
    foldObserver?.disconnect();foldObserver=null;
    foldRoot=null;foldContainer=null;foldHolder=null;foldPanelOpen=false;foldManagerActive=false;
  }
  function syncFoldManager(){
    if(!requiresFoldManagement()){if(foldManagerActive)detachFoldManager();return;}
    if(!foldManagerActive)DOC.addEventListener('click',onTleNavigationClick,true);
    foldManagerActive=true;
    const holder=DOC.getElementById('top-settings-holder');
    if(holder!==foldHolder){
      foldHolder?.removeEventListener('click',onNativeDrawerClick,true);
      foldHolder=holder;foldHolder?.addEventListener('click',onNativeDrawerClick,true);
    }
    const root=getExtensionsRoot(),container=getExtensionsContainer(root);
    if(root!==foldRoot||container!==foldContainer){
      foldRoot?.removeEventListener('click',onExtensionFoldClick,true);
      foldObserver?.disconnect();foldObserver=null;foldRoot=root;foldContainer=container;
      foldRoot?.addEventListener('click',onExtensionFoldClick,true);
      if(foldRoot||foldContainer){
        foldObserver=new WIN.MutationObserver(onExtensionsPanelMutation);
        if(foldRoot&&foldContainer===foldRoot)foldObserver.observe(foldRoot,{attributes:true,attributeFilter:['class','style','hidden','aria-hidden'],childList:true});
        else{
          if(foldContainer)foldObserver.observe(foldContainer,{attributes:true,attributeFilter:['class','style','hidden','aria-hidden']});
          if(foldRoot)foldObserver.observe(foldRoot,{childList:true});
        }
      }
      foldPanelOpen=isExtensionsPanelOpen();
      if(foldPanelOpen&&!activeNavigationTarget)scheduleExtensionFoldState(null);
    }
  }
  async function ensureExtensionsPanelOpen(navigationSignal){
    let root=getExtensionsRoot();
    if(root&&isExtensionsPanelOpen()){if(foldManagerActive)foldPanelOpen=true;return root;}
    const result=nav.openPanel('extensions');
    if(!result?.available)throw new Error(result?.reason||'当前酒馆未找到原生「扩展」面板。');
    const opened=await waitFor(()=>{
      root=getExtensionsRoot();
      return root&&isExtensionsPanelOpen()?root:null;
    },5000,'原生「扩展」面板未能打开。',navigationSignal);
    if(foldManagerActive)foldPanelOpen=isExtensionsPanelOpen();
    return opened;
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
    assertActive(navigationSignal);await ensureExtensionsPanelOpen(navigationSignal);
    const helper=await waitFor(()=>{
      const root=DOC.querySelector('#tavern_helper');if(!root)return null;
      const drawer=root.closest('.drawer-content');if(drawer&&!drawer.classList.contains('openDrawer'))return null;
      return root;
    },5000,'未检测到酒馆助手。请确认已安装并启用酒馆助手扩展。',navigationSignal);
    const fold=await waitFor(()=>findExtensionFoldEntry(helper,'.inline-drawer'),3000,'找到了酒馆助手，但没有识别到它的原生顶层折叠区域。',navigationSignal);
    await setExtensionFoldState(fold,navigationSignal);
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
    assertActive(navigationSignal);await ensureExtensionsPanelOpen(navigationSignal);
    const regex=await waitFor(()=>{
      const root=DOC.querySelector('#regex_container');if(!root)return null;
      const drawer=root.closest('.drawer-content');if(drawer&&!drawer.classList.contains('openDrawer'))return null;
      return root;
    },5000,'未找到原生正则扩展。请确认当前酒馆已安装并启用 Regex。',navigationSignal);
    const fold=await waitFor(()=>findExtensionFoldEntry(regex,'.regex_settings .inline-drawer')||findExtensionFoldEntry(regex,'.inline-drawer'),3000,'找到了正则扩展，但无法识别原生顶层折叠区域。',navigationSignal);
    await setExtensionFoldState(fold,navigationSignal);
    assertActive(navigationSignal);
    regex.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'auto'});return Object.freeze({target:'regex'});
  }
  async function openWorldbook(navigationSignal){
    assertActive(navigationSignal);
    const info=nav.getCharacterWorldBookInfo();
    if(!info?.available)throw new Error(info?.reason||'当前角色没有可用的绑定世界书。');
    if(foldManagerActive)await setExtensionFoldState(null,navigationSignal);
    const result=await nav.openCharacterWorldBook();
    if(!result?.available||result.targetId==='character') {
      throw new Error(result?.reason||'角色绑定世界书已变化，无法完成跳转。');
    }
    assertActive(navigationSignal);
    return Object.freeze({target:'character-worldbook',worldName:info.worldName});
  }
  async function openNativeTarget(targetId,navigationSignal){
    assertActive(navigationSignal);
    const target=findNativeTarget(targetId);
    if(!target)throw new Error('当前酒馆已找不到所选的原生顶栏图标。请重新打开设置并选择仍存在的图标。');
    if(isExtensionsNativeTarget(target)){
      if(!isExtensionsPanelOpen())target.icon.click();
      await waitFor(()=>{
        const root=getExtensionsRoot();
        return root&&isExtensionsPanelOpen()?root:null;
      },5000,'原生「扩展」面板未能显示。',navigationSignal);
      if(foldManagerActive)foldPanelOpen=isExtensionsPanelOpen();
      await setExtensionFoldState(null,navigationSignal);
    }else{
      if(foldManagerActive)await setExtensionFoldState(null,navigationSignal);
      target.icon.click();
    }
    assertActive(navigationSignal);
    return Object.freeze({target:targetId,native:true});
  }
  function cancelNavigation(){
    const controller=activeNavigationController;
    activeNavigationController=null;activeNavigationTarget='';activeNavigation=null;
    controller?.abort();
  }
  function toggleHelperQuickMenu(trigger=null){
    assertActive();
    if(helperMenuPanel&&quickView.isCurrentPanel(helperMenuPanel)){quickView.closePanel(false);return Object.freeze({target:'tavern-helper-menu',opened:false});}
    const panel=quickView.makePanel('酒馆助手脚本',trigger?.isConnected?trigger:null,'helper-script-menu');helperMenuPanel=panel;
    panel.abort.signal.addEventListener('abort',()=>{helperMenuInstance?.destroy();helperMenuInstance=null;if(helperMenuPanel===panel)helperMenuPanel=null;},{once:true});
    try{
      helperMenuInstance=createHelperScriptMenu({host,panel,signal:panel.abort.signal,onJump:()=>{
        if(quickView.isCurrentPanel(panel))quickView.closePanel(false);
        void open('tavern-helper').catch(error=>notify(error));
      }});
    }catch(error){if(quickView.isCurrentPanel(panel))quickView.closePanel(false);throw error;}
    return Object.freeze({target:'tavern-helper-menu',opened:true});
  }
  function open(target,options={}){
    assertActive();const id=String(target||'');
    if(!isTargetId(id))return Promise.reject(new Error('未知的快捷入口目标。'));
    if(id==='tavern-helper-menu'){cancelNavigation();try{return Promise.resolve(toggleHelperQuickMenu(options?.trigger||null));}catch(error){return Promise.reject(error);}}
    if(foldTimer)WIN.clearTimeout(foldTimer);foldTimer=0;foldPending=null;
    if(activeNavigation&&activeNavigationTarget===id)return activeNavigation;
    cancelNavigation();
    const controller=new WIN.AbortController();activeNavigationController=controller;activeNavigationTarget=id;
    const task=(async()=>{assertActive(controller.signal);return id==='tavern-helper'?await openTavernHelper(controller.signal):id==='regex'?await openRegex(controller.signal):id==='character-worldbook'?await openWorldbook(controller.signal):await openNativeTarget(id,controller.signal);})();
    let tracked;tracked=task.finally(()=>{if(activeNavigation===tracked){activeNavigation=null;activeNavigationController=null;activeNavigationTarget='';}});
    activeNavigation=tracked;return tracked;
  }
  function notify(error,callback){
    if(error?.name==='AbortError')return;
    const message=error?.message||String(error||'快捷入口跳转失败。');
    if(typeof callback==='function'){try{callback('error',message);return;}catch{}}
    try{host.notify('error',message,'TLE 快捷入口');}
    catch{try{WIN.console?.error?.('[TLE Session Shortcuts]',message);}catch{}}
  }
  function handleEllipsisClick(event,callbacks={}){
    if(destroyed||signal.aborted)return false;
    if(consumeSwipeClick(event))return true;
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
  function closeRail(){rail?.remove();rail=null;}
  function closeSessionHero(){const close=DOC.querySelector('#tle-chat-tools-panel [data-chat-tools-close]');if(close?.isConnected)close.click();}
  function runShortcut(target,keepRail=false,trigger=null){if(!keepRail)closeRail();closeSessionHero();void open(target,{trigger}).catch(error=>notify(error));}
  function openRail(direction,targets,button,persistent=false){
    closeRail();const container=DOC.createElement('div');container.className='tle-session-shortcuts-rail';container.dataset.direction=direction;
    container.dataset.persistent=persistent?'true':'false';
    container.setAttribute('role','toolbar');container.setAttribute('aria-label','自定义快捷入口');
    for(const target of targets){const child=makeButton(target);if(child)container.appendChild(child);}
    if(!container.childElementCount)return;
    let pointerPress=null,ignorePointerClick=null;
    const railSignal=presentationController?.signal||signal;
    container.addEventListener('pointerdown',event=>{
      const child=event.target?.closest?.('[data-tle-session-shortcut]');
      if(!child||!container.contains(child)||event.isPrimary===false)return;
      if(Number.isFinite(Number(event.button))&&Number(event.button)!==0)return;
      // A new physical press invalidates any click that the previous pointerup
      // may not have produced.
      ignorePointerClick=null;
      pointerPress={button:child,pointerId:event.pointerId??null,x:Number(event.clientX),y:Number(event.clientY)};
    },{signal:railSignal});
    container.addEventListener('pointerup',event=>{
      const press=pointerPress;pointerPress=null;
      if(!press||!press.button?.isConnected||!container.contains(press.button))return;
      const child=event.target?.closest?.('[data-tle-session-shortcut]');
      if(child!==press.button||(press.pointerId!=null&&event.pointerId!=null&&press.pointerId!==event.pointerId))return;
      const x=Number(event.clientX),y=Number(event.clientY);
      const moved=Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(press.x)&&Number.isFinite(press.y)
        ?Math.hypot(x-press.x,y-press.y):0;
      // Pointerup is the reliable end of a mobile tap. Do the navigation here
      // instead of waiting for a browser-generated compatibility click.
      ignorePointerClick={button:child,at:WIN.performance?.now?.()??WIN.Date.now()};
      event.preventDefault?.();event.stopPropagation?.();
      if(moved<=24)runShortcut(child.dataset.target,persistent,child);
    },{signal:railSignal});
    container.addEventListener('pointercancel',()=>{pointerPress=null;},{signal:railSignal});
    container.addEventListener('click',event=>{
      const child=event.target?.closest?.('[data-tle-session-shortcut]');
      if(!child||!container.contains(child))return;
      const pending=ignorePointerClick;
      if(pending){
        const age=(WIN.performance?.now?.()??WIN.Date.now())-pending.at;
        if(pending.button===child&&age<=500&&Number(event.detail)>0){
          ignorePointerClick=null;
          event.preventDefault();event.stopPropagation();return;
        }
        if(age>500||pending.button!==child)ignorePointerClick=null;
      }
      // Pointer-generated clicks are consumed above after pointerup. This
      // remains the fallback for keyboard activation and hosts that omit
      // pointerup delivery to the rail.
      event.preventDefault();event.stopPropagation();runShortcut(child.dataset.target,persistent,child);
    },{signal:railSignal});
    DOC.body.appendChild(container);rail=container;container.hidden=!chatAvailable(button);
  }
  function suppressSyntheticClick(){
    clearSuppression();
    suppressNextClick=true;
    // The next physical click on the ellipsis is the compatibility click from
    // pointerup. A new pointerdown on the ellipsis clears this first, so a real
    // subsequent tap is never swallowed when the browser emits no click.
    suppressTimer=WIN.setTimeout(clearSuppression,350);
  }
  function consumeSwipeClick(event){
    if(!suppressNextClick)return false;
    const shouldSuppress=Number(event?.detail)>0;
    clearSuppression();
    return shouldSuppress;
  }
  function attachSwipe(button,targets){
    const swipeSignal=presentationController?.signal||signal;button.style.touchAction='none';let start=null;
    button.addEventListener('pointerdown',event=>{
      if(suppressNextClick)clearSuppression();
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
    if(!button?.isConnected)return false;
    if(button.dataset.tleChatToolsBlocked==='true')return false;
    if(button.dataset.tleChatContextAvailable==='true')return true;
    if(button.dataset.tleChatContextAvailable==='false')return false;
    return !button.hidden;
  }
  function syncTriggerLabel(button,mode){
    const sessionEnabled=button.dataset.tleChatToolsEnabled!=='false';
    if(!sessionEnabled&&(mode==='double'||mode==='swipe')){
      const label=mode==='double'?'快捷入口（双击「···」）':'快捷入口（从「···」向左或向下滑动）';button.setAttribute('aria-label',label);button.title=label;
    }else if(sessionEnabled&&button.getAttribute('aria-label')?.startsWith('快捷入口（')){
      button.setAttribute('aria-label','打开会话侠');button.title='会话侠';
    }
  }
  function teardownPresentation(){
    presentationController?.abort();presentationController=null;buttonObserver?.disconnect();buttonObserver=null;
    closeRail();clearSuppression();
    if(activeButton?.isConnected)activeButton.style.touchAction='manipulation';activeButton=null;activeKey='';
  }
  function syncPresentation(){
    syncFoldManager();
    if(destroyed||!config.enabled){teardownPresentation();return;}
    const device=isMobile()?'mobile':'desktop',profile=config[device];
    const targets=(profile.mode==='double'?[profile.targets[0]]:profile.targets).filter(id=>Boolean(getTargetDescriptor(id))).slice(0,4);
    if(profile.mode==='off'||!targets.length){teardownPresentation();return;}
    const button=DOC.getElementById('tle-chat-tools-toggle');if(!button){teardownPresentation();return;}
    const key=device+':'+profile.mode+':'+targets.join(',')+':'+button.id;
    const directReady=profile.mode!=='direct'||Boolean(rail?.isConnected&&rail.dataset.persistent==='true');
    if(key===activeKey&&button===activeButton&&directReady){
      syncTriggerLabel(button,profile.mode);
      const unavailable=!chatAvailable(button);
      if(rail?.dataset.persistent==='true')rail.hidden=unavailable;
      else if(unavailable)closeRail();return;
    }
    teardownPresentation();activeButton=button;activeKey=key;syncTriggerLabel(button,profile.mode);
    presentationController=new WIN.AbortController();
    button.addEventListener('click',event=>{
      if(handleEllipsisClick(event,{
        toggle:()=>{try{button.click();}catch{}},
        close:closeSessionHero,
        notify:(kind,message)=>host.notify(kind,message,'TLE 快捷入口'),
      })){
        event.preventDefault?.();
        event.stopImmediatePropagation?.();
      }
    },{capture:true,signal:presentationController.signal});
    buttonObserver=new WIN.MutationObserver(()=>{
      syncTriggerLabel(button,profile.mode);
      const unavailable=!chatAvailable(button);
      if(rail?.dataset.persistent==='true')rail.hidden=unavailable;
      else if(unavailable)closeRail();
    });
    buttonObserver.observe(button,{attributes:true,attributeFilter:['hidden','data-tle-chat-context-available','data-tle-chat-tools-enabled','data-tle-chat-tools-blocked']});
    if(profile.mode==='double')return;
    if(profile.mode==='direct'){
      installStyles();
      // Direct shortcuts live beside the chat's own 「···」 control, never in the Tavern navigation drawer.
      openRail('left',targets,button,true);
      return;
    }
    if(profile.mode==='swipe'){installStyles();attachSwipe(button,targets);}
  }
  function handleOutsidePointerDown(event){if(!rail||rail.dataset.persistent==='true')return;if(event.target?.closest?.('.tle-session-shortcuts-rail, #tle-mobile-debugger, #tle-debugger-restore'))return;closeRail();}
  function onEscape(event){if(event.key==='Escape'&&rail&&rail.dataset.persistent!=='true')closeRail();}
  function onChatChanged(){if(rail?.dataset.persistent!=='true')closeRail();clearClick();clearSuppression();cancelNavigation();if(foldManagerActive&&(foldPanelOpen||isExtensionsPanelOpen()))scheduleExtensionFoldState(null);helperMenuInstance?.refresh();}
  function onResize(){const mobile=isMobile();if(mobile!==lastMobile){lastMobile=mobile;clearClick();closeRail();syncPresentation();try{DOC.dispatchEvent(new WIN.Event(CONFIG_EVENT));}catch{}}}
  function watchNativeTargets(){
    nativeTargetObserver?.disconnect();nativeTargetObserver=null;
    const holder=DOC.getElementById('top-settings-holder');if(!holder)return;
    removeLegacyNavigationShortcuts();
    const drawers=new Set([...holder.children].filter(drawer=>
      drawer?.classList?.contains('drawer')&&!drawer.classList.contains('tle-session-shortcut-drawer')));
    const toggles=new Set(),unreadyDrawers=new Set();
    const onNativeTargetMutations=records=>{
      if(destroyed||signal.aborted)return;
      const structureChanged=records.some(record=>
        record.target===holder||drawers.has(record.target)
        ||[...unreadyDrawers].some(drawer=>drawer.contains(record.target)));
      const toggleChanged=records.some(record=>{
        const target=record.target?.nodeType===1?record.target:record.target?.parentElement;
        return [...toggles].some(toggle=>toggle===target||toggle.contains(target));
      });
      if(!structureChanged&&!toggleChanged)return;
      if(structureChanged)watchNativeTargets();
      renderSettings();
      if(config.enabled)syncPresentation();
    };
    nativeTargetObserver=new WIN.MutationObserver(
      performanceSampler?.wrapObserver('session.shortcuts.native-targets',onNativeTargetMutations)||onNativeTargetMutations
    );
    nativeTargetObserver.observe(holder,{childList:true});
    for(const drawer of drawers){
      const toggle=[...drawer.children].find(child=>child.classList?.contains('drawer-toggle'))
        ||drawer.querySelector?.('.drawer-toggle');
      if(toggle){
        nativeTargetObserver.observe(drawer,{childList:true});
        nativeTargetObserver.observe(toggle,{childList:true,subtree:true});
        toggles.add(toggle);
      }else{
        // A late-created toggle is observed only until it can be watched directly.
        nativeTargetObserver.observe(drawer,{childList:true,subtree:true});
        unreadyDrawers.add(drawer);
      }
    }
  }
  function onBodyMutations(records){
    let relevant=false;for(const record of records){
      if(!record.addedNodes?.length)continue;
      if(record.target?.closest?.('#chat, #chat-container, #chat-messages, .mes, #completion_prompt_manager_list'))continue;
      if(record.target?.closest?.('#bg1, #form_sheld'))continue;
      for(const node of record.addedNodes){
        if(node?.nodeType!==1)continue;
        if(node.id==='top-settings-holder'||node.querySelector?.('#top-settings-holder'))watchNativeTargets();
        if(node.id==='tle-control-panel'||node.id==='tle-chat-tools-toggle'||node.id==='top-settings-holder'||node.id==='extensions_settings'||node.id==='rm_extensions_block'||node.id==='regex_container'||node.querySelector?.('#tle-control-panel, #tle-chat-tools-toggle, #top-settings-holder, #extensions_settings, #rm_extensions_block, #regex_container')){relevant=true;break;}
      }
    }
    if(relevant){attachSettings();syncPresentation();}
  }
  function setConfig(next){
    assertActive();config=normalize({enabled:next?.enabled??config.enabled,desktop:{...config.desktop,...(next?.desktop||{})},mobile:{...config.mobile,...(next?.mobile||{})}});
    saveConfig();return getStatus();
  }
  function destroy(){
    if(destroyed)return false;destroyed=true;detachFoldManager();cancelNavigation();clearClick();clearSuppression();closeRail();teardownPresentation();helperMenuInstance=null;helperMenuPanel=null;bodyObserver?.disconnect();bodyObserver=null;
    WIN.removeEventListener('resize',onResize);WIN.removeEventListener('chat_changed',onChatChanged);DOC.removeEventListener('keydown',onEscape);
    WIN.removeEventListener('pointerdown',handleOutsidePointerDown,true);nativeTargetObserver?.disconnect();nativeTargetObserver=null;settingsRoot?.remove();settingsRoot=null;
    DOC.getElementById('tle-session-shortcuts-style')?.remove();try{DOC.dispatchEvent(new WIN.Event(CONFIG_EVENT));}catch{}
    signal.removeEventListener('abort',destroy);return true;
  }
  function getStatus(){
    return Object.freeze({version:VERSION,destroyed,enabled:config.enabled,
      desktop:Object.freeze({mode:config.desktop.mode,targets:Object.freeze([...config.desktop.targets])}),
      mobile:Object.freeze({mode:config.mobile.mode,targets:Object.freeze([...config.mobile.targets])}),navigating:Boolean(activeNavigation)});
  }
  bodyObserver=new WIN.MutationObserver(performanceSampler?.wrapObserver('session.shortcuts.body', onBodyMutations) || onBodyMutations);bodyObserver.observe(DOC.body,{childList:true,subtree:true});
  attachSettings();watchNativeTargets();syncPresentation();WIN.addEventListener('resize',onResize);WIN.addEventListener('chat_changed',onChatChanged);
  DOC.addEventListener('keydown',onEscape);WIN.addEventListener('pointerdown',handleOutsidePointerDown,true);
  signal.addEventListener('abort',destroy,{once:true});try{DOC.dispatchEvent(new WIN.Event(CONFIG_EVENT));}catch{}
  const api=Object.freeze({version:VERSION,open,handleEllipsisClick,requiresEllipsisTrigger,setConfig,destroy,getStatus});
  return Object.freeze({dispose:destroy,api});
}
