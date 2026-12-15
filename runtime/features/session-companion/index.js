// TLE Session Companion module — extracted without changing the v1 local data schema.
const PAGE_ID = 'session.companion';
const STYLE_ID = 'tle-session-companion-style';
const PAGE_HTML = "<small class=\"tle-companion-description\">为不同角色保存专属配置；切换角色时自动应用，也可设置默认方案和日夜时段方案。</small>\n<div class=\"tle-companion-toolbar\">\n  <strong data-companion-role>当前角色</strong>\n  <button type=\"button\" class=\"menu_button\" data-companion-action=\"save\">保存当前</button>\n</div>\n<label class=\"flex-container alignItemsCenter\" data-companion-prompt-quick-row><span class=\"flex1\">预设条目方案</span><select class=\"text_pole flex1\" aria-label=\"预设条目方案\" data-companion-prompt-quick disabled><option value=\"\">读取中</option></select></label>\n<div data-companion-list class=\"tle-companion-list\"></div>\n<div class=\"tle-companion-actions\">\n  <button type=\"button\" class=\"menu_button\" data-companion-action=\"manager\">管理方案</button>\n</div>";
const STYLE_TEXT = String.raw`[data-chat-tools-page="session.companion"] { flex: 1 1 auto; overflow-y: auto; }
[data-chat-tools-page="session.companion"] .tle-companion-description { display:block; margin-top:8px; font-size:.82em; line-height:1.45; opacity:.78; }
[data-chat-tools-page="session.companion"] .tle-companion-toolbar,
.tle-companion-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.tle-companion-reasoning-options { display: grid; gap: 8px; min-width: 0; }
.tle-companion-reasoning-option { display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
.tle-companion-reasoning-option input { flex: 0 0 auto; margin-top: .2em; }
[data-chat-tools-page="session.companion"] .tle-companion-toolbar > strong { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.tle-companion-plan { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; min-width: 0; padding: 5px 0; }
.tle-companion-copy { display: flex; flex: 1 1 170px; flex-direction: column; min-width: 0; gap: 2px; overflow-wrap: anywhere; }
.tle-companion-copy > small { opacity: .8; }
.tle-companion-manager > .tle-companion-plan { flex-direction: column; align-items: stretch; flex-wrap: nowrap; }
.tle-companion-manager > .tle-companion-plan > .tle-companion-copy { flex: 0 1 auto; }
.tle-companion-manager > .tle-companion-plan > .tle-companion-actions { justify-content: flex-end; }
.tle-companion-preview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 128px), 1fr));
  gap: 2px 8px;
  width: 100%;
  min-width: 0;
  margin-top: 2px;
}
.tle-companion-preview-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  padding: 1px 0;
}
.tle-companion-preview-label {
  color: var(--SmartThemeQuoteColor, inherit);
  font-size: .72em;
  line-height: 1.1;
  opacity: .7;
}
.tle-companion-preview-value {
  min-width: 0;
  font-size: .82em;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.tle-companion-preview-item.is-world-info { grid-column: 1 / -1; }
.tle-companion-preview-empty { grid-column: 1 / -1; opacity: .72; }
.tle-companion-list { min-height: 0; }
.tle-companion-plan.is-default {
  border-inline-start: 3px solid var(--SmartThemeQuoteColor, currentColor);
  padding-inline-start: 10px;
}
.tle-companion-title { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.tle-companion-heading-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 10px; width: 100%; min-width: 0; }
.tle-companion-heading-row > .tle-companion-title { flex: 1 1 140px; }
.tle-companion-heading-row > .tle-companion-actions { display: flex; flex: 0 0 auto; align-items: center; justify-content: flex-end; flex-wrap: nowrap; gap: 6px; margin-inline-start: auto; }
.tle-companion-default-badge {
  display: inline-flex; align-items: center; gap: 3px;
  padding: 2px 7px; border: 1px solid currentColor; border-radius: 20px;
  color: var(--SmartThemeQuoteColor, currentColor);
  font-size: .75em; font-weight: 700; line-height: 1.4; white-space: nowrap;
}
.tle-companion-editor, .tle-companion-manager { display: flex; flex-direction: column; gap: 12px; min-width: 0; min-height: 0; max-width: 100%; box-sizing: border-box; overflow-wrap: anywhere; max-height: min(70dvh, 640px); overflow-y: auto; overscroll-behavior: contain; }
.tle-companion-editor > label { display: flex; flex-direction: column; gap: 5px; }
.tle-companion-field { display: grid; grid-template-columns: auto minmax(64px, .6fr) minmax(0, 2fr); align-items: center; gap: 7px; min-width: 0; }
.tle-companion-field > .text_pole { width: 100%; min-width: 0; }
.tle-companion-field-label { font-size: .88em; }

.tle-companion-field > .tle-companion-worldbook-picker { width: 100%; min-width: 0; }
.tle-companion-worldbook-picker { position: relative; width: 100%; min-width: 0; }
.tle-companion-worldbook-trigger {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  width: 100%; min-width: 0; max-width: 100%; text-align: left; font: inherit;
}
.tle-companion-worldbook-trigger > .tle-companion-worldbook-trigger-label {
  display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.tle-companion-worldbook-trigger > i { flex: 0 0 auto; font-size: .8em; }
.tle-companion-worldbook-menu {
  display: none; position: absolute; inset-inline: 0; top: calc(100% + 4px); z-index: 10040;
  flex-direction: column; gap: 2px; min-width: 0; max-height: min(300px, 45dvh);
  overflow: auto; overscroll-behavior: contain; padding: 6px;
  border: 1px solid var(--SmartThemeBorderColor, currentColor); border-radius: 6px;
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeChatTintColor, transparent));
  color: var(--SmartThemeBodyColor, inherit);
}
.tle-companion-worldbook-menu.is-open { display: flex; }
.tle-companion-worldbook-menu[popover] { position: fixed; inset: auto; margin: 0; }
.tle-companion-worldbook-option {
  display: flex; align-items: flex-start; gap: 8px; min-width: 0; margin: 0; padding: 5px 7px;
  cursor: pointer;
}
.tle-companion-worldbook-option > input { flex: 0 0 auto; margin: 2px 0 0; }
.tle-companion-worldbook-option > span { min-width: 0; overflow-wrap: anywhere; }
.tle-companion-worldbook-option.is-disabled { opacity: .65; cursor: not-allowed; }
.tle-companion-worldbook-picker > select[hidden] { display: none !important; }

.tle-companion-prompt-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px; min-width: 0; }
.tle-companion-prompt-tools > small { min-width: 0; overflow-wrap: anywhere; }
.tle-companion-default { display: flex; flex-direction: row !important; align-items: center; gap: 8px; }
.tle-companion-actions > .menu_button { white-space: nowrap; }
.tle-companion-default-action {
  border-color: var(--SmartThemeQuoteColor, currentColor);
  font-weight: 700;
}
.tle-companion-default-action[aria-pressed="true"] {
  color: var(--SmartThemeQuoteColor, inherit);
}

.tle-companion-schedule {
  display: flex; flex-direction: column; gap: 10px; min-width: 0; padding-block: 12px;
  border-top: 1px solid var(--SmartThemeBorderColor, #8886);
}
.tle-companion-schedule > .tle-companion-title { justify-content: space-between; }
.tle-companion-schedule-row {
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.5fr);
  align-items: center; gap: 7px; min-width: 0;
}
.tle-companion-schedule-row > select.text_pole {
  width: 100%; min-width: 0; max-width: 100%; box-sizing: border-box;
}
#tle-quick-picker#tle-quick-picker .tle-companion-schedule-row > input[type="time"].text_pole {
  box-sizing: border-box !important;
  width: auto !important;
  min-width: 0 !important;
  max-width: 100% !important;
  justify-self: stretch !important;
  margin-inline: 0 !important;
}
.tle-companion-schedule-badge {
  display: inline-flex; border-radius: 20px; padding: 2px 7px;
  background: var(--SmartThemeQuoteColor, #8883); color: var(--SmartThemeBodyColor, inherit);
  font-size: .75em; font-weight: 650; line-height: 1.4; white-space: nowrap;
}
@media (max-width: 600px) {
  .tle-companion-schedule-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .tle-companion-schedule-row > select { grid-column: 1 / -1; }
}`;

