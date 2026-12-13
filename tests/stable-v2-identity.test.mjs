import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectCoreHealth, sameHostDocument, sameInstance } from '../loader/stable-v2/identity.js';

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

test('sameInstance recognizes a legacy 0.3.369 instance through host DOM identity', () => {
  const first = documentWrapper('host-document');
  const second = documentWrapper('host-document');
  const left = {
    version: '0.3.369',
    state: { destroyed: false, ready: false },
    hostWindow: { document: first },
    hostDocument: first,
  };
  const right = {
    version: '0.3.369',
    state: { destroyed: false, ready: false },
    hostWindow: { document: second },
    hostDocument: second,
  };
  assert.equal(sameInstance(left, right), true);
});

test('sameInstance uses instanceId to distinguish same-version Core generations', () => {
  const doc = documentWrapper('host-document');
  const base = {
    version: '0.3.473',
    state: { destroyed: false, ready: true },
    hostWindow: { document: doc },
    hostDocument: doc,
  };
  assert.equal(sameInstance({ ...base, instanceId: 'generation-a' }, { ...base, instanceId: 'generation-b' }), false);
  assert.equal(sameInstance({ ...base, instanceId: 'generation-a' }, { ...base, instanceId: 'generation-a' }), true);
  assert.equal(sameInstance({ ...base, instanceId: 'generation-a' }, base), false);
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
