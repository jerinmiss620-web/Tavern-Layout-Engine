import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { approvalFrom, approvalsUrl, baseline, pinnedSources, readCatalog } from '../../../runtime/core/optional-catalog.js';
import { createOptionalScriptManager } from '../../../runtime/core/optional-script-manager.js';
import { optionalDetails } from '../../../runtime/core/optional-presentation.js';

const key = 'freesia-override';
const read = path => readFileSync(new URL('../../../optional-modules/' + path, import.meta.url), 'utf8');
const current = read('manifest.json');
const hash = text => createHash('sha256').update(text).digest('hex');
const official = { id: 1465265841, full_name: 'jerinmiss620-web/Tavern-Layout-Engine' };
const commit = 'b'.repeat(40);
function approval(text, changes = {}) {
  return { total_count: 1, workflow_runs: [{
    repository: official, head_repository: official, path: '.github/workflows/tle-optional-catalog.yml',
    event: 'push', status: 'completed', conclusion: 'success', head_branch: 'main',
    head_sha: commit, head_commit: { id: commit, message: 'optional-v1 ' + hash(text) },
    run_number: 7, ...changes,
  }] };
}
function fixture() {
  const manifest = JSON.parse(current);
  const item = manifest.packages.find(pkg => pkg.key === key);
  const file = JSON.parse(read(key + '/' + item.filename));
  const version = item.version.split('.').map(Number);
  version[version.length - 1]++;
  item.version = version.join('.');
  item.filename = key + '-v' + item.version + '.json';
  item.description = '独立发布测试';
  item.sources = pinnedSources('c'.repeat(40), key + '/' + item.filename);
  file.name = 'Freesia 覆盖侠 v' + item.version;
  const payload = JSON.stringify(file);
  item.sha256 = hash(payload);
  item.size_bytes = Buffer.byteLength(payload);
  return { manifest, item, payload, text: JSON.stringify(manifest) };
}
function harness(data) {
  let trees = [];
  const requests = [];
  const hostWindow = {
    getScriptTrees: () => trees,
    updateScriptTreesWith(fn) { trees = fn(trees); },
    setTimeout, clearTimeout, AbortController, TextEncoder, crypto: globalThis.crypto,
    async fetch(url, options) {
      requests.push(url);
      assert.equal(options.redirect, 'error');
      assert.equal(options.credentials, 'omit');
      const body = url === approvalsUrl ? JSON.stringify(data.approval || approval(data.text)) :
        url.endsWith('/manifest.json') ? data.text : data.payload;
      return { ok: true, text: async () => body };
    },
  };
  const manager = createOptionalScriptManager({ hostWindow });
  return { hostWindow, manager, requests, trees: () => trees };
}

test('only successful official main push evidence binds a commit and catalog digest', () => {
  assert.equal(approvalFrom({ total_count: 0, workflow_runs: [] }), baseline);
  for (const invalid of [{ head_repository: { ...official, id: 1 } }, { repository: {} },
    { path: 'other.yml' }, { head_branch: 'test' }, { event: 'pull_request' },
    { status: 'queued' }, { conclusion: 'failure' }, { head_sha: 'a'.repeat(40) },
    { head_commit: { id: commit, message: 'plain commit' } }, { run_number: -1 }]) {
    assert.throws(() => approvalFrom(approval(current, invalid)));
  }
});

test('one verified release drives help, cards and install without prefetching code or overwriting a script', async () => {
  const data = fixture();
  const { manager, requests, trees } = harness(data);
  await manager.refresh();
  assert.deepEqual(requests, []);
  await Promise.all([manager.checkCatalog(), manager.checkCatalog(true)]);
  await manager.checkCatalog();
  const status = manager.getStatus();
  assert.equal(status.catalogError, '');
  assert.equal(status.catalogCommit, commit);
  assert.deepEqual(requests, [approvalsUrl, pinnedSources(commit, 'manifest.json')[0].url]);
  assert.equal(status.packages[key].version, data.item.version);
  assert.equal(optionalDetails(key, status.packages[key]).summary, data.item.description);
  assert.deepEqual(trees(), []);
  assert.equal((await manager.perform(key, 'install')).ok, true);
  assert.equal(requests[2], data.item.sources[0].url);
  assert.equal(trees()[0].name, JSON.parse(data.payload).name);
  assert.equal((await manager.perform(key, 'install')).ok, false);
  assert.equal(requests.length, 3);
  assert.equal(trees().length, 1);
});

test('unverified metadata or substituted script bytes cannot replace the last accepted release', async () => {
  const data = fixture();
  const { manager, requests, trees } = harness(data);
  data.approval = approval(current);
  await manager.checkCatalog();
  assert.ok(manager.getStatus().catalogError);
  assert.equal(manager.getStatus().catalogCommit, baseline.commit);
  assert.ok(requests.slice(1).every(url => url.endsWith('/manifest.json')));
  data.approval = approval(data.text);
  await manager.checkCatalog(true);
  assert.equal(manager.getStatus().catalogCommit, commit);
  data.approval = approval(current, { run_number: 2 });
  await manager.checkCatalog(true);
  assert.ok(manager.getStatus().catalogError);
  assert.equal(manager.getStatus().packages[key].version, data.item.version);
  data.payload = '!' + data.payload.slice(1);
  assert.equal((await manager.perform(key, 'install')).ok, false);
  assert.deepEqual(trees(), []);
});

test('rejects mixed commits, extra IDs, changed pins, oversized files and downgrades as a unit', () => {
  const old = JSON.parse(current);
  const defs = readCatalog(old);
  for (const mutate of [
    (item, manifest) => manifest.packages.push(item),
    item => item.script_id = 'another', item => item.version = '0.0',
    item => item.size_bytes = 800000, item => item.sha256 = '0'.repeat(64),
    item => item.sources[0].url = item.sources[1].url,
    item => item.sources[0].url = item.sources[0].url.replace(/[a-f0-9]{40}/, 'd'.repeat(40)),
    item => item.sources[0].url += '?mirror', item => item.sources[0].url = 'https://example.org',
  ]) {
    const copy = structuredClone(old);
    mutate(copy.packages[0], copy);
    assert.throws(() => readCatalog(copy, defs));
  }
  assert.throws(() => readCatalog(old, readCatalog(fixture().manifest)));
});

test('offline or destroyed manager keeps the known snapshot and cancels pending discovery', async () => {
  const { manager, hostWindow, trees } = harness(fixture());
  hostWindow.fetch = async () => { throw new Error('offline'); };
  await manager.checkCatalog();
  assert.ok(manager.getStatus().catalogError);
  assert.equal(manager.getStatus().catalogCommit, baseline.commit);
  let signal;
  hostWindow.fetch = (_, options) => new Promise((resolve, reject) => {
    signal = options.signal;
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  });
  const pending = manager.checkCatalog(true);
  assert.equal((await manager.perform(key, 'install')).ok, false);
  manager.destroy();
  await pending;
  assert.equal(signal.aborted, true);
  assert.equal(manager.getStatus().checking, false);
  assert.deepEqual(trees(), []);
});
