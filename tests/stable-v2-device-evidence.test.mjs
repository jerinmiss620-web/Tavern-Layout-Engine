import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import nacl from 'tweetnacl';
import { validateStableDeviceEvidence } from '../scripts/verify-stable-v2-device-evidence.mjs';
import { createPreviewBootstrap } from '../scripts/create-stable-v2-preview-bootstrap.mjs';
import { readFileSync } from 'node:fs';

const hash = value => createHash('sha256').update(value).digest('hex');
const hex = bytes => [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');

function fixture() {
  const loaderSource = '/* signed Loader 2.0.1 candidate */';
  const bundleSource = '{"format":"tle-stable-v2","packages":[]}';
  const keyPair = nacl.sign.keyPair();
  const header = {
    format: 'tle-stable-v2', version: '0.3.473', revision: 12,
    sha256: hash(bundleSource), size_bytes: Buffer.byteLength(bundleSource),
  };
  const payload = JSON.stringify(header);
  const proof = {
    payload,
    signature: hex(nacl.sign.detached(new TextEncoder().encode(payload), keyPair.secretKey)),
  };
  const loaderManifest = {
    channel: 'stable-loader',
    latest_version: '2.0.1',
    release: {
      version: '2.0.1',
      source_path: 'loader/runtime/v2.0.1/TLE-Remote-Loader.js',
      source_commit: 'a'.repeat(40),
      source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
        'a'.repeat(40) + '/loader/runtime/v2.0.1/TLE-Remote-Loader.js',
      sha256: hash(loaderSource),
      size_bytes: Buffer.byteLength(loaderSource),
    },
  };
  const proofDigest = hash(payload);
  const history = {
    loader: '2.0.1', version: '0.3.473', revision: 12,
    trust: { [proofDigest]: hex(keyPair.publicKey) },
  };
  const record = (host, device, hostVersion) => ({
    pass: true, real_device: true, proxy: false,
    host, device, host_version: hostVersion,
    target_loader_version: '2.0.1',
    target_core_version: '0.3.473',
    tested_at: '2026-12-14T00:00:00.000Z',
    report: '实机无代理更新、Core Ready、11 个功能包激活、刷新后保持版本。',
  });
  const evidence = {
    schema_version: 1,
    loader_version: '2.0.1',
    core_version: '0.3.473',
    revision: 12,
    loader_sha256: loaderManifest.release.sha256,
    bundle_sha256: header.sha256,
    checks: {
      'st-windows': record('ST', 'Windows 11 PC', 'ST desktop'),
      'st-iphone': record('ST', 'iPhone 17', 'Safari iOS'),
      'tt-iphone': record('TT', 'iPhone 17', 'TT 2.3'),
    },
  };
  return {
    evidence, loaderManifest, loaderSource, bundleProof: proof, bundleSource,
    history, releasePlan: { loader: '2.0.1', core: '0.3.473' },
  };
}

test('device gate accepts matching no-proxy real-device evidence for all three hosts', () => {
  const data = fixture();
  const result = validateStableDeviceEvidence(data);
  assert.deepEqual(result.checks, ['st-windows', 'st-iphone', 'tt-iphone']);
  assert.equal(result.loaderVersion, '2.0.1');
  assert.equal(result.revision, 12);
});

test('device gate rejects missing TT iPhone acceptance', () => {
  const data = fixture();
  delete data.evidence.checks['tt-iphone'];
  assert.throws(() => validateStableDeviceEvidence(data), /tt-iphone/);
});

test('device gate rejects proxy and simulated-device claims', () => {
  const data = fixture();
  data.evidence.checks['st-iphone'].proxy = true;
  assert.throws(() => validateStableDeviceEvidence(data), /必须无代理/);
  data.evidence.checks['st-iphone'].proxy = false;
  data.evidence.checks['tt-iphone'].real_device = false;
  assert.throws(() => validateStableDeviceEvidence(data), /必须是真实设备/);
});

test('device gate rejects evidence for another signed bundle or loader', () => {
  const data = fixture();
  data.evidence.loader_version = '2.0.0';
  assert.throws(() => validateStableDeviceEvidence(data), /Loader 版本不匹配/);
  const other = fixture();
  other.evidence.bundle_sha256 = '0'.repeat(64);
  assert.throws(() => validateStableDeviceEvidence(other), /整包哈希不匹配/);
});

test('preview Bootstrap changes only the manifest URL and pins it to an immutable commit', () => {
  const source = readFileSync('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js', 'utf8');
  const commit = 'b'.repeat(40);
  const preview = createPreviewBootstrap(source, commit);
  assert.ok(preview.includes('/' + commit + '/loader/latest.json'));
  assert.ok(!preview.includes('/main/loader/latest.json'));
  assert.throws(() => createPreviewBootstrap(source, 'main'), /不可变 Commit/);
});

test('one-release maintainer approval cannot waive device evidence for another signed release', () => {
  const data = fixture();
  data.evidence.acceptance_mode = 'maintainer-automation-only';
  data.evidence.checks = {};
  data.evidence.real_device_acceptance = 'not-performed';
  data.evidence.maintainer_request = '直接验收，不要浪费额度';
  data.evidence.automated_validation_run = 50013262497;
  assert.throws(() => validateStableDeviceEvidence(data), /仅适用于 Loader 2.0.15/);
});
