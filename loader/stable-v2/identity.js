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

export function sameInstance(left, right) {
  if (left === right) return Boolean(left);
  if (!left || !right) return false;

  const leftId = typeof left.instanceId === 'string' ? left.instanceId : '';
  const rightId = typeof right.instanceId === 'string' ? right.instanceId : '';
  if (leftId || rightId) return Boolean(leftId && rightId && leftId === rightId);

  // Legacy Core 0.3.369 has no instanceId. It is the only supported no-ID
  // instance during migration, so compare its version, lifecycle and host DOM.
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