export function createSessionCompanionModule(context) {
  if (context.apiVersion !== 3) throw new Error('Session Companion requires Core API v3.');
  const host = context.services.get('host');
  const HOST_WIN = host?.hostWindow;
  const HOST_DOC = host?.hostDocument;
  const performanceSampler = HOST_WIN?.__TLE_PERFORMANCE_SAMPLER_V1__ || null;
  const signal = context.signal;
  const registry = context.services.get('session-pages');
  const chatContext = context.services.get('chat-context');
  const resourceCatalog = context.services.get('resource-catalog');
  const quickUI = context.services.get('quick-ui');
  if (!host?.getTavernContext || !host?.getLegacyStorageItem || !host?.setLegacyStorageItem
    || !host?.getRuntimeFlag || !host?.setRuntimeFlag || !HOST_WIN || !HOST_DOC
    || !signal || signal.aborted || !registry?.register || !chatContext?.getCurrentRole
    || !chatContext?.subscribeLifecycle || !chatContext?.subscribeEvents
    || !resourceCatalog?.list || !resourceCatalog?.apply
    || !resourceCatalog?.getPromptEntrySchemes || !resourceCatalog?.getPromptEntryScheme || !resourceCatalog?.getPresetPromptEntryScheme
    || !resourceCatalog?.registerPromptEntrySchemeApplier
    || !resourceCatalog?.beginRoleTransition || !resourceCatalog?.getRoleTransitionSignal
    || !resourceCatalog?.waitForRolePreset || !resourceCatalog?.finishRoleTransition
    || !resourceCatalog?.cancelRoleTransition || !resourceCatalog?.isRoleTransitionCurrent
    || !quickUI?.makePanel) {
    throw new Error('Session Companion is missing a required Core API v3 service.');
  }

  let pageRoot = null;
  let unregisterPage = null;
  let unsubscribeChatLifecycle = null;
  let styleNode = null;
  const state = {
    get destroyed() { return signal.aborted; },
    abort: { signal },
    chatTools: {
      get panel() { return pageRoot; },
      get open() { return Boolean(pageRoot?.isConnected && !pageRoot.hidden && !pageRoot.closest('#tle-chat-tools-panel')?.hidden); },
      get page() { return PAGE_ID; },
    },
  };
  const COMPANION_KEY = 'tle.companion.v1';
  const COMPANION_PAGE_STARTUP_KEY = '__TLE_COMPANION_PAGE_STARTUP_V1__';
  const COMPANION_PROMPT_BRIDGE_KEY = '__TLE_COMPANION_PROMPT_SAVE_BRIDGE_V1__';
  // Role entry schemes are one-shot applications; ordinary settings updates never replay them.
  const COMPANION_FIELDS = [
    { id: 'profile', name: '连接配置', type: 'api' },
    { id: 'model', name: '模型', type: 'api' },
    { id: 'preset', name: '预设', type: 'preset' },
    { id: 'promptEntries', name: '条目方案', type: 'promptEntries' },
    { id: 'reasoning', name: '推理格式', type: 'reasoning' },
    { id: 'worldInfo', name: '全局世界书', type: 'worldInfo' },
    { id: 'theme', name: 'UI 主题', type: 'theme' },
  ];
  const companionPickerCleanups = new Set();
  const companionRuntime = {
    lastRole: '', lastApplied: new Map(), applying: false, timer: 0,
    pending: null, source: null, listeners: [], scheduleTimer: 0,
    generationRetryTimer: 0, lastScheduleToken: '',
    startupRestorePending: false, startupRetryTimer: 0,
    promptOverlay: null, promptManager: null, promptBridge: null, promptResetPending: false,
    promptSuppressSettingsEvent: false,
    promptModule: null, promptModulePromise: null, promptManagerRequest: null,
    promptLastPresetName: '', promptSchemeApplierCleanup: null,
    reasoningToken: null,
  };
  function companionIsFreshHostStartup(previousInstance, pageAlreadyInitialized) {
    return !previousInstance && !pageAlreadyInitialized;
  }
  function companionCurrentRole() {
    try { return chatContext.getCurrentRole() || null; }
    catch { return null; }
  }
  function companionRead() {
    try {
      const raw = JSON.parse(host.getLegacyStorageItem(COMPANION_KEY) || 'null');
      if (raw?.schema === 1 && Array.isArray(raw.plans)) {
        return {
          schema: 1,
          plans: raw.plans.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string'
            && Array.isArray(p.roles) && p.fields && typeof p.fields === 'object'),
          defaults: raw.defaults && typeof raw.defaults === 'object' ? raw.defaults : {},
          schedules: raw.schedules && typeof raw.schedules === 'object' ? raw.schedules : {},
          manualHolds: raw.manualHolds && typeof raw.manualHolds === 'object' ? raw.manualHolds : {},
          scheduleTokens: raw.scheduleTokens && typeof raw.scheduleTokens === 'object' ? raw.scheduleTokens : {},
          promptBaselines: raw.promptBaselines && typeof raw.promptBaselines === 'object' ? raw.promptBaselines : {},
          promptActive: raw.promptActive && typeof raw.promptActive === 'object' ? raw.promptActive : {},
        };
      }
    } catch (error) { console.warn('[配套侠] 读取方案失败', error); }
    return { schema: 1, plans: [], defaults: {}, schedules: {}, manualHolds: {}, scheduleTokens: {}, promptBaselines: {}, promptActive: {} };
  }
  function companionSave(data) {
    try {
      data.promptBaselines = data.promptBaselines && typeof data.promptBaselines === 'object' ? data.promptBaselines : {};
      data.promptActive = data.promptActive && typeof data.promptActive === 'object' ? data.promptActive : {};
      host.setLegacyStorageItem(COMPANION_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      host.notify('error', '方案保存失败：浏览器存储空间不足或被禁用。', '配套侠');
      console.warn('[配套侠] 保存失败', error);
      return false;
    }
  }

  function companionOnPresetRenamed(event) {
    if (event?.apiId && event.apiId !== 'openai') return;
    const oldName = String(event?.oldName || '').trim();
    const newName = String(event?.newName || '').trim();
    if (!oldName || !newName || oldName === newName) return;
    if (companionRuntime.reasoningToken !== null) {
      try { resourceCatalog.cancelRoleTransition(companionRuntime.reasoningToken); } catch {}
      companionRuntime.reasoningToken = null;
    }
    const data = companionRead();
    let changed = false;
    for (const plan of data.plans) {
      const savedPreset = plan.fields?.preset;
      if (savedPreset && (
        savedPreset.identity === oldName
        || (!savedPreset.identity && savedPreset.label === oldName)
        || (!savedPreset.identity && String(savedPreset.value ?? '') === oldName)
      )) {
        plan.fields.preset = { ...savedPreset, identity: newName, label: newName };
        changed = true;
      }
      const byRole = plan.fields?.promptEntries?.byRole;
      if (byRole && typeof byRole === 'object') {
        for (const roleState of Object.values(byRole)) {
          if (roleState && roleState.presetName === oldName) {
            roleState.presetName = newName;
            changed = true;
          }
        }
      }
    }
    if (Object.hasOwn(data.promptBaselines, oldName) && !Object.hasOwn(data.promptBaselines, newName)) {
      data.promptBaselines[newName] = data.promptBaselines[oldName];
      delete data.promptBaselines[oldName];
      changed = true;
    }
    for (const active of Object.values(data.promptActive)) {
      if (active && active.presetName === oldName) {
        active.presetName = newName;
        changed = true;
      }
    }
    if (companionRuntime.promptOverlay?.presetName === oldName) {
      companionRuntime.promptOverlay.presetName = newName;
    }
    if (companionRuntime.promptLastPresetName === oldName) {
      companionRuntime.promptLastPresetName = newName;
    }
    if (changed && !companionSave(data)) {
      companionNotice('warning', '预设已重命名，但配套侠方案引用未能同步保存；请重新打开方案管理检查。');
    }
  }
  function companionNotice(type, message) {
    try { host.notify(type, String(message || ''), '配套侠'); }
    catch (error) { console.info('[配套侠]', message, error); }
  }
  function companionId() {
    return 'kit-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }
  function companionForRole(role = companionCurrentRole()) {
    return role ? companionRead().plans.filter(p => p.roles.includes(role.key)) : [];
  }
  function companionEntryId(field, item) {
    if (field.id === 'profile') return item.selectId === 'connection_profiles';
    if (field.id === 'model') return item.section === '模型';
    return true;
  }
  function companionPromptMergeStateMaps(existing, current) {
    const merged = Object.create(null);
    for (const [id, enabled] of Object.entries(existing || {})) if (id) merged[id] = Boolean(enabled);
    for (const [id, enabled] of Object.entries(current || {})) if (id) merged[id] = Boolean(enabled);
    return merged;
  }
  function companionPromptExtendStateMap(existing, current) {
    const extended = companionPromptMergeStateMaps(existing, {});
    for (const [id, enabled] of Object.entries(current || {})) {
      if (id && !Object.prototype.hasOwnProperty.call(extended, id)) extended[id] = Boolean(enabled);
    }
    return extended;
  }
  function companionPromptBuildIndex(order, prompts) {
    const entries = Array.isArray(order) ? order : [];
    const promptList = Array.isArray(prompts) ? prompts : [];
    const byId = new Map();
    const promptMap = new Map();
    for (const entry of entries) {
      if (entry?.identifier == null) continue;
      const id = String(entry.identifier);
      if (!byId.has(id)) byId.set(id, entry);
    }
    for (const prompt of promptList) {
      if (prompt?.identifier == null) continue;
      promptMap.set(String(prompt.identifier), prompt);
    }
    return { byId, promptMap };
  }
  function companionPromptApplyStateMap(order, states, promptMap, canToggle, indexedById = null) {
    const entries = Array.isArray(order) ? order : [];
    const byId = indexedById || companionPromptBuildIndex(entries, []).byId;
    const result = { applied: [], changed: [], missing: [], locked: [], newEntries: [] };
    for (const [id, enabled] of Object.entries(states || {})) {
      const entry = byId.get(id);
      const prompt = promptMap.get(id);
      if (!entry || !prompt) { result.missing.push(id); continue; }
      if (!canToggle(prompt)) { result.locked.push(id); continue; }
      result.applied.push(id);
      const next = Boolean(enabled);
      if (Boolean(entry.enabled) !== next) { entry.enabled = next; result.changed.push(id); }
    }
    for (const entry of entries) {
      if (entry?.identifier == null) continue;
      const id = String(entry.identifier);
      if (!Object.prototype.hasOwnProperty.call(states || {}, id) && promptMap.has(id) && canToggle(promptMap.get(id))) {
        result.newEntries.push(id);
      }
    }
    return result;
  }
  function companionPromptBaselineRestoreIssue(order, prompts, states, canToggle, indexed = null) {
    const entries = Array.isArray(order) ? order : [];
    const maps = indexed || companionPromptBuildIndex(entries, prompts);
    const byId = maps.byId;
    const promptMap = maps.promptMap;
    const missing = [];
    const locked = [];
    for (const [id, enabled] of Object.entries(states || {})) {
      const entry = byId.get(id);
      const prompt = promptMap.get(id);
      if (!entry || !prompt) {
        missing.push(id);
        continue;
      }
      if (!canToggle(prompt) && Boolean(entry.enabled) !== Boolean(enabled)) locked.push(id);
    }
    return { missing, locked };
  }
  function companionPromptCurrentPresetName(context, manager) {
    try {
      const presetManager = context?.getPresetManager?.('openai');
      const selected = presetManager?.getSelectedPresetName?.();
      if (typeof selected === 'string' && selected.trim()) return selected.trim();
    } catch {}
    const configured = context?.chatCompletionSettings?.preset_settings_openai
      ?? manager?.serviceSettings?.preset_settings_openai;
    if (typeof configured === 'string' && configured.trim()) return configured.trim();
    const select = quickUI.select('settings_preset_openai');
    const option = select?.selectedOptions?.[0] || select?.options[select.selectedIndex];
    const label = String(option?.textContent || '').trim();
    return label && label !== '—' ? label : '';
  }
  function companionPromptOrder(manager) {
    if (!manager) return null;
    const strategy = manager.configuration?.promptOrder?.strategy || 'global';
    if (strategy === 'global') {
      const dummyId = manager.configuration?.promptOrder?.dummyId;
      const promptOrders = manager.serviceSettings?.prompt_order;
      const list = Array.isArray(promptOrders) ? promptOrders.find(item =>
        dummyId != null && String(item?.character_id) === String(dummyId)) : null;
      if (Array.isArray(list?.order)) return list.order;
    }
    try {
      const order = manager.getPromptOrderForCharacter?.(manager.activeCharacter);
      if (Array.isArray(order)) return order;
    } catch {}
    return null;
  }
  function companionPromptCanToggle(manager, prompt) {
    if (!prompt || !prompt.identifier) return false;
    try {
      if (typeof manager.isPromptToggleAllowed === 'function') return Boolean(manager.isPromptToggleAllowed(prompt));
    } catch { return false; }
    if (prompt.marker) return false;
    const disabled = manager.configuration?.toggleDisabled;
    return !(Array.isArray(disabled) ? disabled : []).includes(prompt.identifier);
  }
  function companionPromptSnapshotFromManager(manager, presetName) {
    const order = companionPromptOrder(manager);
    const prompts = manager?.serviceSettings?.prompts;
    if (!Array.isArray(order) || !Array.isArray(prompts) || !prompts.length) {
      throw new Error('原生预设条目列表尚未就绪。请先在酒馆加载一个对话补全预设。');
    }
    const promptMap = new Map(prompts.filter(prompt => prompt?.identifier != null)
      .map(prompt => [String(prompt.identifier), prompt]));
    const states = Object.create(null);
    for (const entry of order) {
      if (entry?.identifier == null) continue;
      const id = String(entry.identifier);
      const prompt = promptMap.get(id);
      if (!prompt || !companionPromptCanToggle(manager, prompt)) continue;
      states[id] = Boolean(entry.enabled);
    }
    if (!Object.keys(states).length) throw new Error('当前预设没有可记录的可切换条目。');
    return { presetName, states };
  }
  function companionPromptApplyToManager(manager, states, indexed = null) {
    const order = companionPromptOrder(manager);
    const prompts = manager?.serviceSettings?.prompts;
    if (!Array.isArray(order) || !Array.isArray(prompts)) throw new Error('原生预设条目列表尚未就绪。');
    const maps = indexed || companionPromptBuildIndex(order, prompts);
    return companionPromptApplyStateMap(order, states, maps.promptMap,
      prompt => companionPromptCanToggle(manager, prompt), maps.byId);
  }
  function companionPromptStoreBaseline(presetName, states, extend = false) {
    if (!presetName) return false;
    const data = companionRead();
    const next = extend
      ? companionPromptExtendStateMap(data.promptBaselines[presetName], states)
      : companionPromptMergeStateMaps({}, states);
    if (JSON.stringify(data.promptBaselines[presetName] || {}) === JSON.stringify(next)) return true;
    data.promptBaselines[presetName] = next;
    return companionSave(data);
  }
  function companionPromptEnsureBaseline(manager, presetName) {
    const current = companionPromptSnapshotFromManager(manager, presetName);
    const data = companionRead();
    const existing = data.promptBaselines[presetName];
    const baseline = existing
      ? companionPromptExtendStateMap(existing, current.states)
      : companionPromptMergeStateMaps({}, current.states);
    if (JSON.stringify(existing || {}) !== JSON.stringify(baseline)) {
      data.promptBaselines[presetName] = baseline;
      if (!companionSave(data)) throw new Error('无法保存预设原始条目状态，已停止覆盖。');
    }
    return baseline;
  }
  function companionPromptRestoreBaseline(manager, presetName, fallbackBaseline = null, snapshot = null) {
    const fail = message => {
      const error = new Error(message);
      error.code = 'TLE_PROMPT_BASELINE_RESTORE_FAILED';
      return error;
    };
    let baseline = null;
    try { baseline = (snapshot || companionRead()).promptBaselines[presetName]; } catch {}
    if (!baseline || typeof baseline !== 'object' || !Object.keys(baseline).length) baseline = fallbackBaseline;
    if (!baseline || typeof baseline !== 'object' || !Object.keys(baseline).length) {
      throw fail('找不到预设「' + (presetName || '未知') + '」的原始条目状态。');
    }
    const order = companionPromptOrder(manager);
    const prompts = manager?.serviceSettings?.prompts;
    if (!Array.isArray(order) || !Array.isArray(prompts)) {
      throw fail('预设「' + (presetName || '未知') + '」的原始条目列表尚未就绪，无法安全恢复。');
    }
    const canToggle = prompt => companionPromptCanToggle(manager, prompt);
    const index = companionPromptBuildIndex(order, prompts);
    const issue = companionPromptBaselineRestoreIssue(order, prompts, baseline, canToggle, index);
    if (issue.missing.length || issue.locked.length) {
      const details = [];
      if (issue.missing.length) details.push('找不到条目标识：' + issue.missing.slice(0, 8).join('、') + (issue.missing.length > 8 ? ' 等' : ''));
      if (issue.locked.length) details.push('条目被锁定且当前状态与原始状态不同：' + issue.locked.slice(0, 8).join('、') + (issue.locked.length > 8 ? ' 等' : ''));
      throw fail('预设「' + (presetName || '未知') + '」的原始条目状态无法完整恢复（' + details.join('；') + '）。为避免角色专属状态串用，已停止后续操作。');
    }
    const result = companionPromptApplyStateMap(order, baseline, index.promptMap, canToggle, index.byId);
    const verify = companionPromptBaselineRestoreIssue(order, prompts, baseline, canToggle, index);
    if (verify.missing.length || verify.locked.length) {
      const details = [];
      if (verify.missing.length) details.push('找不到条目标识：' + verify.missing.join('、'));
      if (verify.locked.length) details.push('无法恢复的锁定条目标识：' + verify.locked.join('、'));
      throw fail('预设「' + (presetName || '未知') + '」恢复后核验失败（' + details.join('；') + '）。为避免角色专属状态串用，已停止后续操作。');
    }
    return { baseline, result };
  }

  function companionPromptMarkActive(overlay) {
    if (!overlay?.roleKey || !overlay.presetName) return;
    const data = companionRead();
    data.promptActive[overlay.roleKey] = {
      planId: overlay.planId || null,
      presetName: overlay.presetName,
      source: overlay.source || 'custom',
      ...(overlay.schemeId ? { schemeId: overlay.schemeId } : {}),
    };
    companionSave(data);
  }
  function companionPromptClearActive(overlay, snapshot = null) {
    if (!overlay?.roleKey) return;
    const data = snapshot || companionRead();
    const active = data.promptActive[overlay.roleKey];
    const sameIdentity = overlay.planId
      ? active?.planId === overlay.planId
      : !active?.planId && (!overlay.source || active?.source === overlay.source);
    if (active && sameIdentity) {
      delete data.promptActive[overlay.roleKey];
      companionSave(data);
    }
  }
  function companionInstallPromptSaveBridge(manager) {
    if (!manager || typeof manager.saveServiceSettings !== 'function') return;
    const previous = manager[COMPANION_PROMPT_BRIDGE_KEY];
    if (previous?.wrapper === manager.saveServiceSettings && previous.owner === state) {
      companionRuntime.promptManager = manager;
      companionRuntime.promptBridge = { manager, ...previous };
      return;
    }
    if (previous?.wrapper === manager.saveServiceSettings && typeof previous.original === 'function') {
      manager.saveServiceSettings = previous.original;
    }
    const original = manager.saveServiceSettings;
    const wrapper = function (...args) {
      if (signal.aborted || companionRuntime.applying || companionRuntime.promptSuppressSettingsEvent) {
        return original.apply(this, args);
      }
      const context = host.getTavernContext?.() || {};
      const role = companionCurrentRole();
      const presetName = companionPromptCurrentPresetName(context, manager);
      const strategy = manager.configuration?.promptOrder?.strategy || 'global';
      const overlay = companionRuntime.promptOverlay;
      const ownsOverlay = Boolean(overlay && role?.key === overlay.roleKey
        && presetName === overlay.presetName);

      if (strategy !== 'global') {
        if (overlay && !ownsOverlay) {
          companionRuntime.promptOverlay = null;
          companionPromptClearActive(overlay);
        }
        return original.apply(this, args);
      }
      if (!presetName) {
        if (overlay) {
          companionNotice('warning', '无法识别当前预设名称；已取消原生保存，以免角色专属条目开关污染预设。');
          return Promise.reject(new Error('无法识别当前预设名称，已取消保存。'));
        }
        return original.apply(this, args);
      }

      const restoreBaseline = (fallback = null) => {
        const restored = companionPromptRestoreBaseline(manager, presetName, fallback);
        manager.render?.(false);
        return restored.baseline;
      };
      const restoreLiveSnapshot = snapshot => {
        if (signal.aborted || !overlay || companionRuntime.promptOverlay !== overlay) return;
        const currentRole = companionCurrentRole();
        const currentPreset = companionPromptCurrentPresetName(host.getTavernContext?.() || {}, manager);
        if (currentRole?.key !== overlay.roleKey || currentPreset !== overlay.presetName) return;
        try {
          companionPromptApplyToManager(manager, snapshot.states);
          manager.render?.(false);
        } catch (error) {
          companionNotice('warning', '原生保存已完成，但未能恢复当前条目界面状态：' + (error?.message || String(error)));
          console.warn('[配套侠] 保存后恢复当前条目界面状态失败', error);
        }
      };
      const callOriginal = () => {
        companionRuntime.promptSuppressSettingsEvent = true;
        let pending;
        try { pending = original.apply(this, args); }
        catch (error) {
          companionRuntime.promptSuppressSettingsEvent = false;
          throw error;
        }
        return Promise.resolve(pending).finally(() => {
          if (companionRuntime.promptSuppressSettingsEvent) companionRuntime.promptSuppressSettingsEvent = false;
        });
      };

      if (overlay && !ownsOverlay) {
        if (presetName === overlay.presetName) {
          try { restoreBaseline(); }
          catch (error) {
            companionNotice('error', '无法恢复预设原始条目状态，本次原生保存已取消，以免污染预设。');
            return Promise.reject(error);
          }
          manager.render?.(false);
        }
        companionRuntime.promptOverlay = null;
        companionPromptClearActive(overlay);
      }

      let snapshot;
      try { snapshot = companionPromptSnapshotFromManager(manager, presetName); }
      catch (error) {
        if (!ownsOverlay) return original.apply(this, args);
        try { restoreBaseline(); }
        catch (restoreError) {
          companionNotice('error', '无法恢复预设原始条目状态，本次原生保存已取消，以免污染预设。');
          console.warn('[配套侠] 保存前恢复预设原始条目状态失败', restoreError);
          return Promise.reject(restoreError);
        }
        companionNotice('warning', '当前条目列表暂不可读取；已恢复预设原始开关，本次只保存原始状态。');
        return callOriginal();
      }

      if (!ownsOverlay) {
        companionPromptStoreBaseline(presetName, snapshot.states, false);
        return callOriginal();
      }

      try {
        const baseline = companionRead().promptBaselines[presetName];
        if (!baseline || typeof baseline !== 'object' || !Object.keys(baseline).length) {
          throw new Error('找不到预设原始条目状态，已取消保存。');
        }
        if (!companionPromptStoreBaseline(presetName, snapshot.states, true)) {
          throw new Error('无法记录新条目的原始状态，已取消保存。');
        }
        const nextBaseline = companionRead().promptBaselines[presetName] || baseline;
        restoreBaseline(nextBaseline);
      } catch (error) {
        companionNotice('error', '无法安全恢复预设原始条目状态，本次原生保存已取消，以免污染预设。');
        console.warn('[配套侠] 保存前恢复原始预设条目状态失败', error);
        return Promise.reject(error);
      }

      manager.render?.(false);
      companionRuntime.promptSuppressSettingsEvent = true;
      let pending;
      try { pending = original.apply(this, args); }
      catch (error) {
        companionRuntime.promptSuppressSettingsEvent = false;
        restoreLiveSnapshot(snapshot);
        throw error;
      }
      return Promise.resolve(pending).finally(() => {
        if (companionRuntime.promptSuppressSettingsEvent) companionRuntime.promptSuppressSettingsEvent = false;
        // Persist the preset baseline, then restore the exact live state the user was editing.
        // Never re-read or reapply a saved role scheme after an ordinary settings save.
        restoreLiveSnapshot(snapshot);
      });
    };
    const bridge = { owner: state, original, wrapper };
    try {
      manager[COMPANION_PROMPT_BRIDGE_KEY] = bridge;
      manager.saveServiceSettings = wrapper;
      companionRuntime.promptManager = manager;
      companionRuntime.promptBridge = { manager, ...bridge };
    } catch (error) {
      console.warn('[配套侠] 无法接入原生提示词保存接口', error);
    }
  }
  async function companionPromptLoadModule() {
    if (companionRuntime.promptModule) return companionRuntime.promptModule;
    if (!companionRuntime.promptModulePromise) {
      companionRuntime.promptModulePromise = Promise.resolve()
        .then(() => quickUI.importScript('/scripts/openai.js'));
    }
    const pending = companionRuntime.promptModulePromise;
    try {
      const module = await pending;
      if (!module) throw new Error('原生对话补全管理器模块为空。');
      companionRuntime.promptModule = module;
      return module;
    } catch (error) {
      if (companionRuntime.promptModulePromise === pending) companionRuntime.promptModulePromise = null;
      throw error;
    }
  }
  async function companionPromptManager(waitForReady = true) {
    const active = companionRuntime.promptManagerRequest;
    if (active && (active.waitForReady || !waitForReady)) return active.promise;
    const request = (async () => {
      let module;
      try { module = await companionPromptLoadModule(); }
      catch (error) { throw new Error('无法读取酒馆原生对话补全管理器：' + (error?.message || error)); }
      try { await module?.getPresetApplicationPromise?.(); }
      catch (error) { throw new Error('预设切换尚未完成：' + (error?.message || error)); }
      const attempts = waitForReady ? 20 : 1;
      for (let i = 0; i < attempts && !signal.aborted; i++) {
        const manager = module?.promptManager;
        const order = companionPromptOrder(manager);
        if (manager && Array.isArray(manager.serviceSettings?.prompts) && Array.isArray(order) && order.length) {
          companionInstallPromptSaveBridge(manager);
          const context = host.getTavernContext?.() || {};
          return {
            manager, context, order,
            presetName: companionPromptCurrentPresetName(context, manager),
            strategy: manager.configuration?.promptOrder?.strategy || 'global',
          };
        }
        if (i + 1 < attempts) await new Promise(resolve => HOST_WIN.setTimeout(resolve, 50));
      }
      throw new Error('原生对话补全条目管理器尚未就绪。请先在酒馆加载对话补全预设，再重试。');
    })();
    const record = { waitForReady, promise: request };
    companionRuntime.promptManagerRequest = record;
    try { return await request; }
    finally {
      if (companionRuntime.promptManagerRequest === record) companionRuntime.promptManagerRequest = null;
    }
  }
  function companionPromptContextSignature(manager, order = companionPromptOrder(manager)) {
    const prompts = manager?.serviceSettings?.prompts;
    if (!Array.isArray(order) || !Array.isArray(prompts)) return '';
    const configuration = manager.configuration || {};
    const promptOrder = configuration.promptOrder || {};
    const toggleDisabled = Array.isArray(configuration.toggleDisabled)
      ? configuration.toggleDisabled.map(id => String(id)).sort()
      : [];
    return JSON.stringify({
      strategy: promptOrder.strategy || 'global',
      dummyId: promptOrder.dummyId == null ? null : String(promptOrder.dummyId),
      activeCharacter: manager.activeCharacter == null ? null : String(manager.activeCharacter),
      toggleDisabled,
      order: order.map(entry => [
        entry?.identifier == null ? null : String(entry.identifier),
        Boolean(entry?.enabled),
      ]),
      prompts: prompts.map(prompt => [
        prompt?.identifier == null ? null : String(prompt.identifier),
        Boolean(prompt?.marker),
        companionPromptCanToggle(manager, prompt),
      ]),
    });
  }
  async function companionPromptReadCurrentState() {
    const { manager, presetName } = await companionPromptManager(true);
    if (!presetName) throw new Error('无法识别当前加载的对话补全预设名称。');
    return companionPromptSnapshotFromManager(manager, presetName);
  }
  async function companionPromptResetOverlay() {
    if (!companionRuntime.promptOverlay) return { changed: 0 };
    try {
      const manager = companionRuntime.promptManager || (await companionPromptManager(true)).manager;
      companionRuntime.promptManager = manager;
      const context = host.getTavernContext?.() || {};
      const presetName = companionPromptCurrentPresetName(context, manager);
      const strategy = manager.configuration?.promptOrder?.strategy || 'global';
      const overlay = companionRuntime.promptOverlay;
      if (!overlay || signal.aborted) return { changed: 0 };
      // Re-read after any asynchronous manager load. Share this fresh snapshot
      // between baseline validation and active-record cleanup.
      const data = companionRead();
      let result = { changed: [] };
      if (strategy === 'global' && !presetName) {
        throw new Error('无法识别当前预设名称，不能安全恢复上一角色的原始条目状态。');
      }
      if (strategy === 'global' && presetName === overlay.presetName) {
        const restored = companionPromptRestoreBaseline(manager, overlay.presetName, null, data);
        result = restored.result;
      }
      companionRuntime.promptOverlay = null;
      companionPromptClearActive(overlay, data);
      if (result.changed?.length) manager.render?.(false);
      return { changed: result.changed?.length || 0 };
    } catch (error) {
      return { changed: 0, issue: error?.message || String(error) };
    }
  }
  function companionPromptPresetDescriptor(presetName) {
    const name = String(presetName || '').trim();
    return {
      selectId: 'settings_preset_openai',
      identity: name,
      label: name,
      value: name,
    };
  }

  async function companionEnsurePromptPreset(plan, role, saved, reasoningToken = null) {
    const mode = saved?.mode || 'custom';
    let targetPreset = String(saved?.presetName || '').trim();
    if (mode === 'shared') {
      const scheme = resourceCatalog.getPromptEntryScheme(saved?.schemeId);
      if (!scheme) throw new Error('角色配套引用的公共条目方案已不存在，请重新选择方案。');
      targetPreset = scheme.presetName;
    } else if (mode === 'followPreset') {
      const explicit = plan?.fields?.preset;
      const explicitName = String(explicit?.identity || explicit?.label || explicit?.value || '').trim();
      targetPreset = explicitName || targetPreset;
    }
    if (mode === 'followPreset') {
      const currentName = targetPreset || companionPromptCurrentPresetName(
        host.getTavernContext?.() || {}, companionRuntime.promptManager
      );
      if (currentName && !resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(currentName))) {
        return { changed: false, prepared: { presetName: currentName } };
      }
      targetPreset = currentName;
    }
    let current = await companionPromptManager(true);
    if (!targetPreset) throw new Error('角色专属条目没有记录所属预设，无法安全应用。');
    const explicitPreset = plan?.fields?.preset;
    if (explicitPreset) {
      const explicitNames = [explicitPreset.identity, explicitPreset.label, explicitPreset.value]
        .map(value => String(value ?? '').trim()).filter(Boolean);
      if (!explicitNames.includes(targetPreset)) {
        throw new Error('方案预设「' + (explicitPreset.label || explicitPreset.value || '未知')
          + '」与角色专属条目记录的预设「' + targetPreset + '」不一致。为避免恢复到错误预设，已停止该项。');
      }
    }
    if (current.presetName === targetPreset) return { changed: false, prepared: current };
    const catalog = await resourceCatalog.list('preset', { mount: true, signal });
    if (signal.aborted || companionCurrentRole()?.key !== role.key) throw new Error('角色已切换，停止加载方案预设。');
    const choice = (Array.isArray(catalog) ? catalog : []).find(item =>
      item.selectId === 'settings_preset_openai' && !item.disabled
      && [item.identity, item.label, item.value].some(value => String(value ?? '').trim() === targetPreset));
    if (!choice) throw new Error('当前酒馆的对话补全预设列表中找不到「' + targetPreset + '」。请确认该预设仍存在。');
    await resourceCatalog.apply('preset', choice, reasoningToken == null ? signal : {
      transitionToken: reasoningToken,
      transitionSignal: resourceCatalog.getRoleTransitionSignal(reasoningToken),
    });
    if (signal.aborted || companionCurrentRole()?.key !== role.key
      || (reasoningToken != null && !resourceCatalog.isRoleTransitionCurrent(reasoningToken))) {
      const error = new Error('角色方案事务已取消，停止加载方案预设。');
      error.code = 'TLE_COMPANION_TRANSITION_SUPERSEDED';
      throw error;
    }
    const presetWait = await resourceCatalog.waitForRolePreset(reasoningToken);
    if (presetWait.status === 'superseded') {
      const error = new Error('角色方案预设加载已被新的操作取代。');
      error.code = 'TLE_COMPANION_TRANSITION_SUPERSEDED';
      throw error;
    }
    if (presetWait.status === 'preset-timeout') {
      throw new Error('宿主未确认预设「' + targetPreset + '」加载完成；为避免应用错误格式，已停止后续推理格式操作。');
    }
    current = await companionPromptManager(true);
    if (current.presetName === targetPreset) return { changed: true, prepared: current };
    throw new Error('宿主已确认预设切换，但原生条目管理器当前读取到「' + (current.presetName || '未知预设')
      + '」，与目标「' + targetPreset + '」不一致。');
  }

  function companionPromptResolveRoleState(saved, plan, currentPresetName = '') {
    const mode = saved?.mode || 'custom';
    if (mode === 'shared') {
      const scheme = resourceCatalog.getPromptEntryScheme(saved?.schemeId);
      if (!scheme) throw new Error('角色配套引用的公共条目方案已不存在，请重新选择方案。');
      return {
        presetName: scheme.presetName,
        states: companionPromptMergeStateMaps({}, scheme.states),
        source: 'shared',
        schemeId: scheme.id,
      };
    }
    if (mode === 'followPreset') {
      const targetPreset = String(saved?.presetName
        || plan?.fields?.preset?.identity
        || plan?.fields?.preset?.label
        || plan?.fields?.preset?.value
        || currentPresetName
        || '').trim();
      const scheme = targetPreset
        ? resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(targetPreset))
        : null;
      if (!scheme) return null;
      return {
        presetName: scheme.presetName,
        states: companionPromptMergeStateMaps({}, scheme.states),
        source: 'preset-default',
        schemeId: scheme.id,
      };
    }
    return {
      presetName: String(saved?.presetName || '').trim(),
      states: companionPromptMergeStateMaps({}, saved?.states),
      source: 'custom',
    };
  }

  async function companionPromptPreflight(resolvedState, prepared = null) {
    if (!resolvedState?.presetName || !resolvedState?.states
      || !Object.keys(resolvedState.states).length) return null;
    try {
      const resolved = prepared?.manager && prepared.presetName === resolvedState.presetName
        ? prepared
        : await companionPromptManager(true);
      const { manager, presetName, strategy } = resolved;
      if (resolvedState.presetName !== presetName) {
        return { skippedReason: '方案记录的预设为「' + resolvedState.presetName
          + '」，当前加载的是「' + (presetName || '未知预设')
          + '」。请先加载方案对应的预设，或重新读取当前条目状态。' };
      }
      if (strategy === 'global') {
        companionPromptEnsureBaseline(manager, presetName);
        companionPromptRestoreBaseline(manager, presetName);
      }
      return {
        manager,
        presetName,
        strategy,
        signature: companionPromptContextSignature(manager),
        baselinePrepared: strategy === 'global',
      };
    } catch (error) {
      if (error?.code === 'TLE_PROMPT_BASELINE_RESTORE_FAILED') throw error;
      return { skippedReason: error?.message || '当前无法读取原生预设条目状态。' };
    }
  }

  async function companionPromptApplyPromptEntries(resolvedState, role, planId, prepared = null) {
    if (!resolvedState?.states || !Object.keys(resolvedState.states).length) {
      return { noRoleState: true, applied: [], changed: [], missing: [], locked: [], newEntries: [] };
    }
    let resolved = null;
    let baselinePrepared = false;
    if (prepared?.manager) {
      try {
        const module = await companionPromptLoadModule();
        await module?.getPresetApplicationPromise?.();
        const manager = module?.promptManager;
        if (manager === prepared.manager) {
          const context = host.getTavernContext?.() || {};
          const presetName = companionPromptCurrentPresetName(context, manager);
          const strategy = manager.configuration?.promptOrder?.strategy || 'global';
          const order = companionPromptOrder(manager);
          const signature = companionPromptContextSignature(manager, order);
          if (presetName === prepared.presetName && strategy === prepared.strategy
            && signature && signature === prepared.signature) {
            resolved = { manager, context, order, presetName, strategy };
            baselinePrepared = prepared.baselinePrepared === true && strategy === 'global';
            companionInstallPromptSaveBridge(manager);
          }
        }
      } catch {}
    }
    if (!resolved) {
      resolved = await companionPromptManager(true);
      baselinePrepared = false;
    }
    const { manager, presetName, strategy } = resolved;
    if (signal.aborted || companionCurrentRole()?.key !== role.key) {
      throw new Error('角色已切换，停止应用旧方案。');
    }
    if (!resolvedState.presetName || resolvedState.presetName !== presetName) {
      throw new Error('方案记录的预设为「' + (resolvedState.presetName || '未知')
        + '」，当前加载的是「' + (presetName || '未知预设')
        + '」。请先加载方案对应的预设，或重新读取当前条目状态。');
    }
    if (strategy === 'global' && !baselinePrepared) {
      companionPromptEnsureBaseline(manager, presetName);
      companionPromptRestoreBaseline(manager, presetName);
    }
    const result = companionPromptApplyToManager(manager, resolvedState.states);
    manager.render?.(false);
    const overlay = {
      roleKey: role.key,
      planId,
      presetName,
      source: resolvedState.source || 'custom',
      ...(resolvedState.schemeId ? { schemeId: resolvedState.schemeId } : {}),
    };
    if (result.applied.length) {
      companionRuntime.promptOverlay = overlay;
      companionPromptMarkActive(overlay);
    }
    if (strategy !== 'global' && result.changed.length && typeof manager.saveServiceSettings === 'function') {
      await manager.saveServiceSettings();
    }
    return result;
  }

  async function companionPromptApplyPresetDefault(presetName, options = {}) {
    const targetPreset = String(presetName || '').trim();
    if (!targetPreset) return { noScheme: true, applied: [], changed: [], missing: [], locked: [] };
    if (options.resetExisting !== false && companionRuntime.promptOverlay) {
      const reset = await companionPromptResetOverlay();
      if (reset.issue) throw new Error(reset.issue);
    }
    const scheme = resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(targetPreset));
    if (!scheme) return { noScheme: true, applied: [], changed: [], missing: [], locked: [] };
    const resolved = options.prepared?.manager
      ? options.prepared
      : await companionPromptManager(true);
    const { manager, presetName: loadedPreset, strategy } = resolved;
    if (loadedPreset !== scheme.presetName) {
      throw new Error('默认条目方案属于预设「' + scheme.presetName + '」，当前加载的是「' + (loadedPreset || '未知') + '」。');
    }
    if (strategy === 'global') {
      companionPromptEnsureBaseline(manager, loadedPreset);
      companionPromptRestoreBaseline(manager, loadedPreset);
    }
    const result = companionPromptApplyToManager(manager, scheme.states);
    // Keep live native entry switches which an older saved scheme did not
    // record, even when restoring the baseline reset their values.
    if (options.preserveUnrecorded) {
      companionPromptApplyToManager(manager, options.preserveUnrecorded);
    }
    manager.render?.(false);
    const role = options.role || companionCurrentRole();
    if (result.applied.length && role?.key) {
      const overlay = {
        roleKey: role.key,
        planId: options.planId || null,
        presetName: loadedPreset,
        source: 'preset-default',
        schemeId: scheme.id,
      };
      companionRuntime.promptOverlay = overlay;
      companionPromptMarkActive(overlay);
    }
    if (strategy !== 'global' && result.changed.length && typeof manager.saveServiceSettings === 'function') {
      await manager.saveServiceSettings();
    }
    return { ...result, scheme };
  }

  async function companionPromptApplySharedScheme(schemeId, options = {}) {
    const scheme = resourceCatalog.getPromptEntryScheme(schemeId);
    if (!scheme) throw new Error('所选公共条目方案已不存在，请刷新方案列表。');
    if (options.resetExisting !== false && companionRuntime.promptOverlay) {
      const reset = await companionPromptResetOverlay();
      if (reset.issue) throw new Error(reset.issue);
    }
    const resolved = options.prepared?.manager
      ? options.prepared
      : await companionPromptManager(true);
    const { manager, presetName, strategy } = resolved;
    if (presetName !== scheme.presetName) {
      throw new Error('方案「' + scheme.name + '」属于预设「' + scheme.presetName
        + '」，当前加载的是「' + (presetName || '未知预设') + '」。');
    }
    if (strategy === 'global') {
      companionPromptEnsureBaseline(manager, presetName);
      companionPromptRestoreBaseline(manager, presetName);
    }
    const result = companionPromptApplyToManager(manager, scheme.states);
    // Keep live native entry switches which an older saved scheme did not
    // record, even when restoring the baseline reset their values.
    if (options.preserveUnrecorded) {
      companionPromptApplyToManager(manager, options.preserveUnrecorded);
    }
    manager.render?.(false);
    const role = options.role || companionCurrentRole();
    if (result.applied.length && role?.key) {
      const overlay = {
        roleKey: role.key,
        planId: options.planId || null,
        presetName,
        source: 'shared',
        schemeId: scheme.id,
      };
      companionRuntime.promptOverlay = overlay;
      companionPromptMarkActive(overlay);
    }
    if (strategy !== 'global' && result.changed.length && typeof manager.saveServiceSettings === 'function') {
      await manager.saveServiceSettings();
    }
    return { ...result, scheme };
  }

  function companionPromptOnSettingsUpdated() {
    if (signal.aborted) return;
    if (companionRuntime.promptSuppressSettingsEvent) {
      companionRuntime.promptSuppressSettingsEvent = false;
    }
    if (companionRuntime.applying) return;
    const context = host.getTavernContext?.() || {};
    const presetName = companionPromptCurrentPresetName(context, companionRuntime.promptManager);
    if (!presetName) return;
    if (!companionRuntime.promptLastPresetName) {
      companionRuntime.promptLastPresetName = presetName;
      return;
    }
    if (presetName === companionRuntime.promptLastPresetName) {
      if (state.chatTools.open && companionRuntime.promptOverlay?.schemeId) void companionRefreshQuickPrompt();
      return;
    }
    const previousPreset = companionRuntime.promptLastPresetName;
    companionRuntime.promptLastPresetName = presetName;
    quickCustom = null;
    if (state.chatTools.open) { const select = pageRoot?.querySelector('[data-companion-prompt-quick]'); if (select) select.disabled = true; }
    void companionPromptApplyPresetDefault(presetName).catch(error => {
      if (signal.aborted) return;
      if (companionPromptCurrentPresetName(host.getTavernContext?.() || {}, companionRuntime.promptManager) === presetName) {
        companionRuntime.promptLastPresetName = previousPreset;
      }
      companionNotice('warning', '预设「' + presetName + '」的默认条目方案未能应用：' + (error?.message || String(error)));
    }).finally(() => { if (state.chatTools.open) void companionRefreshQuickPrompt(); });
  }

  async function companionCatalogs() {
    const run = async () => {
    const catalogs = {};
    for (const type of ['api', 'preset', 'reasoning', 'worldInfo', 'theme']) {
      try {
        // Catalogs are read from TLE's own host-aware quick-switch resolvers.
        catalogs[type] = await resourceCatalog.list(type, { mount: false, signal });
      } catch (error) {
        catalogs[type] = [];
        console.warn('[配套侠] 无法读取 ' + type + ' 列表', error);
      }
    }
    try { catalogs.promptEntries = await companionPromptReadCurrentState(); }
    catch (error) {
      catalogs.promptEntries = null;
      catalogs.promptEntriesError = error?.message || String(error);
      console.info('[配套侠] 当前无法读取原生预设条目状态：' + catalogs.promptEntriesError);
    }
    try { catalogs.promptEntrySchemes = resourceCatalog.getPromptEntrySchemes(); }
    catch (error) {
      catalogs.promptEntrySchemes = [];
      console.info('[配套侠] 当前无法读取公共条目方案：' + (error?.message || String(error)));
    }
    return catalogs;
    };
    return performanceSampler?.measure ? performanceSampler.measure('session.companion.catalogs', run) : run();
  }
  function companionSnapshot(catalogs, role) {
    const fields = {};
    for (const field of COMPANION_FIELDS) {
      if (field.id === 'promptEntries') {
        if (role && catalogs.promptEntries) {
          fields.promptEntries = { byRole: { [role.key]: {
            mode: 'custom',
            presetName: catalogs.promptEntries.presetName,
            states: companionPromptMergeStateMaps({}, catalogs.promptEntries.states),
          } } };
        }
        continue;
      }
      if (field.id === 'worldInfo') {
        const selected = (catalogs.worldInfo || []).filter(item => item.selected && !item.disabled && item.value != null && String(item.value) !== '');
        const items = selected.map(item => ({ value: String(item.value), label: item.label }));
        fields.worldInfo = {
          selectId: 'world_info',
          value: items.map(item => item.value),
          items,
          label: items.length ? `已选 ${items.length} 本：${items.map(item => item.label).join('、')}` : '未启用全局世界书',
        };
        continue;
      }
      const item = (catalogs[field.type] || []).find(e => e.selected && companionEntryId(field, e));
      if (item) fields[field.id] = {
        selectId: item.selectId, value: item.value, label: item.label,
        ...(field.id === 'preset' && item.identity ? { identity: item.identity } : {}),
      };
    }
    return fields;
  }
  function companionPlanPreview(plan, role) {
    const preview = quickUI.node('div', 'tle-companion-preview');
    const fields = COMPANION_FIELDS.filter(field => field.id === 'promptEntries'
      ? Boolean(plan.fields?.promptEntries?.byRole?.[role?.key])
      : Boolean(plan.fields?.[field.id]));
    if (!fields.length) {
      preview.append(quickUI.node('small', 'tle-companion-preview-empty', '空方案'));
      return preview;
    }
    for (const field of fields) {
      const saved = field.id === 'promptEntries'
        ? plan.fields.promptEntries.byRole[role.key]
        : plan.fields[field.id] || {};
      const item = quickUI.node('div', 'tle-companion-preview-item'
        + (field.id === 'worldInfo' ? ' is-world-info' : ''));
      const label = quickUI.node('span', 'tle-companion-preview-label', field.name);
      const rawValue = field.id === 'promptEntries'
        ? (saved.mode === 'followPreset'
          ? '跟随预设默认方案'
          : saved.mode === 'shared'
            ? ((resourceCatalog.getPromptEntryScheme(saved.schemeId)?.name || '已保存方案') + ' · ' + (saved.presetName || '未知预设'))
            : ('自定义 · ' + Object.keys(saved.states || {}).length + ' 项 · ' + (saved.presetName || '未知预设')))
        : saved.label ?? saved.value;
      const valueText = Array.isArray(rawValue)
        ? rawValue.map(value => String(value)).join('、')
        : rawValue == null || rawValue === '' ? '—' : String(rawValue);
      const value = quickUI.node('span', 'tle-companion-preview-value', valueText);
      item.append(label, value);
      preview.append(item);
    }
    return preview;
  }
  function companionTextButton(label, action) {
    const button = quickUI.button(label, action, 'menu_button');
    button.classList.remove('menu_button_icon');
    return button;
  }

  function companionChooseReasoningConflict({ roleTarget, presetTarget, preset, signal }) {
    return new Promise(resolve => {
      let settled = false;
      let shell = null;
      const onPanelAbort = () => finish(null);
      const finish = value => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener?.('abort', onAbort);
        shell?.abort?.signal?.removeEventListener?.('abort', onPanelAbort);
        try { if (shell && quickUI.isCurrentPanel(shell)) quickUI.closePanel(false); } catch {}
        resolve(value);
      };
      const onAbort = () => finish(null);
      if (signal?.aborted || !quickUI?.makePanel) { resolve(null); return; }
      shell = quickUI.makePanel('推理格式绑定冲突', null, 'preset-reasoning-conflict');
      shell?.abort?.signal?.addEventListener?.('abort', onPanelAbort, { once: true });
      shell?.abort?.signal?.addEventListener('abort', onAbort, { once: true });
      const description = quickUI.node('p', 'tle-muted',
        '当前角色方案与预设「' + String(preset?.label || preset?.identity || '当前预设') + '」绑定的推理格式不一致。请选择本次应用使用的格式。');
      const options = quickUI.node('div', 'tle-companion-reasoning-options');
      const roleLabel = quickUI.node('label', 'tle-companion-reasoning-option');
      const roleRadio = quickUI.node('input');
      roleRadio.type = 'radio'; roleRadio.name = 'tle-companion-reasoning-choice'; roleRadio.value = 'role'; roleRadio.checked = true;
      roleLabel.append(roleRadio, quickUI.node('span', '', '使用角色方案 · ' + String(roleTarget?.label || roleTarget?.value || '原有格式')));
      const presetLabel = quickUI.node('label', 'tle-companion-reasoning-option');
      const presetRadio = quickUI.node('input');
      presetRadio.type = 'radio'; presetRadio.name = 'tle-companion-reasoning-choice'; presetRadio.value = 'preset';
      presetLabel.append(presetRadio, quickUI.node('span', '', '使用预设绑定 · ' + String(presetTarget?.label || presetTarget?.value || '预设格式')));
      options.append(roleLabel, presetLabel);
      const note = quickUI.node('small', 'tle-muted', '选择预设绑定会同步保存到当前角色配套方案；选择角色方案则保留原配置。两种选择都不会修改预设自身的绑定关系。');
      const actions = quickUI.node('div', 'tle-companion-actions');
      actions.append(
        companionTextButton('确定', () => finish(roleRadio.checked ? 'role' : 'preset')),
        companionTextButton('取消', () => finish(null)),
      );
      shell.body.append(description, options, note, actions);
      signal?.addEventListener?.('abort', onAbort, { once: true });
    });
  }

  function companionSaveRoleReasoning(planId, roleKey, target, meta) {
    if (signal.aborted || companionCurrentRole()?.key !== roleKey
      || !resourceCatalog.isRoleTransitionCurrent(meta?.token)) return false;
    const data = companionRead();
    const plan = data.plans.find(item => item.id === planId && item.roles.includes(roleKey));
    if (!plan) return false;
    const current = plan.fields?.reasoning;
    if (current?.selectId === 'reasoning_select' && current.value === target.value) return true;
    plan.fields = {
      ...plan.fields,
      reasoning: { selectId: 'reasoning_select', value: target.value, label: target.label || target.value },
    };
    return companionSave(data);
  }

  function companionClockTime(value) {
    if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value)) return null;
    const h = Number(value.slice(0, 2)), m = Number(value.slice(3, 5));
    return h <= 23 && m <= 59 ? [h, m] : null;
  }
  function companionScheduleState(data, role, now = new Date()) {
    const rule = data.schedules?.[role?.key];
    if (!rule?.enabled || !role) return null;
    const day = companionClockTime(rule.dayStart), night = companionClockTime(rule.nightStart);
    if (!day || !night || rule.dayStart === rule.nightStart) return null;
    const valid = id => data.plans.some(p => p.id === id && p.roles.includes(role.key));
    if (!valid(rule.dayPlanId) || !valid(rule.nightPlanId)) return null;
    const boundaries = [];
    // Calendar days, not fixed 24-hour offsets, to accommodate local DST.
    for (let offset = -1; offset <= 2; offset++) {
      for (const [period, [h, m], id] of [
        ['day', day, rule.dayPlanId], ['night', night, rule.nightPlanId],
      ]) {
        const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, h, m).getTime();
        boundaries.push({ period, id, at });
      }
    }
    boundaries.sort((a, b) => a.at - b.at);
    const current = [...boundaries].reverse().find(p => p.at <= now.getTime());
    const next = boundaries.find(p => p.at > now.getTime());
    return current && next
      ? { period: current.period, planId: current.id, startedAt: current.at,
          nextAt: next.at, nextPeriod: next.period, nextPlanId: next.id,
          token: role.key + '|' + current.at + '|' + current.period }
      : null;
  }
  function companionManualHold(data, role, slot, now = Date.now()) {
    const hold = data.manualHolds?.[role?.key];
    return Boolean(slot && hold && Number(hold.until) > now && Number(hold.until) <= slot.nextAt);
  }
  function companionAutoTarget(data, role, now = new Date()) {
    if (!role) return null;
    const slot = companionScheduleState(data, role, now);
    const id = slot?.planId || (!data.schedules?.[role.key]?.enabled ? data.defaults[role.key] : '');
    const plan = data.plans.find(p => p.id === id && p.roles.includes(role.key));
    return plan ? { id: plan.id, plan, slot } : null;
  }
  function companionArmSchedule(slot) {
    HOST_WIN.clearTimeout(companionRuntime.scheduleTimer);
    companionRuntime.scheduleTimer = 0;
    if (!slot || signal.aborted) return;
    const delay = Math.min(2147000000, Math.max(250, slot.nextAt - Date.now() + 120));
    companionRuntime.scheduleTimer = HOST_WIN.setTimeout(() => {
      companionRuntime.scheduleTimer = 0;
      companionOnChatChanged();
    }, delay);
  }
  function companionQueueGenerationRetry() {
    if (signal.aborted || companionRuntime.generationRetryTimer) return;
    companionRuntime.generationRetryTimer = HOST_WIN.setTimeout(() => {
      companionRuntime.generationRetryTimer = 0;
      if (signal.aborted || !companionRuntime.pending) return;
      if (chatContext.isGenerating()) companionQueueGenerationRetry();
      else companionOnChatChanged(true);
    }, 12000);
  }
  function companionScheduleStatus(data, role) {
    const slot = companionScheduleState(data, role);
    if (!slot) return '';
    const plan = data.plans.find(p => p.id === slot.planId);
    const next = data.plans.find(p => p.id === slot.nextPlanId);
    const nextTime = new Date(slot.nextAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return (slot.period === 'day' ? '☀ 日间' : '☾ 夜间') + '：' + (plan?.name || '未知方案')
      + ' · 下次 ' + nextTime + ' → ' + (next?.name || '未知方案');
  }

  function companionToggleDefault(planId, role = companionCurrentRole()) {
    if (!role) return false;
    const data = companionRead();
    const plan = data.plans.find(item => item.id === planId && item.roles.includes(role.key));
    if (!plan) {
      companionNotice('warning', '该方案已失效或不属于当前角色。');
      return false;
    }
    const wasDefault = data.defaults[role.key] === planId;
    if (wasDefault) delete data.defaults[role.key];
    else data.defaults[role.key] = planId;
    if (!companionSave(data)) return false;
    companionRefreshList();
    const scheduleActive = data.schedules?.[role.key]?.enabled === true;
    companionNotice('success', wasDefault
      ? '已取消角色默认方案。'
      : '已设为角色默认「' + plan.name + '」；其他方案的默认状态已自动取消。'
        + (scheduleActive ? ' 当前启用了日夜定时，实际应用仍以时段方案为准。' : ''));
    return true;
  }

  // Quick selection never writes role plans or changes preset default bindings.
  let quickPromptRevision = 0, quickPromptBusy = false, quickPromptPreset = '';
  let quickCustom = null;
  function quickPromptChoices(presetName) {
    return (resourceCatalog.getPromptEntrySchemes(companionPromptPresetDescriptor(presetName)) || [])
      .filter(scheme => scheme.presetName === presetName);
  }
  function quickPromptMatches(states, scheme) {
    const keys = Object.keys(scheme?.states || {});
    // Newly introduced native entries do not belong to an older saved scheme.
    // Match its recorded switches only; do not hide extra current entries.
    return keys.length > 0
      && keys.every(id => Object.hasOwn(states, id) && states[id] === scheme.states[id]);
  }
  async function companionRefreshQuickPrompt() {
    const select = pageRoot?.querySelector('[data-companion-prompt-quick]');
    if (!select || !state.chatTools.open || signal.aborted || quickPromptBusy) return;
    const revision = ++quickPromptRevision;
    const role = companionCurrentRole();
    const name = companionPromptCurrentPresetName(host.getTavernContext?.() || {}, companionRuntime.promptManager);
    function option(value, label, disabled = false) {
      const node = quickUI.node('option', '', label);
      node.value = value; node.disabled = disabled; return node;
    }
    function unavailable(label) {
      select.replaceChildren(option('', label)); select.disabled = true; quickPromptPreset = '';
    }
    if (!role?.key || !name) { unavailable('当前预设不可用'); return; }
    if (companionRuntime.applying) { unavailable('方案应用中'); return; }
    select.disabled = true;
    try {
      const prepared = await companionPromptManager(false);
      if (revision !== quickPromptRevision || signal.aborted || !state.chatTools.open
        || pageRoot?.querySelector('[data-companion-prompt-quick]') !== select
        || companionCurrentRole()?.key !== role.key) return;
      if (prepared.presetName !== name
        || companionPromptCurrentPresetName(host.getTavernContext?.() || {}, prepared.manager) !== name) {
        unavailable('预设已切换，请重新打开'); return;
      }
      const schemes = quickPromptChoices(name);
      const defaultScheme = resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(name));
      const states = companionPromptSnapshotFromManager(prepared.manager, name).states;
      const overlay = companionRuntime.promptOverlay;
      const current = overlay?.roleKey === role.key && overlay.presetName === name ? overlay : null;
      const isCustom = quickCustom?.roleKey === role.key && quickCustom.presetName === name && quickCustom.overlay === current;
      const applied = !isCustom && current?.schemeId
        ? schemes.find(scheme => scheme.id === current.schemeId && quickPromptMatches(states, scheme)) : null;
      const follows = applied && current.source === 'preset-default' && defaultScheme?.id === applied.id;
      select.replaceChildren(option('custom', '自定义方案'),
        option('default', '跟随预设默认方案' + (defaultScheme ? '' : '（无）'), !defaultScheme),
        ...schemes.map(scheme => option('scheme:' + scheme.id, scheme.name)));
      select.value = follows ? 'default' : applied ? 'scheme:' + applied.id : 'custom';
      quickPromptPreset = name;
      select.disabled = companionRuntime.applying || chatContext.isGenerating();
    } catch {
      if (revision === quickPromptRevision && !signal.aborted) unavailable('条目尚未就绪');
    }
  }
  async function companionChangeQuickPrompt(select) {
    if (quickPromptBusy || signal.aborted) return;
    const value = select.value, expectedPreset = quickPromptPreset, role = companionCurrentRole();
    ++quickPromptRevision;
    quickPromptBusy = true;
    select.disabled = true;
    try {
      if (!role?.key || !expectedPreset || companionRuntime.applying || chatContext.isGenerating()) {
        throw new Error('当前正在切换角色或生成，请稍后重试。');
      }
      const prepared = await companionPromptManager(false);
      if (signal.aborted || companionRuntime.applying || chatContext.isGenerating()
        || companionCurrentRole()?.key !== role.key || prepared.presetName !== expectedPreset
        || companionPromptCurrentPresetName(host.getTavernContext?.() || {}, prepared.manager) !== expectedPreset) {
        throw new Error('当前角色或预设已变化，未应用旧方案。');
      }
      const overlay = companionRuntime.promptOverlay;
      if (overlay && (overlay.roleKey !== role.key || overlay.presetName !== expectedPreset)) {
        throw new Error('上一角色或预设的条目状态尚未恢复，请稍后重试。');
      }
      if (value === 'custom') {
        // Keep live state and baseline ownership. No role plan or preset write.
        quickCustom = { roleKey: role.key, presetName: expectedPreset, overlay: overlay || null };
        return;
      }
      const schemes = quickPromptChoices(expectedPreset);
      const scheme = value === 'default'
        ? resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(expectedPreset))
        : value.startsWith('scheme:') ? schemes.find(item => item.id === value.slice(7)) : null;
      if (!scheme || !schemes.some(item => item.id === scheme.id)) throw new Error('当前预设没有该条目方案。');
      const currentStates = companionPromptSnapshotFromManager(prepared.manager, expectedPreset).states;
      const source = value === 'default' ? 'preset-default' : 'shared';
      if (overlay?.schemeId === scheme.id && overlay.source === source && quickPromptMatches(currentStates, scheme)) {
        quickCustom = null; return;
      }
      const preserveUnrecorded = Object.fromEntries(Object.entries(currentStates)
        .filter(([id]) => !Object.hasOwn(scheme.states || {}, id)));
      const opts = { prepared, role, resetExisting: false, preserveUnrecorded };
      const result = value === 'default'
        ? await companionPromptApplyPresetDefault(expectedPreset, opts)
        : await companionPromptApplySharedScheme(scheme.id, opts);
      // Verify the native manager actually received every writable recorded
      // switch. A successful handler call alone is not a successful switch.
      const observed = companionPromptSnapshotFromManager(prepared.manager, expectedPreset).states;
      const mismatched = Object.keys(scheme.states || {}).filter(id =>
        Object.hasOwn(observed, id) && observed[id] !== scheme.states[id]);
      if (!result.applied?.length || mismatched.length) {
        throw new Error('方案「' + scheme.name + '」未正确切换：'
          + (mismatched.length ? '条目状态不一致：' + mismatched.slice(0, 5).join('、') : '没有可应用的条目'));
      }
      quickCustom = null;
      if (result.missing?.length || result.locked?.length) {
        companionNotice('warning', '已切换「' + scheme.name + '」，但有 '
          + ((result.missing?.length || 0) + (result.locked?.length || 0))
          + ' 个条目缺失或锁定；新增条目保持原状态。');
      } else {
        companionNotice('success', '已切换「' + scheme.name + '」：'
          + (result.changed?.length || 0) + ' 个条目状态发生变化，其余条目保留。');
      }
    } catch (error) {
      if (!signal.aborted) companionNotice('warning', error?.message || String(error));
    } finally {
      quickPromptBusy = false;
      void companionRefreshQuickPrompt();
    }
  }
  function companionRefreshList(data = null, role = undefined) {
    const list = state.chatTools.panel?.querySelector('[data-companion-list]');
    const heading = state.chatTools.panel?.querySelector('[data-companion-role]');
    if (!list) return;
    void companionRefreshQuickPrompt();
    if (role === undefined) role = companionCurrentRole();
    data ||= companionRead();
    const plans = role ? data.plans.filter(p => p.roles.includes(role.key)) : [];
    const headingText = role ? role.name + ' · ' + plans.length + ' 套方案' : '当前不是单角色聊天';
    if (heading && heading.textContent !== headingText) heading.textContent = headingText;
    if (!role) {
      list.replaceChildren(quickUI.node('p', 'tle-quick-empty', '请先切换到一个角色。群聊暂不关联配套方案。'));
      return;
    }
    if (!plans.length) {
      list.replaceChildren(quickUI.node('p', 'tle-quick-empty', '还没有绑定方案。可将当前配置直接保存为第一套方案。'));
      return;
    }
    const fragment = HOST_DOC.createDocumentFragment();
    for (const plan of plans) {
      const isDefault = data.defaults[role.key] === plan.id;
      const rule = data.schedules?.[role.key];
      const isDay = rule?.enabled && rule.dayPlanId === plan.id;
      const isNight = rule?.enabled && rule.nightPlanId === plan.id;
      const row = quickUI.node('div', 'tle-companion-plan' + (isDefault ? ' is-default' : ''));
      const summary = quickUI.node('div', 'tle-companion-copy');
      const headingRow = quickUI.node('div', 'tle-companion-heading-row');
      const titleRow = quickUI.node('div', 'tle-companion-title');
      titleRow.append(quickUI.node('strong', '', plan.name));
      if (isDefault) titleRow.append(quickUI.node('span', 'tle-companion-default-badge', '★ 角色默认'));
      if (isDay) titleRow.append(quickUI.node('span', 'tle-companion-schedule-badge', '☀ 日间'));
      if (isNight) titleRow.append(quickUI.node('span', 'tle-companion-schedule-badge', '☾ 夜间'));
      const controls = quickUI.node('div', 'tle-companion-actions');
      const setDefault = companionTextButton(isDefault ? '取消默认' : '设为默认', () => {
        companionToggleDefault(plan.id, role);
      });
      setDefault.classList.add('tle-companion-default-action');
      setDefault.classList.toggle('active', isDefault);
      setDefault.setAttribute('aria-pressed', String(isDefault));
      const apply = companionTextButton('应用', () => { void companionApply(plan.id); });
      apply.disabled = companionRuntime.applying;
      controls.append(setDefault, apply);
      headingRow.append(titleRow, controls);
      summary.append(headingRow);
      summary.append(companionPlanPreview(plan, role));
      row.append(summary);
      fragment.append(row);
    }
    list.replaceChildren(fragment);
  }
  function companionBuildWorldInfoPicker(select, toggle) {
    const wrapper = quickUI.node('div', 'tle-companion-worldbook-picker');
    const trigger = quickUI.node('button', 'text_pole tle-companion-worldbook-trigger');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', '全局世界书');
    trigger.setAttribute('aria-haspopup', 'true');
    trigger.setAttribute('aria-expanded', 'false');
    const triggerLabel = quickUI.node('span', 'tle-companion-worldbook-trigger-label');
    const arrow = quickUI.node('i', 'fa-solid fa-chevron-down');
    arrow.setAttribute('aria-hidden', 'true');
    trigger.append(triggerLabel, arrow);

    const menu = quickUI.node('div', 'tle-companion-worldbook-menu');
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', '全局世界书');
    menu.id = 'tle-companion-worldbook-menu-' + quickUI.nextSequence();
    trigger.setAttribute('aria-controls', menu.id);
    const supportsPopover = typeof menu.showPopover === 'function';
    if (supportsPopover) menu.setAttribute('popover', 'auto');

    // Keep the original multi-select as the data source. It remains the
    // single source of truth for selectedOptions and the existing save path.
    select.hidden = true;
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    const controls = [];
    for (const option of [...select.options]) {
      const row = quickUI.node('label', 'checkbox_label tle-companion-worldbook-option');
      const checkbox = quickUI.node('input', 'checkbox');
      checkbox.type = 'checkbox';
      checkbox.checked = option.selected;
      checkbox.disabled = option.disabled || !toggle.checked;
      checkbox.setAttribute('aria-label', option.textContent || option.value);
      const label = quickUI.node('span', '', option.textContent || option.value);
      row.append(checkbox, label);
      menu.append(row);
      controls.push({ option, checkbox, row });
      checkbox.addEventListener('change', () => {
        if (option.disabled || !toggle.checked) {
          checkbox.checked = option.selected;
          return;
        }
        option.selected = checkbox.checked;
        updateSummary();
        select.dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }));
      });
    }

    function updateSummary() {
      const selected = [...select.selectedOptions];
      triggerLabel.textContent = selected.length
        ? '已选 ' + selected.length + ' 本世界书'
        : '选择世界书';
      trigger.title = selected.length
        ? selected.map(option => option.textContent.trim()).join('、')
        : '点击选择全局世界书';
    }

    let open = false;
    let nativePopoverOpen = false;
    const removeOpenListeners = () => {
      HOST_DOC.removeEventListener('pointerdown', handleOutsidePointer, true);
      HOST_DOC.removeEventListener('keydown', handleEscape, true);
      HOST_WIN.removeEventListener('resize', positionMenu);
      HOST_DOC.removeEventListener('scroll', positionMenu, true);
    };
    const positionMenu = () => {
      if (!nativePopoverOpen) return;
      const rect = trigger.getBoundingClientRect();
      const viewportWidth = Math.max(1, Number(HOST_WIN.innerWidth) || HOST_DOC.documentElement.clientWidth || rect.right);
      const viewportHeight = Math.max(1, Number(HOST_WIN.innerHeight) || HOST_DOC.documentElement.clientHeight || rect.bottom);
      const width = Math.max(160, Math.min(Math.max(rect.width, 220), viewportWidth - 16));
      const left = Math.max(8, Math.min(rect.left, viewportWidth - width - 8));
      const below = Math.max(0, viewportHeight - rect.bottom - 8);
      const above = Math.max(0, rect.top - 8);
      const openAbove = below < Math.min(220, above) && above > below;
      const available = Math.max(100, Math.min(300, openAbove ? above : Math.max(below, above)));
      const top = openAbove
        ? Math.max(8, rect.top - available - 4)
        : Math.min(Math.max(8, viewportHeight - available - 8), rect.bottom + 4);
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
      menu.style.width = width + 'px';
      menu.style.maxHeight = available + 'px';
    };
    const handleOutsidePointer = event => {
      if (!wrapper.contains(event.target)) setOpen(false);
    };
    const handleEscape = event => {
      if (event.key !== 'Escape' || !open) return;
      event.preventDefault();
      setOpen(false);
      trigger.focus();
    };
    function setOpen(next) {
      if (next === open) return;
      open = next;
      menu.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        if (supportsPopover) {
          try {
            menu.showPopover();
            nativePopoverOpen = true;
          } catch {
            nativePopoverOpen = false;
            menu.removeAttribute('popover');
          }
        }
        if (nativePopoverOpen) {
          positionMenu();
          HOST_WIN.addEventListener('resize', positionMenu, { passive: true });
          HOST_DOC.addEventListener('scroll', positionMenu, true);
        } else {
          HOST_DOC.addEventListener('pointerdown', handleOutsidePointer, true);
          HOST_DOC.addEventListener('keydown', handleEscape, true);
        }
      } else {
        if (nativePopoverOpen) {
          try {
            if (menu.matches(':popover-open')) menu.hidePopover();
          } catch {
            try { menu.hidePopover(); } catch {}
          }
        }
        nativePopoverOpen = false;
        removeOpenListeners();
      }
    }
    const handlePopoverToggle = event => {
      if (!supportsPopover) return;
      const next = event.newState === 'open';
      if (next === open) return;
      open = next;
      menu.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        nativePopoverOpen = true;
        positionMenu();
        HOST_WIN.addEventListener('resize', positionMenu, { passive: true });
        HOST_DOC.addEventListener('scroll', positionMenu, true);
      } else {
        nativePopoverOpen = false;
        removeOpenListeners();
      }
    };
    const handleTriggerClick = () => setOpen(!open);
    const handleToggleChange = () => setEnabled(toggle.checked);
    menu.addEventListener('toggle', handlePopoverToggle);
    trigger.addEventListener('click', handleTriggerClick);
    wrapper.append(trigger, menu, select);
    updateSummary();

    const setEnabled = enabled => {
      select.disabled = !enabled;
      trigger.disabled = !enabled || !select.options.length;
      for (const { option, checkbox, row } of controls) {
        checkbox.disabled = !enabled || option.disabled;
        row.classList.toggle('is-disabled', checkbox.disabled);
      }
      if (!enabled) setOpen(false);
    };
    toggle.addEventListener('change', handleToggleChange);
    setEnabled(toggle.checked);
    let disposed = false;
    let removalObserver = null;
    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      setOpen(false);
      menu.removeEventListener('toggle', handlePopoverToggle);
      trigger.removeEventListener('click', handleTriggerClick);
      toggle.removeEventListener('change', handleToggleChange);
      removalObserver?.disconnect();
      removalObserver = null;
      companionPickerCleanups.delete(cleanup);
    };
    companionPickerCleanups.add(cleanup);
    if (typeof HOST_WIN.MutationObserver === 'function') {
      removalObserver = new HOST_WIN.MutationObserver(() => {
        if (!wrapper.isConnected) cleanup();
      });
      removalObserver.observe(HOST_DOC.documentElement, { childList: true, subtree: true });
    }
    return { node: wrapper, trigger, menu, setEnabled, updateSummary, destroy: cleanup };
  }

  function companionEditorRow(field, catalogs, saved, role, capturePromptDefault = false, targetPresetName = '') {
    if (field.id === 'promptEntries') {
      const line = quickUI.node('div', 'tle-companion-field');
      const toggle = quickUI.node('input');
      toggle.type = 'checkbox';
      const savedRole = saved?.byRole?.[role?.key] || null;
      const initialMode = savedRole?.mode || 'custom';
      const initialSnapshot = initialMode === 'custom' && savedRole?.states
        ? { presetName: savedRole.presetName, states: companionPromptMergeStateMaps({}, savedRole.states) }
        : (capturePromptDefault ? catalogs.promptEntries : null);
      const promptState = {
        mode: initialMode,
        snapshot: initialSnapshot ? {
          presetName: initialSnapshot.presetName,
          states: companionPromptMergeStateMaps({}, initialSnapshot.states),
        } : null,
        schemeId: savedRole?.schemeId || '',
        targetPresetName: String(targetPresetName || savedRole?.presetName
          || catalogs.promptEntries?.presetName || '').trim(),
      };
      toggle.checked = Boolean(savedRole || (capturePromptDefault && catalogs.promptEntries));
      const name = quickUI.node('span', 'tle-companion-field-label', field.name);
      const tools = quickUI.node('div', 'tle-companion-prompt-tools');
      const status = quickUI.node('small', '', '');
      const modeSelect = quickUI.node('select', 'text_pole');
      modeSelect.setAttribute('aria-label', '预设条目方案');
      const readButton = companionTextButton(promptState.snapshot ? '重读' : '读取', async () => {
        readButton.disabled = true;
        status.textContent = '正在读取…';
        try {
          const snapshot = await companionPromptReadCurrentState();
          promptState.snapshot = {
            presetName: snapshot.presetName,
            states: companionPromptMergeStateMaps({}, snapshot.states),
          };
          promptState.mode = 'custom';
          promptState.schemeId = '';
          toggle.checked = true;
          refreshPromptControls();
          status.textContent = Object.keys(snapshot.states).length + ' 项 · ' + snapshot.presetName;
          status.title = '只保存条目标识与启用状态；正文、名称和排序跟随原生预设';
        } catch (error) {
          status.textContent = '暂不可读取';
          status.title = error?.message || String(error);
          companionNotice('warning', status.title);
        } finally { readButton.disabled = false; }
      });
      readButton.title = '从当前已加载的原生对话补全预设读取条目启用状态';

      function refreshPromptControls() {
        const mode = promptState.mode;
        const expectedPreset = String(promptState.targetPresetName
          || savedRole?.presetName || catalogs.promptEntries?.presetName || '').trim();
        const matching = (catalogs.promptEntrySchemes || [])
          .filter(item => !expectedPreset || item.presetName === expectedPreset);
        const option = (value, label, disabled = false) => {
          const node = quickUI.node('option', '', label);
          node.value = value;
          node.disabled = disabled;
          return node;
        };
        modeSelect.replaceChildren(option('custom', '自定义方案'));
        for (const scheme of matching) {
          modeSelect.appendChild(option('scheme:' + scheme.id, scheme.name));
        }
        if (mode === 'shared' && !matching.some(item => item.id === promptState.schemeId)) {
          modeSelect.appendChild(option('scheme:' + promptState.schemeId,
            '原方案不可用或属于其他预设', true));
        }
        modeSelect.appendChild(option('followPreset', '跟随预设默认方案'));
        modeSelect.value = mode === 'shared'
          ? 'scheme:' + promptState.schemeId : mode;
        readButton.hidden = mode !== 'custom';
        if (mode === 'shared') {
          const selected = matching.find(item => item.id === promptState.schemeId);
          status.textContent = selected
            ? selected.presetName + ' · ' + Object.keys(selected.states || {}).length + ' 项'
            : '原方案不可用，请选择有效方案';
          status.title = selected
            ? '公共方案只保存一份，多个角色可以引用；修改后只影响以后明确应用的操作'
            : '公共方案必须属于角色方案所使用的预设';
        } else if (mode === 'followPreset') {
          status.textContent = '跟随目标预设绑定的默认条目方案';
          status.title = '目标预设没有默认方案时，不额外修改条目状态';
        } else if (promptState.snapshot) {
          status.textContent = Object.keys(promptState.snapshot.states || {}).length
            + ' 项 · ' + (promptState.snapshot.presetName || '未知预设');
          status.title = expectedPreset && expectedPreset !== promptState.snapshot.presetName
            ? '读取状态来自另一个预设；请重新读取目标预设的条目状态'
            : '角色独立保存的条目标识与启用状态';
        } else {
          status.textContent = catalogs.promptEntriesError ? '原生条目未就绪' : '尚未记录，请点击读取';
          status.title = catalogs.promptEntriesError || '沿用原有配套侠方式，为当前角色独立保存条目开关';
        }
      }

      modeSelect.addEventListener('change', () => {
        const selected = modeSelect.value;
        promptState.mode = selected.startsWith('scheme:') ? 'shared' : selected;
        promptState.schemeId = promptState.mode === 'shared' ? selected.slice(7) : '';
        refreshPromptControls();
      });
      toggle.addEventListener('change', () => {
        if (!toggle.checked) return;
        if (promptState.mode === 'custom' && !promptState.snapshot) status.textContent = '请先读取当前状态';
        if (promptState.mode === 'shared' && !promptState.schemeId) status.textContent = '请先选择已保存方案';
      });
      refreshPromptControls();
      tools.append(status, modeSelect, readButton);
      line.append(toggle, name, tools);
      return {
        line, toggle, select: null, choices: [], saved, promptState, modeSelect,
        setTargetPreset(value) {
          promptState.targetPresetName = String(value || '').trim();
          refreshPromptControls();
        },
      };
    }
    const line = quickUI.node('div', 'tle-companion-field');
    const toggle = quickUI.node('input');
    toggle.type = 'checkbox';
    toggle.checked = Boolean(saved);
    const isWorldInfo = field.id === 'worldInfo';
    const name = quickUI.node('span', 'tle-companion-field-label',
      isWorldInfo && !saved ? '全局世界书（未保存）' : field.name);
    const select = quickUI.node('select', 'text_pole');
    select.setAttribute('aria-label', field.name);
    const choices = (catalogs[field.type] || []).filter(item => companionEntryId(field, item) && !item.disabled
      && (field.id !== 'worldInfo' || (item.value != null && String(item.value) !== '')));
    const known = new Set();

    if (isWorldInfo) {
      select.multiple = true;
      const savedValues = saved && Array.isArray(saved.value)
        ? new Set(saved.value.map(value => String(value)))
        : null;
      for (const item of choices) {
        const value = String(item.value);
        known.add(value);
        const option = quickUI.node('option', '', item.label);
        option.value = value;
        option.selected = savedValues ? savedValues.has(value) : Boolean(item.selected);
        select.append(option);
      }
      if (savedValues) {
        const savedItems = new Map((Array.isArray(saved.items) ? saved.items : [])
          .map(item => [String(item.value), String(item.label || item.value)]));
        for (const value of savedValues) {
          if (known.has(value)) continue;
          const option = quickUI.node('option', '', '原配置（当前未读取）：' + (savedItems.get(value) || value));
          option.value = value;
          option.disabled = true;
          option.selected = true;
          select.append(option);
        }
      }
    } else {
      for (const item of choices) {
        const signature = JSON.stringify([item.selectId, item.value]);
        if (known.has(signature)) continue;
        known.add(signature);
        const option = quickUI.node('option', '', item.label);
        option.value = signature;
        select.append(option);
      }
      const savedPresetChoice = field.id === 'preset' && saved?.identity
        ? choices.find(item => item.identity === saved.identity)
        : field.id === 'preset' && saved?.label
          ? choices.find(item => item.label === saved.label)
          : null;
      const savedSignature = savedPresetChoice
        ? JSON.stringify([savedPresetChoice.selectId, savedPresetChoice.value])
        : saved && JSON.stringify([saved.selectId, saved.value]);
      if (savedSignature && !known.has(savedSignature)) {
        const old = quickUI.node('option', '', '原配置（当前未读取）：' + (saved.label || saved.value));
        old.value = savedSignature;
        select.prepend(old);
      }
      if (savedSignature) select.value = savedSignature;
      else {
        const active = choices.find(item => item.selected);
        if (active) select.value = JSON.stringify([active.selectId, active.value]);
      }
    }

    if (!select.options.length) {
      const missing = quickUI.node('option', '', '当前无法读取该项，请先打开原生设置');
      missing.value = '';
      missing.disabled = true;
      select.append(missing);
      toggle.checked = false;
      toggle.disabled = true;
    }
    const picker = isWorldInfo ? companionBuildWorldInfoPicker(select, toggle) : null;
    if (!isWorldInfo) {
      select.disabled = !toggle.checked;
      toggle.addEventListener('change', () => { select.disabled = !toggle.checked; });
    }
    line.append(toggle, name, picker?.node || select);
    if (isWorldInfo) line.title = saved
      ? '可多选；应用方案时会按此清单同步全局世界书'
      : '该旧方案尚未记录全局世界书；勾选左侧并保存，即可记录当前已选书目';
    return { line, toggle, select, choices, saved, picker };
  }
  async function companionOpenEditor(planId = '', duplicate = false, replaceCurrent = false) {
    const role = companionCurrentRole();
    if (!role) { companionNotice('warning', '请先进入单角色聊天。'); return; }
    if (companionRuntime.applying) return;
    if (companionRuntime.promptOverlay && companionRuntime.promptOverlay.roleKey !== role.key) {
      await companionPromptResetOverlay();
    }
    quickUI.closeChatTools();
    const savedData = companionRead();
    const source = savedData.plans.find(p => p.id === planId && p.roles.includes(role.key));
    if (planId && !source) { companionNotice('warning', '方案已不存在。'); return; }
    const shell = quickUI.makePanel(source ? (duplicate ? '复制配套方案' : '编辑配套方案') : '保存当前配套方案', null, 'companion-editor');
    const pending = quickUI.node('p', 'tle-muted', '读取当前快切项目中…');
    shell.body.append(pending);
    const catalogs = await companionCatalogs();
    if (!quickUI.isCurrentPanel(shell) || signal.aborted) return;
    pending.remove();
    const fields = source && !replaceCurrent ? source.fields : companionSnapshot(catalogs, role);
    if (!source) delete fields.reasoning;
    const form = quickUI.node('div', 'tle-companion-editor');
    const nameLabel = quickUI.node('label', '', '方案名称');
    const nameInput = quickUI.node('input', 'text_pole');
    nameInput.maxLength = 64;
    nameInput.value = source ? source.name + (duplicate ? ' · 副本' : '') : '新方案';
    nameLabel.append(nameInput);
    form.append(nameLabel, quickUI.node('p', 'tle-muted',
      '未勾选的项目保持原样。条目方案可直接选择「自定义方案」、已保存方案的名称或「跟随预设默认方案」。应用后不会持续覆盖手动调整，手动调整也不会自动回写已保存方案；全局世界书支持多选，壁纸自动跟随 UI 主题。'));
    const targetPresetName = String(fields.preset?.identity || fields.preset?.label
      || fields.preset?.value || catalogs.promptEntries?.presetName || '').trim();
    const rows = COMPANION_FIELDS.map(field => {
      const item = companionEditorRow(field, catalogs, fields[field.id], role,
        !source || replaceCurrent, targetPresetName);
      form.append(item.line);
      return { field, ...item };
    });
    const presetRow = rows.find(row => row.field.id === 'preset');
    const promptRow = rows.find(row => row.field.id === 'promptEntries');
    if (presetRow?.select && promptRow?.setTargetPreset) {
      presetRow.select.addEventListener('change', () => {
        let signature;
        try { signature = JSON.parse(presetRow.select.value); } catch {}
        const selected = signature
          ? presetRow.choices.find(item => item.selectId === signature[0] && item.value === signature[1])
          : null;
        promptRow.setTargetPreset(selected?.identity || selected?.label || selected?.value || '');
      });
    }
    const actions = quickUI.node('div', 'tle-companion-actions');
    const saveButton = companionTextButton('保存方案', () => {
      const name = nameInput.value.trim();
      if (!name) { companionNotice('warning', '请填写方案名称。'); return; }
      const nextFields = {};
      for (const row of rows) {
        if (row.field.id === 'promptEntries') {
          const baseByRole = source && !duplicate
            ? { ...(source.fields?.promptEntries?.byRole || {}) }
            : {};
          if (row.toggle.checked) {
            const mode = row.promptState?.mode || 'custom';
            const targetPreset = String(nextFields.preset?.identity
              || nextFields.preset?.label
              || nextFields.preset?.value
              || catalogs.promptEntries?.presetName
              || '').trim();
            if (mode === 'custom') {
              const snapshot = row.promptState?.snapshot;
              if (!snapshot?.presetName || !snapshot.states || !Object.keys(snapshot.states).length) {
                companionNotice('warning', '自定义方案尚未读取有效的预设条目状态。请先加载目标预设，再点击读取。');
                return;
              }
              if (targetPreset && targetPreset !== snapshot.presetName) {
                companionNotice('warning', '方案选择的预设为「' + targetPreset + '」，但读取状态来自「'
                  + snapshot.presetName + '」。请先加载目标预设，再重新读取条目状态。');
                return;
              }
              baseByRole[role.key] = {
                mode: 'custom',
                presetName: snapshot.presetName,
                states: companionPromptMergeStateMaps({}, snapshot.states),
              };
            } else if (mode === 'shared') {
              const scheme = resourceCatalog.getPromptEntryScheme(row.promptState?.schemeId);
              if (!scheme) {
                companionNotice('warning', '请先选择一套有效的已保存条目方案。');
                return;
              }
              if (targetPreset && targetPreset !== scheme.presetName) {
                companionNotice('warning', '所选公共方案属于预设「' + scheme.presetName
                  + '」，但角色方案选择的是「' + targetPreset + '」。请统一预设后再保存。');
                return;
              }
              baseByRole[role.key] = {
                mode: 'shared',
                presetName: scheme.presetName,
                schemeId: scheme.id,
              };
            } else if (mode === 'followPreset') {
              const explicitPreset = String(nextFields.preset?.identity
                || nextFields.preset?.label || nextFields.preset?.value || '').trim();
              baseByRole[role.key] = {
                mode: 'followPreset',
                ...(explicitPreset ? { presetName: explicitPreset } : {}),
              };
            } else {
              companionNotice('warning', '无法识别预设条目方案模式，请重新选择。');
              return;
            }
          } else {
            delete baseByRole[role.key];
          }
          if (Object.keys(baseByRole).length) nextFields.promptEntries = { byRole: baseByRole };
          continue;
        }
        if (!row.toggle.checked) continue;
        if (row.field.id === 'worldInfo') {
          const items = [...row.select.selectedOptions].map(option => ({
            value: String(option.value),
            label: String(option.textContent || option.value).replace(/^原配置（当前未读取）：/, ''),
          }));
          nextFields.worldInfo = {
            selectId: 'world_info',
            value: items.map(item => item.value),
            items,
            label: items.length ? `已选 ${items.length} 本：${items.map(item => item.label).join('、')}` : '未启用全局世界书',
          };
          continue;
        }
        let signature;
        try { signature = JSON.parse(row.select.value); } catch {}
        if (!signature || !signature[0] || signature[1] == null) continue;
        const selected = row.choices.find(item => item.selectId === signature[0] && item.value === signature[1]);
        nextFields[row.field.id] = {
          selectId: signature[0], value: signature[1],
          label: selected?.label || (row.saved?.label || String(signature[1])),
          ...(row.field.id === 'preset' && selected?.identity ? { identity: selected.identity } : {}),
        };
      }
      if (!Object.keys(nextFields).length) { companionNotice('warning', '没有可保存的配置项。'); return; }
      const fresh = companionRead();
      const id = source && !duplicate ? source.id : companionId();
      const old = fresh.plans.find(p => p.id === id);
      const next = { id, name, roles: old?.roles || [role.key], fields: nextFields };
      fresh.plans = old ? fresh.plans.map(p => p.id === id ? next : p) : [...fresh.plans, next];
      if (!companionSave(fresh)) return;
      if (companionRuntime.promptOverlay?.planId === id
        && !nextFields.promptEntries?.byRole?.[role.key]) void companionPromptResetOverlay();
      quickUI.closePanel(false);
      companionRefreshList();
      companionNotice('success', '方案已保存：' + name);
    });
    const cancel = companionTextButton('取消', () => quickUI.closePanel(false));
    actions.append(saveButton, cancel);
    form.append(actions);
    shell.body.append(form);
  }

  function companionRenderSchedule(host, role, data, rerender) {
    const section = quickUI.node('section', 'tle-companion-schedule');
    const heading = quickUI.node('div', 'tle-companion-title');
    heading.append(quickUI.node('strong', '', '日夜定时 · 当前角色'));
    const rule = data.schedules?.[role.key] || {};
    const enableLabel = quickUI.node('label', 'tle-companion-default');
    const enabled = quickUI.node('input');
    enabled.type = 'checkbox';
    enabled.checked = rule.enabled === true;
    enableLabel.append(enabled, quickUI.node('span', '', '启用自动切换'));
    heading.append(enableLabel);
    section.append(heading);
    const plans = data.plans.filter(p => p.roles.includes(role.key));
    const rows = [];
    for (const part of [
      { period: 'day', label: '☀ 日间开始', time: rule.dayStart || '07:00', planId: rule.dayPlanId || data.defaults[role.key] || plans[0]?.id || '' },
      { period: 'night', label: '☾ 夜间开始', time: rule.nightStart || '19:00', planId: rule.nightPlanId || plans.find(p => p.id !== data.defaults[role.key])?.id || plans[0]?.id || '' },
    ]) {
      const row = quickUI.node('label', 'tle-companion-schedule-row');
      const caption = quickUI.node('span', '', part.label);
      const time = quickUI.node('input', 'text_pole');
      time.type = 'time';
      time.value = part.time;
      time.setAttribute('aria-label', part.label + '时间');
      const select = quickUI.node('select', 'text_pole');
      select.setAttribute('aria-label', part.label + '方案');
      const empty = quickUI.node('option', '', '选择方案');
      empty.value = '';
      select.append(empty);
      for (const plan of plans) {
        const option = quickUI.node('option', '', plan.name);
        option.value = plan.id;
        select.append(option);
      }
      select.value = part.planId;
      row.append(caption, time, select);
      rows.push({ period: part.period, time, select });
      section.append(row);
    }
    section.append(quickUI.node('small', 'tle-muted',
      '日间、夜间只是时间段名称，可任意搭配方案。手动应用其他方案后，会保持到下一次时间点。'));
    const status = quickUI.node('small', 'tle-muted', rule.enabled
      ? (companionScheduleStatus(data, role) || '定时方案失效，请重新选择并保存。')
      : '未启用：切换角色时使用角色默认方案。');
    section.append(status);
    const save = companionTextButton('保存日夜设置', () => {
      const next = {
        enabled: enabled.checked,
        dayStart: rows[0].time.value, nightStart: rows[1].time.value,
        dayPlanId: rows[0].select.value, nightPlanId: rows[1].select.value,
      };
      if (next.enabled && (!companionClockTime(next.dayStart)
        || !companionClockTime(next.nightStart) || next.dayStart === next.nightStart
        || !plans.some(p => p.id === next.dayPlanId)
        || !plans.some(p => p.id === next.nightPlanId))) {
        companionNotice('warning', '请选择不同的日间/夜间时间，并分别指定有效方案。');
        return;
      }
      const fresh = companionRead();
      fresh.schedules[role.key] = next;
      delete fresh.manualHolds[role.key];
      delete fresh.scheduleTokens[role.key];
      if (!companionSave(fresh)) return;
      companionRuntime.lastScheduleToken = '';
      companionNotice('success', next.enabled
        ? '日夜定时已保存，现在按当前时段应用方案。'
        : '日夜定时已关闭；原有角色默认方案仍保留。');
      companionOnChatChanged(next.enabled);
      companionRefreshList();
      rerender();
    });
    save.disabled = !plans.length;
    section.append(save);
    host.append(section);
  }

  function companionOpenManager() {
    quickUI.closeChatTools();
    const role = companionCurrentRole();
    const shell = quickUI.makePanel('配套侠 · 方案管理', null, 'companion-manager');
    shell.node.classList.add('tle-companion-manager-modal');
    shell.body.classList.add('tle-companion-manager-surface');
    const body = quickUI.node('div', 'tle-companion-manager');
    shell.body.append(body);
    const render = () => {
      if (!quickUI.isCurrentPanel(shell)) return;
      body.replaceChildren();
      const data = companionRead();
      body.append(quickUI.node('p', 'tle-muted', role ? '当前角色：' + role.name : '请先进入一个角色，才能关联和编辑配套方案。'));
      body.append(quickUI.node('p', 'tle-muted', '角色默认方案：未启用日夜定时时自动应用。启用日夜定时后，以当前时段设置为准。'));
      if (!role) return;
      const add = companionTextButton('保存当前配置', () => void companionOpenEditor());
      body.append(add);
      const plans = data.plans.filter(p => p.roles.includes(role.key));
      for (const plan of plans) {
        const isDefault = data.defaults[role.key] === plan.id;
        const card = quickUI.node('section', 'tle-companion-plan' + (isDefault ? ' is-default' : ''));
        const copy = quickUI.node('div', 'tle-companion-copy');
        const titleRow = quickUI.node('div', 'tle-companion-title');
        titleRow.append(quickUI.node('strong', '', plan.name));
        if (isDefault) titleRow.append(quickUI.node('span', 'tle-companion-default-badge', '★ 角色默认'));
        if (data.schedules?.[role.key]?.enabled && data.schedules[role.key].dayPlanId === plan.id)
          titleRow.append(quickUI.node('span', 'tle-companion-schedule-badge', '☀ 日间'));
        if (data.schedules?.[role.key]?.enabled && data.schedules[role.key].nightPlanId === plan.id)
          titleRow.append(quickUI.node('span', 'tle-companion-schedule-badge', '☾ 夜间'));
        copy.append(titleRow);
        copy.append(companionPlanPreview(plan, role));
        const actions = quickUI.node('div', 'tle-companion-actions');
        const defaultButton = companionTextButton(isDefault ? '取消默认' : '设为默认', () => {
          if (companionToggleDefault(plan.id, role)) render();
        });
        defaultButton.classList.add('tle-companion-default-action');
        defaultButton.setAttribute('aria-pressed', String(isDefault));
        actions.append(defaultButton);
        const buttons = [
          ['编辑', () => void companionOpenEditor(plan.id)],
          ['复制', () => void companionOpenEditor(plan.id, true)],
          ['覆盖当前', () => void companionOpenEditor(plan.id, false, true)],
          ['删除', () => {
            if (!host.confirm('确认删除方案「' + plan.name + '」？不会删除角色或原生配置。')) return;
            const fresh = companionRead();
            fresh.plans = fresh.plans.filter(p => p.id !== plan.id);
            for (const key of Object.keys(fresh.defaults)) if (fresh.defaults[key] === plan.id) delete fresh.defaults[key];
            for (const key of Object.keys(fresh.schedules)) {
              const slot = fresh.schedules[key];
              if (slot && (slot.dayPlanId === plan.id || slot.nightPlanId === plan.id)) slot.enabled = false;
            }
            if (companionSave(fresh)) {
              render();
              companionOnChatChanged();
              companionRefreshList();
            }
          }],
        ];
        for (const [label, handler] of buttons) actions.append(companionTextButton(label, handler));
        card.append(copy, actions);
        body.append(card);
      }
      if (!plans.length) body.append(quickUI.node('p', 'tle-quick-empty', '当前角色没有配套方案。'));
      companionRenderSchedule(body, role, data, render);
    };
    render();
  }
  function companionUnavailableReason(field, target, error) {
    const errorText = String(error?.message || '').trim();
    if (errorText) return errorText;
    if (field.id === 'worldInfo') {
      const select = quickUI.withWorldInfoControl(control => control);
      if (!select) return '全局世界书控件尚未挂载；TT 原生世界书面板暂未就绪';
      if (!select.multiple) return '当前全局世界书控件不是多选控件，无法安全同步整套清单';
      if (select.disabled) return '全局世界书控件当前不可用';
      return '方案中的部分全局世界书当前不存在或不可用';
    }
    if (field.id === 'promptEntries') {
      return '原生对话补全条目管理器尚未就绪，或方案绑定的预设与当前预设不一致';
    }
    if (field.id === 'theme') {
      const select = quickUI.withThemeControl(control => control);
      if (!select) return 'UI 主题控件尚未挂载；TT 用户设置面板暂未就绪';
      if (![...select.options].some(option => option.value)) return 'UI 主题列表尚未加载或为空';
      return '方案绑定的 UI 主题当前不存在或不可用';
    }
    if (field.id === 'profile') {
      const select = quickUI.select('connection_profiles');
      if (!select) return '连接配置控件尚未加载；原生 API 设置尚未就绪';
      if (![...select.options].some(option => option.value)) return '连接配置列表尚未加载或为空';
      return '当前连接配置列表中找不到该配置';
    }
    if (field.id === 'model') {
      const modelSelects = quickUI.modelSelects();
      const hasModelOptions = modelSelects.some(select => [...select.options].some(option => option.value));
      return hasModelOptions
        ? '当前已加载的模型列表中找不到该模型；可能是模型名称已变化或当前 API 未提供该模型'
        : '模型列表尚未加载；API 可能未连接、模型控件尚未挂载或服务商尚未返回模型';
    }
    return '当前列表中不存在该项，或对应原生控件暂不可用';
  }

  function companionShouldAutoApply({ choice, force = false, changed = false, boundaryChanged = false, manualHold = false, startupRestore = false }) {
    if (!choice || (!force && !changed && !boundaryChanged && !startupRestore)) return false;
    if (choice.slot && manualHold) return false;
    if (!choice.slot && !changed && !force && !startupRestore) return false;
    return true;
  }

  function companionApplyWorldInfo(target) {
    const requested = (Array.isArray(target.value)
      ? target.value.map(value => String(value))
      : target.value == null ? [] : [String(target.value)])
      .filter(value => value !== '');
    const uniqueRequested = [...new Set(requested)];
    const result = quickUI.withWorldInfoControl(select => {
      if (!select) throw new Error('全局世界书控件尚未挂载；TT 原生世界书面板暂未就绪。');
      if (select.disabled) throw new Error('全局世界书控件当前不可用。');
      if (!select.multiple) throw new Error('当前全局世界书控件不是多选控件，已停止修改以避免误选。');
      const options = [...select.options];
      const available = options.filter(option => !option.hidden && !option.disabled && !option.parentElement?.disabled);
      const availableValues = new Set(available.map(option => String(option.value)));
      const requestedSet = new Set(uniqueRequested);
      const issues = uniqueRequested
        .filter(value => !availableValues.has(value))
        .map(value => ({
          value,
          label: target.items?.find(item => String(item.value) === value)?.label || value,
        }));
      for (const option of options) {
        if (availableValues.has(String(option.value))) {
          option.selected = requestedSet.has(String(option.value));
        } else if (option.selected && !requestedSet.has(String(option.value))) {
          issues.push({ value: String(option.value), label: String(option.textContent || option.value) });
        }
      }
      for (const option of available) option.selected = requestedSet.has(String(option.value));
      select.dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }));
      return { issues };
    });
    if (!result) throw new Error('无法取得全局世界书控件。');
    return result;
  }

  async function companionApply(id, automatic = false, snapshot = null) {
    if (signal.aborted) return;
    const role = companionCurrentRole();
    const plan = (snapshot || companionRead()).plans.find(p => p.id === id && role && p.roles.includes(role.key));
    if (!plan) { if (!automatic) companionNotice('warning', '该方案已失效或不属于当前角色。'); return; }
    if (companionRuntime.applying) {
      // A second role change can arrive while the prior plan is still in flight.
      // The newer request supersedes the old; drain after its finally block.
      if (automatic) companionRuntime.pending = { id, roleKey: role.key };
      else companionNotice('info', '正在应用另一套方案，请稍后重试。');
      return;
    }
    if (chatContext.isGenerating()) {
      if (automatic) {
        companionRuntime.pending = { id, roleKey: role.key };
        companionQueueGenerationRetry();
      } else companionNotice('warning', '正在生成回复，请在结束后手动应用。');
      return;
    }
    if (automatic) companionRuntime.pending = null;
    companionRuntime.applying = true;
    if (state.chatTools.open && state.chatTools.page === PAGE_ID) companionRefreshList();
    let finished = 0;
    let reasoningToken = null;
    try {
      const skipped = [];
      const resetResult = await companionPromptResetOverlay();
      if (resetResult.issue) {
        throw new Error('无法安全恢复上一角色的原始预设条目状态，已停止应用新方案，避免角色状态串用或污染原始预设。' + resetResult.issue);
      }
      if (resetResult.changed) finished++;
      let presetFieldApplied = false;
      const savedPromptState = plan.fields?.promptEntries?.byRole?.[role.key];
      const presetIntent = Boolean(plan.fields?.preset || savedPromptState?.presetName
        || savedPromptState?.mode === 'followPreset' || savedPromptState?.mode === 'shared');
      let presetReady = false;
      reasoningToken = resourceCatalog.beginRoleTransition({
        ...plan.fields,
        __tlePresetIntent: presetIntent,
      }, {
        chooseConflict: companionChooseReasoningConflict,
        saveRoleReasoning: (target, meta) => companionSaveRoleReasoning(id, role.key, target, meta),
      });
      companionRuntime.reasoningToken = reasoningToken;
      for (const field of COMPANION_FIELDS) {
        const target = plan.fields[field.id];
        if (!target) continue;
        if (field.id === 'reasoning') continue;
        if (signal.aborted || companionCurrentRole()?.key !== role.key
          || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
          const error = new Error('角色方案事务已取消，停止应用旧方案。');
          error.code = 'TLE_COMPANION_TRANSITION_SUPERSEDED';
          throw error;
        }
        try {
          if (field.id === 'promptEntries') {
            if (!savedPromptState) continue;
            const promptPresetResult = await companionEnsurePromptPreset(plan, role, savedPromptState, reasoningToken);
            presetReady = true;
            if (promptPresetResult.changed && !presetFieldApplied) finished++;
            const resolvedState = companionPromptResolveRoleState(savedPromptState, plan, promptPresetResult.prepared?.presetName);
            if (!resolvedState) continue;
            const promptPreflight = await companionPromptPreflight(resolvedState, promptPresetResult.prepared);
            if (signal.aborted || companionCurrentRole()?.key !== role.key
              || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
              const error = new Error('角色方案事务已取消，停止应用旧预设条目。');
              error.code = 'TLE_COMPANION_TRANSITION_SUPERSEDED';
              throw error;
            }
            if (promptPreflight?.skippedReason) {
              skipped.push({ name: field.name, target: '角色条目方案', reason: promptPreflight.skippedReason });
              continue;
            }
            if (!promptPreflight) continue;
            const result = await companionPromptApplyPromptEntries(resolvedState, role, id, promptPreflight);
            if (signal.aborted || companionCurrentRole()?.key !== role.key
              || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
              const error = new Error('角色方案事务已取消，停止应用旧预设条目。');
              error.code = 'TLE_COMPANION_TRANSITION_SUPERSEDED';
              throw error;
            }
            if (result.noRoleState) continue;
            if (result.applied.length) finished++;
            const details = [];
            if (result.missing.length) details.push('找不到 ' + result.missing.length + ' 个已记录条目标识（' + result.missing.slice(0, 5).join('、') + (result.missing.length > 5 ? ' 等' : '') + '）');
            if (result.locked.length) details.push(result.locked.length + ' 个条目当前被原生管理器锁定');
            if (details.length) skipped.push({ name: field.name, target: result.missing.length + result.locked.length + ' 项', reason: details.join('；') + '；其余匹配项已独立应用，新条目保持当前状态' });
            continue;
          }
          if (field.id === 'worldInfo') {
            await resourceCatalog.list('worldInfo', { mount: false, signal });
            if (signal.aborted || companionCurrentRole()?.key !== role.key
              || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
              const error = new Error('角色方案事务已取消，停止应用旧方案。');
              error.code = 'TLE_COMPANION_TRANSITION_SUPERSEDED';
              throw error;
            }
            const result = companionApplyWorldInfo(target);
            finished++;
            if (result.issues.length) {
              skipped.push({
                name: field.name,
                target: result.issues.map(item => item.label).join('、'),
                reason: '这些世界书当前不存在或不可用，或宿主控件禁止修改；其余可用项目已按方案同步',
              });
            }
            continue;
          }
          // Read each field afresh: changing the API connection profile can rebuild
          // the model selector, so a cached API catalog would be stale for the next field.
          const catalog = await resourceCatalog.list(field.type, { mount: field.type === 'api' || field.type === 'preset', signal });
          if (signal.aborted || companionCurrentRole()?.key !== role.key
            || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
            const error = new Error('角色方案事务已取消，停止应用旧方案。');
            error.code = 'TLE_COMPANION_TRANSITION_SUPERSEDED';
            throw error;
          }
          const fresh = (Array.isArray(catalog) ? catalog : [])
            .find(item => item.selectId === target.selectId
              && (field.id === 'preset'
                ? (target.identity ? item.identity === target.identity
                  : (item.label === target.label || item.value === target.value))
                : item.value === target.value)
              && companionEntryId(field, item));
          if (!fresh) throw new Error('');
          if (fresh.disabled) throw new Error('该选项当前被宿主控件禁用');
          if (field.id === 'preset') {
            await resourceCatalog.apply('preset', fresh, {
              transitionToken: reasoningToken,
              transitionSignal: resourceCatalog.getRoleTransitionSignal(reasoningToken),
            });
            presetFieldApplied = true;
            presetReady = true;
          } else {
            await resourceCatalog.apply(field.type, fresh, signal);
          }
          finished++;
        } catch (error) {
          // Role changes and teardown are cancellation, not a missing plan item.
          if (signal.aborted || companionCurrentRole()?.key !== role.key
            || error?.code === 'TLE_COMPANION_TRANSITION_SUPERSEDED'
            || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) throw error;
          if (error?.code === 'TLE_PROMPT_BASELINE_RESTORE_FAILED') throw error;
          skipped.push({
            name: field.name,
            target: String(target.label || target.value || '未命名项目'),
            reason: companionUnavailableReason(field, target, error),
          });
          console.warn('[配套侠] 跳过不可用项目：' + field.name, error);
        }
      }
      if (!savedPromptState) {
        const currentPreset = companionPromptCurrentPresetName(host.getTavernContext?.() || {}, companionRuntime.promptManager);
        if (currentPreset
          && resourceCatalog.getPresetPromptEntryScheme(companionPromptPresetDescriptor(currentPreset))) {
          try {
            const prepared = await companionPromptManager(true);
            const result = await companionPromptApplyPresetDefault(currentPreset, {
              role, planId: null, resetExisting: false, prepared,
            });
            if (result.scheme && result.applied?.length) finished++;
            const details = [];
            if (result.missing?.length) details.push('找不到 ' + result.missing.length + ' 个已记录条目标识');
            if (result.locked?.length) details.push(result.locked.length + ' 个条目当前被原生管理器锁定');
            if (details.length) skipped.push({
              name: '预设条目方案',
              target: result.scheme?.name || currentPreset,
              reason: details.join('；') + '；其余匹配项已应用',
            });
          } catch (error) {
            if (signal.aborted || companionCurrentRole()?.key !== role.key
              || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) throw error;
            skipped.push({ name: '预设条目方案', target: currentPreset, reason: error?.message || '应用失败' });
          }
        }
      }
      if (signal.aborted || companionCurrentRole()?.key !== role.key
        || !resourceCatalog.isRoleTransitionCurrent(reasoningToken)) {
        const error = new Error('角色方案事务已取消，停止应用旧方案。');
        error.code = 'TLE_COMPANION_TRANSITION_SUPERSEDED';
        throw error;
      }
      const reasoningResult = await resourceCatalog.finishRoleTransition(reasoningToken, { comparePreset: presetReady });
      if (reasoningResult.status === 'superseded') {
        const error = new Error('推理格式选择已被新的操作取代，停止应用旧方案。');
        error.code = 'TLE_COMPANION_TRANSITION_SUPERSEDED';
        throw error;
      }
      if (reasoningResult.status === 'applied' || (reasoningResult.status === 'unchanged' && reasoningResult.roleSaved)) finished++;
      else if (reasoningResult.status === 'cancelled') skipped.push({ name: '推理格式', target: '绑定冲突', reason: '已取消选择，保留原有格式。' });
      else if (reasoningResult.status === 'unavailable') skipped.push({ name: '推理格式', target: '绑定资源', reason: '绑定格式不存在或不可用，未覆盖当前配置。' });
      else if (reasoningResult.status === 'preset-timeout') skipped.push({ name: '推理格式', target: '预设加载', reason: '宿主未确认预设切换完成，未执行推理格式切换。' });
      else if (reasoningResult.status === 'failed') skipped.push({ name: '推理格式', target: '应用失败', reason: reasoningResult.error?.message || '推理格式应用失败。' });
      else if (reasoningResult.status === 'conflict') skipped.push({ name: '推理格式', target: '绑定冲突', reason: '冲突仲裁界面不可用，未自动覆盖任一配置。' });
      companionRuntime.promptLastPresetName = companionPromptCurrentPresetName(
        host.getTavernContext?.() || {}, companionRuntime.promptManager
      );
      if (finished > 0) companionRuntime.lastApplied.set(role.key, id);
      if (!automatic && finished > 0) {
        const fresh = companionRead();
        const slot = companionScheduleState(fresh, role);
        if (slot) {
          fresh.manualHolds[role.key] = { until: slot.nextAt, selectedId: id };
          companionSave(fresh);
        }
      }
      if (skipped.length) {
        const details = skipped.map(item => item.name + '「' + item.target + '」：' + item.reason).join('；');
        const status = finished > 0 ? '部分应用完成' : '未能应用任何项目';
        companionNotice('warning', '「' + plan.name + '」' + status + '：成功 ' + finished + ' 项，跳过 ' + skipped.length + ' 项。未应用项目：' + details);
      } else if (finished > 0) {
        companionNotice('success', '已应用「' + plan.name + '」；绑定壁纸跟随 UI 主题。');
      } else {
        companionNotice('warning', '该方案没有可应用的配置项。');
      }
    } catch (error) {
      const superseded = (automatic && companionCurrentRole()?.key !== role.key)
        || error?.code === 'TLE_COMPANION_TRANSITION_SUPERSEDED';
      if (superseded) {
        // Switching away is expected; don't alarm the user when a newer role supersedes this request.
        console.info('[配套侠] 已取消前一角色的待完成方案。');
      } else {
        companionNotice('warning', '方案只完成 ' + finished + ' 项，已停止：' + (error?.message || error));
        console.warn('[配套侠] 应用中断', error);
      }
    } finally {
      if (reasoningToken !== null) {
        try { resourceCatalog.cancelRoleTransition(reasoningToken); } catch {}
        if (companionRuntime.reasoningToken === reasoningToken) companionRuntime.reasoningToken = null;
      }
      companionRuntime.applying = false;
      if (state.chatTools.open && state.chatTools.page === PAGE_ID) companionRefreshList();
      const next = companionRuntime.pending;
      companionRuntime.pending = null;
      if (!signal.aborted && next && companionCurrentRole()?.key === next.roleKey) {
        const data = companionRead();
        const roleNow = companionCurrentRole();
        const choice = companionAutoTarget(data, roleNow);
        if (choice?.id === next.id && !companionManualHold(data, roleNow, choice.slot)) {
          void companionApply(next.id, true);
        }
      }
    }
  }
  function companionOnChatChanged(force = false) {
    HOST_WIN.clearTimeout(companionRuntime.timer);
    companionRuntime.timer = HOST_WIN.setTimeout(() => {
      companionRuntime.timer = 0;
      if (signal.aborted) return;
      const role = companionCurrentRole();
      const key = role?.key || '';
      const changed = key !== companionRuntime.lastRole;
      if (changed && companionRuntime.reasoningToken !== null) {
        try { resourceCatalog.cancelRoleTransition(companionRuntime.reasoningToken); } catch {}
        companionRuntime.reasoningToken = null;
      }
      companionRuntime.lastRole = key;
      const data = companionRead();
      if (state.chatTools.open && state.chatTools.page === PAGE_ID) companionRefreshList(data, role);
      const choice = companionAutoTarget(data, role);
      companionArmSchedule(choice?.slot);
      if (!key) {
        if (changed || companionRuntime.promptResetPending) {
          if (chatContext.isGenerating()) companionRuntime.promptResetPending = true;
          else { companionRuntime.promptResetPending = false; void companionPromptResetOverlay(); }
        }
        companionRuntime.lastScheduleToken = '';
        const context = host.getTavernContext?.();
        if (context?.groupId != null) {
          companionRuntime.startupRestorePending = false;
          HOST_WIN.clearTimeout(companionRuntime.startupRetryTimer);
          companionRuntime.startupRetryTimer = 0;
        }
        return;
      }
      if (companionRuntime.startupRetryTimer) {
        HOST_WIN.clearTimeout(companionRuntime.startupRetryTimer);
        companionRuntime.startupRetryTimer = 0;
      }
      const startupRestore = companionRuntime.startupRestorePending;
      companionRuntime.startupRestorePending = false;
      const token = choice?.slot?.token || '';
      const storedToken = data.scheduleTokens?.[key] || '';
      const runtimeToken = companionRuntime.lastScheduleToken.startsWith(key + '|')
        ? companionRuntime.lastScheduleToken
        : '';
      const previousToken = storedToken || runtimeToken;
      const boundaryChanged = Boolean(token && previousToken !== token);
      companionRuntime.lastScheduleToken = token;
      if (token && boundaryChanged) {
        data.scheduleTokens[key] = token;
        companionSave(data);
      }
      const manualHold = Boolean(choice?.slot && companionManualHold(data, role, choice.slot));
      if (!companionShouldAutoApply({ choice, force, changed, boundaryChanged, manualHold, startupRestore })) {
        if (changed || companionRuntime.promptResetPending || (startupRestore && !choice)) {
          if (chatContext.isGenerating()) companionRuntime.promptResetPending = true;
          else {
            companionRuntime.promptResetPending = false;
            void companionPromptResetOverlay().then(async reset => {
              if (reset.issue) {
                companionNotice('warning', '无法恢复上一角色的预设条目原始状态：' + reset.issue);
                return;
              }
              if (choice || (!changed && !startupRestore) || signal.aborted
                || companionCurrentRole()?.key !== role.key) return;
              const presetName = companionPromptCurrentPresetName(
                host.getTavernContext?.() || {}, companionRuntime.promptManager
              );
              if (!presetName) return;
              try {
                const result = await companionPromptApplyPresetDefault(presetName, {
                  role, resetExisting: false,
                });
                companionRuntime.promptLastPresetName = presetName;
                if (result.scheme && result.applied?.length) {
                  companionNotice('success', '已应用预设「' + presetName + '」的默认条目方案「' + result.scheme.name + '」。');
                }
              } catch (error) {
                companionNotice('warning', '预设默认条目方案未能应用：' + (error?.message || String(error)));
              }
            }).finally(() => { if (state.chatTools.open) void companionRefreshQuickPrompt(); });
          }
        }
        return;
      }
      console.info('[配套侠] 自动应用角色「' + role.name + '」方案：' + choice.plan.name);
      void companionApply(choice.id, true, data);
    }, 350);
  }
  function companionQueueStartupRestore(attempt = 0) {
    if (signal.aborted || !companionRuntime.startupRestorePending || companionRuntime.startupRetryTimer) return;
    if (attempt >= 30) {
      companionRuntime.startupRestorePending = false;
      console.info('[配套侠] 启动后仍未取得已恢复的角色上下文，跳过本次自动恢复。');
      return;
    }
    companionRuntime.startupRetryTimer = HOST_WIN.setTimeout(() => {
      companionRuntime.startupRetryTimer = 0;
      if (signal.aborted || !companionRuntime.startupRestorePending) return;
      const context = host.getTavernContext?.();
      if (context?.groupId != null) {
        companionRuntime.startupRestorePending = false;
        return;
      }
      if (companionCurrentRole()) {
        companionOnChatChanged();
        return;
      }
      companionQueueStartupRestore(attempt + 1);
    }, 500);
  }
  function companionBindEvents() {
    const freshHostStartup = companionIsFreshHostStartup(
      false,
      Boolean(host.getRuntimeFlag(COMPANION_PAGE_STARTUP_KEY))
    );
    host.setRuntimeFlag(COMPANION_PAGE_STARTUP_KEY, true);
    companionRuntime.startupRestorePending = freshHostStartup;
    unsubscribeChatLifecycle = chatContext.subscribeLifecycle(event => {
      if (['chat-changed', 'chat-loaded', 'chat-root-changed'].includes(event?.type)) {
        companionOnChatChanged();
      }
    });
    companionRuntime.promptSchemeApplierCleanup = resourceCatalog.registerPromptEntrySchemeApplier(
      schemeId => companionPromptApplySharedScheme(schemeId)
    );
    const optionalEvents = [
      ['GENERATION_ENDED', () => {
        if (companionRuntime.pending || companionRuntime.promptResetPending) companionOnChatChanged(true);
        if (state.chatTools.open) void companionRefreshQuickPrompt();
      }],
      ['GENERATION_STOPPED', () => {
        if (companionRuntime.pending || companionRuntime.promptResetPending) companionOnChatChanged(true);
        if (state.chatTools.open) void companionRefreshQuickPrompt();
      }],
      ['SETTINGS_UPDATED', () => companionPromptOnSettingsUpdated()],
      ['PRESET_RENAMED', event => { companionOnPresetRenamed(event); if (state.chatTools.open) void companionRefreshQuickPrompt(); }],
    ];
    for (const [eventKey, handler] of optionalEvents) {
      try {
        const unsubscribe = chatContext.subscribeEvents([eventKey], handler);
        companionRuntime.listeners.push({ type: eventKey, unsubscribe });
      } catch (error) {
        if (error?.code !== 'TLE_HOST_CAPABILITY_UNSUPPORTED') throw error;
      }
    }
    const resume = () => { if (HOST_DOC.visibilityState !== 'hidden') companionOnChatChanged(); };
    HOST_DOC.addEventListener('visibilitychange', resume, { signal: signal });
    HOST_WIN.addEventListener('focus', resume, { signal: signal });
    HOST_WIN.addEventListener('pageshow', resume, { signal: signal });
    // A full host-document startup can restore the last chat before TLE binds
    // CHAT_CHANGED / CHAT_LOADED. Restore that already-open role once.
    // A same-document Core update or re-enable only establishes a baseline;
    // it must not replay the role default or overwrite the user's current setup.
    // Day/night tokens and manual holds still govern scheduled-plan precedence.
    const initialRole = companionCurrentRole();
    const initialData = companionRead();
    const initialContext = host.getTavernContext?.() || {};
    if (freshHostStartup && Object.keys(initialData.promptActive || {}).length) {
      initialData.promptActive = {};
      companionSave(initialData);
    } else if (!freshHostStartup && initialRole) {
      const active = initialData.promptActive?.[initialRole.key];
      const presetName = companionPromptCurrentPresetName(initialContext, null);
      const activePlan = active?.planId
        ? initialData.plans.find(plan => plan.id === active.planId && plan.roles.includes(initialRole.key))
        : null;
      const activeIsKnown = active?.source === 'preset-default' || active?.source === 'shared'
        || Boolean(activePlan?.fields?.promptEntries?.byRole?.[initialRole.key]);
      if (active?.presetName && active.presetName === presetName && activeIsKnown) {
        companionRuntime.promptOverlay = {
          roleKey: initialRole.key,
          planId: active.planId || null,
          presetName,
          source: active.source || 'custom',
          ...(active.schemeId ? { schemeId: active.schemeId } : {}),
        };
      }
    }
    const initialChoice = companionAutoTarget(initialData, initialRole);
    const savedScheduleToken = initialRole
      ? (initialData.scheduleTokens?.[initialRole.key] || '')
      : '';
    // A pre-v0.3.241 schedule has no token yet. Seed its current period as a baseline
    // instead of replaying a scheduled plan during an in-document Core update.
    if (initialRole && initialChoice?.slot && !savedScheduleToken) {
      initialData.scheduleTokens[initialRole.key] = initialChoice.slot.token;
      companionSave(initialData);
    }
    companionRuntime.lastRole = initialRole?.key || '';
    companionRuntime.lastScheduleToken = savedScheduleToken || initialChoice?.slot?.token || '';
    companionRuntime.promptLastPresetName = companionPromptCurrentPresetName(initialContext, null);
    companionOnChatChanged();
    if (companionRuntime.promptOverlay) void companionPromptManager(true).catch(() => {});
    if (freshHostStartup && !initialRole) companionQueueStartupRestore();
  }
  function companionCleanup() {
    HOST_WIN.clearTimeout(companionRuntime.timer);
    HOST_WIN.clearTimeout(companionRuntime.scheduleTimer);
    HOST_WIN.clearTimeout(companionRuntime.generationRetryTimer);
    HOST_WIN.clearTimeout(companionRuntime.startupRetryTimer);
    companionRuntime.timer = 0;
    companionRuntime.scheduleTimer = 0;
    companionRuntime.generationRetryTimer = 0;
    companionRuntime.startupRetryTimer = 0;
    companionRuntime.startupRestorePending = false;
    companionRuntime.pending = null;
    if (companionRuntime.reasoningToken !== null) {
      try { resourceCatalog.cancelRoleTransition(companionRuntime.reasoningToken); } catch {}
      companionRuntime.reasoningToken = null;
    }
    const bridge = companionRuntime.promptBridge;
    if (bridge?.manager) {
      try {
        if (bridge.manager.saveServiceSettings === bridge.wrapper) bridge.manager.saveServiceSettings = bridge.original;
        if (bridge.manager[COMPANION_PROMPT_BRIDGE_KEY]?.wrapper === bridge.wrapper) delete bridge.manager[COMPANION_PROMPT_BRIDGE_KEY];
      } catch {}
    }
    try { companionRuntime.promptSchemeApplierCleanup?.(); } catch {}
    companionRuntime.promptSchemeApplierCleanup = null;
    companionRuntime.promptBridge = null;
    companionRuntime.promptManager = null;
    companionRuntime.promptModule = null;
    companionRuntime.promptModulePromise = null;
    companionRuntime.promptManagerRequest = null;
    for (const item of companionRuntime.listeners) {
      try { item.unsubscribe?.(); } catch {}
    }
    companionRuntime.listeners = [];
    companionRuntime.source = null;
  }


  function mountPage(container) {
    pageRoot = container;
    container.innerHTML = PAGE_HTML;
    const handleClick = event => {
      const action = event.target?.closest?.('[data-companion-action]')?.dataset?.companionAction;
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      if (action === 'save') void companionOpenEditor();
      if (action === 'manager') companionOpenManager();
    };
    const handleChange = event => {
      if (event.target?.matches?.('[data-companion-prompt-quick]')) void companionChangeQuickPrompt(event.target);
    };
    container.addEventListener('click', handleClick);
    container.addEventListener('change', handleChange);
    return () => {
      ++quickPromptRevision;
      container.removeEventListener('click', handleClick);
      container.removeEventListener('change', handleChange);
      if (pageRoot === container) pageRoot = null;
    };
  }

  function handleOptionalCompanionClick(event) {
    const action = event.target?.closest?.('[data-tle-companion-open]')?.dataset?.tleCompanionOpen;
    if (!action || (action !== 'new' && action !== 'manage')) return;
    event.preventDefault();
    event.stopPropagation();
    if (action === 'new') void companionOpenEditor();
    if (action === 'manage') companionOpenManager();
  }

  let destroyed = false;
  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    companionCleanup();
    for (const cleanup of [...companionPickerCleanups]) cleanup();
    unsubscribeChatLifecycle?.();
    unsubscribeChatLifecycle = null;
    // Quick UI closes owner-scoped panels automatically on the module AbortSignal.
    unregisterPage?.();
    unregisterPage = null;
    styleNode?.remove();
    styleNode = null;
    pageRoot = null;
    HOST_DOC.removeEventListener('click', handleOptionalCompanionClick, true);
    return true;
  }

  styleNode = HOST_DOC.createElement('style');
  styleNode.id = STYLE_ID;
  styleNode.textContent = STYLE_TEXT + "@media (min-width: 701px) {\n      #tle-quick-picker.tle-companion-manager-modal > .tle-quick-picker-surface.tle-companion-manager-surface {\n        width: min(500px, calc(100vw - 32px));\n        max-width: min(500px, calc(100vw - 32px));\n        height: auto;\n        min-height: 0;\n        max-height: min(80dvh, 700px);\n      }\n      #tle-quick-picker[data-tle-quick-panel=\"companion-editor\"] > .tle-quick-picker-surface {\n        width: min(800px, calc(100vw - 32px));\n        max-width: min(800px, calc(100vw - 32px));\n        height: auto;\n        min-height: 0;\n        max-height: min(80dvh, 700px);\n      }\n    }\n.tle-quick-picker-surface .tle-quick-heading {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  min-width: 0;\n  padding-bottom: 10px;\n  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n}\n.tle-quick-picker-surface .tle-quick-title {\n  min-width: 0;\n  font-size: 1.08em;\n  font-weight: 700;\n}\n.tle-quick-picker-surface .tle-quick-close {\n  display: grid;\n  flex: 0 0 34px;\n  place-items: center;\n  width: 34px;\n  height: 34px;\n  padding: 0;\n  border: 0;\n  border-radius: 9px;\n  color: inherit;\n  background: rgb(127 127 127 / 12%);\n  font-size: 21px;\n  line-height: 1;\n  cursor: pointer;\n}\n.tle-quick-picker-surface .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }\n.tle-quick-picker-surface .tle-search-field { flex: 0 0 auto; }\n.tle-quick-picker-surface .scrollableInner {\n  flex: 1 1 auto;\n  min-height: 0 !important;\n  overflow: auto;\n  overscroll-behavior: contain;\n}\n\n      .tle-quick-manager .tle-quick-heading {\n        display: flex;\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        align-items: center;\n        gap: 6px;\n        min-width: 0;\n        padding-bottom: 8px;\n        border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n      }\n      .tle-quick-manager .tle-quick-title {\n        flex: 1 1 auto;\n        min-width: 0;\n        overflow: hidden;\n        text-overflow: ellipsis;\n        white-space: nowrap;\n        font-size: 1.12em;\n        font-weight: 700;\n      }\n      .tle-quick-manager .tle-quick-heading-actions {\n        display: flex;\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        align-items: center;\n        justify-content: flex-end;\n        gap: 4px;\n        min-width: 0;\n        margin-left: auto;\n      }\n      .tle-quick-manager .tle-quick-heading-actions[hidden] { display: none !important; }\n      .tle-quick-manager .tle-quick-heading-actions > button {\n        flex: 0 0 auto;\n        white-space: nowrap;\n      }\n      .tle-quick-manager .tle-quick-close {\n        display: grid;\n        place-items: center;\n        flex: 0 0 36px;\n        width: 36px;\n        height: 36px;\n        padding: 0;\n        border: 0;\n        border-radius: 8px;\n        color: inherit;\n        background: rgb(127 127 127 / 12%);\n        font-size: 20px;\n        line-height: 1;\n        cursor: pointer;\n      }\n      .tle-quick-manager .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }\n      .tle-quick-manager .tle-quick-hint,\n      .tle-quick-manager .tle-quick-status {\n        flex: 0 0 auto;\n        opacity: .68;\n        font-size: .82em;\n      }\n      .tle-quick-manager .tle-quick-tabs,\n      .tle-quick-manager .tle-quick-operations {\n        flex: 0 0 auto;\n        gap: 5px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-tabs {\n        flex-wrap: nowrap;\n        overflow-x: auto;\n        padding-bottom: 3px;\n      }\n      .tle-quick-manager .tle-quick-tabs > button { flex: 0 0 auto; }\n      .tle-quick-manager .tle-quick-tabs > button[aria-pressed=\"true\"],\n      .tle-quick-manager .tle-quick-group-bar > button[aria-pressed=\"true\"] {\n        border-color: var(--SmartThemeQuoteColor, currentColor);\n        color: var(--SmartThemeQuoteColor, inherit);\n      }\n      .tle-quick-manager .tle-quick-group-bar {\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        gap: 6px;\n        min-width: 0;\n        overflow-x: auto;\n        padding: 3px 0 8px;\n        border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 18%));\n      }\n      .tle-quick-manager .tle-quick-group-bar > button { flex: 0 0 auto; }\n      .tle-quick-manager .tle-quick-edit {\n        display: grid;\n        grid-template-columns: minmax(0, 1fr) repeat(3, auto);\n        align-items: center;\n        gap: 8px;\n        flex: 0 0 auto;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-edit > input { width: 100%; min-width: 0; }\n      .tle-quick-manager .tle-quick-list .checkbox_label {\n        display: flex;\n        align-items: flex-start;\n        gap: 10px;\n        width: 100%;\n        min-width: 0;\n        margin: 0;\n        padding: 8px 4px;\n        border-bottom: 1px solid rgb(127 127 127 / 12%);\n        box-sizing: border-box;\n      }\n      .tle-quick-manager .tle-quick-list .checkbox_label:last-child { border-bottom: 0; }\n      .tle-quick-manager .tle-quick-list .checkbox_label > span {\n        min-width: 0;\n        overflow-wrap: anywhere;\n      }\n\n      @media (max-width: 700px) {\n        /* Companion panels retain their existing usable mobile width. */\n        #tle-quick-picker:is([data-tle-quick-panel=\"companion-manager\"], [data-tle-quick-panel=\"companion-editor\"]) > .tle-quick-picker-surface {\n          width: calc(100vw - 16px);\n          max-width: calc(100vw - 16px);\n        }\n      }\n\n      ";
  HOST_DOC.head.appendChild(styleNode);
  unregisterPage = registry.register({
    id: PAGE_ID,
    label: '配套方案',
    order: 30,
    mount: mountPage,
    onActivate() {
      companionRefreshList();
      // Registry toggles section visibility after onActivate returns.
      // One microtask reads the now-visible row; no timer or observer.
      void Promise.resolve().then(() => companionRefreshQuickPrompt());
      companionOnChatChanged();
    },
  });
  HOST_DOC.addEventListener('click', handleOptionalCompanionClick, true);
  signal.addEventListener('abort', destroy, { once: true });
  companionBindEvents();

  return {
    dispose: destroy,
    api: Object.freeze({
      version: '1.0.0',
      getStatus: () => Object.freeze({
        roleKey: companionRuntime.lastRole || null,
        planCount: companionRead().plans.length,
        applying: Boolean(companionRuntime.applying),
        scheduleActive: Boolean(companionRuntime.scheduleTimer),
        promptBridgeInstalled: Boolean(companionRuntime.promptBridge),
      }),
      refresh: () => companionRefreshList(),
    }),
    destroy,
  };
}