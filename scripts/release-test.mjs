import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import {
  COMPAT_BRANCH, RUNTIME_PACKAGE_FEED_PATH, chooseRuntimePackageManifest,
  assertRuntimePackageVersionsDoNotRegress,
  chooseTestManifest, compareVersions, syncTestFeedCompat,
  validateRuntimePackageManifest, validateTestManifest,
} from './sync-test-feed-compat.mjs';
import {
  buildRuntimeArtifacts, createTestPackageManifest, selectManagedPackages, verifyPinnedArtifacts,
} from './build-runtime-feed.mjs';
import { TEST_HISTORY_PATH, writeTestReleaseHistory } from './update-history-publish.mjs';
import { assertApprovedCheckpointBase } from './work-checkpoint.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'jerinmiss620-web/Tavern-Layout-Engine';
const RAW = 'https://raw.githubusercontent.com/' + REPO + '/';
const read = path => readFileSync(join(ROOT, path), 'utf8');
const json = path => JSON.parse(read(path));
const writeJson = (path, value) => writeFileSync(join(ROOT, path), JSON.stringify(value, null, 2) + '\n');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const gitAt = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const run = (command, args, cwd = ROOT) => execFileSync(command, args, { cwd, stdio: 'inherit' });
function runCandidateTests(previousTestVersion = null) {
  const previousVerify = process.env.TLE_VERIFY_IMMUTABLE_TEST_CANDIDATE;
  const previousBaseline = process.env.TLE_PREVIOUS_TEST_VERSION;
  process.env.TLE_VERIFY_IMMUTABLE_TEST_CANDIDATE = '1';
  if (previousTestVersion) process.env.TLE_PREVIOUS_TEST_VERSION = previousTestVersion;
  else delete process.env.TLE_PREVIOUS_TEST_VERSION;
  try {
    execFileSync(process.execPath, ['scripts/test.mjs'], { cwd: ROOT, stdio: 'inherit' });
  } finally {
    if (previousVerify === undefined) delete process.env.TLE_VERIFY_IMMUTABLE_TEST_CANDIDATE;
    else process.env.TLE_VERIFY_IMMUTABLE_TEST_CANDIDATE = previousVerify;
    if (previousBaseline === undefined) delete process.env.TLE_PREVIOUS_TEST_VERSION;
    else process.env.TLE_PREVIOUS_TEST_VERSION = previousBaseline;
  }
}

function checkpointRelease(version, phase, status, completed, pending, nextStep) {
  const args = [
    'scripts/work-checkpoint.mjs', 'save',
    '--task-id', 'test-release-v' + version,
    '--task', 'Test Core v' + version + ' release',
    '--phase', phase,
    '--status', status,
    '--completed', completed.join('|'),
    '--pending', pending.join('|'),
    '--next-step', nextStep,
    '--guardrails', 'Stable Core unchanged|Stable Loader unchanged|Permanent Bootstrap 1.0.6 unchanged',
    '--replace',
    '--allow-approved-rebuild-base',
  ];
  if (process.env.TLE_PR_URL) args.push('--pr', process.env.TLE_PR_URL);
  if (process.env.GITHUB_RUN_ID) args.push('--ci', 'GitHub Actions run ' + process.env.GITHUB_RUN_ID);
  run(process.execPath, args);
}

const versionRE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function assertCandidateVersion(version, testVersion, stableVersion, developmentVersion) {
  assert.match(version || '', versionRE);
  for (const [label, baseline] of [
    ['Test feed', testVersion],
    ['Stable Core', stableVersion],

  ]) {
    assert.ok(compareVersions(version, baseline) > 0,
      'Test candidate must be higher than ' + label + ' v' + baseline + '.');
  }
  assert.ok(compareVersions(version, developmentVersion) >= 0,
    'Test candidate must match or exceed the Core API v3 development version ' + developmentVersion + '.');
}

export function listTestArtifactVersions() {
  const directory = join(ROOT, 'test-releases');
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter(item => item.isDirectory())
    .map(item => item.name.match(/^v(\d+\.\d+\.\d+)$/)?.[1])
    .filter(Boolean);
}

export function resolveTestVersionBaseline({
  candidateVersion,
  currentFeedVersion,
  previousFeedVersion = null,
  artifactVersions = listTestArtifactVersions(),
} = {}) {
  assert.match(candidateVersion || '', versionRE, 'Invalid Test candidate version.');
  const baselines = [];
  for (const [label, version] of [
    ['current Test feed', currentFeedVersion],
    ['previous published Test feed', previousFeedVersion],
  ]) {
    if (!version) continue;
    assert.match(String(version), versionRE, 'Invalid ' + label + ' version.');
    const order = compareVersions(version, candidateVersion);
    if (label === 'previous published Test feed') {
      assert.ok(order < 0,
        'Previous published Test feed v' + version + ' must be lower than candidate v' + candidateVersion + '.');
    } else {
      assert.ok(order <= 0,
        'Test candidate v' + candidateVersion + ' cannot be older than ' + label + ' v' + version + '.');
    }
    if (order < 0) baselines.push(version);
  }
  for (const version of artifactVersions) {
    assert.match(String(version), versionRE, 'Invalid immutable Test artifact version.');
    const order = compareVersions(version, candidateVersion);
    assert.ok(order <= 0,
      'Test candidate v' + candidateVersion + ' cannot be older than existing immutable Test artifact v' + version + '.');
    if (order < 0) baselines.push(version);
  }
  const baseline = baselines.sort(compareVersions).at(-1);
  assert.ok(baseline,
    'Cannot determine a prior Test version baseline for candidate v' + candidateVersion + '.');
  return baseline;
}

