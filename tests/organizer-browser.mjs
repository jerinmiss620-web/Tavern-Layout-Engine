import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright-core';
import { installBatchRoutes } from '../plugins/global-batch-replace/batch-server.js';
const source=fs.readFileSync('development/organizer/TLE.js','utf8');
const contentModuleSource=fs.readFileSync('modules/src/organizer-content.js','utf8').replace('export default function createOrganizerContentModule(context)','function createOrganizerContentModule(context)');
const resourcesModuleSource=fs.readFileSync('modules/src/organizer-resources.js','utf8').replace('export default function createOrganizerResourcesModule(context)','function createOrganizerResourcesModule(context)');
const parentModuleSource=fs.readFileSync('modules/src/organizer.js','utf8').replace('export default function createOrganizerModule(context)','function createOrganizerModule(context)');
assert.doesNotMatch(source,/\.tle-quick-manager\s+[.#]/,'Organizer workspace styles must be owned by organizer.resources');
assert.doesNotMatch(source,/modeButtons|tle-content-mode-switch|tle-content-mode-button/,'No custom mode selector hooks may remain');
assert.doesNotMatch(contentModuleSource,/modeToggle/,'Organizer Content no longer owns a legacy mode checkbox');
assert.match(resourcesModuleSource,/findReplaceTab\.dataset\.organizerView = 'findreplace'/,'Resources owns the Find/Replace view tab');
const nativePublic=process.env.TLE_ST_PUBLIC||path.resolve('tests/fixtures/st-public');
assert.ok(fs.existsSync(path.join(nativePublic,'style.css')),'Set TLE_ST_PUBLIC to a local SillyTavern public folder for native CSS checks');
const slice=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a);return source.slice(a,b);};
const root=fs.mkdtempSync(path.join(os.tmpdir(),'tle-browser-'));
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v));};
write('settings.json',{power_user:{personas:{'user.png':'测试身份'},persona_descriptions:{'user.png':{description:'旧签名 user'}}},oai_settings:{prompts:[]},extension_settings:{regex:[]}});
write('characters/A.json',{data:{description:'旧签名 第一段。旧签名 第二段。',first_mes:'你好，旧签名。'},name:'角色 A'});
write('worlds/世界书 B.json',{entries:{0:{content:'世界书旧签名正文',comment:'第一条目',uid:0}}});
write('OpenAI Settings/预设 P.json',{main_prompt:'预设中的旧签名'});
const bundle=slice('  /* TLE_CONTENT_BUNDLE_START */','  /* TLE_CONTENT_BUNDLE_END */');
const script=`
const HOST_WIN=window, HOST_DOC=document;
${source.match(/  const ID = \{[\s\S]*?\n  \};/)[0]}
const state={organizerPanel:null,organizerEntry:document.querySelector('#tle-organizer-entry'),abort:new AbortController(),destroyed:false,globalSearchOpen:false,panel:null};
let quickPanel=null,quickSequence=0;
const QUICK_RESOURCE_MODULES=[{id:'preset',title:'预设'},{id:'character',title:'角色卡'},{id:'worldInfo',title:'世界书'},{id:'persona',title:'User 身份'},{id:'theme',title:'UI 主题'},{id:'reasoning',title:'推理格式'}];
const worldInfoCatalogMeta={unloadedCount:0};
const catalog={preset:[{key:JSON.stringify(['settings_preset_openai','预设 P']),value:'预设 P',label:'预设 P'}],character:[{key:'A.json',value:'A.json',label:'角色 A'}],worldInfo:[{key:JSON.stringify(['world_info','世界书 B']),value:'世界书 B',label:'世界书 B'}],persona:[{key:'user.png',value:'user.png',label:'测试身份'}],theme:[{key:'Theme',value:'Theme',label:'Theme'}],reasoning:[]};
const data={schema:2,groupsByModule:Object.fromEntries(QUICK_RESOURCE_MODULES.map(m=>[m.id,[{id:'favorites',name:'收藏'}]])),assignments:{}};
window.localStorage.setItem('tle.quickGroups.v2',JSON.stringify(data));
const readQuickGroups=()=>data,quickGroupsFor=(d,m)=>d.groupsByModule[m],quickAssignment=(d,m,k)=>d.assignments[m]?.[k]||'',quickGroupLabel=g=>g.name;
const quickDeleteDisabledReason=()=>'',quickManagerCatalog=async m=>catalog[m]||[],matchesWorldInfoFilter=()=>true;
const quickImport=async()=>({}),quickCatalog=async m=>catalog[m]||[],removeWorldInfoExtraLinks=()=>{};
const quickThemeItems=()=>catalog.theme||[],withQuickThemeControl=()=>false,getCurrentThemeInfo=()=>({name:'Theme'});
const executeTLESlashCommand=async()=>true,convertThemeManagerGroups=()=>data,readThemeManagerLocalGroups=()=>null;
const powerUserModule={},getWorldInfoCatalogMeta=()=>worldInfoCatalogMeta;
const quickAvatarNode=()=>document.createElement('img'),saveQuickGroups=()=>{},queueChatShortcutRefresh=()=>{};

const expectedHostContext={getRequestHeaders:()=>({'Content-Type':'application/json'}),accountStorage:localStorage,characters:[]};
window.SillyTavern={getContext:()=>expectedHostContext};

${contentModuleSource}
${resourcesModuleSource}
${parentModuleSource}
const moduleController=new HOST_WIN.AbortController();
const contentModuleInstance=createOrganizerContentModule({signal:moduleController.signal,host:{window:HOST_WIN,document:HOST_DOC}});
const resourcesModuleInstance=createOrganizerResourcesModule({signal:moduleController.signal,host:{window:HOST_WIN,document:HOST_DOC}});
const resourcesApi={...resourcesModuleInstance.api,createResourceWorkspace(options){window.__tleOrganizerWorkspaceHostContext=options?.services?.hostContext;return resourcesModuleInstance.api.createResourceWorkspace(options);}};
const childApis={'organizer.resources':resourcesApi,'organizer.content':contentModuleInstance.api};
const organizerModuleInstance=createOrganizerModule({
 signal:moduleController.signal,
 modules:{
  getAPI(id){return childApis[id]||null;},
  getStatus(id){return {status:childApis[id]?'active':'missing'};}
 }
});
let failWorkspaceCreation=false;
const moduleKernel={getAPI(id){if(id==='organizer')return failWorkspaceCreation?{createWorkspace(){throw new Error('模拟工作区初始化失败');}}:organizerModuleInstance.api;return childApis[id]||null;}};
const closeGlobalSearch=()=>{};
const setPanelOpen=()=>{};
const closeMobileNativeDrawers=()=>{};
${bundle}
${slice('  function quickNode(','  function cleanQuickGroupList')}
${slice('  function quickScrollList(','  async function openQuickPicker')}
${slice('  function closeQuickPanel(','  function makeQuickPanel(')}
${slice('  function createStyle()','  const NAV_LABELS_STORAGE_KEY')}
${slice('  function syncOrganizerIconState(','  function setOrganizerDrawerOpen')}
${slice('  function setOrganizerDrawerOpen(','  function setPanelOpen(')}
const NAV_LABEL_SELECTOR = '#top-settings-holder > .drawer > .tle-drawer-label';
${slice('  function handleOrganizerNavigationClick(event) {','  function onClickCapture(event)')}
${slice('  function createOrganizerPanel()','  function createRailControls()')}
${slice('  let organizerWorkspaceError = null;','  const FOLD_STORAGE_KEY')}
createStyle(); createOrganizerPanel();
const organizerLabel=document.createElement('span');
organizerLabel.className='tle-drawer-label'; organizerLabel.textContent='整理侠';
organizerLabel.style.display='block'; organizerLabel.style.cursor='pointer';
state.organizerEntry.appendChild(organizerLabel);
let hostCaptureClicks=0;
// Match Core's production ordering: consume only Organizer navigation clicks
// at window capture, before the host's ancestor-level drawer handler runs.
window.addEventListener('click',handleOrganizerNavigationClick,{capture:true});
document.querySelector('#top-settings-holder').addEventListener('click',event=>{
 const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
 // The host interception applies to the drawer toggle/label, not every control
 // inside the drawer. A blanket stopPropagation here would make the panel inert.
 if(target?.closest('#tle-organizer-entry > .drawer-toggle, #tle-organizer-entry > .tle-drawer-label')){
  hostCaptureClicks++;
  event.stopPropagation();
 }
},{capture:true});
window.harness={
 get content(){return quickPanel?.content||null;},
 get catalog(){return catalog;},
 get failWorkspace(){return failWorkspaceCreation;},
 get organizerError(){return typeof organizerWorkspaceError==='undefined'?null:organizerWorkspaceError;},
 get quickPanelState(){return quickPanel?{module:quickPanel.module,embedded:quickPanel.embedded,hasContent:Boolean(quickPanel.content)}:null;},
 get hostCaptureClicks(){return hostCaptureClicks;},
 get parentStatus(){try{return organizerModuleInstance.api.getStatus();}catch(error){return {error:error?.message||String(error)}}},
 get resourcesStatus(){try{return resourcesModuleInstance.api.getStatus();}catch(error){return {error:error?.message||String(error)}}},
 get contentModuleReady(){return typeof contentModuleInstance.api.create==='function';},
 get hostContextPassed(){return window.__tleOrganizerWorkspaceHostContext===expectedHostContext;},
 set failWorkspace(value){failWorkspaceCreation=Boolean(value);},
 closeOrganizer(){setOrganizerDrawerOpen(false);}
};
`;
const html=`<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/css/st-tailwind.css"><style>
body{margin:0}.drawer-content{position:fixed;inset:20px;max-width:1200px;margin:auto}.drawer-content.closedDrawer{display:none}
</style><div id="top-settings-holder"><div id="tle-organizer-entry" class="drawer"><div class="drawer-toggle interactable" role="button" tabindex="0" aria-label="整理侠"><div class="drawer-icon fa-solid fa-layer-group interactable closedIcon" aria-hidden="true"></div></div></div></div><script>${script.replaceAll('</script>','<\\/script>')}</script></html>`;
const app=express();app.use(express.json());app.use((req,res,next)=>{req.user={profile:{handle:'test'},directories:{root}};next();});
const router=express.Router();installBatchRoutes(router);app.use('/api/plugins/global-batch-replace',router);app.get('/',(req,res)=>res.type('html').send(html));
app.use(express.static(nativePublic));
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const browserOptions={headless:true};if(process.env.CHROME_PATH)browserOptions.executablePath=process.env.CHROME_PATH;
const browser=await chromium.launch(browserOptions);
const output=process.env.TLE_QA_OUTPUT||'../../outputs/browser-qa';fs.mkdirSync(output,{recursive:true});
try{
 const page=await browser.newPage();const errors=[],consoleErrors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',message=>{if(message.type()==='error'&&/Organizer/i.test(message.text()))consoleErrors.push(message.text());});
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 await page.waitForFunction(()=>window.harness&&document.querySelector('#tle-organizer-panel'),null,{timeout:5000}).catch(()=>{});
 const bootstrapState=await page.evaluate(()=>({
  harnessReady:Boolean(window.harness),
  organizerPanelPresent:Boolean(document.querySelector('#tle-organizer-panel')),
  organizerEntryPresent:Boolean(document.querySelector('#tle-organizer-entry')),
  documentReadyState:document.readyState,
 }));
 bootstrapState.pageErrors=errors.slice();
 bootstrapState.consoleErrors=consoleErrors.slice();
 fs.writeFileSync(path.join(output,'bootstrap-state.json'),JSON.stringify(bootstrapState,null,2));
 await page.screenshot({path:path.join(output,'bootstrap-state.png'),fullPage:true});
 assert.equal(bootstrapState.harnessReady&&bootstrapState.organizerPanelPresent,true,'Organizer browser harness failed to initialize: '+JSON.stringify(bootstrapState));
 const organizerToggle=page.locator('#tle-organizer-entry > .drawer-toggle');
 await page.evaluate(()=>document.querySelector('#tle-organizer-entry > .drawer-toggle').click());
 await page.waitForFunction(()=>window.harness.content&&document.querySelector('#tle-organizer-panel.openDrawer'));
 assert.equal(await organizerToggle.getAttribute('aria-expanded'),'true','Clicking the real Organizer drawer toggle must open its panel');
 assert.equal(await page.locator('#tle-organizer-panel').getAttribute('aria-hidden'),'false','The Organizer panel must become accessible when opened');
 assert.equal(await page.locator('#tle-organizer-resources-workspace-style').count(),1,'The Resources module must install its workspace CSS at mount');
 assert.equal(await page.evaluate(()=>window.harness.hostCaptureClicks),0,'The Organizer toggle must be handled before a host ancestor capture listener can swallow it');
 assert.equal(await page.evaluate(()=>window.harness.hostContextPassed),true,'Core must pass the live context from SillyTavern.getContext(); the fixture must not supply an ambient context global');
 await page.evaluate(()=>window.harness.closeOrganizer());
 await page.waitForFunction(()=>!document.querySelector('#tle-organizer-panel').classList.contains('openDrawer'));
 await page.locator('#tle-organizer-entry > .tle-drawer-label').click();
 await page.waitForFunction(()=>window.harness.content&&document.querySelector('#tle-organizer-panel.openDrawer'));
 assert.equal(await page.locator('#tle-organizer-entry > .drawer-toggle').getAttribute('aria-expanded'),'true','Clicking the Organizer label must open its panel');
 assert.equal(await page.evaluate(()=>window.harness.hostCaptureClicks),0,'The Organizer label must also be handled before host capture listeners');
 await page.setViewportSize({width:1440,height:1000});
 const search=page.locator('#tle-organizer-panel .tle-search-field');assert.equal(await search.count(),1,'Resource-name search remains in the resource workspace');
 const resourceTab=page.locator('#tle-organizer-panel .tle-organizer-tab[data-organizer-view="resources"]');
 const findReplaceTab=page.locator('#tle-organizer-panel .tle-organizer-tab[data-organizer-view="findreplace"]');
 const contentSearch=page.locator('#tle-organizer-panel .tle-content-search-field');
 const resourcePage=page.locator('#tle-organizer-resource-page');
 const findReplacePage=page.locator('#tle-organizer-findreplace-page');
 assert.equal(await resourceTab.count(),1);assert.equal(await findReplaceTab.count(),1);assert.equal(await contentSearch.count(),1);
 assert.equal(await resourceTab.getAttribute('aria-pressed'),'true','Resource management is the default view');
 assert.equal(await findReplaceTab.getAttribute('aria-pressed'),'false','Find/Replace starts inactive');
 assert.equal(await resourcePage.isVisible(),true,'The resource page is the initial visible page');
 assert.equal(await findReplacePage.isVisible(),false,'The Find/Replace page is hidden until its tab is opened');
 assert.equal(await contentSearch.isVisible(),false,'Content search stays hidden until its own tab is opened');
 assert.equal(await page.locator('.tle-organizer-pane-title.standoutHeader').count(),2,'Resource type and group headings inherit standoutHeader');
 assert.equal(await page.locator('.tle-content-heading.standoutHeader').count(),1,'The resource heading inherits standoutHeader');
 const manageToggle=page.locator('.tle-quick-group-actions > button[aria-pressed]');
 assert.equal(await manageToggle.count(),1,'Manage Groups action exists beside New Group');
 const desktopGroupDiagnostics=()=>page.evaluate(()=>{
  const button=document.querySelector('.tle-quick-group-actions > button[aria-pressed]');
  const chain=[];let node=button;
  while(node&&chain.length<7){const style=getComputedStyle(node),rect=node.getBoundingClientRect();chain.push({tag:node.tagName,className:typeof node.className==='string'?node.className:'',hidden:node.hidden,display:style.display,visibility:style.visibility,opacity:style.opacity,rect:{x:Math.round(rect.x),y:Math.round(rect.y),width:Math.round(rect.width),height:Math.round(rect.height)}});node=node.parentElement;}
  return {viewport:innerWidth,desktop:matchMedia('(min-width: 1001px)').matches,mobile:matchMedia('(max-width: 1000px)').matches,buttonCount:document.querySelectorAll('.tle-quick-group-actions > button[aria-pressed]').length,chain};
 });
 await page.screenshot({path:path.join(output,'desktop-resource-workspace.png'),fullPage:true});
 assert.equal(await manageToggle.isVisible(),true,'Manage Groups is visible on the initial desktop resource workspace: '+JSON.stringify(await desktopGroupDiagnostics()));
 assert.equal(await page.locator('.tle-organizer-divider').count(),0,'Organizer columns have no divider elements');
 await search.fill('预设');assert.equal(await page.locator('.tle-quick-list>.tle-quick-item').count(),1);
 await findReplaceTab.click();await page.waitForFunction(()=>!harness.content.busy);
 assert.equal(await findReplaceTab.getAttribute('aria-pressed'),'true');
 assert.equal(await resourcePage.isVisible(),false,'Switching views hides the resource page');
 assert.equal(await findReplacePage.isVisible(),true,'Switching views reveals the Find/Replace page');
 assert.equal(await contentSearch.isVisible(),true,'The Find/Replace tab exposes its own content-search input');
 await contentSearch.fill('旧签名');await page.getByLabel('替换为',{exact:true}).fill('');
 const findButton=page.locator('.tle-content-find-row > button');assert.equal(await findButton.count(),1,'The content-search row exposes one Find action');assert.equal(await findButton.isVisible(),true);await findButton.click();await page.waitForFunction(()=>!harness.content.busy&&harness.content.snapshot?.status==='ready');
 assert.equal(await page.locator('#tle-organizer-panel .tle-content-result-list').count(),1);
 assert.equal(await page.getByRole('button',{name:'批量删除资源',exact:true}).isVisible(),false);
 assert.equal(await page.locator('.tle-content-result-list details[data-content-key]').count(),4);
 await page.locator('.tle-content-result-list details[data-content-key]').filter({hasText:'A.json'}).locator('summary').click();
 await page.locator('.tle-content-match input').first().uncheck();
 const previewButton=page.locator('.tle-organizer-findreplace-page .tle-content-replace-row > button');assert.equal(await previewButton.count(),1,'The Replace row exposes one Preview action');assert.equal(await previewButton.isVisible(),true);assert.equal(await previewButton.isEnabled(),true,'Preview is enabled while at least one match remains selected');await previewButton.click();await page.waitForFunction(()=>!harness.content.busy&&harness.content.previewed);
 const confirmActions=page.locator('.tle-organizer-findreplace-page .tle-quick-transfer-confirm:not([hidden]) > .flex-container > button');assert.equal(await confirmActions.count(),2,'Preview confirmation exposes Apply and Back actions');assert.equal(await confirmActions.nth(0).innerText(),'确认删除匹配文本');assert.equal(await confirmActions.nth(0).isVisible(),true);
 assert.match(await page.locator('.tle-content-result-list').innerText(),/改后：/);
 await page.screenshot({path:path.join(output,'desktop-preview.png'),fullPage:true});
 await confirmActions.nth(1).click();
 await resourceTab.click();
 assert.equal(await resourcePage.isVisible(),true,'Returning to Resources reveals the resource page');
 assert.equal(await findReplacePage.isVisible(),false,'Returning to Resources hides Find/Replace');
 for(const width of [320,375,390,768]){
  await page.setViewportSize({width,height:844});
  assert.equal(await resourceTab.isVisible(),true);
  const bounds=await page.evaluate(()=>({document:document.documentElement.scrollWidth,viewport:innerWidth,search:document.querySelector('#tle-organizer-panel .tle-search-field').getBoundingClientRect().toJSON(),list:document.querySelector('#tle-organizer-resource-page .tle-quick-list').getBoundingClientRect().toJSON()}));
  assert.ok(bounds.document<=bounds.viewport+1,`horizontal page overflow at ${width}: ${JSON.stringify(bounds)}`);
  assert.ok(bounds.search.width>70&&bounds.search.height>15,`search size at ${width}: ${JSON.stringify(bounds)}`);
  assert.ok(bounds.list.height>50,`resource list remains usable at ${width}: ${JSON.stringify(bounds)}`);
  await page.screenshot({path:path.join(output,`mobile-${width}.png`),fullPage:true});
 }
 await resourceTab.click();await page.waitForFunction(()=>!harness.content.busy);
 assert.equal(await resourceTab.getAttribute('aria-pressed'),'true');assert.equal(await findReplaceTab.getAttribute('aria-pressed'),'false');assert.equal(await search.inputValue(),'预设');
 const deleteResourceButton=page.locator('#tle-organizer-resource-page .tle-quick-operations > button').nth(4);
 assert.equal(await deleteResourceButton.innerText(),'批量删除资源');assert.equal(await deleteResourceButton.isVisible(),true);
 await page.locator('#tle-organizer-resource-page .tle-quick-list .tle-quick-item-check').check();assert.equal(await deleteResourceButton.isEnabled(),true);
 await deleteResourceButton.click();
 const resourceDeleteActions=page.locator('#tle-organizer-resource-page .tle-quick-delete-confirm .tle-quick-transfer-actions > button');
 assert.equal(await resourceDeleteActions.count(),2);
 const cancelResourceDelete=resourceDeleteActions.nth(0),confirmResourceDelete=resourceDeleteActions.nth(1);
 assert.equal(await confirmResourceDelete.innerText(),'确认删除 1 项');assert.equal(await confirmResourceDelete.isVisible(),true);
 const confirmBox=await confirmResourceDelete.boundingBox(),cancelBox=await cancelResourceDelete.boundingBox();
 assert(Math.abs(confirmBox.y-cancelBox.y)<6,'Resource delete confirmation buttons share a row');
 await page.screenshot({path:path.join(output,'resource-delete-confirmation.png'),fullPage:true});
 await cancelResourceDelete.click();
 await page.setViewportSize({width:1440,height:1000});
 await page.waitForFunction(()=>matchMedia('(min-width: 1001px)').matches);
 const initialGroup=page.locator('.tle-quick-filter[data-group-id="favorites"]');
 assert.equal(await manageToggle.count(),1,'The same Manage Groups control remains in the group pane after responsive resizing');
 await page.screenshot({path:path.join(output,'desktop-groups-after-resize.png'),fullPage:true});
 assert.equal(await manageToggle.isVisible(),true,'Manage Groups remains visible after returning from the mobile layout: '+JSON.stringify(await desktopGroupDiagnostics()));
 assert.equal(await page.locator('.tle-quick-group-selection').isVisible(),false,'Management actions are hidden in normal mode');
 const allFilter=page.locator('.tle-quick-filter[data-group-id="*"]');
 const ungroupedFilter=page.locator('.tle-quick-filter[data-group-id=""]');
 await manageToggle.click();
 assert.equal(await page.locator('.tle-quick-group-selection').isVisible(),true,'Management panel opens only after clicking Manage Groups');
 assert.match(await page.locator('.tle-quick-group-management-hint').textContent(),/勾选 1 个自定义分组.*勾选多个.*批量删除/,'Group management hint describes single-select rename and multi-select deletion');
 assert.match(await page.locator('.tle-quick-group-management-hint').textContent(),/全部项目.*未分组/);
 const renameAction=page.locator('button[aria-label="重命名已勾选的分组"]');
 const deleteAction=page.locator('button[aria-label="批量删除已勾选的分组"]');
 assert.equal(await renameAction.isVisible(),true);
 assert.equal(await deleteAction.isVisible(),true);
 assert.equal(await renameAction.isDisabled(),true,'System All filter cannot be renamed');
 assert.equal(await deleteAction.isDisabled(),true,'No custom groups are selected yet');
 assert.equal(await page.locator('.tle-quick-filter-item[data-group-id="*"] input[type="checkbox"]').count(),0,'All filter has no deletion checkbox');
 assert.equal(await page.locator('.tle-quick-filter-item[data-group-id=""] input[type="checkbox"]').count(),0,'Ungrouped filter has no deletion checkbox');
 await ungroupedFilter.click();
 assert.equal(await renameAction.isDisabled(),true,'Ungrouped system filter cannot be renamed');
 await page.evaluate(()=>{harness.content.lock(true);harness.content.lock(true);});
 assert.equal(await initialGroup.isDisabled(),true,'A running content operation may temporarily lock navigation');
 await page.evaluate(()=>harness.content.lock(false));
 assert.equal(await initialGroup.isEnabled(),true,'Repeated lock acquisition must restore the original clickable state');
 await initialGroup.click();
 assert.equal(await page.locator('.tle-quick-group-selection-name').textContent(),'收藏');
 const favoriteSelection=page.locator('.tle-quick-filter-item[data-group-id="favorites"] .tle-quick-filter-select input[type="checkbox"]');
 const groupSelectionState=await page.evaluate(()=>({managementToggle:[...document.querySelectorAll('.tle-quick-group-actions > button')].map(button=>({label:button.getAttribute('aria-label'),pressed:button.getAttribute('aria-pressed')})),filters:[...document.querySelectorAll('.tle-quick-filter-item')].map(item=>({id:item.dataset.groupId,label:item.querySelector('.tle-quick-filter')?.getAttribute('aria-label'),checkboxCount:item.querySelectorAll('input[type="checkbox"]').length,checkboxLabel:item.querySelector('input[type="checkbox"]')?.getAttribute('aria-label'),labelHidden:item.querySelector('.tle-quick-filter-select')?.hidden}))}));
 await page.screenshot({path:path.join(output,'group-management-favorites.png'),fullPage:true});
 assert.equal(await favoriteSelection.count(),1,'Custom group filter exposes a management checkbox: '+JSON.stringify(groupSelectionState));
 assert.equal(await favoriteSelection.isVisible(),true,'Custom group management checkbox is visible: '+JSON.stringify(groupSelectionState));
 assert.equal(await renameAction.isDisabled(),true,'Changing the viewed group alone does not select it for management');
 await favoriteSelection.check();
 assert.equal(await renameAction.isEnabled(),true,'Selecting one custom group enables rename');
 await favoriteSelection.uncheck();

 await page.locator('button[aria-label="新建分组"]').click();
 await page.getByLabel('新分组名称',{exact:true}).fill('测试分组 A');
 await page.locator('.tle-quick-group-create-row > button').nth(0).click();
 const groupA=page.locator('.tle-quick-filter[data-group-id]').filter({hasText:'测试分组 A'});
 const groupAId=await groupA.getAttribute('data-group-id');
 assert.ok(groupAId);
 await page.locator('button[aria-label="新建分组"]').click();
 await page.getByLabel('新分组名称',{exact:true}).fill('测试分组 B');
 await page.locator('.tle-quick-group-create-row > button').nth(0).click();
 const groupB=page.locator('.tle-quick-filter[data-group-id]').filter({hasText:'测试分组 B'});
 const groupBId=await groupB.getAttribute('data-group-id');
 assert.ok(groupBId);
 await page.locator('button[aria-label="新建分组"]').click();
 await page.getByLabel('新分组名称',{exact:true}).fill('测试分组 C');
 await page.locator('.tle-quick-group-create-row > button').nth(0).click();
 const groupC=page.locator('.tle-quick-filter[data-group-id]').filter({hasText:'测试分组 C'});
 const groupCId=await groupC.getAttribute('data-group-id');
 assert.ok(groupCId);

 await page.locator('.tle-quick-filter[data-group-id="'+groupAId+'"]').click();
 await manageToggle.click();
 assert.equal(await manageToggle.getAttribute('aria-pressed'),'true','Group management is re-enabled after the New Group action closes management mode');
 await page.locator('.tle-quick-filter-item[data-group-id="'+groupAId+'"] .tle-quick-filter-select input[type="checkbox"]').check();
 assert.equal(await renameAction.isEnabled(),true,'Selecting group A enables the rename action');
 const batchTarget=page.getByLabel('批量操作目标分组',{exact:true});
 await batchTarget.selectOption(groupBId);
 assert.equal(await page.locator('.tle-quick-group-selection-name').textContent(),'测试分组 A',
   'Batch destination changes must not replace the viewed group');
 await renameAction.click();
 await page.getByLabel('修改后的分组名称',{exact:true}).fill('测试分组 A 改');
 await page.locator('button[aria-label="确认改名"]').click();
 assert.equal(await page.locator('.tle-quick-group-selection-name').textContent(),'测试分组 A 改');
 await page.screenshot({path:path.join(output,'group-management.png'),fullPage:true});
 await page.locator('.tle-quick-filter-item[data-group-id="'+groupAId+'"] .tle-quick-filter-select input[type="checkbox"]').check();
 await page.locator('.tle-quick-filter-item[data-group-id="'+groupCId+'"] .tle-quick-filter-select input[type="checkbox"]').check();
 assert.equal(await deleteAction.isEnabled(),true,'Batch delete is enabled after selecting custom groups');
 await deleteAction.click();
 assert.match(await page.locator('.tle-quick-group-delete-message').textContent(),/确认删除 2 个自定义分组/);
 assert.match(await page.locator('.tle-quick-group-delete-message').textContent(),/不会删除其中的资源/);
 await page.locator('button[aria-label="确认删除所选分组"]').click();
 assert.equal(await page.locator('.tle-quick-group-selection-name').textContent(),'全部项目');
 assert.equal(await batchTarget.inputValue(),groupBId,'Deleting other groups must preserve the independent batch target');
 assert.equal(await page.locator('.tle-quick-filter[data-group-id="'+groupAId+'"]').count(),0);
 assert.equal(await page.locator('.tle-quick-filter[data-group-id="'+groupCId+'"]').count(),0);
 assert.equal(await page.locator('.tle-quick-filter[data-group-id="'+groupBId+'"]').count(),1);

 // Reload into a clean host session, then verify that a first-open failure
 // remains visible and can be retried without closing the Organizer drawer.
 await page.reload();
 await page.waitForFunction(()=>window.harness&&document.querySelector('#tle-organizer-panel'));
 await page.evaluate(()=>{
   window.harness.failWorkspace=true;
   document.querySelector('#tle-organizer-entry > .drawer-toggle').click();
 });
 await page.waitForFunction(()=>document.querySelector('[data-organizer-retry]'));
 assert.equal(await page.locator('#tle-organizer-panel').getAttribute('aria-hidden'),'false','Workspace initialization failure must leave the drawer open');
 assert.match(await page.locator('#tle-organizer-panel .tle-organizer-resources').textContent(),/模拟工作区初始化失败/,'The actual startup exception must remain visible in the panel');
 await page.evaluate(()=>{window.harness.failWorkspace=false;});
 assert.equal(await page.evaluate(()=>window.harness.failWorkspace),false,'Test failure injection must be disabled before retry');
 await page.locator('[data-organizer-retry]').click();
 // Bound the retry wait and persist the actual state before asserting. A timeout
 // alone hides whether the click was swallowed, the API failed, or mount stalled.
 await page.waitForFunction(()=>window.harness.content||window.harness.organizerError,null,{timeout:3000}).catch(()=>{});
 const retryState=await page.evaluate(()=>({
   hasContent:Boolean(window.harness.content),
   error:window.harness.organizerError,
   quickPanel:window.harness.quickPanelState,
   failWorkspace:window.harness.failWorkspace,
   panelOpen:Boolean(document.querySelector('#tle-organizer-panel')?.classList.contains('openDrawer')),
   panelAriaHidden:document.querySelector('#tle-organizer-panel')?.getAttribute('aria-hidden')??null,
   retryButtonPresent:Boolean(document.querySelector('[data-organizer-retry]')),
   resourceBodyText:document.querySelector('#tle-organizer-panel .tle-organizer-resources')?.textContent?.slice(0,500)||'',
   parentStatus:window.harness.parentStatus,
   resourcesStatus:window.harness.resourcesStatus,
   contentModuleReady:window.harness.contentModuleReady,
 }));
 retryState.pageErrors=errors.slice();
 retryState.consoleErrors=consoleErrors.slice();
 fs.writeFileSync(path.join(output,'retry-state.json'),JSON.stringify(retryState,null,2));
 await page.screenshot({path:path.join(output,'retry-state.png'),fullPage:true});
 assert.equal(retryState.hasContent,true,'Retry must recreate the workspace; observed retry state: '+JSON.stringify(retryState));
 assert.equal(await page.locator('#tle-organizer-panel').getAttribute('aria-hidden'),'false','Retry must mount the workspace without closing the drawer');
 assert.equal(await page.locator('#tle-organizer-resources-workspace-style').count(),1,'Retry must restore the module-owned workspace style');

 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(output,'result.json'),JSON.stringify({passed:true,viewports:[1440,320,375,390,768],browser:await browser.version(),realPlatformsTested:[],errors},null,2));
 console.log('Real Chromium Organizer wiring/preview/mobile/name-delete regression passed. Host APIs are fixtures; this is not ST/TT device acceptance.');
}finally{await browser.close();await new Promise(r=>server.close(r));if(path.basename(root).startsWith('tle-browser-'))fs.rmSync(root,{recursive:true,force:true});}
