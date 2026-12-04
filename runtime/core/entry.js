import { createTLECoreRuntime } from './index.js';
import { resolveHostAdapter } from './host-adapter.js';

const scriptWindow = window;
const hostWindow = scriptWindow.parent || scriptWindow;
const hostDocument = hostWindow.document;
const globalKey = '__TAVERN_LAYOUT_ENGINE_V02__';
const version = '0.3.377';

(async () => {
  const previous = hostWindow[globalKey];
  const hostAdapter = await resolveHostAdapter(hostWindow, hostDocument);
  const rootId = 'tle-v3-root-' + version.replaceAll('.', '-');
  const core = createTLECoreRuntime({
    hostWindow,
    hostDocument,
    hostAdapter,
    version,
    rootId,
    staged: true,
  });

  try {
    await core.ready;
    if (core.state.destroyed) throw new Error('Core 在完成初始化前已被销毁。');
    core.activate();
    hostWindow[globalKey] = core;
  } catch (error) {
    await core.destroy();
    throw error;
  }

  if (previous && previous !== core && previous.state?.destroyed !== true &&
      typeof previous.destroy === 'function') {
    try { await previous.destroy(); }
    catch (error) {
      try { hostWindow.console?.warn?.('[TLE Core v3] 新 Core 已接管，但旧 Core 清理失败。', error); } catch {}
    }
  }
})().catch(error => {
  try { hostWindow.console?.error?.('[TLE Core v3] 启动失败；旧 Core 保持原状。', error); } catch {}
});
