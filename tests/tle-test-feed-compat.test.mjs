import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  chooseTestManifest, chooseRuntimePackageManifest, validateRuntimePackageManifest, validateTestManifest,
  compareVersions, syncTestFeedCompat, RUNTIME_PACKAGE_FEED_PATH,
} from '../scripts/sync-test-feed-compat.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const loader = read('loader/TLE-Remote-Loader-Test-0.3.8.js');
const workflow = read('.github/workflows/sync-test-feed-compat.yml');
const readme = read('loader/README.md');
const releaseGuide = read('RELEASING.md');
const manifest = JSON.parse(read('channels/test.json'));
const runtimeCatalog = JSON.parse(read('runtime/packages.json'));
const navigationPackage = runtimeCatalog.packages.find(item => item.id === 'navigation');
assert.ok(navigationPackage, 'The current Runtime catalog must declare Navigation');
const branch = 'integration/phase-3.6.3-scroll-bottom-20261130';

assert.match(loader, /const MANIFEST_URL = 'https:\/\/raw\.githubusercontent\.com\/jerinmiss620-web\/Tavern-Layout-Engine\/integration\/phase-3\.6\.3-scroll-bottom-20261130\/channels\/test\.json';/,
  'The installed Test Loader 0.3.8 manifest URL must remain unchanged.');
assert.equal(manifest.latest_version, manifest.release.version);
assert.match(manifest.latest_version, /^\d+\.\d+\.\d+$/);
assert.ok(workflow.includes('branches:\n      - main'));
assert.ok(workflow.includes('workflow_dispatch:'));
assert.ok(workflow.includes('ref: ' + branch));
assert.ok(workflow.includes('fetch-depth: 0'));
assert.ok(workflow.includes('git show origin/main:scripts/sync-test-feed-compat.mjs'));
assert.ok(workflow.includes('node "$RUNNER_TEMP/sync-test-feed-compat.mjs"'));
assert.ok(workflow.includes('git push origin HEAD:refs/heads/' + branch));
const compatibilityTestStep = workflow.indexOf('node tests/tle-test-feed-compat.test.mjs');
const compatibilityPushStep = workflow.indexOf('git push origin HEAD:refs/heads/' + branch);
assert.ok(compatibilityTestStep >= 0 && compatibilityPushStep > compatibilityTestStep,
  'The main-to-compat workflow must run dual-feed arbitration tests before pushing.');
assert.doesNotMatch(workflow, /updateRef|force:\s*false/,
  'The feed must merge main; it is no longer a pure fast-forward mirror.');
assert.match(readme, /每次 main 更新时，.*自动合并 main，分别保留版本号较新的 Test Core 与 Runtime package Manifest/);
assert.match(releaseGuide, /npm run release:test/);
assert.match(releaseGuide, /分别保留版本号较新的 Test Core Manifest 与 Test Runtime package Manifest/);

assert.equal(compareVersions('0.3.10', '0.3.9'), 1);
assert.equal(compareVersions('0.3.371', '0.3.372'), -1);
const makeManifest = (version, sha = 'a'.repeat(64), commitChar = 'a') => ({
  schema_version: 1,
  project: 'Tavern Layout Engine',
  channel: 'test',
  latest_version: version,
  minimum_loader_version: '0.3.8',
  release: {
    version,
    source_path: 'test-releases/v' + version + '/TLE.js',
    source_commit: commitChar.repeat(40),
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + commitChar.repeat(40) + '/test-releases/v' + version + '/TLE.js',
    sha256: sha,
    size_bytes: 123,
  },
  loader_release: {
    version: '0.3.8',
    source_path: 'loader/TLE-Remote-Loader-Test-0.3.8.js',
    source_commit: 'a'.repeat(40),
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
      'a'.repeat(40) + '/loader/TLE-Remote-Loader-Test-0.3.8.js',
    sha256: 'b'.repeat(64),
    size_bytes: 123,
  },
});
const withLoader = (manifest, version, commitChar, shaChar, minimum = '0.3.11') => ({
  ...manifest,
  minimum_loader_version: minimum,
  recommended_loader_version: version,
  loader_release: {
    version,
    source_path: 'loader/TLE-Remote-Loader-Test-' + version + '.js',
    source_commit: commitChar.repeat(40),
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/'
      + commitChar.repeat(40) + '/loader/TLE-Remote-Loader-Test-' + version + '.js',
    sha256: shaChar.repeat(64),
    size_bytes: 123,
  },
});
const older = makeManifest('0.3.371');
const newer = makeManifest('0.3.372', 'b'.repeat(64), 'b');
assert.equal(chooseTestManifest(older, newer), newer,
  'A newer main manifest must replace an older compatibility feed.');
