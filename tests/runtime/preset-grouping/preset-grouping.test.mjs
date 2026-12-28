import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { definition } from '../../../runtime/features/preset-grouping/entry.js';
import { promptFoldCore, startPresetGrouping } from '../../../runtime/features/preset-grouping/index.js';

const data = [
  { id: 'a', name: '┏分类┓', content: '', enabled: false },
  { id: 'b', name: '条目', content: 'keep this exact text', enabled: true },
  { id: 'c', name: '┗分类┛', content: '', enabled: false },
];
test('original paired-heading algorithm is retained and package defaults off', () => {
  assert.equal(definition.enabledByDefault, false);
  const result = promptFoldCore.analyze(data);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].start, 0);
  assert.equal(result.groups[0].end, 2);
  assert.equal(result.groups[0].title, '分类');
});
test('preserves native prompt nodes and existing pfg-v1 data across repeat enable and disable', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="completion_prompt_manager"><ul id="completion_prompt_manager_list"><li data-pm-identifier="a"></li><li data-pm-identifier="b"></li><li data-pm-identifier="c"></li></ul></div></body></html>');
  const host = dom.window, doc = host.document, list = doc.querySelector('ul');
  const nodes = [...list.children];
  const settings = { prompts: data.map(row => ({ identifier: row.id, ...row })), prompt_order: [{ character_id: 7, order: data.map(row => ({ identifier: row.id, enabled: row.enabled })) }] };
  const original = JSON.stringify(settings);
  const key = JSON.stringify(['Test', '7']);
  const saved = new Map([['pfg-v1', JSON.stringify({ version: 1, presets: { [key]: { open: {}, mode: true } } })]]);
  const events = new Set();
  host.SillyTavern = { getContext: () => ({
    chatCompletionSettings: settings, getPresetManager: () => ({ getSelectedPresetName: () => 'Test' }),
    accountStorage: { getItem: k => saved.get(k), setItem: (k,v) => saved.set(k,v) },
    eventTypes: { PRESET_CHANGED: 'preset' }, eventSource: { on: (_,h) => events.add(h), removeListener: (_,h) => events.delete(h) },
  }) };
  for (let cycle = 0; cycle < 2; cycle++) {
    const ctl = new host.AbortController();
    const stop = startPresetGrouping(host, ctl.signal);
    await new Promise(resolve => host.setTimeout(resolve, 25));
    assert.equal(list.querySelectorAll('.pfg-heading').length, 1);
    assert.equal(events.size, 1);
    assert.equal(list.querySelectorAll('.pfg-member').length, 3);
    assert.throws(() => startPresetGrouping(host, new host.AbortController().signal), /停用原/);
    ctl.abort(); stop();
    assert.equal(events.size, 0);
    assert.deepEqual([...list.children], nodes);
    assert.equal(doc.querySelectorAll('[data-pfg-owned]').length, 0);
    assert.equal(list.querySelectorAll('.pfg-hidden, .pfg-member').length, 0);
    assert.equal(host.__promptFoldPrototype, undefined);
    assert.equal(JSON.stringify(settings), original);
    assert.ok(saved.has('pfg-v1'));
  }
  dom.window.close();
});


