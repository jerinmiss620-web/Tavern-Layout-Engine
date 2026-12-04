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
const ID_RE = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const PERMISSION_RE = /^[a-z][a-z0-9-]*(?::[a-z][a-z0-9-]*){0,2}$/;
const MAX_MODULE_BYTES = 1024 * 1024;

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

export function validateTestModuleManifest(manifest) {
  assert.ok(manifest && typeof manifest === 'object' && !Array.isArray(manifest),
    'Test module manifest must be an object.');
  assert.equal(manifest.schema_version, 1, 'Unsupported Test module manifest schema.');
  assert.equal(manifest.project, 'Tavern Layout Engine', 'Unexpected Test module project.');
  assert.equal(manifest.channel, 'test', 'Module releases may update only the Test channel.');
  assert.ok(Number.isInteger(manifest.core_api_version) && manifest.core_api_version >= 1,
    'Test manifest Core API version is invalid.');
  assert.ok(Array.isArray(manifest.modules) && manifest.modules.length > 0 && manifest.modules.length <= 100,
    'Test manifest must contain 1–100 modules.');
  if (manifest.notes !== undefined) {
    assert.ok(typeof manifest.notes === 'string' && manifest.notes.length <= 1000,
      'Test manifest notes must be a string of at most 1000 characters.');
  }
  const byId = new Map();
  for (const entry of manifest.modules) {
    assert.ok(entry && typeof entry === 'object' && !Array.isArray(entry), 'Module manifest entry must be an object.');
    assert.match(entry.id || '', ID_RE, 'Invalid module id.');
    assert.ok(!byId.has(entry.id), 'Duplicate Test module id: ' + entry.id);
    byId.set(entry.id, entry);
    assert.ok(typeof entry.name === 'string' && entry.name.length >= 1 && entry.name.length <= 100,
      entry.id + ': invalid module name.');
    assert.match(entry.version || '', VERSION_RE, entry.id + ': invalid module SemVer.');
    assert.ok(Number.isInteger(entry.api_version) && entry.api_version >= 1
      && entry.api_version <= manifest.core_api_version, entry.id + ': incompatible Core API version.');
    assert.ok(Number.isInteger(entry.settings_schema_version) && entry.settings_schema_version >= 1,
      entry.id + ': invalid settings schema version.');
    assert.match(entry.source_commit || '', /^[a-f0-9]{40}$/, entry.id + ': invalid immutable source commit.');
    assert.ok(typeof entry.source_path === 'string'
      && /^modules\/src\/[A-Za-z0-9._/-]+\.js$/.test(entry.source_path)
      && !entry.source_path.includes('\\')
      && !entry.source_path.split('/').some(part => !part || part === '.' || part === '..'),
    entry.id + ': invalid module source path.');
    assert.equal(entry.source_url, RAW + entry.source_commit + '/' + entry.source_path,
      entry.id + ': immutable source URL does not match its Commit and path.');
    assert.match(entry.sha256 || '', /^[a-f0-9]{64}$/, entry.id + ': invalid SHA-256.');
    assert.ok(Number.isSafeInteger(entry.size_bytes) && entry.size_bytes >= 1
      && entry.size_bytes <= MAX_MODULE_BYTES, entry.id + ': module source exceeds the 1 MiB loader limit.');
    assert.ok(entry.parent_id === null || (typeof entry.parent_id === 'string' && ID_RE.test(entry.parent_id)),
      entry.id + ': invalid parent module id.');
    assert.ok(Array.isArray(entry.dependencies) && new Set(entry.dependencies).size === entry.dependencies.length
      && entry.dependencies.every(value => typeof value === 'string' && ID_RE.test(value) && value !== entry.id),
    entry.id + ': invalid module dependencies.');
    assert.ok(Array.isArray(entry.permissions) && new Set(entry.permissions).size === entry.permissions.length
      && entry.permissions.every(value => typeof value === 'string' && PERMISSION_RE.test(value)),
    entry.id + ': invalid module permissions.');
    assert.equal(typeof entry.enabled_by_default, 'boolean', entry.id + ': enabled_by_default must be boolean.');
  }
  const visited = new Set();
  const visiting = new Set();
  function visit(id) {
    if (visited.has(id)) return;
    assert.ok(!visiting.has(id), 'Test module manifest contains a dependency cycle at ' + id + '.');
    const entry = byId.get(id);
    assert.ok(entry, 'Test module manifest references missing module ' + id + '.');
    visiting.add(id);
    for (const reference of [entry.parent_id, ...entry.dependencies].filter(Boolean)) {
      assert.ok(byId.has(reference), entry.id + ' references missing module ' + reference + '.');
      visit(reference);
    }
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of byId.keys()) visit(id);
  return manifest;
}

