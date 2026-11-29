// Session parent module: exposes a read-only view of the shared page registry to its children.
export default function createSessionParentModule(context) {
  if (context.apiVersion !== 2) {
    throw new Error('Session parent module requires Core API v2.');
  }
  const registry = context.services.get('session-pages');
  if (!Object.isFrozen(registry)) {
    throw new Error('Session Page Registry service must be immutable.');
  }

  return {
    api: Object.freeze({
      getPage(id) {
        return registry.get(String(id || ''));
      },
      listPages() {
        return registry.list();
      },
      subscribe(handler) {
        return registry.subscribe(handler);
      },
    }),
    destroy() {},
  };
}
