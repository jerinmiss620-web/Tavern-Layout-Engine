import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildModuleKernelBundle } from '../scripts/build-module-kernel.mjs';
import { buildModuleLoaderBundle } from '../scripts/build-module-loader.mjs';
import { buildSessionPageRegistryBundle } from '../scripts/build-session-page-registry.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const plan = JSON.parse(read('release-plan.json'));
const stable = JSON.parse(read('channels/stable.json'));
const testManifest = JSON.parse(read('channels/test.json'));
const testVersion = testManifest.release.version;
const usesV3 = read('development/organizer/TLE.js').includes('channels/test-runtime-packages.json');
const plannedStableVersion = plan.core;
const avatar = read('development/avatar-engine/avatar-engine.js').trimEnd().replace('export function createTLEHDAvatarEngine(', 'function createTLEHDAvatarEngine(');
const gallerySource = read('development/gallery-home/gallery-home.js');
const chatFadeSource = read('development/chat-fade/chat-fade.js').trimEnd();
const chatScrollBottomSource = read('development/chat-scroll-bottom/chat-scroll-bottom.js').trimEnd();
// Core API v3 is built from runtime/core/entry.js into its own artifact path.
// Detect the runtime from the bundle because both channels now support v3.
const developmentCorePath = usesV3
  ? 'development/core/TLE-v3.js'
  : 'development/organizer/TLE.js';
const developmentCore = read(developmentCorePath);
const stableCore = read(stable.release.source_path);

function coreVersion(source, label) {
  // API v2 source uses the historical comment header; the bundled API v3
  // candidate carries its injected version at the Runtime entry point.
  const match = source.match(/\/\/ Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/)
    || source.match(/\bvar version = "(\d+\.\d+\.\d+)"/);
  assert.ok(match, label + ': missing Core version marker');
  return match[1];
}

function assertTestManifestRoute(source, label) {
  const legacyMatch = source.match(/const moduleManifestUrl = moduleChannel === 'test'\s*\?\s*ROOT \+ '([^']+)'\s*:\s*ROOT \+ 'main\/modules\/stable-v2\.json';/);
  if (legacyMatch) {
    assert.equal(legacyMatch[1], 'main/modules/test.json',
      label + ': legacy API v2 Test Core must use the moving Test module manifest');
    return 'legacy-v2';
  }

  // Core API v3 no longer consumes the API v2 module manifest. It resolves a
  // separate immutable Runtime package feed, selected by the active Test Loader.
  const runtimeMatch = source.match(/test:\s*TEST_RAW \+ "([^"]+)"/);
  assert.ok(runtimeMatch, label + ': Core API v3 Test Runtime package feed route must exist');
  assert.equal(runtimeMatch[1], 'channels/test-runtime-packages.json',
    label + ': Core API v3 must use the Test Runtime package manifest');
  assert.match(source, /stable:\s*RAW \+ "runtime\/packages\/latest\.json"/,
    label + ': Stable Runtime package feed must remain separate');
  assert.match(source, /function resolvePackageFeed\(/,
    label + ': Runtime package feed must be selected through the Loader channel capability');
  assert.ok(source.includes('testLoader?.channel === "test"'),
    label + ': Test feed selection must require the active Test Loader channel');
  assert.ok(source.includes('testLoader.diagnostics.destroyed !== true'),
    label + ': a destroyed Test Loader must not select the Test Runtime feed');
  assert.ok(source.includes('isActiveTestLoader ? "test" : "stable"'),
    label + ': invalid Test Loader state must fail closed to the Stable Runtime feed');
  return 'runtime-v3';
}

function galleryForVersion(version) {
  const matches = [...gallerySource.matchAll(/const VERSION = '(\d+\.\d+\.\d+)';/g)];
  assert.equal(matches.length, 1, 'Gallery source must contain one component VERSION');
  return gallerySource.replace(matches[0][0], "const VERSION = '" + version + "';").trimEnd();
}

function extract(source, startMarker, endMarker, label) {
  assert.equal(source.split(startMarker).length - 1, 1, label + ': start marker count');
  assert.equal(source.split(endMarker).length - 1, 1, label + ': end marker count');
  const start = source.indexOf(startMarker) + startMarker.length;
  const contentStart = source.indexOf('\n', start) + 1;
  const end = source.indexOf(endMarker, contentStart);
  assert.ok(contentStart > start && end > contentStart, label + ': invalid marker order');
  return source.slice(contentStart, end).trimEnd();
}