function buildTestLoaderRelease() {
  const version = '0.3.14';
  const sourcePath = 'loader/TLE-Remote-Loader-Test-0.3.14.js';
  const installerPath = 'loader/TLE-Remote-Loader-Test-0.3.14.json';
  const source = read(sourcePath);
  const installer = read(installerPath);
  const sourceCommit = git('rev-parse', 'HEAD');
  assert.match(sourceCommit, /^[a-f0-9]{40}$/);
  assert.equal(readPinnedGitSource(sourceCommit, sourcePath), source,
    'Readiness-aware Test Loader source must exist at the pinned commit.');
  assert.equal(readPinnedGitSource(sourceCommit, installerPath), installer,
    'Test Loader import JSON must exist at the pinned commit.');
  return {
    version,
    source_path: sourcePath,
    source_commit: sourceCommit,
    source_url: RAW + sourceCommit + '/' + sourcePath,
    sha256: createHash('sha256').update(source, 'utf8').digest('hex'),
    size_bytes: Buffer.byteLength(source, 'utf8'),
    installer_path: installerPath,
    installer_commit: sourceCommit,
    installer_url: 'https://github.com/' + REPO + '/blob/' + sourceCommit + '/' + installerPath,
  };
}

export function buildTestManifest(base, version, source, sourceCommit, notes, stableVersion) {
  assert.match(version || '', versionRE);
  assert.match(sourceCommit || '', /^[a-f0-9]{40}$/);
  const sourcePath = 'test-releases/v' + version + '/TLE.js';
  const summary = String(notes || '').trim().replace(/\s+/g, ' ').slice(0, 420);
  const release = {
    version,
    source_path: sourcePath,
    source_commit: sourceCommit,
    source_url: RAW + sourceCommit + '/' + sourcePath,
    changelog_path: 'test-releases/v' + version + '/CHANGELOG.md',
    sha256: createHash('sha256').update(source, 'utf8').digest('hex'),
    size_bytes: Buffer.byteLength(source, 'utf8'),
  };
  return {
    ...base,
    latest_version: version,
    stable_baseline_version: stableVersion,
    minimum_loader_version: '0.3.11',
    recommended_loader_version: '0.3.14',
    loader_release: buildTestLoaderRelease(),
    release,
    status: 'TEST Core v' + version + ' · ' + summary.slice(0, 100),
    notes: 'Test Core v' + version + '：' + summary
      + ' Stable Core ' + stableVersion + '、Stable Loader ' + json('loader/latest.json').latest_version + '、Test Loader 0.3.14（最低兼容版本 0.3.11）、Bootstrap 1.0.6 不变。',
  };
}

export function parseArtifactCommitMessage(message) {
  return String(message || '').match(/^release\(test\): stage Core v(\d+\.\d+\.\d+) artifacts$/)?.[1] || null;
}

export function shouldResumeTestRelease({ action = 'publish', version, manifest, checkpoint, commitMessages = [] } = {}) {
  if (action === 'resume') return true;
  if (manifest?.latest_version === version) return true;
  const releasePhases = new Set([
    'artifacts-pushed',
    'manifest-pushed',
    'local-regression-passed',
    'compatibility-feed-pushed',
    'remote-verified',
  ]);
  if (checkpoint?.task_id === 'test-release-v' + version && releasePhases.has(checkpoint.phase)) return true;
  return commitMessages.some(message => parseArtifactCommitMessage(message) === version);
}

export function findRecoverableArtifactCommit(history = [], checkpoint = null, candidateVersion = null) {
  const activeVersion = checkpoint?.task_id?.match(/^test-release-v(\d+\.\d+\.\d+)$/)?.[1] || null;
  let targetVersion = null;
  if (activeVersion) {
    if (!String(checkpoint.phase || '').includes('source-candidate')) return null;
    targetVersion = activeVersion;
  } else {
    targetVersion = candidateVersion;
  }
  if (!targetVersion || !versionRE.test(targetVersion)) return null;
  return history.find(item => item?.version === targetVersion) || null;
}

export function isArtifactReleaseCheckpoint(checkpoint) {
  return Boolean(checkpoint
    && typeof checkpoint.task_id === 'string'
    && /^test-release-v\d+\.\d+\.\d+$/.test(checkpoint.task_id)
    && checkpoint.phase === 'artifacts-pushed'
    && /^[a-f0-9]{40}$/i.test(checkpoint.recorded_at_commit || ''));
}

export function createTestInstallerInfo(version, notes, stableVersion) {
  const summary = String(notes || '').trim().replace(/\s+/g, ' ').slice(0, 420);
  const name = 'TLE ' + version + ' Test Core';
  return {
    name,
    info: '**简介：** TLE Test Core v' + version + '。' + summary
      + '\n\n**使用方式：** 正常安装与更新仍由 Bootstrap 管理；本文件仅作为禁用状态的独立备份，不要额外启用。'
      + '\n\n**注意事项：** 推荐 Test Loader 0.3.14（最低兼容版本 0.3.11）；Stable Core ' + stableVersion
      + '、Stable Loader ' + json('loader/latest.json').latest_version + ' 与 Bootstrap 1.0.6 不变；不要同时启用多个 Core。'
      + '\n\n**作者：** 小松鼠 & ChatGPT（小松7）。',
  };
}

