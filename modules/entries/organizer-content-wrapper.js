/* TLE Organizer Content remote module wrapper.
 * The bundled OrganizerContent implementation above is generated from
 * development/organizer/batch/controller.js and its declared dependencies.
 */
export default function createOrganizerContentModule(context) {
  const instances = new Map();
  let destroyed = false;

  function create(host) {
    if (destroyed || context.signal.aborted) throw new Error('Organizer Content module is not active.');
    if (!host?.window || !host?.signal || typeof host.signal.addEventListener !== 'function') {
      throw new Error('Organizer Content requires a live panel host and AbortSignal.');
    }
    if (host.signal.aborted) throw new Error('Organizer panel is already closed.');
    const Controller = host.window.AbortController || AbortController;
    const controller = new Controller();
    const abortFromModule = () => controller.abort();
    const abortFromPanel = () => controller.abort();
    context.signal.addEventListener('abort', abortFromModule, { once: true });
    host.signal.addEventListener('abort', abortFromPanel, { once: true });
    let instance;
    try {
      instance = new TLEBatchLibrary.OrganizerContent({ ...host, signal: controller.signal });
    } catch (error) {
      context.signal.removeEventListener('abort', abortFromModule);
      host.signal.removeEventListener('abort', abortFromPanel);
      controller.abort();
      throw error;
    }
    const cleanup = () => {
      context.signal.removeEventListener('abort', abortFromModule);
      host.signal.removeEventListener('abort', abortFromPanel);
      instances.delete(instance);
    };
    instances.set(instance, controller);
    controller.signal.addEventListener('abort', cleanup, { once: true });
    return instance;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const controller of [...instances.values()]) controller.abort();
    instances.clear();
  }

  context.signal.addEventListener('abort', destroy, { once: true });
  return {
    api: Object.freeze({
      version: '1.0.0',
      create,
      getStatus: () => Object.freeze({ version: '1.0.0', activeInstances: instances.size }),
    }),
    destroy,
  };
}