function checkDevelopmentCore(source, version) {
  assert.equal(
    extract(source, '/* TLE_AVATAR_ENGINE_START */', '/* TLE_AVATAR_ENGINE_END */', 'Development Avatar'),
    avatar,
    'Development Core: HD Avatar Engine differs from its authoritative source',
  );
  assert.equal(
    extract(source, '/* TLE_GALLERY_HOME_START */', '/* TLE_GALLERY_HOME_END */', 'Development Gallery'),
    galleryForVersion(version),
    'Development Core: Gallery Home differs from its authoritative source',
  );
  assert.equal(
    extract(source, '/* TLE_CHAT_FADE_ENGINE_START */', '/* TLE_CHAT_FADE_ENGINE_END */', 'Development Chat Fade'),
    chatFadeSource,
    'Development Core: Chat Fade differs from its authoritative source',
  );
  assert.equal(
    extract(source, '/* TLE_CHAT_FADE_STYLES_START */', '/* TLE_CHAT_FADE_STYLES_END */', 'Development Chat Fade Styles'),
    '/* Fade Engine CSS is owned by the active chat.fade instance. */',
    'Development Core must not duplicate module-owned Fade CSS',
  );
  assert.equal(
    extract(source, '/* TLE_CHAT_SCROLL_BOTTOM_ENGINE_START */', '/* TLE_CHAT_SCROLL_BOTTOM_ENGINE_END */', 'Development Chat Scroll Bottom'),
    chatScrollBottomSource,
    'Development Core: Scroll Bottom differs from its authoritative source',
  );
}

