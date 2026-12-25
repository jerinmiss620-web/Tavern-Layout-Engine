import { startPresetGrouping } from './index.js';

export const definition = Object.freeze({
  id: 'preset.grouping',
  name: '预设分组',
  version: '1.0.12',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: false,
  permissions: ['service:quick-ui'],
  init(context) {
    const quickUI = context.services.get('quick-ui');
    const host = quickUI.node('div').ownerDocument.defaultView;
    if (!host?.document?.body || context.signal.aborted) throw new Error('预设分组宿主尚未就绪。');
    return startPresetGrouping(host, context.signal);
  },
});