test('automatically recovers from a partial host redraw without leaving cloned prompts hidden', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="completion_prompt_manager"><ul id="completion_prompt_manager_list"><li data-pm-identifier="a"></li><li data-pm-identifier="b"></li><li data-pm-identifier="c"></li></ul></div></body></html>');
  const host = dom.window, doc = host.document, list = doc.querySelector('ul');
  const settings = { prompts: data.map(row => ({ identifier: row.id, ...row })), prompt_order: [{ character_id: 7, order: data.map(row => ({ identifier: row.id, enabled: row.enabled })) }] };
  host.SillyTavern = { getContext: () => ({
    chatCompletionSettings: settings,
    getPresetManager: () => ({ getSelectedPresetName: () => 'Test' }),
    accountStorage: { getItem: () => null, setItem: () => {} },
    eventTypes: {}, eventSource: { on() {}, removeListener() {} },
  }) };
  const wait = ms => new Promise(resolve => host.setTimeout(resolve, ms));
  const stop = startPresetGrouping(host, new host.AbortController().signal);
  await wait(130);
  assert.equal(list.querySelectorAll('.pfg-heading').length, 1);
  const original = [...list.querySelectorAll('li[data-pm-identifier]')];
  assert.ok(original.every(node => node.classList.contains('pfg-hidden')));

  // Simulate the host replacing its list with clones during an incomplete redraw.
  const clones = original.map(node => node.cloneNode(true));
  list.replaceChildren(clones[0], clones[1]);
  await wait(160);

  assert.equal(list.querySelectorAll('.pfg-heading').length, 0,
    'stale group headings are removed while the host list is incomplete');
  assert.ok([...list.querySelectorAll('li[data-pm-identifier]')].every(node =>
    !node.classList.contains('pfg-hidden')),
  'copied TLE hidden classes must never strand native prompts without their headings');

  list.append(clones[2]);
  await wait(180);
  assert.equal(list.querySelectorAll('.pfg-heading').length, 1,
    'the complete list is grouped again automatically without a manual rescan');
  assert.equal(list.querySelectorAll('li[data-pm-identifier]').length, 3);
  assert.ok([...list.querySelectorAll('li[data-pm-identifier]')].every(node =>
    node.classList.contains('pfg-hidden')),
  'the saved collapsed state is reapplied after recovery');

  stop();
  assert.equal(list.querySelectorAll('.pfg-hidden, .pfg-member, .pfg-heading').length, 0);
  dom.window.close();
});


test('groups two or more consecutive names with a shared initial Han prefix', () => {
  const names = ['角色设定一','角色设定二','其他内容','角色背景','角色关系','世界观一','世外桃源','前置内容'];
  const rows=names.map((name,i)=>({id:String(i),name,content:'',enabled:false}));
  const result=promptFoldCore.analyze(rows).groups;
  assert.deepEqual(result.map(g=>[g.start,g.end,g.title]),[[0,1,'角色设定'],[3,4,'角色']]);
});

test('Han-prefix groups preserve explicit parent boundaries and ignore non-Han starts', () => {
  const names=['┏角色┓','角色背景','角色关系','┗角色┛','角色能力','角色性格','A角色一','A角色二'];
  const rows=names.map((name,i)=>({id:String(i),name,content:'',enabled:false}));
  const result=promptFoldCore.analyze(rows).groups;
  assert.deepEqual(result.map(g=>[g.start,g.end,g.title]),[[0,3,'角色'],[1,2,'角色'],[4,5,'角色']]);
  assert.equal(result[1].parentKey,result[0].key);
  assert.equal(result[2].parentKey,null);
});

test('group headers reserve 32px and allow theme artwork to extend locally', async () => {
  const dom=new JSDOM('<!doctype html><html><head><style>#completion_prompt_manager_list{overflow:auto;contain:layout style}#completion_prompt_manager_list>li{content-visibility:auto;contain-intrinsic-size:auto 34px;contain:layout style}</style></head><body><div id="top-settings-holder"><div id="left-nav-panel"><ul id="completion_prompt_manager_list"><li data-pm-identifier="a"></li><li data-pm-identifier="b"></li><li data-pm-identifier="c"></li></ul></div></div></body></html>');
  const host=dom.window, doc=host.document;
  host.SillyTavern={getContext:()=>({
    chatCompletionSettings:{prompts:data.map(row=>({identifier:row.id,...row})),prompt_order:[{character_id:7,order:data.map(row=>({identifier:row.id,enabled:row.enabled}))}]},
    getPresetManager:()=>({getSelectedPresetName:()=> 'Test'}),
    accountStorage:{getItem:()=>null,setItem:()=>{}},
    eventTypes:{},eventSource:{on(){},removeListener(){}},
  })};
  const stop=startPresetGrouping(host,new host.AbortController().signal);
  await new Promise(resolve=>host.setTimeout(resolve,25));
  const heading=doc.querySelector('.pfg-heading');
  const drawer=heading.querySelector('.pfg-drawer');
  const toggle=heading.querySelector('.pfg-toggle');
  assert.equal(host.getComputedStyle(toggle).minHeight,'32px');
  for(const node of [heading,drawer,toggle])assert.equal(host.getComputedStyle(node).overflow,'visible');
  const list=doc.querySelector('#completion_prompt_manager_list');
  const nativeRow=doc.querySelector('li[data-pm-identifier="a"]');
  assert.equal(host.getComputedStyle(list).overflow,'auto');
  assert.equal(host.getComputedStyle(list).contain,'layout style','host list-level layout/style containment is preserved');
  assert.equal(host.getComputedStyle(heading).contentVisibility,'visible','synthetic group heading opts out of host content-visibility:auto');
  assert.equal(host.getComputedStyle(heading).contain,'none','synthetic group heading opts out of paint containment');
  assert.equal(host.getComputedStyle(toggle).contentVisibility,'visible','nested theme header also opts out of render isolation');
  assert.equal(host.getComputedStyle(toggle).contain,'none');
  assert.equal(host.getComputedStyle(nativeRow).contentVisibility,'auto','native preset rows keep host render optimization');
  assert.equal(host.getComputedStyle(nativeRow).contain,'layout style');
  assert.equal(host.getComputedStyle(nativeRow).display,'none');
  toggle.click();
  assert.notEqual(host.getComputedStyle(doc.querySelector('li[data-pm-identifier="a"]')).display,'none');
  assert.equal(host.getComputedStyle(toggle).overflow,'visible');
  stop();dom.window.close();
});


