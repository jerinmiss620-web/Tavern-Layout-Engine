import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';

// Real, complete Bootstrap/Loader/Core sources execute in a Tavern Helper iframe.
// Only host facilities, network publication and elapsed scheduler time are simulated.
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const canonicalUrl = url => String(url).replace(
  /^https:\/\/(?:cdn|fastly)\.jsdelivr\.net\/gh\/jerinmiss620-web\/Tavern-Layout-Engine@([^/]+)\//,
  'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/$1/');

const publishedPlan = JSON.parse(read('release-plan.json'));
const publishedManifest = JSON.parse(read('loader/latest.json'));
const hasStableV2Loader = /^2\./.test(publishedPlan.loader);
const proof = hasStableV2Loader && JSON.parse(read('distribution/stable/latest.json'));
const header = hasStableV2Loader && JSON.parse(proof.payload);
const bundlePath = hasStableV2Loader && 'distribution/stable/' + header.sha256 + '.json';
let bundleSource = hasStableV2Loader && read(bundlePath);
let replayPublished = false;
let bundleRequests = 0;
const legacyLoaderManifest = JSON.parse(read('tests/fixtures/loader-0.3.13-manifest.json'));
const plan = { ...publishedPlan, loader: legacyLoaderManifest.latest_version };
const feed = JSON.parse(read('runtime/packages/latest.json'));
const compareCoreVersion = (left, right) => { const a = String(left).split('.').map(Number); const b = String(right).split('.').map(Number); return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; };
assert.ok(compareCoreVersion(feed.version, plan.core) >= 0,
  'Runtime package feed must not be older than the Stable Core baseline during a staged candidate.');
const publishedV2 = Boolean(hasStableV2Loader && header.version === feed.version);
assert.equal(feed.channel, 'stable');
assert.equal(feed.api_version, 3);
assert.equal(feed.packages.length, 15);
assert.deepEqual(feed.packages.filter(item => !item.enabled_by_default).map(item => item.id),
  ['regex.grouping', 'preset.grouping', 'world-info.layout']);
assert.ok(feed.packages.some(item => item.id === 'preset.companion' && item.enabled_by_default));
const pinned = new Map();
for (const item of feed.packages) {
  const source = read(item.source_path);
  assert.equal(Buffer.byteLength(source), item.size_bytes);
  assert.equal(createHash('sha256').update(source).digest('hex'), item.sha256);
  assert.match(item.source_commit, /^[0-9a-f]{40}$/);
  assert.equal(item.source_path, 'runtime/packages/' + item.id + '/v' + item.version + '/' + item.id + '.js');
  assert.equal(item.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + item.source_commit + '/' + item.source_path);
  pinned.set(item.source_url, source);
}
assert.equal(pinned.size, feed.packages.length);
const staleStableManifest = JSON.parse(read('tests/fixtures/stale-stable-manifest-v0.3.351.json'));
let bootstrap = read(`loader/bootstrap/TLE-Permanent-Bootstrap-${plan.bootstrap}.js`);
let publishedLoaderSource = read(`loader/runtime/v${publishedPlan.loader}/TLE-Remote-Loader.js`);
let loaderSource = read(legacyLoaderManifest.release.source_path);
let coreSource = read(`releases/v${plan.core}/TLE.js`);
const increment = (version, offset) => { const parts = version.split('.').map(Number); parts[2] += offset; return parts.join('.'); };
const CV = Array.from({length: 6}, (_,i) => increment(plan.core, i));
const LV = Array.from({length: 5}, (_,i) => increment(plan.loader, i));
if (process.argv.includes('--remote')) {
  const remoteRef = process.env.GITHUB_HEAD_REF || 'main';
  const base = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + remoteRef + '/';
  const download = async url => { const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30000) }); assert.ok(r.ok); return r.text(); };
  assert.deepEqual(JSON.parse(await download(base + 'runtime/packages/latest.json?_tle=' + Date.now())), feed);
  await Promise.all([...pinned].map(async ([url, source]) => assert.equal(await download(url), source)));
  const bootPackage = JSON.parse(await download(base + `loader/bootstrap/TLE-Permanent-Bootstrap-${plan.bootstrap}.json?_tle=${Date.now()}`));
  assert.equal(bootPackage.content, bootstrap); bootstrap = bootPackage.content;
  for (const kind of ['loader','core']) {
    const manifest = JSON.parse(await download(base + (kind === 'loader' ? 'loader/latest.json' : 'channels/stable.json') + '?_tle=' + Date.now()));
    assert.equal(manifest.latest_version, publishedPlan[kind]);
    const source = await download(manifest.release.source_url);
    assert.equal(Buffer.byteLength(source), manifest.release.size_bytes);
    assert.equal(createHash('sha256').update(source).digest('hex'), manifest.release.sha256);
    assert.equal(source, kind === 'loader' ? publishedLoaderSource : coreSource);
    if (kind === 'loader') {
      assert.deepEqual(manifest, publishedManifest);
      publishedLoaderSource = source;
    } else coreSource = source;
  }
  if (publishedV2) {
    assert.deepEqual(JSON.parse(await download(base + 'distribution/stable/latest.json')), proof);
    const pinnedRaw = header.origins.find(url => /^https:\/\/raw\.githubusercontent\.com\/jerinmiss620-web\/Tavern-Layout-Engine\/[a-f0-9]{40}\/distribution\/stable\/$/.test(url));
    assert.ok(pinnedRaw, 'Signed release needs an immutable bundle URL');
    const remote = await download(pinnedRaw + header.sha256 + '.json');
    assert.equal(remote, bundleSource);
    bundleSource = remote;
  }
  console.log('Fetched and verified the published GitHub Bootstrap, Loader and Core; replaying the full-source chain with those bytes.');
}
const B = '__TLE_REMOTE_BOOTSTRAP_V1__', L = '__TLE_REMOTE_LOADER_STABLE_V1__', C = '__TAVERN_LAYOUT_ENGINE_V02__';
const AUTO = 'tle.loader.stable.autoUpdate.v1';
const rootURL = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
const sources = new Map();
let compatManifest, blockCore = false, forceApiFallback = false, apiFallbackRequests = 0;
let loaderManifest, coreManifest, offline = false, corrupt = false;
const stableModuleManifest = {
  schema_version: 1,
  project: 'Tavern Layout Engine',
  channel: 'stable',
  core_api_version: 2,
  modules: [],
};
let db = new IDBFactory(), storage = new Map([['tle.diagnosticMode', 'true']]), dom, host, frame, timers, errors, executed;
let failWrite = () => false;
let staleCoreCdnRequests = 0;
const originalPut = IDBObjectStore.prototype.put;
IDBObjectStore.prototype.put = function(value, ...args) {
  if (failWrite(this.transaction.db.name, value)) throw new DOMException('simulated storage failure', 'QuotaExceededError');
  return originalPut.call(this, value, ...args);
};
async function writeCache(name, slot, value) {
  const request = db.open(name, 1);
  request.onupgradeneeded = () => request.result.createObjectStore('records', { keyPath: 'slot' });
  const database = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  const tx = database.transaction('records', 'readwrite');
  tx.objectStore('records').put({ slot, schema_version: 1, ...value });
  await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
  database.close();
}
async function readBootstrapCache() {
  const request = db.open('TLE_Remote_Bootstrap_Cache', 1);
  const database = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  const tx = database.transaction('records', 'readonly');
  const all = tx.objectStore('records').getAll();
  const records = await new Promise((resolve, reject) => { all.onsuccess = () => resolve(all.result); all.onerror = () => reject(all.error); });
  database.close();
  return records;
}

