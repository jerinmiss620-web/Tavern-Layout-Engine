import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { buildStable, nextFreeRevision } from '../scripts/build-stable-v2.mjs';

const read = path => readFileSync(path, 'utf8');
const hash = text => createHash('sha256').update(text).digest('hex');
const bootstrap = read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js');
const old = JSON.parse(read('latest.json')).release;
const key = generateKeyPairSync('ed25519').privateKey.export({ format: 'pem', type: 'pkcs8' });
const origins = ['https://mirror.test/tle/', 'https://fallback.test/tle/'];
const release = await buildStable({ key, origins });
const { loader, header } = release;
const L = '__TLE_REMOTE_LOADER_STABLE_V1__', C = '__TAVERN_LAYOUT_ENGINE_V02__', B = '__TLE_REMOTE_BOOTSTRAP_V1__';
const name = 'TLE_Remote_Loader_Test_Cache';
const commit = 'a'.repeat(40);
const path = 'loader/runtime/v2.0.0/TLE-Remote-Loader.js';
const loaderManifest = { schema_version: 1, project: 'Tavern Layout Engine', channel: 'stable-loader', latest_version: '2.0.0',
  minimum_bootstrap_version: '1.0.6', release: { version: '2.0.0', source_path: path, source_commit: commit,
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + commit + '/' + path,
    size_bytes: Buffer.byteLength(loader), sha256: hash(loader) } };
let db, storage, remote, offline, failSlot, corrupt, mismatch;
const put = IDBObjectStore.prototype.put;
IDBObjectStore.prototype.put = function (value, ...args) {
  if (this.transaction.db.name === name && failSlot && value?.slot === failSlot) throw Error('quota');
  return put.call(this, value, ...args);
};
function reset() {
  db = new IDBFactory();
  storage = new Map();
  remote = release;
  offline = corrupt = mismatch = failSlot = false;
}
async function slot(slot, record, database = name) {
  const open = db.open(database, 1);
  open.onupgradeneeded = () => open.result.createObjectStore('records', { keyPath: 'slot' });
  const conn = await new Promise(resolve => { open.onsuccess = () => resolve(open.result); });
  const tx = conn.transaction('records', 'readwrite');
  const store = tx.objectStore('records');
  if (record) store.put({ schema_version: 1, slot, ...record });
  const read = store.get(slot);
  await new Promise(resolve => { tx.oncomplete = resolve; });
  conn.close();
  return read.result;
}

