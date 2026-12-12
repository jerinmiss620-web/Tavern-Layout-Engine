import assert from 'node:assert/strict';
import { createTLEPerformanceSampler } from '../../../runtime/core/performance-sampler.js';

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
const sampler = createTLEPerformanceSampler(fakeWindow, () => '0.3.366');
let calls = 0;
const observerCallback = sampler.wrapObserver('test.observer', records => { calls += records.length; clock += 2; });
observerCallback([{ addedNodes: [1], removedNodes: [] }]);
assert.equal(calls, 1);
assert.deepEqual(sampler.snapshot(), { active: false });

const started = sampler.start();
assert.equal(started.active, true);
assert.equal(started.longTaskApiAvailable, true);
assert.equal(started.longAnimationFrameApiAvailable, true);
assert.equal(started.generationEventSubscriptionAvailable, true);
assert.equal(started.generationEventsObserved, false);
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
    { startTime: 12, duration: 52.5, name: 'self', attribution: [{ containerType: 'window' }] },
    { startTime: 18, duration: 74, name: 'self', attribution: [] },
    ...Array.from({ length: 205 }, (_, index) => ({
      startTime: 25 + index / 10, duration: 20, name: 'self', attribution: [],
    })),
  ],
});
longAnimationFrameObserver.callback({
  getEntries: () => [
    {
      startTime: 14, duration: 74, blockingDuration: 44, renderStart: 50, styleAndLayoutStart: 60,
      scripts: [{
        sourceURL: 'https://example.test/app.js?token=secret#fragment',
        sourceFunctionName: 'renderStream',
        invoker: 'https://example.test/invoke.js?secret=1#hash',
        invokerType: 'user-callback',
        duration: 30, executionStart: 16, forcedStyleAndLayoutDuration: 4, pauseDuration: 0,
      }],
    },
    ...Array.from({ length: 205 }, (_, index) => ({
      startTime: 35 + index / 10, duration: 30, blockingDuration: 10,
      renderStart: 40 + index / 10, styleAndLayoutStart: 45 + index / 10,
      scripts: [{ sourceURL: 'https://example.test/overflow.js', sourceFunctionName: 'overflowWork', duration: 5 }],
    })),
  ],
});
clock += 10;
eventSource.emit('generation-ended');
clock += 10;
eventSource.emit('generation-started', 'normal', {}, false);
clock += 15;
eventSource.emit('generation-stopped');
clock += 10;

const report = sampler.stop();
assert.equal(report.reportType, 'Tavern Layout Engine Performance Sample');
assert.equal(report.reportVersion, 6);
assert.equal(report.coreVersion, '0.3.366');
assert.equal(report.runtime.longTaskApiAvailable, true);
assert.equal(report.runtime.longTaskAttributionAvailable, true);
assert.equal(report.runtime.longTaskCount, 207);
assert.equal(report.runtime.longTaskDurationMs, 4226.5);
assert.equal(report.runtime.longTaskMaxDurationMs, 74);
assert.equal(report.runtime.longTaskDetailsCount, 200);
assert.equal(report.runtime.longTaskDetailsDropped, 7);
assert.equal(report.runtime.longAnimationFrameApiAvailable, true);
assert.equal(report.runtime.longAnimationFrameCount, 206);
assert.equal(report.runtime.longAnimationFrameDetailsCount, 200);
assert.equal(report.runtime.longAnimationFrameDetailsDropped, 6);
assert.equal(report.runtime.generationEventSubscriptionAvailable, true);
assert.equal(report.runtime.generationEventsObserved, true);
assert.equal(report.runtime.memoryDeltaBytes, 60);
assert.equal(report.longTasks[0].context, 'self');
assert.deepEqual(report.longTasks[0].containerTypes, ['window']);
assert.equal(report.longTasks[0].duringGeneration, true);
assert.ok(report.longTasks[0].tleActivity.some(item => item.label === 'test.observer'));
assert.ok(report.longTasks[0].tleActivity.some(item => item.label === 'test.sync'));
assert.ok(report.longTasks[0].tleActivity.some(item => item.label === 'test.async'));
assert.equal(report.longAnimationFrames[0].duringGeneration, true);
assert.equal(report.longAnimationFrames[0].scripts[0].function, 'renderStream');
assert.equal(report.longAnimationFrames[0].scripts[0].source, '/app.js');
assert.equal(report.longAnimationFrames[0].scripts[0].invoker, '/invoke.js');
assert.equal(report.longAnimationFrames[0].scripts[0].forcedStyleAndLayoutDurationMs, 4);
assert.equal(report.generation.startedCount, 2);
assert.equal(report.generation.endedCount, 1);
assert.equal(report.generation.stoppedCount, 1);
assert.equal(report.generation.eventsObserved, true);
assert.equal(report.generation.streamEventCount, 1);
assert.equal(report.generation.firstStreamEventOffsetMs, 5);
assert.equal(report.generation.sessions.length, 2);
assert.equal(report.generation.sessions[0].streamEvidence, 'stream-events-observed');
assert.equal(report.generation.sessions[0].streamEventCount, 1);
assert.equal(report.generation.sessions[1].streamEvidence, 'no-stream-events-observed');
assert.equal(report.generation.sessions[1].streamEventCount, 0);
assert.equal(report.generation.streamingEvidence.status, 'stream-events-observed');
assert.equal(report.generation.streamingEvidence.noStreamEventsObservedGenerationCount, 1);
assert.equal(report.generation.longTasksDuringGeneration, 207);
assert.equal(report.generation.longTaskDurationDuringGenerationMs, 4226.5);
assert.ok(report.comparison.generationWindow.longTasksPerMinute > 0);
assert.equal(report.runtime.samplerDiagnostics.overlapAnalysisCalls, 400);
assert.ok(report.runtime.samplerDiagnostics.overlapActivityEntriesInspected <= 400 * 3000);
assert.equal(report.runtime.samplerDiagnostics.overlapScansOnlyForRetainedDetails, true);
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
assert.equal(fallbackStart.generationEventSubscriptionAvailable, false);
assert.equal(fallbackStart.generationEventsObserved, false);
const fallbackReport = fallbackSampler.stop();
assert.equal(fallbackReport.runtime.longAnimationFrameApiAvailable, false);
assert.equal(fallbackReport.generation.eventSubscriptionAvailable, false);
assert.equal(fallbackReport.generation.eventsObserved, false);
assert.equal(fallbackReport.generation.streamingEvidence.status, 'tracking-unavailable');
assert.equal(fallbackObservers.find(observer => observer.options?.type === 'longtask')?.disconnected, true);