test('automatically restores grouping when TT removes only TLE-owned group headings', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="completion_prompt_manager"><ul id="completion_prompt_manager_list"><li data-pm-identifier="a"></li><li data-pm-identifier="b"></li><li data-pm-identifier="c"></li></ul></div></body></html>');
  const host = dom.window, doc = host.document, list = doc.querySelector('ul');
  const settings = { prompts: data.map(row => ({ identifier: row.id, ...row })), prompt_order: [{ character_id: 7, order: data.map(row => ({ identifier: row.id, enabled: row.enabled })) }] };
  host.SillyTavern = { getContext: () => ({
    chatCompletionSettings: settings,
    getPresetManager: () => ({ getSelectedPresetName: () => 'Test' }),
    accountStorage: { getItem: () => null, setItem: () => {} },
    eventTypes: {}, eventSource: { on() {}, removeListener() {} },
  }) };
  const wait = ms => new Promise(resolve => host.setTimeout(resolve, ms));
  const stop = startPresetGrouping(host, new host.AbortController().signal);
  await wait(130);

  const originalHeading = list.querySelector('.pfg-heading[data-pfg-owned]');
  const members = [...list.querySelectorAll('li[data-pm-identifier]')];
  assert.ok(originalHeading, 'the initial grouping creates its synthetic heading');
  assert.ok(members.every(node => node.classList.contains('pfg-hidden')),
    'collapsed group members are hidden beneath the heading');

  // TT redraw path: the host removes only TLE-generated headings while keeping
  // the native prompt nodes and their copied pfg-hidden classes in place.
  originalHeading.remove();
  await wait(180);

  assert.equal(list.querySelectorAll('.pfg-heading[data-pfg-owned]').length, 1,
    'the observer detects removal of an owned heading and remounts it automatically');
  assert.equal(list.querySelector('.pfg-heading'), originalHeading,
    'host removal of a valid heading reuses the existing header and listeners');
  assert.ok(members.every(node => node.isConnected && node.classList.contains('pfg-hidden')),
    'native grouped members remain attached and correctly folded after automatic recovery');
  assert.ok(members.every(node => node.classList.contains('pfg-member')),
    'native members retain their grouping membership');

  const clonedHeading = originalHeading.cloneNode(true);
  const clonedMembers = members.map(node => node.cloneNode(true));
  list.replaceChildren(clonedHeading, ...clonedMembers);
  await wait(180);
  assert.equal(list.querySelectorAll('.pfg-heading').length, 1);
  assert.equal(list.querySelector('.pfg-heading'), originalHeading);
  assert.equal(clonedHeading.isConnected, false, 'a host-copied synthetic heading is not retained');
  assert.ok(clonedMembers.every(node => node.classList.contains('pfg-hidden')));
  originalHeading.querySelector('.pfg-toggle').click();
  assert.ok(clonedMembers.every(node => !node.classList.contains('pfg-hidden')),
    'the reused handler still controls the current native rows');

  stop();
  assert.equal(list.querySelectorAll('.pfg-hidden, .pfg-member, .pfg-heading').length, 0);
  dom.window.close();
});


