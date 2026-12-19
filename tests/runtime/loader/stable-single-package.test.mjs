import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { stageOne } from '../../../scripts/stage-runtime-package-stable.mjs';

const read = path => JSON.parse(readFileSync(new URL('../../../' + path, import.meta.url)));
function fixture() {
  const stable = read('runtime/packages/latest.json');
  const runtime = read('runtime/packages.json');
  const packageId = 'world-info.layout';
  // Build the fixture from Stable even when the working Test catalog is ahead.
  runtime.version = stable.version;
  runtime.packages = [{ id: 'core', version: stable.version }, ...stable.packages.map(p => ({ ...p, globalName: p.global_name }))];
  const test = { ...structuredClone(stable), channel: 'test' };
  const history = { version: stable.version, revision: stable.revision + 2 };
  const sources = new Map();
  function advance(id) {
    const item = test.packages.find(p => p.id === id);
    const bytes = Buffer.from('// test only ' + id);
    const version = item.version.split('.').map(Number);
    version[2]++;
    item.version = version.join('.');
    item.source_path = 'runtime/packages/' + id + '/v' + item.version + '/' + id + '.js';
    item.source_url = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + item.source_commit + '/' + item.source_path;
    item.sha256 = createHash('sha256').update(bytes).digest('hex');
    item.size_bytes = bytes.length;
    runtime.packages.find(p => p.id === id).version = item.version;
    sources.set(item.source_path, bytes);
    return item;
  }
  return { stable, runtime, packageId, test, history, advance, readSource: path =>
    sources.get(path) || readFileSync(new URL('../../../' + path, import.meta.url)) };
}

test('Stable stages the exact single Test pin, preserves Core and other pins, and skips an unchanged feed', () => {
  const f = fixture();
  assert.deepEqual(stageOne(f), f.stable);
  const before = structuredClone(f.stable);
  const pin = f.advance(f.packageId);
  const result = stageOne(f);
  assert.deepEqual(f.stable, before);
  assert.deepEqual(result, { ...before, revision: f.history.revision + 1,
    packages: before.packages.map(p => p.id === f.packageId ? pin : p) });
  f.test.version = '0.3.1';
  assert.deepEqual(stageOne(f), result);
});

test('Stable staging rejects tampering, contract changes, mixed releases and downgrade', () => {
  const f = fixture();
  const pin = f.test.packages.find(p => p.id === f.packageId);
  assert.throws(() => stageOne({ ...f, packageId: 'core' }));
  pin.sha256 = 'a'.repeat(64);
  assert.throws(() => stageOne(f), /different pin/);
  pin.version = '0.0.1';
  pin.source_path = 'runtime/packages/' + pin.id + '/v0.0.1/' + pin.id + '.js';
  pin.source_url = pin.source_url.slice(0, pin.source_url.indexOf('runtime/packages/')) + pin.source_path;
  assert.throws(() => stageOne(f), /downgrade/);
  const g = fixture();
  const changed = g.advance(g.packageId);
  changed.enabled_by_default = !changed.enabled_by_default;
  assert.throws(() => stageOne(g), /contract/);
  changed.enabled_by_default = !changed.enabled_by_default;
  changed.sha256 = 'b'.repeat(64);
  assert.throws(() => stageOne(g), /SHA-256/);
  const mixed = fixture();
  mixed.advance(mixed.packageId);
  mixed.advance('organizer');
  assert.throws(() => stageOne(mixed), /Unrelated Test pins/);
});
