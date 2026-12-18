import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import nacl from 'tweetnacl';
import { createDistribution } from '../loader/stable-v2/distribution.js';
import { selectStablePackageFeed, verifyPackageSourceBytes } from './stable-v2-package-parity.mjs';
import { validateManifest } from '../runtime/core/package-updater.js';

const sha256 = value => createHash('sha256').update(value).digest('hex');
const read = path => readFileSync(path, 'utf8');
const json = path => JSON.parse(read(path));
const bytes = hex => Uint8Array.from(hex.match(/../g) || [], pair => parseInt(pair, 16));
const compareVersion = (left, right) => {
  const a = String(left).split('.').map(Number);
  const b = String(right).split('.').map(Number);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
};
const sameFile = (path, source) => {
  if (existsSync(path)) {
    assert.equal(read(path), source, '拒绝覆盖内容不同的不可变文件：' + path);
    return false;
  }
  mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
  writeFileSync(path, source);
  return true;
};

export async function validateFreeArtifacts({ checksums, proof, source, loader, history, currentManifest, previousHistory = null }) {
  assert.ok(checksums?.header && checksums?.loader, '缺少构建校验清单');
  assert.equal(typeof proof?.payload, 'string', '缺少签名发行清单');
  assert.match(checksums.publicKey || '', /^[a-f0-9]{64}$/, '缺少本次发行公钥');
  const header = JSON.parse(proof.payload);
  assert.deepEqual(header, checksums.header, '签名清单与构建校验清单不一致');
  assert.match(proof.signature || '', /^[a-f0-9]{128}$/, 'Ed25519 签名格式错误');
  assert.ok(nacl.sign.detached.verify(
    new TextEncoder().encode(proof.payload), bytes(proof.signature), bytes(checksums.publicKey)
  ), '免费发行签名验证失败');
  const proofDigest = sha256(proof.payload);
  assert.equal(history?.trust?.[proofDigest], checksums.publicKey, '免费发行历史未保留当前签名公钥');

  const loaderBytes = Buffer.from(loader, 'utf8');
  assert.equal(loaderBytes.length, checksums.loader.size_bytes, 'Loader UTF-8 字节数不一致');
  assert.equal(sha256(loaderBytes), checksums.loader.sha256, 'Loader SHA-256 不一致');
  assert.ok(loaderBytes.length < 512 * 1024, 'Loader 超出 Bootstrap 1.0.6 的大小限制');
  assert.equal(history.loader, checksums.loader.version, '免费发行历史 Loader 版本不匹配');
  assert.equal(history.version, header.version, '免费发行历史 Core 版本不匹配');
  assert.equal(history.revision, header.revision, '免费发行历史修订号不匹配');

  // A signed candidate reserves its Loader version even before production
  // manifest promotion. Advance from the immutable signing history, not only
  // from the still-public manifest, so a failed device candidate is never reused.
  const previousLoaderVersion = String(previousHistory?.loader || currentManifest.latest_version || '');
  const previousPatch = previousLoaderVersion.match(/^2\.0\.(\d+)$/);
  const expectedVersion = previousPatch ? '2.0.' + (Number(previousPatch[1]) + 1) : '2.0.0';
  assert.equal(checksums.loader.version, expectedVersion, 'Loader 补丁版本必须按签名历史连续递增');
  if (previousHistory) {
    const packageFeed = json('runtime/packages/latest.json');
    const expectedRevision = Math.max(packageFeed.revision, previousHistory.revision + 1);
    assert.equal(header.revision, expectedRevision, '整包修订号必须按已签名发行历史单调递增');
  }

  const distribution = createDistribution({
    config: {
      publicKey: checksums.publicKey,
      floor: { version: header.version, revision: header.revision },
      origins: header.origins,
    },
    diagnostics: {},
    encode: value => new TextEncoder().encode(value),
    hash: value => sha256(value),
  });
  await distribution.unpack({ ...header, proof, source });
  return header;
}

