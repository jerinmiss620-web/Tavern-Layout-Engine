import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createCoreRuntime } from '../../../runtime/core/index.js';
import { createSillyTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { createHostService } from '../../../runtime/core/host-service.js';
import { createNativeNavigationService } from '../../../runtime/core/native-navigation.js';
import { createQuickUIService } from '../../../runtime/core/quick-ui.js';
import { definition as sessionShortcuts } from '../../../runtime/features/session-shortcuts/entry.js';

assert.equal(sessionShortcuts.id, 'session.shortcuts');
assert.equal(sessionShortcuts.apiVersion, 3);
assert.equal(sessionShortcuts.version, '1.0.11');
assert.equal(sessionShortcuts.dependencies, undefined);

function createFixture({ mobile = false, world = 'Lorebook', groupId = null, legacyTarget = null, helperExpanded = false, regexExpanded = false, revealExtensionAfter = 0, scriptTrees = null } = {}) {
  const html = [
    '<!doctype html><html><head></head><body>',
    '<div id="tle-control-panel"><section class="tle-section">',
    '<label><input type="checkbox" data-tle-setting="chat-tools-enabled"></label>',
    '<p class="tle-muted">Session Hero setting</p></section></div>',
    '<div id="top-settings-holder">',
    '<div id="ai-config-button" class="drawer"><div class="drawer-toggle"><div id="leftNavDrawerIcon" class="drawer-icon fa-solid fa-sliders fa-fw" title="AI Response Configuration"></div></div><div class="drawer-content closedDrawer" id="left-nav-panel"></div><span class="tle-v3-drawer-label">AI 响应配置</span></div>',
    '<div id="sys-settings-button" class="drawer"><div class="drawer-toggle"><div id="API-status-top" class="drawer-icon fa-solid fa-plug-circle-exclamation fa-fw" title="API Connections"></div></div><div class="drawer-content closedDrawer" id="sys-settings-panel"></div><span class="tle-v3-drawer-label">API 连接配置</span></div>',
    '<div id="extensions-settings-button" class="drawer"><div class="drawer-toggle"><div id="extensions-icon" class="drawer-icon fa-solid fa-cubes fa-fw" title="Extensions"></div></div><div class="drawer-content closedDrawer" id="extensions-panel"><div class="drawer-content closedDrawer" id="extensions_settings">',
    '<div id="tavern_helper"><div class="inline-drawer">',
    '<div class="inline-drawer-toggle" id="helper-toggle">Tavern Helper</div>',
    '<div class="inline-drawer-content" id="helper-content" style="display:' + (helperExpanded ? 'block' : 'none') + '">',
    '<div class="inline-drawer" id="helper-nested"><div class="inline-drawer-toggle" id="helper-nested-toggle">Nested</div><div class="inline-drawer-content" id="helper-nested-content" style="display:block"></div></div>',
    '<div class="TH-custom-tailwind"><div id="helper-tabs">',
    '<div id="render-tab"><span>渲染</span></div><div id="script-tab"><span>脚本</span></div>',
    '</div></div>',
    '<div data-container-type="render"><div data-type="folder">Folder</div></div>',
    '<div data-container-type="scripts"><div data-type="script" id="last-script">Script</div></div>',
    '</div></div></div>',
    '<div id="regex_container"><div class="regex_settings"><div class="inline-drawer">',
    '<div class="inline-drawer-toggle" id="regex-toggle">Regex</div>',
    '<div class="inline-drawer-content" id="regex-content" style="display:' + (regexExpanded ? 'block' : 'none') + '">',
    '<button id="open_regex_editor">Open editor</button></div>',
    '</div></div></div></div></div></div>',
    '<div id="legacy-tle-shortcut" class="drawer tle-session-shortcut-drawer"><div class="drawer-toggle"><button class="drawer-icon" data-tle-session-shortcut="true"></button></div></div>',
    '</div>',
    '<button id="tle-chat-tools-toggle" type="button" aria-label="打开会话侠"></button>',
    '<div id="world-info-drawer" class="drawer"><div class="drawer-toggle"><i class="drawer-icon"></i></div><div class="drawer-content closedDrawer"><div id="WorldInfo"><select id="world_editor_select"><option value="lore">Lorebook</option></select></div></div></div>',
    '<div id="tle-chat-tools-panel"><button data-chat-tools-close type="button">Close</button></div>',
    '</body></html>',
  ].join('');
  const dom = new JSDOM(html, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const { window } = dom, { document } = window;
  const nativeHolder = document.getElementById('top-settings-holder');
  const extensionDrawer = document.getElementById('extensions-settings-button');
  const legacyShortcutDrawer = document.getElementById('legacy-tle-shortcut');
  const addNativeDrawer = (id, panelId, iconId, title, before) => {
    const drawer = document.createElement('div');
    drawer.id = id;
    drawer.className = 'drawer';
    const toggle = document.createElement('div');
    toggle.className = 'drawer-toggle';
    const icon = document.createElement('div');
    icon.id = iconId;
    icon.className = 'drawer-icon fa-solid fa-fw';
    icon.title = title;
    toggle.appendChild(icon);
    const panel = document.createElement('div');
    panel.id = panelId;
    panel.className = 'drawer-content closedDrawer';
    drawer.append(toggle, panel);
    nativeHolder.insertBefore(drawer, before);
    return drawer;
  };
  for (const [id, panelId, iconId, title] of [
    ['advanced-formatting-button', 'AdvancedFormatting', 'advanced-formatting-icon', 'Advanced Formatting'],
    ['WI-SP-button', 'world-info-settings', 'world-info-icon', 'World Info'],
    ['user-settings-button', 'user-settings-block', 'user-settings-icon', 'User Settings'],
    ['backgrounds-button', 'Backgrounds', 'backgrounds-icon', 'Backgrounds'],
  ]) addNativeDrawer(id, panelId, iconId, title, extensionDrawer);
  for (const [id, panelId, iconId, title] of [
    ['persona-management-button', 'PersonaManagement', 'persona-management-icon', 'Persona Management'],
    ['rightNavHolder', 'right-nav-panel', 'character-management-icon', 'Character Management'],
  ]) addNativeDrawer(id, panelId, iconId, title, legacyShortcutDrawer);
  Object.defineProperty(window, 'innerWidth', { value: mobile ? 390 : 1280, writable: true, configurable: true });
  window.matchMedia = () => ({ matches: window.innerWidth <= 1000, addEventListener() {}, removeEventListener() {} });
  window.Element.prototype.scrollIntoView = function () { this.dataset.scrolled = 'true'; };
  const context = {
    groupId, characterId: 0,
    characters: [{ name: 'Test', avatar: 'test.png', data: { extensions: { world } } }],
    getRequestHeaders: () => ({}),
  };
  window.SillyTavern = { getContext: () => context };
  window.fetch = async () => ({ ok: true });
  const calls = { extension: 0, worldbook: 0, errors: [], helperToggle: 0, regexToggle: 0, nativeConfig: 0, nativeApi: 0, nativeExtensions: 0, scriptTreeReads: 0, scriptTreeWrites: 0 };
  const cloneTrees = value => JSON.parse(JSON.stringify(value || []));
  const scriptTreeStore = cloneTrees(scriptTrees || {
    global: [{ type: 'folder', id: 'group-1', name: '常用脚本', enabled: true, scripts: [
      { type: 'script', id: 'script-alpha', name: 'Alpha Script', enabled: true },
      { type: 'script', id: 'script-beta', name: 'Beta Script', enabled: true },
    ] }],
    preset: [{ type: 'script', id: 'preset-script', name: 'Preset Script', enabled: false }],
    character: [{ type: 'script', id: 'character-script', name: 'Character Script', enabled: true }],
  });
  window.getScriptTrees = ({ type } = {}) => {
    calls.scriptTreeReads++;
    if (!['global', 'preset', 'character'].includes(type)) throw new Error('Unknown script tree type');
    return cloneTrees(scriptTreeStore[type]);
  };
  window.updateScriptTreesWith = async (mutator, { type } = {}) => {
    calls.scriptTreeWrites++;
    const next = mutator(cloneTrees(scriptTreeStore[type] || []));
    scriptTreeStore[type] = cloneTrees(next);
    return cloneTrees(scriptTreeStore[type]);
  };
  window.getScriptId = () => null;
  window.TavernHelper = { getScriptTrees: window.getScriptTrees, updateScriptTreesWith: window.updateScriptTreesWith };
  const getExtensionsPanel=()=>document.querySelector('#extensions_settings')?.closest('.drawer-content')||document.querySelector('#extensions_settings');
  for(const [drawerId,key] of [['ai-config-button','nativeConfig'],['sys-settings-button','nativeApi'],['extensions-settings-button','nativeExtensions']]){
    const drawer=document.getElementById(drawerId),toggle=drawer?.querySelector(':scope > .drawer-toggle');
    toggle?.addEventListener('click',()=>{
      calls[key]++;
      if(drawerId==='extensions-settings-button')calls.extension++;
      const content=drawer.querySelector(':scope > .drawer-content');
      content?.classList.toggle('openDrawer');content?.classList.toggle('closedDrawer');
      if(drawerId==='extensions-settings-button'){
        const panel=getExtensionsPanel();
        if(panel!==content){panel?.classList.toggle('openDrawer');panel?.classList.toggle('closedDrawer');}
        if(revealExtensionAfter)window.setTimeout(()=>{if(panel)panel.style.visibility='visible';},revealExtensionAfter);
      }
    });
  }
  document.querySelector('#world-info-drawer .drawer-toggle').addEventListener('click',()=>{
    const panel=document.querySelector('#world-info-drawer .drawer-content');
    panel.classList.toggle('openDrawer');panel.classList.toggle('closedDrawer');
  });
  document.querySelector('#helper-toggle').addEventListener('click',()=>{calls.helperToggle++;const content=document.querySelector('#helper-content');content.style.display=content.style.display==='none'?'block':'none';});
  document.querySelector('#regex-toggle').addEventListener('click',()=>{calls.regexToggle++;const content=document.querySelector('#regex-content');content.style.display=content.style.display==='none'?'block':'none';});
  window.jQuery = element => ({
    val(value) { element.value=value; return this; },
    trigger(type) { if(type==='change'&&element.id==='world_editor_select')calls.worldbook++;element.dispatchEvent(new window.Event(type,{bubbles:true}));return this; },
  });
  if(legacyTarget)window.localStorage.setItem('tle.chatTools.doubleClickTarget.v1',legacyTarget);
  window.toastr={error:message=>calls.errors.push(message)};
  const observerMetrics={nativeTargets:0};
  window.__TLE_PERFORMANCE_SAMPLER_V1__={
    wrapObserver(label,callback){
      if(label!=='session.shortcuts.native-targets')return callback;
      return function(records,...args){observerMetrics.nativeTargets++;return callback.call(this,records,...args);};
    },
  };
  const adapter=createSillyTavernAdapter(window,document);
  const hostService=createHostService(adapter);
  const nativeNavigation=createNativeNavigationService({hostAdapter:adapter});
  const quickUI=createQuickUIService({hostAdapter:adapter,hostWindow:window,hostDocument:document,AbortController:window.AbortController});
  const core=createCoreRuntime({
    coreVersion:'0.3.380',
    storage:window.localStorage,
    AbortController:window.AbortController,
    services:{host:hostService,'native-navigation':nativeNavigation,'quick-ui':quickUI},
  });
  let moduleApi=null;
  core.register({
    ...sessionShortcuts,
    init(moduleContext){
      const instance=sessionShortcuts.init(moduleContext);
      moduleApi=instance.api;
      return instance;
    },
  });
  const start=async()=>{await core.start('session.shortcuts');return moduleApi;};
  let destroyed=false;
  const apiProxy={
    get version(){return moduleApi?.version;},
    open:(...args)=>moduleApi.open(...args),
    handleEllipsisClick:(...args)=>moduleApi.handleEllipsisClick(...args),
    requiresEllipsisTrigger:(...args)=>moduleApi.requiresEllipsisTrigger(...args),
    setConfig:(...args)=>moduleApi.setConfig(...args),
    getStatus:(...args)=>moduleApi.getStatus(...args),
    async destroy(){
      if(destroyed)return false;
      destroyed=true;
      await core.stop('session.shortcuts');
      await core.destroy();
      quickUI.destroy();
      return true;
    },
  };
  return {dom,window,document,api:apiProxy,context,calls,observerMetrics,core,adapter,quickUI,scriptTrees:scriptTreeStore,start};
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const waitFor = async (predicate, timeout = 6000) => {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await wait(10);
  }
  return Boolean(predicate());
};
function mountTauriExtensionStructure(f){
  const {document}=f;
  const settings=document.querySelector('#extensions_settings');
  const regex=document.querySelector('#regex_container');
  const panel=document.querySelector('#extensions-settings-button .drawer-content');
  assert.ok(settings&&regex&&panel,'Fixture must contain both extension mount points and the native Extensions drawer.');
  const host=document.createElement('div');host.id='rm_extensions_block';
  settings.classList.remove('drawer-content','openDrawer','closedDrawer');
  regex.remove();host.append(settings,regex);panel.appendChild(host);
  panel.classList.remove('openDrawer');panel.classList.add('closedDrawer');
  return host;
}

// Default-off: settings are visible, but no buttons or gesture interception are active.
{
  const f = createFixture(); await f.start();
assert.equal(f.api.getStatus().enabled, false);
  assert.equal(f.api.requiresEllipsisTrigger(), false);
  assert.equal(f.document.querySelector('.tle-session-shortcut-drawer'), null);
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null);
  assert.equal(f.document.querySelector('#tle-quick-picker'), null,'Optional helper menu must not mount while its branch is unused.');
  assert.equal(f.document.getElementById('tle-v3-quick-ui-style'), null,'Quick UI styles remain lazy until the menu opens.');
  assert.equal(f.api.handleEllipsisClick({ detail: 1 }, {}), false);
  const settings = f.document.querySelector('[data-tle-session-shortcuts-settings]');
  assert.ok(settings);
  assert.equal(settings.querySelector('[data-shortcuts-enabled]').checked, false);
  const heading=settings.querySelector('.inline-drawer-toggle'), content=settings.querySelector('.inline-drawer-content');
  const chevron=heading.querySelector('.inline-drawer-icon');
  assert.equal(content.style.display,'none');
  assert.ok(chevron.classList.contains('fa-circle-chevron-down'));
  heading.click();
  assert.equal(content.style.display,'block');
  assert.ok(chevron.classList.contains('fa-circle-chevron-up'),'Expanded fold must use the upward chevron glyph.');
  assert.ok(chevron.classList.contains('up'));
  assert.ok(!chevron.classList.contains('down'));
  heading.click();
  assert.equal(content.style.display,'none');
  assert.ok(chevron.classList.contains('fa-circle-chevron-down'),'Collapsed fold must restore the downward chevron glyph.');
  assert.ok(chevron.classList.contains('down'));
  assert.ok(!chevron.classList.contains('up'));
  assert.match(settings.textContent,/不会加入酒馆导航栏/);
  const desktopSwipeHelp=settings.querySelector('[data-shortcuts-swipe-help="desktop"]');
  const mobileSwipeHelp=settings.querySelector('[data-shortcuts-swipe-help="mobile"]');
  assert.ok(desktopSwipeHelp?.hidden&&mobileSwipeHelp?.hidden,'Swipe instructions should stay hidden for other modes.');
  const mobileMode=settings.querySelector('[data-shortcuts-mode="mobile"]');
  const swipeOption=mobileMode.querySelector('option[value="swipe"]');
  assert.match(swipeOption.textContent,/从「···」起滑展开/,'The mode choice must name the gesture origin.');
  mobileMode.value='swipe';mobileMode.dispatchEvent(new f.window.Event('change',{bubbles:true}));
  assert.equal(mobileSwipeHelp.hidden,false,'Instructions must appear next to the selected swipe mode.');
  assert.match(mobileSwipeHelp.textContent,/按住聊天界面右上角「···」按钮/);
  assert.match(mobileSwipeHelp.textContent,/向左或向下滑动/);
  assert.match(mobileSwipeHelp.textContent,/松手后展开/);
  assert.match(mobileSwipeHelp.textContent,/不是从屏幕边缘或聊天空白处滑动/);
  assert.equal(desktopSwipeHelp.hidden,true,'Unselected device mode should not show swipe instructions.');
  mobileMode.value='off';mobileMode.dispatchEvent(new f.window.Event('change',{bubbles:true}));
  assert.equal(mobileSwipeHelp.hidden,true,'Leaving swipe mode must hide its instructions.');
  const firstSelect=settings.querySelector('[data-shortcuts-target][data-profile="desktop"]');
  assert.equal(firstSelect.querySelector('option[value="tavern-helper-menu"]')?.textContent,'酒馆助手快捷操作菜单');
  const nativeGroup=[...firstSelect.querySelectorAll('optgroup')].find(group=>group.label==='酒馆原生顶栏图标');
  assert.ok(nativeGroup,'Settings must expose a dynamic native top-bar icon group.');
  assert.deepEqual(Array.from(nativeGroup.querySelectorAll('option')).map(option=>[option.value,option.textContent]),[
    ['native:drawer:ai-config-button','AI响应配置'],
    ['native:drawer:sys-settings-button','API连接配置'],
    ['native:drawer:advanced-formatting-button','高级格式化设置'],
    ['native:drawer:WI-SP-button','世界书'],
    ['native:drawer:user-settings-button','用户设置'],
    ['native:drawer:backgrounds-button','背景'],
    ['native:drawer:extensions-settings-button','扩展程序'],
    ['native:drawer:persona-management-button','用户设定管理'],
    ['native:drawer:rightNavHolder','角色管理'],
  ],'Custom shortcut options must use the same nine standardized labels as the navigation rail.');
  assert.equal(settings.querySelectorAll('[data-shortcuts-target-row]').length,8,'Four shortcut slots must be available per device.');
  await f.api.destroy(); f.window.close();
}

// Native top-bar choices are discovered dynamically; content mutations inside drawers are ignored.
{
  const f=createFixture(); await f.start();
const select=f.document.querySelector('[data-shortcuts-target][data-profile="desktop"]');
  const holder=f.document.querySelector('#top-settings-holder');
  const initialCalls=f.observerMetrics.nativeTargets;
  const extra=f.document.createElement('div');extra.id='new-native-settings-button';extra.className='drawer';
  extra.innerHTML='<div class="drawer-toggle"><div class="drawer-icon fa-solid fa-wand-magic-sparkles" title="Extra Native Settings"></div></div><div class="drawer-content closedDrawer"></div><span class="tle-drawer-label">额外原生设置</span>';
  holder.appendChild(extra);
  await wait(0);
  assert.ok(f.observerMetrics.nativeTargets>initialCalls,'Adding a direct native drawer must refresh the available targets.');
  assert.equal(select.querySelector('option[value="native:drawer:new-native-settings-button"]')?.textContent,'额外原生设置');
  const afterAdd=f.observerMetrics.nativeTargets;
  const contentNode=f.document.createElement('div');contentNode.textContent='dynamic extension content';
  extra.querySelector('.drawer-content').appendChild(contentNode);
  await wait(0);
  assert.equal(f.observerMetrics.nativeTargets,afterAdd,
    'Native target discovery must not observe arbitrary content mutations inside a drawer.');
  const nested=f.document.createElement('div');nested.id='nested-extension-drawer';nested.className='drawer';
  nested.innerHTML='<div class="drawer-toggle"><div class="drawer-icon fa-solid fa-cube" title="Nested Extension Drawer"></div></div>';
  f.document.querySelector('#extensions-panel').appendChild(nested);
  await wait(0);
  assert.equal(f.observerMetrics.nativeTargets,afterAdd,
    'Native target discovery must not observe nested extension drawer content.');
  assert.equal(select.querySelector('option[value="native:drawer:nested-extension-drawer"]'),null);
  extra.querySelector('.tle-drawer-label').remove();
  await wait(0);
  const icon=extra.querySelector('.drawer-icon');
  const replacement=f.document.createElement('div');
  replacement.className='drawer-icon fa-solid fa-sun';
  replacement.title='Updated Native Settings';
  icon.replaceWith(replacement);
  await wait(0);
  assert.equal(select.querySelector('option[value="native:drawer:new-native-settings-button"]')?.textContent,
    'Updated Native Settings','Replacing a native drawer icon must refresh its discovered label.');
  assert.ok(f.observerMetrics.nativeTargets>afterAdd,'Native toggle mutations must remain observable.');
  await f.api.destroy();f.window.close();
}

// Known native drawer IDs fall back to the same names used by TLE navigation, never raw internal IDs.
{
  const f=createFixture(); await f.start();
const holder=f.document.querySelector('#top-settings-holder');
  for(const [id,label] of [['backgrounds-button','背景'],['tle-organizer-entry','整理侠']]){
    const drawer=f.document.createElement('div');drawer.id=id;drawer.className='drawer';
    drawer.innerHTML='<div class="drawer-toggle"><div class="drawer-icon fa-solid fa-image"></div></div><div class="drawer-content closedDrawer"></div>';
    holder.appendChild(drawer);
    const select=f.document.querySelector('[data-shortcuts-target][data-profile="desktop"]');
    await wait(0);
    assert.equal(select.querySelector('option[value="native:drawer:'+id+'"]')?.textContent,label);
  }
  await f.api.destroy();f.window.close();
}

// Native top-bar navigation clicks the original icon and preserves its native behavior.
{
  const f=createFixture(); await f.start();
const result=await f.api.open('native:drawer:ai-config-button');
  assert.equal(result.native,true);
  assert.equal(result.target,'native:drawer:ai-config-button');
  assert.equal(f.calls.nativeConfig,1);
  assert.equal(f.document.querySelector('#left-nav-panel').classList.contains('openDrawer'),true);
  await f.api.destroy();f.window.close();
}

// Direct mode uses the selected native icon's own Font Awesome glyph and native click action.
{
  const f=createFixture(); await f.start();
f.api.setConfig({enabled:true,desktop:{mode:'direct',targets:['native:drawer:sys-settings-button']}});
  const rail=f.document.querySelector('.tle-session-shortcuts-rail[data-persistent="true"]');
  const shortcut=rail?.querySelector('[data-tle-session-shortcut]');
  assert.ok(rail);
  assert.equal(rail.parentElement,f.document.body);
  assert.equal(f.document.querySelector('#top-settings-holder .tle-session-shortcut-drawer'),null,'Direct shortcuts must never be inserted into the Tavern navigation.');
  assert.equal(shortcut.dataset.target,'native:drawer:sys-settings-button');
  assert.equal(shortcut.querySelector('i')?.classList.contains('fa-plug-circle-exclamation'),true);
  shortcut.click();await wait(0);
  assert.equal(f.calls.nativeApi,1);
  assert.equal(f.document.querySelector('#sys-settings-panel').classList.contains('openDrawer'),true);
  await f.api.destroy();f.window.close();
}

// Mobile double-click can target a native top-bar drawer without a separate hard-coded route.
{
  const f=createFixture({mobile:true});
  await f.start();
f.api.setConfig({enabled:true,mobile:{mode:'double',targets:['native:drawer:extensions-settings-button']}});
  const callbacks={toggle:()=>{},close:()=>{}};
  f.api.handleEllipsisClick({detail:1},callbacks);f.api.handleEllipsisClick({detail:1},callbacks);
  await wait(0);
  assert.equal(f.calls.nativeExtensions,1);
  assert.equal(f.document.querySelector('#extensions-panel').classList.contains('openDrawer'),true);
  await f.api.destroy();f.window.close();
}

// PC direct mode renders persistent chat-header shortcuts beside Session Hero, never in the Tavern navigation.
{
  const f = createFixture(); await f.start();
f.api.setConfig({ enabled: true, desktop: { mode: 'direct', targets: ['tavern-helper', 'regex', 'character-worldbook', 'native:drawer:ai-config-button'] } });
  const rail = f.document.querySelector('.tle-session-shortcuts-rail[data-persistent="true"]');
  const buttons = rail?.querySelectorAll('[data-tle-session-shortcut]');
  assert.ok(rail);
  assert.equal(rail.parentElement, f.document.body);
  assert.deepEqual([...buttons].map(x => x.dataset.target), ['tavern-helper', 'regex', 'character-worldbook', 'native:drawer:ai-config-button']);
  assert.equal(f.api.getStatus().mobile.mode, 'double');
  assert.equal(f.document.querySelector('#top-settings-holder .tle-session-shortcut-drawer'), null);
  const ellipsis = f.document.getElementById('tle-chat-tools-toggle');
  ellipsis.hidden = true;
  ellipsis.dataset.tleChatContextAvailable = 'true';
  ellipsis.dataset.tleChatToolsEnabled = 'false';
  await wait(0);
  assert.equal(rail.hidden, false, 'disabling Session Hero alone does not remove direct shortcuts');
  ellipsis.dataset.tleChatToolsBlocked = 'true';
  await wait(0);
  assert.equal(rail.hidden, true, 'direct shortcuts hide when a fullscreen app, dialog or Drawer blocks the chat controls');
  ellipsis.dataset.tleChatToolsBlocked = 'false';
  await wait(0);
  assert.equal(rail.hidden, false, 'direct shortcuts return when the blocking surface closes');
  assert.equal(buttons[0].querySelector('i')?.classList.contains('fa-toolbox'),true,'Tavern Helper must use the toolbox glyph f552.');
  assert.equal(buttons[1].querySelector('i')?.classList.contains('fa-table-list'),true,'Regex must use the distinct list glyph f00b.');
  assert.equal(buttons[2].querySelector('i')?.classList.contains('fa-book-tanakh'),true,'World Book must use the f827 glyph.');
  assert.equal(buttons[3].querySelector('i')?.classList.contains('fa-sliders'),true,'The fourth slot must retain the selected native glyph.');
  const css=f.document.getElementById('tle-session-shortcuts-style').textContent;
  assert.match(css,/white-space:nowrap/);
  assert.match(css,/body\[data-tle-chat-tools-blocked="true"\] \.tle-session-shortcuts-rail/);
  assert.match(css,/grid-template-columns:4\.6em minmax\(0,1fr\)/);
  assert.ok(css.includes('#tle-control-panel .tle-shortcuts-profile{margin-top:12px;padding:0;border:0;'));
  buttons[1].click(); await wait(40);
  assert.equal(f.calls.extension, 1);
  assert.equal(f.document.querySelector('#regex-content').style.display, 'block');
  assert.equal(rail.isConnected,true,'Direct shortcuts remain visible after navigating to a target.');
  buttons[3].click(); await wait(0);
  assert.equal(f.calls.nativeConfig, 1, 'The fourth shortcut must invoke the selected native drawer.');
  f.document.body.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));
  assert.equal(rail.isConnected,true,'Direct shortcuts must not disappear after an outside tap.');
  ellipsis.dataset.tleChatContextAvailable='false'; await wait(0);
  assert.equal(rail.hidden,true,'Direct shortcuts hide when the chat context is unavailable.');
  ellipsis.dataset.tleChatContextAvailable='true'; await wait(0);
  assert.equal(rail.hidden,false,'Direct shortcuts return when the chat context is available.');
  await f.api.destroy();
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null);
  f.window.close();
}

