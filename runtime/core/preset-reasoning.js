const PRESET = 'settings_preset_openai';
const REASONING = 'reasoning_select';

export function resourceIdentity(item, selectId) {
  if (item?.selectId !== selectId) return null;
  const raw = selectId === PRESET
    ? (item.identity ?? item.label ?? item.value)
    : item.value;
  if (raw == null || !String(raw).trim()) return null;
  return JSON.stringify([selectId, String(raw).trim()]);
}

function readIdentity(key, expected) {
  try {
    const pair = JSON.parse(key);
    if (!Array.isArray(pair) || pair.length !== 2 || pair[0] !== expected ||
        typeof pair[1] !== 'string' || !pair[1].trim()) return null;
    return JSON.stringify([expected, pair[1].trim()]);
  } catch { return null; }
}

export function normalizeBindings(raw) {
  const bindings = Object.create(null);
  if (raw?.schemaVersion === 1 && raw.bindings && typeof raw.bindings === 'object' && !Array.isArray(raw.bindings)) {
    for (const [key, value] of Object.entries(raw.bindings)) {
      const preset = readIdentity(key, PRESET);
      const reasoning = typeof value === 'string' ? readIdentity(value, REASONING) : null;
      if (preset && reasoning) bindings[preset] = reasoning;
    }
  }
  return { schemaVersion: 1, bindings };
}

function available(items, key, selectId) {
  if (!key || !Array.isArray(items)) return null;
  const matches = items.filter(item => resourceIdentity(item, selectId) === key);
  return matches.length === 1 && matches[0].disabled !== true ? matches[0] : null;
}

export function setBinding(raw, preset, reasoning, presets, formats) {
  const next = normalizeBindings(raw);
  const key = resourceIdentity(preset, PRESET);
  if (!available(presets, key, PRESET)) throw new Error('当前预设不存在、重名或不可用。');
  if (reasoning === null) { delete next.bindings[key]; return next; }
  const formatKey = resourceIdentity(reasoning, REASONING);
  if (!available(formats, formatKey, REASONING)) throw new Error('推理格式不存在或不可用。');
  next.bindings[key] = formatKey;
  return next;
}

export function renamePresetBinding(raw, before, after, presets) {
  const next = normalizeBindings(raw);
  const from = resourceIdentity(before, PRESET);
  const to = resourceIdentity(after, PRESET);
  if (!from || !to || from === to || !Object.hasOwn(next.bindings, from)) return next;
  if (presets.some(item => resourceIdentity(item, PRESET) === from) ||
      !available(presets, to, PRESET) || Object.hasOwn(next.bindings, to)) {
    throw new Error('预设身份变更存在冲突，未迁移绑定。');
  }
  next.bindings[to] = next.bindings[from];
  delete next.bindings[from];
  return next;
}

export function roleReasoningMode(fields) {
  return fields?.reasoning == null
    ? { mode: 'followPreset', fixed: null }
    : { mode: 'fixed', fixed: fields.reasoning };
}

export function resolveReasoning({ raw, preset, presets, formats, roleFields = null, comparePreset = true }) {
  const role = roleReasoningMode(roleFields);
  const key = resourceIdentity(preset, PRESET);
  const validPreset = Boolean(available(presets, key, PRESET));
  const bound = validPreset && comparePreset ? normalizeBindings(raw).bindings[key] : null;
  const presetTarget = available(formats, bound, REASONING);
  if (role.mode === 'fixed') {
    const roleKey = resourceIdentity(role.fixed, REASONING);
    const target = available(formats, roleKey, REASONING);
    if (!target) return { status: 'unavailable', source: 'role' };
    if (bound && !presetTarget) return { status: 'apply', source: 'role', target, warning: 'preset-unavailable' };
    if (presetTarget && roleKey !== bound) return { status: 'conflict', roleTarget: target, presetTarget };
    return { status: 'apply', source: 'role', target };
  }
  if (!comparePreset) return { status: 'unbound', source: 'preset' };
  if (!validPreset) return { status: 'unavailable', source: 'preset' };
  if (!bound) return { status: 'unbound', source: 'preset' };
  return presetTarget
    ? { status: 'apply', source: 'preset', target: presetTarget }
    : { status: 'unavailable', source: 'preset' };
}

function decisionKey(decision) {
  return decision.status === 'conflict'
    ? JSON.stringify(['conflict', resourceIdentity(decision.roleTarget, REASONING), resourceIdentity(decision.presetTarget, REASONING)])
    : JSON.stringify([decision.status, decision.source, resourceIdentity(decision.target, REASONING)]);
}

