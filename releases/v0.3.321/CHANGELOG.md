# TLE Stable Core v0.3.321

## Full modular promotion

- Promotes the independently managed Session parent and Floor, Mask and Companion child modules.
- Promotes Organizer Content and Gallery Home as independent top-level modules.
- Promotes Chat Fade and Chat Scroll Bottom as independent top-level modules.
- Core keeps same-source offline fallbacks and lifecycle handoff for Fade and Scroll Bottom.
- Preserves the existing TLE settings, navigation hierarchy, composer layout and user-facing behavior.
- Stable Manifest excludes the Test-only HD Avatar pilot and Core Services Smoke module.
- Uses Stable Loader 0.3.6 and Bootstrap 1.0.6 without changing either component.
- All module sources are pinned by immutable Commit, SHA-256 and UTF-8 byte size.
