import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createOrganizerContentModule from '../modules/src/organizer-content.js';

const dom = new JSDOM('<!doctype html><html><body><main><div id="search-wrap"><input type="search"></div><div id="list"></div><small id="status"></small></main></body></html>', {
  url: 'https://tle.test',
});
const { window } = dom;
const node = (tag, cls = '', text = '') => {
  const element = window.document.createElement(tag);
  element.className = cls;
  element.textContent = text;
  return element;
};
const button = (label, action) => {
  const element = node('button', 'menu_button', label);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
};
const moduleController = new window.AbortController();
const module = createOrganizerContentModule({ signal: moduleController.signal });
const createHost = () => {
  const panelController = new window.AbortController();
  const search = window.document.querySelector('input[type="search"]').cloneNode();
  const searchWrap = node('div');
  searchWrap.append(search);
  return {
    window,
    signal: panelController.signal,
    search,
    searchWrap,
    list: node('div'),
    status: node('small'),
    node,
    button,
    store: { async get() { return {}; }, async set() {} },
    context: () => ({ accountStorage: { getItem: () => 'test', setItem() {} } }),
    scopeState: () => ({ module: 'character', entries: [], filtered: [], selected: new Set() }),
    render() {},
    lock() {},
    saveResume() {},
    reload() {},
    reloading: () => false,
    resourceRow: () => node('div'),
    download: async () => {},
    panelController,
  };
};

const firstHost = createHost();
const first = module.api.create(firstHost);
assert.equal(module.api.getStatus().activeInstances, 1);
assert.equal(first.disposed, undefined);
firstHost.panelController.abort();
assert.equal(first.disposed, true, 'Closing the owning panel must abort the module-owned controller');
assert.equal(module.api.getStatus().activeInstances, 0);

const secondHost = createHost();
const second = module.api.create(secondHost);
assert.equal(module.api.getStatus().activeInstances, 1);
module.destroy();
assert.equal(second.disposed, true, 'Unloading the module must dispose every active panel instance');
assert.equal(module.api.getStatus().activeInstances, 0);
assert.throws(() => module.api.create(createHost()), /not active/);
moduleController.abort();
dom.window.close();

console.log('TLE Organizer Content module factory, panel abort and module teardown passed.');