export function createLoaderManifest({ currentManifest, checksums, artifactCommit }) {
  assert.match(artifactCommit || '', /^[a-f0-9]{40}$/, 'Loader 产物 Commit 无效');
  const version = checksums.loader.version;
  assert.match(version, /^2\.0\.\d+$/, '免费 Stable Loader 版本格式无效');
  assert.ok(compareVersion(version, currentManifest.latest_version) > 0, '禁止覆盖或降级现有 Loader');
  const sourcePath = 'loader/runtime/v' + version + '/TLE-Remote-Loader.js';
  return {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'stable-loader',
    latest_version: version,
    minimum_bootstrap_version: '1.0.6',
    release: {
      version,
      source_path: sourcePath,
      source_commit: artifactCommit,
      source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
        artifactCommit + '/' + sourcePath,
      changelog_path: 'loader/runtime/v' + version + '/CHANGELOG.md',
      sha256: checksums.loader.sha256,
      size_bytes: checksums.loader.size_bytes,
    },
    notes: 'Free GitHub distribution. Existing Bootstrap 1.0.6 users update this Loader automatically; no re-import or external object storage is required. Real-device no-proxy acceptance is tracked separately.',
  };
}

function stageRuntimeFeed() {
  const runtimeManifest = json('runtime/packages.json');
  const coreVersion = runtimeManifest.packages.find(item => item.id === 'core')?.version;
  assert.match(coreVersion || '', /^\d+\.\d+\.\d+$/, 'Runtime manifest 缺少 Core 版本');
  const currentFeed = json('runtime/packages/latest.json');
  const feed = selectStablePackageFeed(runtimeManifest, currentFeed, json('channels/test-runtime-packages.json'));
  verifyPackageSourceBytes(feed);
  const history = json('loader/stable-v2/free-history.json');
  assert.ok(compareVersion(coreVersion, feed.version) >= 0, '不能把 Runtime package feed 降级');
  const coreVsHistory = compareVersion(coreVersion, history.version);
  assert.ok(coreVsHistory >= 0, '不能把 Runtime package feed 降级到已签名候选之前');
  const minimumRevision = coreVsHistory === 0 && feed.version === coreVersion && feed.revision >= history.revision
    ? history.revision
    : history.revision + 1;
  const nextRevision = Math.max(feed.revision, minimumRevision);
  const changed = feed.version !== coreVersion || feed.revision !== nextRevision ||
    JSON.stringify(feed.packages) !== JSON.stringify(currentFeed.packages);
  if (changed) {
    feed.version = coreVersion;
    feed.revision = nextRevision;
    writeFileSync('runtime/packages/latest.json', JSON.stringify(feed, null, 2) + '\n');
  }
  process.stdout.write(JSON.stringify({
    action: 'stage-feed', version: feed.version, revision: feed.revision, changed,
  }) + '\n');
}

function prepareBundle() {
  const checksums = json('work/candidate-v2/checksums.json');
  const header = checksums.header;
  assert.match(header?.sha256 || '', /^[a-f0-9]{64}$/);
  const source = read('work/candidate-v2/distribution/stable/' + header.sha256 + '.json');
  assert.equal(Buffer.byteLength(source), header.size_bytes);
  assert.equal(sha256(source), header.sha256);
  const created = sameFile('distribution/stable/' + header.sha256 + '.json', source);
  process.stdout.write(JSON.stringify({ action: 'stage-bundle', sha256: header.sha256, created }) + '\n');
}

