# Active checkpoint · TLE mobile debugger self-exclusion and one-tap incident capture · Core 0.3.474 · 2026-12-13

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/mobile-debugger-incident-capture-20261213`
- Base: `main` at `c35407f767a6e682054bed4a95671b01f406ab37`
- Current generated Core head: `9892a752874d528f1ab735beb09f133bb2fc906f`
- Working Core: **0.3.474**. Stable Core remains **0.3.473**; Bootstrap **1.0.6** unchanged.
- Fixed the modal self-exclusion defect: `#tle-mobile-debugger` no longer makes Chat Tools hide itself.
- The minimized restore handle now captures the read-only incident snapshot before opening the debugger modal. The snapshot remains in the in-page output; no clipboard or app switch is required.
- Host diagnostics records hamburger/session button visibility, computed styles, ancestor chains, body flags, overlay candidates and hit-test stacks without collecting page text.
- Core bundle regeneration: PASS, GitHub Actions commit `9892a752874d528f1ab735beb09f133bb2fc906f`.
- Incremental validation run `49091337466` generated the bundle successfully but stopped at the inherited checkpoint-branch mismatch. The checkpoint mirrors are now being corrected before the next full regression.
- Next: rerun CI, open PR against main after green checks, then publish to Test only after approval and validate on iPhone ST/TT.
- Guardrails: no Stable pointer changes; no Bootstrap or Stable Loader changes; no release until CI passes; capture must not mutate the incident state.

---