test('shows the whole-preset enabled count and refreshes counters on native state changes', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="completion_prompt_manager"><ul id="completion_prompt_manager_list"><li data-pm-identifier="a"></li><li data-pm-identifier="b"></li><li data-pm-identifier="c"></li></ul></div></body></html>');
  const host = dom.window, doc = host.document, list = doc.querySelector('ul');
  const inputs = [...list.children].map((node, index) => {
    const input = doc.createElement('input');
    input.type = 'checkbox';
    input.checked = data[index].enabled;
    node.appendChild(input);
    return input;
  });
  const order = data.map(row => ({ identifier: row.id, enabled: row.enabled }));
  const settings = {
    prompts: data.map(row => ({ identifier: row.id, ...row })),
    prompt_order: [{ character_id: 7, order }],
  };
  const handlers = new Map();
  const eventSource = {
    on(type, handler) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(handler);
    },
    removeListener(type, handler) { handlers.get(type)?.delete(handler); },
    emit(type, ...args) { for (const handler of [...(handlers.get(type) || [])]) handler(...args); },
  };
  host.SillyTavern = { getContext: () => ({
    chatCompletionSettings: settings,
    getPresetManager: () => ({ getSelectedPresetName: () => 'Test' }),
    accountStorage: { getItem: () => null, setItem: () => {} },
    eventTypes: { SETTINGS_UPDATED: 'settings-updated', PRESET_CHANGED: 'preset-changed' },
    eventSource,
  }) };
  const wait = ms => new Promise(resolve => host.setTimeout(resolve, ms));
  const stop = startPresetGrouping(host, new host.AbortController().signal);
  await wait(140);

  const total = doc.querySelector('.pfg-total-count');
  assert.equal(total?.textContent, '启用 1/3');
  assert.equal(list.querySelector('.pfg-count')?.textContent, '1/3');

  // A native checkbox change updates the global and local counts without a full regroup.
  order[0].enabled = true;
  inputs[0].checked = true;
  inputs[0].dispatchEvent(new host.Event('change', { bubbles: true }));
  await wait(80);
  assert.equal(total.textContent, '启用 2/3');
  assert.equal(list.querySelector('.pfg-count')?.textContent, '2/3');

  // Programmatic changes (e.g. a companion scheme application) are covered by SETTINGS_UPDATED.
  order[1].enabled = false;
  eventSource.emit('settings-updated');
  await wait(80);
  assert.equal(total.textContent, '启用 1/3');
  assert.equal(list.querySelector('.pfg-count')?.textContent, '1/3');

  // Repeated preset events and native descendant mutations with unchanged
  // prompt structure keep the actual heading button, focus and listeners.
  const heading = list.querySelector('.pfg-heading');
  eventSource.emit('preset-changed');
  inputs[0].parentElement.append(doc.createElement('span'));
  await wait(160);
  assert.equal(list.querySelector('.pfg-heading'), heading);
  assert.equal(total.textContent, '启用 1/3');

  // One structural refresh subsumes the concurrent count refresh.
  let reads = 0;
  const original = host.SillyTavern.getContext;
  host.SillyTavern.getContext = () => { reads++; return original(); };
  eventSource.emit('preset-changed');
  eventSource.emit('settings-updated');
  inputs[0].dispatchEvent(new host.Event('change',{bubbles:true}));
  await wait(160);
  assert.equal(reads, 1, 'pending structural refresh already updates all counts');
  assert.equal(total.textContent, '启用 1/3');
  host.SillyTavern.getContext = original;

  // Changing the prompt definition must still rebuild the heading structure.
  settings.prompts[0].name = '┏新版┓';
  settings.prompts[2].name = '┗新版┛';
  eventSource.emit('preset-changed');
  await wait(160);
  assert.notEqual(list.querySelector('.pfg-heading'), heading);
  assert.equal(list.querySelector('.pfg-title')?.textContent, '新版');

  // The whole-preset count remains visible in native-list mode.
  doc.querySelector('.pfg-mode').click();
  assert.equal(total.textContent, '启用 1/3');

  stop();
  assert.equal(handlers.get('settings-updated')?.size || 0, 0,
    'the settings listener is removed when preset grouping stops');
  assert.equal(doc.querySelectorAll('[data-pfg-owned]').length, 0);
  dom.window.close();
});

