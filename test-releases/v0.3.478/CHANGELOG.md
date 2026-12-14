# v0.3.478

# TLE Test Core 0.3.478 — Optional native grouping (Issue #181)

- Add independent regex.grouping 1.0.0 and preset.grouping 1.0.0, both disabled by default in Engine Hub → 可选功能包.
- Migrate original regex v2.10 and prompt folding v0.5.2; retain their original storage keys and native operations.
- Refuse simultaneous activation with the corresponding original script; users of third-party grouping extensions should leave the TLE equivalents disabled.
- Preserve Test Core 0.3.477 mobile debugger incident capture and fullscreen avoidance fixes.
- Keep Stable Core, Stable Loader and Permanent Bootstrap 1.0.6 unchanged.
- ST/TT real-host acceptance pending; Test only.

## Acceptance checklist

- ST and TT: both toggles unchecked by default, each can be independently enabled and disabled; no extra controls appear with both disabled.
- Verify persisted groups, search, repeated enable/disable, original-script duplicate guard and native regex transactions.
- Verify mobile debugger still captures the incident before restoration.

The candidate includes both optional packages in the verified catalog; neither is required to activate Core.
