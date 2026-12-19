import { collectHostDiagnosticsSnapshot, collectHostDiagnosticsSnapshotAsync } from './host-diagnostics.js';

const STORAGE_KEY = 'tle.diagnosticMode';
const ERROR_LIMIT = 30;
const FLOAT_BUTTON_ID = 'tle-diagnostic-float';
const FLOAT_STYLE_ID = 'tle-diagnostic-float-style';
const SAFE_ID = /^[a-z0-9][a-z0-9._-]{0,99}$/i;

function safeText(value, limit = 300) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/https?:\/\/[^\s"'<>]+/gi, raw => {
      try {
        const url = new URL(raw);
        return url.origin + url.pathname;
      } catch {
        return '[URL redacted]';
      }
    })
    .replace(/(["']?(?:api[\s_-]?key|access[\s_-]?token|refresh[\s_-]?token|authorization|password|passwd|secret|cookie|token)["']?\s*[:=]\s*["']?)[^\s,;"}']+/gi, '$1[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._~+\/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, '[REDACTED_KEY]')
    .replace(/(["'])[^"'\r\n]{60,}\1/g, '$1[LONG_TEXT_REDACTED]$1')
    .slice(0, limit);
}

function safeErrorMessage(value) {
  const raw = String(value ?? 'Unknown error');
  if (raw.length > 240 || /\b(?:chat|prompt|message|content|character|world.?book|user.?input|form.?value)\b/i.test(raw)) {
    return '[error message omitted for privacy]';
  }
  return safeText(raw, 240);
}

function safeSource(value, hostWindow) {
  if (!value) return '';
  try {
    const url = new URL(String(value), hostWindow?.location?.href);
    if (url.protocol === 'blob:') return '[blob-script]';
    if (url.protocol === 'data:') return '[inline-script]';
    if (url.protocol === 'file:') return '[local-file]';
    if (/^(?:chrome|moz|safari-web|ms-browser)-extension:$/.test(url.protocol)) return '[browser-extension]';
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.origin + url.pathname;
  } catch {}
  return '[source-redacted]';
}

function readEnabled(storage) {
  try { return storage?.getItem(STORAGE_KEY) === 'true'; }
  catch { return false; }
}

function safeModuleSnapshot(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 64).map(item => {
    const id = String(item?.id || '');
    if (!SAFE_ID.test(id)) return null;
    const version = String(item?.version || '');
    return {
      id,
      name: safeText(item?.name || id, 80),
      version: /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version) ? version : null,
      status: ['registered', 'starting', 'active', 'stopping', 'failed', 'inactive'].includes(item?.status)
        ? item.status : 'unknown',
      enabled: typeof item?.enabled === 'boolean' ? item.enabled : null,
    };
  }).filter(Boolean);
}

export function createEngineDiagnosticsService(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  const scriptWindow = options.scriptWindow || null;
  let storage = options.storage || null;
  if (!storage && hostWindow) {
    try { storage = hostWindow.localStorage; } catch {}
  }
  const performanceSampler = options.performanceSampler || null;
  const startupTrace = options.startupTrace || null;
  const errors = [];
  let enabled = readEnabled(storage);
  let started = false;
  let destroyed = false;
  let listenersAttached = false;
  let floatingButton = null;
  let floatingStyle = null;
  let viewportListenersAttached = false;

  function persistEnabled() {
    try { storage?.setItem(STORAGE_KEY, String(enabled)); } catch {}
  }

  function recordError(type, message, source = '', line = 0, column = 0, module = '') {
    if (!enabled || destroyed) return false;
    const entry = {
      time: new Date().toISOString(),
      type: safeText(type || 'error', 64),
      message: safeErrorMessage(message || 'Unknown error'),
      source: safeSource(source, hostWindow),
      line: Number.isSafeInteger(Number(line)) && Number(line) > 0 ? Number(line) : 0,
      column: Number.isSafeInteger(Number(column)) && Number(column) > 0 ? Number(column) : 0,
    };
    if (SAFE_ID.test(String(module || ''))) entry.module = String(module);
    errors.push(entry);
    if (errors.length > ERROR_LIMIT) errors.splice(0, errors.length - ERROR_LIMIT);
    return true;
  }

  function handleWindowError(event) {
    const target = event?.target;
    const resourceError = target && target !== hostWindow && target.nodeType === 1
      && /^(SCRIPT|IMG|LINK)$/.test(String(target.tagName || '').toUpperCase());
    const message = event?.message || event?.error?.message
      || (resourceError ? 'Resource load failed' : 'Uncaught error');
    const source = event?.filename || (resourceError
      ? target.currentSrc || target.src || target.href || '' : '');
    recordError(resourceError ? 'resource-error' : 'error', message, source, event?.lineno, event?.colno);
  }

  function handleUnhandledRejection(event) {
    const reason = event?.reason;
    const message = reason instanceof Error && typeof reason.message === 'string'
      ? reason.message
      : typeof reason === 'string' ? '[string rejection omitted for privacy]'
        : 'Unhandled Promise rejection';
    recordError('unhandledrejection', message);
  }

  function onFloatingButtonClick(event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    try { options.onFloatingAction?.(); } catch {}
  }

  function syncFloatingButtonPosition() {
    const button = floatingButton;
    if (!button?.isConnected) return;
    const viewport = hostWindow?.visualViewport;
    const layoutWidth = hostDocument?.documentElement?.clientWidth || hostWindow?.innerWidth || 0;
    const visualLeft = Math.max(0, Number(viewport?.offsetLeft) || 0);
    const visualTop = Math.max(0, Number(viewport?.offsetTop) || 0);
    const visualWidth = Number(viewport?.width) || layoutWidth;
    const rightGap = Math.max(0, layoutWidth - visualLeft - visualWidth);

    button.style.setProperty('top',
      `calc(env(safe-area-inset-top, 0px) + ${visualTop}px + 52px)`, 'important');
    button.style.setProperty('right',
      `calc(env(safe-area-inset-right, 0px) + ${rightGap}px + 12px)`, 'important');
    button.style.setProperty('bottom', 'auto', 'important');
    button.style.setProperty('left', 'auto', 'important');
  }

  function createFloatingButton() {
    if (!enabled || destroyed || !hostDocument?.documentElement) return;
    if (floatingButton?.isConnected) {
      syncFloatingButtonPosition();
      return;
    }
    const stale = hostDocument.getElementById(FLOAT_BUTTON_ID);
    if (stale && stale !== floatingButton) {
      try { stale.hidePopover?.(); } catch {}
      stale.remove();
    }
    if (!floatingStyle || !floatingStyle.isConnected) {
      floatingStyle = hostDocument.getElementById(FLOAT_STYLE_ID);
      if (!floatingStyle) {
        floatingStyle = hostDocument.createElement('style');
        floatingStyle.id = FLOAT_STYLE_ID;
        floatingStyle.textContent = [
          '#' + FLOAT_BUTTON_ID + '{position:fixed;top:calc(env(safe-area-inset-top,0px) + 52px);right:calc(env(safe-area-inset-right,0px) + 12px);bottom:auto;left:auto;z-index:2147483647;',
          'display:none;place-items:center;width:42px;height:42px;min-width:42px;min-height:42px;padding:0;',
          'border:1px solid var(--SmartThemeBorderColor,rgba(127,127,127,.4));border-radius:50%;',
          'color:var(--SmartThemeBodyColor,#fff);background:var(--SmartThemeBlurTintColor,#282027);',
          'font:700 13px/1 sans-serif;cursor:pointer;touch-action:manipulation}',
          '#' + FLOAT_BUTTON_ID + ':popover-open{' + 'display:grid}',
          '#' + FLOAT_BUTTON_ID + '[data-tle-positioning="fixed-document-root-fallback"]{display:grid}',
          '#' + FLOAT_BUTTON_ID + ':focus-visible{outline:2px solid var(--SmartThemeQuoteColor,currentColor);outline-offset:3px}',
          '#' + FLOAT_BUTTON_ID + ':active{transform:scale(.94)}',
        ].join('');
        (hostDocument.head || hostDocument.documentElement).appendChild(floatingStyle);
      }
    }
    const button = hostDocument.createElement('button');
    button.id = FLOAT_BUTTON_ID;
    button.type = 'button';
    button.title = '一键采集并复制完整诊断报告';
    button.setAttribute('aria-label', '一键采集并复制完整诊断报告');
    button.innerHTML = '<i class="fa-solid fa-stethoscope" aria-hidden="true"></i>';
    button.addEventListener('click', onFloatingButtonClick);
    (hostDocument.body || hostDocument.documentElement).appendChild(button);
    floatingButton = button;

    let popoverError = null;
    if (typeof button.showPopover === 'function') {
      button.setAttribute('popover', 'manual');
      try {
        button.showPopover();
        if (!button.matches(':popover-open')) {
          throw new Error('showPopover() returned without entering the Top Layer');
        }
        button.dataset.tlePositioning = 'top-layer-popover';
      } catch (error) {
        popoverError = error;
        try { button.hidePopover?.(); } catch {}
        button.removeAttribute('popover');
      }
    } else {
      popoverError = new Error('Popover API unavailable');
    }
    if (!button.dataset.tlePositioning) {
      button.removeAttribute('popover');
      button.dataset.tlePositioning = 'fixed-document-root-fallback';
      button.dataset.tlePositioningError = String(popoverError?.message || popoverError);
    }

    const viewport = hostWindow?.visualViewport;
    if (viewport?.addEventListener) {
      viewport.addEventListener('resize', syncFloatingButtonPosition, { passive: true });
      viewport.addEventListener('scroll', syncFloatingButtonPosition, { passive: true });
      viewportListenersAttached = true;
    }
    syncFloatingButtonPosition();
  }

  function removeFloatingButton() {
    const viewport = hostWindow?.visualViewport;
    if (viewportListenersAttached && viewport?.removeEventListener) {
      viewport.removeEventListener('resize', syncFloatingButtonPosition);
      viewport.removeEventListener('scroll', syncFloatingButtonPosition);
    }
    viewportListenersAttached = false;
    try { floatingButton?.hidePopover?.(); } catch {}
    try { floatingButton?.removeEventListener('click', onFloatingButtonClick); } catch {}
    try { floatingButton?.remove(); } catch {}
    floatingButton = null;
    try { floatingStyle?.remove(); } catch {}
    floatingStyle = null;
  }

  function attachListeners() {
    if (listenersAttached || !hostWindow?.addEventListener) return;
    hostWindow.addEventListener('error', handleWindowError, true);
    hostWindow.addEventListener('unhandledrejection', handleUnhandledRejection);
    listenersAttached = true;
    createFloatingButton();
  }

  function detachListeners() {
    if (listenersAttached && hostWindow?.removeEventListener) {
      hostWindow.removeEventListener('error', handleWindowError, true);
      hostWindow.removeEventListener('unhandledrejection', handleUnhandledRejection);
    }
    listenersAttached = false;
    removeFloatingButton();
  }

  function start() {
    if (destroyed) return false;
    if (started) return true;
    started = true;
    if (enabled) attachListeners();
    return true;
  }

  function setEnabled(value) {
    if (destroyed) return false;
    enabled = Boolean(value);
    persistEnabled();
    if (started) {
      if (enabled) attachListeners();
      else detachListeners();
    }
    return true;
  }

  function getErrors() {
    return Object.freeze(errors.map(item => Object.freeze({ ...item })));
  }

  function clearErrors() {
    if (destroyed) return false;
    errors.length = 0;
    return true;
  }

  function getStatus() {
    let performanceStatus = { active: false };
    try { performanceStatus = performanceSampler?.snapshot?.() || performanceStatus; } catch {}
    return Object.freeze({
      enabled,
      started,
      destroyed,
      listenersAttached,
      errorCount: errors.length,
      errorLimit: ERROR_LIMIT,
      storageAvailable: Boolean(storage),
      floatingButtonPresent: Boolean(floatingButton?.isConnected),
      performanceSamplingActive: performanceStatus.active === true,
    });
  }

  function readReportInputs() {
    let modules = [];
    try { modules = safeModuleSnapshot(options.getCoreStatus?.()); } catch {}
    let sampleStatus = { active: false };
    try { sampleStatus = performanceSampler?.snapshot?.() || sampleStatus; } catch {}
    return {
      modules,
      sampleStatus,
      snapshotOptions: {
        hostWindow,
        hostDocument,
        scriptWindow,
        coreVersion: options.getCoreVersion?.() || 'unknown',
        modules,
        enabled,
        started,
        destroyed,
        errorCount: errors.length,
      },
    };
  }

  function assembleReport(hostSnapshot, modules, sampleStatus) {
    let packageEvidence = null;
    try { packageEvidence = options.getPackageEvidence?.(modules) || null; } catch {}
    return {
      reportType: 'Tavern Layout Engine Diagnostics',
      reportVersion: 2,
      generatedAt: new Date().toISOString(),
      captureMode: 'manual host snapshot; captured on explicit report request',
      core: {
        version: safeText(options.getCoreVersion?.() || 'unknown', 40),
        apiVersion: 3,
        modules,
        packageEvidence,
      },
      ...hostSnapshot,
      diagnostics: {
        modeEnabled: enabled,
        errorCount: errors.length,
        errors: getErrors(),
      },
      performanceSampling: sampleStatus,
      startupPerformance: (() => { try { return startupTrace?.snapshot?.() || null; } catch { return null; } })(),
      recentErrors: getErrors(),
      privacy: {
        collected: [
          '设备与浏览器识别信息（UA/可用 Client Hints）、宿主类型与实际公开的版本字段',
          '屏幕、视口、安全区、焦点与键盘高度估算',
          'TLE Core 版本、功能包状态、导航/信息站/快切/聊天工具的可见运行状态',
          '已安装的酒馆第三方扩展名称与启用状态，以及酒馆助手全局/预设/角色卡脚本名称与启用状态（不采集脚本源码或数据）',
          '关键 DOM 几何、计算样式、祖先层叠上下文与遮挡命中',
          '浏览器能力、可用的性能摘要及 Long Task 统计',
          '诊断模式开启后，本页面生命周期内最近 30 条脱敏 JS 错误',
          '用户主动开始性能采样时产生的性能报告摘要',
          'TLE 启动阶段耗时与每个 Runtime 包的 init 耗时',
        ],
        excluded: [
          '聊天正文、消息内容、角色卡、世界书正文、提示词',
          'input/textarea 内容、表单值、API Key、访问令牌、Cookie、密码',
          'localStorage/sessionStorage 原始数据及任意 DOM 文本/HTML',
          '完整页面 URL、资源查询参数、片段、浏览器扩展 ID、本地文件完整路径',
        ],
        note: '设备型号、系统版本与宿主版本只在浏览器或宿主明确暴露时填写；UA 解析值会标注来源，不会从缺失信息推断。',
      },
    };
  }

  function collectReport() {
    const { modules, sampleStatus, snapshotOptions } = readReportInputs();
    const hostSnapshot = collectHostDiagnosticsSnapshot(snapshotOptions);
    return assembleReport(hostSnapshot, modules, sampleStatus);
  }

  async function collectReportAsync() {
    const { modules, sampleStatus, snapshotOptions } = readReportInputs();
    const hostSnapshot = await collectHostDiagnosticsSnapshotAsync(snapshotOptions);
    return assembleReport(hostSnapshot, modules, sampleStatus);
  }

  function recordCoreError(error, details = {}) {
    if (!enabled || destroyed) return false;
    const module = String(details?.module || '');
    return recordError(
      details?.type || 'core-error',
      error instanceof Error ? error.message : String(error || 'Core error'),
      details?.source || '',
      details?.line,
      details?.column,
      module,
    );
  }

  function destroy() {
    if (destroyed) return false;
    detachListeners();
    errors.length = 0;
    started = false;
    destroyed = true;
    return true;
  }

  return Object.freeze({ start, setEnabled, getStatus, getErrors, clearErrors, collectReport, collectReportAsync, recordCoreError, destroy });
}
