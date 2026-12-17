import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoaderStartupTiming } from '../../../loader/stable-v2/startup-timing.js';
test('startup timing does not delay synchronous calls and preserves asynchronous results/errors', async () => {
  let now=1000;
  const d={startedAt:new Date(now).toISOString()};
  const trace=createLoaderStartupTiming(d,()=>now,()=>now);
  assert.equal(trace.measure('loader.host.script-capability',()=>{now+=2;return 42;}),42);
  assert.equal(await trace.measure('loader.restore.lkg-read-verify',async()=>{now+=3;return 'ok';}),'ok');
  await assert.rejects(trace.measure('loader.bundle.unpack-verify',async()=>{throw Error('bad signature');}),/bad signature/);
  trace.stop();
  trace.measure('loader.refresh-automatic',()=>{now+=1;});
  assert.equal(d.startupStages.length,3);
  assert.deepEqual(d.startupStages.map(x=>[x.durationMs,x.status]),[[2,'success'],[3,'success'],[0,'failed']]);
});
