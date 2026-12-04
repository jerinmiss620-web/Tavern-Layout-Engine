# v0.3.374

# TLE Test Core v0.3.374 — Organizer workspace acceptance candidate

## Scope

- Ship the three-pane Organizer resource workspace as a Test-only candidate.
- `organizer.resources` v1.3.1 owns the resource workspace, resource grouping and management UI, backup/restore integration, background-image resource management, and character chat-file management.
- `organizer` v1.0.0 is the Test-only parent module coordinating the Resources and Content module APIs and workspace lifecycle.
- `organizer.content` v1.0.0 remains responsible for content scan and find/replace behavior.
- Keep the native Organizer drawer shell, host-service adapters, and compatibility fallback in Core. This is a focused module-boundary change, not a claim that all Organizer host integration has been removed from Core.

## Test channel and compatibility

- The Test Core reads its mutable Test module manifest from the dedicated Test Loader compatibility branch.
- The release workflow publishes and byte-verifies that Test-only module manifest alongside the Test compatibility feed.
- Stable Core v0.3.369, Stable Loader v0.3.9, Test Loader v0.3.8, and Permanent Bootstrap v1.0.6 remain unchanged.
- No Stable manifest, Stable release, Loader release, or Bootstrap artifact is modified.

## Acceptance boundary

- This is a Test-only acceptance candidate for real ST and TT validation.
- Do not merge PR #120 or promote this candidate to Stable until the user has accepted the Organizer behavior in both ST and TT.
