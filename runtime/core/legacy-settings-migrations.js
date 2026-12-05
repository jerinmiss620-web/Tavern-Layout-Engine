const MODULE_SETTINGS_PREFIX = 'tle.module.';
const V3_SETTINGS_PREFIX = 'tle.v3.module.';
const MODULE_KEY_PATTERN = /^tle\\.module\\.([a-z][a-z0-9]*(?:[.-][a-z0-9]+)*)\\.settings\\.v([1-9]\\d*)\\.([A-Za-z0-9._-]{1,128})$/;

const LEGACY_MAPPINGS = Object.freeze([
  {
    id: 'legacy.settings.navigation',
    moduleId: 'navigation',
    description: '迁移侧边导航偏好设置，保留原始 localStorage 键。',
    entries: [
      ['tle.navigationMode', 'mode'],
      ['tle.desktopNavLabels', 'desktopLabels'],
      ['tle.navigationDocked', 'docked'],
      ['tle.navigation.iconOpacity', 'iconOpacity'],
      ['tle.navigation.edgeSwipe', 'edgeSwipe'],
      ['tle.navigation.restoreNativeGestures', 'restoreNativeGestures'],
      ['tle.pcHamburgerEnabled', 'pcHamburgerEnabled'],
      ['tle.sidebarInfo.navWidth', 'railWidth'],
    ],
  },
  {
    id: 'legacy.settings.information-station',
    moduleId: 'information-station',
    description: '迁移信息站配置与推理格式偏好。',
    entries: [
      ['tle.sidebarInfo.v1', 'config'],
      ['tle.sidebarInfo.reasoningFormat.v1', 'reasoningFormat'],
    ],
  },
  {
    id: 'legacy.settings.global-search',
    moduleId: 'global-search',
    description: '迁移全局搜索开关。',
    entries: [['tle.globalSearch.enabled', 'enabled']],
  },
  {
    id: 'legacy.settings.session-chat-shortcut',
    moduleId: 'session.chat-shortcut',
    description: '迁移会话聊天快捷入口目的地。',
    entries: [['tle.chatShortcutDestination', 'destination']],
  },
  {
    id: 'legacy.settings.gallery-home',
    moduleId: 'gallery.home',
    description: '迁移记录预览开关；图库账户数据继续保留在酒馆 accountStorage。',
    entries: [['tle.home.recordPreview.enabled', 'recordPreviewEnabled']],
  },
  {
    id: 'legacy.settings.session-chat-tools',
    moduleId: 'session.chat-tools',
    description: '迁移会话工具与快捷操作开关。',
    entries: [
      ['tle.chatTools.enabled', 'enabled'],
      ['tle.chatQuickActions.enabled', 'quickActionsEnabled'],
    ],
  },
  {
    id: 'legacy.settings.chat-fade',
    moduleId: 'chat.fade',
    description: '迁移渐隐侠开关与底部留白设置。',
    entries: [
      ['tle.chatFade.enabled', 'enabled'],
      ['tle.chatFade.bottomPadding', 'bottomPadding'],
    ],
  },
  {
    id: 'legacy.settings.chat-scroll-bottom',
    moduleId: 'chat.scroll-bottom',
    description: '迁移回底侠开关。',
    entries: [['tle.scrollBottom.enabled', 'enabled']],
  },
  {
    id: 'legacy.settings.session-mask',
    moduleId: 'session.mask',
    description: '迁移伪装侠开关与方案；头像文件仍保留在原 IndexedDB。',
    entries: [
      ['tle.maskHero.enabled', 'enabled'],
      ['tle.maskHero.plans.v1', 'plans'],
    ],
  },
  {
    id: 'legacy.settings.diagnostics',
    moduleId: 'diagnostics',
    description: '迁移诊断模式开关。',
    entries: [['tle.diagnosticMode', 'enabled']],
  },
  {
    id: 'legacy.settings.host-compatibility',
    moduleId: 'host.compatibility',
    description: '迁移宿主兼容性设置。',
    entries: [
      ['tle.compatibility.layerRepair', 'layerRepair'],
      ['tle.compatibility.navigationRepair', 'navigationRepair'],
      ['tle.compatibility.panelBackground', 'panelBackground'],
      ['tle.compatibility.panelBackgroundMode', 'panelBackgroundMode'],
      ['tle.compatibility.panelBackgroundColor', 'panelBackgroundColor'],
      ['tle.compatibility.navTextEnabled', 'navTextEnabled'],
      ['tle.compatibility.navTextColor', 'navTextColor'],
    ],
  },
  {
    id: 'legacy.settings.session-companion',
    moduleId: 'session.companion',
    description: '迁移配套侠角色方案与默认配置。',
    entries: [['tle.companion.v1', 'data']],
  },
  {
    id: 'legacy.settings.session-shortcuts',
    moduleId: 'session.shortcuts',
    description: '迁移自定义快捷入口配置及旧版双击目标。',
    entries: [
      ['tle.sessionShortcuts.config.v2', 'config'],
      ['tle.chatTools.doubleClickTarget.v1', 'doubleClickTarget'],
    ],
  },
  {
    id: 'legacy.settings.session-floor',
    moduleId: 'session.floor',
    description: '迁移楼层侠自动隐藏开关与保留楼层数量。',
    entries: [
      ['tle.sessionFloor.autoQuickHide.v1', 'autoQuickHide'],
      ['tle.sessionFloor.quickHideCount.v1', 'quickHideCount'],
    ],
  },
  {
    id: 'legacy.settings.organizer-folds',
    moduleId: 'organizer',
    description: '迁移整理侠可选折叠配置；快速分组 v1/v2 保留在原命名空间。',
    entries: [['tle.optionalFolds.v2', 'optionalFolds']],
  },
]);