assert.equal(chooseTestManifest(newer, older), newer,
  'A newer compatibility feed must survive an older main manifest.');
const sameVersionRepin = makeManifest('0.3.371', 'a'.repeat(64), 'c');
assert.equal(chooseTestManifest(older, sameVersionRepin), sameVersionRepin,
  'An equivalent same-version artifact may be re-pinned to a clean immutable commit.');
assert.throws(() => chooseTestManifest(older, makeManifest('0.3.371', 'b'.repeat(64), 'b')),
  /different source bytes/,
  'A same-version byte mismatch must stop synchronization.');


const sameCoreOldLoader = withLoader(older, '0.3.11', 'd', 'd');
const sameCoreNewLoader = withLoader(older, '0.3.12', 'c', 'c');
const sameCorePreviousLoader = withLoader(older, '0.3.13', 'b', 'b');
assert.equal(validateTestManifest(sameCorePreviousLoader), sameCorePreviousLoader,
  'Test Loader 0.3.13 remains a supported historical pinned Test Loader.');
const sameCorePreviousLoader = withLoader(older, '0.3.14', 'c', 'c');
assert.equal(validateTestManifest(sameCorePreviousLoader), sameCorePreviousLoader,
  'Test Loader 0.3.14 remains a supported historical pinned Test Loader.');
const sameCoreNextLoader = withLoader(older, '0.3.15', 'e', 'e', '0.3.15');
assert.equal(validateTestManifest(sameCoreNextLoader), sameCoreNextLoader,
  'Test Loader 0.3.15 must be accepted as the current personal Test Loader.');
assert.equal(chooseTestManifest(sameCoreNewLoader, sameCoreOldLoader), sameCoreNewLoader,
  'A newer Test Loader pin must survive a main merge when the Core version and bytes are unchanged.');
assert.equal(chooseTestManifest(sameCoreOldLoader, sameCoreNewLoader), sameCoreNewLoader,
  'A newer Test Loader pin on main must replace an older compatibility pin.');
