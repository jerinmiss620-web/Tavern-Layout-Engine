# Stable Loader v2 real-device acceptance evidence

A generated `release-stable-v2-free-*` pull request is a signed candidate, not an accepted production release.

Before merging its `loader/latest.json` change, add `stable-v2-device-acceptance.json` to that release branch. The mandatory workflow check validates the evidence against the exact candidate artifacts and signature.

Required checks:

- `st-windows`: ST on a real Windows device, no proxy.
- `st-iphone`: ST on a real iPhone, no proxy.
- `tt-iphone`: TT on a real iPhone, no proxy. Record the exact TT version; the version that reproduced the failure must be included.

Each check must contain:

- `pass: true`
- `real_device: true`
- `proxy: false`
- `host`, `device`, and exact `host_version`
- `target_loader_version` and `target_core_version`
- ISO-8601 `tested_at`
- A non-empty `report` summary

The top-level record must pin the candidate Loader version and SHA-256, Core version, package revision, and signed bundle SHA-256. The validator checks these values against the release manifests, immutable Loader bytes, signed bundle, and free-release trust history.

Do not copy simulated CI results into this file. CI simulations and public CDN delivery checks are separate required checks; they do not satisfy real-device acceptance.

The temporary preview Bootstrap is generated only on the candidate branch and pins its manifest URL to an immutable commit. Remove the preview file from the final PR diff after device testing; keep the evidence JSON as the audit record.
