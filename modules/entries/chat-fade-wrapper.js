// Remote module lifecycle wrapper for the authoritative Chat Fade Engine factory.
export default function createChatFadeModule(context) {
  const signal = context?.signal;
  const HOST_WIN = context?.host?.window;
  const HOST_DOC = context?.host?.document;
  if (!signal || signal.aborted) throw new Error('Chat Fade requires an active module AbortSignal.');
  if (!HOST_WIN || !HOST_DOC) throw new Error('Chat Fade requires host window and document permissions.');

  const instances = new Map();
  let destroyed = false;

  function create(host = {}) {
    if (destroyed || signal.aborted) throw new Error('Chat Fade module is not active.');
    const win = host.window || HOST_WIN;
    const doc = host.document || HOST_DOC;
    if (!win || !doc) throw new Error('Chat Fade requires a valid host window and document.');
    if (host.signal?.aborted) throw new Error('Chat Fade host is already closing.');

    const engine = createTLEChatFadeEngine(win, doc, {
      getPanel: host.getPanel,
      enabled: host.enabled,
      bottomPaddingEnabled: host.bottomPaddingEnabled,
    });
    let stopped = false;
    const cleanup = () => {
      if (stopped) return false;
      stopped = true;
      host.signal?.removeEventListener('abort', cleanup);
      signal.removeEventListener('abort', cleanup);
      instances.delete(engine);
      return engine.destroy();
    };
    const instance = Object.freeze({
      version: engine.version,
      start: engine.start,
      destroy: cleanup,
      setEnabled: engine.setEnabled,
      setBottomPaddingEnabled: engine.setBottomPaddingEnabled,
      refresh: engine.refresh,
      syncWallpaper: engine.syncWallpaper,
      containsWallpaperNode: engine.containsWallpaperNode,
      getStatus: engine.getStatus,
    });
    instances.set(engine, cleanup);
    host.signal?.addEventListener('abort', cleanup, { once: true });
    signal.addEventListener('abort', cleanup, { once: true });
    return instance;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const cleanup of [...instances.values()]) cleanup();
    instances.clear();
  }

  signal.addEventListener('abort', destroy, { once: true });
  return {
    api: Object.freeze({
      version: '1.0.0',
      create,
      getStatus: () => Object.freeze({ version: '1.0.0', activeInstances: instances.size }),
    }),
    destroy,
  };
}
