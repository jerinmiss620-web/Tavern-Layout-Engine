import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

export const COMPAT_BRANCH = 'integration/phase-3.6.3-scroll-bottom-20261130';
const VERSION_RE = /^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$/;
const REPO_RAW = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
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
  assert.equal(manifest.minimum_loader_version, '0.3.8', label + ': minimum Test Loader');
  assert.equal(manifest.loader_release?.version, '0.3.8', label + ': pinned Test Loader');
  return manifest;
}

export function chooseTestManifest(compatibility, main) {
  validateTestManifest(compatibility, 'Compatibility feed');
  validateTestManifest(main, 'main feed');
  const order = compareVersions(compatibility.latest_version, main.latest_version);
  if (order > 0) return compatibility;
  if (order < 0) return main;

  // A clean PR may re-pin the same bytes to a different immutable Commit.
  // Prefer main when the version and bytes agree.
  assert.equal(compatibility.release.sha256, main.release.sha256,
    'The same Test version points to different source bytes; stop instead of choosing silently.');
  assert.equal(compatibility.release.size_bytes, main.release.size_bytes,
    'The same Test version has different byte sizes; stop instead of choosing silently.');
  return main;
}

export function syncTestFeedCompat({ cwd = process.cwd(), mainRef = 'origin/main' } = {}) {
  const manifestPath = join(cwd, 'channels/test.json');
  const compatibility = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const main = JSON.parse(git(cwd, 'show', mainRef + ':channels/test.json'));
  const selected = chooseTestManifest(compatibility, main);

  try {
    execFileSync('git', ['merge', '--no-edit', '--no-ff', mainRef], {
      cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const conflicts = git(cwd, 'diff', '--name-only', '--diff-filter=U')
      .split('\n').map(value => value.trim()).filter(Boolean);
    if (conflicts.length !== 1 || conflicts[0] !== 'channels/test.json') throw error;
    writeFileSync(manifestPath, JSON.stringify(selected, null, 2) + '\n');
    git(cwd, 'add', 'channels/test.json');
    git(cwd, 'commit', '--no-edit');
  }

  const afterMerge = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (JSON.stringify(afterMerge) !== JSON.stringify(selected)) {
    writeFileSync(manifestPath, JSON.stringify(selected, null, 2) + '\n');
    git(cwd, 'add', 'channels/test.json');
    git(cwd, 'commit', '-m', 'sync: preserve the newest Test feed manifest');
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