const preGenerationSampler = createTLEPerformanceSampler(fakeWindow);
preGenerationSampler.start();
preGenerationSampler.measure('test.generation-phase', () => { clock += 2; });
const preGenerationLongTaskObserver = observers.filter(observer => observer.options?.type === 'longtask' && !observer.disconnected).at(-1);
const preGenerationFrameObserver = observers.filter(observer => observer.options?.type === 'long-animation-frame' && !observer.disconnected).at(-1);
preGenerationLongTaskObserver.callback({
  getEntries: () => [{ startTime: clock - 20, duration: 10, name: 'self', attribution: [] }],
});
preGenerationFrameObserver.callback({
  getEntries: () => [{
    startTime: clock - 20, duration: 10, blockingDuration: 0, renderStart: clock - 10,
    styleAndLayoutStart: clock - 10, scripts: [],
  }],
});
clock += 10;
eventSource.emit('generation-started', 'normal', {}, false);
preGenerationSampler.measure('test.generation-phase', () => { clock += 3; });
clock += 5;
preGenerationLongTaskObserver.callback({
  getEntries: () => [{ startTime: clock - 10, duration: 10, name: 'self', attribution: [] }],
});
preGenerationFrameObserver.callback({
  getEntries: () => [{
    startTime: clock - 10, duration: 10, blockingDuration: 0, renderStart: clock - 5,
    styleAndLayoutStart: clock - 5, scripts: [],
  }],
});
clock += 10;
eventSource.emit('generation-ended');
preGenerationSampler.measure('test.generation-phase', () => { clock += 4; });
const preGenerationReport = preGenerationSampler.stop();
const phase = preGenerationReport.attribution.tleSynchronousWork.find(row => row.label === 'test.generation-phase');
assert.equal(phase.totalDurationMs, 9);
assert.equal(phase.duringGenerationMs, 3);
assert.equal(phase.outsideGenerationMs, 6);
assert.equal(phase.unknownGenerationMs, 0);
assert.equal(preGenerationReport.reportVersion, 6);
assert.equal(preGenerationReport.generation.preGenerationEventsReclassifiedAsOutside, true);
assert.equal(preGenerationReport.generation.longTasksOutsideGeneration, 1);
assert.equal(preGenerationReport.generation.longTaskDurationOutsideGenerationMs, 10);
assert.equal(preGenerationReport.generation.longTasksGenerationUnknown, 0);
assert.equal(preGenerationReport.longTasks[0].duringGeneration, false);
assert.equal(preGenerationReport.generation.longAnimationFramesOutsideGeneration, 1);
assert.equal(preGenerationReport.generation.longAnimationFrameDurationOutsideGenerationMs, 10);
assert.equal(preGenerationReport.generation.longAnimationFramesGenerationUnknown, 0);
assert.equal(preGenerationReport.longAnimationFrames[0].duringGeneration, false);
assert.equal(preGenerationReport.generation.longTasksDuringGeneration, 1);
assert.equal(preGenerationReport.generation.longAnimationFramesDuringGeneration, 1);
assert.equal(preGenerationReport.longTasks[1].duringGeneration, true);
assert.equal(preGenerationReport.longAnimationFrames[1].duringGeneration, true);

