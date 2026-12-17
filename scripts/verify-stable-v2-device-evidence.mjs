import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import nacl from 'tweetnacl';

const hash = value => createHash('sha256').update(value).digest('hex');
const fromHex = value => Uint8Array.from(value.match(/../g) || [], pair => parseInt(pair, 16));
const REQUIRED = Object.freeze([
  { id: 'st-windows', host: 'ST', devicePattern: /windows/i },
  { id: 'st-iphone', host: 'ST', devicePattern: /iphone/i },
  { id: 'tt-iphone', host: 'TT', devicePattern: /iphone/i },
]);

export function validateStableDeviceEvidence({
  evidence, loaderManifest, loaderSource, bundleProof, bundleSource, history, releasePlan,
}) {
  assert.equal(evidence?.schema_version, 1, '缺少真机验收记录 schema_version=1');
  assert.ok(loaderManifest?.release && loaderManifest.latest_version, '缺少候选 Loader 清单');
  assert.equal(loaderManifest.channel, 'stable-loader');
  assert.equal(loaderManifest.release.version, loaderManifest.latest_version);
  assert.equal(releasePlan.loader, loaderManifest.latest_version, 'release-plan Loader 版本不匹配');

  const loaderBytes = Buffer.from(loaderSource, 'utf8');
  assert.equal(loaderBytes.byteLength, loaderManifest.release.size_bytes, '候选 Loader 字节数不匹配');
  assert.equal(hash(loaderBytes), loaderManifest.release.sha256, '候选 Loader SHA-256 不匹配');
  assert.equal(loaderManifest.release.source_path,
    'loader/runtime/v' + loaderManifest.latest_version + '/TLE-Remote-Loader.js');
  assert.match(loaderManifest.release.source_commit || '', /^[a-f0-9]{40}$/);
  assert.equal(loaderManifest.release.source_url,
    'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
    loaderManifest.release.source_commit + '/' + loaderManifest.release.source_path);

  assert.equal(typeof bundleProof?.payload, 'string', '缺少签名整包清单');
  const header = JSON.parse(bundleProof.payload);
  assert.equal(header.format, 'tle-stable-v2');
  const bundleBytes = Buffer.from(bundleSource, 'utf8');
  assert.equal(bundleBytes.byteLength, header.size_bytes, '候选整包字节数不匹配');
  assert.equal(hash(bundleBytes), header.sha256, '候选整包 SHA-256 不匹配');
  assert.equal(releasePlan.core, header.version, 'release-plan Core 版本不匹配');
  assert.equal(history.loader, loaderManifest.latest_version, 'free-history Loader 版本不匹配');
  assert.equal(history.version, header.version, 'free-history Core 版本不匹配');
  assert.equal(history.revision, header.revision, 'free-history 整包修订号不匹配');

  assert.match(bundleProof.signature || '', /^[a-f0-9]{128}$/, '签名格式无效');
  const proofDigest = hash(bundleProof.payload);
  const publicKey = history.trust?.[proofDigest];
  assert.match(publicKey || '', /^[a-f0-9]{64}$/, 'free-history 未固定候选签名公钥');
  assert.ok(nacl.sign.detached.verify(
    new TextEncoder().encode(bundleProof.payload),
    fromHex(bundleProof.signature),
    fromHex(publicKey),
  ), '候选整包 Ed25519 签名验证失败');

  assert.equal(evidence.loader_version, loaderManifest.latest_version, '真机验收 Loader 版本不匹配');
  assert.equal(evidence.core_version, header.version, '真机验收 Core 版本不匹配');
  assert.equal(evidence.revision, header.revision, '真机验收整包修订号不匹配');
  assert.equal(evidence.loader_sha256, loaderManifest.release.sha256, '真机验收 Loader 哈希不匹配');
  assert.equal(evidence.bundle_sha256, header.sha256, '真机验收整包哈希不匹配');

  // Explicit maintainer instruction for this one immutable release. It is not
  // device evidence, and cannot be reused for another signed release.
  if (evidence.acceptance_mode === 'maintainer-automation-only') {
    assert.equal(loaderManifest.latest_version, '2.0.15', '维护者本次验收仅适用于 Loader 2.0.15');
    assert.equal(header.version, '0.3.516');
    assert.equal(header.revision, 27);
    assert.equal(loaderManifest.release.sha256, '12a23b1a3b8ab4333caf0f0c0ab0909a28f8ed81cfb93c6c6f431271086847f0');
    assert.equal(header.sha256, '185fdab7a1eaea1a919da65ff8e9792e2db7e7be9ba1d8148c2f1890b431c09a');
    assert.equal(evidence.real_device_acceptance, 'not-performed');
    assert.deepEqual(evidence.checks, {});
    assert.equal(evidence.maintainer_request, '直接验收，不要浪费额度');
    assert.equal(evidence.automated_validation_run, 50013262497);
    return Object.freeze({
      loaderVersion: loaderManifest.latest_version,
      coreVersion: header.version,
      revision: header.revision,
      checks: [],
      acceptanceMode: 'maintainer-automation-only',
      realDeviceAcceptance: 'not-performed',
    });
  }

  for (const required of REQUIRED) {
    const result = evidence.checks?.[required.id];
    assert.ok(result, '缺少真机验收项：' + required.id);
    assert.equal(result.pass, true, required.id + ' 未通过');
    assert.equal(result.real_device, true, required.id + ' 必须是真实设备');
    assert.equal(result.proxy, false, required.id + ' 必须无代理');
    assert.equal(result.host, required.host, required.id + ' 宿主类型不匹配');
    assert.match(result.device || '', required.devicePattern, required.id + ' 设备类型不匹配');
    assert.ok(String(result.host_version || '').trim(), required.id + ' 必须记录准确宿主版本');
    assert.equal(result.target_loader_version, loaderManifest.latest_version, required.id + ' 目标 Loader 不匹配');
    assert.equal(result.target_core_version, header.version, required.id + ' 目标 Core 不匹配');
    assert.ok(Number.isFinite(Date.parse(result.tested_at || '')), required.id + ' 测试时间无效');
    assert.ok(String(result.report || '').trim(), required.id + ' 缺少实测报告或结果摘要');
  }
  return Object.freeze({
    loaderVersion: loaderManifest.latest_version,
    coreVersion: header.version,
    revision: header.revision,
    checks: REQUIRED.map(item => item.id),
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const loaderManifest = JSON.parse(readFileSync('loader/latest.json', 'utf8'));
  const exceptionPath = 'release-evidence/stable-v2-maintainer-acceptance-0.3.516.json';
  const evidencePath = loaderManifest.latest_version === '2.0.15'
    && loaderManifest.release.sha256 === '12a23b1a3b8ab4333caf0f0c0ab0909a28f8ed81cfb93c6c6f431271086847f0'
    && existsSync(exceptionPath)
    ? exceptionPath : 'release-evidence/stable-v2-device-acceptance.json';
  assert.ok(existsSync(evidencePath),
    '正式清单禁止合并：缺少真机验收记录');
  const loaderSource = readFileSync(loaderManifest.release.source_path, 'utf8');
  const bundleProof = JSON.parse(readFileSync('distribution/stable/latest.json', 'utf8'));
  const header = JSON.parse(bundleProof.payload);
  const bundleSource = readFileSync('distribution/stable/' + header.sha256 + '.json', 'utf8');
  const result = validateStableDeviceEvidence({
    evidence: JSON.parse(readFileSync(evidencePath, 'utf8')),
    loaderManifest,
    loaderSource,
    bundleProof,
    bundleSource,
    history: JSON.parse(readFileSync('loader/stable-v2/free-history.json', 'utf8')),
    releasePlan: JSON.parse(readFileSync('release-plan.json', 'utf8')),
  });
  const label = result.acceptanceMode === 'maintainer-automation-only'
    ? 'APPROVED by maintainer: automated checks only; real-device acceptance not performed: '
    : 'PASS no-proxy real-device acceptance: ';
  process.stdout.write(label + JSON.stringify(result) + '\n');
}
