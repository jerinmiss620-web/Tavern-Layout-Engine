import { createInformationStationModule } from './index.js';

export const definition = Object.freeze({
  id: 'information-station',
  name: '信息站',
  version: '1.0.0',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: ['service:host', 'service:ui-info', 'service:ui-navigation', 'service:ui-surface'],
  init: createInformationStationModule,
});