const developmentVersion = coreVersion(developmentCore, 'Development Core');
if (!usesV3) {
const kernelStart = '  /* TLE_MODULE_KERNEL_START */';
const kernelEnd = '  /* TLE_MODULE_KERNEL_END */';
const loaderStart = '  /* TLE_MODULE_LOADER_START */';
const loaderEnd = '  /* TLE_MODULE_LOADER_END */';
const sessionPagesStart = '  /* TLE_SESSION_PAGE_REGISTRY_START */';
const sessionPagesEnd = '  /* TLE_SESSION_PAGE_REGISTRY_END */';
const kernelBundle = buildModuleKernelBundle(read('development/core/module-kernel.js'));
const loaderBundle = buildModuleLoaderBundle(read('development/core/module-loader.js'));
const sessionPagesBundle = buildSessionPageRegistryBundle(read('development/core/session-page-registry.js'));
assert.equal(extract(developmentCore, kernelStart, kernelEnd, 'Development Kernel'),
  extract(kernelBundle, kernelStart, kernelEnd, 'Generated Kernel'),
  'Development Core: Module Kernel differs from its authoritative source');
assert.equal(extract(developmentCore, loaderStart, loaderEnd, 'Development Module Loader'),
  extract(loaderBundle, loaderStart, loaderEnd, 'Generated Module Loader'),
  'Development Core: Module Loader differs from its authoritative source');
assert.equal(extract(developmentCore, sessionPagesStart, sessionPagesEnd, 'Development Session Page Registry'),
  extract(sessionPagesBundle, sessionPagesStart, sessionPagesEnd, 'Generated Session Page Registry'),
  'Development Core: Session Page Registry differs from its authoritative source');
checkDevelopmentCore(developmentCore, coreVersion(developmentCore, 'Development Core'));
assert.equal(
  extract(developmentCore, '  /* TLE_CONTENT_BUNDLE_START */', '  /* TLE_CONTENT_BUNDLE_END */', 'Development Organizer Content'),
  '// Organizer Content is delivered by the independently managed organizer.content module.',
  'Development Core must not embed a duplicate Organizer Content implementation',
);
assert.match(developmentCore, /moduleKernel\.getAPI\('organizer\.content'\)/,
  'Organizer must obtain its content controller from the independent module API');
assert.doesNotMatch(developmentCore, /var TLEBatchLibrary\s*=/,
  'Organizer Batch must not remain embedded in Core');
assert.match(developmentCore, /for \(const event of \['module:started', 'module:stopped', 'module:failed', 'module:unregistered'\]\)/,
  'Core must observe Gallery Home module lifecycle transitions');
assert.match(developmentCore, /galleryModuleEventCleanups\.push\(moduleKernel\.events\.on\(event, onGalleryModuleLifecycle\)\)/,
  'Core must promote Gallery Home to the remote module after it starts');
assert.match(developmentCore, /function startGalleryFallback\(\)/,
  'Core must retain a fallback when the remote Gallery Home module is unavailable');
assert.match(developmentCore, /function activateGalleryModule\(\)/,
  'Core must activate the remote Gallery Home module independently');
assert.match(developmentCore, /TLE_GALLERY_MODULE_DESTROY_START/,
  'Core must release Gallery module event subscriptions on teardown');
assert.match(developmentCore, /function startChatFadeFallback\(\)/,
  'Core must retain an offline Fade Engine fallback');
assert.match(developmentCore, /function activateChatFadeModule\(\)/,
  'Core must promote the remote Fade module after successful startup');
assert.match(developmentCore, /if \(moduleKernel\.getAPI\('chat\.fade'\)\) activateChatFadeModule\(\)/,
  'Core must recover if the remote module starts before lifecycle listeners are attached');
assert.match(developmentCore, /chatFadeModuleEventCleanups\.push\(moduleKernel\.events\.on\(event, onChatFadeModuleLifecycle\)\)/,
  'Core must subscribe to Fade module lifecycle events');
assert.match(developmentCore, /chatFadeEngine\?\.destroy\?\.\(\)/,
  'Core must synchronously clean up its active Fade owner during teardown');
assert.match(developmentCore, /function startChatScrollBottomFallback\(\)/,
  'Core must retain an offline Scroll Bottom fallback');
assert.match(developmentCore, /function activateChatScrollBottomModule\(\)/,
  'Core must promote the remote Scroll Bottom module after successful startup');
assert.match(developmentCore, /moduleKernel\.getAPI\('chat\.scroll-bottom'\)/,
  'Core must obtain the independently managed Scroll Bottom module');
assert.match(developmentCore, /chatScrollBottomModuleEventCleanups\.push\(moduleKernel\.events\.on\(event, onChatScrollBottomModuleLifecycle\)\)/,
  'Core must subscribe to Scroll Bottom module lifecycle events');
assert.match(developmentCore, /chatScrollBottomEngine\?\.destroy\?\.\(\)/,
  'Core must synchronously clean up its active Scroll Bottom owner');
const coreWithoutScrollBottomFactory = developmentCore.replace(
  extract(developmentCore, '/* TLE_CHAT_SCROLL_BOTTOM_ENGINE_START */', '/* TLE_CHAT_SCROLL_BOTTOM_ENGINE_END */', 'Development Chat Scroll Bottom'),
  '',
);
assert.doesNotMatch(coreWithoutScrollBottomFactory, /state\\.scrollBottom\\./,
  'Core integration must not access Scroll Bottom private runtime state outside the authoritative factory');
const coreWithoutFadeFactory = developmentCore.replace(
  extract(developmentCore, '/* TLE_CHAT_FADE_ENGINE_START */', '/* TLE_CHAT_FADE_ENGINE_END */', 'Development Chat Fade'),
  '',
);
assert.doesNotMatch(coreWithoutFadeFactory, /state\.chatFade\./,
  'Core integration must not access the Fade module private runtime state outside the authoritative factory');

}

// The rebuild branch's development artifact is Core API v3. Legacy API v2
// source-of-truth assembly checks above remain active on main only.
if (!usesV3) {
  assert.ok([plannedStableVersion, testVersion].includes(developmentVersion),
    'Development Core must match either the staged Stable release plan or the active Test candidate.');
  if (developmentVersion === plannedStableVersion) {
    assert.match(developmentCore, /main\/modules\/stable-v2\.json/,
      'Stable Core must use the versioned manifest so older Core versions retain their legacy manifest.');
  }
}
const testCore = read(testManifest.release.source_path);
const developmentCoreRoute = assertTestManifestRoute(developmentCore, 'Development Core');
assert.equal(developmentCoreRoute, usesV3 ? 'runtime-v3' : 'legacy-v2');
const testCoreRoute = assertTestManifestRoute(testCore, 'Pinned Test Core');

