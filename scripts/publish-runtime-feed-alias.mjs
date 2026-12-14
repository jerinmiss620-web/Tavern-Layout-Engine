import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const REPOSITORY = 'jerinmiss620-web/Tavern-Layout-Engine';
const FEED_PATH = 'runtime/packages/latest.json';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export function runtimeFeedTransportTag(feed) {
  const match = String(feed?.version || '').match(/^(\d+)\.(\d+)\.(\d+)$/);
  assert.ok(match, 'Runtime feed must declare a valid Core SemVer version.');
  assert.ok(Number.isSafeInteger(feed?.revision) && feed.revision >= 0,
    'Runtime feed revision must be a non-negative safe integer.');
  // Reserve a SemVer major above the Core version for transport-only tags.
  // jsDelivr @latest then resolves a purgeable alias instead of a 12-hour branch alias.
  return 'v' + (Number(match[1]) + 1) + '.' + Number(match[2]) + '.' + feed.revision;
}

export function compareTransportTags(left, right) {
  const parse = value => {
    const parts = (String(value).startsWith('v') ? String(value).slice(1) : String(value)).split('.');
    assert.equal(parts.length, 3);
    assert.ok(parts.every(part => part.length > 0 && [...part].every(char => char >= '0' && char <= '9')));
    return parts.map(Number);
  };
  const a = parse(left);
  const b = parse(right);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

export function stableJson(value) {
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key =>
      JSON.stringify(key) + ':' + stableJson(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

async function requestJson(url) {
  const response = await fetch(url, {
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache',
      'User-Agent': 'TLE-Runtime-Feed-Delivery/1',
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + url);
  return response.json();
}

function git(args, options = {}) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options }).trim();
}

function assertSemverTagsAreTransportAliases(currentTag) {
  const refs = git(['ls-remote', '--tags', '--refs', 'origin']);
  const tags = refs.split(String.fromCharCode(10))
    .map(line => line.split(String.fromCharCode(9))[1] || '')
    .map(ref => ref.replace('refs/tags/', ''))
    .filter(tag => {
      const parts = (tag.startsWith('v') ? tag.slice(1) : tag).split('.');
      return parts.length === 3 && parts.every(part =>
        part.length > 0 && [...part].every(char => char >= '0' && char <= '9'));
    });
  for (const tag of tags) {
    git(['fetch', 'origin', '+refs/tags/' + tag + ':refs/tags/' + tag]);
    const taggedFeed = JSON.parse(execFileSync('git', ['show', tag + ':' + FEED_PATH], { encoding: 'utf8' }));
    assert.equal(runtimeFeedTransportTag(taggedFeed), tag,
      'SemVer tag ' + tag + ' is not a Runtime feed transport alias; keep Core/Loader tags outside SemVer.');
    assert.ok(compareTransportTags(currentTag, tag) >= 0,
      'Runtime feed transport tag cannot move @latest backwards from ' + tag + ' to ' + currentTag + '.');
  }
}

async function ensureImmutableTag(tag, expectedBytes) {
  const exists = (() => {
    try { git(['ls-remote', '--exit-code', '--tags', 'origin', 'refs/tags/' + tag]); return true; }
    catch { return false; }
  })();
  if (exists) {
    git(['fetch', 'origin', 'refs/tags/' + tag + ':refs/tags/' + tag]);
    const tagged = execFileSync('git', ['show', tag + ':' + FEED_PATH], { encoding: 'utf8' });
    assert.equal(tagged, expectedBytes,
      'Existing immutable transport tag ' + tag + ' contains different Runtime feed bytes; increment revision.');
    process.stdout.write('Reusing immutable Runtime feed transport tag ' + tag + '.\n');
    return;
  }
  const coreVersion = JSON.parse(expectedBytes).version;
  git(['config', 'user.name', 'github-actions[bot]']);
  git(['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
  git(['tag', '-a', tag, 'HEAD', '-m', 'TLE Runtime feed transport alias · Core ' + coreVersion]);
  git(['push', 'origin', 'refs/tags/' + tag]);
  process.stdout.write('Published immutable Runtime feed transport tag ' + tag + '.\n');
}

async function purgeLatestAlias(suffix) {
  const result = await requestJson('https://purge.jsdelivr.net/gh/' + suffix);
  const path = '/gh/' + suffix;
  const item = result?.paths?.[path];
  const providers = item?.providers || {};
  assert.equal(result?.status, 'finished', 'jsDelivr purge did not finish.');
  assert.notEqual(item?.throttled, true, 'jsDelivr purge was throttled.');
  assert.equal(providers.CF, true, 'Cloudflare purge was not confirmed.');
  assert.equal(providers.FY, true, 'Fastly purge was not confirmed.');
  process.stdout.write('Purge confirmed for Cloudflare and Fastly: ' + JSON.stringify(result) + '\n');
}

async function verifyRoute(label, url, expectedIdentity) {
  for (const pause of [0, 2000, 6000, 12000, 25000]) {
    if (pause) await wait(pause);
    try {
      const actual = await requestJson(url());
      const identity = stableJson(actual);
      const pass = identity === expectedIdentity;
      const gallery = actual.packages?.find(item => item.id === 'gallery.home')?.version || 'missing';
      process.stdout.write(label + ': Core ' + actual.version + ' revision ' + actual.revision +
        ' Gallery ' + gallery + '; match=' + pass + '\n');
      if (pass) return true;
    } catch (error) {
      process.stdout.write(label + ': ' + String(error?.message || error) + '\n');
    }
  }
  return false;
}

export async function publishRuntimeFeedAlias({ feedBytes = readFileSync(FEED_PATH, 'utf8') } = {}) {
  const feed = JSON.parse(feedBytes);
  assert.equal(feed.channel, 'stable', 'Only the Stable Runtime feed can be published through this alias.');
  const tag = runtimeFeedTransportTag(feed);
  const suffix = REPOSITORY + '@latest/' + FEED_PATH;
  const branch = git(['branch', '--show-current']);
  assert.ok(branch === 'main' || branch.startsWith('release-stable-v2-free-'),
    'Runtime feed alias publication is allowed only from main or a Stable free-release candidate branch.');
  assertSemverTagsAreTransportAliases(tag);
  await ensureImmutableTag(tag, feedBytes);
  await purgeLatestAlias(suffix);

  const token = () => Date.now().toString();
  const rawUrl = 'https://raw.githubusercontent.com/' + REPOSITORY + '/' + branch + '/' + FEED_PATH;
  const routes = [
    ['GitHub Raw', () => rawUrl + '?_tle=' + token()],
    ['jsDelivr @latest', () => 'https://cdn.jsdelivr.net/gh/' + suffix + '?_tle=' + token()],
    ['Fastly @latest', () => 'https://fastly.jsdelivr.net/gh/' + suffix + '?_tle=' + token()],
    ['jsDelivr immutable tag', () => 'https://cdn.jsdelivr.net/gh/' + REPOSITORY + '@' + tag + '/' + FEED_PATH],
    ['Fastly immutable tag', () => 'https://fastly.jsdelivr.net/gh/' + REPOSITORY + '@' + tag + '/' + FEED_PATH],
  ];
  const expectedIdentity = stableJson(feed);
  const results = await Promise.all(routes.map(([label, url]) =>
    verifyRoute(label, url, expectedIdentity)));
  assert.ok(results.every(Boolean), 'Stable Runtime feed delivery has not converged across all CDN routes.');
  return Object.freeze({ tag, version: feed.version, revision: feed.revision, routes: routes.length });
}

if (process.argv[1]?.endsWith('publish-runtime-feed-alias.mjs')) {
  publishRuntimeFeedAlias().then(result => {
    process.stdout.write('PASS Stable Runtime feed delivery · ' + result.tag +
      ' · Core ' + result.version + ' · revision ' + result.revision + '\n');
  }).catch(error => {
    console.error('[TLE Runtime Feed Delivery] ' + (error?.stack || error));
    process.exitCode = 1;
  });
}
