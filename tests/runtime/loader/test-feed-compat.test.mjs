import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  chooseRuntimePackageManifest,
  validateRuntimePackageManifest,
  syncTestFeedCompat,
} from '../../../scripts/sync-test-feed-compat.mjs';

const RAW = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
const runtimeCatalog = JSON.parse(readFileSync(
  new URL('../../../runtime/packages.json', import.meta.url), 'utf8',
));
const navigationPackage = runtimeCatalog.packages.find(item => item.id === 'navigation');
assert.ok(navigationPackage, 'The current Runtime catalog must declare Navigation');

function runtimeManifest(version, shaChar = 'a', commitChar = 'a') {
  const sourcePath = 'runtime/packages/navigation/v' + navigationPackage.version + '/navigation.js';
  const sourceCommit = commitChar.repeat(40);
  return {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    api_version: 3,
    version,
    channel: 'test',
    packages: [{
      id: 'navigation',
      name: '侧边导航',
      version: navigationPackage.version,
      api_version: navigationPackage.api_version,
      settings_schema_version: navigationPackage.settings_schema_version,
      enabled_by_default: navigationPackage.enabled_by_default,
      permissions: navigationPackage.permissions,
      global_name: navigationPackage.globalName,
      source_path: sourcePath,
      source_commit: sourceCommit,
      source_url: RAW + sourceCommit + '/' + sourcePath,
      sha256: shaChar.repeat(64),
      size_bytes: 123,
      order: navigationPackage.order,
    }],
  };
}

function coreManifest(version, shaChar = 'a', commitChar = 'a') {
  const sourceCommit = commitChar.repeat(40);
  const sourcePath = 'test-releases/v' + version + '/TLE.js';
  return {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'test',
    latest_version: version,
    minimum_loader_version: '0.3.9',
    release: {
      version,
      source_path: sourcePath,
      source_commit: sourceCommit,
      source_url: RAW + sourceCommit + '/' + sourcePath,
      sha256: shaChar.repeat(64),
      size_bytes: 123,
    },
    recommended_loader_version: '0.3.9',
    loader_release: { version: '0.3.9', source_path: 'loader/TLE-Remote-Loader-Test-0.3.9.js', source_commit: 'a'.repeat(40), source_url: RAW + 'a'.repeat(40) + '/loader/TLE-Remote-Loader-Test-0.3.9.js', sha256: 'b'.repeat(64), size_bytes: 123 },
  };
}

