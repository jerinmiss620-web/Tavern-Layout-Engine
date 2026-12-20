import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createIndependentRuntimeCandidate, buildIndependentRuntimeArtifact } from './prepare-runtime-package-release.mjs';
import { chooseRuntimePackageManifest, isShortcutMenuUpgrade, COMPAT_BRANCH, RUNTIME_PACKAGE_FEED_PATH, compareVersions, validateTestManifest, validateRuntimePackageManifest } from './sync-test-feed-compat.mjs';
import { verifyPinnedArtifacts } from './build-runtime-feed.mjs';
import { byId as SCOPES } from './runtime-scopes.mjs';
import { runScopeTests } from './test-runtime-scope.mjs';
import { TEST_HISTORY_PATH, writeTestReleaseHistory } from './update-history-publish.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BRANCH = 'rebuild/tle-runtime-20261206';
const RAW = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
const read = path => readFileSync(join(ROOT, path), 'utf8');
const json = path => JSON.parse(read(path));
const gitAt = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 });
const git = (...args) => gitAt(ROOT, ...args);
const sha = source => createHash('sha256').update(source, 'utf8').digest('hex');
const pinned = (commit, path) => git('show', commit + ':' + path);
const ref = name => 'refs/remotes/origin/' + name;
const head = () => git('rev-parse', 'HEAD').trim();
const writeFeed = (cwd, value) => writeFileSync(join(cwd, RUNTIME_PACKAGE_FEED_PATH), JSON.stringify(value, null, 2) + '\n');

function assertPackageContract(left, right, label) {
  assert.equal(left.id, right.id, label + ': package ID');
  assert.equal(left.name, right.name, label + ': package name');
  assert.equal(left.api_version, right.api_version, label + ': API version');
  assert.equal(left.settings_schema_version, right.settings_schema_version, label + ': settings schema');
  assert.equal(left.enabled_by_default, right.enabled_by_default, label + ': enabled-by-default');
  assert.deepEqual(left.permissions, right.permissions, label + ': permissions');
  assert.equal(left.global_name, right.global_name, label + ': global name');
  assert.equal(Number(left.order), Number(right.order), label + ': package order');
}

function assertFeedIsMonotonic(localFeed, remoteFeed) {
  assert.deepEqual(localFeed.packages.map(item => item.id), remoteFeed.packages.map(item => item.id),
    'Local and published feeds must retain the same required package IDs and order');
  for (const local of localFeed.packages) {
    const remote = remoteFeed.packages.find(item => item.id === local.id);
    assertPackageContract(local, remote, 'Published feed ' + local.id);
    const order = compareVersions(local.version, remote.version);
    assert.ok(order <= 0, 'Local Runtime package feed is newer than the published feed: ' + local.id);
    if (order === 0) {
      assert.equal(local.source_path, remote.source_path, 'Same-version package path changed: ' + local.id);
      assert.equal(local.sha256, remote.sha256, 'Same-version package bytes changed: ' + local.id);
      assert.equal(local.size_bytes, remote.size_bytes, 'Same-version package size changed: ' + local.id);
    }
  }
}

