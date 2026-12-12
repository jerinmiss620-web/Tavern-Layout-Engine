const BRACKET_PREFIXES = [
  /^\[([^\]]{1,32})\]\s*/u,
  /^【([^】]{1,32})】\s*/u,
  /^（([^）]{1,32})）\s*/u,
  /^\(([^)]{1,32})\)\s*/u,
  /^《([^》]{1,32})》\s*/u,
  /^「([^」]{1,32})」\s*/u,
  /^『([^』]{1,32})』\s*/u,
];

export function inferResourceGroupPrefix(label) {
  const text = String(label || '').trim();
  if (!text) return '';
  for (const pattern of BRACKET_PREFIXES) {
    const prefix = text.match(pattern)?.[1]?.trim();
    if (prefix) return prefix;
  }
  const match = text.match(/^(.{2,28}?)(?=[\s\-‐‑‒–—_＿|｜:：/／·•])/u);
  const prefix = match?.[1]?.trim() || '';
  if (Array.from(prefix).length < 2 || /^\d+$/u.test(prefix)) return '';
  return prefix;
}

export function createStableResourceGroupId(name, groups = []) {
  const normalized = String(name || '').trim().toLocaleLowerCase();
  let hash = 2166136261;
  for (const character of normalized) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const base = 'auto-' + (hash >>> 0).toString(36);
  const existing = new Set((Array.isArray(groups) ? groups : []).map(group => String(group?.id || '')));
  let candidate = base;
  let suffix = 2;
  while (existing.has(candidate)) candidate = base + '-' + suffix++;
  return candidate;
}

export function autoGroupResources(options = {}) {
  const groups = Array.isArray(options.groups) ? options.groups.map(group => ({ ...group })) : [];
  const assignments = Object.assign(Object.create(null),
    options.assignments && typeof options.assignments === 'object' ? options.assignments : {});
  const entries = Array.isArray(options.entries) ? options.entries : [];
  const createId = typeof options.createId === 'function' ? options.createId : () => '';
  let keywordMoved = 0;
  let created = 0;
  let moved = 0;
  let preserved = 0;
  let skipped = 0;

  // Keyword rules run first. Any existing manual assignment is immutable.
  for (const group of groups) {
    const keyword = String(group.keyword || '').trim().toLocaleLowerCase();
    if (!keyword) continue;
    for (const entry of entries) {
      const key = String(entry?.key || '');
      if (!key || assignments[key]) continue;
      if (String(entry?.label || '').toLocaleLowerCase().includes(keyword)) {
        assignments[key] = group.id;
        keywordMoved++;
      }
    }
  }

  const buckets = new Map();
  for (const entry of entries) {
    const key = String(entry?.key || '');
    const prefix = inferResourceGroupPrefix(entry?.label);
    if (!key || !prefix) continue;
    const normalized = prefix.toLocaleLowerCase();
    if (!buckets.has(normalized)) buckets.set(normalized, { name: prefix, entries: [] });
    buckets.get(normalized).entries.push(entry);
  }
  const candidates = [...buckets.values()]
    .filter(bucket => bucket.entries.length >= 2)
    .sort((a, b) => b.entries.length - a.entries.length ||
      (a.name.toLocaleLowerCase() < b.name.toLocaleLowerCase() ? -1 :
        a.name.toLocaleLowerCase() > b.name.toLocaleLowerCase() ? 1 : 0));

  for (const bucket of candidates) {
    let group = groups.find(item =>
      String(item.name || '').toLocaleLowerCase() === bucket.name.toLocaleLowerCase()
    );
    const ungrouped = bucket.entries.filter(entry => !assignments[String(entry.key)]);
    if (!group && ungrouped.length < 2) {
      skipped += bucket.entries.length;
      continue;
    }
    if (!group) {
      const id = String(createId(bucket.name, groups) || '');
      if (!id) throw new Error('自动分组无法生成稳定的分组 ID。');
      group = { id, name: bucket.name, keyword: '', icon: '', collapsed: false };
      groups.push(group);
      created++;
    }
    for (const entry of bucket.entries) {
      const key = String(entry.key);
      const assigned = assignments[key];
      if (assigned) {
        preserved++;
        continue;
      }
      assignments[key] = group.id;
      moved++;
    }
  }

  return Object.freeze({
    groups: Object.freeze(groups.map(group => Object.freeze({ ...group }))),
    assignments: Object.freeze({ ...assignments }),
    stats: Object.freeze({ keywordMoved, candidates: candidates.length, created, moved, preserved, skipped }),
  });
}

export function convertThemeManagerGroups(raw) {
  if (!raw || raw.version !== 2 || !Array.isArray(raw.groups) ||
      !raw.map || typeof raw.map !== 'object' || Array.isArray(raw.map) ||
      typeof raw.enabled !== 'boolean') {
    throw new Error('不是有效的 Theme Manager Lite v2 分组数据。');
  }
  const ids = new Set();
  const names = new Set();
  const groups = raw.groups.map(group => {
    const groupName = typeof group?.name === 'string' ? group.name.trim() : '';
    if (!group || typeof group.id !== 'string' || !group.id || ids.has(group.id) ||
        !groupName || names.has(groupName)) {
      throw new Error('主题管理分组名称或 ID 无效、重复。');
    }
    if (group.icon !== undefined && typeof group.icon !== 'string') throw new Error('主题管理分组图标格式错误。');
    if (group.keyword !== undefined && typeof group.keyword !== 'string') throw new Error('主题管理分组关键词格式错误。');
    ids.add(group.id);
    // Match Stable Core 0.3.369: group names are case-sensitive.
    names.add(groupName);
    return {
      id: group.id, name: groupName,
      keyword: typeof group.keyword === 'string' ? group.keyword : '',
      icon: typeof group.icon === 'string' ? group.icon.trim() : '',
      collapsed: group.collapsed === true,
    };
  });
  const assignments = Object.create(null);
  for (const [themeName, groupId] of Object.entries(raw.map)) {
    // Theme names are exact native select values; do not trim or rewrite keys.
    if (!themeName || typeof groupId !== 'string' || !ids.has(groupId)) {
      throw new Error('主题管理中存在无效的主题分组归属。');
    }
    assignments[JSON.stringify(['themes', themeName])] = groupId;
  }
  return Object.freeze({
    groups: Object.freeze(groups.map(group => Object.freeze(group))),
    assignments: Object.freeze({ ...assignments }),
  });
}