export function createTransitionCoordinator({ getState, apply, onError = () => {} }) {
  if (typeof getState !== 'function' || typeof apply !== 'function') throw new TypeError('Missing host operations');
  let epoch = 0, role = null, stopped = false, controller = null;
  let activeRoleToken = null;
  let tail = Promise.resolve();
  let suppressedPresetEvent = null;

  function invalidate() {
    epoch++;
    controller?.abort();
    controller = null;
    activeRoleToken = null;
    const previous = role;
    role = null;
    previous?.roleController?.abort();
    previous?.resolvePresetEvent?.({ status: 'superseded' });
    suppressedPresetEvent = null;
    return epoch;
  }

  function enqueue(expected, fields, stamp, comparePreset = true, handlers = {}) {
    if (!expected || stopped) return Promise.resolve({ status: 'ignored' });
    const task = tail.then(async () => {
      if (stopped || stamp !== epoch) return { status: 'superseded' };
      const abort = new AbortController();
      controller = abort;
      try {
        const state = await getState(abort.signal, fields);
        if (stopped || stamp !== epoch || abort.signal.aborted ||
            resourceIdentity(state.preset, PRESET) !== expected) return { status: 'superseded' };
        const resolve = value => resolveReasoning({ ...value, roleFields: fields, comparePreset });
        const decision = resolve(state);
        if (!['apply', 'conflict'].includes(decision.status)) return decision;

        const currentKey = resourceIdentity(state.currentReasoning, REASONING);
        let choice = null;
        if (decision.status === 'conflict') {
          if (typeof handlers.chooseConflict !== 'function' || typeof handlers.saveRoleReasoning !== 'function') {
            return { status: 'conflict' };
          }
          choice = await handlers.chooseConflict({
            ...decision, preset: state.preset, roleFields: fields,
            signal: abort.signal, token: stamp,
          });
          if (stopped || stamp !== epoch || abort.signal.aborted) return { status: 'superseded' };
          if (!['role', 'preset'].includes(choice)) return { status: 'cancelled' };
        }

        const fresh = await getState(abort.signal, fields);
        if (stopped || stamp !== epoch || abort.signal.aborted ||
            resourceIdentity(fresh.preset, PRESET) !== expected) return { status: 'superseded' };
        if (resourceIdentity(fresh.currentReasoning, REASONING) !== currentKey) {
          return { status: 'superseded', reason: 'reasoning-manually-changed' };
        }
        const currentDecision = resolve(fresh);
        if (decisionKey(currentDecision) !== decisionKey(decision)) return { status: 'superseded' };

        const target = choice === 'role' ? currentDecision.roleTarget
          : choice === 'preset' ? currentDecision.presetTarget : currentDecision.target;
        const source = choice || currentDecision.source;
        const changed = currentKey !== resourceIdentity(target, REASONING);
        if (changed) await apply(target, { signal: abort.signal, expectedPreset: expected, source });
        if (stopped || stamp !== epoch || abort.signal.aborted) return { status: 'superseded' };

        if (choice === 'preset') {
          const saved = await handlers.saveRoleReasoning(target, {
            signal: abort.signal, token: stamp, expectedPreset: expected,
            expectedRoleReasoning: currentDecision.roleTarget, roleFields: fields,
          });
          if (saved === false) throw new Error('已切换推理格式，但未能保存角色方案；请检查配套方案存储。');
          if (stopped || stamp !== epoch || abort.signal.aborted) return { status: 'superseded' };
        }
        return {
          status: changed ? 'applied' : 'unchanged', source,
          presetKey: expected, reasoningKey: resourceIdentity(target, REASONING),
          roleSaved: choice === 'preset',
        };
      } catch (error) {
        if (stopped || stamp !== epoch || abort.signal.aborted) return { status: 'superseded' };
        onError(error);
        return { status: 'failed', error };
      } finally {
        if (controller === abort) controller = null;
        if (activeRoleToken === stamp) activeRoleToken = null;
      }
    });
    tail = task.catch(() => {});
    return task;
  }

  async function waitForPresetChange(token, timeoutValue = 5000) {
    if (stopped || !role || token !== role.token || token !== epoch) return { status: 'superseded' };
    const current = role;
    if (!current.expectPresetEvent) return { status: 'unchanged', preset: current.presetItem };
    if (current.presetLoaded) return { status: 'loaded', preset: current.presetItem };
    let timer = null;
    const timeoutMs = Math.max(250, Math.min(15000, Number(timeoutValue) || 5000));
    const result = await Promise.race([
      current.presetEventPromise,
      new Promise(resolve => { timer = setTimeout(() => resolve({ status: 'timeout' }), timeoutMs); }),
    ]);
    if (timer !== null) clearTimeout(timer);
    if (result?.status !== 'loaded') {
      if (role === current) invalidate();
      return result?.status === 'superseded' ? { status: 'superseded' } : { status: 'preset-timeout' };
    }
    return { status: 'loaded', preset: result.preset };
  }

  return Object.freeze({
    beginRoleTransition(fields, handlers = {}) {
      if (stopped) return null;
      const token = invalidate();
      role = {
        token, fields, handlers, preset: null, presetItem: null,
        expectedPreset: null, expectPresetEvent: false, presetLoaded: false,
        presetEventPromise: null, resolvePresetEvent: null,
        roleController: new AbortController(),
      };
      return token;
    },
    getRoleSignal(token) {
      return role?.token === token && token === epoch ? role.roleController.signal : null;
    },
    expectPresetChange(token, preset) {
      if (stopped || !role || role.token !== token || token !== epoch) return false;
      const key = resourceIdentity(preset, PRESET);
      if (!key) return false;
      role.expectedPreset = key;
      role.presetItem = preset;
      role.expectPresetEvent = true;
      role.presetLoaded = false;
      role.presetEventPromise = new Promise(resolve => { role.resolvePresetEvent = resolve; });
      return true;
    },
    async presetLoaded(preset) {
      if (stopped) return { status: 'ignored' };
      const key = resourceIdentity(preset, PRESET);
      if (!key) return { status: 'ignored' };
      if (role) {
        if (role.expectPresetEvent && role.expectedPreset === key) {
          role.preset = key;
          role.presetItem = preset;
          role.presetLoaded = true;
          role.resolvePresetEvent?.({ status: 'loaded', preset });
          return { status: 'deferred' };
        }
        return enqueue(key, null, invalidate(), true);
      }
      if (suppressedPresetEvent?.presetKey === key) {
        if (suppressedPresetEvent.pending) return { status: 'duplicate-suppressed' };
        try {
          const state = await getState(undefined, null);
          if (resourceIdentity(state.currentReasoning, REASONING) === suppressedPresetEvent.reasoningKey) {
            return { status: 'duplicate-suppressed' };
          }
        } catch (error) {
          onError(error);
        }
      }
      return enqueue(key, null, invalidate(), true);
    },
    waitForPresetChange,
    async finishRoleTransition(token, preset, options = {}) {
      if (stopped || !role || token !== role.token || token !== epoch) return { status: 'superseded' };
      const current = role;
      const wait = await waitForPresetChange(token, options.timeoutMs);
      if (wait.status === 'superseded' || wait.status === 'preset-timeout') return wait;
      if (stopped || !role || role !== current || token !== epoch) return { status: 'superseded' };
      role = null;
      const activePreset = preset || wait.preset || current.presetItem;
      const key = resourceIdentity(activePreset, PRESET);
      if (!key) return { status: 'ignored' };
      activeRoleToken = token;
      // A duplicate native PRESET_CHANGED event after the role transaction must
      // not re-run the preset binding and overwrite a role choice.
      suppressedPresetEvent = { presetKey: key, reasoningKey: null, pending: true };
      const result = await enqueue(key, current.fields, token, options.comparePreset !== false, current.handlers);
      if (result.status === 'applied' || result.status === 'unchanged') {
        suppressedPresetEvent = { presetKey: key, reasoningKey: result.reasoningKey, pending: false };
      } else if (suppressedPresetEvent?.presetKey === key) {
        suppressedPresetEvent = null;
      }
      return result;
    },
    cancelRoleTransition(token) {
      if (stopped || token !== epoch || (role?.token !== token && activeRoleToken !== token)) return false;
      invalidate();
      return true;
    },
    manualOverride() { invalidate(); },
    isRoleTransitionCurrent(token) { return !stopped && token === epoch; },
    hasRoleTransition() { return Boolean(role || activeRoleToken !== null); },
    isAwaitingPresetChange() { return Boolean(role?.expectPresetEvent && !role.presetLoaded); },
    destroy() { stopped = true; invalidate(); },
  });
}
