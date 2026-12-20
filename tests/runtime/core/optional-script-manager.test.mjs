import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { approvalsUrl } from '../../../runtime/core/optional-catalog.js';
import { JSDOM } from 'jsdom';
import { createOptionalScriptManager } from '../../../runtime/core/optional-script-manager.js';

const manifestText = readFileSync(new URL('../../../optional-modules/manifest.json', import.meta.url), 'utf8');
const byKey = Object.fromEntries(JSON.parse(manifestText).packages.map(item => [item.key, item]));
const readScript = key => readFileSync(new URL('../../../optional-modules/' + key + '/' + byKey[key].filename, import.meta.url), 'utf8');
const wallpaperText = readScript('theme-wallpaper');
const overrideText = readScript('freesia-override');
const mobileEditText = readScript('freesia-mobile-edit');
const overrideVersion = byKey['freesia-override'].version;

function makeResponse(text, status = 200) {
  return { ok: status >= 200 && status < 300, status, async text() { return text; } };
}

function createHarness(initialTrees = []) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  let trees = structuredClone(initialTrees);
  const fetched = [];
  const notifications = [];
  window.getScriptTrees = ({ type }) => {
    assert.equal(type, 'global');
    return structuredClone(trees);
  };
  window.updateScriptTreesWith = (transform, { type }) => {
    assert.equal(type, 'global');
    trees = transform(structuredClone(trees));
    return structuredClone(trees);
  };
  window.fetch = async url => {
    fetched.push(String(url));
    if (url === approvalsUrl) {
      const repo = { id: 1465265841, full_name: 'jerinmiss620-web/Tavern-Layout-Engine' };
      const sha = 'a'.repeat(40);
      return makeResponse(JSON.stringify({ workflow_runs: [{
        repository: repo, head_repository: repo, event: 'push', head_branch: 'main', head_sha: sha,
        path: '.github/workflows/tle-optional-catalog.yml', status: 'completed', conclusion: 'success',
        head_commit: { id: sha, message: 'optional-v1 ' + createHash('sha256').update(manifestText).digest('hex') },
        run_number: 1,
      }] }));
    }
    if (String(url).endsWith('/manifest.json')) return makeResponse(manifestText);
    if (String(url).endsWith(byKey['theme-wallpaper'].filename)) return makeResponse(wallpaperText);
    if (String(url).endsWith(byKey['freesia-override'].filename)) return makeResponse(overrideText);
    if (String(url).endsWith(byKey['freesia-mobile-edit'].filename)) return makeResponse(mobileEditText);
    return makeResponse('', 404);
  };
  window.confirm = () => true;
  window.toastr = {
    success(message) { notifications.push(['success', message]); },
    error(message) { notifications.push(['error', message]); },
  };
  const manager = createOptionalScriptManager({ hostWindow: window });
  return {
    dom,
    window,
    manager,
    fetched,
    notifications,
    getTrees: () => structuredClone(trees),
    setTrees(value) { trees = structuredClone(value); },
  };
}

test('optional script manager reads both independent package states without installing or mutating the script tree', async () => {
  const harness = createHarness();
  const before = harness.getTrees();
  const status = await harness.manager.refresh();
  assert.equal(status.packages['theme-wallpaper'].mode, 'uninstalled');
  assert.equal(status.packages['freesia-override'].mode, 'uninstalled');
  assert.equal(status.packages['freesia-mobile-edit'].mode, 'uninstalled');
  assert.deepEqual(harness.getTrees(), before);
  assert.equal(harness.fetched.length, 0, 'status refresh reads the local script tree and does not download package source');
  harness.manager.destroy();
  harness.dom.window.close();
});

