# v0.3.453

# TLE Test Core 0.3.453

## UI theme scrollbar compatibility

- Removed the Core-wide `scrollbar-width: thin` and fixed 5px WebKit scrollbar overrides that were overriding the active Tavern UI theme.
- Removed four Organizer `scrollbar-width: thin` declarations from the World Info filter bar and Quick Manager category, filter and operation strips.
- Kept the existing overflow behavior, overscroll containment, iOS momentum scrolling and stable scrollbar-gutter layout rules. No panel geometry or scroll-area boundaries were changed.
- Added regression assertions that prevent Core and feature-package styles from introducing their own scrollbar width, color or WebKit pseudo-element skins.
- Kept the requested `.menu_button { white-space: nowrap; }` text-only rule unchanged.

Organizer package: **1.0.36**.

This is a Test-only candidate. Stable Core 0.3.369, Stable Loader 0.3.9 and Permanent Bootstrap 1.0.6 remain unchanged.
