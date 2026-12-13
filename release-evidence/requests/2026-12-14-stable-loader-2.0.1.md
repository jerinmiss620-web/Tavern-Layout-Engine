# Stable Loader 2.0.1 candidate build request

This request triggers the isolated free signed-release workflow after the canonical TT host Window fix was merged.

Expected candidate:
- Stable Loader 2.0.1
- Core 0.3.473
- Full 11-package signed bundle, next package revision
- Temporary Bootstrap 1.0.6 preview entry pinned to the candidate manifest commit

This is a candidate-build request only. It is not real-device acceptance and does not authorize changing the production `loader/latest.json` pointer. The generated production-manifest PR must remain unmerged until the three no-proxy device records pass the mandatory evidence gate.
