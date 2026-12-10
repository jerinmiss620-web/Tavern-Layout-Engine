import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createIndependentRuntimeCandidate, buildIndependentRuntimeArtifact } from './prepare-runtime-package-release.mjs';
import { COMPAT_BRANCH, RUNTIME_PACKAGE_FEED_PATH, validateTestManifest, validateRuntimePackageManifest } from './sync-test-feed-compat.mjs';
import { verifyPinnedArtifacts } from './build-runtime-feed.mjs';
import { TEST_HISTORY_PATH, writeTestReleaseHistory } from './update-history-publish.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BRANCH = 'rebuild/tle-runtime-20261206';
const RAW = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
const SCOPES = Object.freeze({
  'host.workspaces': 'host-workspaces', navigation: 'navigation',
  'information-station': 'information-station', organizer: 'organizer',
  'session.floor': 'session-floor', 'session.companion': 'session-companion',
  'session.shortcuts': 'session-shortcuts', 'session.mask': 'session-mask',
  'gallery.home': 'gallery-home', 'chat.fade': 'chat-fade',
  'chat.scroll-bottom': 'chat-scroll-bottom',
});
const read = path => readFileSync(join(ROOT, path), 'utf8');
const json = path => JSON.parse(read(path));
const gitAt = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
const git = (...args) => gitAt(ROOT, ...args);
const sha = source => createHash('sha256').update(source, 'utf8').digest('hex');
const pinned = (commit, path) => git('show', commit + ':' + path);
const ref = name => 'refs/remotes/origin/' + name;
const head = () => git('rev-parse', 'HEAD').trim();
const writeFeed = (cwd, value) => writeFileSync(join(cwd, RUNTIME_PACKAGE_FEED_PATH), JSON.stringify(value, null, 2) + '\n');

export function releaseScope(packageId) {
  assert.ok(Object.hasOwn(SCOPES, packageId), 'Unknown independent release package: ' + packageId);
  return SCOPES[packageId];
}

export function assertIndependentReleaseBaseline({ localCore, remoteCore, localFeed, remoteFeed, catalog }) {
  validateTestManifest(localCore);
  validateTestManifest(remoteCore);
  validateRuntimePackageManifest(localFeed);
  validateRuntimePackageManifest(remoteFeed);
  assert.deepEqual(localCore, remoteCore, 'Core release changed or local branch is stale');
  assert.deepEqual(localFeed, remoteFeed, 'Runtime feed changed or local branch is stale');
  assert.equal(localFeed.version, localCore.latest_version, 'Runtime feed must match the published Core');
  assert.equal(catalog.version, localCore.latest_version, 'Core candidate pending; independent publication refused');
  assert.equal(catalog.packages.find(item => item.id === 'core')?.version, localCore.latest_version);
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

async function publish(packageId) {
  const scope = releaseScope(packageId);
  assert.equal(git('branch', '--show-current').trim(), BRANCH, 'Only the canonical Test rebuild branch may publish');
  assert.equal(git('status', '--porcelain').trim(), '', 'Release requires a clean working tree');
  git('fetch', '--no-tags', 'origin', BRANCH, COMPAT_BRANCH, 'main');
  const originalHead = head();
  assert.equal(originalHead, git('rev-parse', ref(BRANCH)).trim(), 'Checkout is not the latest remote source');
  const compatHead = git('rev-parse', ref(COMPAT_BRANCH)).trim();
  const localCore = json('channels/test.json');
  const localFeed = json(RUNTIME_PACKAGE_FEED_PATH);
  const catalog = json('runtime/packages.json');
  const remoteCore = JSON.parse(pinned(compatHead, 'channels/test.json'));
  const remoteFeed = JSON.parse(pinned(compatHead, RUNTIME_PACKAGE_FEED_PATH));
  assertIndependentReleaseBaseline({ localCore, remoteCore, localFeed, remoteFeed, catalog });

  // No Core build, no unrelated feature builds. Verify the release infrastructure
  // and target contract before writing any immutable artifact or public feed.
  execFileSync(process.execPath, ['--test',
    'tests/runtime/loader/independent-runtime-release.test.mjs',
    'tests/runtime/loader/independent-runtime-transaction.test.mjs'], { cwd: ROOT, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/test-runtime-scope.mjs', scope], { cwd: ROOT, stdio: 'inherit' });
  verifyPinnedArtifacts(localFeed, pinned);
  const artifact = await buildIndependentRuntimeArtifact({ catalog, packageId, root: ROOT, write: false });
  const existing = localFeed.packages.find(item => item.id === packageId);
  // A rerun after an atomic push but before successful HTTP verification is safe.
  if (existing.version === artifact.version) {
    assert.equal(existing.sha256, artifact.sha256, 'Same package version has different bytes; bump the version');
    assert.equal(existing.size_bytes, artifact.size_bytes);
    await verifyRemote(localCore, localFeed, packageId);
    console.log('PASS already published independent package ' + packageId + '@' + artifact.version);
    return;
  }
  // Validate all metadata before creating the artifact commit.
  createIndependentRuntimeCandidate({ current: localFeed, catalog, artifact, sourceCommit: originalHead, packageId });
  const written = await buildIndependentRuntimeArtifact({ catalog, packageId, root: ROOT, write: true });
  assert.deepEqual(written, artifact, 'Build output changed during release');
  git('add', '--', artifact.path);
  git('commit', '-m', 'release(package): stage ' + packageId + '@' + artifact.version);
  const artifactCommit = head();
  const candidate = createIndependentRuntimeCandidate({ current: localFeed, catalog, artifact, sourceCommit: artifactCommit, packageId });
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
    assert.deepEqual(JSON.parse(readFileSync(join(worktree, 'channels/test.json'), 'utf8')), localCore);
    // Non-forced, atomic multi-ref update: any concurrent source/feed change
    // rejects the entire transaction. Neither public ref is partially advanced.
    git('push', '--atomic', 'origin', head() + ':refs/heads/' + BRANCH,
      compatCommit + ':refs/heads/' + COMPAT_BRANCH);
  } finally {
    try { git('worktree', 'remove', '--force', worktree); } catch {}
    rmSync(temp, { recursive: true, force: true });
  }
  await verifyRemote(localCore, candidate, packageId, publishedHistory);
  console.log('PASS independent Test package ' + packageId + '@' + artifact.version +
    ' · Core ' + localCore.latest_version + ' unchanged · feed revision ' + candidate.revision);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.equal(process.argv.length, 3, 'Usage: node scripts/release-runtime-package-test.mjs <package-id>');
  await publish(process.argv[2]);
}
