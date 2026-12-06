const QUICK_GROUP_KEY = 'tle.quickGroups.v2';
const QUICK_GROUP_LEGACY_KEY = 'tle.quickGroups.v1';
const REASONING_CACHE_KEY = 'tle.sidebarInfo.reasoningFormat.v1';
const CATALOG_MODULES = Object.freeze([
  Object.freeze({ id: 'preset', title: '当前预设', jump: true }),
  Object.freeze({ id: 'api', title: 'API 连接与模型', jump: true }),
  Object.freeze({ id: 'reasoning', title: '当前推理格式', jump: true }),
  Object.freeze({ id: 'worldInfo', title: '全局世界书', jump: true }),
  Object.freeze({ id: 'theme', title: '当前 UI 主题', jump: true }),
  Object.freeze({ id: 'character', title: '当前角色', jump: true }),
  Object.freeze({ id: 'persona', title: '当前User身份', jump: true }),
]);
const GROUP_MODULES = Object.freeze([
  ...CATALOG_MODULES,
  Object.freeze({ id: 'backgrounds', title: '背景图片' }),
]);
const NATIVE_SELECTS = new Set([
  'settings_preset_openai', 'connection_profiles', 'world_info', 'themes', 'reasoning_select',
]);

function fail(message) {
  return new Error('[TLE Resource Catalog] ' + message);
}
function cleanGroupList(value) {
  return Array.isArray(value)
    ? value.filter(group => group && typeof group.id === 'string' && typeof group.name === 'string')
      .map(group => ({
        id: group.id,
        name: group.name,
        keyword: typeof group.keyword === 'string' ? group.keyword : '',
        icon: typeof group.icon === 'string' ? group.icon.trim() : '',
        collapsed: group.collapsed === true,
      }))
    : [];
}
function emptyGroups() {
  const groupsByModule = Object.create(null);
  const assignments = Object.create(null);
  for (const item of GROUP_MODULES) {
    groupsByModule[item.id] = [];
    assignments[item.id] = Object.create(null);
  }
  return { schema: 2, groupsByModule, assignments, migrationRequired: false };
}
function normalizeGroups(raw) {
  const result = emptyGroups();
  if (!raw || raw.schema !== 2 || !raw.groupsByModule || typeof raw.groupsByModule !== 'object') return result;
  for (const item of GROUP_MODULES) {
    const groups = cleanGroupList(raw.groupsByModule[item.id]);
    const ids = new Set();
    const names = new Set();
    for (const group of groups) {
      const name = group.name.trim().toLocaleLowerCase();
      if (!group.id || !group.name.trim() || ids.has(group.id) || names.has(name)) {
        throw fail('「' + item.title + '」存在重复或空白的分组名称 / ID。');
      }
      group.name = group.name.trim();
      ids.add(group.id);
      names.add(name);
    }
    result.groupsByModule[item.id] = groups;
    const rawMap = raw.assignments?.[item.id];
    if (rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)) {
      for (const [key, groupId] of Object.entries(rawMap)) {
        if (typeof key === 'string' && ids.has(groupId)) result.assignments[item.id][key] = groupId;
      }
    }
  }
  return result;
}

