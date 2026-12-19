import assert from 'node:assert/strict';
import test from 'node:test';
import { createResourceCatalogService } from '../../../runtime/core/resource-catalog.js';

function setup() {
  const catalog = createResourceCatalogService();
  const bind = id => {
    const controller = new AbortController();
    const view = catalog.createModuleView({ id, signal: controller.signal });
    return { view, abort: () => controller.abort() };
  };
  return { catalog, bind };
}

test('scheme service v1 limits consumers and revokes both sides on abort, replacement and shutdown', () => {
  const { catalog, bind } = setup();
  const station = bind('information-station');
  const preset = bind('preset.companion');
  const session = bind('session.companion');
  assert.equal(station.view.presetSchemeServiceVersion, 1);
  assert.equal(bind('organizer').view.getPresetSchemeManager, undefined);
  assert.equal(station.view.registerPresetSchemeManager, undefined);
  assert.equal(session.view.getPresetSchemeManager, undefined);
  assert.equal(preset.view.notifyPresetSchemeChange, undefined);
  assert.equal(station.view.getPresetSchemeManager(), null);
  assert.equal(catalog.openPresetSchemeManager(), false);
  let opens = 0, updates = 0;
  station.view.subscribePresetSchemes(() => updates++);
  const api = { open() { opens++; }, label: name => name, read: () => [], choose: (name,id) => [name,id] };
  assert.throws(() => preset.view.registerPresetSchemeManager({}));
  const release = preset.view.registerPresetSchemeManager(api);
  assert.throws(() => preset.view.registerPresetSchemeManager(api));
  assert.equal(updates, 1);
  const handle = station.view.getPresetSchemeManager();
  assert.equal(handle, station.view.getPresetSchemeManager());
  assert.equal(handle.label('A'), 'A');
  assert.deepEqual(handle.choose('A','1'), ['A','1']);
  handle.open();
  assert.equal(catalog.openPresetSchemeManager(), true);
  assert.equal(opens, 2);
  assert.equal(session.view.notifyPresetSchemeChange(), true);
  assert.equal(updates, 2);
  preset.abort();
  assert.equal(updates, 3);
  assert.equal(release(), false);
  assert.equal(station.view.getPresetSchemeManager(), null);
  const next = bind('preset.companion');
  next.view.registerPresetSchemeManager(api);
  assert.throws(() => handle.open(), /失效/);
  const active = station.view.getPresetSchemeManager();
  station.abort();
  assert.throws(() => active.label('A'), /失效/);
  assert.equal(session.view.notifyPresetSchemeChange(), false);
  assert.equal(updates, 4);
  next.view.destroy();
  assert.equal(catalog.openPresetSchemeManager(), false);
  catalog.destroy();
  assert.throws(() => session.view.notifyPresetSchemeChange());
});

test('ledger changes refresh the station once without a DOM lookup or a second subscription', () => {
  const { catalog, bind } = setup();
  const session = bind('session.companion').view;
  const station = bind('information-station').view;
  let reads = 0;
  const stop = station.subscribePresetSchemes(() => reads++);
  session.recordPromptEntryApplication('A', { id: 'one', name: '一' });
  session.recordPromptEntryApplication('A', { id: 'one', name: '一' });
  assert.equal(reads, 1);
  assert.equal(stop(), true);
  assert.equal(stop(), false);
  session.recordPromptEntryApplication('B', null);
  assert.equal(reads, 1);
  catalog.destroy();
});

test('failed or disposed station views cannot block a replacement subscriber', () => {
  const { catalog, bind } = setup();
  const first = bind('information-station').view;
  const second = bind('information-station').view;
  const session = bind('session.companion').view;
  let calls = 0;
  first.subscribePresetSchemes(() => { throw new Error('stale station'); });
  second.subscribePresetSchemes(() => calls++);
  assert.equal(session.notifyPresetSchemeChange(), true);
  assert.equal(calls, 1);
  first.destroy();
  second.destroy();
  assert.equal(session.notifyPresetSchemeChange(), false);
  catalog.destroy();
});
