// Test-only child module proving parent registration, dynamic UI mounting and lifecycle cleanup.
export default function createSessionRegistrySmokeModule(context) {
  if (context.apiVersion !== 2) {
    throw new Error('Session Registry Smoke requires Core API v2.');
  }
  const session = context.modules.getAPI('session');
  if (!session || !Object.isFrozen(session)) {
    throw new Error('Session parent API is unavailable or mutable.');
  }

  const changes = [];
  const unsubscribe = session.subscribe(event => changes.push(event.type));
  let mounted = false;
  let cleaned = false;

  const unregister = session.registerPage({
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

  const page = session.getPage('session.registry-smoke');
  if (!page || !Object.isFrozen(page) || page.ownerId !== 'session.registry-smoke') {
    unsubscribe();
    unregister();
    throw new Error('Session Page Registry did not return a frozen owner-scoped page snapshot.');
  }
  if (!changes.includes('registered')) {
    unsubscribe();
    unregister();
    throw new Error('Session Page Registry did not notify subscribers after registration.');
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
    api: Object.freeze({ getStatus: () => status }),
    destroy() {
      unsubscribe();
      unregister();
    },
  };
}
