import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { IDBFactory } from 'fake-indexeddb';
import { createLoaderRuntime } from '../../../runtime/loader/index.js';
import { validateCoreManifest, verifyCoreRecord } from '../../../runtime/loader/manifest.js';

async function buildIife(entry, globalName, define = undefined) {
  const result = await build({
    absWorkingDir: process.cwd(), entryPoints: [entry], bundle: true,
    format: 'iife', platform: 'browser', target: ['es2022'],
    write: false, logLevel: 'silent',
    ...(globalName ? { globalName } : {}),
    ...(define ? { define } : {}),
  });
  return result.outputFiles[0].text;
}
const RUNTIME_MANIFEST = JSON.parse(await readFile(new URL('../../../runtime/packages.json', import.meta.url), 'utf8'));
const CORE_PACKAGE = RUNTIME_MANIFEST.packages.find(item => item.id === 'core');
const NAV_PACKAGE = RUNTIME_MANIFEST.packages.find(item => item.id === 'navigation');
assert.ok(CORE_PACKAGE && NAV_PACKAGE, 'Runtime manifest must declare Core and Navigation packages');
const VERSION = CORE_PACKAGE.version;
const CORE_ROOT_SELECTOR = '#tle-v3-root-' + VERSION.split('.').join('-');
const REQUIRED_PACKAGE_IDS = Object.freeze([NAV_PACKAGE.id]);
const SOURCE = await buildIife('runtime/core/entry.js', null, {
  __TLE_CORE_VERSION__: JSON.stringify(VERSION),
  __TLE_REQUIRED_PACKAGE_IDS__: JSON.stringify(REQUIRED_PACKAGE_IDS),
});
const HASH = createHash('sha256').update(SOURCE, 'utf8').digest('hex');
const COMMIT = 'b'.repeat(40);
const SOURCE_PATH = 'releases/v' + VERSION + '/TLE.js';
const SOURCE_URL = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + COMMIT + '/' + SOURCE_PATH;
const SIZE = new TextEncoder().encode(SOURCE).byteLength;

const NAV_SOURCE = await buildIife(NAV_PACKAGE.entry, NAV_PACKAGE.globalName);
const NAV_COMMIT = 'c'.repeat(40);
const NAV_PATH = 'runtime/packages/' + NAV_PACKAGE.id + '/v' + NAV_PACKAGE.version + '/' + NAV_PACKAGE.id + '.js';
const NAV_URL = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + NAV_COMMIT + '/' + NAV_PATH;
const NAV_RECORD = {
  id: NAV_PACKAGE.id, name: NAV_PACKAGE.name, version: NAV_PACKAGE.version, api_version: NAV_PACKAGE.api_version,
  settings_schema_version: NAV_PACKAGE.settings_schema_version, enabled_by_default: NAV_PACKAGE.enabled_by_default,
  permissions: NAV_PACKAGE.permissions, global_name: NAV_PACKAGE.globalName,
  source_path: NAV_PATH, source_commit: NAV_COMMIT,
  source_url: NAV_URL, sha256: createHash('sha256').update(NAV_SOURCE, 'utf8').digest('hex'),
  size_bytes: new TextEncoder().encode(NAV_SOURCE).byteLength, order: Number(NAV_PACKAGE.order) || 0,
};
const PACKAGE_MANIFEST = {
  schema_version: 1, project: 'Tavern Layout Engine', api_version: 3,
  version: VERSION, channel: 'stable', packages: [NAV_RECORD],
};
const TEST_PACKAGE_MANIFEST = { ...PACKAGE_MANIFEST, channel: 'test' };

