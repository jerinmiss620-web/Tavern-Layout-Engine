# v0.3.457

# TLE Test Core 0.3.457

## Faster warm startup

- When the verified local cache already contains all required TLE packages, Core now activates and reaches Ready before checking the remote Runtime package feed.
- The remote package update check runs in the background after Core Ready. A slow network request no longer holds the TLE interface behind the loading barrier.
- If a required package is missing from the verified cache, TLE retains the synchronous remote recovery path so it does not start with a missing navigation or other required package.
- Remote package Manifest fetches now have a 12-second timeout and are aborted when the limit is reached. A failed background update leaves the already-verified local packages running.
- Startup diagnostics distinguish Core Ready from the background package update stage.

## Retained safeguards

- Verified cached package source still executes from the local Blob first; immutable remote SRI routes remain as a CSP fallback.
- Per-stage timings for IndexedDB, cached-source verification, script execution route, Core start, Manifest fetch/parse, package source fetch/verify and cache writes are retained.
- Runtime package activation order and the required-package checks are preserved.
- Stable Core 0.3.369, Stable Loader 0.3.9 and Permanent Bootstrap 1.0.6 are unchanged.
