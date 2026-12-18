import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { build } from 'esbuild';
import { buildCoreV3 } from './build-core.mjs';
import { compareRelease, validateOrigins } from '../loader/stable-v2/distribution.js';
import { validateManifest } from '../runtime/core/package-updater.js';
import { selectStablePackageFeed } from './stable-v2-package-parity.mjs';

const read = path => readFileSync(path, 'utf8');
const json = path => JSON.parse(read(path));
const digest = source => createHash('sha256').update(source).digest('hex');
function check(source, record) {
  assert.equal(Buffer.byteLength(source), record.size_bytes, record.source_path);
  assert.equal(digest(source), record.sha256, record.source_path);
  new vm.Script(source, { filename: record.source_path });
  return source;
}
// Full-distribution revisions are monotonic even when only Loader or the
// bundled entry changes. The independent package feed need not be republished.
export function nextFreeRevision(feed, history) {
  assert.ok(Number.isSafeInteger(feed.revision) && feed.revision >= 0);
  if (!history) return feed.revision;
  assert.ok(Number.isSafeInteger(history.revision) && history.revision >= 0);
  if (feed.version !== history.version) {
    assert.ok(compareRelease(feed, history) > 0, '禁止降级正式整包 Core');
    return feed.revision;
  }
  const next = Math.max(feed.revision, history.revision + 1);
  assert.ok(Number.isSafeInteger(next), '整包修订号溢出');
  return next;
}

export function validateSigningHistoryAgainstFeed(history, publishedFeed) {
  const compareCoreVersion = (left, right) => {
    const a = String(left).split('.').map(Number);
    const b = String(right).split('.').map(Number);
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  };
  const historyVsFeed = compareCoreVersion(history.version, publishedFeed.version);
  // Signing history may be ahead because a signed candidate can fail device
  // acceptance. It must never trail the production package feed.
  assert.ok(historyVsFeed >= 0,
    '签名历史 Core 版本不得落后当前独立功能包清单');
  if (historyVsFeed === 0) {
    assert.ok(history.revision >= publishedFeed.revision,
      '同一 Core 版本下签名历史整包修订号不得落后于独立功能包清单');
  }
  return true;
}

export function validateStagedFreeRehearsal({
  history, publishedFeed, runtimeCoreVersion, stableManifestVersion,
  stableReleaseVersion, releasePlanCoreVersion,
}) {
  assert.ok(history && publishedFeed, 'Staged rehearsal requires signing history and package feed');
  assert.equal(publishedFeed.version, runtimeCoreVersion,
    '暂存整包 feed 必须与 Runtime Core 版本一致');
  assert.equal(stableManifestVersion, runtimeCoreVersion,
    'Stable manifest 必须指向本次暂存 Core');
  assert.equal(stableReleaseVersion, runtimeCoreVersion,
    'Stable release artifact 必须与 manifest 版本一致');
  assert.equal(releasePlanCoreVersion, runtimeCoreVersion,
    'Release plan 必须与本次暂存 Core 一致');
  assert.ok(compareRelease(publishedFeed, history) >= 0,
    '暂存整包不得低于已签名发行历史');
  return true;
}

export function createStagedRevisionFeed(publishedFeed, coreVersion, history) {
  const compareCoreVersion = (left, right) => {
    const a = String(left).split('.').map(Number);
    const b = String(right).split('.').map(Number);
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  };
  assert.ok(compareCoreVersion(coreVersion, publishedFeed.version) >= 0,
    'Staged Core must not be older than the published package feed');
  if (history) {
    assert.ok(compareCoreVersion(coreVersion, history.version) >= 0,
      '禁止降级正式整包 Core');
  }
  const revision = coreVersion === publishedFeed.version
    ? publishedFeed.revision
    : Math.max(publishedFeed.revision, (history?.revision ?? -1) + 1);
  return { ...publishedFeed, version: coreVersion, revision };
}

