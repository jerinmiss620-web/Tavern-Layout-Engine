import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

export const COMPAT_BRANCH = 'integration/phase-3.6.3-scroll-bottom-20261130';
const VERSION_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const REPO_RAW = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
export const RUNTIME_PACKAGE_FEED_PATH = 'channels/test-runtime-packages.json';

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function readOptionalGitJson(cwd, ref, path) {
  let raw;
  try { raw = git(cwd, 'show', ref + ':' + path); }
  catch { return null; }
  return JSON.parse(raw);
}

export function compareVersions(left, right) {
  assert.match(String(left), VERSION_RE, 'Invalid left Test version');
  assert.match(String(right), VERSION_RE, 'Invalid right Test version');
  const a = String(left).split('.').map(Number);
  const b = String(right).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

export function validateTestManifest(manifest, label = 'Test manifest') {
  assert.equal(manifest?.schema_version, 1, label + ': schema_version');
  assert.equal(manifest?.project, 'Tavern Layout Engine', label + ': project');
  assert.equal(manifest?.channel, 'test', label + ': channel');
  assert.match(manifest?.latest_version || '', VERSION_RE, label + ': latest_version');
  const release = manifest.release;
  assert.equal(release?.version, manifest.latest_version, label + ': release version');
  assert.equal(release?.source_path, 'test-releases/v' + release.version + '/TLE.js', label + ': source path');
  assert.match(release?.source_commit || '', /^[a-f0-9]{40}$/, label + ': source commit');
  assert.match(release?.sha256 || '', /^[a-f0-9]{64}$/, label + ': SHA-256');
  assert.ok(Number.isInteger(release?.size_bytes) && release.size_bytes > 0, label + ': byte size');
  assert.equal(release?.source_url, REPO_RAW + release.source_commit + '/' + release.source_path, label + ': immutable URL');
  const minimumLoader = String(manifest.minimum_loader_version || '');
  const pinnedLoader = String(manifest.loader_release?.version || '');
  const recommendedLoader = String(manifest.recommended_loader_version || minimumLoader);
  const supportedLoaders = ['0.3.8', '0.3.9', '0.3.10', '0.3.11', '0.3.12', '0.3.13', '0.3.14'];
  assert.ok(supportedLoaders.includes(minimumLoader), label + ': supported Test Loader minimum');
  assert.ok(supportedLoaders.includes(pinnedLoader), label + ': supported pinned Test Loader');
  assert.ok(compareVersions(pinnedLoader, minimumLoader) >= 0,
    label + ': pinned Test Loader must satisfy minimum_loader_version');
  assert.equal(recommendedLoader, pinnedLoader,
    label + ': recommended Test Loader must match the pinned release');
  assert.equal(manifest.loader_release?.source_path,
    'loader/TLE-Remote-Loader-Test-' + pinnedLoader + '.js', label + ': Test Loader source path');
  assert.equal(manifest.loader_release?.source_url,
    REPO_RAW + manifest.loader_release.source_commit + '/' + manifest.loader_release.source_path,
    label + ': immutable Test Loader URL');
  assert.match(manifest.loader_release?.sha256 || '', /^[a-f0-9]{64}$/, label + ': Test Loader SHA-256');
  assert.ok(Number.isInteger(manifest.loader_release?.size_bytes) && manifest.loader_release.size_bytes > 0,
    label + ': Test Loader byte size');
  return manifest;
}

export function validateRuntimePackageManifest(manifest, label = 'Test Runtime package manifest') {
  assert.equal(manifest?.schema_version, 1, label + ': schema_version');
  assert.equal(manifest?.project, 'Tavern Layout Engine', label + ': project');
  assert.equal(manifest?.api_version, 3, label + ': Core API');
  assert.equal(manifest?.channel, 'test', label + ': channel');
  assert.match(manifest?.version || '', VERSION_RE, label + ': version');
  assert.ok(manifest.revision === undefined ||
    (Number.isSafeInteger(manifest.revision) && manifest.revision >= 0), label + ': revision');
  assert.ok(Array.isArray(manifest.packages) && manifest.packages.length > 0 && manifest.packages.length <= 64,
    label + ': packages');
  const ids = new Set();
  for (const item of manifest.packages) {
    const id = String(item?.id || '');
    const version = String(item?.version || '');
    const commit = String(item?.source_commit || '');
    const sourcePath = String(item?.source_path || '');
    assert.match(id, /^[a-z][a-z0-9.-]{0,95}$/, label + ': package ID');
    assert.ok(!ids.has(id), label + ': duplicate package ID ' + id);
    ids.add(id);
    assert.match(version, VERSION_RE, label + ': package version ' + id);
    assert.ok(String(item.name || '').trim(), label + ': package name ' + id);
    assert.equal(item.api_version, 3, label + ': package API version ' + id);
    assert.ok(Number.isInteger(item.settings_schema_version) && item.settings_schema_version >= 1,
      label + ': settings schema version ' + id);
    assert.equal(typeof item.enabled_by_default, 'boolean', label + ': enabled_by_default ' + id);
    assert.ok(Array.isArray(item.permissions) &&
      item.permissions.every(value => typeof value === 'string' && /^(?:settings:(?:read|write)|events:subscribe|service:[a-z][a-z0-9.-]{0,95})$/.test(value)) &&
      new Set(item.permissions).size === item.permissions.length, label + ': permissions ' + id);
    assert.ok(!item.dependencies || (Array.isArray(item.dependencies) && item.dependencies.length === 0),
      label + ': feature packages cannot depend on other packages ' + id);
    assert.match(String(item.global_name || ''), /^TLEPackages(?:\.[A-Za-z][A-Za-z0-9]*)+$/,
      label + ': global name ' + id);
    assert.match(commit, /^[a-f0-9]{40}$/, label + ': source commit ' + id);
    assert.ok(sourcePath.startsWith('runtime/packages/' + id + '/v' + version + '/') &&
      sourcePath.endsWith('.js') && !sourcePath.includes('..'), label + ': source path ' + id);
    assert.equal(item.source_url, REPO_RAW + commit + '/' + sourcePath, label + ': immutable source URL ' + id);
    assert.match(String(item.sha256 || ''), /^[a-f0-9]{64}$/, label + ': SHA-256 ' + id);
    assert.ok(Number.isInteger(item.size_bytes) && item.size_bytes > 0 && item.size_bytes <= 10 * 1024 * 1024,
      label + ': byte size ' + id);
    assert.ok(Number.isFinite(Number(item.order)), label + ': package order ' + id);
  }
  return manifest;
}

function comparableRuntimePackages(manifest) {
  return manifest.packages.map(item => ({
    id: item.id,
    name: item.name,
    version: item.version,
    api_version: item.api_version,
    settings_schema_version: item.settings_schema_version,
    enabled_by_default: item.enabled_by_default,
    permissions: [...item.permissions],
    global_name: item.global_name,
    source_path: item.source_path,
    sha256: item.sha256,
    size_bytes: item.size_bytes,
    order: Number(item.order),
  })).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

// The optional helper menu needs Core Quick UI. Permit this one versioned
// transition only. All other independent releases retain the pinned contract.
export function isShortcutMenuUpgrade(previous, next) {
  return previous.id === 'session.shortcuts' && next.id === previous.id &&
    previous.version === '1.0.4' && next.version === '1.0.5' &&
    JSON.stringify(previous.permissions) === JSON.stringify(['service:host', 'service:native-navigation']) &&
    JSON.stringify(next.permissions) === JSON.stringify([...previous.permissions, 'service:quick-ui']);
}

// A new Core version must never silently undo an independent package release.
// Fail closed: integrate the newer source into the candidate and rebuild.
export function assertRuntimePackageVersionsDoNotRegress(previous, next) {
  const nextById = new Map(next.packages.map(item => [item.id, item]));
  for (const item of previous.packages) {
    const candidate = nextById.get(item.id);
    if (!candidate) continue; // Package removal is a separate Core contract change.
    assert.ok(compareVersions(candidate.version, item.version) >= 0,
      'Test Core release cannot downgrade ' + item.id + ' from ' + item.version + ' to ' + candidate.version);
  }
}

export function chooseRuntimePackageManifest(compatibility, main) {
  if (!compatibility && !main) return null;
  if (!compatibility) return validateRuntimePackageManifest(main, 'main Test Runtime package feed');
  if (!main) return validateRuntimePackageManifest(compatibility, 'compatibility Test Runtime package feed');
  validateRuntimePackageManifest(compatibility, 'compatibility Test Runtime package feed');
  validateRuntimePackageManifest(main, 'main Test Runtime package feed');
  const order = compareVersions(compatibility.version, main.version);
  if (order !== 0) {
    const newer = order > 0 ? compatibility : main;
    const older = order > 0 ? main : compatibility;
    assertRuntimePackageVersionsDoNotRegress(older, newer);
    return newer;
  }
  const leftRevision = compatibility.revision ?? 0;
  const rightRevision = main.revision ?? 0;
  if (leftRevision !== rightRevision) {
    const newer = leftRevision > rightRevision ? compatibility : main;
    const older = leftRevision > rightRevision ? main : compatibility;
    const next = comparableRuntimePackages(newer);
    const previous = comparableRuntimePackages(older);
    assert.deepEqual(next.map(item => item.id), previous.map(item => item.id),
      'An independent Runtime revision cannot change required package IDs or order.');
    for (let i = 0; i < previous.length; i++) {
      const a = previous[i], b = next[i];
      const comparison = compareVersions(b.version, a.version);
      assert.ok(comparison >= 0, 'An independent Runtime revision cannot downgrade ' + a.id);
      if (comparison === 0) assert.deepEqual(b, a,
        'An independent Runtime revision cannot change immutable bytes or metadata for ' + a.id);
      else {
        const contract = ({ version, source_path, sha256, size_bytes, ...rest }) => rest;
        const expected = isShortcutMenuUpgrade(a, b) ? { ...a, permissions: b.permissions } : a;
        assert.deepEqual(contract(b), contract(expected), 'An independent Runtime revision cannot change the package contract: ' + a.id);
      }
    }
    return newer;
  }
  assert.deepEqual(comparableRuntimePackages(compatibility), comparableRuntimePackages(main),
    'The same Test Runtime package feed version points to different package bytes or metadata.');
  return main;
}

export function chooseTestManifest(compatibility, main) {
  validateTestManifest(compatibility, 'Compatibility feed');
  validateTestManifest(main, 'main feed');
  const order = compareVersions(compatibility.latest_version, main.latest_version);
  if (order > 0) return compatibility;
  if (order < 0) return main;

  // A clean PR may re-pin the same version to a different immutable Commit.
  // Prefer main when the version and bytes agree.
  assert.equal(compatibility.release.sha256, main.release.sha256,
    'The same Test version points to different source bytes; stop instead of choosing silently.');
  assert.equal(compatibility.release.size_bytes, main.release.size_bytes,
    'The same Test version has different byte sizes; stop instead of choosing silently.');
  const loaderOrder = compareVersions(
    compatibility.loader_release.version,
    main.loader_release.version,
  );
  if (loaderOrder > 0) return compatibility;
  if (loaderOrder < 0) return main;
  assert.equal(compatibility.loader_release.sha256, main.loader_release.sha256,
    'The same Test Loader version points to different source bytes; stop instead of choosing silently.');
  assert.equal(compatibility.loader_release.size_bytes, main.loader_release.size_bytes,
    'The same Test Loader version has different byte sizes; stop instead of choosing silently.');
  return main;
}

export function syncTestFeedCompat({ cwd = process.cwd(), mainRef = 'origin/main' } = {}) {
  const manifestPath = join(cwd, 'channels/test.json');
  const runtimeFeedPath = join(cwd, RUNTIME_PACKAGE_FEED_PATH);
  const compatibility = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const main = JSON.parse(git(cwd, 'show', mainRef + ':channels/test.json'));
  const selected = chooseTestManifest(compatibility, main);

  const compatibilityRuntime = existsSync(runtimeFeedPath)
    ? JSON.parse(readFileSync(runtimeFeedPath, 'utf8')) : null;
  const mainRuntime = readOptionalGitJson(cwd, mainRef, RUNTIME_PACKAGE_FEED_PATH);
  const selectedRuntime = chooseRuntimePackageManifest(compatibilityRuntime, mainRuntime);

  try {
    execFileSync('git', ['merge', '--no-edit', '--no-ff', mainRef], {
      cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const conflicts = git(cwd, 'diff', '--name-only', '--diff-filter=U')
      .split('\n').map(value => value.trim()).filter(Boolean);
    const allowed = new Set(['channels/test.json', RUNTIME_PACKAGE_FEED_PATH]);
    if (!conflicts.length || conflicts.some(file => !allowed.has(file))) throw error;
    writeFileSync(manifestPath, JSON.stringify(selected, null, 2) + '\n');
    const resolved = ['channels/test.json'];
    if (selectedRuntime) {
      writeFileSync(runtimeFeedPath, JSON.stringify(selectedRuntime, null, 2) + '\n');
      resolved.push(RUNTIME_PACKAGE_FEED_PATH);
    }
    git(cwd, 'add', ...resolved);
    git(cwd, 'commit', '--no-edit');
  }

  const afterMerge = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (JSON.stringify(afterMerge) !== JSON.stringify(selected)) {
    writeFileSync(manifestPath, JSON.stringify(selected, null, 2) + '\n');
    git(cwd, 'add', 'channels/test.json');
    git(cwd, 'commit', '-m', 'sync: preserve the newest Test feed manifest');
  }

  if (selectedRuntime) {
    const afterRuntime = existsSync(runtimeFeedPath)
      ? JSON.parse(readFileSync(runtimeFeedPath, 'utf8')) : null;
    if (JSON.stringify(afterRuntime) !== JSON.stringify(selectedRuntime)) {
      writeFileSync(runtimeFeedPath, JSON.stringify(selectedRuntime, null, 2) + '\n');
      git(cwd, 'add', RUNTIME_PACKAGE_FEED_PATH);
      git(cwd, 'commit', '-m', 'sync: preserve the newest Test Runtime package feed');
    }
  }

  git(cwd, 'merge-base', '--is-ancestor', mainRef, 'HEAD');
  assert.equal(git(cwd, 'status', '--porcelain'), '',
    'Compatibility feed synchronization must leave a clean worktree.');
  return selected;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath && fileURLToPath(import.meta.url) === invokedPath) {
  const cwd = process.cwd();
  assert.equal(git(cwd, 'branch', '--show-current'), COMPAT_BRANCH,
    'Run this sync worker only on the fixed Test Loader compatibility branch.');
  const selected = syncTestFeedCompat({ cwd, mainRef: 'origin/main' });
  console.log('Test Loader 0.3.8 compatibility feed synchronized; preserved Test Core v' + selected.latest_version + '.');
}
