import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { validateModuleTestRegistry } from './test-module.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'jerinmiss620-web/Tavern-Layout-Engine';
const RAW = 'https://raw.githubusercontent.com/' + REPO + '/';
const MANIFEST_PATH = 'modules/test.json';
const REGISTRY_PATH = 'development/module-test-registry.json';
const VERSION_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

const read = relative => readFileSync(path.join(ROOT, relative), 'utf8');
const readJson = relative => JSON.parse(read(relative));
const writeJson = (relative, value) => writeFileSync(path.join(ROOT, relative), JSON.stringify(value, null, 2) + '\n');
const gitRaw = (...args) => execFileSync('git', args, {
  cwd: ROOT,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
});
const git = (...args) => gitRaw(...args).trim();
const run = (command, args) => execFileSync(command, args, { cwd: ROOT, stdio: 'inherit' });

export function compareModuleVersions(left, right) {
  assert.match(String(left), VERSION_RE, 'Invalid current module version');
  assert.match(String(right), VERSION_RE, 'Invalid new module version');
  const a = left.split('.').map(Number);
  const b = right.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

export function createUpdatedModuleEntry(currentEntry, { version, sourceCommit, source }) {
  assert.ok(currentEntry && typeof currentEntry.id === 'string', 'Current module entry is required.');
  assert.match(version || '', VERSION_RE, 'Module release version must use X.Y.Z.');
  assert.ok(compareModuleVersions(version, currentEntry.version) > 0,
    'New module version must be higher than the current Test version ' + currentEntry.version + '.');
  assert.match(sourceCommit || '', /^[a-f0-9]{40}$/, 'Module source commit must be a full immutable SHA.');
  assert.ok(typeof source === 'string' && source.trim(), 'Pinned module source must not be empty.');
  assert.ok(typeof currentEntry.source_path === 'string' && currentEntry.source_path.startsWith('modules/src/'),
    'Module source_path must point inside modules/src/.');

  const bytes = Buffer.from(source, 'utf8');
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  assert.notEqual(sha256, currentEntry.sha256,
    'The source bytes are unchanged from the current Test pin; no module release is necessary.');
  assert.notEqual(sourceCommit, currentEntry.source_commit,
    'The source commit is unchanged from the current Test pin; no module release is necessary.');

  return {
    ...currentEntry,
    version,
    source_commit: sourceCommit,
    source_url: RAW + sourceCommit + '/' + currentEntry.source_path,
    sha256,
    size_bytes: bytes.byteLength,
  };
}

export function updateTestModuleManifest(manifest, moduleId, updatedEntry) {
  assert.ok(manifest && manifest.schema_version === 1 && manifest.channel === 'test',
    'Expected a schema v1 Test module manifest.');
  assert.ok(Array.isArray(manifest.modules), 'Test module manifest must contain a modules array.');
  const matches = manifest.modules.filter(entry => entry.id === moduleId);
  assert.equal(matches.length, 1, 'Expected exactly one Test manifest entry for ' + moduleId + '.');
  assert.equal(updatedEntry.id, moduleId, 'Updated entry id cannot change.');

  const next = {
    ...manifest,
    modules: manifest.modules.map(entry => entry.id === moduleId ? updatedEntry : entry),
  };
  const beforeOtherEntries = manifest.modules.filter(entry => entry.id !== moduleId);
  const afterOtherEntries = next.modules.filter(entry => entry.id !== moduleId);
  assert.deepEqual(afterOtherEntries, beforeOtherEntries, 'A module release must not modify unrelated module pins.');
  const { modules: _beforeModules, ...beforeTopLevel } = manifest;
  const { modules: _afterModules, ...afterTopLevel } = next;
  assert.deepEqual(afterTopLevel, beforeTopLevel, 'A module release must not modify Test manifest channel metadata.');
  return next;
}

function fetchMain() {
  git('fetch', 'origin', '+refs/heads/main:refs/remotes/origin/main');
}

function expectedBranch(moduleId, version) {
  return 'release/module-test-' + moduleId + '-' + version;
}

function switchOrCreateReleaseBranch(branchName) {
  const current = git('branch', '--show-current');
  if (current === branchName) return;
  assert.equal(current, 'main',
    'Start a module Test release from main or resume on its exact release branch. Current branch: ' + current);
  assert.equal(git('status', '--porcelain'), '',
    'Working tree must be clean before creating a module release branch.');

  if (git('branch', '--list', branchName)) {
    git('switch', branchName);
    return;
  }

  try {
    git('fetch', 'origin', '+refs/heads/' + branchName + ':refs/remotes/origin/' + branchName);
    git('switch', '--track', '-c', branchName, 'origin/' + branchName);
  } catch {
    git('switch', '-c', branchName, 'origin/main');
  }
}

function assertReleaseBranch(branchName) {
  assert.equal(git('branch', '--show-current'), branchName,
    'Module release must run on its dedicated release branch.');
  assert.equal(git('remote', 'get-url', 'origin').replace(/\.git$/, ''),
    'https://github.com/' + REPO, 'Unexpected origin repository.');
  git('merge-base', '--is-ancestor', 'origin/main', 'HEAD');
  const changed = git('diff', '--name-only', 'origin/main...HEAD').split('\n').filter(Boolean);
  assert.ok(changed.every(file => file === MANIFEST_PATH),
    'Module release branch may change only ' + MANIFEST_PATH + '. Found: ' + changed.join(', '));
  const status = git('status', '--porcelain').split('\n').filter(Boolean);
  assert.ok(status.every(line => line.slice(3) === MANIFEST_PATH),
    'Module release may have no uncommitted changes except ' + MANIFEST_PATH + '.');
}

function resolveModule(moduleId, manifest) {
  const registry = readJson(REGISTRY_PATH);
  const registered = validateModuleTestRegistry({ registry, manifest, root: ROOT });
  const module = registered.find(entry => entry.id === moduleId);
  assert.ok(module, 'Module ' + moduleId + ' has no focused test registry entry; refusing to publish without independent tests.');
  const manifestEntry = manifest.modules.find(entry => entry.id === moduleId);
  assert.ok(manifestEntry, 'Module ' + moduleId + ' is absent from modules/test.json.');
  return { module, manifestEntry };
}

function getLatestMainSource(moduleEntry) {
  const sourceCommit = git('log', '-1', '--format=%H', 'origin/main', '--', moduleEntry.source_path);
  assert.match(sourceCommit, /^[a-f0-9]{40}$/, 'Could not find an immutable main commit for ' + moduleEntry.source_path);
  git('merge-base', '--is-ancestor', sourceCommit, 'origin/main');
  const source = gitRaw('show', sourceCommit + ':' + moduleEntry.source_path);
  assert.ok(source.trim(), 'Main source is empty: ' + moduleEntry.source_path);
  return { sourceCommit, source };
}

async function verifyRemoteManifestEntry(expectedEntry) {
  const url = 'https://raw.githubusercontent.com/' + REPO + '/main/' + MANIFEST_PATH
    + '?cacheBust=' + Date.now();
  const response = await fetch(url, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200, 'Could not fetch the published Test module manifest.');
  const manifest = JSON.parse(await response.text());
  assert.equal(manifest.channel, 'test', 'Remote manifest is not the Test channel.');
  const matches = manifest.modules.filter(entry => entry.id === expectedEntry.id);
  assert.equal(matches.length, 1, 'Published Test manifest must contain exactly one ' + expectedEntry.id + ' entry.');
  const remoteEntry = matches[0];
  for (const field of ['version', 'source_commit', 'source_url', 'sha256', 'size_bytes']) {
    assert.equal(remoteEntry[field], expectedEntry[field],
      'Published Test manifest differs from the local pin: ' + expectedEntry.id + '.' + field);
  }
}

async function verifyRemoteModule(entry) {
  const response = await fetch(entry.source_url, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200, entry.id + ': immutable source fetch failed (' + response.status + ').');
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.byteLength, entry.size_bytes, entry.id + ': remote UTF-8 byte size mismatch.');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256,
    entry.id + ': remote SHA-256 mismatch.');
}

