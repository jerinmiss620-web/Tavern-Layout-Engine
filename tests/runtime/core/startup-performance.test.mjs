import assert from 'node:assert/strict';
import test from 'node:test';
import { createStartupPerformanceTrace } from '../../../runtime/core/startup-performance.js';

test('startup trace uses Loader diagnostics.startedAt and separates Core ready from Loader completion', async () => {
  let clock = 100;
  let resolveLoader;
  const loaderReady = new Promise(resolve => { resolveLoader = resolve; });
  const hostWindow = {
    performance: { now: () => clock },
    __TLE_REMOTE_LOADER_TEST_V1__: {
      version: '0.3.12',
      ready: loaderReady,
      diagnostics: { startedAt: new Date(Date.now() - 50).toISOString() },
    },
  };
  const trace = createStartupPerformanceTrace(hostWindow, '0.3.455');
  assert.equal(trace.measure('core.test.sync', () => { clock += 4; return true; }), true);
  await trace.measure('runtime.package.init', async () => {
    clock += 7;
    return true;
  }, { packageId: 'organizer', version: '1.0.37' });
  trace.finishCoreReady();
  const beforeLoader = trace.snapshot();
  assert.equal(beforeLoader.startSource, 'loader.diagnostics.startedAt');
  assert.equal(beforeLoader.loader.channel, 'test');
  assert.ok(beforeLoader.totalToCoreReadyMs >= 61);
  assert.equal(beforeLoader.loaderStartupTotalMs, null);
  assert.equal(beforeLoader.packages[0].packageId, 'organizer');
  assert.equal(beforeLoader.packages[0].initMs, 7);
  resolveLoader(true);
  await Promise.resolve();
  await Promise.resolve();
  const afterLoader = trace.snapshot();
  assert.equal(afterLoader.loaderCompletionStatus, 'success');
  assert.ok(afterLoader.postCoreReadyLoaderMs >= 0);
  assert.ok(afterLoader.stages.some(stage => stage.name === 'loader.startup-complete'));
});

test('startup trace bounds stage count and emits only allowlisted package metadata', () => {
  let clock = 1;
  const trace = createStartupPerformanceTrace({ performance: { now: () => clock } }, '0.3.455');
  for (let i = 0; i < 300; i++) {
    trace.measure('runtime.package.init', () => { clock += 1; }, {
      packageId: 'organizer',
      version: '1.0.37',
      secret: 'must-not-appear',
      chatText: 'must-not-appear',
    });
  }
  const report = trace.snapshot();
  assert.ok(report.stages.length <= 256);
  const serialized = JSON.stringify(report);
  assert.ok(!serialized.includes('must-not-appear'));
  assert.ok(!serialized.includes('chatText'));
});

test('Stable Loader startup subphases are bounded and can complete after Core entry', () => {
  const diagnostics = { startedAt: new Date().toISOString(), startupStages: [] };
  const trace = createStartupPerformanceTrace({performance:{now:()=>100},
    __TLE_REMOTE_LOADER_STABLE_V1__:{version:'2.0.9',diagnostics}}, '0.3.494');
  diagnostics.startupStages.push({name:'loader.bundle.inject',startOffsetMs:1,durationMs:20,status:'success',payload:'never-export'},
    {name:'private-data',startOffsetMs:0,durationMs:1,status:'success'});
  const report = trace.snapshot();
  assert.ok(report.stages.some(x=>x.name==='loader.bundle.inject'&&x.durationMs===20));
  assert.ok(!JSON.stringify(report).includes('never-export'));
  assert.ok(!report.stages.some(x=>x.name==='private-data'));
});
