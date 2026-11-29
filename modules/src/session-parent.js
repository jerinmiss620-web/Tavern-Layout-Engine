// Test-channel Session parent module. It owns the public page-registration API for child pages.
export default function createSessionParentModule(context) {
  if (context.apiVersion !== 2) {
    throw new Error('Session parent module requires Core API v2.');
  }
  const registry = context.services.get('session-pages');
  if (!Object.isFrozen(registry)) {
    throw new Error('Session Page Registry service must be immutable.');
  }

  const api = Object.freeze({
    registerPage(definition) {
      return registry.register(definition);
    },
    unregisterPage(id) {
      return registry.unregister(String(id || ''));
    },
    setPageVisible(id, visible) {
      return registry.setVisible(String(id || ''), Boolean(visible));
    },
    getPage(id) {
      return registry.get(String(id || ''));
    },
    listPages() {
      return registry.list();
    },
    subscribe(handler) {
      return registry.subscribe(handler);
    },
  });

  return {
    api,
    destroy() {},
  };
}
