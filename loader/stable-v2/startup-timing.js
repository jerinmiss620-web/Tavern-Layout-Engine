// Startup-only timing; no polling, no extra scheduling, no captured payloads.
export function createLoaderStartupTiming(diagnostics, clock, wallClock = Date.now) {
  const startedAt = Date.parse(diagnostics.startedAt);
  const stages = [];
  diagnostics.startupStages = stages;
  let active = true;
  function measure(name, callback) {
    if (!active || stages.length >= 32) return callback();
    const start = clock();
    const startOffsetMs = Math.max(0, wallClock() - startedAt);
    const finish = status => {
      if (stages.length >= 32) return;
      stages.push({ name, startOffsetMs, durationMs: Math.max(0, clock() - start), status });
    };
    let value;
    try { value = callback(); }
    catch (error) { finish('failed'); throw error; }
    if (value && typeof value.then === 'function') {
      return value.then(result => { finish('success'); return result; }, error => { finish('failed'); throw error; });
    }
    finish('success');
    return value;
  }
  return Object.freeze({ measure, stop() { active = false; } });
}
