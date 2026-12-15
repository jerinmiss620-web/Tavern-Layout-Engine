const DEFAULT_IDLE_TIMEOUT_MS = 2000;
const DEFAULT_FALLBACK_DELAY_MS = 250;

function safeMessage(error) {
  return String(error?.message || error || '未知错误').slice(0, 240);
}

// Optional bundle modules must not extend the Core Ready critical path.
// They still use the normal Core.start lifecycle, cancellation and diagnostics.
export function scheduleOptionalPackageStarts(hostWindow, core, definitions, options = {}) {
  const pending = Array.isArray(definitions)
    ? definitions.filter(item => item && typeof item.id === 'string' && item.id)
    : [];
  const signal = options.signal || null;
  if (!pending.length || signal?.aborted) return () => false;

  const warn = typeof options.onWarning === 'function' ? options.onWarning : () => {};
  const idleTimeoutMs = Number.isFinite(Number(options.idleTimeoutMs))
    ? Math.max(0, Number(options.idleTimeoutMs)) : DEFAULT_IDLE_TIMEOUT_MS;
  const fallbackDelayMs = Number.isFinite(Number(options.fallbackDelayMs))
    ? Math.max(0, Number(options.fallbackDelayMs)) : DEFAULT_FALLBACK_DELAY_MS;

  let cancelled = false;
  let finished = false;
  let running = false;
  let scheduledKind = null;
  let handle = null;

  function removeAbortListener() {
    try { signal?.removeEventListener?.('abort', cancel); } catch {}
  }

  function cancel() {
    if (cancelled || finished) return false;
    cancelled = true;
    if (scheduledKind === 'idle') {
      try { hostWindow.cancelIdleCallback?.(handle); } catch {}
    } else if (scheduledKind === 'timeout') {
      try {
        if (typeof hostWindow.clearTimeout === 'function') hostWindow.clearTimeout(handle);
        else globalThis.clearTimeout(handle);
      } catch {}
    }
    scheduledKind = null;
    handle = null;
    removeAbortListener();
    return true;
  }

  async function run() {
    if (cancelled || signal?.aborted || running) return;
    scheduledKind = null;
    handle = null;
    running = true;
    for (const definition of pending) {
      if (cancelled || signal?.aborted) break;
      let status;
      try { status = core.getStatus(definition.id); }
      catch { break; }
      // Respect a user disabling the package while it was waiting for idle time.
      if (!status?.enabled || status.status === 'active') continue;
      try {
        const started = await core.start(definition.id);
        if (started === false && !cancelled && !signal?.aborted) {
          const after = core.getStatus(definition.id);
          if (after?.status !== 'active') throw new Error('未进入 active 状态');
        }
      } catch (error) {
        if (cancelled || signal?.aborted) break;
        try { warn('[TLE Core v3] 可选功能包延迟启动失败：' + definition.id + ' · ' + safeMessage(error)); } catch {}
      }
    }
    finished = true;
    removeAbortListener();
  }

  try { signal?.addEventListener?.('abort', cancel, { once: true }); } catch {}
  if (typeof hostWindow?.requestIdleCallback === 'function') {
    try {
      scheduledKind = 'idle';
      handle = hostWindow.requestIdleCallback(() => { void run(); }, { timeout: idleTimeoutMs });
      return cancel;
    } catch {
      scheduledKind = null;
      handle = null;
    }
  }

  const setTimer = typeof hostWindow?.setTimeout === 'function'
    ? hostWindow.setTimeout.bind(hostWindow) : globalThis.setTimeout;
  scheduledKind = 'timeout';
  handle = setTimer(() => { void run(); }, fallbackDelayMs);
  return cancel;
}
