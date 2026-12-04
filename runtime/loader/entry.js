import { createLoaderRuntime } from './index.js';

const scriptWindow = window;
const hostWindow = scriptWindow.parent;
createLoaderRuntime({
  scriptWindow,
  hostWindow,
  version: '1.0.0',
});