function commitMessage(moduleId, version) {
  return 'release(module): publish ' + moduleId + '@' + version + ' to Test';
}

function runModuleChecks(moduleId) {
  run(process.execPath, ['scripts/test-module.mjs', moduleId]);
  run(process.execPath, ['loader/verify-test-channel.mjs']);
}

async function prepare(moduleId, version) {
  assert.match(moduleId || '', /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/, 'Invalid module id.');
  assert.match(version || '', VERSION_RE, 'Usage: npm run release:module:test -- test <module-id> <X.Y.Z>.');
  fetchMain();
  const baseManifest = JSON.parse(git('show', 'origin/main:' + MANIFEST_PATH));
  const { module, manifestEntry } = resolveModule(moduleId, baseManifest);
  const { sourceCommit, source } = getLatestMainSource(manifestEntry);
  const updatedEntry = createUpdatedModuleEntry(manifestEntry, { version, sourceCommit, source });
  const expectedManifest = updateTestModuleManifest(baseManifest, moduleId, updatedEntry);

  const branchName = expectedBranch(moduleId, version);
  switchOrCreateReleaseBranch(branchName);
  assertReleaseBranch(branchName);
  const workingManifest = readJson(MANIFEST_PATH);

  if (JSON.stringify(workingManifest) !== JSON.stringify(expectedManifest)) {
    assert.deepEqual(workingManifest, baseManifest,
      'An interrupted release may only leave the exact expected Test manifest edit; refusing to overwrite other changes.');
    writeJson(MANIFEST_PATH, expectedManifest);
  }

  assert.deepEqual(readJson(MANIFEST_PATH), expectedManifest, 'Prepared Test manifest differs from the expected single-module update.');
  runModuleChecks(moduleId);
  await verifyRemoteModule(updatedEntry);

  const message = commitMessage(moduleId, version);
  const lastMessage = git('show', '-s', '--format=%s', 'HEAD');
  if (lastMessage !== message) {
    const staged = git('diff', '--name-only').split('\n').filter(Boolean);
    assert.deepEqual(staged, [MANIFEST_PATH], 'Only the Test module manifest may be modified.');
    git('add', '--', MANIFEST_PATH);
    const stagedFiles = git('diff', '--cached', '--name-only').split('\n').filter(Boolean);
    assert.deepEqual(stagedFiles, [MANIFEST_PATH], 'Only the Test module manifest may be committed.');
    git('commit', '-m', message);
  }

  assertReleaseBranch(branchName);
  git('push', '-u', 'origin', 'HEAD');
  console.log('Prepared ' + moduleId + '@' + version + ' for the Test module channel.');
  console.log('Only modules/test.json changed. Core, channels/test.json, Stable manifest, Loader and Bootstrap were not rebuilt or versioned.');
  console.log('Open the manifest-only PR: https://github.com/' + REPO + '/compare/main...' + encodeURIComponent(branchName) + '?expand=1');
  return { branch: branchName, entry: updatedEntry, module };
}

async function verify(moduleId) {
  assert.match(moduleId || '', /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/, 'Usage: npm run verify:module:test -- <module-id>.');
  const manifest = readJson(MANIFEST_PATH);
  const { module, manifestEntry } = resolveModule(moduleId, manifest);
  run(process.execPath, ['scripts/test-module.mjs', moduleId]);
  await verifyRemoteManifestEntry(manifestEntry);
  await verifyRemoteModule(manifestEntry);
  console.log('Verified ' + moduleId + '@' + manifestEntry.version + ' immutable Test source: ' + manifestEntry.source_commit);
  return { module, entry: manifestEntry };
}

async function main() {
  const [action, moduleId, version] = process.argv.slice(2);
  if (action === 'test' || action === 'resume') {
    await prepare(moduleId, version);
    return;
  }
  if (action === 'verify') {
    await verify(moduleId);
    return;
  }
  throw new Error('Usage: npm run release:module:test -- test <module-id> <X.Y.Z> | resume <module-id> <X.Y.Z> | verify <module-id>');
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    console.error('TLE module release: ' + error.message);
    process.exitCode = 1;
  }
}