// A task branch may publish only an explicitly requested, independent feature
// package. Its source must descend from the currently published target.
export function assertIndependentReleaseSource(branch, message, packageId) {
  releaseScope(packageId);
  if (branch === BRANCH) return false;
  assert.match(branch, /^rebuild\/issue-[1-9]\d*-[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Independent publication requires the canonical branch or an explicit issue branch');
  const markers = [...String(message).matchAll(/\[release-package:([a-z][a-z0-9.-]*)\]/g)];
  assert.equal(markers.length, 1, 'Issue branch requires exactly one package release marker');
  assert.equal(markers[0][1], packageId, 'Issue branch release marker must match the target package');
  assert.ok(!String(message).includes('[release-test]'), 'Cannot combine Core and independent package releases');
  return true;
}

export function releaseScope(packageId) {
  assert.ok(Object.hasOwn(SCOPES, packageId), 'Unknown independent release package: ' + packageId);
  return SCOPES[packageId];
}

export function assertIndependentReleaseBaseline({ localCore, remoteCore, localFeed, remoteFeed, catalog, packageId, stableCoreVersion = null, stableFeed = null }) {
  validateTestManifest(localCore, 'Local Test Core manifest');
  validateTestManifest(remoteCore, 'Published Test Core manifest');
  validateRuntimePackageManifest(localFeed, 'Local Test Runtime package feed');
  validateRuntimePackageManifest(remoteFeed, 'Published Test Runtime package feed');

  // An independent Test package release may advance the shared Runtime feed
  // while this rebuild branch intentionally remains behind the latest Core
  // release. The published Core and Runtime feed are authoritative; validate
  // each local manifest against its corresponding remote manifest below.
  assert.equal(remoteFeed.version, remoteCore.latest_version,
    'Published Test Core and Runtime package feed versions must match');
  assert.ok(compareVersions(localCore.latest_version, remoteCore.latest_version) <= 0,
    'Local Test Core cannot be newer than the published Test Core');
  assert.ok(compareVersions(localFeed.version, remoteFeed.version) <= 0,
    'Local Test Runtime feed cannot be newer than the published Test Runtime feed');
  assert.ok(compareVersions(localCore.loader_release.version, remoteCore.loader_release.version) <= 0,
    'Published Test Loader cannot be older than the local Test Loader');
  if (localCore.latest_version === remoteCore.latest_version) {
    assert.equal(localCore.release.sha256, remoteCore.release.sha256,
      'The same Test Core version points to different immutable bytes');
    assert.equal(localCore.release.size_bytes, remoteCore.release.size_bytes,
      'The same Test Core version has a different byte length');
  }
  if (localCore.loader_release.version === remoteCore.loader_release.version) {
    assert.equal(localCore.loader_release.sha256, remoteCore.loader_release.sha256,
      'The same Test Loader version points to different immutable bytes');
    assert.equal(localCore.loader_release.size_bytes, remoteCore.loader_release.size_bytes,
      'The same Test Loader version has a different byte length');
  }
  assertFeedIsMonotonic(localFeed, remoteFeed);

  const catalogCore = catalog.packages.find(item => item.id === 'core');
  // The shared package catalog may intentionally remain pinned to Stable Core
  // while the Test Core advances independently. Accept either verified baseline;
  // never require Test Core to be older than Stable Core.
  const catalogUsesStableBaseline = Boolean(stableCoreVersion && stableFeed?.channel === 'stable' &&
    stableFeed.version === stableCoreVersion && catalog.version === stableCoreVersion &&
    catalogCore?.version === stableCoreVersion);
  const catalogUsesTestBaseline = catalog.version === localCore.latest_version &&
    catalogCore?.version === localCore.latest_version;
  assert.ok(catalogUsesStableBaseline || catalogUsesTestBaseline,
    'Local package catalog must match either the verified Stable Core baseline or the local Test Core baseline');
  const managed = catalog.packages.filter(item => item.api_version === 3 && typeof item.globalName === 'string');
  assert.deepEqual(managed.map(item => item.id), remoteFeed.packages.map(item => item.id),
    'Local package catalog must retain the published package IDs and order');
  const target = managed.find(item => item.id === packageId);
  assert.ok(target, 'Unknown independent release package in local catalog: ' + packageId);
  for (const item of managed) {
    const record = remoteFeed.packages.find(entry => entry.id === item.id);
    const stableRecord = catalogUsesStableBaseline
      ? stableFeed.packages.find(entry => entry.id === item.id) : null;
    const stableOnlyUpgrade = item.id !== packageId && stableRecord &&
      stableRecord.version === item.version && compareVersions(item.version, record.version) > 0;
    const contractRecord = stableOnlyUpgrade ? stableRecord : record;
    const upgrade = item.id === packageId && isShortcutMenuUpgrade(record, item);
    assertPackageContract({
      id: item.id, name: item.name, api_version: item.api_version,
      settings_schema_version: item.settings_schema_version,
      enabled_by_default: item.enabled_by_default, permissions: item.permissions,
      global_name: item.globalName, order: item.order,
    }, upgrade ? { ...contractRecord, permissions: item.permissions } : contractRecord, 'Local catalog ' + item.id);
    const order = compareVersions(item.version, record.version);
    if (item.id === packageId) {
      assert.ok(order >= 0, 'Target package catalog cannot be older than the published package');
    } else if (stableOnlyUpgrade) {
      assert.ok(order > 0, 'Stable-only package pin must be newer than the Test package pin: ' + item.id);
    } else {
      assert.ok(order <= 0, 'Unrelated local package version cannot be newer than the published feed: ' + item.id);
    }
  }
  return true;
}

export function assertRemoteReleaseResult({ beforeCore, actualCore, candidate, actualFeed, packageId, source }) {
  assert.deepEqual(actualCore, beforeCore, 'Independent publication must not change Core or Loader feed');
  assert.deepEqual(actualFeed, candidate, 'Shared Runtime feed does not match the candidate');
  const record = candidate.packages.find(item => item.id === packageId);
  assert.ok(record);
  assert.equal(Buffer.byteLength(source, 'utf8'), record.size_bytes, 'Remote package byte length mismatch');
  assert.equal(sha(source), record.sha256, 'Remote package SHA-256 mismatch');
}

async function fetchText(url) {
  const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000) });
  assert.ok(response.ok, url + ': HTTP ' + response.status);
  return response.text();
}

