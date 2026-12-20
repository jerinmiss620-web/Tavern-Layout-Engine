import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { Script } from 'node:vm';
import test from 'node:test';
import { IDBFactory } from 'fake-indexeddb';
import { JSDOM } from 'jsdom';
import { buildRuntimeArtifacts, createTestPackageManifest } from '../../../scripts/build-runtime-feed.mjs';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { resolveHostAdapter } from '../../../runtime/core/host-adapter.js';
import { createPackageUpdater } from '../../../runtime/core/package-updater.js';

const station = 'information-station', preset = 'preset.companion', session = 'session.companion';
const ids = [station, preset, session];
const catalog = JSON.parse(readFileSync(new URL('../../../runtime/packages.json', import.meta.url)));
const subset = { ...catalog, packages: catalog.packages.filter(item => ids.includes(item.id)) };
const artifacts = await buildRuntimeArtifacts({ runtimeManifest: subset, write: false });
const manifest = createTestPackageManifest(subset, artifacts, 'a'.repeat(40), catalog.version);

async function until(predicate, message) {
  for (let step = 0; step < 100; step++) {
    if (predicate()) return;
    await delay(20);
  }
  assert.fail(message());
}

async function setup(t, kind, indexedDB, offline = false) {
  const dom = new JSDOM(`<!doctype html><body><div id="top-settings-holder">
    <section id="openai_api-presets"><div class="standoutHeader"><div class="flex-container gap3px"></div></div>
    <select id="settings_preset_openai"><option value="0">A</option></select></section></div>
    <select id="reasoning_select"><option>Format</option></select><div id="chat"></div></body>`,
    { url: 'https://st.test/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const win = dom.window, doc = win.document;
  let core;
  t.after(async () => { await core?.destroy(); win.close(); });
  Object.defineProperty(win, 'indexedDB', { value: indexedDB });
  Object.defineProperty(win, 'crypto', { value: webcrypto });
  win.TextEncoder = TextEncoder;
  win.fetch = async () => { throw Error('unexpected network request'); };
  if (kind === 'tt') win.__TAURITAVERN__ = { abiVersion: 2, ready: Promise.resolve() };
  const handlers = new Map();
  const context = {
    getRequestHeaders: () => ({}), groupId: null, characterId: 0, chatId: 'chat',
    characters: [{ avatar: 'a.png', name: 'A' }], chat: [],
    chatCompletionSettings: { preset_settings_openai: 'A' },
    getPresetManager: id => id === 'openai' ? { getSelectedPresetName: () => 'A' } : null,
    eventTypes: Object.fromEntries(['CHAT_CHANGED', 'CHAT_LOADED', 'GENERATION_ENDED',
      'GENERATION_STOPPED', 'SETTINGS_UPDATED', 'PRESET_RENAMED'].map(id => [id, id])),
    eventSource: {
      on(id, fn) { if (!handlers.has(id)) handlers.set(id, new Set()); handlers.get(id).add(fn); },
      removeListener(id, fn) { handlers.get(id)?.delete(fn); },
    },
    POPUP_TYPE: { TEXT: 1 }, POPUP_RESULT: { CANCELLED: 0 },
    Popup: class {
      constructor(content) { this.content = content; }
      show() { doc.body.append(this.content); return new Promise(resolve => { this.finish = resolve; }); }
      completeCancelled() { this.finish(0); }
    },
  };
  win.SillyTavern = { getContext: () => context };
  const order = Array.from({ length: 24 }, (_, i) => ({ identifier: 'entry' + i, enabled: i < 15 }));
  let renders = 0, saves = 0;
  const manager = {
    configuration: { promptOrder: { strategy: 'global', dummyId: 1 } },
    serviceSettings: { prompts: order.map(({ identifier }) => ({ identifier })),
      prompt_order: [{ character_id: '1', order }] },
    render() { renders++; }, saveServiceSettings() { saves++; },
  };
  const hostAdapter = { ...await resolveHostAdapter(win, doc), async importHostModule(path) {
    if (path === '/scripts/openai.js') return { promptManager: manager };
    throw Error('Unexpected native import ' + path);
  } };
  assert.equal(hostAdapter.id, kind);
  const key = 'tle.presetPromptEntrySchemes.v1';
  const data = JSON.stringify({ schemaVersion: 1, schemes: [{
    id: 'one', name: 'Plan 18', presetName: 'A', presetIdentity: JSON.stringify(['settings_preset_openai', 'A']),
    states: Object.fromEntries(order.map((entry, i) => [entry.identifier, i < 18])),
  }], bindings: {} });
  win.localStorage.setItem(key, data);
  core = createTLECoreRuntime({ hostWindow: win, hostDocument: doc, hostAdapter, version: catalog.version });
  const sources = new Map(artifacts.map(item => [item.path, item.source]));
  let requests = 0;
  core.setPackageUpdater(createPackageUpdater({
    hostWindow: win, hostDocument: doc, channel: 'test',
    async fetcher(url) {
      requests++;
      if (offline) throw Error('offline');
      const match = [...sources].find(([path]) => url.includes('/' + path));
      return { ok: !!match, status: match ? 200 : 404, text: async () => match?.[1] };
    },
    executeSource(record, source) {
      // Only replace browser script injection. The updater verifies the bytes
      // and the actual IIFE exports are registered by the real Core.
      new Script(source, { filename: record.source_path }).runInContext(dom.getInternalVMContext());
      return record.global_name.split('.').reduce((obj, key) => obj[key], win);
    },
  }));
  const report = offline ? await core.restorePackages() : await core.updatePackages(manifest);
  assert.deepEqual(report.failed, []);
  assert.equal(requests, offline ? 0 : ids.length);
  const panel = core.enginePanel.element;
  core.enginePanel.refresh();
  const mode = panel.querySelector('[data-tle-engine-navigation-mode]');
  mode.value = 'info';
  mode.dispatchEvent(new win.Event('change', { bubbles: true }));
  const row = () => doc.querySelector('[data-info-id="preset-scheme"]');
  const entry = () => doc.querySelector('[data-tle-preset-scheme-entry]');
  const evidence = () => core.diagnostics.collectReport().core.packageEvidence;
  for (const pin of manifest.packages) {
    const installed = evidence().packages.find(item => item.id === pin.id);
    assert.equal(installed.status, 'active');
    assert.equal(installed.verifiedSha256, pin.sha256);
    if (offline) assert.equal(installed.route, 'cache');
  }
  assert.equal(panel.querySelector('[data-tle-setting="preset-reasoning-enabled"]').checked, true);
  assert.equal(core.getModuleAPI(station).providerControls.version, 1);
  assert.ok(core.getModuleAPI(session));
  assert.match(row().textContent, /尚未应用/);
  return { win, doc, core, sources, panel, row, entry, evidence, order,
    activeEvents: () => [...handlers].filter(([, listeners]) => listeners.size)
      .map(([name, listeners]) => [name, listeners.size]).sort(),
    checkWrites() {
      assert.equal(saves, 0);
      assert.equal(renders, 1);
      assert.equal(win.localStorage.getItem(key), data, 'applying must not change the default or scheme');
    } };
}

for (const kind of ['st', 'tt']) test(kind + ' adapter: three isolated packages share one manager across updates and offline restart', async t => {
  const db = new IDBFactory();
  const { win, doc, core, sources, panel, row, entry, evidence, order, activeEvents, checkWrites } = await setup(t, kind, db);
  const dialog = '[data-tle-preset-scheme-manager]';
  const apply = '[data-tle-prompt-entry-apply]';
  const initialEvents = activeEvents();
  assert.ok(initialEvents.length > 0);
  const button = entry();
  assert.equal(button.tlePresetSchemes, undefined);
  // If only the station falls back, the pre-service consumer must be able
  // to read the legacy interface on the same, still-mounted preset button.
  await core.setPackageEnabled(station, false);
  assert.equal(row(), null);
  assert.equal(button.tlePresetSchemes.label('A'), '尚未应用');
  await core.setPackageEnabled(station, true);
  assert.equal(entry(), button);
  assert.equal(button.tlePresetSchemes, undefined);
  button.remove();
  row().querySelector('.tle-info-value-action').click();
  await until(() => doc.querySelector(apply), () => doc.querySelector(dialog)?.textContent || 'manager not mounted');
  doc.querySelector(apply).click();
  await until(() => row().textContent.includes('Plan 18'), () => doc.querySelector(dialog)?.textContent || 'scheme not applied');
  assert.equal(order.filter(item => item.enabled).length, 18);
  order[0].enabled = false;
  core.getModuleAPI(station).refresh();
  assert.match(row().textContent, /Plan 18/);
  assert.equal(order[0].enabled, false);
  await core.setPackageEnabled(preset, false);
  assert.equal(doc.querySelector(dialog), null);
  await core.setPackageEnabled(preset, true);
  panel.querySelector('[data-tle-open-preset-scheme-manager]').click();
  assert.equal(doc.querySelectorAll(dialog).length, 1);
  doc.querySelector('[data-tle-preset-scheme-close]').click();
  await until(() => !doc.querySelector(dialog), () => 'manager did not close');

  // A valid download whose init fails must restart the old package exactly once.
  const actions = entry().parentElement;
  const insert = actions.insertBefore.bind(actions);
  let mounts = 0;
  actions.insertBefore = (child, anchor) => {
    if (child.hasAttribute('data-tle-preset-scheme-entry')) mounts++;
    return insert(child, anchor);
  };
  const pin = manifest.packages.find(item => item.id === preset);
  const version = '99.0.0';
  const path = 'runtime/packages/' + preset + '/v' + version + '/' + preset + '.js';
  const source = pin.global_name + ' = { definition: { ...' + pin.global_name +
    '.definition, version: "99.0.0", init() { throw Error("fixture failure"); } } };';
  sources.set(path, source);
  const broken = { ...pin, version, source_path: path, source_url: pin.source_url.replace(pin.source_path, path),
    size_bytes: Buffer.byteLength(source), sha256: createHash('sha256').update(source).digest('hex') };
  const update = await core.updatePackages({ ...manifest,
    packages: manifest.packages.map(item => item.id === preset ? broken : item) });
  assert.equal(update.failed.length, 1);
  assert.equal(update.failed[0].id, preset);
  assert.equal(mounts, 1);
  assert.equal(core.getStatus(preset).version, pin.version);
  assert.equal(evidence().attempts.find(item => item.id === preset).stage, 'activation');
  assert.equal(evidence().packages.find(item => item.id === preset).verifiedSha256, pin.sha256);
  assert.equal(await core.pauseCore(), true);
  assert.equal(entry(), null);
  assert.equal(row(), null);
  assert.equal(await core.resumeCore(), true);
  // The station starts before the provider and coalesces its registration
  // notification into the next paint. No manual refresh or polling.
  await new Promise(resolve => win.requestAnimationFrame(resolve));
  assert.deepEqual(activeEvents(), initialEvents);
  assert.equal(doc.querySelectorAll('[data-tle-preset-scheme-entry]').length, 1);
  assert.equal(doc.querySelectorAll('[data-tle-owner="information-station"]').length, 1);
  assert.equal(doc.querySelectorAll('#tle-session-companion-style').length, 1);
  assert.match(row().textContent, /Plan 18/);
  checkWrites();
  await core.destroy();
  assert.deepEqual(activeEvents(), []);
  assert.equal(entry(), null);
  assert.equal(row(), null);
  assert.equal(doc.querySelector('#tle-session-companion-style'), null);
  const restored = await setup(t, kind, db, true);
  assert.equal(restored.core.getStatus(preset).version, pin.version);
});
