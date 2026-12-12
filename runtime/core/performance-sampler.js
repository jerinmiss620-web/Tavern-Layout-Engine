export function createTLEPerformanceSampler(hostWindow, getCoreVersion = () => null) {
  const win = hostWindow || {};
  const perf = win.performance || null;
  let active = null;
  let longTaskObserver = null;
  let longAnimationFrameObserver = null;
  let generationCleanups = [];
  let consumeLongTasks = null;
  let consumeLongFrames = null;
  const verifiedModuleSources = new Map();

  const MAX_LONG_TASK_DETAILS = 200;
  const MAX_LONG_ANIMATION_FRAMES = 200;
  const MAX_TLE_ACTIVITY = 3000;
  const MAX_GENERATION_INTERVALS = 200;
  const MAX_GENERATION_SESSIONS = 100;
  const MAX_SOURCE_IDENTITIES = 256;
  const MAX_RANK_ROWS = 512;
  const MAX_WORST_DETAILS = 20;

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

  // Only the verified TLE module loader registers its own Blob sources.
  function registerVerifiedModuleSource(url, id, version) {
    if (typeof url !== 'string' || !url.startsWith('blob:') || url.length > 2048 || !/^[a-z0-9][a-z0-9._-]{0,99}$/i.test(id) || !/^\d+\.\d+\.\d+$/.test(version)) return;
    if (verifiedModuleSources.size >= 256 && !verifiedModuleSources.has(url)) verifiedModuleSources.delete(verifiedModuleSources.keys().next().value);
    verifiedModuleSources.set(url, { moduleId: id, moduleVersion: version });
  }

  // Raw identifiers are private, bounded, sample-local and never serialized.
  function identifySource(value) {
    const raw = String(value || '');
    if (!raw) return { id: 'unavailable', source: '', owner: 'unknown', evidence: 'source-not-exposed' };
    const key = (/^https?:/i.test(raw) ? raw.split(/[?#]/, 1)[0] : raw).slice(0, 2048);
    const known = active.sourceIdentities.get(key);
    if (known) return known;
    if (active.sourceIdentities.size >= MAX_SOURCE_IDENTITIES) {
      active.sourceIdentityOverflow += 1;
      return { id: 'overflow', source: '[source-limit]', owner: 'unknown', evidence: 'identity-limit' };
    }
    const verified = verifiedModuleSources.get(raw);
    let source = safeScriptSource(raw);
    let owner = 'unknown', evidence = 'unresolved';
    try {
      const url = new URL(raw, win.location?.href);
      const path = url.pathname || '';
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        const sameOrigin = Boolean(url.origin && url.origin === new URL(win.location?.href).origin);
        if (/(?:^|\/)jerinmiss620-web\/Tavern-Layout-Engine(?:@[^/]+)?\//i.test(path) &&
            /^(?:raw\.githubusercontent\.com|cdn\.jsdelivr\.net|github\.com)$/i.test(url.hostname || '')) {
          owner = 'tle-repository'; evidence = 'repository-path';
        } else if (sameOrigin && /\/third-party\/JS-Slash-Runner\//i.test(path)) {
          owner = 'tavern-helper'; evidence = 'same-origin-helper-path';
        } else if (sameOrigin && /\/(?:extensions\/third-party|third-party|lighttavern\/modules)\//i.test(path)) {
          owner = 'extension'; evidence = 'same-origin-extension-path';
        } else if (sameOrigin && /^(?:\/scripts\/|\/lib\/|\/script\.js$|\/lib\.js$)/i.test(path)) {
          owner = 'host-or-library'; evidence = 'same-origin-host-path';
        } else { owner = 'web-script'; evidence = 'url-path-only'; }
      } else if (url.protocol === 'blob:') { evidence = 'opaque-blob-identity'; }
      else if (/extension:$/.test(url.protocol)) { owner = 'browser-extension'; evidence = 'extension-protocol'; }
    } catch {}
    if (verified) { source = '[TLE module] ' + verified.moduleId; owner = 'tle-module'; evidence = 'verified-loader-registration'; }
    const identity = { id: 's' + (active.sourceIdentities.size + 1), source, owner, evidence, ...(verified || {}) };
    active.sourceIdentities.set(key, identity);
    return identity;
  }

  function sourcePosition(script, key) {
    const value = script?.[key];
    return Number.isInteger(value) && value >= 0 ? value : null;
  }

  function addRank(map, key, meta, duration, forced = 0, pause = 0, during = null) {
    let row = map.get(key);
    if (!row) {
      if (map.size >= MAX_RANK_ROWS) {
        key = '[overflow]';
        row = map.get(key);
        meta = { label: '[overflow]', evidence: 'rank-limit' };
      }
      if (!row) {
        row = { ...meta, calls: 0, totalDurationMs: 0, maxDurationMs: 0, forcedStyleAndLayoutMs: 0, pauseMs: 0,
          duringGenerationMs: 0, outsideGenerationMs: 0, unknownGenerationMs: 0 };
        map.set(key, row);
      }
    }
    row.calls += 1;
    row.totalDurationMs += duration;
    row.maxDurationMs = Math.max(row.maxDurationMs, duration);
    row.forcedStyleAndLayoutMs += forced;
    row.pauseMs += pause;
    row[during === true ? 'duringGenerationMs' : during === false ? 'outsideGenerationMs' : 'unknownGenerationMs'] += duration;
  }

  function rankRows(map, resolved) {
    return Array.from(map.values(), row => ({
      ...row,
      totalDurationMs: round(row.totalDurationMs), maxDurationMs: round(row.maxDurationMs),
      forcedStyleAndLayoutMs: round(row.forcedStyleAndLayoutMs), pauseMs: round(row.pauseMs),
      duringGenerationMs: round(row.duringGenerationMs),
      outsideGenerationMs: round(row.outsideGenerationMs + (resolved ? row.unknownGenerationMs : 0)),
      unknownGenerationMs: round(resolved ? 0 : row.unknownGenerationMs),
    })).sort((a, b) => b.totalDurationMs - a.totalDurationMs);
  }

  function worstCandidate(rows, duration) {
    return rows.length < MAX_WORST_DETAILS || duration > rows[rows.length - 1].durationMs;
  }

  function retainWorst(rows, item) {
    rows.push(item);
    rows.sort((a, b) => b.durationMs - a.durationMs);
    if (rows.length > MAX_WORST_DETAILS) rows.pop();
  }

  function aggregateFrame(entry, during, keepScripts) {
    const started = now();
    const scripts = [];
    let attributed = 0, count = 0;
    for (const script of entry.scripts || []) {
      const identity = identifySource(script?.sourceURL);
      const fn = safeFunctionName(script?.sourceFunctionName);
      const position = sourcePosition(script, 'sourceCharPosition');
      const line = sourcePosition(script, 'sourceLineNumber');
      const column = sourcePosition(script, 'sourceColumnNumber');
      const invokerType = safeText(script?.invokerType || 'unknown', 40);
      const invoker = safeInvoker(script?.invoker);
      const duration = Math.max(0, Number(script?.duration) || 0);
      const forced = Math.max(0, Number(script?.forcedStyleAndLayoutDuration) || 0);
      const pause = Math.max(0, Number(script?.pauseDuration) || 0);
      const meta = { sourceId: identity.id, source: identity.source, owner: identity.owner, evidence: identity.evidence, ...(identity.moduleId ? { moduleId: identity.moduleId, moduleVersion: identity.moduleVersion } : {}) };
      const functionMeta = { ...meta, function: fn, sourceCharPosition: position, sourceLineNumber: line, sourceColumnNumber: column };
      const functionKey = JSON.stringify([identity.id, fn, position, line, column]);
      addRank(active.sourceRanks, identity.id, meta, duration, forced, pause, during);
      addRank(active.ownerRanks, identity.owner, { owner: identity.owner }, duration, forced, pause, during);
      addRank(active.functionRanks, functionKey, functionMeta, duration, forced, pause, during);
      addRank(active.invokerRanks, JSON.stringify([identity.id, invokerType, invoker]), { ...meta, invokerType, invoker }, duration, forced, pause, during);
      attributed += duration; count += 1;
      active.attributionScriptCount += 1;
      active.attributionForcedLayoutMs += forced;
      active.attributionPauseMs += pause;
      if (keepScripts && (scripts.length < 8 || duration > scripts[scripts.length - 1].durationMs)) {
        scripts.push({ ...functionMeta, invokerType, invoker, durationMs: round(duration),
          executionOffsetMs: round((Number(script?.executionStart) || 0) - active.startedAtPerformance),
          forcedStyleAndLayoutDurationMs: round(forced), pauseDurationMs: round(pause) });
        scripts.sort((a, b) => b.durationMs - a.durationMs);
        if (scripts.length > 8) scripts.pop();
      }
    }
    active.attributionFramesProcessed += 1;
    if (count) active.attributionFramesWithScripts += 1;
    else active.attributionFramesWithoutScripts += 1;
    active.attributionScriptDurationMs += attributed;
    const renderStart = Number(entry.renderStart) || 0;
    const layoutStart = Number(entry.styleAndLayoutStart) || 0;
    const end = (Number(entry.startTime) || 0) + Math.max(0, Number(entry.duration) || 0);
    const render = renderStart > 0 ? Math.max(0, end - renderStart) : 0;
    const layout = layoutStart > 0 ? Math.max(0, end - layoutStart) : 0;
    active.attributionRenderMs += render;
    active.attributionLayoutMs += layout;
    active.attributionBlockingMs += Math.max(0, Number(entry.blockingDuration) || 0);
    active.attributionProcessingMs += Math.max(0, now() - started);
    return { scripts, count, attributed, render, layout };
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
    addRank(active.tleSyncRanks, kind + ':' + String(label || 'unnamed'), { kind, label: String(label || 'unnamed').slice(0, 100) }, elapsed, 0, 0,
      isDuringGeneration(Number(startTime) || 0, (Number(startTime) || 0) + elapsed));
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
    active.overlapAnalysisCalls += 1;
    const groups = Object.create(null);
    for (const item of active.tleActivity) {
      active.overlapActivityEntriesInspected += 1;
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
    // A successful listener subscription is not proof that a generation event
    // was actually received. Until the first real start event, classify as unknown.
    if (!active?.generationEventSubscriptionAvailable || active.generationStartedCount === 0) return null;
    for (const interval of active.generationIntervals) {
      if (interval.startTime < endTime && interval.endTime > startTime) return true;
    }
    if (active.generationStartTime !== null) {
      return active.generationStartTime < endTime && now() > startTime;
    }
    return false;
  }

  function closeGenerationInterval(endTime, completion = 'ended') {
    if (!active || active.generationStartTime === null) return;
    const startTime = active.generationStartTime;
    const end = Math.max(startTime, Number(endTime) || startTime);
    active.generationDurationMs += end - startTime;
    active.generationIntervals.push({ startTime, endTime: end });
    if (active.generationIntervals.length > MAX_GENERATION_INTERVALS) active.generationIntervals.shift();

    const current = active.currentGenerationSession;
    if (current) {
      current.endOffsetMs = round(end - active.startedAtPerformance);
      current.durationMs = round(end - startTime);
      current.completion = completion;
      active.generationSessions.push(current);
      if (active.generationSessions.length > MAX_GENERATION_SESSIONS) {
        active.generationSessions.shift();
        active.generationSessionsDropped += 1;
      }
    }

    active.generationStartTime = null;
    active.currentGenerationSession = null;
    if (completion === 'ended') active.generationEndedCount += 1;
    else if (completion === 'stopped') active.generationStoppedCount += 1;
    else active.generationInterruptedCount += 1;
  }

  function startGenerationInterval(type, dryRun) {
    if (!active) return;
    const generationType = String(type || 'unknown').toLowerCase();
    if (dryRun || generationType === 'quiet' || generationType === 'impersonate') return;
    const startTime = now();
    if (active.generationStartTime !== null) closeGenerationInterval(startTime, 'superseded');
    active.generationStartTime = startTime;
    active.generationStartedCount += 1;
    active.currentGenerationSession = {
      index: active.generationStartedCount,
      generationType: safeText(generationType, 32),
      startOffsetMs: round(startTime - active.startedAtPerformance),
      endOffsetMs: null,
      durationMs: null,
      streamEventCount: 0,
      firstStreamEventOffsetMs: null,
      lastStreamEventOffsetMs: null,
      completion: 'in-progress',
    };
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
      startGenerationInterval(type, dryRun);
    });
    const ended = add('GENERATION_ENDED', () => {
      if (active) closeGenerationInterval(now(), 'ended');
    });
    const stopped = add('GENERATION_STOPPED', () => {
      if (active) closeGenerationInterval(now(), 'stopped');
    });
    active.streamEventTrackingAvailable = add('STREAM_TOKEN_RECEIVED', () => {
      if (!active) return;
      // Deliberately ignore the event payload (it can contain generated text).
      const time = now();
      active.streamEventCount += 1;
      if (active.firstStreamEventTime === null) active.firstStreamEventTime = time;
      active.lastStreamEventTime = time;
      const current = active.currentGenerationSession;
      if (current) {
        current.streamEventCount += 1;
        if (current.firstStreamEventOffsetMs === null) current.firstStreamEventOffsetMs = round(time - active.startedAtPerformance);
        current.lastStreamEventOffsetMs = round(time - active.startedAtPerformance);
      } else {
        active.streamEventsOutsideGenerationCount += 1;
      }
    });
    active.generationEventSubscriptionAvailable = started && (ended || stopped);
    active.generationTrackingAvailable = active.generationEventSubscriptionAvailable;
    if (!active.generationEventSubscriptionAvailable && !active.streamEventTrackingAvailable) clearGenerationEvents();
    return active.generationEventSubscriptionAvailable;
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

  function wrapCallback(label, callback) {
    return function tleMeasuredCallback(...args) {
      if (!active) return callback.apply(this, args);
      return measure(label, () => callback.apply(this, args));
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
        const processingSession = active, processingStart = now();
        try {
        for (const entry of list.getEntries()) {
          const duration = Math.max(0, Number(entry.duration) || 0);
          const startTime = Number(entry.startTime) || 0;
          const endTime = startTime + duration;
          if (entry.attribution?.length) active.longTaskAttributionAvailable = true;
          active.longTaskCount += 1;
          active.longTaskDurationMs += duration;
          active.longTaskMaxDurationMs = Math.max(active.longTaskMaxDurationMs, duration);
          const duringGeneration = isDuringGeneration(startTime, endTime);
          if (duringGeneration === true) {
            active.longTasksDuringGenerationCount += 1;
            active.longTaskDurationDuringGenerationMs += duration;
          } else if (duringGeneration === false) {
            active.longTasksOutsideGenerationCount += 1;
            active.longTaskDurationOutsideGenerationMs += duration;
          }

          const taskContext = safeText(entry.name || 'unknown', 40);
          addRank(active.taskContextRanks, taskContext, { context: taskContext }, duration, 0, 0, duringGeneration);
          if (worstCandidate(active.worstTasks, duration)) retainWorst(active.worstTasks, { offsetMs: round(startTime - active.startedAtPerformance), durationMs: round(duration), context: taskContext, duringGeneration });

          // Detail generation and its O(activity-count) overlap scan stop at the
          // report cap. Aggregate counts/durations continue for every entry.
          if (active.longTasks.length >= MAX_LONG_TASK_DETAILS) {
            active.longTaskDetailsDropped += 1;
            continue;
          }
          const attribution = Array.from(entry.attribution || []);
          pushBounded(active.longTasks, {
            offsetMs: round(startTime - active.startedAtPerformance),
            durationMs: round(duration),
            context: safeText(entry.name || 'unknown', 40),
            containerTypes: [...new Set(attribution.map(item => safeText(item?.containerType, 32)).filter(Boolean))],
            duringGeneration,
            tleActivity: summarizeOverlappingTLEActivity(startTime, endTime),
          }, MAX_LONG_TASK_DETAILS, 'longTaskDetailsDropped');
        }
        } finally { processingSession.longTaskObserverProcessingMs += Math.max(0, now() - processingStart); }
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
        const processingSession = active, processingStart = now();
        try {
        for (const entry of list.getEntries()) {
          const duration = Math.max(0, Number(entry.duration) || 0);
          const startTime = Number(entry.startTime) || 0;
          const endTime = startTime + duration;
          active.longAnimationFrameCount += 1;
          active.longAnimationFrameDurationMs += duration;
          active.longAnimationFrameMaxDurationMs = Math.max(active.longAnimationFrameMaxDurationMs, duration);
          const duringGeneration = isDuringGeneration(startTime, endTime);
          if (duringGeneration === true) {
            active.longAnimationFramesDuringGenerationCount += 1;
            active.longAnimationFrameDurationDuringGenerationMs += duration;
          } else if (duringGeneration === false) {
            active.longAnimationFramesOutsideGenerationCount += 1;
            active.longAnimationFrameDurationOutsideGenerationMs += duration;
          }

          // All delivered frames contribute to bounded aggregate rankings, even
          // after the detailed trace reaches its cap. Expensive overlap scans
          // remain limited to the original detail budget.
          const retainDetail = active.longAnimationFrames.length < MAX_LONG_ANIMATION_FRAMES;
          const retainWorstDetail = worstCandidate(active.worstFrames, duration);
          const data = aggregateFrame(entry, duringGeneration, retainDetail || retainWorstDetail);
          if (!retainDetail) active.longAnimationFrameDetailsDropped += 1;
          if (!retainDetail && !retainWorstDetail) continue;
          const detail = {
            offsetMs: round(startTime - active.startedAtPerformance),
            durationMs: round(duration),
            blockingDurationMs: round(entry.blockingDuration),
            renderDurationMs: round(data.render),
            styleAndLayoutDurationMs: round(data.layout),
            attributedScriptDurationMs: round(data.attributed),
            scriptDetailsDropped: Math.max(0, data.count - data.scripts.length),
            workHint: data.count ? 'javascript-attribution-present'
              : (data.render > 0 ? 'render-phase-without-script-attribution' : 'no-script-attribution'),
            duringGeneration,
            scripts: data.scripts,
          };
          if (retainWorstDetail) retainWorst(active.worstFrames, detail);
          if (retainDetail) active.longAnimationFrames.push({
            ...detail,
            tleActivity: summarizeOverlappingTLEActivity(startTime, endTime),
          });
        }
        } finally { processingSession.longFrameObserverProcessingMs += Math.max(0, now() - processingStart); }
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
      sourceIdentities: new Map(), sourceIdentityOverflow: 0,
      sourceRanks: new Map(), ownerRanks: new Map(), functionRanks: new Map(), invokerRanks: new Map(),
      taskContextRanks: new Map(), tleSyncRanks: new Map(), worstTasks: [], worstFrames: [],
      attributionFramesProcessed: 0, attributionFramesWithScripts: 0, attributionFramesWithoutScripts: 0,
      attributionScriptCount: 0, attributionScriptDurationMs: 0, attributionForcedLayoutMs: 0,
      attributionPauseMs: 0, attributionRenderMs: 0, attributionLayoutMs: 0, attributionBlockingMs: 0, attributionProcessingMs: 0,
      longTaskObserverProcessingMs: 0, longFrameObserverProcessingMs: 0,
      tleActivity: [],
      tleActivityCursor: 0,
      tleActivityDroppedCount: 0,
      overlapAnalysisCalls: 0,
      overlapActivityEntriesInspected: 0,
      longTaskCount: 0,
      longTaskDurationMs: 0,
      longTaskMaxDurationMs: 0,
      longTaskDurationDuringGenerationMs: 0,
      longTaskDurationOutsideGenerationMs: 0,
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
      longAnimationFrameDurationDuringGenerationMs: 0,
      longAnimationFrameDurationOutsideGenerationMs: 0,
      longAnimationFrames: [],
      longAnimationFrameDetailsDropped: 0,
      longAnimationFramesDuringGenerationCount: 0,
      longAnimationFramesOutsideGenerationCount: 0,
      generationTrackingAvailable: false,
      generationEventSubscriptionAvailable: false,
      generationStartTime: null,
      currentGenerationSession: null,
      generationIntervals: [],
      generationSessions: [],
      generationSessionsDropped: 0,
      generationDurationMs: 0,
      generationStoppedCount: 0,
      generationInterruptedCount: 0,
      streamEventsOutsideGenerationCount: 0,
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

  function summarizeGeneration(session) {
    const totalDurationMs = session.generationDurationMs;
    const duringLongTasks = session.longTasksDuringGenerationCount;
    const rawOutsideLongTasks = session.longTasksOutsideGenerationCount;
    const rawUnknownLongTasks = Math.max(0, session.longTaskCount - duringLongTasks - rawOutsideLongTasks);
    const duringFrames = session.longAnimationFramesDuringGenerationCount;
    const rawOutsideFrames = session.longAnimationFramesOutsideGenerationCount;
    const rawUnknownFrames = Math.max(0, session.longAnimationFrameCount - duringFrames - rawOutsideFrames);

    // Before the first real GENERATION_STARTED event, entries are temporarily
    // unknown. Once a generation is observed, those earlier completed entries
    // are known to be outside generation and can be resolved retroactively.
    // If no generation event is ever observed, keep them unknown.
    const preGenerationResolved = session.generationStartedCount > 0;
    const outsideLongTasks = rawOutsideLongTasks + (preGenerationResolved ? rawUnknownLongTasks : 0);
    const unknownLongTasks = preGenerationResolved ? 0 : rawUnknownLongTasks;
    const unknownLongTaskDurationMs = Math.max(0,
      session.longTaskDurationMs - session.longTaskDurationDuringGenerationMs - session.longTaskDurationOutsideGenerationMs);
    const outsideLongTaskDurationMs = session.longTaskDurationOutsideGenerationMs
      + (preGenerationResolved ? unknownLongTaskDurationMs : 0);
    const outsideFrames = rawOutsideFrames + (preGenerationResolved ? rawUnknownFrames : 0);
    const unknownFrames = preGenerationResolved ? 0 : rawUnknownFrames;
    const unknownFrameDurationMs = Math.max(0,
      session.longAnimationFrameDurationMs - session.longAnimationFrameDurationDuringGenerationMs - session.longAnimationFrameDurationOutsideGenerationMs);
    const outsideFrameDurationMs = session.longAnimationFrameDurationOutsideGenerationMs
      + (preGenerationResolved ? unknownFrameDurationMs : 0);

    const sessions = session.generationSessions.map(item => ({
      ...item,
      streamEvidence: item.streamEventCount > 0 ? 'stream-events-observed'
        : (session.streamEventTrackingAvailable ? 'no-stream-events-observed' : 'tracking-unavailable'),
    }));
    const streamingObserved = sessions.filter(item => item.streamEventCount > 0).length;
    const noStreamObserved = sessions.filter(item => item.streamEventCount === 0 && session.streamEventTrackingAvailable).length;
    const streamUnknown = sessions.filter(item => !session.streamEventTrackingAvailable).length;
    const streamingStatus = !session.streamEventTrackingAvailable ? 'tracking-unavailable'
      : !sessions.length ? 'no-generation-observed'
      : streamingObserved > 0 ? 'stream-events-observed'
      : 'no-stream-events-observed';
    return {
      eventSubscriptionAvailable: session.generationEventSubscriptionAvailable,
      eventsObserved: preGenerationResolved,
      preGenerationEventsReclassifiedAsOutside: preGenerationResolved,
      startedCount: session.generationStartedCount,
      endedCount: session.generationEndedCount,
      stoppedCount: session.generationStoppedCount,
      interruptedCount: session.generationInterruptedCount,
      activeDurationMs: round(totalDurationMs),
      sessions,
      sessionsDropped: session.generationSessionsDropped,
      streamEventTrackingAvailable: session.streamEventTrackingAvailable,
      streamEventCount: session.streamEventCount,
      streamEventsOutsideGenerationCount: session.streamEventsOutsideGenerationCount,
      firstStreamEventOffsetMs: session.firstStreamEventTime === null ? null : round(session.firstStreamEventTime - session.startedAtPerformance),
      lastStreamEventOffsetMs: session.lastStreamEventTime === null ? null : round(session.lastStreamEventTime - session.startedAtPerformance),
      streamingEvidence: {
        status: streamingStatus,
        streamingObservedGenerationCount: streamingObserved,
        noStreamEventsObservedGenerationCount: noStreamObserved,
        trackingUnknownGenerationCount: streamUnknown,
        note: '观察到 STREAM_TOKEN_RECEIVED 是流式事件的正向证据；未观察到事件不等于已证明关闭流式输出。',
      },
      longTasksDuringGeneration: duringLongTasks,
      longTaskDurationDuringGenerationMs: round(session.longTaskDurationDuringGenerationMs),
      longTasksOutsideGeneration: outsideLongTasks,
      longTaskDurationOutsideGenerationMs: round(outsideLongTaskDurationMs),
      longTasksGenerationUnknown: unknownLongTasks,
      longAnimationFramesDuringGeneration: duringFrames,
      longAnimationFrameDurationDuringGenerationMs: round(session.longAnimationFrameDurationDuringGenerationMs),
      longAnimationFramesOutsideGeneration: outsideFrames,
      longAnimationFrameDurationOutsideGenerationMs: round(outsideFrameDurationMs),
      longAnimationFramesGenerationUnknown: unknownFrames,
      classificationNote: '观察到首轮真实生成事件后，首轮生成开始前的长任务/长帧回溯归类为生成之外；若整次采样未观察到生成事件则保留未知。生成期间仅表示时间重叠，不证明生成或流式输出是长任务的原因。',
    };
  }

  function perMinute(value, durationMs) {
    return durationMs > 0 ? round((Number(value) || 0) * 60000 / durationMs) : null;
  }

  function snapshot() {
    if (!active) return { active: false };
    return {
      active: true,
      startedAt: active.startedAt,
      elapsedMs: Math.round(Math.max(0, now() - active.startedAtPerformance)),
      longTaskApiAvailable: active.longTaskApiAvailable,
      longAnimationFrameApiAvailable: active.longAnimationFrameApiAvailable,
      generationEventSubscriptionAvailable: active.generationEventSubscriptionAvailable,
      generationEventsObserved: active.generationStartedCount > 0,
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
    // An in-progress interval contributes elapsed time, but is not a completed generation.
    if (session.generationStartTime !== null) closeGenerationInterval(stoppedAtPerformance, 'sample-stopped');
    const generation = summarizeGeneration(session);
    clearGenerationEvents();
    try { longTaskObserver?.disconnect(); } catch {}
    try { longAnimationFrameObserver?.disconnect(); } catch {}
    longTaskObserver = null;
    longAnimationFrameObserver = null;
    const memoryAfter = readMemory();
    const resources = getResources(session.startedAtPerformance);
    const sampleDurationMs = round(Math.max(0, stoppedAtPerformance - session.startedAtPerformance));
    const observerRows = summarize(session.observers);
    const operationRows = summarize(session.operations);
    const observerTotalDurationMs = observerRows.reduce((sum, item) => sum + item.totalDurationMs, 0);
    const operationTotalDurationMs = operationRows.reduce((sum, item) => sum + item.totalDurationMs, 0);
    const comparison = {
      sampleDurationMs,
      generationDurationMs: generation.activeDurationMs,
      sampleWindow: {
        longTasksPerMinute: perMinute(session.longTaskCount, sampleDurationMs),
        longTaskDurationMsPerMinute: perMinute(session.longTaskDurationMs, sampleDurationMs),
        longAnimationFramesPerMinute: perMinute(session.longAnimationFrameCount, sampleDurationMs),
        longAnimationFrameDurationMsPerMinute: perMinute(session.longAnimationFrameDurationMs, sampleDurationMs),
        observerCallbacksPerMinute: perMinute(observerRows.reduce((sum, item) => sum + item.calls, 0), sampleDurationMs),
        observerCallbackDurationMsPerMinute: perMinute(observerTotalDurationMs, sampleDurationMs),
        operationWaitDurationMsPerMinute: perMinute(operationTotalDurationMs, sampleDurationMs),
      },
      generationWindow: {
        longTasksPerMinute: perMinute(generation.longTasksDuringGeneration, generation.activeDurationMs),
        longTaskDurationMsPerMinute: perMinute(generation.longTaskDurationDuringGenerationMs, generation.activeDurationMs),
        longAnimationFramesPerMinute: perMinute(generation.longAnimationFramesDuringGeneration, generation.activeDurationMs),
        longAnimationFrameDurationMsPerMinute: perMinute(generation.longAnimationFrameDurationDuringGenerationMs, generation.activeDurationMs),
      },
      note: '优先比较 generationWindow；sampleWindow 还包含采样期间的闲置及其他操作。',
    };
    const resolveGenerationDetails = rows => generation.preGenerationEventsReclassifiedAsOutside
      ? rows.map(item => item.duringGeneration === null ? { ...item, duringGeneration: false } : item)
      : rows;
    const report = {
      reportType: 'Tavern Layout Engine Performance Sample',
      reportVersion: 6,
      coreVersion: getCoreVersion() || null,
      startedAt: session.startedAt,
      stoppedAt,
      sampleDurationMs,
      privacy: {
        collected: [
          '采样期间 TLE 标记的观察器回调次数与耗时',
          '显式测量的 TLE 操作耗时（异步操作同时保留总等待耗时）',
          '浏览器 Long Task 单次记录、时间位置与可用的容器归因',
          '浏览器支持时的 Long Animation Frame 脚本来源、函数名称、源码位置、执行耗时及布局耗时；全周期聚合与本次采样匿名来源 ID',
          'TLE 同步回调/操作与长任务时间窗的重叠统计',
          '每次生成独立的开始/结束时间窗及流式事件证据（不读取事件内容）',
          '按采样窗口和生成窗口归一化的长任务、长帧与 TLE 观察器指标',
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
        generationEventSubscriptionAvailable: session.generationEventSubscriptionAvailable,
        generationEventsObserved: session.generationStartedCount > 0,
        tleActivityDetailsDropped: session.tleActivityDroppedCount,
        samplerDiagnostics: {
          longTaskDetailLimit: MAX_LONG_TASK_DETAILS,
          longAnimationFrameDetailLimit: MAX_LONG_ANIMATION_FRAMES,
          generationSessionDetailLimit: MAX_GENERATION_SESSIONS,
          overlapAnalysisCalls: session.overlapAnalysisCalls,
          overlapActivityEntriesInspected: session.overlapActivityEntriesInspected,
          overlapScansOnlyForRetainedDetails: true,
        },
        memoryBefore: session.memoryBefore,
        memoryAfter,
        memoryDeltaBytes: session.memoryBefore && memoryAfter
          ? memoryAfter.usedJSHeapSize - session.memoryBefore.usedJSHeapSize : null,
      },
      generation,
      comparison,
      attribution: {
        status: !session.longAnimationFrameApiAvailable ? 'loaf-unavailable' : !session.attributionFramesProcessed ? 'no-frames-observed' : !session.attributionFramesWithScripts ? 'no-script-evidence' : 'partial-browser-script-evidence',
        framesProcessed: session.attributionFramesProcessed, framesWithScriptEvidence: session.attributionFramesWithScripts, framesWithoutScriptEvidence: session.attributionFramesWithoutScripts,
        scriptEvidenceFramePercent: session.attributionFramesProcessed ? round(100 * session.attributionFramesWithScripts / session.attributionFramesProcessed) : null,
        scriptEntries: session.attributionScriptCount, scriptDurationMs: round(session.attributionScriptDurationMs),
        forcedStyleAndLayoutMs: round(session.attributionForcedLayoutMs), scriptPauseMs: round(session.attributionPauseMs),
        renderPhaseMs: round(session.attributionRenderMs), styleAndLayoutPhaseMs: round(session.attributionLayoutMs), blockingDurationMs: round(session.attributionBlockingMs),
        sourceIdentityLimit: MAX_SOURCE_IDENTITIES, sourceIdentityOverflowEntries: session.sourceIdentityOverflow, rankRowLimit: MAX_RANK_ROWS,
        owners: rankRows(session.ownerRanks, generation.eventsObserved),
        sources: rankRows(session.sourceRanks, generation.eventsObserved),
        functions: rankRows(session.functionRanks, generation.eventsObserved),
        invokers: rankRows(session.invokerRanks, generation.eventsObserved),
        longTaskContexts: rankRows(session.taskContextRanks, generation.eventsObserved),
        tleSynchronousWork: rankRows(session.tleSyncRanks, generation.eventsObserved),
        worstLongTasks: resolveGenerationDetails(session.worstTasks), worstLongFrames: resolveGenerationDetails(session.worstFrames),
        aggregationProcessingMs: round(session.attributionProcessingMs),
        longTaskObserverProcessingMs: round(session.longTaskObserverProcessingMs),
        longFrameObserverProcessingMs: round(session.longFrameObserverProcessingMs),
        overheadNote: '观察器处理耗时包含各自明细及聚合处理；aggregationProcessingMs 是长帧处理的子项，不得相加。不含全部埋点开销或导出序列化时间。',
        note: '来源排名仅统计浏览器提供的脚本证据；不同口径可能重叠，不代表 CPU 占比。Blob ID 仅在本次采样有效，不能证明脚本归属。路径归类是证据提示而非调用者证明；未暴露脚本保持未知。TLE 同步埋点可能嵌套，不能与 LoAF 或异步等待相加。',
      },
      longTasks: resolveGenerationDetails(session.longTasks),
      longAnimationFrames: resolveGenerationDetails(session.longAnimationFrames),
      observers: observerRows,
      operations: operationRows,
      resources,
      navigation: navigationTiming(),
      notes: [
        '采样为用户主动开始/停止；未使用 setInterval、持续 requestAnimationFrame 或额外 DOM 轮询。',
        'Long Tasks API 通常只能提供任务耗时和浏览上下文归因，不能单独识别具体 JS 函数。',
        'Long Animation Frames API 仅在浏览器支持时提供脚本级归因；缺少脚本条目不等于没有 JavaScript 工作。',
        '生成事件监听注册成功不等于实际收到事件；整次采样未观察到生成事件时，相关长任务归为未知。',
        '一旦观察到首轮真实生成事件，首轮生成开始前的长任务/长帧会回溯归类为生成之外。',
        '每次生成独立记录；观察到流式事件是正向证据，未观察到事件不能证明关闭了流式输出。',
        '流式事件次数不是 token 数、字数或原因证明；生成时间重叠不证明生成或流式输出是长任务的原因。',
        'LoAF 脚本归因覆盖所有已交付长帧，明细与重叠扫描仍有上限；另保留最严重长任务和长帧。排名有界，超限归入显式 overflow。',
        'comparison.generationWindow 按实际生成时间归一化；sampleWindow 包含采样期间的闲置和其他操作。',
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
    verifiedModuleSources.clear();
    return report;
  }

  return Object.freeze({ start, stop, snapshot, wrapObserver, wrapCallback, measure, registerVerifiedModuleSource, destroy, isActive: () => Boolean(active) });
}