function fetchRefs() {
  git('fetch', 'origin',
    '+refs/heads/main:refs/remotes/origin/main',
    '+refs/heads/' + COMPAT_BRANCH + ':refs/remotes/origin/' + COMPAT_BRANCH);
}

function assertReleaseBranchBase(branch) {
  let mainIsAncestor = true;
  try { git('merge-base', '--is-ancestor', 'origin/main', 'HEAD'); }
  catch { mainIsAncestor = false; }
  if (mainIsAncestor) return assertApprovedTestReleaseBase({ branch, mainIsAncestor: true });
  const checkpoint = json('development/REBUILD-STATE.json');
  const workCheckpoint = json('development/WORK-STATE.json');
  const mergeBase = git('merge-base', 'origin/main', 'HEAD');
  const mainAheadCount = Number(git('rev-list', '--count', checkpoint.base_commit + '..origin/main'));
  return assertApprovedTestReleaseBase({
    branch, checkpoint, workCheckpoint, mergeBase, mainAheadCount,
  });
}

function assertFeatureBranch() {
  const branch = git('branch', '--show-current');
  assert.ok(branch && branch !== 'main', 'Test releases must be published from a feature branch, never main.');
  assert.equal(git('remote', 'get-url', 'origin').replace(/\.git$/, ''),
    'https://github.com/' + REPO, 'Unexpected origin repository.');
  assert.equal(git('status', '--porcelain'), '', 'Commit feature changes before creating a Test release.');
  return branch;
}

export function assertApprovedTestReleaseBase(options = {}) {
  return assertApprovedCheckpointBase(options);
}

function readPinnedGitSource(commit, sourcePath) {
  return execFileSync('git', ['show', commit + ':' + sourcePath], {
    cwd: ROOT, encoding: 'utf8', maxBuffer: 12 * 1024 * 1024,
  });
}

