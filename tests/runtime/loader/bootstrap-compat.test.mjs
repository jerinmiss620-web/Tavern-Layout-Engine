import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash, webcrypto } from 'node:crypto';
import { build } from 'esbuild';
import { buildCoreV3 } from '../../../scripts/build-core.mjs';
import { IDBFactory } from 'fake-indexeddb';
import { JSDOM } from 'jsdom';

const BOOTSTRAP_JS_PATH = '../../../loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js';
const BOOTSTRAP_JSON_PATH = '../../../loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.json';
const BOOTSTRAP_JS_BLOB = '29dc8fe6205153ff808fc18757427c1cf538fd92';
const BOOTSTRAP_JSON_BLOB = '4312934ca1bf3c09d281cd50a35162388816d39d';
const LOADER_VERSION = '1.0.0';
const LOADER_COMMIT = 'a'.repeat(40);
const CORE_COMMIT = 'b'.repeat(40);
const PACKAGE_COMMIT = 'c'.repeat(40);

function gitBlobSha1(source) {
  const bytes = Buffer.from(source, 'utf8');
  return createHash('sha1').update('blob ' + bytes.byteLength + '\0').update(bytes).digest('hex');
}
function recordFor(version, source, commit, path) {
  const bytes = Buffer.byteLength(source, 'utf8');
  const sha256 = createHash('sha256').update(source, 'utf8').digest('hex');
  return {
    version, source_path: path, source_commit: commit,
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + commit + '/' + path,
    sha256, size_bytes: bytes,
  };
}
async function buildIife(entry, globalName) {
  const result = await build({
    absWorkingDir: process.cwd(), entryPoints: [entry], bundle: true,
    format: 'iife', platform: 'browser', target: ['es2022'],
    write: false, logLevel: 'silent',
    ...(globalName ? { globalName } : {}),
  });
  return result.outputFiles[0].text;
}
// Allow slower CI runners to finish loading Core and independently initialized feature packages.
async function waitFor(predicate, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  return Boolean(predicate());
}

