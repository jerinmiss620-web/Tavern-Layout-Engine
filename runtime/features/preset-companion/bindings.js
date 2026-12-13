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

export function resolveReasoning({ raw, preset, presets, formats, roleFields = null, comparePreset = true }) {
  const role = roleReasoningMode(roleFields);
  const key = resourceIdentity(preset, PRESET);
  const validPreset = Boolean(available(presets, key, PRESET));
  const bound = validPreset && comparePreset ? normalizeBindings(raw).bindings[key] : null;
  const presetTarget = available(formats, bound, REASONING);
  if (role.mode === 'fixed') {
    const roleKey = resourceIdentity(role.fixed, REASONING);
    const target = available(formats, roleKey, REASONING);
    // An unavailable saved resource is not consent to replace that choice.
    if (!target || (bound && !presetTarget)) return { status: 'unavailable', source: !target ? 'role' : 'preset' };
    if (presetTarget && roleKey !== bound) {
      return { status: 'conflict', roleTarget: target, presetTarget };
    }
    return { status: 'apply', source: 'role', target };
  }
  if (!validPreset) return { status: 'unavailable', source: 'preset' };
  if (!bound) return { status: 'unbound', source: 'preset' };
  return presetTarget ? { status: 'apply', source: 'preset', target: presetTarget } : { status: 'unavailable', source: 'preset' };
}

function decisionKey(decision) {
  return decision.status === 'conflict'
    ? JSON.stringify(['conflict', resourceIdentity(decision.roleTarget, REASONING), resourceIdentity(decision.presetTarget, REASONING)])
    : JSON.stringify([decision.status, decision.source, resourceIdentity(decision.target, REASONING)]);
}

// One coordinator arbitrates completed host transitions. Host integration must
// supply a verified post-load event and a cancellation-aware native writer.
export function createTransitionCoordinator({ getState, apply, chooseConflict, saveRoleReasoning, onError = () => {} }) {
  if (typeof getState !== 'function' || typeof apply !== 'function') throw new TypeError('Missing host operations');
  let epoch = 0, role = null, stopped = false, controller = null;
  let tail = Promise.resolve();
  function invalidate() { epoch++; controller?.abort(); controller = null; return epoch; }
  function enqueue(expected, fields, stamp, comparePreset = true) {
    if (!expected || stopped) return Promise.resolve({ status: 'ignored' });
    const task = tail.then(async () => {
      if (stopped || stamp !== epoch) return { status: 'superseded' };
      const abort = new AbortController();
      controller = abort;
      try {
        const state = await getState(abort.signal);
        if (stopped || stamp !== epoch || abort.signal.aborted ||
            resourceIdentity(state.preset, PRESET) !== expected) return { status: 'superseded' };
        const resolve = state => resolveReasoning({ ...state, roleFields: fields, comparePreset });
        const decision = resolve(state);
        if (!['apply', 'conflict'].includes(decision.status)) return decision;
        let choice = null;
        if (decision.status === 'conflict') {
          // No UI/role store bridge means no automatic overwrite.
          if (typeof chooseConflict !== 'function' || typeof saveRoleReasoning !== 'function') return decision;
          choice = await chooseConflict({ ...decision, preset: state.preset, roleFields: fields,
            signal: abort.signal, token: stamp });
          if (stopped || stamp !== epoch || abort.signal.aborted) return { status: 'superseded' };
          if (!['role', 'preset'].includes(choice)) return { status: 'cancelled' };
        }
        const fresh = await getState(abort.signal);
        if (stopped || stamp !== epoch || abort.signal.aborted ||
            resourceIdentity(fresh.preset, PRESET) !== expected) return { status: 'superseded' };
        const currentDecision = resolve(fresh);
        if (decisionKey(currentDecision) !== decisionKey(decision)) return { status: 'superseded' };
        const target = choice === 'role' ? currentDecision.roleTarget
          : choice === 'preset' ? currentDecision.presetTarget : currentDecision.target;
        const source = choice || currentDecision.source;
        const changed = target.selected !== true;
        if (changed) await apply(target, { signal: abort.signal, expectedPreset: expected, source });
        if (stopped || stamp !== epoch || abort.signal.aborted) return { status: 'superseded' };
        // Only an explicitly selected, different preset value updates the role
        // plan. Keeping its existing format needs no redundant settings write.
        if (choice === 'preset') {
          await saveRoleReasoning(target, { signal: abort.signal, token: stamp, expectedPreset: expected,
            expectedRoleReasoning: currentDecision.roleTarget, roleFields: fields });
          if (stopped || stamp !== epoch || abort.signal.aborted) return { status: 'superseded' };
        }
        return { status: changed ? 'applied' : 'unchanged', source };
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
      // A role plan can explicitly select an already-active preset without
      // generating another native change event. Unrelated role changes cannot.
      const key = resourceIdentity(preset, PRESET);
      const comparePreset = current.preset === key || resourceIdentity(current.fields?.preset, PRESET) === key;
      if (!key || (!comparePreset && roleReasoningMode(current.fields).mode !== 'fixed')) {
        return Promise.resolve({ status: 'ignored' });
      }
      return enqueue(key, current.fields, token, comparePreset);
    },
    cancelRoleTransition(token) { if (role?.token === token) { role = null; invalidate(); } },
    manualOverride() { role = null; invalidate(); },
    destroy() { stopped = true; role = null; invalidate(); },
  });
}