function verifyCandidateCommit(manifest) {
  const release = manifest.release;
  const pinnedSource = readPinnedGitSource(release.source_commit, release.source_path);
  assert.equal(pinnedSource, read(release.source_path),
    'Pinned Test artifact commit must contain the exact candidate bytes.');
  assert.match(pinnedSource, /__TAVERN_LAYOUT_ENGINE_V02__/);
  assert.doesNotMatch(pinnedSource, /TLEModuleKernelBundle|TLEModuleLoaderBundle|createModuleKernel|moduleLoader\.start\s*\(/,
    'Pinned Test Core must be Core API v3, not the legacy API v2 runtime.');

  const runtimeFeed = validateRuntimePackageManifest(json(RUNTIME_PACKAGE_FEED_PATH));
  assert.equal(runtimeFeed.version, manifest.latest_version,
    'Test Runtime package feed version must match the Test Core release.');
  verifyPinnedArtifacts(runtimeFeed, readPinnedGitSource);
}

async function stageCandidate(version, notesPath, baseline) {
  assert.match(version || '', versionRE, 'Usage: npm run release:test -- X.Y.Z notes.md');
  const stable = json('channels/stable.json');
  const developmentVersion = json('runtime/packages.json').packages.find(item => item.id === 'core')?.version;
  assert.ok(developmentVersion, 'Cannot determine the Core API v3 development version.');
  assertCandidateVersion(version, baseline.latest_version, stable.latest_version, developmentVersion);
  const directory = 'test-releases/v' + version;
  assert.equal(existsSync(join(ROOT, directory)), false,
    'Never overwrite or reuse an existing Test release directory.');
  const notes = readFileSync(resolve(ROOT, notesPath), 'utf8');
  assert.ok(notes.trim(), 'Test release notes must not be empty.');

  run(process.execPath, ['scripts/build-core.mjs', '--version', version]);
  const source = read('development/core/TLE-v3.js');
  // Keep both development aliases byte-identical before candidate regression.
  writeFileSync(join(ROOT, 'development/organizer/TLE.js'), source);
  assert.ok(source.includes(version) && source.includes('__TAVERN_LAYOUT_ENGINE_V02__'),
    'Core API v3 builder did not produce the requested Bootstrap-compatible artifact.');
  assert.doesNotMatch(source, /TLEModuleKernelBundle|TLEModuleLoaderBundle|createModuleKernel|moduleLoader\.start\s*\(/,
    'Test Core artifact must not contain the legacy API v2 runtime.');
  mkdirSync(join(ROOT, directory), { recursive: true });
  writeFileSync(join(ROOT, directory, 'TLE.js'), source);
  writeFileSync(join(ROOT, directory, 'CHANGELOG.md'), '# v' + version + '\n\n' + notes.trim() + '\n');

  const templatePath = 'releases/v' + stable.latest_version + '/TLE-' + stable.latest_version + '-import.json';
  const template = json(templatePath);
  const installerInfo = createTestInstallerInfo(version, notes, stable.latest_version);
  const installer = {
    ...template,
    id: randomUUID(),
    name: installerInfo.name,
    enabled: false,
    info: installerInfo.info,
    content: source,
  };
  writeJson(directory + '/TLE-' + version + '-TEST-import.json', installer);
  const runtimeArtifacts = await buildRuntimeArtifacts({ root: ROOT, write: true });
  return { source, notes, runtimeArtifacts };
}

function commitCandidateArtifacts(version) {
  git('add', 'development/core/TLE-v3.js', 'development/organizer/TLE.js', 'test-releases/v' + version, 'runtime/packages');
  git('commit', '-m', 'release(test): stage Core v' + version + ' artifacts');
  const commit = git('rev-parse', 'HEAD');
  git('push', '-u', 'origin', 'HEAD');
  return commit;
}

async function commitCandidateManifest(base, version, source, sourceCommit, notes, runtimeArtifacts = null) {
  const stableVersion = json('channels/stable.json').latest_version;
  const manifest = buildTestManifest(base, version, source, sourceCommit, notes, stableVersion);
  const artifacts = runtimeArtifacts || await buildRuntimeArtifacts({ root: ROOT, write: false });
  const runtimeFeed = createTestPackageManifest(json('runtime/packages.json'), artifacts, sourceCommit, version);
  verifyPinnedArtifacts(runtimeFeed, readPinnedGitSource);
  writeJson('channels/test.json', manifest);
  writeJson(RUNTIME_PACKAGE_FEED_PATH, runtimeFeed);
  git('add', 'channels/test.json', RUNTIME_PACKAGE_FEED_PATH);
  git('commit', '-m', 'release(test): pin Core v' + version + ' and Runtime package feeds');
  git('push', '-u', 'origin', 'HEAD');
  return manifest;
}

function syncCompatibilityFeed(manifest) {
  fetchRefs();
  const tempRoot = mkdtempSync(join(tmpdir(), 'tle-test-feed-sync-'));
  const worktree = join(tempRoot, 'compat');
  try {
    git('worktree', 'add', '--detach', worktree, 'origin/' + COMPAT_BRANCH);
    const corePath = join(worktree, 'channels/test.json');
    const currentCore = JSON.parse(readFileSync(corePath, 'utf8'));
    const selectedCore = chooseTestManifest(currentCore, manifest);
    assert.equal(selectedCore.release.sha256, manifest.release.sha256,
      'Compatibility feed already has a different Test release; refusing to overwrite it.');
    const coreOrder = compareVersions(manifest.latest_version, currentCore.latest_version);
    const needsCoreRepin = coreOrder === 0 &&
      manifest.release.source_commit !== currentCore.release.source_commit;
    const needsLoaderRepin = selectedCore.loader_release.version !== currentCore.loader_release.version
      || selectedCore.loader_release.sha256 !== currentCore.loader_release.sha256
      || selectedCore.minimum_loader_version !== currentCore.minimum_loader_version
      || selectedCore.recommended_loader_version !== currentCore.recommended_loader_version;
    if (coreOrder > 0 || needsCoreRepin || needsLoaderRepin) {
      writeFileSync(corePath, JSON.stringify(selectedCore, null, 2) + '\n');
      gitAt(worktree, 'add', 'channels/test.json');
      gitAt(worktree, 'commit', '-m', 'release(test): publish Core v' + manifest.latest_version + ' compatibility feed');
    }

    const candidateRuntime = validateRuntimePackageManifest(json(RUNTIME_PACKAGE_FEED_PATH));
    assert.equal(candidateRuntime.version, manifest.latest_version,
      'Test Runtime package feed must match the Test Core candidate version.');
    const runtimePath = join(worktree, RUNTIME_PACKAGE_FEED_PATH);
    const currentRuntime = existsSync(runtimePath)
      ? JSON.parse(readFileSync(runtimePath, 'utf8')) : null;
    const selectedRuntime = chooseRuntimePackageManifest(currentRuntime, candidateRuntime);
    assert.equal(selectedRuntime.version, candidateRuntime.version,
      'A newer Test Runtime package feed already exists; refusing to publish an older candidate.');
    if (JSON.stringify(currentRuntime) !== JSON.stringify(selectedRuntime)) {
      mkdirSync(dirname(runtimePath), { recursive: true });
      writeFileSync(runtimePath, JSON.stringify(selectedRuntime, null, 2) + '\n');
      gitAt(worktree, 'add', RUNTIME_PACKAGE_FEED_PATH);
      gitAt(worktree, 'commit', '-m', 'release(test): publish Runtime package feed v' + selectedRuntime.version);
    }

    syncTestFeedCompat({ cwd: worktree, mainRef: 'origin/main' });

    const releaseHistory = writeTestReleaseHistory({
      root: ROOT, worktree, packageId: 'core', version: manifest.latest_version, title: 'TLE',
    });
    if (releaseHistory.changed) {
      gitAt(worktree, 'add', TEST_HISTORY_PATH);
      gitAt(worktree, 'commit', '-m', 'release(test): publish update history for Core v' + manifest.latest_version);
    }
    gitAt(worktree, 'push', 'origin', 'HEAD:refs/heads/' + COMPAT_BRANCH);
  } finally {
    try { git('worktree', 'remove', '--force', worktree); } catch {}
    rmSync(tempRoot, { recursive: true, force: true });
  }
}

async function fetchText(url) {
  const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000) });
  assert.ok(response.ok, url + ': HTTP ' + response.status);
  return response.text();
}