test('A/B switching reuses two exact structural analyses, refreshes live counts and invalidates changed definitions', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="completion_prompt_manager"><ul id="completion_prompt_manager_list"></ul></div></body></html>');
  const host=dom.window, doc=host.document, list=doc.querySelector('ul');
  let preset='A', settings;
  const events=new Set();
  host.SillyTavern={getContext:()=>({
    chatCompletionSettings:settings, getPresetManager:()=>({getSelectedPresetName:()=>preset}),
    accountStorage:{getItem:()=>null,setItem:()=>{}},
    eventTypes:{PRESET_CHANGED:'preset'},eventSource:{on:(_,h)=>events.add(h),removeListener:(_,h)=>events.delete(h)}
  })};
  function select(name, title=name, enabled=true) {
    preset=name;
    const defs=data.map((row,i)=>({...row,identifier:row.id,name:i===0?'┏'+title+'┓':i===2?'┗'+title+'┛':row.name}));
    settings={prompts:defs,prompt_order:[{character_id:7,order:defs.map((row,i)=>({identifier:row.id,enabled:i===1&&enabled}))}]};
    list.replaceChildren(...defs.map(row=>{const li=doc.createElement('li');li.dataset.pmIdentifier=row.id;return li;}));
    for (const emit of events)emit();
  }
  const original=promptFoldCore.analyze;
  let analyses=0;
  promptFoldCore.analyze=(rows)=>{analyses++;return original(rows);};
  let stop;
  const wait=()=>new Promise(resolve=>host.setTimeout(resolve,180));
  try {
    select('A');stop=startPresetGrouping(host,new host.AbortController().signal);await wait();
    select('B');await wait();
    select('A','A',false);await wait();
    assert.equal(analyses,2);
    assert.equal(doc.querySelector('.pfg-title').textContent,'A');
    assert.equal(doc.querySelector('.pfg-count').textContent,'0/3');
    select('B');await wait();
    assert.equal(analyses,2);
    select('A','New A');await wait();
    assert.equal(analyses,3);
    assert.equal(doc.querySelector('.pfg-title').textContent,'New A');
    host.__promptFoldPrototype.refresh();await wait();
    assert.equal(analyses,4,'manual rescan must bypass reuse');
    select('C');await wait();select('B');await wait();
    assert.equal(analyses,6,'cache retains only two presets');
    assert.equal(doc.querySelector('.pfg-title').textContent,'B');
  } finally {stop?.();promptFoldCore.analyze=original;dom.window.close();}
});

test('v0.6.1 toolbar and appearance popup use 预设分组·外观设置 title and clean up on stop', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="completion_prompt_manager"><ul id="completion_prompt_manager_list"><li data-pm-identifier="a"></li><li data-pm-identifier="b"></li><li data-pm-identifier="c"></li></ul></div></body></html>');
  const host = dom.window, doc = host.document, list = doc.querySelector('ul');
  const settings = {
    prompts: data.map(row => ({ identifier: row.id, ...row })),
    prompt_order: [{ character_id: 7, order: data.map(row => ({ identifier: row.id, enabled: row.enabled })) }],
    extensions: {
      presetPromptGroups: {
        groups: [{ id: 'g1', name: '内置组' }],
        prompts: { a: 'g1', b: 'g1', c: 'g1' },
      },
    },
  };
  host.SillyTavern = { getContext: () => ({
    chatCompletionSettings: settings,
    getPresetManager: () => ({ getSelectedPresetName: () => 'TestMeta' }),
    accountStorage: { getItem: () => null, setItem: () => {} },
    extensionSettings: {},
    eventTypes: {}, eventSource: { on() {}, removeListener() {} },
  }) };
  const stop = startPresetGrouping(host, new host.AbortController().signal);
  await new Promise(resolve => host.setTimeout(resolve, 40));

  assert.equal(host.__promptFoldPrototype.inspect().version, '0.6.1');
  const actions = doc.querySelector('.pfg-actions');
  const btns = [...actions.querySelectorAll('button')];
  assert.equal(btns.length, 8);
  assert.ok(btns.every(b => b.classList.contains('menu_button')));
  assert.ok(btns.every(b => !b.classList.contains('pfg-hidden')), 'all 8 buttons are visible when preset metadata exists');

  doc.querySelector('.pfg-appearance-btn').click();
  const popup = doc.getElementById('pfg_appearance_popup');
  assert.ok(popup, 'appearance popup is created on click');
  assert.equal(popup.getAttribute('aria-label'), '预设分组·外观设置');
  assert.equal(popup.querySelector('.pfg-popup-title')?.textContent, '预设分组·外观设置');

  const enableCb = popup.querySelector('[data-pfg="enabled"]');
  enableCb.checked = true;
  enableCb.dispatchEvent(new host.Event('change', { bubbles: true }));
  assert.ok(list.classList.contains('pfg-custom'), 'enabling custom appearance applies pfg-custom to list');

  popup.querySelector('[data-pfg="closeX"]').click();
  assert.equal(doc.getElementById('pfg_appearance_popup'), null, 'closing popup removes it from DOM');

  stop();
  assert.equal(doc.getElementById('pfg_appearance_popup'), null, 'destroy removes appearance popup');
  dom.window.close();
});

