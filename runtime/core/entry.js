import { createTLECoreRuntime } from './index.js';

(async () => {
  const scriptWindow = window;
  const hostWindow = scriptWindow.parent || scriptWindow;
  const hostDocument = hostWindow.document;
  const globalKey = '__TAVERN_LAYOUT_ENGINE_V02__';
  const previous = hostWindow[globalKey];

  if (previous && typeof previous.destroy === 'function' && previous.state?.destroyed !== true) {
    await previous.destroy();
  } else if (previous && previous.state?.destroyed !== true) {
    throw new Error('[TLE Core v3] 检测到无法安全销毁的旧 Core；拒绝重复挂载。');
  }

  const core = createTLECoreRuntime({
    hostWindow,
    hostDocument,
    version: '0.1.0',
  });
  hostWindow[globalKey] = core;
  await core.ready;
})().catch(error => {
  try { (window.parent || window).console?.error('[TLE Core v3] 启动失败。', error); } catch {}
});
