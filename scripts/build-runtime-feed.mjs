import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  existsSync, mkdirSync, readFileSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';

const REPOSITORY = 'jerinmiss620-web/Tavern-Layout-Engine';
const RAW = 'https://raw.githubusercontent.com/' + REPOSITORY + '/';
const FEED_PATH = 'channels/test-runtime-packages.json';
const PACKAGE_ROOT = 'runtime/packages';
const VERSION_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const COMMIT_RE = /^[a-f0-9]{40}$/;

function sha256(source) {
  return createHash('sha256').update(source, 'utf8').digest('hex');
}

function compareVersions(left, right) {
  const parse = value => String(value).split(/[.+-]/, 1)[0].split('.').map(Number);
  const a = parse(left), b = parse(right);
  for (let index = 0; index < 3; index++) {
    if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) > (b[index] || 0) ? 1 : -1;
  }
  return 0;
}

export function selectManagedPackages(runtimeManifest) {
  assert.equal(runtimeManifest?.schema_version, 1, 'Unsupported Runtime package manifest.');
  assert.equal(runtimeManifest?.core_api_version, 3, 'Runtime feed requires Core API v3.');
  const selected = runtimeManifest.packages.filter(item =>
    item?.api_version === 3 && typeof item.globalName === 'string' && item.globalName.length > 0);
  assert.ok(selected.length > 0, 'No independently managed Core API v3 feature packages were found.');
  const ids = new Set();
  for (const item of selected) {
    assert.match(String(item.id || ''), /^[a-z][a-z0-9.-]{0,95}$/);
    assert.ok(!ids.has(item.id), 'Duplicate feature package ID: ' + item.id);
    ids.add(item.id);
    assert.match(String(item.version || ''), VERSION_RE, 'Invalid package version: ' + item.id);
    assert.ok(String(item.name || '').trim(), 'Missing package name: ' + item.id);
    assert.equal(item.format, 'iife', 'Remote feature packages must be classic IIFE scripts: ' + item.id);
    assert.ok(Array.isArray(item.dependencies) && item.dependencies.length === 0,
      'Feature packages must remain independent: ' + item.id);
    assert.ok(Number.isInteger(item.settings_schema_version) && item.settings_schema_version >= 1,
      'Invalid settings schema version: ' + item.id);
    assert.equal(typeof item.enabled_by_default, 'boolean');
    assert.ok(Array.isArray(item.permissions), 'Package permissions are required: ' + item.id);
    assert.ok(Number.isFinite(Number(item.order)), 'Package order is invalid: ' + item.id);
    assert.ok(/^TLEPackages(?:\.[A-Za-z][A-Za-z0-9]*)+$/.test(item.globalName),
      'Invalid package global name: ' + item.id);
  }
  return [...selected].sort((a, b) => Number(a.order) - Number(b.order) || a.id.localeCompare(b.id));
}

function assertPackageBoundary(result, repositoryRoot, packageRoot, id) {
  const root = path.resolve(packageRoot);
  for (const [input, metadata] of Object.entries(result.metafile.inputs)) {
    const absoluteInput = path.resolve(repositoryRoot, input);
    assert.ok(absoluteInput === root || absoluteInput.startsWith(root + path.sep),
      'Package ' + id + ' imported code outside its own boundary: ' + input);
    for (const imported of metadata.imports) {
      const candidates = [
        path.resolve(imported.path),
        path.resolve(path.dirname(absoluteInput), imported.path),
      ];
      assert.ok(candidates.some(candidate =>
        candidate === root || candidate.startsWith(root + path.sep)),
      'Package ' + id + ' imports outside its own boundary: ' + imported.path);
    }
  }
  for (const metadata of Object.values(result.metafile.outputs)) {
    for (const imported of metadata.imports || []) {
      assert.equal(imported.external, false,
        'Package ' + id + ' output contains an external runtime import: ' + imported.path);
    }
  }
}