async function verifyRemoteFeed(manifest) {
  const remoteUrl = RAW + COMPAT_BRANCH + '/channels/test.json?_tle=' + Date.now();
  const remoteManifest = validateTestManifest(JSON.parse(await fetchText(remoteUrl)), 'Remote compatibility feed');
  assert.equal(remoteManifest.latest_version, manifest.latest_version);
  assert.equal(remoteManifest.release.sha256, manifest.release.sha256);
  assert.equal(remoteManifest.release.size_bytes, manifest.release.size_bytes);
  assert.equal(remoteManifest.loader_release.version, manifest.loader_release.version,
    'Remote compatibility feed Test Loader version mismatch');
  assert.equal(remoteManifest.loader_release.sha256, manifest.loader_release.sha256,
    'Remote compatibility feed Test Loader hash mismatch');
  assert.equal(remoteManifest.loader_release.size_bytes, manifest.loader_release.size_bytes,
    'Remote compatibility feed Test Loader byte length mismatch');
  const remoteLoaderSource = await fetchText(remoteManifest.loader_release.source_url);
  assert.equal(Buffer.byteLength(remoteLoaderSource, 'utf8'), remoteManifest.loader_release.size_bytes,
    'Remote Test Loader byte length mismatch');
  assert.equal(createHash('sha256').update(remoteLoaderSource, 'utf8').digest('hex'),
    remoteManifest.loader_release.sha256, 'Remote Test Loader SHA-256 mismatch');
  const remoteInstallerUrl = 'https://raw.githubusercontent.com/' + REPO + '/'
    + remoteManifest.loader_release.installer_commit + '/' + remoteManifest.loader_release.installer_path;
  const remoteInstaller = JSON.parse(await fetchText(remoteInstallerUrl));
  assert.equal(remoteInstaller.content, remoteLoaderSource, 'Remote Test Loader installer content mismatch');
  const remoteHistory = JSON.parse(await fetchText(RAW + COMPAT_BRANCH + '/' + TEST_HISTORY_PATH + '?_tle=' + Date.now()));
  assert.equal(remoteHistory.channel, 'test');
  assert.ok(remoteHistory.releases.some(item => item.id === 'core@' + manifest.latest_version),
    'Public release history must include the published Core');
  const remoteSource = await fetchText(remoteManifest.release.source_url);
  assert.equal(Buffer.byteLength(remoteSource, 'utf8'), remoteManifest.release.size_bytes);
  assert.equal(createHash('sha256').update(remoteSource, 'utf8').digest('hex'), remoteManifest.release.sha256);

  const runtimeUrl = RAW + COMPAT_BRANCH + '/' + RUNTIME_PACKAGE_FEED_PATH + '?_tle=' + Date.now();
  const remoteRuntime = validateRuntimePackageManifest(
    JSON.parse(await fetchText(runtimeUrl)),
    'Remote Test Runtime package feed',
  );
  const localRuntime = validateRuntimePackageManifest(json(RUNTIME_PACKAGE_FEED_PATH));
  assert.equal(remoteRuntime.version, manifest.latest_version);
  assert.equal(remoteRuntime.version, localRuntime.version);
  assert.deepEqual(
    remoteRuntime.packages.map(item => [item.id, item.version, item.sha256, item.size_bytes]),
    localRuntime.packages.map(item => [item.id, item.version, item.sha256, item.size_bytes]),
  );
  for (const record of remoteRuntime.packages) {
    const source = await fetchText(record.source_url);
    assert.equal(Buffer.byteLength(source, 'utf8'), record.size_bytes,
      'Remote Runtime package byte length mismatch: ' + record.id);
    assert.equal(createHash('sha256').update(source, 'utf8').digest('hex'), record.sha256,
      'Remote Runtime package SHA-256 mismatch: ' + record.id);
  }
}

// The artifact push may succeed before the first checkpoint is recorded.
// Check the original tree so later files cannot hide a partial artifact push.
export function assertRecoverableRuntimeArtifacts(runtimeManifest, committedPaths) {
  const packages = selectManagedPackages(runtimeManifest);
  for (const { id, version } of packages) {
    const path = `runtime/packages/${id}/v${version}/${id}.js`;
    assert.ok(committedPaths.has(path), 'Artifact commit is missing Runtime package ' + id + '@' + version);
  }
  return packages.length;
}

function artifactCheckpointItems(count) {
  return ['Core source built', count + ' immutable Runtime feature package artifacts, Test source, installer and changelog committed and pushed'];
}

function recoverUncheckpointedArtifactCommit() {
  const checkpointPath = join(ROOT, 'development/WORK-STATE.json');
  const existing = existsSync(checkpointPath) ? JSON.parse(readFileSync(checkpointPath, 'utf8')) : null;
  const history = git('log', '--format=%H%x09%s').split('\n').map(line => {
    const [sha, ...parts] = line.split('\t');
    return { sha, version: parseArtifactCommitMessage(parts.join('\t')) };
  });
  const currentTestVersion = json('channels/test.json').latest_version;
  const developmentVersion = json('runtime/packages.json').packages.find(item => item.id === 'core')?.version;
  const candidateVersion = developmentVersion && compareVersions(developmentVersion, currentTestVersion) > 0
    ? developmentVersion : null;
  const artifactEntry = findRecoverableArtifactCommit(history, existing, candidateVersion);
  if (!artifactEntry) return;
  git('merge-base', '--is-ancestor', artifactEntry.sha, 'HEAD');
  const version = artifactEntry.version;
  if (existing?.task_id === 'test-release-v' + version && isArtifactReleaseCheckpoint(existing)) return;
  const sourcePath = 'test-releases/v' + version + '/TLE.js';
  const changelogPath = 'test-releases/v' + version + '/CHANGELOG.md';
  assert.ok(existsSync(join(ROOT, sourcePath)), 'Artifact commit message found but its Core source is missing.');
  assert.ok(existsSync(join(ROOT, changelogPath)), 'Artifact commit message found but its changelog is missing.');
  const committedPaths = new Set(git('ls-tree', '-r', '--name-only', artifactEntry.sha, '--', 'runtime/packages').split('\n'));
  const packageCount = assertRecoverableRuntimeArtifacts(json('runtime/packages.json'), committedPaths);
  const manifestSourceCommit = git('rev-parse', 'HEAD');
  git('push', '-u', 'origin', 'HEAD');
  checkpointRelease(version, 'artifacts-pushed', 'in-progress',
    artifactCheckpointItems(packageCount),
    ['Pinned Test manifest', 'Full regression', 'Compatibility feed', 'Remote byte verification'],
    'Create and push the Test manifest pinned to source commit ' + manifestSourceCommit +
      ', which contains immutable artifact commit ' + artifactEntry.sha + '.');
}

