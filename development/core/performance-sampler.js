export function createTLEPerformanceSampler(hostWindow) {
  const win = hostWindow || {};
  const perf = win.performance || null;
  let active = null;
  let longTaskObserver = null;
  let longAnimationFrameObserver = null;
  let generationCleanups = [];
  let consumeLongTasks = null;
  let consumeLongFrames = null;

  const MAX_LONG_TASK_DETAILS = 200;
  const MAX_LONG_ANIMATION_FRAMES = 120;
  const MAX_TLE_ACTIVITY = 3000;
  const MAX_GENERATION_INTERVALS = 200;
  const MAX_GENERATION_RUNS = 100;

  function now() {
    try {
      const value = Number(perf?.now?.());
      return Number.isFinite(value) ? value : Date.now();
    } catch { return Date.now(); }
  }

  function round(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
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

  function safeText(value, limit = 120) {
    return String(value || '').replace(/[\r\n\t]+/g, ' ').slice(0, limit);
  }

  function safeScriptSource(value) {
    if (!value) return '';
    try {
      const url = new URL(String(value), win.location?.href);
      if (/^(?:chrome|moz|safari-web|ms-browser)-extension:$/.test(url.protocol)) return '[browser-extension]';
      if (url.protocol === 'blob:') return '[blob-script]';
      if (url.protocol === 'data:') return '[inline-script]';
      if (url.protocol === 'file:') return '[local-file-script]';
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        const segments = url.pathname.split('/').filter(Boolean);
        const filename = segments.pop() || '';
        if (!/^[A-Za-z0-9_.-]{1,100}\.(?:js|mjs|cjs)$/i.test(filename)) return '[web-script]';
        const path = segments.slice(-3).filter(part => /^[A-Za-z0-9_.-]{1,64}$/.test(part) && !/[a-f0-9]{16,}/i.test(part));
        return '/' + [...path, filename].join('/');
      }
      return '[' + url.protocol.replace(':', '') + '-script]';
    } catch {
      return '[unavailable-script]';
    }
  }

  function safeContainerName(value) {
    const name = String(value || '');
    return /^[A-Za-z0-9_.:-]{1,80}$/.test(name) ? name : (name ? '[redacted]' : '');
  }

  function safeContainerSource(value) {
    if (!value) return '';
    try {
      const url = new URL(String(value), win.location?.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        const segments = url.pathname.split('/').filter(Boolean)
          .filter(part => /^[A-Za-z0-9_.-]{1,64}$/.test(part) && !/[a-f0-9]{16,}/i.test(part));
        return segments.length ? '/' + segments.slice(-3).join('/') : '/';
      }
      if (url.protocol === 'about:') return url.href === 'about:blank' ? 'about:blank' : '[about-document]';
      return '[' + url.protocol.replace(':', '') + '-document]';
    } catch { return '[unavailable-document]'; }
  }

  function safeInvoker(value) {
    const text = String(value || '');
    if (/^(?:https?:|blob:|data:|file:|chrome-extension:|moz-extension:|safari-web-extension:|ms-browser-extension:)/i.test(text)) return safeScriptSource(text);
    // Event target descriptors may include arbitrary element attributes. Never export them.
    return /^[A-Za-z_$][A-Za-z0-9_$.:-]{0,80}$/.test(text) ? text : '[redacted-invoker]';
  }

  function safeFunctionName(value) {
    const name = String(value || '');
    return /^[A-Za-z_$][A-Za-z0-9_$.]{0,100}$/.test(name) ? name : '[anonymous-or-redacted]';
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

  function recordActivity(kind, label, startTime, duration) {
    if (!active) return;
    const elapsed = Math.max(0, Number(duration) || 0);
    if (!elapsed) return;
    const item = {
      kind,
      label: String(label || 'unnamed').slice(0, 100),
      startTime: Number(startTime) || 0,
      duration: elapsed,
    };
    if (active.tleActivity.length < MAX_TLE_ACTIVITY) active.tleActivity.push(item);
    else {
      active.tleActivity[active.tleActivityCursor] = item;
      active.tleActivityCursor = (active.tleActivityCursor + 1) % MAX_TLE_ACTIVITY;
      active.tleActivityDroppedCount += 1;
    }
  }

  function summarizeOverlappingTLEActivity(startTime, endTime) {
    if (!active || endTime <= startTime) return [];
    const groups = Object.create(null);
    for (const item of active.tleActivity) {
      const overlap = Math.max(0, Math.min(endTime, item.startTime + item.duration) - Math.max(startTime, item.startTime));
      if (!overlap) continue;
      const key = item.kind + ':' + item.label;
      const row = groups[key] || (groups[key] = {
        kind: item.kind,
        label: item.label,
        calls: 0,
        overlapDurationMs: 0,
        maxOverlapDurationMs: 0,
      });
      row.calls += 1;
      row.overlapDurationMs += overlap;
      row.maxOverlapDurationMs = Math.max(row.maxOverlapDurationMs, overlap);
    }
    return Object.values(groups).map(row => ({
      ...row,
      overlapDurationMs: round(row.overlapDurationMs),
      maxOverlapDurationMs: round(row.maxOverlapDurationMs),
    })).sort((a, b) => b.overlapDurationMs - a.overlapDurationMs).slice(0, 12);
  }

  function isDuringGeneration(startTime, endTime) {
    if (!active?.generationTrackingAvailable) return null;
    const intervals = active.generationIntervals.slice();
    if (active.generationStartTime !== null) {
      intervals.push({ startTime: active.generationStartTime, endTime: now() });
    }
    return intervals.some(interval => interval.startTime < endTime && interval.endTime > startTime);
  }

  function getOverlappingGenerationRuns(startTime, endTime) {
    if (!active?.generationTrackingAvailable || endTime <= startTime) return [];
    return active.generationRuns.filter(run => {
      const runEnd = run.endTime === null ? now() : run.endTime;
      return run.startTime < endTime && runEnd > startTime;
    });
  }

  function closeGenerationInterval(endTime, reason = 'ended') {
    if (!active || active.generationStartTime === null) return;
    const startTime = active.generationStartTime;
    const end = Math.max(startTime, Number(endTime) || startTime);
    const run = active.currentGenerationRun;
    if (run) {
      run.endTime = end;
      run.endReason = reason;
    }
    active.generationDurationMs += end - startTime;
    active.generationIntervals.push({ startTime, endTime: end });
    if (active.generationIntervals.length > MAX_GENERATION_INTERVALS) active.generationIntervals.shift();
    active.generationStartTime = null;
    active.currentGenerationRun = null;
    active.generationEndedCount += 1;
  }

  function startGenerationInterval(type) {
    const startTime = now();
    if (active.generationStartTime !== null) closeGenerationInterval(startTime, 'superseded');
    const run = {
      id: active.nextGenerationRunId++,
      generationType: safeGenerationType(type),
      startTime,
      endTime: null,
      endReason: null,
      streamTokenCount: 0,
      firstStreamTokenTime: null,
      lastStreamTokenTime: null,
      longTaskCount: 0,
      longTaskDurationMs: 0,
      longTaskMaxDurationMs: 0,
      longAnimationFrameCount: 0,
      longAnimationFrameDurationMs: 0,
      longAnimationFrameMaxDurationMs: 0,
    };
    active.generationRuns.push(run);
    if (active.generationRuns.length > MAX_GENERATION_RUNS) {
      active.generationRuns.shift();
      active.generationRunDetailsDropped += 1;
    }
    active.currentGenerationRun = run;
    active.generationStartTime = startTime;
    active.generationStartedCount += 1;
  }

  function safeGenerationType(value) {
    const type = String(value || 'normal').toLowerCase();
    return /^(?:normal|swipe|regenerate|continue|quiet|impersonate|retry|redo)$/.test(type) ? type : 'other';
  }

  function bindGenerationEvents() {
    generationCleanups = [];
    let context = null;
    try { context = win.SillyTavern?.getContext?.() || null; } catch {}
    const source = context?.eventSource;
    const types = context?.eventTypes || context?.event_types;
    const remove = source?.removeListener || source?.off;
    if (!source || typeof source.on !== 'function' || typeof remove !== 'function' || !types) return false;

    const add = (key, handler) => {
      const type = types[key];
      if (typeof type !== 'string' || !type) return false;
      try {
        source.on(type, handler);
        generationCleanups.push(() => {
          try { remove.call(source, type, handler); } catch {}
        });
        return true;
      } catch { return false; }
    };

    const started = add('GENERATION_STARTED', (type, _details, dryRun) => {
      if (!active) return;
      const generationType = String(type || '').toLowerCase();
      if (dryRun || generationType === 'quiet' || generationType === 'impersonate') return;
      startGenerationInterval(generationType);
    });
    const ended = add('GENERATION_ENDED', () => {
      if (!active) return;
      closeGenerationInterval(now(), 'ended');
    });
    const stopped = add('GENERATION_STOPPED', () => {
      if (!active) return;
      closeGenerationInterval(now(), 'stopped');
    });
    active.streamEventTrackingAvailable = add('STREAM_TOKEN_RECEIVED', () => {
      if (!active) return;
      // Deliberately ignore the event payload (it can contain generated text).
      const time = now();
      active.streamEventCount += 1;
      if (active.firstStreamEventTime === null) active.firstStreamEventTime = time;
      active.lastStreamEventTime = time;
      const run = active.currentGenerationRun;
      if (run) {
        run.streamTokenCount += 1;
        if (run.firstStreamTokenTime === null) run.firstStreamTokenTime = time;
        run.lastStreamTokenTime = time;
      }
    });
    active.generationTrackingAvailable = started && (ended || stopped);
    if (!active.generationTrackingAvailable && !active.streamEventTrackingAvailable) clearGenerationEvents();
    return active.generationTrackingAvailable;
  }

  function clearGenerationEvents() {
    for (const cleanup of generationCleanups.splice(0)) {
      try { cleanup(); } catch {}
    }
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
        const elapsed = now() - started;
        record('observers', label, elapsed, {
          records: Array.isArray(records) ? records.length : 0,
          addedNodes,
          removedNodes,
        });
        recordActivity('observer', label, started, elapsed);
      }
    };
  }

  function measure(label, callback) {
    if (typeof callback !== 'function') throw new TypeError('Performance measure requires a callback.');
    if (!active) return callback();
    const session = active;
    const started = now();
    let result;
    try {
      result = callback();
    } catch (error) {
      const elapsed = now() - started;
      record('operations', label, elapsed);
      recordActivity('operation', label, started, elapsed);
      throw error;
    }
    const synchronousDuration = Math.max(0, now() - started);
    recordActivity('operation', label, started, synchronousDuration);
    const finish = () => { if (active === session) record('operations', label, now() - started); };
    if (result && typeof result.then === 'function') return result.then(
      value => { finish(); return value; },
      error => { finish(); throw error; },
    );
    finish();
    return result;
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
          durationMs: round(item.duration),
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

  function pushBounded(collection, item, limit, overflowKey) {
    collection.push(item);
    if (collection.length > limit) {
      collection.shift();
      active[overflowKey] += 1;
    }
  }

  function observeLongTasks() {
    try {
      const Observer = win.PerformanceObserver;
      if (typeof Observer !== 'function') return;
      if (Array.isArray(Observer.supportedEntryTypes) && !Observer.supportedEntryTypes.includes('longtask')) return;
      consumeLongTasks = list => {
        if (!active) return;
        for (const entry of list.getEntries()) {
          const duration = Math.max(0, Number(entry.duration) || 0);
          const startTime = Number(entry.startTime) || 0;
          const endTime = startTime + duration;
          const attribution = Array.from(entry.attribution || []);
          if (attribution.length) active.longTaskAttributionAvailable = true;
          active.longTaskCount += 1;
          active.longTaskDurationMs += duration;
          active.longTaskMaxDurationMs = Math.max(active.longTaskMaxDurationMs, duration);
          const duringGeneration = isDuringGeneration(startTime, endTime);
          if (duringGeneration === true) active.longTasksDuringGenerationCount += 1;
          else if (duringGeneration === false) active.longTasksOutsideGenerationCount += 1;
          const overlappingRuns = getOverlappingGenerationRuns(startTime, endTime);
          for (const run of overlappingRuns) {
            run.longTaskCount += 1;
            run.longTaskDurationMs += duration;
            run.longTaskMaxDurationMs = Math.max(run.longTaskMaxDurationMs, duration);
          }
          const id = active.nextLongTaskId++;
          const attributionDetails = attribution.map(item => ({
            containerType: safeText(item?.containerType, 32),
            containerName: safeContainerName(item?.containerName),
            containerSource: safeContainerSource(item?.containerSrc),
          }));
          pushBounded(active.longTasks, {
            id,
            offsetMs: round(startTime - active.startedAtPerformance),
            durationMs: round(duration),
            context: safeText(entry.name || 'unknown', 40),
            containerTypes: [...new Set(attributionDetails.map(item => item.containerType).filter(Boolean))],
            attribution: attributionDetails,
            generationRunIds: overlappingRuns.map(run => run.id),
            duringGeneration,
            tleActivity: summarizeOverlappingTLEActivity(startTime, endTime),
          }, MAX_LONG_TASK_DETAILS, 'longTaskDetailsDropped');
        }
      };
      longTaskObserver = new Observer(consumeLongTasks);
      longTaskObserver.observe({ type: 'longtask', buffered: false });
      active.longTaskApiAvailable = true;
    } catch {
      try { longTaskObserver?.disconnect(); } catch {}
      longTaskObserver = null;
    }
  }

  function observeLongAnimationFrames() {
    try {
      const Observer = win.PerformanceObserver;
      if (typeof Observer !== 'function') return;
      const supported = Observer.supportedEntryTypes;
      if (Array.isArray(supported) && !supported.includes('long-animation-frame')) return;
      consumeLongFrames = list => {
        if (!active) return;
        for (const entry of list.getEntries()) {
          const duration = Math.max(0, Number(entry.duration) || 0);
          const startTime = Number(entry.startTime) || 0;
          const endTime = startTime + duration;
          const renderStart = Number(entry.renderStart) || 0;
          const styleAndLayoutStart = Number(entry.styleAndLayoutStart) || 0;
          const rawScripts = Array.from(entry.scripts || []);
          const scripts = rawScripts.map(script => ({
            source: safeScriptSource(script?.sourceURL),
            function: safeFunctionName(script?.sourceFunctionName),
            invokerType: safeText(script?.invokerType || 'unknown', 40),
            invoker: safeInvoker(script?.invoker),
            durationMs: round(script?.duration),
            executionOffsetMs: round((Number(script?.executionStart) || 0) - active.startedAtPerformance),
            forcedStyleAndLayoutDurationMs: round(script?.forcedStyleAndLayoutDuration),
            pauseDurationMs: round(script?.pauseDuration),
          })).sort((a, b) => b.durationMs - a.durationMs).slice(0, 8);
          active.longAnimationFrameCount += 1;
          active.longAnimationFrameDurationMs += duration;
          active.longAnimationFrameMaxDurationMs = Math.max(active.longAnimationFrameMaxDurationMs, duration);
          const duringGeneration = isDuringGeneration(startTime, endTime);
          if (duringGeneration === true) active.longAnimationFramesDuringGenerationCount += 1;
          else if (duringGeneration === false) active.longAnimationFramesOutsideGenerationCount += 1;
          const overlappingRuns = getOverlappingGenerationRuns(startTime, endTime);
          for (const run of overlappingRuns) {
            run.longAnimationFrameCount += 1;
            run.longAnimationFrameDurationMs += duration;
            run.longAnimationFrameMaxDurationMs = Math.max(run.longAnimationFrameMaxDurationMs, duration);
          }
          const id = active.nextLongAnimationFrameId++;
          const renderDurationMs = renderStart > 0 ? round(endTime - renderStart) : 0;
          const styleAndLayoutDurationMs = styleAndLayoutStart > 0 ? round(endTime - styleAndLayoutStart) : 0;
          pushBounded(active.longAnimationFrames, {
            id,
            offsetMs: round(startTime - active.startedAtPerformance),
            durationMs: round(duration),
            blockingDurationMs: round(entry.blockingDuration),
            renderDurationMs,
            styleAndLayoutDurationMs,
            attributedScriptDurationMs: round(rawScripts.reduce((sum, script) => sum + (Math.max(0, Number(script?.duration) || 0)), 0)),
            scriptDetailsDropped: Math.max(0, rawScripts.length - scripts.length),
            workHint: scripts.length ? 'javascript-attribution-present'
              : (renderDurationMs > 0 ? 'render-phase-without-script-attribution' : 'no-script-attribution'),
            generationRunIds: overlappingRuns.map(run => run.id),
            duringGeneration,
            scripts,
            tleActivity: summarizeOverlappingTLEActivity(startTime, endTime),
          }, MAX_LONG_ANIMATION_FRAMES, 'longAnimationFrameDetailsDropped');
        }
      };
      longAnimationFrameObserver = new Observer(consumeLongFrames);
      longAnimationFrameObserver.observe({ type: 'long-animation-frame', buffered: false });
      active.longAnimationFrameApiAvailable = true;
    } catch {
      try { longAnimationFrameObserver?.disconnect(); } catch {}
      longAnimationFrameObserver = null;
    }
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
      tleActivity: [],
      tleActivityCursor: 0,
      tleActivityDroppedCount: 0,
      longTaskCount: 0,
      longTaskDurationMs: 0,
      longTaskMaxDurationMs: 0,
      longTaskApiAvailable: false,
      longTaskAttributionAvailable: false,
      longTasks: [],
      longTaskDetailsDropped: 0,
      longTasksDuringGenerationCount: 0,
      longTasksOutsideGenerationCount: 0,
      longAnimationFrameApiAvailable: false,
      longAnimationFrameCount: 0,
      longAnimationFrameDurationMs: 0,
      longAnimationFrameMaxDurationMs: 0,
      longAnimationFrames: [],
      longAnimationFrameDetailsDropped: 0,
      longAnimationFramesDuringGenerationCount: 0,
      longAnimationFramesOutsideGenerationCount: 0,
      generationTrackingAvailable: false,
      generationStartTime: null,
      generationIntervals: [],
      generationRuns: [],
      generationRunDetailsDropped: 0,
      currentGenerationRun: null,
      nextGenerationRunId: 1,
      nextLongTaskId: 1,
      nextLongAnimationFrameId: 1,
      generationDurationMs: 0,
      streamEventTrackingAvailable: false,
      streamEventCount: 0,
      firstStreamEventTime: null,
      lastStreamEventTime: null,
      generationStartedCount: 0,
      generationEndedCount: 0,
    };
    bindGenerationEvents();
    observeLongTasks();
    observeLongAnimationFrames();
    return snapshot();
  }

  function summarize(collection) {
    return Object.entries(collection || {}).map(([label, row]) => ({
      label,
      calls: row.calls,
      totalDurationMs: round(row.totalDurationMs),
      averageDurationMs: row.calls ? round(row.totalDurationMs / row.calls) : 0,
      maxDurationMs: round(row.maxDurationMs),
      records: row.records,
      addedNodes: row.addedNodes,
      removedNodes: row.removedNodes,
    })).sort((a, b) => b.totalDurationMs - a.totalDurationMs);
  }

  function summarizeGeneration(session, endTime) {
    const totalDurationMs = session.generationDurationMs;
    const runs = session.generationRuns.map(run => {
      const runEnd = run.endTime === null ? endTime : run.endTime;
      const longTaskIds = session.longTasks
        .filter(item => item.generationRunIds?.includes(run.id))
        .map(item => item.id);
      const longAnimationFrameIds = session.longAnimationFrames
        .filter(item => item.generationRunIds?.includes(run.id))
        .map(item => item.id);
      return {
        id: run.id,
        generationType: run.generationType,
        startOffsetMs: round(run.startTime - session.startedAtPerformance),
        endOffsetMs: run.endTime === null ? null : round(runEnd - session.startedAtPerformance),
        durationMs: round(Math.max(0, runEnd - run.startTime)),
        completed: run.endReason === 'ended' || run.endReason === 'stopped',
        endReason: run.endReason || 'sample-stopped',
        streamTokenEventCount: run.streamTokenCount,
        streamTokenEventsObserved: run.streamTokenCount > 0,
        streamingEvidence: !session.streamEventTrackingAvailable ? 'unavailable'
          : (run.streamTokenCount > 0 ? 'stream-token-events-observed' : 'no-stream-token-events-observed'),
        firstStreamTokenOffsetMs: run.firstStreamTokenTime === null ? null : round(run.firstStreamTokenTime - session.startedAtPerformance),
        lastStreamTokenOffsetMs: run.lastStreamTokenTime === null ? null : round(run.lastStreamTokenTime - session.startedAtPerformance),
        longTaskCount: run.longTaskCount,
        longTaskDurationMs: round(run.longTaskDurationMs),
        longTaskMaxDurationMs: round(run.longTaskMaxDurationMs),
        longTaskDetailIds: longTaskIds,
        longAnimationFrameCount: run.longAnimationFrameCount,
        longAnimationFrameDurationMs: round(run.longAnimationFrameDurationMs),
        longAnimationFrameMaxDurationMs: round(run.longAnimationFrameMaxDurationMs),
        longAnimationFrameDetailIds: longAnimationFrameIds,
      };
    });
    const duringLongTasks = session.longTasksDuringGenerationCount;
    const outsideLongTasks = session.longTasksOutsideGenerationCount;
    const duringFrames = session.longAnimationFramesDuringGenerationCount;
    const outsideFrames = session.longAnimationFramesOutsideGenerationCount;
    return {
      eventTrackingAvailable: session.generationTrackingAvailable,
      generationEventsObserved: session.generationStartedCount > 0,
      startedCount: session.generationStartedCount,
      endedCount: session.generationEndedCount,
      activeDurationMs: round(totalDurationMs),
      streamEventTrackingAvailable: session.streamEventTrackingAvailable,
      streamEventCount: session.streamEventCount,
      firstStreamEventOffsetMs: session.firstStreamEventTime === null ? null : round(session.firstStreamEventTime - session.startedAtPerformance),
      lastStreamEventOffsetMs: session.lastStreamEventTime === null ? null : round(session.lastStreamEventTime - session.startedAtPerformance),
      longTasksDuringGeneration: duringLongTasks,
      longTasksOutsideGeneration: outsideLongTasks,
      longTasksGenerationUnknown: session.longTaskCount - duringLongTasks - outsideLongTasks,
      longAnimationFramesDuringGeneration: duringFrames,
      longAnimationFramesOutsideGeneration: outsideFrames,
      longAnimationFramesGenerationUnknown: session.longAnimationFrameCount - duringFrames - outsideFrames,
      generationRunDetailsDropped: session.generationRunDetailsDropped,
      runs,
      sampleAssessment: {
        generationEventsAvailable: session.generationTrackingAvailable,
        generationEventsObserved: session.generationStartedCount > 0,
        generationRunCount: session.generationStartedCount,
        singleGenerationSample: session.generationStartedCount === 1,
        streamEventTrackingAvailable: session.streamEventTrackingAvailable,
        streamingEvidence: runs.length === 1 ? runs[0].streamingEvidence : 'per-generation-in-runs',
        longTaskApiAvailable: session.longTaskApiAvailable,
        longAnimationFrameApiAvailable: session.longAnimationFrameApiAvailable,
        scriptAttributionAvailable: session.longAnimationFrameApiAvailable && session.longAnimationFrameCount > 0,
        suitableForSingleRunComparison: session.generationTrackingAvailable
          && session.generationStartedCount === 1
          && (session.longTaskApiAvailable || session.longAnimationFrameApiAvailable),
      },
      classificationNote: '流式证据来自 STREAM_TOKEN_RECEIVED 事件；未观察到事件不等于已证明关闭流式。生成重叠只表示时间关系，不证明因果。',
    };
  }

  function snapshot() {
    if (!active) return { active: false };
    return {
      active: true,
      startedAt: active.startedAt,
      elapsedMs: Math.round(Math.max(0, now() - active.startedAtPerformance)),
      longTaskApiAvailable: active.longTaskApiAvailable,
      longAnimationFrameApiAvailable: active.longAnimationFrameApiAvailable,
      generationTrackingAvailable: active.generationTrackingAvailable,
      longTaskCount: active.longTaskCount,
      longTaskDurationMs: round(active.longTaskDurationMs),
      longAnimationFrameCount: active.longAnimationFrameCount,
      observerCount: Object.values(active.observers).reduce((sum, row) => sum + row.calls, 0),
      operationCount: Object.values(active.operations).reduce((sum, row) => sum + row.calls, 0),
    };
  }

  function stop() {
    if (!active) return null;
    const session = active;
    const stoppedAt = new Date().toISOString();
    const stoppedAtPerformance = now();
    // Drain completed entries queued before stop; do not lose the last long task.
    for (const [observer, consume] of [[longTaskObserver, consumeLongTasks], [longAnimationFrameObserver, consumeLongFrames]]) {
      try {
        const entries = observer?.takeRecords?.() || [];
        if (entries.length && consume) consume({ getEntries: () => entries });
      } catch {}
    }
    consumeLongTasks = null;
    consumeLongFrames = null;
    // Close a generation interrupted by stopping the sample, preserving its partial interval.
    if (session.generationStartTime !== null) closeGenerationInterval(stoppedAtPerformance, 'sample-stopped');
    const generation = summarizeGeneration(session, stoppedAtPerformance);
    clearGenerationEvents();
    try { longTaskObserver?.disconnect(); } catch {}
    try { longAnimationFrameObserver?.disconnect(); } catch {}
    longTaskObserver = null;
    longAnimationFrameObserver = null;
    const memoryAfter = readMemory();
    const resources = getResources(session.startedAtPerformance);
    const report = {
      reportType: 'Tavern Layout Engine Performance Sample',
      reportVersion: 2,
      startedAt: session.startedAt,
      stoppedAt,
      sampleDurationMs: round(Math.max(0, stoppedAtPerformance - session.startedAtPerformance)),
      privacy: {
        collected: [
          '采样期间 TLE 标记的观察器回调次数与耗时',
          '显式测量的 TLE 操作耗时（异步操作同时保留总等待耗时）',
          '浏览器 Long Task 单次记录、时间位置及可用的容器类型/名称/来源路径',
          '浏览器支持时的 Long Animation Frame 脚本来源、函数名称、执行耗时及布局耗时',
          '每次生成独立的起止时间、流式 token 事件证据及其重叠的长任务/长帧 ID',
          'TLE 同步回调/操作与长任务时间窗的重叠统计',
          '酒馆生成事件时间窗、流式事件次数及首尾时间（不读取事件内容）',
          '浏览器可用时的 JS Heap 前后快照',
          'TLE 相关资源的路径、加载耗时与字节数',
        ],
        excluded: [
          '聊天正文、消息内容、角色卡、世界书正文、提示词',
          '输入框内容、表单值、API Key、令牌、Cookie、密码',
          '资源 URL 查询参数与片段、浏览器扩展 ID、本地文件完整路径',
          '任意 DOM 文本或 HTML',
        ],
      },
      runtime: {
        longTaskApiAvailable: session.longTaskApiAvailable,
        longTaskAttributionAvailable: session.longTaskAttributionAvailable,
        longTaskCount: session.longTaskCount,
        longTaskDurationMs: round(session.longTaskDurationMs),
        longTaskMaxDurationMs: round(session.longTaskMaxDurationMs),
        longTaskDetailsCount: session.longTasks.length,
        longTaskDetailsDropped: session.longTaskDetailsDropped,
        longAnimationFrameApiAvailable: session.longAnimationFrameApiAvailable,
        longAnimationFrameCount: session.longAnimationFrameCount,
        longAnimationFrameDurationMs: round(session.longAnimationFrameDurationMs),
        longAnimationFrameMaxDurationMs: round(session.longAnimationFrameMaxDurationMs),
        longAnimationFrameDetailsCount: session.longAnimationFrames.length,
        longAnimationFrameDetailsDropped: session.longAnimationFrameDetailsDropped,
        generationTrackingAvailable: session.generationTrackingAvailable,
        tleActivityDetailsDropped: session.tleActivityDroppedCount,
        memoryBefore: session.memoryBefore,
        memoryAfter,
        memoryDeltaBytes: session.memoryBefore && memoryAfter
          ? memoryAfter.usedJSHeapSize - session.memoryBefore.usedJSHeapSize : null,
      },
      generation,
      longTasks: session.longTasks,
      longAnimationFrames: session.longAnimationFrames,
      observers: summarize(session.observers),
      operations: summarize(session.operations),
      resources,
      navigation: navigationTiming(),
      notes: [
        '采样为用户主动开始/停止；未使用 setInterval、持续 requestAnimationFrame 或额外 DOM 轮询。',
        'Long Tasks API 通常只能提供任务耗时和浏览上下文归因，不能单独识别具体 JS 函数。',
        'Long Animation Frames API 仅在浏览器支持时提供脚本级归因；缺少脚本条目不等于没有 JavaScript 工作。',
        '每份对比报告建议只包含一次目标生成；多次生成会分别列入 generation.runs。',
        '流式判断只报告是否观察到 STREAM_TOKEN_RECEIVED 事件；零事件不能单独证明关闭流式。',
        '生成期间标记只表示时间重叠；采样前已开始的生成可能未被记录。流式事件次数不是生成字数或原因证明。',
        'TLE 活动重叠只统计已接入包装器的同步回调/操作，不代表页面全部 JavaScript。',
        '异步 TLE 操作的等待耗时不计入同步活动重叠，避免把 IndexedDB 等待误判为主线程执行。',
        '长任务与长动画帧是不同观测口径，可能重叠，不应将两者耗时相加。',
        '脚本来源仅保留有限的 JS 文件路径，不含域名、查询参数、片段、扩展 ID、本地文件完整路径或原始 DOM 调用入口。',
        'Long Task、Long Animation Frame、生成事件和 JS Heap 的可用性取决于浏览器及宿主。',
        '资源列表仅保留 TLE 相关路径，不包含 URL 查询参数。',
      ],
    };
    active = null;
    return report;
  }

  function destroy() {
    const report = stop();
    try { longTaskObserver?.disconnect(); } catch {}
    try { longAnimationFrameObserver?.disconnect(); } catch {}
    longTaskObserver = null;
    longAnimationFrameObserver = null;
    clearGenerationEvents();
    active = null;
    return report;
  }

  return Object.freeze({ start, stop, snapshot, wrapObserver, measure, destroy, isActive: () => Boolean(active) });
}