test('wallpaper and Freesia Override install through the allowlisted manifest and SHA-256 pins, then remain independently managed', async () => {
  const harness = createHarness();
  await harness.manager.refresh();

  await harness.manager.checkCatalog();
  assert.equal(harness.manager.getStatus().catalogError, '');
  const wallpaperInstall = await harness.manager.perform('theme-wallpaper', 'install');
  assert.equal(wallpaperInstall.ok, true, wallpaperInstall.message);
  let trees = harness.getTrees();
  let wallpaper = trees.find(item => item.type === 'script' && item.id === 'd354e7f5-1719-4942-a63d-71f6db16c059');
  assert.ok(wallpaper);
  assert.equal(wallpaper.enabled, true);

  const overrideInstall = await harness.manager.perform('freesia-override', 'install');
  assert.equal(overrideInstall.ok, true, overrideInstall.message);
  trees = harness.getTrees();
  const override = trees.find(item => item.type === 'script' && item.id === '66c0243c-e963-48a3-a960-ed641bbb332e');
  assert.ok(override);
  assert.equal(override.enabled, true);
  assert.equal(override.name, 'Freesia 覆盖侠 v' + overrideVersion);
  assert.equal(override.content, JSON.parse(overrideText).content);

  let wallpaperCleanup = 0;
  let overrideCleanup = 0;
  harness.window['theme-bg-binder'] = { cleanup() { wallpaperCleanup++; } };
  harness.window.__FreesiaOverrideRuntime = { cleanup() { overrideCleanup++; } };

  const wallpaperDisable = await harness.manager.perform('theme-wallpaper', 'disable');
  assert.equal(wallpaperDisable.ok, true, wallpaperDisable.message);
  assert.equal(wallpaperCleanup, 1);
  trees = harness.getTrees();
  wallpaper = trees.find(item => item.type === 'script' && item.id === 'd354e7f5-1719-4942-a63d-71f6db16c059');
  assert.equal(wallpaper.enabled, false);
  assert.equal(trees.find(item => item.type === 'script' && item.id === '66c0243c-e963-48a3-a960-ed641bbb332e').enabled, true,
    'disabling wallpaper does not change Freesia Override');

  const overrideRemove = await harness.manager.perform('freesia-override', 'remove');
  assert.equal(overrideRemove.ok, true, overrideRemove.message);
  assert.equal(overrideCleanup, 1);
  trees = harness.getTrees();
  assert.equal(trees.some(item => item.type === 'script' && item.id === '66c0243c-e963-48a3-a960-ed641bbb332e'), false);
  assert.equal(trees.find(item => item.type === 'script' && item.id === 'd354e7f5-1719-4942-a63d-71f6db16c059').enabled, false,
    'removing Freesia Override leaves wallpaper state unchanged');
  assert.ok(harness.fetched.some(url => url.includes(byKey['theme-wallpaper'].filename)));
  assert.ok(harness.fetched.some(url => url.includes(byKey['freesia-override'].filename)));

  harness.manager.destroy();
  harness.dom.window.close();
});