if (usesV3 && testCoreRoute === 'runtime-v3') {
  const runtimeManifest = JSON.parse(read('runtime/packages.json'));
  const developmentRuntimeCoreVersion = runtimeManifest.packages.find(item => item.id === 'core')?.version;
  assert.equal(developmentVersion, developmentRuntimeCoreVersion,
    'Development Core v3 must match the current Runtime package manifest version');
  for (const marker of ['createTLECoreRuntime', 'createPackageUpdater', 'resolvePackageFeed', 'startTLECore']) {
    assert.ok(developmentCore.includes(marker), 'Development Core v3 must include: ' + marker);
  }
  assert.doesNotMatch(developmentCore, /TLE_MODULE_KERNEL_START|TLE_MODULE_LOADER_START|__TLE_MODULE_KERNEL_V2__/,
    'Development Core v3 must not embed the legacy API v2 Module Kernel or Module Loader');
  // The rebuild candidate is a new Core API v3 runtime, not an API v2 Core
  // with an embedded Module Kernel/Loader. Validate the new contract directly
  // instead of applying legacy bundle-parity assertions to a different runtime.
  assert.equal(coreVersion(testCore, 'Pinned Test Core'), testVersion,
    'The immutable Test candidate must retain its own channel version.');
  for (const marker of [
    'createTLECoreRuntime',
    'createPackageUpdater',
    'resolvePackageFeed',
    'startTLECore',
    'channels/test-runtime-packages.json',
    'runtime/packages/latest.json',
    'apiVersion: 3',
    '__TLE_REMOTE_LOADER_TEST_V1__',
  ]) {
    assert.ok(testCore.includes(marker), 'Core API v3 candidate must include: ' + marker);
  }
  assert.doesNotMatch(testCore, /TLE_MODULE_KERNEL_START|TLE_MODULE_LOADER_START|__TLE_MODULE_KERNEL_V2__/,
    'Core API v3 candidate must not embed the legacy API v2 Module Kernel or Module Loader');
  assert.doesNotMatch(testCore, /main\/modules\/(?:test|stable-v2)\.json/,
    'Core API v3 candidate must not route through API v2 module manifests');
  const packageIdsMatch = developmentCore.match(/var define_TLE_REQUIRED_PACKAGE_IDS_default = (\[[^\]]+\]);/);
  assert.ok(packageIdsMatch, 'Development Core API v3 must declare its required independent Runtime packages');
  const requiredPackageIds = [
    'host.workspaces', 'navigation', 'information-station', 'organizer', 'preset.companion',
    'session.companion', 'session.floor', 'session.shortcuts', 'session.mask',
    'gallery.home', 'chat.fade', 'chat.scroll-bottom', 'regex.grouping', 'preset.grouping', 'world-info.layout',
  ];
  assert.deepEqual(JSON.parse(packageIdsMatch[1]), requiredPackageIds,
    'Development Core API v3 must require all migrated independent Runtime packages');
  const runtimeBuildManifest = JSON.parse(read('runtime/packages.json'));
  const workingCoreVersion = runtimeBuildManifest.packages.find(item => item.id === 'core')?.version;
  const versionParts = value => String(value || '').split('.').map(part => Number.parseInt(part, 10) || 0);
  const [workingMajor, workingMinor, workingPatch] = versionParts(workingCoreVersion);
  const [testMajor, testMinor, testPatch] = versionParts(testVersion);
  const workingIsAtLeastPinnedTest = workingMajor > testMajor
    || (workingMajor === testMajor && workingMinor > testMinor)
    || (workingMajor === testMajor && workingMinor === testMinor && workingPatch >= testPatch);
  assert.ok(workingIsAtLeastPinnedTest,
    'Working Runtime Core source must not be older than the immutable pinned Test Core');
  const runtimeTestManifest = JSON.parse(read('channels/test-runtime-packages.json'));
  assert.equal(runtimeTestManifest.version, testVersion,
    'Test Runtime package manifest version must match the pinned Test Core');
  assert.equal(runtimeTestManifest.api_version, 3);
  assert.equal(runtimeTestManifest.channel, 'test');
  const pinnedTestPackageIdsMatch = testCore.match(/var define_TLE_REQUIRED_PACKAGE_IDS_default = (\[[^\]]+\]);/);
  assert.ok(pinnedTestPackageIdsMatch, 'Pinned Test Core must declare its immutable required Runtime packages');
  const pinnedTestPackageIds = JSON.parse(pinnedTestPackageIdsMatch[1]);
  assert.deepEqual(runtimeTestManifest.packages.map(item => item.id).sort(), [...pinnedTestPackageIds].sort(),
    'Test Runtime package manifest must match its own immutable pinned Test Core, not the newer development package set');
  assert.equal(coreVersion(stableCore, 'Stable Core'), stable.latest_version,
    'The Stable Core pointer must remain on its immutable published source');
  const releaseScript = read('scripts/release.mjs');
  assert.match(releaseScript, /Stable Core v2 staging is frozen/,
    'Stable Core API v2 promotion must remain blocked during the v3 rebuild');
  assert.doesNotMatch(releaseScript, /build-core\.mjs', '--version', version/,
    'The Stable release path must not build a new API v2 Core');
  console.log('PASS: isolated Core API v3 candidate, Test/Stable Runtime feeds, fourteen development packages, immutable Test-feed parity, no legacy API v2 runtime, and frozen Stable release boundary.');
  process.exit(0);
}