async function boot(tt = false, options = {}) {
  const errors = [], requests = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', err => { if (err.type !== 'css-parsing') errors.push(err.message); });
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="top-bar"></div><div id="top-settings-holder"><div class="drawer"><button class="drawer-toggle"></button><div class="drawer-content" id="user-settings-block"></div></div></div><select id="themes"><option value="Default">Default</option></select><div id="sheld"><div id="chat"></div><form id="send_form"><textarea id="send_textarea"></textarea></form></div><iframe></iframe></body></html>',
    { url: 'http://tavern.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const host = dom.window, frame = host.frames[0];
  let previousCore = null;
  if (options.existingCoreOnHost) {
    previousCore = {
      version: '0.3.369',
      hostWindow: host,
      hostDocument: host.document,
      ready: Promise.resolve(true),
      state: { destroyed: false, ready: true },
      destroy() { this.state.destroyed = true; return true; },
    };
    host[C] = previousCore;
  }
  if (options.distinctParentWindowWrapper) {
    const parentDocument = {
      documentElement: host.document.documentElement,
      body: host.document.body,
      defaultView: host,
    };
    const parentWindow = { document: parentDocument };
    // Bootstrap runs in the helper iframe and must still see the real host as
    // frame.parent. Only the injected Loader's hostWindow.parent is wrapped.
    Object.defineProperty(host, 'parent', { configurable: true, get: () => parentWindow });
  }
  for (const [k,v] of storage) host.localStorage.setItem(k,v);
  Object.defineProperty(host, 'indexedDB', { value: db });
  host.matchMedia = query => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} });
  host.CSS = { escape: s => s, supports: () => false };
  host.document.elementsFromPoint = () => [];
  const context = { getRequestHeaders: () => ({}), powerUserSettings: { theme:'Default' },
    eventSource: { on() {}, off() {}, emit() {} }, eventTypes: new Proxy({}, { get: (_, key) => String(key) }) };
  host.SillyTavern = { getContext: () => context };
  if (tt) {
    host.__TAURITAVERN__ = {
      ready: Promise.resolve(),
      abiVersion: options.ttAbiVersion ?? 2,
      invoke: { safeInvoke: async () => ({}) },
    };
    host.__TAURITAVERN_HOST__ = { kind: 'mobile' };
    Object.defineProperty(host, 'innerWidth', { value: 390 });
  }
  const blobs = new Map();
  let id = 0;
  const later = frame.setTimeout.bind(frame);
  frame.setTimeout = (fn, ms, ...args) => later(fn, [250,500,1000].includes(ms) ? 0 : ms, ...args);
  for (const win of [host, frame]) {
    Object.defineProperty(win, 'crypto', { value: {} });
    Object.assign(win, { TextEncoder, TextDecoder, Blob, Response, DecompressionStream });
    win.console = { debug() {}, log() {}, info() {}, warn() {}, error(...args) { errors.push(args.map(String).join(' ')); } };
    win.confirm = () => { throw Error('unexpected automatic confirmation'); };
    win.URL.createObjectURL = blob => { const url = 'blob:local-' + ++id; blobs.set(url, blob); return url; };
    win.URL.revokeObjectURL = url => blobs.delete(url);
    const append = win.document.head.appendChild.bind(win.document.head);
    win.document.head.appendChild = node => {
      if (node.tagName !== 'SCRIPT' || !node.src) return append(node);
      queueMicrotask(async () => {
        if (!blobs.has(node.src)) return node.onerror?.();
        try { win.eval(await blobs.get(node.src).text()); node.onload?.(); }
        catch (error) { errors.push(error.stack); node.onerror?.(); }
      });
      return node;
    };
    win.fetch = async url => {
      const u = String(url).split('?')[0];
      requests.push(u);
      if (offline || u.startsWith('https://raw.githubusercontent.com')) throw Error('unreachable');
      if (u.endsWith('/loader/latest.json')) return Response.json(loaderManifest);
      if (u.endsWith('/' + path)) return new Response(loader);
      if (u.endsWith('/tle/latest.json')) {
        if (options.coreFeedDelayMs) await new Promise(resolve => setTimeout(resolve, options.coreFeedDelayMs));
        return Response.json(mismatch && u.startsWith(origins[0]) ? mismatch : remote.proof);
      }
      if (u.endsWith('/' + remote.header.sha256 + '.json')) return new Response(corrupt || u.startsWith(origins[0]) ? 'stale' : remote.source);
      return new Response('', { status: 503 });
    };
  }
  frame.eval(bootstrap);
  const until = Date.now() + 16000;
  while ((!host[L] || host[L].version !== '2.0.0') && Date.now() < until)
    await new Promise(r => setTimeout(r, 10));
  const readyStartedAt = Date.now();
  await host[L]?.ready;
  const loaderReadyElapsedMs = Date.now() - readyStartedAt;
  const restoreGate = host[L]?.getInfo().restoreGate || host.__TLE_REMOTE_LOADER_DIAGNOSTICS__?.restoreGate;
  assert.equal(restoreGate?.mode, 'bootstrap-managed-short-grace');
  assert.equal(restoreGate?.maxWaitMs, 100);
  assert.ok(restoreGate?.waitedMs <= 250);
  assert.equal(host[L]?.getInfo().restoreGate?.mode, 'bootstrap-managed-short-grace');
  assert.equal(host[L]?.getInfo().restoreGate?.maxWaitMs, 100);
  const report = () => JSON.stringify([host[B]?.getInfo(), host[L]?.getInfo(), host[L]?.diagnostics.delivery, errors]);
  assert.equal(host[L]?.version, '2.0.0', report());
  const refreshFinished = () => host[L]?.diagnostics.startupStages?.some(stage =>
    stage.name === 'loader.refresh-automatic' && Number.isFinite(stage.durationMs));
  while ((host[L]?.getInfo().busy || host[B]?.getInfo().busy || !refreshFinished()) && Date.now() < until)
    await new Promise(r => setTimeout(r, 10));
  async function close() {
    storage = new Map(Object.entries(host.localStorage));
    await host[C]?.destroy();
    host[B].destroy();
    dom.window.close();
  }
  function healthy(revision = header.revision) {
    assert.equal(host[C]?.version, header.version, report());
    assert.equal(host[C].state.ready, true, report());
    assert.equal(host[L].getInfo().revision, revision);
    const statuses = host[C].getStatus();
    assert.equal(statuses.length, 15);
    assert.equal(statuses.filter(s => s.status === 'active').length, 12);
    for (const id of ['regex.grouping', 'preset.grouping', 'world-info.layout']) {
      assert.equal(host[C].getStatus(id).enabled, false);
      assert.equal(host[C].getStatus(id).status, 'inactive');
    }
    assert.equal(host.document.querySelectorAll('#tle-control-panel').length, 1);
    assert.equal(requests.some(url => url.includes('/runtime/packages/')), false);
    assert.equal(blobs.size, 0);
    assert.equal(host.document.querySelectorAll('[data-tle-offline-import]').length, 1);
  }
  return { host, frame, requests, healthy, close, report, previousCore, loaderReadyElapsedMs };
}

