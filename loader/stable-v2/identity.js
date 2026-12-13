function sameNode(left, right) {
  if (!left || !right) return false;
  if (left === right) return true;
  try {
    if (typeof left.isSameNode === 'function' && left.isSameNode(right) === true) return true;
  } catch {}
  try {
    if (typeof right.isSameNode === 'function' && right.isSameNode(left) === true) return true;
  } catch {}
  try {
    if (typeof left.compareDocumentPosition === 'function' && left.compareDocumentPosition(right) === 0) return true;
  } catch {}
  return false;
}

export function sameHostDocument(left, right) {
  if (!left || !right) return false;
  if (left === right || sameNode(left, right)) return true;
  return sameNode(left.documentElement, right.documentElement);
}

const STATE_INSTANCE_ID = '__tleStableLoaderInstanceId__';

function readOrAssignStateId(api) {
  const state = api?.state;
  if (!state || typeof state !== 'object') return '';
  try {
    const existing = state[STATE_INSTANCE_ID];
    if (typeof existing === 'string' && existing) return existing;
  } catch {}

  const id = 'tle-' + Date.now().toString(36) + '-' +
    Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
  try {
    Object.defineProperty(state, STATE_INSTANCE_ID, {
      value: id,
      configurable: false,
      enumerable: false,
      writable: false,
    });
  } catch {
    try { state[STATE_INSTANCE_ID] = id; } catch {}
  }
  try {
    const assigned = state[STATE_INSTANCE_ID];
    return typeof assigned === 'string' && assigned ? assigned : '';
  } catch {
    return '';
  }
}

export function sameInstance(left, right) {
  if (left === right) return Boolean(left);
  if (!left || !right) return false;

  const leftId = typeof left.instanceId === 'string' ? left.instanceId : '';
  const rightId = typeof right.instanceId === 'string' ? right.instanceId : '';
  if (leftId && rightId) return leftId === rightId;

  // Core state is mutable even when the public API object is frozen. A
  // non-enumerable Loader-owned token distinguishes generations without
  // changing the signed Core artifact or relying on cross-world wrapper ===.
  const leftStateId = readOrAssignStateId(left);
  const rightStateId = readOrAssignStateId(right);
  if (leftStateId || rightStateId) {
    return Boolean(leftStateId && rightStateId && leftStateId === rightStateId);
  }

  // Fail-safe compatibility for frozen legacy state objects.
  if (left.version !== right.version) return false;
  if (left.state?.destroyed !== right.state?.destroyed) return false;
  if (left.state?.ready !== right.state?.ready) return false;
  const leftDocument = left.hostDocument || left.hostWindow?.document;
  const rightDocument = right.hostDocument || right.hostWindow?.document;
  return sameHostDocument(leftDocument, rightDocument);
}

export function inspectCoreHealth(api, expectedVersion, hostWindow, hostDocument) {
  const checks = {
    instance: Boolean(api),
    version: api?.version === expectedVersion,
    ready: api?.ready !== false,
    destroy: typeof api?.destroy === 'function',
    state: Boolean(api?.state),
    alive: api?.state?.destroyed === false,
    stateReady: api?.state?.ready !== false,
    hostWindow: Boolean(api?.hostWindow && sameHostDocument(api.hostWindow.document, hostDocument)),
    hostDocument: sameHostDocument(api?.hostDocument, hostDocument),
  };
  const failed = Object.keys(checks).filter(key => !checks[key]);
  return Object.freeze({
    healthy: failed.length === 0,
    checks: Object.freeze(checks),
    failed: Object.freeze(failed),
  });
}
