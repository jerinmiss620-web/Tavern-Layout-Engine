# v0.3.456

# TLE Test Core 0.3.456

## Startup restore performance

- Verified cached Runtime package sources are now executed from the already SHA-256-verified local Blob first. Immutable remote script routes with Subresource Integrity remain as a compatibility fallback if Blob execution is unavailable.
- This avoids a second remote script request for each package during restore, and avoids re-fetching package source after the update path has already downloaded and verified it.
- Added detailed timing for IndexedDB open/state listing, per-package cache reads and verification, script execution route, Core start, remote manifest fetch/parse, package source fetch/read/verify, cache writes and state writes.
- Engine Hub diagnostics retain the existing startupPerformance report and now expose the internal package restore/update stages and CDN-vs-Blob route used.
- No change to module order, package activation policy, Stable Core, Stable Loader or Permanent Bootstrap 1.0.6.
