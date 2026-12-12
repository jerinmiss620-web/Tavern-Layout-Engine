import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const TEST_HISTORY_PATH = 'channels/test-update-history.json';

// Notes are authored at release time. No commit-message inference.
export function extractUserNotes(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const heading = lines.findIndex(line => /^##\s+用户可见更新\s*$/.test(line));
  if (heading < 0) return [];
  const end = lines.findIndex((line, index) => index > heading && /^#{1,2}\s/.test(line));
  return lines.slice(heading + 1, end < 0 ? undefined : end)
    .filter(line => /^-\s+/.test(line)).map(line => line.replace(/^-\s+/, '').trim())
    .filter(Boolean).slice(0, 12);
}

export function appendPublishedRelease(history, release) {
  assert.equal(history?.schema_version, 1);
  assert.equal(history.channel, 'test');
  assert.ok(Array.isArray(history.releases));
  assert.match(release.id, /^[a-z][a-z0-9.-]*@\d+\.\d+\.\d+$/);
  assert.ok(release.id.endsWith('@' + release.version));
  assert.ok(release.title && Number.isFinite(Date.parse(release.published_at)));
  assert.ok(Array.isArray(release.items));
  if (history.releases.some(item => item.id === release.id)) return history;
  return { ...history, releases: [release, ...history.releases]
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0, 20) };
}

// Read history from the actual compatibility branch, never from candidate
// manifests. The source seed is only for migrating the existing five rounds.
export function writeTestReleaseHistory({ root, worktree, packageId, version, title, now = new Date().toISOString() }) {
  const path = join(worktree, TEST_HISTORY_PATH);
  const before = JSON.parse(readFileSync(existsSync(path) ? path : join(root, TEST_HISTORY_PATH), 'utf8'));
  const notePath = join(root, 'development/release-notes', (packageId === 'core' ? 'test-core' : packageId) + '-' + version + '.md');
  const items = existsSync(notePath) ? extractUserNotes(readFileSync(notePath, 'utf8')) : [];
  const after = appendPublishedRelease(before, {
    id: packageId + '@' + version, title, version, published_at: now, items,
  });
  const changed = !existsSync(path) || after !== before;
  if (changed) writeFileSync(path, JSON.stringify(after, null, 2) + '\n');
  return { changed, history: after };
}