function revision(n, mutate = () => {}) {
  const bundle = JSON.parse(release.source);
  bundle.feed.revision = n;
  mutate(bundle);
  const source = JSON.stringify(bundle);
  const head = { ...header, revision: n, size_bytes: Buffer.byteLength(source), sha256: hash(source) };
  const payload = JSON.stringify(head);
  return { source, header: head, proof: { payload, signature: sign(null, Buffer.from(payload), key).toString('hex') } };
}

reset();
let ctx = await boot();
ctx.healthy();
assert.equal((await slot('lkg')).sha256, header.sha256);
assert.equal(ctx.requests.filter(u => u.endsWith(header.sha256 + '.json')).length, 2);
await ctx.close();
reset();
ctx = await boot(false, { coreFeedDelayMs: 1200 });
assert.ok(ctx.loaderReadyElapsedMs >= 1100,
  'First Core installation must remain on the startup critical path: ' + ctx.loaderReadyElapsedMs + 'ms');
ctx.healthy();
await ctx.close();
console.log('PASS first Core installation still waits for required remote Core recovery');
reset();
await slot('lkg', { ...old, source: read(old.source_path) });
ctx = await boot(false, { coreFeedDelayMs: 1200 });
assert.ok(ctx.loaderReadyElapsedMs < 1000,
  'Loader ready must not wait for the delayed Core update check: ' + ctx.loaderReadyElapsedMs + 'ms');
assert.ok(ctx.requests.some(url => url.endsWith('/tle/latest.json')),
  'The background Core update check must still run');
const refreshStage = ctx.host[L].diagnostics.startupStages.find(stage => stage.name === 'loader.refresh-automatic');
assert.ok(refreshStage?.durationMs >= 1100,
  'The delayed update check must remain measurable in the background: ' + JSON.stringify(refreshStage));
ctx.healthy();
await ctx.close();
console.log('PASS Loader ready does not await delayed automatic Core update checks; background refresh remains measured');
offline = true;
ctx = await boot();
ctx.healthy();
console.log('PASS Bootstrap 1.0.6, Raw unreachable, corrupt mirror, HTTP without subtle, offline reload');
const next = revision(header.revision + 1);
ctx.frame.confirm = () => true;
assert.ok(await ctx.host[L].importBundle(new Blob([JSON.stringify({ source: next.source, proof: next.proof })])), ctx.report());
ctx.healthy(next.header.revision);
assert.equal((await slot('previous')).sha256, header.sha256);
await ctx.close();
console.log('PASS offline update to a new package revision on the same Core');

reset();
await slot('lkg', { ...old, source: read(old.source_path) });
storage.set('tle.loader.test.autoRestore.v1', 'true');
ctx = await boot();
ctx.healthy();
assert.equal((await slot('previous')).sha256, old.sha256);
const active = ctx.host[C];
const api = ctx.host[L];
ctx.frame.confirm = () => true;
remote = next;
mismatch = revision(header.revision + 1, bundle => { bundle.core.extra = true; }).proof;
await assert.rejects(api.checkRemote());
assert.match(api.getInfo().lastStatus.message, /冲突/);
mismatch = false;
remote = { ...next, proof: { ...next.proof, signature: '0'.repeat(128) } };
await assert.rejects(api.checkRemote());
assert.match(api.getInfo().lastStatus.message, /签名/);
remote = revision(header.revision + 1, bundle => { bundle.sources[1] += ' '; });
await assert.rejects(api.checkRemote());
assert.match(api.getInfo().lastStatus.message, /navigation/);
remote = next;
corrupt = true;
await assert.rejects(api.checkRemote());
assert.equal(api.getInfo().updateAvailable, false);
corrupt = false;
assert.ok(await api.checkRemote());
failSlot = 'candidate';
await assert.rejects(api.loadRemote(), /quota/);
failSlot = false;
assert.equal(ctx.host[C], active);
assert.equal(api.getInfo().updateAvailable, false);
assert.equal((await slot('previous')).sha256, old.sha256);
assert.ok(await api.checkRemote());
failSlot = 'lkg';
assert.equal(await api.loadRemote(), false);
failSlot = false;
ctx.healthy();
assert.equal((await slot('previous')).sha256, old.sha256);
assert.equal((await slot('lkg')).sha256, header.sha256);
console.log('PASS 0.3.369 migration, conflict, forged signature, invalid module, failed download and quota');