export function assertRemoteTestManifestMatches(expectedManifest, remoteManifest) {
  validateTestModuleManifest(expectedManifest);
  validateTestModuleManifest(remoteManifest);
  assert.deepEqual(remoteManifest, expectedManifest,
    'Remote Test manifest differs from the locally verified immutable manifest.');
  return remoteManifest;
}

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
  assert.ok(typeof currentEntry.source_path === 'string'
    && /^modules\/src\/[A-Za-z0-9._/-]+\.js$/.test(currentEntry.source_path)
    && !currentEntry.source_path.includes('\\')
    && !currentEntry.source_path.split('/').some(part => !part || part === '.' || part === '..'),
  'Module source_path must be a normalized JavaScript file inside modules/src/.');
  assert.doesNotMatch(source, /^\s*import\s/m,
    'Remote module sources must be self-contained and cannot contain static imports.');
  const bytes = Buffer.from(source, 'utf8');
  assert.ok(bytes.byteLength >= 1 && bytes.byteLength <= MAX_MODULE_BYTES,
    'Module source must fit the Module Loader 1 MiB byte limit.');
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
  const currentEntry = matches[0];
  for (const field of [
    'id', 'name', 'api_version', 'settings_schema_version', 'source_path',
    'parent_id', 'dependencies', 'permissions', 'enabled_by_default',
  ]) {
    assert.deepEqual(updatedEntry[field], currentEntry[field],
      'A module-only Test release cannot change the module contract field ' + field + '.');
  }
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

async function verifyRemoteManifestEntry(expectedManifest, expectedEntry) {
  const url = 'https://raw.githubusercontent.com/' + REPO + '/main/' + MANIFEST_PATH
    + '?cacheBust=' + Date.now();
  const response = await fetch(url, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200, 'Could not fetch the published Test module manifest.');
  const manifest = validateTestModuleManifest(JSON.parse(await response.text()));
  assert.equal(manifest.channel, 'test', 'Remote manifest is not the Test channel.');
  assertRemoteTestManifestMatches(expectedManifest, manifest);
  const matches = manifest.modules.filter(entry => entry.id === expectedEntry.id);
  assert.equal(matches.length, 1, 'Published Test manifest must contain exactly one ' + expectedEntry.id + ' entry.');
  assert.deepEqual(matches[0], expectedEntry,
    'Published Test module entry differs from the exact local pin: ' + expectedEntry.id);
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
  run(process.execPath, ['tests/tle-module-manifest.test.mjs']);
  run(process.execPath, ['tests/tle-module-loader.test.mjs']);
  run(process.execPath, ['tests/tle-module-loader-bundle.test.mjs']);
  run(process.execPath, ['loader/verify-test-channel.mjs']);
}

async function prepare(moduleId, version) {
  assert.match(moduleId || '', /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/, 'Invalid module id.');
  assert.match(version || '', VERSION_RE, 'Usage: npm run release:module:test -- test <module-id> <X.Y.Z>.');
  fetchMain();
  const baseManifest = validateTestModuleManifest(JSON.parse(git('show', 'origin/main:' + MANIFEST_PATH)));
  const { module, manifestEntry } = resolveModule(moduleId, baseManifest);
  const { sourceCommit, source } = getLatestMainSource(manifestEntry);
  git('merge-base', '--is-ancestor', manifestEntry.source_commit, sourceCommit);
  const updatedEntry = createUpdatedModuleEntry(manifestEntry, { version, sourceCommit, source });
  const expectedManifest = validateTestModuleManifest(
    updateTestModuleManifest(baseManifest, moduleId, updatedEntry),
  );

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
  const manifest = validateTestModuleManifest(readJson(MANIFEST_PATH));
  const { module, manifestEntry } = resolveModule(moduleId, manifest);
  runModuleChecks(moduleId);
  await verifyRemoteManifestEntry(manifest, manifestEntry);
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
