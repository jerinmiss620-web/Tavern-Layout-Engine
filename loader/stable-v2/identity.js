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

export function inspectCoreHealth(api, expectedVersion, hostWindow, hostDocument) {
  const checks = {
    instance: Boolean(api),
    version: api?.version === expectedVersion,
    ready: api?.ready !== false,
    destroy: typeof api?.destroy === 'function',
    state: Boolean(api?.state),
    alive: api?.state?.destroyed === false,
    stateReady: api?.state?.ready !== false,
    hostWindow: Boolean(api?.hostWindow && (api.hostWindow === hostWindow || sameHostDocument(api.hostWindow.document, hostDocument))),
    hostDocument: sameHostDocument(api?.hostDocument, hostDocument),
  };
  const failed = Object.keys(checks).filter(key => !checks[key]);
  return Object.freeze({
    healthy: failed.length === 0,
    checks: Object.freeze(checks),
    failed: Object.freeze(failed),
  });
}


/**
 * Resolve the canonical host Window through the host Document's defaultView.
 * Embedded WebKit hosts can expose distinct Window/Document wrappers from
 * iframe.parent and the script execution realm.
 */
export function resolveHostContext(scriptWindow) {
  let parentWindow = null;
  let parentDocument = null;
  try { parentWindow = scriptWindow?.parent || null; } catch {}
  try { parentDocument = parentWindow?.document || null; } catch {}
  if (!parentWindow || !parentDocument?.documentElement || !parentDocument?.body) {
    throw new Error('无法访问酒馆宿主页面');
  }

  let defaultView = null;
  try { defaultView = parentDocument.defaultView || null; } catch {}
  if (defaultView) {
    let defaultDocument = null;
    try { defaultDocument = defaultView.document || null; } catch {}
    if (sameHostDocument(defaultDocument, parentDocument)) {
      return Object.freeze({
        hostWindow: defaultView,
        hostDocument: defaultDocument,
        source: 'document.defaultView',
      });
    }
  }

  return Object.freeze({
    hostWindow: parentWindow,
    hostDocument: parentDocument,
    source: 'parent-fallback',
  });
}
