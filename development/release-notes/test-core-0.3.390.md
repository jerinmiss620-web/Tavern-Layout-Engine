# Test Core 0.3.390

## Restore Information Station provider preferences and quick switching

- Restore the legacy `tle.sidebarInfo.v1` provider preferences when no Core v3 setting has been saved.
- Persist per-provider preferences in the Information Station module's Core settings namespace; retain the legacy key without deleting it.
- Restore independent visibility, quick-switch and native-panel jump settings for the original seven Information Station providers.
- Restore quick-switch through Core Resource Catalog and Quick UI services, with a fresh catalog revalidation before applying a selection.
- Preserve Organizer quick-switch groups, assignments, labels and collapsed state in the picker.
- Preserve the legacy rule that Character World Book supports native-panel jump only and cannot quick-switch.
- Main-row clicks follow each provider's quick/jump preference; the arrow invokes native-panel jump only.
- Add Engine Hub controls for all seven providers and tests for persistence, settings behavior, quick-switch selection and native jump.

## Versions

- Core 0.3.390
- Information Station 1.0.3
- Navigation 1.0.5
- Organizer 1.0.3
- Test Loader 0.3.9

## Release constraints

- Source candidate only; no Test release publication in this change.
- Stable Core 0.3.369 and Stable Loader 0.3.9 remain unchanged.
- Stable pointers and manifests remain unchanged.
- Permanent Bootstrap 1.0.6 remains byte-identical.
- Real ST and TT 2.4 host acceptance remains required.