test('immutable Bootstrap 1.0.6 starts rebuilt Loader, Core and isolated feature packages through the frozen contract', async () => {
  const [bootstrapSource, bootstrapInstaller, buildManifestSource] = await Promise.all([
    readFile(new URL(BOOTSTRAP_JS_PATH, import.meta.url), 'utf8'),
    readFile(new URL(BOOTSTRAP_JSON_PATH, import.meta.url), 'utf8'),
    readFile(new URL('../../../runtime/packages.json', import.meta.url), 'utf8'),
  ]);
  assert.equal(gitBlobSha1(bootstrapSource), BOOTSTRAP_JS_BLOB, 'Bootstrap JS must remain byte-identical');
  assert.equal(gitBlobSha1(bootstrapInstaller), BOOTSTRAP_JSON_BLOB, 'Bootstrap installer must remain byte-identical');

  const loaderSource = await buildIife('runtime/loader/entry.js');
  const buildManifest = JSON.parse(buildManifestSource);
  const corePackage = buildManifest.packages.find(item => item.id === 'core');
  assert.ok(corePackage, 'Runtime build manifest must declare Core');
  const coreVersion = corePackage.version;
  const coreBuild = await buildCoreV3({ version: coreVersion });
  const coreSource = coreBuild.source;
  const packageSources = new Map();
  const packageRecords = [];
  for (const item of buildManifest.packages.filter(value => value.globalName)) {
    const source = await buildIife(item.entry, item.globalName);
    const path = 'runtime/packages/' + item.id + '/v' + item.version + '/TLE-' + item.id + '.js';
    packageSources.set(path, source);
    packageRecords.push({
      id: item.id, name: item.name, version: item.version,
      api_version: item.api_version,
      settings_schema_version: item.settings_schema_version,
      enabled_by_default: item.enabled_by_default,
      permissions: item.permissions,
      global_name: item.globalName,
      source_path: path,
      source_commit: PACKAGE_COMMIT,
      source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + PACKAGE_COMMIT + '/' + path,
      sha256: createHash('sha256').update(source, 'utf8').digest('hex'),
      size_bytes: Buffer.byteLength(source, 'utf8'),
      order: item.order || 0,
      dependencies: [],
    });
  }
  const packageManifest = {
    schema_version: 1, project: 'Tavern Layout Engine', api_version: 3,
    version: coreVersion, channel: 'stable', packages: packageRecords,
  };

  const loaderPath = 'loader/runtime/v' + LOADER_VERSION + '/TLE-Remote-Loader.js';
  const corePath = 'releases/v' + coreVersion + '/TLE.js';
  const loaderRecord = recordFor(LOADER_VERSION, loaderSource, LOADER_COMMIT, loaderPath);
  const coreRecord = recordFor(coreVersion, coreSource, CORE_COMMIT, corePath);
  const loaderManifest = {
    schema_version: 1, project: 'Tavern Layout Engine',
    channel: 'stable-loader', latest_version: LOADER_VERSION,
    minimum_bootstrap_version: '1.0.0', release: loaderRecord,
  };
  const coreManifest = {
    schema_version: 1, project: 'Tavern Layout Engine',
    channel: 'stable', latest_version: coreVersion,
    minimum_loader_version: LOADER_VERSION, release: coreRecord,
  };

  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div>
    <div id="top-settings-holder">
      <div class="drawer">
        <button class="drawer-toggle" title="用户设置"></button>
        <div class="drawer-content" id="user-settings-block"></div>
      </div>
    </div>
    <select id="themes">
      <option value="Default">Default</option>
      <option value="Cloudy">Cloudy</option>
    </select>
  </body></html>`, {
    url: 'https://tavern.test/', runScripts: 'outside-only', pretendToBeVisual: true,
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
    if (url.includes('/runtime/packages/latest.json')) {
      return { ok: true, status: 200, async text() { return JSON.stringify(packageManifest); } };
    }
    if (url.includes('/runtime/packages/')) {
      const source = [...packageSources.entries()].find(([path]) => url.endsWith('/' + path))?.[1];
      if (source !== undefined) return { ok: true, status: 200, async text() { return source; } };
    }
    if (url.includes('/latest.json')) {
      return { ok: true, status: 200, async text() { return JSON.stringify(coreManifest); } };
    }
    if (url.includes('/loader/runtime/v' + LOADER_VERSION + '/TLE-Remote-Loader.js')) {
      return { ok: true, status: 200, async text() { return loaderSource; } };
    }
    if (url.includes('/releases/v' + coreVersion + '/TLE.js')) {
      return { ok: true, status: 200, async text() { return coreSource; } };
    }
    throw new Error('Unexpected bootstrap test request: ' + url);
  };

  const originalAppendChild = win.Node.prototype.appendChild;
  win.Node.prototype.appendChild = function(node) {
    if (node?.tagName === 'SCRIPT' && node.src) {
      const pathname = new URL(node.src).pathname;
      let source = null;
      if (pathname.endsWith('/TLE-Remote-Loader.js')) source = loaderSource;
      else if (pathname.endsWith('/TLE.js')) source = coreSource;
      else {
        source = [...packageSources.entries()].find(([path]) => pathname.endsWith('/' + path))?.[1] || null;
      }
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
    const startupReady = await waitFor(() => {
      const bootstrap = win.__TLE_REMOTE_BOOTSTRAP_V1__;
      const loader = win.__TLE_REMOTE_LOADER_STABLE_V1__;
      const core = win.__TAVERN_LAYOUT_ENGINE_V02__;
      return bootstrap?.getInfo?.().hasCachedLoader === true &&
        loader?.version === LOADER_VERSION &&
        loader.diagnostics?.activeVersion === coreVersion &&
        core?.version === coreVersion &&
        core.state?.destroyed === false &&
        core.state?.ready === true &&
        core.getStatus?.('navigation')?.status === 'active' &&
        core.getStatus?.('information-station')?.status === 'active' &&
        core.getStatus?.('organizer')?.status === 'active' &&
        core.getStatus?.('session.floor')?.status === 'active' &&
        core.getStatus?.('session.companion')?.status === 'active' &&
        core.getStatus?.('session.mask')?.status === 'active';
    });
    const startupCore = win.__TAVERN_LAYOUT_ENGINE_V02__;
    assert.equal(startupReady, true,
      'Bootstrap should finish Loader, Core and feature-package startup before the timeout. Module status: ' +
      JSON.stringify(startupCore?.getStatus?.() || null));

    const bootstrap = win.__TLE_REMOTE_BOOTSTRAP_V1__;
    const loader = win.__TLE_REMOTE_LOADER_STABLE_V1__;
    const core = win.__TAVERN_LAYOUT_ENGINE_V02__;
    const holder = win.document.getElementById('top-settings-holder');
    assert.equal(bootstrap.getInfo().currentLoaderVersion, LOADER_VERSION);
    assert.equal(bootstrap.getInfo().hasCachedLoader, true);
    assert.equal(loader.bootstrapManaged, true);
    assert.equal(loader.channel, 'stable');
    assert.equal(loader.diagnostics.destroyed, false);
    assert.equal(loader.getInfo().currentVersion, coreVersion);
    assert.equal(loader.diagnostics.cache.lkg, true);
    assert.equal(core.remoteLoaderManaged, true);
    assert.equal(core.hostWindow, win);
    assert.equal(core.hostDocument, win.document);
    assert.equal(core.state.destroyed, false);
    assert.equal(win.document.querySelector('#tle-v3-root-' + coreVersion.split('.').join('-'))?.hidden, false);
    assert.ok(win.document.getElementById('tle-v3-navigation-style'));
    assert.ok(win.document.querySelector('[data-nav-id="organizer"]'));
    assert.ok(win.document.querySelector('.tle-v3-sidebar-info'));
    const organizerDrawer = holder.querySelector(':scope > .drawer[data-nav-id="organizer"]');
    const organizerPanel = organizerDrawer?.querySelector(':scope > #tle-organizer-panel.drawer-content');
    assert.ok(organizerDrawer, 'Organizer must use the native navigation Drawer');
    assert.ok(organizerPanel, 'Organizer content must be mounted inside its native Drawer');
    assert.equal(organizerPanel.classList.contains('openDrawer'), false,
      'Organizer starts closed and does not claim the navigation surface at boot');
    assert.equal(win.document.getElementById('tle-v3-organizer-workspace'), null,
      'the former fullscreen Organizer workspace must not be created');
    const workspaceHeader = holder.querySelector(':scope > .tle-v3-workspace-header');
    assert.ok(workspaceHeader, 'the original workspace header remains a direct child of the native navigation rail');
    const engineHubEntry = holder.querySelector(':scope > #tle-nav-entry[data-nav-id="engine-hub"]');
    assert.ok(engineHubEntry, 'the Engine Hub entry remains a direct child of the native navigation rail');
    assert.equal(holder.querySelector(':scope > .tle-v3-nav-items'), null,
      'navigation uses the original native Drawer sibling structure, not a synthetic wrapper');
    assert.ok(requested.some(url => url.includes('/loader/latest.json')));
    assert.ok(requested.some(url => url.includes('/latest.json') && !url.includes('/loader/latest.json') && !url.includes('/runtime/packages/latest.json')));
    assert.ok(requested.some(url => url.includes('/runtime/packages/latest.json')));
    const navigationPackage = packageRecords.find(item => item.id === 'navigation');
    assert.ok(navigationPackage, 'Navigation package must be present in the generated Runtime feed');
    assert.ok(requested.some(url => url.endsWith('/' + navigationPackage.source_path)),
      'Bootstrap must request the Navigation artifact path declared by the generated Runtime feed');
  } finally {
    try { win.__TLE_REMOTE_BOOTSTRAP_V1__?.destroy?.(); } catch {}
    win.Node.prototype.appendChild = originalAppendChild;
    dom.window.close();
  }
});