test('startup never observes body; late local panel and preset change events recover grouping', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="chat"></div></body></html>');
  const host = dom.window, doc = host.document;
  const settings = { prompts: data.map(row => ({ identifier: row.id, ...row })), prompt_order: [{ character_id: 7, order: data.map(row => ({ identifier: row.id, enabled: row.enabled })) }] };
  const events = new Map();
  host.SillyTavern = { getContext: () => ({
    chatCompletionSettings: settings,
    getPresetManager: () => ({ getSelectedPresetName: () => 'Test' }),
    accountStorage: { getItem: () => null, setItem: () => {} },
    eventTypes: { PRESET_CHANGED: 'preset' },
    eventSource: { on(event, handler) { events.set(event, handler); }, removeListener(event) { events.delete(event); } },
  }) };
  const targets = [];
  const observe = host.MutationObserver.prototype.observe;
  host.MutationObserver.prototype.observe = function(target, options) {
    targets.push(target);
    return observe.call(this, target, options);
  };
  const wait = ms => new Promise(resolve => host.setTimeout(resolve, ms));
  const addPanel = id => {
    const panel = doc.createElement('div');
    panel.id = id;
    panel.innerHTML = '<ul id="completion_prompt_manager_list"><li data-pm-identifier="a"></li><li data-pm-identifier="b"></li><li data-pm-identifier="c"></li></ul>';
    doc.body.append(panel);
    return panel;
  };
  const stop = startPresetGrouping(host, new host.AbortController().signal);
  try {
    await wait(100);
    assert.equal(host.__promptFoldPrototype.inspect().watchRoot, 'none');
    doc.querySelector('#chat').append(doc.createElement('div'));
    assert.deepEqual(targets, [], 'no whole-page observer even when the chat mutates');
    const panel = addPanel('completion_prompt_manager');
    await wait(600);
    assert.equal(host.__promptFoldPrototype.inspect().watchRoot, panel.id);
    assert.ok(panel.querySelector('.pfg-heading'));
    panel.remove();
    const replacement = addPanel('left-nav-panel');
    events.get('preset')();
    await wait(150);
    assert.equal(host.__promptFoldPrototype.inspect().watchRoot, replacement.id);
    assert.ok(replacement.querySelector('.pfg-heading'));
    assert.ok(targets.length > 0 && targets.every(t => t.id === 'completion_prompt_manager' || t.id === 'left-nav-panel'));
  } finally { stop(); dom.window.close(); }
  assert.equal(events.size, 0);
});

