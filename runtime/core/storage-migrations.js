const ID_PATTERN = /^[a-z][a-z0-9.-]{0,95}$/;
const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const MARKER_PREFIX = 'tle.storageMigration.v1.';

function compareVersions(left, right) {
  const a = String(left).split(/[.+-]/, 1)[0].split('.').map(Number);
  const b = String(right).split(/[.+-]/, 1)[0].split('.').map(Number);
  for (let index = 0; index < 3; index++) {
    const av = Number.isFinite(a[index]) ? a[index] : 0;
    const bv = Number.isFinite(b[index]) ? b[index] : 0;
    if (av !== bv) return av > bv ? 1 : -1;
  }
  return 0;
}
function assertSignal(signal) {
  if (signal?.aborted) {
    const error = new Error('Storage migration 已取消。');
    error.name = 'AbortError';
    throw error;
  }
}
function safeInspection(value) {
  const input = value && typeof value === 'object' ? value : {};
  return Object.freeze({
    sourcePresent: input.sourcePresent === true,
    targetPresent: input.targetPresent === true,
    sourceSchemaVersion: Number.isInteger(input.sourceSchemaVersion) ? input.sourceSchemaVersion : null,
    targetSchemaVersion: Number.isInteger(input.targetSchemaVersion) ? input.targetSchemaVersion : null,
    status: typeof input.status === 'string' ? input.status.slice(0, 48) : null,
    reason: typeof input.reason === 'string' ? input.reason.slice(0, 240) : null,
  });
}

