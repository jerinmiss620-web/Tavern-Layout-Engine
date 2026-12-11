# v0.3.455

# TLE Test Core 0.3.455

## Startup performance diagnostics

- Added a low-overhead startup timing report to the existing Engine Hub copied diagnostics JSON under startupPerformance.
- Uses the existing Loader diagnostics.startedAt timestamp from Stable Loader 0.3.9 / Test Loader 0.3.12. Permanent Bootstrap 1.0.6 and all Stable artifacts remain unchanged.
- Separately measures Loader-to-Core entry, Core setup, old Core teardown, Core Runtime creation, Runtime package restore, remote package update, required-package checks, Core activation and the Core-ready barrier.
- Measures each Runtime package init() and includes a slowest-module ranking.
- Separates Core-ready time from Loader startup completion, which may include a silent remote update check after the UI is already usable.
- Uses bounded performance.now() records only; no recurring timers, polling, MutationObserver, PerformanceObserver or extra network requests.
- The initial report identifies whether the dominant delay is before Core entry, package restore, package update, Core construction, activation or a specific module init. More granular per-package cache/download/hash timing will be added only if the measurements show that restore/update needs deeper attribution.

This is a measurement-only Test candidate. It does not change startup order, package scheduling, Stable Core 0.3.369, Stable Loader 0.3.9 or Permanent Bootstrap 1.0.6.