export async function buildRuntimeArtifacts(options = {}) {
  const root = path.resolve(options.root || process.cwd());
  const outputRoot = path.resolve(options.outputRoot || root);
  const runtimeManifest = options.runtimeManifest ||
    JSON.parse(readFileSync(path.join(root, 'runtime/packages.json'), 'utf8'));
  const managed = selectManagedPackages(runtimeManifest);
  const packages = options.packageId === undefined
    ? managed : managed.filter(item => item.id === options.packageId);
  assert.ok(packages.length > 0, 'Unknown independent Runtime package: ' + options.packageId);
  const write = options.write !== false;
  const artifacts = [];

  for (const item of packages) {
    const packageRoot = path.resolve(root, item.root);
    const entry = path.resolve(root, item.entry);
    assert.ok(packageRoot.startsWith(root + path.sep), 'Package root escaped repository: ' + item.id);
    assert.ok(entry.startsWith(packageRoot + path.sep), 'Package entry escaped its own boundary: ' + item.id);
    // The Core loader validates definition.version against the immutable feed manifest.
    // Fail before building or publishing if the two version declarations drift.
    const entrySource = readFileSync(entry, 'utf8');
    const entryVersion = entrySource.match(/\bversion\s*:\s*(['"])([^'"]+)\1/);
    assert.ok(entryVersion, 'Package entry must declare a static version: ' + item.id);
    assert.equal(entryVersion[2], item.version,
      'Package entry version mismatch for ' + item.id + ': entry=' + entryVersion[2] + ', manifest=' + item.version);
    const result = await build({
      absWorkingDir: root,
      entryPoints: [entry],
      bundle: true,
      format: 'iife',
      platform: 'browser',
      target: ['es2022'],
      write: false,
      metafile: true,
      logLevel: 'silent',
      treeShaking: true,
      globalName: item.globalName,
    });
    assertPackageBoundary(result, root, packageRoot, item.id);
    assert.equal(result.outputFiles.length, 1, 'Expected exactly one bundle for ' + item.id);
    const source = result.outputFiles[0].text;
    const sizeBytes = Buffer.byteLength(source, 'utf8');
    assert.ok(sizeBytes > 0 && sizeBytes <= 10 * 1024 * 1024,
      'Feature package size is outside the 10 MiB safety limit: ' + item.id);
    const relativePath = PACKAGE_ROOT + '/' + item.id + '/v' + item.version + '/' + item.id + '.js';
    const destination = path.join(outputRoot, relativePath);
    if (write) {
      mkdirSync(path.dirname(destination), { recursive: true });
      if (existsSync(destination)) {
        const existing = readFileSync(destination, 'utf8');
        assert.equal(existing, source,
          'Immutable package artifact already exists with different bytes; bump the package version: ' + item.id);
      } else {
        writeFileSync(destination, source, { flag: 'wx' });
      }
    }
    artifacts.push(Object.freeze({
      id: item.id,
      version: item.version,
      path: relativePath,
      source,
      sha256: sha256(source),
      size_bytes: sizeBytes,
    }));
  }
  return Object.freeze(artifacts);
}

export function createTestPackageManifest(runtimeManifest, artifacts, sourceCommit, manifestVersion = null) {
  assert.match(String(sourceCommit || ''), COMMIT_RE, 'A full immutable artifact commit SHA is required.');
  const packages = selectManagedPackages(runtimeManifest);
  const byId = new Map(artifacts.map(item => [item.id, item]));
  const records = packages.map(item => {
    const artifact = byId.get(item.id);
    assert.ok(artifact, 'Missing built artifact: ' + item.id);
    const expectedPath = PACKAGE_ROOT + '/' + item.id + '/v' + item.version + '/' + item.id + '.js';
    assert.equal(artifact.path, expectedPath, 'Artifact path does not match the versioned package contract: ' + item.id);
    assert.equal(Buffer.byteLength(artifact.source, 'utf8'), artifact.size_bytes);
    assert.equal(sha256(artifact.source), artifact.sha256);
    return {
      id: item.id,
      name: item.name,
      version: item.version,
      api_version: 3,
      settings_schema_version: item.settings_schema_version,
      enabled_by_default: item.enabled_by_default,
      permissions: [...item.permissions],
      global_name: item.globalName,
      source_path: artifact.path,
      source_commit: sourceCommit,
      source_url: RAW + sourceCommit + '/' + artifact.path,
      sha256: artifact.sha256,
      size_bytes: artifact.size_bytes,
      order: Number(item.order),
    };
  });
  assert.equal(byId.size, records.length, 'Unexpected extra package artifacts were supplied.');
  const core = runtimeManifest.packages.find(item => item.id === 'core');
  const version = String(manifestVersion || core?.version || '');
  assert.match(version, VERSION_RE, 'A valid Test Core version is required for the Test feed manifest version.');
  return Object.freeze({
    schema_version: 1,
    project: 'Tavern Layout Engine',
    api_version: 3,
    version,
    channel: 'test',
    packages: Object.freeze(records),
  });
}

export function verifyPinnedArtifacts(manifest, readPinnedSource, { channel = 'test' } = {}) {
  assert.ok(channel === 'test' || channel === 'stable', 'Unknown verification channel.');
  assert.equal(manifest?.channel, channel, 'Pinned artifact verification channel mismatch.');
  assert.equal(typeof readPinnedSource, 'function');
  for (const record of manifest.packages) {
    assert.equal(record.source_url,
      RAW + record.source_commit + '/' + record.source_path,
      'Pinned artifact URL does not match its immutable commit/path: ' + record.id);
    const pinned = readPinnedSource(record.source_commit, record.source_path);
    assert.equal(typeof pinned, 'string', 'Pinned artifact is missing: ' + record.id);
    assert.equal(Buffer.byteLength(pinned, 'utf8'), record.size_bytes,
      'Pinned artifact byte length mismatch: ' + record.id);
    assert.equal(sha256(pinned), record.sha256,
      'Pinned artifact SHA-256 mismatch: ' + record.id);
  }
  return true;
}

function readGitBlob(commit, sourcePath, cwd) {
  return execFileSync('git', ['show', commit + ':' + sourcePath], {
    cwd, encoding: 'utf8', maxBuffer: 12 * 1024 * 1024,
  });
}

function argument(name, args) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const root = process.cwd();
  const runtimeManifest = JSON.parse(readFileSync(path.join(root, 'runtime/packages.json'), 'utf8'));
  if (command === 'stage') {
    const dryRun = args.includes('--dry-run');
    const artifacts = await buildRuntimeArtifacts({ root, write: !dryRun });
    const totalBytes = artifacts.reduce((total, item) => total + item.size_bytes, 0);
    console.log((dryRun ? 'PASS dry-run' : 'PASS staged') + ' ' + artifacts.length +
      ' independent feature package artifacts · ' + totalBytes + ' bytes' +
      (dryRun ? ' · no files written' : ' · immutable versioned paths'));
    for (const item of artifacts) {
      console.log('  ' + item.id + '@' + item.version + ' · ' + item.size_bytes +
        ' bytes · sha256 ' + item.sha256 + ' · ' + item.path);
    }
    return;
  }
  if (command === 'manifest') {
    const channel = argument('--channel', args) || 'test';
    assert.equal(channel, 'test', 'Stable package feed publication is deliberately outside this rebuild.');
    const sourceCommit = argument('--source-commit', args);
    assert.match(String(sourceCommit || ''), COMMIT_RE,
      'Usage: node scripts/build-runtime-feed.mjs manifest --channel test --source-commit <artifact-commit>');
    const artifacts = [];
    for (const item of selectManagedPackages(runtimeManifest)) {
      const relativePath = PACKAGE_ROOT + '/' + item.id + '/v' + item.version + '/' + item.id + '.js';
      const source = readFileSync(path.join(root, relativePath), 'utf8');
      artifacts.push({
        id: item.id, version: item.version, path: relativePath, source,
        sha256: sha256(source), size_bytes: Buffer.byteLength(source, 'utf8'),
      });
    }
    const manifest = createTestPackageManifest(runtimeManifest, artifacts, sourceCommit, argument('--version', args));
    verifyPinnedArtifacts(manifest, (commit, sourcePath) => readGitBlob(commit, sourcePath, root));
    const feedPath = path.join(root, FEED_PATH);
    if (existsSync(feedPath)) {
      const current = JSON.parse(readFileSync(feedPath, 'utf8'));
      assert.equal(current.channel, 'test', 'Refusing to replace a non-Test package feed.');
      assert.ok(compareVersions(manifest.version, current.version) > 0,
        'Test package feed version must advance; never overwrite or repin an existing version.');
    }
    mkdirSync(path.dirname(feedPath), { recursive: true });
    writeFileSync(feedPath, JSON.stringify(manifest, null, 2) + '\n');
    console.log('PASS generated Test package manifest ' + manifest.version +
      ' · ' + manifest.packages.length + ' packages · pinned artifact commit ' + sourceCommit);
    return;
  }
  throw new Error('Usage: node scripts/build-runtime-feed.mjs <stage [--dry-run]|manifest --channel test --source-commit <sha>>');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error('[TLE Runtime Feed] ' + (error?.stack || error));
    process.exitCode = 1;
  });
}
