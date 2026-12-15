import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildRuntimeArtifacts } from './build-runtime-feed.mjs';

const PENDING_PATH = 'release-evidence/stable-package-promotion.json';
const FEED_PATH = 'runtime/packages/latest.json';
const CATALOG_PATH = 'runtime/packages.json';
const STABLE_PATH = 'channels/stable.json';
const HISTORY_PATH = 'loader/stable-v2/free-history.json';
const RAW = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';

function compareVersions(left, right) {
  const a = String(left).split(/[+-]/, 1)[0].split('.').map(Number);
  const b = String(right).split(/[+-]/, 1)[0].split('.').map(Number);
  for (let index = 0; index < 3; index++) {
    if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) > (b[index] || 0) ? 1 : -1;
  }
  return 0;
}

const hash = source => createHash('sha256').update(source, 'utf8').digest('hex');

export function createStablePackagePromotion({
  currentFeed, catalog, stableManifest, history, pending, artifact, sourceCommit,
}) {
  assert.equal(currentFeed?.channel, 'stable', 'Only the Stable Runtime feed can be promoted.');
  assert.equal(catalog?.schema_version, 1);
  const coreVersion = catalog.packages.find(item => item.id === 'core')?.version;
  assert.ok(coreVersion, 'Runtime catalog has no Core version.');
  assert.equal(currentFeed.version, coreVersion, 'Stable feed and Runtime Core versions must match.');
  assert.equal(stableManifest?.latest_version, coreVersion, 'Stable Core manifest must match the package catalog.');
  assert.equal(stableManifest?.release?.version, coreVersion);
  assert.ok(compareVersions(String(history?.version || ''), coreVersion) <= 0,
    'Signed history must not be newer than the Stable Core.');
  assert.ok(Number.isSafeInteger(currentFeed.revision) && currentFeed.revision >= 0);
  assert.ok(Number.isSafeInteger(history.revision) && history.revision >= 0);
  assert.ok(history.revision <= currentFeed.revision,
    'Signed history must not be newer than the Stable package feed before staging.');

  assert.equal(pending?.schema_version, 1, 'Unsupported Stable package promotion request.');
  const packageId = String(pending.package_id || '');
  assert.match(packageId, /^[a-z][a-z0-9.-]{0,95}$/);
  const item = catalog.packages.find(entry => entry.id === packageId);
  const old = currentFeed.packages.find(entry => entry.id === packageId);
  assert.ok(item && old, 'Stable package promotion target is not in both manifests.');
  assert.equal(item.version, pending.version, 'Pending package version does not match the Runtime catalog.');
  assert.ok(compareVersions(item.version, old.version) > 0,
    'Stable package version must advance beyond the currently published pin.');
  assert.equal(artifact?.id, packageId);
  assert.equal(artifact.version, item.version);
  assert.equal(artifact.path, 'runtime/packages/' + packageId + '/v' + item.version + '/' + packageId + '.js');
  assert.equal(typeof artifact.source, 'string');
  assert.equal(artifact.sha256, hash(artifact.source));
  assert.equal(artifact.size_bytes, Buffer.byteLength(artifact.source, 'utf8'));
  assert.match(String(sourceCommit || ''), /^[a-f0-9]{40}$/);
  assert.match(artifact.sha256, /^[a-f0-9]{64}$/);

  const replacement = {
    id: item.id,
    name: item.name,
    version: item.version,
    api_version: item.api_version,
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
  const revision = Math.max(currentFeed.revision + 1, history.revision + 1);
  assert.ok(Number.isSafeInteger(revision), 'Stable Runtime feed revision exhausted.');
  const promoted = {
    ...currentFeed,
    revision,
    packages: currentFeed.packages.map(record => record.id === packageId ? replacement : record),
  };
  assert.equal(promoted.schema_version, 1);
  assert.equal(promoted.api_version, 3);
  assert.equal(promoted.channel, 'stable');
  assert.equal(promoted.packages.length, currentFeed.packages.length);
  assert.deepEqual(promoted.packages.map(record => record.id), currentFeed.packages.map(record => record.id));
  assert.equal(promoted.packages.find(record => record.id === packageId).source_url,
    RAW + sourceCommit + '/' + artifact.path);
  return promoted;
}

async function main() {
  if (!existsSync(PENDING_PATH)) {
    process.stdout.write('No staged Stable package promotion; feed unchanged.\\n');
    return;
  }
  const pending = JSON.parse(readFileSync(PENDING_PATH, 'utf8'));
  const catalog = JSON.parse(readFileSync(CATALOG_PATH, 'utf8'));
  const [currentFeed, stableManifest, history] = [
    FEED_PATH, STABLE_PATH, HISTORY_PATH,
  ].map(path => JSON.parse(readFileSync(path, 'utf8')));
  const [artifact] = await buildRuntimeArtifacts({
    root: process.cwd(), runtimeManifest: catalog, packageId: pending.package_id, write: false,
  });
  const stagedPath = artifact.path;
  const stagedSource = readFileSync(stagedPath, 'utf8');
  assert.equal(stagedSource, artifact.source,
    'Committed immutable package artifact differs from the source rebuilt from the catalog.');
  const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const promoted = createStablePackagePromotion({
    currentFeed, catalog, stableManifest, history, pending, artifact, sourceCommit,
  });
  writeFileSync(FEED_PATH, JSON.stringify(promoted, null, 2) + '\n');
  unlinkSync(PENDING_PATH);
  const record = promoted.packages.find(item => item.id === pending.package_id);
  process.stdout.write('PASS staged Stable package ' + record.id + '@' + record.version +
    ' · feed revision ' + promoted.revision + ' · Core ' + promoted.version +
    ' · sha256 ' + record.sha256 + '\n');
}

if (process.argv[1]?.endsWith('promote-stable-package.mjs')) {
  main().catch(error => {
    console.error('[TLE Stable Package Promotion] ' + (error?.stack || error));
    process.exitCode = 1;
  });
}