async function resumeManifestAfterArtifactCommit() {
  const checkpointPath = join(ROOT, 'development/WORK-STATE.json');
  if (!existsSync(checkpointPath)) return;
  const checkpoint = JSON.parse(readFileSync(checkpointPath, 'utf8'));
  if (!isArtifactReleaseCheckpoint(checkpoint)) return;
  assert.equal(checkpoint.branch, git('branch', '--show-current'),
    'Interrupted Test release checkpoint belongs to a different branch. Refusing to resume it here.');
  git('merge-base', '--is-ancestor', checkpoint.recorded_at_commit, 'HEAD');
  const version = checkpoint.task_id.slice('test-release-v'.length);
  const sourcePath = 'test-releases/v' + version + '/TLE.js';
  const changelogPath = 'test-releases/v' + version + '/CHANGELOG.md';
  assert.ok(existsSync(join(ROOT, sourcePath)), 'Artifact checkpoint exists but the immutable Core source is missing.');
  assert.ok(existsSync(join(ROOT, changelogPath)), 'Artifact checkpoint exists but its changelog is missing.');
  const source = read(sourcePath);
  const notes = read(changelogPath).replace(/^# v[^\n]*\n*/, '').trim();
  assert.ok(notes, 'Cannot resume Test release without its original changelog notes.');
  let manifest = json('channels/test.json');
  if (manifest.latest_version !== version) {
    const compatibility = JSON.parse(git('show', 'origin/' + COMPAT_BRANCH + ':channels/test.json'));
    const baseline = chooseTestManifest(manifest, compatibility);
    const stableVersion = json('channels/stable.json').latest_version;
    const developmentVersion = json('runtime/packages.json').packages.find(item => item.id === 'core')?.version;
    assert.ok(developmentVersion, 'Cannot determine the Core API v3 development version while resuming.');
    assert.ok(compareVersions(version, baseline.latest_version) > 0,
      'Resumed Test candidate must be newer than the current Test feed.');
    assert.ok(compareVersions(version, stableVersion) > 0,
      'Resumed Test candidate must remain newer than Stable Core.');
    assert.ok(compareVersions(version, developmentVersion) >= 0,
      'Resumed Test candidate must match or exceed the already-built Development Core version.');
    const runtimeArtifacts = await buildRuntimeArtifacts({ root: ROOT, write: false });
    manifest = await commitCandidateManifest(
      baseline, version, source, checkpoint.recorded_at_commit, notes, runtimeArtifacts,
    );
  }
  verifyCandidateCommit(manifest);
  checkpointRelease(version, 'manifest-pushed', 'in-progress',
    ['Core source built', 'Immutable Test artifacts committed and pushed', 'Pinned Test manifest committed and pushed'],
    ['Full regression', 'Compatibility feed', 'Remote byte verification'],
    'Run the full regression suite and local Test channel verifier.');
}

async function syncExistingCandidate() {
  const branch = assertFeatureBranch();
  fetchRefs();
  assertReleaseBranchBase(branch);
  const priorCheckpoint = existsSync(join(ROOT, 'development/WORK-STATE.json'))
    ? JSON.parse(read('development/WORK-STATE.json'))
    : null;
  if (priorCheckpoint?.task_id?.startsWith('test-release-v')
    && priorCheckpoint.status === 'complete' && priorCheckpoint.phase === 'remote-verified'
    && priorCheckpoint.branch === git('branch', '--show-current')) {
    console.log('Test release v' + priorCheckpoint.task_id.slice('test-release-v'.length) + ' is already complete and remotely verified.');
    return;
  }
  recoverUncheckpointedArtifactCommit();
  await resumeManifestAfterArtifactCommit();
  const manifest = json('channels/test.json');
  verifyCandidateCommit(manifest);
  const compatibility = JSON.parse(git('show', 'origin/' + COMPAT_BRANCH + ':channels/test.json'));
  assert.ok(compareVersions(compatibility.latest_version, manifest.latest_version) <= 0,
    'The compatibility Test feed is newer than the staged candidate; refusing to resume an obsolete release.');
  const previousTestVersion = compareVersions(compatibility.latest_version, manifest.latest_version) < 0
    ? compatibility.latest_version : null;
  runCandidateTests(previousTestVersion);
  run(process.execPath, ['loader/verify-test-channel.mjs']);
  checkpointRelease(manifest.latest_version, 'local-regression-passed', 'in-progress',
    ['Candidate source and immutable artifact commit verified', 'Full npm test passed', 'Local Test channel verification passed'],
    ['Compatibility feed synchronization', 'Remote byte verification', 'Remote Loader verification'],
    'Synchronize the Test Loader 0.3.14 compatibility feed and verify the immutable remote source bytes.');
  git('push', '-u', 'origin', 'HEAD');
  syncCompatibilityFeed(manifest);
  checkpointRelease(manifest.latest_version, 'compatibility-feed-pushed', 'in-progress',
    ['Candidate source and immutable artifact commit verified', 'Full npm test passed', 'Local Test channel verification passed', 'Compatibility feed pushed'],
    ['Remote byte verification', 'Remote Loader verification'],
    'Verify the remote Test manifest, SHA-256, UTF-8 byte length and Loader channel.');
  await verifyRemoteFeed(manifest);
  run(process.execPath, ['loader/verify-test-channel.mjs', '--remote']);
  checkpointRelease(manifest.latest_version, 'remote-verified', 'complete',
    ['Candidate source and immutable artifact commit verified', 'Full npm test passed', 'Local Test channel verification passed', 'Compatibility feed pushed', 'Remote SHA-256 and byte length verified', 'Remote Loader verification passed'],
    [],
    'Open or update the feature PR; do not promote Stable until required host acceptance is complete.');
  console.log('Test Core v' + manifest.latest_version + ' is pinned, remotely verified and available through Test Loader 0.3.14.');
}

async function publishTestLoader() {
  assertFeatureBranch();
  fetchRefs();
  const manifest = validateTestManifest(json('channels/test.json'), 'Local Test manifest');
  const compatibility = validateTestManifest(
    JSON.parse(git('show', 'origin/' + COMPAT_BRANCH + ':channels/test.json')),
    'Compatibility Test manifest',
  );
  assert.equal(manifest.latest_version, compatibility.latest_version,
    'Test Loader-only publication must not change the Core version.');
  assert.equal(manifest.release.sha256, compatibility.release.sha256,
    'Test Loader-only publication must preserve the current immutable Core bytes.');
  assert.equal(manifest.release.source_commit, compatibility.release.source_commit,
    'Test Loader-only publication must preserve the current Core source pin.');
  assert.ok(compareVersions(manifest.loader_release.version, compatibility.loader_release.version) >= 0,
    'The local Test manifest cannot be older than the compatibility feed Loader.');

  let nextManifest = manifest;
  let loaderRelease = manifest.loader_release;
  if (loaderRelease.version !== '0.3.14') {
    loaderRelease = buildTestLoaderRelease();
    assert.equal(loaderRelease.version, '0.3.14', 'Unexpected Test Loader candidate version.');
    assert.ok(compareVersions(loaderRelease.version, manifest.loader_release.version) > 0,
      'Test Loader-only publication must advance the immutable Loader version.');
    assert.ok(compareVersions(loaderRelease.version, compatibility.loader_release.version) > 0,
      'Test Loader candidate must be newer than the compatibility feed Loader.');
    assert.ok(compareVersions(loaderRelease.version, manifest.minimum_loader_version) >= 0,
      'The recommended Loader must satisfy the existing minimum compatible Loader version.');
    const source = read(loaderRelease.source_path);
    const installer = JSON.parse(read(loaderRelease.installer_path));
    assert.equal(installer.enabled, false, 'Test Loader installer must remain disabled by default.');
    assert.equal(installer.content, source, 'Test Loader installer must contain the exact candidate source.');
    assert.equal(createHash('sha256').update(source, 'utf8').digest('hex'), loaderRelease.sha256);
    assert.equal(Buffer.byteLength(source, 'utf8'), loaderRelease.size_bytes);
    nextManifest = validateTestManifest({
      ...manifest,
      recommended_loader_version: loaderRelease.version,
      loader_release: loaderRelease,
    }, 'Test Loader-only candidate manifest');

    writeJson('channels/test.json', nextManifest);
    git('add', 'channels/test.json');
    git('commit', '-m', 'release(test): recommend Test Loader v' + loaderRelease.version);
    git('push', '-u', 'origin', 'HEAD');
  } else {
    // Resume after an interrupted compatibility-feed push without changing the
    // already-pinned immutable source commit or creating a second manifest commit.
    const source = read(loaderRelease.source_path);
    const installerSource = read(loaderRelease.installer_path);
    assert.equal(readPinnedGitSource(loaderRelease.source_commit, loaderRelease.source_path), source,
      'Pinned Test Loader source must remain byte-identical while resuming.');
    assert.equal(readPinnedGitSource(loaderRelease.installer_commit, loaderRelease.installer_path), installerSource,
      'Pinned Test Loader installer must remain byte-identical while resuming.');
    const installer = JSON.parse(installerSource);
    assert.equal(installer.enabled, false, 'Test Loader installer must remain disabled by default.');
    assert.equal(installer.content, source, 'Test Loader installer must contain the exact pinned source.');
    assert.equal(createHash('sha256').update(source, 'utf8').digest('hex'), loaderRelease.sha256);
    assert.equal(Buffer.byteLength(source, 'utf8'), loaderRelease.size_bytes);
  }

  // Validate the complete repository contract and the focused Loader lifecycle
  // before changing the public compatibility feed. This path does not rebuild Core.
  run(process.execPath, ['scripts/test.mjs']);
  run(process.execPath, ['scripts/test-runtime-scope.mjs', 'loader']);
  run(process.execPath, ['loader/verify-test-channel.mjs']);
  syncCompatibilityFeed(nextManifest);
  await verifyRemoteFeed(nextManifest);
  run(process.execPath, ['loader/verify-test-channel.mjs', '--remote']);
  console.log('Test Loader v' + loaderRelease.version
    + ' is pinned and remotely verified. Minimum compatible Loader remains v'
    + nextManifest.minimum_loader_version + '; Core and Bootstrap are unchanged.');
}

async function publish(version, notesPath) {
  const branch = assertFeatureBranch();
  fetchRefs();
  assertReleaseBranchBase(branch);
  const local = json('channels/test.json');
  const compatibility = JSON.parse(git('show', 'origin/' + COMPAT_BRANCH + ':channels/test.json'));
  const baseline = chooseTestManifest(local, compatibility);
  const publishedRuntime = validateRuntimePackageManifest(
    JSON.parse(git('show', 'origin/' + COMPAT_BRANCH + ':' + RUNTIME_PACKAGE_FEED_PATH)),
    'Published Test Runtime package feed',
  );
  // Check the source catalog before creating immutable artifacts. The final
  // compatibility sync checks the latest live manifest again before pushing.
  assertRuntimePackageVersionsDoNotRegress(publishedRuntime, json('runtime/packages.json'));
  const { source, notes, runtimeArtifacts } = await stageCandidate(version, notesPath, baseline);
  const artifactCommit = commitCandidateArtifacts(version);
  checkpointRelease(version, 'artifacts-pushed', 'in-progress',
    artifactCheckpointItems(runtimeArtifacts.length),
    ['Pinned Test manifest', 'Full regression', 'Compatibility feed', 'Remote byte verification'],
    'Create and push the Test manifest pinned to the immutable artifact commit ' + artifactCommit + '.');
  const manifest = await commitCandidateManifest(baseline, version, source, artifactCommit, notes, runtimeArtifacts);
  verifyCandidateCommit(manifest);
  checkpointRelease(version, 'manifest-pushed', 'in-progress',
    ['Core source built', 'Immutable Test artifacts committed and pushed', 'Manifest pinned to the immutable source commit and pushed'],
    ['Full regression', 'Compatibility feed', 'Remote byte verification'],
    'Run the full regression suite and local Test channel verifier.');
  runCandidateTests(baseline.latest_version);
  run(process.execPath, ['loader/verify-test-channel.mjs']);
  checkpointRelease(version, 'local-regression-passed', 'in-progress',
    ['Core source built', 'Immutable Test artifacts committed and pushed', 'Pinned Test manifest committed and pushed', 'Full npm test passed', 'Local Test channel verification passed'],
    ['Compatibility feed', 'Remote byte verification', 'Remote Loader verification'],
    'Synchronize the Test Loader 0.3.14 compatibility feed.');
  syncCompatibilityFeed(manifest);
  checkpointRelease(version, 'compatibility-feed-pushed', 'in-progress',
    ['Core source built', 'Immutable Test artifacts committed and pushed', 'Pinned Test manifest committed and pushed', 'Full npm test passed', 'Local Test channel verification passed', 'Compatibility feed pushed'],
    ['Remote byte verification', 'Remote Loader verification'],
    'Verify the remote Test manifest, SHA-256, UTF-8 byte length and Loader channel.');
  await verifyRemoteFeed(manifest);
  run(process.execPath, ['loader/verify-test-channel.mjs', '--remote']);
  checkpointRelease(version, 'remote-verified', 'complete',
    ['Core source built', 'Immutable Test artifacts committed and pushed', 'Pinned Test manifest committed and pushed', 'Full npm test passed', 'Local Test channel verification passed', 'Compatibility feed pushed', 'Remote SHA-256 and byte length verified', 'Remote Loader verification passed'],
    [],
    'Open or update the feature PR; do not promote Stable until required host acceptance is complete.');
  console.log('Published Test Core v' + version + ' to the Test Loader 0.3.14 compatibility feed. Stable and Bootstrap were not changed.');
}

async function main() {
  const [first, second] = process.argv.slice(2);
  if (first === 'loader') return publishTestLoader();
  if (first === 'sync' || first === 'resume') return syncExistingCandidate();
  if (first === 'resolve-action') {
    assert.match(second || '', versionRE, 'resolve-action requires a valid Test Core version.');
    const requestedAction = process.argv[4] || 'publish';
    const checkpointPath = join(ROOT, 'development/WORK-STATE.json');
    const checkpoint = existsSync(checkpointPath)
      ? JSON.parse(readFileSync(checkpointPath, 'utf8'))
      : null;
    const commitMessages = git('log', '--format=%s').split('\n');
    const mode = shouldResumeTestRelease({
      action: requestedAction,
      version: second,
      manifest: json('channels/test.json'),
      checkpoint,
      commitMessages,
    }) ? 'resume' : 'publish';
    console.log(mode);
    return mode;
  }
  assert.ok(first && second, 'Usage: npm run release:test -- X.Y.Z notes.md  |  npm run release:test -- resume');
  return publish(first, second);
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath && fileURLToPath(import.meta.url) === invokedPath) {
  await main();
}