async function verifyRemote(core, candidate, packageId, expectedHistory = null) {
  const prefix = RAW + COMPAT_BRANCH + '/';
  const query = '?_tle=' + Date.now();
  const actualCore = validateTestManifest(JSON.parse(await fetchText(prefix + 'channels/test.json' + query)));
  const actualFeed = validateRuntimePackageManifest(JSON.parse(await fetchText(prefix + RUNTIME_PACKAGE_FEED_PATH + query)));
  const source = await fetchText(candidate.packages.find(item => item.id === packageId).source_url);
  assertRemoteReleaseResult({ beforeCore: core, actualCore, candidate, actualFeed, packageId, source });
  if (expectedHistory) assert.deepEqual(JSON.parse(await fetchText(prefix + TEST_HISTORY_PATH + query)), expectedHistory,
    'Published update history differs from the atomic release');
}

// A rerun checks out the branch by name. After an atomic push its tip is
// the pin commit, not the triggering commit. Only replay verification for
// that exact two-commit transaction. Never publish a later branch tip.
async function verifyCompletedPush({ trigger, tip, compatHead, packageId, localFeed, remoteCore, remoteFeed }) {
  const record = remoteFeed.packages.find(item => item.id === packageId);
  assert.ok(record, 'Published target is missing');
  const stage = record.source_commit;
  const assertStep = (commit, parent, path, subject) => {
    assert.equal(git('show', '-s', '--format=%P', commit).trim(), parent, 'Unexpected release ancestry');
    assert.equal(git('show', '-s', '--format=%s', commit).trim(), subject, 'Unexpected release commit');
    assert.equal(git('diff', '--name-only', parent, commit).trim(), path, 'Unexpected release files');
  };
  const label = packageId + '@' + record.version;
  assertStep(stage, trigger, record.source_path, 'release(package): stage ' + label);
  assertStep(tip, stage, RUNTIME_PACKAGE_FEED_PATH, 'release(package): pin ' + label + ' revision ' + remoteFeed.revision);
  assert.deepEqual(localFeed, remoteFeed, 'Published feed has moved since the release');
  assert.equal(git('show', '-s', '--format=%s', compatHead).trim(), 'release(package): publish ' + label);
  const parent = compatHead + '^';
  const paths = git('diff', '--name-only', parent, compatHead).trim().split('\n');
  assert.ok(paths.includes(RUNTIME_PACKAGE_FEED_PATH) &&
    paths.every(path => [RUNTIME_PACKAGE_FEED_PATH, TEST_HISTORY_PATH].includes(path)), 'Unexpected publication files');
  assert.deepEqual(JSON.parse(pinned(parent, 'channels/test.json')), remoteCore, 'Publication changed Core or Loader');
  const before = validateRuntimePackageManifest(JSON.parse(pinned(parent, RUNTIME_PACKAGE_FEED_PATH)));
  assert.deepEqual(remoteFeed, {
    ...before, revision: (before.revision ?? 0) + 1,
    packages: before.packages.map(item => item.id === packageId ? record : item),
  }, 'Unexpected changes outside the selected package');
  assert.equal(chooseRuntimePackageManifest(before, remoteFeed), remoteFeed);
  const prior = before.packages.find(item => item.id === packageId);
  assert.ok(prior && compareVersions(record.version, prior.version) > 0, 'Target did not advance');
  verifyPinnedArtifacts(remoteFeed, pinned);
  const history = JSON.parse(pinned(compatHead, TEST_HISTORY_PATH));
  assert.ok(history.releases.some(item => item.id === label), 'Missing publication history');
  await verifyRemote(remoteCore, remoteFeed, packageId, history);
  console.log('PASS resumed verification only · ' + label + ' · ' + stage + ' · no builds or pushes');
}

