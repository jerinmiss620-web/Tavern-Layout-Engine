# v0.3.373

# TLE Test Core v0.3.373 — Organizer workspace candidate

- Deliver the Organizer three-pane resource workspace as a Test-only candidate.
- `organizer.resources` v1.3.1 owns the resource workspace, resource grouping and management UI, backup/restore integration, background-image resource management, character chat-file management, and workspace-specific styles.
- `organizer` v1.0.0 is the Test-only parent module coordinating the Resources and Content module APIs and workspace lifecycle.
- Keep `organizer.content` responsible for content search and find/replace; the workspace continues to expose its search, match selection, preview, and apply flow.
- Keep the native Organizer entry, drawer shell, host-service adapters, and compatibility fallback in Core. This is a focused module-boundary change, not a claim that all Organizer host integration has been removed from Core.
- This candidate is published only to the Test channel for real ST and TT acceptance. Do not promote it to Stable until both clients pass acceptance.
- Stable Core v0.3.369, Stable Loader v0.3.9, Test Loader v0.3.8, and Permanent Bootstrap v1.0.6 remain unchanged. No Stable manifest or Stable release is modified.
