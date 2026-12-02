// Remote module lifecycle wrapper for the authoritative Chat Scroll Bottom Engine factory.
export default function createChatScrollBottomModule(context) {
  const signal = context?.signal;
  const HOST_WIN = context?.host?.window;
  const HOST_DOC = context?.host?.document;
  if (!signal || signal.aborted) throw new Error('Chat Scroll Bottom requires an active module AbortSignal.');
  if (!HOST_WIN || !HOST_DOC) throw new Error('Chat Scroll Bottom requires host window and document permissions.');
  const instances = new Map();
  let destroyed = false;
  function create(host = {}) {
    if (destroyed || signal.aborted) throw new Error('Chat Scroll Bottom module is not active.');
    const win = host.window || HOST_WIN, doc = host.document || HOST_DOC;
    if (!win || !doc) throw new Error('Chat Scroll Bottom requires a valid host window and document.');
    if (host.signal?.aborted) throw new Error('Chat Scroll Bottom host is already closing.');
    const engine = createTLEChatScrollBottomEngine(win, doc, {
      enabled: host.enabled,
      isGenerating: host.isGenerating,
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
      version: engine.version, start: engine.start, destroy: cleanup,
      setEnabled: engine.setEnabled, refresh: engine.refresh, getStatus: engine.getStatus,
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
      version: '1.0.1', create,
      getStatus: () => Object.freeze({ version: '1.0.1', activeInstances: instances.size }),
    }),
    destroy,
  };
}
