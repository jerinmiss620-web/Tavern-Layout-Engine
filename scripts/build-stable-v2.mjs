import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { build } from 'esbuild';
import { buildCoreV3 } from './build-core.mjs';
import { validateOrigins } from '../loader/stable-v2/distribution.js';
import { validateManifest } from '../runtime/core/package-updater.js';

const read = path => readFileSync(path, 'utf8');
const json = path => JSON.parse(read(path));
const digest = source => createHash('sha256').update(source).digest('hex');
function check(source, record) {
  assert.equal(Buffer.byteLength(source), record.size_bytes, record.source_path);
  assert.equal(digest(source), record.sha256, record.source_path);
  new vm.Script(source, { filename: record.source_path });
  return source;
}
const browser = { bundle: true, platform: 'browser', write: false, target: 'es2022', format: 'iife', legalComments: 'none' };
export async function buildStable({ key, origins, revision, initialOrigins } = {}) {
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
  assert.equal(base.version, stable.version);
  check(base.source, stable);
  const feed = validateManifest(json('runtime/packages/latest.json'));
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
    feed: { ...feed, revision: revision ?? feed.revision }, sources };
  const source = JSON.stringify(release);
  assert.ok(Buffer.byteLength(source) <= 8 * 1024 * 1024);
  const header = { format: 'tle-stable-v2', version, revision: release.feed.revision,
    sha256: digest(source), size_bytes: Buffer.byteLength(source), origins: mirrors };
  assert.ok(Number.isSafeInteger(header.revision) && header.revision >= 0);
  const payload = JSON.stringify(header);
  const proof = { payload };

  if (key) {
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
  const key = production ? process.env.TLE_SIGNING_KEY : null;
  if (production && !key) throw new Error('正式发布必须配置 Ed25519 TLE_SIGNING_KEY');
  const origins = process.env.TLE_RELEASE_ORIGINS ? JSON.parse(process.env.TLE_RELEASE_ORIGINS) : undefined;
  const defaults = json('loader/stable-v2/config.json').origins;
  const routes = origins ?? (production ? defaults : defaults.map(url =>
    url.replace('main/distribution/', 'stable-loader-v2-candidate/distribution/')));
  if (production && !routes.some(url => !/(^|\.)(githubusercontent\.com|jsdelivr\.net)$/.test(new URL(url).hostname))) {
    throw new Error('正式构建必须配置独立发布源');
  }
  const initialOrigins = production && process.env.TLE_INITIAL_ORIGINS
    ? JSON.parse(process.env.TLE_INITIAL_ORIGINS) : routes;
  const result = await buildStable({ key, origins: routes, initialOrigins });
  const { loader, config, header, proof, source } = result;
  const root = production ? 'work/stable-v2' : 'work/candidate-v2';
  const dir = root + '/distribution/stable';
  mkdirSync(dir, { recursive: true });
  writeFileSync(root + '/TLE-Remote-Loader.js', loader);
  writeFileSync(root + '/checksums.json', JSON.stringify({
    loader: { version: config.version, sha256: digest(loader), size_bytes: Buffer.byteLength(loader) },
    publicKey: config.publicKey || null, header,
  }, null, 2) + '\n');
  writeFileSync(root + '/TLE-offline-' + header.version + '-r' + header.revision + '.json', JSON.stringify({ proof, source }));
  writeFileSync(dir + '/' + header.sha256 + '.json', source);
  writeFileSync(dir + '/latest.json', JSON.stringify(proof));
  console.log(production ? 'SIGNED' : 'PINNED CANDIDATE', root, config.version, Buffer.byteLength(loader), digest(loader), header);
}