// The Engine panel controls the feature; selecting a target through the UI activates it.
{
  const f = createFixture(); await f.start();
const settings = f.document.querySelector('[data-tle-session-shortcuts-settings]');
  const enabled = settings.querySelector('[data-shortcuts-enabled]');
  enabled.checked = true; enabled.dispatchEvent(new f.window.Event('change', { bubbles: true }));
  const target = settings.querySelector('[data-shortcuts-target][data-profile="desktop"][data-shortcuts-target="0"]');
  target.value = 'regex'; target.dispatchEvent(new f.window.Event('change', { bubbles: true }));
  const target4 = settings.querySelector('[data-shortcuts-target][data-profile="desktop"][data-shortcuts-target="3"]');
  target4.value = 'native:drawer:ai-config-button'; target4.dispatchEvent(new f.window.Event('change', { bubbles: true }));
  assert.equal(f.api.getStatus().enabled, true);
  assert.equal(f.api.getStatus().desktop.targets[3], 'native:drawer:ai-config-button');
  assert.equal(f.document.querySelectorAll('.tle-session-shortcuts-rail [data-tle-session-shortcut]').length, 2);
  await f.api.destroy(); f.window.close();
}

// Existing Tavern Helper navigation is preserved.
{
  const f = createFixture(); await f.start();
const result = await f.api.open('tavern-helper');
  assert.equal(result.visibleScripts, 1);
  assert.equal(f.calls.extension, 1);
  assert.equal(f.document.querySelector('#helper-content').style.display, 'block');
  assert.equal(f.calls.helperToggle, 1);
  assert.equal(f.document.querySelector('#last-script').dataset.scrolled, 'true');
  await f.api.destroy(); f.window.close();
}

