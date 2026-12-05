function fileStem(value) {
  return String(value || '').replace(/\\.jsonl$/i, '');
}

function ownerMatches(resource, entry) {
  const owner = String(resource.characterId ?? resource.owner ?? '');
  const avatar = String(entry.avatar || '');
  const avatarStem = avatar.replace(/\\.[^.]+$/, '');
  const characterName = String(entry.characterName || '');
  return Boolean(owner && [characterName, avatar, avatarStem].filter(Boolean).includes(owner));
}

export function resolveOrganizerContentScopeState({
  category,
  resources = [],
  visibleResources = resources,
  selected = new Set(),
  inventory = null,
} = {}) {
  const module = category === 'chats' ? 'chat' : category === 'themes' ? 'theme' : category === 'backgrounds' ? 'backgrounds' : '';
  if (category !== 'chats') return { module, entries: [], filtered: [], selected: new Set() };

  const catalog = (inventory?.resources || []).filter(resource => resource.adapter === 'chat' && !resource.group);
  const resolveEntry = item => {
    const fileName = fileStem(item.fileName || (item.chatName ? item.chatName + '.jsonl' : ''));
    if (!fileName) return null;
    if (!inventory) return { ...item, key: item.key, uiKey: item.key };
    const matches = catalog.filter(resource => {
      const candidateFile = fileStem(resource.fileName || resource.relative?.split('/').at(-1) || '');
      return candidateFile === fileName && ownerMatches(resource, item);
    });
    // A filename alone is not an identity. Ambiguous or ownerless matches are excluded.
    if (matches.length !== 1) return null;
    const resource = matches[0];
    return {
      ...item,
      key: resource.id,
      uiKey: item.key,
      resourceId: resource.id,
      label: String(item.characterName || item.avatar || '角色') + ' · ' + fileName,
    };
  };

  const entries = resources.map(resolveEntry).filter(Boolean);
  const filtered = visibleResources.map(resolveEntry).filter(Boolean);
  const selectedIds = new Set(entries.filter(item => selected.has(item.uiKey)).map(item => item.key));
  return { module, entries, filtered, selected: selectedIds };
}