const browser = { bundle: true, platform: 'browser', write: false, target: 'es2022', format: 'iife', legalComments: 'none' };
export async function buildStable({ key, origins, revision, initialOrigins, free, production = false } = {}) {
  const config = json('loader/stable-v2/config.json');
  const { legacy } = config;
  delete config.legacy;
  const mirrors = validateOrigins(origins ?? config.origins);
  assert.ok(mirrors.length);
  config.origins = validateOrigins(initialOrigins ?? mirrors);
  assert.ok(config.origins.length);
  const stable = json('channels/stable.json').release;
  const previous = json('latest.json').release;
  assert.equal(previous.version, '0.3.369');
  const rescue = check(read(previous.source_path), previous);
  const base = await buildCoreV3();
  const compareCoreVersion = (left, right) => {
    const a = String(left).split('.').map(Number);
    const b = String(right).split('.').map(Number);
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  };
  if (base.version === stable.version) {
    check(base.source, stable);
  } else {
    assert.ok(compareCoreVersion(base.version, stable.version) > 0,
      'Candidate Core must be newer than the immutable Stable baseline');
    assert.ok(!production, 'A newer unpromoted Core candidate cannot be production-signed before device acceptance');
  }
  const publishedFeed = validateManifest(json('runtime/packages/latest.json'));
  let feed = selectStablePackageFeed(json('runtime/packages.json'), publishedFeed, json('channels/test-runtime-packages.json'));
  if (production) assert.deepEqual(feed.packages, publishedFeed.packages, 'Production package feed must be staged before signing');
  if (feed.version !== base.version) {
    assert.ok(compareCoreVersion(base.version, feed.version) > 0,
      'Runtime package feed cannot be newer than the Core being built');
    assert.ok(!production, 'Production signing requires the package feed to be staged at the exact Core version');
    const history = free?.history ?? json('loader/stable-v2/free-history.json');
    const nextRevision = Math.max(feed.revision, (history?.revision ?? -1) + 1);
    feed = { ...feed, version: base.version, revision: nextRevision };
  }
  assert.equal(feed.version, base.version);
  assert.equal(feed.channel, 'stable');
  assert.deepEqual(feed.packages.map(p => p.id), base.requiredPackageIds);
  const sources = feed.packages.map(item => check(read(item.source_path), item));
  const version = base.version;
  const core = (await build({ ...browser, entryPoints: ['runtime/core/stable-entry.js'],
    define: { __TLE_CORE_VERSION__: JSON.stringify(version), __TLE_REQUIRED_PACKAGE_IDS__: JSON.stringify(base.requiredPackageIds) }
  })).outputFiles[0].text;
  new vm.Script(core);
  const release = { core: { version, sha256: digest(core), size_bytes: Buffer.byteLength(core), source: core },
    feed: { ...feed, revision: revision ?? (free ? nextFreeRevision(feed, free.history) : feed.revision) }, sources };
  const source = JSON.stringify(release);
  assert.ok(Buffer.byteLength(source) <= 8 * 1024 * 1024);
  const header = { format: 'tle-stable-v2', version, revision: release.feed.revision,
    sha256: digest(source), size_bytes: Buffer.byteLength(source), origins: mirrors };
  assert.ok(Number.isSafeInteger(header.revision) && header.revision >= 0);
  const payload = JSON.stringify(header);
  const proof = { payload };

  if (free) {
    // A one-release signing key lives only in this build process. The immutable
    // Bootstrap authenticates each Loader, which pins current and old proofs.
    assert.ok(!key);
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const signer = Buffer.from(publicKey.export({ format: 'jwk' }).x, 'base64url').toString('hex');
    proof.signature = sign(null, Buffer.from(payload), privateKey).toString('hex');
    const previous = free.history;
    if (previous) {
      assert.ok(compareRelease(header, previous) > 0, '免费发行必须增加版本或修订');
      assert.match(previous.loader, /^2\.0\.\d+$/);
      config.version = '2.0.' + (Number(previous.loader.split('.')[2]) + 1);
    }
    config.trust = { ...previous?.trust, [digest(payload)]: signer };
    config.embedded = proof;
  } else if (key) {
    const privateKey = createPrivateKey(key);
    assert.equal(privateKey.asymmetricKeyType, 'ed25519');
    config.publicKey = Buffer.from(createPublicKey(privateKey).export({ format: 'jwk' }).x, 'base64url').toString('hex');
    proof.signature = sign(null, Buffer.from(payload), privateKey).toString('hex');
  } else {
    config.candidatePin = digest(payload);
  }
  const loader = (await build({ ...browser, entryPoints: ['loader/stable-v2/entry.js'], minify: true,
    define: { __CONFIG__: JSON.stringify(config), __RESCUE__: JSON.stringify(gzipSync(rescue, { level: 9 }).toString('base64')),
      __BASELINES__: JSON.stringify({ [previous.version]: previous, [legacy.version]: legacy }) }
  })).outputFiles[0].text;
  new vm.Script(loader);
  assert.ok(Buffer.byteLength(loader) < 512 * 1024, 'Bootstrap 1.0.6 Loader size limit');
  return { loader, config, header, proof, source };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const production = process.argv.includes('--signed');
  const free = process.argv.includes('--free');
  assert.ok(!(free && production));
  const key = production ? process.env.TLE_SIGNING_KEY : null;
  if (production && !key) throw new Error('正式发布必须配置 Ed25519 TLE_SIGNING_KEY');
  const origins = process.env.TLE_RELEASE_ORIGINS ? JSON.parse(process.env.TLE_RELEASE_ORIGINS) : undefined;
  const defaults = json('loader/stable-v2/config.json').origins;
  let routes = origins ?? (production ? defaults : defaults.map(url =>
    url.replace('main/distribution/', 'stable-loader-v2-candidate/distribution/')));
  if (production && !routes.some(url => !/(^|\.)(githubusercontent\.com|jsdelivr\.net)$/.test(new URL(url).hostname))) {
    throw new Error('正式构建必须配置独立发布源');
  }
  let history;
  // The unsigned staging build and signed build must produce exactly the
  // same bundle bytes. Both derive the revision from the published history.
  if (!production && json('loader/latest.json').latest_version.startsWith('2.')) {
    const currentManifest = json('loader/latest.json');
    history = json('loader/stable-v2/free-history.json');
    const compareLoaderVersion = (left, right) => {
      const a = String(left).split('.').map(Number);
      const b = String(right).split('.').map(Number);
      return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    };
    assert.ok(compareLoaderVersion(history.loader, currentManifest.latest_version) >= 0,
      '签名历史 Loader 版本不得落后于正式清单');
    const publishedFeed = json('runtime/packages/latest.json');
    // The free-release workflow first builds an unsigned immutable bundle
    // after staging Core/feed but before it creates the new signature history.
    // Permit that one explicit staging phase only when every release pointer
    // agrees on the same Core and the staged bundle is not behind signed history.
    if (!free) {
      if (process.argv.includes('--staged-free-rehearsal')) {
        const runtimeManifest = json('runtime/packages.json');
        const runtimeCoreVersion = runtimeManifest.packages.find(item => item.id === 'core')?.version;
        const stableManifest = json('channels/stable.json');
        const releasePlan = json('release-plan.json');
        validateStagedFreeRehearsal({
          history, publishedFeed, runtimeCoreVersion,
          stableManifestVersion: stableManifest.latest_version,
          stableReleaseVersion: stableManifest.release.version,
          releasePlanCoreVersion: releasePlan.core,
        });
      } else {
        validateSigningHistoryAgainstFeed(history, publishedFeed);
      }
    }
  }
  if (free) {
    const ref = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    assert.match(ref, /^[0-9a-f]{40}$/);
    const aliases = process.argv.includes('--candidate-mirrors')
      ? defaults.map(url => url.replace('main/distribution/', 'stable-loader-v2-candidate/distribution/')) : defaults;
    routes = [...defaults.map(url => url.replace('main/distribution/', ref + '/distribution/')), ...aliases];
  }
  const initialOrigins = production && process.env.TLE_INITIAL_ORIGINS
    ? JSON.parse(process.env.TLE_INITIAL_ORIGINS) : routes;
  const runtimeManifest = json('runtime/packages.json');
  const stagedCoreVersion = runtimeManifest.packages.find(item => item.id === 'core')?.version;
  assert.ok(stagedCoreVersion, 'Runtime build manifest must declare the staged Core version');
  const revisionFeed = createStagedRevisionFeed(
    json('runtime/packages/latest.json'), stagedCoreVersion, history,
  );
  const revision = production ? undefined : nextFreeRevision(revisionFeed, history);
  const result = await buildStable({ key, origins: routes, initialOrigins, revision, free: free ? { history } : null, production });
  const { loader, config, header, proof, source } = result;
  if (free) {
    const committed = execFileSync('git', ['show', 'HEAD:distribution/stable/' + header.sha256 + '.json'], { maxBuffer: 9 * 1024 * 1024 });
    assert.equal(digest(committed), header.sha256, '必须先固定整包提交');
  }
  const root = free ? 'work/free-v2' : production ? 'work/stable-v2' : 'work/candidate-v2';
  const dir = root + '/distribution/stable';
  mkdirSync(dir, { recursive: true });
  if (free) {
    writeFileSync(root + '/free-history.json', JSON.stringify({
      loader: config.version, version: header.version, revision: header.revision, trust: config.trust,
    }, null, 2) + '\n');
  }
  writeFileSync(root + '/TLE-Remote-Loader.js', loader);
  writeFileSync(root + '/checksums.json', JSON.stringify({
    loader: { version: config.version, sha256: digest(loader), size_bytes: Buffer.byteLength(loader) },
    publicKey: config.publicKey || config.trust?.[digest(proof.payload)] || null, header,
  }, null, 2) + '\n');
  writeFileSync(root + '/TLE-offline-' + header.version + '-r' + header.revision + '.json', JSON.stringify({ proof, source }));
  writeFileSync(dir + '/' + header.sha256 + '.json', source);
  writeFileSync(dir + '/latest.json', JSON.stringify(proof));
  console.log(free ? 'BOOTSTRAP-PINNED' : production ? 'SIGNED' : 'PINNED CANDIDATE', root, config.version, Buffer.byteLength(loader), digest(loader), header);
}
