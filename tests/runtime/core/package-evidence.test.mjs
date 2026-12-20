import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPackageEvidence, bundleEvidence } from '../../../runtime/core/package-evidence.js';
import { createPackageUpdater } from '../../../runtime/core/package-updater.js';
import { readFileSync } from 'node:fs';
const manifest = JSON.parse(readFileSync(new URL('../../../runtime/packages/latest.json', import.meta.url)));
const [pin] = manifest.packages;
const modules = [{ id: pin.id, version: pin.version, status: 'active' }];

test('bundle evidence joins only registered versions and excludes source, URLs and unrelated modules', () => {
  const report = bundleEvidence(manifest, modules);
  assert.equal(report.revision, manifest.revision);
  assert.equal(report.packages[0].verifiedSha256, pin.sha256);
  assert.equal(report.packages[0].status, 'active');
  assert.equal(report.packages[1].status, 'not-registered');
  assert.equal(bundleEvidence(manifest, [{ ...modules[0], version: 'unknown' }]).packages[0].status, 'not-registered');
  assert.ok(!JSON.stringify(report).includes(pin.source_url));
});

test('snapshot copies bounded, sanitized identities and clears them on teardown', () => {
  const trace = createPackageEvidence('test');
  trace.manifest(manifest, 'https://example.invalid/private');
  trace.applied({ ...pin, source: 'private', source_commit: 'private' }, 'cache');
  trace.attempt(pin, 'activation', 'raw');
  const data = trace.snapshot(modules);
  assert.equal(data.packages[0].sourceCommit, null);
  assert.ok(!JSON.stringify(data).includes('private'));
  data.packages[0].status = 'failed';
  assert.equal(trace.snapshot(modules).packages[0].status, 'active');
  assert.deepEqual(trace.snapshot([]).packages, []);
  for (let i = 0; i < 100; i++) trace.attempt({ ...pin, id: 'item' + i }, 'download', 'raw');
  assert.equal(trace.snapshot([]).attempts.length, 64);
  trace.clear();
  assert.deepEqual(trace.snapshot(modules).packages, []);
  assert.deepEqual(trace.snapshot(modules).attempts, []);
});

test('unreachable manifest reports no active candidate and no raw exception or request URL', async () => {
  const updater = createPackageUpdater({ channel: 'test', cache: { close() {} },
    fetcher: async () => { throw new Error('private'); } });
  await assert.rejects(updater.updateFromRemote({}));
  const report = updater.getPackageEvidence([]);
  assert.equal(report.route, 'unavailable');
  assert.ok(!JSON.stringify(report).includes('private'));
  updater.destroy();
});
