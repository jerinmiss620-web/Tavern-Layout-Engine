import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateManifest } from '../runtime/core/package-updater.js';
import { selectStablePackageFeed, verifyPackageSourceBytes } from './stable-v2-package-parity.mjs';
import { COMPAT_BRANCH, compareVersions, validateRuntimePackageManifest } from './sync-test-feed-compat.mjs';
import { byId } from './runtime-scopes.mjs';

const feedPath = 'runtime/packages/latest.json';
const testPath = 'channels/test-runtime-packages.json';
const read = name => JSON.parse(readFileSync(name, 'utf8'));
const git = (...args) => execFileSync('git', args, { maxBuffer: 12 * 1024 * 1024 });
const contract = ({ version, source_commit, source_path, source_url, sha256, size_bytes, ...fixed }) => fixed;

// Stage one immutable Test pin for the existing signed Loader 2 pipeline.
// No feed push, signature, install, Core build or network read happens here.
export function stageOne({ stable, test, runtime, history, packageId, readSource }) {
  assert.ok(Object.hasOwn(byId, packageId), 'Expected a feature package');
  assert.equal(stable.channel, 'stable');
  validateManifest(stable);
  validateRuntimePackageManifest(test);
  assert.equal(runtime.version, stable.version, 'Cannot combine with a Core release');
  assert.equal(runtime.packages.find(p => p.id === 'core')?.version, stable.version);
  assert.equal(history.version, stable.version, 'Divergent signing history');
  assert.ok(Number.isSafeInteger(stable.revision) && stable.revision >= 0);
  assert.ok(Number.isSafeInteger(history.revision) && history.revision >= stable.revision);
  const old = stable.packages.find(p => p.id === packageId);
  const pin = test.packages.find(p => p.id === packageId);
  assert.ok(old && pin, 'Both channels must contain the feature');
  assert.deepEqual(contract(pin), contract(old), 'Package contract changed');
  assert.equal(pin.source_path, 'runtime/packages/' + pin.id + '/v' + pin.version + '/' + pin.id + '.js');
  const order = compareVersions(pin.version, old.version);
  assert.ok(order >= 0, 'Package downgrade');
  if (!order) assert.deepEqual(pin, old, 'Same version with different pin');
  const revision = order ? history.revision + 1 : stable.revision;
  assert.ok(Number.isSafeInteger(revision));
  const candidate = { ...stable, revision,
    packages: stable.packages.map(p => p.id === packageId ? pin : p) };
  // The signing tool must select exactly this set, even on a shared Test Core.
  const selected = selectStablePackageFeed(runtime, candidate, test);
  assert.deepEqual(selected.packages, candidate.packages, 'Unrelated Test pins would enter the signed bundle');
  verifyPackageSourceBytes(candidate, readSource);
  return candidate;
}

function run(args) {
  const [packageId, flag] = args;
  assert.ok(args.length === 1 || (args.length === 2 && flag === '--stage'),
    'Usage: node scripts/stage-runtime-package-stable.mjs <package-id> [--stage]');
  const stable = read(feedPath);
  const plan = read('release-plan.json');
  assert.equal(plan.core, stable.version);
  assert.equal(plan.bootstrap, '1.0.6');
  assert.equal(read('channels/stable.json').latest_version, plan.core);
  assert.equal(read('loader/latest.json').latest_version, plan.loader);
  const test = read(testPath);
  const pin = test.packages.find(p => p.id === packageId);
  const published = JSON.parse(git('show', 'refs/remotes/origin/' + COMPAT_BRANCH + ':' + testPath));
  validateRuntimePackageManifest(published);
  assert.deepEqual(pin, published.packages.find(p => p.id === packageId), 'Refresh the Test pin first');
  const candidate = stageOne({ stable, test, runtime: read('runtime/packages.json'),
    history: read('loader/stable-v2/free-history.json'), packageId,
    readSource(path) {
      const bytes = readFileSync(path);
      if (path === pin.source_path) assert.ok(bytes.equals(git('show', pin.source_commit + ':' + path)),
        'Working artifact differs from the immutable Test commit');
      return bytes;
    } });
  const changed = candidate.revision !== stable.revision;
  if (flag && changed) {
    assert.deepEqual(stable, JSON.parse(git('show', 'refs/remotes/origin/main:' + feedPath)),
      'Stable baseline changed. Refresh origin/main before staging.');
    assert.deepEqual(read(feedPath), stable);
    writeFileSync(feedPath, JSON.stringify(candidate, null, 2) + '\n');
  }
  console.log(JSON.stringify({ packageId, version: pin.version, source: pin.source_commit,
    core: stable.version, revision: candidate.revision, changed, staged: Boolean(flag && changed) }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run(process.argv.slice(2));
