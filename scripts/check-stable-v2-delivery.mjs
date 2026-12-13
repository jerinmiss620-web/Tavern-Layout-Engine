// Public, credential-free delivery probe for the exact Bootstrap -> Loader -> bundle chain.
// CI checks public reachability and byte identity; it does not replace no-proxy device acceptance.
import { readFileSync, appendFileSync } from 'node:fs';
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
    if (hash(body) !== expectedSha) throw Error('SHA-256 mismatch');
    if (body.length !== expectedSize) throw Error('byte-size mismatch');
    return { label, url, pass: true, bytes: body.length };
  } catch (error) {
    return { label, url, pass: false, error: error.message };
  }
}

function summarize(rows, label) {
  for (const row of rows) console.log(JSON.stringify({ section: label, ...row }));
  return rows;
}
function hasService(rows, service) {
  return rows.some(row => row.pass && row.label === service);
}

const localManifestBytes = readFileSync('loader/latest.json');
const localManifest = JSON.parse(localManifestBytes.toString('utf8'));
const manifestSha = hash(localManifestBytes);
const manifestRoutes = [
  ['raw', 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + ref + '/loader/latest.json'],
  ['jsdelivr', 'https://cdn.jsdelivr.net/gh/' + owner + '/' + repo + '@' + ref + '/loader/latest.json'],
  ['fastly', 'https://fastly.jsdelivr.net/gh/' + owner + '/' + repo + '@' + ref + '/loader/latest.json'],
];
const manifestRows = summarize(await Promise.all(manifestRoutes.map(([label, url]) =>
  check(url, label, manifestSha, localManifestBytes.length))), 'loader-manifest');
if (!hasService(manifestRows, 'jsdelivr') || !hasService(manifestRows, 'fastly')) {
  throw Error('Loader latest.json must be reachable with identical bytes through both jsDelivr and Fastly.');
}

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
const loaderRows = summarize(await Promise.all(loaderRoutes.map(([label, url]) =>
  check(url, label, loader.sha256, loader.size_bytes))), 'loader-artifact');
if (!hasService(loaderRows, 'jsdelivr') || !hasService(loaderRows, 'fastly')) {
  throw Error('Pinned Loader artifact must be reachable with identical bytes through both jsDelivr and Fastly.');
}

const proof = JSON.parse(readFileSync('distribution/stable/latest.json', 'utf8'));
const release = JSON.parse(proof.payload);
const origins = [...new Set(release.origins)];
const bundleRows = summarize(await Promise.all(origins.map(async base => {
  const label = new URL(base).hostname.startsWith('fastly.') ? 'fastly'
    : new URL(base).hostname === 'cdn.jsdelivr.net' ? 'jsdelivr'
    : new URL(base).hostname === 'raw.githubusercontent.com' ? 'raw' : 'other';
  return check(base + release.sha256 + '.json', label, release.sha256, release.size_bytes);
})), 'stable-bundle');
if (!hasService(bundleRows, 'jsdelivr') || !hasService(bundleRows, 'fastly')) {
  throw Error('Signed Stable bundle must be reachable with identical bytes through both jsDelivr and Fastly.');
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const section = (title, rows) => '## ' + title + '\n\n' +
    rows.map(row => '- ' + (row.pass ? 'PASS' : 'FAIL') + ' ' + row.label + ' ' +
      (row.error || row.bytes + ' bytes') + ' — ' + row.url).join('\n') + '\n';
  appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    section('Loader manifest delivery (' + ref + ')', manifestRows) +
    section('Pinned Loader artifact', loaderRows) +
    section('Stable bundle delivery', bundleRows));
}
