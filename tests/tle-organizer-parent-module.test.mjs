import assert from 'node:assert/strict';
import createOrganizerModule from '../modules/src/organizer.js';

const moduleController = new AbortController();
const panelController = new AbortController();
const calls = [];
let childDisposed = 0;

const contentApi = Object.freeze({ version: '1.0.0', create() { return {}; } });
const resourcesApi = Object.freeze({
  version: '1.3.0',
  createResourceWorkspace(options) {
    calls.push(options);
    return { dispose() { childDisposed++; } };
  },
});
const dependencies = {
  'organizer.resources': resourcesApi,
  'organizer.content': contentApi,
};

const instance = createOrganizerModule({
  signal: moduleController.signal,
  modules: {
    getAPI(id) {
      assert.ok(Object.hasOwn(dependencies, id), 'parent must request only declared child modules');
      return dependencies[id];
    },
    getStatus(id) {
      assert.ok(Object.hasOwn(dependencies, id));
      return { status: 'active' };
    },
  },
});

assert.equal(instance.api.version, '1.0.0');
const current = { abort: panelController };
const services = { isCurrentPanel: () => true, resourceModules: [] };
const workspace = instance.api.createWorkspace({
  current,
  panel: {},
  body: {},
  services,
});
assert.equal(calls.length, 1);
assert.equal(calls[0].services.contentAPI, contentApi,
  'parent must inject the independent Content API into Resources');
assert.equal(calls[0].services.isCurrentPanel, services.isCurrentPanel,
  'parent must preserve Core host services');
assert.equal(instance.api.getStatus().activeInstances, 1);
assert.deepEqual(instance.api.getStatus().dependencies, {
  resources: 'active',
  content: 'active',
});

panelController.abort();
assert.equal(childDisposed, 1, 'closing the panel must dispose the child workspace');
assert.equal(instance.api.getStatus().activeInstances, 0);

const secondPanel = new AbortController();
const second = instance.api.createWorkspace({
  current: { abort: secondPanel },
  panel: {},
  body: {},
  services,
});
assert.equal(instance.api.getStatus().activeInstances, 1);
instance.destroy();
assert.equal(childDisposed, 2, 'stopping the parent must dispose every active child workspace');
assert.equal(instance.api.getStatus().activeInstances, 0);
assert.throws(() => instance.api.createWorkspace({
  current: { abort: new AbortController() },
  panel: {},
  body: {},
  services,
}), /not active/);
moduleController.abort();
secondPanel.abort();

console.log('TLE Organizer parent module: dependency resolution, Content API injection and child workspace lifecycle passed.');
