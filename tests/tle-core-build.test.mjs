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
const plannedStableVersion = plan.core;
const avatar = read('development/avatar-engine/avatar-engine.js').trimEnd();
const gallerySource = read('development/gallery-home/gallery-home.js');
const chatFadeSource = read('development/chat-fade/chat-fade.js').trimEnd();
const chatScrollBottomSource = read('development/chat-scroll-bottom/chat-scroll-bottom.js').trimEnd();
const developmentCore = read('development/organizer/TLE.js');
const stableCore = read(stable.release.source_path);

function normalizePerformanceSamplerOverlay(source) {
  const replaceOnce = (before, after, label) => {
    assert.equal(source.split(before).length - 1, 1, 'Performance sampler normalization anchor: ' + label);
    source = source.replace(before, after);
  };
  const samplerStart = '  /* TLE_PERFORMANCE_SAMPLER_START */';
  const samplerEnd = '  /* TLE_PERFORMANCE_SAMPLER_END */';
  const start = source.indexOf(samplerStart);
  const end = source.indexOf(samplerEnd, start);
  assert.ok(start >= 0 && end > start, 'Performance sampler source markers must be present together.');
  // Removing the development-only sampler must also remove its leading boundary newline;
  // otherwise the generated Test Core differs from the pinned artifact by one blank line.
  const beforeSampler = source.slice(0, start);
  const afterSampler = source.slice(end + samplerEnd.length);
  source = beforeSampler + afterSampler.replace(/^\\n/, '');
  replaceOnce(
    "  const PERFORMANCE_SAMPLER_KEY = '__TLE_PERFORMANCE_SAMPLER_V1__';\n  const performanceSampler = createTLEPerformanceSampler(HOST_WIN);\n  HOST_WIN[PERFORMANCE_SAMPLER_KEY] = performanceSampler;\n",
    '',
    'sampler global registration',
  );
  replaceOnce(
    '            <div class="tle-action-group">\n              <button class="tle-action" type="button" data-tle-action="start-performance-sample">开始性能采样</button>\n              <button class="tle-action" type="button" data-tle-action="stop-performance-sample" disabled>停止并导出性能报告</button>\n            </div>\n            <p class="tle-muted" data-tle-performance-status aria-live="polite">性能采样默认关闭；开始后记录已接入的 TLE 观察器、操作耗时与浏览器 Long Task，不读取聊天内容。</p>\n',
    '',
    'sampler panel controls',
  );
  replaceOnce('      performanceSampling: performanceSampler.snapshot(),\n', '', 'diagnostic snapshot field');
  const helperStart = source.indexOf('  function updatePerformanceSampleUI(message) {');
  const helperEnd = source.indexOf('  async function copyDiagnosticReport() {', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, 'Performance sample UI helpers must be present.');
  source = source.slice(0, helperStart) + source.slice(helperEnd);
  replaceOnce("    if (action === 'start-performance-sample') startPerformanceSample();\n", '', 'start action');
  replaceOnce("    if (action === 'stop-performance-sample') void stopAndCopyPerformanceSample();\n", '', 'stop action');
  replaceOnce('    performanceSampler.destroy();\n    if (HOST_WIN[PERFORMANCE_SAMPLER_KEY] === performanceSampler) delete HOST_WIN[PERFORMANCE_SAMPLER_KEY];\n', '', 'sampler teardown');
  replaceOnce("  moduleLoaderReady = performanceSampler.measure('core.module-loader.startup', () => moduleLoader.start())", '  moduleLoaderReady = moduleLoader.start()', 'module-loader timing');
  const observerWrappers = [
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.global-search.body', records => {", "new HOST_WIN.MutationObserver(records => {", "global search open"],
    ["      }));\n      search.observer.observe(HOST_DOC.body", "      });\n      search.observer.observe(HOST_DOC.body", "global search close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.chat-shortcut.body', records => {", "new HOST_WIN.MutationObserver(records => {", "chat shortcut open"],
    ["  }));\n  state.chatShortcutObserver.observe(HOST_DOC.body", "  });\n  state.chatShortcutObserver.observe(HOST_DOC.body", "chat shortcut close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.layout.body', records => {", "new HOST_WIN.MutationObserver(records => {", "layout open"],
    ["  }));\n  state.observer.observe(HOST_DOC.body", "  });\n  state.observer.observe(HOST_DOC.body", "layout close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.preset-folds.body', records => {", "new HOST_WIN.MutationObserver(records => {", "preset folds open"],
    ["  }));\n  presetFoldObserver.observe(HOST_DOC.body", "  });\n  presetFoldObserver.observe(HOST_DOC.body", "preset folds close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.theme-controls.body', (records) => {", "new HOST_WIN.MutationObserver((records) => {", "theme controls open"],
    ["  }));\n  state.themeObserver.observe(HOST_DOC.body", "  });\n  state.themeObserver.observe(HOST_DOC.body", "theme controls close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.advanced-formatting.body', records => {", "new HOST_WIN.MutationObserver(records => {", "advanced formatting open"],
    ["  }));\n  advancedFormattingInitObserver.observe(HOST_DOC.body", "  });\n  advancedFormattingInitObserver.observe(HOST_DOC.body", "advanced formatting close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.reasoning-format.body', records => {", "new HOST_WIN.MutationObserver(records => {", "reasoning format open"],
    ["  }));\n  reasoningFormatObserver.observe(HOST_DOC.body", "  });\n  reasoningFormatObserver.observe(HOST_DOC.body", "reasoning format close"],
  ];
  for (const [before, after, label] of observerWrappers) replaceOnce(before, after, label);
  replaceOnce(
    "  function scan() {\n    return performanceSampler.measure('core.layout.scan', scanImpl);\n  }\n\n  function scanImpl() {",
    '  function scan() {',
    'layout scan timing',
  );
  return source;
}

