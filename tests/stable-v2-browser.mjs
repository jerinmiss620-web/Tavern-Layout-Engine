// Run after npm run build:stable-v2. All requests are intercepted, including
// Bootstrap scripts. Native Chromium handles SRI, Blob scripts and IndexedDB.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read = path => readFileSync(path, 'utf8');
const base = process.argv.includes('--free') ? 'work/free-v2/'
  : process.argv.includes('--committed') ? 'loader/candidates/v2.0.0/' : 'work/candidate-v2/';
const pinned = base !== 'work/candidate-v2/';
const src = read(base + 'TLE-Remote-Loader.js');
const raw = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
const { loader: info } = JSON.parse(read(base + 'checksums.json'));
assert.equal(info.sha256, createHash('sha256').update(src).digest('hex'));
const path = 'loader/runtime/v' + info.version + '/TLE-Remote-Loader.js';
const sha = 'b'.repeat(40);
const manifest = {
  schema_version: 1, project: 'Tavern Layout Engine', channel: 'stable-loader',
  latest_version: info.version, minimum_bootstrap_version: '1.0.6',
  release: { version: info.version, source_path: path, source_commit: sha, source_url: raw + sha + '/' + path,
    size_bytes: Buffer.byteLength(src), sha256: createHash('sha256').update(src).digest('hex') },
};
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, headless: true });
try {
  for (const tt of [false, true]) {
    const page = await browser.newPage({ viewport: tt ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    let offline = false;
    await page.route('**/*', async route => {
      const url = route.request().url().split('?')[0];
      // Deliberately omit charset to catch non-UTF8 Chinese definition failures.
      if (url === 'http://tavern.test/') return route.fulfill({ contentType: 'text/html', body:
        '<!doctype html><html><head></head><body><div id="top-bar"></div><div id="top-settings-holder">' +
        '<div class="drawer"><button class="drawer-toggle"></button><div class="drawer-content" id="user-settings-block"></div></div></div>' +
        '<select id="themes"><option value="Default">Default</option></select><div id="sheld"><div id="chat"></div>' +
        '<form id="send_form"><textarea id="send_textarea"></textarea></form></div><iframe></iframe></body></html>' });
      if (offline || url.startsWith(raw)) return route.abort();
      if (pinned && url.includes('/distribution/stable/')) {
        if (url.endsWith('/latest.json') || !url.startsWith('https://fastly.jsdelivr.net/') ||
            !/@[0-9a-f]{40}\//.test(url)) return route.abort();
      }
      const body = url.endsWith('/loader/latest.json') ? JSON.stringify(manifest)
        : url.endsWith(path) ? src
        : url.includes('/distribution/stable/') ? read((base.startsWith('loader/') ? '' : base) + 'distribution/stable/' + url.split('/').pop()) : null;
      if (!body) return route.abort();
      return route.fulfill({ body, headers: { 'access-control-allow-origin': '*' },
        contentType: url.endsWith('.js') ? 'application/javascript' : 'application/json' });
    });
    for (offline of [false, true]) {
      await page.goto('http://tavern.test/');
      await page.evaluate(mobile => {
        const context = { getRequestHeaders: () => ({}), powerUserSettings: { theme: 'Default' },
          eventSource: { on() {}, off() {}, emit() {} }, eventTypes: new Proxy({}, { get: (_, key) => String(key) }) };
        window.SillyTavern = { getContext: () => context };
        if (mobile) {
          window.__TAURITAVERN__ = { ready: Promise.resolve(), abiVersion: 2 };
          window.__TAURITAVERN_HOST__ = { kind: 'mobile' };
        }
      }, tt);
      await page.frames()[1].addScriptTag({ content: read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js') });
      await page.waitForFunction(() => window.__TLE_REMOTE_LOADER_STABLE_V1__?.getInfo().hasLastKnownGood &&
        !window.__TLE_REMOTE_LOADER_STABLE_V1__.getInfo().busy && window.__TAVERN_LAYOUT_ENGINE_V02__?.state.ready,
        null, { timeout: 20000 });
      const status = await page.evaluate(() => [
        !!crypto.subtle, window.__TAVERN_LAYOUT_ENGINE_V02__.getStatus().filter(m => m.status === 'active').length,
        document.querySelectorAll('#tle-control-panel').length, document.querySelectorAll('[data-tle-offline-import]').length,
      ]);
      assert.deepEqual(status, [false, 11, 1, 1]);
      assert.deepEqual(errors, []);
      console.log('PASS Chromium HTTP', tt ? 'TT ABI 2 fixture' : 'ST fixture', offline ? 'offline' : 'Raw blocked');
    }
    await page.close();
  }
} finally { await browser.close(); }
