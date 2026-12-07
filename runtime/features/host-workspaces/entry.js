import { createHostWorkspacesModule } from './index.js';

export const definition = Object.freeze({
  id: 'host.workspaces',
  name: '酒馆桌面工作区',
  version: '1.0.2',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: ['service:host'],
  init: createHostWorkspacesModule,
});
