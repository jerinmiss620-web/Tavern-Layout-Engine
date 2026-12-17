import { createSessionShortcutsModule } from './index.js';

export const definition = Object.freeze({
  id: 'session.shortcuts',
  name: '自定义快捷入口',
  version: '1.0.10',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:host',
    'service:native-navigation',
    'service:quick-ui',
  ],
  init: createSessionShortcutsModule,
});
