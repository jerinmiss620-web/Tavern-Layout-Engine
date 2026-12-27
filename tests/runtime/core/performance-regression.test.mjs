import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createSillyTavernAdapter } from '../../../runtime/core/host-adapter.js';
import { createChatContextService } from '../../../runtime/core/chat-context.js';
import { createStartupPerformanceTrace } from '../../../runtime/core/startup-performance.js';

test('1800-floor lifecycle fan-out never reads message entries and releases host listeners', () => {
  const source = new EventEmitter();
  const eventTypes = { CHAT_CHANGED: 'changed', CHAT_LOADED: 'loaded', MESSAGE_DELETED: 'deleted' };
  let entryReads = 0;
  const workload = length => new Proxy(Array.from({ length }, (_, i) => ({ mes: 'synthetic ' + i })), {
    get(target, property, receiver) {
      if (typeof property === 'string' && /^\d+$/.test(property)) entryReads++;
      return Reflect.get(target, property, receiver);
    },
  });
  const long = workload(1800);
  const short = workload(2);
  const context = { getRequestHeaders: () => ({}), characterId: 0, chatId: 'long',
    characters: [{ avatar: 'synthetic.png' }], chat: long, eventSource: source, eventTypes };
  const hostWindow = { document: { documentElement: {} }, fetch: async () => ({ ok: true }),
    SillyTavern: { getContext: () => context } };
  const service = createChatContextService({ hostAdapter: createSillyTavernAdapter(hostWindow) });
  const activeEvents = ['changed', 'loaded', 'deleted'];
  try {
    for (let cycle = 0; cycle < 5; cycle++) {
      const a = new AbortController(), b = new AbortController();
      const views = [
        service.createModuleView({ id: 'session.floor', signal: a.signal }),
        service.createModuleView({ id: 'session.shortcuts', signal: b.signal }),
      ];
      const received = [[], []];
      const deletes = [0, 0];
      views.forEach((view, i) => {
        view.subscribeLifecycle(event => received[i].push([event.type, event.chatKey, event.lastMessageId]));
        view.subscribeEvents(['MESSAGE_DELETED'], () => deletes[i]++);
      });
      for (const name of activeEvents) assert.equal(source.listenerCount(name), 1);
      for (let round = 0; round < 10; round++) {
        context.chat = short; context.chatId = 'short';
        source.emit('changed'); source.emit('loaded');
        context.chat = long; context.chatId = 'long';
        source.emit('changed'); source.emit('loaded'); source.emit('deleted');
        assert.equal(views[0].getIdentity().lastMessageId, 1799);
      }
      assert.equal(entryReads, 0, 'ordinary lifecycle events must not scan or clone any message entries');
      assert.equal(received[0].length, 40);
      assert.deepEqual(received[0], received[1]);
      assert.deepEqual(received[0].at(-1), ['chat-loaded', 'character:0:long', 1799]);
      assert.deepEqual(deletes, [10, 10]);
      a.abort();
      for (const name of activeEvents) assert.equal(source.listenerCount(name), 1);
      source.emit('changed'); source.emit('deleted');
      assert.equal(received[0].length, 40);
      assert.equal(received[1].length, 41);
      assert.deepEqual(deletes, [10, 11]);
      b.abort();
      for (const name of activeEvents) assert.equal(source.listenerCount(name), 0);
      assert.equal(entryReads, 0);
    }
  } finally {
    service.destroy();
  }
});

test('startup trace preserves overlapping init, failed cache fallback and post-ready background completion', async () => {
  let clock = 100;
  let completeLoader;
  const loaderReady = new Promise(resolve => { completeLoader = resolve; });
  const hostWindow = {
    performance: { now: () => clock },
    __TLE_REMOTE_LOADER_STABLE_V1__: {
      version: '2.0.22', ready: loaderReady,
      diagnostics: { startedAt: new Date().toISOString() },
    },
  };
  const trace = createStartupPerformanceTrace(hostWindow, '0.3.537');
  const cacheError = new Error('synthetic cache failure');
  assert.throws(() => trace.measure('runtime.package.cache-read', () => {
    clock += 2; throw cacheError;
  }, { packageId: 'navigation', source: 'indexeddb' }), error => error === cacheError);
  let finishA, finishB;
  const a = trace.measure('runtime.package.init', () => new Promise(resolve => { finishA = resolve; }),
    { packageId: 'navigation', version: '1.0.41', source: 'network', bytes: 100 });
  clock += 3;
  const b = trace.measure('runtime.package.init', () => new Promise(resolve => { finishB = resolve; }),
    { packageId: 'information-station', version: '1.0.43', source: 'memory', bytes: 200 });
  clock += 5; finishB(); await b;
  clock += 2; finishA(); await a;
  trace.finishCoreReady();
  let finishBackground;
  const background = trace.measure('core.packages.update.background', () =>
    new Promise(resolve => { finishBackground = resolve; }));
  const atReady = trace.snapshot();
  assert.equal(atReady.loaderStartupTotalMs, null);
  assert.equal(atReady.stages.some(stage => stage.name === 'core.packages.update.background'), false);
  clock += 4; completeLoader(); await loaderReady; await Promise.resolve();
  assert.equal(trace.snapshot().postCoreReadyLoaderMs, 4);
  clock += 11; finishBackground(); await background;
  const report = trace.snapshot();
  assert.equal(report.totalToCoreReadyMs, atReady.totalToCoreReadyMs);
  assert.equal(report.postCoreReadyLoaderMs, 4);
  const failure = report.stages.find(stage => stage.name === 'runtime.package.cache-read');
  assert.equal(failure.status, 'failed');
  assert.equal(failure.source, 'indexeddb');
  const inits = report.stages.filter(stage => stage.name === 'runtime.package.init');
  assert.equal(inits.length, 2);
  assert.equal(inits[0].source, 'network');
  assert.equal(inits[1].source, 'memory');
  assert.equal(inits[0].startOffsetMs + 3, inits[1].startOffsetMs);
  assert.equal(inits[0].durationMs, 10);
  assert.equal(inits[1].durationMs, 5);
  const bg = report.stages.find(stage => stage.name === 'core.packages.update.background');
  assert.equal(bg.startOffsetMs, report.totalToCoreReadyMs);
  assert.equal(bg.durationMs, 15);
  assert.deepEqual(report.packages.map(pkg => [pkg.packageId, pkg.initMs]), [
    ['navigation', 10], ['information-station', 5],
  ]);
});