function manifest() {
  return {
    schema_version: 1, project: 'Tavern Layout Engine', channel: 'stable',
    latest_version: VERSION, minimum_loader_version: '1.0.0',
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
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div>
    <div id="top-settings-holder"></div>
    <select id="themes"><option value="Default">Default</option><option value="Cloudy">Cloudy</option></select>
  </body></html>`, {
    url: 'https://tavern.test/', runScripts: 'outside-only', pretendToBeVisual: true,
  });
  const window = dom.window;
  Object.defineProperty(window, 'crypto', { configurable: true, value: webcrypto });
  Object.defineProperty(window, 'indexedDB', { configurable: true, value: new IDBFactory() });
  window.TextEncoder = TextEncoder;
  window.SillyTavern = {
    getContext: () => ({
      getRequestHeaders: () => ({ 'X-CSRF-Token': 'test-token' }),
      powerUserSettings: { theme: 'Default' },
    }),
  };
  window.confirm = () => true;
  const packageRequests = [];
  window.fetch = async input => {
    const url = String(input);
    packageRequests.push(url);
    if (url.includes('/channels/test-runtime-packages.json')) {
      return { ok: true, status: 200, async text() { return JSON.stringify(TEST_PACKAGE_MANIFEST); } };
    }
    if (url.includes('/runtime/packages/latest.json')) {
      return { ok: true, status: 200, async text() { return JSON.stringify(PACKAGE_MANIFEST); } };
    }
    if (url.includes('/' + NAV_PATH)) {
      return { ok: true, status: 200, async text() { return NAV_SOURCE; } };
    }
    return { ok: false, status: 404, async text() { return ''; } };
  };
  const originalAppendChild = window.Node.prototype.appendChild;
  window.Node.prototype.appendChild = function(node) {
    if (node?.tagName === 'SCRIPT' && node.src &&
        new URL(node.src).pathname.endsWith('/' + NAV_PATH)) {
      try {
        window.eval(NAV_SOURCE);
        queueMicrotask(() => node.onload?.());
      } catch (error) {
        queueMicrotask(() => node.onerror?.(error));
      }
      return node;
    }
    return originalAppendChild.call(this, node);
  };
  const cache = options.cache || makeCache();
  const calls = [];
  const fetch = async url => {
    calls.push(String(url));
    if (String(url).includes('latest.json')) {
      return { ok: true, async text() { return JSON.stringify(manifest()); } };
    }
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
  return { dom, window, loader, cache, calls, packageRequests, originalAppendChild };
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
  h.window.Node.prototype.appendChild = h.originalAppendChild;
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
  h.window.Node.prototype.appendChild = h.originalAppendChild;
  h.dom.window.close();
});

test('Loader installs Core, restores independent packages and verifies their active status', async () => {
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
  assert.equal(core.getStatus('navigation').status, 'active');
  assert.ok(h.window.document.querySelector('#tle-v3-navigation-style'));
  assert.ok(h.window.document.querySelector(CORE_ROOT_SELECTOR));
  assert.equal(h.window.document.querySelector(CORE_ROOT_SELECTOR).hidden, false);
  assert.equal((await h.cache.read('lkg')).version, VERSION);
  assert.equal(h.loader.getInfo().currentVersion, VERSION);
  h.loader.destroy();
  h.window.Node.prototype.appendChild = h.originalAppendChild;
  h.dom.window.close();
});

test('Core entry selects the Test Runtime package feed from the live Test Loader and never fetches Stable', async () => {
  const h = makeLoader();
  h.window.__TLE_REMOTE_LOADER_TEST_V1__ = {
    channel: 'test',
    diagnostics: { destroyed: false },
    destroy() {},
  };
  await h.loader.checkRemote();
  assert.equal(await h.loader.loadRemote(), true);
  assert.ok(h.packageRequests.some(url =>
    url.includes('/integration/phase-3.6.3-scroll-bottom-20261130/channels/test-runtime-packages.json')),
  'Test Core must fetch the Test Loader compatibility feed');
  assert.equal(h.packageRequests.some(url => url.includes('/runtime/packages/latest.json')), false,
    'a live Test Loader must never fall through to the Stable package feed');
  const core = h.window.__TAVERN_LAYOUT_ENGINE_V02__;
  assert.equal(core.getStatus('navigation').status, 'active');
  h.loader.destroy();
  h.window.Node.prototype.appendChild = h.originalAppendChild;
  h.dom.window.close();
});

test('Core entry fails closed to Stable when the Test Loader API is destroyed', async () => {
  const h = makeLoader();
  h.window.__TLE_REMOTE_LOADER_TEST_V1__ = {
    channel: 'test',
    diagnostics: { destroyed: true },
    destroy() {},
  };
  await h.loader.checkRemote();
  assert.equal(await h.loader.loadRemote(), true);
  assert.ok(h.packageRequests.some(url => url.includes('/runtime/packages/latest.json')),
    'a destroyed Test Loader must not retain Test feed access');
  assert.equal(h.packageRequests.some(url => url.includes('/channels/test-runtime-packages.json')), false);
  const core = h.window.__TAVERN_LAYOUT_ENGINE_V02__;
  assert.equal(core.getStatus('navigation').status, 'active');
  h.loader.destroy();
  h.window.Node.prototype.appendChild = h.originalAppendChild;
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
  h.window.Node.prototype.appendChild = h.originalAppendChild;
  h.dom.window.close();
});

test('Test Loader 0.3.10 stopRuntime and destroy both unload the owned Core and restore host layout', async () => {
  const loaderSource = await readFile(
    new URL('../../../loader/TLE-Remote-Loader-Test-0.3.10.js', import.meta.url),
    'utf8',
  );
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  Object.defineProperty(window, 'crypto', { configurable: true, value: webcrypto });
  Object.defineProperty(window, 'indexedDB', { configurable: true, value: new IDBFactory() });
  window.TextEncoder = TextEncoder;
  window.confirm = () => false;

  const coreSource = '/* immutable Test Core fixture */';
  const coreHash = createHash('sha256').update(coreSource, 'utf8').digest('hex');
  const coreCommit = 'a'.repeat(40);
  const coreUrl = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/'
    + coreCommit + '/test-releases/v0.3.410/TLE.js';
  const manifest = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'test',
    latest_version: '0.3.410',
    stable_baseline_version: '0.3.369',
    minimum_loader_version: '0.3.10',
    release: {
      version: '0.3.410',
      source_path: 'test-releases/v0.3.410/TLE.js',
      source_commit: coreCommit,
      source_url: coreUrl,
      sha256: coreHash,
      size_bytes: new TextEncoder().encode(coreSource).byteLength,
    },
  };
  window.fetch = async input => {
    const url = String(input);
    if (url.includes('/channels/test.json')) {
      return { ok: true, status: 200, async text() { return JSON.stringify(manifest); } };
    }
    if (url === coreUrl) {
      return { ok: true, status: 200, async text() { return coreSource; } };
    }
    return { ok: false, status: 404, async text() { return ''; } };
  };

  let destroyCalls = 0;
  let fakeCore = null;
  function createFakeCore() {
    const style = window.document.createElement('style');
    style.id = 'fake-tle-layout-style';
    window.document.head.appendChild(style);
    window.document.body.setAttribute('data-tle-nav', 'icons');
    return {
      version: '0.3.410',
      ready: Promise.resolve(true),
      state: { ready: true, destroyed: false },
      hostWindow: window,
      hostDocument: window.document,
      async destroy() {
        if (this.state.destroyed) return true;
        destroyCalls++;
        this.state.destroyed = true;
        window.document.body.removeAttribute('data-tle-nav');
        window.document.getElementById('fake-tle-layout-style')?.remove();
        return true;
      },
    };
  }

  const originalAppendChild = window.Node.prototype.appendChild;
  window.Node.prototype.appendChild = function(node) {
    if (node?.tagName === 'SCRIPT' && node.src === coreUrl) {
      fakeCore = createFakeCore();
      window.__TAVERN_LAYOUT_ENGINE_V02__ = fakeCore;
      queueMicrotask(() => node.onload?.());
      return node;
    }
    return originalAppendChild.call(this, node);
  };

  try {
    window.eval(loaderSource);
    const loader = window.__TLE_REMOTE_LOADER_TEST_V1__;
    assert.ok(loader);
    for (let attempt = 0; attempt < 100; attempt++) {
      if (!loader.diagnostics.busy && loader.diagnostics.lastStatus?.message?.includes('用户取消了')) break;
      await new Promise(resolve => window.setTimeout(resolve, 20));
    }
    assert.equal(loader.diagnostics.lastStatus?.message?.includes('用户取消了'), true,
      'startup must finish verification without automatically replacing the current Core');

    window.confirm = () => true;
    assert.equal(await loader.loadRemote(), true);
    const firstCore = fakeCore;
    assert.equal(window.__TAVERN_LAYOUT_ENGINE_V02__, firstCore);
    assert.equal(firstCore.state.destroyed, false);
    assert.equal(window.document.body.getAttribute('data-tle-nav'), 'icons');
    assert.ok(window.document.getElementById('fake-tle-layout-style'));

    const stopResult = await loader.stopRuntime();
    assert.deepEqual(stopResult, { ok: true, message: 'Test Core 已停止，酒馆原始布局已恢复。' });
    assert.equal(destroyCalls, 1);
    assert.equal(firstCore.state.destroyed, true);
    assert.equal(window.document.body.hasAttribute('data-tle-nav'), false);
    assert.equal(window.document.getElementById('fake-tle-layout-style'), null);
    assert.equal(window.localStorage.getItem('tle.loader.test.autoRestore.v1'), 'false');
    assert.equal(window.localStorage.getItem('tle.loader.test.manualStop.v1'), 'true');
    assert.equal(loader.diagnostics.activeVersion, null);

    // Explicit Loader destruction is the script-disable path; it must perform the same Core teardown.
    assert.equal(await loader.loadRemote(), true);
    const secondCore = fakeCore;
    assert.notEqual(secondCore, firstCore);
    assert.equal(window.document.body.getAttribute('data-tle-nav'), 'icons');
    assert.ok(window.document.getElementById('fake-tle-layout-style'));
    assert.equal(await loader.destroy(), true);
    assert.equal(destroyCalls, 2);
    assert.equal(secondCore.state.destroyed, true);
    assert.equal(window.document.body.hasAttribute('data-tle-nav'), false);
    assert.equal(window.document.getElementById('fake-tle-layout-style'), null);
    assert.equal(window.localStorage.getItem('tle.loader.test.autoRestore.v1'), 'false');
    assert.equal(window.localStorage.getItem('tle.loader.test.manualStop.v1'), 'true');
    assert.equal(window.__TLE_REMOTE_LOADER_TEST_V1__, undefined);
  } finally {
    window.Node.prototype.appendChild = originalAppendChild;
    await window.__TLE_REMOTE_LOADER_TEST_V1__?.destroy?.();
    dom.window.close();
  }
});
