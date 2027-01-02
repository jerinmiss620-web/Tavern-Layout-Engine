import { createPresetSchemeService } from './preset-scheme-service.js';
import { createTransitionCoordinator, normalizeBindings, renamePresetBinding, resourceIdentity, setBinding } from './preset-reasoning.js';

const QUICK_GROUP_KEY = 'tle.quickGroups.v2';
const QUICK_GROUP_LEGACY_KEY = 'tle.quickGroups.v1';
const REASONING_CACHE_KEY = 'tle.sidebarInfo.reasoningFormat.v1';
const PRESET_BINDINGS_KEY = 'tle.presetReasoningBindings.v1';
// Reusable prompt-entry schemes are independent from per-preset reasoning-format bindings.
const PROMPT_ENTRY_SCHEMES_KEY = 'tle.presetPromptEntrySchemes.v1';
const LAST_PROMPT_SCHEME_KEY = 'tle.presetPromptEntryLastApplied.v1';
const COMPANION_KEY = 'tle.companion.v1';
const PRESET_SELECT_ID = 'settings_preset_openai';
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
      // Theme Manager Lite treats group names as case-sensitive. Preserve that
      // contract through the final TLE save/read normalization, not only in
      // the source converter; otherwise "Favorites" and "favorites" pass
      // conversion but are rejected when the imported groups are persisted.
      const normalizedName = group.name.trim();
      const duplicateKey = item.id === 'theme'
        ? normalizedName
        : normalizedName.toLocaleLowerCase();
      if (!group.id || !normalizedName || ids.has(group.id) || names.has(duplicateKey)) {
        throw fail('「' + item.title + '」存在重复或空白的分组名称 / ID。');
      }
      group.name = normalizedName;
      ids.add(group.id);
      names.add(duplicateKey);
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
  let characterDirectoryMeta = Object.freeze({ tagsAvailable: false, tags: [], canEditMembership: false });
  let reasoningQueue = Promise.resolve();
  let lastKnownReasoningFormat = '';
  let presetBindingsEnabled = 0;
  let presetEventCleanup = null;
  let presetReasoningCoordinator = null;
  let presetBindingQueue = Promise.resolve();
  let promptEntrySchemeApplier = null;
  let promptPresetRenamed = null;
  // Tiny display-only ledger, independent of the saved snapshots. Loaded once
  // per Core lifetime; ordinary settings changes never read or write this key.
  let lastPromptSchemes = null;
  function readLastPromptSchemes() {
    if (lastPromptSchemes) return lastPromptSchemes;
    lastPromptSchemes = new Map();
    try {
      const raw = JSON.parse(hostWindow.localStorage.getItem(LAST_PROMPT_SCHEME_KEY) || '{}');
      for (const [name, item] of Object.entries(raw || {})) {
        if (name && typeof item?.name === 'string' && item.name && (item.id === null || typeof item.id === 'string')) {
          lastPromptSchemes.set(name, { id: item.id, name: item.name });
        }
      }
    } catch {}
    return lastPromptSchemes;
  }
  const presetSchemes = createPresetSchemeService(options.onError);
  function notifyPromptSchemeDisplay() {
    if (presetSchemes.notify()) return;
    // Older information-station packages subscribe through their root element.
    const station = hostDocument?.querySelector('[data-tle-owner="information-station"]');
    if (station) station.dispatchEvent(new hostWindow.Event('tle-preset-scheme-change'));
  }
  function persistLastPromptSchemes(next) {
    try { hostWindow.localStorage.setItem(LAST_PROMPT_SCHEME_KEY, JSON.stringify(Object.fromEntries(next))); }
    catch (error) {
      // The native application already succeeded. Keep the in-memory label
      // rather than reporting a false application failure or rolling it back.
      try { options.onError?.(error, { type: 'preset-scheme-last-applied' }); } catch {}
    }
    lastPromptSchemes = next;
    notifyPromptSchemeDisplay();
  }
  function getLastPromptEntryScheme(presetName) {
    const item = readLastPromptSchemes().get(String(presetName || '').trim());
    return item ? { ...item } : null;
  }
  function recordPromptEntryApplication(presetName, scheme) {
    const name = String(presetName || '').trim();
    if (!name) return;
    const item = { id: scheme?.id || null, name: scheme?.name || '自定义方案' };
    const previous = readLastPromptSchemes().get(name);
    if (previous?.id === item.id && previous.name === item.name) return;
    const next = new Map(readLastPromptSchemes());
    next.set(name, item);
    persistLastPromptSchemes(next);
  }
  function updateLastPromptScheme(id, name = null) {
    const next = new Map(readLastPromptSchemes());
    let changed = false;
    for (const [presetName, item] of next) {
      if (item.id !== id) continue;
      if (name) next.set(presetName, { id, name });
      else next.delete(presetName);
      changed = true;
    }
    if (changed) persistLastPromptSchemes(next);
  }
  let reasoningChangeSelect = null;
  let reasoningChangeHandler = null;
  let programmaticReasoningChangeDepth = 0;

  function assertAlive() {
    if (destroyed) throw fail('Service 已销毁。');
  }
  function assertSignal(signal, transitionSignal = null) {
    assertAlive();
    if (signal?.aborted || transitionSignal?.aborted) throw fail('模块操作已取消。');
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
  function currentPresetDescriptor(eventData = null) {
    const hostContext = context();
    const select = quickSelect(PRESET_SELECT_ID);
    const options = select ? [...select.options] : [];
    const eventName = eventData?.apiId === 'openai' ? String(eventData?.name || '').trim() : '';
    const eventOption = eventData?.target?.selectedOptions?.[0] || null;
    let selectedName = eventName || String(eventOption?.textContent || select?.selectedOptions?.[0]?.textContent || '').trim();
    if (!selectedName) {
      try { selectedName = String(hostContext.getPresetManager?.('openai')?.getSelectedPresetName?.() || '').trim(); } catch {}
    }
    if (!selectedName) selectedName = String(hostContext.chatCompletionSettings?.preset_settings_openai || '').trim();
    const option = eventOption
      || options.find(item => item.textContent.trim() === selectedName || item.value === selectedName)
      || select?.selectedOptions?.[0] || null;
    if (!selectedName && option && !String(option.value || '').trim()) return null;
    const label = eventName || String(option?.textContent || selectedName || '').trim();
    const identity = label && label !== '（未选择）' ? label : selectedName;
    if (!identity) return null;
    const value = String(option?.value ?? selectedName ?? identity);
    return { selectId: PRESET_SELECT_ID, value, selectValue: value, identity, label: identity, selected: true, disabled: false };
  }

  function readPresetBindings() {
    try { return normalizeBindings(JSON.parse(hostWindow.localStorage.getItem(PRESET_BINDINGS_KEY) || 'null')); }
    catch { return normalizeBindings(null); }
  }

  function normalizePromptEntrySchemeStore(raw) {
    const schemes = [];
    const ids = new Set();
    for (const item of Array.isArray(raw?.schemes) ? raw.schemes : []) {
      const id = String(item?.id || '').trim();
      const name = String(item?.name || '').trim();
      const presetIdentity = normalizePresetIdentityKey(item?.presetIdentity);
      const presetName = String(item?.presetName || '').trim();
      if (!id || ids.has(id) || !name || !presetIdentity || !presetName
        || !item?.states || typeof item.states !== 'object' || Array.isArray(item.states)) continue;
      const states = Object.create(null);
      for (const [entryId, enabled] of Object.entries(item.states)) {
        if (entryId && typeof enabled === 'boolean') states[entryId] = enabled;
      }
      if (!Object.keys(states).length) continue;
      ids.add(id);
      schemes.push({ id, name, presetIdentity, presetName, states });
    }
    const byId = new Map(schemes.map(item => [item.id, item]));
    const bindings = Object.create(null);
    if (raw?.bindings && typeof raw.bindings === 'object' && !Array.isArray(raw.bindings)) {
      for (const [rawKey, rawId] of Object.entries(raw.bindings)) {
        const key = normalizePresetIdentityKey(rawKey);
        const scheme = byId.get(String(rawId || ''));
        if (key && scheme?.presetIdentity === key) bindings[key] = scheme.id;
      }
    }
    return { schemaVersion: 1, schemes, bindings };
  }

  function normalizePresetIdentityKey(value) {
    try {
      const pair = JSON.parse(String(value || ''));
      if (!Array.isArray(pair) || pair.length !== 2 || pair[0] !== PRESET_SELECT_ID
        || typeof pair[1] !== 'string' || !pair[1].trim()) return null;
      return JSON.stringify([PRESET_SELECT_ID, pair[1].trim()]);
    } catch { return null; }
  }

  function readPromptEntrySchemeStore() {
    try {
      return normalizePromptEntrySchemeStore(
        JSON.parse(hostWindow.localStorage.getItem(PROMPT_ENTRY_SCHEMES_KEY) || 'null')
      );
    } catch { return normalizePromptEntrySchemeStore(null); }
  }

  function persistPromptEntrySchemeStore(next) {
    const normalized = normalizePromptEntrySchemeStore(next);
    const before = readPromptEntrySchemeStore();
    if (JSON.stringify(before) === JSON.stringify(normalized)) return false;
    try {
      hostWindow.localStorage.setItem(PROMPT_ENTRY_SCHEMES_KEY, JSON.stringify(normalized));
      return true;
    } catch (error) {
      throw fail('预设条目方案保存失败：' + (error?.message || error));
    }
  }

  function promptEntrySchemeCopy(item) {
    return item ? {
      id: item.id,
      name: item.name,
      presetIdentity: item.presetIdentity,
      presetName: item.presetName,
      states: { ...item.states },
    } : null;
  }

  function getPromptEntrySchemes(preset = null) {
    const key = preset == null ? null
      : resourceIdentity(typeof preset === 'string'
        ? { selectId: PRESET_SELECT_ID, identity: preset, label: preset, value: preset }
        : preset, PRESET_SELECT_ID);
    return readPromptEntrySchemeStore().schemes
      .filter(item => !key || item.presetIdentity === key)
      .map(promptEntrySchemeCopy);
  }

  function getPromptEntryScheme(id) {
    const item = readPromptEntrySchemeStore().schemes.find(entry => entry.id === String(id || ''));
    return promptEntrySchemeCopy(item);
  }

  function getPresetPromptEntryScheme(preset) {
    const key = resourceIdentity(typeof preset === 'string'
      ? { selectId: PRESET_SELECT_ID, identity: preset, label: preset, value: preset }
      : preset, PRESET_SELECT_ID);
    if (!key) return null;
    const data = readPromptEntrySchemeStore();
    const id = data.bindings[key];
    return promptEntrySchemeCopy(data.schemes.find(item => item.id === id && item.presetIdentity === key));
  }

  function findUniquePreset(preset, presets) {
    const key = resourceIdentity(preset, PRESET_SELECT_ID);
    if (!key) throw fail('预设身份无效，无法保存条目方案。');
    const matches = (Array.isArray(presets) ? presets : [])
      .filter(item => resourceIdentity(item, PRESET_SELECT_ID) === key && !item.disabled);
    if (matches.length !== 1) throw fail('当前预设不存在、重名或不可用。');
    return matches[0];
  }

  let promptEntrySchemeSequence = 0;

  function savePromptEntryScheme({ preset, name, states, id = null } = {}, signal = null) {
    return enqueuePresetBindingWrite(async () => {
      assertSignal(signal);
      const presets = await quickCatalog('preset', { mount: true, signal });
      const selectedPreset = findUniquePreset(preset, presets);
      const presetIdentity = resourceIdentity(selectedPreset, PRESET_SELECT_ID);
      const presetName = String(selectedPreset.identity || selectedPreset.label || selectedPreset.value || '').trim();
      const normalizedName = String(name || '').trim();
      if (!normalizedName) throw fail('条目方案名称不能为空。');
      if (!states || typeof states !== 'object' || Array.isArray(states)) throw fail('条目方案状态无效。');
      const cleanStates = Object.create(null);
      for (const [entryId, enabled] of Object.entries(states)) {
        if (entryId && typeof enabled === 'boolean') cleanStates[entryId] = enabled;
      }
      if (!Object.keys(cleanStates).length) throw fail('当前预设没有可保存的可切换条目。');
      const data = readPromptEntrySchemeStore();
      const existing = id ? data.schemes.find(item => item.id === String(id)) : null;
      if (id && !existing) throw fail('要更新的条目方案已不存在，请刷新后重试。');
      if (existing && existing.presetIdentity !== presetIdentity) {
        throw fail('不能将一个预设的条目方案改绑到另一个预设。');
      }
      const duplicate = data.schemes.find(item => item.presetIdentity === presetIdentity
        && item.id !== existing?.id && item.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase());
      if (duplicate) throw fail('该预设已经存在同名条目方案。');
      const schemeId = existing?.id || hostWindow.crypto?.randomUUID?.()
        || ('prompt-' + Date.now().toString(36) + '-' + (++promptEntrySchemeSequence).toString(36));
      const scheme = { id: schemeId, name: normalizedName, presetIdentity, presetName, states: cleanStates };
      data.schemes = existing
        ? data.schemes.map(item => item.id === schemeId ? scheme : item)
        : [...data.schemes, scheme];
      persistPromptEntrySchemeStore(data);
      if (existing && existing.name !== scheme.name) updateLastPromptScheme(scheme.id, scheme.name);
      return { changed: true, scheme: promptEntrySchemeCopy(scheme) };
    });
  }

  function renamePromptEntryScheme(id, name, signal = null) {
    return enqueuePresetBindingWrite(() => {
      assertSignal(signal);
      const data = readPromptEntrySchemeStore();
      const scheme = data.schemes.find(item => item.id === String(id || ''));
      if (!scheme) throw fail('要重命名的条目方案已不存在。');
      const nextName = String(name || '').trim();
      if (!nextName) throw fail('条目方案名称不能为空。');
      if (data.schemes.some(item => item.id !== scheme.id
        && item.presetIdentity === scheme.presetIdentity
        && item.name.toLocaleLowerCase() === nextName.toLocaleLowerCase())) {
        throw fail('该预设已经存在同名条目方案。');
      }
      if (scheme.name === nextName) return { changed: false, scheme: promptEntrySchemeCopy(scheme) };
      scheme.name = nextName;
      persistPromptEntrySchemeStore(data);
      updateLastPromptScheme(scheme.id, nextName);
      return { changed: true, scheme: promptEntrySchemeCopy(scheme) };
    });
  }

  function deletePromptEntryScheme(id, signal = null) {
    return enqueuePresetBindingWrite(() => {
      assertSignal(signal);
      const data = readPromptEntrySchemeStore();
      const schemeId = String(id || '');
      const before = data.schemes.length;
      data.schemes = data.schemes.filter(item => item.id !== schemeId);
      for (const [key, value] of Object.entries(data.bindings)) {
        if (value === schemeId) delete data.bindings[key];
      }
      if (data.schemes.length === before) return { changed: false };
      persistPromptEntrySchemeStore(data);
      updateLastPromptScheme(schemeId);
      return { changed: true };
    });
  }

  function setPresetPromptEntryScheme(preset, schemeId, signal = null) {
    return enqueuePresetBindingWrite(async () => {
      assertSignal(signal);
      const presets = await quickCatalog('preset', { mount: true, signal });
      const selectedPreset = findUniquePreset(preset, presets);
      const key = resourceIdentity(selectedPreset, PRESET_SELECT_ID);
      const data = readPromptEntrySchemeStore();
      if (schemeId == null || schemeId === '') {
        const changed = Object.hasOwn(data.bindings, key);
        if (changed) {
          delete data.bindings[key];
          persistPromptEntrySchemeStore(data);
        }
        return { changed, scheme: null };
      }
      const scheme = data.schemes.find(item => item.id === String(schemeId));
      if (!scheme) throw fail('所选条目方案已不存在，请刷新后重试。');
      if (scheme.presetIdentity !== key) throw fail('条目方案属于另一个预设，不能跨预设绑定。');
      const changed = data.bindings[key] !== scheme.id;
      if (changed) {
        data.bindings[key] = scheme.id;
        persistPromptEntrySchemeStore(data);
      }
      return { changed, scheme: promptEntrySchemeCopy(scheme) };
    });
  }

  function savePresetConfiguration({ preset, reasoning, name, states, id = null } = {}, signal = null) {
    return enqueuePresetBindingWrite(async () => {
      assertSignal(signal);
      const presets = await quickCatalog('preset', { mount: true, signal });
      const selectedPreset = findUniquePreset(preset, presets);
      const presetKey = resourceIdentity(selectedPreset, PRESET_SELECT_ID);
      if (resourceIdentity(currentPresetDescriptor(), PRESET_SELECT_ID) !== presetKey) {
        throw fail('当前预设已变化，请刷新后重新保存配置。');
      }

      if (!reasoning || reasoning.selectId !== 'reasoning_select') {
        throw fail('无法确认当前实际应用的推理格式，请先选择有效格式。');
      }
      const formats = await quickCatalog('reasoning', { mount: true, signal });
      assertSignal(signal);
      const reasoningKey = resourceIdentity(reasoning, 'reasoning_select');
      const selectedFormat = formats.find(item =>
        resourceIdentity(item, 'reasoning_select') === reasoningKey && item.disabled !== true);
      if (!selectedFormat) throw fail('当前推理格式不存在或不可用，请刷新后重试。');
      const reasoningSelect = quickSelect('reasoning_select');
      if (!reasoningSelect || String(reasoningSelect.value) !== String(selectedFormat.value)) {
        throw fail('保存期间当前推理格式发生变化，请重新读取后保存。');
      }
      const activeReasoningName = currentReasoningName();
      if ((activeReasoningName && activeReasoningName !== selectedFormat.label
          && activeReasoningName !== selectedFormat.value) || selectedFormat.selected !== true) {
        throw fail('当前推理格式尚未确认应用完成，请稍后重试。');
      }

      const normalizedName = String(name || '').trim();
      if (!normalizedName) throw fail('配置方案名称不能为空。');
      if (!states || typeof states !== 'object' || Array.isArray(states)) {
        throw fail('条目方案状态无效。');
      }
      const cleanStates = Object.create(null);
      for (const [entryId, enabled] of Object.entries(states)) {
        if (entryId && typeof enabled === 'boolean') cleanStates[entryId] = enabled;
      }
      if (!Object.keys(cleanStates).length) throw fail('当前预设没有可保存的可切换条目。');

      const beforeSchemes = readPromptEntrySchemeStore();
      const existing = id ? beforeSchemes.schemes.find(item => item.id === String(id)) : null;
      if (id && !existing) throw fail('要更新的条目方案已不存在，请刷新后重试。');
      if (existing && existing.presetIdentity !== presetKey) {
        throw fail('不能将一个预设的条目方案改绑到另一个预设。');
      }
      const duplicate = beforeSchemes.schemes.find(item => item.presetIdentity === presetKey
        && item.id !== existing?.id
        && item.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase());
      if (duplicate) throw fail('该预设已经存在同名配置方案。');

      const presetName = String(selectedPreset.identity || selectedPreset.label || selectedPreset.value || '').trim();
      const schemeId = existing?.id || hostWindow.crypto?.randomUUID?.()
        || ('prompt-' + Date.now().toString(36) + '-' + (++promptEntrySchemeSequence).toString(36));
      const scheme = {
        id: schemeId,
        name: normalizedName,
        presetIdentity: presetKey,
        presetName,
        states: cleanStates,
      };
      const nextSchemes = {
        ...beforeSchemes,
        schemes: existing
          ? beforeSchemes.schemes.map(item => item.id === schemeId ? scheme : item)
          : [...beforeSchemes.schemes, scheme],
      };
      const normalizedSchemes = normalizePromptEntrySchemeStore(nextSchemes);
      // Saving a scheme must not silently make it the preset default.
      // Applying a scheme and setting the preset default are separate actions.
      if (!normalizedSchemes.schemes.some(item => item.id === schemeId)) {
        throw fail('配置方案校验失败，未写入任何数据。');
      }

      const beforeBindings = readPresetBindings();
      const nextBindings = setBinding(beforeBindings, selectedPreset, selectedFormat, presets, formats);
      const bindingsChanged = JSON.stringify(beforeBindings) !== JSON.stringify(nextBindings);
      const schemesChanged = JSON.stringify(beforeSchemes) !== JSON.stringify(normalizedSchemes);

      if (resourceIdentity(currentPresetDescriptor(), PRESET_SELECT_ID) !== presetKey
        || String(quickSelect('reasoning_select')?.value || '') !== String(selectedFormat.value)) {
        throw fail('保存期间当前预设或推理格式发生变化，请重新保存。');
      }

      let previousRaw;
      try {
        previousRaw = {
          [PRESET_BINDINGS_KEY]: hostWindow.localStorage.getItem(PRESET_BINDINGS_KEY),
          [PROMPT_ENTRY_SCHEMES_KEY]: hostWindow.localStorage.getItem(PROMPT_ENTRY_SCHEMES_KEY),
        };
      } catch (error) {
        throw fail('无法读取原有预设配置，未写入任何数据：' + (error?.message || String(error)));
      }
      const written = [];
      try {
        if (bindingsChanged) {
          hostWindow.localStorage.setItem(PRESET_BINDINGS_KEY, JSON.stringify(nextBindings));
          written.push(PRESET_BINDINGS_KEY);
        }
        if (schemesChanged) {
          hostWindow.localStorage.setItem(PROMPT_ENTRY_SCHEMES_KEY, JSON.stringify(normalizedSchemes));
          written.push(PROMPT_ENTRY_SCHEMES_KEY);
        }
      } catch (error) {
        const rollbackErrors = [];
        for (const key of written.reverse()) {
          try {
            const previous = previousRaw[key];
            if (previous === null) hostWindow.localStorage.removeItem(key);
            else hostWindow.localStorage.setItem(key, previous);
          } catch (rollbackError) {
            rollbackErrors.push(rollbackError?.message || String(rollbackError));
          }
        }
        const rollbackNote = rollbackErrors.length
          ? '；回滚也未能完全完成：' + rollbackErrors.join('；')
          : '；已恢复原有配置。';
        throw fail('预设配置保存失败：' + (error?.message || String(error)) + rollbackNote);
      }

      if (existing && existing.name !== scheme.name) updateLastPromptScheme(scheme.id, scheme.name);
      return Object.freeze({
        changed: bindingsChanged || schemesChanged,
        bindingChanged: bindingsChanged,
        schemeChanged: schemesChanged,
        binding: { selectId: 'reasoning_select', value: selectedFormat.value },
        scheme: promptEntrySchemeCopy(scheme),
      });
    });
  }

  function migratePresetRecords(oldName, newName, presets) {
    const before = { selectId: PRESET_SELECT_ID, identity: oldName };
    const after = { selectId: PRESET_SELECT_ID, identity: newName };
    const from = resourceIdentity(before, PRESET_SELECT_ID);
    const to = resourceIdentity(after, PRESET_SELECT_ID);
    // The native rename event is authoritative; a name string or an option
    // index is not a stable ID for an independently imported preset.
    if (presets.some(item => resourceIdentity(item, PRESET_SELECT_ID) === from)
      || presets.filter(item => resourceIdentity(item, PRESET_SELECT_ID) === to && !item.disabled).length !== 1
      || presets.filter(item => resourceIdentity(item, PRESET_SELECT_ID) === to).length !== 1) {
      throw fail('预设重命名身份存在冲突，全部原记录已保留。');
    }
    const reasoning = readPresetBindings();
    const schemes = readPromptEntrySchemeStore();
    const ledger = new Map(readLastPromptSchemes());
    const hasOldSchemes = schemes.schemes.some(item => item.presetIdentity === from);
    if ((hasOldSchemes && schemes.schemes.some(item => item.presetIdentity === to))
      || (Object.hasOwn(schemes.bindings, from) && Object.hasOwn(schemes.bindings, to))
      || (ledger.has(oldName) && ledger.has(newName))) {
      throw fail('目标名称已有独立预设方案记录，未自动合并，全部原记录已保留。');
    }
    const nextReasoning = renamePresetBinding(reasoning, before, after, presets);
    const nextSchemes = normalizePromptEntrySchemeStore(schemes);
    for (const scheme of nextSchemes.schemes) {
      if (scheme.presetIdentity !== from) continue;
      scheme.presetIdentity = to;
      scheme.presetName = newName;
    }
    if (Object.hasOwn(nextSchemes.bindings, from)) {
      nextSchemes.bindings[to] = nextSchemes.bindings[from];
      delete nextSchemes.bindings[from];
    }
    if (ledger.has(oldName)) {
      ledger.set(newName, ledger.get(oldName));
      ledger.delete(oldName);
    }
    const writes = new Map();
    if (JSON.stringify(reasoning) !== JSON.stringify(nextReasoning)) writes.set(PRESET_BINDINGS_KEY, JSON.stringify(nextReasoning));
    if (JSON.stringify(schemes) !== JSON.stringify(nextSchemes)) writes.set(PROMPT_ENTRY_SCHEMES_KEY, JSON.stringify(nextSchemes));
    if (JSON.stringify(Object.fromEntries(readLastPromptSchemes())) !== JSON.stringify(Object.fromEntries(ledger))) {
      writes.set(LAST_PROMPT_SCHEME_KEY, JSON.stringify(Object.fromEntries(ledger)));
    }
    // Preserve the role store verbatim apart from references. This also works
    // while the Session Companion module is disabled.
    const roleRaw = hostWindow.localStorage.getItem(COMPANION_KEY);
    if (roleRaw != null) {
      const roles = JSON.parse(roleRaw);
      if (roles?.schema !== 1 || !Array.isArray(roles.plans)) throw fail('角色配套存储格式未知，已停止迁移。');
      let changed = false;
      for (const plan of roles.plans) {
        const saved = plan?.fields?.preset;
        if (saved && (saved.identity ?? saved.label ?? saved.value) === oldName) {
          plan.fields.preset = { ...saved, identity: newName, label: newName };
          changed = true;
        }
        for (const roleState of Object.values(plan?.fields?.promptEntries?.byRole || {})) {
          if (roleState?.presetName === oldName) { roleState.presetName = newName; changed = true; }
        }
      }
      if (roles.promptBaselines && Object.hasOwn(roles.promptBaselines, oldName)) {
        if (Object.hasOwn(roles.promptBaselines, newName)) throw fail('目标名称已有角色原始条目记录，未覆盖。');
        Object.defineProperty(roles.promptBaselines, newName, { value: roles.promptBaselines[oldName], enumerable: true, configurable: true, writable: true });
        delete roles.promptBaselines[oldName];
        changed = true;
      }
      for (const active of Object.values(roles.promptActive || {})) {
        if (active?.presetName === oldName) { active.presetName = newName; changed = true; }
      }
      if (changed) writes.set(COMPANION_KEY, JSON.stringify(roles));
    }
    // Synchronous multi-key transaction: validate everything before writing,
    // then roll back committed keys if any write fails.
    const previous = new Map([...writes.keys()].map(key => [key, hostWindow.localStorage.getItem(key)]));
    const written = [];
    try {
      for (const [key, value] of writes) {
        hostWindow.localStorage.setItem(key, value);
        written.push(key);
      }
    } catch (error) {
      const rollbackErrors = [];
      for (const key of written.reverse()) {
        try {
          const raw = previous.get(key);
          if (raw === null) hostWindow.localStorage.removeItem(key);
          else hostWindow.localStorage.setItem(key, raw);
        } catch (rollbackError) { rollbackErrors.push(String(rollbackError)); }
      }
      throw fail('预设重命名记录迁移失败：' + String(error) + (rollbackErrors.length
        ? '；回滚未完全成功：' + rollbackErrors.join('；') : '；已恢复原记录。'));
    }
    lastPromptSchemes = ledger;
    notifyPromptSchemeDisplay();
    try { promptPresetRenamed?.({ apiId: 'openai', oldName, newName }); } catch (error) {
      try { options.onError?.(error, { type: 'preset-rename-runtime' }); } catch {}
    }
  }

  function ensurePresetReasoningCoordinator() {
    if (presetReasoningCoordinator) return presetReasoningCoordinator;
    presetReasoningCoordinator = createTransitionCoordinator({
      async getState(signal, roleFields) {
        assertSignal(signal);
        const preset = currentPresetDescriptor();
        const comparePreset = roleFields == null
          || roleFields.__tlePresetIntent === true
          || (roleFields.__tlePresetIntent !== false && Boolean(roleFields.preset || roleFields.promptEntries?.byRole));
        const raw = presetBindingsEnabled && comparePreset ? readPresetBindings() : normalizeBindings(null);
        const presetKey = resourceIdentity(preset, PRESET_SELECT_ID);
        const presets = comparePreset && preset
          ? await quickCatalog('preset', { mount: false, signal })
          : [];
        assertSignal(signal);
        const needsFormats = Boolean((comparePreset && presetKey && raw.bindings[presetKey]) || roleFields?.reasoning != null);
        const formats = needsFormats ? await quickCatalog('reasoning', { mount: true, signal }) : [];
        assertSignal(signal);
        return { raw, preset, presets, formats,
          currentReasoning: formats.find(item => item.selected) || null };
      },
      async apply(target, { signal }) {
        const result = await applyQuickChoice('reasoning', target, { signal, coordinatorApply: true });
        return result?.applied !== false;
      },
      onError: options.onError,
    });
    return presetReasoningCoordinator;
  }

  function releasePresetEventListener() {
    if (presetBindingsEnabled > 0 || promptPresetRenamed || presetReasoningCoordinator?.hasRoleTransition()) return false;
    if (!presetEventCleanup) return false;
    const cleanup = presetEventCleanup;
    presetEventCleanup = null;
    try { cleanup(); } catch {}
    releaseReasoningChangeListener();
    return true;
  }

  function enqueuePresetBindingWrite(work) {
    const task = presetBindingQueue.then(() => {
      assertAlive();
      return work();
    });
    presetBindingQueue = task.catch(() => {});
    return task;
  }

  function ensurePresetEventListener() {
    if (presetEventCleanup) return;
    requireHost();
    const coordinator = ensurePresetReasoningCoordinator();
    const cleanups = [];
    const hostContext = context();
    const eventTypes = hostContext.eventTypes || hostContext.event_types || {};
    const subscribeEvent = (key, handler) => {
      if (typeof eventTypes[key] !== 'string' || !eventTypes[key]) return false;
      try {
        cleanups.push(hostAdapter.subscribe(key, handler));
        return true;
      } catch (error) {
        try { options.onError?.(error, { type: 'preset-reasoning-optional-event', event: key }); } catch {}
        return false;
      }
    };
    const handlePresetChanged = eventData => {
      if (eventData?.apiId && eventData.apiId !== 'openai') return;
      if (presetBindingsEnabled <= 0 && !coordinator.hasRoleTransition()) {
        releasePresetEventListener();
        return;
      }
      const preset = currentPresetDescriptor(eventData);
      if (!preset) return;
      return Promise.resolve(coordinator.presetLoaded(preset))
        .then(result => {
          if (result.status !== 'deferred' && !coordinator.hasRoleTransition()) releaseReasoningChangeListener();
          return result;
        })
        .catch(error => { try { options.onError?.(error, { type: 'preset-reasoning-event' }); } catch {} })
        .finally(releasePresetEventListener);
    };

    try {
      // ST does not expose PRESET_CHANGED in every supported host build.
      // Prefer the native event when present; otherwise observe the preset
      // select directly, using its selected option as the authoritative value.
      const hasPresetEvent = subscribeEvent('PRESET_CHANGED', handlePresetChanged);
      if (!hasPresetEvent) {
        const select = quickSelect(PRESET_SELECT_ID);
        if (select) {
          select.addEventListener('change', handlePresetChanged);
          cleanups.push(() => select.removeEventListener('change', handlePresetChanged));
        }
      }
      subscribeEvent('PRESET_RENAMED', eventData => {
        if (eventData?.apiId && eventData.apiId !== 'openai') return;
        const oldName = String(eventData?.oldName || '').trim();
        const newName = String(eventData?.newName || '').trim();
        if (!oldName || !newName || oldName === newName) return;
        return enqueuePresetBindingWrite(async () => {
          const presets = await quickCatalog('preset', { mount: false });
          if (!presets.length) throw fail('无法确认重命名后的预设身份唯一性，保留原绑定。');
          migratePresetRecords(oldName, newName, presets);
        }).catch(error => {
          try { options.onError?.(error, { type: 'preset-reasoning-rename' }); } catch {}
          try { hostWindow.toastr?.warning?.(error?.message || String(error), '预设方案'); } catch {}
        });
      });
      // Deleting the native preset does not delete the user's TLE records.
      // An exact-name reimport makes them available again; entry IDs are
      // checked only on explicit application, never fuzzy-matched in background.
      // No PRESET_DELETED subscription is necessary.
    } catch (error) {
      for (const cleanup of cleanups.splice(0)) { try { cleanup(); } catch {} }
      throw error;
    }
    presetEventCleanup = () => {
      for (const cleanup of cleanups.splice(0)) {
        try { cleanup(); } catch {}
      }
    };
  }

  function savePresetBinding(preset, reasoning, signal) {
    return enqueuePresetBindingWrite(async () => {
      assertSignal(signal);
      const presets = await quickCatalog('preset', { mount: true, signal });
      const formats = reasoning === null ? [] : await quickCatalog('reasoning', { mount: true, signal });
      assertSignal(signal);
      const before = readPresetBindings();
      const after = setBinding(before, preset, reasoning, presets, formats);
      if (JSON.stringify(before) === JSON.stringify(after)) return { changed: false, bindings: after };
      try { hostWindow.localStorage.setItem(PRESET_BINDINGS_KEY, JSON.stringify(after)); }
      catch (error) { throw fail('预设推理格式绑定保存失败：' + (error?.message || error)); }
      return { changed: true, bindings: after };
    });
  }

  function readPresetBinding(preset) {
    const key = resourceIdentity(preset, PRESET_SELECT_ID);
    const encoded = key ? readPresetBindings().bindings[key] : null;
    if (!encoded) return null;
    try {
      const pair = JSON.parse(encoded);
      return Array.isArray(pair) && pair[0] === 'reasoning_select' && typeof pair[1] === 'string'
        ? { selectId: pair[0], value: pair[1] } : null;
    } catch { return null; }
  }

  function applyCurrentPresetBinding(preset, signal = null) {
    assertSignal(signal);
    const activePreset = currentPresetDescriptor();
    const requestedKey = resourceIdentity(preset, PRESET_SELECT_ID);
    if (!requestedKey || resourceIdentity(activePreset, PRESET_SELECT_ID) !== requestedKey) {
      return Promise.resolve({ status: 'not-current' });
    }
    if (!readPresetBinding(activePreset)) return Promise.resolve({ status: 'unbound' });
    return ensurePresetReasoningCoordinator().presetLoaded(activePreset);
  }

  function quickSelect(id) {
    if (!NATIVE_SELECTS.has(id) && !/model/i.test(String(id || ''))) return null;
    const select = hostDocument.getElementById(id);
    if (!select || select.tagName !== 'SELECT') return null;
    // ST and TT expose enabled global books through this native multiple select.
    // The single-select world_editor_select is never a global selection source.
    if (id === 'world_info' && !select.multiple) return null;
    if (/model/i.test(id) && !hostDocument.querySelector('#rm_api_block')?.contains(select)) return null;
    return select;
  }
  function ensureReasoningChangeListener(select = quickSelect('reasoning_select')) {
    if (!select) return false;
    if (reasoningChangeSelect === select) return true;
    if (reasoningChangeSelect && reasoningChangeHandler) {
      reasoningChangeSelect.removeEventListener('change', reasoningChangeHandler);
    }
    reasoningChangeSelect = select;
    reasoningChangeHandler = event => {
      if (programmaticReasoningChangeDepth > 0
        || (event?.isTrusted === false && presetReasoningCoordinator?.isAwaitingPresetChange())) return;
      presetReasoningCoordinator?.manualOverride();
      releaseReasoningChangeListener();
    };
    select.addEventListener('change', reasoningChangeHandler);
    return true;
  }

  function dispatchProgrammaticReasoningChange(select) {
    if (presetReasoningCoordinator?.hasRoleTransition()) ensureReasoningChangeListener(select);
    programmaticReasoningChangeDepth++;
    try {
      select.dispatchEvent(new hostWindow.Event('change', { bubbles: true }));
    } finally {
      programmaticReasoningChangeDepth = Math.max(0, programmaticReasoningChangeDepth - 1);
    }
  }

  function releaseReasoningChangeListener() {
    if (!reasoningChangeSelect || !reasoningChangeHandler) return false;
    reasoningChangeSelect.removeEventListener('change', reasoningChangeHandler);
    reasoningChangeSelect = null;
    reasoningChangeHandler = null;
    return true;
  }
  function quickSelectItems(id, section = '') {
    const select = quickSelect(id);
    if (!select) return [];
    return [...select.options].filter(option => !option.hidden && (id !== PRESET_SELECT_ID || (Boolean(option.value) && Boolean(option.textContent.trim())))).map(option => {
      const label = option.textContent.trim() || '（未选择）';
      const identity = id === PRESET_SELECT_ID ? label : null;
      return {
        key: JSON.stringify([id, identity || option.value]),
        value: option.value,
        selectId: id,
        label,
        ...(identity ? { identity, selectValue: option.value, legacyKey: JSON.stringify([id, option.value]) } : {}),
        section: section || option.parentElement?.label || '',
        selected: option.selected,
        disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
        multiple: select.multiple,
      };
    });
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
    if (!normalized || normalized === lastKnownReasoningFormat) return lastKnownReasoningFormat;
    lastKnownReasoningFormat = normalized;
    try { hostWindow.localStorage.setItem(REASONING_CACHE_KEY, normalized); } catch {}
    return lastKnownReasoningFormat;
  }
  function readReasoningFormat() {
    const select = quickSelect('reasoning_select');
    const current = select?.selectedOptions?.[0]?.textContent?.trim() || select?.value?.trim() || '';
    if (current) {
      lastKnownReasoningFormat = current;
      return current;
    }
    const active = currentReasoningName();
    if (active) {
      lastKnownReasoningFormat = active;
      return active;
    }
    try {
      const cached = String(hostWindow.localStorage.getItem(REASONING_CACHE_KEY) || '').trim();
      if (cached) lastKnownReasoningFormat = cached;
      return cached;
    } catch { return lastKnownReasoningFormat; }
  }
  function quickThemeItems() {
    let nativeItems = null;
    if (typeof hostAdapter.listThemes === 'function') {
      try { nativeItems = hostAdapter.listThemes(); }
      catch { return []; }
    } else {
      const select = quickSelect('themes');
      if (!select) return [];
      nativeItems = [...select.options].filter(option => Boolean(option.value)).map(option => ({
        key: JSON.stringify(['themes', option.value]),
        value: option.value,
        label: option.textContent.trim() || option.value,
        selected: option.selected,
        disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
      }));
    }
    if (!Array.isArray(nativeItems)) return [];
    const active = String(hostAdapter.getActiveTheme?.() || '').trim();
    const hasActive = nativeItems.some(option => option.value === active);
    return nativeItems.filter(option => Boolean(option?.value)).map(option => ({
      key: option.key || JSON.stringify(['themes', option.value]),
      value: option.value,
      selectId: 'themes',
      label: String(option.label || option.value),
      section: '',
      selected: hasActive ? option.value === active : option.selected === true,
      disabled: option.disabled === true,
      multiple: false,
    }));
  }
  function quickReasoningItems() {
    const select = quickSelect('reasoning_select');
    if (!select) return [];
    if (presetBindingsEnabled > 0 || presetReasoningCoordinator?.hasRoleTransition()) ensureReasoningChangeListener(select);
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
  function readGlobalWorldInfoNames() {
    const select = quickSelect('world_info');
    if (!select) return null;
    return [...new Set([...select.selectedOptions]
      .filter(option => option.value && !option.hidden)
      .map(option => option.textContent.trim()).filter(Boolean))];
  }
  function quickWorldInfoSelectItems() {
    return quickSelectItems('world_info').filter(item => item.value && item.label !== '（未选择）').map(item => ({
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
            return /reasoning\s*format|推理.{0,8}格式/i.test(
              (summary?.getAttribute('data-i18n') || '') + ' ' + (summary?.textContent || ''));
          });
          wasOpen = disclosure?.open === true;
          if (disclosure && !wasOpen) disclosure.open = true;
          await waitForSelect('reasoning_select', signal, 2500);
        }
        assertSignal(signal);
        select = quickSelect('reasoning_select');
        if (!select) return null;
        if (presetReasoningCoordinator?.hasRoleTransition()) ensureReasoningChangeListener(select);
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
  // TT may expose getOneCharacter(avatar) without unshallowCharacter(index).
  // Treat absent card data as pending until the host actually hydrates the record.
  function isCharacterCardLoaded(character) {
    return Boolean(character && character.shallow !== true &&
      ((character.data && typeof character.data === 'object') ||
       (character.json_data && typeof character.json_data === 'object')));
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
      if (!isCharacterCardLoaded(character)) { unloadedIndices.push(index); continue; }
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

  function normalizeThemeWallpaperFilename(value) {
    let source = String(value || '').trim();
    if (!source) return '';
    try {
      if (/^https?:\/\//i.test(source) || source.includes('?')) {
        const url = new URL(source, hostWindow.location.href);
        source = url.searchParams.get('file') || decodeURIComponent(url.pathname);
      } else source = decodeURIComponent(source);
    } catch {}
    source = source.replace(/\\/g, '/').replace(/^\/?(?:backgrounds\/)?/i, '').trim();
    if (!source || source.split('/').some(part => !part || part === '.' || part === '..') ||
        /[\u0000-\u001f\u007f]/u.test(source)) return '';
    return source;
  }

  // The organizer receives no direct access to companion plans or global variables.
  async function moveThemeReferences(pairs, preview, signal) {
    const moves = new Map(pairs);
    if (!moves.size || moves.size !== pairs.length || new Set(moves.values()).size !== moves.size ||
        pairs.some(([from, to]) => !from || !to || typeof from !== 'string' || typeof to !== 'string' ||
          moves.has(to) || ['__proto__', 'constructor', 'prototype'].includes(to))) throw fail('主题改名列表无效。');
    const groupKey = name => JSON.stringify(['themes', name]);
    const groups = readGroups();
    const assignments = groups.assignments.theme;
    const storage = hostWindow.localStorage;
    const key = 'tle.companion.v1';
    const raw = storage.getItem(key);
    const companion = raw && JSON.parse(raw);
    if (companion && (companion.schema !== 1 || !Array.isArray(companion.plans))) throw fail('配套侠方案格式异常。');
    let changed = false;
    for (const plan of companion?.plans || []) {
      const field = plan?.fields?.theme;
      if (field && moves.has(field.value)) {
        field.label = field.value = moves.get(field.value);
        changed = true;
      } else if (field && pairs.some(([, to]) => to === field.value)) throw fail('新名称已有配套侠方案引用。');
    }
    const bindings = hostAdapter.getGlobalVariables?.()?.squirrel_theme_bg_bindings || {};
    const walls = [];
    let regroup = false;
    for (const [from, to] of pairs) {
      if (Object.hasOwn(bindings, to) || assignments[groupKey(to)]) throw fail('新名称已有壁纸或分组绑定：' + to);
      if (Object.hasOwn(bindings, from)) walls.push([from, to, bindings[from]]);
      const id = assignments[groupKey(from)];
      if (id) {
        assignments[groupKey(to)] = id;
        delete assignments[groupKey(from)];
        regroup = true;
      }
    }
    if (walls.length && !hostAdapter.moveThemeWallpapers) throw fail('酒馆助手无法更新主题壁纸绑定。');
    if (preview || signal.aborted) return;
    if (regroup) saveGroups(groups);
    if (changed) storage.setItem(key, JSON.stringify(companion));
    if (walls.length) await hostAdapter.moveThemeWallpapers(walls);
  }

  function readThemeWallpaperBindings() {
    requireHost();
    if (typeof hostAdapter.getGlobalVariables !== 'function') {
      return Object.freeze({ available: false, reason: '当前宿主未提供全局变量读取接口。', themes: Object.freeze([]) });
    }
    let variables;
    try { variables = hostAdapter.getGlobalVariables(); }
    catch (error) {
      return Object.freeze({
        available: false,
        reason: String(error?.message || error || '无法读取全局变量。'),
        themes: Object.freeze([]),
      });
    }
    const raw = variables?.squirrel_theme_bg_bindings;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return Object.freeze({ available: true, reason: '', themes: Object.freeze([]) });
    }
    const themes = [];
    for (const [rawName, rawFiles] of Object.entries(raw)) {
      const name = String(rawName || '').trim();
      if (!name || typeof rawFiles !== 'string') continue;
      const filenames = [...new Set(rawFiles.split('|').map(normalizeThemeWallpaperFilename).filter(Boolean))];
      if (!filenames.length) continue;
      themes.push(Object.freeze({ name, filenames: Object.freeze(filenames) }));
    }
    return Object.freeze({ available: true, reason: '', themes: Object.freeze(themes) });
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
      // TT can synchronously lease its parked native theme control through the
      // Host Adapter. Waiting for a permanently connected select would time out
      // because the closed settings drawer intentionally remains parked.
      if (!quickSelect('themes') && mount && hostAdapter.id !== 'tt') {
        await waitForSelect('themes', signal, 2500);
      }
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
          detail: tagLine, search: tags.join(' '), tags: visibleTags,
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

  async function nativeCharacterTags(signal) {
    const ctx = context();
    let native = null;
    try { native = await hostAdapter.importHostModule('/scripts/tags.js'); } catch {}
    assertSignal(signal);
    const tags = Array.isArray(ctx.tags) ? ctx.tags : native?.tags;
    const map = ctx.tagMap ?? native?.tag_map;
    if (!Array.isArray(tags) || !map || typeof map !== 'object' || Array.isArray(map)) return null;
    let script = null;
    try { script = await hostAdapter.importHostModule('/script.js'); } catch {}
    assertSignal(signal);
    const canEditDefinitions = native?.tags === tags && native?.tag_map === map &&
      typeof script?.saveSettingsDebounced === 'function' && typeof script?.printCharactersDebounced === 'function';
    return { tags, map, native, script, canEditDefinitions };
  }

  async function characterManagementCatalog(signal) {
    const ctx = context();
    const rows = await quickCatalog('character', { mount: false, signal });
    const tagSource = await nativeCharacterTags(signal);
    const definitions = tagSource ? tagSource.tags.filter(tag => typeof tag?.id === 'string' && tag.id && typeof tag.name === 'string' && tag.name.trim()) : [];
    const known = new Map(definitions.map(tag => [tag.id, tag.name]));
    characterDirectoryMeta = Object.freeze({
      tagsAvailable: Boolean(tagSource),
      canEditDefinitions: Boolean(tagSource?.canEditDefinitions),
      tags: Object.freeze([...known].map(([id, name]) => Object.freeze({ id, name }))),
      canEditMembership: Boolean(tagSource && typeof tagSource.native?.addTagsToEntity === 'function' && typeof tagSource.native?.removeTagFromEntity === 'function'),
    });
    let world = null;
    try { world = await hostAdapter.importHostModule('/scripts/world-info.js'); } catch {}
    assertSignal(signal);
    const names = Array.isArray(world?.world_names) ? new Set(world.world_names) : null;
    const extras = Array.isArray(world?.world_info?.charLore) ? world.world_info.charLore : null;
    const cards = new Map((ctx.characters || []).map(card => [card.avatar, card]));
    return rows.map(row => {
      const card = cards.get(row.key);
      const raw = tagSource && Object.hasOwn(tagSource.map, row.key) ? tagSource.map[row.key] : [];
      const nativeTagIds = tagSource && Array.isArray(raw) ? [...new Set(raw.filter(id => known.has(id)))] : [];
      const tagNames = nativeTagIds.map(id => known.get(id));
      const primary = String(card?.data?.extensions?.world || card?.json_data?.extensions?.world || '').trim();
      const owner = row.key.replace(/\.[^/.]+$/, '');
      const extra = (extras || []).filter(record => record?.name === owner).flatMap(record => Array.isArray(record.extraBooks) ? record.extraBooks : []);
      const bound = Boolean(names && [primary, ...extra].some(book => book && names.has(book)));
      const missing = Boolean(primary || extra.length) && !bound;
      const worldBinding = bound ? 'bound' : names && extras && isCharacterCardLoaded(card) && !missing ? 'unbound' : 'unknown';
      return { ...row, nativeTagIds, nativeTagsKnown: Boolean(tagSource && Array.isArray(raw)), worldBinding,
        ...(tagSource ? { tags: tagNames.slice(0,3), detail: tagNames.slice(0,3).join(' · ') + (tagNames.length > 3 ? ' +' + (tagNames.length - 3) : ''), search: tagNames.join(' ') } : {}) };
    });
  }

  async function changeCharacterTagMembership(action, tagId, keys, signal) {
    const source = await nativeCharacterTags(signal);
    if (!source || !['add','remove'].includes(action)) throw fail('原生标签操作不可用。');
    const tag = source.tags.find(item => item?.id === tagId);
    const avatars = new Set((context().characters || []).map(card => card.avatar));
    const ids = [...new Set(Array.isArray(keys) ? keys : [])];
    if (!tag || !ids.length || ids.some(id => !avatars.has(id))) throw fail('标签或角色已变化，请刷新。');
    const fn = action === 'add' ? source.native?.addTagsToEntity : source.native?.removeTagFromEntity;
    if (typeof fn !== 'function') throw fail('当前宿主不支持原生标签写入。');
    assertSignal(signal);
    await fn(tag, ids);
    assertSignal(signal);
    const fresh = await nativeCharacterTags(signal);
    if (!fresh || ids.some(id => Boolean(fresh.map[id]?.includes(tagId)) !== (action === 'add'))) throw fail('宿主未确认标签变更，请刷新核对。');
    return characterManagementCatalog(signal);
  }

  async function editCharacterTagDefinition(action, id, requestedName, signal) {
    const source = await nativeCharacterTags(signal);
    if (!source?.canEditDefinitions) throw fail('当前宿主没有可靠的原生标签管理接口。');
    if (!['create','rename','delete'].includes(action)) throw fail('未知标签操作。');
    const tag = source.tags.find(item => item.id === id);
    const name = String(requestedName || '').trim();
    if (action !== 'create' && !tag) throw fail('标签不存在，请刷新。');
    if (action !== 'delete' && (!name || name.length > 80)) throw fail('请输入 1–80 字符的标签名称。');
    if (action !== 'delete' && source.tags.some(item => item !== tag && String(item.name).trim().toLocaleLowerCase() === name.toLocaleLowerCase())) throw fail('同名标签已存在。');
    assertSignal(signal);
    if (action === 'create') {
      const crypto = hostWindow?.crypto;
      if (!crypto?.randomUUID) throw fail('宿主无法生成安全标签 ID。');
      source.tags.push({ id: crypto.randomUUID(), name, folder_type: 'NONE', filter_state: 'UNDEFINED',
        sort_order: Math.max(0, ...source.tags.map(item => Number(item.sort_order) || 0)) + 1,
        is_hidden_on_character_card: false, color: '', color2: '', create_date: Date.now() });
    } else if (action === 'rename') {
      tag.name = name;
    } else {
      for (const key of Object.keys(source.map)) {
        if (Array.isArray(source.map[key]) && source.map[key].includes(id)) source.map[key] = source.map[key].filter(value => value !== id);
      }
      source.tags.splice(source.tags.indexOf(tag), 1);
    }
    await source.script.saveSettingsDebounced();
    source.script.printCharactersDebounced();
    source.native.applyCharacterTagsToMessageDivs?.();
    return characterManagementCatalog(signal);
  }

  async function quickManagerCatalog(id, { signal } = {}) {
    assertSignal(signal);
    if (id === 'character') return characterManagementCatalog(signal);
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
    })).filter(item => !isCharacterCardLoaded(characters[item.index]));
    if (pending.length && typeof initial.unshallowCharacter !== 'function' &&
        typeof initial.getOneCharacter !== 'function') {
      throw fail('当前酒馆未提供 unshallowCharacter / getOneCharacter 角色卡读取接口，无法完整扫描世界书绑定。');
    }
    let loaded = 0;
    let failed = 0;
    for (let cursor = 0; cursor < pending.length; cursor++) {
      assertSignal(signal);
      const target = pending[cursor];
      const live = context();
      const liveCharacters = Array.isArray(live.characters) ? live.characters : [];
      const index = target.avatar
        ? liveCharacters.findIndex(character => character?.avatar === target.avatar && !isCharacterCardLoaded(character))
        : (!isCharacterCardLoaded(liveCharacters[target.index]) ? target.index : -1);
      if (index >= 0) {
        let loadError = null;
        try {
          if (typeof live.unshallowCharacter === 'function') {
            try {
              await live.unshallowCharacter(String(index));
            } catch (error) {
              if (signal?.aborted || error?.name === 'AbortError') throw error;
              loadError = error;
            }
          }
          let refreshed = context();
          let refreshedCharacters = Array.isArray(refreshed.characters) ? refreshed.characters : [];
          let refreshedIndex = target.avatar
            ? refreshedCharacters.findIndex(character => character?.avatar === target.avatar)
            : index;
          let refreshedCharacter = refreshedCharacters[refreshedIndex];
          if (!isCharacterCardLoaded(refreshedCharacter) &&
              typeof refreshed.getOneCharacter === 'function' && target.avatar) {
            await refreshed.getOneCharacter(target.avatar);
            refreshed = context();
            refreshedCharacters = Array.isArray(refreshed.characters) ? refreshed.characters : [];
            refreshedIndex = target.avatar
              ? refreshedCharacters.findIndex(character => character?.avatar === target.avatar)
              : index;
            refreshedCharacter = refreshedCharacters[refreshedIndex];
          }
          if (isCharacterCardLoaded(refreshedCharacter)) loaded++;
          else if (loadError) throw loadError;
          else failed++;
        } catch (error) {
          if (signal?.aborted || error?.name === 'AbortError') throw error;
          failed++;
        }
      } else {
        failed++;
      }
      try { onProgress?.(Object.freeze({ current: cursor + 1, total: pending.length, loaded, failed })); } catch {}
    }
    assertSignal(signal);
    const entries = await quickManagerCatalog('worldInfo', { signal });
    const meta = worldInfoCatalogMeta;
    return Object.freeze({ loaded, failed, remaining: meta.unloadedCount, meta, entries: Object.freeze([...entries]) });
  }

  async function applyQuickChoice(id, item, { signal, transitionToken = null, transitionSignal = null, coordinatorApply = false } = {}) {
    assertSignal(signal, transitionSignal);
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
        if (presetReasoningCoordinator?.hasRoleTransition()) ensureReasoningChangeListener(select);
        const value = String(item.selectValue ?? item.value);
        const option = [...select.options].find(option => option.value === value);
        if (!option || select.disabled || option.disabled || option.parentElement?.disabled) {
          throw fail('推理格式已变化或不可用，请刷新列表。');
        }
        if (select.value !== value) {
          select.value = value;
          if (coordinatorApply) dispatchProgrammaticReasoningChange(select);
          else select.dispatchEvent(new hostWindow.Event('change', { bubbles: true }));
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
    if (!select.multiple && select.value === value) return Object.freeze({ applied: false, id, value });
    assertSignal(signal, transitionSignal);
    if (id === 'preset' && transitionToken !== null) {
      ensurePresetEventListener();
      if (!ensurePresetReasoningCoordinator().expectPresetChange(transitionToken, item)) {
        throw fail('角色方案的预设切换事务已失效，已阻止过期切换。');
      }
    }
    if (select.multiple) option.selected = !option.selected;
    else select.value = value;
    select.dispatchEvent(new hostWindow.Event('change', { bubbles: true }));
    assertSignal(signal, transitionSignal);
    return Object.freeze({ applied: true, id, value });
  }

  return Object.freeze({
    openPresetSchemeManager: presetSchemes.open,
    createModuleView({ id, signal } = {}) {
      assertAlive();
      const ownerId = String(id || '').trim();
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail('无效模块 ID。');
      if (!signal || typeof signal.aborted !== 'boolean' || typeof signal.addEventListener !== 'function' || signal.aborted) {
        throw fail('必须绑定有效的模块 AbortSignal。');
      }
      let viewDestroyed = false;
      let roleTransitionToken = null;
      const onAbort = () => {
        viewDestroyed = true;
        schemes.dispose();
        if (ownerId === 'session.companion' && roleTransitionToken !== null) {
          try { presetReasoningCoordinator?.cancelRoleTransition(roleTransitionToken); } catch {}
          roleTransitionToken = null;
          releaseReasoningChangeListener();
          releasePresetEventListener();
        }
      };
      const assertActive = () => {
        if (destroyed || viewDestroyed || signal.aborted) throw fail('模块服务引用已失效：' + ownerId);
      };
      const schemes = presetSchemes.bind(ownerId, assertActive);
      const view = Object.freeze({
        ...schemes.api,
        list(id, options = {}) { assertActive(); return quickCatalog(String(id || ''), { ...options, signal }); },
        listForManagement(id) { assertActive(); return quickManagerCatalog(String(id || ''), { signal }); },
        readGlobalWorldInfoNames() { assertActive(); return readGlobalWorldInfoNames(); },
        readThemeManagerSource() {
          assertActive();
          if (ownerId !== 'organizer') throw fail('只有 Organizer 模块可以读取 Theme Manager Lite 分组来源。');
          return readThemeManagerSource();
        },
        ...(ownerId === 'organizer' ? {
          moveThemeReferences(pairs, preview = false) {
            assertActive();
            return moveThemeReferences(pairs, preview, signal);
          },
        } : {}),
        readThemeWallpaperBindings() {
          assertActive();
          if (ownerId !== 'organizer') throw fail('只有 Organizer 模块可以读取主题壁纸绑定数据。');
          return readThemeWallpaperBindings();
        },
        scanWorldInfo(options = {}) { assertActive(); return scanWorldInfoBindings({ ...options, signal }); },
        apply(id, item, extra = {}) {
          assertActive();
          const options = extra && typeof extra.aborted === 'boolean'
            ? { signal: extra }
            : extra && typeof extra === 'object' ? extra : {};
          return applyQuickChoice(String(id || ''), item, { signal, ...options });
        },
        listModules() { assertActive(); return CATALOG_MODULES; },
        listGroupModules() { assertActive(); return GROUP_MODULES; },
        getWorldInfoMeta() { assertActive(); return worldInfoCatalogMeta; },
        getCharacterDirectoryMeta() { assertActive(); return characterDirectoryMeta; },
        editCharacterTagDefinition(action, id, name) {
          assertActive();
          if (ownerId !== 'organizer') throw fail('只有 Organizer 可以管理原生角色标签。');
          return editCharacterTagDefinition(action, id, name, signal);
        },
        changeCharacterTagMembership(action, tagId, keys) {
          assertActive();
          if (ownerId !== 'organizer') throw fail('只有 Organizer 可以批量管理角色标签。');
          return changeCharacterTagMembership(action, tagId, keys, signal);
        },
        readGroups() { assertActive(); return readGroups(); },
        saveGroups(data) { assertActive(); return saveGroups(data); },
        normalizeGroupBackup(raw) { assertActive(); return normalizeGroupBackup(raw); },
        createGroupBackup(data, options) { assertActive(); return createGroupBackup(data, options); },
        getGroupSummary() { assertActive(); return getGroupSummary(); },
        groupsFor(data, moduleId) { assertActive(); return groupsFor(data, moduleId); },
        assignmentFor(data, moduleId, key, legacyKey) { assertActive(); return assignmentFor(data, moduleId, key, legacyKey); },
        setAssignment(data, moduleId, key, groupId) { assertActive(); return setAssignment(data, moduleId, key, groupId); },
        deleteGroups(data, moduleId, groupIds) { assertActive(); return deleteGroups(data, moduleId, groupIds); },
        groupSummary(data) { assertActive(); return groupSummary(data); },
        groupLabel(group) { assertActive(); return groupLabel(group); },
        getReasoningFormat() { assertActive(); return readReasoningFormat(); },
        getPresetBindings() {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以读取预设绑定。');
          return readPresetBindings();
        },
        getPresetBinding(preset) {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以读取预设绑定。');
          return readPresetBinding(preset);
        },
        applyCurrentPresetBinding(preset) {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以立即应用当前预设的推理格式绑定。');
          return applyCurrentPresetBinding(preset, signal);
        },
        getLastPromptEntryScheme(presetName) {
          assertActive();
          if (!['preset.companion', 'session.companion'].includes(ownerId)) throw fail('无权读取条目应用记录。');
          return getLastPromptEntryScheme(presetName);
        },
        recordPromptEntryApplication(presetName, scheme) {
          assertActive();
          if (ownerId !== 'session.companion') throw fail('无权记录条目应用结果。');
          return recordPromptEntryApplication(presetName, scheme);
        },
        getPromptEntrySchemes(preset = null) {
          assertActive();
          if (!['preset.companion', 'session.companion'].includes(ownerId)) {
            throw fail('只有预设配套模块和配套侠可以读取预设条目方案。');
          }
          return getPromptEntrySchemes(preset);
        },
        getPromptEntryScheme(id) {
          assertActive();
          if (!['preset.companion', 'session.companion'].includes(ownerId)) {
            throw fail('只有预设配套模块和配套侠可以读取预设条目方案。');
          }
          return getPromptEntryScheme(id);
        },
        getPresetPromptEntryScheme(preset) {
          assertActive();
          if (!['preset.companion', 'session.companion'].includes(ownerId)) {
            throw fail('只有预设配套模块和配套侠可以读取预设条目方案。');
          }
          return getPresetPromptEntryScheme(preset);
        },
        savePromptEntryScheme(input) {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以保存公共预设条目方案。');
          return savePromptEntryScheme(input, signal);
        },
        savePresetConfiguration(input) {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以同时保存预设推理格式与条目方案。');
          return savePresetConfiguration(input, signal);
        },
        renamePromptEntryScheme(id, name) {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以重命名公共预设条目方案。');
          return renamePromptEntryScheme(id, name, signal);
        },
        deletePromptEntryScheme(id) {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以删除公共预设条目方案。');
          return deletePromptEntryScheme(id, signal);
        },
        setPresetPromptEntryScheme(preset, schemeId) {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以修改预设默认条目方案。');
          return setPresetPromptEntryScheme(preset, schemeId, signal);
        },
        registerPromptEntrySchemeApplier(handler, onPresetRenamed = null) {
          assertActive();
          if (ownerId !== 'session.companion') throw fail('只有配套侠可以注册预设条目方案应用器。');
          if (typeof handler !== 'function') throw fail('预设条目方案应用器必须是函数。');
          promptEntrySchemeApplier = handler;
          promptPresetRenamed = typeof onPresetRenamed === 'function' ? onPresetRenamed : null;
          if (promptPresetRenamed) ensurePresetEventListener();
          let active = true;
          const cleanup = () => {
            if (!active) return false;
            active = false;
            if (promptEntrySchemeApplier === handler) {
              promptEntrySchemeApplier = null;
              promptPresetRenamed = null;
              releasePresetEventListener();
            }
            return true;
          };
          signal.addEventListener('abort', cleanup, { once: true });
          return () => {
            signal.removeEventListener('abort', cleanup);
            return cleanup();
          };
        },
        applyPromptEntryScheme(id, expectedName = null) {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以请求立即应用预设条目方案。');
          if (typeof promptEntrySchemeApplier !== 'function') {
            throw fail('配套侠尚未就绪，暂时无法安全应用条目方案。');
          }
          return promptEntrySchemeApplier(String(id || ''), expectedName);
        },
        setPresetBinding(preset, reasoning) {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以修改预设绑定。');
          return savePresetBinding(preset, reasoning, signal);
        },
        activatePresetBindings() {
          assertActive();
          if (ownerId !== 'preset.companion') throw fail('只有预设配套模块可以启用预设绑定监听。');
          const shouldApplyInitialBinding = presetBindingsEnabled === 0;
          ensurePresetEventListener();
          presetBindingsEnabled++;
          if (shouldApplyInitialBinding) {
            try {
              const preset = currentPresetDescriptor();
              if (preset && readPresetBinding(preset)) {
                const coordinator = ensurePresetReasoningCoordinator();
                void applyCurrentPresetBinding(preset, signal)
                  .then(result => {
                    if (result.status !== 'deferred' && !coordinator.hasRoleTransition()) {
                      releaseReasoningChangeListener();
                    }
                    return result;
                  })
                  .catch(error => {
                    try { options.onError?.(error, { type: 'preset-reasoning-initial-activation' }); } catch {}
                  });
              }
            } catch (error) {
              try { options.onError?.(error, { type: 'preset-reasoning-initial-activation' }); } catch {}
            }
          }
          let active = true;
          const cleanup = () => {
            if (!active) return false;
            active = false;
            presetBindingsEnabled = Math.max(0, presetBindingsEnabled - 1);
            if (presetBindingsEnabled === 0 && !presetReasoningCoordinator?.hasRoleTransition()) {
              presetReasoningCoordinator?.manualOverride();
              releaseReasoningChangeListener();
            }
            releasePresetEventListener();
            return true;
          };
          signal.addEventListener('abort', cleanup, { once: true });
          return () => {
            signal.removeEventListener('abort', cleanup);
            return cleanup();
          };
        },
        beginRoleTransition(fields, handlers = {}) {
          assertActive();
          if (ownerId !== 'session.companion') throw fail('只有配套侠可以开始角色推理事务。');
          const needsReasoningTracking = fields?.reasoning != null || fields?.__tlePresetIntent === true
            || (fields?.__tlePresetIntent !== false && Boolean(fields?.preset || fields?.promptEntries?.byRole));
          if (needsReasoningTracking) ensureReasoningChangeListener();
          roleTransitionToken = ensurePresetReasoningCoordinator().beginRoleTransition(fields, handlers);
          return roleTransitionToken;
        },
        getRoleTransitionSignal(token) {
          assertActive();
          if (ownerId !== 'session.companion') throw fail('只有配套侠可以读取角色推理事务信号。');
          return ensurePresetReasoningCoordinator().getRoleSignal(token);
        },
        waitForRolePreset(token, timeoutMs = 5000) {
          assertActive();
          if (ownerId !== 'session.companion') throw fail('只有配套侠可以等待角色方案预设加载。');
          return ensurePresetReasoningCoordinator().waitForPresetChange(token, timeoutMs);
        },
        finishRoleTransition(token, options = {}) {
          assertActive();
          if (ownerId !== 'session.companion') throw fail('只有配套侠可以完成角色推理事务。');
          const coordinator = ensurePresetReasoningCoordinator();
          return coordinator.finishRoleTransition(token, currentPresetDescriptor(), options)
            .finally(() => {
              const ownsToken = roleTransitionToken === token;
              if (ownsToken) roleTransitionToken = null;
              if (ownsToken || !coordinator.hasRoleTransition()) releaseReasoningChangeListener();
              releasePresetEventListener();
            });
        },
        cancelRoleTransition(token) {
          assertActive();
          if (ownerId !== 'session.companion') throw fail('只有配套侠可以取消角色推理事务。');
          const coordinator = ensurePresetReasoningCoordinator();
          const result = coordinator.cancelRoleTransition(token);
          const ownsToken = roleTransitionToken === token;
          if (ownsToken) roleTransitionToken = null;
          if (result) releaseReasoningChangeListener();
          releasePresetEventListener();
          return result;
        },
        isRoleTransitionCurrent(token) {
          assertActive();
          if (ownerId !== 'session.companion') throw fail('只有配套侠可以检查角色推理事务。');
          return ensurePresetReasoningCoordinator().isRoleTransitionCurrent(token);
        },
        destroy() {
          if (viewDestroyed) return false;
          viewDestroyed = true;
          schemes.dispose();
          signal.removeEventListener('abort', onAbort);
          return true;
        },
      });
      signal.addEventListener('abort', onAbort, { once: true });
      return view;
    },
    destroy() {
      if (destroyed) return false;
      destroyed = true;
      presetSchemes.destroy();
      try { presetReasoningCoordinator?.destroy(); } catch {}
      try { presetEventCleanup?.(); } catch {}
      presetEventCleanup = null;
      presetBindingsEnabled = 0;
      releaseReasoningChangeListener();
      return true;
    },
  });
}
