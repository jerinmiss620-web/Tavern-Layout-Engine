# Test Loader 0.3.9

- Wait for the Core `ready` promise before treating a loaded script as healthy.
- Fail closed while the Core startup placeholder is pending.
- Do not retry the same Core source through Blob after an application-level startup failure.
- Preserve compatibility with legacy Core versions that expose a boolean `ready` state.
