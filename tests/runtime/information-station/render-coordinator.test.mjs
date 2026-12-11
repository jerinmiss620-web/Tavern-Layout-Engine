import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import {
  createInformationStationRenderScheduler,
  createInformationStationSnapshotCache,
  isRelevantInformationStationEvent,
  isRelevantInformationStationMutation,
} from '../../../runtime/features/information-station/render-coordinator.js';

test('snapshot cache reuses an unchanged ordered provider ID set', () => {
  let reads = 0;
  const cache = createInformationStationSnapshotCache(ids => {
    reads += 1;
    return Object.freeze(ids.map(id => Object.freeze({ id, value: 'value:' + id })));
  });

  const first = cache.get(['preset', 'api']);
  const second = cache.get(['preset', 'api']);
  assert.strictEqual(second, first);
  assert.equal(reads, 1);

  const reordered = cache.get(['api', 'preset']);
  assert.notStrictEqual(reordered, first);
  assert.equal(reads, 2);

  cache.invalidate();
  const refreshed = cache.get(['api', 'preset']);
  assert.notStrictEqual(refreshed, reordered);
  assert.equal(reads, 3);
});

test('snapshot cache does not retain a failed snapshot attempt', () => {
  let reads = 0;
  const cache = createInformationStationSnapshotCache(() => {
    reads += 1;
    if (reads === 1) throw new Error('temporary read failure');
    return ['recovered'];
  });

  assert.throws(() => cache.get(['provider']), /temporary read failure/);
  assert.deepEqual(cache.get(['provider']), ['recovered']);
  assert.equal(reads, 2);
});

test('render scheduler skips hidden work, coalesces frames and rechecks visibility', () => {
  let visible = false;
  let aborted = false;
  let renders = 0;
  let nextId = 0;
  const callbacks = new Map();
  const cancelled = [];
  const scheduler = createInformationStationRenderScheduler({
    requestFrame(callback) {
      const id = ++nextId;
      callbacks.set(id, callback);
      return id;
    },
    cancelFrame(id) {
      cancelled.push(id);
      callbacks.delete(id);
    },
    isVisible: () => visible,
    isAborted: () => aborted,
    render: () => { renders += 1; },
  });

  assert.equal(scheduler.schedule(), false);
  assert.equal(callbacks.size, 0);

  visible = true;
  assert.equal(scheduler.schedule(), true);
  assert.equal(scheduler.schedule(), false);
  assert.equal(callbacks.size, 1);

  const [firstId, firstCallback] = callbacks.entries().next().value;
  callbacks.delete(firstId);
  visible = false;
  firstCallback();
  assert.equal(renders, 0);

  visible = true;
  assert.equal(scheduler.schedule(), true);
  assert.equal(callbacks.size, 1);
  scheduler.dispose();
  assert.deepEqual(cancelled, [2]);
  assert.equal(callbacks.size, 0);
  assert.equal(scheduler.schedule(), false);

  aborted = true;
  assert.equal(scheduler.dispose(), false);
});

test('render scheduler falls back synchronously only while visible', () => {
  let visible = false;
  let renders = 0;
  const scheduler = createInformationStationRenderScheduler({
    requestFrame: null,
    isVisible: () => visible,
    render: () => { renders += 1; },
  });

  assert.equal(scheduler.schedule(), false);
  visible = true;
  assert.equal(scheduler.schedule(), true);
  assert.equal(renders, 1);
  scheduler.dispose();
});

test('native event filtering ignores TLE controls but retains Information Station inputs', () => {
  const dom = new JSDOM(`
    <div id="top-settings-holder">
      <section class="tle-organizer"><input id="tle-organizer-search"></section>
      <section id="rm_api_block"><select id="model-select"></select></section>
      <select id="settings_preset_openai"></select>
      <input id="your_name">
      <section id="chat"><input id="chat-input"></section>
    </div>
  `);
  const doc = dom.window.document;
  const station = doc.createElement('section');
  station.className = 'tle-sidebar-info';
  doc.getElementById('top-settings-holder').append(station);

  assert.equal(isRelevantInformationStationEvent(
    { type: 'input' }, doc.getElementById('tle-organizer-search'), station,
  ), false);
  assert.equal(isRelevantInformationStationEvent(
    { type: 'change' }, doc.getElementById('model-select'), station,
  ), true);
  assert.equal(isRelevantInformationStationEvent(
    { type: 'change' }, doc.getElementById('settings_preset_openai'), station,
  ), true);
  assert.equal(isRelevantInformationStationEvent(
    { type: 'input' }, doc.getElementById('your_name'), station,
  ), true);
  assert.equal(isRelevantInformationStationEvent(
    { type: 'input' }, doc.getElementById('chat-input'), station,
  ), false);
  assert.equal(isRelevantInformationStationEvent({ type: 'chat-change' }, null, station), true);
});

test('mutation filtering ignores generic TLE drawers and catches native provider panels', () => {
  const dom = new JSDOM(`
    <div id="top-settings-holder">
      <section class="tle-organizer"><div id="tle-organizer-list"></div></section>
      <section id="rm_api_block"><select id="model-select"></select></section>
    </div>
  `);
  const doc = dom.window.document;
  const station = doc.createElement('section');
  station.className = 'tle-sidebar-info';
  doc.getElementById('top-settings-holder').append(station);

  const organizer = doc.querySelector('.tle-organizer');
  assert.equal(isRelevantInformationStationMutation({
    target: organizer,
    addedNodes: [doc.createElement('div')],
  }, station), false);

  const apiPanel = doc.getElementById('rm_api_block');
  assert.equal(isRelevantInformationStationMutation({
    target: apiPanel,
    addedNodes: [],
  }, station), true);

  const holder = doc.getElementById('top-settings-holder');
  const genericDrawer = doc.createElement('section');
  genericDrawer.className = 'drawer';
  assert.equal(isRelevantInformationStationMutation({
    target: holder,
    addedNodes: [genericDrawer],
  }, station), false);

  const nativeDrawer = doc.createElement('section');
  nativeDrawer.className = 'drawer';
  nativeDrawer.innerHTML = '<section id="WorldInfo"><select id="world_info"></select></section>';
  assert.equal(isRelevantInformationStationMutation({
    target: holder,
    addedNodes: [nativeDrawer],
  }, station), true);
});
