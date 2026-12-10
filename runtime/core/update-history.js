const BASE = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
const CHANNEL_BRANCHES = Object.freeze({
  test: 'integration/phase-3.6.3-scroll-bottom-20261130',
  stable: 'main',
});
const VERSION = /^\d+\.\d+\.\d+$/;

export function normalizeUpdateHistory(raw, channel) {
  if (!Object.hasOwn(CHANNEL_BRANCHES, channel) || raw?.schema_version !== 1
    || raw.channel !== channel || !Array.isArray(raw.releases)) {
    throw new Error('更新说明通道或格式不匹配。');
  }
  const seen = new Set();
  const releases = [];
  for (const entry of raw.releases.slice(0, 50)) {
    const id = String(entry?.id || '');
    const version = String(entry?.version || '');
    const title = String(entry?.title || '').trim();
    const date = String(entry?.published_at || '');
    if (!/^[a-z][a-z0-9.-]*@\d+\.\d+\.\d+$/.test(id)
      || !VERSION.test(version) || !id.endsWith('@' + version)
      || !title || seen.has(id) || !Number.isFinite(Date.parse(date))
      || !Array.isArray(entry.items)) continue;
    seen.add(id);
    releases.push(Object.freeze({
      id, version, title: title.slice(0, 80), publishedAt: date,
      items: Object.freeze(entry.items.filter(item => typeof item === 'string' && item.trim())
        .slice(0, 12).map(item => item.trim().slice(0, 400))),
    }));
  }
  releases.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return Object.freeze(releases.slice(0, 5));
}

export async function readUpdateHistory(channel, fetcher, signal) {
  if (!Object.hasOwn(CHANNEL_BRANCHES, channel) || typeof fetcher !== 'function') return [];
  const url = BASE + CHANNEL_BRANCHES[channel] + '/channels/' + channel + '-update-history.json';
  const response = await fetcher(url, { cache: 'no-store', signal });
  if (response?.status === 404) return [];
  if (!response?.ok) throw new Error('暂时无法读取更新说明。');
  return normalizeUpdateHistory(await response.json(), channel);
}