// The optional helper menu reuses the shortcut rail, script-tree APIs and existing native jump route.
{
  const f=createFixture();await f.start();
  const select=f.document.querySelector('[data-shortcuts-target][data-profile="desktop"]');
  assert.equal(select.querySelector('option[value="tavern-helper-menu"]')?.textContent,'酒馆助手快捷操作菜单');
  f.api.setConfig({enabled:true,desktop:{mode:'direct',targets:['tavern-helper-menu']}});
  const shortcut=f.document.querySelector('.tle-session-shortcuts-rail [data-tle-session-shortcut]');
  assert.ok(shortcut);assert.equal(shortcut.dataset.target,'tavern-helper-menu');
  assert.ok(shortcut.querySelector('i')?.classList.contains('fa-list-check'));
  shortcut.click();await wait(0);
  const modal=f.document.querySelector('#tle-quick-picker[data-tle-quick-panel="helper-script-menu"]');
  assert.ok(modal,'The selected shortcut branch opens the Core Quick UI modal.');
  assert.equal(modal.querySelector('.thq-ball'),null,'No floating ball is rendered.');
  assert.equal(f.document.querySelector('#th-quick-menu-root'),null,'The standalone floating-root contract is not reused.');
  assert.equal(modal.querySelector('.thq-tab[data-tab="global"]').getAttribute('aria-pressed'),'true');
  let rows=[...modal.querySelectorAll('.thq-folder-children > .thq-script-row')];
  assert.deepEqual(rows.map(row=>row.querySelector('.thq-script-name')?.textContent),['Alpha Script','Beta Script']);
  const folderBody=modal.querySelector('.thq-folder-children'),listBody=modal.querySelector('.thq-body');
  folderBody.getBoundingClientRect=()=>({top:0,bottom:90,left:0,right:320,width:320,height:90});
  listBody.getBoundingClientRect=()=>({top:0,bottom:420,left:0,right:320,width:320,height:420});
  rows[0].getBoundingClientRect=()=>({top:0,bottom:24,left:0,right:320,width:320,height:24});
  rows[1].getBoundingClientRect=()=>({top:30,bottom:54,left:0,right:320,width:320,height:24});
  const pointer=(type,y)=>{const e=new f.window.Event(type,{bubbles:true,cancelable:true});Object.defineProperties(e,{clientX:{value:20},clientY:{value:y},button:{value:0},pointerType:{value:'mouse'},pointerId:{value:1}});return e;};
  rows[0].querySelector('.thq-grab').dispatchEvent(pointer('pointerdown',10));
  f.window.dispatchEvent(pointer('pointermove',65));f.window.dispatchEvent(pointer('pointerup',65));
  assert.equal(
    await waitFor(() => f.scriptTrees.global[0].scripts.map(item => item.name).join('|') === 'Beta Script|Alpha Script'),
    true,
    'Drag sorting should finish persisting the new script order before assertions continue.'
  );
  assert.deepEqual(f.scriptTrees.global[0].scripts.map(item=>item.name),['Beta Script','Alpha Script']);
  assert.ok(f.calls.scriptTreeWrites>0,'Sorting persists through updateScriptTreesWith.');
  rows=[...modal.querySelectorAll('.thq-folder-children > .thq-script-row')];
  const beta=rows.find(row=>row.querySelector('.thq-script-name')?.textContent==='Beta Script');
  assert.equal(modal.querySelector('input[type="checkbox"]'), null);
  function assertSwitch(container, enabled) {
    const button = container.querySelector('i.thq-switch[role="switch"]');
    assert.ok(button);
    assert.equal(button.closest('button, .menu_button'), null);
    assert.equal(button.getAttribute('aria-checked'), String(enabled));
    const icon = button;
    assert.ok(icon.classList.contains(enabled ? 'fa-toggle-on' : 'fa-toggle-off'));
    assert.ok(!icon.classList.contains(enabled ? 'fa-toggle-off' : 'fa-toggle-on'));
    return icon;
  }
  const betaEnabled = () => f.scriptTrees.global[0].scripts.find(item=>item.id==='script-beta').enabled;
  const writes = f.calls.scriptTreeWrites;
  assertSwitch(beta, true).click(); await wait(0);
  assert.equal(betaEnabled(), false);
  assert.equal(f.calls.scriptTreeWrites, writes + 1);
  assertSwitch(beta, false).click(); await wait(0);
  assert.equal(betaEnabled(), true);
  assertSwitch(beta, true);
  const header = modal.querySelector('.thq-folder-header');
  const arrow = header.querySelector('i.thq-folder-toggle');
  assert.ok(arrow.classList.contains('fa-chevron-up'));
  assert.equal(arrow.closest('button, .menu_button'), null);
  arrow.click();
  assert.ok(arrow.classList.contains('fa-chevron-down'));
  arrow.click();
  assert.ok(arrow.classList.contains('fa-chevron-up'));
  assertSwitch(header, true).click(); await wait(0);
  assert.equal(f.scriptTrees.global[0].enabled, false);
  assert.equal(betaEnabled(), true);
  assertSwitch(header, false).click(); await wait(0);
  assert.equal(f.scriptTrees.global[0].enabled, true);
  modal.querySelector('.thq-btn-search').click();
  const search=modal.querySelector('.thq-search-input');search.value='Alpha Script';
  search.dispatchEvent(new f.window.Event('input',{bubbles:true}));
  assert.equal(modal.querySelectorAll('.thq-body .thq-script-row').length,1);
  assert.match(modal.querySelector('.thq-body').textContent,/Alpha Script/);
  const result = modal.querySelector('.thq-script-row');
  assertSwitch(result, true).click(); await wait(0);
  assertSwitch(result, false);
  assert.equal(f.scriptTrees.global[0].scripts.find(item=>item.id==='script-alpha').enabled, false);
  modal.querySelector('.thq-btn-jump').click();
  assert.equal(
    await waitFor(() => f.document.querySelector('#last-script')?.dataset.scrolled === 'true'),
    true,
    'Native jump should finish its asynchronous navigation and scroll before the assertions continue.'
  );
  assert.equal(f.document.querySelector('#tle-quick-picker'),null,'Native jump closes the menu first.');
  assert.equal(f.calls.extension,1);
  assert.equal(f.document.querySelector('#helper-content').style.display,'block');
  assert.equal(f.calls.helperToggle,1);
  assert.equal(f.document.querySelector('#last-script').dataset.scrolled,'true');
  assert.deepEqual(f.calls.errors,[]);
  await f.api.destroy();f.window.close();
}