async function publish(packageId) {
  const started = performance.now();
  const scope = releaseScope(packageId);
  const sourceBranch = git('branch', '--show-current').trim();
  const originalHead = head();
  const trigger = process.env.GITHUB_SHA || originalHead;
  assert.match(trigger, /^[a-f0-9]{40}$/, 'Invalid triggering commit');
  const issueBranch = assertIndependentReleaseSource(sourceBranch, git('log', '-1', '--format=%B', trigger), packageId);
  assert.equal(git('status', '--porcelain').trim(), '', 'Release requires a clean working tree');
  git('fetch', '--no-tags', 'origin', sourceBranch, COMPAT_BRANCH, 'main');
  assert.equal(originalHead, git('rev-parse', ref(sourceBranch)).trim(), 'Checkout is not the latest remote source');
  const compatHead = git('rev-parse', ref(COMPAT_BRANCH)).trim();
  const localCore = json('channels/test.json');
  const localFeed = json(RUNTIME_PACKAGE_FEED_PATH);
  const catalog = json('runtime/packages.json');
  // Issue branches may predate the Stable manifest layout. The authoritative
  // Stable-only pins are the published main snapshot, not branch-local files.
  const stableHead = git('rev-parse', ref('main')).trim();
  const stableManifest = JSON.parse(pinned(stableHead, 'channels/stable.json'));
  const stablePlan = JSON.parse(pinned(stableHead, 'release-plan.json'));
  const stableFeed = JSON.parse(pinned(stableHead, 'runtime/packages/latest.json'));
  const stableCoreVersion = stableManifest.latest_version === stablePlan.core &&
    stableFeed.version === stablePlan.core ? stablePlan.core : null;
  // The fixed compatibility branch is authoritative for already-published Test
  // Core and package versions. Rebase only the selected package onto that feed;
  // never replace a newer Core, Loader, or unrelated package entry.
  const remoteCore = validateTestManifest(JSON.parse(pinned(compatHead, 'channels/test.json')));
  const remoteFeed = validateRuntimePackageManifest(JSON.parse(pinned(compatHead, RUNTIME_PACKAGE_FEED_PATH)));
  if (trigger !== originalHead) {
    return verifyCompletedPush({ trigger, tip: originalHead, compatHead, packageId, localFeed, remoteCore, remoteFeed });
  }
  assertIndependentReleaseBaseline({ localCore, remoteCore, localFeed, remoteFeed, catalog, packageId, stableCoreVersion, stableFeed });
  if (issueBranch) {
    const publishedTarget = remoteFeed.packages.find(item => item.id === packageId);
    assert.ok(publishedTarget?.source_commit, 'Published target source is missing');
    assert.doesNotThrow(() => git('merge-base', '--is-ancestor', publishedTarget.source_commit, originalHead),
      'Issue branch must descend from the published target source; rebase on the current package before release');
  }

  // No Core build, no unrelated feature builds. Verify the release infrastructure
  // and target contract before writing any immutable artifact or public feed.
  execFileSync(process.execPath, ['--test',
    'tests/runtime/loader/independent-runtime-release.test.mjs',
    'tests/runtime/loader/independent-runtime-transaction.test.mjs'], { cwd: ROOT, stdio: 'inherit' });
  const tests = runScopeTests(scope, (_label, args, options) =>
    execFileSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit', ...options }));
  verifyPinnedArtifacts(remoteFeed, pinned);
  if (stableCoreVersion && catalog.version === stableCoreVersion) {
    verifyPinnedArtifacts(stableFeed, pinned, { channel: 'stable' });
  }
  const builds = [];
  const buildTarget = async write => {
    const result = await buildIndependentRuntimeArtifact({ catalog, packageId, root: ROOT, write });
    builds.push({ id: result.id, write, sha256: result.sha256 });
    return result;
  };
  const artifact = await buildTarget(false);
  const existing = remoteFeed.packages.find(item => item.id === packageId);
  // A rerun after an atomic push but before successful HTTP verification is safe.
  if (existing.version === artifact.version) {
    assert.equal(existing.sha256, artifact.sha256, 'Same package version has different bytes; bump the version');
    assert.equal(existing.size_bytes, artifact.size_bytes);
    await verifyRemote(remoteCore, remoteFeed, packageId);
    console.log('PASS already published independent package ' + packageId + '@' + artifact.version);
    return;
  }
  // Validate all metadata before creating the artifact commit.
  createIndependentRuntimeCandidate({ current: remoteFeed, catalog, artifact, sourceCommit: originalHead, packageId, stableCoreVersion, stableFeed });
  const written = await buildTarget(true);
  assert.deepEqual(written, artifact, 'Build output changed during release');
  git('add', '--', artifact.path);
  git('commit', '-m', 'release(package): stage ' + packageId + '@' + artifact.version);
  const artifactCommit = head();
  const candidate = createIndependentRuntimeCandidate({ current: remoteFeed, catalog, artifact, sourceCommit: artifactCommit, packageId, stableCoreVersion, stableFeed });
  verifyPinnedArtifacts(candidate, pinned);
  writeFeed(ROOT, candidate);
  git('add', '--', RUNTIME_PACKAGE_FEED_PATH);
  git('commit', '-m', 'release(package): pin ' + packageId + '@' + artifact.version + ' revision ' + candidate.revision);
  assert.deepEqual(json('channels/test.json'), localCore);

  const temp = mkdtempSync(join(tmpdir(), 'tle-package-release-'));
  const worktree = join(temp, 'compat');
  let publishedHistory = null;
  try {
    git('worktree', 'add', '--detach', worktree, compatHead);
    writeFeed(worktree, candidate);
    const releaseHistory = writeTestReleaseHistory({
      root: ROOT, worktree, packageId, version: artifact.version,
      title: candidate.packages.find(item => item.id === packageId).name,
    });
    publishedHistory = releaseHistory.history;
    const publicationPaths = [RUNTIME_PACKAGE_FEED_PATH, ...(releaseHistory.changed ? [TEST_HISTORY_PATH] : [])];
    gitAt(worktree, 'add', '--', ...publicationPaths);
    gitAt(worktree, 'commit', '-m', 'release(package): publish ' + packageId + '@' + artifact.version);
    const compatCommit = gitAt(worktree, 'rev-parse', 'HEAD').trim();
    assert.deepEqual(gitAt(worktree, 'diff', '--name-only', compatHead, compatCommit).trim().split('\n').sort(), publicationPaths.sort());
    assert.deepEqual(JSON.parse(readFileSync(join(worktree, 'channels/test.json'), 'utf8')), remoteCore);
    // Non-forced, atomic multi-ref update: any concurrent source/feed change
    // rejects the entire transaction. Neither public ref is partially advanced.
    git('push', '--atomic', 'origin', head() + ':refs/heads/' + sourceBranch,
      compatCommit + ':refs/heads/' + COMPAT_BRANCH);
  } finally {
    try { git('worktree', 'remove', '--force', worktree); } catch {}
    rmSync(temp, { recursive: true, force: true });
  }
  console.log('Test package push awaiting verification ' + JSON.stringify({
    packageId, scope, tests, builds, trigger, artifactCommit, sourceBranch,
    core: remoteCore.latest_version, loader: remoteCore.loader_release.version,
    from: existing.version, to: artifact.version, revision: candidate.revision,
    sizeBytes: artifact.size_bytes, elapsedMs: Math.round(performance.now() - started),
  }));
  await verifyRemote(remoteCore, candidate, packageId, publishedHistory);
  console.log('PASS verified Core, Loader, feed, target bytes and history · ' +
    Math.round(performance.now() - started) + ' ms total');
  console.log('PASS independent Test package ' + packageId + '@' + artifact.version +
    ' · Core ' + remoteCore.latest_version + ' unchanged · feed revision ' + candidate.revision);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.equal(process.argv.length, 3, 'Usage: node scripts/release-runtime-package-test.mjs <package-id>');
  await publish(process.argv[2]);
}
