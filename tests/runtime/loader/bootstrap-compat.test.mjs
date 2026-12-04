import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash, webcrypto } from 'node:crypto';
import { build } from 'esbuild';
import { IDBFactory } from 'fake-indexeddb';
import { JSDOM } from 'jsdom';

const BOOTSTRAP_JS_PATH = '../../../loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js';
const BOOTSTRAP_JSON_PATH = '../../../loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.json';
const BOOTSTRAP_JS_BLOB = '29dc8fe6205153ff808fc18757427c1cf538fd92';
const BOOTSTRAP_JSON_BLOB = '4312934ca1bf3c09d281cd50a35162388816d39d';
const LOADER_VERSION = '1.0.0';
const CORE_VERSION = '0.3.377';
const LOADER_COMMIT = 'a'.repeat(40);
const CORE_COMMIT = 'b'.repeat(40);

function gitBlobSha1(source) {
  const bytes = Buffer.from(source, 'utf8');
  return createHash('sha1').update('blob ' + bytes.byteLength + '\0').update(bytes).digest('hex');
}
function recordFor(version, source, commit, path) {
  const bytes = Buffer.byteLength(source, 'utf8');
  const sha256 = createHash('sha256').update(source, 'utf8').digest('hex');
  return {
    version,
    source_path: path,
    source_commit: commit,
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + commit + '/' + path,
    sha256,
    size_bytes: bytes,
  };
}
async function buildIife(entry) {
  const result = await build({
    absWorkingDir: process.cwd(),
    entryPoints: [entry],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2022'],
    write: false,
    logLevel: 'silent',
  });
  return result.outputFiles[0].text;
}
async function waitFor(predicate, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  return Boolean(predicate());
}

test('immutable Bootstrap 1.0.6 starts the rebuilt Loader and Core through the unchanged public contracts', async () => {
  const [bootstrapSource, bootstrapInstaller] = await Promise.all([
    readFile(new URL(BOOTSTRAP_JS_PATH, import.meta.url), 'utf8'),
    readFile(new URL(BOOTSTRAP_JSON_PATH, import.meta.url), 'utf8'),
  ]);
  assert.equal(gitBlobSha1(bootstrapSource), BOOTSTRAP_JS_BLOB, 'Bootstrap JS must remain byte-identical');
  assert.equal(gitBlobSha1(bootstrapInstaller), BOOTSTRAP_JSON_BLOB, 'Bootstrap installer must remain byte-identical');

  const loaderSource = await buildIife('runtime/loader/entry.js');
  const coreSource = await buildIife('runtime/core/entry.js');
  const loaderPath = 'loader/runtime/v' + LOADER_VERSION + '/TLE-Remote-Loader.js';
  const corePath = 'releases/v' + CORE_VERSION + '/TLE.js';
  const loaderRecord = recordFor(LOADER_VERSION, loaderSource, LOADER_COMMIT, loaderPath);
  const coreRecord = recordFor(CORE_VERSION, coreSource, CORE_COMMIT, corePath);
  const loaderManifest = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'stable-loader',
    latest_version: LOADER_VERSION,
    minimum_bootstrap_version: '1.0.0',
    release: loaderRecord,
  };
  const coreManifest = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'stable',
    latest_version: CORE_VERSION,
    minimum_loader_version: LOADER_VERSION,
    release: coreRecord,
  };

  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const win = dom.window;
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  win.TextEncoder = TextEncoder;
  win.SillyTavern = {
    getContext: () => ({
      getRequestHeaders: () => ({ 'X-CSRF-Token': 'bootstrap-test' }),
      powerUserSettings: { theme: 'Default' },
    }),
  };
  win.confirm = () => true;

  const requested = [];
  win.fetch = async input => {
    const url = String(input);
    requested.push(url);
    if (url.includes('/loader/latest.json')) {
      return { ok: true, status: 200, async text() { return JSON.stringify(loaderManifest); } };
    }
    if (url.includes('/latest.json')) {
      return { ok: true, status: 200, async text() { return JSON.stringify(coreManifest); } };
    }
    if (url.includes('/loader/runtime/v' + LOADER_VERSION + '/TLE-Remote-Loader.js')) {
      return { ok: true, status: 200, async text() { return loaderSource; } };
    }
    if (url.includes('/releases/v' + CORE_VERSION + '/TLE.js')) {
      return { ok: true, status: 200, async text() { return coreSource; } };
    }
    throw new Error('Unexpected bootstrap test request: ' + url);
  };

  const originalAppendChild = win.Node.prototype.appendChild;
  win.Node.prototype.appendChild = function(node) {
    if (node?.tagName === 'SCRIPT' && node.src) {
      const url = new URL(node.src);
      const source = url.pathname.endsWith('/TLE-Remote-Loader.js')
        ? loaderSource
        : url.pathname.endsWith('/TLE.js') ? coreSource : null;
      if (!source) {
        queueMicrotask(() => node.onerror?.(new Error('Unmapped script URL: ' + node.src)));
        return node;
      }
      try {
        win.eval(source);
        queueMicrotask(() => node.onload?.());
      } catch (error) {
        queueMicrotask(() => node.onerror?.(error));
      }
      return node;
    }
    return originalAppendChild.call(this, node);
  };

  try {
    win.eval(bootstrapSource);
    assert.equal(await waitFor(() => {
      const loader = win.__TLE_REMOTE_LOADER_STABLE_V1__;
      const core = win.__TAVERN_LAYOUT_ENGINE_V02__;
      return loader?.version === LOADER_VERSION &&
        loader.diagnostics?.activeVersion === CORE_VERSION &&
        core?.version === CORE_VERSION &&
        core.state?.destroyed === false;
    }), true, 'Bootstrap should finish Loader and Core startup before the timeout');

    const bootstrap = win.__TLE_REMOTE_BOOTSTRAP_V1__;
    const loader = win.__TLE_REMOTE_LOADER_STABLE_V1__;
    const core = win.__TAVERN_LAYOUT_ENGINE_V02__;
    assert.equal(bootstrap.getInfo().currentLoaderVersion, LOADER_VERSION);
    assert.equal(bootstrap.getInfo().hasCachedLoader, true);
    assert.equal(loader.bootstrapManaged, true);
    assert.equal(loader.channel, 'stable');
    assert.equal(loader.diagnostics.destroyed, false);
    assert.equal(loader.getInfo().currentVersion, CORE_VERSION);
    assert.equal(loader.diagnostics.cache.lkg, true);
    assert.equal(core.remoteLoaderManaged, true);
    assert.equal(core.hostWindow, win);
    assert.equal(core.hostDocument, win.document);
    assert.equal(core.state.destroyed, false);
    assert.equal(win.document.querySelector('#tle-v3-root-0-3-377')?.hidden, false);
    assert.ok(requested.some(url => url.includes('/loader/latest.json')));
    assert.ok(requested.some(url => url.includes('/latest.json') && !url.includes('/loader/latest.json')));
    assert.ok(requested.some(url => url.includes('/releases/v' + CORE_VERSION + '/TLE.js')));
  } finally {
    try { win.__TLE_REMOTE_BOOTSTRAP_V1__?.destroy?.(); } catch {}
    win.Node.prototype.appendChild = originalAppendChild;
    dom.window.close();
  }
});
