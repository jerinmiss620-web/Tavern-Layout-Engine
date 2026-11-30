/* TLE Gallery Home remote module lifecycle wrapper.
 * The Gallery factory remains sourced from development/gallery-home/gallery-home.js.
 */
export default function createGalleryHomeModule(context) {
  const signal = context?.signal;
  const HOST_WIN = context?.host?.window;
  const HOST_DOC = context?.host?.document;
  if (!signal || signal.aborted) throw new Error('Gallery Home requires an active module AbortSignal.');
  if (!HOST_WIN || !HOST_DOC) throw new Error('Gallery Home requires host window and document permissions.');

  const instances = new Map();
  let destroyed = false;

  function create(host = {}) {
    if (destroyed || signal.aborted) throw new Error('Gallery Home module is not active.');
    const win = host.window || HOST_WIN;
    const doc = host.document || HOST_DOC;
    if (!win || !doc) throw new Error('Gallery Home requires a valid host window and document.');
    if (host.signal?.aborted) throw new Error('Gallery Home host is already closing.');

    const instance = createTLEGalleryHome(win, doc);
    const originalStop = instance.stop.bind(instance);
    let stopped = false;
    const cleanup = () => {
      if (stopped) return false;
      stopped = true;
      host.signal?.removeEventListener('abort', cleanup);
      signal.removeEventListener('abort', cleanup);
      instances.delete(instance);
      return originalStop();
    };
    instance.stop = cleanup;
    instances.set(instance, cleanup);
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
      version: '1.1.18',
      create,
      getStatus: () => Object.freeze({ version: '1.1.18', activeInstances: instances.size }),
    }),
    destroy,
  };
}
