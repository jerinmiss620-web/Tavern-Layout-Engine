import assert from 'node:assert/strict';
import { createTLEPerformanceSampler } from '../development/core/performance-sampler.js';

let clock = 10;
let observerInstance = null;
const resources = [
  { name: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/0123456789abcdef0123456789abcdef01234567/modules/src/session-floor.js?token=secret', startTime: 12, duration: 18.4, transferSize: 1200, decodedBodySize: 2400 },
  { name: 'https://example.test/image.png', startTime: 13, duration: 4, transferSize: 300, decodedBodySize: 600 },
];
const fakeWindow = {
  location: { href: 'https://example.test/' },
  performance: {
    now: () => clock,
    memory: { usedJSHeapSize: 100, totalJSHeapSize: 200, jsHeapSizeLimit: 1000 },
    getEntriesByType: type => type === 'resource' ? resources : [],
  },
  PerformanceObserver: class {
    constructor(callback) { this.callback = callback; observerInstance = this; }
    observe(options) { this.options = options; }
    disconnect() { this.disconnected = true; }
  },
};
const sampler = createTLEPerformanceSampler(fakeWindow);
let calls = 0;
const observerCallback = sampler.wrapObserver('test.observer', records => { calls += records.length; });
observerCallback([{ addedNodes: [1], removedNodes: [] }]);
assert.equal(calls, 1);
assert.deepEqual(sampler.snapshot(), { active: false });

const started = sampler.start();
assert.equal(started.active, true);
assert.equal(started.longTaskApiAvailable, true);
assert.deepEqual(observerInstance.options, { type: 'longtask', buffered: false });
clock += 5;
observerCallback([
  { addedNodes: [1, 2], removedNodes: [1] },
  { addedNodes: [], removedNodes: [] },
]);
sampler.measure('test.sync', () => { clock += 7; return 'ok'; });
await sampler.measure('test.async', async () => { clock += 3; return 'done'; });
observerInstance.callback({ getEntries: () => [{ duration: 52.5 }, { duration: 74 }] });
fakeWindow.performance.memory.usedJSHeapSize = 160;
resources.push({
  name: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/0123456789abcdef0123456789abcdef01234567/releases/v0.3.352/TLE.js',
  startTime: 20, duration: 31, transferSize: 4000, decodedBodySize: 8000,
});
clock += 10;

const report = sampler.stop();
assert.equal(report.reportType, 'Tavern Layout Engine Performance Sample');
assert.equal(report.runtime.longTaskCount, 2);
assert.equal(report.runtime.longTaskDurationMs, 126.5);
assert.equal(report.runtime.longTaskMaxDurationMs, 74);
assert.equal(report.runtime.memoryDeltaBytes, 60);
assert.equal(report.observers[0].label, 'test.observer');
assert.equal(report.observers[0].calls, 1);
assert.equal(report.observers[0].records, 2);
assert.equal(report.observers[0].addedNodes, 2);
assert.equal(report.observers[0].removedNodes, 1);
assert.equal(report.operations.length, 2);
assert.equal(report.resources.length, 2);
assert.ok(report.resources.every(item => !item.path.includes('?')));
assert.ok(report.resources.every(item => !item.path.includes('image.png')));
assert.equal(observerInstance.disconnected, true);
assert.equal(sampler.stop(), null);
assert.equal(sampler.isActive(), false);
assert.equal(sampler.destroy(), null);
console.log('TLE performance sampler tests passed.');