test('optional script manager fails closed on name/ID collisions and untrusted manifest source URLs', async () => {
  const collision = createHarness([{ type: 'script', id: 'different-id', name: 'Freesia 覆盖侠 v' + overrideVersion, enabled: true }]);
  const collisionStatus = await collision.manager.refresh();
  assert.equal(collisionStatus.packages['freesia-override'].mode, 'collision');
  const collisionInstall = await collision.manager.perform('freesia-override', 'install');
  assert.equal(collisionInstall.ok, false);
  assert.equal(collision.getTrees().length, 1);
  collision.manager.destroy();
  collision.dom.window.close();

  const invalid = createHarness();
  invalid.window.fetch = async url => {
    if (String(url).endsWith('/manifest.json')) {
      const manifest = JSON.parse(manifestText);
      manifest.packages.find(item => item.key === 'theme-wallpaper').sources[0].url = 'https://attacker.invalid/evil.json';
      return makeResponse(JSON.stringify(manifest));
    }
    return makeResponse('', 404);
  };
  const invalidInstall = await invalid.manager.perform('theme-wallpaper', 'install');
  assert.equal(invalidInstall.ok, false);
  assert.match(invalidInstall.message, /可信镜像|不受信任|所有/);
  assert.equal(invalid.getTrees().length, 0);
  invalid.manager.destroy();
  invalid.dom.window.close();

  const changedHash = createHarness();
  changedHash.window.fetch = async url => {
    if (String(url).endsWith('/manifest.json')) {
      const manifest = JSON.parse(manifestText);
      manifest.packages.find(item => item.key === 'theme-wallpaper').sha256 = '0'.repeat(64);
      return makeResponse(JSON.stringify(manifest));
    }
    return makeResponse('', 404);
  };
  const changedHashInstall = await changedHash.manager.perform('theme-wallpaper', 'install');
  assert.equal(changedHashInstall.ok, false);
  assert.match(changedHashInstall.message, /可信镜像|清单不合法|所有/);
  assert.equal(changedHash.fetched.some(url => url.includes(byKey['theme-wallpaper'].filename)), false,
    'a changed manifest hash is rejected before any script payload is downloaded');
  changedHash.manager.destroy();
  changedHash.dom.window.close();

  const changedCommit = createHarness();
  changedCommit.window.fetch = async url => {
    if (String(url).endsWith('/manifest.json')) {
      const manifest = JSON.parse(manifestText);
      manifest.packages.find(item => item.key === 'freesia-override').sources[0].url =
        'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/optional-modules/freesia-override/' + byKey['freesia-override'].filename;
      return makeResponse(JSON.stringify(manifest));
    }
    return makeResponse('', 404);
  };
  const changedCommitInstall = await changedCommit.manager.perform('freesia-override', 'install');
  assert.equal(changedCommitInstall.ok, false);
  assert.match(changedCommitInstall.message, /可信镜像|清单不合法|所有/);
  assert.equal(changedCommit.fetched.some(url => url.includes(byKey['freesia-override'].filename)), false,
    'a different Git commit is rejected before the script payload is downloaded');
  changedCommit.manager.destroy();
  changedCommit.dom.window.close();
});

test('optional script manager handles nested script folders and confirms final status before reporting success', async () => {
  const nested = createHarness([{ type: 'folder', name: 'My scripts', scripts: [
    { type: 'script', id: 'd354e7f5-1719-4942-a63d-71f6db16c059', name: 'renamed wallpaper', enabled: true, content: 'existing' },
  ] }]);
  const status = await nested.manager.refresh();
  assert.equal(status.packages['theme-wallpaper'].mode, 'enabled');
  const disable = await nested.manager.perform('theme-wallpaper', 'disable');
  assert.equal(disable.ok, true, disable.message);
  assert.equal(nested.getTrees()[0].scripts[0].enabled, false);
  const remove = await nested.manager.perform('theme-wallpaper', 'remove');
  assert.equal(remove.ok, true, remove.message);
  assert.equal(nested.getTrees()[0].scripts.length, 0);
  assert.equal(nested.getTrees()[0].name, 'My scripts');
  nested.manager.destroy();
  nested.dom.window.close();
});

test('optional script manager reports unavailable when the TavernHelper script bridge is absent', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
  });
  const manager = createOptionalScriptManager({ hostWindow: dom.window });
  const status = await manager.refresh();
  assert.equal(status.packages['theme-wallpaper'].mode, 'unavailable');
  assert.equal(status.packages['freesia-override'].mode, 'unavailable');
  assert.equal(status.packages['freesia-mobile-edit'].mode, 'unavailable');
  const install = await manager.perform('theme-wallpaper', 'install');
  assert.equal(install.ok, false);
  manager.destroy();
  dom.window.close();
});

test('old managed Override remains identified and a separately imported older script cannot be duplicated', async () => {
  const old = createHarness([{ type: 'script', id: '66c0243c-e963-48a3-a960-ed641bbb332e', name: 'Freesia 覆盖侠 v1.88.7', enabled: true }]);
  const status = await old.manager.checkCatalog();
  assert.equal(status.packages['freesia-override'].version, overrideVersion);
  assert.equal(status.packages['freesia-override'].mode, 'enabled');
  assert.match(status.packages['freesia-override'].message, /已安装 v1\.88\.7/);
  assert.ok(status.packages['freesia-override'].message.includes('v' + overrideVersion));
  assert.equal((await old.manager.perform('freesia-override', 'install')).ok, false);
  assert.equal(old.getTrees().length, 1);
  old.manager.destroy(); old.dom.window.close();
  const manual = createHarness([{ type: 'script', id: 'manual-import-id', name: 'Freesia 覆盖侠 v1.88.24', enabled: true }]);
  assert.equal((await manual.manager.refresh()).packages['freesia-override'].mode, 'collision');
  assert.equal((await manual.manager.perform('freesia-override', 'install')).ok, false);
  assert.equal(manual.fetched.length, 0);
  manual.manager.destroy(); manual.dom.window.close();
});

