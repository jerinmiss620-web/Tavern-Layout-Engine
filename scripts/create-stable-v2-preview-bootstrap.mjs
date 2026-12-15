import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const REPO = 'jerinmiss620-web/Tavern-Layout-Engine';
const RAW = 'https://raw.githubusercontent.com/' + REPO + '/';

export function createPreviewBootstrap(source, manifestCommit) {
  assert.match(manifestCommit || '', /^[a-f0-9]{40}$/, '预览清单必须固定到不可变 Commit');
  const original = "const MANIFEST_URL = '" + RAW + "main/loader/latest.json';";
  const pinned = "const MANIFEST_URL = '" + RAW + manifestCommit + "/loader/latest.json';";
  assert.equal(source.split(original).length - 1, 1, '永久 Bootstrap 1.0.6 的清单地址必须唯一且保持预期');
  // Only the temporary preview exposes the exact verified Loader artifact.
  // The permanently installed Bootstrap source is not modified.
  const infoAnchor = '      bootstrapVersion: VERSION,';
  const verifyAnchor = '  async function evaluate(record) {\n    await verify(record);';
  const stateAnchor = '  let cached = null;';
  for (const anchor of [infoAnchor, verifyAnchor, stateAnchor]) {
    assert.equal(source.split(anchor).length - 1, 1, 'Preview identity anchor mismatch');
  }
  const result = source.replace(original, pinned)
    .replace(stateAnchor, stateAnchor + '\n  let verifiedLoader = null;')
    .replace(infoAnchor, infoAnchor + '\n      verifiedLoader: verifiedLoader ? { ...verifiedLoader } : null,')
    .replace(verifyAnchor, verifyAnchor + '\n    verifiedLoader = { version: record.version, sha256: record.sha256, sourceCommit: record.source_commit || null };');
  assert.ok(result.includes(pinned), '预览 Bootstrap 未固定到候选清单 Commit');
  assert.ok(!result.includes(original), '预览 Bootstrap 仍指向正式清单');
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const manifestCommit = process.argv[2];
  const plan = JSON.parse(readFileSync('release-plan.json', 'utf8'));
  const source = readFileSync('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js', 'utf8');
  const version = plan.loader;
  assert.match(version, /^2\.\d+\.\d+$/);
  const output = 'loader/bootstrap/TLE-Permanent-Bootstrap-Preview-' + version + '.js';
  const preview = createPreviewBootstrap(source, manifestCommit);
  mkdirSync('loader/bootstrap', { recursive: true });
  writeFileSync(output, preview);
  process.stdout.write(JSON.stringify({
    output,
    loaderVersion: version,
    manifestCommit,
    manifestUrl: RAW + manifestCommit + '/loader/latest.json',
  }) + '\n');
}
