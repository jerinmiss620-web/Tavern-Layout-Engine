/**
 * TLE Organizer parent module.
 *
 * Coordinates the independent Organizer Resources and Organizer Content APIs.
 * Core supplies only the live panel session and host operations; child-module
 * resolution and lifecycle ownership stay inside this parent.
 */
export default function createOrganizerModule(context) {
  const moduleSignal = context?.signal;
  if (!moduleSignal || typeof moduleSignal.addEventListener !== 'function' ||
      typeof context?.modules?.getAPI !== 'function') {
    throw new Error('Organizer parent requires the module dependency API and AbortSignal.');
  }

  const instances = new Set();
  let destroyed = false;

  function assertActive() {
    if (destroyed || moduleSignal.aborted) {
      throw new Error('Organizer parent module is not active.');
    }
  }

  function createWorkspace(options = {}) {
    assertActive();
    const currentSignal = options.current?.abort?.signal;
    if (!currentSignal || currentSignal.aborted) {
      throw new Error('Organizer workspace requires an active panel session.');
    }

    const resources = context.modules.getAPI('organizer.resources');
    const content = context.modules.getAPI('organizer.content');
    if (typeof resources?.createResourceWorkspace !== 'function') {
      throw new Error('Organizer Resources module does not expose createResourceWorkspace.');
    }
    if (typeof content?.create !== 'function') {
      throw new Error('Organizer Content module does not expose create.');
    }

    const record = {
      disposed: false,
      child: null,
      dispose() {
        if (this.disposed) return;
        this.disposed = true;
        try { this.child?.dispose?.(); } catch {}
        instances.delete(this);
      },
    };
    instances.add(record);

    const disposeFromPanel = () => record.dispose();
    const disposeFromModule = () => record.dispose();
    currentSignal.addEventListener('abort', disposeFromPanel, { once: true });
    moduleSignal.addEventListener('abort', disposeFromModule, { once: true });

    try {
      record.child = resources.createResourceWorkspace({
        ...options,
        services: {
          ...(options.services || {}),
          contentAPI: content,
        },
      });
      if (currentSignal.aborted || moduleSignal.aborted) record.dispose();
      return record;
    } catch (error) {
      record.dispose();
      throw error;
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const instance of [...instances]) instance.dispose();
    instances.clear();
  }

  moduleSignal.addEventListener('abort', destroy, { once: true });

  return {
    api: Object.freeze({
      version: '1.0.0',
      createWorkspace,
      getStatus: () => Object.freeze({
        version: '1.0.0',
        activeInstances: instances.size,
        dependencies: Object.freeze({
          resources: context.modules.getStatus('organizer.resources').status,
          content: context.modules.getStatus('organizer.content').status,
        }),
      }),
    }),
    destroy,
  };
}
