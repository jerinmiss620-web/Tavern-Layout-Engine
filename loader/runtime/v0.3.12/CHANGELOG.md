# Stable Loader v0.3.12

- Add the official Stable Core v0.3.468 artifact as a pinned first-Last-Known-Good migration baseline.
- Seed only when the currently running Core is healthy and its exact version matches the allowlisted baseline.
- Verify the immutable Commit URL, SHA-256 and UTF-8 byte length, then write and read back the IndexedDB LKG record before allowing an update.
- Preserve the existing v0.3.304 and v0.3.313 migration baselines; unknown versions remain protected by the no-cache update gate.
- No changes to Permanent Bootstrap 1.0.6 or Stable Core v0.3.473.
