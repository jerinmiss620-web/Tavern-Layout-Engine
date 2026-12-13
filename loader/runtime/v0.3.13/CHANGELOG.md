# Stable Loader v0.3.13

- Add GitHub Contents API as a transport fallback when GitHub Raw requests are aborted or time out in embedded WebKit hosts.
- Keep mutable Stable and Loader manifests authoritative: try GitHub Raw first, then read the live `main` ref through the GitHub API; never accept a stale CDN branch alias.
- Keep immutable Core and Loader artifacts on CDN/Fastly/GitHub Raw first, then use the GitHub API pinned to the exact source Commit.
- Decode API Base64 as strict UTF-8 and retain the existing Commit, SHA-256, byte-length, health-check and rollback protections.
- Add a full-source regression that simulates TT-style Raw aborts for both the Stable manifest and the pinned Core source, then verifies a successful update through the API fallback.
- Preserve the 0.3.468 first-LKG migration baseline introduced in Loader 0.3.12.