// Native Regex navigation expands the existing drawer; it does not create a duplicate editor.
{
  const f = createFixture(); await f.start();
const result = await f.api.open('regex');
  assert.equal(result.target, 'regex');
  assert.equal(f.calls.extension, 1);
  assert.equal(f.document.querySelector('#regex-content').style.display, 'block');
  assert.equal(f.calls.regexToggle, 1);
  assert.equal(f.document.querySelectorAll('#open_regex_editor').length, 1);
  await f.api.destroy(); f.window.close();
}

// Worldbook navigation rejects group chats and unbound characters instead of redirecting elsewhere.
{
  const f = createFixture({ world: 'Lorebook' });
  await f.start();
const result = await f.api.open('character-worldbook');
  assert.equal(result.worldName, 'Lorebook');
  assert.equal(f.calls.worldbook, 1);
  await f.api.destroy(); f.window.close();
}
{
  const f = createFixture({ world: '' });
  await f.start();
await assert.rejects(f.api.open('character-worldbook'), /没有绑定世界书/);
  assert.equal(f.calls.worldbook, 0);
  await f.api.destroy(); f.window.close();
}
{
  const f = createFixture({ groupId: 'group-1' });
  await f.start();
await assert.rejects(f.api.open('character-worldbook'), /群聊/);
  assert.equal(f.calls.worldbook, 0);
  await f.api.destroy(); f.window.close();
}

