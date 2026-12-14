# v0.3.477

# TLE Test Core 0.3.477 — Mobile debugger incident capture

- Exclude the TLE mobile debugger from Chat Tools' external-modal avoidance gate; opening the diagnostic tool must not hide the hamburger or session button.
- When the minimized restore handle is tapped, synchronously capture a read-only incident snapshot before restoring the debugger modal.
- Add an explicit `采集现场` action while the debugger is open.
- Include button DOM/visibility state, computed styles, ancestor geometry, overlay candidates and hit-test stacks in the incident report.
- Do not collect chat/page text, input or textarea values, API keys, cookies, storage contents, or arbitrary DOM HTML.
- No new Observer, timer, polling loop, page refresh, clipboard requirement, or app switching.
- Stable Core 0.3.473, Stable Loader and Permanent Bootstrap 1.0.6 unchanged.
- Real-host acceptance remains required on iPhone ST and TT.
