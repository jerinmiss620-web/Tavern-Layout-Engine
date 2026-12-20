import { createResourceCatalogService } from '../../../runtime/core/resource-catalog.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createUIInfoRegistry } from '../../../runtime/core/ui-registries.js';
import { createInformationStationModule } from '../../../runtime/features/information-station/index.js';
import { createPresetCompanionModule } from '../../../runtime/features/preset-companion/index.js';

for (const useService of [false, true]) test(
  (useService ? 'service without toolbar' : 'legacy button') + ': station reads only the last application record, never scans native switches when idle', async () => {
  const { window } = new JSDOM(`<div id="top-settings-holder">
    <section id="openai_api-presets"><div class="standoutHeader"><div class="flex-container gap3px"></div></div>
    <select id="settings_preset_openai"><option>A</option><option>B</option></select></section></div>`);
  const doc = window.document;
  const abort = new window.AbortController();
  const order = Array.from({length:24}, (_,i) => ({identifier:'e'+i, enabled:i<15}));
  const manager = {
    configuration:{promptOrder:{strategy:'global',dummyId:1}},
    serviceSettings:{prompts:order, prompt_order:[{character_id:1,order}]},
  };
  class Popup {
    constructor(content, type) {
      this.content = content;
      this.type = type;
    }
    show() {
      if (this.type !== 1) throw new Error('unexpected popup type');
      doc.body.appendChild(this.content);
      return new Promise(resolve => { this.resolve = resolve; });
    }
    completeCancelled() { this.resolve(0); }
  }
  window.SillyTavern = {getContext:()=>({ Popup, POPUP_TYPE:{TEXT:1}, POPUP_RESULT:{}, getPresetManager:()=>null })};
  const scheme = {id:'test18',name:'test_18/24',presetName:'A',
    states:Object.fromEntries(order.map((item,i)=>[item.identifier,i<18]))};
  let calls=0, panel, labelReads=0, schemeReads=0, imports=0;
  const history=new Map();
  const noWrite = () => { throw Error('unexpected write'); };
  const core = createResourceCatalogService();
  const view = id => core.createModuleView({ id, signal: abort.signal });
  const stationView = view('information-station');
  const presetView = view('preset.companion');
  const sessionView = view('session.companion');
  const catalog = {
    list:()=>[], getPresetBinding:noWrite, setPresetBinding:noWrite, applyCurrentPresetBinding:noWrite,
    activatePresetBindings:()=>()=>{}, savePromptEntryScheme:noWrite, savePresetConfiguration:noWrite,
    renamePromptEntryScheme:noWrite, deletePromptEntryScheme:noWrite, setPresetPromptEntryScheme:noWrite,
    getPresetPromptEntryScheme:()=>scheme,
    getLastPromptEntryScheme(name) { labelReads++; return history.get(name); },
    getPromptEntrySchemes(name) { schemeReads++; return !name || name==='A' ? [scheme] : []; },
    applyPromptEntryScheme(id) {
      assert.equal(id,scheme.id);
      calls++;
      for (const item of order) item.enabled=scheme.states[item.identifier];
      history.set('A',scheme);
      if (useService) sessionView.notifyPresetSchemeChange();
      else doc.querySelector('[data-tle-owner="information-station"]').dispatchEvent(new window.Event('tle-preset-scheme-change'));
      return {applied:order.map(item=>item.identifier)};
    },
  };
  const ui = {
    select:id=>doc.getElementById(id),
    importScript:async()=>{ imports++; return {promptManager:manager}; },
    node:(tag,cls,text)=>Object.assign(doc.createElement(tag),{className:cls,textContent:text||''}),
    button(label,action,cls) {
      const button=this.node('button',cls,label);
      button.onclick=action;
      return button;
    },
    getCurrentPanelModule:()=>panel?.id,
    makePanel(title, trigger, id) {
      const node=doc.createElement('div');
      doc.body.append(node);
      return panel={id,node,body:node,abort:new window.AbortController()};
    },
    isCurrentPanel:item=>panel===item,
    closePanel(){panel?.abort.abort();panel?.node.remove();panel=null;},
  };
  const routes=new Map();
  const services=new Map(Object.entries({
    'quick-ui':ui, 'resource-catalog':catalog,
    host:{hostDocument:doc,hostWindow:window,getLegacyStorageItem:()=>null},
    'ui-info':createUIInfoRegistry({dispatch:id=>routes.get(id)()}),
    'ui-navigation':{getMode:()=> 'info',subscribe:()=>()=>{}},
    'ui-router':{register:(id,fn)=>{routes.set(id,fn);return ()=>routes.delete(id);}},
    'ui-surface':{register:()=>()=>{},getState:()=>({})},
  }));
  const ctx={signal:abort.signal,services,settings:{get:()=>null},reportError:err=>{throw err;}};
  let station, destroy;
  if (useService) {
    services.set('resource-catalog', { ...stationView, ...catalog });
    station = createInformationStationModule(ctx);
    services.set('resource-catalog', { ...presetView, ...catalog });
    destroy = createPresetCompanionModule(ctx);
    const button = doc.querySelector('[data-tle-preset-scheme-entry]');
    assert.equal(button.tlePresetSchemes, undefined);
    button.remove();
    station.api.refresh();
  } else {
    destroy = createPresetCompanionModule(ctx);
    station = createInformationStationModule(ctx);
  }
  const tick=()=>new Promise(resolve=>setTimeout(resolve,10));
  const row=doc.querySelector('[data-info-id="preset-scheme"]');
  assert.equal(row.previousElementSibling.dataset.infoId,'preset');
  await tick();
  assert.match(row.textContent,/尚未应用/);
  assert.equal(labelReads,1); assert.equal(schemeReads,0); assert.equal(imports,0);
  for(let i=0;i<10;i++) { station.api.refresh(); await tick(); }
  assert.equal(labelReads,1); assert.equal(schemeReads,0); assert.equal(imports,0);
  assert.equal(row.dataset.quick,'false', 'The station keeps direct management navigation, not a new picker.');
  const schemeEntry = doc.querySelector('[data-tle-preset-scheme-entry]');
  const valueAction = row.querySelector('.tle-info-value-action');
  assert.equal(valueAction.disabled, false, 'Right-side preset-scheme value is clickable to expand target area.');
  // Exercise the real open handler in both cases. Counting clicks alone can
  // mask native popup failures, and a service stub would bypass the manager.
  for (const selector of ['.tle-info-value-action', '.tle-info-title-action']) {
    row.querySelector(selector).click();
    await tick();
    const popup = doc.querySelector('[data-tle-preset-scheme-manager]');
    assert.ok(popup, selector + ' must mount the manager');
    assert.equal(popup.querySelector('h3').textContent, '预设方案管理');
    assert.equal(doc.querySelectorAll('[data-tle-preset-scheme-manager]').length, 1);
    assert.equal(panel, null, 'no extra quick picker');
    popup.querySelector('[data-tle-preset-scheme-close]').click();
    await tick();
    assert.equal(popup.isConnected, false);
  }
  const bridge=useService ? stationView.getPresetSchemeManager() : schemeEntry.tlePresetSchemes;
  assert.equal((await bridge.read('A')).entries[0].selected,false);
  await bridge.choose('A','test18');
  await tick();
  assert.equal(calls,1);
  assert.match(row.textContent,/test_18\/24/);
  assert.equal(order.filter(x=>x.enabled).length,18);
  const afterApplyReads=labelReads, afterApplySchemes=schemeReads;
  order[0].enabled=false;
  order[23].enabled=true;
  station.api.refresh();
  await tick();
  assert.match(row.textContent,/test_18\/24/);
  assert.equal(labelReads,afterApplyReads); assert.equal(schemeReads,afterApplySchemes); assert.equal(imports,0);
  const select=ui.select('settings_preset_openai');
  select.selectedIndex=1;
  select.dispatchEvent(new window.Event('change',{bubbles:true}));
  await tick();
  assert.match(row.textContent,/尚未应用/);
  assert.equal(labelReads,afterApplyReads+1);
  assert.deepEqual((await bridge.read('B')).entries,[]);
  assert.equal(calls,1);
  ui.closePanel();
  abort.abort();station.dispose();destroy();core.destroy();window.close();
});