function coreVersion(source, label) {
  const match = source.match(/\/\/ Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/);
  assert.ok(match, label + ': missing Core version header');
  return match[1];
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
const developmentVersion = coreVersion(developmentCore, 'Development Core');
assert.ok([plannedStableVersion, testVersion].includes(developmentVersion),
  'Development Core must match either the staged Stable release plan or the active Test candidate.');
if (developmentVersion === plannedStableVersion) {
  assert.match(developmentCore, /main\/modules\/stable-v2\.json/,
    'Stable Core must use the versioned manifest so older Core versions retain their legacy manifest.');
}

const testCore = read(testManifest.release.source_path);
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
expectedTestCore = normalizePerformanceSamplerOverlay(expectedTestCore);
assert.ok(developmentCore.includes('createTLEPerformanceSampler'), 'Development Core must carry the opt-in performance sampler.');
assert.ok(!stableCore.includes('createTLEPerformanceSampler'), 'Published Stable Core must remain unchanged by the diagnostic-only candidate.');
assert.equal(testCore, expectedTestCore,
  'The immutable Test candidate must match the assembled Core after normalizing release versions, its channel-specific Stable Manifest path and the separately verified Module Loader bundle.');
const galleryEndIndex = developmentCore.indexOf('/* TLE_GALLERY_HOME_END */');
const moduleKernelIndex = developmentCore.indexOf('const moduleKernel = TLEModuleKernelBundle.createModuleKernel(');
assert.ok(galleryEndIndex >= 0 && moduleKernelIndex > galleryEndIndex,
  'Module runtime initialization must remain outside the Gallery Home bundle region');
assert.ok(stableCore.includes(avatar), 'Stable Core: HD Avatar Engine differs from its authoritative source');
const candidateRef = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF
  || execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();
const isNonMainCandidate = Boolean(candidateRef) && candidateRef !== 'main'
  && candidateRef !== 'refs/heads/main';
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