function git(cwd, ...args) {
  return execFileSync('git', args, {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

test('Test Runtime package manifest validates channel, Core API, immutable source URLs and package hashes', () => {
  const valid = runtimeManifest('0.3.380');
  assert.equal(validateRuntimePackageManifest(valid), valid);
  assert.throws(() => validateRuntimePackageManifest({
    ...valid, channel: 'stable',
  }), /channel/);
  assert.throws(() => validateRuntimePackageManifest({
    ...valid,
    packages: [{ ...valid.packages[0], source_url: 'https://example.invalid/package.js' }],
  }), /immutable source URL/);
  assert.throws(() => validateRuntimePackageManifest({
    ...valid,
    packages: [{ ...valid.packages[0], sha256: 'bad' }],
  }), /SHA-256/);
});

test('Test Runtime package feed arbitration keeps the newest version and rejects same-version byte conflicts', () => {
  const older = runtimeManifest('0.3.379', 'a', 'a');
  const newer = runtimeManifest('0.3.380', 'b', 'b');
  assert.equal(chooseRuntimePackageManifest(older, newer), newer);
  assert.equal(chooseRuntimePackageManifest(newer, older), newer);

  const sameVersionRepin = runtimeManifest('0.3.379', 'a', 'c');
  assert.equal(chooseRuntimePackageManifest(older, sameVersionRepin), sameVersionRepin,
    'same-version identical package bytes may be re-pinned to another immutable commit');
  assert.throws(() => chooseRuntimePackageManifest(
    older,
    runtimeManifest('0.3.379', 'b', 'b'),
  ), /different package bytes or metadata/);
  assert.equal(chooseRuntimePackageManifest(null, newer), newer);
  assert.equal(chooseRuntimePackageManifest(null, null), null);
});

function integrationScenario(compatVersion, mainVersion, expectedVersion) {
  const temp = mkdtempSync(join(tmpdir(), 'tle-runtime-feed-merge-'));
  try {
    git(temp, 'init', '-b', 'main');
    git(temp, 'config', 'user.name', 'TLE test');
    git(temp, 'config', 'user.email', 'tle-test@example.invalid');
    mkdirSync(join(temp, 'channels'), { recursive: true });

    writeFileSync(join(temp, 'channels/test.json'), JSON.stringify(coreManifest('0.3.369'), null, 2) + '\n');
    writeFileSync(join(temp, 'channels/test-runtime-packages.json'),
      JSON.stringify(runtimeManifest('0.3.369', 'e', 'e'), null, 2) + '\n');
    writeFileSync(join(temp, 'README.md'), 'base\n');
    git(temp, 'add', '.');
    git(temp, 'commit', '-m', 'base');
    git(temp, 'branch', 'compat');
    git(temp, 'checkout', 'compat');

    writeFileSync(join(temp, 'channels/test.json'),
      JSON.stringify(coreManifest(compatVersion, 'c', 'c'), null, 2) + '\n');
    writeFileSync(join(temp, 'channels/test-runtime-packages.json'),
      JSON.stringify(runtimeManifest(compatVersion, 'c', 'c'), null, 2) + '\n');
    git(temp, 'add', 'channels/test.json', 'channels/test-runtime-packages.json');
    git(temp, 'commit', '-m', 'advance compatibility Test feeds');

    git(temp, 'checkout', 'main');
    writeFileSync(join(temp, 'channels/test.json'),
      JSON.stringify(coreManifest(mainVersion, 'd', 'd'), null, 2) + '\n');
    writeFileSync(join(temp, 'channels/test-runtime-packages.json'),
      JSON.stringify(runtimeManifest(mainVersion, 'd', 'd'), null, 2) + '\n');
    writeFileSync(join(temp, 'README.md'), 'main update\n');
    git(temp, 'add', '.');
    git(temp, 'commit', '-m', 'advance main Test feeds');
    git(temp, 'checkout', 'compat');

    const selected = syncTestFeedCompat({ cwd: temp, mainRef: 'main' });
    const actualCore = JSON.parse(readFileSync(join(temp, 'channels/test.json'), 'utf8'));
    const actualRuntime = JSON.parse(readFileSync(join(temp, 'channels/test-runtime-packages.json'), 'utf8'));
    assert.equal(actualCore.latest_version, expectedVersion);
    assert.equal(actualRuntime.version, expectedVersion);
    assert.equal(selected.latest_version, expectedVersion);
    assert.equal(readFileSync(join(temp, 'README.md'), 'utf8'), 'main update\n',
      'the compatibility branch must receive unrelated main changes');
    git(temp, 'merge-base', '--is-ancestor', 'main', 'HEAD');
    assert.equal(git(temp, 'status', '--porcelain'), '');
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

test('compatibility feed sync merges both Test Core and Runtime package manifests without losing the newer side', () => {
  integrationScenario('0.3.371', '0.3.372', '0.3.372');
  integrationScenario('0.3.373', '0.3.372', '0.3.373');
});


test('a newer Core must not downgrade a previously published independent package', () => {
  const earlier = runtimeManifest('0.3.490');
  earlier.revision = 8;
  const raw = earlier.packages[0];
  const makePackage = version => {
    const path = 'runtime/packages/preset.grouping/v' + version + '/preset.grouping.js';
    return { ...raw, id: 'preset.grouping', name: '预设分组', version,
      global_name: 'TLEPackages.presetGrouping', source_path: path,
      source_url: RAW + raw.source_commit + '/' + path, order: 62 };
  };
  earlier.packages.push(makePackage('1.0.4'));
  const candidate = runtimeManifest('0.3.491');
  candidate.packages.push(makePackage('1.0.3'));
  assert.throws(() => chooseRuntimePackageManifest(earlier, candidate), /cannot downgrade preset.grouping from 1.0.4 to 1.0.3/);
  assert.throws(() => chooseRuntimePackageManifest(candidate, earlier), /cannot downgrade preset.grouping/);
  candidate.packages[1] = makePackage('1.0.4');
  assert.equal(chooseRuntimePackageManifest(earlier, candidate), candidate);
  candidate.packages[1] = makePackage('1.0.5');
  assert.equal(chooseRuntimePackageManifest(earlier, candidate), candidate);
});