assert.throws(
  () => chooseTestManifest(sameCoreNewLoader, withLoader(older, '0.3.12', 'd', 'd')),
  /same Test Loader version points to different source bytes/,
  'A same-version Test Loader byte conflict must stop synchronization.',
);

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
function integrationScenario(compatVersion, mainVersion, expectedVersion) {
  const temp = mkdtempSync(join(tmpdir(), 'tle-feed-merge-test-'));
  try {
    git(temp, 'init', '-b', 'main');
    git(temp, 'config', 'user.name', 'TLE test');
    git(temp, 'config', 'user.email', 'tle-test@example.invalid');
    mkdirSync(join(temp, 'channels'), { recursive: true });
    const baseManifest = makeManifest('0.3.369');
    writeFileSync(join(temp, 'channels/test.json'), JSON.stringify(baseManifest, null, 2) + '\n');
    writeFileSync(join(temp, 'README.md'), 'base\n');
    git(temp, 'add', '.');
    git(temp, 'commit', '-m', 'base');
    git(temp, 'branch', 'compat');
    git(temp, 'checkout', 'compat');
    writeFileSync(join(temp, 'channels/test.json'), JSON.stringify(makeManifest(compatVersion, 'c'.repeat(64), 'c'), null, 2) + '\n');
    git(temp, 'add', 'channels/test.json');
    git(temp, 'commit', '-m', 'advance compatibility feed');
    git(temp, 'checkout', 'main');
    writeFileSync(join(temp, 'channels/test.json'), JSON.stringify(makeManifest(mainVersion, 'd'.repeat(64), 'd'), null, 2) + '\n');
    writeFileSync(join(temp, 'README.md'), 'main update\n');
    git(temp, 'add', '.');
    git(temp, 'commit', '-m', 'advance main');
    git(temp, 'checkout', 'compat');

    const selected = syncTestFeedCompat({ cwd: temp, mainRef: 'main' });
    const actual = JSON.parse(readFileSync(join(temp, 'channels/test.json'), 'utf8'));
    assert.equal(actual.latest_version, expectedVersion);
    assert.equal(selected.latest_version, expectedVersion);
    assert.equal(readFileSync(join(temp, 'README.md'), 'utf8'), 'main update\n',
      'The compatibility branch must also receive unrelated main changes.');
    git(temp, 'merge-base', '--is-ancestor', 'main', 'HEAD');
    assert.equal(git(temp, 'status', '--porcelain'), '');
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
integrationScenario('0.3.371', '0.3.372', '0.3.372');
integrationScenario('0.3.373', '0.3.372', '0.3.373');



// Runtime package fixtures follow the current catalog; Loader 0.3.8 URL checks above remain a deliberate legacy-compatibility test.
assert.equal(RUNTIME_PACKAGE_FEED_PATH, 'channels/test-runtime-packages.json');
const makeRuntimePackageManifest = (version, sha = 'a'.repeat(64), commitChar = 'a') => {
  const sourcePath = 'runtime/packages/navigation/v' + navigationPackage.version + '/navigation.js';
  const sourceCommit = commitChar.repeat(40);
  return {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    api_version: 3,
    version,
    channel: 'test',
    packages: [{
      id: 'navigation',
      name: '侧边导航',
      version: navigationPackage.version,
      api_version: navigationPackage.api_version,
      settings_schema_version: navigationPackage.settings_schema_version,
      enabled_by_default: navigationPackage.enabled_by_default,
      permissions: navigationPackage.permissions,
      global_name: navigationPackage.globalName,
      source_path: sourcePath,
      source_commit: sourceCommit,
      source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
        sourceCommit + '/' + sourcePath,
      sha256: sha,
      size_bytes: 123,
      order: navigationPackage.order,
    }],
  };
};
const runtimeOlder = makeRuntimePackageManifest('0.3.380');
const runtimeNewer = makeRuntimePackageManifest('0.3.381', 'b'.repeat(64), 'b');
assert.equal(validateRuntimePackageManifest(runtimeOlder), runtimeOlder);
assert.equal(chooseRuntimePackageManifest(runtimeOlder, runtimeNewer), runtimeNewer,
  'A newer main Runtime package manifest must replace an older compatibility feed.');
assert.equal(chooseRuntimePackageManifest(runtimeNewer, runtimeOlder), runtimeNewer,
  'A newer compatibility Runtime package manifest must survive an older main feed.');
assert.throws(
  () => chooseRuntimePackageManifest(
    runtimeOlder,
    makeRuntimePackageManifest('0.3.380', 'b'.repeat(64), 'b'),
  ),
  /same Test Runtime package feed version points to different package bytes or metadata/,
  'A same-version package-byte mismatch must stop synchronization.',
);

function runtimeIntegrationScenario(compatVersion, mainVersion, expectedVersion) {
  const temp = mkdtempSync(join(tmpdir(), 'tle-runtime-feed-merge-test-'));
  try {
    git(temp, 'init', '-b', 'main');
    git(temp, 'config', 'user.name', 'TLE test');
    git(temp, 'config', 'user.email', 'tle-test@example.invalid');
    mkdirSync(join(temp, 'channels'), { recursive: true });
    writeFileSync(join(temp, 'channels/test.json'), JSON.stringify(makeManifest('0.3.369'), null, 2) + '\n');
    writeFileSync(join(temp, 'README.md'), 'base\n');
    git(temp, 'add', '.');
    git(temp, 'commit', '-m', 'base');
    git(temp, 'branch', 'compat');
    git(temp, 'checkout', 'compat');
    writeFileSync(join(temp, RUNTIME_PACKAGE_FEED_PATH),
      JSON.stringify(makeRuntimePackageManifest(compatVersion, 'c'.repeat(64), 'c'), null, 2) + '\n');
    git(temp, 'add', RUNTIME_PACKAGE_FEED_PATH);
    git(temp, 'commit', '-m', 'advance compatibility Runtime package feed');
    git(temp, 'checkout', 'main');
    writeFileSync(join(temp, RUNTIME_PACKAGE_FEED_PATH),
      JSON.stringify(makeRuntimePackageManifest(mainVersion, 'd'.repeat(64), 'd'), null, 2) + '\n');
    writeFileSync(join(temp, 'README.md'), 'main update\n');
    git(temp, 'add', '.');
    git(temp, 'commit', '-m', 'advance main Runtime package feed');
    git(temp, 'checkout', 'compat');

    const selected = syncTestFeedCompat({ cwd: temp, mainRef: 'main' });
    const actual = JSON.parse(readFileSync(join(temp, RUNTIME_PACKAGE_FEED_PATH), 'utf8'));
    assert.equal(actual.version, expectedVersion);
    assert.equal(selected.latest_version, '0.3.369',
      'The legacy Test Core manifest must remain intact while Runtime package feeds are arbitrated.');
    assert.equal(readFileSync(join(temp, 'README.md'), 'utf8'), 'main update\n',
      'The compatibility branch must receive unrelated main changes.');
    git(temp, 'merge-base', '--is-ancestor', 'main', 'HEAD');
    assert.equal(git(temp, 'status', '--porcelain'), '');
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
runtimeIntegrationScenario('0.3.381', '0.3.380', '0.3.381');
runtimeIntegrationScenario('0.3.380', '0.3.381', '0.3.381');

function loaderIntegrationScenario() {
  const temp = mkdtempSync(join(tmpdir(), 'tle-loader-feed-merge-test-'));
  try {
    git(temp, 'init', '-b', 'main');
    git(temp, 'config', 'user.name', 'TLE test');
    git(temp, 'config', 'user.email', 'tle-test@example.invalid');
    mkdirSync(join(temp, 'channels'), { recursive: true });
    const sameCore = makeManifest('0.3.369');
    writeFileSync(join(temp, 'channels/test.json'), JSON.stringify(sameCore, null, 2) + '\n');
    writeFileSync(join(temp, 'README.md'), 'base\n');
    git(temp, 'add', '.');
    git(temp, 'commit', '-m', 'base');
    git(temp, 'branch', 'compat');
    git(temp, 'checkout', 'compat');
    const compatibilityManifest = withLoader(sameCore, '0.3.12', 'c', 'c');
    writeFileSync(join(temp, 'channels/test.json'), JSON.stringify(compatibilityManifest, null, 2) + '\n');
    git(temp, 'add', 'channels/test.json');
    git(temp, 'commit', '-m', 'advance compatibility Loader');
    git(temp, 'checkout', 'main');
    const mainManifest = withLoader(sameCore, '0.3.11', 'd', 'd');
    writeFileSync(join(temp, 'channels/test.json'), JSON.stringify(mainManifest, null, 2) + '\n');
    writeFileSync(join(temp, 'README.md'), 'main update\n');
    git(temp, 'add', '.');
    git(temp, 'commit', '-m', 'advance main');
    git(temp, 'checkout', 'compat');
    const selected = syncTestFeedCompat({ cwd: temp, mainRef: 'main' });
    const actual = JSON.parse(readFileSync(join(temp, 'channels/test.json'), 'utf8'));
    assert.equal(actual.latest_version, '0.3.369');
    assert.equal(actual.loader_release.version, '0.3.12');
    assert.equal(selected.loader_release.version, '0.3.12');
    assert.equal(readFileSync(join(temp, 'README.md'), 'utf8'), 'main update\n');
    git(temp, 'merge-base', '--is-ancestor', 'main', 'HEAD');
    assert.equal(git(temp, 'status', '--porcelain'), '');
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
loaderIntegrationScenario();



console.log('TLE Test Loader 0.3.8 compatibility feed: legacy and Runtime package feed arbitration, merge preservation and Git integration pass.');
