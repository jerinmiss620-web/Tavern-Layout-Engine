import { createTLECoreRuntime } from './index.js';
import { resolveHostAdapter, resolveCoreHostContext } from './host-adapter.js';
import { createPackageUpdater } from './package-updater.js';
import { resolvePackageFeed } from './package-channel.js';
import { startTLECore } from './startup.js';
// Stable Loader injects Core through its verified bridge; the parent Window may be a WebKit wrapper.
const runtimeWindow = window;
const injectedScriptWindow = typeof tleScriptWindow === 'object' && tleScriptWindow ? tleScriptWindow : null;
const injectedHostWindow = typeof tleHostWindow === 'object' && tleHostWindow ? tleHostWindow : null;
const { scriptWindow, hostWindow, hostDocument } =
  resolveCoreHostContext(runtimeWindow, injectedScriptWindow, injectedHostWindow);
const version = __TLE_CORE_VERSION__;
const requiredPackageIds = __TLE_REQUIRED_PACKAGE_IDS__;
startTLECore({
  hostWindow, hostDocument, scriptWindow, version, requiredPackageIds,
  resolveHostAdapter, createCore: createTLECoreRuntime,
  createPackageUpdater, resolvePackageFeed,
  onWarning: message => { try { hostWindow.console?.warn?.(message); } catch {} },
  onError: error => {
    try { hostWindow.console?.error?.('[TLE Core v3] 启动失败；Loader 将使用已验证的 LKG 进行恢复。', error); } catch {}
  },
});
