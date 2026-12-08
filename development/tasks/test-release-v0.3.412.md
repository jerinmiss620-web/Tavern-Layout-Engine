# Test Core 0.3.412 — SUPERSEDED, DO NOT INSTALL

The release workflow [47959426868](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47959426868) successfully published and remotely verified Core/Loader bytes and all 11 immutable package pins. Subsequent Bootstrap compatibility tests exposed a package metadata defect: the Navigation, Information Station and Organizer bundles declare internal `definition.version` values older than their immutable package manifest versions. Core rejects these required packages at startup.

- Navigation: manifest 1.0.15, entry definition 1.0.14.
- Information Station: manifest 1.0.10, entry definition 1.0.9.
- Organizer: manifest 1.0.15, entry definition 1.0.14.

This candidate is superseded. **Do not install or use Test Core 0.3.412 for acceptance.** Its immutable artifacts remain untouched.

The corrected candidate is Test Core 0.3.413 with Navigation 1.0.16, Information Station 1.0.11, Organizer 1.0.16 and matching entry definitions. Test Loader remains 0.3.11. Issue #130's separate Organizer deletion fix is reserved for Organizer 1.0.17.
