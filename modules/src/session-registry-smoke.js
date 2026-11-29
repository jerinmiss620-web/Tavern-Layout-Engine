// Test-only child module proving parent access, own-signal registration and dynamic UI mounting.
export default function createSessionRegistrySmokeModule(context) {
  if (context.apiVersion !== 2) {
    throw new Error('Session Registry Smoke requires Core API v2.');
  }
  const session = context.modules.getAPI('session');
  const registry = context.services.get('session-pages');
  if (!session || !Object.isFrozen(session) || !Object.isFrozen(registry)) {
    throw new Error('Session parent API or Session Page Registry service is unavailable.');
  }

  const changes = [];
  const unsubscribe = registry.subscribe(event => changes.push(event.type));
  let mounted = false;
  let cleaned = false;

  const unregister = registry.register({
    id: 'session.registry-smoke',
    label: '模块测试',
    order: 90,
    mount(container) {
      const doc = container.ownerDocument;
      const root = doc.createElement('div');
      const heading = doc.createElement('strong');
      heading.textContent = 'Session Page Registry PASS';
      const note = doc.createElement('p');
      note.textContent = '此页面由 Test 通道子模块动态注册；卸载模块后会自动移除。';
      root.append(heading, note);
      container.replaceChildren(root);
      mounted = true;
      return () => {
        root.remove();
        cleaned = true;
      };
    },
  });

  const page = registry.get('session.registry-smoke');
  const parentCanSeePage = session.getPage('session.registry-smoke')?.ownerId === 'session.registry-smoke';
  if (!page || !Object.isFrozen(page) || page.ownerId !== 'session.registry-smoke' ||
      !parentCanSeePage || !changes.includes('registered')) {
    unsubscribe();
    unregister();
    throw new Error('Session Page Registry failed owner, parent visibility or subscription checks.');
  }

  const status = Object.freeze({
    registered: true,
    ownerId: page.ownerId,
    visible: page.visible,
    mountedAtRegistration: mounted,
    notificationReceived: true,
  });
  console.info('[TLE Session Page Registry Smoke] PASS', status);

  return {
    api: Object.freeze({
      getStatus: () => status,
      isMounted: () => mounted,
      isCleaned: () => cleaned,
    }),
    destroy() {
      unsubscribe();
      unregister();
    },
  };
}
