# v0.3.413

# TLE Test Core 0.3.413

This is the corrected Test candidate for the Stable 0.3.369 panel restoration.

## Core and package versions

- Test Core: 0.3.413.
- Test Loader: 0.3.11 (unchanged).
- Navigation: 1.0.16.
- Information Station: 1.0.11.
- Organizer: 1.0.16.
- Other Runtime package versions remain unchanged.

## Package integrity

Each changed package's entry-level `definition.version` must exactly match its version in `runtime/packages.json`. The Runtime artifact builder now rejects any mismatch before building or publishing immutable artifacts. A regression test covers this invariant.

## UI changes

- Restored Engine Hub native inline-drawer DOM and Stable 0.3.369 presentation.
- Restored exact Version/Updates, Engine Status and Engine Diagnostics placement.
- Restored status/module markers and author-credit footer.
- Enforced TLE-wide `.menu_button { white-space: nowrap; }` without changing parent flex wrapping or adding horizontal scrolling.

## Superseded candidate

Test Core 0.3.412 was superseded because Navigation, Information Station and Organizer bundle definitions declared stale internal versions. Do not install 0.3.412. Its immutable artifacts are not overwritten.
