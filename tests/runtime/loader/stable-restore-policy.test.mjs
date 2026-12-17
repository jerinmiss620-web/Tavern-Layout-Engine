import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAutoRestoreGate } from '../../../loader/stable-v2/restore-policy.js';

test('active Bootstrap 1.0.6 install uses the short existing-Core detection window', () => {
  const gate = resolveAutoRestoreGate({
    bootstrapInfo: {
      bootstrapVersion: '1.0.6',
      currentLoaderVersion: '2.0.11',
      busy: true,
    },
    loaderVersion: '2.0.11',
  });
  assert.deepEqual(gate, {
    mode: 'bootstrap-managed-short-grace',
    bootstrapVersion: '1.0.6',
    maxWaitMs: 100,
  });
});

test('unmanaged startup retains the full 900ms compatibility grace period', () => {
  const gate = resolveAutoRestoreGate({ loaderVersion: '2.0.11' });
  assert.equal(gate.mode, 'legacy-compatibility-grace');
  assert.equal(gate.maxWaitMs, 900);
});

test('a different Bootstrap Loader identity fails closed to the compatibility grace period', () => {
  const gate = resolveAutoRestoreGate({
    bootstrapInfo: {
      bootstrapVersion: '1.0.6',
      currentLoaderVersion: '2.0.10',
      busy: true,
    },
    loaderVersion: '2.0.11',
  });
  assert.equal(gate.mode, 'legacy-compatibility-grace');
  assert.equal(gate.maxWaitMs, 900);
});

test('an idle Bootstrap does not claim ownership of a new startup', () => {
  const gate = resolveAutoRestoreGate({
    bootstrapInfo: {
      bootstrapVersion: '1.0.6',
      currentLoaderVersion: '2.0.11',
      busy: false,
    },
    loaderVersion: '2.0.11',
  });
  assert.equal(gate.mode, 'legacy-compatibility-grace');
  assert.equal(gate.maxWaitMs, 900);
});

test('unsupported Bootstrap versions retain the compatibility grace period', () => {
  const gate = resolveAutoRestoreGate({
    bootstrapInfo: {
      bootstrapVersion: '1.0.5',
      currentLoaderVersion: '2.0.11',
      busy: true,
    },
    loaderVersion: '2.0.11',
  });
  assert.equal(gate.mode, 'legacy-compatibility-grace');
  assert.equal(gate.maxWaitMs, 900);
});

test('configured grace periods are normalized and remain non-negative', () => {
  const fast = resolveAutoRestoreGate({
    bootstrapInfo: {
      bootstrapVersion: '1.0.6',
      currentLoaderVersion: '2.0.11',
      busy: true,
    },
    loaderVersion: '2.0.11',
    bootstrapGraceMs: 40.9,
  });
  assert.equal(fast.maxWaitMs, 40);

  const legacy = resolveAutoRestoreGate({ loaderVersion: '2.0.11', legacyDelayMs: -1 });
  assert.equal(legacy.maxWaitMs, 900);
});