export function createResourceCatalogService(options = {}) {
  const hostAdapter = options.hostAdapter || null;
  const hostWindow = options.hostWindow || hostAdapter?.hostWindow || null;
  const hostDocument = options.hostDocument || hostAdapter?.hostDocument || null;
  const nativeNavigation = options.nativeNavigation || null;
  let destroyed = false;
  let worldInfoCatalogMeta = Object.freeze({ totalCharacters: 0, unloadedCount: 0, unloadedIndices: [] });
  let reasoningQueue = Promise.resolve();

  function assertAlive() {
    if (destroyed) throw fail('Service 已销毁。');
  }
  function assertSignal(signal) {
    assertAlive();
    if (signal?.aborted) throw fail('模块操作已取消。');
  }
  function requireHost() {
    assertAlive();
    if (!hostAdapter || !hostWindow || !hostDocument) {
      const error = fail('当前没有可用的 ST/TT Host Adapter。');
      error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
      error.capability = 'resource-catalog';
      throw error;
    }
  }
  function context() {
    requireHost();
    return hostAdapter.getContext();
  }
  function quickSelect(id) {
    if (!NATIVE_SELECTS.has(id) && !/model/i.test(String(id || ''))) return null;
    const select = hostDocument.getElementById(id);
    if (!select || select.tagName !== 'SELECT') return null;
    if (/model/i.test(id) && !hostDocument.querySelector('#rm_api_block')?.contains(select)) return null;
    return select;
  }
  function quickSelectItems(id, section = '') {
    const select = quickSelect(id);
    if (!select) return [];
    return [...select.options].filter(option => !option.hidden).map(option => ({
      key: JSON.stringify([id, option.value]),
      value: option.value,
      selectId: id,
      label: option.textContent.trim() || '（未选择）',
      section: section || option.parentElement?.label || '',
      selected: option.selected,
      disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
      multiple: select.multiple,
    }));
  }
  function quickModelSelects() {
    const root = hostDocument.querySelector('#rm_api_block');
    if (!root) return [];
    return [...root.querySelectorAll('select[id]')].filter(select => {
      if (!/model/i.test(select.id)) return false;
      for (let node = select; node && node !== root; node = node.parentElement) {
        if (node.hidden || hostWindow.getComputedStyle(node).display === 'none') return false;
      }
      return true;
    });
  }
  function currentReasoningName() {
    try {
      const power = context().powerUserSettings || hostAdapter.getPowerUserSettings?.();
      return typeof power?.reasoning?.name === 'string' ? power.reasoning.name.trim() : '';
    } catch { return ''; }
  }
  function rememberReasoningFormat(value) {
    const normalized = String(value || '').trim();
    if (!normalized) return '';
    try { hostWindow.localStorage.setItem(REASONING_CACHE_KEY, normalized); } catch {}
    return normalized;
  }
  function readReasoningFormat() {
    const select = quickSelect('reasoning_select');
    const current = select?.selectedOptions?.[0]?.textContent?.trim() || select?.value?.trim() || '';
    if (current) return current;
    const active = currentReasoningName();
    if (active) return active;
    try { return String(hostWindow.localStorage.getItem(REASONING_CACHE_KEY) || '').trim(); } catch { return ''; }
  }
  function quickThemeItems() {
    const select = quickSelect('themes');
    if (!select) return [];
    const active = String(hostAdapter.getActiveTheme?.() || '').trim();
    const hasActive = [...select.options].some(option => option.value === active);
    return [...select.options].filter(option => Boolean(option.value)).map(option => ({
      key: JSON.stringify(['themes', option.value]),
      value: option.value,
      selectId: 'themes',
      label: option.textContent.trim() || option.value,
      section: '',
      selected: hasActive ? option.value === active : option.selected,
      disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
      multiple: false,
    }));
  }
  function quickReasoningItems() {
    const select = quickSelect('reasoning_select');
    if (!select) return [];
    const active = currentReasoningName();
    return [...select.options].filter(option => Boolean(option.value)).map(option => ({
      key: JSON.stringify(['reasoning_select', option.value]),
      value: option.value,
      selectId: 'reasoning_select',
      label: option.textContent.trim() || option.value,
      section: '',
      selected: active ? option.value === active || option.textContent.trim() === active : option.selected,
      disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
      multiple: false,
    }));
  }
  function quickWorldInfoSelectItems() {
    return quickSelectItems('world_info').map(item => ({
      ...item,
      legacyKey: item.key,
      key: JSON.stringify(['world_info', item.label]),
      resourceName: item.label,
      selectValue: item.value,
    }));
  }
  function quickThumbnailUrl(type, file, hostContext) {
    try { return hostAdapter.getThumbnailUrl?.(type, file, hostContext) || ''; }
    catch { return ''; }
  }
  async function waitForSelect(id, signal, timeoutMs = 1200) {
    assertSignal(signal);
    if (quickSelect(id)) return true;
    const MutationObserverCtor = hostWindow.MutationObserver;
    if (typeof MutationObserverCtor !== 'function') return false;
    return await new Promise(resolve => {
      let settled = false;
      let timer = 0;
      const observer = new MutationObserverCtor(() => {
        if (quickSelect(id)) finish(true);
      });
      const finish = value => {
        if (settled) return;
        settled = true;
        observer.disconnect();
        if (timer) hostWindow.clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        resolve(value);
      };
      const onAbort = () => finish(false);
      observer.observe(hostDocument.body || hostDocument.documentElement, { childList: true, subtree: true });
      signal?.addEventListener('abort', onAbort, { once: true });
      timer = hostWindow.setTimeout(() => finish(Boolean(quickSelect(id))), timeoutMs);
    });
  }
  async function withReasoningControl(action, signal) {
    const task = reasoningQueue.then(async () => {
      assertSignal(signal);
      let select = quickSelect('reasoning_select');
      let disclosure = null;
      let wasOpen = true;
      try {
        if (!select && nativeNavigation?.openPanel) {
          nativeNavigation.openPanel('reasoning', { signal });
          const panel = hostDocument.querySelector('#AdvancedFormatting, #advanced_formatting');
          disclosure = [...(panel?.querySelectorAll('details') || [])].find(item => {
            const summary = item.querySelector(':scope > summary');
            return /reasoning\\s*format|推理.{0,8}格式/i.test(
              (summary?.getAttribute('data-i18n') || '') + ' ' + (summary?.textContent || ''));
          });
          wasOpen = disclosure?.open === true;
          if (disclosure && !wasOpen) disclosure.open = true;
          await waitForSelect('reasoning_select', signal, 2500);
        }
        assertSignal(signal);
        select = quickSelect('reasoning_select');
        if (!select) return null;
        const result = await action(select);
        assertSignal(signal);
        return result;
      } finally {
        if (disclosure && !wasOpen) disclosure.open = false;
      }
    });
    reasoningQueue = task.catch(() => {});
    return await task;
  }
  function buildWorldInfoCatalog(worldNames, hostContext, worldInfo, selectedWorldInfo, worldInfoSelect) {
    const names = [...new Set((Array.isArray(worldNames) ? worldNames : [])
      .map(value => String(value || '').trim()).filter(Boolean))];
    const options = worldInfoSelect ? [...worldInfoSelect.options] : [];
    const optionValues = new Map(options.map(option => [String(option.textContent || '').trim(), String(option.value)]));
    const globalNames = new Set([
      ...(Array.isArray(selectedWorldInfo) ? selectedWorldInfo : []),
      ...(Array.isArray(worldInfo?.globalSelect) ? worldInfo.globalSelect : []),
    ].map(value => String(value || '').trim()).filter(Boolean));
    const characters = Array.isArray(hostContext?.characters) ? hostContext.characters : [];
    const currentByFilename = new Map();
    const primaryByBook = new Map(names.map(name => [name, new Set()]));
    const extraByBook = new Map(names.map(name => [name, new Set()]));
    const orphanByBook = new Map(names.map(name => [name, new Set()]));
    const unloadedIndices = [];

    for (const [index, character] of characters.entries()) {
      const avatar = String(character?.avatar || '').trim();
      const filename = avatar.replace(/\.[^/.]+$/, '');
      if (filename) currentByFilename.set(filename, character);
      if (character?.shallow === true) { unloadedIndices.push(index); continue; }
      const primary = String(character?.data?.extensions?.world || character?.json_data?.extensions?.world || '').trim();
      if (primary && primaryByBook.has(primary)) {
        primaryByBook.get(primary).add(String(character?.name || avatar || filename).trim());
      }
    }
    for (const record of Array.isArray(worldInfo?.charLore) ? worldInfo.charLore : []) {
      const ownerName = String(record?.name || '').trim();
      if (!ownerName) continue;
      const currentOwner = currentByFilename.get(ownerName);
      for (const rawBook of Array.isArray(record?.extraBooks) ? record.extraBooks : []) {
        const bookName = String(rawBook || '').trim();
        if (!extraByBook.has(bookName)) continue;
        (currentOwner ? extraByBook : orphanByBook).get(bookName).add(
          currentOwner ? String(currentOwner.name || currentOwner.avatar || ownerName).trim() : ownerName);
      }
    }
    const entries = names.map((name, index) => {
      const primary = [...(primaryByBook.get(name) || [])];
      const extra = [...(extraByBook.get(name) || [])];
      const orphan = [...(orphanByBook.get(name) || [])];
      const global = globalNames.has(name);
      const bound = primary.length > 0 || extra.length > 0;
      let statusLabel = '未绑定';
      let statusTone = 'neutral';
      if (orphan.length && !bound && unloadedIndices.length === 0) {
        statusLabel = '疑似孤儿'; statusTone = 'orphan';
      } else if (orphan.length && bound) {
        statusLabel = '含遗留关联'; statusTone = 'warning';
      } else if (unloadedIndices.length) {
        statusLabel = bound ? '已绑定 · 部分扫描' : '待核对'; statusTone = 'pending';
      } else if (bound) {
        statusLabel = '已绑定'; statusTone = 'linked';
      }
      const details = [];
      if (global) details.push('全局启用');
      if (primary.length) details.push('主要绑定：' + primary.join('、'));
      if (extra.length) details.push('额外绑定：' + extra.join('、'));
      if (orphan.length) details.push('遗留角色绑定：' + orphan.join('、'));
      if (unloadedIndices.length) details.push('尚有 ' + unloadedIndices.length + ' 张角色卡未加载，绑定状态待核对');
      if (!details.length) details.push('未发现全局启用或角色卡绑定；可能是独立世界书，也可能是删除角色卡后遗留，请人工核对');
      const optionValue = optionValues.get(name) ?? String(index);
      const detail = details.join(' · ');
      return {
        key: JSON.stringify(['world_info', name]),
        legacyKey: JSON.stringify(['world_info', optionValue]),
        value: name,
        selectValue: optionValue,
        selectId: 'world_info',
        label: name,
        detail,
        search: [name, detail, statusLabel].join(' '),
        selected: global,
        disabled: false,
        multiple: true,
        statusLabel,
        statusTone,
        binding: { global, bound, primary, extra, orphan },
      };
    });
    return {
      entries,
      meta: Object.freeze({ totalCharacters: characters.length, unloadedCount: unloadedIndices.length, unloadedIndices: Object.freeze(unloadedIndices) }),
    };
  }

  function readThemeManagerSource() {
    requireHost();
    const storage = hostWindow.localStorage;
    const groupKey = '__ThemeManagerLite_groups_v2';
    const legacyFavKey = '__ThemeManagerLite_favs';
    const legacyIconKey = '__ThemeManagerLite_icon';
    let stored;
    try { stored = storage.getItem(groupKey); }
    catch (error) { throw fail('无法读取主题管理分组存储：' + (error?.message || error)); }
    if (stored !== null) {
      try { return JSON.parse(stored); }
      catch (error) { throw fail('主题管理 v2 分组数据不是有效 JSON：' + (error?.message || error)); }
    }
    let legacyText;
    try { legacyText = storage.getItem(legacyFavKey); }
    catch (error) { throw fail('无法读取主题管理旧版标记：' + (error?.message || error)); }
    if (legacyText !== null) {
      let names;
      try { names = JSON.parse(legacyText); }
      catch (error) { throw fail('主题管理旧版标记不是有效 JSON：' + (error?.message || error)); }
      if (!Array.isArray(names) || names.some(name => typeof name !== 'string')) {
        throw fail('主题管理旧版标记数据格式错误。');
      }
      let icon = '★';
      try { icon = storage.getItem(legacyIconKey) || '★'; } catch {}
      const map = Object.create(null);
      names.filter(Boolean).forEach(name => { map[name] = 'legacy'; });
      return {
        version: 2, enabled: true,
        groups: names.length ? [{ id: 'legacy', name: '已标记', icon, keyword: '', collapsed: false }] : [],
        map,
      };
    }
    throw fail('没有找到 Theme Manager Lite 本机分组数据。请先运行该脚本，或先在它的分组管理中建立分组。');
  }

  function readGroups() {
    requireHost();
    try {
      const current = JSON.parse(hostWindow.localStorage.getItem(QUICK_GROUP_KEY) || 'null');
      if (current?.schema === 2 && current.groupsByModule && typeof current.groupsByModule === 'object') {
        return normalizeGroups(current);
      }
    } catch {}
    try {
      const legacy = JSON.parse(hostWindow.localStorage.getItem(QUICK_GROUP_LEGACY_KEY) || '{}');
      const legacyGroups = cleanGroupList(legacy.groups);
      const legacyAssignments = legacy.assignments && typeof legacy.assignments === 'object' ? legacy.assignments : {};
      const migrated = emptyGroups();
      const used = new Set();
      for (const item of GROUP_MODULES) {
        const map = legacyAssignments[item.id] && typeof legacyAssignments[item.id] === 'object'
          ? { ...legacyAssignments[item.id] } : Object.create(null);
        const assigned = new Set(Object.values(map).filter(value => typeof value === 'string' && value));
        migrated.groupsByModule[item.id] = legacyGroups.filter(group => assigned.has(group.id)).map(group => ({ ...group }));
        for (const group of migrated.groupsByModule[item.id]) used.add(group.id);
        const valid = new Set(migrated.groupsByModule[item.id].map(group => group.id));
        migrated.assignments[item.id] = Object.fromEntries(Object.entries(map).filter(([, value]) => valid.has(value)));
      }
      const orphaned = legacyGroups.filter(group => !used.has(group.id));
      if (orphaned.length) {
        const existing = new Set(migrated.groupsByModule.preset.map(group => group.id));
        for (const group of orphaned) if (!existing.has(group.id)) migrated.groupsByModule.preset.push({ ...group });
      }
      migrated.migrationRequired = legacyGroups.length > 0 || Object.keys(legacyAssignments).length > 0;
      return migrated;
    } catch {
      return emptyGroups();
    }
  }
  function saveGroups(data) {
    requireHost();
    const normalized = normalizeGroups({ schema: 2, groupsByModule: data?.groupsByModule || {}, assignments: data?.assignments || {} });
    hostWindow.localStorage.setItem(QUICK_GROUP_KEY, JSON.stringify({
      schema: 2,
      groupsByModule: normalized.groupsByModule,
      assignments: normalized.assignments,
    }));
    return normalized;
  }
  function groupsFor(data, moduleId) {
    return Array.isArray(data?.groupsByModule?.[moduleId]) ? data.groupsByModule[moduleId] : [];
  }
  function assignmentFor(data, moduleId, key, legacyKey = '') {
    const groups = groupsFor(data, moduleId);
    const map = data?.assignments?.[moduleId] || {};
    const id = map[key] || (legacyKey ? map[legacyKey] : '');
    return groups.some(group => group.id === id) ? id : '';
  }
  function setAssignment(data, moduleId, key, groupId) {
    if (!GROUP_MODULES.some(item => item.id === moduleId)) throw fail('未知资源分类：' + moduleId);
    if (typeof key !== 'string' || !key) throw fail('资源归属 key 无效。');
    const next = normalizeGroups({ schema: 2, groupsByModule: data?.groupsByModule || {}, assignments: data?.assignments || {} });
    const groups = groupsFor(next, moduleId);
    if (groupId && !groups.some(group => group.id === groupId)) throw fail('目标分组不存在。');
    if (groupId) next.assignments[moduleId][key] = groupId;
    else delete next.assignments[moduleId][key];
    return next;
  }
  function deleteGroups(data, moduleId, groupIds) {
    if (!GROUP_MODULES.some(item => item.id === moduleId)) throw fail('未知资源分类：' + moduleId);
    if (!Array.isArray(groupIds)) throw fail('待删除分组列表格式错误。');
    const ids = new Set(groupIds.filter(id => typeof id === 'string' && id));
    const next = normalizeGroups({
      schema: 2,
      groupsByModule: data?.groupsByModule || {},
      assignments: data?.assignments || {},
    });
    const current = next.groupsByModule[moduleId];
    const removed = current.filter(group => ids.has(group.id));
    const removedIds = new Set(removed.map(group => group.id));
    let ungroupedCount = 0;
    for (const [key, assigned] of Object.entries(next.assignments[moduleId])) {
      if (removedIds.has(assigned)) {
        delete next.assignments[moduleId][key];
        ungroupedCount++;
      }
    }
    next.groupsByModule[moduleId] = current.filter(group => !removedIds.has(group.id));
    return Object.freeze({
      data: next,
      deletedGroups: Object.freeze(removed.map(group => Object.freeze({ ...group }))),
      ungroupedCount,
    });
  }

  function inferGroupPrefix(label) {
    const text = String(label || '').trim();
    if (!text) return '';
    const bracketPatterns = [
      /^\\[([^\\]]{1,32})\\]\\s*/u,
      /^【([^】]{1,32})】\\s*/u,
      /^（([^）]{1,32})）\\s*/u,
      /^\\(([^)]{1,32})\\)\\s*/u,
      /^《([^》]{1,32})》\\s*/u,
      /^「([^」]{1,32})」\\s*/u,
      /^『([^』]{1,32})』\\s*/u,
    ];
    for (const pattern of bracketPatterns) {
      const match = text.match(pattern);
      const prefix = match?.[1]?.trim();
      if (prefix) return prefix;
    }
    const match = text.match(/^(.{2,28}?)(?=[\\s\\-‐‑‒–—_＿|｜:：/／·•])/u);
    const prefix = match?.[1]?.trim() || '';
    if (Array.from(prefix).length < 2 || /^\\d+$/u.test(prefix)) return '';
    return prefix;
  }

  function stableAutoGroupId(name, existingIds) {
    const normalized = String(name || '').toLocaleLowerCase();
    let hash = 2166136261;
    for (const character of normalized) {
      hash ^= character.codePointAt(0);
      hash = Math.imul(hash, 16777619);
    }
    const base = 'auto-' + (hash >>> 0).toString(36);
    let candidate = base;
    let suffix = 2;
    while (existingIds.has(candidate)) candidate = base + '-' + suffix++;
    return candidate;
  }

  function autoGroup(data, moduleId, entries) {
    if (!GROUP_MODULES.some(item => item.id === moduleId)) throw fail('未知资源分类：' + moduleId);
    if (!Array.isArray(entries)) throw fail('自动分组资源列表格式错误。');
    const next = normalizeGroups({
      schema: 2,
      groupsByModule: data?.groupsByModule || {},
      assignments: data?.assignments || {},
    });
    const groups = next.groupsByModule[moduleId];
    const assignments = next.assignments[moduleId];
    const catalog = entries.map(item => ({
      key: typeof item?.key === 'string' ? item.key : '',
      label: String(item?.label || item?.value || item?.fileName || '').trim(),
    })).filter(item => item.key && item.label);
    let keywordMoved = 0;
    let preserved = 0;
    let skipped = 0;

    // Keyword rules run first in the user's group order. Existing assignments
    // are immutable here, so manual grouping always wins over automation.
    for (const group of groups) {
      const keyword = String(group.keyword || '').trim().toLocaleLowerCase();
      if (!keyword) continue;
      for (const entry of catalog) {
        if (assignments[entry.key]) continue;
        if (entry.label.toLocaleLowerCase().includes(keyword)) {
          assignments[entry.key] = group.id;
          keywordMoved++;
        }
      }
    }

    const buckets = new Map();
    for (const entry of catalog) {
      const prefix = inferGroupPrefix(entry.label);
      if (!prefix) continue;
      const normalized = prefix.toLocaleLowerCase();
      if (!buckets.has(normalized)) buckets.set(normalized, { name: prefix, normalized, entries: [] });
      buckets.get(normalized).entries.push(entry);
    }
    const candidates = [...buckets.values()].filter(bucket => bucket.entries.length >= 2)
      .sort((a, b) => b.entries.length - a.entries.length ||
        (a.normalized < b.normalized ? -1 : a.normalized > b.normalized ? 1 : 0));
    let created = 0;
    let moved = 0;
    for (const bucket of candidates) {
      let group = groups.find(item => item.name.toLocaleLowerCase() === bucket.normalized);
      const ungrouped = bucket.entries.filter(entry => !assignments[entry.key]);
      if (!group && ungrouped.length < 2) {
        skipped += bucket.entries.length;
        continue;
      }
      if (!group) {
        const existingIds = new Set(groups.map(item => item.id));
        group = {
          id: stableAutoGroupId(bucket.name, existingIds),
          name: bucket.name,
          keyword: '',
          icon: '',
          collapsed: false,
        };
        groups.push(group);
        created++;
      }
      for (const entry of bucket.entries) {
        const assigned = assignments[entry.key];
        if (assigned) {
          preserved++;
          continue;
        }
        assignments[entry.key] = group.id;
        moved++;
      }
    }
    return Object.freeze({
      data: next,
      keywordMoved,
      prefixGroups: candidates.length,
      created,
      moved,
      preserved,
      skipped,
      changed: Boolean(keywordMoved || created || moved),
    });
  }

  function importThemeManagerGroups(data, raw) {
    if (!raw || raw.version !== 2 || !Array.isArray(raw.groups) ||
        !raw.map || typeof raw.map !== 'object' || Array.isArray(raw.map) ||
        typeof raw.enabled !== 'boolean') {
      throw fail('不是有效的 Theme Manager Lite v2 分组数据。');
    }
    const ids = new Set();
    const names = new Set();
    const groups = raw.groups.map(group => {
      if (!group || typeof group.id !== 'string' || !group.id ||
          typeof group.name !== 'string' || !group.name.trim() ||
          ids.has(group.id) || names.has(group.name.trim().toLocaleLowerCase())) {
        throw fail('Theme Manager Lite 分组名称或 ID 无效、重复。');
      }
      if (group.icon !== undefined && typeof group.icon !== 'string') throw fail('Theme Manager Lite 分组图标格式错误。');
      if (group.keyword !== undefined && typeof group.keyword !== 'string') throw fail('Theme Manager Lite 分组关键词格式错误。');
      ids.add(group.id);
      names.add(group.name.trim().toLocaleLowerCase());
      return {
        id: group.id,
        name: group.name.trim(),
        keyword: typeof group.keyword === 'string' ? group.keyword : '',
        icon: typeof group.icon === 'string' ? group.icon.trim() : '',
        collapsed: group.collapsed === true,
      };
    });
    if (!groups.length) throw fail('Theme Manager Lite v2 中没有可导入的主题分组。');
    const assignments = Object.create(null);
    for (const [themeName, groupId] of Object.entries(raw.map)) {
      const name = String(themeName || '').trim();
      if (!name || typeof groupId !== 'string' || !ids.has(groupId)) {
        throw fail('Theme Manager Lite 中存在无效的主题分组归属。');
      }
      assignments[JSON.stringify(['themes', name])] = groupId;
    }
    const next = normalizeGroups({
      schema: 2,
      groupsByModule: data?.groupsByModule || {},
      assignments: data?.assignments || {},
    });
    next.groupsByModule.theme = groups;
    next.assignments.theme = assignments;
    return Object.freeze({
      data: next,
      groups: Object.freeze(groups.map(group => Object.freeze({ ...group }))),
      assignmentCount: Object.keys(assignments).length,
    });
  }

  function groupSummary(data) {
    return GROUP_MODULES.map(item => {
      const groups = groupsFor(data, item.id);
      const assignments = data?.assignments?.[item.id] || {};
      return Object.freeze({
        id: item.id, title: item.title, groupCount: groups.length,
        assignedCount: Object.keys(assignments).length,
        groups: Object.freeze(groups.map(group => Object.freeze({ ...group }))),
      });
    });
  }
  function groupLabel(group) {
    const icon = typeof group?.icon === 'string' ? group.icon.trim() : '';
    return (icon ? icon + ' ' : '') + (group?.name || '');
  }

  function normalizeGroupBackup(raw) {
    requireHost();
    if (!raw || raw.schema !== 2 ||
        !raw.groupsByModule || typeof raw.groupsByModule !== 'object' || Array.isArray(raw.groupsByModule) ||
        !raw.assignments || typeof raw.assignments !== 'object' || Array.isArray(raw.assignments)) {
      throw fail('不是有效的 TLE 整理侠分组备份。');
    }
    const groupsByModule = Object.create(null);
    const assignments = Object.create(null);
    for (const item of GROUP_MODULES) {
      const rawGroups = raw.groupsByModule[item.id] ?? [];
      if (!Array.isArray(rawGroups)) throw fail('「' + item.title + '」分组列表格式错误。');
      const groups = cleanGroupList(rawGroups);
      if (groups.length !== rawGroups.length) throw fail('「' + item.title + '」包含无效分组。');
      const ids = new Set();
      const names = new Set();
      for (const group of groups) {
        const name = group.name.trim().toLocaleLowerCase();
        if (!group.id || !group.name.trim() || ids.has(group.id) || names.has(name)) {
          throw fail('「' + item.title + '」存在重复或空白的分组名称 / ID。');
        }
        ids.add(group.id);
        names.add(name);
        group.name = group.name.trim();
      }
      groupsByModule[item.id] = groups;
      const rawMap = raw.assignments[item.id] ?? {};
      if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
        throw fail('「' + item.title + '」资源归属数据格式错误。');
      }
      const map = Object.create(null);
      for (const [key, groupId] of Object.entries(rawMap)) {
        if (typeof key === 'string' && typeof groupId === 'string' && ids.has(groupId)) map[key] = groupId;
      }
      assignments[item.id] = map;
    }
    return { schema: 2, groupsByModule, assignments };
  }
  function createGroupBackup(data, { exportedAt = new Date().toISOString() } = {}) {
    const normalized = normalizeGroupBackup({
      schema: 2,
      groupsByModule: data?.groupsByModule || {},
      assignments: data?.assignments || {},
    });
    return {
      app: 'Tavern Layout Engine',
      type: 'quick-group-backup',
      schema: 2,
      exportedAt: String(exportedAt),
      groupsByModule: normalized.groupsByModule,
      assignments: normalized.assignments,
    };
  }
  function getGroupSummary() {
    requireHost();
    try {
      const raw = JSON.parse(hostWindow.localStorage.getItem(QUICK_GROUP_KEY) || 'null');
      if (!raw || raw.schema !== 2 || !raw.groupsByModule) {
        return {
          status: raw ? 'unrecognized-schema' : 'not-configured',
          groupCounts: {}, assignmentCounts: {},
        };
      }
      const groupCounts = {};
      const assignmentCounts = {};
      for (const item of GROUP_MODULES) {
        groupCounts[item.id] = Array.isArray(raw.groupsByModule[item.id]) ? raw.groupsByModule[item.id].length : 0;
        assignmentCounts[item.id] = raw.assignments?.[item.id] && typeof raw.assignments[item.id] === 'object'
          ? Object.keys(raw.assignments[item.id]).length : 0;
      }
      return {
        status: 'schema-v2', groupCounts, assignmentCounts,
        legacyV1Present: hostWindow.localStorage.getItem(QUICK_GROUP_LEGACY_KEY) !== null,
      };
    } catch {
      return { status: 'unavailable', groupCounts: {}, assignmentCounts: {} };
    }
  }


  async function quickCatalog(id, { mount = true, signal } = {}) {
    assertSignal(signal);
    requireHost();
    if (!CATALOG_MODULES.some(item => item.id === id)) return [];
    if (id === 'theme') {
      if (!quickSelect('themes') && mount) await waitForSelect('themes', signal, 2500);
      assertSignal(signal);
      return quickThemeItems();
    }
    if (id === 'reasoning') {
      const items = (await withReasoningControl(quickReasoningItems, signal)) || [];
      assertSignal(signal);
      return items;
    }
    if (id === 'worldInfo') {
      if (!quickSelect('world_info') && mount && nativeNavigation?.openPanel) {
        nativeNavigation.openPanel('worldInfo', { signal });
        await waitForSelect('world_info', signal, 1000);
      }
      assertSignal(signal);
      return quickWorldInfoSelectItems();
    }
    const hostContext = context();
    if (id === 'character') {
      const characters = Array.isArray(hostContext.characters) ? hostContext.characters : [];
      return characters.filter(character => character?.avatar).map(character => {
        const rawTags = Array.isArray(character.tags) ? character.tags
          : Array.isArray(character.data?.tags) ? character.data.tags
          : Array.isArray(character.json_data?.tags) ? character.json_data.tags : [];
        const tags = [...new Set(rawTags.map(tag => typeof tag === 'string' ? tag : String(tag?.name || ''))
          .map(tag => tag.trim()).filter(Boolean))];
        const visibleTags = tags.slice(0, 3);
        const tagLine = visibleTags.join(' · ') + (tags.length > 3 ? ' +' + (tags.length - 3) : '');
        return {
          key: character.avatar, value: character.avatar, label: character.name || character.avatar,
          detail: tagLine, search: tags.join(' '),
          avatarKind: 'character', avatarUrl: quickThumbnailUrl('avatar', character.avatar, hostContext),
          selected: hostContext.groupId == null && hostContext.characters?.[hostContext.characterId]?.avatar === character.avatar,
        };
      });
    }
    if (id === 'persona') {
      let power = hostContext.powerUserSettings || hostAdapter.getPowerUserSettings?.();
      if (!power?.personas) {
        const powerModule = await hostAdapter.importHostModule('/scripts/power-user.js');
        assertSignal(signal);
        power = powerModule?.power_user || power;
      }
      const personas = await hostAdapter.importHostModule('/scripts/personas.js');
      assertSignal(signal);
      return Object.entries(power?.personas || {}).map(([avatar, name]) => {
        const data = power?.persona_descriptions?.[avatar] || {};
        const remark = String(data.title || '').trim();
        const description = String(data.description || '');
        return {
          key: avatar, value: avatar, label: String(name || '未命名身份'),
          detail: '备注：' + (remark || '未填写'),
          search: remark + '\n' + description,
          avatarKind: 'persona', avatarUrl: quickThumbnailUrl('persona', avatar, hostContext),
          selected: personas.user_avatar === avatar,
        };
      });
    }

    const selectId = id === 'preset' ? 'settings_preset_openai' : id === 'api' ? 'connection_profiles' : '';
    if (!quickSelect(selectId) && mount && nativeNavigation?.openPanel) {
      nativeNavigation.openPanel(id, { signal });
      await waitForSelect(selectId, signal, 1000);
    }
    assertSignal(signal);
    if (id === 'api') {
      return [
        ...quickSelectItems('connection_profiles', '连接配置'),
        ...quickModelSelects().flatMap(select => quickSelectItems(select.id, '模型')),
      ];
    }
    return quickSelectItems(selectId);
  }

  async function quickManagerCatalog(id, { signal } = {}) {
    assertSignal(signal);
    if (id !== 'worldInfo') return quickCatalog(id, { mount: false, signal });
    const hostContext = context();
    let native = null;
    try { native = await hostAdapter.importHostModule('/scripts/world-info.js'); }
    catch {}
    assertSignal(signal);
    const select = quickSelect('world_info');
    const fallbackNames = select
      ? [...select.options].map(option => String(option.textContent || '').trim()).filter(Boolean)
      : [];
    const names = Array.isArray(native?.world_names) && native.world_names.length
      ? native.world_names : fallbackNames;
    const catalog = buildWorldInfoCatalog(
      names, hostContext, native?.world_info || {}, native?.selected_world_info || [], select);
    worldInfoCatalogMeta = catalog.meta;
    return catalog.entries;
  }

  async function scanWorldInfoBindings({ onProgress = null, signal } = {}) {
    assertSignal(signal);
    const initial = context();
    const characters = Array.isArray(initial.characters) ? initial.characters : [];
    const pending = characters.map((character, index) => ({
      avatar: String(character?.avatar || ''), index,
    })).filter(item => characters[item.index]?.shallow === true);
    if (pending.length && typeof initial.unshallowCharacter !== 'function') {
      throw fail('当前酒馆未提供角色卡懒加载读取接口，无法完整扫描世界书绑定。');
    }
    let loaded = 0;
    let failed = 0;
    for (let cursor = 0; cursor < pending.length; cursor++) {
      assertSignal(signal);
      const target = pending[cursor];
      const live = context();
      const liveCharacters = Array.isArray(live.characters) ? live.characters : [];
      const index = target.avatar
        ? liveCharacters.findIndex(character => character?.avatar === target.avatar && character?.shallow === true)
        : (liveCharacters[target.index]?.shallow === true ? target.index : -1);
      if (index >= 0) {
        try {
          await live.unshallowCharacter(index);
          loaded++;
        } catch (error) {
          if (signal?.aborted || error?.name === 'AbortError') throw error;
          failed++;
        }
      }
      try { onProgress?.(Object.freeze({ current: cursor + 1, total: pending.length, loaded, failed })); } catch {}
    }
    assertSignal(signal);
    const entries = await quickManagerCatalog('worldInfo', { signal });
    const meta = worldInfoCatalogMeta;
    return Object.freeze({ loaded, failed, remaining: meta.unloadedCount, meta, entries: Object.freeze([...entries]) });
  }

  async function applyQuickChoice(id, item, { signal } = {}) {
    assertSignal(signal);
    requireHost();
    if (!item || typeof item !== 'object' || typeof item.value !== 'string') throw fail('资源选项格式无效。');
    if (id === 'character') {
      const hostContext = context();
      const index = hostContext.characters?.findIndex(character => character?.avatar === item.value);
      if (index == null || index < 0 || typeof hostContext.selectCharacterById !== 'function') {
        throw fail('角色列表已变化，请刷新列表。');
      }
      await hostContext.selectCharacterById(index);
      assertSignal(signal);
      return Object.freeze({ applied: true, id, value: item.value });
    }
    if (id === 'persona') {
      const hostContext = context();
      const power = hostContext.powerUserSettings || hostAdapter.getPowerUserSettings?.();
      if (power && !Object.hasOwn(power.personas || {}, item.value)) throw fail('身份已不存在，请刷新列表。');
      const module = await hostAdapter.importHostModule('/scripts/personas.js');
      assertSignal(signal);
      if (typeof module?.setUserAvatar !== 'function') throw fail('原生 User Persona API 不可用。');
      await module.setUserAvatar(item.value);
      assertSignal(signal);
      return Object.freeze({ applied: true, id, value: item.value });
    }
    if (id === 'reasoning') {
      const result = await withReasoningControl(select => {
        const value = String(item.selectValue ?? item.value);
        const option = [...select.options].find(option => option.value === value);
        if (!option || select.disabled || option.disabled || option.parentElement?.disabled) {
          throw fail('推理格式已变化或不可用，请刷新列表。');
        }
        if (select.value !== value) {
          select.value = value;
          select.dispatchEvent(new hostWindow.Event('change', { bubbles: true }));
        }
        rememberReasoningFormat(option.textContent.trim() || option.value);
        return true;
      }, signal);
      assertSignal(signal);
      if (!result) throw fail('推理格式控件尚未挂载。');
      return Object.freeze({ applied: true, id, value: item.value });
    }
    if (id === 'theme') {
      const result = hostAdapter.withThemeControl(select => {
        const option = select && [...select.options].find(option => option.value === item.value);
        if (!option || select.disabled || option.disabled || option.parentElement?.disabled) {
          throw fail('主题已变化或控件不可用，请刷新列表。');
        }
        if (select.value !== item.value || hostAdapter.getActiveTheme?.() !== item.value) {
          select.value = item.value;
          select.dispatchEvent(new hostWindow.Event('change', { bubbles: true }));
        }
        return true;
      });
      assertSignal(signal);
      if (!result) throw fail('主题控件当前不可用；不会调用未验证的 TT 面板接口。');
      return Object.freeze({ applied: true, id, value: item.value });
    }

    const selectId = String(item.selectId || '');
    const isModel = /model/i.test(selectId) && hostDocument.querySelector('#rm_api_block')?.contains(quickSelect(selectId));
    if (!NATIVE_SELECTS.has(selectId) && !isModel) throw fail('不允许修改未登记的原生选择器：' + selectId);
    const select = quickSelect(selectId);
    const value = String(item.selectValue ?? item.value);
    const option = select && [...select.options].find(option => option.value === value);
    if (!option || select.disabled || option.disabled || option.parentElement?.disabled) {
      throw fail('选项已变化或不可用，请刷新列表。');
    }
    if (select.multiple) option.selected = !option.selected;
    else {
      if (select.value === value) return Object.freeze({ applied: false, id, value });
      select.value = value;
    }
    select.dispatchEvent(new hostWindow.Event('change', { bubbles: true }));
    assertSignal(signal);
    return Object.freeze({ applied: true, id, value });
  }

  return Object.freeze({
    createModuleView({ id, signal } = {}) {
      assertAlive();
      const ownerId = String(id || '').trim();
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail('无效模块 ID。');
      if (!signal || typeof signal.aborted !== 'boolean' || typeof signal.addEventListener !== 'function' || signal.aborted) {
        throw fail('必须绑定有效的模块 AbortSignal。');
      }
      let viewDestroyed = false;
      const onAbort = () => { viewDestroyed = true; };
      const assertActive = () => {
        if (destroyed || viewDestroyed || signal.aborted) throw fail('模块服务引用已失效：' + ownerId);
      };
      const view = Object.freeze({
        list(id, options = {}) { assertActive(); return quickCatalog(String(id || ''), { ...options, signal }); },
        listForManagement(id) { assertActive(); return quickManagerCatalog(String(id || ''), { signal }); },
        readThemeManagerSource() {
          assertActive();
          if (ownerId !== 'organizer') throw fail('只有 Organizer 模块可以读取 Theme Manager Lite 分组来源。');
          return readThemeManagerSource();
        },
        scanWorldInfo(options = {}) { assertActive(); return scanWorldInfoBindings({ ...options, signal }); },
        apply(id, item) { assertActive(); return applyQuickChoice(String(id || ''), item, { signal }); },
        listModules() { assertActive(); return CATALOG_MODULES; },
        listGroupModules() { assertActive(); return GROUP_MODULES; },
        getWorldInfoMeta() { assertActive(); return worldInfoCatalogMeta; },
        readGroups() { assertActive(); return readGroups(); },
        saveGroups(data) { assertActive(); return saveGroups(data); },
        normalizeGroupBackup(raw) { assertActive(); return normalizeGroupBackup(raw); },
        createGroupBackup(data, options) { assertActive(); return createGroupBackup(data, options); },
        getGroupSummary() { assertActive(); return getGroupSummary(); },
        groupsFor(data, moduleId) { assertActive(); return groupsFor(data, moduleId); },
        assignmentFor(data, moduleId, key, legacyKey) { assertActive(); return assignmentFor(data, moduleId, key, legacyKey); },
        setAssignment(data, moduleId, key, groupId) { assertActive(); return setAssignment(data, moduleId, key, groupId); },
        deleteGroups(data, moduleId, groupIds) { assertActive(); return deleteGroups(data, moduleId, groupIds); },
        autoGroup(data, moduleId, entries) { assertActive(); return autoGroup(data, moduleId, entries); },
        importThemeManagerGroups(data, raw) { assertActive(); return importThemeManagerGroups(data, raw); },
        groupSummary(data) { assertActive(); return groupSummary(data); },
        groupLabel(group) { assertActive(); return groupLabel(group); },
        getReasoningFormat() { assertActive(); return readReasoningFormat(); },
        destroy() {
          if (viewDestroyed) return false;
          viewDestroyed = true;
          signal.removeEventListener('abort', onAbort);
          return true;
        },
      });
      signal.addEventListener('abort', onAbort, { once: true });
      return view;
    },
    destroy() { if (destroyed) return false; destroyed = true; return true; },
  });
}
