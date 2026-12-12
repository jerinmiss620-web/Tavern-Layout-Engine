# Test Core 0.3.386

## Restore TLE navigation identity and deterministic rail placement

- Restore the original theme-aware TLE flower SVG brand mark in the Engine Hub navigation entry.
- Introduce explicit before/after Information Station placement for Core navigation contributions.
- Preserve the legacy rail sequence: native Tavern drawers, Organizer, Information Station, TLE Engine Hub.
- Make Information Station mount into the explicit rail gap and normalize the rail after native drawer mutations.
- Add regression coverage for both Navigation/Information Station registration orders and the exact branded icon.

## Versions

- Core 0.3.386
- Navigation 1.0.3
- Information Station 1.0.2
- Organizer 1.0.2
- Test Loader 0.3.9

## Release constraints

- Test-only candidate.
- Stable Core 0.3.369 and Stable Loader 0.3.9 unchanged.
- Permanent Bootstrap 1.0.6 unchanged.
- Real ST and TT 2.4 host acceptance remains required.