// iPhone double-click mode uses one target; a single tap still calls the Session Hero callback.
{
  const f = createFixture({ mobile: true });
  await f.start();
f.api.setConfig({ enabled: true, mobile: { mode: 'double', targets: ['regex'] } });
  assert.equal(f.api.requiresEllipsisTrigger(), true);
  let toggles = 0, closes = 0;
  const callbacks = { toggle: () => toggles++, close: () => closes++ };
  assert.equal(f.api.handleEllipsisClick({ detail: 1 }, callbacks), true);
  assert.equal(f.api.handleEllipsisClick({ detail: 1 }, callbacks), true);
  await wait(0);
  assert.equal(toggles, 0); assert.equal(closes, 1); assert.equal(f.calls.extension, 1);
  assert.equal(f.document.querySelector('#regex-content').style.display, 'block');
  f.api.handleEllipsisClick({ detail: 1 }, callbacks); await wait(310);
  assert.equal(toggles, 1);
  await f.api.destroy(); f.window.close();
}

// The real ellipsis listener preserves one native Session Hero click and consumes the double-click shortcut gesture.
{
  const f=createFixture({mobile:true}); await f.start();
  f.api.setConfig({enabled:true,mobile:{mode:'double',targets:['regex']}});
  const button=f.document.getElementById('tle-chat-tools-toggle');
  let nativeClicks=0;
  button.addEventListener('click',()=>{nativeClicks++;});
  const click=()=>button.dispatchEvent(new f.window.MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
  click();
  await wait(310);
  assert.equal(nativeClicks,1,'A single tap must replay exactly one native Session Hero click after the double-tap window.');
  assert.equal(f.calls.extension,0);
  click();click();
  await wait(25);
  assert.equal(nativeClicks,1,'The double-click pair must not leak either physical click to Session Hero.');
  assert.equal(f.calls.extension,1);
  assert.equal(f.document.querySelector('#regex-content').style.display,'block');
  await f.api.destroy();f.window.close();
}

// Swipe left/down determines rail direction; outside press and Escape dismiss the rail.
{
  const f = createFixture({ mobile: true });
  await f.start();
f.api.setConfig({ enabled: true, mobile: { mode: 'swipe', targets: ['regex', 'character-worldbook'] } });
  const button = f.document.getElementById('tle-chat-tools-toggle');
  const pointer = (type, x, y) => {
    const event = new f.window.Event(type, { bubbles: true, cancelable: true });
    Object.defineProperties(event, { clientX:{value:x}, clientY:{value:y}, pointerId:{value:1}, pointerType:{value:'touch'}, isPrimary:{value:true} });
    return event;
  };
  f.document.body.dispatchEvent(pointer('pointerdown', 100, 100));
  f.document.dispatchEvent(pointer('pointerup', 60, 100));
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null,
    'A swipe that did not begin on the ellipsis must never open the shortcut rail.');
  button.dispatchEvent(pointer('pointerdown', 100, 100)); f.document.dispatchEvent(pointer('pointerup', 60, 100));
  let rail = f.document.querySelector('.tle-session-shortcuts-rail');
  assert.equal(rail?.dataset.direction, 'left');
  assert.equal(rail?.dataset.persistent, 'false');
  assert.equal(f.api.handleEllipsisClick({ detail: 1 }, {}), true,
    'The compatibility click on the ellipsis must be consumed even when mobile Safari omits pointer coordinates.');
  const shortcut=rail.querySelector('[data-target="regex"]');
  // Mirror Core's mobile drawer guard: it stops touchstart propagation for a
  // shortcut button while an outer drawer is open. Pointerup must still route.
  f.document.querySelector('#sys-settings-panel').classList.add('openDrawer');
  f.document.addEventListener('touchstart',event=>{
    if(event.target?.closest?.('[data-tle-session-shortcut]'))event.stopPropagation();
  },{capture:true});
  shortcut.dispatchEvent(pointer('pointerdown',80,80));
  const touchStart=new f.window.Event('touchstart',{bubbles:true,cancelable:true});
  shortcut.dispatchEvent(touchStart);
  shortcut.dispatchEvent(pointer('pointerup',80,80));
  await wait(0);
  assert.equal(f.calls.extension, 1,'A single pointerup must start navigation without waiting for a second tap.');
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null);
  shortcut.dispatchEvent(new f.window.MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:80,clientY:80}));
  await wait(0);
  assert.equal(f.calls.extension, 1,'The compatibility click after pointerup must not navigate twice.');

  button.dispatchEvent(pointer('pointerdown', 100, 100)); f.document.dispatchEvent(pointer('pointerup', 100, 140));
  rail = f.document.querySelector('.tle-session-shortcuts-rail');
  assert.equal(rail?.dataset.direction, 'down');
  button.dispatchEvent(pointer('pointerdown',100,100));
  assert.equal(f.api.handleEllipsisClick({ detail:1 }, {}), false,
    'The next real pointerdown clears the pending flag before its click, even if no swipe click was emitted.');
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null,
    'The deliberate tap on the ellipsis may close the temporary rail, but must not be swallowed.');

  button.dispatchEvent(pointer('pointerdown', 100, 100)); f.document.dispatchEvent(pointer('pointerup', 100, 140));
  f.document.dispatchEvent(new f.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null);
  await f.api.destroy(); f.window.close();
}


