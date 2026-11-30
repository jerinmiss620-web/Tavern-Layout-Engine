import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createGalleryHomeModule from '../modules/src/gallery-home.js';

const dom = new JSDOM('<!doctype html><html><head></head><body><main id="chat"></main></body></html>', {
  url: 'https://tle-gallery.test',
});
const { window } = dom;
const moduleController = new window.AbortController();
const module = createGalleryHomeModule({
  signal: moduleController.signal,
  host: { window, document: window.document },
});
assert.equal(module.api.version, '1.1.20', 'The lifecycle wrapper reports Gallery Home 1.1.20.');
assert.equal(module.api.getStatus().activeInstances, 0);

const panelController = new window.AbortController();
const first = module.api.create({
  window,
  document: window.document,
  signal: panelController.signal,
});
assert.equal(first.version, '1.1.20', 'The Gallery factory exposes its actual implementation version.');
assert.equal(typeof first.start, 'function');
assert.equal(typeof first.stop, 'function');
assert.equal(typeof first.setEnabled, 'function');
first.start();
assert.ok(window.document.getElementById('freesia-gallery-home-style'));
assert.equal(module.api.getStatus().activeInstances, 1);

panelController.abort();
assert.equal(module.api.getStatus().activeInstances, 0);
assert.equal(window.document.getElementById('freesia-gallery-home-style'), null);

const secondHost = new window.AbortController();
const second = module.api.create({ window, document: window.document, signal: secondHost.signal });
second.start();
assert.equal(module.api.getStatus().activeInstances, 1);
module.destroy();
assert.equal(module.api.getStatus().activeInstances, 0);
assert.equal(window.document.getElementById('freesia-gallery-home-style'), null);
assert.throws(() => module.api.create({ window, document: window.document }), /not active/);
moduleController.abort();
dom.window.close();

console.log('TLE Gallery Home module factory, host abort and module teardown passed.');
