import { createTLECoreRuntime } from './index.js';
import { resolveHostAdapter } from './host-adapter.js';
import { createPackageUpdater } from './package-updater.js';
import { resolvePackageFeed } from './package-channel.js';

const scriptWindow = window;
const hostWindow = scriptWindow.parent || scriptWindow;
const hostDocument = hostWindow.document;
const globalKey = '__TAVERN_LAYOUT_ENGINE_V02__';
const version = '0.3.380';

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
  const packageFeed = resolvePackageFeed(hostWindow);
  const packageUpdater = createPackageUpdater({
    hostWindow,
    hostDocument,
    ...packageFeed,
  });

  try {
    core.setPackageUpdater(packageUpdater);
    await core.restorePackages();
    try {
      await core.updatePackages();
    } catch (error) {
      const navigation = core.getStatus('navigation');
      if (navigation?.status !== 'active') throw error;
      try { hostWindow.console?.warn?.('[TLE Core v3] Package manifest 暂不可用，继续使用已验证的 LKG 包。', error); } catch {}
    }
    const navigation = core.getStatus('navigation');
    if (navigation?.status !== 'active') {
      throw new Error('侧边导航功能包未能通过初始化；旧 Core 保持运行。');
    }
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
