import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const fileUrl = path => new URL(path, root);
const legacyFiles = {
  'releases/v0.3.204/TLE.js': 'tests/fixtures/legacy/core-v0.3.204.js',
  'test-releases/v0.3.204/TLE.js': 'tests/fixtures/legacy/core-v0.3.204.js',
  'releases/v0.3.204/TLE-0.3.204-TEST-import.json': 'tests/fixtures/legacy/core-v0.3.204.json',
  'loader/TLE-Remote-Loader-Stable-0.3.1.js': 'tests/fixtures/legacy/stable-loader-v0.3.1.js',
  'loader/TLE-Remote-Loader-Stable-0.3.1.json': 'tests/fixtures/legacy/stable-loader-v0.3.1.json',
};
const read = path => readFileSync(fileUrl(legacyFiles[path] || path), 'utf8');
const json = path => JSON.parse(read(path));

function compareVersions(a, b) {
  const A = String(a).split('.').map(Number);
  const B = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const av = A[i] || 0;
    const bv = B[i] || 0;
    if (av !== bv) return av > bv ? 1 : -1;
  }
  return 0;
}

function checkPinnedUrl(urlText, commit, path, label) {
  assert.match(commit || '', /^[a-f0-9]{40}$/, label + ': invalid source_commit');
  assert.equal(urlText, `https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/${commit}/${path}`,
    label + ': immutable source URL must match its Commit and path');
}

function checkInfo(info, label) {
  assert.equal(typeof info, 'string', label + ': missing info');
  assert.ok(info.length > 50 && info.length < 1600, label + ': info length');
  assert.doesNotMatch(info, /\\n/, label + ': info must not contain escaped newline characters');
  if (label.startsWith('stable v0.3.212')) assert.match(info, /\n\n/, label + ': expected real paragraph spacing');
  for (const section of ['简介', '使用方式', '注意事项', '作者']) {
    assert.ok(info.includes(section), label + ': missing ' + section);
  }
}

function checkRelease(channel, version, sourceDir, installerPath) {
  const dir = sourceDir;
  const source = read(dir + 'TLE.js');
  const installer = json(installerPath);
  assert.equal(installer.type, 'script', channel + ': wrong installer type');
  assert.equal(installer.enabled, false, channel + ': importer should be disabled by default');
  assert.ok(installer.id && installer.name, channel + ': missing installer metadata');
  assert.equal(installer.content, source, channel + ': source mismatch');
  const hasLegacyVersion = source.includes("version: '" + version + "'");
  const hasRuntimeV3Version = source.includes('var version = "' + version + '"');
  assert.ok(hasLegacyVersion || hasRuntimeV3Version, channel + ': version mismatch');
  checkInfo(installer.info, channel + ' v' + version);
  assert.ok(existsSync(fileUrl(dir + 'CHANGELOG.md')), channel + ': no changelog');
  assert.match(read(dir + 'CHANGELOG.md'), new RegExp('v' + version.replaceAll('.', '\\.') + '\\b'), channel + ': wrong changelog version');
}

const stable = json('channels/stable.json');
const test = json('channels/test.json');
const plan = json('release-plan.json');
assert.equal(stable.channel, 'stable');
assert.match(stable.minimum_loader_version, /^\d+\.\d+\.\d+$/,
  'Stable Core must declare a valid minimum Stable Loader version.');
assert.ok(compareVersions(plan.loader, stable.minimum_loader_version) >= 0,
  'The published Stable Loader must satisfy the Stable Core minimum_loader_version.');
assert.equal(test.channel, 'test');
checkRelease('stable', stable.latest_version, 'releases/v' + stable.latest_version + '/', 'releases/v' + stable.latest_version + '/TLE-' + stable.latest_version + '-import.json');
checkRelease('test', test.latest_version, 'test-releases/v' + test.latest_version + '/', 'test-releases/v' + test.latest_version + '/TLE-' + test.latest_version + '-TEST-import.json');