// Direct mode follows configuration changes instead of retaining the previous destination.
{
  const f=createFixture(); await f.start();
f.api.setConfig({enabled:true,desktop:{mode:'direct',targets:['tavern-helper']}});
  const oldRail=f.document.querySelector('.tle-session-shortcuts-rail[data-persistent="true"]');
  const oldIcon=oldRail.querySelector('[data-tle-session-shortcut]');
  assert.equal(oldIcon.dataset.target,'tavern-helper');
  f.api.setConfig({enabled:true,desktop:{mode:'direct',targets:['regex']}});
  assert.equal(oldRail.isConnected,false);
  const newRail=f.document.querySelector('.tle-session-shortcuts-rail[data-persistent="true"]');
  const newIcon=newRail.querySelector('[data-tle-session-shortcut]');
  assert.equal(newIcon.dataset.target,'regex');
  newIcon.click();await wait(0);
  assert.equal(f.document.querySelector('#regex-content').style.display,'block');
  assert.equal(f.calls.helperToggle,0);
  await f.api.destroy();f.window.close();
}

// An already-expanded native fold stays expanded while its outer Extensions drawer is hidden/animating.
{
  const f = createFixture({ mobile: true, helperExpanded: true, revealExtensionAfter: 25 });
  await f.start();
const extensionPanel=f.document.querySelector('#extensions_settings');extensionPanel.style.visibility='hidden';
  const result=await f.api.open('tavern-helper');
  assert.equal(result.target,'tavern-helper');
  assert.equal(f.calls.helperToggle,0,'An expanded Tavern Helper fold must not be toggled closed.');
  assert.equal(f.document.querySelector('#helper-content').style.display,'block');
  assert.deepEqual(f.calls.errors,[]);
  await f.api.destroy();f.window.close();
}
{
  const f = createFixture({ mobile: true, regexExpanded: true, revealExtensionAfter: 25 });
  await f.start();
const extensionPanel=f.document.querySelector('#extensions_settings');extensionPanel.style.visibility='hidden';
  f.api.setConfig({enabled:true,mobile:{mode:'double',targets:['regex']}});
  const callbacks={toggle:()=>{},close:()=>{},notify:(type,message)=>f.calls.errors.push(message)};
  f.api.handleEllipsisClick({detail:1},callbacks);f.api.handleEllipsisClick({detail:1},callbacks);
  await wait(0);
  assert.equal(f.calls.regexToggle,0,'An expanded Regex fold must not be toggled closed.');
  assert.equal(f.document.querySelector('#regex-content').style.display,'block');
  assert.deepEqual(f.calls.errors,[],'A successful mobile expansion must not produce a false error.');
  await f.api.destroy();f.window.close();
}

