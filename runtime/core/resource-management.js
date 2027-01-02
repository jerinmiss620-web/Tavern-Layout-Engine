const API_PATHS = new Set([
  '/api/backgrounds/all',
  '/api/backgrounds/delete',
  '/api/backgrounds/rename',
  '/api/chats/search',
  '/api/chats/get',
  '/api/chats/rename',
  '/api/chats/delete',
  '/api/characters/merge-attributes',
]);

function fail(message, cause) {
  const error = new Error('[TLE Resource Management] ' + message);
  if (cause !== undefined) error.cause = cause;
  return error;
}
function abortedError() {
  const error = fail('操作已取消。');
  error.name = 'AbortError';
  return error;
}
function assertSignal(signal) {
  if (signal?.aborted) throw abortedError();
}
function parseTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value < 1e12 ? value * 1000 : value;
  const numeric = Number(value);
  if (value !== '' && value != null && Number.isFinite(numeric)) return numeric < 1e12 ? numeric * 1000 : numeric;
  const parsed = Date.parse(String(value || ''));
  return Number.isFinite(parsed) ? parsed : 0;
}
function combineSignals(AbortControllerCtor, ownerSignal, operationSignal) {
  const controller = new AbortControllerCtor();
  const listeners = [];
  for (const source of [ownerSignal, operationSignal].filter(Boolean)) {
    if (source.aborted) controller.abort();
    else {
      const abort = () => { try { controller.abort(); } catch {} };
      source.addEventListener('abort', abort, { once: true });
      listeners.push([source, abort]);
    }
  }
  return {
    signal: controller.signal,
    dispose() {
      for (const [source, listener] of listeners) source.removeEventListener('abort', listener);
      listeners.length = 0;
    },
  };
}

