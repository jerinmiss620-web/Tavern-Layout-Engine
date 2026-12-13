import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectCoreHealth, sameHostDocument, resolveHostContext } from '../loader/stable-v2/identity.js';
import { recordCoreStartupRegistration, recordCoreStartupError } from '../runtime/core/startup.js';

function documentWrapper(id) {
  const root = {
    id,
    isSameNode(other) { return other?.id === id; },
    compareDocumentPosition(other) { return other?.id === id ? 0 : 1; },
  };
  return { documentElement: root };
}

test('sameHostDocument accepts distinct WebKit-style wrappers for the same DOM document', () => {
  const loaderDocument = documentWrapper('host-document');
  const pageDocument = documentWrapper('host-document');
  assert.notEqual(loaderDocument, pageDocument);
  assert.notEqual(loaderDocument.documentElement, pageDocument.documentElement);
  assert.equal(sameHostDocument(loaderDocument, pageDocument), true);
});

test('sameHostDocument rejects a different document', () => {
  assert.equal(sameHostDocument(documentWrapper('one'), documentWrapper('two')), false);
  assert.equal(sameHostDocument(null, documentWrapper('one')), false);
});

test('inspectCoreHealth accepts the same TT host through distinct DOM wrappers', () => {
  const loaderDocument = documentWrapper('tt-host-document');
  const pageDocument = documentWrapper('tt-host-document');
  const api = {
    version: '0.3.473',
    ready: Promise.resolve(true),
    destroy() {},
    state: { destroyed: false, ready: true },
    hostWindow: { document: pageDocument },
    hostDocument: pageDocument,
  };
  const report = inspectCoreHealth(api, '0.3.473', { document: loaderDocument }, loaderDocument);
  assert.equal(report.healthy, true);
  assert.deepEqual(report.failed, []);
});

test('inspectCoreHealth identifies host-document mismatches without masking other checks', () => {
  const loaderDocument = documentWrapper('tt-host-document');
  const foreignDocument = documentWrapper('other-document');
  const api = {
    version: '0.3.473',
    ready: Promise.resolve(true),
    destroy() {},
    state: { destroyed: false, ready: true },
    hostWindow: { document: foreignDocument },
    hostDocument: foreignDocument,
  };
  const report = inspectCoreHealth(api, '0.3.473', { document: loaderDocument }, loaderDocument);
  assert.equal(report.healthy, false);
  assert.deepEqual(report.failed, ['hostWindow', 'hostDocument']);
});


test('resolveHostContext chooses document.defaultView over a distinct parent Window wrapper', () => {
  const root = { isSameNode(other) { return other === root; } };
  const canonicalDocument = { documentElement: root, body: {}, defaultView: null };
  const canonicalWindow = { document: canonicalDocument };
  canonicalDocument.defaultView = canonicalWindow;
  const parentDocumentWrapper = { documentElement: root, body: {}, defaultView: canonicalWindow };
  const parentWindowWrapper = { document: parentDocumentWrapper };
  const context = resolveHostContext({ parent: parentWindowWrapper });
  assert.equal(context.hostWindow, canonicalWindow);
  assert.equal(context.hostDocument, canonicalDocument);
  assert.equal(context.source, 'document.defaultView');
});

test('resolveHostContext safely falls back when defaultView is unavailable or foreign', () => {
  const parentDocument = { documentElement: {}, body: {}, defaultView: { document: { documentElement: {} } } };
  const parentWindow = { document: parentDocument };
  const context = resolveHostContext({ parent: parentWindow });
  assert.equal(context.hostWindow, parentWindow);
  assert.equal(context.hostDocument, parentDocument);
  assert.equal(context.source, 'parent-fallback');
});


test('Core startup diagnostics distinguish instance registration from a fast startup rollback', () => {
  const diagnostics = {};
  const hostWindow = {
    document: { defaultView: null },
    __TLE_REMOTE_LOADER_DIAGNOSTICS__: diagnostics,
  };
  hostWindow.document.defaultView = hostWindow;
  const pendingApi = { version: '0.3.473' };
  hostWindow.__TAVERN_LAYOUT_ENGINE_V02__ = pendingApi;
  assert.equal(recordCoreStartupRegistration(hostWindow, { pendingApi }), true);
  assert.deepEqual(diagnostics.coreRegistration, {
    observed: true,
    registeredVersion: '0.3.473',
    defaultViewMatches: true,
  });
  hostWindow.__TAVERN_LAYOUT_ENGINE_V02__ = { version: '0.3.369' };
  assert.equal(recordCoreStartupError(hostWindow, new Error('[TLE Host Adapter] SillyTavern.getContext 不可用。')), true);
  assert.equal(diagnostics.coreStartupError.message, '[TLE Host Adapter] SillyTavern.getContext 不可用。');
  assert.equal(diagnostics.coreStartupError.name, 'Error');
});

test('Core startup diagnostics safely no-op without a Loader diagnostics object', () => {
  assert.equal(recordCoreStartupRegistration({}, { pendingApi: {} }), false);
  assert.equal(recordCoreStartupError({}, new Error('expected')), false);
});