function assertSignal(signal) {
  if (signal?.aborted) {
    const error = new Error('Legacy settings migration 已取消。');
    error.name = 'AbortError';
    throw error;
  }
}

function decodeLegacyValue(raw) {
  try { return JSON.parse(raw); }
  catch { return raw; }
}

function stableJson(value) {
  if (value === null || typeof value !== 'object') {
    const result = JSON.stringify(value);
    if (result === undefined) throw new Error('Legacy setting contains a non-JSON value.');
    return result;
  }
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
  return '{' + Object.keys(value).sort().map(key =>
    JSON.stringify(key) + ':' + stableJson(value[key])).join(',') + '}';
}

function serializedLegacyValue(raw) {
  return stableJson(decodeLegacyValue(raw));
}

function targetMatches(targetRaw, sourceRaw) {
  if (targetRaw === null || targetRaw === undefined) return false;
  try {
    return stableJson(JSON.parse(targetRaw)) === serializedLegacyValue(sourceRaw);
  } catch {
    return false;
  }
}

function createMappedMigration(storage, mapping) {
  const prefix = V3_SETTINGS_PREFIX + mapping.moduleId + '.settings.v1.';
  function readEntries() {
    const entries = [];
    for (const [sourceKey, settingKey] of mapping.entries) {
      const sourceRaw = storage.getItem(sourceKey);
      if (sourceRaw === null || sourceRaw === undefined) continue;
      const targetKey = prefix + settingKey;
      const targetRaw = storage.getItem(targetKey);
      entries.push({
        sourceKey, targetKey, sourceRaw, targetRaw,
        matches: targetMatches(targetRaw, sourceRaw),
      });
    }
    return entries;
  }
  function inspect() {
    const entries = readEntries();
    const conflicts = entries.filter(entry => entry.targetRaw !== null && !entry.matches);
    return {
      sourcePresent: entries.length > 0,
      targetPresent: entries.length > 0 && entries.every(entry => entry.matches),
      sourceSchemaVersion: null,
      targetSchemaVersion: 1,
      status: conflicts.length ? 'conflict' : 'ready',
      reason: conflicts.length
        ? '目标设置已存在不同内容，拒绝覆盖：' + conflicts.map(item => item.settingKey || item.targetKey.split('.').at(-1)).join(', ')
        : null,
    };
  }
  return {
    id: mapping.id,
    version: '1.0.0',
    description: mapping.description,
    inspect({ signal } = {}) {
      assertSignal(signal);
      return inspect();
    },
    migrate({ signal } = {}) {
      assertSignal(signal);
      const before = inspect();
      if (before.status === 'conflict') throw new Error(before.reason);
      const entries = readEntries();
      let copied = 0;
      for (const entry of entries) {
        assertSignal(signal);
        if (entry.targetRaw !== null) continue;
        const currentSource = storage.getItem(entry.sourceKey);
        if (currentSource !== entry.sourceRaw) throw new Error('迁移期间源设置发生变化，已停止：' + entry.sourceKey);
        const currentTarget = storage.getItem(entry.targetKey);
        if (currentTarget !== null && !targetMatches(currentTarget, entry.sourceRaw)) {
          throw new Error('迁移期间目标设置发生冲突，已停止：' + entry.targetKey);
        }
        if (currentTarget === null) {
          storage.setItem(entry.targetKey, serializedLegacyValue(entry.sourceRaw));
          copied++;
        }
      }
      return { copied };
    },
    verify({ signal } = {}) {
      assertSignal(signal);
      const result = inspect();
      return {
        verified: result.sourcePresent && result.targetPresent && result.status !== 'conflict',
        sourceRetained: result.sourcePresent,
        targetReadBack: result.targetPresent,
      };
    },
  };
}

