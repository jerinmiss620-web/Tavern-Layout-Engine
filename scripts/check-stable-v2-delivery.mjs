// Public, credential-free delivery probe for the exact Bootstrap -> Loader -> bundle chain.
// CI checks public reachability and byte identity; it does not replace no-proxy device acceptance.
import { readFileSync, appendFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { createHash } from 'node:crypto';

const owner = 'jerinmiss620-web';
const repo = 'Tavern-Layout-Engine';
const ref = process.env.TLE_MANIFEST_REF || 'main';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const originHeader = { Origin: 'https://tavern.test' };

async function check(url, label, expectedSha, expectedSize) {
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      redirect: 'error',
      headers: originHeader,
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw Error('HTTP ' + response.status);
    if (response.headers.get('access-control-allow-origin') !== '*') throw Error('CORS');
    const body = Buffer.from(await response.arrayBuffer());
    const digest = hash(body);
    if (digest !== expectedSha) throw Error('SHA-256 mismatch: ' + digest + ' (' + body.length + ' bytes)');
    if (body.length !== expectedSize) throw Error('byte-size mismatch');
    return { label, url, pass: true, bytes: body.length };
  } catch (error) {
    return { label, url, pass: false, error: error.message };
  }
}

const localManifestBytes = readFileSync('loader/latest.json');
const localManifest = JSON.parse(localManifestBytes.toString('utf8'));
const manifestSha = hash(localManifestBytes);
const manifestRoutes = [
  ['raw', 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + ref + '/loader/latest.json'],
  ['jsdelivr', 'https://cdn.jsdelivr.net/gh/' + owner + '/' + repo + '@' + ref + '/loader/latest.json'],
  ['fastly', 'https://fastly.jsdelivr.net/gh/' + owner + '/' + repo + '@' + ref + '/loader/latest.json'],
];
const loader = localManifest.release;
if (!loader || loader.version !== localManifest.latest_version ||
    loader.source_path !== 'loader/runtime/v' + loader.version + '/TLE-Remote-Loader.js') {
  throw Error('Local Loader manifest does not point to a supported immutable Loader artifact.');
}
const loaderRoutes = [
  ['jsdelivr', 'https://cdn.jsdelivr.net/gh/' + owner + '/' + repo + '@' + loader.source_commit + '/' + loader.source_path],
  ['fastly', 'https://fastly.jsdelivr.net/gh/' + owner + '/' + repo + '@' + loader.source_commit + '/' + loader.source_path],
  ['raw', loader.source_url],
];
const proof = JSON.parse(readFileSync('distribution/stable/latest.json', 'utf8'));
const release = JSON.parse(proof.payload);
const origins = [...new Set(release.origins)];
const bundleRoutes = origins.map(base => {
  const host = new URL(base).hostname;
  const label = host === 'fastly.jsdelivr.net' ? 'fastly'
    : host === 'cdn.jsdelivr.net' ? 'jsdelivr'
    : host === 'raw.githubusercontent.com' ? 'raw' : 'other';
  return [label, base + release.sha256 + '.json'];
});

// Probe all stages even when a newly pushed commit is not yet visible on a CDN.
// Never satisfy an immutable bundle check using the rolling @main fallback.
const sections = [
  ['loader-manifest', manifestRoutes, manifestSha, localManifestBytes.length],
  ['bootstrap-request', manifestRoutes, manifestSha, localManifestBytes.length],
  ['loader-artifact', loaderRoutes, loader.sha256, loader.size_bytes],
  ['stable-bundle', bundleRoutes, release.sha256, release.size_bytes],
];
const requiredImmutableMirrors = ['jsdelivr', 'fastly'];
const missing = rows => {
  const section = rows[0]?.section;
  // Bootstrap 1.0.6 reads mutable main manifests from Raw first, then
  // jsDelivr, then Fastly. A stale Fastly @main cache is not a blocker when
  // either Raw or jsDelivr serves the current manifest bytes.
  if (section === 'loader-manifest' || section === 'bootstrap-request') {
    return rows.some(row => ['raw', 'jsdelivr'].includes(row.label) && row.pass)
      ? [] : ['raw-or-jsdelivr'];
  }
  return requiredImmutableMirrors.filter(label => !rows.some(row =>
    row.label === label && row.pass && (section !== 'stable-bundle' ||
      /@[a-f0-9]{40}\/distribution\/stable\//.test(row.url))));
};
async function probe([section, routes, sha, size]) {
  let rows;
  for (const [attempt, delay] of [0, 5000, 15000, 40000].entries()) {
    if (delay) await wait(delay);
    // Bootstrap 1.0.6 appends a timestamp to manifest requests only.
    const suffix = section === 'bootstrap-request' ? '?_tle=' + Date.now() : '';
    rows = await Promise.all(routes.map(async ([label, url]) =>
      ({ section, attempt: attempt + 1, ...await check(url + suffix, label, sha, size) })));
    for (const row of rows) console.log(JSON.stringify(row));
    if (!missing(rows).length) break;
  }
  return rows;
}

const results = await Promise.all(sections.map(probe));
if (process.env.GITHUB_STEP_SUMMARY) {
  for (const rows of results) {
    const summary = rows.map(row => '- ' + (row.pass ? 'PASS' : 'FAIL') + ' ' + row.label + ' ' +
      (row.error || row.bytes + ' bytes') + ' — ' + row.url).join('\n');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## ' + rows[0]?.section + '\n\n' + summary + '\n');
  }
}
const failures = results.flatMap((rows, i) => missing(rows).map(label => sections[i][0] + '/' + label));
if (failures.length) throw Error('Public delivery checks failed: ' + failures.join(', '));