async function stageRelease() {
  const checksums = json('work/free-v2/checksums.json');
  const proof = json('work/free-v2/distribution/stable/latest.json');
  const header = JSON.parse(proof.payload);
  const source = read('work/free-v2/distribution/stable/' + header.sha256 + '.json');
  const loader = read('work/free-v2/TLE-Remote-Loader.js');
  const history = json('work/free-v2/free-history.json');
  const currentManifest = json('loader/latest.json');
  const previousHistory = json('loader/stable-v2/free-history.json');
  await validateFreeArtifacts({ checksums, proof, source, loader, history, currentManifest, previousHistory });
  const stagedFeed = validateManifest(json('runtime/packages/latest.json'));
  const selectedFeed = selectStablePackageFeed(json('runtime/packages.json'), stagedFeed, json('channels/test-runtime-packages.json'));
  assert.deepEqual(stagedFeed.packages, selectedFeed.packages, 'Staged Stable feed does not contain the accepted package set');
  assert.deepEqual(JSON.parse(source).feed.packages, selectedFeed.packages, 'Signed bundle does not contain the accepted package set');
  verifyPackageSourceBytes(selectedFeed);

  const offlineName = 'TLE-offline-' + header.version + '-r' + header.revision + '.json';
  const offline = json('work/free-v2/' + offlineName);
  assert.deepEqual(offline.proof, proof, '离线包签名清单不一致');
  assert.equal(offline.source, source, '离线包整包内容不一致');

  const version = checksums.loader.version;
  const runtimeDir = 'loader/runtime/v' + version;
  sameFile('distribution/stable/' + header.sha256 + '.json', source);
  mkdirSync('distribution/stable', { recursive: true });
  writeFileSync('distribution/stable/latest.json', JSON.stringify(proof));
  sameFile(runtimeDir + '/TLE-Remote-Loader.js', loader);
  sameFile('distribution/stable/offline/' + offlineName, JSON.stringify(offline));
  sameFile(runtimeDir + '/CHANGELOG.md', [
    '# Stable Loader v' + version,
    '',
    '- First free signed Stable Loader distribution built for the existing immutable Bootstrap 1.0.6.',
    '- Delivers the complete Stable Core and required modules as one SHA-256 verified package.',
    '- Uses public GitHub, jsDelivr and Fastly delivery; no user-managed server, key or entry-script re-import is required.',
    '- Retains the embedded 0.3.369 recovery baseline, signed offline import and transactional rollback.',
    '- Automated browser and remote delivery checks run before this release PR is opened.',
    '- Real-device no-proxy acceptance is still required before merging the production manifest.',
    '',
    'Core ' + header.version + ' · package revision ' + header.revision + '.',
    '',
  ].join('\n'));
  mkdirSync('loader/stable-v2', { recursive: true });
  writeFileSync('loader/stable-v2/free-history.json', JSON.stringify(history, null, 2) + '\n');
  process.stdout.write(JSON.stringify({
    action: 'stage-release',
    loaderVersion: version,
    coreVersion: header.version,
    revision: header.revision,
    bundleSha256: header.sha256,
    loaderSha256: checksums.loader.sha256,
  }) + '\n');
}

function writeManifest(artifactCommit) {
  const checksums = json('work/free-v2/checksums.json');
  const version = checksums.loader.version;
  const sourcePath = 'loader/runtime/v' + version + '/TLE-Remote-Loader.js';
  const committed = execFileSync('git', ['show', artifactCommit + ':' + sourcePath], {
    encoding: 'utf8', maxBuffer: 1024 * 1024,
  });
  assert.equal(sha256(committed), checksums.loader.sha256, '不可变 Commit 中的 Loader 与构建产物不一致');
  assert.equal(Buffer.byteLength(committed), checksums.loader.size_bytes);

  const currentManifest = json('loader/latest.json');
  const manifest = createLoaderManifest({ currentManifest, checksums, artifactCommit });
  writeFileSync('loader/latest.json', JSON.stringify(manifest, null, 2) + '\n');

  const plan = json('release-plan.json');
  const header = json('work/free-v2/checksums.json').header;
  assert.ok(compareVersion(header.version, plan.core) >= 0,
    'release-plan Core 不得高于已签名整包 Core');
  plan.loader = version;
  writeFileSync('release-plan.json', JSON.stringify(plan, null, 2) + '\n');
  process.stdout.write(JSON.stringify({ action: 'write-manifest', loaderVersion: version, artifactCommit }) + '\n');
}

const action = process.argv[2];
if (action === 'stage-feed') stageRuntimeFeed();
else if (action === 'stage-bundle') prepareBundle();
else if (action === 'stage-release') await stageRelease();
else if (action === 'write-manifest') {
  if (!process.argv[3]) throw new Error('write-manifest 需要 Loader 产物 Commit SHA');
  writeManifest(process.argv[3]);
} else if (process.argv[1]?.endsWith('promote-stable-v2-free.mjs')) {
  throw new Error('用法：stage-feed | stage-bundle | stage-release | write-manifest <artifact-commit>');
}
