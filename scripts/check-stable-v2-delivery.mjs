// Public, read-only probe. Verify each URL as a credential-free cross-origin
// client. Never count a CDN endpoint unless both resources match exactly.
import { readFileSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const proof = readFileSync('distribution/stable/latest.json');
const release = JSON.parse(JSON.parse(proof).payload);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const commit = process.env.TLE_DELIVERY_REF;
const origins = new Set(release.origins);
if (/^[a-f0-9]{40}$/.test(commit)) {
  for (const url of release.origins) origins.add(url.replace('stable-loader-v2-candidate', commit));
}
async function check(base, file, expected) {
  const res = await fetch(base + file, { redirect: 'error', headers: { Origin: 'https://tavern.test' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw Error(file + ' HTTP ' + res.status);
  if (res.headers.get('access-control-allow-origin') !== '*') throw Error(file + ' CORS');
  const body = Buffer.from(await res.arrayBuffer());
  if (hash(body) !== expected) throw Error(file + ' SHA-256 mismatch');
  return body.length;
}
const rows = await Promise.all([...origins].map(async base => {
  try {
    const bytes = await Promise.all([check(base, 'latest.json', hash(proof)), check(base, release.sha256 + '.json', release.sha256)]);
    return { base, pass: bytes[1] === release.size_bytes, bytes };
  } catch (error) { return { base, pass: false, error: error.message }; }
}));
for (const row of rows) console.log(JSON.stringify(row));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,
  '## Public delivery from CI runner\n\n' + rows.map(r => '- ' + (r.pass ? 'PASS' : 'FAIL') + ' ' + r.base + ' ' + (r.error || r.bytes.join(' / '))).join('\n') + '\n');
if (!rows.some(row => row.pass && new URL(row.base).hostname.endsWith('.jsdelivr.net'))) process.exitCode = 1;