const silentSampler = createTLEPerformanceSampler(fakeWindow);
const silentStart = silentSampler.start();
assert.equal(silentStart.generationEventSubscriptionAvailable, true);
assert.equal(silentStart.generationEventsObserved, false);
const silentLongTaskObserver = observers.filter(observer => observer.options?.type === 'longtask' && !observer.disconnected).at(-1);
silentLongTaskObserver.callback({ getEntries: () => [{ startTime: 1, duration: 50, name: 'self', attribution: [] }] });
silentSampler.measure('test.unknown-phase', () => { clock += 5; });
const silentReport = silentSampler.stop();
assert.equal(silentReport.attribution.tleSynchronousWork[0].unknownGenerationMs, 5);
assert.equal(silentReport.attribution.tleSynchronousWork[0].outsideGenerationMs, 0);
assert.equal(silentReport.generation.eventSubscriptionAvailable, true);
assert.equal(silentReport.generation.eventsObserved, false);
assert.equal(silentReport.generation.streamingEvidence.status, 'no-generation-observed');
assert.equal(silentReport.generation.longTasksGenerationUnknown, 1);

// A late expensive source must survive detail overflow, with private Blob identity.
const profiler = createTLEPerformanceSampler(fakeWindow);
profiler.registerVerifiedModuleSource('blob:https://example.test/PRIVATE_MODULE_C', 'session.floor', '1.0.7');
profiler.start();
const frameObserver = observers.filter(o => o.options?.type === 'long-animation-frame' && !o.disconnected).at(-1);
const taskObserver = observers.filter(o => o.options?.type === 'longtask' && !o.disconnected).at(-1);
const frame = (duration, scripts) => ({ startTime: clock, duration, scripts, blockingDuration: duration - 50 });
const script = (sourceURL, duration, sourceCharPosition) => ({ sourceURL, duration, sourceCharPosition, sourceFunctionName: 'work', invokerType: 'user-callback', invoker: 'TimerHandler:setTimeout', forcedStyleAndLayoutDuration: 2 });
frameObserver.callback({ getEntries: () => [
  ...Array.from({length: 210}, () => frame(60, [script('https://example.test/app.js?secret=foo', 10, 1)])),
  frame(900, [script('blob:https://example.test/PRIVATE_BLOB_A', 400, 24), script('blob:https://example.test/PRIVATE_BLOB_B', 300, 24)]),
  frame(80, []),
  frame(90, [script('blob:https://example.test/PRIVATE_MODULE_C', 25, 30)]),
] });
taskObserver.callback({ getEntries: () => [...Array.from({length: 210}, () => ({startTime: clock, duration: 60, name: 'self'})), {startTime: clock, duration: 800, name: 'self'}] });
profiler.measure('test.sync-profile', () => { clock += 5; });
const profile = profiler.stop();
assert.equal(profile.attribution.framesProcessed, 213);
assert.equal(profile.attribution.framesWithScriptEvidence, 212);
assert.equal(profile.attribution.framesWithoutScriptEvidence, 1);
assert.equal(profile.attribution.scriptEntries, 213);
assert.equal(profile.attribution.scriptDurationMs, 2825);
assert.equal(profile.attribution.worstLongFrames[0].durationMs, 900);
assert.equal(profile.attribution.worstLongTasks[0].durationMs, 800);
assert.equal(profile.attribution.longTaskContexts[0].calls, 211);
assert.equal(profile.attribution.sources.filter(x => x.source === '[blob-script]').length, 2);
assert.equal(profile.attribution.functions.filter(x => x.sourceCharPosition === 24).length, 2);
assert.equal(profile.attribution.tleSynchronousWork[0].totalDurationMs, 5);
assert.equal(profile.longAnimationFrames.length, 200);
assert.ok(!JSON.stringify(profile).includes('PRIVATE_BLOB'));
assert.ok(!JSON.stringify(profile).includes('PRIVATE_MODULE_C'));
assert.equal(profile.attribution.sources.find(x => x.moduleId === 'session.floor').evidence, 'verified-loader-registration');
assert.equal(profile.attribution.sources.find(x => x.moduleId === 'session.floor').totalDurationMs, 25);
assert.ok(!JSON.stringify(profile).includes('secret=foo'));
assert.equal(fallbackReport.attribution.status, 'loaf-unavailable');
const cappedProfiler = createTLEPerformanceSampler(fakeWindow);
cappedProfiler.start();
const cappedFrameObserver = observers.filter(o => o.options?.type === 'long-animation-frame' && !o.disconnected).at(-1);
cappedFrameObserver.callback({getEntries: () => [frame(1000, Array.from({length: 650}, (_, i) => script('blob:https://example.test/PRIVATE_' + i, 2, i)))]});
const cappedProfile = cappedProfiler.stop();
assert.equal(cappedProfile.attribution.scriptEntries, 650);
assert.equal(cappedProfile.attribution.scriptDurationMs, 1300);
assert.equal(cappedProfile.attribution.sourceIdentityOverflowEntries, 394);
assert.equal(cappedProfile.attribution.sources.reduce((sum, row) => sum + row.totalDurationMs, 0), 1300);
assert.equal(cappedProfile.attribution.functions.reduce((sum, row) => sum + row.totalDurationMs, 0), 1300);
assert.ok(cappedProfile.attribution.functions.some(row => row.evidence === 'rank-limit'));
console.log('TLE performance sampler tests passed.');