test('v0.6.1 custom group creation, native refresh, checked batch deletion and preset-switch guard', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="completion_prompt_manager"><ul id="completion_prompt_manager_list"></ul></div></body></html>');
  const host = dom.window, doc = host.document, list = doc.querySelector('ul');
  const definitions = [
    { identifier: 'main', name: 'Main', content: 'fixed', system_prompt: true },
    { identifier: 'a', name: 'Alpha', content: 'a' },
    { identifier: 'b', name: 'Beta', content: 'b' },
    { identifier: 'marker', name: 'Marker', content: '', marker: true },
  ];
  let name = 'A', settings = { prompts: definitions, prompt_order: [{ character_id: 7, order: definitions.map(p => ({identifier:p.identifier,enabled:true})) }] };
  const caches = new Map([['A', JSON.parse(JSON.stringify(settings))]]);
  const eventHandlers = new Set();
  let nativeRenders = 0;
  const render = () => {
    nativeRenders++;
    list.replaceChildren(...settings.prompt_order[0].order.map(o => { const li = doc.createElement('li'); li.dataset.pmIdentifier = o.identifier; return li; }));
  };
  render();
  const pm = { getSelectedPresetName: () => name, getCompletionPresetByName: n => caches.get(n) };
  host.SillyTavern = { getContext: () => ({
    chatCompletionSettings: settings, getPresetManager: () => pm, accountStorage: {getItem:()=>null,setItem(){}},
    eventTypes: {PRESET_CHANGED:'preset'}, eventSource: {on:(_,h)=>eventHandlers.add(h),removeListener:(_,h)=>eventHandlers.delete(h)},
  }) };
  let confirmation = false, prompts = 0;
  host.confirm = () => { prompts++; return confirmation; };
  const wait = (ms=160) => new Promise(resolve => host.setTimeout(resolve, ms));
  const stop = startPresetGrouping(host, new host.AbortController().signal);
  const bridgeObserver = new host.MutationObserver(() => {
    if(doc.querySelector('script[data-pfg-owned]')) host.__promptFoldPrototype?.acceptNativeRender(render);
  });
  bridgeObserver.observe(doc.head,{childList:true});
  const dialog = () => doc.getElementById('pfg_action_modal');
  const button = text => [...dialog().querySelectorAll('button')].find(b=>b.textContent.startsWith(text));
  const selectAll = () => button('全选可见').click();
  try {
    await wait();
    doc.querySelector('[aria-label="新建自定义分组"]').click();
    dialog().querySelector('input[type="text"]').value = '我的分组';
    selectAll();
    button('创建分组').click();
    await wait();
    assert.equal(nativeRenders,2);
    assert.equal(doc.querySelector('.pfg-title').textContent,'我的分组');
    const meta = settings.extensions.presetPromptGroups;
    assert.equal(meta.groups.length,1);
    assert.equal(Object.keys(meta.prompts).length,4);
    assert.deepEqual(caches.get('A').extensions,settings.extensions);
    doc.querySelector('.pfg-rename').click();
    doc.querySelector('.pfg-rename-input').value = '新名称';
    doc.querySelector('.pfg-rename-confirm').click();
    await wait();
    assert.equal(doc.querySelector('.pfg-title').textContent, '新名称');
    assert.equal(settings.extensions.presetPromptGroups.groups[0].name, '新名称');
    doc.querySelector('.pfg-add-entry').click();
    dialog().querySelector('input[type="text"]').value = '新条目';
    dialog().querySelector('textarea').value = 'exact text';
    button('插入到分组').click();
    await wait();
    assert.equal(settings.prompts.length, 5);
    assert.equal(settings.prompts[4].content, 'exact text');
    assert.equal(settings.extensions.presetPromptGroups.prompts[settings.prompts[4].identifier], settings.extensions.presetPromptGroups.groups[0].id);


    doc.querySelector('[aria-label="批量操作（移入分组 / 删除条目）"]').click();
    selectAll();
    button('删除所选').click();
    assert.equal(prompts,1);
    assert.equal(settings.prompts.length,5,'cancelled confirmation must not delete');
    confirmation = true;
    button('删除所选').click();
    await wait();
    assert.deepEqual(settings.prompts.map(p=>p.identifier),['main','marker']);
    assert.deepEqual(settings.prompt_order[0].order.map(p=>p.identifier),['main','marker']);
    assert.deepEqual(Object.keys(settings.extensions.presetPromptGroups.prompts),['main','marker']);
    assert.equal(doc.querySelector('.pfg-total-count').textContent,'启用 2/2');

    doc.querySelector('[aria-label="批量操作（移入分组 / 删除条目）"]').click();
    selectAll();
    button('删除所选').click();
    assert.equal(prompts,2,'fixed entries cannot be deleted');
    const stale = button('删除所选');
    name='B';
    settings = {prompts:[{identifier:'main',name:'Main',content:'different'},{identifier:'marker',name:'Marker',content:'different'}],prompt_order:[{character_id:7,order:[{identifier:'main',enabled:true},{identifier:'marker',enabled:true}]}]};
    stale.click();
    assert.equal(settings.prompts.length,2,'old dialog must not mutate a newly selected preset');
    render(); for(const handler of eventHandlers) handler();
    await wait();
    assert.equal(dialog(),null,'switching presets closes stale management dialog');
  } finally { bridgeObserver.disconnect(); stop(); dom.window.close(); }
});
