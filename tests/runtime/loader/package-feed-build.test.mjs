import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readFileSync as read } from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { fileURLToPath } from 'node:url';
import {
  buildRuntimeArtifacts,
  createTestPackageManifest,
  selectManagedPackages,
  verifyPinnedArtifacts,
} from '../../../scripts/build-runtime-feed.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const runtimeManifest = JSON.parse(readFileSync(path.join(root, 'runtime/packages.json'), 'utf8'));
const ARTIFACT_COMMIT = '0123456789abcdef0123456789abcdef01234567';

const EXPECTED_FEATURE_PACKAGE_IDS = Object.freeze([
  'host.workspaces',
  'navigation',
  'information-station',
  'organizer',
  'preset.companion',
  'session.companion',
  'session.floor',
  'session.shortcuts',
  'session.mask',
  'gallery.home',
  'chat.fade',
  'chat.scroll-bottom',
  'regex.grouping',
  'preset.grouping',
  'world-info.layout',
]);
const EXPECTED_FEATURE_PACKAGE_COUNT = EXPECTED_FEATURE_PACKAGE_IDS.length;



test('runtime feed selects the complete set of independent Core API v3 feature packages', () => {
  const packages = selectManagedPackages(runtimeManifest);
  assert.equal(packages.length, EXPECTED_FEATURE_PACKAGE_COUNT);
  assert.deepEqual(packages.map(item => item.id).sort(), [...EXPECTED_FEATURE_PACKAGE_IDS].sort());
  assert.ok(packages.every(item => item.api_version === 3 && item.globalName));
  assert.ok(packages.every(item => !['core', 'loader'].includes(item.id)));
  assert.ok(packages.every(item => item.dependencies.length === 0));
  assert.deepEqual(packages.map(item => item.order), [...packages.map(item => item.order)].sort((a, b) => a - b));
});

test('runtime package build rejects a package entry version that differs from its manifest before bundling', async () => {
  const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'tle-runtime-feed-version-drift-'));
  try {
    const item = {
      id: 'test-package',
      version: '1.0.1',
      name: 'Test Package',
      root: 'runtime/features/test-package',
      entry: 'runtime/features/test-package/entry.js',
      format: 'iife',
      globalName: 'TLEPackages.testPackage',
      api_version: 3,
      dependencies: [],
      settings_schema_version: 1,
      enabled_by_default: true,
      permissions: [],
      order: 1,
    };
    const entryPath = path.join(tempRoot, item.entry);
    mkdirSync(path.dirname(entryPath), { recursive: true });
    writeFileSync(entryPath, "export const definition = Object.freeze({ id: 'test-package', version: '1.0.0' });");
    await assert.rejects(
      buildRuntimeArtifacts({
        root: tempRoot,
        runtimeManifest: { schema_version: 1, core_api_version: 3, packages: [item] },
        write: false,
      }),
      /Package entry version mismatch/,
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('all independent feature packages build as versioned isolated IIFE artifacts with pinned metadata', async () => {
  const outputRoot = mkdtempSync(path.join(os.tmpdir(), 'tle-runtime-feed-'));
  try {
    const artifacts = await buildRuntimeArtifacts({ root, outputRoot });
    assert.equal(artifacts.length, EXPECTED_FEATURE_PACKAGE_COUNT);
    const packages = selectManagedPackages(runtimeManifest);
    const byId = new Map(artifacts.map(item => [item.id, item]));
    assert.equal(byId.size, packages.length);
    const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
      url: 'https://runtime-package-artifacts.test/',
      runScripts: 'outside-only',
    });
    try {
      for (const item of packages) {
        const artifact = byId.get(item.id);
        assert.ok(artifact, 'Missing artifact for ' + item.id);
        assert.equal(artifact.path,
          'runtime/packages/' + item.id + '/v' + item.version + '/' + item.id + '.js');
        assert.ok(artifact.size_bytes > 0);
        assert.match(artifact.sha256, /^[a-f0-9]{64}$/);
        assert.equal(
          read(path.join(outputRoot, artifact.path), 'utf8'),
          artifact.source,
          'Written artifact bytes must match the hashed build output: ' + item.id,
        );
        dom.window.eval(artifact.source);
        let exported = dom.window;
        for (const segment of item.globalName.split('.')) exported = exported?.[segment];
        assert.equal(exported?.definition?.id, item.id,
          'IIFE bundle must expose the correct package definition: ' + item.id);
        assert.equal(exported?.definition?.version, item.version);
      }
    } finally {
      dom.window.close();
    }

    const manifest = createTestPackageManifest(runtimeManifest, artifacts, ARTIFACT_COMMIT);
    assert.equal(manifest.schema_version, 1);
    assert.equal(manifest.project, 'Tavern Layout Engine');
    assert.equal(manifest.api_version, 3);
    assert.equal(manifest.version, runtimeManifest.packages.find(item => item.id === 'core').version);
    assert.equal(manifest.channel, 'test');
    assert.equal(manifest.packages.length, EXPECTED_FEATURE_PACKAGE_COUNT);

    const sourceByPath = new Map(artifacts.map(item => [item.path, item.source]));
    assert.equal(verifyPinnedArtifacts(manifest, (commit, sourcePath) => {
      assert.equal(commit, ARTIFACT_COMMIT);
      return sourceByPath.get(sourcePath);
    }), true);

    for (const record of manifest.packages) {
      assert.equal(record.source_commit, ARTIFACT_COMMIT);
      assert.equal(record.source_url,
        'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
        ARTIFACT_COMMIT + '/' + record.source_path);
      assert.ok(record.size_bytes > 0);
      assert.match(record.sha256, /^[a-f0-9]{64}$/);
      assert.equal(record.api_version, 3);
    }
  } finally {
    rmSync(outputRoot, { recursive: true, force: true });
  }
});

