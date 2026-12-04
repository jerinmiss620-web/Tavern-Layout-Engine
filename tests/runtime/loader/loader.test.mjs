import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { createLoaderRuntime } from '../../../runtime/loader/index.js';
import { validateCoreManifest, verifyCoreRecord } from '../../../runtime/loader/manifest.js';

const coreBuild = await build({
  absWorkingDir: process.cwd(),
  entryPoints: ['runtime/core/entry.js'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2022'],
  write: false,
  logLevel: 'silent',
});
const SOURCE = coreBuild.outputFiles[0].text;
const HASH = createHash('sha256').update(SOURCE, 'utf8').digest('hex');
const COMMIT = 'b'.repeat(40);
const VERSION = '0.3.377';
const SOURCE_PATH = 'releases/v' + VERSION + '/TLE.js';
const SOURCE_URL = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + COMMIT + '/' + SOURCE_PATH;
const SIZE = new TextEncoder().encode(SOURCE).byteLength;

function manifest() {
  return {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'stable',
    latest_version: VERSION,
    minimum_loader_version: '1.0.0',
    release: {
      version: VERSION, source_path: SOURCE_PATH, source_commit: COMMIT,
      source_url: SOURCE_URL, sha256: HASH, size_bytes: SIZE,
    },
  };
}
function makeCache() {
  const records = new Map();
  return {
    async read(slot) { return records.get(slot) || null; },
    async write(slot, record) { records.set(slot, record); return record; },
    async close() { return true; },
    records,
  };
}
function makeLoader(options = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    runScripts: 'outside-only',
  });
  const window = dom.window;
  window.SillyTavern = {
    getContext: () => ({ getRequestHeaders: () => ({ 'X-CSRF-Token': 'test-token' }) }),
  };
  window.fetch = async () => ({ ok: true, async json() { return {}; } });
  const cache = options.cache || makeCache();
  const calls = [];
  const fetch = async url => {
    calls.push(String(url));
    if (String(url).includes('latest.json')) return { ok: true, async text() { return JSON.stringify(manifest()); } };
    return { ok: true, async text() { return SOURCE; } };
  };
  const executeScript = options.executeScript || (async record => window.eval(record.source));
  const loader = createLoaderRuntime({
    scriptWindow: window, hostWindow: window, version: '1.0.0',
    manifestUrl: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/main/latest.json',
    fetch, cache, install: false, TextEncoder,
    digest: async source => createHash('sha256').update(source, 'utf8').digest('hex'),
    executeScript,
  });
  return { dom, window, loader, cache, calls };
}

test('Core manifest validation binds version, immutable commit URL, size and hash', () => {
  const value = manifest();
  assert.equal(validateCoreManifest(value, { loaderVersion: '1.0.0' }).version, VERSION);
  assert.throws(() => validateCoreManifest({
    ...value, release: { ...value.release, source_url: 'https://example.com/core.js' },
  }), /URL/);
  assert.throws(() => validateCoreManifest({
    ...value, release: { ...value.release, size_bytes: 0 },
  }), /字节数/);
});

test('Core source verifier rejects UTF-8 byte-length and SHA mismatches', async () => {
  const record = { ...manifest().release, source: SOURCE };
  await verifyCoreRecord(record, {
    digest: async source => createHash('sha256').update(source, 'utf8').digest('hex'),
    TextEncoder,
  });
  await assert.rejects(verifyCoreRecord({ ...record, size_bytes: SIZE + 1 }, {
    digest: async source => createHash('sha256').update(source, 'utf8').digest('hex'), TextEncoder,
  }), /字节数/);
  await assert.rejects(verifyCoreRecord(record, { digest: async () => 'c'.repeat(64), TextEncoder }), /SHA-256/);
});

test('Bootstrap-facing Loader API exposes the required stable health contract', async () => {
  const h = makeLoader();
  const api = h.loader;
  assert.equal(api.bootstrapManaged, true);
  assert.equal(api.version, '1.0.0');
  assert.equal(api.channel, 'stable');
  assert.equal(typeof api.getInfo, 'function');
  assert.equal(typeof api.checkRemote, 'function');
  assert.equal(typeof api.loadRemote, 'function');
  assert.equal(typeof api.destroy, 'function');
  assert.equal(api.diagnostics.destroyed, false);
  await api.ready;
  api.destroy();
  assert.equal(api.diagnostics.destroyed, true);
  h.dom.window.close();
});

test('remote Core check downloads only a commit-pinned source and returns a verified candidate', async () => {
  const h = makeLoader();
  const record = await h.loader.checkRemote();
  assert.equal(record.version, VERSION);
  assert.equal(record.sha256, HASH);
  assert.equal(record.source, SOURCE);
  assert.equal(h.calls.some(url => url === SOURCE_URL || url.includes('cdn.jsdelivr.net/gh/')), true);
  h.loader.destroy();
  h.dom.window.close();
});

test('Loader installs the actual Core IIFE and verifies the immutable Bootstrap Core health surface', async () => {
  const h = makeLoader();
  h.window.confirm = () => true;
  await h.loader.checkRemote();
  assert.equal(await h.loader.loadRemote(), true);
  const core = h.window.__TAVERN_LAYOUT_ENGINE_V02__;
  assert.equal(core.version, VERSION);
  assert.equal(core.state.destroyed, false);
  assert.equal(core.hostWindow, h.window);
  assert.equal(core.hostDocument, h.window.document);
  assert.equal(core.remoteLoaderManaged, true);
  assert.ok(h.window.document.querySelector('#tle-v3-root-0-3-377'));
  assert.equal(h.window.document.querySelector('#tle-v3-root-0-3-377').hidden, false);
  assert.equal((await h.cache.read('lkg')).version, VERSION);
  assert.equal(h.loader.getInfo().currentVersion, VERSION);
  h.loader.destroy();
  h.dom.window.close();
});

test('Loader refuses to replace a running Core without a matching LKG backup', async () => {
  const h = makeLoader();
  h.window.confirm = () => true;
  h.window.__TAVERN_LAYOUT_ENGINE_V02__ = {
    version: '0.9.0', ready: Promise.resolve(true), state: { destroyed: false },
    hostWindow: h.window, hostDocument: h.window.document,
    destroy() { this.state.destroyed = true; },
  };
  await h.loader.checkRemote();
  assert.equal(await h.loader.loadRemote(), false);
  assert.equal(h.window.__TAVERN_LAYOUT_ENGINE_V02__.version, '0.9.0');
  h.loader.destroy();
  h.dom.window.close();
});
