import assert from 'node:assert/strict';
import { createTLEPerformanceSampler } from '../development/core/performance-sampler.js';

let clock = 10;
const observers = [];
const listeners = new Map();
const eventSource = {
  on(type, handler) {
    const handlers = listeners.get(type) || new Set();
    handlers.add(handler);
    listeners.set(type, handlers);
  },
  removeListener(type, handler) {
    listeners.get(type)?.delete(handler);
  },
  emit(type, ...args) {
    for (const handler of listeners.get(type) || []) handler(...args);
  },
};
const resources = [
  { name: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/0123456789abcdef0123456789abcdef01234567/modules/src/session-floor.js?token=secret', startTime: 12, duration: 18.4, transferSize: 1200, decodedBodySize: 2400 },
  { name: 'https://example.test/image.png', startTime: 13, duration: 4, transferSize: 300, decodedBodySize: 600 },
];
class FakePerformanceObserver {
  static supportedEntryTypes = ['longtask', 'long-animation-frame'];
  constructor(callback) {
    this.callback = callback;
    this.options = null;
    this.disconnected = false;
    observers.push(this);
  }
  observe(options) { this.options = options; }
  disconnect() { this.disconnected = true; }
}
const fakeWindow = {
  location: { href: 'https://example.test/' },
  performance: {
    now: () => clock,
    memory: { usedJSHeapSize: 100, totalJSHeapSize: 200, jsHeapSizeLimit: 1000 },
    getEntriesByType: type => type === 'resource' ? resources : [],
  },
  PerformanceObserver: FakePerformanceObserver,
  SillyTavern: {
    getContext: () => ({
      eventSource,
      eventTypes: {
        GENERATION_STARTED: 'generation-started',
        GENERATION_ENDED: 'generation-ended',
        GENERATION_STOPPED: 'generation-stopped',
        STREAM_TOKEN_RECEIVED: 'stream-token-received',
      },
    }),
  },
};
const sampler = createTLEPerformanceSampler(fakeWindow);
let calls = 0;
const observerCallback = sampler.wrapObserver('test.observer', records => { calls += records.length; clock += 2; });
observerCallback([{ addedNodes: [1], removedNodes: [] }]);
assert.equal(calls, 1);
assert.deepEqual(sampler.snapshot(), { active: false });

const started = sampler.start();
assert.equal(started.active, true);
assert.equal(started.longTaskApiAvailable, true);
assert.equal(started.longAnimationFrameApiAvailable, true);
assert.equal(started.generationTrackingAvailable, true);
const longTaskObserver = observers.find(observer => observer.options?.type === 'longtask');
const longAnimationFrameObserver = observers.find(observer => observer.options?.type === 'long-animation-frame');
assert.ok(longTaskObserver);
assert.ok(longAnimationFrameObserver);
assert.deepEqual(longTaskObserver.options, { type: 'longtask', buffered: false });
assert.deepEqual(longAnimationFrameObserver.options, { type: 'long-animation-frame', buffered: false });
assert.equal(listeners.get('generation-started')?.size, 1);
assert.equal(listeners.get('generation-ended')?.size, 1);
assert.equal(listeners.get('generation-stopped')?.size, 1);

eventSource.emit('generation-started', 'normal', {}, false);
clock += 5;
eventSource.emit('stream-token-received', 'PRIVATE_STREAM_TEXT');
observerCallback([
  { addedNodes: [1, 2], removedNodes: [1] },
  { addedNodes: [], removedNodes: [] },
]);
sampler.measure('test.sync', () => { clock += 7; return 'ok'; });
await sampler.measure('test.async', async () => { clock += 3; return 'done'; });
fakeWindow.performance.memory.usedJSHeapSize = 160;
resources.push({
  name: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/0123456789abcdef0123456789abcdef01234567/releases/v0.3.352/TLE.js',
  startTime: 20, duration: 31, transferSize: 4000, decodedBodySize: 8000,
});

clock += 100;
longTaskObserver.callback({
  getEntries: () => [
    { startTime: 12, duration: 52.5, name: 'self', attribution: [{ containerType: 'window', containerName: 'chat-frame', containerSrc: 'https://example.test/iframe/index.html?token=secret' }] },
    { startTime: 18, duration: 74, name: 'self', attribution: [] },
  ],
});
longAnimationFrameObserver.callback({
  getEntries: () => [{
    startTime: 14,
    duration: 74,
    blockingDuration: 44,
    renderStart: 50,
    styleAndLayoutStart: 60,
    scripts: [{
      sourceURL: 'https://example.test/app.js?token=secret#fragment',
      sourceFunctionName: 'renderStream',
      invoker: 'https://example.test/invoke.js?secret=1#hash',
      invokerType: 'user-callback',
      duration: 30,
      executionStart: 16,
      forcedStyleAndLayoutDuration: 4,
      pauseDuration: 0,
    }],
  }],
});
clock += 10;
eventSource.emit('generation-ended');
clock += 10;

const report = sampler.stop();
assert.equal(report.reportType, 'Tavern Layout Engine Performance Sample');
assert.equal(report.reportVersion, 2);
assert.equal(report.runtime.longTaskApiAvailable, true);
assert.equal(report.runtime.longTaskAttributionAvailable, true);
assert.equal(report.runtime.longTaskCount, 2);
assert.equal(report.runtime.longTaskDurationMs, 126.5);
assert.equal(report.runtime.longTaskMaxDurationMs, 74);
assert.equal(report.runtime.longTaskDetailsCount, 2);
assert.equal(report.runtime.longAnimationFrameApiAvailable, true);
assert.equal(report.runtime.longAnimationFrameCount, 1);
assert.equal(report.runtime.longAnimationFrameDetailsCount, 1);
assert.equal(report.runtime.generationTrackingAvailable, true);
assert.equal(report.runtime.memoryDeltaBytes, 60);
assert.equal(report.longTasks[0].context, 'self');
assert.deepEqual(report.longTasks[0].containerTypes, ['window']);
assert.equal(report.longTasks[0].attribution[0].containerName, 'chat-frame');
assert.equal(report.longTasks[0].attribution[0].containerSource, '/iframe/index.html');
assert.ok(!JSON.stringify(report.longTasks[0].attribution).includes('token=secret'));
assert.deepEqual(report.longTasks[0].generationRunIds, [1]);
assert.equal(report.longTasks[0].duringGeneration, true);
assert.ok(report.longTasks[0].tleActivity.some(item => item.label === 'test.observer'));
assert.ok(report.longTasks[0].tleActivity.some(item => item.label === 'test.sync'));
assert.ok(report.longTasks[0].tleActivity.some(item => item.label === 'test.async'));
assert.equal(report.longAnimationFrames[0].duringGeneration, true);
assert.equal(report.longAnimationFrames[0].scripts[0].function, 'renderStream');
assert.equal(report.longAnimationFrames[0].scripts[0].source, '/app.js');
assert.equal(report.longAnimationFrames[0].scripts[0].invoker, '/invoke.js');
assert.equal(report.longAnimationFrames[0].scripts[0].forcedStyleAndLayoutDurationMs, 4);
assert.equal(report.generation.startedCount, 1);
assert.equal(report.generation.endedCount, 1);
assert.equal(report.generation.streamEventCount, 1);
assert.equal(report.generation.firstStreamEventOffsetMs, 5);
assert.equal(report.generation.runs.length, 1);
assert.equal(report.generation.runs[0].id, 1);
assert.equal(report.generation.runs[0].streamTokenEventCount, 1);
assert.equal(report.generation.runs[0].streamingEvidence, 'stream-token-events-observed');
assert.equal(report.generation.runs[0].longTaskCount, 2);
assert.equal(report.generation.runs[0].longTaskDurationMs, 126.5);
assert.equal(report.generation.runs[0].longAnimationFrameCount, 1);
assert.equal(report.generation.runs[0].longTaskDetailIds.length, 2);
assert.equal(report.generation.runs[0].longAnimationFrameDetailIds.length, 1);
assert.equal(report.generation.sampleAssessment.singleGenerationSample, true);
assert.equal(report.generation.sampleAssessment.suitableForSingleRunComparison, true);
assert.ok(!JSON.stringify(report).includes('PRIVATE_STREAM_TEXT'));
assert.ok(!JSON.stringify(report).includes('example.test'));
assert.equal(listeners.get('stream-token-received')?.size, 0);
assert.ok(report.generation.activeDurationMs > 0);
assert.match(report.generation.classificationNote, /不证明/);
assert.equal(report.observers[0].label, 'test.observer');
assert.equal(report.observers[0].calls, 1);
assert.equal(report.observers[0].records, 2);
assert.equal(report.observers[0].addedNodes, 2);
assert.equal(report.observers[0].removedNodes, 1);
assert.equal(report.operations.length, 2);
assert.equal(report.resources.length, 2);
assert.ok(report.resources.every(item => !item.path.includes('?')));
assert.ok(report.resources.every(item => !item.path.includes('image.png')));
assert.ok(report.privacy.excluded.some(item => item.includes('扩展 ID')));
assert.equal(longTaskObserver.disconnected, true);
assert.equal(longAnimationFrameObserver.disconnected, true);
assert.equal(listeners.get('generation-started')?.size, 0);
assert.equal(listeners.get('generation-ended')?.size, 0);
assert.equal(listeners.get('generation-stopped')?.size, 0);
assert.equal(sampler.stop(), null);
assert.equal(sampler.isActive(), false);
assert.equal(sampler.destroy(), null);

const fallbackObservers = [];
class FallbackPerformanceObserver {
  static supportedEntryTypes = ['longtask'];
  constructor(callback) {
    this.callback = callback;
    this.options = null;
    this.disconnected = false;
    fallbackObservers.push(this);
  }
  observe(options) {
    this.options = options;
    if (options.type === 'long-animation-frame') throw new Error('LoAF unavailable');
  }
  disconnect() { this.disconnected = true; }
}
const fallbackSampler = createTLEPerformanceSampler({
  performance: { now: () => 1, getEntriesByType: () => [] },
  PerformanceObserver: FallbackPerformanceObserver,
});
const fallbackStart = fallbackSampler.start();
assert.equal(fallbackStart.longTaskApiAvailable, true);
assert.equal(fallbackStart.longAnimationFrameApiAvailable, false);
assert.equal(fallbackStart.generationTrackingAvailable, false);
const fallbackReport = fallbackSampler.stop();
assert.equal(fallbackReport.runtime.longAnimationFrameApiAvailable, false);
assert.equal(fallbackReport.generation.eventTrackingAvailable, false);
assert.equal(fallbackReport.generation.sampleAssessment.generationEventsObserved, false);
assert.equal(fallbackReport.generation.sampleAssessment.suitableForSingleRunComparison, false);

const nonStreamListeners = new Map();
const nonStreamSource = {
  on(type, handler) {
    const set = nonStreamListeners.get(type) || new Set();
    set.add(handler);
    nonStreamListeners.set(type, set);
  },
  removeListener(type, handler) { nonStreamListeners.get(type)?.delete(handler); },
  emit(type, ...args) { for (const handler of nonStreamListeners.get(type) || []) handler(...args); },
};
let nonStreamClock = 200;
const nonStreamObservers = [];
class NonStreamPerformanceObserver {
  static supportedEntryTypes = ['longtask', 'long-animation-frame'];
  constructor(callback) { this.callback = callback; this.options = null; nonStreamObservers.push(this); }
  observe(options) { this.options = options; }
  takeRecords() { return []; }
  disconnect() {}
}
const nonStreamSampler = createTLEPerformanceSampler({
  location: { href: 'https://example.test/' },
  performance: { now: () => nonStreamClock, getEntriesByType: () => [] },
  PerformanceObserver: NonStreamPerformanceObserver,
  SillyTavern: {
    getContext: () => ({
      eventSource: nonStreamSource,
      eventTypes: {
        GENERATION_STARTED: 'generation-started',
        GENERATION_ENDED: 'generation-ended',
        GENERATION_STOPPED: 'generation-stopped',
        STREAM_TOKEN_RECEIVED: 'stream-token-received',
      },
    }),
  },
});
nonStreamSampler.start();
nonStreamSource.emit('generation-started', 'normal', {}, false);
nonStreamClock += 120;
nonStreamSource.emit('generation-ended');
const nonStreamReport = nonStreamSampler.stop();
assert.equal(nonStreamReport.generation.runs.length, 1);
assert.equal(nonStreamReport.generation.runs[0].streamTokenEventCount, 0);
assert.equal(nonStreamReport.generation.runs[0].streamingEvidence, 'no-stream-token-events-observed');
assert.equal(nonStreamReport.generation.sampleAssessment.singleGenerationSample, true);
assert.ok(!JSON.stringify(nonStreamReport.generation).includes('confirmed-non-streaming'));
assert.equal(fallbackObservers.find(observer => observer.options?.type === 'longtask')?.disconnected, true);

console.log('TLE performance sampler tests passed.');
