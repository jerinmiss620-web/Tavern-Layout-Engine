# TLE Test Core v0.3.309 · Module health diagnostics

- Adds a Test-channel-only, read-only module health view inside the existing TLE Engine Diagnostics panel.
- Shows Module Kernel version/API, Test Loader and Manifest state, per-module runtime status, Core Services Smoke PASS, and HD Avatar host ownership.
- The TT-native avatar bypass is explicitly reported as expected behavior; the panel does not interpret it as a failed TLE avatar engine.
- Refresh only reads Module Loader / Kernel state. It does not start, stop, enable, disable, update, uninstall modules or write user settings.
- Adds a sanitized module runtime snapshot to the existing diagnostic report; chat counts, message content and prompt data are not included.
- Keeps the Gallery Home embedded component version synchronized with Core v0.3.309; the full Core build-parity check must pass before this candidate is accepted.
- Records the successful ST v0.3.307 Core Services Smoke result and the verified Blob fallback after strict MIME rejection of the external script-src path.
- Candidate v0.3.308 was superseded before device testing because its embedded Gallery Home version did not match the Core release version.
- TT real-device confirmation is still pending. This diagnostics UI is Test-only and must not be promoted to Stable.
- Stable Core v0.3.304, Stable Loader Runtime v0.3.6, Bootstrap v1.0.6, latest.json and modules/stable.json remain unchanged.
