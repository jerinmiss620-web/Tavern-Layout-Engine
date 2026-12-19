import { startWorldInfoLayout } from './index.js';

export const definition = Object.freeze({
  id: 'world-info.layout',
  name: '世界书布局',
  version: '1.0.0',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: false,
  permissions: ['service:quick-ui'],
  init(context) {
    const quickUI = context.services.get('quick-ui');
    const host = quickUI.node('div').ownerDocument.defaultView;
    if (!host?.document?.body || context.signal.aborted) throw new Error('世界书布局宿主尚未就绪。');
    return startWorldInfoLayout(host, context.signal);
  },
});