export function createStorageMigrationRegistry(options = {}) {
  const storage = options.storage || null;
  const AbortControllerCtor = options.AbortController || globalThis.AbortController;
  const now = typeof options.now === 'function' ? options.now : () => new Date().toISOString();
  const definitions = new Map();
  const running = new Map();
  const controllers = new Map();
  let destroyed = false;

  function assertAlive() {
    if (destroyed) throw new Error('[TLE Storage Migrations] Registry 已销毁。');
  }
  function markerKey(id) {
    return MARKER_PREFIX + id;
  }
  function readMarker(id) {
    if (!storage || typeof storage.getItem !== 'function') return null;
    let raw;
    try { raw = storage.getItem(markerKey(id)); }
    catch { throw new Error('无法读取迁移标记：' + id); }
    if (raw == null) return null;
    let marker;
    try { marker = JSON.parse(raw); }
    catch { throw new Error('迁移标记格式损坏，拒绝覆盖：' + id); }
    if (!marker || marker.schemaVersion !== 1 || marker.id !== id ||
        !VERSION_PATTERN.test(String(marker.migrationVersion || '')) ||
        marker.verified !== true || typeof marker.completedAt !== 'string') {
      throw new Error('迁移标记校验失败，拒绝覆盖：' + id);
    }
    return marker;
  }
  function createRunController(ownerSignal) {
    if (typeof AbortControllerCtor !== 'function') throw new Error('AbortController 不可用，无法安全运行迁移。');
    const controller = new AbortControllerCtor();
    const abort = () => { try { controller.abort(); } catch {} };
    const cleanup = () => ownerSignal?.removeEventListener?.('abort', abort);
    if (ownerSignal?.aborted) abort();
    else ownerSignal?.addEventListener?.('abort', abort, { once: true });
    return { controller, cleanup };
  }
  function normalizeDefinition(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('迁移定义必须是对象。');
    const id = String(input.id || '').trim();
    const version = String(input.version || '').trim();
    const description = String(input.description || '').trim();
    if (!ID_PATTERN.test(id)) throw new Error('迁移 ID 无效：' + id);
    if (!VERSION_PATTERN.test(version)) throw new Error('迁移版本号无效：' + version);
    if (description.length > 200) throw new Error('迁移说明不能超过 200 个字符。');
    if (typeof input.inspect !== 'function' || typeof input.migrate !== 'function' ||
        typeof input.verify !== 'function') {
      throw new Error('迁移定义必须提供 inspect、migrate 和 verify。');
    }
    return Object.freeze({
      id, version, description,
      inspect: input.inspect,
      migrate: input.migrate,
      verify: input.verify,
      signal: input.signal || null,
    });
  }
  function register(input) {
    assertAlive();
    const definition = normalizeDefinition(input);
    if (definitions.has(definition.id)) throw new Error('迁移已注册：' + definition.id);
    definitions.set(definition.id, definition);
    let active = true;
    return () => {
      if (!active) return false;
      active = false;
      const controller = controllers.get(definition.id);
      try { controller?.abort(); } catch {}
      if (definitions.get(definition.id) === definition) definitions.delete(definition.id);
      return true;
    };
  }
  function list() {
    assertAlive();
    return Object.freeze([...definitions.values()]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(item => Object.freeze({
        id: item.id, version: item.version, description: item.description,
      })));
  }
  async function inspectOne(definition) {
    assertAlive();
    const linked = createRunController(definition.signal);
    try {
      const marker = readMarker(definition.id);
      const raw = await definition.inspect({ signal: linked.controller.signal, phase: 'plan' });
      assertSignal(linked.controller.signal);
      const inspection = safeInspection(raw);
      const markerCompleted = marker && compareVersions(marker.migrationVersion, definition.version) >= 0;
      if (markerCompleted) {
        const inconsistent = inspection.status === 'conflict' ||
          !inspection.sourcePresent || !inspection.targetPresent;
        return Object.freeze({
          id: definition.id, version: definition.version,
          status: inconsistent ? 'conflict' : 'completed',
          sourcePresent: inspection.sourcePresent,
          targetPresent: inspection.targetPresent,
          sourceSchemaVersion: inspection.sourceSchemaVersion,
          targetSchemaVersion: inspection.targetSchemaVersion,
          reason: inconsistent
            ? (inspection.reason || '迁移标记显示已完成，但原始数据或目标数据已不可见。')
            : null,
          markerVersion: marker.migrationVersion,
          completedAt: marker.completedAt,
        });
      }
      const status = inspection.status === 'conflict' ? 'conflict'
        : !inspection.sourcePresent ? 'not-needed'
        : 'ready';
      return Object.freeze({
        id: definition.id, version: definition.version, status,
        sourcePresent: inspection.sourcePresent,
        targetPresent: inspection.targetPresent,
        sourceSchemaVersion: inspection.sourceSchemaVersion,
        targetSchemaVersion: inspection.targetSchemaVersion,
        reason: inspection.reason,
        markerVersion: marker?.migrationVersion || null,
      });
    } catch (error) {
      return Object.freeze({
        id: definition.id, version: definition.version, status: 'inspect-error',
        reason: String(error?.message || error).slice(0, 240),
      });
    } finally {
      linked.cleanup();
    }
  }
  async function plan() {
    assertAlive();
    const result = [];
    for (const definition of definitions.values()) {
      result.push(await inspectOne(definition));
    }
    return Object.freeze(result.sort((a, b) => a.id.localeCompare(b.id)));
  }
  async function run(id, options = {}) {
    assertAlive();
    const key = String(id || '');
    const definition = definitions.get(key);
    if (!definition) throw new Error('迁移未注册：' + key);
    if (options.confirm !== true) throw new Error('执行迁移必须由用户明确确认。');
    if (running.has(key)) throw new Error('迁移正在执行：' + key);
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      throw new Error('迁移标记存储不可用；不会开始写入。');
    }
    const marker = readMarker(key);

    const linked = createRunController(definition.signal);
    const controller = linked.controller;
    controllers.set(key, controller);
    const task = (async () => {
      const signal = controller.signal;
      try {
        assertSignal(signal);
        const rawInspection = await definition.inspect({ signal });
        assertSignal(signal);
        const inspection = safeInspection(rawInspection);
        if (marker && compareVersions(marker.migrationVersion, definition.version) >= 0) {
          if (inspection.status === 'conflict' || !inspection.sourcePresent || !inspection.targetPresent) {
            throw new Error(inspection.reason || '迁移完成标记与实际数据状态不一致；拒绝跳过检查。');
          }
          return Object.freeze({
            id: key, version: definition.version, status: 'already-completed', verified: true,
          });
        }
        if (inspection.status === 'conflict') {
          throw new Error(inspection.reason || '源数据与目标数据存在冲突，迁移已停止。');
        }
        if (!inspection.sourcePresent) {
          return Object.freeze({ id: key, version: definition.version, status: 'not-needed', verified: false });
        }

        // Migrations must be idempotent, preserve the source and verify a destination read-back.
        // The post-inspection catches adapters that accidentally remove either side.
        const migrationResult = await definition.migrate({ signal, inspection });
        assertSignal(signal);
        const postInspection = safeInspection(await definition.inspect({
          signal, phase: 'post-migration', previousInspection: inspection, result: migrationResult,
        }));
        assertSignal(signal);
        if (!postInspection.sourcePresent) {
          throw new Error('迁移后原始数据不可见；拒绝写入完成标记。');
        }
        if (!postInspection.targetPresent) {
          throw new Error('迁移后目标数据不可见；拒绝写入完成标记。');
        }
        if (postInspection.status === 'conflict') {
          throw new Error(postInspection.reason || '迁移后源数据与目标数据冲突。');
        }
        const verification = await definition.verify({
          signal, inspection, postInspection, result: migrationResult,
        });
        assertSignal(signal);
        if (verification?.verified !== true || verification?.sourceRetained !== true ||
            verification?.targetReadBack !== true) {
          throw new Error('迁移必须明确通过目标读回校验并确认原始数据保留；未写入完成标记（目标读回校验未通过或源数据未保留）。');
        }

        const completedAt = String(now());
        if (!completedAt) throw new Error('迁移完成时间无效，未写入迁移标记。');
        const nextMarker = {
          schemaVersion: 1, id: key, migrationVersion: definition.version,
          completedAt, verified: true,
        };
        const serialized = JSON.stringify(nextMarker);
        storage.setItem(markerKey(key), serialized);
        const readback = readMarker(key);
        if (!readback || readback.migrationVersion !== definition.version ||
            readback.completedAt !== completedAt || readback.verified !== true) {
          throw new Error('迁移标记读回校验失败；原始数据保持不变。');
        }
        return Object.freeze({
          id: key, version: definition.version, status: 'completed',
          verified: true, completedAt,
        });
      } finally {
        linked.cleanup();
        if (controllers.get(key) === controller) controllers.delete(key);
      }
    })();
    running.set(key, task);
    try { return await task; }
    finally { if (running.get(key) === task) running.delete(key); }
  }
  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    for (const controller of controllers.values()) {
      try { controller.abort(); } catch {}
    }
    controllers.clear();
    definitions.clear();
    return true;
  }

  return Object.freeze({ register, list, plan, run, destroy });
}