async function readLoaderCache(slot) {
  const request = db.open('TLE_Remote_Loader_Test_Cache', 1);
  const database = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  const tx = database.transaction('records', 'readonly');
  const item = tx.objectStore('records').get(slot);
  const record = await new Promise((resolve, reject) => { item.onsuccess = () => resolve(item.result || null); item.onerror = () => reject(item.error); });
  database.close();
  return record;
}
function publish(kind, version, suffix = '') {
  const source = (kind === 'loader' ? loaderSource.replaceAll(plan.loader, version) : coreSource.replaceAll(plan.core, version)) + suffix;
  const source_path = kind === 'loader' ? `loader/runtime/v${version}/TLE-Remote-Loader.js` : `releases/v${version}/TLE.js`;
  const source_commit = createHash('sha1').update(source).digest('hex');
  const source_url = rootURL + source_commit + '/' + source_path;
  sources.set(source_url, source);
  const manifest = { schema_version: 1, project: 'Tavern Layout Engine', channel: kind === 'loader' ? 'stable-loader' : 'stable',
    latest_version: version,
    ...(kind === 'loader' ? { minimum_bootstrap_version: '1.0.0' } : { minimum_loader_version: '0.3.4' }),
    release: { version, source_path, source_commit, source_url,
      sha256: createHash('sha256').update(source).digest('hex'), size_bytes: Buffer.byteLength(source) } };
  if (kind === 'loader') loaderManifest = manifest; else coreManifest = manifest;
  return manifest;
}
async function waitFor(predicate, label) {
  for (let i = 0; i < 500; i++) {
    if (predicate()) return;
    await new Promise(r => setTimeout(r, 10));
  }
  throw Error(`Timeout: ${label}\n${JSON.stringify(host[B]?.getInfo())}\n${JSON.stringify(host[L]?.getInfo())}\n${errors.join('\n')}`);
}
async function settled() {
  await waitFor(() => host[B] && !host[B].getInfo().busy && host[L] && !host[L].getInfo().busy, 'settled');
  await new Promise(r => setTimeout(r, 20));
}
function assertSingle() {
  assert.equal(host.document.querySelectorAll('#tle-core-style').length, 1);
  assert.equal(host.document.querySelectorAll('#tle-control-panel').length, 1);
  assert.equal(host[C].state.destroyed, false);
  assert.equal(host[L].diagnostics.destroyed, false);
  const panel = host.document.querySelector('#tle-control-panel');
  assert.equal(panel.querySelector('[data-tle-runtime-version]').textContent, 'v' + host[C].version);
  assert.ok(panel.querySelector('[data-tle-loader-available-version]').textContent.includes(host[L].version));
  const updateSection = panel.querySelector('section.tle-section[data-tle-update-details]');
  assert.ok(updateSection, 'update settings must use the same tle-section as other engine settings');
  const nativeDrawer = updateSection.querySelector(':scope > .inline-drawer');
  const nativeToggle = nativeDrawer?.querySelector(':scope > .inline-drawer-toggle.inline-drawer-header.interactable');
  const nativeContent = nativeDrawer?.querySelector(':scope > .inline-drawer-content');
  assert.ok(nativeToggle, 'update section must reuse the original Tavern drawer heading');
  assert.ok(nativeContent, 'update section must reuse the original Tavern drawer content');
  assert.equal(nativeContent.style.display, 'none', 'update controls are collapsed by default');
  assert.equal(nativeToggle.getAttribute('aria-expanded'), 'false');
  assert.ok(nativeToggle.querySelector('.inline-drawer-icon.fa-circle-chevron-down'), 'the same native arrow icon is used');
  assert.ok(nativeToggle.querySelector('[data-tle-update-summary]'), 'version is visible while collapsed');
  assert.ok(nativeToggle.querySelector('[data-tle-update-alert]'), 'green update state remains in the header');
  assert.ok(host.document.querySelector('#tle-diagnostic-float'), 'diagnostic button retained');
}
async function boot({ apiOnly = false, empty = false, transient = null, activeCoreVersion = null } = {}) {
  errors = []; executed = []; timers = new Map(); staleCoreCdnRequests = 0; forceApiFallback = apiOnly; apiFallbackRequests = 0;
  const vc = new VirtualConsole();
  vc.on('jsdomError', err => { if (err.type !== 'css-parsing') errors.push(err.message); });
  dom = new JSDOM('<!doctype html><html><head></head><body><div id="top-bar"></div><div id="top-settings-holder"><div class="drawer"><button class="drawer-toggle"></button><div class="drawer-content" id="user-settings-block"></div></div></div><select id="themes"><option value="Default">Default</option></select><div id="sheld"><div id="chat"></div><form id="send_form"><textarea id="send_textarea"></textarea></form></div><iframe></iframe></body></html>',
    { url: 'https://tavern.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  host = dom.window; frame = host.document.querySelector('iframe').contentWindow;
  Object.defineProperty(host, 'indexedDB', { value: db });
  for (const [k,v] of storage) host.localStorage.setItem(k,v);
  host.matchMedia = query => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} });
  host.CSS = { escape: s => s, supports: () => false };
  host.document.elementsFromPoint = () => [];
  host.console = frame.console = { debug() {}, log() {}, info() {}, warn() {}, error(...args) { errors.push(args.map(String).join(' ')); } };
  frame.confirm = () => { throw Error('Unexpected confirmation during automatic update'); };
  frame.TextDecoder = TextDecoder; frame.TextEncoder = TextEncoder; frame.Blob = Blob; frame.DecompressionStream = DecompressionStream; frame.Response = Response;
  const blobs = new Map(); let blobID = 0;
  frame.URL.createObjectURL = blob => { const key = 'blob:tle-' + ++blobID; blobs.set(key, blob); return key; };
  frame.URL.revokeObjectURL = url => blobs.delete(url);
  const nativeTimeout = frame.setTimeout.bind(frame), nativeClear = frame.clearTimeout.bind(frame);
  let timerID = 100000;
  frame.setTimeout = (fn, ms, ...args) => {
    if (ms === 21600000 || ms === 60000) { const id = ++timerID; timers.set(id, { fn, ms }); return id; }
    if ((blockCore || forceApiFallback) && [3500, 5500, 5000, 8000, 12000, 20000].includes(ms)) return nativeTimeout(fn, 10, ...args);
    return nativeTimeout(fn, [250, 500, 900, 1000].includes(ms) ? 0 : [8000, 20000].includes(ms) && transient?.type === 'timeout' ? 15 : ms, ...args);
  };
  frame.clearTimeout = id => { timers.delete(id); nativeClear(id); };
  let failedOnce = false;
  let targetedRequests = 0;
  frame.fetch = async (url, options) => {
    if (offline) throw Error('simulated offline');
    const requestedUrl = String(url);
    if (replayPublished) {
      if (requestedUrl.startsWith(rootURL)) throw Error('Raw unavailable');
      if (header.origins.some(base => requestedUrl === base + header.sha256 + '.json')) {
        bundleRequests++;
        return new Response(bundleSource);
      }
      if (!requestedUrl.includes('/loader/')) return new Response('', { status: 503 });
    }
    const apiPrefix = 'https://api.github.com/repos/jerinmiss620-web/Tavern-Layout-Engine/contents/';
    if (requestedUrl.startsWith(apiPrefix)) {
      apiFallbackRequests++;
      const apiUrl = new URL(requestedUrl);
      const path = decodeURIComponent(apiUrl.pathname.slice(apiUrl.pathname.indexOf('/contents/') + '/contents/'.length));
      const ref = apiUrl.searchParams.get('ref') || '';
      // The legacy TT-rescue scenario models a complete Core-network outage.
      // The dedicated forceApiFallback scenario below leaves this false and tests Raw-only failure.
      if (blockCore && (path === 'channels/stable.json' || path.startsWith('releases/'))) {
        return { ok: false, status: 503, text: async () => '' };
      }
      const content = path === 'channels/stable.json' ? JSON.stringify(coreManifest) :
        path === 'loader/latest.json' ? JSON.stringify(loaderManifest) :
        sources.get(rootURL + ref + '/' + path);
      if (typeof content !== 'string') return { ok: false, status: 404, text: async () => '' };
      return {
        ok: true,
        text: async () => JSON.stringify({
          path, encoding: 'base64', content: Buffer.from(content, 'utf8').toString('base64')
        })
      };
    }
    if (/^https:\/\/(?:cdn|fastly)\.jsdelivr\.net\/gh\/jerinmiss620-web\/Tavern-Layout-Engine@main\/(?:latest|channels\/stable)\.json(?:\?|$)/.test(requestedUrl)) {
      staleCoreCdnRequests++;
      return { ok: true, text: async () => JSON.stringify(staleStableManifest) };
    }
    if (forceApiFallback) {
      const normalized = canonicalUrl(requestedUrl).split('?')[0];
      if (normalized.includes('/main/channels/stable.json') || normalized.includes('/releases/v')) {
        return await new Promise((_, reject) => options.signal.addEventListener('abort',
          () => reject(new frame.DOMException('Fetch is aborted', 'AbortError')), { once: true }));
      }
    }
    url = canonicalUrl(url);
    const target = transient?.resource === 'source' ? String(url).includes('/loader/runtime/') : String(url).includes('/main/loader/latest.json');
    if (transient && target) {
      targetedRequests++;
      if (!failedOnce) {
        failedOnce = true;
        assert.equal(host.document.getElementById('tle-bootstrap-failure-dialog'), null);
        if (transient.type === 'timeout') {
          return await new Promise((resolve, reject) => options.signal.addEventListener('abort',
            () => reject(new frame.DOMException('signal is aborted without reason', 'AbortError')), { once: true }));
        }
        if (transient.type === 'interrupted') throw new frame.DOMException('signal is aborted without reason', 'AbortError');
        throw new TypeError('Failed to fetch');
      }
    }
    const urlText = String(url);
    if (urlText.includes('/main/modules/stable-v2.json')) {
      return { ok: true, text: async () => JSON.stringify(stableModuleManifest) };
    }
    const isCoreFeed = urlText.includes('/main/channels/stable.json') || urlText.includes('/main/latest.json');
    if (blockCore && (isCoreFeed || urlText.includes('/releases/v'))) {
      return await new Promise((_, reject) => options.signal.addEventListener('abort',
        () => reject(new frame.DOMException('Fetch is aborted', 'AbortError')), { once: true }));
    }
    const manifest = urlText.includes('/main/loader/latest.json') ? loaderManifest :
      urlText.includes('/main/channels/stable.json') ? coreManifest :
      urlText.includes('/main/latest.json') ? (compatManifest || coreManifest) : null;
    if (manifest) return { ok: true, text: async () => JSON.stringify(manifest) };
    if (!sources.has(String(url))) return { ok: false, status: 404 };
    return { ok: true, text: async () => sources.get(String(url)) + (corrupt ? '\n// corrupted' : '') };
  };
  const append = frame.document.head.appendChild.bind(frame.document.head);
  frame.document.head.appendChild = script => {
    if (script.tagName !== 'SCRIPT') return append(script);
    nativeTimeout(async () => {
      if (!script.onload) return; // abort removed this pending injection
      try {
        const isBlob = blobs.has(script.src);
        if (!isBlob && (offline || (forceApiFallback && script.src.includes('/releases/v')))) throw Error('offline external script');
        const source = isBlob ? await blobs.get(script.src).text() : sources.get(canonicalUrl(script.src));
        assert.ok(source, 'published script exists');
        if (script.integrity) assert.equal(script.integrity, 'sha256-' + createHash('sha256').update(source).digest('base64'));
        try { frame.eval(source); } catch (err) { errors.push(err.message); }
        executed.push(script.src);
        script.onload?.();
      } catch { script.onerror?.(); }
    }, 0);
    return script;
  };
  const context = { getRequestHeaders: () => ({}), powerUserSettings: { theme:'Default' },
    eventSource: { on() {}, off() {}, emit() {} }, eventTypes: new Proxy({}, { get: (_, key) => String(key) }) };
  host.SillyTavern = { getContext: () => context };
  host.TextEncoder = TextEncoder;
  Object.defineProperty(host, 'crypto', { value: webcrypto });
  host.Blob = Blob;
  host.URL.createObjectURL = frame.URL.createObjectURL;
  host.URL.revokeObjectURL = frame.URL.revokeObjectURL;
  host.fetch = async input => {
    if (offline) throw Error('offline');
    const url = canonicalUrl(input).split('?')[0];
    if (replayPublished && url.includes('/runtime/packages/')) throw Error('split downloads blocked');
    if (url === rootURL + 'main/runtime/packages/latest.json') return new Response(JSON.stringify(feed));
    if (pinned.has(url)) return new Response(pinned.get(url));
    return frame.fetch(input);
  };
  const appendHost = host.document.head.appendChild.bind(host.document.head);
  host.document.head.appendChild = node => {
    if (node.tagName !== 'SCRIPT' || !node.src) return appendHost(node);
    queueMicrotask(async () => {
      try {
        const source = blobs.has(node.src) ? await blobs.get(node.src).text() : !offline && pinned.get(canonicalUrl(node.src));
        assert.ok(source);
        if (node.integrity) assert.equal(node.integrity, 'sha256-' + createHash('sha256').update(source).digest('base64'));
        host.eval(source);
        node.onload?.();
      } catch (e) { errors.push(String(e)); node.onerror?.(); }
    });
    return node;
  };
  if (activeCoreVersion) {
    const legacyCore = {
      version: activeCoreVersion,
      ready: true,
      state: { destroyed: false },
      hostWindow: host,
      hostDocument: host.document,
      destroy() {
        this.state.destroyed = true;
        if (host[C] === this) delete host[C];
      },
    };
    host[C] = legacyCore;
    host.__tleTestInitialCore = legacyCore;
  }
  frame.eval(bootstrap);
  if (empty) await waitFor(() => host[B] && !host[B].getInfo().busy, 'offline bootstrap');
  else await settled();
  assert.equal(staleCoreCdnRequests, 0,
    'Mutable Core manifest must never be accepted from a stale jsDelivr branch alias, including before Core initialization.');
  if (transient) {
    // Loader exposes busy=false briefly between cache restoration and its
    // first remote Core install. Wait for the real Core instance before
    // asserting that Bootstrap has dismissed its startup-failure dialog.
    await waitFor(() => host[C]?.version === plan.core &&
      host[C]?.ready === true && host[C]?.state?.destroyed === false,
      'Core becomes healthy after transient recovery');
    assert.equal(targetedRequests, 2, 'first failure must recover on the second request');
    assert.equal(host[B].getInfo().remoteFailure, null);
    assert.equal(host.document.getElementById('tle-bootstrap-failure-dialog'), null);
    // Bootstrap v1.0.6 deliberately keeps its successful first-start notice
    // visible for at least 1.2 seconds, even after Core becomes healthy.
    await waitFor(() => host.document.getElementById('tle-bootstrap-retry-progress') === null,
      'first-start notice auto-dismisses after its minimum visible interval');
  }
}
function close() {
  storage = new Map(Object.keys(host.localStorage).map(k => [k, host.localStorage.getItem(k)]));
  host[B]?.destroy();
  assert.equal(host[B], undefined); assert.equal(host[L], undefined); assert.equal(host[C], undefined);
  assert.equal(timers.size, 0, 'all update timers removed');
  dom.window.close();
}
async function tick() {
  const pending = [...timers.values()]; timers.clear();
  for (const {fn} of pending) fn();
  await settled();
  // A simultaneous Core operation deliberately defers Loader replacement.
  for (const [id, {fn, ms}] of [...timers]) {
    if (ms === 60000) { timers.delete(id); fn(); }
  }
  await settled();
}
async function versions(core, loader) {
  await waitFor(() => host[C]?.version === core && host[L]?.version === loader, `running ${core}/${loader}`);
  await settled(); assertSingle();
}

