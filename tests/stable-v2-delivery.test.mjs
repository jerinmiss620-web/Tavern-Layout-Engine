// Exercise the public probe without network or real timers. Use repository bytes
// so both the legacy main branch and signed releases exercise the same gate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mock } from 'node:test';
import timers from 'node:timers/promises';
import { syncBuiltinESMExports } from 'node:module';

const manifest = readFileSync('loader/latest.json');
const loader = readFileSync(JSON.parse(manifest).release.source_path);
const header = JSON.parse(JSON.parse(readFileSync('distribution/stable/latest.json')).payload);
const bundle = readFileSync('distribution/stable/' + header.sha256 + '.json');
const headers = { 'access-control-allow-origin': '*' };
const seen = [];
let broken = false;
const summary = process.env.GITHUB_STEP_SUMMARY;
delete process.env.GITHUB_STEP_SUMMARY;
try {
  mock.method(timers, 'setTimeout', async () => {});
  syncBuiltinESMExports();
  mock.method(console, 'log', entry => seen.push(JSON.parse(entry)));
  mock.method(globalThis, 'fetch', async url => {
    if (url.includes('raw.githubusercontent.com') && !url.includes('/distribution/stable/')) throw Error('Raw offline');
    if (url.includes('loader/latest.json')) {
      if (broken && url.includes('?_tle=')) return new Response('stale', { headers });
      return new Response(manifest, { headers });
    }
    if (url.endsWith('.js')) {
      if (!seen.some(row => row.section === 'loader-artifact')) return new Response('pending', { status: 403 });
      return new Response(loader, { headers: broken ? {} : headers });
    }
    if (broken && /@[a-f0-9]{40}\//.test(url)) return new Response('corrupt', { headers });
    return new Response(bundle, { headers });
  });
  await import('../scripts/check-stable-v2-delivery.mjs?temporary');
  assert.ok(seen.some(row => row.section === 'loader-artifact' && row.attempt === 2 && row.pass));
  broken = true;
  seen.length = 0;
  await assert.rejects(import('../scripts/check-stable-v2-delivery.mjs?permanent'),
    /bootstrap-request\/raw-or-jsdelivr.*loader-artifact\/jsdelivr.*stable-bundle\/fastly/);
  assert.ok(seen.some(row => row.section === 'stable-bundle' && row.pass));
  assert.equal(Math.max(...seen.map(row => row.attempt)), 4);
} finally {
  mock.restoreAll();
  syncBuiltinESMExports();
  if (summary !== undefined) process.env.GITHUB_STEP_SUMMARY = summary;
}
console.log('PASS CDN propagation retry, timestamped manifest, CORS and pinned bundle guards');
