import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildCoreV3 } from './build-core.mjs';

const REPO = 'jerinmiss620-web/Tavern-Layout-Engine';
const RAW = 'https://raw.githubusercontent.com/' + REPO + '/';
const read = path => readFileSync(path, 'utf8');
const json = path => JSON.parse(read(path));
const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
function compareVersion(left, right) {
  const a = String(left).split('.').map(Number);
  const b = String(right).split('.').map(Number);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

async function stage() {
  const runtime = json('runtime/packages.json');
  const coreVersion = runtime.packages.find(item => item.id === 'core')?.version;
  const built = await buildCoreV3();
  assert.equal(built.version, coreVersion, 'Built Core must match the staged Runtime Core version');

  const stable = json('channels/stable.json');
  const plan = json('release-plan.json');
  assert.ok(compareVersion(coreVersion, stable.latest_version) >= 0,
    'Staged Core cannot be older than the current Stable Core');
  const developmentPaths = ['development/core/TLE-v3.js', 'development/organizer/TLE.js'];
  const developmentChanged = developmentPaths.some(path => read(path) !== built.source);
  for (const path of developmentPaths) {
    if (read(path) !== built.source) writeFileSync(path, built.source);
  }
  if (coreVersion === stable.latest_version) {
    const existing = read(stable.release.source_path);
    assert.equal(existing, built.source, 'Published Stable Core is immutable; source differs from the build');
    assert.equal(plan.core, coreVersion);
    process.stdout.write(JSON.stringify({
      action: 'stage-core', version: coreVersion, developmentChanged, changed: developmentChanged,
    }) + '\n');
    return;
  }

  const directory = 'releases/v' + coreVersion;
  const sourcePath = directory + '/TLE.js';
  const changelogPath = directory + '/CHANGELOG.md';
  const releaseNotesPath = 'release-evidence/core-v' + coreVersion + '-changelog.md';
  const changelog = existsSync(releaseNotesPath) ? read(releaseNotesPath) : [
    '# TLE v' + coreVersion,
    '',
    '- Core API v3 release generated from the authoritative runtime/core sources.',
    '- Bootstrap 1.0.6 remains unchanged; Stable delivery uses the signed Loader bundle.',
    '',
  ].join('\n');
  assert.ok(changelog.includes('v' + coreVersion), 'Version-specific Core changelog must identify the release version');
  if (existsSync(directory)) {
    assert.equal(read(sourcePath), built.source, 'Never overwrite an existing Core release artifact');
    assert.ok(read(changelogPath).includes('v' + coreVersion));
  } else {
    mkdirSync(directory, { recursive: true });
    writeFileSync(sourcePath, built.source);
    writeFileSync(changelogPath, changelog);
  }
  plan.core = coreVersion;
  writeJson('release-plan.json', plan);
  // Use the repository's canonical installer metadata generator while the
  // old stable manifest still points at the previous release as its template.
  execFileSync(process.execPath, ['scripts/release.mjs', 'prepare'], { stdio: 'inherit' });
  process.stdout.write(JSON.stringify({
    action: 'stage-core', version: coreVersion, sizeBytes: built.sizeBytes,
    sha256: createHash('sha256').update(built.source).digest('hex'), developmentChanged, changed: true,
  }) + '\n');
}

function pin(commit) {
  assert.match(commit || '', /^[a-f0-9]{40}$/, 'pin-core requires the immutable artifact commit SHA');
  const plan = json('release-plan.json');
  const version = plan.core;
  const directory = 'releases/v' + version;
  const sourcePath = directory + '/TLE.js';
  const changelogPath = directory + '/CHANGELOG.md';
  const source = read(sourcePath);
  const stable = json('channels/stable.json');
  const release = {
    version,
    source_path: sourcePath,
    source_commit: commit,
    source_url: RAW + commit + '/' + sourcePath,
    changelog_path: changelogPath,
    sha256: createHash('sha256').update(source).digest('hex'),
    size_bytes: Buffer.byteLength(source),
  };
  if (stable.latest_version === version) {
    assert.equal(stable.release.source_path, sourcePath, 'Pinned Core source path is immutable');
    assert.equal(stable.release.sha256, release.sha256, 'Pinned Core bytes are immutable');
    assert.ok(/^[a-f0-9]{40}$/.test(stable.release.source_commit || ''), 'Pinned Core source commit is missing');
    process.stdout.write(JSON.stringify({ action: 'pin-core', version, commit: stable.release.source_commit, changed: false }) + '\n');
    return;
  }
  assert.ok(compareVersion(version, stable.latest_version) > 0,
    'Core Stable pointer must advance monotonically');
  stable.latest_version = version;
  stable.release = release;
  stable.notes = 'Core API v3 ' + version + ' · TT ABI 1/2 base-host compatibility · Stable Loader signed candidate pending real-device acceptance.';
  writeJson('channels/stable.json', stable);
  process.stdout.write(JSON.stringify({ action: 'pin-core', version, commit, sha256: release.sha256, changed: true }) + '\n');
}

const [action, commit] = process.argv.slice(2);
if (action === 'stage') await stage();
else if (action === 'pin') pin(commit);
else throw new Error('Usage: node scripts/stage-stable-core-v3.mjs stage|pin <artifact-commit>');
