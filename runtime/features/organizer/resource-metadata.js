// Presentation only. Do not use last-message timestamps as file modification dates.
const NAME_ORDER = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function resourceFileSize(item) {
  if (typeof item?.sizeBytes === 'number' && Number.isFinite(item.sizeBytes) && item.sizeBytes >= 0) return item.sizeBytes;
  // Existing chat catalog exposes human-readable sizes. Compare their stated
  // units, not the text lexicographically. A unitless string is not evidence.
  const match = String(item?.fileSize ?? '').trim().match(/^(\d+(?:\.\d+)?)\s*(B|bytes?|KB|KiB|MB|MiB|GB|GiB|TB|TiB)$/i);
  if (!match) return null;
  const unit = match[2].toLowerCase();
  const power = { b:0, byte:0, bytes:0, kb:1, kib:1, mb:2, mib:2, gb:3, gib:3, tb:4, tib:4 }[unit];
  const bytes = Number(match[1]) * 1024 ** power;
  return Number.isFinite(bytes) ? bytes : null;
}
function knownTime(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && Number.isFinite(new Date(value).getTime()) ? value : null;
}
function sortValue(item, field) {
  if (field === 'name') return String(item?.label || item?.chatName || item?.value || '').trim() || null;
  if (field === 'size') return resourceFileSize(item);
  if (field === 'modified') return knownTime(item?.modifiedAt);
  if (field === 'imported') return knownTime(item?.importedAt);
  return null;
}
export function hasResourceSortValues(entries, field) {
  return Array.isArray(entries) && entries.some(item => sortValue(item, field) !== null);
}
export function sortResourceRows(entries, field = 'native', direction = 'asc') {
  if (field === 'native') return [...entries];
  const sign = direction === 'desc' ? -1 : 1;
  return entries.map((item, index) => ({ item, index, value: sortValue(item, field) }))
    .sort((a, b) => {
      if (a.value === null) return b.value === null ? a.index - b.index : 1;
      if (b.value === null) return -1;
      const order = field === 'name' ? NAME_ORDER.compare(a.value, b.value) : a.value - b.value;
      return sign * order || a.index - b.index;
    }).map(row => row.item);
}
export function resourceMetadataText(item) {
  const parts = [];
  const imported = knownTime(item?.importedAt);
  const modified = knownTime(item?.modifiedAt);
  if (imported !== null) parts.push('导入：' + new Date(imported).toLocaleString());
  if (modified !== null) parts.push('修改：' + new Date(modified).toLocaleString());
  if (resourceFileSize(item) !== null) {
    parts.push('大小：' + (String(item.fileSize || '').trim() || String(item.sizeBytes) + ' B'));
  }
  return parts.join(' · ') || '暂无可用文件元数据';
}