function createLegacyModuleSettingsMigration(storage) {
  function readEntries() {
    const keys = new Set();
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (typeof key === 'string' && key.startsWith(MODULE_SETTINGS_PREFIX)) keys.add(key);
    }
    const entries = [];
    const invalid = [];
    for (const sourceKey of keys) {
      const match = sourceKey.match(MODULE_KEY_PATTERN);
      if (!match) {
        invalid.push(sourceKey);
        continue;
      }
      const [, moduleId, schemaVersion, settingKey] = match;
      const targetKey = V3_SETTINGS_PREFIX + moduleId + '.settings.v' + schemaVersion + '.' + settingKey;
      const sourceRaw = storage.getItem(sourceKey);
      if (sourceRaw === null || sourceRaw === undefined) {
        invalid.push(sourceKey);
        continue;
      }
      const targetRaw = storage.getItem(targetKey);
      entries.push({
        sourceKey, targetKey, sourceRaw, targetRaw,
        matches: targetMatches(targetRaw, sourceRaw),
      });
    }
    return { entries, invalid };
  }
  function inspect() {
    const { entries, invalid } = readEntries();
    const conflicts = entries.filter(entry => entry.targetRaw !== null && !entry.matches);
    const hasConflict = invalid.length > 0 || conflicts.length > 0;
    return {
      sourcePresent: entries.length > 0 || invalid.length > 0,
      targetPresent: entries.length > 0 && entries.every(entry => entry.matches) && invalid.length === 0,
      sourceSchemaVersion: null,
      targetSchemaVersion: null,
      status: hasConflict ? 'conflict' : 'ready',
      reason: invalid.length
        ? '发现无法识别的旧模块设置键，拒绝跳过：' + invalid.length + ' 项。'
        : conflicts.length ? '新模块设置已存在不同内容，拒绝覆盖：' + conflicts.length + ' 项。' : null,
    };
  }
  return {
    id: 'legacy.module-settings',
    version: '1.0.0',
    description: '将旧 Core 的 tle.module.* 设置复制到 Core v3 独立模块命名空间，保留全部旧键和值。',
    inspect({ signal } = {}) {
      assertSignal(signal);
      return inspect();
    },
    migrate({ signal } = {}) {
      assertSignal(signal);
      const before = inspect();
      if (before.status === 'conflict') throw new Error(before.reason);
      const { entries } = readEntries();
      let copied = 0;
      for (const entry of entries) {
        assertSignal(signal);
        if (entry.targetRaw !== null) continue;
        if (storage.getItem(entry.sourceKey) !== entry.sourceRaw) {
          throw new Error('迁移期间旧模块设置发生变化，已停止。');
        }
        const currentTarget = storage.getItem(entry.targetKey);
        if (currentTarget !== null && !targetMatches(currentTarget, entry.sourceRaw)) {
          throw new Error('迁移期间新模块设置发生冲突，已停止。');
        }
        if (currentTarget === null) {
          storage.setItem(entry.targetKey, serializedLegacyValue(entry.sourceRaw));
          copied++;
        }
      }
      return { copied };
    },
    verify({ signal } = {}) {
      assertSignal(signal);
      const result = inspect();
      return {
        verified: result.sourcePresent && result.targetPresent && result.status !== 'conflict',
        sourceRetained: result.sourcePresent,
        targetReadBack: result.targetPresent,
      };
    },
  };
}

export function registerLegacySettingsMigrations(registry, storage) {
  if (!registry || typeof registry.register !== 'function' ||
      !storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    return Object.freeze([]);
  }
  const unregister = [];
  for (const mapping of LEGACY_MAPPINGS) {
    unregister.push(registry.register(createMappedMigration(storage, mapping)));
  }
  if (typeof storage.key === 'function' && typeof storage.length === 'number') {
    unregister.push(registry.register(createLegacyModuleSettingsMigration(storage)));
  }
  return Object.freeze(unregister);
}

export const LEGACY_SETTINGS_MIGRATION_IDS = Object.freeze([
  ...LEGACY_MAPPINGS.map(item => item.id),
  'legacy.module-settings',
]);