const testLoaderRelease = test.loader_release;
assert.ok(testLoaderRelease, 'Test channel must pin a Test Loader release.');
const testLoaderVersion = testLoaderRelease.version;
assert.ok(['0.3.9', '0.3.10', '0.3.11', '0.3.12', '0.3.13', '0.3.14'].includes(testLoaderVersion), 'Test channel must use a supported immutable Test Loader.');
assert.equal(testLoaderRelease.source_path, 'loader/TLE-Remote-Loader-Test-' + testLoaderVersion + '.js');
assert.equal(testLoaderRelease.installer_path, 'loader/TLE-Remote-Loader-Test-' + testLoaderVersion + '.json');
assert.ok(compareVersions(testLoaderVersion, test.minimum_loader_version) >= 0);
assert.equal(test.recommended_loader_version, testLoaderVersion);
checkPinnedUrl(testLoaderRelease.source_url, testLoaderRelease.source_commit, testLoaderRelease.source_path, 'Test Loader');
const testLoaderSource = read(testLoaderRelease.source_path);
const testLoaderInstaller = json(testLoaderRelease.installer_path);
assert.equal(createHash('sha256').update(testLoaderSource, 'utf8').digest('hex'), testLoaderRelease.sha256);
assert.equal(Buffer.byteLength(testLoaderSource, 'utf8'), testLoaderRelease.size_bytes);
assert.equal(testLoaderInstaller.type, 'script');
assert.equal(testLoaderInstaller.enabled, false);
assert.ok(testLoaderInstaller.id && testLoaderInstaller.name);
assert.equal(testLoaderInstaller.content, testLoaderSource);
checkInfo(testLoaderInstaller.info, 'Test Loader ' + testLoaderVersion);
assert.ok(testLoaderSource.includes("const LOADER_VERSION = '" + testLoaderVersion + "';"));
assert.match(testLoaderSource, /const CHANNEL = 'test';/);
assert.ok(testLoaderSource.includes('/integration/phase-3.6.3-scroll-bottom-20261130/channels/test.json'));
if (['0.3.10', '0.3.11', '0.3.12', '0.3.13', '0.3.14'].includes(testLoaderVersion)) {
  assert.match(testLoaderSource, /async function stopRuntime\(\)/);
  assert.match(testLoaderSource, /await target\.destroy\(\)/);
  assert.match(testLoaderSource, /function destroy\(options = \{\}\)/);
  assert.ok(testLoaderSource.includes('stable_baseline_version'));
}

const stagedTestLoaderSource = read('loader/TLE-Remote-Loader-Test-0.3.11.js');
const stagedTestLoaderInstaller = json('loader/TLE-Remote-Loader-Test-0.3.11.json');
assert.equal(stagedTestLoaderInstaller.content, stagedTestLoaderSource);
assert.match(stagedTestLoaderSource, /const LOADER_VERSION = '0\.3\.11'/);
assert.match(stagedTestLoaderSource, /async function stopRuntime\(\)/);
assert.match(stagedTestLoaderSource, /await target\.destroy\(\)/);

const activeTestLoaderArtifacts = readdirSync(fileUrl('loader'))
  .filter(name => name.startsWith('TLE-Remote-Loader-Test-') && (name.endsWith('.js') || name.endsWith('.json')))
  .sort();
assert.deepEqual(activeTestLoaderArtifacts, [
  'TLE-Remote-Loader-Test-0.3.8.js',
  'TLE-Remote-Loader-Test-0.3.8.json',
  'TLE-Remote-Loader-Test-0.3.9.js',
  'TLE-Remote-Loader-Test-0.3.9.json',
  'TLE-Remote-Loader-Test-0.3.10.js',
  'TLE-Remote-Loader-Test-0.3.10.json',
  'TLE-Remote-Loader-Test-0.3.11.js',
  'TLE-Remote-Loader-Test-0.3.11.json',
  'TLE-Remote-Loader-Test-0.3.12.js',
  'TLE-Remote-Loader-Test-0.3.12.json',
  'TLE-Remote-Loader-Test-0.3.13.js',
  'TLE-Remote-Loader-Test-0.3.13.json',
  'TLE-Remote-Loader-Test-0.3.14.js',
  'TLE-Remote-Loader-Test-0.3.14.json',
].sort(), 'Keep historical Test Loader releases and explicitly staged candidates.');

const quietStartupCandidate = read('loader/TLE-Remote-Loader-Test-0.3.12.js');
const quietStartupInstaller = json('loader/TLE-Remote-Loader-Test-0.3.12.json');
assert.equal(quietStartupInstaller.content, quietStartupCandidate);
assert.equal(quietStartupInstaller.enabled, false);
assert.match(quietStartupCandidate, /const LOADER_VERSION = '0\.3\.12'/);
assert.match(quietStartupCandidate, /async function stopRuntime\(\)/);
checkInfo(quietStartupInstaller.info, 'Test Loader 0.3.12 candidate');

const loaderSource = read('loader/TLE-Remote-Loader-Stable-0.3.1.js');
const loader = json('loader/TLE-Remote-Loader-Stable-0.3.1.json');
assert.equal(loader.type, 'script');
assert.equal(loader.enabled, false);
assert.equal(loader.content, loaderSource);
checkInfo(loader.info, 'Stable Loader 0.3.1');
assert.ok(existsSync(fileUrl('loader/CHANGELOG-Stable-0.3.1.md')), 'Loader changelog missing');

console.log('TLE release metadata checks passed: stable v' + stable.latest_version +
  ', test v' + test.latest_version + ', Stable Loader 0.3.1, Test Loader ' + testLoaderRelease.version + '.');