// A newly selected target supersedes an older navigation instead of reusing its stale promise.
{
  const f=createFixture(); await f.start();
f.document.querySelector('#tavern_helper').remove();
  const stale=f.api.open('tavern-helper');
  await wait(0);
  const current=f.api.open('regex');
  const result=await current;
  assert.equal(result.target,'regex');
  await assert.rejects(stale,error=>error.name==='AbortError');
  assert.equal(f.document.querySelector('#regex-content').style.display,'block');
  assert.deepEqual(f.calls.errors,[],'Superseded navigation is silent.');
  await f.api.destroy();f.window.close();
}

// Old preference migrates to the mobile profile but never enables the feature.
{
  const f = createFixture({ mobile: true, legacyTarget: 'tavern-helper' });
  await f.start();
  assert.equal(f.api.getStatus().enabled, false);
  assert.equal(f.api.getStatus().mobile.mode, 'double');
  assert.equal(f.api.getStatus().mobile.targets[0], 'tavern-helper');
  await f.api.destroy(); f.window.close();
}

// TauriTavern mounts Regex as a sibling extension container under #rm_extensions_block,
// not as a descendant of #extensions_settings. The fold manager must discover it and its
// native top-level fold while still owning sibling folds only once.
{
  const f=createFixture({helperExpanded:true,regexExpanded:false});
  await f.start();
mountTauriExtensionStructure(f);
  f.api.setConfig({enabled:true,desktop:{mode:'direct',targets:['regex']}});
  const result=await f.api.open('regex');
  assert.equal(result.target,'regex');
  assert.equal(f.calls.extension,1,'The native Extensions drawer should open once.');
  assert.equal(f.document.querySelector('#regex-content').style.display,'block',
    'The Regex native top-level fold must open even when its mount is outside #extensions_settings.');
  assert.equal(f.document.querySelector('#helper-content').style.display,'none',
    'The sibling Tavern Helper top-level fold must close under single-owner navigation.');
  assert.equal(f.document.querySelector('#helper-nested-content').style.display,'block',
    'Nested extension folds remain outside TLE fold ownership.');
  assert.deepEqual(f.calls.errors,[]);
  await f.api.destroy();f.window.close();
}

