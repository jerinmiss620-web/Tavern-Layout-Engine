// Run after npm run build:stable-v2. All requests are intercepted, including
// Bootstrap scripts. Native Chromium handles SRI, Blob scripts and IndexedDB.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read = path => readFileSync(path, 'utf8');
const published = process.argv.includes('--published') && JSON.parse(read('loader/latest.json'));
const base = published ? '' : process.argv.includes('--free') ? 'work/free-v2/'
  : process.argv.includes('--committed') ? 'loader/candidates/v2.0.0/' : 'work/candidate-v2/';
const pinned = base !== 'work/candidate-v2/';
const src = read(published ? published.release.source_path : base + 'TLE-Remote-Loader.js');
const raw = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
const info = published ? published.release : JSON.parse(read(base + 'checksums.json')).loader;
assert.equal(info.sha256, createHash('sha256').update(src).digest('hex'));
const path = 'loader/runtime/v' + info.version + '/TLE-Remote-Loader.js';
const sha = 'b'.repeat(40);
const manifest = published || {
  schema_version: 1, project: 'Tavern Layout Engine', channel: 'stable-loader',
  latest_version: info.version, minimum_bootstrap_version: '1.0.6',
  release: { version: info.version, source_path: path, source_commit: sha, source_url: raw + sha + '/' + path,
    size_bytes: Buffer.byteLength(src), sha256: createHash('sha256').update(src).digest('hex') },
};
if (published) {
  assert.match(info.version, /^2\./);
  assert.equal(info.source_path, path);
  assert.equal(published.latest_version, info.version);
  assert.equal(info.source_url, raw + info.source_commit + '/' + path);
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, headless: true });
try {
  // A real compositor regression: a colored page gradient exists below a
  // different, visible wallpaper, as in iOS_Day. Measure blank edge pixels,
  // not merely class names or computed declarations. The overlay must not
  // change the wallpaper at either edge, and the chat itself must stay unmasked.
  {
    const page = await browser.newPage({viewport: {width: 640, height: 480}, deviceScaleFactor: 1});
    try {
      await page.setContent(`<!doctype html><html><head><style>
        html { background: linear-gradient(#97a8d9, #afabca); }
        body { margin: 0; background: transparent; }
        #bg1 { position: fixed; inset: 0; z-index: -1; background: repeating-linear-gradient(90deg, #f7f2e8 0px 20px, #c8cbd2 20px 40px); }
        #sheld { position: absolute; inset: 0; }
        #chat { position: absolute; left: 100px; top: 35px; width: 440px; height: 410px; overflow: auto; --SmartThemeBlurStrength: 5px; }
        .mes_text { width: 360px; margin-left: 25px; height: 130px; background: rgba(255,255,255,.5); backdrop-filter: blur(5px); }
      </style></head><body><div id="bg1"></div><div id="sheld"><main id="chat"><div class="mes"><div class="mes_text"></div></div><div class="mes"><div class="mes_text"></div></div><div class="mes"><div class="mes_text"></div></div></main></div></body></html>`);
      await page.addScriptTag({content: read('development/chat-fade/chat-fade.js') + '\nwindow.__verifyFade = createTLEChatFadeEngine(window, document, {enabled: false, bottomPaddingEnabled: false});'});
      const sample = async () => {
        const png = await page.screenshot({animations: 'disabled'});
        return page.evaluate(async ({base64, points}) => {
          const image = new Image();
          image.src = 'data:image/png;base64,' + base64;
          await image.decode();
          const canvas = document.createElement('canvas');canvas.width = image.width;canvas.height = image.height;
          const ctx = canvas.getContext('2d');ctx.drawImage(image, 0, 0);
          return points.map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data));
        }, {base64: png.toString('base64'), points: [[108, 42], [108, 437], [300, 240]]});
      };
      const before = await sample();
      await page.evaluate(() => { window.__verifyFade.start(); window.__verifyFade.setEnabled(true); });
      const overlay = await page.evaluate(() => {
        const node = document.querySelector('.tle-chat-fade-edge-overlay');
        return {image: node && getComputedStyle(node).backgroundImage, native: getComputedStyle(document.getElementById('bg1')).backgroundImage,
          mask: getComputedStyle(document.getElementById('chat')).maskImage, blur: getComputedStyle(document.querySelector('.mes_text')).backdropFilter};
      });
      assert.ok(overlay.image && overlay.image === overlay.native, 'edge replica must use actual native wallpaper');
      assert.equal(overlay.mask, 'none', 'the real chat must not become a Backdrop Root');
      assert.match(overlay.blur, /blur\(5px\)/);
      const after = await sample();
      for (let i = 0; i < before.length; i++) for (let c = 0; c < 3; c++) {
        assert.ok(Math.abs(before[i][c] - after[i][c]) <= 2, 'blank wallpaper / center glass pixel changed: ' + JSON.stringify({before, after, i}));
      }
      await page.evaluate(() => { document.getElementById('bg1').style.opacity = '.5'; });
      await page.waitForFunction(() => !document.querySelector('.tle-chat-fade-edge-overlay'));
      assert.equal(await page.locator('#chat').evaluate(el => getComputedStyle(el).maskImage), 'none');
      await page.evaluate(() => window.__verifyFade.destroy());
      console.log('Chat Fade browser pixels: wallpaper edges and center glass unchanged; ambiguous composite safely restored');
    } finally { await page.close(); }
  }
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
      if (published && url.endsWith(path)) assert.ok(url.includes('@' + info.source_commit + '/'));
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
        window.__TLE_REMOTE_LOADER_STABLE_V1__.version, !!crypto.subtle, window.__TAVERN_LAYOUT_ENGINE_V02__.getStatus().filter(m => m.status === 'active').length,
        document.querySelectorAll('#tle-control-panel').length, document.querySelectorAll('[data-tle-offline-import]').length,
      ]);
      const legacy = process.argv.includes('--committed');
      assert.deepEqual(status, [info.version, false, legacy ? 11 : 12, 1, 1]);
      if (!legacy) {
        const disabled = await page.evaluate(() => window.__TAVERN_LAYOUT_ENGINE_V02__.getStatus()
          .filter(m => m.status === 'inactive' && !m.enabled).map(m => m.id).sort());
        assert.deepEqual(disabled, ['preset.grouping', 'regex.grouping', 'world-info.layout']);
      }
      assert.deepEqual(errors, []);
      console.log('PASS Chromium HTTP', tt ? 'TT ABI 2 fixture' : 'ST fixture', offline ? 'offline' : 'Raw blocked');
    }
    await page.close();
  }
} finally { await browser.close(); }
