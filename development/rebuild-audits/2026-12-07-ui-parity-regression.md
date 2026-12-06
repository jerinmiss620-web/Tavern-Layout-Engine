# TLE Core API v3 UI parity and navigation regression audit — 2026-12-07

## Current status

- Last remotely published Test Core: 0.3.385. Stable remains 0.3.369.
- Navigation controls and edge-swipe source were added in Core 0.3.388 / Navigation 1.0.4. The first run exposed a missing `syncEdgeSwipe`; commit `b522b145` added the initializer and the incremental and full release regressions passed (47686225057 / 47686225086).
- Current source candidate Core 0.3.389 / Navigation 1.0.5 / Organizer 1.0.3 restores the dedicated return-to-chat control and destination setting. CI is pending.
- Bootstrap 1.0.6 remains immutable. PR #125 remains Draft. No Test publication or ST/TT acceptance is claimed.

## Restored so far

1. Theme-aware TLE flower SVG brand mark and legacy rail order: Organizer -> Information Station -> TLE Engine Hub.
2. Original `#tle-control-panel` compatibility anchor.
3. Session Tools master, Mask Hero, Chat Quick Actions, Scroll Bottom, Chat Fade and bottom-padding controls.
4. Navigation controls: PC hamburger, Organizer/global-search visibility, edge swipe and adjustable 160–420px rail width.
5. Dedicated return-to-chat button, visible when a TLE surface, native drawer or modal overlay is active.
6. Return destination setting: current chat preserves the conversation; welcome mode invokes Tavern-native `/closechat` using the captured chat key.
7. Engine Hub exposes the destination selector; Organizer and Navigation expose narrow close APIs to the Core-owned return control.

## Remaining Engine Hub parity gaps

- Information Station per-provider visibility and quick-switch settings from `tle.sidebarInfo.v1` are not yet wired into the active v3 provider registry.
- Optional wallpaper/override packages and native-section fold controls remain absent.
- Host compatibility settings remain absent.
- Diagnostics/performance sampling, copyable diagnostics, debugger/error clearing, host environment status and emergency Core restore remain absent.
- Loader automatic-update/adopt/update controls remain absent from the active Engine Hub.

## Regression scope

- Chat Tools: return button visibility, native drawer closure, close-active-TLE-surface callbacks, current-chat preservation, welcome-mode native `/closechat`, destination persistence and teardown.
- Engine Hub: destination selector writes to Chat Tools API and reflects current state on refresh.
- Organizer: public module API only exposes open/close/isOpen; no internal workspace state is leaked.
- Navigation: public API can close its overlay for return-to-chat.
- Full Core entry-cutover and release regression must pass before proceeding.

## Guardrails

- Continue only on `rebuild/tle-runtime-20261206` and PR #125.
- Do not update or replace Permanent Bootstrap 1.0.6.
- Do not modify Stable Core 0.3.369, Stable Loader 0.3.9, Stable manifests or Stable pointers.
- Do not overwrite immutable published artifacts.
- Do not publish Test until source parity and all CI checks pass.
- Do not claim real ST or TT 2.4 acceptance without same-candidate host evidence.
