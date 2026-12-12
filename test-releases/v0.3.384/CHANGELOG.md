# v0.3.384

# Test Core v0.3.384 — Core API v3 functional parity restoration

This is a Test-only candidate. Stable Core, Stable Loader, Stable manifests and Permanent Bootstrap 1.0.6 remain unchanged.

## Restored Core surfaces

- Restore the TLE Engine Hub navigation entry and dedicated control panel. The panel reports Core and Runtime package status, exposes navigation display mode, and provides refresh/update actions.
- Restore the navigation workspace header: Hello, User, saved User identity picker, global search, dock toggle and responsive hamburger navigation.
- Restore the eight Information Station providers: current preset, API connection and model, reasoning format, global World Info, UI theme, current character, character-bound World Info and current User identity. Restore native settings-panel and character World Info jumps.
- Restore Recent Chats inside the existing Core Chat Tools surface, including text search, current-character/group filtering, refresh and native character/group chat switching.

## Runtime isolation and compatibility

- Give Engine Hub its own Core UI root slot; keep the Organizer workspace slot exclusive to Organizer.
- Keep Organizer's exclusive surface lease: Navigation and Information Station are suspended and made inert while Organizer is open, then restored when it closes.
- Keep the ten Runtime feature packages independently built and version-pinned. Navigation and Information Station are versioned as 1.0.1; no cross-package runtime imports are introduced.
- Keep the existing Bootstrap-facing compatibility entry and readiness-aware Loader contract.

## Validation

- Full Runtime incremental checks passed: workflow 47667308620.
- Release regression checks passed: workflow 47667308726.
- Focused regression coverage verifies Engine Hub registration/open/refresh/teardown, Recent Chats search/filter/switching, all Information Station providers and jumps, workspace header controls, Organizer surface isolation, and the unchanged Bootstrap 1.0.6 integration contract.

## Acceptance boundary

- This candidate is for Test acceptance only.
- Automated CI is not a substitute for real host acceptance. Same-candidate ST and TT 2.4 verification remains required.
- No Stable manifest, Stable Core, Stable Loader, or Permanent Bootstrap 1.0.6 artifact may be modified.
