// Issue #131: independently owned preset -> reasoning bindings.
// This file has no host side effects and is intentionally not activated by a package yet.
const PRESET = 'settings_preset_openai';
const REASONING = 'reasoning_select';

export function resourceIdentity(item, selectId) {
  if (item?.selectId !== selectId || typeof item.value !== 'string' || !item.value.trim()) return null;
  return JSON.stringify([selectId, item.value]);
}

function readIdentity(key, expected) {
  try {
    const pair = JSON.parse(key);
    if (!Array.isArray(pair) || pair.length !== 2 || pair[0] !== expected ||
        typeof pair[1] !== 'string' || !pair[1].trim()) return null;
    return JSON.stringify(pair);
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
  // Duplicate or disabled identities are not safe to apply.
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
  // Called only after a confirmed native rename. Never guess from a display name.
  if (presets.some(item => resourceIdentity(item, PRESET) === from) ||
      !available(presets, to, PRESET) || Object.hasOwn(next.bindings, to)) {
    throw new Error('预设身份变更存在冲突，未迁移绑定。');
  }
  next.bindings[to] = next.bindings[from];
  delete next.bindings[from];
  return next;
}

export function roleReasoningMode(fields) {
  // A legacy saved reasoning field is already an explicit user choice.
  return fields?.reasoning == null
    ? { mode: 'followPreset', fixed: null }
    : { mode: 'fixed', fixed: fields.reasoning };
}

export function resolveReasoning({ raw, preset, presets, formats, roleFields = null }) {
  const role = roleReasoningMode(roleFields);
  const key = resourceIdentity(preset, PRESET);
  if (role.mode === 'fixed') {
    const target = available(formats, resourceIdentity(role.fixed, REASONING), REASONING);
    // A missing explicit override must not silently fall back to the preset default.
    return target ? { status: 'apply', source: 'role', target } : { status: 'unavailable', source: 'role' };
  }
  if (!available(presets, key, PRESET)) return { status: 'unavailable', source: 'preset' };
  const bound = normalizeBindings(raw).bindings[key];
  if (!bound) return { status: 'unbound', source: 'preset' };
  const target = available(formats, bound, REASONING);
  return target ? { status: 'apply', source: 'preset', target } : { status: 'unavailable', source: 'preset' };
}

// One coordinator arbitrates completed host transitions. Host integration must
// supply a verified post-load event and a cancellation-aware native writer.
export function createTransitionCoordinator({ getState, apply, onError = () => {} }) {
  if (typeof getState !== 'function' || typeof apply !== 'function') throw new TypeError('Missing host operations');
  let epoch = 0, role = null, stopped = false, controller = null;
  let tail = Promise.resolve();
  function invalidate() { epoch++; controller?.abort(); controller = null; return epoch; }
  function enqueue(expected, fields, stamp) {
    if (!expected || stopped) return Promise.resolve({ status: 'ignored' });
    const task = tail.then(async () => {
      if (stopped || stamp !== epoch) return { status: 'superseded' };
      const abort = new AbortController();
      controller = abort;
      try {
        const state = await getState(abort.signal);
        if (stopped || stamp !== epoch || abort.signal.aborted ||
            resourceIdentity(state.preset, PRESET) !== expected) return { status: 'superseded' };
        const decision = resolveReasoning({ ...state, roleFields: fields });
        if (decision.status !== 'apply') return decision;
        const fresh = await getState(abort.signal);
        if (stopped || stamp !== epoch || abort.signal.aborted ||
            resourceIdentity(fresh.preset, PRESET) !== expected) return { status: 'superseded' };
        const currentDecision = resolveReasoning({ ...fresh, roleFields: fields });
        if (currentDecision.status !== 'apply' ||
            resourceIdentity(currentDecision.target, REASONING) !== resourceIdentity(decision.target, REASONING)) {
          return { status: 'superseded' };
        }
        if (currentDecision.target.selected === true) return { status: 'unchanged', source: currentDecision.source };
        await apply(currentDecision.target, { signal: abort.signal, expectedPreset: expected, source: currentDecision.source });
        return stamp === epoch && !stopped && !abort.signal.aborted
          ? { status: 'applied', source: currentDecision.source } : { status: 'superseded' };
      } catch (error) {
        if (stopped || stamp !== epoch || abort.signal.aborted) return { status: 'superseded' };
        onError(error);
        return { status: 'failed', error };
      } finally { if (controller === abort) controller = null; }
    });
    tail = task.catch(() => {});
    return task;
  }
  return Object.freeze({
    beginRoleTransition(fields) {
      if (stopped) return null;
      const token = invalidate();
      role = { token, fields, preset: null };
      return token;
    },
    presetLoaded(preset, roleToken = null) {
      if (stopped) return Promise.resolve({ status: 'ignored' });
      const key = resourceIdentity(preset, PRESET);
      if (roleToken !== null) {
        if (!role || roleToken !== role.token || roleToken !== epoch) return Promise.resolve({ status: 'superseded' });
        role.preset = key;
        return Promise.resolve({ status: 'deferred' });
      }
      // Unknown-origin events during role apply cannot compete with that role.
      // The bridge must mark an explicit manual switch separately.
      if (role) return Promise.resolve({ status: 'deferred' });
      return enqueue(key, null, invalidate());
    },
    finishRoleTransition(token, preset) {
      if (stopped || !role || token !== role.token || token !== epoch) return Promise.resolve({ status: 'superseded' });
      const current = role;
      role = null;
      // No real preset-load event means no preset-level auto-application.
      const key = resourceIdentity(preset, PRESET);
      if (!key || (current.preset !== key && roleReasoningMode(current.fields).mode !== 'fixed')) {
        return Promise.resolve({ status: 'ignored' });
      }
      return enqueue(key, current.fields, token);
    },
    cancelRoleTransition(token) { if (role?.token === token) { role = null; invalidate(); } },
    manualOverride() { role = null; invalidate(); },
    destroy() { stopped = true; role = null; invalidate(); },
  });
}
