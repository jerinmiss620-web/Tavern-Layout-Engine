# TLE Test Core v0.3.338

## Module versions and Test update chain

- Show internal versions and runtime status for independent modules and child modules on both Stable and Test Core builds.
- Render the existing read-only module status list for either channel; refresh automatically when the Engine Panel is initialized and retain the manual refresh action.
- Fix the Test module manifest pointer to use `main/modules/test.json`; remove the obsolete immutable Commit pin.
- Keep the Test module manifest separate from the Stable API v2 manifest.
- No module enablement, settings, Loader, Bootstrap or module business logic is changed.

## Compatibility

- Test Loader 0.3.8 remains unchanged.
- Stable Core v0.3.314, Stable Loader Runtime 0.3.7 and Bootstrap 1.0.6 remain unchanged.
