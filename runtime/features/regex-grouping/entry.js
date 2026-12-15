import { startRegexGrouping } from './index.js';

export const definition = Object.freeze({
  id: 'regex.grouping',
  name: '正则分组',
  version: '1.0.2',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: false,
  permissions: ['service:quick-ui'],
  async init(context) {
    const quickUI = context.services.get('quick-ui');
    const host = quickUI.node('div').ownerDocument.defaultView;
    if (!host?.document?.body || context.signal.aborted) throw new Error('正则分组宿主尚未就绪。');
    return await startRegexGrouping(host, context.signal);
  },
});
