import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildModuleKernelBundle } from '../scripts/build-module-kernel.mjs';
import { buildModuleLoaderBundle } from '../scripts/build-module-loader.mjs';
import { buildSessionPageRegistryBundle } from '../scripts/build-session-page-registry.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const plan = JSON.parse(read('release-plan.json'));
const stable = JSON.parse(read('latest.json'));
const testManifest = JSON.parse(read('channels/test.json'));
const testVersion = testManifest.release.version;
const candidateRef = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF
  || execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();
const isNonMainCandidate = Boolean(candidateRef) && candidateRef !== 'main'
  && candidateRef !== 'refs/heads/main';
const plannedStableVersion = plan.core;
const avatar = read('development/avatar-engine/avatar-engine.js').trimEnd();
const gallerySource = read('development/gallery-home/gallery-home.js');
const chatFadeSource = read('development/chat-fade/chat-fade.js').trimEnd();
const chatScrollBottomSource = read('development/chat-scroll-bottom/chat-scroll-bottom.js').trimEnd();
const developmentCore = read('development/organizer/TLE.js');
const organizerResourcesSource = read('modules/src/organizer-resources.js');
const organizerParentSource = read('modules/src/organizer.js');
const stableCore = read(stable.release.source_path);

function coreVersion(source, label) {
  const match = source.match(/\/\/ Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/);
  assert.ok(match, label + ': missing Core version header');
  return match[1];
}

const TEST_COMPAT_MODULE_MANIFEST = 'integration/phase-3.6.3-scroll-bottom-20261130/modules/test.json';

function assertTestManifestRoute(source, label) {
  const match = source.match(/const moduleManifestUrl = moduleChannel === 'test'\s*\?\s*ROOT \+ '([^']+)'\s*:\s*ROOT \+ 'main\/modules\/stable-v2\.json';/);
  assert.ok(match, label + ': explicit Test module manifest route must exist');
  assert.equal(match[1], TEST_COMPAT_MODULE_MANIFEST,
    label + ': Test Core must not pin a historical module manifest Commit');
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
assert.match(developmentCore, /moduleKernel\.getAPI\('organizer'\)/,
  'Core must delegate the Organizer workspace to its parent module');
assert.match(organizerParentSource, /context\.modules\.getAPI\('organizer\.resources'\)/,
  'Organizer parent must resolve the Resources child through its declared dependency');
assert.match(organizerParentSource, /context\.modules\.getAPI\('organizer\.content'\)/,
  'Organizer parent must resolve the Content child through its declared dependency');
assert.match(organizerResourcesSource, /contentAPI\.create\(/,
  'Resources must consume the Content API injected by its parent rather than resolving siblings itself');
assert.doesNotMatch(organizerResourcesSource, /context\.modules\.getAPI|moduleKernel\.getAPI/,
  'Organizer Resources must not directly depend on sibling module lookup');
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
const developmentVersion = coreVersion(developmentCore, 'Development Core');
assert.ok([plannedStableVersion, testVersion].includes(developmentVersion),
  'Development Core must match either the staged Stable release plan or the active Test candidate.');
if (developmentVersion === plannedStableVersion) {
  assert.match(developmentCore, /main\/modules\/stable-v2\.json/,
    'Stable Core must use the versioned manifest so older Core versions retain their legacy manifest.');
}

const testCore = read(testManifest.release.source_path);
assertTestManifestRoute(developmentCore, 'Development Core');
const pinnedTestManifestRoute = testCore.match(/const moduleManifestUrl = moduleChannel === 'test'\\s*\\?\\s*ROOT \\+ '([^']+)'\\s*:\\s*ROOT \\+ 'main\\/modules\\/stable-v2\\.json';/);
assert.ok(pinnedTestManifestRoute, 'Pinned Test Core must retain an explicit Test module manifest route.');
assert.ok([TEST_COMPAT_MODULE_MANIFEST, 'main/modules/test.json'].includes(pinnedTestManifestRoute[1]),
  'Pinned Test Core must use either the current Test compatibility manifest or its previously published main manifest.');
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
if (!isNonMainCandidate && !activeTestDevelopment) {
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
assert.ok(testCore.includes(avatar), 'Pinned Test Core must embed the current authoritative HD Avatar Engine');
if (!isNonMainCandidate) {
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
  'Stable Core header must match latest.json',
);

const releaseScript = read('scripts/release.mjs');
assert.match(releaseScript, /if \(arg === 'core'\) writeFileSync\('development\/organizer\/TLE\.js', source\)/,
  'Core staging must advance the authoritative development source to the candidate version');
assert.match(releaseScript, /const authoritativeSourcePath = arg === 'core' \? 'development\/organizer\/TLE\.js' : sourcePath\(arg\)/,
  'Core staging must originate from the development source');
assert.match(releaseScript, /Staged Core must be generated from the authoritative development source/);
assert.match(releaseScript, /build-core\.mjs', '--version', version/,
  'Core staging must use explicit version anchors rather than global string replacement');
assert.match(releaseScript, /const source = arg === 'core'\s*\?\s*read\(authoritativeSourcePath\)\s*:\s*read\(authoritativeSourcePath\)\.replaceAll\(plan\[arg\], version\)/,
  'Only Loader staging may retain version replacement; Core staging must use explicit builder anchors');

execFileSync(process.execPath, ['scripts/build-core.mjs', '--check'], { stdio: 'inherit' });

console.log('TLE Core source-of-truth checks passed: stable artifact and development modules match.');