// Extension fold ownership is on-demand, top-level only, and mutually exclusive.
{
  const f=createFixture({helperExpanded:true,regexExpanded:true});
  await f.start();
f.api.setConfig({enabled:true,desktop:{mode:'direct',targets:['tavern-helper']}});
  await wait(0);
  assert.equal(f.document.querySelector('#helper-content').style.display,'block');
  assert.equal(f.document.querySelector('#regex-content').style.display,'block');
  await f.api.open('tavern-helper');
  assert.equal(f.document.querySelector('#helper-content').style.display,'block');
  assert.equal(f.document.querySelector('#regex-content').style.display,'none');
  assert.equal(f.document.querySelector('#helper-nested-content').style.display,'block','Nested extension folds must remain outside TLE ownership.');
  f.document.querySelector('#regex-toggle').click();await wait(5);
  assert.equal(f.document.querySelector('#regex-content').style.display,'block');
  assert.equal(f.document.querySelector('#helper-content').style.display,'none');
  f.document.querySelector('#regex-toggle').click();await wait(5);
  assert.equal(f.document.querySelector('#regex-content').style.display,'none');
  assert.equal(f.document.querySelector('#helper-content').style.display,'none');
  await f.api.open('tavern-helper');
  f.document.querySelector('#ai-config-button .drawer-icon').click();await wait(5);
  assert.equal(f.document.querySelector('#helper-content').style.display,'none');
  f.document.querySelector('#tle-control-panel').dispatchEvent(new f.window.Event('click',{bubbles:true}));await wait(5);
  assert.equal(f.document.querySelector('#regex-content').style.display,'none','TLE navigation closes extension folds.');
  await f.api.destroy();f.window.close();
}

// Ordinary TLE controls and chat lifecycle events cannot re-scan a closed native Extensions drawer.
{
  const f=createFixture({helperExpanded:true,regexExpanded:true});
  await f.start();
  f.api.setConfig({enabled:true,desktop:{mode:'direct',targets:['regex']}});
  await wait(5);
  const root=f.document.querySelector('#extensions_settings');
  const oldQuery=root.querySelectorAll.bind(root);
  let scans=0;
  root.querySelectorAll=selector=>{if(selector==='.inline-drawer')scans++;return oldQuery(selector);};
  f.document.querySelector('#tle-control-panel').dispatchEvent(new f.window.Event('click',{bubbles:true}));
  f.window.dispatchEvent(new f.window.Event('chat_changed'));
  await wait(5);
  assert.equal(scans,0,'closed native Extensions must not scan folds for unrelated TLE activity');
  await f.api.open('native:drawer:extensions-settings-button');
  assert.equal(f.document.querySelector('#helper-content').style.display,'none');
  assert.equal(f.document.querySelector('#regex-content').style.display,'none');
  await f.api.destroy();f.window.close();
}

// Native Extensions navigation starts with every top-level fold closed.
{
  const f=createFixture({helperExpanded:true,regexExpanded:true});
  await f.start();
f.api.setConfig({enabled:true,desktop:{mode:'direct',targets:['native:drawer:extensions-settings-button']}});
  await f.api.open('native:drawer:extensions-settings-button');
  assert.equal(f.document.querySelector('#helper-content').style.display,'none');
  assert.equal(f.document.querySelector('#regex-content').style.display,'none');
  await f.api.destroy();f.window.close();
}

// Disabling shortcuts removes fold ownership; subsequent native clicks are not intercepted.
{
  const f=createFixture(); await f.start();
f.api.setConfig({enabled:true,desktop:{mode:'direct',targets:['regex']}});
  await f.api.open('regex');
  f.api.setConfig({enabled:false});
  f.document.querySelector('#helper-toggle').click();await wait(5);
  assert.equal(f.document.querySelector('#helper-content').style.display,'block');
  await f.api.destroy();f.window.close();
}

console.log('Session Shortcuts Core API v3 integration tests passed.');