export function createResourceManagementService(options = {}) {
  const hostAdapter = options.hostAdapter || null;
  const hostWindow = options.hostWindow || hostAdapter?.hostWindow || null;
  const hostDocument = options.hostDocument || hostAdapter?.hostDocument || null;
  const resourceCatalogService = options.resourceCatalogService || null;
  const AbortControllerCtor = options.AbortController || hostWindow?.AbortController;
  let destroyed = false;

  if (!hostAdapter || !hostWindow || !hostDocument) throw fail('需要已验证的 ST/TT Host Adapter。');
  if (typeof AbortControllerCtor !== 'function') throw fail('宿主 AbortController 不可用。');

  function assertAlive() {
    if (destroyed) throw fail('Service 已销毁。');
  }
  function context() {
    assertAlive();
    if (typeof hostAdapter.getContext !== 'function') {
      const error = fail('当前宿主不支持读取酒馆上下文。');
      error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
      error.capability = 'host:context';
      throw error;
    }
    return hostAdapter.getContext();
  }
  async function importHostModule(path, signal) {
    assertAlive();
    assertSignal(signal);
    if (typeof hostAdapter.importHostModule !== 'function') {
      const error = fail('当前宿主不支持已验证的原生脚本模块导入。');
      error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
      error.capability = 'script:import';
      throw error;
    }
    const result = await hostAdapter.importHostModule(path);
    assertSignal(signal);
    return result;
  }
  async function post(path, body, signal) {
    assertAlive();
    assertSignal(signal);
    if (!API_PATHS.has(path)) throw fail('拒绝未登记的资源 API：' + path);
    if (typeof hostAdapter.getRequestHeaders !== 'function' || typeof hostAdapter.fetch !== 'function') {
      const error = fail('当前宿主缺少原生请求能力。');
      error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
      error.capability = 'host:fetch';
      throw error;
    }
    const headers = hostAdapter.getRequestHeaders();
    if (!headers || typeof headers !== 'object') throw fail('当前酒馆未提供原生请求凭证。');
    const response = await hostAdapter.fetch(path, {
      method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store', signal,
    });
    assertSignal(signal);
    return response;
  }

  async function listBackgroundsImpl(signal) {
    assertAlive();
    assertSignal(signal);
    const current = context();
    const native = await importHostModule('/scripts/backgrounds.js', signal);
    if (!native?.background_settings || typeof native.getBackgroundPath !== 'function') {
      throw fail('当前酒馆未提供可核对使用状态的原生背景管理器，未读取背景图片。');
    }
    const response = await post('/api/backgrounds/all', {}, signal);
    if (!response?.ok) throw fail('读取背景图片失败（HTTP ' + String(response?.status ?? '未知') + '）。');
    const data = await response.json();
    assertSignal(signal);
    if (!Array.isArray(data?.images)) throw fail('背景图片接口返回的数据格式不正确。');

    const activeName = String(native.background_settings.name || '');
    const activeChatBackgroundUrl = String(current.chatMetadata?.custom_background || '');
    const entries = data.images.map(image => {
      const filename = (typeof image === 'string' ? image : String(image?.filename || '')).trim();
      const isAnimated = typeof image === 'object' && image?.isAnimated === true;
      if (!filename) return null;
      const globalActive = filename === activeName;
      let chatActive = false;
      if (activeChatBackgroundUrl) {
        try { chatActive = activeChatBackgroundUrl === 'url("' + native.getBackgroundPath(filename) + '")'; } catch {}
      }
      const active = globalActive || chatActive;
      let previewUrl = '';
      try {
        const ttThumbnailPath = hostAdapter.id === 'tt' && typeof hostAdapter.getThumbnailUrl === 'function'
          ? String(hostAdapter.getThumbnailUrl('bg', filename, current) || '').trim()
          : '';
        const previewPath = ttThumbnailPath || String(native.getBackgroundPath(filename) || '').trim();
        if (previewPath) {
          const resolved = new URL(previewPath, hostWindow.location.href);
          const tauriHost = hostAdapter.id === 'tt' &&
            hostWindow.location?.protocol === 'tauri:';
          const sameOrigin = tauriHost
            ? resolved.protocol === 'tauri:' &&
              resolved.host === hostWindow.location.host &&
              !resolved.username && !resolved.password
            : resolved.origin === hostWindow.location.origin &&
              ['http:', 'https:'].includes(resolved.protocol);
          if (sameOrigin) {
            if (ttThumbnailPath && isAnimated) resolved.searchParams.set('static', 'true');
            previewUrl = resolved.href;
          }
        }
      } catch {}
      return Object.freeze({
        key: JSON.stringify(['background', filename]),
        value: filename, label: filename,
        previewUrl,
        detail: isAnimated ? '动画背景' : '背景图片',
        search: filename + (isAnimated ? ' 动画' : ''),
        active, disabled: active,
        statusLabel: chatActive ? '当前聊天使用' : active ? '当前使用' : '',
        statusTone: 'neutral',
      });
    }).filter(Boolean);
    return Object.freeze(entries);
  }

  function backgroundFileExtension(filename) {
    const dot = filename.lastIndexOf('.');
    return dot > 0 ? filename.slice(dot) : '';
  }

  function validateBackgroundFilename(filename) {
    const value = String(filename ?? '');
    const invalidCharacters = /[\u0000-\u001f\u007f<>:"\/\\|?*]/u;
    const reservedWindowsName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;
    const byteLength = typeof TextEncoder === 'function' ? new TextEncoder().encode(value).length : value.length;
    if (!value || value !== value.trim() || value === '.' || value === '..' ||
        invalidCharacters.test(value) || /[. ]$/u.test(value) ||
        reservedWindowsName.test(value) || byteLength > 240) {
      throw fail('文件名为空或包含不支持的字符；不能包含路径、控制字符或 Windows 保留名称。');
    }
    return value;
  }

  async function renameBackgroundImpl(entry, newFilename, signal) {
    assertAlive();
    assertSignal(signal);
    const oldName = String(entry?.value || '');
    if (!oldName) throw fail('没有提供需要重命名的背景文件。');
    const nextName = validateBackgroundFilename(newFilename);
    const oldExtension = backgroundFileExtension(oldName);
    if (backgroundFileExtension(nextName) !== oldExtension) {
      throw fail('不能修改背景文件的扩展名；请只修改文件名主体。');
    }
    if (nextName === oldName) {
      const unchanged = await listBackgroundsImpl(signal);
      const current = unchanged.find(item => item.value === oldName);
      if (!current) throw fail('原背景文件已不存在，请刷新列表。');
      if (current.active || current.disabled) throw fail('当前正在使用的背景不可重命名。');
      return Object.freeze({
        unchanged: true, oldName, newName: oldName,
        oldKey: current.key, newKey: current.key,
        refreshed: unchanged, selectorRefreshFailed: false,
      });
    }
    if (nextName.toLocaleLowerCase() === oldName.toLocaleLowerCase()) {
      throw fail('不支持只修改文件名大小写；请使用不同的文件名。');
    }

    const before = await listBackgroundsImpl(signal);
    const current = before.find(item => item.value === oldName);
    if (!current) throw fail('原背景文件已不存在，请刷新列表。');
    if (current.active || current.disabled) throw fail('当前正在使用的背景不可重命名。');
    if (before.some(item => item.value.toLocaleLowerCase() === nextName.toLocaleLowerCase())) {
      throw fail('目标文件名已存在；未修改任何文件。');
    }

    const response = await post('/api/backgrounds/rename', { old_bg: oldName, new_bg: nextName }, signal);
    if (!response?.ok) {
      const status = Number(response?.status || 0);
      if ([404, 405, 501].includes(status)) {
        const error = fail('当前 ST/TT 未提供酒馆原生背景重命名接口；未修改原文件。');
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'background:rename';
        throw error;
      }
      if (status === 409) throw fail('目标文件名已存在；未修改原文件。');
      throw fail('背景重命名请求失败（HTTP ' + String(response?.status ?? '未知') + '）；未确认文件已修改。');
    }

    let refreshed;
    try {
      refreshed = await listBackgroundsImpl(signal);
    } catch (error) {
      throw fail('酒馆已接受重命名请求，但无法重新读取背景目录核对结果；未自动删除任何文件，请刷新列表确认。', error);
    }
    const oldStillExists = refreshed.some(item => item.value === oldName);
    const newExists = refreshed.some(item => item.value === nextName);
    if (oldStillExists || !newExists) {
      const state = oldStillExists && newExists
        ? '旧文件和新文件同时存在'
        : oldStillExists ? '旧文件仍存在' : '旧文件与新文件均未找到';
      throw fail('重命名后的目录核对异常：' + state + '。未自动删除任何文件，请刷新列表核对现场。');
    }

    let selectorRefreshFailed = false;
    try {
      const native = await importHostModule('/scripts/backgrounds.js', signal);
      if (hostDocument.getElementById('bg_menu_content') && typeof native?.getBackgrounds === 'function') {
        await native.getBackgrounds();
      }
    } catch {
      selectorRefreshFailed = true;
    }
    const renamed = refreshed.find(item => item.value === nextName);
    if (!renamed) throw fail('新背景文件已出现，但未能生成新的资源记录；请刷新列表核对。');
    return Object.freeze({
      unchanged: false, oldName, newName: nextName,
      oldKey: current.key, newKey: renamed.key,
      refreshed: Object.freeze([...refreshed]), selectorRefreshFailed,
    });
  }

  async function deleteBackgroundsImpl(entries, signal) {
    assertAlive();
    assertSignal(signal);
    const selected = Array.isArray(entries) ? entries : [];
    if (!selected.length) return Object.freeze({
      successfulKeys: Object.freeze([]), failed: 0, skipped: 0, refreshed: Object.freeze([]),
    });
    const fresh = await listBackgroundsImpl(signal);
    const freshByName = new Map(fresh.map(entry => [entry.value, entry]));
    const unique = new Set();
    const chosen = [];
    let skipped = 0;
    for (const entry of selected) {
      const name = String(entry?.value || '');
      if (!name || unique.has(name)) { skipped++; continue; }
      unique.add(name);
      const latest = freshByName.get(name);
      if (!latest || latest.active || latest.disabled) { skipped++; continue; }
      chosen.push({ key: String(entry?.key || latest.key), value: name });
    }

    let refreshed = fresh;
    const attempted = [];
    let failed = 0;
    for (const entry of chosen) {
      assertSignal(signal);
      try {
        // The active background can change while a multi-item deletion is in
        // progress. Re-read native and chat-locked usage immediately before
        // each destructive request rather than trusting the initial snapshot.
        const latestEntries = await listBackgroundsImpl(signal);
        refreshed = latestEntries;
        const latest = latestEntries.find(item => item.value === entry.value);
        if (!latest || latest.active || latest.disabled) {
          skipped++;
          continue;
        }
        const response = await post('/api/backgrounds/delete', { bg: entry.value }, signal);
        if (!response?.ok) throw fail('HTTP ' + String(response?.status ?? '未知'));
        attempted.push(entry);
      } catch (error) {
        if (error?.name === 'AbortError' || signal?.aborted) throw abortedError();
        failed++;
      }
    }

    const successfulKeys = [];
    if (attempted.length) {
      try {
        refreshed = await listBackgroundsImpl(signal);
        const remaining = new Set(refreshed.map(entry => entry.value));
        for (const entry of attempted) {
          if (remaining.has(entry.value)) failed++;
          else successfulKeys.push(entry.key);
        }
        if (successfulKeys.length) {
          try {
            const native = await importHostModule('/scripts/backgrounds.js', signal);
            if (hostDocument.getElementById('bg_menu_content') && typeof native.getBackgrounds === 'function') {
              await native.getBackgrounds();
            }
          } catch {}
        }
      } catch (error) {
        if (error?.name === 'AbortError' || signal?.aborted) throw abortedError();
        failed += attempted.length;
      }
    }
    return Object.freeze({
      successfulKeys: Object.freeze(successfulKeys), failed, skipped,
      refreshed: Object.freeze([...refreshed]),
    });
  }


  const QUICK_DELETE_CATEGORIES = new Set(['character', 'preset', 'reasoning', 'persona', 'worldInfo']);

  async function deleteQuickResourcesImpl(category, entries, signal) {
    assertAlive();
    assertSignal(signal);
    const id = String(category || '');
    if (!QUICK_DELETE_CATEGORIES.has(id)) throw fail('不允许从 Organizer 删除此资源类别：' + id);
    if (!resourceCatalogService || typeof resourceCatalogService.createModuleView !== 'function') {
      throw fail('Core Resource Catalog 不可用，拒绝执行资源删除。');
    }
    const selected = Array.isArray(entries) ? entries : [];
    if (!selected.length) return Object.freeze({
      successfulKeys: Object.freeze([]), failed: 0, failures: Object.freeze([]),
      skipped: 0, refreshed: Object.freeze([]),
    });

    const catalog = resourceCatalogService.createModuleView({ id: 'resource-management', signal });
    try {
      const listFresh = async () => {
        assertSignal(signal);
        const result = await catalog.listForManagement(id);
        assertSignal(signal);
        return Array.isArray(result) ? result : [];
      };
      const first = await listFresh();
      const firstByKey = new Map(first.map(item => [String(item.key || ''), item]));
      const unique = new Set();
      const chosen = [];
      let skipped = 0;
      for (const item of selected) {
        const key = String(item?.key || '');
        if (!key || unique.has(key)) { skipped++; continue; }
        unique.add(key);
        const current = firstByKey.get(key);
        if (!current || current.disabled === true) { skipped++; continue; }
        chosen.push(current);
      }
      if (!chosen.length) return Object.freeze({
        successfulKeys: Object.freeze([]), failed: 0, failures: Object.freeze([]),
        skipped, refreshed: Object.freeze(first),
      });

      const failures = new Map();
      const attempted = new Map();
      const successfulKeys = [];
      if (id === 'character') {
        const native = await importHostModule('/script.js', signal);
        if (typeof native?.deleteCharacter !== 'function') {
          throw fail('当前酒馆未提供可用的原生角色卡删除接口，未执行删除。');
        }
        const latest = await listFresh();
        const latestByKey = new Map(latest.map(item => [String(item.key || ''), item]));
        const freshChosen = chosen.filter(item => latestByKey.has(String(item.key)));
        skipped += chosen.length - freshChosen.length;
        if (!freshChosen.length) return Object.freeze({
          successfulKeys: Object.freeze([]), failed: 0, failures: Object.freeze([]),
          skipped, refreshed: Object.freeze(latest),
        });
        for (const item of freshChosen) attempted.set(String(item.key), item);
        let operationError = null;
        try {
          const result = await native.deleteCharacter(
            freshChosen.map(item => String(item.value)),
            { deleteChats: false },
          );
          assertSignal(signal);
          if (result === false) operationError = '酒馆原生接口未确认角色卡删除。';
        } catch (error) {
          if (error?.name === 'AbortError' || signal?.aborted) throw abortedError();
          operationError = error?.message || String(error);
        }
        const after = await listFresh();
        const afterKeys = new Set(after.map(item => String(item.key || '')));
        for (const [key, item] of attempted) {
          if (!afterKeys.has(key)) successfulKeys.push(key);
          else failures.set(key, {
            label: String(item.label || item.value || '角色卡'),
            message: operationError || '删除后角色卡仍存在，未确认删除。',
          });
        }
        return Object.freeze({
          successfulKeys: Object.freeze(successfulKeys),
          failed: failures.size,
          failures: Object.freeze([...failures.values()].map(item => Object.freeze(item))),
          skipped,
          refreshed: Object.freeze(after),
        });
      }

      if (id === 'preset' || id === 'reasoning') {
        const apiId = id === 'preset' ? 'openai' : 'reasoning';
        const currentContext = context();
        let manager = currentContext.getPresetManager?.(apiId) || null;
        if (!manager) {
          const module = await importHostModule('/scripts/preset-manager.js', signal);
          manager = module?.getPresetManager?.(apiId) || null;
        }
        if (typeof manager?.deletePreset !== 'function') {
          throw fail('当前酒馆未提供可用的原生预设删除接口，未执行删除。');
        }
        for (const item of chosen) {
          assertSignal(signal);
          const value = String(item.value || '');
          const label = String(item.label || value).trim();
          if (value.toLocaleLowerCase() === 'gui' || label.toLocaleLowerCase() === 'gui') {
            skipped++;
            continue;
          }
          const latest = await listFresh();
          const current = latest.find(candidate => String(candidate.key || '') === String(item.key));
          if (!current || current.disabled === true) { skipped++; continue; }
          const latestLabel = String(current.label || current.value || '').trim();
          if (!latestLabel || latestLabel.toLocaleLowerCase() === 'gui') { skipped++; continue; }
          const key = String(current.key);
          attempted.set(key, current);
          try {
            const result = await manager.deletePreset(latestLabel);
            assertSignal(signal);
            if (result === false) failures.set(key, {
              label: latestLabel, message: '酒馆原生预设管理器未确认删除。',
            });
          } catch (error) {
            if (error?.name === 'AbortError' || signal?.aborted) throw abortedError();
            failures.set(key, { label: latestLabel, message: error?.message || String(error) });
          }
        }
        const after = await listFresh();
        const afterKeys = new Set(after.map(item => String(item.key || '')));
        for (const [key, item] of attempted) {
          if (!afterKeys.has(key)) {
            successfulKeys.push(key);
            failures.delete(key);
          } else if (!failures.has(key)) {
            failures.set(key, {
              label: String(item.label || item.value || '预设'),
              message: '删除后资源仍存在，未确认删除。',
            });
          }
        }
        return Object.freeze({
          successfulKeys: Object.freeze(successfulKeys),
          failed: failures.size,
          failures: Object.freeze([...failures.values()].map(item => Object.freeze(item))),
          skipped,
          refreshed: Object.freeze(after),
        });
      }

      if (id === 'worldInfo') {
        const native = await importHostModule('/scripts/world-info.js', signal);
        if (typeof native?.deleteWorldInfo !== 'function') {
          throw fail('当前酒馆未提供可用的原生世界书删除接口，未执行删除。');
        }
        const currentContext = context();
        const worldInfo = native.world_info || null;
        const failures = new Map();
        const successfulKeys = [];
        let skipped = 0;
        const snapshotExtraLinks = () => Array.isArray(worldInfo?.charLore)
          ? worldInfo.charLore.map(record => record && typeof record === 'object'
            ? { ...record, extraBooks: Array.isArray(record.extraBooks) ? [...record.extraBooks] : record.extraBooks }
            : record)
          : null;
        const restoreExtraLinks = snapshot => {
          if (!snapshot) return;
          if (Array.isArray(worldInfo?.charLore)) worldInfo.charLore.splice(0, worldInfo.charLore.length, ...snapshot);
          else if (worldInfo) worldInfo.charLore = [...snapshot];
        };
        const removeExtraLinks = name => {
          const records = worldInfo?.charLore;
          if (!Array.isArray(records)) return false;
          let changed = false;
          for (let index = records.length - 1; index >= 0; index--) {
            const record = records[index];
            if (!Array.isArray(record?.extraBooks) || !record.extraBooks.includes(name)) continue;
            const remaining = record.extraBooks.filter(value => value !== name);
            if (remaining.length) record.extraBooks = remaining;
            else records.splice(index, 1);
            changed = true;
          }
          return changed;
        };
        const persistExtraLinks = async () => {
          if (typeof currentContext.saveSettingsDebounced !== 'function') {
            throw fail('酒馆未提供设置保存接口；为避免留下失效绑定，已取消世界书删除。');
          }
          const saved = await currentContext.saveSettingsDebounced();
          if (saved === false) throw fail('酒馆未确认世界书额外绑定清理已保存。');
        };
        const restoreAndPersist = async snapshot => {
          restoreExtraLinks(snapshot);
          try { await persistExtraLinks(); return ''; }
          catch (error) { return '；恢复原额外绑定时保存失败：' + (error?.message || error); }
        };
        for (const item of chosen) {
          assertSignal(signal);
          const latest = await listFresh();
          const current = latest.find(candidate => String(candidate.key || '') === String(item.key));
          if (!current || current.disabled === true) { skipped++; continue; }
          const name = String(current.value || '').trim();
          if (!name) { skipped++; continue; }
          const snapshot = snapshotExtraLinks();
          const changed = removeExtraLinks(name);
          if (changed) {
            try { await persistExtraLinks(); }
            catch (error) {
              const restoreWarning = await restoreAndPersist(snapshot);
              failures.set(String(current.key), { label: name, message: (error?.message || String(error)) + restoreWarning });
              continue;
            }
          }
          const key = String(current.key);
          let operationError = null;
          try {
            const result = await native.deleteWorldInfo(name);
            assertSignal(signal);
            if (result === false) operationError = '酒馆原生世界书接口未确认删除。';
          } catch (error) {
            if (error?.name === 'AbortError' || signal?.aborted) throw abortedError();
            operationError = error?.message || String(error);
          }
          let after = null;
          try { after = await listFresh(); }
          catch (error) { operationError ||= '删除后无法重新读取世界书目录：' + (error?.message || error); }
          const remains = Array.isArray(after) && after.some(candidate => String(candidate.key || '') === key);
          if (Array.isArray(after) && !remains) {
            successfulKeys.push(key);
            continue;
          }
          const restoreWarning = changed ? await restoreAndPersist(snapshot) : '';
          failures.set(key, {
            label: name,
            message: (operationError || '删除后世界书仍存在，未确认删除。') + restoreWarning,
          });
        }
        const refreshed = await listFresh();
        return Object.freeze({
          successfulKeys: Object.freeze(successfulKeys),
          failed: failures.size,
          failures: Object.freeze([...failures.values()].map(value => Object.freeze(value))),
          skipped,
          refreshed: Object.freeze(refreshed),
        });
      }

      const currentContext = context();
      let executor = currentContext.executeSlashCommandsWithOptions;
      if (typeof executor !== 'function') {
        const slashModule = await importHostModule('/scripts/slash-commands.js', signal);
        executor = slashModule?.executeSlashCommandsWithOptions || slashModule?.executeSlashCommands;
      }
      if (typeof executor !== 'function') {
        throw fail('当前酒馆未提供可用的原生斜杠命令执行接口，未执行身份删除。');
      }
      for (const item of chosen) {
        assertSignal(signal);
        const latest = await listFresh();
        const current = latest.find(candidate => String(candidate.key || '') === String(item.key));
        if (!current || current.disabled === true) { skipped++; continue; }
        const avatar = String(current.value || '');
        if (!avatar) { skipped++; continue; }
        const key = String(current.key);
        attempted.set(key, current);
        try {
          const command = '/persona-delete persona=' + JSON.stringify(avatar) + ' silent=true';
          const result = await executor.call(currentContext, command);
          assertSignal(signal);
          if (result?.isError) throw new Error(result.errorMessage || '酒馆原生身份删除命令执行失败。');
          if (result?.isAborted || result?.isQuietlyAborted) {
            throw new Error(result.abortReason || '身份删除命令已中止。');
          }
        } catch (error) {
          if (error?.name === 'AbortError' || signal?.aborted) throw abortedError();
          failures.set(key, { label: String(current.label || avatar), message: error?.message || String(error) });
        }
      }
      const after = await listFresh();
      const afterKeys = new Set(after.map(item => String(item.key || '')));
      for (const [key, item] of attempted) {
        if (!afterKeys.has(key)) {
          successfulKeys.push(key);
          failures.delete(key);
        } else if (!failures.has(key)) {
          failures.set(key, {
            label: String(item.label || item.value || 'User 身份'),
            message: '删除后身份仍存在，未确认删除。',
          });
        }
      }
      return Object.freeze({
        successfulKeys: Object.freeze(successfulKeys),
        failed: failures.size,
        failures: Object.freeze([...failures.values()].map(item => Object.freeze(item))),
        skipped,
        refreshed: Object.freeze(after),
      });
    } finally {
      catalog.destroy();
    }
  }

  async function listCharacterChatsImpl(avatar, signal) {
    assertAlive();
    assertSignal(signal);
    const owner = String(avatar || '').trim();
    if (!owner) throw fail('角色头像标识不能为空。');
    const response = await post('/api/chats/search', { query: '', avatar_url: owner, group_id: null }, signal);
    if (!response?.ok) throw fail('读取角色聊天文件失败（HTTP ' + String(response?.status ?? '未知') + '）。');
    const data = await response.json();
    assertSignal(signal);
    if (!Array.isArray(data)) throw fail('聊天文件接口返回的数据格式不正确。');
    const entries = data.map(item => {
      const fileName = String(item?.file_name || item?.chatfile || '').trim();
      const chatName = fileName.replace(/\.jsonl$/i, '');
      if (!chatName) return null;
      return Object.freeze({
        key: JSON.stringify([owner, chatName]), avatar: owner, chatName,
        fileName: fileName.toLowerCase().endsWith('.jsonl') ? fileName : fileName + '.jsonl',
        fileSize: String(item?.file_size || item?.size || ''),
        messageCount: Number(item?.message_count || item?.mes_count || 0) || 0,
        timestamp: parseTimestamp(item?.last_mes ?? item?.mtime ?? item?.last_modified ?? 0),
        preview: String(item?.preview_message || item?.preview || ''),
      });
    }).filter(Boolean).sort((a, b) => b.timestamp - a.timestamp);
    return Object.freeze(entries);
  }

  async function listCharacterChatFilesImpl(signal) {
    assertAlive();
    assertSignal(signal);
    const current = context();
    const characters = Array.isArray(current.characters) ? current.characters : null;
    if (!characters) throw fail('当前酒馆未提供角色列表，无法批量读取角色聊天文件。');
    const eligible = characters.map((character, index) => ({ character, index }))
      .filter(item => item.character?.avatar);
    const entries = [];
    const failures = [];
    let cursor = 0;
    const worker = async () => {
      while (cursor < eligible.length) {
        assertSignal(signal);
        const item = eligible[cursor++];
        const avatar = String(item.character.avatar);
        try {
          const chats = await listCharacterChatsImpl(avatar, signal);
          for (const chat of chats) entries.push({
            ...chat,
            characterId: item.index,
            characterName: String(item.character.name || avatar),
          });
        } catch (error) {
          if (error?.name === 'AbortError' || signal?.aborted) throw abortedError();
          failures.push({
            avatar,
            characterName: String(item.character.name || avatar),
            message: error?.message || String(error),
          });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, eligible.length) }, worker));
    assertSignal(signal);
    const active = currentChatIdentity();
    const normalized = entries
      .map(entry => Object.freeze({
        ...entry,
        isCurrent: active.avatar === entry.avatar && active.chatName === entry.chatName,
      }))
      .sort((a, b) => b.timestamp - a.timestamp || a.characterName.localeCompare(b.characterName));
    return Object.freeze({
      entries: Object.freeze(normalized),
      failures: Object.freeze(failures.map(item => Object.freeze(item))),
      totalCharacters: eligible.length,
    });
  }

  function currentChatIdentity(scriptModule = null) {
    let role = null;
    let snapshot = null;
    try { role = hostAdapter.getCurrentRole?.() || null; } catch {}
    try { snapshot = hostAdapter.getChatIdentity ? hostAdapter.getChatIdentity() : hostAdapter.getChatSnapshot?.(); } catch {}
    let currentChatId = String(snapshot?.currentChatId || '');
    if (!currentChatId && typeof scriptModule?.getCurrentChatId === 'function') {
      try { currentChatId = String(scriptModule.getCurrentChatId() || ''); } catch {}
    }
    return { avatar: String(role?.key || ''), chatName: currentChatId.replace(/\.jsonl$/i, '') };
  }

  async function emitChatDeleted(current, scriptModule, chatName) {
    const eventSource = scriptModule?.eventSource || current?.eventSource;
    const eventTypes = scriptModule?.event_types || current?.eventTypes || current?.event_types;
    const type = eventTypes?.CHAT_DELETED;
    if (eventSource && typeof eventSource.emit === 'function' && type) {
      try { await eventSource.emit(type, String(chatName || '')); } catch {}
    }
  }

  function removeGalleryChatPin(current, avatar, chatName) {
    const storage = current?.accountStorage;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') return;
    try {
      const raw = storage.getItem('freesiaGalleryDetailPinnedChats');
      const pinned = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw || {};
      const key = JSON.stringify([String(avatar || ''), String(chatName || '')]);
      if (pinned && typeof pinned === 'object' && Object.hasOwn(pinned, key)) {
        delete pinned[key];
        storage.setItem('freesiaGalleryDetailPinnedChats', JSON.stringify(pinned));
      }
    } catch {}
  }

  function chatFileIdentity(entry) {
    const avatar = String(entry?.avatar || '').trim();
    const chatName = String(entry?.chatName || '').replace(/\.jsonl$/i, '');
    if (!avatar || !chatName || /[/\\\x00-\x1f]/.test(avatar + chatName) || chatName === '.' || chatName === '..') {
      throw fail('聊天文件标识不合法。');
    }
    const current = context();
    const characterId = Array.isArray(current.characters)
      ? current.characters.findIndex(character => character?.avatar === avatar) : -1;
    if (characterId < 0) throw fail('找不到对应角色。');
    return { avatar, chatName, characterId, current };
  }

  async function readBackgroundOriginal(entry, signal) {
    const name = String(entry?.value || '');
    if (!name || /[/\\\x00-\x1f]/.test(name) || name === '.' || name === '..' ||
        entry.key !== JSON.stringify(['background', name])) throw fail('背景文件名无效。');
    const native = await importHostModule('/scripts/backgrounds.js', signal);
    const page = new URL(hostWindow.location.href);
    const url = new URL(native.getBackgroundPath(name), page);
    if (!['http:', 'https:', 'tauri:'].includes(page.protocol) ||
        url.protocol !== page.protocol || url.host !== page.host || url.username || url.password ||
        url.search || url.hash || !/^\/backgrounds\/[^/]+$/.test(url.pathname) ||
        decodeURIComponent(url.pathname.slice('/backgrounds/'.length)) !== name) {
      throw fail('无法核实背景原图地址。');
    }
    const response = await hostWindow.fetch(url.href, { credentials: 'same-origin', redirect: 'error', signal });
    if (!response.ok) throw fail('读取背景原图失败：' + name);
    const blob = await response.blob();
    assertSignal(signal);
    if (!blob.size || (blob.type && !/^(image\/|video\/|application\/octet-stream)/i.test(blob.type))) {
      throw fail('背景原文件为空或格式异常：' + name);
    }
    return blob;
  }

  let openingChat = false;
  async function openCharacterChatImpl(entry, signal) {
    if (openingChat) throw fail('正在切换聊天。');
    openingChat = true;
    try {
      const { avatar, chatName } = chatFileIdentity(entry);
      const activeAvatar = () => {
        const ctx = context();
        return (ctx.groupId == null || ctx.groupId === '') && ctx.characterId != null ? ctx.characters?.[ctx.characterId]?.avatar : null;
      };
      const source = () => JSON.stringify([context().groupId, activeAvatar(), hostAdapter.getChatIdentity?.()?.currentChatId ?? context().chatId]);
      const before = source();
      const script = await importHostModule('/script.js', signal);
      const ready = () => {
        assertSignal(signal);
        if (script.isGenerating?.() || hostAdapter.isGenerating?.() || script.isChatSaving) {
          throw fail('请等当前聊天生成、保存完成后再打开。');
        }
      };
      ready();
      if (typeof script.getCurrentChatId !== 'function' || typeof script.openCharacterChat !== 'function') {
        throw fail('当前酒馆不支持打开聊天。');
      }
      const matches = () => activeAvatar() === avatar && script.getCurrentChatId() === chatName;
      if (matches()) return;
      const fresh = await listCharacterChatsImpl(avatar, signal);
      ready();
      if (before !== source()) throw fail('当前聊天已变化，已取消切换。');
      if (!fresh.some(item => item.chatName === chatName)) throw fail('聊天文件已不存在，请刷新目录。');
      if (activeAvatar() !== avatar) {
        const { characterId } = chatFileIdentity(entry);
        await script.selectCharacterById(characterId);
        assertSignal(signal);
        if (activeAvatar() !== avatar) throw fail('酒馆未切换到目标角色，已停止打开聊天。');
        script.setActiveCharacter?.(avatar);
        script.saveSettingsDebounced?.();
      }
      if (!matches()) {
        ready();
        await script.openCharacterChat(chatName);
      }
      assertSignal(signal);
      if (!matches()) throw fail('酒馆未能打开指定聊天，请刷新后重试。');
    } finally { openingChat = false; }
  }

  async function readCharacterChatImpl(entry, signal) {
    const { avatar, chatName } = chatFileIdentity(entry);
    const fresh = await listCharacterChatsImpl(avatar, signal);
    if (!fresh.some(item => item.chatName === chatName)) throw fail('聊天文件已不存在，请刷新目录。');
    const response = await post('/api/chats/get', { avatar_url: avatar, file_name: chatName }, signal);
    if (!response?.ok) throw fail('宿主无法读取聊天正文（HTTP ' + String(response?.status ?? '未知') + '）。');
    const data = await response.json();
    assertSignal(signal);
    if (!Array.isArray(data) || !data.length) throw fail('宿主未返回有效聊天正文，请核对文件或宿主兼容性。');
    // Never expose chat metadata, executable markup handling or swipes to the preview UI.
    return Object.freeze(data.filter(item => item && typeof item.mes === 'string').map((item, index) =>
      Object.freeze({ index, name: String(item.name || (item.is_user ? 'User' : '角色')),
        isUser: item.is_user === true, text: item.mes, timestamp: String(item.send_date || '') })));
  }

  async function renameCharacterChatImpl(entry, requestedName, signal) {
    const { avatar, chatName, characterId, current } = chatFileIdentity(entry);
    const newName = String(requestedName || '').trim().replace(/\.jsonl$/i, '');
    if (!newName || newName.length > 200 || /[<>:"/\\|?*\x00-\x1f]/.test(newName) ||
        /[. ]$/.test(newName) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(newName)) {
      throw fail('新文件名为空或包含不支持的字符。');
    }
    if (newName === chatName) throw fail('文件名没有变化。');
    const script = await importHostModule('/script.js', signal);
    const assertInactive = () => {
      const active = currentChatIdentity(script);
      if (active.avatar === avatar && active.chatName === chatName) throw fail('当前聊天不能重命名，请先切换。');
    };
    assertInactive();
    const character = current.characters[characterId];
    if (character.shallow === true) {
      if (typeof script?.unshallowCharacter !== 'function') throw fail('宿主无法安全加载角色聊天指针。');
      await script.unshallowCharacter(characterId);
      assertSignal(signal);
      if (character.shallow === true) throw fail('角色聊天指针尚未加载。');
    }
    const fresh = await listCharacterChatsImpl(avatar, signal);
    if (!fresh.some(item => item.chatName === chatName)) throw fail('原聊天文件不存在。');
    if (fresh.some(item => item.chatName.toLocaleLowerCase() === newName.toLocaleLowerCase())) throw fail('目标文件名已存在。');
    if (context().characters[characterId]?.avatar !== avatar) throw fail('角色目录已变化，请刷新后重试。');
    assertInactive();
    const response = await post('/api/chats/rename', {
      is_group: false, avatar_url: avatar, original_file: chatName + '.jsonl', renamed_file: newName + '.jsonl',
    }, signal);
    if (!response?.ok) throw fail('聊天重命名请求失败（HTTP ' + String(response?.status ?? '未知') + '）。');
    const result = await response.json();
    if (result?.error) throw fail('宿主拒绝了聊天重命名。');
    const actualName = String(result?.sanitizedFileName || newName).replace(/\.jsonl$/i, '');
    const after = await listCharacterChatsImpl(avatar, signal);
    if (after.some(item => item.chatName === chatName) || !after.some(item => item.chatName === actualName)) {
      throw fail('宿主未确认重命名结果，请刷新目录核对。');
    }
    const warnings = [];
    if (String(character.chat || '').replace(/\.jsonl$/i, '') === chatName) {
      try {
        const pointer = await post('/api/characters/merge-attributes', { avatar, chat: actualName }, signal);
        if (!pointer?.ok) throw fail('默认聊天指针写入失败');
        character.chat = actualName;
      } catch (error) { warnings.push('默认聊天指针未能更新，请在原生聊天管理中核对。'); }
    }
    try {
      const storage = current.accountStorage;
      const raw = storage?.getItem?.('freesiaGalleryDetailPinnedChats');
      const pinned = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw || {};
      const oldKey = JSON.stringify([avatar, chatName]);
      if (Object.hasOwn(pinned, oldKey)) {
        delete pinned[oldKey];
        pinned[JSON.stringify([avatar, actualName])] = { avatar, chatName: actualName };
        storage.setItem('freesiaGalleryDetailPinnedChats', JSON.stringify(pinned));
      }
    } catch { warnings.push('Gallery Home 收藏迁移失败。'); }
    const event = { avatarId: avatar, oldFileName: chatName + '.jsonl', newFileName: actualName + '.jsonl' };
    try {
      if (typeof hostAdapter.emitEvent === 'function') await hostAdapter.emitEvent('CHAT_RENAMED', event);
      else {
        const type = (current.eventTypes || current.event_types)?.CHAT_RENAMED;
        if (type && current.eventSource?.emit) await current.eventSource.emit(type, event);
      }
    } catch { warnings.push('聊天重命名事件未能通知宿主。'); }
    return Object.freeze({ oldName: chatName, newName: actualName, newKey: JSON.stringify([avatar, actualName]), warnings: Object.freeze(warnings) });
  }

  async function deleteCharacterChatsImpl(entries, signal) {
    assertAlive();
    assertSignal(signal);
    const selected = Array.isArray(entries) ? entries : [];
    if (!selected.length) return Object.freeze({
      successfulKeys: Object.freeze([]), failed: Object.freeze([]), skipped: 0,
      pointerWarnings: Object.freeze([]),
    });
    const chosen = [];
    const unique = new Set();
    let skipped = 0;
    for (const entry of selected) {
      const avatar = String(entry?.avatar || '').trim();
      const chatName = String(entry?.chatName || '').replace(/\.jsonl$/i, '');
      const identity = JSON.stringify([avatar, chatName]);
      if (!avatar || !chatName || unique.has(identity)) { skipped++; continue; }
      unique.add(identity);
      chosen.push(entry);
    }
    if (!chosen.length) return Object.freeze({
      successfulKeys: Object.freeze([]), failed: Object.freeze([]), skipped,
      pointerWarnings: Object.freeze([]),
    });

    const scriptModule = await importHostModule('/script.js', signal);
    const current = context();
    const byAvatar = new Map();
    const failures = [];
    const pointerWarnings = [];
    const successfulKeys = [];

    for (const avatar of new Set(chosen.map(entry => String(entry?.avatar || '').trim()).filter(Boolean))) {
      assertSignal(signal);
      try { byAvatar.set(avatar, await listCharacterChatsImpl(avatar, signal)); }
      catch (error) { failures.push({ label: avatar, message: error?.message || String(error) }); }
    }

    const freshChosen = chosen.filter(entry => {
      const avatar = String(entry?.avatar || '').trim();
      const chatName = String(entry?.chatName || '').replace(/\.jsonl$/i, '');
      if (!avatar || !chatName || !byAvatar.get(avatar)?.some(item => item.chatName === chatName)) return false;
      const active = currentChatIdentity(scriptModule);
      return !(active.avatar === avatar && active.chatName === chatName);
    });
    skipped += chosen.length - freshChosen.length;

    for (const entry of freshChosen) {
      assertSignal(signal);
      const avatar = String(entry.avatar || '').trim();
      const chatName = String(entry.chatName || '').replace(/\.jsonl$/i, '');
      const active = currentChatIdentity(scriptModule);
      if (active.avatar === avatar && active.chatName === chatName) { skipped++; continue; }
      try {
        const liveContext = context();
        const characters = Array.isArray(liveContext.characters) ? liveContext.characters : [];
        let characterId = Number.isInteger(entry.characterId) ? entry.characterId : -1;
        if (characterId < 0 || String(characters[characterId]?.avatar || '') !== avatar) {
          characterId = characters.findIndex(item => String(item?.avatar || '') === avatar);
        }
        if (characterId < 0) throw fail('找不到对应角色卡，未执行删除。');
        const character = characters[characterId];
        let remaining;
        if (typeof scriptModule?.unshallowCharacter === 'function') {
          await scriptModule.unshallowCharacter(characterId);
          assertSignal(signal);
          if (character?.shallow === true) throw fail('角色聊天信息尚未加载完成，未执行删除。');
          const activeAfterLoad = currentChatIdentity(scriptModule);
          if (activeAfterLoad.avatar === avatar && activeAfterLoad.chatName === chatName) {
            skipped++;
            continue;
          }
          const response = await post('/api/chats/delete', {
            chatfile: chatName + '.jsonl', avatar_url: avatar,
          }, signal);
          if (!response?.ok) throw fail('删除角色聊天文件失败（HTTP ' + String(response?.status ?? '未知') + '）。');
          remaining = await listCharacterChatsImpl(avatar, signal);
          if (remaining.some(item => item.chatName === chatName)) throw fail('酒馆未确认删除，文件仍存在。');
          const defaultChat = String(character?.chat || '').replace(/\.jsonl$/i, '');
          if (defaultChat === chatName) {
            const nextName = remaining[0]?.chatName
              || String(character?.name || '新聊天') + ' - ' + new Date().toLocaleString();
            try {
              const pointerResponse = await post('/api/characters/merge-attributes', { avatar, chat: nextName }, signal);
              if (!pointerResponse?.ok) throw fail('HTTP ' + String(pointerResponse?.status ?? '未知'));
              character.chat = nextName;
            } catch (error) {
              if (error?.name === 'AbortError' || signal?.aborted) throw abortedError();
              pointerWarnings.push(String(character?.name || avatar) + '：' + (error?.message || error));
            }
          }
        } else if (typeof scriptModule?.deleteCharacterChatByName === 'function') {
          const activeBeforeFallback = currentChatIdentity(scriptModule);
          if (activeBeforeFallback.avatar === avatar && activeBeforeFallback.chatName === chatName) {
            skipped++;
            continue;
          }
          await scriptModule.deleteCharacterChatByName(characterId, chatName);
          assertSignal(signal);
          remaining = await listCharacterChatsImpl(avatar, signal);
          if (remaining.some(item => item.chatName === chatName)) throw fail('酒馆未确认删除，文件仍存在。');
        } else {
          throw fail('当前酒馆未提供安全删除聊天文件所需的原生接口。');
        }
        await emitChatDeleted(liveContext, scriptModule, chatName);
        removeGalleryChatPin(liveContext, avatar, chatName);
        successfulKeys.push(String(entry.key || JSON.stringify([avatar, chatName])));
      } catch (error) {
        if (error?.name === 'AbortError' || signal?.aborted) throw abortedError();
        failures.push({
          label: String(entry.characterName || avatar) + ' · ' + chatName,
          message: error?.message || String(error),
        });
      }
    }

    return Object.freeze({
      successfulKeys: Object.freeze(successfulKeys),
      failed: Object.freeze(failures),
      skipped,
      pointerWarnings: Object.freeze(pointerWarnings),
    });
  }

  function createModuleView({ id, signal } = {}) {
    assertAlive();
    const ownerId = String(id || '').trim();
    if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail('无效模块 ID。');
    if (!signal || typeof signal.aborted !== 'boolean' ||
        typeof signal.addEventListener !== 'function' ||
        typeof signal.removeEventListener !== 'function' || signal.aborted) {
      throw fail('必须绑定有效且尚未终止的模块 AbortSignal。');
    }
    let viewDestroyed = false;
    const onAbort = () => { viewDestroyed = true; };
    signal.addEventListener('abort', onAbort, { once: true });
    function assertActive() {
      assertAlive();
      if (viewDestroyed || signal.aborted) throw fail('模块服务引用已失效：' + ownerId);
    }
    function run(operation, suppliedSignal) {
      assertActive();
      const lease = combineSignals(AbortControllerCtor, signal, suppliedSignal);
      return Promise.resolve().then(() => operation(lease.signal)).finally(lease.dispose);
    }
    return Object.freeze({
      ...(ownerId === 'organizer' ? {
        readBackgroundOriginal(entry, options = {}) {
          return run(inner => readBackgroundOriginal(entry, inner), options.signal);
        },
        openCharacterChat(entry, options = {}) {
          return run(inner => openCharacterChatImpl(entry, inner), options.signal);
        },
      } : {}),
      listBackgrounds(options = {}) { return run(listBackgroundsImpl, options?.signal); },
      renameBackground(entry, newFilename, options = {}) {
        return run(innerSignal => renameBackgroundImpl(entry, newFilename, innerSignal), options?.signal);
      },
      deleteBackgrounds(entries, options = {}) {
        return run(innerSignal => deleteBackgroundsImpl(entries, innerSignal), options?.signal);
      },
      listCharacterChats(avatar, options = {}) {
        return run(innerSignal => listCharacterChatsImpl(avatar, innerSignal), options?.signal);
      },
      listCharacterChatFiles(options = {}) {
        return run(listCharacterChatFilesImpl, options?.signal);
      },
      readCharacterChat(entry, options = {}) {
        return run(innerSignal => readCharacterChatImpl(entry, innerSignal), options?.signal);
      },
      renameCharacterChat(entry, newName, options = {}) {
        return run(innerSignal => renameCharacterChatImpl(entry, newName, innerSignal), options?.signal);
      },
      deleteCharacterChats(entries, options = {}) {
        return run(innerSignal => deleteCharacterChatsImpl(entries, innerSignal), options?.signal);
      },
      deleteQuickResources(category, entries, options = {}) {
        return run(innerSignal => deleteQuickResourcesImpl(category, entries, innerSignal), options?.signal);
      },
      destroy() {
        if (viewDestroyed) return false;
        viewDestroyed = true;
        signal.removeEventListener('abort', onAbort);
        return true;
      },
    });
  }

  return Object.freeze({
    createModuleView,
    destroy() {
      if (destroyed) return false;
      destroyed = true;
      return true;
    },
  });
}
