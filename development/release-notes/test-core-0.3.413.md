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


## Published artifact verification

- Test Core 0.3.413: 704,931 bytes; SHA-256 `604ac0a6d1d85c47ec563bef26f76ada922724540e7ec0a501ec10f116990daa`.
- Test Loader 0.3.11: 47,511 bytes; SHA-256 `61f867c70bd36108e60219f49a7721db856943e0195d9416833e909a16e6f7ce`.
- Shared compatibility branch head: `de2303b35490d0d33e21eb9bccd590e343353f27`.
- Test manifest blob: `5bc122a987a4c40ba33931705bdf127ee1705f85`.
- Runtime package feed blob: `e7281990d68f2968e2d5243b49913e16c3f50b89`.
- All 11 immutable package pins and remote artifact byte lengths were verified by release workflow 47962497948.