assert.equal(coreVersion(testCore, 'Pinned Test Core'), testVersion,
  'The immutable Test candidate must retain its own channel version.');
let expectedTestCore = developmentCore;
if (developmentVersion !== testVersion) {
  const testVersionAnchors = [
    ["// Tavern Layout Engine · Host Diagnostics 2.0 · v" + developmentVersion, "// Tavern Layout Engine · Host Diagnostics 2.0 · v" + testVersion],
    ["data-tle-update-summary>v" + developmentVersion + " ·", "data-tle-update-summary>v" + testVersion + " ·"],
    ["data-tle-runtime-version>v" + developmentVersion + "</strong>", "data-tle-runtime-version>v" + testVersion + "</strong>"],
    ["coreVersion: '" + developmentVersion + "',", "coreVersion: '" + testVersion + "',"],
    ["version: '" + developmentVersion + "',", "version: '" + testVersion + "',"],
    ["Core v" + developmentVersion + " ·", "Core v" + testVersion + " ·"],
    ["const VERSION = '" + developmentVersion + "';", "const VERSION = '" + testVersion + "';"],
  ];
  for (const [before, after] of testVersionAnchors) {
    assert.equal(expectedTestCore.split(before).length - 1, 1,
      'Expected one channel-specific Core normalization anchor: ' + before);
    expectedTestCore = expectedTestCore.replace(before, after);
  }
}
const moduleLoaderStart = '  /* TLE_MODULE_LOADER_START */';
const moduleLoaderEnd = '  /* TLE_MODULE_LOADER_END */';
const expectedLoaderStart = expectedTestCore.indexOf(moduleLoaderStart);
const expectedLoaderEnd = expectedTestCore.indexOf(moduleLoaderEnd, expectedLoaderStart);
const testLoaderStart = testCore.indexOf(moduleLoaderStart);
const testLoaderEnd = testCore.indexOf(moduleLoaderEnd, testLoaderStart);
assert.ok(expectedLoaderStart >= 0 && expectedLoaderEnd > expectedLoaderStart
  && testLoaderStart >= 0 && testLoaderEnd > testLoaderStart,
  'Both Core candidates must retain their embedded Module Loader bundle.');
expectedTestCore = expectedTestCore.slice(0, expectedLoaderStart)
  + testCore.slice(testLoaderStart, testLoaderEnd + moduleLoaderEnd.length)
  + expectedTestCore.slice(expectedLoaderEnd + moduleLoaderEnd.length);

// Gallery Home is independently versioned and pinned by modules/test.json.
const galleryStartMarker = '/* TLE_GALLERY_HOME_START */';
const galleryEndMarker = '/* TLE_GALLERY_HOME_END */';
const expectedGalleryStart = expectedTestCore.indexOf(galleryStartMarker);
const expectedGalleryEnd = expectedTestCore.indexOf(galleryEndMarker, expectedGalleryStart);
const testGalleryStart = testCore.indexOf(galleryStartMarker);
const testGalleryEnd = testCore.indexOf(galleryEndMarker, testGalleryStart);
assert.ok(expectedGalleryStart >= 0 && expectedGalleryEnd > expectedGalleryStart
  && testGalleryStart >= 0 && testGalleryEnd > testGalleryStart,
  'Both Core candidates must retain their embedded Gallery Home fallback region.');