test('Freesia Mobile Edit installs via SHA-256 pin, cleans up on disable/remove, and guards against version collisions', async () => {
  const harness = createHarness();
  await harness.manager.refresh();
  await harness.manager.checkCatalog();
  const install = await harness.manager.perform('freesia-mobile-edit', 'install');
  assert.equal(install.ok, true, install.message);
  let trees = harness.getTrees();
  const installed = trees.find(item => item.type === 'script' && item.id === 'b6d9f4c2-8a3e-4b71-9e14-2c5f7a81d309');
  assert.ok(installed);
  assert.equal(installed.enabled, true);
  assert.equal(installed.name, 'Freesia Mobile Edit · 移动端消息编辑优化 v' + byKey['freesia-mobile-edit'].version);
  assert.equal(installed.content, JSON.parse(mobileEditText).content);

  let cleanupCalls = 0;
  harness.window.__freesiaMobileEditV1 = { cleanup() { cleanupCalls++; } };
  const disable = await harness.manager.perform('freesia-mobile-edit', 'disable');
  assert.equal(disable.ok, true, disable.message);
  assert.equal(cleanupCalls, 1);
  assert.equal(harness.getTrees()[0].enabled, false);

  const remove = await harness.manager.perform('freesia-mobile-edit', 'remove');
  assert.equal(remove.ok, true, remove.message);
  assert.equal(cleanupCalls, 2);
  assert.equal(harness.getTrees().length, 0);
  assert.ok(harness.fetched.some(url => url.includes(byKey['freesia-mobile-edit'].filename)));
  harness.manager.destroy();
  harness.dom.window.close();

  const olderCollision = createHarness([{ type: 'script', id: 'other-id', name: 'Freesia Mobile Edit · 移动端编辑优化 v1.3.3', enabled: true }]);
  assert.equal((await olderCollision.manager.refresh()).packages['freesia-mobile-edit'].mode, 'collision');
  assert.equal((await olderCollision.manager.perform('freesia-mobile-edit', 'install')).ok, false);
  olderCollision.manager.destroy();
  olderCollision.dom.window.close();
});

test('Override only reports a theme change when it clears a temporary preview', async t => {
  const dom = new JSDOM('<select id="themes"></select><div id="extensionsMenu"></div><div id="chat"></div>', {
    url: 'https://local.test/', runScripts: 'outside-only', pretendToBeVisual: true,
  });
  const { window } = dom;
  t.after(() => {
    window.__FreesiaOverrideRuntime?.cleanup();
    window.close();
  });
  const messages = [];
  const errors = [];
  window.addEventListener('error', event => errors.push(event.error));
  window.toastr = { info: message => messages.push(message) };
  if (window.document.readyState === 'loading') {
    await new Promise(resolve => window.document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }
  window.eval(JSON.parse(overrideText).content);
  const switchTheme = () => window.document.getElementById('themes').dispatchEvent(new window.Event('change'));
  switchTheme();
  switchTheme();
  assert.deepEqual(messages, []);
  const preview = window.document.createElement('style');
  preview.id = 'mes-padding-calc-01-custom-css-preview-style';
  preview.textContent = 'body { color: red }';
  window.document.head.append(preview);
  switchTheme();
  assert.equal(preview.isConnected, false);
  assert.equal(messages.length, 1);
  assert.match(messages[0], /临时预览/);
  switchTheme();
  assert.equal(messages.length, 1);
  assert.deepEqual(errors, []);
});