async function verifyPublishedBundle() {
  if (!publishedV2) return;
  assert.equal(publishedManifest.latest_version, publishedPlan.loader);
  assert.equal(publishedManifest.minimum_bootstrap_version, '1.0.6');
  assert.equal(header.version, feed.version, 'The immutable signed bundle Core must match its package feed version.');
  assert.ok(Number.isSafeInteger(header.revision) && Number.isSafeInteger(feed.revision) &&
    header.revision >= feed.revision,
  'The signed full-bundle revision must not be older than the independent package-feed revision');
  assert.equal(Buffer.byteLength(bundleSource), header.size_bytes);
  assert.equal(createHash('sha256').update(bundleSource).digest('hex'), header.sha256);
  const offlinePack = JSON.parse(read('distribution/stable/offline/TLE-offline-' + header.version + '-r' + header.revision + '.json'));
  assert.deepEqual(offlinePack.proof, proof);
  assert.equal(offlinePack.source, bundleSource);
  const history = JSON.parse(read('loader/stable-v2/free-history.json'));
  const signer = history.trust[createHash('sha256').update(proof.payload).digest('hex')];
  const historyPatch = Number(history.loader.match(/^2\.0\.(\d+)$/)?.[1] ?? -1);
  const publishedPatch = Number(publishedPlan.loader.match(/^2\.0\.(\d+)$/)?.[1] ?? -1);
  assert.ok(compareCoreVersion(history.version, header.version) >= 0,
    'Signing history may reserve a newer unpromoted Core candidate, but must not trail production');
  assert.ok(historyPatch >= publishedPatch,
    'Signing history may reserve a newer unpromoted candidate, but must not trail production');
  assert.ok(history.revision >= header.revision,
    'Signing history may reserve a newer bundle revision, but must not trail the published bundle');
  assert.match(signer, /^[a-f0-9]{64}$/);
  assert.ok(publishedLoaderSource.includes(signer) && publishedLoaderSource.includes(proof.signature),
    'The checked-in Loader must pin this exact release');
  replayPublished = true;
  loaderManifest = publishedManifest;
  sources.set(publishedManifest.release.source_url, publishedLoaderSource);
  const previous = JSON.parse(read('latest.json')).release;
  const legacy = legacyLoaderManifest.release;
  storage.set('tle.loader.test.autoRestore.v1', 'true');
  await writeCache('TLE_Remote_Bootstrap_Cache', 'last', { ...legacy, source: loaderSource });
  await writeCache('TLE_Remote_Loader_Test_Cache', 'lkg', { ...previous, source: read(previous.source_path) });
  for (offline of [false, true]) {
    await boot();
    await waitFor(() => host[L]?.version === publishedPlan.loader && host[C]?.state?.ready &&
      host[L].getInfo().revision === header.revision && !host[L].getInfo().busy && !host[B].getInfo().busy,
      'signed production migration and offline restoration');
    await host[L].ready;
    assert.equal(host[C].version, header.version);
    assert.equal(host.document.querySelectorAll('#tle-control-panel').length, 1);
    assert.equal((await readLoaderCache('lkg')).sha256, header.sha256);
    assert.equal((await readLoaderCache('previous')).sha256, previous.sha256);
    assert.equal(bundleRequests, 1, 'One full package on migration, no second download on restart');
    for (const item of feed.packages) {
      const mod = host[C].getStatus(item.id);
      assert.equal(mod?.status, item.enabled_by_default ? 'active' : 'inactive', item.id);
      assert.equal(mod.enabled, item.enabled_by_default, item.id);
      assert.equal(mod.version, item.version);
    }
    storage = new Map(Object.entries(host.localStorage));
    await host[C].destroy();
    host[B].destroy();
    dom.window.close();
  }
  console.log('PASS actual signed production manifest, cached 0.3.13/0.3.369 migration and offline replay');
  offline = replayPublished = false;
  db = new IDBFactory();
  storage = new Map([['tle.diagnosticMode', 'true']]);
  sources.clear();
}

