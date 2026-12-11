# v0.3.460

# Test Core 0.3.460

Adds an optional one-time startup performance capture for diagnosing slow Runtime package restoration on SillyTavern.

To arm the next Test startup, run this once in the browser console:

```js
localStorage.setItem('tle.test.startupPerformanceSampleOnce', 'true');
```

Then reload the Tavern. The existing Performance Sampler starts before Core package restoration and records supported Long Task / Long Animation Frame activity. The one-time flag is consumed immediately, so later restarts do not automatically start sampling.

After Engine Hub becomes available, open the diagnostics panel and stop Performance Sampling to copy the report. Stop it promptly after startup so the report focuses on the startup interval.

This is an opt-in diagnostic capture, not a performance optimization. Normal startup behavior is unchanged when the flag is absent. Package source bytes, SHA-256 verification, execution order, module activation, failure isolation and LKG rollback are unchanged.

Stable Core 0.3.369, Stable Loader 0.3.9 and Bootstrap 1.0.6 are unchanged.