test('runtime feed refuses invalid commit pins, changed artifact bytes and path/version mismatches', async () => {
  const outputRoot = mkdtempSync(path.join(os.tmpdir(), 'tle-runtime-feed-invalid-'));
  try {
    const artifacts = await buildRuntimeArtifacts({ root, outputRoot, write: false });
    assert.throws(
      () => createTestPackageManifest(runtimeManifest, artifacts, 'not-a-commit'),
      /immutable artifact commit SHA/,
    );

    const manifest = createTestPackageManifest(runtimeManifest, artifacts, ARTIFACT_COMMIT);
    const first = manifest.packages[0];
    const changed = new Map(artifacts.map(item => [item.path, item.source]));
    changed.set(first.source_path, first.source_path + 'tampered');
    assert.throws(
      () => verifyPinnedArtifacts(manifest, (_commit, sourcePath) => changed.get(sourcePath)),
      /byte length mismatch|SHA-256 mismatch/,
    );

    const wrongPathArtifacts = artifacts.map((item, index) => index === 0
      ? { ...item, path: item.path.replace('/v' + item.version + '/', '/v9.9.9/') }
      : item);
    assert.throws(
      () => createTestPackageManifest(runtimeManifest, wrongPathArtifacts, ARTIFACT_COMMIT),
      /versioned package contract/,
    );
  } finally {
    rmSync(outputRoot, { recursive: true, force: true });
  }
});

test('manifest CLI writes only a Test feed after verifying every artifact exists at the immutable commit', async () => {
  const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'tle-runtime-feed-cli-'));
  try {
    await buildRuntimeArtifacts({ root, outputRoot: tempRoot });
    mkdirSync(path.join(tempRoot, 'runtime'), { recursive: true });
    copyFileSync(
      path.join(root, 'runtime/packages.json'),
      path.join(tempRoot, 'runtime/packages.json'),
    );
    const git = (...args) => execFileSync('git', args, {
      cwd: tempRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    git('init', '-b', 'main');
    git('config', 'user.name', 'TLE feed test');
    git('config', 'user.email', 'tle-feed-test@example.invalid');
    git('add', 'runtime');
    git('commit', '-m', 'stage immutable Runtime package artifacts');
    const artifactCommit = git('rev-parse', 'HEAD');
    const builder = fileURLToPath(new URL('../../../scripts/build-runtime-feed.mjs', import.meta.url));

    execFileSync(process.execPath, [
      builder, 'manifest', '--channel', 'test',
      '--source-commit', artifactCommit, '--version', '0.3.381',
    ], { cwd: tempRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

    const feed = JSON.parse(readFileSync(
      path.join(tempRoot, 'channels/test-runtime-packages.json'), 'utf8',
    ));
    assert.equal(feed.channel, 'test');
    assert.equal(feed.version, '0.3.381');
    assert.equal(feed.packages.length, EXPECTED_FEATURE_PACKAGE_COUNT);
    assert.ok(feed.packages.every(item => item.source_commit === artifactCommit));

    assert.throws(() => execFileSync(process.execPath, [
      builder, 'manifest', '--channel', 'stable',
      '--source-commit', artifactCommit, '--version', '0.3.381',
    ], { cwd: tempRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
    /status 1|Stable package feed publication/);

    const changed = feed.packages[0];
    writeFileSync(path.join(tempRoot, changed.source_path), 'tampered package bytes');
    assert.throws(() => execFileSync(process.execPath, [
      builder, 'manifest', '--channel', 'test',
      '--source-commit', artifactCommit, '--version', '0.3.382',
    ], { cwd: tempRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
    /status 1|SHA-256 mismatch|byte length mismatch/);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});
