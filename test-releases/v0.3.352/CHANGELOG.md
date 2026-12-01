# Test Core v0.3.352

- Adds the opt-in Engine Health performance sampler. Sampling starts only on explicit user action and stops on export or Core teardown.
- Measures selected Core observers, Session Shortcuts and Session Mask observers, and selected operations in Session Floor and Session Companion.
- Captures browser Long Tasks, optional Chromium JS Heap deltas, and TLE repository/Core resource timing without URL query strings or fragments.
- Updates the Test-only diagnostic module pins: Session Shortcuts 2.4.7, Session Floor 1.0.1, Session Mask 1.0.2, Session Companion 1.0.4.
- Stable Core remains v0.3.351. Test Loader remains v0.3.8. No Stable manifest, Stable module pins, or Bootstrap changes.
