export function createTLEPerformanceSampler(hostWindow) {
  const win = hostWindow || {};
  const perf = win.performance || null;
  let active = null;
  let longTaskObserver = null;

  function now() {
    try {
      const value = Number(perf?.now?.());
      return Number.isFinite(value) ? value : Date.now();
    } catch { return Date.now(); }
  }

  function readMemory() {
    try {
      const memory = perf?.memory;
      if (!memory) return null;
      return {
        usedJSHeapSize: Number(memory.usedJSHeapSize) || 0,
        totalJSHeapSize: Number(memory.totalJSHeapSize) || 0,
        jsHeapSizeLimit: Number(memory.jsHeapSizeLimit) || 0,
      };
    } catch { return null; }
  }

  function getRow(collection, label) {
    const key = String(label || 'unnamed').slice(0, 100);
    if (!collection[key]) {
      collection[key] = { calls: 0, totalDurationMs: 0, maxDurationMs: 0, records: 0, addedNodes: 0, removedNodes: 0 };
    }
    return collection[key];
  }

  function record(collectionName, label, duration, details = {}) {
    if (!active) return;
    const row = getRow(active[collectionName], label);
    const elapsed = Math.max(0, Number(duration) || 0);
    row.calls += 1;
    row.totalDurationMs += elapsed;
    row.maxDurationMs = Math.max(row.maxDurationMs, elapsed);
    row.records += Math.max(0, Number(details.records) || 0);
    row.addedNodes += Math.max(0, Number(details.addedNodes) || 0);
    row.removedNodes += Math.max(0, Number(details.removedNodes) || 0);
  }

  function wrapObserver(label, callback) {
    if (typeof callback !== 'function') return callback;
    return function tleMeasuredObserverCallback(records, ...args) {
      if (!active) return callback.call(this, records, ...args);
      const started = now();
      let addedNodes = 0;
      let removedNodes = 0;
      if (Array.isArray(records)) {
        for (const item of records) {
          addedNodes += item?.addedNodes?.length || 0;
          removedNodes += item?.removedNodes?.length || 0;
        }
      }
      try {
        return callback.call(this, records, ...args);
      } finally {
        record('observers', label, now() - started, {
          records: Array.isArray(records) ? records.length : 0,
          addedNodes,
          removedNodes,
        });
      }
    };
  }

  function measure(label, callback) {
    if (typeof callback !== 'function') throw new TypeError('Performance measure requires a callback.');
    if (!active) return callback();
    const started = now();
    const finish = () => record('operations', label, now() - started);
    try {
      const result = callback();
      if (result && typeof result.then === 'function') return result.then(
        value => { finish(); return value; },
        error => { finish(); throw error; },
      );
      finish();
      return result;
    } catch (error) {
      finish();
      throw error;
    }
  }

  function getResources(startTime) {
    const entries = [];
    try {
      for (const item of perf?.getEntriesByType?.('resource') || []) {
        if (Number(item.startTime) < startTime) continue;
        let resourceUrl;
        try { resourceUrl = new URL(item.name, win.location?.href); } catch { continue; }
        const pathname = resourceUrl.pathname;
        const isTleRepositoryAsset = /(?:^|\/)jerinmiss620-web\/Tavern-Layout-Engine(?:@[^/]+)?\//i.test(pathname);
        const isTleNamedAsset = /(?:^|\/)TLE(?:[._/-]|$)/i.test(pathname);
        if (!isTleRepositoryAsset && !isTleNamedAsset) continue;
        entries.push({
          path: pathname.slice(-180),
          durationMs: Math.round((Number(item.duration) || 0) * 100) / 100,
          transferSize: Number(item.transferSize) || 0,
          decodedBodySize: Number(item.decodedBodySize) || 0,
        });
      }
    } catch {}
    return entries.slice(-80);
  }

  function navigationTiming() {
    try {
      const item = perf?.getEntriesByType?.('navigation')?.[0];
      if (!item) return null;
      return {
        responseEndMs: Math.round(Number(item.responseEnd) || 0),
        domContentLoadedMs: Math.round(Number(item.domContentLoadedEventEnd) || 0),
        loadEventMs: Math.round(Number(item.loadEventEnd) || 0),
        transferSize: Number(item.transferSize) || 0,
      };
    } catch { return null; }
  }

  function start() {
    if (active) return snapshot();
    const startedAt = new Date().toISOString();
    const startedAtPerformance = now();
    active = {
      startedAt,
      startedAtPerformance,
      memoryBefore: readMemory(),
      observers: Object.create(null),
      operations: Object.create(null),
      longTaskCount: 0,
      longTaskDurationMs: 0,
      longTaskMaxDurationMs: 0,
      longTaskApiAvailable: false,
    };
    try {
      const Observer = win.PerformanceObserver;
      if (typeof Observer === 'function') {
        longTaskObserver = new Observer(list => {
          if (!active) return;
          for (const entry of list.getEntries()) {
            const duration = Math.max(0, Number(entry.duration) || 0);
            active.longTaskCount += 1;
            active.longTaskDurationMs += duration;
            active.longTaskMaxDurationMs = Math.max(active.longTaskMaxDurationMs, duration);
          }
        });
        longTaskObserver.observe({ type: 'longtask', buffered: false });
        active.longTaskApiAvailable = true;
      }
    } catch {
      try { longTaskObserver?.disconnect(); } catch {}
      longTaskObserver = null;
    }
    return snapshot();
  }

  function summarize(collection) {
    return Object.entries(collection || {}).map(([label, row]) => ({
      label,
      calls: row.calls,
      totalDurationMs: Math.round(row.totalDurationMs * 100) / 100,
      averageDurationMs: row.calls ? Math.round((row.totalDurationMs / row.calls) * 100) / 100 : 0,
      maxDurationMs: Math.round(row.maxDurationMs * 100) / 100,
      records: row.records,
      addedNodes: row.addedNodes,
      removedNodes: row.removedNodes,
    })).sort((a, b) => b.totalDurationMs - a.totalDurationMs);
  }

  function snapshot() {
    if (!active) return { active: false };
    return {
      active: true,
      startedAt: active.startedAt,
      elapsedMs: Math.round(Math.max(0, now() - active.startedAtPerformance)),
      longTaskApiAvailable: active.longTaskApiAvailable,
      longTaskCount: active.longTaskCount,
      longTaskDurationMs: Math.round(active.longTaskDurationMs * 100) / 100,
      observerCount: Object.values(active.observers).reduce((sum, row) => sum + row.calls, 0),
      operationCount: Object.values(active.operations).reduce((sum, row) => sum + row.calls, 0),
    };
  }

  function stop() {
    if (!active) return null;
    const session = active;
    try { longTaskObserver?.disconnect(); } catch {}
    longTaskObserver = null;
    const stoppedAt = new Date().toISOString();
    const stoppedAtPerformance = now();
    const memoryAfter = readMemory();
    const resources = getResources(session.startedAtPerformance);
    const report = {
      reportType: 'Tavern Layout Engine Performance Sample',
      reportVersion: 1,
      startedAt: session.startedAt,
      stoppedAt,
      sampleDurationMs: Math.round(Math.max(0, stoppedAtPerformance - session.startedAtPerformance) * 100) / 100,
      privacy: {
        collected: ['采样期间 TLE 标记的观察器回调次数与耗时', '显式测量的 TLE 操作耗时', '浏览器 Long Task 汇总', '浏览器可用时的 JS Heap 前后快照', 'TLE 相关资源的路径、加载耗时与字节数'],
        excluded: ['聊天正文、消息内容、角色卡、世界书正文、提示词', '输入框内容、表单值、API Key、令牌、Cookie、密码', '资源 URL 查询参数与片段', '任意 DOM 文本或 HTML'],
      },
      runtime: {
        longTaskApiAvailable: session.longTaskApiAvailable,
        longTaskCount: session.longTaskCount,
        longTaskDurationMs: Math.round(session.longTaskDurationMs * 100) / 100,
        longTaskMaxDurationMs: Math.round(session.longTaskMaxDurationMs * 100) / 100,
        memoryBefore: session.memoryBefore,
        memoryAfter,
        memoryDeltaBytes: session.memoryBefore && memoryAfter
          ? memoryAfter.usedJSHeapSize - session.memoryBefore.usedJSHeapSize : null,
      },
      observers: summarize(session.observers),
      operations: summarize(session.operations),
      resources,
      navigation: navigationTiming(),
      notes: [
        '采样为用户主动开始/停止；未使用 setInterval、持续 requestAnimationFrame 或额外 DOM 轮询。',
        '观察器耗时仅统计已接入采样包装器的 TLE 观察器，不代表页面所有 MutationObserver。',
        'Long Task 与 JS Heap 是否可用取决于浏览器及宿主。',
        '资源列表仅保留 TLE 相关路径，不包含 URL 查询参数。',
      ],
    };
    active = null;
    return report;
  }

  function destroy() {
    const report = stop();
    try { longTaskObserver?.disconnect(); } catch {}
    longTaskObserver = null;
    active = null;
    return report;
  }

  return Object.freeze({ start, stop, snapshot, wrapObserver, measure, destroy, isActive: () => Boolean(active) });
}