remote = revision(header.revision + 1, bundle => {
  const index = 1;
  const oldSource = bundle.sources[index];
  const changed = oldSource.replace(/init: createNavigationModule/, 'init: () => { throw Error("simulated start failure"); }');
  assert.notEqual(changed, oldSource);
  bundle.sources[index] = changed;
  Object.assign(bundle.feed.packages[index], { sha256: hash(changed), size_bytes: Buffer.byteLength(changed) });
});
assert.ok(await api.checkRemote());
assert.equal(await api.loadRemote(), false, ctx.report());
ctx.healthy();
assert.equal(api.getInfo().updateAvailable, false);
assert.equal((await slot('lkg')).sha256, header.sha256);
assert.equal(api.diagnostics.cooldown.sha256, remote.header.sha256);
await ctx.close();
storage.delete('tle.loader.stable.startupCheck.v2');
ctx = await boot();
ctx.healthy();
assert.equal(ctx.requests.some(url => url.endsWith(remote.header.sha256 + '.json')), false);
assert.equal(ctx.host[L].getInfo().updateAvailable, false);
await ctx.close();
console.log('PASS actual module initialization failure, rollback, no repeated download after restart');

reset();
corrupt = true;
ctx = await boot();
assert.equal(ctx.host[C]?.version, old.version, ctx.report());
assert.equal((await slot('lkg')).sha256, old.sha256);
assert.ok(ctx.host.document.querySelector('[data-tle-offline-import]'));
await ctx.close();
console.log('PASS embedded emergency Core when all package sources fail');

reset();
const previousLoader = JSON.parse(read('tests/fixtures/loader-0.3.13-manifest.json')).release;
await slot('last', { ...previousLoader, source: read(previousLoader.source_path) }, 'TLE_Remote_Bootstrap_Cache');
await slot('lkg', { ...old, source: read(old.source_path) });
storage.set('tle.loader.test.autoRestore.v1', 'true');
ctx = await boot(true);
ctx.healthy();
await ctx.close();
console.log('PASS TT mobile ABI 2 cached Stable Loader 0.3.13 → 2.0.0 through immutable Bootstrap');

reset();
ctx = await boot(true);
ctx.healthy();
await ctx.close();
console.log('PASS TT mobile ABI 2 first install');

// A simulated mirror cannot promote candidates without evidence, or publish
// the mutable pointer before a complete content-addressed file is readable.
const { publish, checks } = await import('../scripts/publish-stable-v2.mjs');
const evidence = { bundle: header.sha256, loader: hash(loader), checks: Object.fromEntries(checks.map(id =>
  [id, { pass: true, report: 'fixture', device: 'fixture', proxy: false, realDevice: true }])) };
const files = new Map([
  ['checksums.json', JSON.stringify({ header, loader: { sha256: hash(loader) }, publicKey: release.config.publicKey })],
  ['TLE-Remote-Loader.js', loader], ['distribution/stable/latest.json', JSON.stringify(release.proof)],
  ['distribution/stable/' + header.sha256 + '.json', release.source],
]);
const uploaded = new Map();
const opts = { evidence, publicKey: release.config.publicKey, origin: origins[0],
  read: path => files.get(path), upload: (name, path) => uploaded.set(name, files.get(path)),
  download: name => uploaded.get(name) ?? null };
await assert.rejects(publish({ ...opts, evidence: { ...evidence, checks: {} } }), /缺少验收/);
assert.equal(uploaded.size, 0);
await assert.rejects(publish({ ...opts, download: name => name === 'latest.json' ? null : 'bad' }), /远端整包/);
assert.equal(uploaded.has('latest.json'), false);
await publish(opts);
assert.equal(uploaded.get('latest.json'), JSON.stringify(release.proof));
console.log('PASS release gate and immutable-first distribution with simulated mirror');

