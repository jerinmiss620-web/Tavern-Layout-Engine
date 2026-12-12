# Test Core 0.3.388

## Restore Engine Hub navigation settings

- Restore PC hamburger visibility, Organizer/global-search availability, edge-swipe navigation and adjustable text-mode rail width controls.
- Expose Navigation settings through the Core-private module API callback; feature packages still cannot access a global module API registry.
- Edge swipe is touch-only, refuses interactive/horizontally-scrollable targets, and does not run while native swipe navigation is enabled or another modal surface is open.
- Persist the legacy navigation settings and restore their CSS values on module teardown.
- Keep Organizer in the before-Information-Station slot and Engine Hub after Information Station.

## Versions

- Core 0.3.388
- Navigation 1.0.4
- Information Station 1.0.2
- Organizer 1.0.2
- Test Loader 0.3.9

## Release constraints

- Test-only candidate.
- Stable Core 0.3.369 and Stable Loader 0.3.9 unchanged.
- Permanent Bootstrap 1.0.6 unchanged.
- Real ST and TT 2.4 host acceptance remains required.