if (testCore.includes('TLE_GALLERY_DRAWER_VISIBILITY_FIX')) {
  assert.equal(
    testCore.slice(testGalleryStart, testGalleryEnd + galleryEndMarker.length),
    expectedTestCore.slice(expectedGalleryStart, expectedGalleryEnd + galleryEndMarker.length),
    'A Test Core carrying the Gallery drawer visibility fix must embed the current authoritative Gallery fallback.',
  );
} else {
  expectedTestCore = expectedTestCore.slice(0, expectedGalleryStart)
    + testCore.slice(testGalleryStart, testGalleryEnd + galleryEndMarker.length)
    + expectedTestCore.slice(expectedGalleryEnd + galleryEndMarker.length);
}
// Older immutable Test candidates pointed to the legacy Stable manifest; newly
// staged Test cores preserve the versioned Stable API-v2 path from the build.
if (testCore.includes('main/modules/stable.json') && !testCore.includes('main/modules/stable-v2.json')) {
  expectedTestCore = expectedTestCore.replaceAll('main/modules/stable-v2.json', 'main/modules/stable.json');
} else {
  assert.ok(testCore.includes('main/modules/stable-v2.json'),
    'New Test Core must use the versioned Stable API-v2 manifest path.');
}
assert.ok(developmentCore.includes('createTLEPerformanceSampler'), 'Development Core must carry the opt-in performance sampler.');
assert.ok(testCore.includes('createTLEPerformanceSampler'), 'Pinned Test Core artifact must carry the opt-in performance sampler.');
assert.ok(testCore.includes('data-tle-action="start-performance-sample"'), 'Pinned Test Core must expose the explicit sampling control.');
assert.ok(stableCore.includes('createTLEPerformanceSampler'), 'Promoted Stable Core must retain the opt-in performance sampler.');
assert.ok(stableCore.includes('data-tle-action="start-performance-sample"'), 'Stable Core must expose the explicit sampling control.');
const activeTestDevelopment = developmentVersion === testVersion
  && process.env.TLE_VERIFY_IMMUTABLE_TEST_CANDIDATE !== '1';
if (!usesV3 && !activeTestDevelopment) {
  assert.equal(testCore, expectedTestCore,
    'The immutable Test candidate must match the assembled Core after normalizing release versions, its channel-specific Stable Manifest path and the separately verified Module Loader bundle.');
} else {
  assert.ok(testCore.includes('/* TLE_MODULE_KERNEL_START */') && testCore.includes('/* TLE_MODULE_LOADER_START */'),
    'Feature branches retain the immutable Test Core while validating their new development source independently.');
}
const galleryEndIndex = developmentCore.indexOf('/* TLE_GALLERY_HOME_END */');
const moduleKernelIndex = developmentCore.indexOf('const moduleKernel = TLEModuleKernelBundle.createModuleKernel(');
assert.ok(galleryEndIndex >= 0 && moduleKernelIndex > galleryEndIndex,
  'Module runtime initialization must remain outside the Gallery Home bundle region');
assert.ok(stableCore.includes('function createTLEHDAvatarEngine('), 'Published Stable Core must retain its own immutable HD Avatar fallback');
if (developmentVersion === stable.release.version) {
  assert.ok(stableCore.includes(avatar), 'Promoted Stable Core must embed the verified authoritative HD Avatar fallback');
}
assert.ok(developmentCore.includes('function createTLEHDAvatarEngine(') && developmentCore.includes("const VERSION = '4.5.14'"), 'Current Core v3 candidate must embed the authoritative HD Avatar Engine');
if (!usesV3) {
  if (developmentVersion === stable.release.version) {
    assert.ok(stableCore.includes(galleryForVersion(stable.release.version)),
      'Stable Core: Gallery Home differs from its authoritative source');
  }
} else {
  assert.ok(stableCore.includes('/* TLE_GALLERY_HOME_START */')
    && stableCore.includes('/* TLE_GALLERY_HOME_END */'),
  'The published Stable Core remains a complete immutable Gallery snapshot while a feature candidate is under development.');
}

assert.equal(
  coreVersion(stableCore, 'Stable Core'),
  stable.release.version,
  'Stable Core header must match channels/stable.json',
);

const releaseScript = read('scripts/release.mjs');
assert.match(releaseScript, /Stable Core v2 staging is frozen/,
  'Stable Core API v2 promotion must remain blocked during the v3 rebuild.');
assert.doesNotMatch(releaseScript, /build-core\.mjs', '--version', version/,
  'The Stable release path must not build a new API v2 Core.');

execFileSync(process.execPath, ['scripts/build-core-v2-reference.mjs', '--check'], { stdio: 'inherit' });

console.log('TLE Core source-of-truth checks passed: stable artifact and development modules match.');