reset();
ctx = await boot();
ctx.healthy();
await ctx.host[C].setPackageEnabled('chat.fade', false);
ctx.host[L].setAutoUpdateEnabled(false);
await ctx.close();
remote = next;
storage.delete('tle.loader.stable.startupCheck.v2');
ctx = await boot();
assert.equal(ctx.host[C].getStatus('chat.fade').enabled, false);
assert.equal(ctx.host[L].getInfo().revision, header.revision);
assert.equal(ctx.host[L].getInfo().updateAvailable, true);
assert.equal(ctx.host[L].getInfo().autoUpdateEnabled, false);
ctx.frame.confirm = () => true;
assert.ok(await ctx.host[L].loadRemote());
assert.equal(ctx.host[C].getStatus('chat.fade').enabled, false);
assert.equal(ctx.host[L].getInfo().revision, next.header.revision);
assert.ok(await ctx.host[L].rollback());
assert.equal(ctx.host[L].getInfo().revision, header.revision);
assert.equal(ctx.host[C].getStatus('chat.fade').enabled, false);
await ctx.close();
console.log('PASS opt-out, disabled package preference, manual update and rollback');

// Each free build embeds an authenticated release in the automatically
// delivered Loader. Its old verification pins survive the next update.
const { createDistribution } = await import('../loader/stable-v2/distribution.js');
const first = await buildStable({ free: {}, origins });
const second = await buildStable({ free: { history: {
  loader: first.config.version, version: first.header.version, revision: first.header.revision, trust: first.config.trust,
} }, origins });
assert.equal(second.config.version, '2.0.1');
assert.equal(second.header.revision, first.header.revision + 1);
const staged = await buildStable({ origins, revision: nextFreeRevision(first.header, first.header) });
assert.equal(staged.source, second.source, 'unsigned staging and signed retry must pin identical bundle bytes');
assert.equal(staged.header.sha256, second.header.sha256);
assert.equal(nextFreeRevision({ version: '0.3.473', revision: 11 }, { version: '0.3.473', revision: 11 }), 12);
assert.equal(nextFreeRevision({ version: '0.3.473', revision: 11 }, { version: '0.3.473', revision: 12 }), 13);
assert.equal(nextFreeRevision({ version: '0.3.473', revision: 15 }, { version: '0.3.473', revision: 12 }), 15);
assert.equal(nextFreeRevision({ version: '0.3.474', revision: 1 }, { version: '0.3.473', revision: 12 }), 1);
assert.throws(() => nextFreeRevision({ version: '0.3.472', revision: 99 }, { version: '0.3.473', revision: 12 }), /禁止降级/);
const client = createDistribution({
  config: second.config, diagnostics: {}, hash, encode: text => new TextEncoder().encode(text),
  win: { AbortController, setTimeout, clearTimeout, fetch: async url => {
    assert.ok(url.endsWith(second.header.sha256 + '.json'));
    return new Response(second.source);
  } }, signal: new AbortController().signal,
});
const original = { ...first.header, proof: first.proof, source: first.source };
await client.unpack(original);
assert.equal((await client.latest(original, true)).sha256, second.header.sha256);
await assert.rejects(client.verify({ ...original, proof: { ...first.proof, signature: second.proof.signature } }), /签名/);
console.log('PASS automatic free release rotation, previous offline trust and signature isolation');


reset();
ctx = await boot(true, { distinctParentWindowWrapper: true });
ctx.healthy();
assert.equal(ctx.host.__TAVERN_LAYOUT_ENGINE_V02__, ctx.host.document.defaultView.__TAVERN_LAYOUT_ENGINE_V02__);
await ctx.close();
console.log('PASS TT ABI 2 distinct parent Window/Document wrappers use canonical document.defaultView');


reset();
await slot('lkg', { ...old, source: read(old.source_path) });
storage.set('tle.loader.test.autoRestore.v1', 'true');
ctx = await boot(true, { distinctParentWindowWrapper: true, existingCoreOnHost: true });
ctx.healthy();
assert.equal(ctx.previousCore.state.destroyed, true);
assert.equal(ctx.host.__TAVERN_LAYOUT_ENGINE_V02__.version, header.version);
await ctx.close();
console.log('PASS TT ABI 2 canonical host Window adopts and retires the existing 0.3.369 Core');
 
reset();
ctx = await boot(true, { ttAbiVersion: 1 });
ctx.healthy();
assert.equal(ctx.host.__TAURITAVERN__.abiVersion, 1);
assert.equal(ctx.host.__TAURITAVERN__.api?.extension?.store, undefined);
await ctx.close();
console.log('PASS TT ABI 1 starts all 12 default packages and registers 2 opt-in packages while ABI 2-only extension storage stays unavailable');