async function verifyStableV3() {
  if (feed.version !== plan.core) {
    console.log('SKIP legacy direct Stable Core replay while its pinned Core version differs from the staged Runtime package feed.');
    return;
  }
  const previous = JSON.parse(read('tests/fixtures/legacy/stable-v2.json')).release;
  const oldLoader = JSON.parse(read('tests/fixtures/legacy/loader-v0.3.9.json')).release;
  const current = JSON.parse(read('channels/stable.json'));
  compatManifest = JSON.parse(read('latest.json'));
  assert.deepEqual(compatManifest.release, previous);
  sources.set(previous.source_url, read(previous.source_path));
  loaderManifest = JSON.parse(read('tests/fixtures/loader-0.3.13-manifest.json'));
  coreManifest = current;
  sources.set(current.release.source_url, coreSource);
  sources.set(loaderManifest.release.source_url, loaderSource);
  const ready = async () => {
    await waitFor(() => host[C]?.version === plan.core && host[C]?.state.ready === true &&
      host[L]?.version === plan.loader && host[L]?.getInfo().hasLastKnownGood, 'Stable API v3 ready');
    await settled();
    assert.equal(host[C].remoteLoaderManaged, true);
    for (const item of feed.packages) {
      const status = host[C].getStatus(item.id);
      assert.ok(status, item.id);
      assert.equal(status.version, item.version);
      assert.equal(status.status, item.enabled_by_default ? 'active' : 'inactive', item.id);
      assert.equal(status.enabled, item.enabled_by_default, item.id);
    }
    assert.equal((await readLoaderCache('lkg')).sha256, current.release.sha256);
    assert.ok(host.document.querySelector('#tle-organizer-panel'));
    storage = new Map(Object.keys(host.localStorage).map(k => [k, host.localStorage.getItem(k)]));
    await host[C].destroy();
    host[B].destroy();
    dom.window.close();
  };
  await boot(); await ready();
  console.log('PASS Stable fresh install with all fourteen pinned API v3 packages');
  offline = true;
  await boot(); await ready();
  console.log('PASS Stable offline reload from verified package cache');
  offline = false;
  db = new IDBFactory();
  storage = new Map([['tle.loader.test.autoRestore.v1','true']]);
  await writeCache('TLE_Remote_Bootstrap_Cache', 'last', { ...oldLoader, source: read(oldLoader.source_path) });
  await writeCache('TLE_Remote_Loader_Test_Cache', 'lkg', { ...previous, source: read(previous.source_path) });
  await boot();
  await ready();
  assert.equal((await readLoaderCache('previous')).sha256, previous.sha256);
  console.log('PASS existing Stable 0.3.369 / Loader 0.3.9 upgrades through original Bootstrap 1.0.6');

  db = new IDBFactory();
  storage = new Map([[AUTO, 'false']]);
  await writeCache('TLE_Remote_Bootstrap_Cache', 'last', { ...oldLoader, source: read(oldLoader.source_path) });
  await boot();
  await waitFor(() => host[C]?.version === previous.version && host[B].getInfo().updateAvailable, 'legacy recovery UI');
  await settled();
  assert.equal(host[L].version, oldLoader.version);
  assert.equal(host[B].getInfo().autoUpdateEnabled, false);
  assert.ok(!host[B].getInfo().startupFailure);
  const prompts = [];
  frame.confirm = message => { prompts.push(message); return true; };
  const clickUpdate = action => {
    const button = host.document.querySelector('[data-tle-action="' + action + '"]');
    assert.ok(button && !button.hidden && !button.disabled, action);
    button.click();
  };
  clickUpdate('install-loader-update');
  await waitFor(() => host[L]?.version === plan.loader && host[L].getInfo().updateAvailable, 'panel Loader update');
  await settled();
  assert.equal(host[C].version, previous.version);
  clickUpdate('install-update');
  await waitFor(() => prompts.length === 2, 'panel Core update');
  assert.ok(prompts[0].includes(plan.loader));
  assert.ok(prompts[1].includes(plan.core));
  assert.equal(host.localStorage.getItem(AUTO), 'false');
  await ready();
  offline = true;
  await boot();
  assert.equal(host[B].getInfo().autoUpdateEnabled, false);
  await ready();
  offline = false;
  console.log('PASS Loader 0.3.9 opt-out, empty Core cache: restore 369, update via both UI buttons, offline restart');

  db = new IDBFactory();
  storage = new Map([[AUTO, 'false']]);
  await boot();
  assert.equal(host[B].getInfo().autoUpdateEnabled, false);
  await ready();
  console.log('PASS first Core install with auto-update off, preference preserved');

  db = new IDBFactory();
  storage = new Map();
  const ten = JSON.parse(read('tests/fixtures/legacy/loader-v0.3.10.json')).release;
  await writeCache('TLE_Remote_Bootstrap_Cache', 'last', { ...ten, source: read(ten.source_path) });
  blockCore = true;
  await boot();
  await waitFor(() => host[L]?.version === plan.loader && host[C]?.version === previous.version, 'TT rescue');
  await settled();
  assert.ok(!host[B].getInfo().startupFailure);
  assert.equal((await readLoaderCache('lkg')).sha256, previous.sha256);
  assert.ok(host.document.querySelector('#tle-control-panel'));
  assert.ok(executed.some(url => url.startsWith('blob:')));
  blockCore = false;
  host.dispatchEvent(new host.Event('online'));
  await tick();
  await ready();
  console.log('PASS cached 0.3.10 + Raw outage: embedded 369 panel then verified v3 on reconnect');

  db = new IDBFactory();
  storage = new Map();
  await writeCache('TLE_Remote_Bootstrap_Cache', 'last', { ...loaderManifest.release, source: loaderSource });
  offline = true;
  await boot();
  await waitFor(() => host[C]?.version === previous.version, 'offline rescue from Loader alone');
  await settled();
  assert.ok(!host[B].getInfo().startupFailure);
  close();
  offline = false;
  console.log('PASS no Core cache and fully offline with current Loader cached');
  storage = new Map([['tle.loader.test.autoRestore.v1','true']]);

  db = new IDBFactory();
  await writeCache('TLE_Remote_Loader_Test_Cache', 'lkg', { ...previous, source: read(previous.source_path) });
  const navUrl = feed.packages.find(item => item.id === 'navigation').source_url;
  const navSource = pinned.get(navUrl);
  pinned.set(navUrl, navSource + '\n// invalid integrity');
  await boot();
  await waitFor(() => host[L]?.getInfo().lastStatus?.message.includes('已自动恢复到'), 'failed package rollback');
  assert.equal(host[C].version, previous.version);
  assert.equal(host[C].state.destroyed, false);
  assert.equal((await readLoaderCache('lkg')).sha256, previous.sha256);
  pinned.set(navUrl, navSource);
  close();
  console.log('PASS damaged navigation package restores the last verified API v2 Core');

  // Start at the real recovery Core. Exercise the panel with auto-update off,
  // including when the external CDN script also fails after a verified download.
  db = new IDBFactory();
  storage = new Map([[AUTO, 'false'], ['tle.loader.test.autoRestore.v1','true']]);
  await writeCache('TLE_Remote_Loader_Test_Cache', 'lkg', { ...previous, source: read(previous.source_path) });
  await boot({ apiOnly: true });
  await host[L].ready;
  await settled();
  assert.equal(host[C].version, previous.version);
  assert.ok(host[L].getInfo().updateAvailable);
  assert.ok(apiFallbackRequests >= 2, 'both Stable manifest and pinned Core must use GitHub API');
  const confirmations = [];
  frame.confirm = message => { confirmations.push(message); return true; };
  clickUpdate('install-update');
  await waitFor(() => host[C]?.version === plan.core && host[C]?.state.ready, 'TT manual Core update');
  await settled();
  assert.equal(confirmations.length, 1);
  assert.equal(host[L].getInfo().updateAvailable, false);
  assert.equal(host[B].getInfo().updateAvailable, false);
  assert.equal((await readLoaderCache('previous')).sha256, previous.sha256);
  assert.equal(host[L].diagnostics.lastLoadMethod, 'verified-blob-script-fallback');
  await ready();
  console.log('PASS TT Raw/CDN abort: GitHub API + verified Blob + 12 active and 2 opt-in packages, no pending update');

  // A recently published official Stable Core must also be adoptable when an older
  // installation has no Loader-managed LKG. Use the exact immutable 0.3.468 artifact.
  offline = false;
  db = new IDBFactory();
  storage = new Map([['tle.diagnosticMode', 'true'], ['tle.loader.test.autoRestore.v1', 'true']]);
  const legacy468Source = read('releases/v0.3.468/TLE.js');
  const legacy468Commit = 'a6efe5c952d686a0854214e2883cfb40b733b081';
  const legacy468Sha = '63889d8e5d6d10777259ab2ef2992119627efaff8e977e9b82c8c6f9867f7987';
  const legacy468Size = 854283;
  assert.equal(Buffer.byteLength(legacy468Source), legacy468Size);
  assert.equal(createHash('sha256').update(legacy468Source).digest('hex'), legacy468Sha);
  const legacy468Url = rootURL + legacy468Commit + '/releases/v0.3.468/TLE.js';
  sources.set(legacy468Url, legacy468Source);

  // Start from the actually installed Stable Loader 0.3.11, as in the user's
  // migration path. This lets Bootstrap upgrade the Loader before Core 0.3.468
  // is evaluated by the new baseline-adoption logic.
  const cachedLoader311Source = read('loader/runtime/v0.3.11/TLE-Remote-Loader.js');
  const cachedLoader311Commit = '85d7a8ca3e630668876a327272c41301e2856bfa';
  const cachedLoader311Sha = 'bae6f4543ea9858b7fae6c942a60b50d24751759d82935d1461c5982ba99b2f2';
  const cachedLoader311Size = 366808;
  assert.equal(Buffer.byteLength(cachedLoader311Source), cachedLoader311Size);
  assert.equal(createHash('sha256').update(cachedLoader311Source).digest('hex'), cachedLoader311Sha);
  await writeCache('TLE_Remote_Bootstrap_Cache', 'last', {
    version: '0.3.11',
    source: cachedLoader311Source,
    size_bytes: cachedLoader311Size,
    sha256: cachedLoader311Sha,
    source_commit: cachedLoader311Commit,
    source_url: rootURL + cachedLoader311Commit + '/loader/runtime/v0.3.11/TLE-Remote-Loader.js'
  });

  assert.equal(loaderManifest.latest_version, plan.loader);
  await boot({ activeCoreVersion: '0.3.468' });
  const legacy468Instance = host.__tleTestInitialCore;
  await waitFor(() => host[C]?.version === CV[0] && host[C]?.state?.ready === true &&
    host[L]?.version === LV[0],
    'Stable Loader v0.3.13 adopts Core v0.3.468 and activates Core v0.3.473');
  await host[L].ready;
  await settled();
  assert.equal(host[C].state.destroyed, false);
  assert.equal(host[L].diagnostics.destroyed, false);
  assert.equal(legacy468Instance.state.destroyed, true, 'the original 0.3.468 instance is retired only after the replacement starts');
  const previous468 = await readLoaderCache('previous');
  const currentLkg468 = await readLoaderCache('lkg');
  assert.equal(previous468?.version, '0.3.468');
  assert.equal(previous468?.sha256, legacy468Sha);
  assert.equal(previous468?.size_bytes, legacy468Size);
  assert.equal(currentLkg468?.version, CV[0]);
  assert.equal(host[L].getInfo().hasLastKnownGood, true);
  assert.deepEqual(errors, [], 'official 0.3.468 baseline adoption and update must not throw');
  console.log('PASS unbacked official Stable Core v0.3.468 seeds a pinned, read-back-verified LKG before updating to current Stable Core');
  await ready();
}
try {
  await verifyPublishedBundle();
  await verifyStableV3();
  compatManifest = null;
  // Replay the full legacy fault matrix with the last synchronous protocol pair.
  Object.assign(plan, JSON.parse(read('tests/fixtures/legacy/release-plan-v2.json')));
  loaderSource = read('loader/runtime/v' + plan.loader + '/TLE-Remote-Loader.js');
  coreSource = read('releases/v' + plan.core + '/TLE.js');
  CV.forEach((_, i) => { CV[i] = increment(plan.core, i); });
  LV.forEach((_, i) => { LV[i] = increment(plan.loader, i); });
  db = new IDBFactory();
  storage = new Map([['tle.diagnosticMode', 'true']]);
  publish('core', CV[0]); publish('loader', LV[0]);
  for (const transient of [
    { type: 'network', resource: 'manifest' }, { type: 'timeout', resource: 'manifest' },
    { type: 'interrupted', resource: 'manifest' }, { type: 'network', resource: 'source' },
    { type: 'timeout', resource: 'source' }
  ]) {
    db = new IDBFactory();
    await boot({ transient }); await versions(CV[0], LV[0]);
    assert.deepEqual(errors, [], 'automatic recovery executes real sources without exceptions');
    console.log('PASS first ' + transient.resource + ' ' + transient.type + ' failure automatically starts actual Loader/Core on second attempt');
    close();
  }
  db = new IDBFactory();
  await boot(); await versions(CV[0], LV[0]);
  assert.deepEqual(errors, [], 'real source startup must not throw');
  console.log('PASS Bootstrap-only first install executes actual Loader and Core, UI reflects live APIs');

  const liveLoader = host[L], liveCore = host[C];
  const durableBefore = await readBootstrapCache();
  const healthyFetch = frame.fetch;
  let unavailableCalls = 0;
  frame.fetch = async (url, options) => {
    if (canonicalUrl(url).includes('/main/loader/latest.json')) {
      unavailableCalls++;
      return { ok: false, status: 503 };
    }
    return await healthyFetch(url, options);
  };
  await Promise.all([host[B].checkRemote(), host[B].checkRemote(), host[B].checkRemote()]);
  assert.equal(unavailableCalls, 3, 'overlapping update checks share one bounded retry sequence');
  assert.equal(host[L], liveLoader); assert.equal(host[C], liveCore);
  assert.deepEqual(await readBootstrapCache(), durableBefore, 'server failure must not write or clear any cache slot');
  assert.equal(host.document.getElementById('tle-bootstrap-failure-dialog'), null);
  await waitFor(() => host.document.getElementById('tle-bootstrap-retry-progress') === null,
    'initial notice finishes before later update checks');
  assertSingle();
  frame.fetch = healthyFetch;
  console.log('PASS three HTTP 503 responses preserve actual healthy Loader/Core and all durable Bootstrap cache slots');

  publish('core', CV[1]); await tick(); await versions(CV[1], LV[0]);
  publish('loader', LV[1]); await tick(); await versions(CV[1], LV[1]);
  console.log('PASS periodic unattended Core and Loader upgrade, without reimport or API installation calls');

  host[L].setAutoUpdateEnabled(false);
  publish('core', CV[2]); publish('loader', LV[2]);
  await tick(); await versions(CV[1], LV[1]);
  assert.ok(host[B].getInfo().updateAvailable && host[L].getInfo().updateAvailable);
  assert.equal(host.document.querySelector('[data-tle-update-alert]').hidden, false);
  host[L].setAutoUpdateEnabled(true);
  await waitFor(() => host[C]?.version === CV[2], 'reenable immediately installs Core');
  await tick(); await versions(CV[2], LV[2]);
  console.log('PASS shared persisted opt-out, green notification, re-enable resumes both layers');

  close(); offline = true; await boot(); await versions(CV[2], LV[2]);
  console.log('PASS offline page reload keeps upgraded Loader and Core from verified IndexedDB');
  offline = false; errors = [];
  publish('core', CV[3]); corrupt = true; await tick();
  await versions(CV[2], LV[2]); corrupt = false;
  host.dispatchEvent(new host.Event('online'));
  await versions(CV[3], LV[2]);
  console.log('PASS corruption rejected, reconnection recovers automatically');

  publish('core', CV[4], `\nwindow.parent.${C}.destroy(); throw Error('intentional Core initialization failure');`);
  await tick(); await versions(CV[3], LV[2]);
  assert.match(host[L].getInfo().lastStatus.message, /恢复/);
  publish('core', CV[3]);
  publish('loader', LV[3], `\nwindow.parent.${L}.destroy(); throw Error('intentional Loader initialization failure');`);
  await tick(); await versions(CV[3], LV[2]);
  assert.match(host[B].getInfo().lastStatus.message, /恢复/);
  close(); offline = true; await boot(); await versions(CV[3], LV[2]);
  console.log('PASS failed Core and Loader execution roll back; reload keeps the last working releases');

  offline = false; publish('core', CV[0]); publish('loader', LV[0]);
  await tick(); await versions(CV[3], LV[2]);
  console.log('PASS stale remote manifests cannot downgrade live versions');
  publish('core', CV[5]);
  failWrite = (name, value) => name.includes('Loader_Test') && value.slot === 'lkg' && value.version === CV[5];
  await tick(); await versions(CV[3], LV[2]);
  assert.match(host[L].getInfo().lastStatus.message, /恢复/);
  failWrite = () => false;
  publish('core', CV[3]); publish('loader', LV[4]);
  failWrite = (name, value) => name.includes('Bootstrap') && value.slot === 'last' && value.version === LV[4];
  await tick(); await versions(CV[3], LV[2]);
  assert.match(host[B].getInfo().lastStatus.message, /恢复/);
  failWrite = () => false;
  close(); offline = true; await boot(); await versions(CV[3], LV[2]);
  console.log('PASS failed durable promotion in either layer rolls back, with no false success or refresh downgrade');
  close();

  // An official legacy Core with no Loader-managed LKG must be adopted without replacing it first.
  offline = false;
  db = new IDBFactory();
  storage = new Map([['tle.diagnosticMode', 'true'], ['tle.loader.test.autoRestore.v1', 'true']]);
  const legacy304Source = coreSource.replaceAll(plan.core, '0.3.304');
  const legacy304Commit = createHash('sha1').update(legacy304Source).digest('hex');
  const legacy304Sha = createHash('sha256').update(legacy304Source).digest('hex');
  const legacy304Size = Buffer.byteLength(legacy304Source);
  loaderSource = loaderSource
    .replaceAll('68c1a1aec4c2e29c9cb4f2fc0446df05ee4b13dd', legacy304Commit)
    .replaceAll('e8b589a59f130b21583b1c9a2c388ce887f3ad17a73c7c315ff71d5a84dde873', legacy304Sha)
    .replace('size_bytes: 1133611', 'size_bytes: ' + legacy304Size);
  const legacy304Url = rootURL + legacy304Commit + '/releases/v0.3.304/TLE.js';
  sources.set(legacy304Url, legacy304Source);
  publish('core', CV[0]); publish('loader', LV[0]);
  await boot({ activeCoreVersion: '0.3.304' });
  const legacy304Instance = host.__tleTestInitialCore;
  await versions(CV[0], LV[0]);
  assert.equal(legacy304Instance.state.destroyed, true, 'the original active Core is retired only after the replacement starts');
  const previous304 = await readLoaderCache('previous');
  const currentLkg = await readLoaderCache('lkg');
  assert.equal(previous304?.version, '0.3.304');
  assert.equal(previous304?.sha256, legacy304Sha);
  assert.equal(previous304?.size_bytes, legacy304Size);
  assert.equal(currentLkg?.version, CV[0]);
  assert.equal(host[L].getInfo().hasLastKnownGood, true);
  assert.deepEqual(errors, [], 'legacy baseline adoption and update must not throw');
  console.log('PASS unbacked official Core v0.3.304 seeds a pinned, read-back-verified LKG before updating to current Stable Core');
  close();
  // Existing pre-Bootstrap installations retain their old DB, settings and source.
  db = new IDBFactory(); storage = new Map([['tle.diagnosticMode', 'true'], ['tle.loader.test.autoRestore.v1', 'true'], ['user.unrelated', 'keep']]);
  const oldCore = read('tests/fixtures/legacy/core-v0.3.203.js');
  const oldRecord = { version: '0.3.203', source: oldCore, size_bytes: Buffer.byteLength(oldCore),
    sha256: createHash('sha256').update(oldCore).digest('hex'), source_commit: '65ed78df9d23c12d1d49300f92e2f43c2ee49cdd',
    source_url: rootURL + '65ed78df9d23c12d1d49300f92e2f43c2ee49cdd/releases/v0.3.203/TLE.js' };
  await writeCache('TLE_Remote_Loader_Test_Cache', 'lkg', oldRecord);
  offline = false; publish('core', CV[0]); publish('loader', LV[0]);
  await boot(); await versions(CV[0], LV[0]);
  assert.equal(host.localStorage.getItem('user.unrelated'), 'keep');
  assert.equal(host.localStorage.getItem('tle.diagnosticMode'), 'true');
  // Re-evaluating the single installed bootstrap cleans the prior owner first.
  const priorCore = host[C], priorLoader = host[L];
  frame.eval(bootstrap); await settled(); await versions(CV[0], LV[0]);
  assert.equal(priorCore.state.destroyed, true); assert.equal(priorLoader.diagnostics.destroyed, true);
  console.log('PASS legacy 0.3.203 cache migration, preserved settings and singleton reinitialization');
  close();

  db = new IDBFactory(); storage = new Map([['tle.diagnosticMode', 'true'], [AUTO, 'false']]);
  await boot(); await versions(CV[0], LV[0]);
  assert.equal(host[L].getInfo().autoUpdateEnabled, false);
  close(); await boot(); await versions(CV[0], LV[0]);
  assert.equal(host[L].getInfo().autoUpdateEnabled, false);
  console.log('PASS first installation remains possible with updates disabled, and opt-out survives reload');
  close();

  db = new IDBFactory(); storage = new Map([['tle.diagnosticMode', 'true']]); offline = true;
  await boot({ empty: true });
  assert.equal(host[L], undefined); assert.equal(host[C], undefined);
  offline = false; host.dispatchEvent(new host.Event('online'));
  await versions(CV[0], LV[0]);
  console.log('PASS offline first start recovers automatically on reconnection');

  // PC regression: durable Bootstrap cache still contains Loader v0.3.3 and
  // Core v0.3.203. The old Loader starts checking Core v0.3.206, which rejects
  // it because minimum_loader_version is 0.3.4. Bootstrap must retry Loader
  // replacement within one minute, NOT quietly wait six hours.
  close();
  db = new IDBFactory();
  storage = new Map([['tle.diagnosticMode', 'true'],
    ['tle.loader.test.autoRestore.v1', 'true']]);
  const oldLoaderSource = read('tests/fixtures/legacy/runtime-v0.3.3.js');
  const oldLoaderCommit = 'c88ba23fb540152de041110f506421bd6a835088';
  const oldLoaderRecord = {
    version: '0.3.3', source: oldLoaderSource,
    size_bytes: Buffer.byteLength(oldLoaderSource),
    sha256: createHash('sha256').update(oldLoaderSource).digest('hex'),
    source_commit: oldLoaderCommit,
    source_url: rootURL + oldLoaderCommit + '/loader/runtime/v0.3.3/TLE-Remote-Loader.js'
  };
  await writeCache('TLE_Remote_Bootstrap_Cache', 'last', oldLoaderRecord);
  await writeCache('TLE_Remote_Loader_Test_Cache', 'lkg', oldRecord);
  offline = false;
  publish('core', CV[0]); publish('loader', LV[0]);
  await boot();
  if (host[L]?.version === '0.3.3') {
    // boot() may observe the idle gap between cached Loader recovery and
    // remote manifest verification. Wait for either a prompt upgrade or
    // a scheduled short retry before asserting the update policy.
    await waitFor(() => host[L]?.version === LV[0] ||
      [...timers.values()].some(t => t.ms === 60000),
      'cached Loader must upgrade or schedule a 1-minute retry');
    if (host[L]?.version === '0.3.3') {
      assert.ok([...timers.values()].some(t => t.ms === 60000),
        'pending Loader v0.3.4 must use a 1-minute retry, not six hours');
      await tick();
    }
  }
  await versions(CV[0], LV[0]);
  console.log('PASS PC legacy Loader v0.3.3 + Core v0.3.203 cache upgrades to current versions without waiting six hours');

  // Closing while an async request is pending must never resurrect the owner.
  let finishFetch;
  const realFetch = frame.fetch;
  frame.fetch = url => new Promise(resolve => { finishFetch = async () => resolve(await realFetch(url)); });
  const pending = host[L].checkRemote();
  await waitFor(() => finishFetch, 'pending request');
  const retiredCore = host[C], retiredLoader = host[L];
  host[B].destroy();
  await finishFetch(); await pending;
  assert.equal(retiredCore.state.destroyed, true, JSON.stringify({
    coreManaged: retiredCore.remoteLoaderManaged, loaderManaged: retiredLoader.bootstrapManaged,
    coreVersion: retiredCore.version, loaderVersion: retiredLoader.version,
    currentCore: host[C]?.version, currentLoader: host[L]?.version
  })); assert.equal(retiredLoader.diagnostics.destroyed, true);
  assert.equal(host[B], undefined); assert.equal(host[L], undefined); assert.equal(host[C], undefined);
  assert.equal(timers.size, 0);
  console.log('PASS destruction during pending work cannot resurrect Loader or Core');
  close();
} finally { IDBObjectStore.prototype.put = originalPut; dom?.window.close(); }

