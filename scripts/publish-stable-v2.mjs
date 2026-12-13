// Publish only the two static distribution files. Bootstrap and the Loader
// feed are promoted separately under the existing immutable-commit contract.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { createDistribution, compareRelease, validateOrigins } from '../loader/stable-v2/distribution.js';

export const checks = [
  'st-windows-install', 'st-windows-369', 'iphone-safari-update', 'tt24-ios-install', 'tt24-ios-369',
  'raw-unreachable', 'broken-module', 'stale-mirror', 'offline-start', 'failure-cooldown',
  'bootstrap-106-migration', 'rescue-369',
];
const hash = source => createHash('sha256').update(source).digest('hex');
export function gate(evidence, release) {
  assert.equal(evidence.bundle, release.header.sha256, '验收记录不属于本次整包');
  assert.equal(evidence.loader, release.loader.sha256, '验收记录不属于本次 Loader');
  for (const name of checks) {
    const result = evidence.checks?.[name];
    assert.ok(result?.pass === true && result.report?.trim(), '缺少验收记录 ' + name);
    if (checks.indexOf(name) < 5) {
      assert.ok(result.device?.trim() && result.realDevice === true && result.proxy === false,
        '必须使用无代理真机 ' + name);
    }
  }
}

export async function publish({ read, evidence, publicKey, origin, upload, download }) {
  const release = JSON.parse(read('checksums.json'));
  gate(evidence, release);
  assert.match(publicKey, /^[a-f0-9]{64}$/);
  assert.equal(release.publicKey, publicKey, '签名公钥未固定');
  assert.equal(hash(read('TLE-Remote-Loader.js')), release.loader.sha256);
  const directory = 'distribution/stable/';
  const manifest = read(directory + 'latest.json');
  const proof = JSON.parse(manifest);
  const header = JSON.parse(proof.payload);
  assert.deepEqual(header, release.header);
  assert.ok(validateOrigins(header.origins).includes(origin), '发布目标必须在签名清单中');
  const distribution = createDistribution({
    config: { publicKey, floor: { version: '0.3.473', revision: 11 }, origins: [origin] },
    diagnostics: {}, encode: text => new TextEncoder().encode(text), hash,
  });
  const file = header.sha256 + '.json';
  const source = read(directory + file);
  await distribution.unpack({ ...header, proof, source });
  const current = await download('latest.json', true);
  if (current !== null) {
    const old = JSON.parse(JSON.parse(current).payload);
    const delta = compareRelease(header, old);
    assert.ok(delta > 0 || (delta === 0 && current === manifest), '禁止降级或覆盖现有修订');
  }
  await upload(file, directory + file, 'public,max-age=31536000,immutable');
  assert.equal(hash(await download(file)), header.sha256, '远端整包不一致，保留旧清单');
  await upload('latest.json', directory + 'latest.json', 'no-store');
  assert.equal(hash(await download('latest.json')), hash(manifest), '远端清单尚未收敛');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = 'work/stable-v2/';
  const { TLE_PUBLIC_KEY, TLE_ORIGIN, TLE_BUCKET, TLE_S3_ENDPOINT } = process.env;
  assert.match(TLE_BUCKET, /^s3:\/\/[a-z0-9.-]+\/[a-zA-Z0-9_/-]*\/$/);
  assert.match(TLE_S3_ENDPOINT, /^https:\/\/[a-z0-9.-]+\/?$/);
  await publish({
    read: path => readFileSync(root + path, 'utf8'),
    evidence: JSON.parse(readFileSync(process.argv[2], 'utf8')),
    publicKey: TLE_PUBLIC_KEY, origin: TLE_ORIGIN,
    upload(file, local, policy) {
      execFileSync('aws', ['s3', 'cp', root + local, TLE_BUCKET + file, '--endpoint-url', TLE_S3_ENDPOINT,
        '--content-type', 'application/json', '--cache-control', policy, '--only-show-errors'], { stdio: 'inherit' });
    },
    async download(file, optional) {
      const response = await fetch(TLE_ORIGIN + file + '?verify=' + Date.now(), {
        redirect: 'error', headers: { Origin: 'https://tavern.test' }, signal: AbortSignal.timeout(30000),
      });
      if (optional && response.status === 404) return null;
      assert.ok(response.ok, file + ' HTTP ' + response.status);
      assert.equal(response.headers.get('access-control-allow-origin'), '*', '公开发行包须支持跨域读取');
      return response.text();
    },
  });
}
